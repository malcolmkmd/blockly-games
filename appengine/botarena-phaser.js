/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Bot Arena + Live Blocks-to-JS + Class Tournament (Phaser 3 Canvas 2D).
 *
 * Wired into appengine/pond-tutor.html, appengine/pond-duck.html, and
 * Teacher Dashboard (live.html -> pond-duck.html?tournament=1&embed=1).
 *
 * - Glowing cyber-arena with sleek hover-bots, live radar sweep cones,
 *   friendly energy-tag rings, shield bars, and hit sparks.
 * - Collapsible Live Blocks -> JavaScript preview panel that updates in real
 *   time as Grades 6-9 snap blocks.
 * - "Submit Bot to Class Tournament" saves the student's coded bot to
 *   localStorage['thinkaBotTournament_v1'] for live Teacher Dashboard matches.
 * - Automatically fills up to 4 arena slots with smart Thinka AI challengers
 *   when fewer than 4 student bots are submitted.
 * - Preserves ?phaser=0 Classic Pond fallback, 100% offline, 1366x768 zero scroll.
 */
(function(root) {
  'use strict';

  var ROSTER_KEY = 'thinkaBotTournament_v1';

  var BOT_COLORS = [
    {hex: 0xFF5A1F, css: '#FF5A1F', name: 'Ember'},
    {hex: 0x14B8A6, css: '#14B8A6', name: 'Tidepool'},
    {hex: 0xFFC233, css: '#FFC233', name: 'Sun'},
    {hex: 0x8B6CF6, css: '#8B6CF6', name: 'Jacaranda'}
  ];

  var AI_BOTS = [
    {
      id: 'ai-orbit',
      name: 'Orbit Bot 💻',
      isAI: true,
      strategy: 'orbit',
      code: '// Orbit Bot (computer): circles the arena and tags any bot its radar finds\nvar a = 0;\nwhile (true) {\n  swim(a, 55);\n  if (scan(a + 90) < 60) { cannon(a + 90, 45); }\n  a = (a + 15) % 360;\n}'
    },
    {
      id: 'ai-sniper',
      name: 'Radar Bot 💻',
      isAI: true,
      strategy: 'sniper',
      code: '// Radar Bot (computer): looks all the way round and fires tag rings\nvar dir = 0;\nwhile (true) {\n  var d = scan(dir);\n  if (d < 70) { cannon(dir, d); }\n  dir = (dir + 20) % 360;\n}'
    },
    {
      id: 'ai-patrol',
      name: 'Patrol Bot 💻',
      isAI: true,
      strategy: 'patrol',
      code: '// Patrol Bot (computer): zig-zags across the middle\nwhile (true) {\n  if (getX() < 30) swim(0, 60);\n  else if (getX() > 70) swim(180, 60);\n  cannon(90, 45);\n}'
    }
  ];

  function getQueryParam(name) {
    var m = String((root.location && root.location.search) || '').match(
      new RegExp('[?&]' + name + '=([^&]*)')
    );
    return m ? decodeURIComponent(m[1]) : '';
  }

  function isTutorPage() {
    return /pond-tutor.html/i.test(String((root.location && root.location.pathname) || ''));
  }

  function isTournamentEmbed() {
    return getQueryParam('tournament') === '1';
  }

  function currentLevelNum() {
    var q = Number(getQueryParam('level'));
    if (q >= 1 && q <= 10) return q;
    if (root.BlocklyGames && root.BlocklyGames.LEVEL) {
      var n = Number(root.BlocklyGames.LEVEL);
      if (n >= 1 && n <= 10) return n;
    }
    return 1;
  }

  /** The signed-in child's class session (Start Class), or null. */
  function classSession() {
    try {
      var s = JSON.parse(root.localStorage.getItem('thinkaStudentSession') || 'null');
      return s && s.token ? s : null;
    } catch (e) {
      return null;
    }
  }

  function getSignedInStudentName() {
    var sess = classSession();
    if (sess && (sess.displayName || sess.firstName)) return String(sess.displayName || sess.firstName).slice(0, 22);
    try {
      var raw = root.localStorage.getItem('thinka_student') ||
                root.localStorage.getItem('thinkaStudent') ||
                root.localStorage.getItem('thinka_class_student');
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && obj.name) return String(obj.name).slice(0, 22);
      }
    } catch (e) {}
    return 'Player Bot';
  }

  function getTournamentRoster() {
    try {
      var list = JSON.parse(root.localStorage.getItem(ROSTER_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  // Class tournament bots kept by Start Class (GET /class/api/bots), so
  // classmates on other laptops show up too. Offline it stays empty and the
  // laptop's own roster (thinkaBotTournament_v1) is used.
  var serverBots = [];
  var serverListeners = [];

  /** Which class the viewer belongs to: the signed-in child's, or ?classId= (Teacher Dashboard). */
  function viewerClassId() {
    var sess = classSession();
    if (sess && sess.classId) return String(sess.classId);
    return getQueryParam('classId') || '';
  }

  function viewerStudentId() {
    var sess = classSession();
    return sess && sess.studentId ? String(sess.studentId) : '';
  }

  /**
   * Bots in the viewer's class only: the class server's list, then this
   * laptop's roster. A bot saved by a child of another class never shows;
   * without a class (offline, nobody signed in) only bots saved without a
   * class (on this laptop) show.
   */
  function classBots() {
    var cid = viewerClassId();
    var out = [];
    var seen = {};
    function add(b, fromServer) {
      if (!b || b.isAI || !String(b.code || '').trim()) return;
      var bc = b.classId ? String(b.classId) : '';
      if (bc !== cid) return;
      var key = b.studentId ? 's:' + b.studentId : 'n:' + b.name;
      if (seen[key] || seen['n:' + b.name]) return;
      seen[key] = seen['n:' + b.name] = true;
      out.push({id: b.id || key, name: String(b.name || 'Class bot').slice(0, 22), code: String(b.code || ''),
        classId: bc, studentId: b.studentId || '', submittedAt: b.submittedAt || 0, fromServer: !!fromServer,
        mine: !!(b.studentId && b.studentId === viewerStudentId())});
    }
    serverBots.forEach(function(b) { add(b, true); });
    getTournamentRoster().forEach(function(b) { add(b, false); });
    return out;
  }

  function botsRequest(method, url, body, done) {
    var C = root.ThinkaClass;
    if (!C || !C.server || !root.XMLHttpRequest) { if (done) done(null); return; }
    try {
      var xhr = new XMLHttpRequest();
      xhr.open(method, url, true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.onload = function() {
        var data = null;
        try { data = JSON.parse(xhr.responseText); } catch (e) {}
        if (done) done(xhr.status === 200 ? data : null);
      };
      xhr.onerror = function() { if (done) done(null); };
      xhr.send(body ? JSON.stringify(body) : null);
    } catch (e) {
      if (done) done(null);
    }
  }

  function loadServerBots() {
    var sess = classSession();
    var cid = viewerClassId();
    if (!sess && !cid) return;
    var url = '/class/api/bots?' + (sess ? 'token=' + encodeURIComponent(sess.token) : 'classId=' + encodeURIComponent(cid));
    botsRequest('GET', url, null, function(data) {
      if (!data || !Array.isArray(data.bots)) return;
      serverBots = data.bots;
      serverListeners.forEach(function(fn) { try { fn(); } catch (e) {} });
    });
  }

  function submitBot(name, code) {
    var roster = getTournamentRoster();
    var botName = String(name || getSignedInStudentName()).trim() || 'Player Bot';
    var sess = classSession();
    var entry = {
      id: 'student-' + Date.now(),
      name: botName,
      isAI: false,
      strategy: 'custom',
      code: String(code || '').slice(0, 2000),
      submittedAt: Date.now(),
      classId: sess && sess.classId ? String(sess.classId) : '',
      studentId: sess && sess.studentId ? String(sess.studentId) : ''
    };
    if (sess) {
      botsRequest('POST', '/class/api/bots', {token: sess.token, bot: {name: botName, code: entry.code}}, function() {
        loadServerBots();
      });
    }
    // Replace existing entry by same student name so roster stays crisp
    roster = roster.filter(function(b) { return b && b.name !== botName; });
    roster.unshift(entry);
    if (roster.length > 8) roster.length = 8;
    try {
      root.localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
    } catch (e) {}
    return {entry: entry, roster: roster};
  }

  function buildLineup(extraPlayerBot) {
    var lineup = [];
    if (extraPlayerBot) lineup.push(extraPlayerBot);
    // Classmates' bots only (Cycle 12), so a tap can show their code.
    var saved = classBots();
    for (var i = 0; i < saved.length && lineup.length < 4; i++) {
      var already = lineup.some(function(b) { return b.name === saved[i].name; });
      if (!already) lineup.push({id: saved[i].id, name: saved[i].name, isAI: false, strategy: 'custom',
        code: saved[i].code, classmate: true});
    }
    for (var j = 0; j < AI_BOTS.length && lineup.length < 4; j++) {
      lineup.push(AI_BOTS[j]);
    }
    return lineup.slice(0, 4);
  }

  function extractWorkspaceCode() {
    try {
      if (root.ThinkaBlocklyJs) {
        var js = root.ThinkaBlocklyJs();
        if (js && js.trim()) return js.trim();
      }
    } catch (e) {}
    return '// Snap blocks on the right to see live JavaScript!\ncannon(45, 55);\nswim(90, 40);';
  }

  function mountBotArena() {
    if (getQueryParam('phaser') === '0') return;
    if (!root.ThinkaPhaser) return;

    var TP = root.ThinkaPhaser;
    var tutor = isTutorPage();
    var tourneyMode = isTournamentEmbed();
    var levelNum = currentLevelNum();
    var blocklyDiv = document.getElementById('blockly');
    var editorDiv = document.getElementById('editor');
    var hasBlocklySvg = !!(blocklyDiv && blocklyDiv.querySelector('svg'));
    var workspaceNode = hasBlocklySvg ? blocklyDiv : (editorDiv || blocklyDiv);
    // Labels follow the way this level is coded (Cycle 12): typed code
    // levels never talk about snapping blocks, and get no second code panel.
    var typed = !hasBlocklySvg;
    var WORDS = typed ? {
      head: '⌨️ Type your bot’s code here',
      ready: 'Type your code, then press Start Match.',
      noCannon: 'Type a cannon line first, then press Start Match.',
      addCannon: 'Type cannon(angle, range); then press Start Match.',
      howTo: 'Type your bot’s code on the right.'
    } : {
      head: '🧩 Plan your bot: snap blocks here',
      ready: 'Snap your blocks, then press Start Match.',
      noCannon: 'Snap a cannon block into your plan first, then press Start Match.',
      addCannon: 'Add a cannon block, then press Start Match.',
      howTo: 'Drag blocks into the plan on the right.'
    };

    if (!tourneyMode && !workspaceNode) return;

    // Hide classic Pond chrome cleanly
    Array.prototype.forEach.call(document.body.children, function(el) {
      if (el.id !== 'botArenaShell') el.style.display = 'none';
    });

    document.documentElement.style.cssText = 'height:100%;overflow:hidden;';
    document.body.style.cssText = 'margin:0;padding:0;height:100vh;overflow:hidden;background:#FBF6EC;color:#241C35;font-family:"Andika","Thinka Nunito","Segoe UI",system-ui,sans-serif;';

    // Level pills keep ?lang= so a translated session stays translated.
    function levelHref(n) {
      var m = /[?&]lang=([^&#]*)/.exec(location.search);
      return '?level=' + n + (m && m[1] ? '&lang=' + m[1] : '');
    }

    var shell = document.createElement('div');
    shell.id = 'botArenaShell';
    shell.style.cssText = 'display:flex;flex-direction:column;width:100vw;height:100vh;overflow:hidden;background:#FBF6EC;';

    var levelPills = '';
    if (tutor && !tourneyMode) {
      var arr = [];
      for (var lv = 1; lv <= 10; lv++) {
        var isCur = lv === levelNum;
        var bg = isCur ? '#FF5A1F' : '#FFFFFF';
        var fg = isCur ? '#FFFFFF' : '#241C35';
        arr.push(
          '<a href="' + levelHref(lv) + '" data-ba-level="' + lv + '" style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:999px;border:2px solid #241C35;background:' + bg + ';color:' + fg + ';font-weight:800;font-size:14px;text-decoration:none;">' + lv + '</a>'
        );
      }
      levelPills = '<div style="display:flex;align-items:center;gap:4px;">' + arr.join('') + '</div>';
    }

    var headerHtml = tourneyMode
      ? '<header style="height:54px;flex:0 0 54px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;background:#FFFFFF;color:#241C35;border-bottom:2px solid #241C35;">' +
          '<div style="display:flex;align-items:center;gap:10px;">' +
            '<span style="font-family:Bricolage Grotesque,sans-serif;font-weight:800;font-size:18px;color:#241C35;">🏆 Class Bot Tournament</span>' +
            '<span id="baTourneyBadge" style="padding:3px 10px;border-radius:999px;background:#FFF3CC;border:2px solid #241C35;color:#241C35;font-weight:800;font-size:14px;">Practice Match</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" id="baStartBtn" class="tk-p-ember" style="height:38px;padding:0 14px;border-radius:10px;border:2px solid #241C35;background:#FF5A1F;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 3px 0 #241C35;">▶ Start Match</button>' +
            '<button type="button" id="baResetBtn" class="tk-p-white" style="height:38px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#FFFFFF;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;">↺ Rematch</button>' +
          '</div>' +
        '</header>'
      : '<header style="height:54px;flex:0 0 54px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;background:#FFFFFF;border-bottom:2px solid #241C35;box-sizing:border-box;">' +
          '<div style="display:flex;align-items:center;gap:10px;">' +
            '<a href="games.html" style="display:inline-flex;align-items:center;height:34px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#FBF6EC;color:#241C35;font-weight:800;font-size:14px;text-decoration:none;white-space:nowrap;">← Games</a>' +
            '<span style="font-family:Bricolage Grotesque,sans-serif;font-weight:800;font-size:18px;color:#241C35;white-space:nowrap;">🤖 Bot Arena' + (tutor ? ' Tutor' : '') + '</span>' +
            levelPills +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            (typed ? '' : '<button type="button" id="baToggleJsBtn" class="tk-p-dark" style="height:32px;padding:0 10px;border-radius:10px;border:2px solid #241C35;background:#1B1530;color:#14B8A6;font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap;">&lt;/&gt; Hide JavaScript</button>') +
            '<button type="button" id="baClassBotsBtn" class="tk-p-white" style="height:32px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#FFFFFF;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap;">👀 Class bots</button>' +
            '<button type="button" id="baSubmitBtn" class="tk-p-fyn" style="height:32px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#1FA463;color:#FFFFFF;font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap;">🏆 Submit Bot to Tournament</button>' +
          '</div>' +
        '</header>';

    var mainHtml = tourneyMode
      ? '<main style="flex:1;min-height:0;display:flex;gap:12px;padding:10px 14px;background:#FBF6EC;box-sizing:border-box;overflow:hidden;">' +
          '<div id="botArenaPhaserStage" style="flex:1;min-height:0;border:2px solid #241C35;border-radius:16px;overflow:hidden;position:relative;background:#FBF6EC;box-shadow:0 4px 0 #241C35;"></div>' +
          '<aside style="flex:0 0 320px;display:flex;flex-direction:column;gap:8px;color:#241C35;">' +
            '<div style="background:#FFFFFF;border:2px solid #241C35;border-radius:14px;padding:10px 12px;box-shadow:0 3px 0 #241C35;">' +
              '<strong style="font-size:16px;color:#241C35;">🤖 Arena Lineup</strong>' +
              '<div id="baScoreboard" style="display:flex;flex-direction:column;gap:8px;margin-top:8px;"></div>' +
            '</div>' +
            '<div id="baStatusBanner" style="background:#FFF3CC;border:2px solid #241C35;border-radius:14px;padding:10px 12px;font-size:16px;line-height:1.35;font-weight:800;color:#241C35;box-shadow:0 3px 0 #241C35;">Press Start Match.</div>' +
          '</aside>' +
        '</main>'
      : '<main style="flex:1;min-height:0;display:flex;gap:12px;padding:10px 14px;box-sizing:border-box;overflow:hidden;">' +
          '<section id="baLevelPanel" style="flex:0 0 544px;display:flex;flex-direction:column;gap:8px;min-height:0;">' +
            '<div id="baScoreboard" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;"></div>' +
            '<div id="botArenaPhaserStage" style="flex:1;min-height:0;background:#FBF6EC;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;position:relative;"></div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;height:56px;flex:0 0 56px;">' +
              '<div style="display:flex;align-items:center;gap:8px;">' +
                '<button type="button" id="baStartBtn" class="tt-run tt-run--go" style="margin:0;min-height:50px;padding:0 16px 0 10px;font-size:17px;cursor:pointer;">Start Match</button>' +
                '<button type="button" id="baResetBtn" class="tk-p-white" style="height:42px;padding:0 12px;border-radius:12px;border:2px solid #241C35;background:#FFFFFF;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;">↺ Reset</button>' +
                (tutor ? '<button type="button" id="baHintBtn" class="tk-p-sun" style="white-space:nowrap;height:42px;padding:0 12px;border-radius:12px;border:2px solid #241C35;background:#FFF3CC;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;">💡 Hint</button>' : '') +
              '</div>' +
              '<span id="baStatusBanner" style="flex:1;text-align:right;font-size:14px;line-height:1.2;font-weight:800;color:#5B5170;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">Arena ready! Press ▶ Start Match to watch your bot play.</span>' +
            '</div>' +
          '</section>' +
          '<section style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;min-height:0;">' +
            '<div id="baCodePanel" style="flex:1;min-height:0;display:flex;flex-direction:column;background:#FFFFFF;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;">' +
              '<div id="baCodeHead" style="height:34px;flex:0 0 34px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;background:#F2EADB;border-bottom:2px solid #241C35;">' +
                '<span id="baCodeHeadText" style="font-weight:800;font-size:14px;color:#241C35;">' + WORDS.head + '</span>' +
                '<button type="button" id="baRosterCount" class="tk-p-white" style="border:0;background:transparent;font-size:14px;font-weight:800;color:#5B5170;cursor:pointer;padding:0;"></button>' +
              '</div>' +
              '<div id="baWorkspaceSlot" style="flex:1;min-height:0;position:relative;"></div>' +
            '</div>' +
            (typed ? '' : '<div id="baJsPanel" style="flex:0 0 138px;display:flex;flex-direction:column;background:#1B1530;color:#FBF6EC;border:2px solid #241C35;border-radius:14px;overflow:hidden;box-shadow:0 3px 0 #241C35;">' +
              '<div style="height:28px;flex:0 0 28px;display:flex;align-items:center;justify-content:space-between;padding:0 10px;background:#2A2147;border-bottom:1px solid #3A2F5E;">' +
                '<span style="font-size:14px;font-weight:800;color:#14B8A6;">&lt;/&gt; Your blocks as JavaScript (real code)</span>' +
                '<span style="font-size:14px;color:#FFC233;font-weight:700;">Updates as you snap blocks</span>' +
              '</div>' +
              '<pre id="baJsPreview" style="margin:0;padding:8px 10px;flex:1;overflow:hidden;font-family:JetBrains Mono,ui-monospace,SFMono-Regular,monospace;font-size:14px;line-height:1.35;color:#FBF6EC;white-space:pre-wrap;"></pre>' +
            '</div>') +
          '</section>' +
        '</main>';

    shell.innerHTML = '<style>#botArenaShell button:not(.tt-run):not([data-tt-action]) { font-family: inherit !important; background-image: none !important; box-shadow: none !important; min-height: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }#botArenaShell button.tk-p-white { background: #FFFFFF !important; color: #241C35 !important; }#botArenaShell button.tk-p-ember { background: #FF5A1F !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#botArenaShell button.tk-p-fyn { background: #1FA463 !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#botArenaShell button.tk-p-teal { background: #14B8A6 !important; color: #241C35 !important; }#botArenaShell button.tk-p-sun { background: #FFF3CC !important; color: #241C35 !important; }#botArenaShell button.tk-p-dark { background: #1B1530 !important; color: #14B8A6 !important; }#botArenaShell #blockly, #botArenaShell #editor { position: absolute !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100% !important; height: 100% !important; visibility: visible !important; opacity: 1 !important; display: block !important; }</style>' + headerHtml + mainHtml;
    document.body.appendChild(shell);

    if (!tourneyMode && workspaceNode) {
      var wsSlot = document.getElementById('baWorkspaceSlot');
      workspaceNode.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;visibility:visible;opacity:1;';
      wsSlot.appendChild(workspaceNode);
      setTimeout(function(){ if (root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.resize) root.ThinkaBlocklyBridge.resize(); }, 150);
      function resizeWs() {
        if (root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.resize) {
          try { root.ThinkaBlocklyBridge.resize(); } catch (e) {}
        }
      }
      setTimeout(resizeWs, 80);
      setTimeout(resizeWs, 300);
      root.addEventListener('resize', resizeWs);
    }

    var STAGE_W = tourneyMode ? 680 : 540;
    var STAGE_H = tourneyMode ? 480 : 458;
    // Tutor Level 1 is target practice (as in Classic Pond): Player Bot and
    // a still Target Bot; the child's cannon(angle, range) fires one tag ring.
    var practice = tutor && !tourneyMode && levelNum === 1;
    var PRACTICE_PLAYER = {x: 50, y: 30};
    var PRACTICE_TARGET = {x: 50, y: 70};
    var practiceWon = false;
    var practiceShot = null;
    // Pond units (0-100, y up) on a square centred in the arena.
    var UNIT = (Math.min(STAGE_W, STAGE_H) - 68) / 100;
    function pondToPx(x, y) {
      return {x: (STAGE_W - 100 * UNIT) / 2 + x * UNIT, y: (STAGE_H - 100 * UNIT) / 2 + (100 - y) * UNIT};
    }
    function pxToPond(px, py) {
      return {x: (px - (STAGE_W - 100 * UNIT) / 2) / UNIT, y: 100 - (py - (STAGE_H - 100 * UNIT) / 2) / UNIT};
    }

    var ready = false;
    var matchRunning = true;
    var bots = [];
    var rings = [];
    var sparks = [];
    var winnerName = null;
    var bgGfx, arenaGfx, fxGfx;
    var jsVisible = true;
    var submittedCount = 0;
    var aimTxt = null;
    var nameTags = [];
    var held = false;   // test hook: a free match stands still

    function refreshJsPreview() {
      var pre = document.getElementById('baJsPreview');
      if (pre) {
        pre.textContent = extractWorkspaceCode();
      }
      var rc = document.getElementById('baRosterCount');
      if (rc) {
        var n = classBots().length;
        rc.textContent = '🏆 ' + n + (n === 1 ? ' class bot' : ' class bots') + ' in the tournament';
        rc.setAttribute('aria-label', 'See the class bots (' + n + ')');
      }
      updateAim();
    }

    /* ---------- Live aim preview (Cycle 12) ----------
     * Malcolm: "Make the beam adjust as you change the code to show where you
     * will be firing". Before Start Match, the child's code runs at once (no
     * animation, at most 20000 steps) up to its first action, and the arena
     * shows it: one beam from the cannon to where the tag ring lands, with
     * the angle written beside the bot; a swim shows the way the bot will go.
     */
    var aim = null;
    var aimCode = null;
    var atStart = true;
    var aimSeen = 0;

    function currentCode() {
      try { return root.ThinkaBlocklyJs ? String(root.ThinkaBlocklyJs() || '') : ''; } catch (e) { return ''; }
    }

    function firstAction(code) {
      var Interp = root.Interpreter;
      if (!Interp) return {kind: 'loading'};
      var me = practice ? PRACTICE_PLAYER : drillDef.player;
      var foe = practice ? PRACTICE_TARGET : drillDef.foe;
      var out = null;
      var it;
      try {
        it = new Interp(code, function(i, g) {
          function nat(name, fn) { i.setProperty(g, name, i.createNativeFunction(fn)); }
          function first(a) { if (!out) out = a; }
          nat('__step', function() {});
          nat('cannon', function(deg, range) { first({kind: 'cannon', deg: Number(deg) || 0, range: Number(range) || 0}); return true; });
          nat('scan', function(deg) {
            // Same radar as the match: Level 1 target practice has none.
            if (practice) return Infinity;
            deg = Number(deg) || 0;
            return angleGap(angleTo(me, foe), deg) <= 7.5 ? Math.hypot(foe.x - me.x, foe.y - me.y) : Infinity;
          });
          nat('swim', function(deg) { first({kind: 'swim', deg: Number(deg) || 0}); });
          nat('drive', function(deg) { first({kind: 'swim', deg: Number(deg) || 0}); });
          nat('stop', function() { first({kind: 'stop'}); });
          nat('getX', function() { return me.x; });
          nat('getY', function() { return me.y; });
          nat('loc_x', function() { return me.x; });
          nat('loc_y', function() { return me.y; });
          nat('damage', function() { return me.damage || 0; });
          nat('health', function() { return 100 - (me.damage || 0); });
          nat('speed', function() { return 0; });
          nat('log', function() {});
        });
      } catch (e) {
        return {kind: 'error'};
      }
      try {
        for (var k = 0; k < 20000 && !out; k++) {
          if (!it.step()) break;
        }
      } catch (e) {
        return {kind: 'error'};
      }
      return out || {kind: 'none'};
    }

    /** Where a ray from px point p at deg (y up) leaves the arena (pond units 0-100). */
    function rayEnd(me, deg, maxLen) {
      var rad = deg * Math.PI / 180;
      var dx = Math.cos(rad), dy = Math.sin(rad);
      var t = maxLen;
      if (dx > 1e-6) t = Math.min(t, (100 - me.x) / dx);
      if (dx < -1e-6) t = Math.min(t, (0 - me.x) / dx);
      if (dy > 1e-6) t = Math.min(t, (100 - me.y) / dy);
      if (dy < -1e-6) t = Math.min(t, (0 - me.y) / dy);
      t = Math.max(0, t);
      return {x: me.x + dx * t, y: me.y + dy * t};
    }

    function updateAim(force) {
      if (!(practice || drillDef)) { aim = null; return; }
      var code = currentCode();
      if (!force && code === aimCode) return;
      var changed = aimCode !== null && code !== aimCode;
      aimCode = code;
      // Changing the code after a match puts the bots back at the start, so
      // the beam always shows the next shot from where it will be fired.
      if (changed && !matchRunning && !atStart && ready) {
        if (practice) initPractice(false);
        else initDrill(false);
      }
      var act = firstAction(code);
      if (act.kind === 'loading') {
        aimCode = null;
        setTimeout(function() { updateAim(); }, 200);
        return;
      }
      var me = practice ? PRACTICE_PLAYER : drillDef.player;
      var foe = practice ? PRACTICE_TARGET : drillDef.foe;
      var from = pondToPx(me.x, me.y);
      aimSeen++;
      if (act.kind === 'cannon') {
        var range = practice ? Math.max(0, act.range) : Math.max(0, Math.min(70, act.range));
        var rad = act.deg * Math.PI / 180;
        // Level 1 rings stop at the arena wall; drill rings fly their range.
        var end = practice ? rayEnd(me, act.deg, range) : {x: me.x + Math.cos(rad) * range, y: me.y + Math.sin(rad) * range};
        var miss = Math.hypot(end.x - foe.x, end.y - foe.y);
        // A drill ring that would land past the arena wall: the beam stops at the wall.
        var shown = rayEnd(me, act.deg, range);
        var out = Math.hypot(shown.x - end.x, shown.y - end.y) > 0.5;
        aim = {kind: 'cannon', deg: act.deg, range: act.range, from: from, to: pondToPx(shown.x, shown.y),
          land: {x: end.x, y: end.y}, out: out, hit: !out && miss <= (practice ? 8 : 7)};
      } else if (act.kind === 'swim') {
        var stopAt = rayEnd(me, act.deg, 200);
        aim = {kind: 'swim', deg: act.deg, from: from, to: pondToPx(stopAt.x, stopAt.y)};
      } else {
        aim = {kind: act.kind, from: from};
      }
      if (atStart && bots[0] && aim.deg != null) bots[0].scanAngle = -aim.deg;
    }

    function normDeg(d) { return ((d % 360) + 360) % 360; }

    /** The beam from the cannon to the landing spot, the angle, and a landing ring. */
    function drawAim(g) {
      var show = aim && atStart && !matchRunning && (aim.kind === 'cannon' || aim.kind === 'swim');
      if (aimTxt) aimTxt.setVisible(!!show);
      if (!show) return;
      var t = Date.now();
      var fx = aim.from.x, fy = aim.from.y, tx = aim.to.x, ty = aim.to.y;
      var len = Math.hypot(tx - fx, ty - fy);
      var ux = len ? (tx - fx) / len : 1, uy = len ? (ty - fy) / len : 0;
      var swim = aim.kind === 'swim';
      var col = swim ? 0x14B8A6 : 0xFF5A1F;
      // Angle: a faint 0° line to the right, an arc round to the aim, the number.
      var d = normDeg(aim.deg);
      g.lineStyle(2, 0x8E86A0, 0.6);
      g.lineBetween(fx + 20, fy, fx + 46, fy);
      if (d > 0.5) {
        g.lineStyle(3, 0xFFC233, 0.95);
        g.beginPath();
        if (d <= 180) g.arc(fx, fy, 34, 0, -d * Math.PI / 180, true);
        else g.arc(fx, fy, 34, 0, (360 - d) * Math.PI / 180, false);
        g.strokePath();
      }
      if (aimTxt) {
        // The number sits inside the arc, kept clear of the beam itself.
        var back = 360 - d;
        var midDeg = d <= 180 ? (d < 40 ? d + 40 : d / 2) : (back < 40 ? -(back + 40) : -back / 2);
        var mid = midDeg * Math.PI / 180;
        var lx = fx + Math.cos(mid) * 58, ly = fy - Math.sin(mid) * 58;
        aimTxt.setText(Math.round(d) + '°');
        aimTxt.setPosition(Math.max(24, Math.min(STAGE_W - 24, lx)), Math.max(16, Math.min(STAGE_H - 16, ly)));
      }
      if (len < 2) return;
      // The beam: a soft glow, a bright core, and dots running towards the landing spot.
      g.lineStyle(12, col, 0.2);
      g.lineBetween(fx, fy, tx, ty);
      g.lineStyle(3, swim ? 0x9FF5EA : 0xFFE3A3, 0.95);
      g.lineBetween(fx + ux * 18, fy + uy * 18, tx, ty);
      var off = (t / 14) % 22;
      for (var s = 18 + off; s < len - 6; s += 22) {
        g.fillStyle(0xFFFFFF, 0.9);
        g.fillCircle(fx + ux * s, fy + uy * s, 2.6);
      }
      if (swim) {
        // Arrowhead where the swim would reach the wall.
        var px = -uy, py = ux;
        g.fillStyle(col, 1);
        g.fillTriangle(tx, ty, tx - ux * 16 + px * 9, ty - uy * 16 + py * 9, tx - ux * 16 - px * 9, ty - uy * 16 - py * 9);
        return;
      }
      var pulse = 0.5 + 0.5 * Math.sin(t / 160);
      if (aim.out) {
        // The ring would fly out past the wall: a small splash where it leaves.
        g.lineStyle(3, 0xFFC233, 0.6 + 0.4 * pulse);
        g.strokeCircle(tx, ty, 6 + pulse * 3);
        return;
      }
      // Landing ring: green when the shot will land on the target.
      if (aim.hit) {
        g.fillStyle(0x1FA463, 0.35 + 0.2 * pulse);
        g.fillCircle(tx, ty, 15);
      }
      g.lineStyle(3, aim.hit ? 0x1FA463 : 0x241C35, 1);
      g.strokeCircle(tx, ty, 13 + pulse * 2);
      g.lineBetween(tx - 7, ty, tx + 7, ty);
      g.lineBetween(tx, ty - 7, tx, ty + 7);
    }

    /* ---------- Classmates' tournament code, read-only (Cycle 12) ---------- */

    function esc(t) {
      return String(t == null ? '' : t).replace(/[&<>"']/g, function(c) {
        return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c];
      });
    }

    function findClassBot(id) {
      var list = classBots();
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    }

    function closeClassUi() {
      ['baClassBots', 'baCodeViewer'].forEach(function(id) {
        var el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
    }

    function noCopy(el) {
      ['copy', 'cut', 'contextmenu', 'dragstart'].forEach(function(evt) {
        el.addEventListener(evt, function(e) { e.preventDefault(); });
      });
    }

    /** Read-only view of one classmate's submitted bot: their name and code. */
    function openBotCode(bot) {
      if (!bot) return;
      closeClassUi();
      var lines = String(bot.code || '').replace(/\r/g, '').split('\n');
      var rows = lines.map(function(line, i) {
        return '<div style="display:flex;gap:10px;"><span style="flex:0 0 26px;text-align:right;color:#8E86A0;">' + (i + 1) +
          '</span><span style="white-space:pre-wrap;word-break:break-word;">' + (esc(line) || ' ') + '</span></div>';
      }).join('');
      var wrap = document.createElement('div');
      wrap.id = 'baCodeViewer';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('aria-label', bot.name + '’s bot code');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:4000;background:rgba(36,28,53,0.45);display:flex;align-items:center;justify-content:center;';
      wrap.innerHTML =
        '<div style="width:min(560px,92vw);max-height:84vh;display:flex;flex-direction:column;background:#FFFFFF;border:3px solid #241C35;border-radius:18px;box-shadow:0 6px 0 #241C35;overflow:hidden;">' +
          '<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:#FFF3CC;border-bottom:2px solid #241C35;">' +
            '<span style="font-size:26px;" aria-hidden="true">🤖</span>' +
            '<div style="flex:1;min-width:0;">' +
              '<div id="baCodeViewerName" style="font-family:Bricolage Grotesque,sans-serif;font-weight:800;font-size:20px;color:#241C35;white-space:normal;line-height:1.2;">' + esc(bot.name) + (bot.mine ? ' (you)' : '') + '</div>' +
            '</div>' +
            '<span style="padding:3px 10px;border-radius:999px;background:#ECE6FF;border:2px solid #241C35;font-size:14px;font-weight:800;color:#241C35;">👀 Look only</span>' +
          '</div>' +
          '<pre id="baCodeViewerCode" aria-readonly="true" style="margin:0;padding:12px 14px;flex:0 1 auto;max-height:52vh;overflow:auto;background:#F2EADB;color:#241C35;font-family:JetBrains Mono,ui-monospace,SFMono-Regular,monospace;font-size:16px;line-height:1.45;user-select:none;-webkit-user-select:none;">' + rows + '</pre>' +
          '<div style="display:flex;justify-content:flex-end;padding:10px 14px;border-top:2px solid #241C35;background:#FFFFFF;">' +
            '<button type="button" id="baCodeViewerClose" class="tk-p-ember" style="height:42px;padding:0 18px;border-radius:12px;border:2px solid #241C35;background:#FF5A1F;color:#241C35;font-weight:800;font-size:16px;cursor:pointer;box-shadow:0 3px 0 #241C35;">Close</button>' +
          '</div>' +
        '</div>';
      shell.appendChild(wrap);
      noCopy(wrap.querySelector('#baCodeViewerCode'));
      wrap.addEventListener('click', function(e) { if (e.target === wrap) closeClassUi(); });
      wrap.querySelector('#baCodeViewerClose').addEventListener('click', closeClassUi);
      wrap.querySelector('#baCodeViewerClose').focus();
      TP.sfx('click');
    }

    /** The class's bots in a list: tap one to see its code. */
    function openClassBots() {
      closeClassUi();
      var list = classBots();
      var box = document.createElement('div');
      box.id = 'baClassBots';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', 'Class bots');
      box.style.cssText = 'position:fixed;top:60px;right:14px;z-index:3900;width:330px;max-height:calc(100vh - 80px);display:flex;flex-direction:column;background:#FFFFFF;border:3px solid #241C35;border-radius:16px;box-shadow:0 5px 0 #241C35;overflow:hidden;';
      var rows = list.map(function(b) {
        return '<button type="button" class="tk-p-white ba-bot-row" data-ba-bot="' + esc(b.id) + '" style="box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:50px;padding:6px 12px;border:0;border-bottom:2px solid #F2EADB;background:#FFFFFF;color:#241C35;text-align:left;cursor:pointer;font-weight:800;font-size:16px;">' +
          '<span aria-hidden="true" style="font-size:22px;">🤖</span><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(b.name) + (b.mine ? ' (you)' : '') + '</span>' +
          '<span style="color:#FF5A1F;font-size:14px;white-space:nowrap;">See code →</span></button>';
      }).join('');
      box.innerHTML =
        '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:#F2EADB;border-bottom:2px solid #241C35;">' +
          '<strong style="font-size:16px;color:#241C35;">🏆 Class bots</strong>' +
          '<button type="button" id="baClassBotsClose" class="tk-p-white" aria-label="Close" style="width:34px;height:34px;border-radius:10px;border:2px solid #241C35;background:#FFFFFF;font-weight:800;font-size:16px;cursor:pointer;">×</button>' +
        '</div>' +
        (list.length ? '<div style="overflow:auto;">' + rows + '</div>' :
          '<div style="padding:14px 12px;display:flex;flex-direction:column;gap:10px;font-size:16px;font-weight:700;color:#241C35;">' +
            '<span>No class bots yet. Be the first!</span>' +
            (tourneyMode ? '' : '<button type="button" id="baClassBotsSubmit" class="tk-p-fyn" style="height:42px;border-radius:12px;border:2px solid #241C35;background:#1FA463;color:#FFFFFF;font-weight:800;font-size:16px;cursor:pointer;">🏆 Submit my bot</button>') +
          '</div>');
      shell.appendChild(box);
      box.querySelector('#baClassBotsClose').addEventListener('click', closeClassUi);
      var sub = box.querySelector('#baClassBotsSubmit');
      if (sub) sub.addEventListener('click', function() { closeClassUi(); document.getElementById('baSubmitBtn').click(); });
      Array.prototype.forEach.call(box.querySelectorAll('[data-ba-bot]'), function(btn) {
        btn.addEventListener('click', function() { openBotCode(findClassBot(btn.getAttribute('data-ba-bot'))); });
      });
      TP.sfx('click');
    }

    /** A bot on the arena or in the lineup was tapped: show a classmate's code. */
    function tapBot(b) {
      if (!b || !b.classmate) return false;
      openBotCode(findClassBot(b.entryId) || {name: b.name, code: b.code || ''});
      return true;
    }

    function renderScoreboard() {
      var board = document.getElementById('baScoreboard');
      if (!board) return;
      board.innerHTML = bots.map(function(b) {
        var pct = Math.max(0, Math.round(b.shield));
        var dim = pct <= 0 ? 'opacity:0.55;' : '';
        var tap = b.classmate ? ' role="button" tabindex="0" data-ba-tile="' + bots.indexOf(b) + '" title="See ' + esc(b.name) + '’s code" aria-label="See ' + esc(b.name) + '’s code"' : '';
        return '<div' + tap + ' style="background:#FFFFFF;border:2px solid #241C35;border-radius:10px;padding:6px 8px;box-shadow:0 2px 0 #241C35;' + (b.classmate ? 'cursor:pointer;' : '') + dim + '">' +
          '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:6px;font-size:14px;font-weight:800;color:#241C35;">' +
            '<span style="flex:1;min-width:0;white-space:normal;overflow:visible;line-height:1.2;">' + (b.classmate ? '👀 ' : '') + esc(b.name) + '</span>' +
            '<span style="flex:0 0 auto;">' + pct + '%</span>' +
          '</div>' +
          '<div style="height:8px;border-radius:999px;background:#F2EADB;border:1.5px solid #241C35;margin-top:4px;overflow:hidden;">' +
            '<div style="height:100%;width:' + pct + '%;background:' + b.color.css + ';border-radius:999px;"></div>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    /** Run the child's code once and collect its cannon(angle, range) shots. */
    function practiceShots() {
      var shots = [];
      var calls = 0;
      function count() { if (++calls > 50) throw new Error('stop'); }
      try {
        var fn = new Function('cannon', 'scan', 'swim', 'drive', 'stop', 'speed', 'damage', 'health',
            'loc_x', 'loc_y', 'getX', 'getY', extractWorkspaceCode());
        fn(function(deg, range) { count(); shots.push({deg: Number(deg) || 0, range: Number(range) || 0}); },
          function() { count(); return Infinity; }, count, count, count,
          function() { count(); return 0; }, function() { count(); return 0; }, function() { count(); return 100; },
          function() { count(); return PRACTICE_PLAYER.x; }, function() { count(); return PRACTICE_PLAYER.y; },
          function() { count(); return PRACTICE_PLAYER.x; }, function() { count(); return PRACTICE_PLAYER.y; });
      } catch (e) {}
      return shots;
    }

    function setBanner(text) {
      var banner = document.getElementById('baStatusBanner');
      if (banner) banner.textContent = text;
    }

    function initPractice(fire) {
      rings = [];
      sparks = [];
      winnerName = null;
      practiceWon = false;
      var p = pondToPx(PRACTICE_PLAYER.x, PRACTICE_PLAYER.y);
      var t = pondToPx(PRACTICE_TARGET.x, PRACTICE_TARGET.y);
      bots = [
        {id: 'local-player', name: getSignedInStudentName(), isAI: false, still: true, color: BOT_COLORS[0],
          x: p.x, y: p.y, vx: 0, vy: 0, scanAngle: -90, shield: 100, cooldown: 0, phase: 0},
        {id: 'target', name: 'Target Bot', isAI: true, still: true, color: BOT_COLORS[2],
          x: t.x, y: t.y, vx: 0, vy: 0, scanAngle: 90, shield: 100, cooldown: 0, phase: 0}
      ];
      matchRunning = false;
      atStart = true;
      if (aim && aim.deg != null) bots[0].scanAngle = -aim.deg;
      renderScoreboard();
      if (!fire) {
        setBanner('🎯 Target practice! Aim your cannon at Target Bot, then press Start Match.');
        return;
      }
      var shot = practiceShots()[0];
      var TT = root.ThinkaTutorial;
      if (TT && TT.cancelAutoAdvance) {
        TT.cancelAutoAdvance();
        TT.clearRunHighlights();
      }
      if (!shot) {
        if (TT && TT.noteRun) TT.noteRun(false, 1);
        setBanner(WORDS.noCannon);
        TP.sfx('miss');
        if (TT && TT.showFailureNudge) {
          TT.showFailureNudge({container: '#baWorkspaceSlot', message: typed ? 'Your bot has no cannon line yet.' : 'Your bot has no cannon block yet.',
            tip: WORDS.addCannon});
        }
        return;
      }
      // Light up the cannon block while its tag ring flies.
      var cannonBlock = TT && TT.blockly ? TT.blockly.ofType('pond_cannon')[0] : null;
      practiceShot = {deg: shot.deg, range: shot.range, id: cannonBlock ? cannonBlock.node.id : null};
      if (practiceShot.id) {
        TT.blockly.tagProgram();
        TT.blockly.runStep(practiceShot.id, '#baWorkspaceSlot');
      }
      var rad = shot.deg * Math.PI / 180;
      bots[0].scanAngle = -shot.deg;
      atStart = false;
      rings.push({
        owner: 'local-player', color: bots[0].color.hex, practice: true,
        x: p.x, y: p.y, vx: Math.cos(rad) * 4.4, vy: -Math.sin(rad) * 4.4,
        dist: 0, max: Math.max(0, shot.range) * UNIT, life: 99
      });
      matchRunning = true;
      setBanner('🚀 Tag ring away: angle ' + Math.round(shot.deg) + '°, range ' + Math.round(shot.range) + '!');
    }

    function stepPractice(dt) {
      for (var r = rings.length - 1; r >= 0; r--) {
        var rg = rings[r];
        var stepLen = Math.hypot(rg.vx, rg.vy) * (dt * 60);
        var left = rg.max - rg.dist;
        var k = stepLen > left ? (left / stepLen) : 1;
        rg.x += rg.vx * (dt * 60) * k;
        rg.y += rg.vy * (dt * 60) * k;
        rg.dist += stepLen * k;
        var out = rg.x < 10 || rg.x > STAGE_W - 10 || rg.y < 10 || rg.y > STAGE_H - 10;
        if (rg.dist < rg.max - 0.01 && !out) continue;
        rings.splice(r, 1);
        matchRunning = false;
        sparks.push({x: rg.x, y: rg.y, color: rg.color, life: 1});
        var land = pxToPond(rg.x, rg.y);
        var miss = Math.hypot(land.x - PRACTICE_TARGET.x, land.y - PRACTICE_TARGET.y);
        if (miss <= 8) {
          bots[1].shield = 0;
          practiceWon = true;
          renderScoreboard();
          TP.sfx('win');
          setBanner('🎯 Bullseye! Your tag ring hit Target Bot. Level 1 done!');
          try { root.localStorage.setItem('pond-tutor1', extractWorkspaceCode()); } catch (e) {}
          if (root.ThinkaTutorial) root.ThinkaTutorial.win();
          var TTw = root.ThinkaTutorial;
          if (TTw && TTw.noteRun) TTw.noteRun(true, 1);
          if (TTw && TTw.showWinAutoAdvance) {
            TTw.clearRunHighlights();
            var e1 = effortFor();
            TTw.showWinAutoAdvance({
              level: 1, nextLevel: 2, isFinal: false,
              blocks: e1.used, par: e1.par, measure: e1.measure, app: 'botarena',
              cheer: 'Bullseye! You solved Level 1!',
              onNext: function() {
                var params = new URLSearchParams(location.search);
                params.set('level', '2');
                location.href = location.pathname.split('/').pop() + '?' + params.toString();
              }
            });
          }
        } else {
          TP.sfx('miss');
          if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(false, 1);
          setBanner('Close! The ring landed at x ' + Math.round(land.x) + ', y ' + Math.round(land.y) +
              '. Target Bot is at x 50, y 70: straight up ↑ (90°), 40 away.');
          var TTm = root.ThinkaTutorial;
          if (TTm && TTm.showFailureNudge) {
            var ps = practiceShot || {deg: 0, range: 0};
            var wrongWay = Math.abs(((ps.deg - 90) % 360 + 540) % 360 - 180) > 6;
            TTm.blockly.highlight(null);
            TTm.setRunningStep(null);
            TTm.showFailureNudge({stepEl: ps.id ? TTm.blockly.svg(ps.id) : null, container: '#baWorkspaceSlot',
              message: wrongWay ? 'Almost! The shot flew off to the side of Target Bot.' :
                (ps.range < 40 ? 'The shot landed short of Target Bot.' : 'The shot flew past Target Bot.'),
              tip: wrongWay ? 'Target Bot is straight up ↑: set the angle to 90°.' :
                'Target Bot is 40 away: set the range to 40.'});
          }
        }
      }
    }

    /* ---------- Tutor Levels 2-10: real drills (as in Classic Pond Tutor) ---------- */
    // Pond units: 0-100, y up. Each drill has the child's bot and one other
    // bot; the child's code runs step by step (JS-Interpreter), so loops
    // like "while (true)" work and every block that runs lights up.
    var DRILLS = {
      2: {player: {x: 70, y: 50}, foe: {name: 'Target Bot', x: 20, y: 50, damage: 99, kind: 'still'}},
      3: {player: {x: 20, y: 20}, foe: {name: 'Target Bot', x: 62.43, y: 62.43, damage: 0, kind: 'still'}},
      4: {player: {x: 50, y: 80}, foe: {name: 'Target Bot', x: 50, y: 20, damage: 0, kind: 'still'}},
      5: {player: {x: 90, y: 50}, foe: {name: 'Swing Bot', x: 50, y: 50, damage: 0, kind: 'swing'}},
      6: {player: {x: 10, y: 50}, foe: {name: 'Swing Bot', x: 50, y: 50, damage: 0, kind: 'swing'}},
      7: {player: {x: 20, y: 80}, foe: {name: 'Target Bot', x: 80, y: 20, damage: 99, kind: 'still'}},
      8: {player: {x: 50, y: 90}, foe: {name: 'Swing Bot', x: 50, y: 10, damage: 99, kind: 'swing', lo: 44, hi: 56}},
      9: {player: {x: 5, y: 50, damage: 99}, foe: {name: 'Target Bot', x: 95, y: 50, damage: 0, kind: 'still'}},
      10: {player: {x: 10, y: 10, damage: 50}, foe: {name: 'Jumpy Bot', x: 40, y: 40, damage: 0, kind: 'jumpy'}}
    };
    var drillDef = tutor && !tourneyMode ? DRILLS[levelNum] || null : null;

    /**
     * One star rule (common/thinka-tutorial.js). Classic Pond Tutor has no
     * par, so each target is a short worked solution: blocks on the block
     * levels (odd), lines of code on the typed levels (even; lines that are
     * only { } or else do not count). build/test_cycle4_stars.js runs each.
     */
    var ARENA_PAR = {1: 1, 2: 1, 3: 3, 4: 2, 5: 4, 6: 2, 7: 1, 8: 1, 9: 10, 10: 3};

    // One-line missions (Cycle 6, ThinkaTutorial.missionLine): verb first, the goal at a glance.
    var ARENA_MISSIONS = {
      1: ['🎯', 'Aim up and tag Target Bot'],
      2: ['🎯', 'Type a cannon shot to the left'],
      3: ['🔁', 'Keep firing until Target Bot is out'],
      4: ['🔁', 'Type a loop that fires down'],
      5: ['📡', 'Scan, then fire at Swing Bot'],
      6: ['📡', 'Scan and fire right in a loop'],
      7: ['🏊', 'Swim into Target Bot to tag it'],
      8: ['🏊', 'Swim down to tag Swing Bot'],
      9: ['🛑', 'Swim right, then stop before bumping'],
      10: ['🐸', 'Find and tag Jumpy Bot']
    };

    // Three-step hints (Cycle 5, ThinkaTutorial.hintButton): a question, the idea, then a small nudge. Never the whole answer.
    var ARENA_HINTS = {
      1: [
        'Where is Target Bot? Which way is it, and how far?',
        'The cannon needs two numbers: the angle (which way) and the range (how far).',
        {say: 'Target Bot is straight up ↑. That is 90°.', glow: 'Pond'}
      ],
      2: [
        'Target Bot is to the left. Which angle points left?',
        'Type cannon(angle, range); the angle is which way, the range is how far.',
        'Left ← is 180°. Now work out how far away it is.'
      ],
      3: [
        'Target Bot needs lots of hits. Will one shot be enough?',
        'A “repeat while true” loop keeps doing something forever.',
        {say: 'Put your cannon inside the loop. It points up and right ↗.', glow: 'Loops'}
      ],
      4: [
        'How many times does your cannon need to fire?',
        'while (true) { … } runs the code inside again and again.',
        'Target Bot is straight down ↓. Which angle is that?'
      ],
      5: [
        'Swing Bot moves. How can you know how far away it is each time?',
        'scan(angle) gives back the distance to a bot in that direction.',
        {say: 'Use scan as the range in your cannon, inside a loop.', glow: 'Pond'}
      ],
      6: [
        'Swing Bot is to the right. Which angle is that?',
        'cannon(angle, scan(angle)) aims and measures at the same time.',
        'Right → is 0°. Keep it firing with while (true).'
      ],
      7: [
        'Target Bot is too far for the cannon. How else can you reach it?',
        'swim(angle) moves your bot that way. Bumping into a bot tags it.',
        {say: 'Target Bot is down and to the right ↘. Find that angle.', glow: 'Pond'}
      ],
      8: [
        'Swing Bot is far below. Can the cannon reach it?',
        'swim(angle) keeps your bot moving until it bumps.',
        'Straight down ↓ is 270°.'
      ],
      9: [
        'Bumping this bot would knock you out. When should you stop?',
        'Check getX() while you swim. Stop when you are close enough.',
        {say: 'Swim right → while x is less than 50. Then stop.', glow: 'Logic'}
      ],
      10: [
        'Jumpy Bot moves when it is hit. How will you find it again?',
        'scan tells you how far away it is. Swim closer when it is far.',
        'If scan says more than 70, swim towards it. Else, fire.'
      ]
    };

    function codeLines(src) {
      return String(src || '').split('\n').filter(function(line) {
        var t = line.replace(/\/\/.*$/, '').trim();
        return t && !/^[{}\s;]*(else)?[{}\s;]*$/.test(t);
      }).length;
    }

    function effortFor() {
      var par = tutor && !tourneyMode ? ARENA_PAR[levelNum] || null : null;
      if (!hasBlocklySvg) {
        return {used: codeLines(root.ThinkaBlocklyJs ? root.ThinkaBlocklyJs() : ''), par: par,
          measure: {one: 'line', many: 'lines'}};
      }
      var b = root.ThinkaBlocklyBridge;
      var n = 0;
      try { n = b && b.blockCount ? b.blockCount() : 0; } catch (e) {}
      return {used: n, par: par, measure: null};
    }
    var drill = null;        // playback of the last Start Match
    var drillWon = false;
    var drillWait = 0;
    var textLevel = !hasBlocklySvg;

    /** Plain JS for the child's blocks, with a marker before every block. */
    function blocksToJs() {
      var B = root.ThinkaTutorial && root.ThinkaTutorial.blockly;
      var prog = B ? B.program() : [];
      function input(node, name) { var v = node.inputs && node.inputs[name]; return v && v[0]; }
      function expr(node) {
        if (!node) return '0';
        var f = node.fields || {};
        switch (node.type) {
          case 'pond_math_number': case 'math_number': return String(Number(f.NUM) || 0);
          case 'pond_scan': return 'scan(' + expr(input(node, 'DEGREE')) + ')';
          case 'pond_getX': case 'pond_loc_x': return 'getX()';
          case 'pond_getY': case 'pond_loc_y': return 'getY()';
          case 'pond_health': return 'health()';
          case 'pond_speed': return 'speed()';
          case 'logic_boolean': return f.BOOL === 'FALSE' ? 'false' : 'true';
          case 'logic_negate': return '!(' + expr(input(node, 'BOOL')) + ')';
          case 'logic_compare': {
            var op = {EQ: '==', NEQ: '!=', LT: '<', LTE: '<=', GT: '>', GTE: '>='}[f.OP] || '==';
            return '(' + expr(input(node, 'A')) + ' ' + op + ' ' + expr(input(node, 'B')) + ')';
          }
          case 'logic_operation':
            return '(' + expr(input(node, 'A')) + (f.OP === 'OR' ? ' || ' : ' && ') + expr(input(node, 'B')) + ')';
          default: return '0';
        }
      }
      function stmts(list) {
        return (list || []).map(function(node) {
          var mark = '__step(' + JSON.stringify(node.id) + ');\n';
          var f = node.fields || {};
          switch (node.type) {
            case 'pond_cannon': return mark + 'cannon(' + expr(input(node, 'DEGREE')) + ', ' + expr(input(node, 'RANGE')) + ');\n';
            case 'pond_swim': return mark + 'swim(' + expr(input(node, 'DEGREE')) + ');\n';
            case 'pond_stop': return mark + 'stop();\n';
            case 'controls_whileUntil':
              return mark + 'while (' + (f.MODE === 'UNTIL' ? '!' : '') + '(' + expr(input(node, 'BOOL')) + ')) {\n' +
                mark + stmts(node.inputs && node.inputs.DO) + '}\n';
            case 'controls_if': {
              var out = mark;
              for (var k = 0; k < 20; k++) {
                if (!node.inputs || !(('IF' + k) in node.inputs)) {
                  if (k === 0) out += 'if (false) {}\n';
                  break;
                }
                out += (k ? ' else if (' : 'if (') + expr(input(node, 'IF' + k)) + ') {\n' + stmts(node.inputs['DO' + k]) + '}';
              }
              if (node.inputs && node.inputs.ELSE) out += ' else {\n' + stmts(node.inputs.ELSE) + '}';
              return out + '\n';
            }
            default: return mark;
          }
        }).join('');
      }
      return prog.map(function(stack) { return stmts(stack); }).join('\n');
    }

    function angleTo(a, b) {
      var d = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      return (d + 360) % 360;
    }
    function angleGap(a, b) {
      var d = Math.abs(((a - b) % 360 + 540) % 360 - 180);
      return d;
    }

    /** Run the drill to the end and record frames for playback. */
    function simulateDrill(def) {
      var p = {x: def.player.x, y: def.player.y, dmg: def.player.damage || 0, deg: 0, speed: 0, aim: 90, reload: 0};
      var foe = {x: def.foe.x, y: def.foe.y, dmg: def.foe.damage || 0, deg: 0, speed: 0, west: false, scared: 0, lastDmg: def.foe.damage || 0};
      var missiles = [], booms = [], frames = [], shots = [];
      var hits = 0, curId = null, lastAction = null, finished = false, yielded = false, err = null;
      var bumpedFoe = false;
      var code = textLevel ? (root.ThinkaBlocklyJs ? root.ThinkaBlocklyJs() : '') : blocksToJs();
      var Interp = root.Interpreter;
      var interp = null;
      if (!Interp) return {outcome: 'loading', frames: [], shots: []};
      try {
        interp = new Interp(code, function(it, g) {
          function nat(name, fn) { it.setProperty(g, name, it.createNativeFunction(fn)); }
          nat('__step', function(id) { curId = String(id); });
          nat('cannon', function(deg, range) {
            yielded = true;
            lastAction = curId;
            deg = Number(deg) || 0;
            range = Math.max(0, Math.min(70, Number(range) || 0));
            p.aim = deg;
            if (p.reload > 0) return false;
            p.reload = 50;
            missiles.push({x: p.x, y: p.y, deg: deg, range: range, dist: 0});
            shots.push({deg: deg, range: range, from: {x: p.x, y: p.y}, at: {x: foe.x, y: foe.y}});
            return true;
          });
          nat('scan', function(deg) {
            yielded = true;
            deg = Number(deg) || 0;
            p.aim = deg;
            if (foe.dmg >= 100) return Infinity;
            var d = Math.hypot(foe.x - p.x, foe.y - p.y);
            return angleGap(angleTo(p, foe), deg) <= 7.5 ? d : Infinity;
          });
          nat('swim', function(deg, speed) {
            yielded = true;
            lastAction = curId;
            p.deg = Number(deg) || 0;
            p.speed = speed === undefined ? 50 : Math.max(0, Math.min(100, Number(speed) || 0));
            p.aim = p.deg;
          });
          nat('drive', function(deg, speed) {
            yielded = true;
            p.deg = Number(deg) || 0;
            p.speed = speed === undefined ? 50 : Math.max(0, Math.min(100, Number(speed) || 0));
          });
          nat('stop', function() { yielded = true; lastAction = curId; p.speed = 0; });
          nat('getX', function() { return p.x; });
          nat('getY', function() { return p.y; });
          nat('loc_x', function() { return p.x; });
          nat('loc_y', function() { return p.y; });
          nat('damage', function() { return p.dmg; });
          nat('health', function() { return 100 - p.dmg; });
          nat('speed', function() { return p.speed; });
          nat('log', function() {});
        });
      } catch (e) {
        return {outcome: 'error', frames: [], shots: []};
      }

      function hurt(bot, n) { bot.dmg = Math.min(100, bot.dmg + n); }
      var TICKS = 1500;
      var outcome = 'timeout';
      for (var t = 0; t < TICKS; t++) {
        // 1. The child's code runs until it does one bot action.
        if (!finished) {
          yielded = false;
          for (var k = 0; k < 400 && !yielded; k++) {
            try {
              if (!interp.step()) { finished = true; break; }
            } catch (e) { err = e; finished = true; break; }
          }
          if (err) { outcome = 'error'; break; }
        }
        // 2. Bots move.
        if (p.reload > 0) p.reload--;
        var pv = p.speed / 100 * 0.6;
        p.x += Math.cos(p.deg * Math.PI / 180) * pv;
        p.y += Math.sin(p.deg * Math.PI / 180) * pv;
        if (p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100) {
          p.x = Math.max(0, Math.min(100, p.x));
          p.y = Math.max(0, Math.min(100, p.y));
          if (p.speed > 0) hurt(p, 10);
          p.speed = 0;
        }
        if (foe.dmg < 100) {
          if (def.foe.kind === 'swing') {
            if (foe.west && foe.x < (def.foe.lo || 25)) foe.west = false;
            else if (!foe.west && foe.x > (def.foe.hi || 75)) foe.west = true;
            foe.x += (foe.west ? -1 : 1) * 0.15;
          } else if (def.foe.kind === 'jumpy') {
            if (foe.dmg !== foe.lastDmg) { foe.lastDmg = foe.dmg; foe.scared = 50; }
            if (foe.scared > 0) {
              foe.scared--;
              foe.x = Math.max(0, Math.min(100, foe.x + Math.cos(Math.PI / 4) * 0.4));
              foe.y = Math.max(0, Math.min(100, foe.y + Math.sin(Math.PI / 4) * 0.4));
            }
          }
        }
        // 3. Bumping into the other bot tags both of you.
        if (foe.dmg < 100 && Math.hypot(foe.x - p.x, foe.y - p.y) < 7) {
          hurt(foe, 34);
          hurt(p, 34);
          bumpedFoe = true;
          var back = Math.atan2(p.y - foe.y, p.x - foe.x);
          p.x += Math.cos(back) * 3;
          p.y += Math.sin(back) * 3;
          p.speed = 0;
        }
        // 4. Tag rings fly and pop at their range.
        for (var m = missiles.length - 1; m >= 0; m--) {
          var ms = missiles[m];
          var step = Math.min(2, ms.range - ms.dist);
          ms.x += Math.cos(ms.deg * Math.PI / 180) * step;
          ms.y += Math.sin(ms.deg * Math.PI / 180) * step;
          ms.dist += step;
          if (ms.dist >= ms.range - 0.001) {
            missiles.splice(m, 1);
            booms.push({x: ms.x, y: ms.y, life: 1});
            var d = Math.hypot(foe.x - ms.x, foe.y - ms.y);
            if (foe.dmg < 100 && d <= 7) {
              hurt(foe, d <= 4 ? 34 : 20);
              hits++;
            }
          }
        }
        if (t % 2 === 0) {
          frames.push({px: p.x, py: p.y, aim: p.aim, pd: p.dmg, fx: foe.x, fy: foe.y, fd: foe.dmg,
            ms: missiles.map(function(x) { return {x: x.x, y: x.y}; }), bm: booms.splice(0), id: curId});
        }
        if (foe.dmg >= 100) { outcome = 'win'; break; }
        if (p.dmg >= 100) { outcome = 'tagged'; break; }
        if (finished && !missiles.length && p.speed === 0) { outcome = 'stopped'; break; }
      }
      frames.push({px: p.x, py: p.y, aim: p.aim, pd: p.dmg, fx: foe.x, fy: foe.y, fd: foe.dmg, ms: [], bm: booms.splice(0), id: curId});
      return {outcome: outcome, frames: frames, shots: shots, hits: hits, bumped: bumpedFoe,
        failAt: lastAction || curId, foeLeft: 100 - foe.dmg, moved: Math.hypot(p.x - def.player.x, p.y - def.player.y) > 2};
    }

    /** Plain words: why the drill missed and what to try next. */
    function drillNudge(def, res) {
      var name = def.foe.name;
      var dirs = '0° is right →, 90° is up ↑, 180° is left ←, 270° is down ↓.';
      if (res.outcome === 'error') {
        return {message: 'Thinka Bot could not read your code.', tip: 'Check the brackets ( ) and the ; at the end of each line.'};
      }
      if (res.outcome === 'tagged') {
        return res.bumped ?
          {message: 'Your bot bumped into ' + name + ' and was tagged out.', tip: 'Use “stop” before you get close, then fire the cannon.'} :
          {message: 'Your bot was tagged out.', tip: 'Do not swim into the wall. Stop, then fire from where you are.'};
      }
      var swimLevel = levelNum === 7 || levelNum === 8;
      if (swimLevel && !res.hits) {
        var want = Math.round(angleTo(def.player, def.foe) / 5) * 5;
        return res.moved ?
          {message: 'Your bot swam past ' + name + '.', tip: 'Point “swim” straight at it: try ' + want + '°. ' + dirs} :
          {message: 'Your bot did not swim yet.', tip: 'Use “swim” and point it at ' + name + ' (' + want + '°).'};
      }
      if (!res.shots.length) {
        return {message: 'Your bot did not fire a tag ring yet.', tip: WORDS.addCannon};
      }
      if (!res.hits) {
        var s = res.shots[0];
        var wantDeg = angleTo(s.from, s.at);
        var wantRange = Math.hypot(s.at.x - s.from.x, s.at.y - s.from.y);
        if (angleGap(wantDeg, s.deg) > 6) {
          return {message: 'Almost! The shot flew off to the side of ' + name + '.',
            tip: name + ' is at about ' + Math.round(wantDeg / 5) * 5 + '°. ' + dirs};
        }
        if (def.foe.kind !== 'still' && levelNum >= 5) {
          return {message: 'The shot missed: ' + name + ' moved away.', tip: 'Let scan find the distance: use scan as the range.'};
        }
        return s.range < wantRange ?
          {message: 'The shot landed short of ' + name + '.', tip: 'Make the range bigger: it is about ' + Math.round(wantRange) + ' away.'} :
          {message: 'The shot flew past ' + name + '.', tip: 'Make the range smaller: it is about ' + Math.round(wantRange) + ' away.'};
      }
      return {message: 'You tagged ' + name + ' ' + res.hits + (res.hits === 1 ? ' time' : ' times') + ', but it still has shields.',
        tip: levelNum >= 3 ? 'Put the cannon inside “repeat while true” so it keeps firing.' : 'Fire again, or aim right at the middle of it.'};
    }

    function drillNextUrl(n) {
      try {
        var params = new URLSearchParams(location.search);
        params.set('level', String(n));
        return location.pathname.split('/').pop() + '?' + params.toString();
      } catch (e) {
        return levelHref(n);
      }
    }

    function drillBots(px, py, pd, aim, fx, fy, fd) {
      var a = pondToPx(px, py), b = pondToPx(fx, fy);
      return [
        {id: 'local-player', name: getSignedInStudentName(), isAI: false, still: true, color: BOT_COLORS[0],
          x: a.x, y: a.y, vx: 0, vy: 0, scanAngle: -aim, shield: 100 - pd, cooldown: 0, phase: 0},
        {id: 'target', name: drillDef.foe.name, isAI: true, still: true, color: BOT_COLORS[2],
          x: b.x, y: b.y, vx: 0, vy: 0, scanAngle: 90, shield: 100 - fd, cooldown: 0, phase: 0}
      ];
    }

    function initDrill(fire) {
      var TT = root.ThinkaTutorial;
      if (TT && TT.cancelAutoAdvance) {
        TT.cancelAutoAdvance();
        TT.clearRunHighlights();
      }
      rings = [];
      sparks = [];
      winnerName = null;
      drillWon = false;
      drill = null;
      var def = drillDef;
      bots = drillBots(def.player.x, def.player.y, def.player.damage || 0, 90, def.foe.x, def.foe.y, def.foe.damage || 0);
      matchRunning = false;
      atStart = true;
      if (aim && aim.deg != null) bots[0].scanAngle = -aim.deg;
      renderScoreboard();
      if (!fire) {
        setBanner(WORDS.ready);
        return;
      }
      var res = simulateDrill(def);
      if (res.outcome === 'loading') {
        // The step-by-step code runner loads just after the page; start as
        // soon as it is here.
        setBanner('Getting the arena ready…');
        drillWait = (drillWait || 0) + 1;
        if (drillWait < 40) setTimeout(function() { initDrill(true); }, 150);
        return;
      }
      drillWait = 0;
      if (TT && TT.noteRun) TT.noteRun(res.outcome === 'win', levelNum);
      if (TT && TT.blockly && !textLevel && TT.blockly.tagProgram) TT.blockly.tagProgram();
      // Long matches play faster, so a run never drags on past ~6 seconds.
      drill = {res: res, idx: 0, per: Math.max(1, Math.ceil(res.frames.length / 360)), lastId: null, lastPd: -1, lastFd: -1};
      matchRunning = true;
      atStart = false;
      setBanner('⚡ Your bot is running your plan!');
    }

    function stepDrill() {
      var d = drill;
      if (!d) return;
      var frames = d.res.frames;
      var from = d.idx;
      d.idx = Math.min(frames.length - 1, d.idx + d.per);
      var f = frames[d.idx];
      if (f) {
        bots = drillBots(f.px, f.py, f.pd, f.aim, f.fx, f.fy, f.fd);
        rings = f.ms.map(function(m) { var q = pondToPx(m.x, m.y); return {x: q.x, y: q.y, color: BOT_COLORS[0].hex}; });
        // Pops from every frame we skipped over still show.
        for (var i = from + 1; i <= d.idx; i++) {
          frames[i].bm.forEach(function(b) { var q = pondToPx(b.x, b.y); sparks.push({x: q.x, y: q.y, color: BOT_COLORS[0].hex, life: 1}); });
        }
        if (f.pd !== d.lastPd || f.fd !== d.lastFd) {
          d.lastPd = f.pd;
          d.lastFd = f.fd;
          renderScoreboard();
        }
        var TT = root.ThinkaTutorial;
        if (f.id && f.id !== d.lastId && !textLevel && TT && TT.blockly) {
          d.lastId = f.id;
          TT.blockly.runStep(f.id, '#baWorkspaceSlot');
        }
      }
      if (d.idx >= frames.length - 1) {
        matchRunning = false;
        drill = null;
        endDrill(d.res);
      }
    }

    function endDrill(res) {
      var TT = root.ThinkaTutorial;
      var def = drillDef;
      if (res.outcome === 'win') {
        drillWon = true;
        TP.sfx('win');
        setBanner('🏆 ' + def.foe.name + ' is tagged out! Level ' + levelNum + ' done!');
        try { root.localStorage.setItem('pond-tutor' + levelNum, extractWorkspaceCode()); } catch (e) {}
        var pill = document.querySelector('[data-ba-level="' + levelNum + '"]');
        if (pill) { pill.style.background = '#1FA463'; pill.style.color = '#FFFFFF'; }
        if (!TT || !TT.showWinAutoAdvance) return;
        TT.clearRunHighlights();
        var last = levelNum >= 10;
        var eff = effortFor();
        TT.showWinAutoAdvance({
          level: levelNum, nextLevel: last ? null : levelNum + 1, isFinal: last,
          blocks: eff.used, par: eff.par, measure: eff.measure, app: 'botarena',
          cheer: last ? 'You finished Bot Arena Tutor! Your bot is ready for the arena.' : 'Tagged out! You solved Level ' + levelNum + '!',
          onNext: last ? null : function() { location.href = drillNextUrl(levelNum + 1); }
        });
        return;
      }
      TP.sfx('miss');
      var nd = drillNudge(def, res);
      setBanner(nd.message);
      if (!TT || !TT.showFailureNudge) return;
      if (TT.blockly) TT.blockly.highlight(null);
      TT.setRunningStep(null);
      TT.showFailureNudge({stepEl: !textLevel && TT.blockly ? TT.blockly.svg(res.failAt) : null,
        container: '#baWorkspaceSlot', message: nd.message, tip: nd.tip});
    }

    function initMatch() {
      if (practice) {
        initPractice(ready);
        return;
      }
      if (drillDef) {
        initDrill(ready);
        return;
      }
      rings = [];
      sparks = [];
      winnerName = null;
      var playerEntry = tourneyMode ? null : {
        id: 'local-player',
        name: getSignedInStudentName(),
        isAI: false,
        strategy: 'player',
        code: extractWorkspaceCode()
      };
      var lineup = buildLineup(playerEntry);
      var spawns = [
        {x: STAGE_W * 0.22, y: STAGE_H * 0.25, ang: 35},
        {x: STAGE_W * 0.78, y: STAGE_H * 0.25, ang: 145},
        {x: STAGE_W * 0.22, y: STAGE_H * 0.75, ang: -35},
        {x: STAGE_W * 0.78, y: STAGE_H * 0.75, ang: -145}
      ];
      bots = lineup.map(function(entry, idx) {
        var sp = spawns[idx % spawns.length];
        return {
          id: entry.id || ('bot-' + idx),
          name: entry.name,
          isAI: !!entry.isAI,
          strategy: entry.strategy || 'orbit',
          color: BOT_COLORS[idx % BOT_COLORS.length],
          x: sp.x,
          y: sp.y,
          vx: Math.cos(sp.ang * Math.PI / 180) * 1.4,
          vy: Math.sin(sp.ang * Math.PI / 180) * 1.4,
          scanAngle: sp.ang,
          shield: 100,
          cooldown: 20 + idx * 14,
          phase: idx * 1.6,
          entryId: entry.id || '',
          code: entry.code || '',
          classmate: !!entry.classmate
        };
      });
      matchRunning = true;
      renderScoreboard();
      var banner = document.getElementById('baStatusBanner');
      if (banner) {
        banner.textContent = tourneyMode
          ? 'Match on!'
          : 'Match on!';
      }
    }

    function drawArenaBg() {
      if (!bgGfx) return;
      bgGfx.clear();
      bgGfx.fillStyle(0xFBF6EC, 1);
      bgGfx.fillRect(0, 0, STAGE_W, STAGE_H);
      bgGfx.fillStyle(0xDDF0FE, 0.55);
      bgGfx.fillCircle(STAGE_W / 2, STAGE_H / 2, 188);
      bgGfx.lineStyle(1, 0x241C35, 0.08);
      for (var gx = 36; gx < STAGE_W; gx += 36) bgGfx.lineBetween(gx, 0, gx, STAGE_H);
      for (var gy = 36; gy < STAGE_H; gy += 36) bgGfx.lineBetween(0, gy, STAGE_W, gy);
      bgGfx.lineStyle(3, 0x241C35, 0.28);
      bgGfx.strokeCircle(STAGE_W / 2, STAGE_H / 2, 92);
      bgGfx.strokeCircle(STAGE_W / 2, STAGE_H / 2, 168);
      bgGfx.lineStyle(4, 0x241C35, 0.9);
      bgGfx.strokeRoundedRect(8, 8, STAGE_W - 16, STAGE_H - 16, 14);
    }

    function stepSimulation(dt) {
      var alive = bots.filter(function(b) { return b.shield > 0; });
      if (alive.length <= 1 && !winnerName && bots.length > 0) {
        winnerName = alive.length === 1 ? alive[0].name : 'Draw';
        matchRunning = false;
        var banner = document.getElementById('baStatusBanner');
        if (banner) banner.textContent = '🏆 Winner: ' + winnerName + '! Press Start Match for a rematch.';
        TP.sfx('win');
        return;
      }

      for (var i = 0; i < bots.length; i++) {
        var b = bots[i];
        if (b.shield <= 0) continue;
        b.phase += dt * 1.9;
        b.scanAngle = (b.scanAngle + dt * (85 + i * 18)) % 360;

        // Smooth hover-bot steering
        var steer = Math.sin(b.phase) * 0.04;
        var speed = Math.hypot(b.vx, b.vy) || 1.5;
        var heading = Math.atan2(b.vy, b.vx) + steer;
        b.vx = Math.cos(heading) * speed;
        b.vy = Math.sin(heading) * speed;
        b.x += b.vx * (dt * 60);
        b.y += b.vy * (dt * 60);

        // Soft cyber wall bounce
        if (b.x < 34) { b.x = 34; b.vx = Math.abs(b.vx); }
        if (b.x > STAGE_W - 34) { b.x = STAGE_W - 34; b.vx = -Math.abs(b.vx); }
        if (b.y < 34) { b.y = 34; b.vy = Math.abs(b.vy); }
        if (b.y > STAGE_H - 34) { b.y = STAGE_H - 34; b.vy = -Math.abs(b.vy); }

        // Fire friendly energy-tag ring toward nearest opponent when cooldown ready
        b.cooldown -= dt * 60;
        if (b.cooldown <= 0) {
          var target = null, bestD = 9999;
          for (var j = 0; j < bots.length; j++) {
            if (i === j || bots[j].shield <= 0) continue;
            var d = Math.hypot(bots[j].x - b.x, bots[j].y - b.y);
            if (d < bestD) { bestD = d; target = bots[j]; }
          }
          if (target) {
            var aim = Math.atan2(target.y - b.y, target.x - b.x) + (Math.random() - 0.5) * 0.22;
            b.scanAngle = aim * 180 / Math.PI;
            rings.push({
              owner: b.id,
              color: b.color.hex,
              x: b.x + Math.cos(aim) * 20,
              y: b.y + Math.sin(aim) * 20,
              vx: Math.cos(aim) * 4.4,
              vy: Math.sin(aim) * 4.4,
              life: 1.5
            });
            b.cooldown = 52 + Math.random() * 28;
          }
        }
      }

      // Move energy-tag rings & check hits
      var boardDirty = false;
      for (var r = rings.length - 1; r >= 0; r--) {
        var rg = rings[r];
        rg.x += rg.vx * (dt * 60);
        rg.y += rg.vy * (dt * 60);
        rg.life -= dt;
        if (rg.life <= 0 || rg.x < 10 || rg.x > STAGE_W - 10 || rg.y < 10 || rg.y > STAGE_H - 10) {
          rings.splice(r, 1);
          continue;
        }
        for (var k = 0; k < bots.length; k++) {
          var tb = bots[k];
          if (tb.id === rg.owner || tb.shield <= 0) continue;
          if (Math.hypot(tb.x - rg.x, tb.y - rg.y) < 22) {
            tb.shield = Math.max(0, tb.shield - 14);
            sparks.push({x: rg.x, y: rg.y, color: rg.color, life: 1});
            rings.splice(r, 1);
            boardDirty = true;
            break;
          }
        }
      }
      if (boardDirty) renderScoreboard();
    }

    function drawArenaFrame() {
      if (!arenaGfx || !fxGfx) return;
      arenaGfx.clear();
      fxGfx.clear();

      // Draw radar sweep cones & hover-bots
      for (var i = 0; i < bots.length; i++) {
        var b = bots[i];
        if (b.shield <= 0) continue;
        var rad = b.scanAngle * Math.PI / 180;
        if (!b.still) {
          // Free matches and the tournament: a clear aim line, same language as the live beam.
          var look = 92;
          var lx = b.x + Math.cos(rad) * look;
          var ly = b.y + Math.sin(rad) * look;
          arenaGfx.lineStyle(8, b.color.hex, 0.2);
          arenaGfx.lineBetween(b.x, b.y, lx, ly);
          arenaGfx.lineStyle(3, b.color.hex, 0.95);
          arenaGfx.lineBetween(b.x, b.y, lx, ly);
          arenaGfx.fillStyle(b.color.hex, 1);
          arenaGfx.fillTriangle(
            lx, ly,
            lx - Math.cos(rad) * 12 + Math.sin(rad) * 6, ly - Math.sin(rad) * 12 - Math.cos(rad) * 6,
            lx - Math.cos(rad) * 12 - Math.sin(rad) * 6, ly - Math.sin(rad) * 12 + Math.cos(rad) * 6
          );
        } else if (b.id === 'local-player') {
          // The cannon barrel points where the code aims (Cycle 12).
          arenaGfx.lineStyle(9, 0x241C35, 1);
          arenaGfx.lineBetween(b.x, b.y, b.x + Math.cos(rad) * 27, b.y + Math.sin(rad) * 27);
          arenaGfx.lineStyle(5, b.color.hex, 1);
          arenaGfx.lineBetween(b.x, b.y, b.x + Math.cos(rad) * 26, b.y + Math.sin(rad) * 26);
        }

        // Hover-bot outer glow ring
        arenaGfx.lineStyle(2.5, b.color.hex, 0.75);
        arenaGfx.strokeCircle(b.x, b.y, 19);
        // Hover-bot chassis
        arenaGfx.fillStyle(0xFFFFFF, 1);
        arenaGfx.fillCircle(b.x, b.y, 16);
        arenaGfx.lineStyle(3, 0x241C35, 1);
        arenaGfx.strokeCircle(b.x, b.y, 16);
        arenaGfx.fillStyle(b.color.hex, 1);
        arenaGfx.fillCircle(b.x, b.y, 11);
        arenaGfx.fillStyle(0xFFFFFF, 1);
        arenaGfx.fillCircle(b.x + Math.cos(rad) * 7, b.y + Math.sin(rad) * 7, 3.4);
        arenaGfx.fillStyle(0x241C35, 1);
        arenaGfx.fillCircle(b.x + Math.cos(rad) * 7, b.y + Math.sin(rad) * 7, 1.6);
      }

      drawAim(fxGfx);

      // Name tags under the bots in a free match, so a classmate's bot is easy to tap.
      var placed = [];
      for (var nt = 0; nt < nameTags.length; nt++) {
        var nb = !drillDef && !practice ? bots[nt] : null;
        var showTag = !!(nb && nb.shield > 0);
        nameTags[nt].setVisible(showTag);
        if (showTag) {
          var tag = (nb.classmate ? '👀 ' : '') + nb.name;
          var tx = nb.x, ty = nb.y + 28;
          for (var pi = 0; pi < placed.length; pi++) {
            if (Math.abs(placed[pi].x - tx) < 78 && Math.abs(placed[pi].y - ty) < 18) {
              ty = placed[pi].y + 18;
              tx = nb.x + (nt % 2 ? 18 : -18);
            }
          }
          tx = Math.max(36, Math.min(STAGE_W - 36, tx));
          ty = Math.max(18, Math.min(STAGE_H - 18, ty));
          placed.push({x: tx, y: ty});
          nameTags[nt].setText(tag).setPosition(tx, ty);
        }
      }

      // Draw pulsing energy-tag rings
      for (var r = 0; r < rings.length; r++) {
        var rg = rings[r];
        fxGfx.lineStyle(3, rg.color, 0.95);
        fxGfx.strokeCircle(rg.x, rg.y, 7);
        fxGfx.fillStyle(0xFFFFFF, 0.85);
        fxGfx.fillCircle(rg.x, rg.y, 2.5);
      }

      // Draw tag hit sparks
      for (var s = sparks.length - 1; s >= 0; s--) {
        var sp = sparks[s];
        sp.life -= 0.06;
        if (sp.life <= 0) { sparks.splice(s, 1); continue; }
        fxGfx.lineStyle(3, sp.color, sp.life);
        fxGfx.strokeCircle(sp.x, sp.y, 10 + (1 - sp.life) * 26);
      }
    }

    // Wire buttons
    document.getElementById('baStartBtn').addEventListener('click', function() {
      initMatch();
      TP.sfx('click');
    });
    // Three-step hints (Cycle 5): a question, the idea, then a glow on the
    // toolbox group that holds the useful block. Never the whole program.
    if (root.ThinkaTutorial && root.ThinkaTutorial.hintButton && tutor && document.getElementById('baHintBtn')) {
      root.ThinkaTutorial.hintButton({button: '#baHintBtn',
        level: function() { return levelNum; },
        hints: function() { return ARENA_HINTS[levelNum] || []; },
        glowFor: function(name) {
          return function() {
            var TT = root.ThinkaTutorial;
            return TT && TT.blockly ? TT.blockly.category(name) : null;
          };
        }});
    }
    // One-line mission + "?" Show me how again (Cycle 6), Tutor levels only.
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine && tutor && !tourneyMode && ARENA_MISSIONS[levelNum]) {
      var arenaMission = root.ThinkaTutorial.missionLine(ARENA_MISSIONS[levelNum][0], ARENA_MISSIONS[levelNum][1],
          {into: '#baLevelPanel', id: 'botarena'});
      if (arenaMission) arenaMission.style.margin = '0';
    }
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton && tutor && document.getElementById('baHintBtn')) {
      root.ThinkaTutorial.helpButton({near: '#baHintBtn', place: 'after',
        level: function() { return levelNum; },
        howTo: {title: 'How to play Bot Arena', steps: [
          {icon: '👆', text: WORDS.howTo},
          {icon: '🎯', text: 'The beam shows where your shot will go.'},
          {icon: '▶️', text: 'Press Start Match and watch your bot play!'}
        ]}});
    }
    document.getElementById('baResetBtn').addEventListener('click', function() {
      if (practice) initPractice(false);
      else if (drillDef) initDrill(false);
      else initMatch();
      TP.sfx('click');
    });

    if (!tourneyMode && tutor) mountLevelOneCoach(levelNum);

    var toggleJsBtn = document.getElementById('baToggleJsBtn');
    if (toggleJsBtn) {
      toggleJsBtn.addEventListener('click', function() {
        jsVisible = !jsVisible;
        var panel = document.getElementById('baJsPanel');
        if (panel) panel.style.display = jsVisible ? 'flex' : 'none';
        toggleJsBtn.textContent = jsVisible ? '</> Hide JavaScript' : '</> Show JavaScript';
        setTimeout(function() {
          if (root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.resize) {
            try { root.ThinkaBlocklyBridge.resize(); } catch (e) {}
          }
        }, 40);
      });
    }

    // Class bots (Cycle 12): the list, a tap on a lineup tile, Escape to close.
    var classBotsBtn = document.getElementById('baClassBotsBtn');
    if (classBotsBtn) classBotsBtn.addEventListener('click', openClassBots);
    var rosterBtn = document.getElementById('baRosterCount');
    if (rosterBtn) rosterBtn.addEventListener('click', openClassBots);
    var board = document.getElementById('baScoreboard');
    if (board) {
      board.addEventListener('click', function(e) {
        var tile = e.target && e.target.closest ? e.target.closest('[data-ba-tile]') : null;
        if (tile) tapBot(bots[Number(tile.getAttribute('data-ba-tile'))]);
      });
      board.addEventListener('keydown', function(e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var tile = e.target && e.target.closest ? e.target.closest('[data-ba-tile]') : null;
        if (tile) { e.preventDefault(); tapBot(bots[Number(tile.getAttribute('data-ba-tile'))]); }
      });
    }
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') closeClassUi(); });
    serverListeners.push(function() {
      refreshJsPreview();
      if (document.getElementById('baClassBots')) openClassBots();
      // The Teacher Dashboard's tournament fills its lineup with the class's bots.
      if (tourneyMode && ready) initMatch();
    });
    loadServerBots();

    var submitBtn = document.getElementById('baSubmitBtn');
    if (submitBtn) {
      submitBtn.addEventListener('click', function() {
        var code = extractWorkspaceCode();
        var res = submitBot(getSignedInStudentName(), code);
        submittedCount++;
        refreshJsPreview();
        var banner = document.getElementById('baStatusBanner');
        if (banner) {
          banner.textContent = '🏆 Submitted "' + res.entry.name + '" to Class Tournament!';
        }
        TP.sfx('win');
      });
    }

    TP.load(function() {
      var stageEl = document.getElementById('botArenaPhaserStage');
      var handle = TP.mount(stageEl, {
        width: STAGE_W,
        height: STAGE_H,
        backgroundColor: '#FBF6EC',
        scene: {
          create: function() {
            bgGfx = this.add.graphics().setDepth(1);
            arenaGfx = this.add.graphics().setDepth(10);
            fxGfx = this.add.graphics().setDepth(20);
            aimTxt = this.add.text(0, 0, '', {
              fontFamily: '"Andika", "Thinka Nunito", system-ui, sans-serif', fontSize: '20px', fontStyle: 'bold',
              color: '#241C35', backgroundColor: '#FFF3CC', padding: {x: 5, y: 1}
            }).setOrigin(0.5, 0.5).setDepth(30).setVisible(false);
            for (var nt = 0; nt < 4; nt++) {
              nameTags.push(this.add.text(0, 0, '', {
                fontFamily: '"Andika", "Thinka Nunito", system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold',
                color: '#241C35', backgroundColor: '#FFFFFF', padding: {x: 5, y: 2}
              }).setOrigin(0.5, 0).setDepth(25).setVisible(false));
            }
            // Tap a classmate's bot on the arena to see its code.
            this.input.on('pointerdown', function(p) {
              for (var bi = 0; bi < bots.length; bi++) {
                var tb = bots[bi];
                if (tb.classmate && tb.shield > 0 && Math.hypot(tb.x - p.x, tb.y - p.y) < 28) { tapBot(tb); return; }
              }
            });
            drawArenaBg();
            if (!tourneyMode && root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.getCode && root.ThinkaBlocklyBridge.setCode) {
              try {
                var curXml = root.ThinkaBlocklyBridge.getCode() || '';
                // Only a Blockly workspace with no blocks gets the starter
                // (JavaScript levels keep their own typed starter).
                if (hasBlocklySvg && /^\s*<xml/.test(curXml) && curXml.indexOf('<block') === -1) {
                  root.ThinkaBlocklyBridge.setCode('<xml><block type="controls_whileUntil" x="28" y="24"><field name="MODE">WHILE</field><value name="BOOL"><block type="logic_boolean"><field name="BOOL">TRUE</field></block></value><statement name="DO"><block type="pond_swim"><value name="DEGREE"><shadow type="pond_math_number"><mutation angle_field="true"></mutation><field name="NUM">90</field></shadow></value><next><block type="pond_cannon"><value name="DEGREE"><shadow type="pond_math_number"><mutation angle_field="true"></mutation><field name="NUM">45</field></shadow></value><value name="RANGE"><shadow type="pond_math_number"><mutation angle_field="false"></mutation><field name="NUM">65</field></shadow></value></block></next></block></statement></block></xml>');
                }
              } catch (e) {}
            }
            refreshJsPreview();
            initMatch();

            if (root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.onChange) {
              root.ThinkaBlocklyBridge.onChange(refreshJsPreview);
            }
            // Typed levels: every key press moves the aim beam.
            if (typed && editorDiv && root.ace && root.ace.edit) {
              try { root.ace.edit('editor').on('change', function() { setTimeout(refreshJsPreview, 0); }); } catch (e) {}
            }
            ready = true;
            updateAim(true);
          },
          update: function(_time, delta) {
            var dt = Math.min(0.05, (delta || 16) / 1000);
            // A quiet check twice a second catches any change no event told us about.
            if ((practice || drillDef) && !matchRunning && (this.aimPoll = (this.aimPoll || 0) + 1) % 30 === 0) updateAim();
            if (practice) {
              if (matchRunning) stepPractice(dt);
            } else if (drillDef) {
              if (matchRunning) stepDrill();
            } else if (matchRunning && !held) {
              stepSimulation(dt);
            }
            drawArenaFrame();
          }
        }
      });

      root.ThinkaBotArenaPhaser.current = {
        handle: handle,
        startMatch: initMatch,
        // Test hook: the drill result for the child's code (no animation).
        simulateDrill: function() {
          if (!drillDef) return null;
          var r = simulateDrill(drillDef);
          var e = effortFor();
          return {outcome: r.outcome, used: e.used, par: e.par};
        },
        refreshJsPreview: refreshJsPreview,
        // Test hooks (Cycle 12): the live aim beam and the class bots.
        aimState: function() {
          return aim ? {kind: aim.kind, deg: aim.deg, range: aim.range, hit: !!aim.hit,
            from: aim.from, to: aim.to, land: aim.land || null, shown: !!(atStart && !matchRunning && (aim.kind === 'cannon' || aim.kind === 'swim')),
            label: aimTxt && aimTxt.visible ? aimTxt.text : '', updates: aimSeen,
            barrel: bots[0] ? Math.round(normDeg(-bots[0].scanAngle)) : null} : null;
        },
        classBots: classBots,
        openClassBots: openClassBots,
        reloadClassBots: loadServerBots,
        hold: function(on) { held = !!on; return held; },
        botScreen: function(i) { var b = bots[i]; return b ? {x: b.x, y: b.y, name: b.name, classmate: !!b.classmate} : null; },
        submitBot: function(name) {
          var res = submitBot(name || getSignedInStudentName(), extractWorkspaceCode());
          submittedCount++;
          refreshJsPreview();
          return res;
        },
        getState: function() {
          return {
            ready: ready,
            tutor: tutor,
            tournamentMode: tourneyMode,
            botCount: bots.length,
            bots: bots.map(function(b) { return {name: b.name, shield: Math.round(b.shield), isAI: b.isAI}; }),
            jsPreview: (document.getElementById('baJsPreview') || {}).textContent || '',
            submittedCount: submittedCount,
            rosterCount: getTournamentRoster().length,
            winner: winnerName,
            practice: practice,
            practiceWon: practiceWon,
            level: levelNum,
            drill: !!drillDef,
            drillWon: drillWon,
            running: matchRunning
          };
        }
      };
    }, function() {
      if (shell && shell.parentNode) shell.parentNode.removeChild(shell);
      Array.prototype.forEach.call(document.body.children, function(el) {
        el.style.display = '';
      });
    });
  }

  /**
   * Bot Arena Tutor Level 1 coach: set the cannon to angle 90 (straight up)
   * and range 40, then Start Match to tag Target Bot.
   */
  // "New block!" / "New rule!" cards (matches pond/tutor/src/html.js).
  // Odd levels are blocks; even levels type the same idea as JavaScript.
  var C_POND = '#8B6CF6', C_LOOP = '#14B8A6', C_IF = '#3FA9F5';
  function inCategory(name, type) {
    var fn = function() {
      var TT = root.ThinkaTutorial;
      if (!TT || !TT.blockly) return [];
      var out = [];
      var s = TT.blockly.flyoutSvg(type);
      if (s) out.push(s);
      var row = TT.blockly.category(name);
      if (row) out.push(row);
      return out;
    };
    fn.cat = [name, type];
    return fn;
  }
  /** "Show me": open the block's toolbox category, then scroll to the block. */
  function wireCategorySpecs(specs) {
    Object.keys(specs).forEach(function(k) {
      var spec = specs[k];
      var cat = spec.target && spec.target.cat;
      if (!cat) return;
      spec.reveal = function(why) {
        var TT = root.ThinkaTutorial;
        if (!TT || !TT.blockly) return;
        if (why === 'hint' && !TT.blockly.flyoutSvg(cat[1])) {
          var row = TT.blockly.category(cat[0]);
          if (row) row.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        }
        TT.blockly.revealFlyout(cat[1]);
      };
    });
    return specs;
  }
  var ARENA_MECHANICS = {
    2: {badge: 'New rule!', icon: 'letter', title: 'Type the cannon as code',
        diagram: [{b: 'cannon(180, 50);', c: C_POND}, '=', 'the cannon block, typed: angle, then range'], target: null},
    3: {badge: 'New block!', icon: 'repeat', title: 'Repeat while true',
        diagram: [{b: 'while (true)', c: C_LOOP}, '+', {b: 'cannon(45, 60);', c: C_POND}, '= keeps firing, again and again'],
        target: inCategory('Loops', 'controls_whileUntil'), tip: 'Put the cannon inside the loop!'},
    4: {badge: 'New rule!', icon: 'letter', title: 'Type the loop as code',
        diagram: [{b: 'while (true) {', c: C_LOOP}, {b: 'cannon(270, 60);', c: C_POND}, {b: '}', c: C_LOOP}, '= fire again and again'],
        target: null},
    5: {badge: 'New block!', icon: 'eye', title: 'scan: how far away?',
        diagram: [{b: 'scan(180)', c: C_POND}, '→', 'the distance to the bot it sees', '→', {b: 'cannon(180, scan(180));', c: C_POND}],
        target: inCategory('Pond', 'pond_scan'), tip: 'Drop scan into the range gap!'},
    6: {badge: 'New rule!', icon: 'letter', title: 'Type scan as code',
        diagram: [{b: 'cannon(0, scan(0));', c: C_POND}, '= fire as far as the radar sees'], target: null},
    7: {badge: 'New block!', icon: 'run', title: 'swim: move your bot',
        diagram: [{b: 'swim(315);', c: C_POND}, '→', 'swims down and right ↘', '= bump into Target Bot'],
        target: inCategory('Pond', 'pond_swim'), tip: 'Pick the angle that points at Target Bot!'},
    8: {badge: 'New rule!', icon: 'letter', title: 'Type swim as code',
        diagram: [{b: 'swim(270);', c: C_POND}, '= swim straight down ↓'], target: null},
    9: {badge: 'New block!', icon: 'check', title: 'If + getX + stop',
        diagram: [{b: 'if getX() < 50', c: C_IF}, '→', {b: 'swim(0)', c: C_POND}, {b: 'else', c: C_IF}, '→', {b: 'stop()', c: C_POND}, '+', 'fire'],
        target: inCategory('Logic', 'controls_if'), tip: 'Stop before you get too close!'},
    10: {badge: 'New rule!', icon: 'spark', title: 'Jumpy Bot runs when tagged',
        diagram: [{b: 'scan', c: C_POND}, '+', {b: 'cannon', c: C_POND}, '+', {b: 'swim', c: C_POND}, '= find it, chase it, tag it'], target: null}
  };

  wireCategorySpecs(ARENA_MECHANICS);

  function mountLevelOneCoach(levelNum) {
    var TT = root.ThinkaTutorial;
    if (!TT) return null;
    // JavaScript levels have no Blockly workspace: the coach still shows the
    // "New rule!" card, the failure nudge and the win card.
    var hasBlocks = !!(TT.blockly && TT.blockly.ready());
    if (!hasBlocks && levelNum === 1) return null;
    var B = TT.blockly;
    function cannon() {
      var list = B.ofType('pond_cannon');
      return list.length ? list[0].node : null;
    }
    function numberIn(name) {
      var c = cannon();
      var v = c && c.inputs && c.inputs[name] && c.inputs[name][0];
      return v && v.fields && v.fields.NUM !== undefined ? v : null;
    }
    function value(name) { var n = numberIn(name); return n ? Number(n.fields.NUM) : NaN; }
    function rect(name) { var n = numberIn(name); return n ? B.fieldRect(n.id, 'NUM') : null; }
    function angleOk() { var a = value('DEGREE'); return !isNaN(a) && Math.abs(a - 90) <= 3; }
    function rangeOk() { var r = value('RANGE'); return !isNaN(r) && Math.abs(r - 40) <= 4; }
    function shown(name, fallback) { var v = value(name); return isNaN(v) ? fallback : Math.round(v); }

    var coach = TT.mount({
      id: 'pond-tutor',
      panel: '#baCodePanel',
      // Direct mode (Cycle 11): the panel holds blocks, code and controls only.
      panelHide: '#baCodeHead',
      panelQuiet: '#baStatusBanner',
      before: '#baWorkspaceSlot',
      stripClass: 'tt-coach--inset',
      active: function() { return levelNum === 1; },
      // Guided flow: goal line, "New block!" cards, run highlights, win card.
      level: function() { return levelNum; },
      goalPreview: {icon: 'spark', text: 'Goal: Tag Target Bot with one tag ring'},
      mechanics: ARENA_MECHANICS,
      program: '#baWorkspaceSlot',
      stage: '#botArenaPhaserStage',
      levelNav: '[data-ba-level]',
      resetButtons: '#baResetBtn',
      runButton: '#baStartBtn',
      steps: [
        {
          say: function() { return 'Tap the ' + shown('DEGREE', 0) + '° on the cannon block. Target Bot is straight up ↑ from your bot.'; },
          cue: 'Aim the cannon up at Target Bot',
          badge: function() { return 'Tap ' + shown('DEGREE', 0) + '°'; },
          target: function() { return rect('DEGREE'); },
          done: function() { return angleOk() || B.editing(rect('DEGREE')); }
        },
        {
          say: 'Type 90 (up ↑), then press Enter.',
          cue: '90° aims up ↑',
          badge: 'Type 90',
          action: 'type',
          want: '90',
          target: function() { return B.editorInput(); },
          done: angleOk
        },
        {
          say: function() { return 'Now tap the ' + shown('RANGE', 70) + ': that is how far the tag ring flies.'; },
          cue: 'Now set how far it flies',
          badge: function() { return 'Tap ' + shown('RANGE', 70); },
          target: function() { return rect('RANGE'); },
          done: function() { return rangeOk() || B.editing(rect('RANGE')); }
        },
        {
          say: 'Type 40, then press Enter. Target Bot is 40 steps away.',
          cue: 'Target Bot is 40 steps away',
          badge: 'Type 40',
          action: 'type',
          want: '40',
          target: function() { return B.editorInput(); },
          done: rangeOk
        }
      ],
      run: {target: '#baStartBtn', say: 'Awesome! Now press Start Match to fire your tag ring!', cue: 'Start the match and watch!', badge: 'Tap Start Match'},
      next: {target: '[data-ba-level="2"]', say: '🎉 You did it! Bullseye on Target Bot. Tap Level 2 when you are ready.'},
      signature: function() {
        return hasBlocks ? JSON.stringify(B.program()) : (root.ThinkaBlocklyJs ? root.ThinkaBlocklyJs() : '');
      }
    });
    if (hasBlocks) B.watch(coach, '#baWorkspaceSlot');
    return coach;
  }

  root.ThinkaBotArenaPhaser = {
    AI_BOTS: AI_BOTS,
    ROSTER_KEY: ROSTER_KEY,
    getTournamentRoster: getTournamentRoster,
    submitBot: submitBot,
    current: null,
    mount: mountBotArena
  };

  function bootWhenReady() {
    if (getQueryParam('phaser') === '0') return;
    if (isTournamentEmbed()) {
      setTimeout(mountBotArena, 80);
      return;
    }
    var tries = 0;
    var timer = setInterval(function() {
      tries++;
      var hasWs = (document.querySelector('#blockly svg') || document.querySelector('#editor .ace_content'));
      if (hasWs || tries > 80) {
        clearInterval(timer);
        if (document.getElementById('blockly') || document.getElementById('editor')) {
          mountBotArena();
        }
      }
    }, 60);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootWhenReady);
  } else {
    bootWhenReady();
  }
})(window);
