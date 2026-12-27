/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 4 Market Lane · Evening Rush for Grades 4–9, module `rush`.
 *
 * Explore (both crews, auto-advancing): the benchmark (a grade passage,
 * baseline net WPM into thinkaMetric_keys), the net-speed hook (40 WPM with
 * 20 mistakes against 25 with none) and "beat your baseline" against a
 * ghost. The ghost's finish line is the hand-off into the exercise.
 *
 * Arcade Crew (Gr 4–6): Evening Rush, two waves of customers (the second
 * faster) with the grade's accuracy floor; under the floor the wave runs
 * again (a wrong attempt, in purple). Grade 4's timer is gentle: nobody
 * walks off. Then two choice points: the story card / opening screen and
 * the sound palette (four packs, swap one sound).
 *
 * Studio Crew (Gr 7–9): Code Blueprint, typing the cart's v0.0 skeleton
 * from a printed blueprint with symbol accuracy against the floor (Grade 9
 * types a spec block first). The same two choice points, with sfx() for the
 * sound. Grades 8–9 then do the CAT Desk · Market Ledger in Signal OS.
 *
 * Market Dash (the team race) opens from the HUD: race.html on the class
 * hub, which Start Class already runs. No stops, no Next button, no
 * voice-over. Choices never count as wrong. Mistakes are purple. Only
 * browser-capturable shortcuts are used.
 */
(function(root) {
  var run = null;
  var B = function() { return root.RushBank; };
  var K = function() { return root.KeylineBank; };
  var ART = function() { return root.ThinkaRushArt; };
  var KA = function() { return root.ThinkaKeylineArt; };

  // ---------------------------------------------------------------------
  // Shared helpers.

  function gradeOf(ctx) {
    var g = Number(ctx && ctx.grade) ||
        Number(root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || 5;
    return Math.max(4, Math.min(9, g));
  }

  function senior(grade) {
    return grade >= 7;
  }

  function crew(grade) {
    return senior(grade) ? 'Studio Crew' : 'Arcade Crew';
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function starsOf(wrong, hints) {
    if (root.ThinkaMetrics) {
      return ThinkaMetrics.explainerStars(wrong, hints);
    }
    if (wrong <= 1 && hints <= 1) {
      return 3;
    }
    return wrong <= 4 ? 2 : 1;
  }

  function nowSec() {
    return Math.floor(Date.now() / 1000);
  }

  function sfx(name) {
    if (root.ThinkaSfx && ThinkaSfx.play) {
      ThinkaSfx.play(name);
    }
  }

  function wait(ctx, ms) {
    return ctx && ctx.fast ? 30 : ms;
  }

  function readJson(key) {
    try {
      return JSON.parse(root.localStorage.getItem(key) || '{}') || {};
    } catch (err) {
      return {};
    }
  }

  function writeJson(key, value) {
    if (root.ThinkaMetrics && ThinkaMetrics.write) {
      ThinkaMetrics.write(key, value);
      return;
    }
    try {
      root.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {}
  }

  function cart() {
    return root.ThinkaCart ? ThinkaCart.read() : {};
  }

  function firstName() {
    var s = root.ThinkaClass && ThinkaClass.session;
    return (s && (s.firstName || s.name)) || '';
  }

  function ensureRun(ctx, overtime) {
    var grade = gradeOf(ctx);
    if (run && run.overtime && !overtime && run.grade === grade) {
      return run;
    }
    var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
    var attempt = overtime ? 2 + (Number(readJson('thinkaBonus_t1w4').rounds) || 0) : 1;
    var seed = (!overtime && ctx && ctx.seed) || B().hashSeed(student + ':t1w4:' + attempt);
    if (run && run.seed === seed && run.grade === grade) {
      return run;
    }
    run = {
      grade: grade,
      seed: seed,
      overtime: !!overtime,
      started: Date.now(),
      score: 0,
      wrong: 0,
      hints: 0,
      bench: null,
      waves: [],
      waveTries: [0, 0],
      blueprint: null,
      story: null,
      sound: null,
      ledger: null,
      missed: {}
    };
    return run;
  }

  function live(scene, index, total) {
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({week: 4, part: 'exercise', scene: scene, sceneIndex: index,
        sceneTotal: total, status: 'working'});
    }
  }

  function palette() {
    var c = cart();
    return c && c.palette ? c.palette.colours.slice() : ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
  }

  function themeId() {
    var c = cart();
    return (c && c.theme) || 'karoo-dusk';
  }

  function heroSprites() {
    var c = cart();
    var list = [];
    var sp = (c && c.sprites) || {};
    [['hero', 'hero'], ['enemy', 'enemy'], ['collectible', 'collectible']].forEach(function(pair) {
      var s = sp[pair[0]];
      if (s && s.frames && s.frames[0] && root.ThinkaCart) {
        list.push({slot: pair[1], w: s.w, h: s.h, grid: ThinkaCart.decodeSprite(s.frames[0], s.w, s.h)});
      }
    });
    if (!list.length && root.PrecisionBank && PrecisionBank.starter) {
      list.push({slot: 'hero', w: 16, h: 16, grid: PrecisionBank.starter('runner', 16)});
    }
    return list;
  }

  function flowNames(grade) {
    if (senior(grade)) {
      return grade >= 8 ? ['Blueprint', 'Opening', 'Sound', 'Ledger'] : ['Blueprint', 'Opening', 'Sound'];
    }
    return ['Wave 1', 'Wave 2', 'Story', 'Sound'];
  }

  var EXPLORE = ['Speed test', 'Net speed', 'Ghost'];

  // ---------------------------------------------------------------------
  // Shell: HUD 48 · stage (left rail · centre · right rail) · status 40.

  function hud(opts) {
    var grade = run.grade;
    var pips = (opts.pips || []).map(function(state, i) {
      return '<i class="pr-pip' + (state === 'done' ? ' is-done' : (state === 'now' ? ' is-now' : '')) +
        '" title="' + esc((opts.pipNames || [])[i] || '') + '"></i>';
    }).join('');
    var stats = (opts.stats || []).map(function(s) {
      return '<div class="pr-stat"><small>' + esc(s.label) + '</small><b id="' + s.id + '">' + esc(s.value) + '</b></div>';
    }).join('');
    return '<header class="kl-hud rs-hud">' +
      '<a class="pr-back" href="lessons.html">← Lessons</a>' +
      '<span class="pr-title">Week 4 · ' + esc(opts.title) + '</span>' +
      '<span class="pr-chip">Gr ' + grade + ' · ' + crew(grade) + '</span>' +
      (opts.cat ? '<span class="pr-chip pr-chip--cat">' + ART().sheetIcon() + 'CAT Desk · Market Ledger</span>' : '') +
      (run.overtime ? '<span class="pr-chip pr-chip--rush">Keep going</span>' : '') +
      '<div class="pr-pips">' + pips + '</div>' + stats +
      '<button type="button" class="pr-back rs-dashbtn" id="rsDash" aria-expanded="false">' + ART().dashCart() + 'Market Dash</button>' +
      '<button type="button" class="pr-back pr-help" id="rsHelp" aria-pressed="false">Need help</button>' +
      '</header>';
  }

  function shell(ctx, opts, left, centre, right, status) {
    document.body.classList.add('is-keyline');
    document.body.classList.add('is-rush');
    ctx.root.innerHTML = '<div class="kl-app rs-app' + (senior(run.grade) ? ' is-studio' : ' is-arcade') +
      (opts.cls ? ' ' + opts.cls : '') + '" data-rush="1">' +
      '<div class="kl-sky">' + ART().lane(senior(run.grade) ? 'night' : 'dusk') + '</div>' +
      hud(opts) +
      '<div class="kl-stage">' +
        '<aside class="kl-rail kl-left">' + left + '</aside>' +
        '<main class="kl-centre">' + centre + '</main>' +
        '<aside class="kl-rail kl-right">' + right + '</aside>' +
      '</div>' +
      '<div class="kl-status"><span>' + status + '</span></div>' +
      dashPopHtml() + '</div>';
    var help = document.getElementById('rsHelp');
    var xpHelp = document.getElementById('xpHelp');
    if (help && xpHelp) {
      help.setAttribute('aria-pressed', xpHelp.getAttribute('aria-pressed') || 'false');
      help.addEventListener('click', function() {
        xpHelp.click();
        help.setAttribute('aria-pressed', xpHelp.getAttribute('aria-pressed') || 'false');
      });
    }
    bindDash(ctx);
    return ctx.root.querySelector('.kl-app');
  }

  function botBlock(text) {
    return '<div class="pr-botrow"><div class="pr-bot" id="rsBot"></div>' +
      '<p class="pr-quip" id="rsQuip">' + esc(text) + '</p></div>';
  }

  function mountBot(p) {
    var host = document.getElementById('rsBot');
    if (host && root.ThinkaBot) {
      ThinkaBot.mount(host, {id: 'rsBotSvg', pose: p || 'idle'});
    }
  }

  function pose(name) {
    var el = document.getElementById('rsBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, name);
    }
  }

  function quip(text) {
    var el = document.getElementById('rsQuip');
    if (el) {
      el.textContent = text;
    }
  }

  function paintScore(ctx) {
    var el = document.getElementById('rsScore');
    if (el) {
      el.textContent = String(run.score);
    }
    if (ctx && ctx.score) {
      ctx.score(run.score);
    }
  }

  /** Purple, cheap mistakes. counts=false for a slip that isn't a wrong attempt. */
  function oops(ctx, text, counts) {
    if (counts !== false) {
      ctx.recordAttempt(false);
      run.wrong++;
      run.score = Math.max(0, run.score - 50);
    } else {
      run.score = Math.max(0, run.score - 5);
    }
    paintScore(ctx);
    pose('bump');
    sfx('bonk');
    var el = document.getElementById('rsOops');
    if (el) {
      el.textContent = text;
      el.className = 'pr-oops is-on';
    }
    root.setTimeout(function() {
      pose('encourage');
    }, wait(ctx, 600));
  }

  function clearOops() {
    var el = document.getElementById('rsOops');
    if (el) {
      el.textContent = '';
      el.className = 'pr-oops';
    }
  }

  function stamp(host, text) {
    var el = document.createElement('div');
    el.className = 'pr-stamp';
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1FA463" stroke="#241C35" stroke-width="2"/>' +
      '<path d="M7 12.5l3.2 3L17 9" fill="none" stroke="#FBF6EC" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<b>' + esc(text) + '</b>';
    (host || document.body).appendChild(el);
    sfx('snap');
    return el;
  }

  function pipsAt(index, total) {
    var out = [];
    for (var i = 0; i < total; i++) {
      out.push(i < index ? 'done' : (i === index ? 'now' : ''));
    }
    return out;
  }

  function stats() {
    return [{label: 'Score', id: 'rsScore', value: run.score}];
  }

  // ---------------------------------------------------------------------
  // Market Dash: the team race on the class hub (race.html). The
  // teacher opens it from the Teacher Dashboard; nobody needs a terminal.

  function dashUrl() {
    var name = firstName();
    var back = 'lesson-play.html?week=4&grade=' + run.grade;
    return 'race.html?join=1' + (name ? '&name=' + encodeURIComponent(name) : '') +
      '&team=market-dash&back=' + encodeURIComponent(back);
  }

  function dashPopHtml() {
    return '<div class="rs-dashpop" id="rsDashPop" role="dialog" aria-label="Market Dash" hidden>' +
      '<div class="rs-dashpop-art">' + ART().dashCart() + '</div>' +
      '<p class="pr-kicker">Big screen · team race</p>' +
      '<h2 class="pr-h">Market Dash</h2>' +
      '<p class="pr-small">Your table is a team. You type your own grade\'s passage, so every grade counts the same.</p>' +
      '<p class="rs-dash-hub" id="rsDashHub"><i></i><span>Checking the class hub…</span></p>' +
      '<div class="rs-dash-row"><a class="pr-go rs-dash-join" id="rsDashJoin" href="' + esc(dashUrl()) + '" target="_blank" rel="noopener">Join Market Dash</a>' +
        '<button type="button" class="pr-back" id="rsDashClose">Back to the lane</button></div>' +
      '</div>';
  }

  function bindDash(ctx) {
    var btn = document.getElementById('rsDash');
    var pop = document.getElementById('rsDashPop');
    if (!btn || !pop) {
      return;
    }
    function show(on) {
      pop.hidden = !on;
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) {
        checkHub();
      }
    }
    btn.addEventListener('click', function() {
      show(pop.hidden);
    });
    document.getElementById('rsDashClose').addEventListener('click', function() {
      show(false);
    });
    function esc2(event) {
      if (event.key === 'Escape' && !pop.hidden) {
        show(false);
      }
    }
    document.addEventListener('keydown', esc2);
    ctx.onCleanup(function() {
      document.removeEventListener('keydown', esc2);
    });
  }

  function checkHub() {
    var hub = document.getElementById('rsDashHub');
    if (!hub) {
      return;
    }
    function say(on, text) {
      hub.className = 'rs-dash-hub' + (on ? ' is-on' : ' is-off');
      hub.querySelector('span').textContent = text;
    }
    if (!root.fetch || (root.location && root.location.protocol === 'file:')) {
      say(false, 'Ask your Teacher to switch on the class hub.');
      return;
    }
    root.fetch('/race/info').then(function(res) {
      if (!res.ok) {
        throw new Error('no race');
      }
      say(true, 'Class hub is on. Join when your Teacher opens the race.');
    }).catch(function() {
      say(false, 'Ask your Teacher to start Market Dash.');
    });
  }

  // ---------------------------------------------------------------------
  // Keys. One document listener per scene; strokes are typed characters
  // or whitelisted names. Text fields keep their own keys.

  var NAMED = {Enter: 1, Backspace: 1, Delete: 1, ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Home: 1, End: 1,
    Escape: 1, F2: 1};

  function strokeOf(event) {
    var key = event.key || '';
    if (event.ctrlKey || event.metaKey) {
      var combo = root.ThinkaOS ? ThinkaOS.normalize(event) : '';
      return root.ThinkaOS && ThinkaOS.isAllowed(combo) ? combo : '';
    }
    if (event.altKey) {
      return '';
    }
    if (key.length === 1) {
      return key;
    }
    if (NAMED[key]) {
      return (event.shiftKey && /^Arrow|Home|End/.test(key) ? 'Shift+' : '') + key;
    }
    return '';
  }

  function codeBase(event) {
    var code = event.code || '';
    var map = {ShiftLeft: 'ShiftL', ShiftRight: 'ShiftR', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', MetaLeft: 'Ctrl',
      MetaRight: 'Ctrl', Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
      Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', CapsLock: 'Caps'};
    if (map[code]) {
      return map[code];
    }
    if (/^Key[A-Z]$/.test(code)) {
      return code.slice(3).toLowerCase();
    }
    if (/^Digit[0-9]$/.test(code)) {
      return code.slice(5);
    }
    var k = event.key || '';
    if (k.length === 1) {
      return K().keyFor(k).base;
    }
    return NAMED[k] ? k : '';
  }

  function inField(event) {
    var t = event.target;
    return t && t.tagName && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }

  /** handler(stroke, event) → true when it used the stroke. */
  function capture(ctx, handler, opts) {
    var o = opts || {};
    function down(event) {
      if (inField(event)) {
        return;
      }
      var pop = document.getElementById('rsDashPop');
      if (pop && !pop.hidden) {
        return;
      }
      if (o.kb) {
        lightKey(o.kb, codeBase(event), true);
      }
      var stroke = strokeOf(event);
      if (!stroke) {
        return;
      }
      if (handler(stroke, event) === true) {
        event.preventDefault();
      }
    }
    function up(event) {
      if (o.kb) {
        lightKey(o.kb, codeBase(event), false);
      }
    }
    document.addEventListener('keydown', down);
    document.addEventListener('keyup', up);
    ctx.onCleanup(function() {
      document.removeEventListener('keydown', down);
      document.removeEventListener('keyup', up);
    });
  }

  function keyEl(kb, base) {
    if (!kb || !base) {
      return null;
    }
    return kb.querySelector('[data-key="' + (base === '"' ? '\\"' : base.replace(/\\/g, '\\\\')) + '"]');
  }

  function lightKey(kb, base, on) {
    var el = keyEl(kb, base);
    if (el) {
      el.classList.toggle('is-down', !!on);
    }
  }

  function flashKey(kb, base, cls, ms) {
    var el = keyEl(kb, base);
    if (!el) {
      return;
    }
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    root.setTimeout(function() {
      el.classList.remove(cls);
    }, ms || 420);
  }

  function guide(kb, ch) {
    if (!kb) {
      return;
    }
    kb.querySelectorAll('.is-next').forEach(function(el) {
      el.classList.remove('is-next');
    });
    if (ch == null || ch === '') {
      return;
    }
    var k = K().keyFor(ch);
    var el = keyEl(kb, k.base);
    if (el) {
      el.classList.add('is-next');
    }
    if (k.shiftKey) {
      var sh = keyEl(kb, k.shiftKey);
      if (sh) {
        sh.classList.add('is-next');
      }
    }
  }

  function typedHtml(text, pos) {
    var done = text.slice(0, pos);
    var next = text.charAt(pos);
    var rest = text.slice(pos + 1);
    return '<span class="kl-done">' + esc(done) + '</span>' +
      (next ? '<span class="kl-next">' + (next === ' ' ? '&nbsp;' : esc(next)) + '</span>' : '') +
      '<span class="kl-rest">' + esc(rest) + '</span>';
  }

  function slipName(want) {
    var k = K().keyFor(want);
    return (k.shift ? 'Shift + ' : '') + (want === ' ' ? 'Space' : k.base.toUpperCase()) + ' next.';
  }

  function missKey(store, want) {
    var mk = want === ' ' ? 'Space' : (K().keyFor(want).shift ? want : want.toLowerCase());
    store[mk] = (store[mk] || 0) + 1;
  }

  function shake(el) {
    if (!el) {
      return;
    }
    el.classList.remove('is-shake');
    void el.offsetWidth;
    el.classList.add('is-shake');
  }

  // ---------------------------------------------------------------------
  // Explore 1: the benchmark (never wrong). Baseline net WPM goes into
  // thinkaMetric_keys so the reports and Market Dash can use it.

  function exploreRail(active) {
    var lines = ['Type for 60 seconds. See where you start.', 'Net speed = speed minus mistakes.', 'Race a ghost of your first try.'];
    return '<div class="pr-card kl-moves-card rs-explore">' +
      '<p class="pr-kicker">Explore · Evening Rush</p><h2 class="pr-h">How fast is fast?</h2>' +
      '<ol class="kl-moves">' + EXPLORE.map(function(m, i) {
        return '<li class="kl-move' + (i < active ? ' is-done' : (i === active ? ' is-now' : '')) + '">' +
          '<span class="kl-num">' + (i + 1) + '</span><span>' + esc(m) + '<small>' + esc(lines[i]) + '</small></span>' +
          (i < active ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('') + '</ol>' +
      botBlock(active === 0 ? 'Eyes on the screen. Accuracy first, then speed.' :
          (active === 1 ? 'Quick question before the rush.' : 'The lantern is you, earlier.')) + '</div>';
  }

  function meterHtml(items) {
    return '<div class="kl-meters">' + items.map(function(m) {
      return '<div class="kl-meter' + (m.cls ? ' ' + m.cls : '') + '"><small>' + esc(m.label) + '</small><b id="' + m.id + '">' +
        esc(m.value) + '</b></div>';
    }).join('') + '</div>';
  }

  function setupBench(ctx) {
    var r = ensureRun(ctx);
    var studio = senior(r.grade);
    var text = B().benchPassage(r.grade, r.seed);
    var st = {pos: 0, correct: 0, slips: 0, started: 0, done: false, missed: {}};
    var limit = 60;
    var timer = 0;
    ctx.onCleanup(function() {
      root.clearInterval(timer);
    });
    var centre = '<div class="pr-card rs-typecard" data-critical>' +
      '<div class="rs-awning">' + ART().awningLanterns(700) + '</div>' +
      '<div class="rs-passage' + (studio ? ' is-code' : '') + '" id="rsPassageBox"><p class="kl-typed rs-typed" id="rsTyped">' + typedHtml(text, 0) + '</p></div>' +
      '<div class="rs-clock"><span>60-second speed test</span><div class="kl-pbar rs-timebar"><i id="rsTime"></i></div><b id="rsLeft">60 s</b></div>' +
      '<div class="kl-kbwrap">' + KA().keyboard({fingers: r.grade === 4, nav: false}) + '</div></div>';
    var right = '<div class="pr-card kl-tally">' +
      '<p class="pr-kicker">Your starting speed</p>' +
      meterHtml([{label: 'Speed', id: 'rsGross', value: '0'}, {label: 'Net words/min', id: 'rsNet', value: '0', cls: 'kl-meter--combo'},
        {label: 'Accuracy', id: 'rsAcc', value: '100%'}, {label: 'Mistakes', id: 'rsSlips', value: '0'}]) +
      '<p class="pr-task" data-critical>Type the passage. The clock starts on your first key.</p>' +
      '<p class="pr-small">The speed test is never marked wrong. It is just your starting line.</p>' +
      '<p class="pr-oops" id="rsOops" role="status"></p></div>';
    shell(ctx, {title: 'Speed test', pips: pipsAt(0, 3), pipNames: EXPLORE, stats: stats()},
    exploreRail(0), centre, right, 'Type on your real keyboard · a wrong key bounces in purple · the clock is 60 seconds');
    mountBot('wave');
    var kb = ctx.root.querySelector('.kl-kb');
    guide(kb, text.charAt(0));

    function elapsed() {
      return st.started ? (Date.now() - st.started) / 1000 : 0;
    }

    function paint() {
      var sec = Math.max(1, elapsed());
      document.getElementById('rsGross').textContent = String(B().grossWpm(st.correct, sec));
      document.getElementById('rsNet').textContent = String(B().netWpm(st.correct, st.slips, sec));
      document.getElementById('rsAcc').textContent = B().accuracyPct(st.correct, st.slips) + '%';
      document.getElementById('rsSlips').textContent = String(st.slips);
    }

    function finish() {
      if (st.done) {
        return;
      }
      st.done = true;
      root.clearInterval(timer);
      guide(kb, '');
      var sec = Math.max(1, Math.min(limit, elapsed()));
      var net = B().netWpm(st.correct, st.slips, sec);
      var gross = B().grossWpm(st.correct, sec);
      var acc = B().accuracyPct(st.correct, st.slips);
      r.bench = {netWpm: net, grossWpm: gross, accuracyPct: acc, sec: Math.round(sec), chars: st.correct, slips: st.slips,
        complete: st.pos >= text.length};
      var keys = readJson('thinkaMetric_keys');
      keys.baselineWpm = net;
      keys.baselineGross = gross;
      keys.baselineAt = nowSec();
      keys.accuracyPct = acc;
      keys.missedKeys = B().mergeMissed(keys.missedKeys, st.missed);
      writeJson('thinkaMetric_keys', keys);
      r.missed = B().mergeMissed(r.missed, st.missed);
      run.score += 100;
      paintScore(ctx);
      paint();
      pose('proud');
      stamp(ctx.root.querySelector('.rs-typecard'), 'Start: ' + net + ' words a minute · ' + acc + '%');
      ctx.advance();
    }

    capture(ctx, function(stroke) {
      if (st.done || stroke.length !== 1) {
        return stroke === ' ';
      }
      if (!st.started) {
        st.started = Date.now();
        timer = root.setInterval(function() {
          var left = Math.max(0, limit - elapsed());
          var bar = document.getElementById('rsTime');
          if (bar) {
            bar.style.width = (left / limit * 100) + '%';
            bar.parentNode.classList.toggle('is-low', left < 10);
            document.getElementById('rsLeft').textContent = Math.ceil(left) + ' s';
          }
          if (left <= 0) {
            finish();
          }
        }, 200);
      }
      var want = text.charAt(st.pos);
      if (stroke === want) {
        st.pos++;
        st.correct++;
        sfx('tap');
        flashKey(kb, K().keyFor(stroke).base, 'is-hit');
        document.getElementById('rsTyped').innerHTML = typedHtml(text, st.pos);
        clearOops();
        paint();
        if (st.pos >= text.length) {
          finish();
          return true;
        }
        guide(kb, text.charAt(st.pos));
        return true;
      }
      st.slips++;
      missKey(st.missed, want);
      flashKey(kb, K().keyFor(stroke).base, 'is-slip', 520);
      shake(document.getElementById('rsPassageBox'));
      oops(ctx, slipName(want), false);
      paint();
      return true;
    }, {kb: kb});
  }

  // ---------------------------------------------------------------------
  // Explore 2: the hook. Is 40 WPM with 20 mistakes faster than 25 with none?

  function setupNet(ctx) {
    var r = ensureRun(ctx);
    var T = B().TYPISTS;
    var picked = false;
    var cards = T.map(function(t) {
      return '<button type="button" class="rs-typist" data-typist="' + t.id + '" data-critical>' +
        '<span class="rs-typist-art-wrap">' + ART().typist(t.look, {mistakes: Math.min(10, t.mistakes / 2), wpm: t.wpm}) + '</span>' +
        '<b>' + esc(t.name) + ' <kbd class="kl-ck">' + t.id.toUpperCase() + '</kbd></b>' +
        '<span class="rs-typist-stats"><i>' + t.wpm + ' words a minute</i><i>' + t.mistakes + ' mistakes</i></span>' +
        '<span class="rs-typist-net" id="rsNet_' + t.id + '"></span></button>';
    }).join('');
    var mine = r.bench ? 'Your speed test: ' + r.bench.grossWpm + ' words a minute, ' + r.bench.slips + ' mistakes, ' + r.bench.netWpm + ' net.' : '';
    var centre = '<div class="pr-card rs-hook" data-critical>' +
      '<p class="pr-kicker">The big question</p>' +
      '<h2 class="rs-hook-q">Who gets more typed?</h2>' +
      '<div class="rs-typists">' + cards + '</div>' +
      '<p class="rs-hook-rule" id="rsRule">Tap a typist, or press A or B.</p></div>';
    var right = '<div class="pr-card kl-tally">' +
      '<p class="pr-kicker">Net speed</p>' +
      '<div class="rs-formula"><b>net</b><i>=</i><b>speed</b><i>−</i><b class="is-jac">mistakes</b><small>per minute</small></div>' +
      '<p class="pr-small">' + esc(mine) + '</p>' +
      '<p class="pr-small">Every mistake costs a word: you have to go back and fix it.</p>' +
      '<p class="pr-oops" id="rsOops" role="status"></p></div>';
    shell(ctx, {title: 'Net speed', pips: pipsAt(1, 3), pipNames: EXPLORE, stats: stats()},
    exploreRail(1), centre, right, 'Tap A or B · there is no wrong answer here, just a reveal');
    mountBot('think');

    function choose(id) {
      if (picked) {
        return;
      }
      picked = true;
      var winner = B().hookWinner();
      T.forEach(function(t) {
        var el = document.getElementById('rsNet_' + t.id);
        el.innerHTML = t.wpm + ' − ' + t.mistakes + ' = <b>' + B().typistNet(t) + ' net</b>';
        var card = ctx.root.querySelector('[data-typist="' + t.id + '"]');
        card.classList.add(t.id === winner ? 'is-win' : 'is-lose');
        card.classList.toggle('is-picked', t.id === id);
      });
      document.getElementById('rsRule').textContent = id === winner ? 'Yes. Fewer mistakes wins the evening.' :
          'Surprise: B wins. Speed minus mistakes.';
      quip(id === winner ? 'Accuracy pays.' : 'Those 20 fixes cost A a lot.');
      pose(id === winner ? 'cheer' : 'think');
      run.score += 50;
      paintScore(ctx);
      stamp(ctx.root.querySelector('.rs-hook'), 'Net = speed − mistakes');
      root.setTimeout(function() { ctx.advance(); }, wait(ctx, 900));
    }

    ctx.root.querySelectorAll('[data-typist]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        choose(btn.getAttribute('data-typist'));
      });
    });
    capture(ctx, function(stroke) {
      var s = String(stroke).toLowerCase();
      if (s === 'a' || s === 'b') {
        choose(s);
        return true;
      }
      return false;
    });
  }

  // ---------------------------------------------------------------------
  // Explore 3: beat your baseline against a ghost lantern. The finish line
  // hands off to the exercise.

  function setupGhost(ctx, overtime) {
    var r = ensureRun(ctx, overtime);
    var studio = senior(r.grade);
    var text = B().ghostLine(r.grade);
    var base = (r.bench && r.bench.netWpm) || Number(readJson('thinkaMetric_keys').baselineWpm) || 15;
    var cps = B().ghostCps(base);
    var st = {pos: 0, started: 0, done: false, slips: 0};
    var raf = 0;
    ctx.onCleanup(function() {
      root.clearInterval(raf);
    });
    var centre = '<div class="pr-card rs-typecard rs-ghostcard" data-critical>' +
      '<div class="rs-awning">' + ART().awningLanterns(700) + '</div>' +
      '<div class="rs-track" id="rsTrack">' +
        '<div class="rs-track-line' + (studio ? ' is-code' : '') + '" id="rsLine">' + charsHtml(text, 0, -1) + '</div>' +
      '</div>' +
      '<div class="rs-ghost-legend"><span class="rs-legend-ghost">' + ART().ghost() + 'Ghost · ' + base + ' words/min</span>' +
        '<span class="rs-legend-you"><i></i>You</span><b id="rsGhostGap">Ready</b></div>' +
      '<div class="kl-kbwrap">' + KA().keyboard({fingers: r.grade === 4, nav: false}) + '</div></div>';
    var right = '<div class="pr-card kl-tally">' +
      '<p class="pr-kicker">Beat your first try</p>' +
      meterHtml([{label: 'First try', id: 'rsBase', value: base + ' w/min'}, {label: 'Ghost time', id: 'rsGhostT',
        value: (text.length / cps).toFixed(1) + ' s'}]) +
      '<p class="pr-task" data-critical>Type the line before the lantern gets there.</p>' +
      '<p class="pr-small">It starts when you do. Then the evening rush begins.</p>' +
      '<p class="pr-oops" id="rsOops" role="status"></p></div>';
    shell(ctx, {title: 'Ghost', pips: pipsAt(2, 3), pipNames: EXPLORE, stats: stats()},
    exploreRail(2), centre, right, 'Type the line · the pale lantern types at your first-try speed');
    mountBot('point');
    var kb = ctx.root.querySelector('.kl-kb');
    guide(kb, text.charAt(0));

    function ghostAt() {
      if (!st.started) {
        return -1;
      }
      return Math.min(text.length, Math.floor((Date.now() - st.started) / 1000 * cps));
    }

    function paint() {
      document.getElementById('rsLine').innerHTML = charsHtml(text, st.pos, ghostAt());
      var g = ghostAt();
      var gap = document.getElementById('rsGhostGap');
      if (st.started && gap) {
        gap.textContent = st.pos >= g ? 'Ahead by ' + (st.pos - g) : 'Behind by ' + (g - st.pos);
        gap.className = st.pos >= g ? 'is-ahead' : 'is-behind';
      }
    }

    function finish() {
      st.done = true;
      root.clearInterval(raf);
      guide(kb, '');
      var mine = (Date.now() - st.started) / 1000;
      var ghostT = text.length / cps;
      var beat = mine <= ghostT;
      r.ghost = {sec: Math.round(mine * 10) / 10, ghostSec: Math.round(ghostT * 10) / 10, beat: beat};
      run.score += beat ? 120 : 60;
      paintScore(ctx);
      pose(beat ? 'cheer' : 'proud');
      stamp(ctx.root.querySelector('.rs-ghostcard'), beat ? 'Beat it by ' + (ghostT - mine).toFixed(1) + ' s' :
          'Ghost by ' + (mine - ghostT).toFixed(1) + ' s · rush time');
      if (overtime) {
        if (root.ThinkaBonus && ThinkaBonus.recordRound) {
          ThinkaBonus.recordRound('t1w4', true);
        }
        root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
        return;
      }
      root.setTimeout(function() { ctx.finish(); }, wait(ctx, 500));
    }

    capture(ctx, function(stroke) {
      if (st.done || stroke.length !== 1) {
        return stroke === ' ';
      }
      if (!st.started) {
        st.started = Date.now();
        raf = root.setInterval(paint, 120);
      }
      var want = text.charAt(st.pos);
      if (stroke === want) {
        st.pos++;
        sfx('tap');
        flashKey(kb, K().keyFor(stroke).base, 'is-hit');
        clearOops();
        paint();
        if (st.pos >= text.length) {
          finish();
          return true;
        }
        guide(kb, text.charAt(st.pos));
        return true;
      }
      st.slips++;
      flashKey(kb, K().keyFor(stroke).base, 'is-slip', 520);
      shake(document.getElementById('rsTrack'));
      oops(ctx, slipName(want), false);
      return true;
    }, {kb: kb});
  }

  /** The ghost line, one span per character so the lantern can ride it. */
  function charsHtml(text, pos, ghost) {
    var out = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      var cls = i < pos ? 'kl-done' : (i === pos ? 'kl-next' : 'kl-rest');
      out += '<span class="rs-ch ' + cls + (i === ghost ? ' is-ghost' : '') + '">' + (ch === ' ' ? '&nbsp;' : esc(ch)) +
        (i === ghost ? '<em class="rs-ghost">' + ART().ghost() + '</em>' : '') + '</span>';
    }
    if (ghost >= text.length) {
      out += '<span class="rs-ch is-ghost"><em class="rs-ghost">' + ART().ghost() + '</em>&nbsp;</span>';
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Arcade Crew exercise: Evening Rush, two waves.

  function waveState(r, w) {
    if (!r.waves[w]) {
      var tries = r.waveTries[w] || 0;
      var spec = B().waveOrders(r.grade, r.seed + tries * 101, w, r.overtime);
      r.waves[w] = {
        spec: spec,
        orders: spec.orders,
        index: 0,
        served: 0,
        lost: 0,
        points: 0,
        correct: 0,
        slips: 0,
        streak: 0,
        bestCombo: 0,
        missed: {},
        hints: 0,
        results: [],
        started: Date.now(),
        tries: tries
      };
    }
    return r.waves[w];
  }

  function waveRail(s, w, now) {
    var sp = B().spec(run.grade);
    return '<div class="pr-card kl-queue-card rs-wavecardrail">' +
      '<p class="pr-kicker">Evening Rush · ' + esc(sp.label) + '</p>' +
      '<h2 class="pr-h">Wave ' + (w + 1) + ' of 2 · ' + s.orders.length + ' customers</h2>' +
      '<p class="rs-new"><b>new</b> ' + esc(s.spec.introduces) + (w === 1 ? ' · faster' : '') + '</p>' +
      '<ol class="kl-custlist">' + s.orders.map(function(o, i) {
        var res = s.results[i];
        var state = res ? (res.served ? 'is-done' : 'is-lost') : (i === now ? 'is-now' : '');
        return '<li class="kl-cust ' + state + '"><span class="kl-num">' + (i + 1) + '</span>' +
          '<span class="kl-cust-name">' + esc(o.name) + '</span><small>' + esc(o.text.length > 14 ? o.kind : o.text) + '</small>' +
          (res ? '<em>' + (res.served ? '✓' : '↺') + '</em>' : '') + '</li>';
      }).join('') + '</ol>' +
      botBlock(s.index === 0 ? (w === 0 ? 'The lanterns are on. Here they come.' : 'Wave 2 is quicker. Stay accurate.') :
          (s.streak >= 3 ? 'Combo! Keep the streak.' : 'Next customer. Eyes on the order.')) + '</div>';
  }

  function flames(streak) {
    var out = '';
    for (var i = 0; i < 5; i++) {
      out += '<i class="kl-flame' + (i < streak ? ' is-lit' : '') + '"></i>';
    }
    return out;
  }

  function setupWave(ctx, w) {
    var r = ensureRun(ctx);
    var s = waveState(r, w);
    var timer = 0;
    var flow = flowNames(r.grade);
    ctx.onCleanup(function() {
      root.clearInterval(timer);
    });

    function show() {
      var o = s.orders[s.index];
      if (!o) {
        endWave();
        return;
      }
      var pos = 0;
      var slipsHere = 0;
      var started = Date.now();
      var total = o.patienceSec * 1000;
      var over = false;
      var waited = false;
      live('Wave ' + (w + 1) + ' · customer ' + (s.index + 1) + '/' + s.orders.length, w + 1, flow.length);
      var next = s.orders.slice(s.index + 1, s.index + 4);
      var acc = B().accuracyPct(s.correct, s.slips);
      var centre = '<div class="pr-card kl-stallcard rs-wavecard" data-critical>' +
        '<div class="kl-scene rs-scene">' +
          '<div class="kl-scene-bg">' + ART().lane('dusk') + '</div>' +
          '<div class="rs-scene-awning">' + ART().awningLanterns(700) + '</div>' +
          '<div class="kl-queue">' + next.map(function(q, i) {
            return '<span class="kl-q kl-q--' + i + '">' + KA().customer(q.look, 'wait') + '</span>';
          }).join('') + '</div>' +
          '<div class="kl-customer is-in" id="rsCustomer">' + KA().customer(o.look, 'wait') + '</div>' +
          '<div class="kl-bubble rs-bubble" id="rsBubble">' +
            '<span class="kl-bubble-who">' + esc(o.name) + (o.introduces ? ' · <b>new: ' + esc(o.introduces) + '</b>' : '') + '</span>' +
            '<p class="kl-order" id="rsOrder">' + typedHtml(o.text, 0) + '</p>' +
            '<div class="kl-patience">' + KA().clock() + '<div class="kl-pbar' + (o.gentle ? ' is-gentle' : '') + '"><i id="rsPatience"></i></div>' +
              (o.gentle ? '<small class="rs-gentle">no rush</small>' : '') + '</div>' +
          '</div>' +
          '<div class="kl-stallfront">' + KA().counter() + '</div>' +
        '</div>' +
        '<div class="kl-kbwrap">' + KA().keyboard({fingers: r.grade === 4, nav: false}) + '</div></div>';
      var right = '<div class="pr-card kl-tally">' +
        '<p class="pr-kicker">Till · wave ' + (w + 1) + '</p>' +
        '<div class="kl-meters">' +
          '<div class="kl-meter"><small>Served</small><b id="rsServed">' + s.served + '/' + s.orders.length + '</b></div>' +
          '<div class="kl-meter"><small>Accuracy</small><b id="rsAcc">' + acc + '%</b></div>' +
          '<div class="kl-meter kl-meter--combo"><small>Combo</small><b id="rsCombo">×' + B().comboMult(s.streak) + '</b></div>' +
          '<div class="kl-meter"><small>Streak</small><b id="rsStreak">' + s.streak + '</b></div>' +
        '</div>' +
        '<div class="rs-gauge" id="rsGauge">' + ART().floorGauge(acc, s.spec.floor) + '</div>' +
        '<div class="kl-flames" id="rsFlames">' + flames(s.streak) + '</div>' +
        '<button type="button" class="pr-hintbtn kl-hintbtn" id="rsFlash" data-critical>Flash the key · hint</button>' +
        '<p class="pr-oops" id="rsOops" role="status"></p>' +
        '<p class="pr-small">Accuracy matters more than speed. Under ' + s.spec.floor + '%, the wave runs again.</p>' +
        '</div>';
      shell(ctx, {title: r.overtime ? 'Evening Rush · Late shift' : 'Evening Rush', pips: pipsAt(w, flow.length), pipNames: flow,
        stats: stats()},
      waveRail(s, w, o.index), centre, right,
      'Type the order exactly · capitals need Shift · ' + (o.gentle ? 'nobody walks off tonight' : 'the clock is the customer\'s patience'));
      mountBot(s.index === 0 ? 'point' : 'think');
      var kb = ctx.root.querySelector('.kl-kb');
      guide(kb, o.text.charAt(0));
      if (s.notice && s.index === 0) {
        // The floor note stays up while the wave starts again.
        var note = document.getElementById('rsOops');
        note.textContent = s.notice;
        note.className = 'pr-oops is-on';
        pose('encourage');
      }

      function paintMeters() {
        var a = B().accuracyPct(s.correct, s.slips);
        document.getElementById('rsAcc').textContent = a + '%';
        document.getElementById('rsCombo').textContent = '×' + B().comboMult(s.streak);
        document.getElementById('rsStreak').textContent = String(s.streak);
        document.getElementById('rsServed').textContent = s.served + '/' + s.orders.length;
        document.getElementById('rsFlames').innerHTML = flames(s.streak);
        document.getElementById('rsGauge').innerHTML = ART().floorGauge(a, s.spec.floor);
      }

      function leave(served) {
        over = true;
        root.clearInterval(timer);
        guide(kb, '');
        var who = document.getElementById('rsCustomer');
        if (who) {
          who.innerHTML = KA().customer(o.look, served ? 'happy' : 'leave');
          who.classList.add(served ? 'is-happy' : 'is-leaving');
        }
      }

      function serve() {
        var left = Math.max(0, 1 - (Date.now() - started) / total);
        s.streak = slipsHere ? 0 : s.streak + 1;
        s.bestCombo = Math.max(s.bestCombo, s.streak);
        var pts = B().orderPoints(o.text.length, waited ? 0 : left, slipsHere, s.streak);
        s.points += pts;
        s.served++;
        run.score += pts;
        s.results[o.index] = {served: true, slips: slipsHere, pts: pts, left: Math.round(left * 100)};
        ctx.recordAttempt(true, {});
        paintScore(ctx);
        paintMeters();
        leave(true);
        pose(slipsHere ? 'cheer' : 'proud');
        stamp(ctx.root.querySelector('.kl-scene'), (s.streak >= 3 ? 'Combo ×' + B().comboMult(s.streak) + ' · ' : 'Served · ') + '+' + pts);
        s.index++;
        root.setTimeout(show, wait(ctx, 600));
      }

      function walkOff() {
        if (over) {
          return;
        }
        leave(false);
        s.streak = 0;
        s.lost++;
        s.results[o.index] = {served: false, slips: slipsHere, pts: 0, left: 0};
        oops(ctx, o.name + ' walked off. Next one!', false);
        s.index++;
        root.setTimeout(show, wait(ctx, 900));
      }

      root.clearInterval(timer);
      timer = root.setInterval(function() {
        var bar = document.getElementById('rsPatience');
        var left = 1 - (Date.now() - started) / total;
        if (bar) {
          bar.style.width = Math.max(o.gentle ? 8 : 0, left * 100) + '%';
          bar.parentNode.classList.toggle('is-low', left < 0.3);
        }
        if (left <= 0) {
          if (o.gentle) {
            // Grade 4: gentle timer. The customer waits; the tip just shrinks.
            waited = true;
            return;
          }
          walkOff();
        }
      }, 100);

      document.getElementById('rsFlash').addEventListener('click', function() {
        if (over) {
          return;
        }
        s.hints++;
        run.hints++;
        ctx.useHint();
        var k = K().keyFor(o.text.charAt(pos));
        flashKey(kb, k.base, 'is-flash', 1500);
        if (k.shiftKey) {
          flashKey(kb, k.shiftKey, 'is-flash', 1500);
        }
        pose('hint');
      });

      capture(ctx, function(stroke) {
        if (over) {
          return stroke.length === 1;
        }
        if (stroke.length !== 1) {
          return false;
        }
        var want = o.text.charAt(pos);
        if (stroke === want) {
          pos++;
          s.correct++;
          sfx('tap');
          flashKey(kb, K().keyFor(stroke).base, 'is-hit');
          document.getElementById('rsOrder').innerHTML = typedHtml(o.text, pos);
          clearOops();
          if (pos >= o.text.length) {
            serve();
            return true;
          }
          guide(kb, o.text.charAt(pos));
          paintMeters();
          return true;
        }
        s.slips++;
        slipsHere++;
        missKey(s.missed, want);
        flashKey(kb, K().keyFor(stroke).base, 'is-slip', 520);
        shake(document.getElementById('rsBubble'));
        oops(ctx, slipName(want), false);
        paintMeters();
        return true;
      }, {kb: kb});
    }

    function endWave() {
      var res = B().waveResult(r.grade, s.correct, s.slips, s.served, s.orders.length);
      s.final = res;
      r.missed = B().mergeMissed(r.missed, s.missed);
      if (!res.passed && !r.overtime && (r.waveTries[w] || 0) < 1) {
        // Under the floor: a wrong attempt, in purple. Same wave, new customers.
        r.waveTries[w] = (r.waveTries[w] || 0) + 1;
        var notice = 'Accuracy ' + res.accuracyPct + '%. The pass mark is ' + res.floor + '%. Same wave, new customers. Slow down a little.';
        oops(ctx, notice);
        r.waves[w] = null;
        root.setTimeout(function() {
          if (document.getElementById('rsOops')) {
            s = waveState(r, w);
            s.notice = notice;
            show();
          }
        }, wait(ctx, 1600));
        return;
      }
      if (!res.passed) {
        // Never a lock-out: a second miss still counts, and the rush goes on.
        r.waveTries[w] = (r.waveTries[w] || 0) + 1;
        if (!r.overtime) {
          ctx.recordAttempt(false);
          run.wrong++;
        }
      }
      stamp(ctx.root.querySelector('.kl-scene'), 'Wave ' + (w + 1) + ' · ' + res.accuracyPct + '%' + (res.passed ? ' ✓' : ''));
      pose('proud');
      if (w === 1 || r.overtime) {
        saveRushBest(r);
      }
      if (r.overtime) {
        if (root.ThinkaBonus && ThinkaBonus.recordRound) {
          ThinkaBonus.recordRound('t1w4', true);
        }
        root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
        return;
      }
      ctx.advance();
    }

    show();
  }

  function setupWave1(ctx) { setupWave(ctx, 0); }
  function setupWave2(ctx) { setupWave(ctx, 1); }

  function rushTotals(r) {
    var t = {points: 0, correct: 0, slips: 0, served: 0, lost: 0, customers: 0, bestCombo: 0};
    r.waves.forEach(function(s) {
      if (!s) {
        return;
      }
      t.points += s.points;
      t.correct += s.correct;
      t.slips += s.slips;
      t.served += s.served;
      t.lost += s.lost;
      t.customers += s.orders.length;
      t.bestCombo = Math.max(t.bestCombo, s.bestCombo);
    });
    t.accuracyPct = B().accuracyPct(t.correct, t.slips);
    t.score = B().rushScore(t.points, t.accuracyPct);
    return t;
  }

  function saveRushBest(r) {
    var t = rushTotals(r);
    var best = readJson('thinkaBest_rush');
    var bench = r.bench || {};
    writeJson('thinkaBest_rush', {
      score: Math.max(Number(best.score) || 0, t.score),
      accuracyPct: Math.max(Number(best.accuracyPct) || 0, t.accuracyPct),
      served: Math.max(Number(best.served) || 0, t.served),
      bestCombo: Math.max(Number(best.bestCombo) || 0, t.bestCombo),
      netWpm: Math.max(Number(best.netWpm) || 0, Number(bench.netWpm) || 0),
      waves: r.waves.filter(Boolean).map(function(s) {
        return {wave: s.spec.wave + 1, customers: s.orders.length, accuracyPct: s.final ? s.final.accuracyPct : 0,
          floor: s.spec.floor, passed: !!(s.final && s.final.passed)};
      }),
      mode: 'rush',
      grade: r.grade,
      at: nowSec()
    });
    var keys = readJson('thinkaMetric_keys');
    keys.missedKeys = B().mergeMissed(keys.missedKeys, r.missed);
    writeJson('thinkaMetric_keys', keys);
    r.missed = {};
    if (root.ThinkaMetrics && ThinkaMetrics.saveRun) {
      ThinkaMetrics.saveRun('rush', [nowSec(), t.score, starsOf(r.wrong, r.hints), r.wrong, r.hints, r.seed, t.accuracyPct]);
    }
    return t;
  }

  // ---------------------------------------------------------------------
  // Studio Crew exercise: Code Blueprint (cart v0.0).

  var KW = /^(let|const|var|function|if|else|while|for|return|true|false)$/;

  function tokenClasses(text) {
    var out = [];
    for (var i = 0; i < text.length; i++) {
      out.push('');
    }
    var re = /(\/\/[^\n]*)|("[^"\n]*"?)|(\b\d+\b)|([A-Za-z_]\w*)|([(){}\[\];,.=+\-*\/<>!|])/g;
    var m;
    while ((m = re.exec(text))) {
      var c = m[1] ? 'tk-com' : (m[2] ? 'tk-str' : (m[3] ? 'tk-num' : (m[4] ? (KW.test(m[4]) ? 'tk-kw' :
          (text.charAt(m.index + m[0].length) === '(' ? 'tk-fn' : 'tk-id')) : 'tk-pun')));
      for (var j = m.index; j < m.index + m[0].length; j++) {
        out[j] = c;
      }
    }
    return out;
  }

  function codeLineHtml(text, upto) {
    var cls = tokenClasses(text);
    var html = '';
    var buf = '';
    var cur = null;
    var end = upto == null ? text.length : upto;
    for (var i = 0; i < end; i++) {
      if (cls[i] !== cur) {
        if (buf) {
          html += '<span class="' + (cur || 'tk') + '">' + esc(buf) + '</span>';
        }
        buf = '';
        cur = cls[i];
      }
      buf += text.charAt(i);
    }
    if (buf) {
      html += '<span class="' + (cur || 'tk') + '">' + esc(buf) + '</span>';
    }
    return html;
  }

  function indentOf(n2) {
    return new Array(n2 + 1).join('  ');
  }

  function setupBlueprint(ctx) {
    var r = ensureRun(ctx);
    var flow = flowNames(r.grade);
    var c = cart();
    var sk = B().skeleton(r.grade, c);
    var bp = r.blueprint = r.blueprint || {line: 0, pos: 0, correct: 0, slips: 0, symCorrect: 0, symSlips: 0,
      started: 0, done: false, missed: {}, lines: sk.lines.length};
    live('Blueprint', 1, flow.length);
    var hero = heroSprites().filter(function(s) { return s.slot === 'hero'; })[0];
    var pal = palette();
    var frame = B().consoleFrame(c, r.grade);
    var printed = sk.lines.map(function(l, i) {
      return '<li class="rs-bp-line' + (l.text.indexOf('//') === 0 ? ' is-spec' : '') + '" data-line="' + i + '"><span class="rs-bp-no">' + (i + 1) + '</span>' +
        '<code>' + esc(indentOf(l.indent) + l.text) + '</code><em>✓</em></li>';
    }).join('');
    var left = '<div class="pr-card rs-bpcard">' +
      '<p class="pr-kicker">' + (sk.spec ? 'Plan + starter code' : 'Blueprint') + ' · game v0.0</p>' +
      '<h2 class="pr-h">' + esc(B().codeTitle(c)) + '</h2>' +
      '<div class="rs-blueprint" data-critical><div class="rs-bp-stamp">BLUEPRINT<br><small>Signal Console · 240×136</small></div>' +
        '<ol class="rs-bp-lines" id="rsBpLines">' + printed + '</ol></div>' +
      botBlock(sk.spec ? 'The comments are your plan (the spec). The code follows it.' : 'Brackets and semicolons count double here.') + '</div>';
    var centre = '<div class="pr-card rs-ide" data-critical>' +
      '<div class="kl-codebox rs-codebox"><div class="kl-codebar"><i></i><i></i><i></i><b>main.js · Signal Console</b>' +
        '<span class="rs-run" id="rsRunState">editing</span></div>' +
        '<div class="kl-code-view rs-code" id="rsCode"></div></div>' +
      '<div class="rs-console"><div class="rs-console-screen" id="rsConsole">' + ART().consoleRun(frame, pal, hero, 0) + '</div>' +
        '<div class="rs-console-side"><b>v0.0</b><span>cls · spr · print</span><span>' + sk.lines.length + ' lines</span></div></div></div>';
    var right = '<div class="pr-card kl-tally">' +
      '<p class="pr-kicker">Symbol accuracy · pass mark ' + sk.floor + '%</p>' +
      meterHtml([{label: 'Accuracy', id: 'rsAcc', value: '100%'}, {label: 'Symbols', id: 'rsSym', value: '100%', cls: 'kl-meter--combo'},
        {label: 'Lines', id: 'rsLines', value: '0/' + sk.lines.length}, {label: 'Words/min', id: 'rsWpm', value: '0'}]) +
      '<div class="rs-gauge" id="rsGauge">' + ART().floorGauge(100, sk.floor) + '</div>' +
      '<div class="rs-nextkey"><small>Next key</small><span id="rsNextKey"></span></div>' +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="rsShowKey" data-critical>Show the next symbol · hint</button>' +
      '<p class="pr-oops" id="rsOops" role="status"></p>' +
      '<p class="pr-small">The editor indents for you. Press Enter at the end of each line.</p></div>';
    shell(ctx, {title: 'Code Blueprint', pips: pipsAt(0, flow.length), pipNames: flow, stats: stats()},
    left, centre, right, 'Type each line from the blueprint · Enter ends a line · symbols are scored on their own');
    mountBot('point');

    function want() {
      var l = sk.lines[bp.line];
      if (!l) {
        return '';
      }
      return bp.pos >= l.text.length ? 'Enter' : l.text.charAt(bp.pos);
    }

    function paint() {
      var html = '';
      sk.lines.forEach(function(l, i) {
        if (i > bp.line) {
          return;
        }
        var text = l.text;
        var body;
        if (i < bp.line) {
          body = '<span class="tk">' + esc(indentOf(l.indent)) + '</span>' + codeLineHtml(text);
        } else {
          var nx = text.charAt(bp.pos);
          body = '<span class="tk">' + esc(indentOf(l.indent)) + '</span>' + codeLineHtml(text, bp.pos) + '<i class="kl-caret"></i>' +
            (nx ? '<span class="rs-ghostch kl-next">' + (nx === ' ' ? '&nbsp;' : esc(nx)) + '</span><span class="rs-ghostrest">' +
              esc(text.slice(bp.pos + 1)) + '</span>' : '<span class="rs-enter">⏎ Enter</span>');
        }
        html += '<div class="kl-line' + (i === bp.line ? ' is-now' : '') + '"><span class="kl-gut">' + (i + 1) + '</span><span class="kl-code">' + body + '</span></div>';
      });
      document.getElementById('rsCode').innerHTML = html;
      ctx.root.querySelectorAll('.rs-bp-line').forEach(function(li) {
        var i = Number(li.getAttribute('data-line'));
        li.className = 'rs-bp-line' + (sk.lines[i].text.indexOf('//') === 0 ? ' is-spec' : '') +
          (i < bp.line ? ' is-done' : (i === bp.line ? ' is-now' : ''));
      });
      var acc = B().accuracyPct(bp.correct, bp.slips);
      var sym = B().accuracyPct(bp.symCorrect, bp.symSlips);
      document.getElementById('rsAcc').textContent = acc + '%';
      document.getElementById('rsSym').textContent = sym + '%';
      document.getElementById('rsLines').textContent = Math.min(bp.line, sk.lines.length) + '/' + sk.lines.length;
      document.getElementById('rsGauge').innerHTML = ART().floorGauge(sym, sk.floor);
      var sec = bp.started ? (Date.now() - bp.started) / 1000 : 1;
      document.getElementById('rsWpm').textContent = String(B().grossWpm(bp.correct, sec));
      var w = want();
      document.getElementById('rsNextKey').innerHTML = w ? KA().caps([w === ' ' ? 'Space' : w]) : '';
      document.getElementById('rsConsole').innerHTML = ART().consoleRun(frame, pal, hero, bp.line / sk.lines.length);
    }

    function done() {
      bp.done = true;
      var res = B().blueprintResult(r.grade, bp);
      bp.result = res;
      bp.src = sk.src;
      bp.timeSec = Math.round((Date.now() - (bp.started || Date.now())) / 1000);
      r.missed = B().mergeMissed(r.missed, bp.missed);
      if (root.ThinkaCart) {
        ThinkaCart.patch('grade', r.grade);
        ThinkaCart.patch('code', {kind: 'js', src: sk.src, lines: sk.lines.length, version: 'v0.0', typedAt: nowSec(),
          symbolPct: res.symbolPct});
      }
      document.getElementById('rsRunState').textContent = 'running v0.0';
      document.getElementById('rsRunState').classList.add('is-on');
      document.getElementById('rsConsole').innerHTML = ART().consoleRun(frame, pal, hero, 1);
      if (!res.passed) {
        oops(ctx, 'Symbols ' + res.symbolPct + '%. The pass mark is ' + res.floor + '%. It runs, but slow down on brackets.');
      } else {
        ctx.recordAttempt(true, {});
      }
      run.score += 200 + Math.round(res.symbolPct);
      paintScore(ctx);
      var best = readJson('thinkaBest_rush');
      var sec = Math.max(1, bp.timeSec);
      writeJson('thinkaBest_rush', Object.assign({}, best, {
        mode: 'blueprint',
        blueprintPct: Math.max(Number(best.blueprintPct) || 0, res.accuracyPct),
        symbolPct: Math.max(Number(best.symbolPct) || 0, res.symbolPct),
        codeWpm: Math.max(Number(best.codeWpm) || 0, B().grossWpm(bp.correct, sec)),
        netWpm: Math.max(Number(best.netWpm) || 0, Number(r.bench && r.bench.netWpm) || 0),
        score: Math.max(Number(best.score) || 0, run.score),
        grade: r.grade,
        at: nowSec()
      }));
      pose('proud');
      stamp(ctx.root.querySelector('.rs-ide'), 'v0.0 runs · symbols ' + res.symbolPct + '%');
      root.setTimeout(function() { ctx.advance(); }, wait(ctx, 900));
    }

    document.getElementById('rsShowKey').addEventListener('click', function() {
      if (bp.done) {
        return;
      }
      run.hints++;
      ctx.useHint();
      pose('hint');
      var el = document.getElementById('rsNextKey');
      el.classList.remove('is-flash');
      void el.offsetWidth;
      el.classList.add('is-flash');
      var w = want();
      quip(w === 'Enter' ? 'Line done: press Enter.' : 'Next is ' + (w === ' ' ? 'Space' : w) + (K().keyFor(w).shift ? ' (with Shift)' : '') + '.');
    });

    capture(ctx, function(stroke) {
      if (bp.done) {
        return stroke.length === 1 || stroke === 'Enter';
      }
      if (stroke.length !== 1 && stroke !== 'Enter') {
        return false;
      }
      if (!bp.started) {
        bp.started = Date.now();
      }
      var w = want();
      var sym = w.length === 1 && B().isSymbol(w);
      if (stroke === w) {
        if (w === 'Enter') {
          bp.line++;
          bp.pos = 0;
          sfx('snap');
          if (bp.line >= sk.lines.length) {
            paint();
            done();
            return true;
          }
        } else {
          bp.pos++;
          bp.correct++;
          if (sym) {
            bp.symCorrect++;
          }
          sfx('tap');
        }
        clearOops();
        paint();
        return true;
      }
      bp.slips++;
      if (sym) {
        bp.symSlips++;
      }
      if (w !== 'Enter') {
        missKey(bp.missed, w);
      }
      shake(document.getElementById('rsCode'));
      oops(ctx, w === 'Enter' ? 'End of line: press Enter.' : slipName(w), false);
      paint();
      return true;
    });
    paint();
  }

  // ---------------------------------------------------------------------
  // Choice point 1 (both crews): the story card and opening screen.

  function setupStory(ctx) {
    var r = ensureRun(ctx);
    var studio = senior(r.grade);
    var sp = B().spec(r.grade);
    var c = cart();
    var flow = flowNames(r.grade);
    var at = flow.indexOf(studio ? 'Opening' : 'Story');
    live('Story card', at + 1, flow.length);
    var starters = B().storyStarters(c, r.grade);
    var st = r.story = r.story || {starter: starters[0].id, text: c.story || '', opening: B().cleanOpening(c.opening, r.grade),
      help: c.help || ''};
    var pal = palette();
    var sprites = heroSprites();
    var needHelp = !!sp.help;

    function starterText() {
      var s = starters.filter(function(x) { return x.id === st.starter; })[0];
      return s ? s.text : '';
    }

    var left = '<div class="pr-card rs-storypick">' +
      '<p class="pr-kicker">Your game · choice 1</p><h2 class="pr-h">Story card</h2>' +
      '<p class="pr-small">Pick a starter and type it, or write your own. Change any words.</p>' +
      '<div class="rs-starters">' + starters.map(function(s) {
        return '<button type="button" class="rs-starter' + (st.starter === s.id ? ' is-on' : '') + '" data-starter="' + s.id + '" data-critical>' +
          '<b>' + esc(s.label) + '</b><span>' + esc(s.text) + '</span></button>';
      }).join('') +
      '<button type="button" class="rs-starter rs-starter--own' + (st.starter === 'own' ? ' is-on' : '') + '" data-starter="own" data-critical>' +
        '<b>Write my own</b><span>' + sp.sentences[0] + (sp.sentences[1] !== sp.sentences[0] ? '–' + sp.sentences[1] : '') + ' sentences, your words.</span></button></div>' +
      botBlock(studio ? 'It becomes const STORY in your game code.' : 'This goes on your title screen.') + '</div>';
    var centre = '<div class="pr-card rs-storycard" data-critical>' +
      '<div class="rs-opframe"><div class="rs-opscreen" id="rsOpening"></div></div>' +
      '<div class="rs-typebox">' +
        '<p class="rs-guide" id="rsGuide"></p>' +
        '<div class="rs-storywrap"><div class="rs-mirror" id="rsMirror" aria-hidden="true"></div>' +
          '<textarea id="rsStory" class="rs-story-in" rows="3" maxlength="240" spellcheck="false" data-critical ' +
            'placeholder="Type your story card here.">' + esc(st.text) + '</textarea></div>' +
        '<div class="rs-storymeta"><b id="rsSentences"></b><span class="rs-note" id="rsStoryNote"></span></div>' +
        (needHelp ? '<label class="kl-field rs-helpfield">Help text <small>one line</small><input id="rsHelpText" class="kl-input" type="text" maxlength="80" ' +
          'spellcheck="false" data-critical placeholder="' + esc(B().helpStarter(c)) + '" value="' + esc(st.help) + '"></label>' : '') +
        (studio ? '<div class="kl-codeline rs-storycode"><div class="kl-code-view kl-code-view--ro" id="rsStoryCode"></div></div>' : '') +
      '</div></div>';
    var titleSw = [1, 2, 3].map(function(i) {
      return '<button type="button" class="rs-swatch' + (st.opening.titleColour === i ? ' is-on' : '') + '" data-titlecol="' + i + '" ' +
        'style="--sw:' + pal[i] + '" data-critical aria-label="Title colour ' + i + '"></button>';
    }).join('');
    var right = '<div class="pr-card rs-openopts">' +
      '<p class="pr-kicker">Opening screen</p>' +
      '<div class="rs-optrow"><small>Title colour</small><div class="rs-swatches">' + titleSw + '</div></div>' +
      '<div class="rs-optrow"><small>Backdrop</small><div class="rs-seg">' +
        '<button type="button" class="rs-segbtn' + (st.opening.bg === 0 ? ' is-on' : '') + '" data-bg="0" data-critical>Bright</button>' +
        '<button type="button" class="rs-segbtn' + (st.opening.bg === 1 ? ' is-on' : '') + '" data-bg="1" data-critical>Dim</button></div></div>' +
      '<div class="rs-optrow"><small>Start line</small><div class="rs-seg rs-seg--col">' + B().PROMPTS.map(function(p) {
        return '<button type="button" class="rs-segbtn' + (st.opening.prompt === p ? ' is-on' : '') + '" data-prompt="' + esc(p) + '" data-critical>' + esc(p) + '</button>';
      }).join('') + '</div></div>' +
      '<p class="pr-small">Nothing here is marked. Typos stay purple until you fix them.</p>' +
      '<button type="button" class="pr-go" id="rsSaveStory" data-critical disabled>Save the opening screen</button></div>';
    shell(ctx, {title: 'Story Card', pips: pipsAt(at, flow.length), pipNames: flow, stats: stats()},
    left, centre, right, 'Type your story card · purple words are typos or a missing capital · pick the colours and the start line');
    mountBot('think');
    var box = document.getElementById('rsStory');
    var helpIn = document.getElementById('rsHelpText');

    function paint() {
      st.text = box.value;
      var target = st.starter === 'own' ? null : starterText();
      var res = B().checkStory(st.text, r.grade, target);
      st.check = res;
      var html = '';
      var last = 0;
      res.words.forEach(function(w) {
        html += esc(st.text.slice(last, w.start));
        html += w.flag ? '<mark class="is-' + w.flag + '">' + esc(w.text) + '</mark>' : esc(w.text);
        last = w.end;
      });
      html += esc(st.text.slice(last)) + '&nbsp;';
      document.getElementById('rsMirror').innerHTML = html;
      document.getElementById('rsGuide').innerHTML = target ? '<small>Type</small> ' + esc(target) :
          '<small>Your words</small> ' + esc('Who? What is the danger? What is the goal?');
      var want = sp.sentences[0] === sp.sentences[1] ? String(sp.sentences[0]) : sp.sentences[0] + '–' + sp.sentences[1];
      document.getElementById('rsSentences').textContent = res.sentences + (res.sentences === 1 ? ' sentence' : ' sentences') +
        ' · ' + want + ' wanted';
      document.getElementById('rsStoryNote').textContent = res.note;
      document.getElementById('rsStoryNote').className = 'rs-note' + (res.flagged ? ' is-flag' : '');
      var helpOk = !needHelp || B().checkHelp(helpIn.value || '').ok;
      st.help = needHelp ? B().typeable(helpIn.value) : '';
      document.getElementById('rsSaveStory').disabled = !(res.ok && helpOk);
      var ch = c || {};
      document.getElementById('rsOpening').innerHTML = ART().opening(themeId(), pal, {
        title: ch.title || 'Your game', tagline: ch.tagline || '', story: B().cleanStory(st.text), help: st.help,
        prompt: st.opening.prompt, titleColour: st.opening.titleColour, bg: st.opening.bg}, sprites);
      if (studio) {
        var code = 'const STORY = "' + B().cleanStory(st.text).replace(/"/g, "'") + '";';
        document.getElementById('rsStoryCode').innerHTML = '<div class="kl-line"><span class="kl-code">' + codeLineHtml(code) + '</span></div>';
      }
    }

    box.addEventListener('input', paint);
    if (helpIn) {
      helpIn.addEventListener('input', paint);
    }
    ctx.root.querySelectorAll('[data-starter]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        st.starter = btn.getAttribute('data-starter');
        ctx.root.querySelectorAll('[data-starter]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        sfx('tap');
        paint();
        box.focus();
      });
    });
    ctx.root.querySelectorAll('[data-titlecol]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        st.opening.titleColour = Number(btn.getAttribute('data-titlecol'));
        ctx.root.querySelectorAll('[data-titlecol]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        sfx('tap');
        paint();
      });
    });
    ctx.root.querySelectorAll('[data-bg]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        st.opening.bg = Number(btn.getAttribute('data-bg'));
        ctx.root.querySelectorAll('[data-bg]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        sfx('tap');
        paint();
      });
    });
    ctx.root.querySelectorAll('[data-prompt]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        st.opening.prompt = btn.getAttribute('data-prompt');
        ctx.root.querySelectorAll('[data-prompt]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        sfx('tap');
        paint();
      });
    });
    paint();
    var saved = false;
    document.getElementById('rsSaveStory').addEventListener('click', function() {
      if (saved || !(st.check && st.check.ok)) {
        return;
      }
      saved = true;
      var story = B().cleanStory(st.text);
      var opening = B().cleanOpening(st.opening, r.grade);
      if (root.ThinkaCart) {
        ThinkaCart.patch('grade', r.grade);
        ThinkaCart.patch('story', story);
        ThinkaCart.patch('opening', opening);
        if (needHelp) {
          ThinkaCart.patch('help', st.help);
        }
      }
      st.saved = {story: story, opening: opening, starter: st.starter, help: st.help};
      run.score += 100;
      paintScore(ctx);
      stamp(ctx.root.querySelector('.rs-storycard'), 'Opening screen saved');
      pose('proud');
      ctx.advance();
    });
  }

  // ---------------------------------------------------------------------
  // Choice point 2 (both crews): the sound palette, live through Web Audio.

  var Audio2 = (function() {
    var ac = null;
    var master = null;
    var log = [];

    function audio() {
      var Ctor = root.AudioContext || root.webkitAudioContext;
      if (!Ctor) {
        return null;
      }
      if (!ac) {
        ac = new Ctor();
        master = ac.createGain();
        master.gain.value = 0.6;
        master.connect(ac.destination);
      }
      if (ac.state === 'suspended' && ac.resume) {
        ac.resume();
      }
      return ac;
    }

    function classMuted() {
      var t = root.ThinkaClass && ThinkaClass.today;
      return !!(t && (t.muted || t.mute || t.soundOff));
    }

    function noise(a, t, dur, peak) {
      var len = Math.max(1, Math.floor(a.sampleRate * dur));
      var buf = a.createBuffer(1, len, a.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      var src = a.createBufferSource();
      var g = a.createGain();
      src.buffer = buf;
      g.gain.setValueAtTime(peak, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(g);
      g.connect(master);
      src.start(t);
    }

    function play(sound, meta) {
      var entry = Object.assign({at: Date.now(), muted: classMuted(), wave: sound.wave, notes: sound.notes.length}, meta || {});
      log.push(entry);
      if (log.length > 40) {
        log.shift();
      }
      if (entry.muted) {
        return false;
      }
      var a = audio();
      if (!a) {
        return false;
      }
      var t = a.currentTime + 0.02;
      var notes = sound.notes;
      notes.forEach(function(nt, i) {
        var dur = nt[1];
        var last = i === notes.length - 1;
        var end = t + dur + (last ? (sound.decay || 0.05) : 0.01);
        (sound.partials || [1]).forEach(function(ratio, pi) {
          var o = a.createOscillator();
          var g = a.createGain();
          o.type = sound.wave;
          if (sound.sweep) {
            var f0 = sound.sweep[0] + (sound.sweep[1] - sound.sweep[0]) * (i / notes.length);
            var f1 = sound.sweep[0] + (sound.sweep[1] - sound.sweep[0]) * ((i + 1) / notes.length);
            o.frequency.setValueAtTime(Math.max(30, f0 * ratio), t);
            o.frequency.exponentialRampToValueAtTime(Math.max(30, f1 * ratio), t + dur);
          } else {
            o.frequency.setValueAtTime(nt[0] * ratio, t);
          }
          var peak = Math.max(0.0002, sound.gain * (pi ? 0.3 / pi : 1));
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, end);
          o.connect(g);
          g.connect(master);
          o.start(t);
          o.stop(end + 0.03);
        });
        if (sound.noise && i === 0) {
          noise(a, t, Math.min(0.2, dur), sound.gain * 0.6);
        }
        t += dur;
      });
      return true;
    }

    return {play: play, log: log, classMuted: classMuted};
  })();

  function setupSound(ctx) {
    var r = ensureRun(ctx);
    var studio = senior(r.grade);
    var flow = flowNames(r.grade);
    var at = flow.indexOf('Sound');
    live('Sound palette', at + 1, flow.length);
    var c = cart();
    var st = r.sound = r.sound || {pack: B().cleanSoundPack(c.soundPack).pack, swap: {}, sfx: {}, tried: {},
      edit: 'coin', note: 'E5', len: 4, swapSound: 'win'};
    var P = B().PACKS;

    function packCard(id) {
      var p = P[id];
      return '<div class="rs-pack' + (st.pack === id ? ' is-on' : '') + '" data-packcard="' + id + '" style="--pk:' + p.colour + ';--pk-t:' + p.tint + '">' +
        '<button type="button" class="rs-pack-pick" data-pick="' + id + '" data-critical aria-pressed="' + (st.pack === id) + '">' +
          '<span class="rs-pack-art-wrap">' + ART().packArt(id, p.tint) + '</span>' +
          '<span class="rs-pack-name"><b>' + esc(p.label) + '</b><small>' + esc(p.blurb) + '</small></span>' +
          '<span class="rs-pack-chosen">Chosen</span></button>' +
        '<div class="rs-previews">' + B().SOUNDS.map(function(s) {
          return '<button type="button" class="rs-play" data-play="' + id + ':' + s + '" data-critical>' + ART().soundIcon(s) +
            '<b>' + B().SOUND_LABELS[s] + '</b>' + ART().waveform(p.sounds[s], p.colour) + '</button>';
        }).join('') + '</div></div>';
    }

    function currentPack() {
      var out = {pack: st.pack, swap: {}};
      if (!studio && st.swap && st.swap.sound && st.swap.from && st.swap.from !== st.pack) {
        out.swap[st.swap.sound] = st.swap.from;
      }
      if (studio && st.sfx && Object.keys(st.sfx).length) {
        out.sfx = st.sfx;
      }
      return B().cleanSoundPack(out);
    }

    var left;
    if (studio) {
      left = '<div class="pr-card rs-sfxcard">' +
        '<p class="pr-kicker">Your game · choice 2</p><h2 class="pr-h">Sound palette</h2>' +
        '<p class="pr-small">Pick a pack, then tune a sound in code: <code>sfx(id, note, length)</code>.</p>' +
        '<div class="rs-optrow"><small>Sound</small><div class="rs-seg rs-seg--4">' + B().SOUNDS.map(function(s) {
          return '<button type="button" class="rs-segbtn' + (st.edit === s ? ' is-on' : '') + '" data-sfxsound="' + s + '" data-critical>' + B().SOUND_LABELS[s] + '</button>';
        }).join('') + '</div></div>' +
        '<div class="rs-steppers"><div class="rs-stepper"><small>Note</small><button type="button" class="rs-step" id="rsNoteDown" data-critical aria-label="Lower note">−</button>' +
          '<b id="rsNote">' + st.note + '</b><button type="button" class="rs-step" id="rsNoteUp" data-critical aria-label="Higher note">+</button></div>' +
        '<div class="rs-stepper"><small>Length</small><button type="button" class="rs-step" id="rsLenDown" data-critical aria-label="Shorter">−</button>' +
          '<b id="rsLen">' + st.len + '</b><button type="button" class="rs-step" id="rsLenUp" data-critical aria-label="Longer">+</button></div></div>' +
        '<div class="kl-codeline"><div class="kl-code-view kl-code-view--ro" id="rsSfxCode"></div></div>' +
        '<button type="button" class="pr-hintbtn rs-runsfx" id="rsSfxRun" data-critical>▶ Run sfx()</button>' +
        botBlock('Same pack, your notes. Nobody else will match it.') + '</div>';
    } else {
      left = '<div class="pr-card rs-swapcard">' +
        '<p class="pr-kicker">Your game · choice 2</p><h2 class="pr-h">Sound palette</h2>' +
        '<p class="pr-small">Pick a pack. Make it yours: swap one sound for one from another pack.</p>' +
        '<div class="rs-optrow"><small>Swap this sound</small><div class="rs-seg rs-seg--4">' + B().SOUNDS.map(function(s) {
          return '<button type="button" class="rs-segbtn' + (st.swapSound === s ? ' is-on' : '') + '" data-swapsound="' + s + '" data-critical>' + B().SOUND_LABELS[s] + '</button>';
        }).join('') + '</div></div>' +
        '<div class="rs-optrow"><small>For one from</small><div class="rs-seg rs-seg--col" id="rsSwapFrom"></div></div>' +
        botBlock('Try every button. Loud is fine, it\'s your game.') + '</div>';
    }
    var centre = '<div class="pr-card rs-packs" data-critical><div class="rs-packgrid">' + B().PACK_IDS.map(packCard).join('') + '</div></div>';
    var right = '<div class="pr-card rs-mysounds">' +
      '<p class="pr-kicker">Your game\'s sounds</p>' +
      '<ul class="rs-soundlist" id="rsSoundList"></ul>' +
      '<p class="rs-mute" id="rsMute"></p>' +
      '<p class="pr-small">If your Teacher mutes the class, you will see the sound waves instead.</p>' +
      '<button type="button" class="pr-go" id="rsSaveSound" data-critical>Save sound palette</button></div>';
    shell(ctx, {title: 'Sound Palette', pips: pipsAt(at, flow.length), pipNames: flow, stats: stats()},
    left, centre, right, 'Press a sound to hear it · tap a pack to choose it · nothing here is marked');
    mountBot('cheer');

    function playSound(packId, name, sound) {
      var ok = Audio2.play(sound, {pack: packId, sound: name});
      st.tried[packId + ':' + name] = true;
      var btn = ctx.root.querySelector('[data-play="' + packId + ':' + name + '"]');
      if (btn) {
        btn.classList.remove('is-playing');
        void btn.offsetWidth;
        btn.classList.add('is-playing');
      }
      document.getElementById('rsMute').textContent = ok ? '' : (Audio2.classMuted() ? 'Class is muted. Watch the wave instead.' : '');
      return ok;
    }

    function paintList() {
      var sp = currentPack();
      document.getElementById('rsSoundList').innerHTML = B().SOUNDS.map(function(s) {
        var res = B().resolveSound(sp, s);
        var tag = sp.sfx && sp.sfx[s] ? 'sfx ' + sp.sfx[s].note + ' · ' + sp.sfx[s].len : (sp.swap[s] ? 'swapped' : '');
        return '<li><span class="rs-sl-ico">' + ART().soundIcon(s) + '</span><b>' + B().SOUND_LABELS[s] + '</b>' +
          '<span class="rs-sl-pack" style="--pk:' + P[res.pack].colour + '">' + esc(P[res.pack].label) + '</span>' +
          '<button type="button" class="rs-sl-play" data-final="' + s + '" data-critical aria-label="Play ' + s + '">▶</button>' +
          (tag ? '<em>' + esc(tag) + '</em>' : '') + '</li>';
      }).join('');
      ctx.root.querySelectorAll('[data-final]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var name = btn.getAttribute('data-final');
          var res = B().resolveSound(currentPack(), name);
          playSound(res.pack, name, res.sound);
        });
      });
      ctx.root.querySelectorAll('[data-packcard]').forEach(function(card) {
        var on = card.getAttribute('data-packcard') === st.pack;
        card.classList.toggle('is-on', on);
        card.querySelector('[data-pick]').setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (!studio) {
        var from = document.getElementById('rsSwapFrom');
        from.innerHTML = '<button type="button" class="rs-segbtn' + (!st.swap.from ? ' is-on' : '') + '" data-swapfrom="" data-critical>No swap</button>' +
          B().PACK_IDS.filter(function(id) { return id !== st.pack; }).map(function(id) {
            return '<button type="button" class="rs-segbtn' + (st.swap.from === id ? ' is-on' : '') + '" data-swapfrom="' + id + '" data-critical>' +
              esc(P[id].label) + '</button>';
          }).join('');
        from.querySelectorAll('[data-swapfrom]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var id = btn.getAttribute('data-swapfrom');
            st.swap = id ? {sound: st.swapSound, from: id} : {};
            if (id) {
              playSound(id, st.swapSound, P[id].sounds[st.swapSound]);
            }
            paintList();
          });
        });
      } else {
        document.getElementById('rsSfxCode').innerHTML = '<div class="kl-line"><span class="kl-code">' +
          codeLineHtml(B().sfxCode(st.edit, st.note, st.len)) + '</span></div>';
        document.getElementById('rsNote').textContent = st.note;
        document.getElementById('rsLen').textContent = String(st.len);
      }
    }

    ctx.root.querySelectorAll('[data-pick]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        st.pack = btn.getAttribute('data-pick');
        if (st.swap.from === st.pack) {
          st.swap = {};
        }
        playSound(st.pack, 'coin', P[st.pack].sounds.coin);
        paintList();
      });
    });
    ctx.root.querySelectorAll('[data-play]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var parts = btn.getAttribute('data-play').split(':');
        playSound(parts[0], parts[1], P[parts[0]].sounds[parts[1]]);
      });
    });
    if (studio) {
      var notes = B().NOTE_NAMES;
      function setSfx() {
        st.sfx[st.edit] = {note: st.note, len: st.len};
        paintList();
      }
      ctx.root.querySelectorAll('[data-sfxsound]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          st.edit = btn.getAttribute('data-sfxsound');
          ctx.root.querySelectorAll('[data-sfxsound]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
          var cur = st.sfx[st.edit];
          if (cur) {
            st.note = cur.note;
            st.len = cur.len;
          }
          paintList();
        });
      });
      document.getElementById('rsNoteDown').addEventListener('click', function() {
        st.note = notes[Math.max(0, notes.indexOf(st.note) - 1)];
        setSfx();
      });
      document.getElementById('rsNoteUp').addEventListener('click', function() {
        st.note = notes[Math.min(notes.length - 1, notes.indexOf(st.note) + 1)];
        setSfx();
      });
      document.getElementById('rsLenDown').addEventListener('click', function() {
        st.len = Math.max(1, st.len - 1);
        setSfx();
      });
      document.getElementById('rsLenUp').addEventListener('click', function() {
        st.len = Math.min(8, st.len + 1);
        setSfx();
      });
      document.getElementById('rsSfxRun').addEventListener('click', function() {
        st.sfx[st.edit] = {note: st.note, len: st.len};
        paintList();
        playSound(st.pack, st.edit, B().sfxSound(st.pack, st.edit, st.note, st.len));
      });
    } else {
      ctx.root.querySelectorAll('[data-swapsound]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          st.swapSound = btn.getAttribute('data-swapsound');
          ctx.root.querySelectorAll('[data-swapsound]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
          if (st.swap.from) {
            st.swap.sound = st.swapSound;
            playSound(st.swap.from, st.swapSound, P[st.swap.from].sounds[st.swapSound]);
          }
          paintList();
        });
      });
    }
    paintList();

    var saved = false;
    document.getElementById('rsSaveSound').addEventListener('click', function() {
      if (saved) {
        return;
      }
      saved = true;
      var sp = currentPack();
      if (root.ThinkaCart) {
        ThinkaCart.patch('grade', r.grade);
        ThinkaCart.patch('soundPack', sp);
      }
      st.saved = sp;
      st.triedCount = Object.keys(st.tried).length;
      run.score += 100;
      paintScore(ctx);
      stamp(ctx.root.querySelector('.rs-packs'), P[sp.pack].label + ' saved');
      pose('proud');
      if (studio && r.grade >= 8 && !r.overtime) {
        ctx.advance();
        return;
      }
      root.setTimeout(function() { finishLesson(ctx); }, wait(ctx, 600));
    });
  }

  // ---------------------------------------------------------------------
  // CAT Desk (Grades 8–9): Market Ledger, a spreadsheet in Signal OS.

  function setupLedger(ctx, overtime) {
    var r = ensureRun(ctx, overtime);
    var flow = flowNames(r.grade);
    var at = flow.indexOf('Ledger');
    live('Market Ledger', at + 1, flow.length);
    var c = cart();
    var spec = B().ledgerSpec(r.grade, r.seed + (overtime ? 17 : 0), c);
    var lg = r.ledger = {spec: spec, sheet: B().createSheet(spec.cells), formats: {}, done: {}, index: 0, wrong: 0, hints: 0,
      flags: {}, started: Date.now(), saved: false, undo: []};
    var sel = {anchor: spec.tasks[0].cell || spec.tasks[0].from || 'A1', focus: null};
    sel.focus = sel.anchor;
    var editing = false;
    var cols = B().COLS.slice(0, spec.cols + 1).split('');
    var tasks = spec.tasks;

    var left = '<div class="pr-card rs-tasks' + (tasks.length > 8 ? ' is-long' : '') + '">' +
      '<p class="pr-kicker">CAT Desk · Spreadsheets</p><h2 class="pr-h">Evening takings</h2>' +
      '<ol class="rs-tasklist" id="rsTaskList"></ol>' +
      '<p class="pr-task rs-taskline" id="rsTaskLine" data-critical></p>' +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="rsShape" data-critical>Show the formula shape · hint</button>' +
      '<p class="pr-oops" id="rsOops" role="status"></p>' +
      botBlock('Formulas, not typed answers. Then the prices can change.') + '</div>';
    var right = '<div class="pr-card rs-ledgerside">' +
      '<p class="pr-kicker">Formula card</p>' +
      '<div class="rs-fncard" id="rsFnCard"></div>' +
      '<div class="kl-meters"><div class="kl-meter"><small>Takings</small><b id="rsTakings">–</b></div>' +
        '<div class="kl-meter kl-meter--combo"><small>Profit</small><b id="rsProfit">–</b></div>' +
        '<div class="kl-meter"><small>Target score</small><b id="rsTarget">–</b></div>' +
        '<div class="kl-meter"><small>Tasks</small><b id="rsTaskCount">0/' + tasks.length + '</b></div></div>' +
      '<p class="pr-small">Saves to <code>/Studio/' + esc(K().slug(c.title || 'my-game') || 'my-game') + '/docs/' + spec.file + '</code></p>' +
      '<button type="button" class="pr-go" id="rsSaveSheet" data-critical>Save · Ctrl+S</button></div>';
    shell(ctx, {title: 'Market Ledger', cat: true, pips: pipsAt(at < 0 ? 0 : at, flow.length), pipNames: flow, stats: stats()},
    left, '<div class="kl-desk rs-desk" id="rsDesk" data-critical></div>', right,
    'Click a cell and type · Enter commits · Shift+click or Shift+arrows select a range · F2 edits · Ctrl+Z undoes');
    mountBot('think');
    var desk = ThinkaOS.desktop(document.getElementById('rsDesk'), {wallpaper: KA().osWallpaper(), clock: '19:05'});
    var areaW = desk.area ? desk.area.clientWidth : 760;
    var areaH = desk.area ? desk.area.clientHeight : 500;
    var win = desk.open({id: 'ledger', title: spec.file + ' · Market Ledger', icon: 'Spreadsheet', x: 6, y: 6,
      w: (areaW || 760) - 12, h: (areaH || 500) - 12, closable: false});
    win.body.innerHTML = '<div class="rs-sheet">' +
      '<div class="rs-sheetbar">' +
        '<span class="rs-namebox" id="rsName">A1</span><span class="rs-fxlabel">fx</span>' +
        '<input id="rsFx" class="rs-fx" type="text" spellcheck="false" autocomplete="off" data-critical aria-label="Formula bar">' +
      '</div>' +
      '<div class="rs-ribbon">' +
        '<button type="button" class="rs-tool" id="rsFill" data-critical title="Fill down">' + fillIcon() + 'Fill down</button>' +
        '<button type="button" class="rs-tool" id="rsCur" data-critical title="Rand currency"><b class="rs-r">R</b>Currency</button>' +
        '<span class="rs-tool-sep"></span>' +
        '<span class="rs-fnchips">' + ['SUM', 'AVERAGE', 'MIN', 'MAX', 'IF'].map(function(f) {
          return '<i class="rs-fnchip" data-fn="' + f + '">' + f + '</i>';
        }).join('') + '</span>' +
      '</div>' +
      '<div class="rs-gridwrap" id="rsGridWrap"></div>' +
      '<div class="rs-sheetstatus" id="rsSheetStatus"></div></div>';
    var fx = document.getElementById('rsFx');
    var grid = document.getElementById('rsGridWrap');

    function fillIcon() {
      return '<svg class="rs-tool-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="5" rx="1.5" fill="#1FA463" stroke="#241C35" stroke-width="2"/>' +
        '<path d="M12 9 V20 M7 15 l5 5 l5 -5" fill="none" stroke="#241C35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }

    function cur() {
      return tasks[lg.index] || null;
    }

    function selRefs() {
      return B().rangeRefs(sel.anchor, sel.focus);
    }

    function targetRefs(t) {
      if (!t) {
        return [];
      }
      if (t.cell) {
        return (t.choice || []).concat([t.cell]);
      }
      return B().rangeRefs(t.from, t.to);
    }

    function paintGrid() {
      var t = cur();
      var tgt = {};
      targetRefs(t).forEach(function(ref) { tgt[ref] = true; });
      var range = {};
      selRefs().forEach(function(ref) { range[ref] = true; });
      var html = '<table class="rs-grid" id="rsGrid"><thead><tr><th class="rs-corner"></th>' + cols.map(function(cl) {
        return '<th class="' + (sel.focus.charAt(0) === cl ? 'is-hcol' : '') + '">' + cl + '</th>';
      }).join('') + '</tr></thead><tbody>';
      for (var row = 1; row <= spec.rows; row++) {
        html += '<tr><th class="' + (Number(sel.focus.slice(1)) === row ? 'is-hrow' : '') + '">' + row + '</th>';
        cols.forEach(function(cl) {
          var ref = cl + row;
          var raw = lg.sheet.get(ref);
          var v = lg.sheet.value(ref);
          var disp = B().formatValue(v, lg.formats[ref]);
          var cls = [];
          if (row === 1) { cls.push('is-head'); }
          if (cl === 'A') { cls.push('is-label'); }
          if (typeof v === 'number') { cls.push('is-num'); }
          if (raw.charAt(0) === '=') { cls.push('is-formula'); }
          if (typeof v === 'string' && v.charAt(0) === '#') { cls.push('is-err'); }
          if (range[ref]) { cls.push('is-range'); }
          if (ref === sel.focus) { cls.push('is-sel'); }
          if (tgt[ref]) { cls.push('is-target'); }
          if (lg.flags[ref]) { cls.push('is-flag'); }
          html += '<td data-ref="' + ref + '" class="' + cls.join(' ') + '">' + esc(disp) + '</td>';
        });
        html += '</tr>';
      }
      grid.innerHTML = html + '</tbody></table>';
    }

    function paintSide() {
      var t = cur();
      document.getElementById('rsTaskList').innerHTML = tasks.map(function(x, i) {
        return '<li class="' + (lg.done[x.id] ? 'is-done' : (i === lg.index ? 'is-now' : '')) + '" data-task="' + x.id + '">' +
          '<span class="kl-num">' + (i + 1) + '</span><span>' + esc(x.label) + '</span>' + (lg.done[x.id] ? '<em>✓</em>' : '') + '</li>';
      }).join('');
      document.getElementById('rsTaskLine').textContent = t ? t.prompt : 'All done. Saving the ledger.';
      document.getElementById('rsTaskCount').textContent = Object.keys(lg.done).length + '/' + tasks.length;
      var take = lg.sheet.value('D9');
      var prof = lg.sheet.value('D14');
      var tgt = lg.sheet.value('B19');
      document.getElementById('rsTakings').textContent = typeof take === 'number' ? B().formatValue(take, 'currency') : '–';
      document.getElementById('rsProfit').textContent = typeof prof === 'number' ? B().formatValue(prof, 'currency') : '–';
      document.getElementById('rsTarget').textContent = typeof tgt === 'number' ? String(tgt) : '–';
      var fn = t ? t.teaches : 'done';
      var lines = {
        'cell references': ['=B2*C2', 'Use the cells, not the numbers. Change a price and the total follows.'],
        'relative references': ['Fill down', 'B2 becomes B3, B4… as the formula moves down a row.'],
        '=SUM': ['=SUM(D2:D7)', 'Adds every cell in a range. The colon means "to".'],
        '=AVERAGE': ['=AVERAGE(C2:C7)', 'The total divided by how many.'],
        '=MAX': ['=MAX(D2:D7)', 'The biggest value in the range.'],
        '=MIN': ['=MIN(D2:D7)', 'The smallest value in the range.'],
        '$absolute references': ['$D$9', 'A $ locks the column and row so fill-down keeps it.'],
        'totals and budget': ['=D9-B13', 'Takings minus costs: did the stall make money?'],
        '=IF': ['=IF(test, yes, no)', 'Shows one thing or another. Text goes in quotes.'],
        'what-if': ['B2 = 8', 'Change one input; every formula updates. That is a model.'],
        'number formats': ['R 1 234.00', 'The value stays a number. Only how it looks changes.'],
        'your game\'s target score': ['=B17*B18', 'Your numbers set level 1\'s target score.'],
        done: ['ledger.xlsx', 'Every task ticked.']
      }[fn] || ['', ''];
      document.getElementById('rsFnCard').innerHTML = '<code>' + esc(lines[0]) + '</code><p>' + esc(lines[1]) + '</p>';
      ctx.root.querySelectorAll('[data-fn]').forEach(function(chip) {
        chip.classList.toggle('is-on', !!t && (t.requires || []).indexOf(chip.getAttribute('data-fn')) !== -1);
      });
      var ref = sel.focus;
      document.getElementById('rsName').textContent = sel.anchor === sel.focus ? ref : sel.anchor + ':' + sel.focus;
      if (!editing) {
        fx.value = lg.sheet.get(ref);
      }
      var note = lg.sheet.note(ref);
      document.getElementById('rsSheetStatus').textContent = note ? ref + ': ' + note :
          (lg.sheet.get(ref).charAt(0) === '=' ? ref + ' = ' + B().formatValue(lg.sheet.value(ref), lg.formats[ref]) : 'Ready');
    }

    function paint() {
      paintGrid();
      paintSide();
    }

    function remember() {
      lg.undo.push({raw: lg.sheet.snapshot(), formats: JSON.parse(JSON.stringify(lg.formats))});
      if (lg.undo.length > 30) {
        lg.undo.shift();
      }
    }

    function moveSel(ref, extend) {
      var p = B().parseRef(ref);
      if (!p || p.c >= cols.length || p.r >= spec.rows) {
        return;
      }
      sel.focus = ref;
      if (!extend) {
        sel.anchor = ref;
      }
      paint();
    }

    function stepRef(ref, dc, dr) {
      var p = B().parseRef(ref);
      var cc = Math.max(0, Math.min(cols.length - 1, p.c + dc));
      var rr = Math.max(0, Math.min(spec.rows - 1, p.r + dr));
      return B().refName(cc, rr);
    }

    function complete(t) {
      lg.done[t.id] = true;
      ctx.recordAttempt(true, {});
      run.score += 120;
      paintScore(ctx);
      clearOops();
      sfx('snap');
      pose('cheer');
      lg.index++;
      while (tasks[lg.index] && lg.done[tasks[lg.index].id]) {
        lg.index++;
      }
      quip(cur() ? 'Ticked. Next: ' + cur().label.toLowerCase() + '.' : 'Ledger balanced.');
      paint();
      if (!cur()) {
        save();
      } else if (cur().cell) {
        moveSel(cur().cell);
      } else {
        moveSel(cur().from);
      }
    }

    function check(t, from) {
      var res = B().checkTask(t, lg.sheet, {formats: lg.formats});
      if (res.ok) {
        complete(t);
        return;
      }
      if (res.counts) {
        lg.wrong++;
        lg.flags[from || t.cell] = true;
        oops(ctx, res.note);
      } else {
        oops(ctx, res.note, false);
      }
      paint();
    }

    function commit(ref, text) {
      var before = lg.sheet.get(ref);
      var value = String(text == null ? '' : text).trim();
      if (value === before) {
        return;
      }
      remember();
      lg.sheet.set(ref, value);
      delete lg.flags[ref];
      var t = cur();
      paint();
      if (!t) {
        return;
      }
      if ((t.kind === 'formula' || t.kind === 'value') && t.cell === ref) {
        check(t, ref);
      } else if (t.choice && t.choice.indexOf(ref) !== -1) {
        quip('Your numbers, your game. Now B19.');
      }
    }

    function startEdit(initial) {
      editing = true;
      fx.focus();
      fx.value = initial != null ? initial : lg.sheet.get(sel.focus);
      try {
        fx.setSelectionRange(fx.value.length, fx.value.length);
      } catch (err) {}
    }

    function endEdit(save2, move) {
      if (!editing) {
        return;
      }
      editing = false;
      var ref = sel.focus;
      if (save2) {
        commit(ref, fx.value);
      } else {
        fx.value = lg.sheet.get(ref);
      }
      fx.blur();
      if (move && cur() && sel.focus === ref) {
        moveSel(stepRef(ref, 0, 1));
      }
    }

    fx.addEventListener('focus', function() {
      editing = true;
    });
    fx.addEventListener('keydown', function(event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        endEdit(true, true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        endEdit(false, false);
      }
    });
    fx.addEventListener('blur', function() {
      if (editing) {
        endEdit(true, false);
      }
    });

    grid.addEventListener('mousedown', function(event) {
      var td = event.target.closest && event.target.closest('td[data-ref]');
      if (!td) {
        return;
      }
      event.preventDefault();
      if (editing) {
        endEdit(true, false);
      }
      moveSel(td.getAttribute('data-ref'), event.shiftKey);
    });
    grid.addEventListener('dblclick', function(event) {
      var td = event.target.closest && event.target.closest('td[data-ref]');
      if (td) {
        moveSel(td.getAttribute('data-ref'));
        startEdit();
      }
    });

    document.getElementById('rsFill').addEventListener('mousedown', function(event) { event.preventDefault(); });
    document.getElementById('rsFill').addEventListener('click', function() {
      var refs = selRefs();
      var a = B().parseRef(sel.anchor);
      var b = B().parseRef(sel.focus);
      var t = cur();
      if (refs.length < 2 || a.c !== b.c) {
        oops(ctx, 'Select a column of cells first: the top one has the formula.', false);
        return;
      }
      var top = B().refName(a.c, Math.min(a.r, b.r));
      if (lg.sheet.get(top).charAt(0) !== '=') {
        oops(ctx, 'The top cell needs a formula to fill down.', false);
        return;
      }
      remember();
      lg.sheet.fillDown(top, Math.max(a.r, b.r));
      sfx('snap');
      paint();
      if (t && t.kind === 'fill') {
        check(t);
      }
    });
    document.getElementById('rsCur').addEventListener('mousedown', function(event) { event.preventDefault(); });
    document.getElementById('rsCur').addEventListener('click', function() {
      remember();
      var refs = selRefs();
      var all = refs.every(function(ref) { return lg.formats[ref] === 'currency'; });
      refs.forEach(function(ref) {
        if (all) {
          delete lg.formats[ref];
        } else {
          lg.formats[ref] = 'currency';
        }
      });
      sfx('tap');
      paint();
      var t = cur();
      if (t && t.kind === 'format') {
        check(t);
      }
    });
    document.getElementById('rsShape').addEventListener('click', function() {
      var t = cur();
      if (!t) {
        return;
      }
      lg.hints++;
      run.hints++;
      ctx.useHint();
      pose('hint');
      quip('Shape: ' + t.shape);
      fx.placeholder = t.shape;
      var el = grid.querySelector('td.is-target');
      if (el) {
        el.classList.remove('is-flash');
        void el.offsetWidth;
        el.classList.add('is-flash');
      }
    });
    document.getElementById('rsSaveSheet').addEventListener('click', function() {
      save(true);
    });

    function undo() {
      var last = lg.undo.pop();
      if (!last) {
        return;
      }
      lg.sheet = B().createSheet(last.raw);
      lg.formats = last.formats;
      lg.flags = {};
      sfx('tap');
      paint();
    }

    capture(ctx, function(stroke, event) {
      if (lg.saved) {
        return false;
      }
      var arrows = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
      var name = stroke.replace(/^Shift\+/, '');
      if (arrows[name] && stroke.indexOf('Ctrl') === -1) {
        var d = arrows[name];
        moveSel(stepRef(sel.focus, d[0], d[1]), stroke.indexOf('Shift+') === 0);
        return true;
      }
      if (stroke === 'Enter') {
        moveSel(stepRef(sel.focus, 0, 1));
        return true;
      }
      if (stroke === 'F2') {
        startEdit();
        return true;
      }
      if (stroke === 'Delete' || stroke === 'Backspace') {
        remember();
        selRefs().forEach(function(ref) { lg.sheet.set(ref, ''); });
        paint();
        return true;
      }
      if (stroke.length === 1 && !event.ctrlKey && !event.metaKey) {
        startEdit(stroke);
        return true;
      }
      return false;
    });
    var unbind = ThinkaOS.bindKeys(document, {
      'Ctrl+S': function() { save(true); },
      'Ctrl+Z': function(event) {
        if (editing) {
          return false;
        }
        undo();
      }
    }, {always: ['Ctrl+S']});
    ctx.onCleanup(unbind);

    function save(manual) {
      if (lg.saved) {
        return;
      }
      if (cur()) {
        if (manual) {
          oops(ctx, 'Saved a draft. ' + (tasks.length - Object.keys(lg.done).length) + ' tasks to go: ' + cur().label.toLowerCase() + '.', false);
        }
        return;
      }
      lg.saved = true;
      var stars = starsOf(lg.wrong, lg.hints);
      var elapsed = Math.max(1, Math.round((Date.now() - lg.started) / 1000));
      var score = B().ledgerScore(tasks.length, lg.wrong, lg.hints);
      var catd = readJson('thinkaCat_t1');
      catd.sheets = Math.max(Number(catd.sheets) || 0, stars);
      writeJson('thinkaCat_t1', catd);
      var best = readJson('thinkaBest_ledger');
      writeJson('thinkaBest_ledger', {
        score: Math.max(Number(best.score) || 0, score),
        tasks: tasks.length,
        wrong: best.at ? Math.min(Number(best.wrong) || 0, lg.wrong) : lg.wrong,
        fastestSec: best.fastestSec ? Math.min(best.fastestSec, elapsed) : elapsed,
        functions: tasks.map(function(t) { return t.teaches; }),
        grade: r.grade,
        at: nowSec()
      });
      var balance = B().balanceFrom(lg.sheet);
      if (root.ThinkaCart) {
        ThinkaCart.patch('balance', balance);
      }
      lg.result = {tasks: tasks.length, wrong: lg.wrong, hints: lg.hints, stars: stars, score: score, balance: balance,
        timeSec: elapsed};
      run.score += 150;
      paintScore(ctx);
      paint();
      stamp(ctx.root.querySelector('.rs-desk'), spec.file + ' saved · target ' + balance.target);
      pose('proud');
      if (r.overtime) {
        if (root.ThinkaBonus && ThinkaBonus.recordRound) {
          ThinkaBonus.recordRound('t1w4', true);
        }
        root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
        return;
      }
      root.setTimeout(function() { finishLesson(ctx); }, wait(ctx, 700));
    }

    paint();
  }

  // ---------------------------------------------------------------------
  // Finish: one exercise metric over the required set, cart v0.0.

  function finishLesson(ctx) {
    var r = ensureRun(ctx);
    var c = cart();
    if (root.ThinkaCart) {
      ThinkaCart.version('v0.0', 4);
    }
    var elapsed = Math.max(1, Math.round((Date.now() - r.started) / 1000));
    var stars = starsOf(r.wrong, r.hints);
    var base = {
      wrongAttempts: r.wrong,
      hintsUsed: r.hints,
      stars: stars,
      timeSec: elapsed,
      track: 'g4-9',
      grade: r.grade,
      seed: r.seed
    };
    var choices = {story: c.story || '', opening: c.opening || null, soundPack: c.soundPack || null,
      baselineWpm: r.bench ? r.bench.netWpm : 0, cartVersion: 'v0.0',
      soundsTried: r.sound ? Object.keys(r.sound.tried || {}).length : 0};
    var payload;
    if (!senior(r.grade)) {
      var t = rushTotals(r);
      payload = Object.assign(base, {
        attempts: t.served + t.lost + (r.waveTries[0] || 0) + (r.waveTries[1] || 0),
        game: 'rush',
        level: 'waves',
        meta: Object.assign({
          waves: r.waves.filter(Boolean).map(function(s) {
            return {customers: s.orders.length, served: s.served, lost: s.lost, kind: s.spec.kind,
              accuracyPct: s.final ? s.final.accuracyPct : 0, floor: s.spec.floor, passed: !!(s.final && s.final.passed)};
          }),
          floor: B().floorFor(r.grade),
          waveRetries: (r.waveTries[0] || 0) + (r.waveTries[1] || 0),
          customers: t.customers,
          served: t.served,
          lost: t.lost,
          accuracyPct: t.accuracyPct,
          rushScore: t.score,
          bestCombo: t.bestCombo,
          slips: t.slips,
          gentle: !!B().spec(r.grade).gentle,
          score: run.score
        }, choices)
      });
    } else {
      var bp = r.blueprint || {};
      var res = bp.result || {};
      payload = Object.assign(base, {
        attempts: 1 + (r.ledger ? Object.keys(r.ledger.done).length + r.ledger.wrong : 0),
        game: 'blueprint',
        level: 'skeleton',
        meta: Object.assign({
          lines: bp.lines || 0,
          accuracyPct: res.accuracyPct || 0,
          symbolPct: res.symbolPct || 0,
          floor: B().floorFor(r.grade),
          blueprintPassed: !!res.passed,
          spec: r.grade >= 9,
          score: run.score,
          ledger: r.ledger && r.ledger.result ? {tasks: r.ledger.result.tasks, wrong: r.ledger.result.wrong,
            hints: r.ledger.result.hints, stars: r.ledger.result.stars, score: r.ledger.result.score,
            balance: r.ledger.result.balance} : null
        }, choices)
      });
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise(payload);
    }
  }

  // ---------------------------------------------------------------------
  // Overtime ("Keep going"): a late-shift wave, more ledger, or the ghost.

  function offerMore(r) {
    if (root.ThinkaBonus && ThinkaBonus.offerKeepGoing) {
      ThinkaBonus.offerKeepGoing({week: 4, lessonId: 't1w4', band: senior(r.grade) ? 'senior' : 'intermediate',
        grade: r.grade});
    }
  }

  function setupOvertime(ctx) {
    run = null;
    var r = ensureRun(ctx, true);
    if (r.grade >= 8) {
      setupLedger(ctx, true);
      return;
    }
    if (r.grade === 7) {
      setupGhost(ctx, true);
      return;
    }
    setupWave(ctx, 1);
  }

  // ---------------------------------------------------------------------

  function scenes(band, grade) {
    void band;
    return [
      {id: 'bench', caption: '', setup: setupBench},
      {id: 'net', caption: '', setup: setupNet},
      {id: 'ghost', caption: '', setup: function(ctx) { setupGhost(ctx, false); }}
    ].map(function(s) {
      s.grade = grade;
      return s;
    });
  }

  function exercise(band, grade) {
    var g = Math.max(4, Math.min(9, Number(grade) || (band === 'senior' ? 8 : 5)));
    if (senior(g)) {
      var list = [
        {id: 'blueprint', caption: '', setup: setupBlueprint},
        {id: 'story', caption: '', setup: setupStory},
        {id: 'sound', caption: '', setup: setupSound}
      ];
      if (g >= 8) {
        list.push({id: 'ledger', caption: '', setup: function(ctx) { setupLedger(ctx, false); }});
      }
      return list;
    }
    return [
      {id: 'wave1', caption: '', setup: setupWave1},
      {id: 'wave2', caption: '', setup: setupWave2},
      {id: 'story', caption: '', setup: setupStory},
      {id: 'sound', caption: '', setup: setupSound}
    ];
  }


  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function phaserMeteorScene(g) {
    return [{
      id: 'phaser-meteor',
      caption: '',
      setup: function(ctx) {
        var grade = Number(ctx.grade) || g || 5;
        root.ThinkaW34Phaser && root.ThinkaW34Phaser.mount(ctx.root, {
          grade: grade,
          week: 4,
          targetCount: ctx.fast ? 2 : 6,
          onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
          onComplete: function(stats) {
            try {
              root.localStorage.setItem('thinkaLesson_t1w4_exercise', '1');
              root.localStorage.setItem('thinkaLesson_t1w4_explainer', '1');
            } catch (e) {}
            if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
              root.ThinkaClass.reportProgress('t1w4', 'exercise', stats.stars || 3);
            }
            if (ctx.finish) ctx.finish();
            else if (ctx.done) ctx.done();
          }
        });
        ctx.onCleanup(function() { if (root.ThinkaW34Phaser) root.ThinkaW34Phaser.destroy(); });
      }
    }];
  }

  var origRuScenes = scenes;
  scenes = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW34Phaser && root.ThinkaW34Phaser.canUse()) {
      return phaserMeteorScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origRuScenes(band, grade);
  };
  var origRuExercise = exercise;
  exercise = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW34Phaser && root.ThinkaW34Phaser.canUse()) {
      return phaserMeteorScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origRuExercise(band, grade);
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.rush = {
    id: 'rush',
    scenes: scenes,
    exercise: exercise,
    overtime: setupOvertime,
    wipe: true
  };
  root.ThinkaRush = {
    ensureRun: ensureRun,
    setupOvertime: setupOvertime,
    strokeOf: strokeOf,
    audio: Audio2,
    /** Test and teacher replay hook: the run in progress. */
    peek: function() {
      return run;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
