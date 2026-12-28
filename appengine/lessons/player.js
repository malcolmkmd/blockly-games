/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Reusable explainer shell. Scenes draw into #xpRoot and call
 * ctx.done(), ctx.hint(), ctx.recordAttempt(), or ctx.finish(). Soft synth sounds.
 *
 * ctx.finish() marks the explainer done and plays a short hand-off straight
 * into the week's exercise. Later weeks pass week, exerciseHref and
 * lessonLevels to ThinkaPlayer.start and inherit the same path.
 *
 * Telemetry lands in thinkaMetric_wN_explainer and thinkaLive so the
 * Teacher Dashboard can see who is stuck.
 */
(function(root) {
  var DIRS = {
    right: {dc: 1, dr: 0},
    left: {dc: -1, dr: 0},
    up: {dc: 0, dr: -1},
    down: {dc: 0, dr: 1}
  };
  var SYMBOL = {right: '\u2192', left: '\u2190', up: '\u2191', down: '\u2193'};
  var state = null;
  var inputReady = false;

  function $(id) {
    return document.getElementById(id);
  }

  function robotSvg(id) {
    if (root.ThinkaBot) {
      return ThinkaBot.svg(id || 'xpRobot', 'idle');
    }
    return '<svg id="' + (id || 'xpRobot') + '" class="xp-robot face-asleep" viewBox="0 0 160 190" width="100%" height="100%" aria-label="Robot">' +
      '<g class="xp-arm xp-arm-l"><rect x="12" y="78" width="28" height="62" rx="14" fill="#FF8A3D"/></g>' +
      '<g class="xp-arm xp-arm-r"><rect x="120" y="78" width="28" height="62" rx="14" fill="#FF8A3D"/></g>' +
      '<rect x="46" y="150" width="24" height="28" rx="10" fill="#1F2937"/>' +
      '<rect x="90" y="150" width="24" height="28" rx="10" fill="#1F2937"/>' +
      '<rect x="38" y="56" width="84" height="100" rx="30" fill="#FF5A1F"/>' +
      '<rect x="52" y="72" width="56" height="50" rx="18" fill="#FFF7ED"/>' +
      '<circle cx="80" cy="128" r="8" fill="#FACC15"/>' +
      '<g class="xp-eyes-open">' +
        '<circle cx="68" cy="92" r="7" fill="#111827"/>' +
        '<circle cx="92" cy="92" r="7" fill="#111827"/>' +
        '<circle cx="70" cy="90" r="2.4" fill="#FFFFFF"/>' +
        '<circle cx="94" cy="90" r="2.4" fill="#FFFFFF"/>' +
      '</g>' +
      '<g class="xp-eyes-shut">' +
        '<path d="M60 94h16M84 94h16" stroke="#111827" stroke-width="4" stroke-linecap="round"/>' +
      '</g>' +
      '<path class="xp-mouth-smile" d="M66 108q14 14 28 0" fill="none" stroke="#111827" stroke-width="4" stroke-linecap="round"/>' +
      '<ellipse class="xp-mouth-oh" cx="80" cy="112" rx="7" ry="8" fill="#111827"/>' +
      '<path class="xp-mouth-cheer" d="M62 106q18 20 36 0" fill="none" stroke="#111827" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="74" y="40" width="12" height="20" rx="4" fill="#FACC15"/>' +
      '<circle cx="80" cy="32" r="12" fill="#FACC15"/>' +
    '</svg>';
  }

  function setFace(name) {
    var el = $('xpRobot');
    if (!el) {
      return;
    }
    if (root.ThinkaBot) {
      ThinkaBot.setPose(el, name);
      return;
    }
    el.setAttribute('class', 'xp-robot face-' + name);
  }

  function stepMs() {
    return state && state.fast ? 30 : 420;
  }

  function match(node, sel) {
    while (node && node !== document) {
      if (node.nodeType === 1 && node.matches && node.matches(sel)) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  function fillSlot(slot, dir) {
    slot.setAttribute('data-filled', dir);
    slot.textContent = SYMBOL[dir] || '';
    slot.classList.add('is-filled');
  }

  function clearSlot(slot) {
    slot.removeAttribute('data-filled');
    slot.textContent = '';
    slot.classList.remove('is-filled');
  }

  function readSlots(scope) {
    var nodes = (scope || document).querySelectorAll('.xp-slot');
    var out = [];
    var i;
    for (i = 0; i < nodes.length; i++) {
      out.push(nodes[i].getAttribute('data-filled') || '');
    }
    return out;
  }

  function clearSlots(scope) {
    var nodes = (scope || document).querySelectorAll('.xp-slot');
    var i;
    for (i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute('data-lock') === '1') {
        continue;
      }
      clearSlot(nodes[i]);
    }
  }

  function slotsHtml(values) {
    var html = '<div class="xp-slots">';
    var i;
    var dir;
    for (i = 0; i < values.length; i++) {
      dir = values[i];
      if (dir) {
        html += '<button type="button" class="xp-slot is-filled" data-filled="' + dir +
            '" data-lock="1">' + SYMBOL[dir] + '</button>';
      } else {
        html += '<button type="button" class="xp-slot" aria-label="empty step"></button>';
      }
    }
    html += '</div>';
    return html;
  }

  function paletteHtml(dirs) {
    var html = '<div class="xp-palette">';
    var i;
    for (i = 0; i < dirs.length; i++) {
      html += '<button type="button" class="xp-arrow" data-arrow="' + dirs[i] +
          '" aria-label="' + dirs[i] + '">' + SYMBOL[dirs[i]] + '</button>';
    }
    html += '</div>';
    return html;
  }

  function symbolsHtml(list) {
    var html = '';
    var i;
    for (i = 0; i < list.length; i++) {
      html += '<span class="xp-mini-arrow">' + (SYMBOL[list[i]] || '') + '</span>';
    }
    return html;
  }

  function same(a, b) {
    var i;
    if (!a || !b || a.length !== b.length) {
      return false;
    }
    for (i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) {
        return false;
      }
    }
    return true;
  }

  function installInput(scope) {
    if (inputReady) {
      return;
    }
    inputReady = true;
    var drag = null;
    var skipClick = false;
    var fromPointer = false;

    function begin(ev) {
      var arrow = match(ev.target, '.xp-arrow');
      if (!arrow) {
        return;
      }
      drag = {dir: arrow.getAttribute('data-arrow'), x: ev.clientX, y: ev.clientY};
      arrow.classList.add('is-down');
      if (ev.preventDefault) {
        ev.preventDefault();
      }
    }

    function end(ev) {
      if (!drag) {
        return;
      }
      var dir = drag.dir;
      drag = null;
      var down = scope.querySelector('.xp-arrow.is-down');
      if (down) {
        down.classList.remove('is-down');
      }
      var under = document.elementFromPoint(ev.clientX, ev.clientY);
      var slot = under && match(under, '.xp-slot');
      if (slot && !slot.getAttribute('data-filled') && slot.getAttribute('data-lock') !== '1') {
        fillSlot(slot, dir);
        skipClick = true;
        window.setTimeout(function() {
          skipClick = false;
        }, 0);
        if (scope._xpOnSlots) {
          scope._xpOnSlots();
        }
      }
    }

    scope.addEventListener('pointerdown', function(ev) {
      fromPointer = true;
      begin(ev);
    });
    scope.addEventListener('pointerup', end);
    scope.addEventListener('mousedown', function(ev) {
      if (fromPointer) {
        return;
      }
      begin(ev);
    });
    scope.addEventListener('mouseup', function(ev) {
      if (fromPointer) {
        return;
      }
      end(ev);
    });
    scope.addEventListener('click', function(ev) {
      if (skipClick) {
        skipClick = false;
        return;
      }
      var arrow = match(ev.target, '.xp-arrow');
      if (arrow) {
        var empty = scope.querySelector('.xp-slot:not([data-filled])');
        if (empty && empty.getAttribute('data-lock') !== '1') {
          fillSlot(empty, arrow.getAttribute('data-arrow'));
          if (scope._xpOnSlots) {
            scope._xpOnSlots();
          }
        }
        return;
      }
      var slot = match(ev.target, '.xp-slot');
      if (slot && slot.getAttribute('data-filled') && slot.getAttribute('data-lock') !== '1') {
        clearSlot(slot);
        if (scope._xpOnSlots) {
          scope._xpOnSlots();
        }
      }
    });
  }

  function board(parent, spec) {
    var cols = spec.cols;
    var rows = spec.rows;
    var walls = {};
    var i;
    var r;
    var c;
    for (i = 0; i < (spec.walls || []).length; i++) {
      walls[spec.walls[i].c + ',' + spec.walls[i].r] = true;
    }
    var html = '<div class="xp-grid' + (spec.cell === 'big' ? ' is-big' : '') +
        '" style="grid-template-columns:repeat(' + cols + ',1fr);grid-template-rows:repeat(' +
        rows + ',1fr)">';
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        var cls = 'xp-cell';
        var inner = '';
        if (walls[c + ',' + r]) {
          cls += ' is-wall';
        }
        if (spec.charge.c === c && spec.charge.r === r) {
          cls += ' is-charge';
          inner = '<span class="xp-bolt" aria-hidden="true">' +
              '<svg viewBox="0 0 64 64"><rect x="16" y="6" width="32" height="14" rx="4" fill="#1F2937"/>' +
              '<path d="M36 22 L24 40 h10 l-6 18 20-24 H36 z" fill="#FACC15"/></svg></span>';
        }
        html += '<div class="' + cls + '" data-c="' + c + '" data-r="' + r + '">' + inner + '</div>';
      }
    }
    html += '<div class="xp-bot"><div class="xp-bot-bob">' + robotSvg('xpRobot') + '</div></div></div>';
    parent.insertAdjacentHTML('beforeend', html);
    var grid = parent.querySelector('.xp-grid');
    var bot = grid.querySelector('.xp-bot');
    var api = {
      dead: false,
      gen: 0,
      c: spec.start.c,
      r: spec.start.r,
      charge: spec.charge,
      start: spec.start,
      cols: cols,
      rows: rows,
      walls: walls
    };
    if (state) {
      state.api = api;
    }
    function cellAt(col, row) {
      return grid.querySelector('.xp-cell[data-c="' + col + '"][data-r="' + row + '"]');
    }
    function place(jump) {
      var cell = cellAt(api.c, api.r);
      if (!cell) {
        return;
      }
      var gridRect = grid.getBoundingClientRect();
      var cellRect = cell.getBoundingClientRect();
      var w = cellRect.width * 0.86;
      var h = cellRect.height * 0.86;
      bot.style.width = w + 'px';
      bot.style.height = h + 'px';
      var x = (cellRect.left - gridRect.left) + (cellRect.width - w) / 2;
      var y = (cellRect.top - gridRect.top) + (cellRect.height - h) / 2;
      if (jump) {
        bot.classList.add('is-jump');
      }
      bot.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      if (jump) {
        void bot.offsetWidth;
        bot.classList.remove('is-jump');
      }
    }
    api.place = function() {
      place(true);
    };
    api.reset = function() {
      api.c = spec.start.c;
      api.r = spec.start.r;
      setFace('happy');
      place(true);
    };
    api.atCharge = function() {
      return api.c === spec.charge.c && api.r === spec.charge.r;
    };
    api.move = function(dir, gen, cb) {
      var d = DIRS[dir];
      var ms = stepMs();
      if (!d) {
        cb(false);
        return;
      }
      var nc = api.c + d.dc;
      var nr = api.r + d.dr;
      var blocked = nc < 0 || nr < 0 || nc >= cols || nr >= rows || walls[nc + ',' + nr];
      if (blocked) {
        setFace('bump');
        var bob = bot.querySelector('.xp-bot-bob');
        bob.classList.remove('is-bump');
        void bob.offsetWidth;
        bob.classList.add('is-bump');
        window.setTimeout(function() {
          if (api.dead || api.gen !== gen) {
            return;
          }
          cb(false);
        }, ms);
        return;
      }
      api.c = nc;
      api.r = nr;
      setFace('happy');
      place(false);
      window.setTimeout(function() {
        if (api.dead || api.gen !== gen) {
          return;
        }
        if (api.atCharge()) {
          setFace('cheer');
        }
        cb(true);
      }, ms);
    };
    setFace('happy');
    place(true);
    return api;
  }

  function play(api, steps, cb) {
    var gen = ++api.gen;
    var i = 0;
    function next() {
      if (api.dead || api.gen !== gen) {
        return;
      }
      if (i >= steps.length) {
        cb(!!api.atCharge());
        return;
      }
      var dir = steps[i];
      i++;
      api.move(dir, gen, function(ok) {
        if (api.dead || api.gen !== gen) {
          return;
        }
        if (!ok) {
          cb(false);
          return;
        }
        next();
      });
    }
    api.reset();
    window.setTimeout(next, state && state.fast ? 16 : 40);
  }

  function bandChoices(bands) {
    var order = ['foundation', 'intermediate', 'senior'];
    var labels = {
      foundation: 'Grades 1–3',
      intermediate: 'Grades 4–6',
      senior: 'Grades 7–9'
    };
    var out = [];
    var i;
    var id;
    var label;
    for (i = 0; i < order.length; i++) {
      id = order[i];
      if (bands && !bands[id]) {
        continue;
      }
      label = labels[id] || (bands && bands[id] && bands[id].label);
      out.push({id: id, label: label});
    }
    return out;
  }

  function lessonExerciseHref(href, week, band, levels) {
    if (root.ThinkaLessons && ThinkaLessons.exerciseUrl) {
      return ThinkaLessons.exerciseUrl(href, week, band, levels);
    }
    return href || '';
  }

  function fillBand(select) {
    var choices;
    var html;
    var i;
    if (!select || !state) {
      return;
    }
    choices = bandChoices(state.bands);
    html = '';
    for (i = 0; i < choices.length; i++) {
      html += '<option value="' + choices[i].id + '"' +
          (choices[i].id === state.band ? ' selected' : '') + '>' +
          esc(choices[i].label) + '</option>';
    }
    select.innerHTML = html;
    var bandWrap = select.parentNode;
    if (root.ThinkaClass && ThinkaClass.session) {
      select.disabled = true;
      if (bandWrap) {
        bandWrap.hidden = true;
      }
    }
    if (select._xpBandBound) {
      return;
    }
    select._xpBandBound = true;
    select.addEventListener('change', function() {
      var next = select.value;
      var file;
      var query;
      if (!next || next === state.band) {
        return;
      }
      if (root.ThinkaLessons) {
        ThinkaLessons.rememberBand(next);
      }
      file = String((root.location && root.location.pathname) || '').split('/').pop() ||
          'lesson-play.html';
      query = 'week=' + encodeURIComponent(state.week) + '&band=' + encodeURIComponent(next);
      if (state.fast) {
        query += '&fast=1';
      }
      if (state.stay) {
        query += '&stay=1';
      }
      root.location.href = file + '?' + query;
    });
  }

  function renderDots() {
    var wrap = $('xpDots');
    if (!wrap || !state) {
      return;
    }
    wrap.innerHTML = '';
    var i;
    for (i = 0; i < state.scenes.length; i++) {
      var dot = document.createElement('span');
      dot.className = 'xp-dot' + (i === state.index ? ' is-now' : (i < state.index ? ' is-done' : ''));
      wrap.appendChild(dot);
    }
  }

  function metrics() {
    return root.ThinkaMetrics || null;
  }

  function nowSec() {
    if (metrics()) {
      return ThinkaMetrics.nowSec();
    }
    return Math.floor(Date.now() / 1000);
  }

  function elapsedSec() {
    if (!state || !state.startedAt) {
      return 0;
    }
    return Math.max(0, nowSec() - state.startedAt);
  }

  function explainerStars() {
    if (metrics()) {
      return ThinkaMetrics.explainerStars(state.wrongAttempts, state.hintsUsed);
    }
    if (state.wrongAttempts <= 1 && state.hintsUsed <= 1) {
      return 3;
    }
    if (state.wrongAttempts <= 4) {
      return 2;
    }
    return 1;
  }

  function persistExplainer(done) {
    var api = metrics();
    var stars = done ? explainerStars() : 0;
    if (!api || !state) {
      return;
    }
    if (state.part === 'exercise') {
      return;
    }
    api.saveExplainer(state.week, {
      attempts: state.attempts,
      wrongAttempts: state.wrongAttempts,
      hintsUsed: state.hintsUsed,
      replays: state.replays,
      sceneIndex: state.index + 1,
      sceneTotal: state.scenes.length,
      timeSec: elapsedSec(),
      stars: stars,
      needsHelp: !!state.needsHelp,
      completedAt: done ? nowSec() : 0,
      meta: state.meta || {}
    });
  }

  function persistLive(status) {
    var api = metrics();
    var scene;
    if (!api || !state) {
      return;
    }
    scene = state.scenes[state.index] || {};
    api.saveLive({
      week: state.week,
      part: state.part || 'explainer',
      scene: scene.id || '',
      sceneIndex: state.index + 1,
      sceneTotal: state.scenes.length,
      stuckCount: state.stuckCount,
      needsHelp: !!state.needsHelp || state.stuckCount >= 3,
      status: status || 'working',
      stars: status === 'done' ? explainerStars() : 0
    });
  }

  function paintHelp() {
    var button = $('xpHelp');
    if (!button || !state) {
      return;
    }
    button.setAttribute('aria-pressed', state.needsHelp ? 'true' : 'false');
    button.classList.toggle('is-on', !!state.needsHelp);
  }

  function setNeedsHelp(on) {
    if (!state) {
      return;
    }
    state.needsHelp = !!on;
    paintHelp();
    persistExplainer(false);
    persistLive(state.finished ? 'done' : 'working');
  }

  function runCleanups() {
    var list;
    var i;
    if (!state) {
      return;
    }
    list = state.cleanups || [];
    state.cleanups = [];
    for (i = 0; i < list.length; i++) {
      try {
        list[i]();
      } catch (err) {
        // A scene cleanup must not block Replay or the next scene.
      }
    }
  }

  // -------------------------------------------------------------------
  // Teach → then Question. A short, visual teaching card before a new idea:
  // a few big pictures with one short line each, that a Teacher can talk
  // through on the projector or a child can step through alone. "Next"
  // walks the cards; the last button ("Try it!") starts the activity. The
  // "Lesson guide" button shows the same cards again over the activity
  // without stopping it.
  //
  // A beat is {kicker?, cards: [{title, lead?, art?, flow?, points: [{icon,
  // text, sub?}]}], go?}. Icons and art are inline SVG strings or one emoji.
  // Scenes carry it as scene.teach (an object or function(band, grade));
  // the first explainer scene of a week can also take
  // ThinkaTeachBeats[module] (lessons/teach-beats.js).

  var teach = {open: false, mode: '', beat: null, card: 0, onGo: null, observer: null};

  function query(name) {
    var found = new RegExp('[?&]' + name + '=([^&]*)').exec(
        String((root.location && root.location.search) || ''));
    return found ? decodeURIComponent(found[1]) : '';
  }

  function resolveBeat(beat) {
    if (typeof beat === 'function') {
      beat = beat(state.band, state.grade);
    }
    return beat && beat.cards && beat.cards.length ? beat : null;
  }

  function bankBeat() {
    var bank = root.ThinkaTeachBeats;
    return state && state.module && bank ? resolveBeat(bank[state.module]) : null;
  }

  function sceneBeat(scene, index, part) {
    var beat = scene ? resolveBeat(scene.teach) : null;
    if (!beat && part !== 'exercise' && index === 0) {
      beat = bankBeat();
    }
    return beat;
  }

  /** The cards "Lesson guide" shows: the latest beat at or before this scene. */
  function guideBeat() {
    var i;
    var beat;
    if (!state) {
      return null;
    }
    for (i = state.index; i >= 0; i--) {
      beat = sceneBeat(state.scenes[i], i, state.part);
      if (beat) {
        return beat;
      }
    }
    if (state.part === 'exercise' && state.explainerScenes) {
      for (i = state.explainerScenes.length - 1; i >= 0; i--) {
        beat = sceneBeat(state.explainerScenes[i], i, '');
        if (beat) {
          return beat;
        }
      }
    }
    return bankBeat();
  }

  function skipTeachIntro() {
    if (query('teach') === '1') {
      return false;
    }
    // fast=1 is the test speed. Tests that check the teaching card pass teach=1.
    return query('teach') === '0' || !!(state && state.fast);
  }

  function iconHtml(icon) {
    var text = String(icon || '');
    if (/^\s*<svg/i.test(text)) {
      return text;
    }
    return '<span class="xp-teach-emoji">' + esc(text) + '</span>';
  }

  function teachLayer() {
    var layer = $('xpTeach');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'xpTeach';
      layer.className = 'xp-teach';
      layer.setAttribute('role', 'dialog');
      layer.setAttribute('aria-modal', 'true');
      layer.setAttribute('aria-labelledby', 'xpTeachTitle');
      layer.hidden = true;
      document.body.appendChild(layer);
      layer.addEventListener('click', function(ev) {
        var btn = match(ev.target, 'button');
        if (ev.target === layer && teach.mode === 'guide') {
          closeTeach();
          return;
        }
        if (!btn) {
          return;
        }
        if (btn.id === 'xpTeachGo') {
          teachNext();
        } else if (btn.id === 'xpTeachPrev') {
          teachPrev();
        }
      });
    }
    return layer;
  }

  function paintTeach() {
    var layer = teachLayer();
    var beat = teach.beat;
    var card = beat.cards[teach.card];
    var total = beat.cards.length;
    var last = teach.card >= total - 1;
    var points = card.points || [];
    var go = !last ? 'Next →' : (teach.mode === 'guide' ? 'Got it' : (beat.go || 'Try it!') + ' →');
    var html = '<div class="xp-teach-card' + (card.art ? ' has-art' : '') + '">' +
      '<div class="xp-teach-top">' +
        (teach.mode === 'intro' ? '<a class="xp-teach-back" href="lessons.html">← Lessons</a>' : '') +
        '<span class="xp-teach-kicker">' + esc(beat.kicker || 'Let’s learn') + '</span>' +
        (total > 1 ? '<span class="xp-teach-count">' + (teach.card + 1) + ' of ' + total + '</span>' : '') +
      '</div>' +
      '<div class="xp-teach-body">' +
        '<div class="xp-teach-bot" id="xpTeachBot" aria-hidden="true"></div>' +
        '<div class="xp-teach-main">' +
          '<h2 class="xp-teach-title" id="xpTeachTitle">' + esc(card.title) + '</h2>' +
          (card.lead ? '<p class="xp-teach-lead">' + esc(card.lead) + '</p>' : '') +
          (card.art ? '<div class="xp-teach-art" aria-hidden="true">' + card.art + '</div>' : '') +
          (points.length ? '<ol class="xp-teach-points' + (card.flow ? ' is-flow' : '') +
            '" style="--n:' + points.length + '">' + points.map(function(p) {
              return '<li class="xp-teach-point"><span class="xp-teach-ic" aria-hidden="true">' +
                iconHtml(p.icon) + '</span><b>' + esc(p.text) + '</b>' +
                (p.sub ? '<span class="xp-teach-sub">' + esc(p.sub) + '</span>' : '') + '</li>';
            }).join('') + '</ol>' : '') +
        '</div>' +
      '</div>' +
      '<div class="xp-teach-foot">' +
        '<span class="xp-teach-dots" aria-hidden="true">' + beat.cards.map(function(c, i) {
          return '<i class="' + (i === teach.card ? 'is-now' : (i < teach.card ? 'is-done' : '')) + '"></i>';
        }).join('') + '</span>' +
        (teach.card > 0 ? '<button type="button" class="xp-teach-prev" id="xpTeachPrev">← Back</button>' : '') +
        '<button type="button" class="xp-teach-go" id="xpTeachGo">' + esc(go) + '</button>' +
      '</div>' +
    '</div>';
    layer.innerHTML = html;
    layer.setAttribute('data-mode', teach.mode);
    layer.setAttribute('data-card', String(teach.card + 1));
    if (root.ThinkaBot) {
      ThinkaBot.mount($('xpTeachBot'), {id: 'xpTeachBotSvg', pose: last ? 'cheer' : (teach.card ? 'point' : 'wave')});
    }
    var goBtn = $('xpTeachGo');
    if (goBtn) {
      goBtn.focus();
    }
  }

  function onTeachKey(ev) {
    if (!teach.open) {
      return;
    }
    if (ev.key === 'Escape' && teach.mode === 'guide') {
      ev.preventDefault();
      closeTeach();
    } else if (ev.key === 'ArrowRight' && teach.card < teach.beat.cards.length - 1) {
      ev.preventDefault();
      teachNext();
    } else if (ev.key === 'ArrowLeft' && teach.card > 0) {
      ev.preventDefault();
      teachPrev();
    }
  }

  function openTeach(beat, mode, onGo) {
    beat = resolveBeat(beat);
    if (!beat) {
      return false;
    }
    teach.open = true;
    teach.mode = mode === 'guide' ? 'guide' : 'intro';
    teach.beat = beat;
    teach.card = 0;
    teach.onGo = onGo || null;
    teach.returnFocus = mode === 'guide' ? document.activeElement : null;
    teachLayer().hidden = false;
    document.body.classList.add('xp-teach-open');
    document.body.setAttribute('data-teach', teach.mode);
    document.addEventListener('keydown', onTeachKey, true);
    paintTeach();
    placeGuide();
    return true;
  }

  function closeTeach() {
    var onGo = teach.onGo;
    var back = teach.returnFocus;
    if (!teach.open) {
      return;
    }
    teach.open = false;
    teach.onGo = null;
    teach.returnFocus = null;
    var layer = $('xpTeach');
    if (layer) {
      layer.hidden = true;
      layer.innerHTML = '';
    }
    document.body.classList.remove('xp-teach-open');
    document.body.removeAttribute('data-teach');
    document.removeEventListener('keydown', onTeachKey, true);
    if (onGo) {
      onGo();
    }
    placeGuide();
    if (back && back.focus && back.isConnected) {
      back.focus();
    }
  }

  function teachNext() {
    if (!teach.open) {
      return;
    }
    if (teach.card < teach.beat.cards.length - 1) {
      teach.card++;
      paintTeach();
      if (root.ThinkaSfx) {
        ThinkaSfx.play('tap');
      }
      return;
    }
    if (teach.mode === 'intro' && root.ThinkaSfx) {
      ThinkaSfx.play('whoosh');
    }
    closeTeach();
  }

  function teachPrev() {
    if (teach.open && teach.card > 0) {
      teach.card--;
      paintTeach();
    }
  }

  function guideButton() {
    var btn = $('xpGuide');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'xpGuide';
      btn.className = 'xp-guide';
      btn.setAttribute('aria-label', 'Lesson guide: see the teaching cards again');
      btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5C6 4 9 4 12 6c3-2 6-2 9-.5V19c-3-1.5-6-1.5-9 .5-3-2-6-2-9-.5z"/><path d="M12 6v13.5"/></svg>' +
          '<span>Lesson guide</span>';
      btn.addEventListener('click', function() {
        var beat = guideBeat();
        if (beat && !teach.open) {
          openTeach(beat, 'guide');
        }
      });
    }
    return btn;
  }

  function visible(el) {
    return !!(el && el.offsetParent !== null && el.getClientRects().length);
  }

  /**
   * Put "Lesson guide" next to the lesson's own Need help button (module
   * HUDs have their own), or in the top bar, or bottom-left on its own.
   */
  function placeGuide() {
    var btn = guideButton();
    var scope = $('xpRoot');
    var want = !!(state && !state.finished && !state.allDone && guideBeat()) && !(teach.open && teach.mode === 'intro');
    var host = null;
    var list;
    var i;
    if (!want) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    list = scope ? scope.querySelectorAll('button[id$="Help"]') : [];
    for (i = 0; i < list.length && !host; i++) {
      if (visible(list[i])) {
        host = list[i];
      }
    }
    if (!host && visible($('xpHelp'))) {
      host = $('xpHelp');
    }
    if (host) {
      btn.classList.remove('is-float');
      if (btn.nextSibling !== host) {
        host.parentNode.insertBefore(btn, host);
      }
    } else {
      btn.classList.add('is-float');
      if (btn.parentNode !== document.body) {
        document.body.appendChild(btn);
      }
    }
    if (scope && !teach.observer && root.MutationObserver) {
      // Scenes redraw their HUD; put the button back when it goes with it.
      teach.observer = new MutationObserver(function() {
        var b = $('xpGuide');
        if ((!b || !b.isConnected || (b.classList.contains('is-float') &&
            scope.querySelector('button[id$="Help"]'))) && !teach.placing) {
          teach.placing = true;
          window.setTimeout(function() {
            teach.placing = false;
            placeGuide();
          }, 0);
        }
      });
      teach.observer.observe(scope, {childList: true, subtree: true});
    }
  }

  function setupScene(scene) {
    var scope = $('xpRoot');
    state.api = makeCtx(scope);
    scene.setup(state.api);
    if (state.part === 'exercise') {
      var pose = document.getElementById('xpRobot');
      if (pose && (!pose.getAttribute('data-pose') || pose.getAttribute('data-pose') === 'idle')) {
        setFace('think');
      }
    }
    placeGuide();
  }

  function runScene() {
    runCleanups();
    if (state.api) {
      state.api.dead = true;
    }
    state.api = null;
    state.stuckCount = 0;
    if (state.needsHelp) {
      state.needsHelp = false;
    }
    var scene = state.scenes[state.index];
    var scope = $('xpRoot');
    scope._xpOnSlots = null;
    scope.innerHTML = '';
    scope.setAttribute('data-scene', scene.id);
    $('xpNext').hidden = true;
    $('xpHint').textContent = '';
    if ($('xpWipe')) {
      $('xpWipe').hidden = true;
    }
    $('xpCaption').textContent = scene.caption || '';
    renderDots();
    paintHelp();
    persistExplainer(false);
    persistLive('working');
    if (teach.open) {
      teach.onGo = null;
      closeTeach();
    }
    var beat = sceneBeat(scene, state.index, state.part);
    var key = (state.part || 'explainer') + ':' + state.index + ':' + scene.id;
    if (beat && !state.taught[key] && !skipTeachIntro()) {
      state.taught[key] = true;
      openTeach(beat, 'intro', function() {
        if (state && state.scenes[state.index] === scene) {
          setupScene(scene);
        }
      });
      return;
    }
    setupScene(scene);
  }

  function makeCtx(scope) {
    return {
      root: scope,
      band: state.band,
      fast: state.fast,
      robot: function() {
        return robotSvg('xpRobot');
      },
      setFace: setFace,
      board: function(spec) {
        return board(scope, spec);
      },
      slotsHtml: slotsHtml,
      paletteHtml: paletteHtml,
      symbolsHtml: symbolsHtml,
      readSlots: function() {
        return readSlots(scope);
      },
      clearSlots: function() {
        clearSlots(scope);
      },
      fillSlot: fillSlot,
      same: same,
      play: play,
      onSlots: function(fn) {
        scope._xpOnSlots = fn;
      },
      done: function() {
        $('xpHint').textContent = '';
        $('xpNext').hidden = false;
        if (root.ThinkaSfx) {
          ThinkaSfx.play('snap');
        }
      },
      grade: state.grade,
      seed: state.seed,
      rng: state.rng,
      part: state.part,
      score: function(n) {
        if (!state) {
          return 0;
        }
        if (n != null) {
          state.score = Number(n) || 0;
        }
        return state.score || 0;
      },
      useHint: function() {
        if (!state) {
          return;
        }
        state.hintsUsed++;
        persistExplainer(false);
        persistLive('working');
      },
      advance: function() {
        var wait = state && state.fast ? 40 : 600;
        window.setTimeout(function() {
          if (!state) {
            return;
          }
          if (state.index >= state.scenes.length - 1) {
            if (state.part === 'exercise') {
              finishExercise();
            } else if (state.api && state.api.finish) {
              state.api.finish();
            }
            return;
          }
          state.index++;
          runScene();
        }, wait);
      },
      hint: function(text) {
        $('xpHint').textContent = text || 'Try again';
        if (root.ThinkaSfx) {
          ThinkaSfx.play('bonk');
        }
        if (!state) {
          return;
        }
        state.attempts++;
        state.hintsUsed++;
        state.wrongAttempts++;
        state.stuckCount++;
        if (state.stuckCount >= 3) {
          state.needsHelp = true;
          paintHelp();
        }
        persistExplainer(false);
        persistLive('working');
      },
      recordAttempt: function(ok, meta) {
        if (!state) {
          return;
        }
        state.attempts++;
        if (meta) {
          state.meta = metrics() ? ThinkaMetrics.mergeMeta(state.meta, meta) : state.meta;
          if (!metrics()) {
            var name;
            for (name in meta) {
              if (Object.prototype.hasOwnProperty.call(meta, name)) {
                state.meta[name] = meta[name];
              }
            }
          }
        }
        if (!ok) {
          state.wrongAttempts++;
          state.stuckCount++;
          if (state.stuckCount >= 3) {
            state.needsHelp = true;
            paintHelp();
          }
        }
        persistExplainer(false);
        persistLive('working');
      },
      onCleanup: function(fn) {
        if (state && typeof fn === 'function') {
          state.cleanups.push(fn);
        }
      },
      finish: function() {
        var wipe;
        var dots;
        try {
          window.localStorage.setItem(state.progressKey, '1');
        } catch (err) {
          // Private mode can throw. The hand-off still plays.
        }
        state.finished = true;
        state.needsHelp = false;
        paintHelp();
        placeGuide();
        persistExplainer(true);
        persistLive(state.exerciseScenes ? 'working' : 'done');
        $('xpHint').textContent = '';
        $('xpNext').hidden = true;
        wipe = $('xpWipe');
        if (wipe) {
          wipe.hidden = false;
        }
        if (root.ThinkaSfx) {
          ThinkaSfx.play('whoosh');
        }
        dots = document.querySelectorAll('.xp-dot');
        if (dots.length) {
          dots[dots.length - 1].className = 'xp-dot is-done';
        }
        window.setTimeout(function() {
          if (wipe) {
            wipe.hidden = true;
          }
          if (state.exerciseScenes && state.exerciseScenes.length) {
            startExercise();
            return;
          }
          if (!state.stay && state.exerciseHref) {
            window.location.href = state.exerciseHref;
          }
        }, state.fast ? 40 : 600);
      }
    };
  }

  function esc(text) {
    return String(text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function start(opts) {
    var week = Number(opts.week);
    if (!(week >= 1)) {
      week = 1;
    }
    state = {
      scenes: opts.scenes,
      band: opts.band || 'foundation',
      grade: Number(opts.grade) || 0,
      week: week,
      fast: !!opts.fast,
      stay: !!opts.stay,
      bands: opts.bands || null,
      lessonLevels: Number(opts.lessonLevels) >= 1 ? Number(opts.lessonLevels) : 1,
      progressKey: opts.progressKey ||
          ('thinkaLesson_t1w' + week + '_explainer'),
      exerciseScenes: opts.exerciseScenes || null,
      lessonId: opts.lessonId || ('t1w' + week),
      module: opts.module || '',
      explainerScenes: opts.scenes,
      taught: {},
      exerciseHref: '',
      index: 0,
      api: null,
      attempts: 0,
      wrongAttempts: 0,
      hintsUsed: 0,
      replays: 0,
      stuckCount: 0,
      needsHelp: false,
      finished: false,
      startedAt: nowSec(),
      meta: {},
      cleanups: [],
      score: 0,
      seed: 0,
      rng: null
    };
    state.seed = (function() {
      var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
      if (root.ThinkaKit) {
        return ThinkaKit.hashSeed(student + ':t1w' + week + ':1');
      }
      return 1;
    })();
    state.rng = root.ThinkaKit ? ThinkaKit.rng(state.seed) : function() { return 0.5; };
    if (root.ThinkaLessons && !opts.progressKey) {
      state.progressKey = ThinkaLessons.progressKey(state.week, 'explainer');
    }
    state.exerciseHref = lessonExerciseHref(
        opts.exerciseHref, state.week, state.band, state.lessonLevels);
    if (root.ThinkaLessons) {
      ThinkaLessons.rememberBand(state.band);
    }
    var mazeLink = $('xpMaze');
    if (mazeLink && state.exerciseHref) {
      mazeLink.setAttribute('href', state.exerciseHref);
    }
    document.body.setAttribute('data-band', state.band);
    if (state.grade) {
      document.body.setAttribute('data-grade', String(state.grade));
    }
    document.body.classList.toggle('is-fast', state.fast);
    fillBand($('xpBand'));
    var term = $('xpTerm');
    if (term && state.band === 'senior' && opts.terms && opts.terms.length) {
      var html = '';
      var i;
      for (i = 0; i < opts.terms.length; i++) {
        html += '<p><strong>' + esc(opts.terms[i].word) + '</strong> ' +
            esc(opts.terms[i].meaning) + '</p>';
      }
      term.innerHTML = html;
      term.hidden = false;
    }
    var wipe = $('xpWipe');
    if (wipe && !wipe.querySelector('svg')) {
      wipe.innerHTML = '<svg viewBox="0 0 1366 900" preserveAspectRatio="none"><path d="M40 450 H1326"/></svg>';
    }
    installInput($('xpRoot'));
    $('xpReplay').addEventListener('click', function() {
      if (state) {
        state.replays++;
      }
      runScene();
    });
    $('xpNext').addEventListener('click', function() {
      if (state.index >= state.scenes.length - 1) {
        return;
      }
      state.index++;
      runScene();
    });
    var help = $('xpHelp');
    if (help && !help._xpBound) {
      help._xpBound = true;
      help.addEventListener('click', function() {
        if (!state || state.finished) {
          return;
        }
        setNeedsHelp(!state.needsHelp);
      });
    }
    var mute = $('xpMute');
    if (mute && !mute._xpBound) {
      mute._xpBound = true;
      function paintMute() {
        var off = !root.ThinkaSfx || ThinkaSfx.isMuted();
        mute.textContent = off ? 'Sound off' : 'Sound on';
        mute.setAttribute('aria-pressed', off ? 'true' : 'false');
      }
      mute.addEventListener('click', function() {
        if (!root.ThinkaSfx) {
          return;
        }
        ThinkaSfx.setLessonMuted(!ThinkaSfx.isMuted());
        paintMute();
        if (!ThinkaSfx.isMuted()) {
          ThinkaSfx.play('tap');
        }
      });
      paintMute();
    }
    renderDots();
    if (lessonPartDone('exercise') &&
        String((root.location && root.location.search) || '').indexOf('overtime=1') === -1) {
      state.finished = true;
      placeGuide();
      persistLive('done');
      if (root.ThinkaBonus) {
        ThinkaBonus.offerKeepGoing({
          week: state.week,
          lessonId: state.lessonId,
          band: state.band,
          grade: (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || state.grade || 1,
          next: catchUpNext(),
          fast: state.fast
        });
      }
      return;
    }
    if (lessonPartDone('explainer') && state.exerciseScenes && state.exerciseScenes.length) {
      startExercise();
      return;
    }
    runScene();
  }

  function lessonPartDone(part) {
    var key;
    try {
      key = root.ThinkaLessons ?
          ThinkaLessons.progressKey(state.week, part) :
          ('thinkaLesson_t1w' + state.week + '_' + part);
      return window.localStorage.getItem(key) === '1';
    } catch (err) {
      return false;
    }
  }

  function startExercise() {
    var key;
    if (!state || !state.exerciseScenes) {
      return;
    }
    state.scenes = state.exerciseScenes;
    state.index = 0;
    state.finished = false;
    state.part = 'exercise';
    state.attempts = 0;
    state.wrongAttempts = 0;
    state.hintsUsed = 0;
    state.stuckCount = 0;
    state.startedAt = nowSec();
    key = root.ThinkaLessons ?
        ThinkaLessons.progressKey(state.week, 'exercise') :
        ('thinkaLesson_t1w' + state.week + '_exercise');
    state.progressKey = key;
    persistLive('working');
    renderDots();
    runScene();
  }

  /**
   * Catch-up hand-off. The hub opens last week's unfinished lesson with
   * &then=<this week>. Once it is finished the child goes straight on to
   * this week's lesson instead of the Keep going card.
   */
  function catchUpNext() {
    var match = /[?&]then=([1-8])(?:&|$)/.exec(String((root.location && root.location.search) || ''));
    var then = match ? Number(match[1]) : 0;
    var grade = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || state.grade || '';
    if (!state || !(then > state.week)) {
      return null;
    }
    var lesson = root.ThinkaLessons && ThinkaLessons.lessonByWeek(then);
    return {
      week: then,
      title: 'Week ' + then + (lesson && lesson.concept ? ' · ' + (lesson.title || lesson.concept) : ''),
      href: 'lesson-play.html?week=' + then + '&band=' + encodeURIComponent(state.band) +
          (grade ? '&grade=' + encodeURIComponent(grade) : '')
    };
  }

  function finishExercise(result) {
    var payload = result || {};
    try {
      window.localStorage.setItem(
          root.ThinkaLessons ? ThinkaLessons.progressKey(state.week, 'exercise') :
              ('thinkaLesson_t1w' + state.week + '_exercise'),
          '1');
    } catch (err) {
      // Ignore.
    }
    persistLive('done');
    if (state) {
      state.allDone = true;
      placeGuide();
    }
    if (root.ThinkaMetrics) {
      ThinkaMetrics.exerciseDone({
        week: state.week,
        attempts: payload.attempts != null ? payload.attempts : state.attempts,
        wrongAttempts: payload.wrongAttempts != null ? payload.wrongAttempts : state.wrongAttempts,
        hintsUsed: payload.hintsUsed != null ? payload.hintsUsed : state.hintsUsed,
        timeSec: payload.timeSec != null ? payload.timeSec : elapsedSec(),
        stars: payload.stars != null ? payload.stars : explainerStars(),
        needsHelp: !!state.needsHelp,
        completedAt: nowSec(),
        finishedLesson: true,
        accuracy: state.attempts ? Math.round(Math.max(0, state.attempts - state.wrongAttempts) / state.attempts * 100) : 100,
        game: payload.game || 'lesson',
        level: payload.level || 'hunt',
        track: payload.track || '',
        grade: payload.grade || state.grade || 0,
        seed: payload.seed || state.seed || 0,
        meta: payload.meta || state.meta || {}
      });
    }
    if (root.ThinkaBonus) {
      ThinkaBonus.offerKeepGoing({
        week: state.week,
        lessonId: state.lessonId,
        band: state.band,
        grade: (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || state.grade || 1,
        next: catchUpNext(),
        fast: state.fast,
        onDone: function() {
          if (root.ThinkaClass && ThinkaClass.finishAndSignOut && ThinkaClass.session) {
            ThinkaClass.finishAndSignOut();
          }
        }
      });
    }
  }

  root.ThinkaPlayer = {
    start: start,
    // Teach → then Question (see the notes above openTeach).
    teach: function(beat, onGo) {
      return openTeach(beat, 'intro', onGo);
    },
    openGuide: function() {
      var beat = guideBeat();
      return !!beat && !teach.open && openTeach(beat, 'guide');
    },
    closeTeach: closeTeach,
    teachNext: teachNext,
    teachState: function() {
      var btn = $('xpGuide');
      var card = teach.open ? teach.beat.cards[teach.card] : null;
      return {
        open: teach.open,
        mode: teach.open ? teach.mode : '',
        card: teach.open ? teach.card + 1 : 0,
        cards: teach.open ? teach.beat.cards.length : 0,
        title: card ? card.title : '',
        points: card ? (card.points || []).map(function(p) { return p.text; }) : [],
        go: teach.open && $('xpTeachGo') ? $('xpTeachGo').textContent : '',
        guide: !!(btn && !btn.hidden && btn.isConnected),
        guideFloat: !!(btn && btn.classList.contains('is-float')),
        scene: state && state.scenes[state.index] ? state.scenes[state.index].id : ''
      };
    },
    startExercise: startExercise,
    finishExercise: finishExercise,
    catchUpNext: catchUpNext,
    SYMBOL: SYMBOL,
    stepMs: stepMs,
    explainerStars: function(wrongAttempts, hintsUsed) {
      if (root.ThinkaMetrics) {
        return ThinkaMetrics.explainerStars(wrongAttempts, hintsUsed);
      }
      if ((Number(wrongAttempts) || 0) <= 1 && (Number(hintsUsed) || 0) <= 1) {
        return 3;
      }
      if ((Number(wrongAttempts) || 0) <= 4) {
        return 2;
      }
      return 1;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
