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

  function getSignedInStudentName() {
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

  function submitBot(name, code) {
    var roster = getTournamentRoster();
    var botName = String(name || getSignedInStudentName()).trim() || 'Player Bot';
    var entry = {
      id: 'student-' + Date.now(),
      name: botName,
      isAI: false,
      strategy: 'custom',
      code: String(code || '').slice(0, 2000),
      submittedAt: Date.now()
    };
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
    var saved = getTournamentRoster();
    for (var i = 0; i < saved.length && lineup.length < 4; i++) {
      var already = lineup.some(function(b) { return b.name === saved[i].name; });
      if (!already) lineup.push(saved[i]);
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

    if (!tourneyMode && !workspaceNode) return;

    // Hide classic Pond chrome cleanly
    Array.prototype.forEach.call(document.body.children, function(el) {
      if (el.id !== 'botArenaShell') el.style.display = 'none';
    });

    document.documentElement.style.cssText = 'height:100%;overflow:hidden;';
    document.body.style.cssText = 'margin:0;padding:0;height:100vh;overflow:hidden;background:#FBF6EC;color:#241C35;font-family:"Andika","Thinka Nunito","Segoe UI",system-ui,sans-serif;';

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
          '<a href="?level=' + lv + '" data-ba-level="' + lv + '" style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:999px;border:2px solid #241C35;background:' + bg + ';color:' + fg + ';font-weight:800;font-size:11.5px;text-decoration:none;">' + lv + '</a>'
        );
      }
      levelPills = '<div style="display:flex;align-items:center;gap:4px;">' + arr.join('') + '</div>';
    }

    var classicHref = (tutor ? 'pond-tutor.html?level=' + levelNum + '&phaser=0' : 'pond-duck.html?phaser=0');
    var headerHtml = tourneyMode
      ? '<header style="height:50px;flex:0 0 50px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;background:#1B1530;color:#FBF6EC;border-bottom:2px solid #14B8A6;">' +
          '<div style="display:flex;align-items:center;gap:10px;">' +
            '<span style="font-family:Bricolage Grotesque,sans-serif;font-weight:800;font-size:18px;color:#FFC233;">🏆 Thinka Class Bot Tournament</span>' +
            '<span id="baTourneyBadge" style="padding:3px 10px;border-radius:999px;background:#14B8A6;color:#241C35;font-weight:800;font-size:12px;">Practice Match</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" id="baStartBtn" class="tk-p-ember" style="height:34px;padding:0 14px;border-radius:10px;border:2px solid #FBF6EC;background:#FF5A1F;color:#FFFFFF;font-weight:800;font-size:13px;cursor:pointer;">▶ Start Match</button>' +
            '<button type="button" id="baResetBtn" class="tk-p-white" style="height:34px;padding:0 12px;border-radius:10px;border:2px solid #14B8A6;background:#2A2147;color:#FBF6EC;font-weight:800;font-size:13px;cursor:pointer;">↺ Rematch</button>' +
          '</div>' +
        '</header>'
      : '<header style="height:54px;flex:0 0 54px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;background:#FFFFFF;border-bottom:2px solid #241C35;box-sizing:border-box;">' +
          '<div style="display:flex;align-items:center;gap:10px;">' +
            '<a href="index.html" style="display:inline-flex;align-items:center;height:34px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#FBF6EC;color:#241C35;font-weight:800;font-size:13px;text-decoration:none;white-space:nowrap;">← Games</a>' +
            '<span style="font-family:Bricolage Grotesque,sans-serif;font-weight:800;font-size:18px;color:#241C35;white-space:nowrap;">🤖 Bot Arena' + (tutor ? ' Tutor' : '') + '</span>' +
            levelPills +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" id="baToggleJsBtn" class="tk-p-dark" style="height:32px;padding:0 10px;border-radius:10px;border:2px solid #241C35;background:#1B1530;color:#14B8A6;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;">&lt;/&gt; Hide JavaScript</button>' +
            '<button type="button" id="baSubmitBtn" class="tk-p-fyn" style="height:32px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#1FA463;color:#FFFFFF;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;">🏆 Submit Bot to Tournament</button>' +
            '<a href="' + classicHref + '" style="display:inline-flex;align-items:center;height:32px;padding:0 10px;border-radius:10px;border:2px solid #E6DBC6;background:#FBF6EC;color:#5B5170;font-weight:700;font-size:12px;text-decoration:none;white-space:nowrap;">Classic Pond</a>' +
          '</div>' +
        '</header>';

    var mainHtml = tourneyMode
      ? '<main style="flex:1;min-height:0;display:flex;gap:12px;padding:10px 14px;background:#1B1530;box-sizing:border-box;overflow:hidden;">' +
          '<div id="botArenaPhaserStage" style="flex:1;min-height:0;border:2px solid #14B8A6;border-radius:16px;overflow:hidden;position:relative;background:#1B1530;"></div>' +
          '<aside style="flex:0 0 280px;display:flex;flex-direction:column;gap:8px;color:#FBF6EC;">' +
            '<div style="background:#2A2147;border:2px solid #14B8A6;border-radius:14px;padding:10px 12px;">' +
              '<strong style="font-size:14px;color:#FFC233;">🤖 Arena Lineup</strong>' +
              '<div id="baScoreboard" style="display:flex;flex-direction:column;gap:8px;margin-top:8px;"></div>' +
            '</div>' +
            '<div id="baStatusBanner" style="background:#2A2147;border:2px solid #8B6CF6;border-radius:14px;padding:10px 12px;font-size:13px;line-height:1.35;color:#FBF6EC;">Practice match! Each bot looks around (scan) and fires friendly tag rings (cannon). The last bot with shields left wins.</div>' +
          '</aside>' +
        '</main>'
      : '<main style="flex:1;min-height:0;display:flex;gap:12px;padding:10px 14px;box-sizing:border-box;overflow:hidden;">' +
          '<section style="flex:0 0 544px;display:flex;flex-direction:column;gap:8px;min-height:0;">' +
            '<div id="baScoreboard" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;"></div>' +
            '<div id="botArenaPhaserStage" style="flex:1;min-height:0;background:#1B1530;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;position:relative;"></div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;height:56px;flex:0 0 56px;">' +
              '<div style="display:flex;align-items:center;gap:8px;">' +
                '<button type="button" id="baStartBtn" class="tt-run tt-run--go" style="margin:0;min-height:50px;padding:0 16px 0 10px;font-size:17px;cursor:pointer;">Start Match</button>' +
                '<button type="button" id="baResetBtn" class="tk-p-white" style="height:42px;padding:0 12px;border-radius:12px;border:2px solid #241C35;background:#FFFFFF;color:#241C35;font-weight:800;font-size:13px;cursor:pointer;">↺ Reset</button>' +
              '</div>' +
              '<span id="baStatusBanner" style="flex:1;text-align:right;font-size:12.5px;font-weight:800;color:#5B5170;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Arena ready! Press ▶ Start Match to watch your bot play.</span>' +
            '</div>' +
          '</section>' +
          '<section style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;min-height:0;">' +
            '<div id="baCodePanel" style="flex:1;min-height:0;display:flex;flex-direction:column;background:#FFFFFF;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;">' +
              '<div style="height:34px;flex:0 0 34px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;background:#F2EADB;border-bottom:2px solid #241C35;">' +
                '<span style="font-weight:800;font-size:13px;color:#241C35;">🧩 Plan your bot: snap blocks here</span>' +
                '<span id="baRosterCount" style="font-size:12px;font-weight:800;color:#5B5170;"></span>' +
              '</div>' +
              '<div id="baWorkspaceSlot" style="flex:1;min-height:0;position:relative;"></div>' +
            '</div>' +
            '<div id="baJsPanel" style="flex:0 0 138px;display:flex;flex-direction:column;background:#1B1530;color:#FBF6EC;border:2px solid #241C35;border-radius:14px;overflow:hidden;box-shadow:0 3px 0 #241C35;">' +
              '<div style="height:28px;flex:0 0 28px;display:flex;align-items:center;justify-content:space-between;padding:0 10px;background:#2A2147;border-bottom:1px solid #3A2F5E;">' +
                '<span style="font-size:11.5px;font-weight:800;color:#14B8A6;">&lt;/&gt; Your blocks as JavaScript (real code)</span>' +
                '<span style="font-size:11px;color:#FFC233;font-weight:700;">Updates as you snap blocks</span>' +
              '</div>' +
              '<pre id="baJsPreview" style="margin:0;padding:8px 10px;flex:1;overflow:hidden;font-family:JetBrains Mono,ui-monospace,SFMono-Regular,monospace;font-size:12px;line-height:1.35;color:#FBF6EC;white-space:pre-wrap;"></pre>' +
            '</div>' +
          '</section>' +
        '</main>';

    shell.innerHTML = '<style>#botArenaShell button:not(.tt-run) { font-family: inherit !important; background-image: none !important; box-shadow: none !important; min-height: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }#botArenaShell button.tk-p-white { background: #FFFFFF !important; color: #241C35 !important; }#botArenaShell button.tk-p-ember { background: #FF5A1F !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#botArenaShell button.tk-p-fyn { background: #1FA463 !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#botArenaShell button.tk-p-teal { background: #14B8A6 !important; color: #241C35 !important; }#botArenaShell button.tk-p-sun { background: #FFF3CC !important; color: #241C35 !important; }#botArenaShell button.tk-p-dark { background: #1B1530 !important; color: #14B8A6 !important; }#botArenaShell #blockly, #botArenaShell #editor { position: absolute !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100% !important; height: 100% !important; visibility: visible !important; opacity: 1 !important; display: block !important; }</style>' + headerHtml + mainHtml;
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

    function refreshJsPreview() {
      var pre = document.getElementById('baJsPreview');
      if (pre) {
        pre.textContent = extractWorkspaceCode();
      }
      var rc = document.getElementById('baRosterCount');
      if (rc) {
        var n = getTournamentRoster().length;
        rc.textContent = '🏆 ' + n + (n === 1 ? ' class bot' : ' class bots') + ' in the tournament';
      }
    }

    function renderScoreboard() {
      var board = document.getElementById('baScoreboard');
      if (!board) return;
      board.innerHTML = bots.map(function(b) {
        var pct = Math.max(0, Math.round(b.shield));
        var dim = pct <= 0 ? 'opacity:0.55;' : '';
        return '<div style="background:' + (tourneyMode ? '#1B1530' : '#FFFFFF') + ';border:2px solid ' + b.color.css + ';border-radius:10px;padding:5px 7px;' + dim + '">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:800;color:' + (tourneyMode ? '#FBF6EC' : '#241C35') + ';">' +
            '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:86px;">' + b.name + '</span>' +
            '<span>' + pct + '%</span>' +
          '</div>' +
          '<div style="height:6px;border-radius:999px;background:#3A2F5E;margin-top:4px;overflow:hidden;">' +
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
      renderScoreboard();
      if (!fire) {
        setBanner('🎯 Target practice! Aim your cannon at Target Bot, then press Start Match.');
        return;
      }
      var shot = practiceShots()[0];
      if (!shot) {
        setBanner('Snap a cannon block into your plan first, then press Start Match.');
        TP.sfx('miss');
        return;
      }
      var rad = shot.deg * Math.PI / 180;
      bots[0].scanAngle = -shot.deg;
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
        } else {
          TP.sfx('miss');
          setBanner('Close! The ring landed at x ' + Math.round(land.x) + ', y ' + Math.round(land.y) +
              '. Target Bot is at x 50, y 70: straight up ↑ (90°), 40 away.');
        }
      }
    }

    function initMatch() {
      if (practice) {
        initPractice(ready);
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
          phase: idx * 1.6
        };
      });
      matchRunning = true;
      renderScoreboard();
      var banner = document.getElementById('baStatusBanner');
      if (banner) {
        banner.textContent = tourneyMode
          ? '🏆 Class Tournament on! Bots are firing friendly tag rings.'
          : '⚡ Match on! Bots look around (scan) and fire tag rings (cannon).';
      }
    }

    function drawArenaBg() {
      if (!bgGfx) return;
      bgGfx.clear();
      bgGfx.fillStyle(0x1B1530, 1);
      bgGfx.fillRect(0, 0, STAGE_W, STAGE_H);
      bgGfx.lineStyle(1, 0x14B8A6, 0.14);
      for (var gx = 36; gx < STAGE_W; gx += 36) bgGfx.lineBetween(gx, 0, gx, STAGE_H);
      for (var gy = 36; gy < STAGE_H; gy += 36) bgGfx.lineBetween(0, gy, STAGE_W, gy);
      // Center cyber ring
      bgGfx.lineStyle(2, 0x14B8A6, 0.28);
      bgGfx.strokeCircle(STAGE_W / 2, STAGE_H / 2, 92);
      bgGfx.strokeCircle(STAGE_W / 2, STAGE_H / 2, 168);
      bgGfx.lineStyle(3, 0x14B8A6, 0.5);
      bgGfx.strokeRect(8, 8, STAGE_W - 16, STAGE_H - 16);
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
        // Live radar sweep cone
        arenaGfx.fillStyle(b.color.hex, 0.14);
        arenaGfx.beginPath();
        arenaGfx.moveTo(b.x, b.y);
        arenaGfx.arc(b.x, b.y, 118, rad - 0.22, rad + 0.22, false);
        arenaGfx.closePath();
        arenaGfx.fillPath();

        // Hover-bot outer glow ring
        arenaGfx.lineStyle(2.5, b.color.hex, 0.75);
        arenaGfx.strokeCircle(b.x, b.y, 19);
        // Hover-bot chassis
        arenaGfx.fillStyle(0x2A2147, 1);
        arenaGfx.fillCircle(b.x, b.y, 15);
        arenaGfx.fillStyle(b.color.hex, 1);
        arenaGfx.fillCircle(b.x, b.y, 10);
        // Directional visor
        arenaGfx.fillStyle(0xFFFFFF, 1);
        arenaGfx.fillCircle(b.x + Math.cos(rad) * 7, b.y + Math.sin(rad) * 7, 3.2);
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
    document.getElementById('baResetBtn').addEventListener('click', function() {
      if (practice) initPractice(false);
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
        backgroundColor: '#1B1530',
        scene: {
          create: function() {
            bgGfx = this.add.graphics().setDepth(1);
            arenaGfx = this.add.graphics().setDepth(10);
            fxGfx = this.add.graphics().setDepth(20);
            drawArenaBg();
            if (!tourneyMode && root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.getCode && root.ThinkaBlocklyBridge.setCode) {
              try {
                var curXml = root.ThinkaBlocklyBridge.getCode() || '';
                if (curXml.indexOf('<block') === -1) {
                  root.ThinkaBlocklyBridge.setCode('<xml><block type="controls_whileUntil" x="28" y="24"><field name="MODE">WHILE</field><value name="BOOL"><block type="logic_boolean"><field name="BOOL">TRUE</field></block></value><statement name="DO"><block type="pond_swim"><value name="DEGREE"><shadow type="pond_math_number"><mutation angle_field="true"></mutation><field name="NUM">90</field></shadow></value><next><block type="pond_cannon"><value name="DEGREE"><shadow type="pond_math_number"><mutation angle_field="true"></mutation><field name="NUM">45</field></shadow></value><value name="RANGE"><shadow type="pond_math_number"><mutation angle_field="false"></mutation><field name="NUM">65</field></shadow></value></block></next></block></statement></block></xml>');
                }
              } catch (e) {}
            }
            refreshJsPreview();
            initMatch();

            if (root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.onChange) {
              root.ThinkaBlocklyBridge.onChange(refreshJsPreview);
            }
            ready = true;
          },
          update: function(_time, delta) {
            var dt = Math.min(0.05, (delta || 16) / 1000);
            if (practice) {
              if (matchRunning) stepPractice(dt);
            } else if (matchRunning) {
              stepSimulation(dt);
            }
            drawArenaFrame();
          }
        }
      });

      root.ThinkaBotArenaPhaser.current = {
        handle: handle,
        startMatch: initMatch,
        refreshJsPreview: refreshJsPreview,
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
            practiceWon: practiceWon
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
  function mountLevelOneCoach(levelNum) {
    var TT = root.ThinkaTutorial;
    if (!TT || !TT.blockly || !TT.blockly.ready() || levelNum !== 1) return null;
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
      before: '#baWorkspaceSlot',
      stripClass: 'tt-coach--inset',
      active: function() { return true; },
      steps: [
        {
          say: function() { return 'Tap the ' + shown('DEGREE', 0) + '° on the cannon block. Target Bot is straight up ↑ from your bot.'; },
          badge: function() { return 'Tap ' + shown('DEGREE', 0) + '°'; },
          target: function() { return rect('DEGREE'); },
          done: function() { return angleOk() || B.editing(rect('DEGREE')); }
        },
        {
          say: 'Type 90 (up ↑), then press Enter.',
          badge: 'Type 90',
          action: 'type',
          want: '90',
          target: function() { return B.editorInput(); },
          done: angleOk
        },
        {
          say: function() { return 'Now tap the ' + shown('RANGE', 70) + ': that is how far the tag ring flies.'; },
          badge: function() { return 'Tap ' + shown('RANGE', 70); },
          target: function() { return rect('RANGE'); },
          done: function() { return rangeOk() || B.editing(rect('RANGE')); }
        },
        {
          say: 'Type 40, then press Enter. Target Bot is 40 steps away.',
          badge: 'Type 40',
          action: 'type',
          want: '40',
          target: function() { return B.editorInput(); },
          done: rangeOk
        }
      ],
      run: {target: '#baStartBtn', say: 'Awesome! Now press Start Match to fire your tag ring!'},
      next: {target: '[data-ba-level="2"]', say: '🎉 You did it! Bullseye on Target Bot. Tap Level 2 when you are ready.'},
      signature: function() { return JSON.stringify(B.program()); }
    });
    B.watch(coach, '#baWorkspaceSlot');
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
