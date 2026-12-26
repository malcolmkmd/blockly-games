/**
 * Thinka Race client. The teacher server owns positions; this page
 * draws them and sends keystrokes.
 */
'use strict';

(function() {
  var app = document.getElementById('app');
  var socket = null;
  var state = null;
  var errorText = '';
  var nameDraft = '';
  var urls = [];
  var offline = false;
  var seenLine = null;
  var lineFlashUntil = 0;

  var pending = null;

  // Thinka Grand Prix preferences (track theme + Team Mode)
  var gpPrefs = (function() {
    var saved = {theme: 'safari', teamMode: false};
    try {
      var raw = JSON.parse(localStorage.getItem('thinkaGrandPrixPrefs') || '{}') || {};
      if (raw.theme === 'safari' || raw.theme === 'city' || raw.theme === 'space') saved.theme = raw.theme;
      if (typeof raw.teamMode === 'boolean') saved.teamMode = raw.teamMode;
    } catch (e) {}
    var qTheme = param('theme');
    if (qTheme === 'safari' || qTheme === 'city' || qTheme === 'space') saved.theme = qTheme;
    if (wants('teams')) saved.teamMode = true;
    return saved;
  })();

  function saveGpPrefs() {
    try { localStorage.setItem('thinkaGrandPrixPrefs', JSON.stringify(gpPrefs)); } catch (e) {}
  }

  var gpMountedPhase = '';
  var demoMode = wants('demo');
  var demoTimer = null;

  function usePhaser() {
    return !!(window.ThinkaGrandPrixPhaser && window.ThinkaGrandPrixPhaser.canUse());
  }

  function themeControlsHtml() {
    var themes = [
      ['safari', 'Safari Loop'],
      ['city', 'City Skyline'],
      ['space', 'Space Circuit']
    ];
    return themes.map(function(t) {
      var on = gpPrefs.theme === t[0] ? ' is-on' : '';
      return '<button type="button" class="gp-pill' + on + '" data-gp-theme="' + t[0] + '">' + t[1] + '</button>';
    }).join('') +
    '<button type="button" class="gp-pill gp-pill--team' + (gpPrefs.teamMode ? ' is-on' : '') +
    '" id="gpTeamToggle">Team Mode: ' + (gpPrefs.teamMode ? 'On' : 'Off') + '</button>';
  }

  function bindGpControls() {
    app.querySelectorAll('[data-gp-theme]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        gpPrefs.theme = btn.getAttribute('data-gp-theme');
        saveGpPrefs();
        app.querySelectorAll('[data-gp-theme]').forEach(function(b) {
          b.classList.toggle('is-on', b.getAttribute('data-gp-theme') === gpPrefs.theme);
        });
        if (window.ThinkaGrandPrixPhaser && window.ThinkaGrandPrixPhaser.current) {
          window.ThinkaGrandPrixPhaser.current.setTheme(gpPrefs.theme);
        }
      });
    });
    var tBtn = document.getElementById('gpTeamToggle');
    if (tBtn) {
      tBtn.addEventListener('click', function() {
        gpPrefs.teamMode = !gpPrefs.teamMode;
        saveGpPrefs();
        tBtn.classList.toggle('is-on', gpPrefs.teamMode);
        tBtn.textContent = 'Team Mode: ' + (gpPrefs.teamMode ? 'On' : 'Off');
        if (window.ThinkaGrandPrixPhaser && window.ThinkaGrandPrixPhaser.current) {
          window.ThinkaGrandPrixPhaser.current.setTeamMode(gpPrefs.teamMode);
        }
      });
    }
  }

  function startDemoRace() {
    var phase = param('phase') === 'podium' ? 'podium' : 'race';
    state = {
      you: 'player',
      yourId: 'p1',
      phase: phase,
      difficulty: 'easy',
      lineId: 'zoom',
      line: 'ready set go zoom to the finish',
      msLeft: 24000,
      countdown: 3,
      players: [
        {id: 'p1', name: nameDraft || 'Thabo', color: '#FF5A1F', pos: 46, streak: 6, speed: true, shield: true, place: 1, bot: false},
        {id: 'p2', name: 'Amahle', color: '#14B8A6', pos: 41, streak: 4, speed: true, shield: false, place: 2, bot: false},
        {id: 'p3', name: 'Kgomotso', color: '#FFC233', pos: 35, streak: 2, speed: false, shield: false, place: 3, bot: false},
        {id: 'p4', name: 'Zippy', color: '#8B6CF6', pos: 30, streak: 3, speed: true, shield: false, place: 4, bot: true},
        {id: 'p5', name: 'Bolt', color: '#3FA9F5', pos: 26, streak: 1, speed: false, shield: false, place: 5, bot: true},
        {id: 'p6', name: 'Nova', color: '#1FA463', pos: 21, streak: 0, speed: false, shield: false, place: 6, bot: true}
      ]
    };
    render();
    if (demoTimer) clearInterval(demoTimer);
    if (phase === 'race') {
      demoTimer = setInterval(function() {
        if (!state || state.phase !== 'race') return;
        state.msLeft = Math.max(1000, state.msLeft - 600);
        state.players.forEach(function(p, idx) {
          p.pos += (idx === 0 ? 2 : (idx % 2 === 0 ? 1 : 2));
        });
        state.players.sort(function(a, b) { return b.pos - a.pos; });
        state.players.forEach(function(p, i) { p.place = i + 1; });
        render();
      }, 650);
    }
  }


  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }

  // Market Dash (W3–4) opens this page from the lesson HUD with the child's
  // first name and a way back to the lesson.
  nameDraft = param('name').slice(0, 16);
  // A signed-in child never types their name: Race joins with it.
  var signedName = (function() {
    var session = window.ThinkaClass && window.ThinkaClass.session;
    return session ? String(session.firstName || session.displayName || '').slice(0, 16) : '';
  })();
  if (!nameDraft && signedName) {
    nameDraft = signedName;
  }
  var autoJoinSent = false;
  var backHref = /^lesson-play\.html\?[\w=&%-]*$/.test(param('back')) ? param('back') : '';

  function wants(name) {
    return new RegExp('[?&]' + name + '=1(?:&|$)').test(location.search);
  }

  function isLocalHost() {
    var host = String(location.hostname || '').replace(/^\[|\]$/g, '');
    return host === 'localhost' || host === '127.0.0.1' || host === '::1';
  }

  // The launcher opens this laptop as the host. A join address is any other
  // computer, or this one with ?join=1.
  var teacherSeat = location.protocol !== 'file:' &&
      (wants('host') || (isLocalHost() && !wants('join')));
  // Inside the Teacher Dashboard (live.html, Step 2): a compact host view.
  var embedded = wants('embed');
  if (embedded) {
    document.documentElement.classList.add('race-embed');
  }

  function esc(text) {
    return String(text == null ? '' : text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
  }

  function send(message) {
    if (socket && socket.readyState === 1) {
      socket.send(JSON.stringify(message));
      pending = null;
    } else {
      pending = message;
    }
  }

  function connect() {
    var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    try {
      socket = new WebSocket(proto + location.host + '/race/ws');
    } catch (err) {
      offline = true;
      render();
      return;
    }
    socket.addEventListener('open', function() {
      offline = false;
      if (teacherSeat) {
        send({type: 'host'});
      } else if (pending) {
        send(pending);
      }
      render();
    });
    socket.addEventListener('message', function(event) {
      var message = JSON.parse(event.data);
      if (message.type === 'error') {
        errorText = message.message;
      } else if (message.type === 'state') {
        state = message;
        if (message.you) {
          errorText = '';
        }
      }
      render();
    });
    socket.addEventListener('close', function() {
      offline = true;
      render();
    });
  }

  function loadUrls() {
    fetch('/race/info').then(function(response) {
      return response.json();
    }).then(function(info) {
      urls = info.urls || [];
      render();
    }).catch(function() {
      urls = [];
    });
  }

  function me() {
    if (!state || !state.yourId) {
      return null;
    }
    var players = state.players || [];
    for (var i = 0; i < players.length; i++) {
      if (players[i].id === state.yourId) {
        return players[i];
      }
    }
    return null;
  }

  function promptHtml(line, pos) {
    var unit = line.charAt(line.length - 1) === ' ' ? line : line + ' ';
    var at = pos % unit.length;
    var shown = '';
    for (var i = 0; i < 22; i++) {
      var ch = unit.charAt((at + i) % unit.length);
      if (ch === ' ') {
        ch = '\u00a0';
      }
      shown += i === 0 ? '<b>' + esc(ch) + '</b>' : esc(ch);
    }
    return shown;
  }

  function carSvg(color, left) {
    var paint = esc(color);
    return '<svg class="race-car" style="left:' + left +
        '%" viewBox="0 0 72 40" aria-hidden="true">' +
        '<rect x="6" y="16" width="58" height="14" rx="4" fill="' + paint + '"/>' +
        '<path d="M18 16 L28 6 H48 L56 16 Z" fill="' + paint + '"/>' +
        '<path d="M30 8 H46 L52 15 H26 Z" fill="#F8FAFC"/>' +
        '<circle cx="62" cy="20" r="2.5" fill="#FACC15"/>' +
        '<circle cx="20" cy="30" r="6" fill="#030A03"/>' +
        '<circle cx="52" cy="30" r="6" fill="#030A03"/>' +
        '<circle cx="20" cy="30" r="2.5" fill="#94A3B8"/>' +
        '<circle cx="52" cy="30" r="2.5" fill="#94A3B8"/>' +
        '</svg>';
  }

  function lanes(players) {
    var leader = 1;
    players.forEach(function(player) {
      if (player.pos > leader) {
        leader = player.pos;
      }
    });
    var scale = Math.max(leader, 24);
    return '<div class="race-lanes">' + players.map(function(player) {
      var left = Math.max(6, Math.min(94, (player.pos / scale) * 88 + 6));
      var badges = player.bot ? 'computer' : '';
      if (player.speed) {
        badges += (badges ? ' · ' : '') + 'x2';
      }
      if (player.shield) {
        badges += (badges ? ' · ' : '') + 'shield';
      }
      var mine = state && player.id === state.yourId;
      return '<div class="race-lane' + (player.connected ? '' : ' race-gone') +
          (mine ? ' race-lane--me' : '') + '">' +
          '<div class="race-who"><i class="race-swatch" style="background:' +
          esc(player.color) + '"></i> ' + esc(player.name) + '</div>' +
          '<div class="race-track">' + carSvg(player.color, left) + '</div>' +
          '<div class="race-meta">' + player.pos +
          (badges ? '<span>' + esc(badges) + '</span>' : '') + '</div></div>';
    }).join('') + '</div>';
  }

  function podium(players) {
    var top = players.slice(0, 3);
    var order = [top[1], top[0], top[2]];
    var html = '<div class="race-podium">';
    order.forEach(function(player) {
      if (!player) {
        return;
      }
      html += '<div class="race-place race-place--' + player.place + '">' +
          '<span>' + player.place + '</span><strong>' + esc(player.name) +
          '</strong><span>' + player.pos + '</span></div>';
    });
    html += '</div>';
    if (players.length > 3) {
      html += '<ol class="race-rest">';
      players.slice(3).forEach(function(player) {
        html += '<li>' + player.place + '. ' + esc(player.name) + ' · ' +
            player.pos + '</li>';
      });
      html += '</ol>';
    }
    return html;
  }

  function rulesLine() {
    var rules = (state && state.rules) || {};
    return 'Five correct letters in a row count double. Ten earn a shield. ' +
        'Three wrong letters in a row move you back ' + (rules.knockBy || 3) + '.';
  }

  function osIcon(kind) {
    if (kind === 'mac') {
      return '<svg class="race-os" viewBox="0 0 48 48" aria-hidden="true">' +
          '<rect x="8" y="10" width="32" height="22" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/>' +
          '<path d="M16 38h16M24 32v6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
          '</svg>';
    }
    return '<svg class="race-os" viewBox="0 0 48 48" aria-hidden="true">' +
        '<rect x="6" y="8" width="36" height="26" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/>' +
        '<path d="M18 40h12M24 34v6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M24 14v10M19 19h10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' +
        '</svg>';
  }

  function stepCard(kind, title, steps) {
    var items = steps.map(function(step) {
      return '<li>' + step + '</li>';
    }).join('');
    return '<section class="race-step"><h2>' + osIcon(kind) + esc(title) +
        '</h2><ol>' + items + '</ol></section>';
  }

  function setupHtml() {
    return '<div class="race-gate race-setup" id="raceSetup">' +
        '<a class="race-logo" href="index.html">thinka<span>.</span></a>' +
        '<h1>Host a class race</h1>' +
        '<p class="race-lead">To host a class, close this page and double-click <strong>Start Class</strong> in the Thinka folder.</p>' +
        '<div class="race-steps">' +
        stepCard('mac', 'Mac', [
          'Open the Thinka Coding Games folder.',
          'Double-click <strong>Start Class (Mac)</strong>.',
          'The first time, if the Mac says it cannot open the file: right-click it, choose <strong>Open</strong>, then <strong>Open</strong>.',
          'Leave that window open. Close it when the class is finished.'
        ]) +
        stepCard('win', 'Windows', [
          'Open the Thinka Coding Games folder.',
          'Double-click <strong>Start Class (Windows)</strong>.',
          'If Windows asks, choose <strong>More info</strong>, then <strong>Run anyway</strong>.',
          'Leave that window open. Close it when the class is finished.'
        ]) +
        '</div>' +
        '<p class="race-rules">Students on the same Wi-Fi join from the address on the Teacher screen. Solo games do not need Start Class. Double-click <strong>START HERE</strong>.</p>' +
        '</div>';
  }

  function joinAddress() {
    if (urls.length) {
      return urls[0];
    }
    if (!isLocalHost() && location.protocol !== 'file:' && location.origin) {
      return location.origin + '/race.html';
    }
    return '';
  }

  function qrMarkup(address) {
    if (!address || !window.ThinkaQr) {
      return '';
    }
    try {
      return '<div class="race-qr" id="joinQr">' + ThinkaQr.svg(address) + '</div>';
    } catch (err) {
      return '';
    }
  }

  function render() {
    if (location.protocol === 'file:' || (offline && !state)) {
      app.innerHTML = setupHtml();
      return;
    }
    if (!state || !state.you) {
      if (teacherSeat) {
        app.innerHTML = '<div class="race-gate" id="raceOpening"><a class="race-logo" href="index.html">thinka<span>.</span></a>' +
            '<h1>Opening the class</h1>' +
            '<p class="race-lead">The Teacher page is connecting. Students will use the address that appears next.</p>' +
            '<p class="race-error">' + esc(errorText) + '</p></div>';
        return;
      }
      if (signedName && !autoJoinSent && !errorText) {
        autoJoinSent = true;
        send({type: 'join', name: nameDraft || signedName});
        app.innerHTML = '<div class="race-gate" id="raceJoin"><a class="race-logo" href="index.html">thinka<span>.</span></a>' +
            '<h1>Joining the race</h1>' +
            '<p class="race-lead">You are racing as <strong>' + esc(nameDraft || signedName) + '</strong>. Your Teacher starts the race.</p></div>';
        return;
      }
      app.innerHTML = '<div class="race-gate" id="raceJoin"><a class="race-logo" href="index.html">thinka<span>.</span></a>' +
          '<h1>Join the race</h1>' +
          '<p class="race-lead">Type your name. Your Teacher starts the race.</p>' +
          '<label>Your name<input id="nameInput" type="text" maxlength="16" autocomplete="off" value="' +
          esc(nameDraft) + '"></label>' +
          '<div class="race-actions"><button type="button" id="joinBtn">Join</button></div>' +
          (backHref ? '<p class="race-rules"><a href="' + esc(backHref) + '">Back to the lesson</a></p>' : '') +
          '<p class="race-error">' + esc(errorText) + '</p></div>';
      bindJoin();
      return;
    }
    if (state.phase === 'lobby') {
      gpMountedPhase = '';
      app.classList.remove('race-app--gp');
      if (window.ThinkaGrandPrixPhaser) window.ThinkaGrandPrixPhaser.destroy();
      renderLobby();
      return;
    }
    if (state.phase === 'countdown') {
      app.innerHTML = '<div class="race-board"><div class="race-count">' +
          esc(state.countdown) + '</div>' + lineBanner() + lanes(state.players) + '</div>';
      return;
    }
    if (state.phase !== 'podium') {
      countedRace = false;
    }
    if (state.phase === 'race') {
      renderRace();
      return;
    }
    renderPodium();
  }

  function bindJoin() {
    var nameInput = document.getElementById('nameInput');
    nameInput.addEventListener('input', function() {
      nameDraft = nameInput.value;
    });
    document.getElementById('joinBtn').addEventListener('click', function() {
      send({type: 'join', name: nameInput.value});
    });
    nameInput.addEventListener('keydown', function(event) {
      if (event.key === 'Enter') {
        send({type: 'join', name: nameInput.value});
      }
    });
    nameInput.focus();
  }

  function renderLobby() {
    var teacher = state.you === 'teacher';
    var address = joinAddress();
    var extras = urls.slice(1).map(function(url) {
      return '<div class="race-url race-url--extra">' + esc(url) + '</div>';
    }).join('');
    var roster = (state.players || []).map(function(player) {
      return '<div><i class="race-swatch" style="background:' + esc(player.color) +
          '"></i>' + esc(player.name) + '</div>';
    }).join('') || '<p class="race-lead">Waiting for students.</p>';
    var humans = (state.players || []).filter(function(player) {
      return !player.bot;
    }).length;
    var fill = humans > 0 && humans < 4 ?
        '<p class="race-lead">Computer racers join at the start so the track has 4 cars.</p>' : '';
    var levels = [
      ['easy', 'Easy'],
      ['medium', 'Medium'],
      ['hard', 'Hard']
    ].map(function(level) {
      var on = state.difficulty === level[0] ? ' is-on' : '';
      return '<button type="button" class="race-line race-diff' + on +
          '" data-diff="' + level[0] + '"' + (teacher ? '' : ' disabled') + '>' +
          level[1] + '</button>';
    }).join('');
    var start = teacher ?
        '<button type="button" id="startBtn"' +
        ((state.players && state.players.length) ? '' : ' disabled') +
        '>Start</button>' : '';
    app.innerHTML = '<div class="race-lobby"><div class="race-top"><a class="race-logo" href="index.html">thinka<span>.</span></a></div>' +
        '<h1>' + (teacher ? 'Host the class' : 'You are in') + '</h1>' +
        (teacher ? '<p class="race-lead">Students on this Wi-Fi open this address, or scan the code:</p>' +
            '<div class="race-joinbox"><div class="race-url" id="joinAddress">' +
            esc(address || 'No Wi-Fi address yet. Connect this laptop to the classroom Wi-Fi and start the class again.') +
            '</div>' + qrMarkup(address) + '</div>' + extras :
            '<p class="race-lead">Wait for your Teacher to start. The line changes by itself during the race.</p>') +
        '<h2>Computer speed</h2><div class="race-lines race-diffs">' + levels +
        '</div><p class="race-rules">Same setting, different speeds. One computer is slower, one is quicker.</p>' +
        '<h2>Racers</h2><div class="race-roster">' + roster + '</div>' + fill +
        '<p class="race-rules">' + esc(rulesLine()) + '</p>' +
        '<div class="race-actions">' + start +
        (teacher && !embedded ? '<a class="race-line" href="live.html" target="_top">Teacher Dashboard</a>' : '') +
        '</div>' +
        '<p class="race-error">' + esc(errorText) + '</p></div>';
    if (teacher) {
      document.getElementById('startBtn').addEventListener('click', function() {
        send({type: 'start'});
      });
      app.querySelectorAll('[data-diff]').forEach(function(button) {
        button.addEventListener('click', function() {
          send({type: 'difficulty', difficulty: button.getAttribute('data-diff')});
        });
      });
    }
  }

  function lineBanner() {
    if (state.lineId !== seenLine) {
      if (seenLine && state.phase === 'race') {
        lineFlashUntil = Date.now() + 700;
      }
      seenLine = state.lineId;
    }
    var flash = Date.now() < lineFlashUntil ? ' race-now--flash' : '';
    return '<p class="race-now' + flash + '">' + esc(state.line) + '</p>';
  }

  function renderRace() {
    var player = me();
    var seconds = Math.ceil((state.msLeft || 0) / 1000);
    if (usePhaser()) {
      app.classList.add('race-app--gp');
      if (gpMountedPhase !== 'race' || !document.getElementById('gpStage')) {
        gpMountedPhase = 'race';
        var typing = player ?
            '<div class="gp-bottom"><div class="race-prompt" id="gpPrompt" aria-live="polite">' +
            promptHtml(state.line, player.pos) + '</div><p class="race-rules" id="gpRules">' +
            esc(rulesLine()) + '</p></div>' :
            '<div class="gp-bottom"><p class="race-lead" style="margin:0">Thinka Grand Prix: watch the cars zoom! Racers who type 3 letters right in a row get a Turbo Boost.</p></div>';
        app.innerHTML = '<div class="race-board race-board--gp">' +
            '<div class="gp-topbar">' +
              '<a class="race-logo" href="index.html">thinka<span>.</span> Grand Prix</a>' +
              '<div class="gp-controls">' + themeControlsHtml() + '</div>' +
              '<div class="gp-clock-pill" id="gpClock">' + seconds + 's</div>' +
            '</div>' +
            '<div class="gp-stage-wrap" id="gpStage"></div>' +
            typing +
            '</div>';
        bindGpControls();
        window.ThinkaGrandPrixPhaser.mount(document.getElementById('gpStage'), {
          theme: gpPrefs.theme,
          teamMode: gpPrefs.teamMode,
          state: state
        });
      } else {
        var clk = document.getElementById('gpClock');
        if (clk) clk.textContent = seconds + 's';
        if (player) {
          var pr = document.getElementById('gpPrompt');
          if (pr) pr.innerHTML = promptHtml(state.line, player.pos);
          var rl = document.getElementById('gpRules');
          if (rl) rl.textContent = rulesLine();
        }
        if (window.ThinkaGrandPrixPhaser.current) {
          window.ThinkaGrandPrixPhaser.current.update(state, gpPrefs);
        }
      }
      return;
    }
    app.classList.remove('race-app--gp');
    var typing = '';
    if (player) {
      typing = '<div class="race-prompt" aria-live="polite">' +
          promptHtml(state.line, player.pos) + '</div><p class="race-rules">' +
          esc(rulesLine()) + '</p>';
    }
    app.innerHTML = '<div class="race-board"><div class="race-top"><a class="race-logo" href="index.html">thinka<span>.</span></a>' +
        '<div class="race-clock">' + seconds + '</div></div>' +
        lineBanner() + lanes(state.players) + typing + '</div>';
  }

  // One finished race counts once toward the Race stars on the hub
  // (thinkaGame_race, read by common/thinka_rewards.js and the class hub).
  var countedRace = false;

  function countRace() {
    var player = me();
    if (countedRace || state.you !== 'player' || !player) {
      return;
    }
    countedRace = true;
    try {
      var saved = JSON.parse(localStorage.getItem('thinkaGame_race') || '{}') || {};
      var place = Number(player.place) || 0;
      saved.races = (Number(saved.races) || 0) + 1;
      if (place && (!saved.best || place < saved.best)) {
        saved.best = place;
      }
      localStorage.setItem('thinkaGame_race', JSON.stringify(saved));
    } catch (e) {
      // Storage off: the race still works.
    }
  }

  function renderPodium() {
    var teacher = state.you === 'teacher';
    countRace();
    var winner = (state.players || [])[0];
    if (usePhaser()) {
      app.classList.add('race-app--gp');
      if (gpMountedPhase !== 'podium' || !document.getElementById('gpStage')) {
        gpMountedPhase = 'podium';
        app.innerHTML = '<div class="race-board race-board--gp">' +
            '<div class="gp-topbar">' +
              '<a class="race-logo" href="index.html">thinka<span>.</span> Grand Prix</a>' +
              '<div class="gp-controls">' + themeControlsHtml() + '</div>' +
              (teacher ? '<button type="button" id="againBtn">New race</button>' :
                '<span class="gp-clock-pill">FINISH</span>') +
            '</div>' +
            '<div class="gp-stage-wrap" id="gpStage"></div>' +
            '<div class="gp-bottom"><p class="race-lead" style="margin:0">' +
              (winner ? '<strong>' + esc(winner.name) + '</strong> takes the chequered flag! ' : '') +
              (teacher ? 'Click New race to run another round.' : 'Wait for your Teacher to start a new race.') +
            '</p></div>' +
            '</div>';
        bindGpControls();
        if (teacher && document.getElementById('againBtn')) {
          document.getElementById('againBtn').addEventListener('click', function() {
            gpMountedPhase = '';
            send({type: 'again'});
          });
        }
        window.ThinkaGrandPrixPhaser.mount(document.getElementById('gpStage'), {
          theme: gpPrefs.theme,
          teamMode: gpPrefs.teamMode,
          state: state
        });
      } else if (window.ThinkaGrandPrixPhaser.current) {
        window.ThinkaGrandPrixPhaser.current.update(state, gpPrefs);
      }
      return;
    }
    app.classList.remove('race-app--gp');
    app.innerHTML = '<div class="race-board"><h1>' +
        (winner ? esc(winner.name) + ' wins' : 'Race over') + '</h1>' +
        podium(state.players || []) +
        (teacher ? '<button type="button" id="againBtn">New race</button>' :
            '<p class="race-lead">Wait for your Teacher to start a new race.</p>') +
        '</div>';
    if (teacher) {
      document.getElementById('againBtn').addEventListener('click', function() {
        send({type: 'again'});
      });
    }
  }

  document.addEventListener('keydown', function(event) {
    if (!state || state.phase !== 'race' || state.you !== 'player') {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
      return;
    }
    if (event.key !== ' ' && event.key.length !== 1) {
      return;
    }
    event.preventDefault();
    if (demoMode && state && state.players && state.players[0]) {
      var meP = me();
      if (meP) {
        meP.pos += 2;
        meP.streak = (meP.streak || 0) + 1;
        meP.speed = meP.streak >= 3;
        render();
      }
      return;
    }
    send({type: 'key', key: event.key});
  });

  if (demoMode) {
    startDemoRace();
  } else if (location.protocol === 'file:') {
    offline = true;
    render();
  } else {
    connect();
    loadUrls();
    render();
  }
})();
