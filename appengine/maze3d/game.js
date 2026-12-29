/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Bot's 3D Maze: the page controller.
 *
 * Blocks use the shared Thinka code blocks (common/thinka-blocks.js: same
 * colours, puzzle-piece shapes, tap / drag / reorder as the other games).
 * The guided flow is the shared one (common/thinka-tutorial.js): Level 1
 * coach, "New block!" cards, run highlights, gentle nudges, three hints,
 * the one-line mission, the "?" card and the win card with the one star rule.
 *
 * URL: ?level=N opens level N. ?fast=1 speeds up the animation (tests).
 * ?gl=0 uses the simple view (as on a laptop without WebGL).
 * Progress: localStorage maze3d<N> = '1' (the Games page counts these).
 */
(function(root) {
  'use strict';

  var M = root.Maze3DLevels;
  var T = root.ThinkaTutorial;
  var LEVELS = M.LEVELS;
  var APP = 'maze3d';
  var MAX_BLOCKS = 24;
  var QS = String(root.location.search || '');
  var FAST = /[?&]fast=1\b/.test(QS);
  var NO_GL = /[?&]gl=0\b/.test(QS);

  var state = {idx: 0, blocks: [], target: null, running: false, dirty: false, view: null, last: null};

  function $(id) { return document.getElementById(id); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function level() { return LEVELS[state.idx]; }

  function done(id) {
    try { return root.localStorage.getItem(APP + id) === '1'; } catch (e) { return false; }
  }

  function saveDone(id) {
    try { root.localStorage.setItem(APP + id, '1'); } catch (e) {}
  }

  function status(text) {
    var s = $('m3Status');
    if (s) s.textContent = text;
  }

  // ---------- level dots ----------
  function renderLevels() {
    var box = $('m3Levels');
    if (!box) return;
    box.innerHTML = '';
    LEVELS.forEach(function(lv, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'm3-dot' + (i === state.idx ? ' is-on' : '') + (done(lv.id) ? ' is-done' : '') +
          (lv.debug ? ' is-bug' : '');
      b.textContent = String(lv.id);
      b.title = 'Level ' + lv.id + ': ' + lv.title;
      b.setAttribute('aria-label', 'Level ' + lv.id + ': ' + lv.title + (done(lv.id) ? ' (done)' : ''));
      if (i === state.idx) b.setAttribute('aria-current', 'step');
      b.addEventListener('click', function() { selectLevel(i); });
      box.appendChild(b);
    });
  }

  // ---------- program ----------
  function label(type) { return M.BLOCKS[type] ? M.BLOCKS[type].label : type; }

  function buildRow(b, list, idx) {
    var info = M.BLOCKS[b.type] || {cat: 'move', icon: '•'};
    var wrap = document.createElement('div');
    wrap.className = 'm3-block m3-block--' + b.type;
    wrap.setAttribute('data-tb-cat', info.cat);
    wrap.setAttribute('data-type', b.type);
    if (T && T.tagRow) T.tagRow(wrap, b);
    var row = document.createElement('div');
    row.className = 'tb-block-row';
    var ico = document.createElement('span');
    ico.className = 'm3-ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.textContent = info.icon;
    row.appendChild(ico);
    var txt = document.createElement('span');
    txt.className = 'm3-label';
    txt.textContent = label(b.type);
    row.appendChild(txt);
    if (b.type === 'repeat') {
      var minus = document.createElement('button');
      minus.type = 'button';
      minus.className = 'm3-step';
      minus.textContent = '−';
      minus.setAttribute('aria-label', 'Fewer times');
      var num = document.createElement('span');
      num.className = 'm3-count-pill';
      num.textContent = String(b.count);
      var plus = document.createElement('button');
      plus.type = 'button';
      plus.className = 'm3-step';
      plus.textContent = '+';
      plus.setAttribute('aria-label', 'More times');
      minus.addEventListener('click', function(ev) { ev.stopPropagation(); if (state.running) return; b.count = Math.max(2, b.count - 1); edited(); });
      plus.addEventListener('click', function(ev) { ev.stopPropagation(); if (state.running) return; b.count = Math.min(9, b.count + 1); edited(); });
      row.appendChild(minus);
      row.appendChild(num);
      row.appendChild(plus);
      var times = document.createElement('span');
      times.className = 'm3-label';
      times.textContent = 'times';
      row.appendChild(times);
      var tgt = document.createElement('button');
      tgt.type = 'button';
      var on = state.target === b.body;
      tgt.className = 'tb-target-btn m3-inside' + (on ? ' is-active' : '');
      tgt.textContent = on ? 'Adding inside ✓' : '+ Add inside';
      tgt.addEventListener('click', function(ev) {
        ev.stopPropagation();
        if (state.running) return;
        state.target = state.target === b.body ? null : b.body;
        renderProgram();
      });
      row.appendChild(tgt);
    }
    var rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'm3-rm';
    rm.textContent = '×';
    rm.setAttribute('aria-label', 'Take away ' + label(b.type));
    rm.addEventListener('click', function(ev) {
      ev.stopPropagation();
      if (state.running) return;
      if (b.body && state.target === b.body) state.target = null;
      list.splice(idx, 1);
      edited();
    });
    row.appendChild(rm);
    wrap.appendChild(row);
    if (b.body) {
      var nest = document.createElement('div');
      nest.className = 'tb-nested';
      if (!b.body.length) {
        var e = document.createElement('span');
        e.className = 'm3-nest-empty';
        e.textContent = state.target === b.body ? 'Tap blocks to put them in here' : 'Tap “+ Add inside” first';
        nest.appendChild(e);
      } else {
        b.body.forEach(function(c, j) { nest.appendChild(buildRow(c, b.body, j)); });
      }
      wrap.appendChild(nest);
    }
    return wrap;
  }

  function renderProgram() {
    var box = $('m3Program');
    if (!box) return;
    if (root.ThinkaBlocks && !renderProgram.wired) {
      renderProgram.wired = true;
      root.ThinkaBlocks.register({palette: '#m3Palette', program: '#m3Program',
        getList: function() { return state.blocks; }, render: function() { if (state.running) renderProgram(); else edited(); }});
    }
    box.innerHTML = '';
    if (!state.blocks.length) {
      var emp = document.createElement('div');
      emp.className = 'tt-empty m3-empty';
      // A bouncing hand, not a sentence (Cycle 11); screen readers still hear it.
      emp.setAttribute('role', 'note');
      emp.setAttribute('aria-label', 'Your program is empty. Tap a block above to add it here.');
      box.appendChild(emp);
    } else {
      state.blocks.forEach(function(b, i) { box.appendChild(buildRow(b, state.blocks, i)); });
      if (T && T.numberRows) T.numberRows(box, ':scope > .tb-block-row');
    }
    var n = M.countBlocks(state.blocks);
    var you = $('m3You');
    if (you) you.textContent = String(n);
    if (T && T.update) T.update();
  }

  /** The child changed the program: Thinka Bot walks back to the start. */
  function edited() {
    if (state.running) return;
    if (state.dirty && state.view) state.view.reset();
    state.dirty = false;
    renderProgram();
  }

  function addBlock(kind) {
    if (state.running) return;
    if (M.countBlocks(state.blocks) >= MAX_BLOCKS) {
      status('That is a lot of blocks! Try a Repeat block.');
      return;
    }
    var dest = state.target || state.blocks;
    if (kind === 'repeat') {
      var rep = {type: 'repeat', count: 3, body: []};
      state.blocks.push(rep);       // a Repeat always goes on the main program
      state.target = rep.body;
    } else {
      dest.push({type: kind});
    }
    edited();
  }

  // ---------- palette ----------
  function updatePalette() {
    var lv = level();
    var btns = document.querySelectorAll('#m3Palette [data-add]');
    Array.prototype.forEach.call(btns, function(b) {
      var k = b.getAttribute('data-add');
      b.hidden = lv.palette.indexOf(k) === -1;
      b.classList.toggle('is-new', lv.newBlock === k);
    });
  }

  // ---------- level ----------
  function selectLevel(i) {
    if (T && T.cancelAutoAdvance) { T.cancelAutoAdvance(); T.clearRunHighlights(); }
    state.idx = Math.max(0, Math.min(LEVELS.length - 1, i));
    state.running = false;
    state.dirty = false;
    var lv = level();
    if (T && T.levelVisit) T.levelVisit(lv.id);
    state.blocks = clone(lv.starter || []);
    state.target = null;
    var chip = $('m3LevelChip');
    if (chip) chip.textContent = 'Level ' + lv.id + ' · ' + lv.title;
    var story = $('m3Story');
    if (story) story.textContent = lv.story;
    var par = $('m3Par');
    if (par) par.textContent = String(lv.par);
    if (T && T.missionLine) T.missionLine(lv.mission[0], lv.mission[1], {into: '#m3Panel', desc: '#m3Story', id: APP});
    document.body.setAttribute('data-level', String(lv.id));
    document.body.classList.toggle('m3-debug-level', !!lv.debug);
    setRunBtn();
    updatePalette();
    renderLevels();
    renderProgram();
    if (state.view) state.view.setLevel(lv);
    status('Level ' + lv.id + ': ' + lv.mission[1]);
    try {
      var url = new URL(root.location.href);
      url.searchParams.set('level', String(lv.id));
      root.history.replaceState(null, '', url.pathname + url.search);
    } catch (e) {}
  }

  function setRunBtn() {
    var b = $('m3RunBtn');
    if (!b) return;
    b.disabled = state.running;
    b.textContent = state.running ? 'Running…' : 'Run';
    b.classList.toggle('is-running', state.running);
  }

  // ---------- run ----------
  function run() {
    if (state.running) return null;
    var lv = level();
    if (T && T.cancelAutoAdvance) T.cancelAutoAdvance();
    if (T && T.clearRunHighlights) T.clearRunHighlights();
    state.target = null;
    renderProgram();
    var res = M.simulate(lv, state.blocks);
    state.last = res;
    if (T && T.noteRun) T.noteRun(res.pass, lv.id);
    if (res.empty) {
      if (T && T.showFailureNudge) T.showFailureNudge({container: '#m3Program', message: res.reason, tip: 'Start with the first step.'});
      status(res.reason);
      return res;
    }
    state.running = true;
    state.dirty = true;
    setRunBtn();
    document.body.classList.add('m3-running');
    if (!state.view) { finishRun(lv, res); return res; }
    state.view.reset();
    state.view.play(res.events, {
      onStep: function(ev) {
        if (ev.block && T && T.setRunningStep) T.setRunningStep(ev.block, '#m3Program');
      },
      onDone: function() { finishRun(lv, res); }
    });
    return res;
  }

  function finishRun(lv, res) {
    state.running = false;
    setRunBtn();
    document.body.classList.remove('m3-running');
    if (lv !== level()) return;
    var box = $('m3Program');
    if (box) Array.prototype.forEach.call(box.querySelectorAll('.is-running-step'), function(e) { e.classList.remove('is-running-step'); });
    if (res.pass) {
      saveDone(lv.id);
      renderLevels();
      if (T && T.win) T.win();
      var idx = state.idx;
      var last = idx >= LEVELS.length - 1;
      status('Level ' + lv.id + ' done!');
      if (T && T.showWinAutoAdvance) {
        T.showWinAutoAdvance({
          level: lv.id, nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
          blocks: res.blocks, par: lv.par, app: APP, host: '#m3StageWrap',
          cheer: last ? 'Thinka Bot is home! You beat every level.' : 'Yay! Level ' + lv.id + ' done!',
          finalNote: 'Every level done. You are a 3D coding star!',
          onNext: function() { selectLevel(idx + 1); }
        });
      }
    } else {
      if (T && T.showFailureNudge) {
        // Fix-it levels: the stop is a clue, the bug is usually a little earlier.
        var tip = lv.debug ? 'Look at the blocks just before the purple one.' : res.tip;
        T.showFailureNudge({stepEl: res.failBlock, container: '#m3Program', message: res.reason, tip: tip});
      }
      status(res.reason);
    }
  }

  // ---------- guided flow ----------
  var TEAL = '#1DB7A6', BERRY = '#C5467E', GREEN = '#22A66B', VIOLET = '#8B6CF6';
  function chip(k) { return '#m3Palette [data-add="' + k + '"]'; }
  var MECHANICS = {
    2: {badge: 'New block!', icon: 'turn', title: 'Turns',
      diagram: [{b: 'Turn right', c: BERRY}, '=', 'spin on the spot'],
      target: chip('right'), tip: 'Turns are here!'},
    3: {badge: 'New block!', icon: 'jump', title: 'Jump',
      diagram: [{b: 'Jump', c: GREEN}, '=', 'hop over 1 square'],
      target: chip('jump'), tip: 'Tap “Jump”!'},
    5: {badge: 'New block!', icon: 'star', title: 'Pick up',
      diagram: [{b: 'Pick up', c: GREEN}, '=', 'get the star'],
      target: chip('pickup'), tip: 'Tap “Pick up”!'},
    6: {badge: 'New block!', icon: 'repeat', title: 'Repeat',
      diagram: [{b: 'Repeat 4', c: VIOLET}, '[', {b: 'Move forward', c: TEAL}, ']', '= 4 moves'],
      target: chip('repeat'), tip: 'Tap “Repeat” first!'},
    8: {badge: 'New rule!', icon: 'check', title: 'Fix the bug',
      diagram: ['Run', '→', 'watch', '→', 'change 1 block'],
      target: '#m3RunBtn', tip: 'Press Run and watch!'},
    9: {badge: 'New block!', icon: 'bolt', title: 'Button',
      diagram: [{b: 'Press button', c: GREEN}, '=', 'bridge up!'],
      target: chip('press'), tip: 'Tap “Press button”!'}
  };


  function mountCoach() {
    if (!T || !T.mount) return;
    function at(i, type) { var b = state.blocks[i]; return !!b && b.type === type; }
    T.mount({
      id: APP,
      direct: false,   // not redesigned this cycle (Cycle 11)
      panel: '#m3Panel',
      active: function() { return state.idx === 0; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return level().id; },
      goalPreview: {icon: 'flag', text: 'Goal: walk to the flag'},
      mechanics: MECHANICS,
      program: '#m3Program',
      stage: '#m3StageWrap',
      levelNav: '#m3Levels',
      resetButtons: '#m3ResetBtn',
      runButton: '#m3RunBtn',
      steps: [
        {say: 'The flag is 3 squares away. Tap “Move forward”.', target: chip('forward'),
          done: function() { return at(0, 'forward'); }},
        {say: 'One square done! Tap “Move forward” again.', target: chip('forward'),
          done: function() { return at(1, 'forward'); }},
        {say: 'One more square to go. Tap it once more.', target: chip('forward'),
          done: function() { return at(2, 'forward'); }}
      ],
      detour: function() {
        if (state.blocks.length <= 3) return null;
        return {say: 'That is one too many. Tap × to take one away.',
          target: function() { var r = document.querySelectorAll('#m3Program > .m3-block'); var e = r[r.length - 1]; return e && e.querySelector('.m3-rm'); }};
      },
      run: {target: '#m3RunBtn', say: 'Now press Run and watch Thinka Bot walk home!'},
      next: {say: '🎉 You did it! Thinka Bot is home.'}
    });
  }

  function wire() {
    var pal = $('m3Palette');
    if (pal) {
      pal.addEventListener('click', function(ev) {
        var b = ev.target.closest('[data-add]');
        if (!b) return;
        if (root.ThinkaBlocks && root.ThinkaBlocks.justDragged && root.ThinkaBlocks.justDragged(b)) return;
        addBlock(b.getAttribute('data-add'));
      });
    }
    var runBtn = $('m3RunBtn');
    if (runBtn) runBtn.addEventListener('click', run);
    var reset = $('m3ResetBtn');
    if (reset) reset.addEventListener('click', function() {
      if (state.running) return;
      if (T && T.clearRunHighlights) T.clearRunHighlights();
      state.blocks = clone(level().starter || []);
      state.target = null;
      state.dirty = true;
      edited();
    });
    if (T && T.hintButton) {
      T.hintButton({button: '#m3HintBtn', glowFor: chip,
        level: function() { return level().id; },
        hints: function() { return level().hints; }});
    }
    if (T && T.helpButton) {
      T.helpButton({near: '#m3HintBtn', place: 'after',
        level: function() { return level().id; },
        howTo: {title: 'How to play', steps: [
          {icon: '👆', text: 'Tap blocks to build a plan for Thinka Bot.'},
          {icon: '🔢', text: 'Thinka Bot does the blocks in order, top to bottom.'},
          {icon: '▶️', text: 'Press Run and watch Thinka Bot go!'}
        ]}});
    }
    document.addEventListener('keydown', function(ev) {
      if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) run();
    });
  }

  function mountView() {
    var host = $('m3Stage');
    var view = null;
    if (!NO_GL && root.Maze3DWorld) {
      try { view = root.Maze3DWorld.create(host, {fast: FAST, onLost: useFlat}); } catch (e) { view = null; }
    }
    if (!view) view = makeFlat(host);
    state.view = view;
    document.body.setAttribute('data-view', view ? view.mode : 'none');
  }

  function makeFlat(host) {
    var v = null;
    try { v = root.Maze3DFlat ? root.Maze3DFlat.create(host, {fast: FAST}) : null; } catch (e) { v = null; }
    var note = $('m3FlatNote');
    if (note) note.hidden = false;
    if (!v) {
      host.innerHTML = '<div class="m3-nogl">Thinka Bot needs a newer browser to show this world.<br>Your blocks still run: press Run!</div>';
    }
    return v;
  }

  function useFlat() {
    var host = $('m3Stage');
    if (state.view && state.view.destroy) state.view.destroy();
    state.view = makeFlat(host);
    document.body.setAttribute('data-view', state.view ? state.view.mode : 'none');
    if (state.view) state.view.setLevel(level());
    state.running = false;
    setRunBtn();
  }

  function startLevel() {
    var m = /[?&]level=(\d+)/.exec(QS);
    if (m) return Math.max(0, Math.min(LEVELS.length - 1, Number(m[1]) - 1));
    for (var i = 0; i < LEVELS.length; i++) if (!done(LEVELS[i].id)) return i;
    return 0;
  }

  /** Grades 1–3 see less text (signed-in grade, or ?grade=1–3 for testing). */
  function markYoung() {
    var m = /[?&]grade=([1-9])\b/.exec(QS);
    var s = root.ThinkaClass && root.ThinkaClass.session;
    var g = m ? Number(m[1]) : (s && Number(s.grade)) || 0;
    document.body.classList.toggle('m3-young', g >= 1 && g <= 3);
  }

  function init() {
    markYoung();
    root.setTimeout(markYoung, 1500);
    mountView();
    wire();
    selectLevel(startLevel());
    mountCoach();
  }

  root.ThinkaMaze3D = {
    LEVELS: LEVELS,
    selectLevel: selectLevel,
    run: run,
    addBlock: addBlock,
    loadSolution: function() {
      if (state.running) return;
      state.blocks = clone(level().solution);
      state.target = null;
      state.dirty = true;
      edited();
    },
    setProgram: function(list) {
      if (state.running) return;
      state.blocks = clone(list || []);
      state.target = null;
      state.dirty = true;
      edited();
    },
    program: function() { return clone(state.blocks); },
    view: function() { return state.view; },
    state: function() {
      var v = state.view && state.view.debug ? state.view.debug() : {mode: 'none'};
      return {level: level().id, idx: state.idx, running: state.running, blocks: M.countBlocks(state.blocks),
        program: clone(state.blocks), last: state.last ? {pass: state.last.pass, reason: state.last.reason} : null,
        view: v, done: LEVELS.filter(function(lv) { return done(lv.id); }).length};
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
