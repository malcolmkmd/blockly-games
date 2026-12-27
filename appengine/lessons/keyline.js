/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 3 Market Lane for Grades 4–9, module `keyline`.
 *
 * Arcade Crew (Gr 4–6): Key Warm-up (bumps, home row, no peeking, Shift
 * for capitals and symbols, arrow keys and Backspace, Ctrl+Z) flows into
 * Stall Rush: eight customers, one new kind of key every two customers.
 * Then name the game (title, tagline, controls) and cast the rival and
 * the collectible in the W2 palette.
 * Studio Crew (Gr 7–9): Text Navigation drills on Signal OS flow into
 * Edit Golf: six holes with a stroke par and the mouse parked. Grades 8–9
 * then format the game brief in Doc Lab (CAT word processing). Both
 * finish with the title, header comment, controls and cast.
 *
 * No stops, no Next button, no voice-over. Choices never count as wrong.
 * Mistakes are purple. Only browser-capturable shortcuts are used.
 */
(function(root) {
  var run = null;
  var B = function() { return root.KeylineBank; };
  var ART = function() { return root.ThinkaKeylineArt; };
  var PX = function() { return root.ThinkaPrecisionArt; };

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
    return root.ThinkaCart ? ThinkaCart.read() : null;
  }

  function ensureRun(ctx, overtime) {
    var grade = gradeOf(ctx);
    if (run && run.overtime && !overtime && run.grade === grade) {
      return run;
    }
    var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
    var attempt = overtime ? 2 + (Number(readJson('thinkaBonus_t1w3').rounds) || 0) : 1;
    var seed = (!overtime && ctx.seed) || B().hashSeed(student + ':t1w3:' + attempt);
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
      stall: null,
      golf: null,
      doc: null,
      choices: {}
    };
    return run;
  }

  function live(scene, index, total) {
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({week: 3, part: 'exercise', scene: scene, sceneIndex: index,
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

  // ---------------------------------------------------------------------
  // Shell: HUD 48 · stage (left rail · centre · right rail) · status 40.

  function hud(opts) {
    var grade = run.grade;
    var pips = (opts.pips || []).map(function(state, i) {
      return '<i class="pr-pip' + (state === 'done' ? ' is-done' : (state === 'now' ? ' is-now' : '')) +
        '" title="' + esc((opts.pipNames || [])[i] || '') + '"></i>';
    }).join('');
    var stats = (opts.stats || []).map(function(s) {
      return '<div class="pr-stat' + (s.cls ? ' ' + s.cls : '') + '"><small>' + esc(s.label) + '</small><b id="' + s.id + '">' +
        esc(s.value) + '</b></div>';
    }).join('');
    return '<header class="kl-hud">' +
      '<a class="pr-back" href="lessons.html">← Lessons</a>' +
      '<span class="pr-title">Week 3 · ' + esc(opts.title) + '</span>' +
      '<span class="pr-chip">Gr ' + grade + ' · ' + crew(grade) + '</span>' +
      (opts.cat ? '<span class="pr-chip pr-chip--cat">CAT Desk · Doc Lab</span>' : '') +
      (run.overtime ? '<span class="pr-chip pr-chip--rush">Keep going</span>' : '') +
      '<div class="pr-pips">' + pips + '</div>' + stats +
      '<button type="button" class="pr-back pr-help" id="klHelp" aria-pressed="false">Need help</button>' +
      '</header>';
  }

  function shell(ctx, opts, left, centre, right, status) {
    document.body.classList.add('is-keyline');
    ctx.root.innerHTML = '<div class="kl-app' + (senior(run.grade) ? ' is-studio' : ' is-arcade') +
      (opts.cls ? ' ' + opts.cls : '') + '" data-keyline="1">' +
      '<div class="kl-sky">' + ART().lane(senior(run.grade) ? 'dusk' : 'day') + '</div>' +
      hud(opts) +
      '<div class="kl-stage">' +
        '<aside class="kl-rail kl-left">' + left + '</aside>' +
        '<main class="kl-centre">' + centre + '</main>' +
        '<aside class="kl-rail kl-right">' + right + '</aside>' +
      '</div>' +
      '<div class="kl-status"><span>' + status + '</span></div></div>';
    var help = document.getElementById('klHelp');
    var xpHelp = document.getElementById('xpHelp');
    if (help && xpHelp) {
      help.setAttribute('aria-pressed', xpHelp.getAttribute('aria-pressed') || 'false');
      help.addEventListener('click', function() {
        xpHelp.click();
        help.setAttribute('aria-pressed', xpHelp.getAttribute('aria-pressed') || 'false');
      });
    }
    return ctx.root.querySelector('.kl-app');
  }

  function botBlock(text) {
    return '<div class="pr-botrow"><div class="pr-bot" id="klBot"></div>' +
      '<p class="pr-quip" id="klQuip">' + esc(text) + '</p></div>';
  }

  function mountBot(p) {
    var host = document.getElementById('klBot');
    if (host && root.ThinkaBot) {
      ThinkaBot.mount(host, {id: 'klBotSvg', pose: p || 'idle'});
    }
  }

  function pose(name) {
    var el = document.getElementById('klBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, name);
    }
  }

  function quip(text) {
    var el = document.getElementById('klQuip');
    if (el) {
      el.textContent = text;
    }
  }

  function paintScore(ctx) {
    var el = document.getElementById('klScore');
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
    var el = document.getElementById('klOops');
    if (el) {
      el.textContent = text;
      el.className = 'pr-oops is-on';
    }
    root.setTimeout(function() {
      pose('encourage');
    }, wait(ctx, 600));
  }

  function clearOops() {
    var el = document.getElementById('klOops');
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

  /** Keycaps for a whitelisted combo or a typed key: 'Ctrl+ArrowRight' → Ctrl + →. */
  function capsFor(stroke) {
    if (stroke === ' ') {
      return ART().caps(['Space']);
    }
    if (String(stroke).length === 1) {
      return ART().caps([stroke]);
    }
    var parts = root.ThinkaOS ? ThinkaOS.keycaps(stroke) : String(stroke).split('+');
    return ART().caps(parts.map(function(p) { return p === 'Backspace' ? '⌫' : p; }));
  }

  // ---------------------------------------------------------------------
  // Keys. One document listener per scene; strokes are typed characters
  // or whitelisted names. Text fields keep their own keys.

  var NAMED = {Enter: 1, Backspace: 1, Delete: 1, ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Home: 1, End: 1, Escape: 1};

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
    if (key === 'Backspace') {
      return 'Backspace';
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
    if (NAMED[code] || code === 'Tab') {
      return code;
    }
    var k = event.key || '';
    if (k.length === 1) {
      return root.KeylineBank.keyFor(k).base;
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

  /** Glow the key (and the right Shift) for the next character. */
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
    var k = B().keyFor(ch);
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

  /** The order / sign text: typed part, the next letter, the rest. */
  function typedHtml(text, pos) {
    var done = text.slice(0, pos);
    var next = text.charAt(pos);
    var rest = text.slice(pos + 1);
    return '<span class="kl-done">' + esc(done) + '</span>' +
      (next ? '<span class="kl-next">' + (next === ' ' ? '&nbsp;' : esc(next)) + '</span>' : '') +
      '<span class="kl-rest">' + esc(rest) + '</span>';
  }

  // ---------------------------------------------------------------------
  // Editor view: renders a KeylineBank editor state with caret, selection
  // and light syntax colour for code.

  var KW = /^(let|const|var|function|if|else|while|for|return|true|false)$/;

  function tokens(text, lang) {
    var out = [];
    var i;
    for (i = 0; i < text.length; i++) {
      out.push('');
    }
    if (lang !== 'js') {
      return out;
    }
    var re = /(\/\/[^\n]*)|("[^"\n]*"?)|(\b\d+\b)|([A-Za-z_]\w*)|([(){}\[\];,.=+\-*\/<>!])/g;
    var m;
    while ((m = re.exec(text))) {
      var c = m[1] ? 'tk-com' : (m[2] ? 'tk-str' : (m[3] ? 'tk-num' : (m[4] ? (KW.test(m[4]) ? 'tk-kw' :
          (text.charAt(m.index + m[0].length) === '(' ? 'tk-fn' : 'tk-id')) : 'tk-pun')));
      for (i = m.index; i < m.index + m[0].length; i++) {
        out[i] = c;
      }
    }
    return out;
  }

  function editorHtml(st, opts) {
    var o = opts || {};
    var text = st.text;
    var sel = B().selection(st);
    var cls = tokens(text, o.lang);
    var html = '';
    var lineNo = 1;
    var buf = '';
    var bufCls = null;
    var lineHtml = '';
    var marks = o.marks || {};
    function flush() {
      if (buf) {
        lineHtml += '<span class="' + bufCls + '">' + esc(buf) + '</span>';
      }
      buf = '';
      bufCls = null;
    }
    function endLine() {
      flush();
      html += '<div class="kl-line' + (marks[lineNo] ? ' is-diff' : '') + '">' +
        (o.gutter ? '<span class="kl-gut">' + lineNo + '</span>' : '') +
        '<span class="kl-code">' + (lineHtml || '<span class="kl-empty">​</span>') + '</span></div>';
      lineHtml = '';
      lineNo++;
    }
    for (var i = 0; i <= text.length; i++) {
      if (o.caret !== false && i === st.caret) {
        flush();
        lineHtml += '<i class="kl-caret"></i>';
      }
      if (i === text.length) {
        break;
      }
      var ch = text.charAt(i);
      if (ch === '\n') {
        endLine();
        continue;
      }
      var c = (cls[i] || 'tk') + (sel && i >= sel[0] && i < sel[1] ? ' is-sel' : '');
      if (c !== bufCls) {
        flush();
        bufCls = c;
      }
      buf += ch;
    }
    endLine();
    return html;
  }

  function paintEditor(el, st, opts) {
    if (el) {
      el.innerHTML = editorHtml(st, opts);
    }
  }

  /** Which lines of `now` differ from `target` (1-based). */
  function diffLines(now, target) {
    var a = String(now).split('\n');
    var b = String(target).split('\n');
    var out = {};
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i] !== b[i]) {
        out[i + 1] = true;
      }
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Arcade Crew explore: Key Warm-up.

  var WARM = [
    {id: 'bumps', label: 'Find the bumps', type: 'fj', verb: 'Feel the bumps on F and J. Press F, then J.',
      why: 'Your pointer fingers live on the bumps. Every other key is a reach.'},
    {id: 'home', label: 'Home row (middle)', type: 'asdf jkl;', verb: 'Left hand asdf, right hand jkl;',
      why: 'Thumbs on Space. Fingers come home after every reach.'},
    {id: 'peek', label: 'No peeking', type: 'flask lad', verb: 'The cover slides on. Type it anyway.',
      why: 'Eyes on the screen, not the keys. Your fingers know the way.'},
    {id: 'shift', label: 'Shift for capitals', type: 'Sipho', verb: 'Hold Shift with the other hand for S.',
      why: 'Left-hand letter? Right Shift. Right-hand letter? Left Shift.'},
    {id: 'symbols', label: 'Shift + numbers', type: 'R12.50!', verb: 'Shift + 1 makes ! on the number row.',
      why: 'The top mark on a key needs Shift.'},
    {id: 'fix', label: 'Arrows and Backspace', verb: 'Fix the sign: make it say hot pies.',
      why: '← moves the cursor (the blinking line). Backspace deletes to the left. End jumps to the end.'},
    {id: 'undo', label: 'Ctrl+Z combo', verb: 'Thinka Bot wiped the sign. Press Ctrl+Z.',
      why: 'Hold Ctrl, tap Z. Undo works in nearly every app.'}
  ];

  function warmRail(active) {
    return '<div class="pr-card kl-moves-card">' +
      '<p class="pr-kicker">Key Warm-up</p><h2 class="pr-h">Hands on the keys</h2>' +
      '<ol class="kl-moves">' + WARM.map(function(m, i) {
        return '<li class="kl-move' + (i < active ? ' is-done' : (i === active ? ' is-now' : '')) + '">' +
          '<span class="kl-num">' + (i + 1) + '</span><span>' + esc(m.label) + '</span>' +
          (i < active ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('') + '</ol>' + botBlock(active === 0 ? 'Eyes closed is fine. The bumps tell you.' : 'Good hands. Next one.') + '</div>';
  }

  function warmShell(ctx, index, centre, extraRight) {
    var m = WARM[index];
    var keys = {bumps: ['F', 'J'], home: ['A', 'S', 'D', 'F'], peek: ['Space'], shift: ['Shift', 'S'],
      symbols: ['Shift', '1'], fix: ['←', '⌫', 'End'], undo: ['Ctrl', 'Z']}[m.id];
    var right = '<div class="pr-card kl-how">' +
      '<p class="pr-kicker">Move ' + (index + 1) + ' of ' + WARM.length + '</p>' +
      '<div class="kl-how-keys">' + ART().caps(keys) + '</div>' +
      '<p class="pr-task" data-critical id="klTask">' + esc(m.verb) + '</p>' +
      '<p class="pr-small">' + esc(m.why) + '</p>' + (extraRight || '') +
      '<p class="pr-oops" id="klOops" role="status"></p></div>';
    shell(ctx, {title: 'Key Warm-up', pips: WARM.map(function(w, i) {
      return i < index ? 'done' : (i === index ? 'now' : '');
    }), pipNames: WARM.map(function(w) { return w.label; }),
      stats: [{label: 'Score', id: 'klScore', value: run.score}]},
    warmRail(index), centre, right, 'Type on your real keyboard · the keys on screen copy your keys');
    mountBot(index === 0 ? 'wave' : 'point');
  }

  function warmWin(ctx, index) {
    run.score += 100;
    paintScore(ctx);
    stamp(ctx.root.querySelector('.kl-centre .pr-card'), WARM[index].label + ' ✓');
    pose('cheer');
    if (index >= WARM.length - 1) {
      root.setTimeout(function() { ctx.finish(); }, wait(ctx, 400));
      return;
    }
    ctx.advance();
  }

  function signBoard(inner, cls) {
    return '<div class="kl-board' + (cls ? ' ' + cls : '') + '" data-critical>' +
      '<div class="kl-board-awning">' + awningStrip() + '</div>' +
      '<div class="kl-board-face" id="klSign">' + inner + '</div></div>';
  }

  function awningStrip() {
    return '<svg viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true">' +
      ART().awning(0, 0, 600, 26, '#FF5A1F', '#FBF6EC', true) + '</svg>';
  }

  /** Typing drill: type `target` exactly; wrong keys bounce in purple. */
  function setupWarmType(ctx, index) {
    ensureRun(ctx);
    var m = WARM[index];
    var target = m.type;
    var pos = 0;
    var done = false;
    warmShell(ctx, index,
        '<div class="pr-card kl-warm">' + signBoard('<p class="kl-typed" id="klTyped">' + typedHtml(target, 0) + '</p>') +
        '<div class="kl-kbwrap" id="klKbWrap">' + ART().keyboard({fingers: true, nav: false, cover: m.id === 'peek'}) + '</div></div>');
    var kb = ctx.root.querySelector('.kl-kb');
    guide(kb, m.id === 'peek' ? '' : target.charAt(0));
    if (m.id === 'peek') {
      root.setTimeout(function() {
        var cover = document.getElementById('klCover');
        if (cover) {
          cover.classList.add('is-on');
        }
      }, wait(ctx, 300));
    }
    capture(ctx, function(stroke) {
      if (done || stroke.length !== 1) {
        return stroke === ' ';
      }
      var want = target.charAt(pos);
      if (stroke === want) {
        pos++;
        sfx('tap');
        flashKey(kb, B().keyFor(stroke).base, 'is-hit');
        document.getElementById('klTyped').innerHTML = typedHtml(target, pos);
        clearOops();
        if (pos >= target.length) {
          done = true;
          guide(kb, '');
          warmWin(ctx, index);
          return true;
        }
        guide(kb, m.id === 'peek' ? '' : target.charAt(pos));
        return true;
      }
      flashKey(kb, B().keyFor(stroke).base, 'is-slip', 520);
      var sign = document.getElementById('klSign');
      if (sign) {
        sign.classList.remove('is-shake');
        void sign.offsetWidth;
        sign.classList.add('is-shake');
      }
      var k = B().keyFor(want);
      oops(ctx, (k.shift ? 'Shift + ' : '') + (want === ' ' ? 'Space' : k.base.toUpperCase()) + ' next.', false);
      if (m.id === 'peek') {
        guide(kb, want);
      }
      return true;
    }, {kb: kb});
  }

  function setupWarmBumps(ctx) { setupWarmType(ctx, 0); }
  function setupWarmHome(ctx) { setupWarmType(ctx, 1); }
  function setupWarmPeek(ctx) { setupWarmType(ctx, 2); }
  function setupWarmShift(ctx) { setupWarmType(ctx, 3); }
  function setupWarmSymbols(ctx) { setupWarmType(ctx, 4); }

  /** Sign editing with the real model: arrows, Backspace, End, Ctrl+Z. */
  function setupWarmEdit(ctx, index, start, caret, goal, onStart, ready) {
    ensureRun(ctx);
    var st = B().edit(start, caret);
    var done = false;
    warmShell(ctx, index,
        '<div class="pr-card kl-warm">' + signBoard('<div class="kl-signed" id="klSigned"></div>') +
        '<div class="kl-goal"><small>Goal</small><b>' + esc(goal) + '</b></div>' +
        '<div class="kl-kbwrap">' + ART().keyboard({fingers: false, nav: true}) + '</div></div>');
    var kb = ctx.root.querySelector('.kl-kb');
    var view = document.getElementById('klSigned');
    function paint() {
      paintEditor(view, st, {});
    }
    paint();
    if (onStart) {
      onStart(st, paint);
    }
    capture(ctx, function(stroke) {
      if (done) {
        return true;
      }
      if (!B().apply(st, stroke)) {
        return false;
      }
      sfx('tap');
      paint();
      if (st.text === goal && (!ready || ready())) {
        done = true;
        warmWin(ctx, index);
      }
      return true;
    }, {kb: kb});
    return st;
  }

  function setupWarmFix(ctx) {
    setupWarmEdit(ctx, 5, 'hot pise', 8, 'hot pies');
  }

  function setupWarmUndo(ctx) {
    var started = false;
    setupWarmEdit(ctx, 6, 'fresh bread R12', 15, 'fresh bread R12', function(st, paint) {
      root.setTimeout(function() {
        if (started || !document.getElementById('klSigned')) {
          return;
        }
        started = true;
        B().apply(st, 'Ctrl+A');
        B().apply(st, 'Delete');
        paint();
        pose('bump');
        quip('Oops. My elbow hit Delete.');
      }, wait(ctx, 600));
    }, function() {
      return started;
    });
  }

  // ---------------------------------------------------------------------
  // Arcade Crew exercise: Stall Rush.

  function stallState(r) {
    if (!r.stall) {
      var orders = B().stallOrders(r.grade, r.seed + (r.overtime ? 1000 : 0), r.overtime);
      r.stall = {
        orders: orders,
        queue: orders.map(function(o) { return Object.assign({retry: false}, o); }),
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
        started: Date.now()
      };
    }
    return r.stall;
  }

  function customerRail(s, now) {
    return '<div class="pr-card kl-queue-card">' +
      '<p class="pr-kicker">Stall Rush · ' + esc(B().stallSpec(run.grade).label) + '</p>' +
      '<h2 class="pr-h">Serve 8 customers</h2>' +
      '<ol class="kl-custlist">' + s.orders.map(function(o, i) {
        var res = s.results[i];
        var state = res ? (res.served ? 'is-done' : 'is-lost') : (i === now ? 'is-now' : '');
        return '<li class="kl-cust ' + state + '"><span class="kl-num">' + (i + 1) + '</span>' +
          '<span class="kl-cust-name">' + esc(o.name) + '</span><small>' + esc(o.kind) + '</small>' +
          (res ? '<em>' + (res.served ? '✓' : '↺') + '</em>' : '') + '</li>';
      }).join('') + '</ol>' +
      botBlock(s.index === 0 ? 'Type the order before the clock runs out.' :
          (s.streak >= 3 ? 'Combo! Keep the streak.' : 'Next customer. Eyes on the order.')) + '</div>';
  }

  function setupStall(ctx) {
    var r = ensureRun(ctx);
    var s = stallState(r);
    var timer = 0;
    ctx.onCleanup(function() {
      root.clearInterval(timer);
    });
    var studioPips = ['Customers', 'Name', 'Cast'];

    function show() {
      var o = s.queue[s.index];
      if (!o) {
        finishStall(ctx);
        return;
      }
      var pos = 0;
      var slipsHere = 0;
      var started = Date.now();
      var total = o.patienceSec * (o.retry ? 1.5 : 1) * 1000;
      var over = false;
      var shown = Math.min(s.orders.length, s.results.filter(Boolean).length + 1);
      live('Customer ' + shown + '/' + s.orders.length, shown, s.orders.length);
      var next = s.queue.slice(s.index + 1, s.index + 4);
      var centre = '<div class="pr-card kl-stallcard" data-critical>' +
        '<div class="kl-scene">' +
          '<div class="kl-scene-bg">' + ART().lane('day') + '</div>' +
          '<div class="kl-scene-awning">' + awningStrip() + '</div>' +
          '<div class="kl-queue">' + next.map(function(q, i) {
            return '<span class="kl-q kl-q--' + i + '">' + ART().customer(q.look, 'wait') + '</span>';
          }).join('') + '</div>' +
          '<div class="kl-customer is-in" id="klCustomer">' + ART().customer(o.look, 'wait') + '</div>' +
          '<div class="kl-bubble" id="klBubble">' +
            '<span class="kl-bubble-who">' + esc(o.name) + (o.retry ? ' · back again' : '') +
              (o.introduces ? ' · <b>new: ' + esc(o.introduces) + '</b>' : '') + '</span>' +
            '<p class="kl-order" id="klOrder">' + typedHtml(o.text, 0) + '</p>' +
            '<div class="kl-patience">' + ART().clock() + '<div class="kl-pbar"><i id="klPatience"></i></div></div>' +
          '</div>' +
          '<div class="kl-stallfront">' + ART().counter() + '</div>' +
        '</div>' +
        '<div class="kl-kbwrap">' + ART().keyboard({fingers: run.grade === 4, nav: false}) + '</div></div>';
      var right = '<div class="pr-card kl-tally">' +
        '<p class="pr-kicker">Till</p>' +
        '<div class="kl-meters">' +
          '<div class="kl-meter"><small>Served</small><b id="klServed">' + s.served + '/' + s.orders.length + '</b></div>' +
          '<div class="kl-meter"><small>Accuracy</small><b id="klAcc">' + B().accuracyPct(s.correct, s.slips) + '%</b></div>' +
          '<div class="kl-meter kl-meter--combo"><small>Combo</small><b id="klCombo">×' + B().comboMult(s.streak) + '</b></div>' +
          '<div class="kl-meter"><small>Streak</small><b id="klStreak">' + s.streak + '</b></div>' +
        '</div>' +
        '<div class="kl-flames" id="klFlames">' + flames(s.streak) + '</div>' +
        '<button type="button" class="pr-hintbtn kl-hintbtn" id="klFlash" data-critical>Flash the key · hint</button>' +
        '<p class="pr-oops" id="klOops" role="status"></p>' +
        '<p class="pr-small">A slip costs a little. A customer who walks off counts as a miss, then comes back once.</p>' +
        '</div>';
      var stats = [{label: 'Score', id: 'klScore', value: run.score}];
      shell(ctx, {title: r.overtime ? 'Stall Rush · Rush hour' : 'Stall Rush', pips: pipsAt(0, 3), pipNames: studioPips, stats: stats},
      customerRail(s, o.index), centre, right,
      'Type the order exactly · capitals need Shift · the clock is the customer\'s patience');
      mountBot(s.index === 0 ? 'point' : 'think');
      var kb = ctx.root.querySelector('.kl-kb');
      guide(kb, o.text.charAt(0));

      function paintMeters() {
        var acc = B().accuracyPct(s.correct, s.slips);
        document.getElementById('klAcc').textContent = acc + '%';
        document.getElementById('klCombo').textContent = '×' + B().comboMult(s.streak);
        document.getElementById('klStreak').textContent = String(s.streak);
        document.getElementById('klServed').textContent = s.served + '/' + s.orders.length;
        document.getElementById('klFlames').innerHTML = flames(s.streak);
      }

      function leave(served) {
        over = true;
        root.clearInterval(timer);
        guide(kb, '');
        var who = document.getElementById('klCustomer');
        if (who) {
          who.innerHTML = ART().customer(o.look, served ? 'happy' : 'leave');
          who.classList.add(served ? 'is-happy' : 'is-leaving');
        }
      }

      function serve() {
        var left = Math.max(0, 1 - (Date.now() - started) / total);
        if (!slipsHere) {
          s.streak++;
        } else {
          s.streak = 0;
        }
        s.bestCombo = Math.max(s.bestCombo, s.streak);
        var pts = B().orderPoints(o.text.length, left, slipsHere, s.streak);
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
        oops(ctx, o.name + ' walked off. They\'ll be back.');
        if (!o.retry) {
          var again = Object.assign({}, o, {retry: true});
          s.queue.splice(s.index + 1, 0, again);
        } else {
          s.lost++;
          s.results[o.index] = {served: false, slips: slipsHere, pts: 0, left: 0};
        }
        s.index++;
        root.setTimeout(show, wait(ctx, 900));
      }

      root.clearInterval(timer);
      timer = root.setInterval(function() {
        var bar = document.getElementById('klPatience');
        var left = 1 - (Date.now() - started) / total;
        if (bar) {
          bar.style.width = Math.max(0, left * 100) + '%';
          bar.parentNode.classList.toggle('is-low', left < 0.3);
        }
        if (left <= 0) {
          walkOff();
        }
      }, 100);

      document.getElementById('klFlash').addEventListener('click', function() {
        if (over) {
          return;
        }
        s.hints++;
        run.hints++;
        ctx.useHint();
        var k = B().keyFor(o.text.charAt(pos));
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
          flashKey(kb, B().keyFor(stroke).base, 'is-hit');
          document.getElementById('klOrder').innerHTML = typedHtml(o.text, pos);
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
        var mk = want === ' ' ? 'Space' : (B().keyFor(want).shift ? want : want.toLowerCase());
        s.missed[mk] = (s.missed[mk] || 0) + 1;
        flashKey(kb, B().keyFor(stroke).base, 'is-slip', 520);
        var bubble = document.getElementById('klBubble');
        bubble.classList.remove('is-shake');
        void bubble.offsetWidth;
        bubble.classList.add('is-shake');
        var k = B().keyFor(want);
        oops(ctx, (k.shift ? 'Shift + ' : '') + (want === ' ' ? 'Space' : k.base.toUpperCase()) + ' next.', false);
        paintMeters();
        return true;
      }, {kb: kb});
    }
    show();
  }

  function flames(streak) {
    var out = '';
    for (var i = 0; i < 5; i++) {
      out += '<i class="kl-flame' + (i < streak ? ' is-lit' : '') + '"></i>';
    }
    return out;
  }

  function finishStall(ctx) {
    var r = ensureRun(ctx);
    var s = stallState(r);
    var acc = B().accuracyPct(s.correct, s.slips);
    var score = B().stallScore(s.points, acc);
    var best = readJson('thinkaBest_stall');
    var elapsed = Math.max(1, Math.round((Date.now() - s.started) / 1000));
    writeJson('thinkaBest_stall', {
      score: Math.max(Number(best.score) || 0, score),
      served: Math.max(Number(best.served) || 0, s.served),
      accuracyPct: Math.max(Number(best.accuracyPct) || 0, acc),
      bestCombo: Math.max(Number(best.bestCombo) || 0, s.bestCombo),
      fastestSec: best.fastestSec && s.lost === 0 ? Math.min(best.fastestSec, elapsed) : (s.lost === 0 ? elapsed : (best.fastestSec || 0)),
      grade: r.grade,
      at: nowSec()
    });
    var keys = readJson('thinkaMetric_keys');
    keys.missedKeys = B().mergeMissed(keys.missedKeys, s.missed);
    writeJson('thinkaMetric_keys', keys);
    if (root.ThinkaMetrics && ThinkaMetrics.saveRun) {
      ThinkaMetrics.saveRun('stall', [nowSec(), score, starsOf(r.wrong, r.hints), r.wrong, r.hints, r.seed, acc]);
    }
    s.final = {score: score, accuracyPct: acc, timeSec: elapsed};
    if (r.overtime) {
      if (root.ThinkaBonus && ThinkaBonus.recordRound) {
        ThinkaBonus.recordRound('t1w3', true);
      }
      offerMore(r);
      return;
    }
    ctx.advance();
  }

  // ---------------------------------------------------------------------
  // Choice point 1 (both bands): title, tagline, controls. Never wrong.

  function controlCard(id, on) {
    var c = B().CONTROLS[id];
    var keys = id === 'arrows' ? ['↑', '←', '↓', '→'] : ['W', 'A', 'S', 'D'];
    return '<button type="button" class="kl-ctl' + (on ? ' is-on' : '') + '" data-controls="' + id + '" data-critical>' +
      '<span class="kl-ctl-keys kl-ctl-keys--' + id + '">' + keys.map(function(k, i) {
        return '<kbd class="kl-ck kl-ck--' + i + '">' + k + '</kbd>';
      }).join('') + '</span><span>' + esc(c.label) + '</span></button>';
  }

  function actionCard(id, on) {
    var a = B().ACTIONS[id];
    return '<button type="button" class="kl-act' + (on ? ' is-on' : '') + '" data-action="' + id + '" data-critical>' +
      '<kbd class="kl-ck ' + (id === 'space' ? 'kl-ck--space' : 'kl-ck--enter') + '">' + esc(a.label) + '</kbd><span>action</span></button>';
  }

  function heroSprites() {
    var c = cart();
    var list = [];
    var sp = c && c.sprites || {};
    [['hero', 'hero'], ['enemy', 'enemy'], ['collectible', 'collectible']].forEach(function(pair) {
      var s = sp[pair[0]];
      if (s && s.frames && s.frames[0] && root.ThinkaCart) {
        list.push({slot: pair[1], w: s.w, h: s.h, grid: ThinkaCart.decodeSprite(s.frames[0], s.w, s.h)});
      }
    });
    if (!list.length && root.PrecisionBank) {
      list.push({slot: 'hero', w: 16, h: 16, grid: PrecisionBank.starter('runner', 16)});
    }
    return list;
  }

  function setupTitle(ctx) {
    var r = ensureRun(ctx);
    var studio = senior(r.grade);
    var c = cart() || {};
    var ch = r.choices;
    ch.title = ch.title || c.title || (c.project && c.project.title) || '';
    ch.tagline = ch.tagline || c.tagline || '';
    ch.controls = ch.controls || (c.controls === 'wasd' ? 'wasd' : 'arrows');
    ch.action = ch.action || (c.action === 'enter' ? 'enter' : 'space');
    var flow = flowNames(r.grade);
    var at = flow.indexOf('Name');
    live('Title', at + 1, flow.length);
    var left = '<div class="pr-card kl-name">' +
      '<p class="pr-kicker">Your game · choice 1</p><h2 class="pr-h">Name your game</h2>' +
      '<p class="pr-small">Any name is right. You can change it later.</p>' +
      '<label class="kl-field">Title<input id="klTitle" class="kl-input" type="text" maxlength="24" spellcheck="false" ' +
        'placeholder="Dune Dash" value="' + esc(ch.title) + '" data-critical></label>' +
      '<label class="kl-field">Tagline <small id="klWords">0/6 words</small><input id="klTagline" class="kl-input" type="text" ' +
        'maxlength="48" spellcheck="false" placeholder="Outrun the dust storm" value="' + esc(ch.tagline) + '" data-critical></label>' +
      botBlock(studio ? 'It goes in the note at the top of your code.' : 'I\'ll paint it on your stall sign.') +
      '<button type="button" class="pr-go" id="klSaveTitle" data-critical disabled>' + (studio ? 'Write the header' : 'Paint the sign') + '</button>' +
      '</div>';
    var centre = studio ?
        '<div class="pr-card kl-preview kl-preview--studio" data-critical>' +
          '<div class="kl-codebox"><div class="kl-codebar"><i></i><i></i><i></i><b>main.js</b></div>' +
            '<div class="kl-code-view kl-code-view--ro" id="klHeader"></div></div>' +
          '<div class="kl-console" id="klConsole"></div></div>' :
        '<div class="pr-card kl-preview" data-critical>' +
          '<div class="kl-signstall" id="klStall"></div>' +
          '<div class="kl-console kl-console--arcade" id="klConsole"></div></div>';
    var right = '<div class="pr-card kl-controls">' +
      '<p class="pr-kicker">Controls · move</p><div class="kl-ctlrow">' + controlCard('arrows', ch.controls === 'arrows') +
        controlCard('wasd', ch.controls === 'wasd') + '</div>' +
      '<p class="pr-kicker">Action key</p><div class="kl-ctlrow">' + actionCard('space', ch.action === 'space') +
        actionCard('enter', ch.action === 'enter') + '</div>' +
      '<p class="pr-small">WASD keeps your right hand free. Arrow keys are easy to find. Both are right.</p></div>';
    shell(ctx, {title: studio ? 'Your Cart' : 'Stall Rush', pips: pipsAt(at, flow.length), pipNames: flow,
      stats: [{label: 'Score', id: 'klScore', value: run.score}]},
    left, centre, right, 'Type a title and a tagline (up to 6 words) · pick your controls · nothing here is marked');
    mountBot('think');
    var title = document.getElementById('klTitle');
    var tag = document.getElementById('klTagline');
    var pal = palette();

    function paint() {
      ch.title = B().cleanTitle(title.value);
      var words = B().taglineWords(tag.value);
      ch.tagline = B().cleanTagline(tag.value);
      var wl = document.getElementById('klWords');
      wl.textContent = Math.min(words, 6) + '/6 words' + (words > 6 ? ' · first 6 kept' : '');
      wl.classList.toggle('is-over', words > 6);
      document.getElementById('klSaveTitle').disabled = ch.title.length < 2;
      var sprites = heroSprites();
      sprites.actionLabel = B().ACTIONS[ch.action].label;
      document.getElementById('klConsole').innerHTML = ART().titleScreen(themeId(), pal, ch.title || 'Your game', ch.tagline, sprites);
      if (studio) {
        var code = B().headerCode({title: ch.title, tagline: ch.tagline, controls: ch.controls, action: ch.action});
        paintEditor(document.getElementById('klHeader'), B().edit(code, 0), {lang: 'js', gutter: true, caret: false});
      } else {
        document.getElementById('klStall').innerHTML = ART().stall(ch.title || 'YOUR GAME', {colour: pal[2]});
      }
    }
    title.addEventListener('input', paint);
    tag.addEventListener('input', paint);
    ctx.root.querySelectorAll('[data-controls]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        ch.controls = btn.getAttribute('data-controls');
        ctx.root.querySelectorAll('[data-controls]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        sfx('tap');
        paint();
      });
    });
    ctx.root.querySelectorAll('[data-action]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        ch.action = btn.getAttribute('data-action');
        ctx.root.querySelectorAll('[data-action]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        sfx('tap');
        paint();
      });
    });
    paint();
    if (!ctx.fast) {
      title.focus();
    }
    var saved = false;
    document.getElementById('klSaveTitle').addEventListener('click', function() {
      if (saved || ch.title.length < 2) {
        return;
      }
      saved = true;
      if (root.ThinkaCart) {
        ThinkaCart.patch('grade', r.grade);
        ThinkaCart.patch('title', ch.title);
        ThinkaCart.patch('tagline', ch.tagline);
        ThinkaCart.patch('controls', ch.controls);
        ThinkaCart.patch('action', ch.action);
        if (studio) {
          ThinkaCart.patch('header', B().headerCode(ch));
        }
      }
      stamp(ctx.root.querySelector('.kl-preview'), studio ? 'Header written' : 'Sign painted');
      pose('proud');
      ctx.advance();
    });
  }

  // ---------------------------------------------------------------------
  // Choice point 2 (both bands): the cast. Pick a preset, then make it
  // yours in the W2 sprite editor, in the cart's own palette.

  function toolButtons(tools) {
    var labels = {pencil: 'Pencil', fill: 'Fill', line: 'Line', mirror: 'Mirror', select: 'Select'};
    return tools.map(function(t) {
      return '<button type="button" class="pr-toolbtn' + (t === 'pencil' ? ' is-on' : '') + '" data-tool="' + t +
        '" data-critical>' + PX().tool(t) + '<span>' + labels[t] + '</span></button>';
    }).join('');
  }

  function swatches(pal) {
    return pal.map(function(hex, i) {
      return '<button type="button" class="pr-swatch' + (i === 0 ? ' is-on' : '') + '" data-colour="' + (i + 1) +
        '" style="--sw:' + hex + '" aria-label="Colour ' + (i + 1) + '" data-critical></button>';
    }).join('') + '<button type="button" class="pr-swatch pr-swatch--erase" data-colour="0" aria-label="Eraser" data-critical>' +
      PX().tool('eraser') + '</button>';
  }

  function castTools(grade) {
    if (senior(grade)) {
      return ['pencil', 'fill', 'line', 'mirror', 'select'];
    }
    return root.PrecisionBank ? PrecisionBank.forgeSpec(grade).tools : ['pencil', 'fill'];
  }

  function sameGrid(a, b) {
    return !!a && !!b && a.length === b.length && a.join('') === b.join('');
  }

  function setupCast(ctx) {
    var r = ensureRun(ctx);
    var studio = senior(r.grade);
    var flow = flowNames(r.grade);
    var at = flow.indexOf('Cast');
    live('Cast', at + 1, flow.length);
    var pal = palette();
    var theme = themeId();
    var presets = B().castFor(theme);
    var c = cart() || {};
    var slots = {
      enemy: {label: 'Rival', size: B().castSize(r.grade, 'enemy'), ids: presets.rivals},
      collectible: {label: 'Collectible', size: 8, ids: presets.items}
    };
    var data = {};
    Object.keys(slots).forEach(function(key) {
      var sl = slots[key];
      var saved = c.sprites && c.sprites[key];
      var from = saved && saved.from && saved.from.indexOf('preset:') === 0 ? saved.from.slice(7) : '';
      var grid = saved && saved.w === sl.size && root.ThinkaCart ? ThinkaCart.decodeSprite(saved.frames[0], sl.size, sl.size) : null;
      var pickId = from && sl.ids.indexOf(from) !== -1 ? from : (grid ? '' : sl.ids[0]);
      data[key] = {grid: grid || B().castSprite(pickId, sl.size), pick: pickId};
    });
    var current = 'enemy';
    var ed = null;
    var tools = castTools(r.grade);
    var ui = {tool: 'pencil', colour: 1, mirror: false};

    function presetCards(key) {
      var sl = slots[key];
      return sl.ids.map(function(id) {
        return '<button type="button" class="kl-preset' + (data[key].pick === id ? ' is-on' : '') + '" data-preset="' + id + '" data-critical>' +
          PX().sprite(B().castSprite(id, sl.size), sl.size, sl.size, pal, 'kl-preset-art') +
          '<span>' + esc(B().castLabel(id)) + '</span></button>';
      }).join('') + '<button type="button" class="kl-preset kl-preset--own' + (!data[key].pick ? ' is-on' : '') +
        '" data-preset="" data-critical><span class="kl-own-ico">+</span><span>Sketch my own</span></button>';
    }

    var left = '<div class="pr-card kl-castcard">' +
      '<p class="pr-kicker">Your game · choice 2</p><h2 class="pr-h">Cast your game</h2>' +
      '<div class="pr-tabs kl-slots">' + Object.keys(slots).map(function(key) {
        return '<button type="button" class="pr-tab' + (key === current ? ' is-on' : '') + '" data-slot="' + key + '" data-critical>' +
          esc(slots[key].label) + '<small>' + slots[key].size + '×' + slots[key].size + '</small></button>';
      }).join('') + '</div>' +
      '<p class="pr-kicker" id="klPresetKick">Pick a ' + esc(themeLabel(theme)) + ' rival</p>' +
      '<div class="kl-presets" id="klPresets">' + presetCards(current) + '</div>' +
      (studio ? '<div class="kl-codeline" id="klCastCode"></div>' : '') +
      botBlock('Pick one, then change a few pixels. It\'s yours.') + '</div>';
    var right = '<div class="pr-card pr-tools kl-casttools">' +
      '<p class="pr-kicker">Tools</p><div class="pr-toolgrid">' + toolButtons(tools) + '</div>' +
      '<p class="pr-kicker">Your palette</p><div class="pr-swatches">' + swatches(pal) + '</div>' +
      '<div class="pr-undo"><button type="button" class="pr-mini" data-act="undo">' + PX().tool('undo') + 'Undo</button>' +
      '<button type="button" class="pr-mini" data-act="redo">' + PX().tool('redo') + 'Redo</button></div>' +
      '<div class="kl-castline" id="klCastLine"></div>' +
      '<button type="button" class="pr-go" id="klSaveCast" data-critical>Save the cast</button></div>';
    shell(ctx, {title: studio ? 'Your Cart' : 'Stall Rush', pips: pipsAt(at, flow.length), pipNames: flow,
      stats: [{label: 'Score', id: 'klScore', value: run.score}]},
    left, '<div class="pr-card pr-board kl-castboard" data-critical><div class="pr-paper" id="klPaper"></div>' +
      '<p class="pr-small kl-castcap" id="klCastCap"></p></div>', right,
    'Pick a rival and a collectible · draw on them in your palette · Save when they feel like yours');
    mountBot('wave');

    function castLine() {
      var hero = heroSprites().filter(function(s) { return s.slot === 'hero'; })[0];
      var out = '';
      if (hero) {
        out += '<span class="kl-cl"><b>Hero</b>' + PX().sprite(hero.grid, hero.w, hero.h, pal, 'kl-cl-art') + '</span>';
      }
      out += '<span class="kl-cl"><b>Rival</b>' + PX().sprite(data.enemy.grid, slots.enemy.size, slots.enemy.size, pal, 'kl-cl-art') + '</span>' +
        '<span class="kl-cl"><b>Item</b>' + PX().sprite(data.collectible.grid, 8, 8, pal, 'kl-cl-art kl-cl-art--sm') + '</span>';
      document.getElementById('klCastLine').innerHTML = '<div class="kl-castbg">' + PX().themeScene(theme, pal, 'kl-castbg-art') + '</div>' + out;
      var code = document.getElementById('klCastCode');
      if (code) {
        var rn = data.enemy.pick ? B().castLabel(data.enemy.pick).toLowerCase() : 'my rival';
        var cn = data.collectible.pick ? B().castLabel(data.collectible.pick).toLowerCase() : 'my item';
        paintEditor(code, B().edit('const RIVAL = 2; // ' + rn + '\nconst ITEM = 3;  // ' + cn, 0), {lang: 'js', caret: false});
      }
      var cap = document.getElementById('klCastCap');
      cap.textContent = slots[current].label + ' · ' + (data[current].pick ? B().castLabel(data[current].pick) + ' preset' : 'your own sketch') +
        ' · ' + data[current].grid.filter(Boolean).length + ' pixels';
    }

    function load(key) {
      if (ed) {
        data[current].grid = ed.grid();
        ed.destroy();
      }
      current = key;
      var sl = slots[key];
      var paper = document.getElementById('klPaper');
      ed = root.ThinkaPrecision.editor(paper, {w: sl.size, h: sl.size, palette: pal, tools: tools, grid: data[key].grid, cell: 20,
        onChange: function(g) {
          data[current].grid = g;
          if (data[current].pick && !sameGrid(g, B().castSprite(data[current].pick, sl.size))) {
            data[current].edited = true;
          }
          castLine();
        }});
      var box = paper.getBoundingClientRect();
      var px = Math.floor(Math.min((box.width - 24) / sl.size, (box.height - 24) / sl.size));
      ed.setCell(Math.max(10, Math.min(sl.size <= 8 ? 40 : 30, px || 20)));
      ed.setTool(ui.tool);
      ed.setColour(ui.colour);
      ed.toggleMirror(ui.mirror);
      r.editor = ed;
      ctx.root.querySelectorAll('[data-slot]').forEach(function(b) {
        b.classList.toggle('is-on', b.getAttribute('data-slot') === key);
      });
      document.getElementById('klPresetKick').textContent = 'Pick a ' + themeLabel(theme) + ' ' + sl.label.toLowerCase();
      document.getElementById('klPresets').innerHTML = presetCards(key);
      bindPresets();
      castLine();
    }

    function bindPresets() {
      ctx.root.querySelectorAll('[data-preset]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var id = btn.getAttribute('data-preset');
          var sl = slots[current];
          data[current].pick = id;
          data[current].edited = false;
          var g = id ? B().castSprite(id, sl.size) : [];
          while (g.length < sl.size * sl.size) {
            g.push(0);
          }
          ed.setGrid(g, true);
          ctx.root.querySelectorAll('[data-preset]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
          sfx('tap');
          castLine();
        });
      });
    }

    ctx.onCleanup(function() {
      if (ed) {
        ed.destroy();
      }
    });
    bindTools(ctx.root, function() { return ed; }, ui);
    ctx.root.querySelectorAll('[data-slot]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        load(btn.getAttribute('data-slot'));
      });
    });
    load('enemy');
    var saved = false;
    document.getElementById('klSaveCast').addEventListener('click', function() {
      if (saved) {
        return;
      }
      data[current].grid = ed.grid();
      var ok = true;
      Object.keys(slots).forEach(function(key) {
        if (!data[key].grid.filter(Boolean).length) {
          ok = false;
        }
      });
      if (!ok) {
        quip('Both need at least one pixel.');
        pose('think');
        return;
      }
      saved = true;
      var names = {};
      Object.keys(slots).forEach(function(key) {
        var d = data[key];
        var sl = slots[key];
        var preset = d.pick && sameGrid(d.grid, B().castSprite(d.pick, sl.size));
        var from = preset ? 'preset:' + d.pick : 'own';
        names[key] = d.pick ? B().castLabel(d.pick).toLowerCase() : (key === 'enemy' ? 'rival' : 'collectible');
        if (root.ThinkaCart) {
          ThinkaCart.setSprite(key, {w: sl.size, h: sl.size, frames: [ThinkaCart.encodeSprite(d.grid, sl.size, sl.size)], from: from,
            name: names[key]});
        }
      });
      if (root.ThinkaCart) {
        ThinkaCart.patch('cast', {rival: names.enemy, collectible: names.collectible, theme: theme});
      }
      r.choices.cast = names;
      stamp(ctx.root.querySelector('.kl-castboard'), 'Cast saved');
      pose('proud');
      root.setTimeout(function() {
        if (studio && r.grade >= 8 && !r.overtime) {
          ctx.advance();
          return;
        }
        finishLesson(ctx);
      }, wait(ctx, 500));
    });
  }

  function themeLabel(id) {
    var t = root.ThinkaCart && ThinkaCart.THEMES[id];
    return t ? t.label : 'your world';
  }

  /** Tool, colour and undo buttons bound once; getEd() is the live editor. */
  function bindTools(scope, getEd, ui) {
    scope.querySelectorAll('[data-tool]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var ed = getEd();
        var t = btn.getAttribute('data-tool');
        if (!ed) {
          return;
        }
        if (t === 'mirror') {
          ui.mirror = ed.toggleMirror();
          btn.classList.toggle('is-on', ui.mirror);
          return;
        }
        ed.setTool(t);
        ui.tool = t;
        scope.querySelectorAll('[data-tool]').forEach(function(b) {
          if (b.getAttribute('data-tool') !== 'mirror') {
            b.classList.toggle('is-on', b === btn);
          }
        });
      });
    });
    scope.querySelectorAll('[data-colour]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        ui.colour = Number(btn.getAttribute('data-colour'));
        if (getEd()) {
          getEd().setColour(ui.colour);
        }
        scope.querySelectorAll('[data-colour]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
      });
    });
    scope.querySelectorAll('[data-act="undo"]').forEach(function(btn) {
      btn.addEventListener('click', function() { if (getEd()) { getEd().undo(); } });
    });
    scope.querySelectorAll('[data-act="redo"]').forEach(function(btn) {
      btn.addEventListener('click', function() { if (getEd()) { getEd().redo(); } });
    });
  }

  function flowNames(grade) {
    if (!senior(grade)) {
      return ['Customers', 'Name', 'Cast'];
    }
    return grade >= 8 ? ['Golf', 'Name', 'Cast', 'Doc Lab'] : ['Golf', 'Name', 'Cast'];
  }

  // ---------------------------------------------------------------------
  // Studio Crew explore: Text Navigation on Signal OS.

  var DRILLS = [
    {id: 'jump', label: 'Ctrl+→ word jumps', keys: ['Ctrl+ArrowRight', 'Ctrl+ArrowLeft'], text: 'let rival = jackal;', caret: 0,
      task: 'Hop word by word until the cursor sits before jackal.', why: 'Ctrl+← and Ctrl+→ jump a whole word. Arrows crawl one letter.',
      done: function(st) { return st.caret === 12 && !B().selection(st); }},
    {id: 'ends', label: 'Home and End', keys: ['End', 'Home'], text: 'x += speed', caret: 3,
      task: 'End, type ; then Home, type // and a space.', goal: '// x += speed;',
      why: 'Home and End jump to the start and end of the line.'},
    {id: 'select', label: 'Ctrl+Shift+← select', keys: ['Ctrl+Shift+ArrowLeft'], text: 'let rival = crow;', caret: 16,
      task: 'Select crow with Ctrl+Shift+←, then type jackal.', goal: 'let rival = jackal;',
      why: 'Add Shift to any jump and it selects instead of moving.'},
    {id: 'tail', label: 'Shift+End, Delete', keys: ['Shift+End', 'Delete'], text: 'move(hero); // TODO tidy', caret: 11,
      task: 'Select to the end of the line and delete the comment.', goal: 'move(hero);',
      why: 'Shift+End selects everything to the right of the cursor.'},
    {id: 'lines', label: 'Move a line', keys: ['Shift+ArrowDown', 'Ctrl+X', 'ArrowUp', 'Ctrl+V'],
      text: 'cls(0);\nspr(hero, x, y);\nmap(0, 0);\nflip();', caret: 25,
      task: 'Draw the map first: move line 3 above line 2.', goal: 'cls(0);\nmap(0, 0);\nspr(hero, x, y);\nflip();',
      why: 'Shift+↓ selects a whole line. Cut it, go up, paste.'},
    {id: 'undo', label: 'Ctrl+Z, Ctrl+Y', keys: ['Ctrl+Z', 'Ctrl+Y'], text: 'let lives = 3;\nlet coins = 0;', caret: 29,
      task: 'Thinka Bot deleted a line. Get it back.', goal: 'let lives = 3;\nlet coins = 0;',
      why: 'Ctrl+Z undoes. Ctrl+Y puts it back again.'}
  ];

  function drillRail(active) {
    return '<div class="pr-card kl-moves-card">' +
      '<p class="pr-kicker">Text Navigation</p><h2 class="pr-h">Move like an editor</h2>' +
      '<ol class="kl-moves">' + DRILLS.map(function(d, i) {
        return '<li class="kl-move' + (i < active ? ' is-done' : (i === active ? ' is-now' : '')) + '">' +
          '<span class="kl-num">' + (i + 1) + '</span><span>' + esc(d.label) + '</span>' +
          (i < active ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('') + '</ol>' + botBlock(active === 0 ? 'Mouse parked. Code is faster from the keys.' : 'Clean. Next one.') + '</div>';
  }

  /** A Signal OS desk with one code window; returns {desk, win, view}. */
  function codeDesk(title, opts) {
    var o = opts || {};
    var desk = ThinkaOS.desktop(document.getElementById('klDesk'), {wallpaper: ART().osWallpaper(), clock: '16:20'});
    var areaW = desk.area.clientWidth || 760;
    var areaH = desk.area.clientHeight || 480;
    var win = desk.open({id: 'code', title: title, icon: o.icon || 'Code', x: 14, y: 12, w: areaW - 28,
      h: Math.min(areaH - 24, o.h || areaH - 24), closable: false});
    win.body.innerHTML = (o.target ? '<div class="kl-target"><div class="kl-target-head"><b>Target</b><span id="klMatch"></span></div>' +
      '<div class="kl-code-view kl-code-view--ro" id="klTarget"></div></div>' : '') +
      '<div class="kl-mine"><div class="kl-target-head"><b>' + esc(o.mineLabel || 'Your code') + '</b><span id="klStrokes"></span></div>' +
      '<div class="kl-code-view" id="klView" data-critical tabindex="-1"></div></div>';
    desk.setKeyboardOnly(true);
    return {desk: desk, win: win, view: document.getElementById('klView')};
  }

  function setupDrill(ctx, index) {
    ensureRun(ctx);
    var d = DRILLS[index];
    var st = B().edit(d.text, d.caret);
    var done = false;
    var right = '<div class="pr-card kl-how">' +
      '<p class="pr-kicker">Drill ' + (index + 1) + ' of ' + DRILLS.length + '</p>' +
      '<div class="kl-how-keys">' + d.keys.map(capsFor).join('') + '</div>' +
      '<p class="pr-task" data-critical id="klTask">' + esc(d.task) + '</p>' +
      '<p class="pr-small">' + esc(d.why) + '</p>' +
      '<p class="pr-oops" id="klOops" role="status"></p></div>';
    shell(ctx, {title: 'Text Navigation', pips: DRILLS.map(function(x, i) {
      return i < index ? 'done' : (i === index ? 'now' : '');
    }), pipNames: DRILLS.map(function(x) { return x.label; }), stats: [{label: 'Score', id: 'klScore', value: run.score}]},
    drillRail(index), '<div class="kl-desk" id="klDesk" data-critical></div>', right,
    'Keyboard only · Ctrl+←/→ · Shift to select · Home/End · Ctrl+X/C/V/Z/Y');
    mountBot(index === 0 ? 'wave' : 'point');
    var cd = codeDesk('drill.js · Signal Code', {mineLabel: 'drill.js'});
    var lang = 'js';
    function paint() {
      paintEditor(cd.view, st, {lang: lang, gutter: true});
    }
    paint();
    cd.desk.on('parked', function() {
      quip('Mouse is parked. Keys only here.');
    });
    var wiped = d.id !== 'undo';
    if (d.id === 'undo') {
      root.setTimeout(function() {
        if (!document.body.contains(cd.view)) {
          return;
        }
        B().apply(st, 'Shift+Home');
        B().apply(st, 'Shift+ArrowLeft');
        B().apply(st, 'Backspace');
        wiped = true;
        paint();
        pose('bump');
        quip('Whoops. That line had the coins.');
      }, wait(ctx, 600));
    }
    capture(ctx, function(stroke) {
      if (done) {
        return true;
      }
      if (!B().apply(st, stroke)) {
        return false;
      }
      sfx('tap');
      paint();
      var ok = wiped && (d.done ? d.done(st) : st.text === d.goal);
      if (ok) {
        done = true;
        run.score += 100;
        paintScore(ctx);
        stamp(ctx.root.querySelector('.kl-desk'), d.label + ' ✓');
        pose('cheer');
        if (index >= DRILLS.length - 1) {
          root.setTimeout(function() { ctx.finish(); }, wait(ctx, 400));
        } else {
          ctx.advance();
        }
      }
      return true;
    });
  }

  function setupDrillJump(ctx) { setupDrill(ctx, 0); }
  function setupDrillEnds(ctx) { setupDrill(ctx, 1); }
  function setupDrillSelect(ctx) { setupDrill(ctx, 2); }
  function setupDrillTail(ctx) { setupDrill(ctx, 3); }
  function setupDrillLines(ctx) { setupDrill(ctx, 4); }
  function setupDrillUndo(ctx) { setupDrill(ctx, 5); }

  // ---------------------------------------------------------------------
  // Studio Crew exercise: Edit Golf.

  function golfState(r) {
    if (!r.golf) {
      r.golf = {
        holes: B().golfHoles(r.grade, r.seed + (r.overtime ? 1000 : 0), r.overtime),
        index: 0,
        results: [],
        wrong: 0,
        hints: 0,
        started: Date.now(),
        best: readJson('thinkaBest_golf')
      };
    }
    return r.golf;
  }

  function scorecard(g) {
    var tot = B().golfTotals(g.results);
    return '<div class="pr-card kl-scorecard">' +
      '<div class="kl-sc-head">' + ART().flag() + '<div><p class="pr-kicker">Scorecard</p>' +
        '<b class="kl-sc-total">' + (g.results.length ? (tot.toPar > 0 ? '+' : (tot.toPar < 0 ? '−' : '')) + Math.abs(tot.toPar) : 'E') +
        '</b><small> to par</small></div></div>' +
      '<table class="kl-sc"><thead><tr><th>Hole</th><th>Par</th><th>Strokes</th><th></th></tr></thead><tbody>' +
      g.holes.map(function(h, i) {
        var res = g.results[i];
        var cls = i < g.index ? 'is-done' : (i === g.index ? 'is-now' : '');
        return '<tr class="' + cls + '"><td>' + (i + 1) + '</td><td>' + h.par + '</td><td>' + (res ? res.strokes : (i === g.index ? '<span id="klLive">0</span>' : '·')) +
          '</td><td>' + (res ? '<span class="kl-res kl-res--' + res.name.replace(' ', '-') + '">' + esc(res.name) + '</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      (g.best && g.best.score ? '<p class="pr-small">Personal best · ' + g.best.score + ' pts' +
        (g.best.bestToPar != null ? ' · ' + (g.best.bestToPar > 0 ? '+' : '') + g.best.bestToPar : '') + '</p>' : '') +
      '</div>';
  }

  function setupGolf(ctx) {
    var r = ensureRun(ctx);
    var g = golfState(r);
    var flow = flowNames(r.grade);

    function show() {
      var h = g.holes[g.index];
      if (!h) {
        finishGolf(ctx);
        return;
      }
      var st = B().edit(h.before, h.caret);
      var strokes = 0;
      var missesHere = 0;
      var hinted = false;
      var sunk = false;
      live('Hole ' + (g.index + 1) + '/' + g.holes.length, g.index + 1, g.holes.length);
      var left = '<div class="pr-card kl-holecard">' +
        '<p class="pr-kicker">Hole ' + (g.index + 1) + ' of ' + g.holes.length + ' · ' + (h.lang === 'js' ? 'code' : 'plain text') +
          ' · adds ' + esc(h.introduces) + '</p>' +
        '<h2 class="pr-h">' + esc(h.title) + '</h2>' +
        '<div class="kl-par"><div><small>Par</small><b id="klPar">' + h.par + '</b></div>' +
          '<div><small>Strokes</small><b id="klStrokeNum">0</b></div>' +
          '<div class="kl-par-bar"><i id="klStrokeBar"></i></div></div>' +
        '<p class="pr-small">Every key press is a stroke. Par is the target. Shift and Ctrl alone are free. Match it, then putt.</p>' +
        '<button type="button" class="pr-hintbtn kl-hintbtn" id="klFirst" data-critical>Show the first stroke · hint</button>' +
        '<div class="kl-firststroke" id="klFirstKeys" hidden></div>' +
        '<p class="pr-oops" id="klOops" role="status"></p>' +
        botBlock(g.index === 0 ? 'Fewest strokes wins. Think before you type.' : (h.tier === 'multi' ? 'Lines move with Shift+↓.' : 'Word jumps save strokes.')) +
        '</div>';
      var right = scorecard(g);
      var putt = '<div class="kl-putt"><button type="button" class="pr-go" id="klPutt" data-critical>Putt · Ctrl+S</button>' +
        '<button type="button" class="pr-mini kl-reset" id="klReset">Reset · Esc</button></div>';
      shell(ctx, {title: r.overtime ? 'Edit Golf · Back nine' : 'Edit Golf', pips: pipsAt(g.index, g.holes.length),
        pipNames: g.holes.map(function(x, i) { return 'Hole ' + (i + 1); }),
        stats: [{label: 'Wrong', id: 'klWrong', value: String(g.wrong)}, {label: 'Score', id: 'klScore', value: run.score}]},
      left, '<div class="kl-desk" id="klDesk" data-critical></div>', '<div class="kl-rightstack">' + right + putt + '</div>',
      'Mouse parked · Ctrl+←/→ jump · Shift selects · Home/End · Ctrl+X/C/V/Z/Y · Ctrl+S putts · Esc resets');
      mountBot(g.index === 0 ? 'point' : 'think');
      var cd = codeDesk('hole' + (g.index + 1) + (h.lang === 'js' ? '.js' : '.txt') + ' · Edit Golf',
          {target: true, mineLabel: 'Yours', icon: h.lang === 'js' ? 'Code' : 'Text'});
      var target = document.getElementById('klTarget');
      cd.desk.on('parked', function() {
        quip('Mouse is parked. Every stroke is a key.');
      });

      function paint() {
        var marks = diffLines(st.text, h.after);
        paintEditor(target, B().edit(h.after, 0), {lang: h.lang, gutter: true, caret: false, marks: diffLines(h.after, st.text)});
        paintEditor(cd.view, st, {lang: h.lang, gutter: true, marks: marks});
        var match = st.text === h.after;
        var m = document.getElementById('klMatch');
        m.textContent = match ? 'Matches · putt it' : Object.keys(marks).length + (Object.keys(marks).length === 1 ? ' line differs' : ' lines differ');
        m.className = match ? 'is-match' : '';
        document.getElementById('klPutt').classList.toggle('is-ready', match);
        document.getElementById('klStrokeNum').textContent = String(strokes);
        var live2 = document.getElementById('klLive');
        if (live2) {
          live2.textContent = String(strokes);
        }
        var bar = document.getElementById('klStrokeBar');
        bar.style.width = Math.min(100, strokes / h.par * 100) + '%';
        bar.parentNode.classList.toggle('is-over', strokes > h.par);
        document.getElementById('klStrokes').textContent = strokes + (strokes === 1 ? ' stroke' : ' strokes');
      }
      paint();

      function doPutt() {
        if (sunk) {
          return;
        }
        if (st.text !== h.after) {
          missesHere++;
          g.wrong++;
          document.getElementById('klWrong').textContent = String(g.wrong);
          var diff = Object.keys(diffLines(st.text, h.after)).length;
          oops(ctx, 'Not in yet: ' + diff + (diff === 1 ? ' line differs' : ' lines differ') + ' (purple).');
          return;
        }
        sunk = true;
        var res = B().golfResult(strokes, h.par);
        var pts = B().holePoints(strokes, h.par);
        run.score += pts;
        g.results.push({kind: h.kind, strokes: strokes, par: h.par, ref: h.ref, name: res.name, delta: res.delta,
          misses: missesHere, hint: hinted, pts: pts});
        ctx.recordAttempt(true, {});
        paintScore(ctx);
        pose(res.delta < 0 ? 'proud' : 'cheer');
        var el = stamp(ctx.root.querySelector('.kl-desk'), res.label + ' · ' + strokes + ' strokes · +' + pts);
        el.insertAdjacentHTML('afterbegin', ART().badge(res.name));
        g.index++;
        root.setTimeout(show, wait(ctx, 700));
      }

      document.getElementById('klPutt').addEventListener('click', doPutt);
      document.getElementById('klReset').addEventListener('click', function() {
        st = B().edit(h.before, h.caret);
        paint();
      });
      document.getElementById('klFirst').addEventListener('click', function() {
        var box = document.getElementById('klFirstKeys');
        if (!hinted) {
          hinted = true;
          g.hints++;
          run.hints++;
          ctx.useHint();
          pose('hint');
        }
        box.hidden = false;
        box.innerHTML = '<small>From the start, an expert presses</small>' + capsFor(h.solution[0]) +
          (h.solution[1] ? '<i>then</i>' + capsFor(h.solution[1]) : '');
      });

      capture(ctx, function(stroke) {
        if (sunk) {
          return true;
        }
        if (stroke === 'Ctrl+S') {
          doPutt();
          return true;
        }
        if (stroke === 'Escape') {
          st = B().edit(h.before, h.caret);
          quip('Reset. Strokes still count.');
          paint();
          return true;
        }
        if (!B().apply(st, stroke)) {
          return false;
        }
        strokes++;
        clearOops();
        paint();
        return true;
      });
    }
    show();
    void flow;
  }

  function finishGolf(ctx) {
    var r = ensureRun(ctx);
    var g = golfState(r);
    var tot = B().golfTotals(g.results);
    var best = g.best || {};
    var golfPts = g.results.reduce(function(a, x) { return a + x.pts; }, 0);
    writeJson('thinkaBest_golf', {
      score: Math.max(Number(best.score) || 0, golfPts),
      bestToPar: best.bestToPar != null && best.bestToPar < tot.toPar ? best.bestToPar : tot.toPar,
      bestStrokes: best.bestStrokes ? Math.min(best.bestStrokes, tot.strokes) : tot.strokes,
      underPar: Math.max(Number(best.underPar) || 0, tot.underPar),
      holes: g.results.map(function(x) { return x.strokes; }),
      pars: g.holes.map(function(x) { return x.par; }),
      grade: r.grade,
      at: nowSec()
    });
    if (root.ThinkaMetrics && ThinkaMetrics.saveRun) {
      ThinkaMetrics.saveRun('golf', [nowSec(), golfPts, starsOf(g.wrong, g.hints), g.wrong, g.hints, r.seed, tot.toPar]);
    }
    g.totals = tot;
    g.points = golfPts;
    if (r.overtime) {
      if (root.ThinkaBonus && ThinkaBonus.recordRound) {
        ThinkaBonus.recordRound('t1w3', true);
      }
      offerMore(r);
      return;
    }
    ctx.advance();
  }

  // ---------------------------------------------------------------------
  // CAT Desk (Grades 8–9): Doc Lab. Styles, not manual formatting.

  function blockHtml(b) {
    var inner = (b.runs || [{text: b.text}]).map(function(run2) {
      var t = esc(run2.text);
      if (run2.big) {
        t = '<span style="font-size:26px">' + t + '</span>';
      }
      if (run2.b) {
        t = '<b>' + t + '</b>';
      }
      return t;
    }).join('');
    return '<p>' + inner + '</p>';
  }

  /** Read the contenteditable page into the bank's block model. */
  function parseDoc(page) {
    var out = [];
    function runsOf(el) {
      var runs = [];
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
      var node;
      while ((node = walker.nextNode())) {
        var f = {text: node.nodeValue, b: false, i: false, u: false, big: false};
        var p = node.parentNode;
        while (p && p !== el) {
          var tag = p.tagName;
          if (tag === 'B' || tag === 'STRONG') { f.b = true; }
          if (tag === 'I' || tag === 'EM') { f.i = true; }
          if (tag === 'U') { f.u = true; }
          if (p.style) {
            if (/bold|[6-9]00/.test(p.style.fontWeight)) { f.b = true; }
            if (p.style.fontStyle === 'italic') { f.i = true; }
            if (/underline/.test(p.style.textDecoration || p.style.textDecorationLine || '')) { f.u = true; }
            if (parseFloat(p.style.fontSize) >= 20) { f.big = true; }
          }
          p = p.parentNode;
        }
        runs.push(f);
      }
      return runs;
    }
    function alignOf(el) {
      var a = (root.getComputedStyle ? getComputedStyle(el).textAlign : el.style.textAlign) || 'left';
      return /center/.test(a) ? 'center' : (/right|end/.test(a) ? 'right' : 'left');
    }
    Array.prototype.forEach.call(page.children, function(el) {
      var tag = el.tagName;
      if (tag === 'HR') {
        out.push({type: 'break', align: 'left', text: '', runs: []});
        return;
      }
      var listEl = (tag === 'UL' || tag === 'OL') ? el : el.querySelector(':scope > ul, :scope > ol');
      if (listEl) {
        var ltag = listEl.tagName.toLowerCase();
        Array.prototype.forEach.call(listEl.querySelectorAll('li'), function(li) {
          out.push({type: 'li', list: ltag, align: alignOf(li), text: li.textContent, runs: runsOf(li)});
        });
        return;
      }
      var type = tag === 'H1' ? 'h1' : (tag === 'H2' ? 'h2' : 'p');
      if (!el.textContent.trim() && !el.querySelector('hr')) {
        return;
      }
      out.push({type: type, align: alignOf(el), text: el.textContent, runs: runsOf(el)});
    });
    return out;
  }

  function setupDocLab(ctx) {
    var r = ensureRun(ctx);
    var flow = flowNames(r.grade);
    var at = flow.indexOf('Doc Lab');
    live('Doc Lab', at + 1, flow.length);
    var c = cart() || {};
    var castNames = r.choices.cast || (c.cast || {});
    var spec = B().docSpec(r.grade, {title: c.title || r.choices.title, tagline: c.tagline || r.choices.tagline,
      rival: castNames.rival || castNames.enemy, collectible: castNames.collectible, controls: c.controls, action: c.action});
    var proj = (c.project && c.project.path) || ('/Studio/' + (B().slug(spec.title) || 'my-game'));
    var doc = r.doc = {spec: spec, wrong: 0, hints: 0, saved: false, started: Date.now()};
    var left = '<div class="pr-card kl-doccard">' +
      '<p class="pr-kicker">CAT Desk · Word processing</p><h2 class="pr-h">Format the game brief</h2>' +
      '<div class="kl-docsplit"><div class="kl-thumb" data-critical><small>Target</small>' + ART().docThumb(spec) + '</div>' +
      '<ol class="kl-checks" id="klChecks"></ol></div>' +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="klShowMe" data-critical>Show me the next step · hint</button>' +
      '<p class="pr-oops" id="klOops" role="status"></p>' +
      botBlock('Styles, not big bold text. Headings are a style.') + '</div>';
    var right = '<div class="pr-card kl-docside">' +
      '<p class="pr-kicker">The rule</p>' +
      '<div class="kl-rule"><b>Styles, not manual formatting.</b> A heading uses the <i>Heading</i> style so the contents page, ' +
        'the outline and a screen reader all know it is a heading.</div>' +
      '<div class="kl-meters kl-meters--doc"><div class="kl-meter"><small>Words</small><b id="klWords2">0</b></div>' +
        '<div class="kl-meter"><small>Pages</small><b id="klPages">1</b></div>' +
        '<div class="kl-meter"><small>Checks</small><b id="klPassed">0/' + spec.checks.length + '</b></div></div>' +
      '<p class="pr-small">Saves to <code>' + esc(proj) + '/docs/' + spec.file + '</code></p>' +
      '<button type="button" class="pr-go" id="klSaveDoc" data-critical>Save · Ctrl+S</button></div>';
    shell(ctx, {title: 'Doc Lab', cat: true, pips: pipsAt(at, flow.length), pipNames: flow,
      stats: [{label: 'Score', id: 'klScore', value: run.score}]},
    left, '<div class="kl-desk" id="klDesk" data-critical></div>', right,
    'Click in a line, pick a style · select words for B / I / U · Ctrl+F finds and replaces · Ctrl+S saves');
    mountBot('think');
    var desk = ThinkaOS.desktop(document.getElementById('klDesk'), {wallpaper: ART().osWallpaper(), clock: '16:35'});
    var areaW = desk.area.clientWidth || 760;
    var areaH = desk.area.clientHeight || 480;
    var win = desk.open({id: 'doc', title: spec.file + ' · Doc Lab', icon: 'Document', x: 10, y: 8, w: areaW - 20, h: areaH - 16,
      closable: false});
    var tb = function(cmd, label, icon, extra) {
      return '<button type="button" class="kl-tb' + (extra || '') + '" data-cmd="' + cmd + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' +
        (icon || esc(label)) + '</button>';
    };
    win.body.innerHTML = '<div class="kl-doc">' +
      '<div class="kl-ribbon">' +
        '<div class="kl-styles">' + tb('h1', 'Heading 1', '<b class="kl-sty kl-sty--h1">Heading 1</b>') +
          tb('h2', 'Heading 2', '<b class="kl-sty kl-sty--h2">Heading 2</b>') + tb('p', 'Normal', '<b class="kl-sty">Normal</b>') + '</div>' +
        '<span class="kl-sep"></span>' +
        tb('bold', 'Bold', '<b>B</b>', ' kl-tb--b') + tb('italic', 'Italic', '<i>I</i>', ' kl-tb--i') + tb('underline', 'Underline', '<u>U</u>', ' kl-tb--u') +
        '<span class="kl-sep"></span>' +
        tb('insertUnorderedList', 'Bulleted list', ART().docIcon('bullets')) + tb('insertOrderedList', 'Numbered list', ART().docIcon('numbers')) +
        '<span class="kl-sep"></span>' +
        tb('justifyLeft', 'Left', ART().docIcon('left')) + tb('justifyCenter', 'Centre', ART().docIcon('center')) +
        tb('justifyRight', 'Right', ART().docIcon('right')) +
        '<span class="kl-sep"></span>' +
        tb('find', 'Find & replace', ART().docIcon('find')) +
        (spec.grade >= 9 ? tb('pagebreak', 'Page break', ART().docIcon('pagebreak')) : '') +
        tb('save', 'Save', ART().docIcon('save')) +
      '</div>' +
      '<div class="kl-findbar" id="klFindBar" hidden><label>Find <input id="klFind" type="text" spellcheck="false"></label>' +
        '<label>Replace with <input id="klReplace" type="text" spellcheck="false"></label>' +
        '<button type="button" class="kl-tb kl-tb--text" id="klReplaceAll">Replace all</button><span id="klFindCount"></span></div>' +
      '<div class="kl-pagewrap"><div class="kl-page" id="klPage" contenteditable="true" spellcheck="false" role="textbox" aria-multiline="true">' +
        spec.blocks.map(blockHtml).join('') + '</div></div>' +
      '<div class="kl-docstatus" id="klDocStatus"></div></div>';
    var page = document.getElementById('klPage');
    try {
      document.execCommand('styleWithCSS', false, false);
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch (err) {}

    function results() {
      return B().docCheck(parseDoc(page), spec);
    }

    function paintChecks(res) {
      var list = res || results();
      var passed = list.filter(function(x) { return x.ok; }).length;
      document.getElementById('klChecks').innerHTML = list.map(function(x) {
        return '<li class="' + (x.ok ? 'is-ok' : (x.flag ? 'is-flag' : '')) + '" data-check="' + x.id + '"><i>' + (x.ok ? '✓' : '') + '</i>' +
          esc(x.label) + '</li>';
      }).join('');
      document.getElementById('klPassed').textContent = passed + '/' + list.length;
      var blocks = parseDoc(page);
      var words = B().wordCount(blocks);
      document.getElementById('klWords2').textContent = String(words);
      var pages = 1 + blocks.filter(function(b) { return b.type === 'break'; }).length;
      document.getElementById('klPages').textContent = String(pages);
      document.getElementById('klDocStatus').textContent = 'Page 1 of ' + pages + ' · ' + words + ' words · English (South Africa)' +
        (doc.saved ? ' · saved' : '');
      return list;
    }

    function blockAtCaret() {
      var sel = root.getSelection();
      if (!sel || !sel.rangeCount || !page.contains(sel.anchorNode)) {
        return null;
      }
      var n = sel.anchorNode;
      while (n && n.parentNode !== page) {
        n = n.parentNode;
      }
      return n;
    }

    function ensureCaret() {
      if (!blockAtCaret()) {
        page.focus();
        var range = document.createRange();
        range.setStart(page.firstChild || page, 0);
        range.collapse(true);
        var sel = root.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }

    function command(cmd) {
      if (cmd === 'find') {
        toggleFind(true);
        return;
      }
      if (cmd === 'save') {
        save();
        return;
      }
      ensureCaret();
      if (cmd === 'h1' || cmd === 'h2' || cmd === 'p') {
        document.execCommand('formatBlock', false, cmd === 'p' ? 'p' : cmd);
      } else if (cmd === 'pagebreak') {
        var blk = blockAtCaret();
        if (blk && blk.tagName !== 'HR') {
          var hr = document.createElement('hr');
          hr.className = 'kl-pb';
          hr.setAttribute('contenteditable', 'false');
          page.insertBefore(hr, blk);
        }
      } else {
        document.execCommand(cmd, false, null);
      }
      sfx('tap');
      paintChecks();
    }

    ctx.root.querySelectorAll('.kl-ribbon [data-cmd]').forEach(function(btn) {
      btn.addEventListener('mousedown', function(event) {
        event.preventDefault();
      });
      btn.addEventListener('click', function() {
        command(btn.getAttribute('data-cmd'));
      });
    });

    var findBar = document.getElementById('klFindBar');
    var findIn = document.getElementById('klFind');
    var repIn = document.getElementById('klReplace');
    function toggleFind(on) {
      findBar.hidden = !on;
      if (on) {
        if (!findIn.value) {
          findIn.value = '';
        }
        findIn.focus();
        countFind();
      }
    }
    function textNodes() {
      var list = [];
      var walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, null);
      var node;
      while ((node = walker.nextNode())) {
        list.push(node);
      }
      return list;
    }
    function countFind() {
      var q = findIn.value;
      var count = 0;
      if (q) {
        textNodes().forEach(function(node) {
          count += node.nodeValue.split(q).length - 1;
        });
      }
      document.getElementById('klFindCount').textContent = q ? count + (count === 1 ? ' match' : ' matches') : '';
      return count;
    }
    findIn.addEventListener('input', countFind);
    document.getElementById('klReplaceAll').addEventListener('click', function() {
      var q = findIn.value;
      if (!q) {
        return;
      }
      var n = 0;
      textNodes().forEach(function(node) {
        var parts = node.nodeValue.split(q);
        if (parts.length > 1) {
          n += parts.length - 1;
          node.nodeValue = parts.join(repIn.value);
        }
      });
      document.getElementById('klFindCount').textContent = n + ' replaced';
      sfx(n ? 'snap' : 'tap');
      paintChecks();
    });
    page.addEventListener('input', function() {
      paintChecks();
    });
    page.addEventListener('keyup', function() {
      paintChecks();
    });

    document.getElementById('klShowMe').addEventListener('click', function() {
      var list = results();
      var next = list.filter(function(x) { return !x.ok; })[0];
      if (!next) {
        quip('All ticked. Press Ctrl+S.');
        return;
      }
      doc.hints++;
      run.hints++;
      ctx.useHint();
      pose('hint');
      quip(next.note);
      var btn = ctx.root.querySelector('.kl-ribbon [data-cmd="' + toolCmd(next.tool) + '"]');
      if (btn) {
        btn.classList.remove('is-flash');
        void btn.offsetWidth;
        btn.classList.add('is-flash');
      }
    });

    function save() {
      if (doc.saved) {
        return;
      }
      var list = paintChecks();
      var bad = list.filter(function(x) { return !x.ok; });
      if (bad.length) {
        doc.wrong++;
        list.forEach(function(x) {
          var li = ctx.root.querySelector('[data-check="' + x.id + '"]');
          if (li && !x.ok) {
            li.classList.add('is-flag');
          }
        });
        oops(ctx, 'Saved a draft. ' + bad.length + ' style ' + (bad.length === 1 ? 'check is' : 'checks are') + ' purple: ' + bad[0].note);
        return;
      }
      doc.saved = true;
      var blocks = parseDoc(page);
      var words = B().wordCount(blocks);
      var stars = starsOf(doc.wrong, doc.hints);
      var cat = readJson('thinkaCat_t1');
      cat.docs = Math.max(Number(cat.docs) || 0, stars);
      writeJson('thinkaCat_t1', cat);
      if (root.ThinkaCart) {
        ThinkaCart.patch('docs', {brief: {path: proj + '/docs/' + spec.file, words: words, savedAt: nowSec(),
          blocks: B().briefForCart(blocks)}});
      }
      doc.result = {checks: list.length, words: words, stars: stars};
      run.score += 150 + Math.max(0, 3 - doc.wrong) * 25;
      paintScore(ctx);
      ctx.recordAttempt(true, {});
      paintChecks(list);
      stamp(ctx.root.querySelector('.kl-desk'), spec.file + ' saved · ' + words + ' words');
      pose('proud');
      root.setTimeout(function() { finishLesson(ctx); }, wait(ctx, 600));
    }

    var unbind = ThinkaOS.bindKeys(document, {
      'Ctrl+S': function() { save(); },
      'Ctrl+F': function() { toggleFind(true); },
      'Ctrl+B': function() { command('bold'); },
      'Ctrl+I': function() { command('italic'); },
      'Ctrl+U': function() { command('underline'); },
      'Escape': function() { toggleFind(false); page.focus(); }
    }, {always: ['Ctrl+S', 'Ctrl+F', 'Ctrl+B', 'Ctrl+I', 'Ctrl+U', 'Escape']});
    ctx.onCleanup(unbind);
    paintChecks();
  }

  function toolCmd(tool) {
    return {'Find & replace': 'find', 'Heading 1': 'h1', 'Heading 2': 'h2', Centre: 'justifyCenter', Italic: 'italic',
      Bold: 'bold', Underline: 'underline', 'Numbered list': 'insertOrderedList', 'Bulleted list': 'insertUnorderedList',
      'Page break': 'pagebreak'}[tool] || 'save';
  }

  // ---------------------------------------------------------------------
  // Finish: one exercise metric over the required set.

  function finishLesson(ctx) {
    var r = ensureRun(ctx);
    var c = cart() || {};
    if (root.ThinkaCart) {
      ThinkaCart.version('w3-cast', 3);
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
    var choices = {title: c.title || '', tagline: c.tagline || '', controls: c.controls || '', action: c.action || '',
      cast: c.cast || null};
    var payload;
    if (!senior(r.grade)) {
      var s = stallState(r);
      payload = Object.assign(base, {
        attempts: s.served + s.lost + (s.queue.length - s.orders.length),
        game: 'stall',
        level: 'customers',
        meta: Object.assign({
          customers: s.orders.length,
          served: s.served,
          lost: s.lost,
          score: run.score,
          stallScore: s.final ? s.final.score : 0,
          accuracyPct: s.final ? s.final.accuracyPct : B().accuracyPct(s.correct, s.slips),
          bestCombo: s.bestCombo,
          slips: s.slips,
          kinds: s.orders.map(function(o) { return o.kind; }),
          missedKeys: B().mergeMissed({}, s.missed)
        }, choices)
      });
    } else {
      var g = golfState(r);
      var tot = g.totals || B().golfTotals(g.results);
      payload = Object.assign(base, {
        attempts: g.results.length + g.wrong + (r.doc ? r.doc.wrong + 1 : 0),
        game: 'golf',
        level: 'holes',
        meta: Object.assign({
          holes: g.holes.length,
          score: run.score,
          golfScore: g.points || 0,
          strokes: tot.strokes,
          par: tot.par,
          toPar: tot.toPar,
          underPar: tot.underPar,
          results: g.results.map(function(x) { return {kind: x.kind, strokes: x.strokes, par: x.par, name: x.name}; }),
          golfWrong: g.wrong,
          doclab: r.doc ? {saved: r.doc.saved, wrong: r.doc.wrong, hints: r.doc.hints,
            words: r.doc.result ? r.doc.result.words : 0, checks: r.doc.spec.checks.length} : null
        }, choices)
      });
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise(payload);
    }
  }

  // ---------------------------------------------------------------------
  // Overtime ("Keep going"): more customers, or the back nine.

  function offerMore(r) {
    if (root.ThinkaBonus && ThinkaBonus.offerKeepGoing) {
      ThinkaBonus.offerKeepGoing({week: 3, lessonId: 't1w3', band: senior(r.grade) ? 'senior' : 'intermediate',
        grade: r.grade});
    }
  }

  function setupOvertime(ctx) {
    run = null;
    var r = ensureRun(ctx, true);
    if (senior(r.grade)) {
      setupGolf(ctx);
      return;
    }
    setupStall(ctx);
  }

  // ---------------------------------------------------------------------

  function scenes(band, grade) {
    var g = Math.max(4, Math.min(9, Number(grade) || (band === 'senior' ? 8 : 5)));
    if (senior(g)) {
      return [
        {id: 'nav-jump', caption: '', setup: setupDrillJump},
        {id: 'nav-ends', caption: '', setup: setupDrillEnds},
        {id: 'nav-select', caption: '', setup: setupDrillSelect},
        {id: 'nav-tail', caption: '', setup: setupDrillTail},
        {id: 'nav-lines', caption: '', setup: setupDrillLines},
        {id: 'nav-undo', caption: '', setup: setupDrillUndo}
      ];
    }
    return [
      {id: 'warm-bumps', caption: '', setup: setupWarmBumps},
      {id: 'warm-home', caption: '', setup: setupWarmHome},
      {id: 'warm-peek', caption: '', setup: setupWarmPeek},
      {id: 'warm-shift', caption: '', setup: setupWarmShift},
      {id: 'warm-symbols', caption: '', setup: setupWarmSymbols},
      {id: 'warm-fix', caption: '', setup: setupWarmFix},
      {id: 'warm-undo', caption: '', setup: setupWarmUndo}
    ];
  }

  function exercise(band, grade) {
    var g = Math.max(4, Math.min(9, Number(grade) || (band === 'senior' ? 8 : 5)));
    if (senior(g)) {
      var list = [
        {id: 'golf', caption: '', setup: setupGolf},
        {id: 'title', caption: '', setup: setupTitle},
        {id: 'cast', caption: '', setup: setupCast}
      ];
      if (g >= 8) {
        list.push({id: 'doclab', caption: '', setup: setupDocLab});
      }
      return list;
    }
    return [
      {id: 'stall', caption: '', setup: setupStall},
      {id: 'title', caption: '', setup: setupTitle},
      {id: 'cast', caption: '', setup: setupCast}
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
          week: 3,
          targetCount: ctx.fast ? 2 : 6,
          onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
          onComplete: function(stats) {
            try {
              root.localStorage.setItem('thinkaLesson_t1w3_exercise', '1');
              root.localStorage.setItem('thinkaLesson_t1w3_explainer', '1');
            } catch (e) {}
            if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
              root.ThinkaClass.reportProgress('t1w3', 'exercise', stats.stars || 3);
            }
            if (ctx.finish) ctx.finish();
            else if (ctx.done) ctx.done();
          }
        });
        ctx.onCleanup(function() { if (root.ThinkaW34Phaser) root.ThinkaW34Phaser.destroy(); });
      }
    }];
  }

  var origKlScenes = scenes;
  scenes = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW34Phaser && root.ThinkaW34Phaser.canUse()) {
      return phaserMeteorScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origKlScenes(band, grade);
  };
  var origKlExercise = exercise;
  exercise = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW34Phaser && root.ThinkaW34Phaser.canUse()) {
      return phaserMeteorScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origKlExercise(band, grade);
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.keyline = {
    id: 'keyline',
    scenes: scenes,
    exercise: exercise,
    overtime: setupOvertime,
    wipe: true
  };
  root.ThinkaKeyline = {
    ensureRun: ensureRun,
    setupOvertime: setupOvertime,
    parseDoc: parseDoc,
    editorHtml: editorHtml,
    strokeOf: strokeOf,
    /** Test and teacher replay hook: the run in progress. */
    peek: function() {
      return run;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
