/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest (the 3D world, formerly "Thinka Bot's 3D Maze"): the page
 * controller.
 *
 * Blocks use the shared Thinka code blocks (common/thinka-blocks.js: same
 * colours, puzzle-piece shapes, tap / drag / reorder as the other games).
 * The guided flow is the shared one (common/thinka-tutorial.js): Level 1
 * coach, "New block!" cards, run highlights, gentle nudges, three hints,
 * the one-line mission, the "?" card and the win card with the one star rule.
 * Since Cycle 13 the coach, goal line and "New block!" cards run on the game
 * screen (direct mode); the left panel holds only blocks, program, controls.
 * A level's first visit opens with a short camera sweep from Thinka Bot over
 * the board to the flag, never along the answer (any tap ends it; never on
 * a retry).
 *
 * URL: ?id=<name> opens a level by its stable name (karoo-two-steps; for
 * links after a lesson), ?level=N by its number. With neither, the next
 * level not done. The header shows the level's section (its own levels,
 * for the child's grade) and "← Map" goes back to that section on the
 * Thinka Quest world map (quest.html). A level in a section the Teacher has
 * closed sends a child back to the map (common/quest_gate.js).
 * ?fast=1 speeds up the animation (tests).
 * ?gl=0 uses the simple view (as on a laptop without WebGL).
 * ?fly=0 / ?fly=1 turn the fly-over off / on (?fast=1 turns it off).
 * Progress: localStorage maze3d<N> = '1' (the Games page counts these).
 *
 * Cycle 17 (the 2D maze is retired): ?lesson=N marks a visit from a lesson
 * (the lesson's old 2D maze link now opens its Quest port): the header says
 * "← Lesson" and goes back to that lesson, a win marks the lesson's
 * exercise done, and the last level's button says "Lesson →". The page
 * tells the Teacher's live board where the child is (ThinkaMetrics: section,
 * level, runs that did not work yet). Old 2D maze progress is copied onto
 * the ported levels first (common/quest_legacy.js). ?custom=<id> plays a
 * maze made in the Maze Maker (quest-maker.html, maze3d/maker.js), checked
 * again by the level checker's rules before it opens; its progress is kept
 * apart from the Quest levels.
 *
 * Cycle 16: blocks that hold blocks (Repeat, Repeat until, If path, If /
 * else) can sit inside each other as deep as the level allows
 * (Maze3DLevels.maxDepth); an If starts with no way picked, so the child
 * taps an arrow. The header's level dots open the same way as the picker:
 * done levels and the next one (a Teacher can open any). New blocks and
 * new things (keys, warp pads) arrive with a "New block!" / "New thing!"
 * card on the game screen and a hand on the one thing to tap.
 */
(function(root) {
  'use strict';

  var M = root.Maze3DLevels;
  var T = root.ThinkaTutorial;
  var LEVELS = M.LEVELS;
  var APP = 'maze3d';
  var LIM = M.LIMITS;   // shared with the level checker (build/quest_check.js)
  var MAX_BLOCKS = LIM.maxBlocks;
  var QS = String(root.location.search || '');
  var FAST = /[?&]fast=1\b/.test(QS);
  var NO_GL = /[?&]gl=0\b/.test(QS);
  var FLY_PARAM = (/[?&]fly=([01])\b/.exec(QS) || [])[1];
  var FLY_KEY = 'thinkaQuestFlown';
  var LESSON = Number((/[?&]lesson=(\d{1,2})\b/.exec(QS) || [])[1]) || 0;
  var CUSTOM = (/[?&]custom=([A-Za-z0-9_-]{1,80})/.exec(QS) || [])[1] || '';
  var FROM_MAKER = /[?&]from=maker\b/.test(QS);

  var state = {idx: 0, blocks: [], target: null, running: false, dirty: false, view: null, last: null, flownHere: {},
    made: null, opened: 0, runs: 0, liveAt: 0};

  function $(id) { return document.getElementById(id); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  /** The level on screen: a Quest level, or a maze made in the Maze Maker. */
  function level() { return state.made ? state.made.lv : LEVELS[state.idx]; }

  function done(id) {
    if (state.made && id === state.made.lv.id) return false;
    try { return root.localStorage.getItem(APP + id) === '1'; } catch (e) { return false; }
  }

  function saveDone(id) {
    if (state.made) return;
    try { root.localStorage.setItem(APP + id, '1'); } catch (e) {}
  }

  /**
   * The lesson this visit came from (?lesson=N): the exact lesson page that
   * opened it (kept for this tab, so a reload still finds it), or else that
   * week's exercise page.
   */
  function lessonHref() {
    var key = 'thinkaQuestLessonBack_' + LESSON;
    var back = '';
    try {
      var ref = String(document.referrer || '');
      var m = /\/(lesson-play\.html\?[^#]*)$/.exec(ref);
      if (m && ref.indexOf(root.location.origin + '/') === 0 && new RegExp('[?&]week=' + LESSON + '(&|$)').test(m[1])) {
        back = m[1];
        root.sessionStorage.setItem(key, back);
      } else {
        back = root.sessionStorage.getItem(key) || '';
      }
    } catch (e) { back = ''; }
    return back || 'lesson-play.html?week=' + LESSON + '&part=exercise';
  }

  // ---------- the Teacher's live board (Cycle 17) ----------
  /** "Thinka Quest · Karoo Trails 3" for the live board. */
  function whereWords(lv) {
    if (state.made) return 'Thinka Quest · Maze Maker';
    var sec = M.sectionOf ? M.sectionOf(lv) : null;
    return 'Thinka Quest · ' + (sec ? sec.name : 'Level') + ' ' + placeInSection(lv);
  }
  function saveLive(extra) {
    var TM = root.ThinkaMetrics;
    if (!TM || !TM.saveLive) return;
    var lv = level();
    var sec = !state.made && M.sectionOf ? M.sectionOf(lv) : null;
    var info = {week: LESSON, part: LESSON ? 'exercise' : 'quest', scene: whereWords(lv), sceneIndex: 0, sceneTotal: 0,
      status: 'working', label: 'Thinka Quest · ' + (state.made ? 'Maze Maker: ' + lv.title : (sec ? sec.name : '')),
      level: state.made ? '' : placeInSection(lv) + ': ' + lv.title};
    for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) info[k] = extra[k];
    try { TM.saveLive(info); } catch (e) {}
    state.liveAt = Date.now();
  }
  /** Still here and working (a program edit), at most every 20 seconds. */
  function touchLive() {
    if (Date.now() - state.liveAt > 20000) saveLive({});
  }

  function status(text) {
    var s = $('m3Status');
    if (s) s.textContent = text;
  }

  // ---------- sections ----------
  /** The child's grade (signed in, or ?grade= for testing); 0 = not known. */
  function grade() {
    var m = /[?&]grade=([1-9])\b/.exec(QS);
    var s = root.ThinkaClass && root.ThinkaClass.session;
    return m ? Number(m[1]) : (s && Number(s.grade)) || 0;
  }
  function teacher() { return !!(root.ThinkaQuestGate && root.ThinkaQuestGate.teacherPreview()); }

  /** The levels of this level's section that this child plays, in order. */
  function sectionList(lv) {
    lv = lv || level();
    if (state.made) return [state.made.lv];
    var list = M.sectionLevels ? M.sectionLevels(lv.theme) : LEVELS;
    if (!teacher() && M.forGrade) {
      var mine = M.forGrade(list, grade());
      if (mine.indexOf(lv) !== -1) list = mine;
    }
    return list;
  }
  function placeInSection(lv) { return sectionList(lv).indexOf(lv) + 1; }

  /**
   * May this level's dot be opened? Like the level picker (quest.html): the
   * first level, done levels and the one after a done level; the level on
   * screen; any level for a Teacher.
   */
  function dotOpen(list, i, cur) {
    if (teacher() || list[i] === cur) return true;
    return i === 0 || done(list[i].id) || done(list[i - 1].id);
  }

  // ---------- level dots ----------
  /** The section's levels, numbered 1..n (at most 9 dots around the current one). */
  function renderLevels() {
    var box = $('m3Levels');
    if (!box) return;
    box.innerHTML = '';
    var cur = level();
    var list = sectionList(cur);
    var at = list.indexOf(cur);
    var from = Math.max(0, Math.min(at - 4, list.length - 9));
    list.slice(from, from + 9).forEach(function(lv, k) {
      var n = from + k + 1;
      var i = LEVELS.indexOf(lv);
      var open = dotOpen(list, from + k, cur);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'm3-dot' + (lv === cur ? ' is-on' : '') + (done(lv.id) ? ' is-done' : '') +
          (lv.debug ? ' is-bug' : '') + (open ? '' : ' is-locked');
      b.textContent = String(n);
      b.setAttribute('data-id', String(lv.id));
      b.title = open ? 'Level ' + n + ': ' + lv.title : 'Level ' + n + ' opens after level ' + (n - 1);
      b.setAttribute('aria-label', 'Level ' + n + ': ' + lv.title + (done(lv.id) ? ' (done)' : '') + (open ? '' : ' (locked)'));
      if (lv === cur) b.setAttribute('aria-current', 'step');
      if (!open) {
        b.disabled = true;
        b.setAttribute('aria-disabled', 'true');
      } else {
        b.addEventListener('click', function() { selectLevel(i); });
      }
      box.appendChild(b);
    });
    var sec = !state.made && M.sectionOf ? M.sectionOf(cur) : null;
    var back = document.querySelector('.m3-back');
    if (back) {
      // The way back: the Maze Maker, the lesson this visit came from, or the section's map.
      if (state.made) { back.setAttribute('href', 'quest-maker.html'); back.textContent = '← Maze Maker'; }
      else if (LESSON) { back.setAttribute('href', lessonHref()); back.textContent = '← Lesson'; }
      else if (sec) back.setAttribute('href', 'quest.html?section=' + sec.id);
      back.setAttribute('data-way', state.made ? 'maker' : (LESSON ? 'lesson' : 'map'));
    }
    var name = $('m3Section');
    // A made maze shows its own name (the back link already says Maze Maker).
    if (name && (sec || state.made)) name.textContent = state.made ? cur.title : sec.name;
  }

  // ---------- program ----------
  function label(type) {
    if (M.BLOCKS[type]) return M.BLOCKS[type].label;
    var P = root.ThinkaQuestPlatform;
    return (P && P.BLOCKS[type]) ? P.BLOCKS[type].label : type;
  }

  var SIDE_ICON = {left: '⬅', ahead: '⬆', right: '➡'};
  var SIDE_SAY = {left: 'left', ahead: 'ahead', right: 'right'};

  /** "+ Add inside" for one slot of a block (its body, or the else part). */
  function insideButton(slot) {
    var tgt = document.createElement('button');
    tgt.type = 'button';
    var on = state.target === slot;
    tgt.className = 'tb-target-btn m3-inside' + (on ? ' is-active' : '');
    // Short words, so a block's row (and its × button) stays on one line.
    tgt.textContent = on ? 'Inside ✓' : '+ Inside';
    tgt.setAttribute('aria-label', on ? 'Adding blocks inside this block' : 'Add blocks inside this block');
    tgt.addEventListener('click', function(ev) {
      ev.stopPropagation();
      if (state.running) return;
      state.target = state.target === slot ? null : slot;
      renderProgram();
    });
    return tgt;
  }

  /** The three ways an If block can look. None is picked until the child taps one. */
  function sidePicker(b) {
    var box = document.createElement('span');
    box.className = 'm3-sides' + (b.side ? '' : ' needs-pick');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Which way to look');
    M.SIDES.forEach(function(side) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'm3-side' + (b.side === side ? ' is-on' : '');
      btn.textContent = SIDE_ICON[side];
      btn.setAttribute('data-side', side);
      btn.setAttribute('aria-pressed', b.side === side ? 'true' : 'false');
      btn.setAttribute('aria-label', 'Path ' + SIDE_SAY[side]);
      btn.addEventListener('click', function(ev) {
        ev.stopPropagation();
        if (state.running) return;
        b.side = side;
        edited();
      });
      box.appendChild(btn);
    });
    return box;
  }

  /** The slot under a block that holds blocks (its body or its else part). */
  function nestBox(slot) {
    var nest = document.createElement('div');
    nest.className = 'tb-nested';
    if (!slot.length) {
      var e = document.createElement('span');
      e.className = 'm3-nest-empty tb-empty';   // a hint, not a block (thinka-blocks skips tb-empty)
      e.textContent = state.target === slot ? 'Tap blocks to put them in here' : 'Tap “+ Inside” first';
      nest.appendChild(e);
    } else {
      slot.forEach(function(c, j) { nest.appendChild(buildRow(c, slot, j)); });
    }
    return nest;
  }

  function buildRow(b, list, idx) {
    var info = M.BLOCKS[b.type] || (root.ThinkaQuestPlatform && root.ThinkaQuestPlatform.BLOCKS[b.type]) || {cat: 'move', icon: '•'};
    var wrap = document.createElement('div');
    // The shared block look from the start (thinka-blocks only styles a
    // block's first slot, so blocks in an "else" part need it here too).
    wrap.className = 'm3-block m3-block--' + b.type + ' tb-block tb-cat--' + info.cat + (b.body ? ' tb-block--c' : '');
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
      minus.addEventListener('click', function(ev) { ev.stopPropagation(); if (state.running) return; b.count = Math.max(LIM.repeatMin, b.count - 1); edited(); });
      plus.addEventListener('click', function(ev) { ev.stopPropagation(); if (state.running) return; b.count = Math.min(LIM.repeatMax, b.count + 1); edited(); });
      row.appendChild(minus);
      row.appendChild(num);
      row.appendChild(plus);
      var times = document.createElement('span');
      times.className = 'm3-label';
      times.textContent = 'times';
      row.appendChild(times);
    }
    if (b.type === 'if' || b.type === 'ifelse') row.appendChild(sidePicker(b));
    // "+ Inside" fits on Repeat until's row; Repeat and If keep their × on
    // the first line and get "+ Inside" on a short line of its own.
    var ownLine = b.body && b.type !== 'until';
    if (b.body && !ownLine) row.appendChild(insideButton(b.body));
    var rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'm3-rm';
    rm.textContent = '×';
    rm.setAttribute('aria-label', 'Take away ' + label(b.type));
    rm.addEventListener('click', function(ev) {
      ev.stopPropagation();
      if (state.running) return;
      list.splice(idx, 1);
      if (state.target && !depthOfList(state.blocks, state.target, 1)) state.target = null;
      edited();
    });
    row.appendChild(rm);
    wrap.appendChild(row);
    if (ownLine) {
      var insideRow = document.createElement('div');
      insideRow.className = 'm3-inside-row';
      insideRow.appendChild(insideButton(b.body));
      wrap.appendChild(insideRow);
    }
    if (b.body) wrap.appendChild(nestBox(b.body));
    if (b.type === 'ifelse') {
      var elseRow = document.createElement('div');
      elseRow.className = 'm3-else-row';
      var word = document.createElement('span');
      word.className = 'm3-label';
      word.textContent = 'else';
      elseRow.appendChild(word);
      elseRow.appendChild(insideButton(b.other));
      wrap.appendChild(elseRow);
      var other = nestBox(b.other);
      other.classList.add('m3-nest-else');
      wrap.appendChild(other);
    }
    return wrap;
  }

  /** How deep a list sits in the program (1 = the main program, 0 = not in it). */
  function depthOfList(list, slot, d) {
    if (list === slot) return d;
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var got = (b.body && depthOfList(b.body, slot, d + 1)) || (b.other && depthOfList(b.other, slot, d + 1));
      if (got) return got;
    }
    return 0;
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
    syncSpot();
  }

  /** The child changed the program: Thinka Bot walks back to the start. */
  function edited() {
    if (state.running) return;
    if (state.dirty && state.view) state.view.reset();
    state.dirty = false;
    renderProgram();
    touchLive();
  }

  function addBlock(kind) {
    if (state.running) return;
    if (M.countBlocks(state.blocks) >= MAX_BLOCKS) {
      status('That is a lot of blocks! Try a Repeat block.');
      return;
    }
    var dest = state.target || state.blocks;
    var at = state.target ? depthOfList(state.blocks, state.target, 1) : 1;
    if (!at) { state.target = null; dest = state.blocks; at = 1; }
    if (M.CONTAINERS[kind]) {
      // A block that holds blocks goes where the child is adding, if the
      // level allows that deep (else on the main program), then opens.
      if (at > M.maxDepth(level())) dest = state.blocks;
      var box = {type: kind, body: []};
      if (kind === 'repeat') box.count = LIM.repeatDefault;
      if (kind === 'ifelse') box.other = [];
      dest.push(box);
      state.target = box.body;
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

  // ---------- level fly-over (Cycle 13) ----------
  // The first time a level opens (this visit), the camera sweeps from
  // Thinka Bot over the board to the flag, then settles. Never on a retry.
  function flown() {
    try { return JSON.parse(root.sessionStorage.getItem(FLY_KEY) || '[]'); } catch (e) { return []; }
  }
  function markFlown(id) {
    var list = flown();
    if (list.indexOf(id) === -1) list.push(id);
    try { root.sessionStorage.setItem(FLY_KEY, JSON.stringify(list)); } catch (e) {}
    state.flownHere[id] = true;
  }
  function flyWanted(lv) {
    if (FLY_PARAM === '0') return false;
    if (FLY_PARAM !== '1') {
      if (FAST) return false;
      try { if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) {}
    }
    if (state.flownHere[lv.id]) return false;
    return flown().indexOf(lv.id) === -1;
  }
  /**
   * Where the fly-over starts and ends: Thinka Bot's square and the flag's.
   * Only these two (Cycle 14): the camera sweeps over the whole board, so
   * the opening never traces the answer.
   */
  function flyCells(lv) {
    return [{x: lv.start[0], y: lv.start[1], h: M.cellAt(lv, lv.start[0], lv.start[1]).h},
      {x: lv.goal[0], y: lv.goal[1], h: M.cellAt(lv, lv.goal[0], lv.goal[1]).h}];
  }
  function startFly(lv) {
    if (!state.view || !state.view.flyOver || !flyWanted(lv)) return false;
    markFlown(lv.id);
    var ok = state.view.flyOver(flyCells(lv), function() {
      document.body.classList.remove('m3-flying');
      if (T && T.update) T.update();
      handForNew();
    });
    if (ok) document.body.classList.add('m3-flying');
    return ok;
  }
  /** Any tap or key ends the fly-over. */
  function skipFly() {
    if (state.view && state.view.skipFly && state.view.flyState && state.view.flyState().on) state.view.skipFly();
  }

  // ---------- level ----------
  function selectLevel(i) {
    clearSurpriseReveal();
    if (T && T.cancelAutoAdvance) { T.cancelAutoAdvance(); T.clearRunHighlights(); }
    state.idx = Math.max(0, Math.min(LEVELS.length - 1, i));
    state.running = false;
    state.dirty = false;
    var lv = level();
    if (T && T.levelVisit) T.levelVisit(lv.id);
    state.blocks = clone(lv.starter || []);
    state.target = null;
    // A level in a section the Teacher closed, or a world this grade cannot
    // see: back to the map (never for a Teacher). Lesson links only name
    // levels the lesson's grade can play.
    if (!state.made && root.ThinkaQuestGate && !root.ThinkaQuestGate.isOpen(lv.theme)) {
      try { root.location.replace('quest.html'); } catch (e) {}
      return;
    }
    if (!state.made && !teacher() && M.sectionVisible && !M.sectionVisible(lv.theme, grade(), false)) {
      try { root.location.replace('quest.html'); } catch (e) {}
      return;
    }
    if (!state.made && !teacher() && grade() && lv.grades && lv.grades.length && lv.grades.indexOf(grade()) === -1) {
      try { root.location.replace('quest.html'); } catch (e) {}
      return;
    }
    var chip = $('m3LevelChip');
    if (chip) chip.textContent = 'Level ' + placeInSection(lv) + ' · ' + lv.title;
    document.body.setAttribute('data-look', lv.theme);
    var story = $('m3Story');
    if (story) story.textContent = lv.story;
    var par = $('m3Par');
    if (par) par.textContent = String(lv.par);
    var parWord = $('m3ParWord');
    if (parWord) parWord.textContent = lv.par === 1 ? 'block' : 'blocks';
    if (T && T.missionLine) T.missionLine(lv.mission[0], lv.mission[1], {into: '#m3Panel', desc: '#m3Story', id: APP});
    document.body.setAttribute('data-level', String(lv.id));
    document.body.classList.toggle('m3-debug-level', !!lv.debug);
    setRunBtn();
    updatePalette();
    renderLevels();
    renderProgram();
    var want = lv.mapType === 'platform2d' ? 'platform' : null;
    if (!state.view || (want && state.view.mode !== 'platform') || (!want && state.view.mode === 'platform')) {
      mountView(lv);
    }
    if (state.view) state.view.setLevel(lv);
    if (!startFly(lv)) handForNew();
    status('Level ' + (state.made ? 1 : placeInSection(lv)) + ': ' + lv.mission[1]);
    state.opened = Date.now();
    state.runs = 0;
    saveLive({stuckCount: 0, needsHelp: false, stars: 0});
    if (!state.made) try {
      var url = new URL(root.location.href);
      url.searchParams.delete('level');
      url.searchParams.set('id', lv.key);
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
    skipFly();
    var lv = level();
    if (T && T.cancelAutoAdvance) T.cancelAutoAdvance();
    if (T && T.clearRunHighlights) T.clearRunHighlights();
    state.target = null;
    renderProgram();
    var rules = (lv.mapType === 'platform2d' && root.ThinkaQuestPlatform) ? root.ThinkaQuestPlatform : M;
    var res = rules.simulate(lv, state.blocks);
    state.last = res;
    state.runs++;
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
    if (res.pass && state.made) {
      if (T && T.win) T.win();
      var who = state.made.rec && state.made.rec.author;
      status('You did it!');
      saveLive({stuckCount: 0, needsHelp: false});
      if (T && T.showWinAutoAdvance) {
        T.showWinAutoAdvance({
          level: lv.key, nextLevel: null, isFinal: true, blocks: res.blocks, par: lv.par, app: APP + '-made', host: '#m3StageWrap',
          cheer: FROM_MAKER ? 'Your maze works!' : (who ? 'You solved ' + who + '’s maze!' : 'You solved it!'),
          finalNote: FROM_MAKER ? 'Change it, or share it with a friend.' : 'Make a maze for a friend next!',
          finalLabel: 'Maze Maker →',
          onWhatsNext: function() { root.location.href = 'quest-maker.html'; }
        });
      }
      return;
    }
    if (res.pass) {
      saveDone(lv.id);
      renderLevels();
      if (T && T.win) T.win();
      maybeSurprise(lv, res);
      if (LESSON) {
        // A level from a lesson counts as that lesson's exercise (as the 2D maze did).
        try {
          var lk = 'thinkaLesson_t1w' + LESSON + '_exercise';
          if (root.localStorage.getItem(lk) !== '1') root.localStorage.setItem(lk, '1');
        } catch (e) {}
      }
      // Next: the next level in this section; the last one goes back to the map.
      var list = sectionList(lv);
      var at = list.indexOf(lv);
      var nextLv = at >= 0 && at < list.length - 1 ? list[at + 1] : null;
      var last = !nextLv;
      var sec = M.sectionOf ? M.sectionOf(lv) : null;
      var n = placeInSection(lv);
      status('Level ' + n + ' done!');
      if (T && T.showWinAutoAdvance) {
        T.showWinAutoAdvance({
          level: lv.id, nextLevel: last ? null : nextLv.id, isFinal: last,
          blocks: res.blocks, par: lv.par, app: APP, host: '#m3StageWrap',
          cheer: last ? (sec ? sec.name + ' done!' : 'You beat every level!') : 'Yay! Level ' + n + ' done!',
          finalNote: LESSON ? 'Now back to your lesson.' : (lv.home ? 'Thinka Bot is home! Pick a new world on the map.' : 'Pick a new world on the map.'),
          finalLabel: LESSON ? 'Lesson →' : 'Map →',
          onWhatsNext: function() { root.location.href = LESSON ? lessonHref() : 'quest.html' + (sec ? '?section=' + sec.id : ''); },
          onNext: function() { selectLevel(LEVELS.indexOf(nextLv)); }
        });
      }
      var got = 0;
      try { got = Number((JSON.parse(root.localStorage.getItem('thinkaBestStars_' + APP) || '{}'))[lv.id]) || 1; } catch (e) { got = 1; }
      if (LESSON && root.ThinkaMetrics && root.ThinkaMetrics.exerciseDone) {
        // The lesson's exercise result for the Teacher's reports (like the 2D maze's).
        try {
          root.ThinkaMetrics.exerciseDone({week: LESSON, attempts: state.runs, stars: got, game: 'quest', level: lv.key,
            timeSec: state.opened ? Math.max(0, Math.round((Date.now() - state.opened) / 1000)) : 0,
            scene: whereWords(lv), finishedLesson: true, accuracy: 100});
        } catch (e) {}
      }
      saveLive({stuckCount: 0, needsHelp: false, stars: got, status: LESSON ? 'done' : 'working'});
    } else {
      // A run that did not work yet: three in a row and the live board says "Needs help".
      var TMx = root.ThinkaMetrics;
      var cur = TMx && TMx.read ? (TMx.read(TMx.LIVE_KEY) || {}) : {};
      saveLive({stuckCount: (Number(cur.stuckCount) || 0) + 1});
      if (T && T.showFailureNudge) {
        // Fix-it levels: the stop is a clue, the bug is usually a little earlier.
        var tip = lv.debug ? 'Look at the blocks just before the purple one.' : res.tip;
        T.showFailureNudge({stepEl: res.failBlock, container: '#m3Program', message: res.reason, tip: tip});
      }
      status(res.reason);
    }
  }

  function youngGrade() {
    var g = 0;
    try {
      g = Number((root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) ||
          (root.localStorage && (localStorage.getItem('thinkaPref_grade') || localStorage.getItem('thinkaLessonGrade'))) ||
          (/[?&]grade=(\d)/.exec(QS) || [])[1] || 0);
    } catch (e) {}
    return g >= 1 && g <= 3;
  }

  var surpriseTimer = null;

  function clearSurpriseReveal() {
    if (surpriseTimer) root.clearTimeout(surpriseTimer);
    surpriseTimer = null;
    if (typeof document === 'undefined' || !document.body) return;
    var host = document.getElementById('thinkaSurpriseReveal');
    if (host) host.hidden = true;
    document.body.classList.remove('surprise-reveal-open');
  }

  function showSurpriseReveal(badges) {
    if (!badges || !badges.length || typeof document === 'undefined') return;
    clearSurpriseReveal();
    var host = document.getElementById('thinkaSurpriseReveal');
    if (!host) {
      host = document.createElement('div');
      host.id = 'thinkaSurpriseReveal';
      host.className = 'surprise-reveal';
      host.setAttribute('role', 'dialog');
      host.setAttribute('aria-modal', 'true');
      host.setAttribute('aria-label', 'Surprise badge');
      document.body.appendChild(host);
    }
    var index = 0;
    var ended = false;

    function close() {
      if (ended) return;
      index++;
      if (index < badges.length) {
        show();
        return;
      }
      ended = true;
      clearSurpriseReveal();
      if (T && T.restartWinAfterSurprise) T.restartWinAfterSurprise();
    }

    function show() {
      var badge = badges[index];
      if (surpriseTimer) root.clearTimeout(surpriseTimer);
      var art = (root.ThinkaRewards && ThinkaRewards.icon) ? ThinkaRewards.icon(badge.id, true) : '';
      var young = youngGrade();
      host.innerHTML = '<div class="surprise-reveal-card">' + art +
          '<strong>' + (young ? 'You found it!' : 'Surprise badge!') + '</strong>' +
          '<span>' + badge.name + '</span>' +
          '<button type="button" class="surprise-reveal-go">Yay!</button></div>';
      host.hidden = false;
      document.body.classList.add('surprise-reveal-open');
      var go = host.querySelector('.surprise-reveal-go');
      go.onclick = close;
      try { go.focus({preventScroll: true}); } catch (e) {}
      if (FAST) surpriseTimer = root.setTimeout(close, 2400);
    }

    host.onclick = function(ev) { if (ev.target === host) close(); };
    show();
  }

  function maybeSurprise(lv, res) {
    var S = root.ThinkaQuestSurprise;
    if (!S || !lv || state.made) return;
    var got = S.earnedOnRun(lv, state.blocks, res, {runs: state.runs});
    var fresh = S.award(got);
    if (root.ThinkaRewards && ThinkaRewards.persist) ThinkaRewards.persist();
    if (fresh.length) showSurpriseReveal(fresh.map(function(id) { return S.byId(id); }));
  }

  // ---------- guided flow ----------
  var TEAL = '#1DB7A6', BERRY = '#C5467E', GREEN = '#22A66B', VIOLET = '#8B6CF6';
  function chip(k) { return '#m3Palette [data-add="' + k + '"]'; }
  var LOGIC = '#4C8DF6', AMBER = '#F2A23A';
  var MECH_BY_KEY = {
    'karoo-round-the-corner': {badge: 'New block!', icon: 'turn', title: 'Turns',
      diagram: [{b: 'Turn right', c: BERRY}, '=', 'spin on the spot'],
      target: chip('right'), tip: 'Turns are here!'},
    'fynbos-hop-the-gap': {badge: 'New block!', icon: 'jump', title: 'Jump',
      diagram: [{b: 'Jump', c: GREEN}, '=', 'hop over 1 square'],
      target: chip('jump'), tip: 'Tap “Jump”!'},
    'fynbos-star-snacks': {badge: 'New block!', icon: 'star', title: 'Pick up',
      diagram: [{b: 'Pick up', c: GREEN}, '=', 'get the star'],
      target: chip('pickup'), tip: 'Tap “Pick up”!'},
    'tidepool-pond-loop': {badge: 'New block!', icon: 'repeat', title: 'Repeat',
      diagram: [{b: 'Repeat 4', c: VIOLET}, '[', {b: 'Move forward', c: TEAL}, ']', '= 4 moves'],
      target: chip('repeat'), tip: 'Tap “Repeat” first!'},
    'depot-one-short': {badge: 'New rule!', icon: 'check', title: 'Fix the bug',
      diagram: ['Run', '→', 'watch', '→', 'change 1 block'],
      target: '#m3RunBtn', tip: 'Press Run and watch!'},
    'depot-bridge-home': {badge: 'New block!', icon: 'bolt', title: 'Button',
      diagram: [{b: 'Press button', c: GREEN}, '=', 'bridge up!'],
      target: chip('press'), tip: 'Tap “Press button”!'},
    // Cycle 16: the new blocks and things, each with a hand on the one thing to tap.
    'firefly-until-the-flag': {badge: 'New block!', icon: 'flag', title: 'Repeat until',
      diagram: [{b: 'Repeat until 🏁', c: VIOLET}, '=', 'keep going to the flag'],
      target: chip('until'), tip: 'Tap “Repeat until”!', hand: true},
    'firefly-lantern-path': {badge: 'New block!', icon: 'eye', title: 'If path',
      diagram: [{b: 'If path ⬅', c: LOGIC}, '=', 'turn only if a path'],
      target: chip('if'), tip: 'Tap “If path”!', hand: true},
    'firefly-this-or-that': {badge: 'New block!', icon: 'eye', title: 'If / else',
      diagram: [{b: 'If path ⬆', c: LOGIC}, 'walk', '·', 'else', 'turn'],
      target: chip('ifelse'), tip: 'Tap “If / else”!', hand: true},
    'safari-loop-in-a-loop': {badge: 'New rule!', icon: 'repeat', title: 'Loop in a loop',
      diagram: [{b: 'Repeat 3', c: VIOLET}, '[', {b: 'Repeat 4', c: VIOLET}, ']'],
      target: chip('repeat'), tip: 'Tap “Repeat” two times!', hand: true},
    'market-key-and-door': {badge: 'New thing!', icon: 'key', title: 'Key and door',
      diagram: ['🔑', '→', 'door opens'],
      target: function() { return spotOn('keys'); }, tip: 'Walk here first!', hand: true},
    'market-warp-pads': {badge: 'New thing!', icon: 'spark', title: 'Warp pads',
      diagram: [{b: 'pad', c: AMBER}, '→', {b: 'pad', c: AMBER}, '= pop out there'],
      target: function() { return spotOn('warps'); }, tip: 'Step on this pad!', hand: true},
    'tidepool-crab-wait': {badge: 'New block!', icon: 'bolt', title: 'Wait',
      diagram: [{b: 'Wait', c: AMBER}, '=', 'the crab walks by'],
      target: chip('wait'), tip: 'Tap “Wait”!', hand: true},
    'tidepool-bubble-freeze': {badge: 'New block!', icon: 'spark', title: 'Freeze',
      diagram: [{b: 'Freeze', c: LOGIC}, '=', 'the puff stops'],
      target: chip('freeze'), tip: 'Tap “Freeze”!', hand: true},
    'tidepool-hello-crab': {badge: 'New friend!', icon: 'spark', title: 'A crab',
      diagram: ['🦀'],
      target: function() { return spotOn('foes'); }, tip: 'Walk to the flag!', hand: true},
    'tidepool-one-wait': {badge: 'New block!', icon: 'bolt', title: 'Wait',
      diagram: [{b: 'Wait', c: AMBER}, '=', 'the crab walks by'],
      target: chip('wait'), tip: 'Tap “Wait”!', hand: true},
    'cloudhop-puff-hello': {badge: 'New friend!', icon: 'spark', title: 'A puff',
      diagram: ['☁'],
      target: chip('forward'), tip: 'Walk to the flag!', hand: true},
    'fynbos-pop-hello': {badge: 'New block!', icon: 'spark', title: 'Pop',
      diagram: [{b: 'Pop', c: AMBER}, '=', 'the friend floats away'],
      target: chip('pop'), tip: 'Tap “Pop”!', hand: true}
  };
  // The tutorial keys its cards by level number; levels are named in the data.
  var MECHANICS = {};
  Object.keys(MECH_BY_KEY).forEach(function(k) {
    var lv = M.byKey ? M.byKey(k) : null;
    if (lv) MECHANICS[lv.id] = MECH_BY_KEY[k];
  });


  // ---------- the "look here" ring on a square of the world (new things) ----------
  /** Put the ring over the level's key or first warp pad and return it (null if none). */
  function spotOn(what) {
    var el = $('m3Spot'), lv = level(), v = state.view;
    var cell = what === 'keys' ? (lv.keys || [])[0] :
      (what === 'foes' ? ((lv.foes || [])[0] && lv.foes[0].path && lv.foes[0].path[0]) :
        ((lv.warps || [])[0] || [])[0]);
    if (!el || !cell || !v || !v.cellRect || (v.flyState && v.flyState().on)) { if (el) el.hidden = true; return null; }
    var r = v.cellRect(cell[0], cell[1]), host = $('m3StageWrap').getBoundingClientRect();
    if (!r) { el.hidden = true; return null; }
    var size = Math.max(54, Math.min(110, Math.max(r.width, r.height)));
    el.style.left = Math.round(r.left - host.left + r.width / 2 - size / 2) + 'px';
    el.style.top = Math.round(r.top - host.top + r.height * 0.62 - size / 2) + 'px';
    el.style.width = el.style.height = Math.round(size) + 'px';
    el.hidden = false;
    return el;
  }
  /** The ring shows only while its "New thing!" card does. */
  function syncSpot() {
    var el = $('m3Spot');
    if (!el) return;
    var ms = T && T.mechanicState ? T.mechanicState() : {visible: false};
    var spec = MECH_BY_KEY[level().key];
    if (!ms.visible || !spec || typeof spec.target !== 'function') el.hidden = true;
  }
  /** A new block or thing: the hand shows the one thing to tap (after the fly-over). */
  function handForNew() {
    var spec = MECH_BY_KEY[level().key];
    if (!spec || !spec.hand || !T || !T.showMe) return;
    var id = level().id;
    root.setTimeout(function() {
      if (level().id !== id || (state.view && state.view.flyState && state.view.flyState().on)) return;
      if (T.mechanicState && T.mechanicState().visible) T.showMe();
      syncSpot();
    }, FAST ? 60 : 450);
  }

  function mountCoach() {
    if (!T || !T.mount) return;
    function at(i, type) { var b = state.blocks[i]; return !!b && b.type === type; }
    /** A ring on the flag in the world (not while the camera is still flying). */
    function flagRing() {
      var v = state.view;
      if (!v || !v.cellRect || (v.flyState && v.flyState().on)) return null;
      var g = level().goal;
      return v.cellRect(g[0], g[1]);
    }
    T.mount({
      id: APP,
      // Direct mode (Cycle 13, the Cycle 11 pattern): the coach, goal line,
      // "New block!" card and tips sit on the game screen. The panel keeps
      // the blocks, the program and the controls only.
      panel: '#m3Panel',
      stage: '#m3StageWrap',
      panelHide: '#m3Story',
      panelQuiet: '#m3Status',
      active: function() { return level().id === 1; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return level().id; },
      goalPreview: {icon: 'flag', text: 'Goal: walk to the flag'},
      mechanics: MECHANICS,
      program: '#m3Program',
      levelNav: '#m3Levels',
      resetButtons: '#m3ResetBtn',
      runButton: '#m3RunBtn',
      steps: [
        {say: 'The flag is 3 squares away. Tap “Move forward”.', cue: 'Walk to the flag', target: chip('forward'),
          look: flagRing, done: function() { return at(0, 'forward'); }},
        {say: 'One square done! Tap “Move forward” again.', cue: 'One more step', target: chip('forward'),
          done: function() { return at(1, 'forward'); }},
        {say: 'One more square to go. Tap it once more.', cue: 'And one more', target: chip('forward'),
          done: function() { return at(2, 'forward'); }}
      ],
      detour: function() {
        if (state.blocks.length <= 3) return null;
        return {say: 'That is one too many. Tap × to take one away.', cue: 'Oops! One too many',
          target: function() { var r = document.querySelectorAll('#m3Program > .m3-block'); var e = r[r.length - 1]; return e && e.querySelector('.m3-rm'); }};
      },
      run: {target: '#m3RunBtn', say: 'Now press Run and watch Thinka Bot walk home!', cue: 'Run it and watch!'},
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
      if (document.body.classList.contains('surprise-reveal-open')) {
        if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          if (!ev.repeat) document.querySelector('.surprise-reveal-go').click();
        }
        if (ev.key === 'Tab') {
          ev.preventDefault();
          document.querySelector('.surprise-reveal-go').focus();
        }
        return;
      }
      skipFly();
      if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) run();
    });
    // A tap anywhere ends the level fly-over (and still does what it taps).
    document.addEventListener('pointerdown', skipFly, true);
  }

  function mountView(lv) {
    var host = $('m3Stage');
    if (state.view && state.view.destroy) state.view.destroy();
    host.innerHTML = '';
    var view = null;
    var wantPlatform = lv && lv.mapType === 'platform2d';
    var note = $('m3FlatNote');
    if (wantPlatform && root.ThinkaQuestPlatform) {
      try { view = root.ThinkaQuestPlatform.create(host, {fast: FAST}); } catch (e) { view = null; }
      if (note) note.hidden = true;
    } else if (!NO_GL && root.Maze3DWorld) {
      try { view = root.Maze3DWorld.create(host, {fast: FAST, onLost: useFlat}); } catch (e) { view = null; }
      if (note) note.hidden = true;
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
    var k = /[?&]id=([a-z][a-z0-9-]*)/.exec(QS);
    var byKey = k && M.byKey ? M.byKey(k[1]) : null;
    if (byKey) return LEVELS.indexOf(byKey);
    var m = /[?&]level=(\d+)/.exec(QS);
    var byId = m && M.byId ? M.byId(Number(m[1])) : null;
    if (byId) return LEVELS.indexOf(byId);
    if (m) return Math.max(0, Math.min(LEVELS.length - 1, Number(m[1]) - 1));
    for (var i = 0; i < LEVELS.length; i++) {
      var lv = LEVELS[i];
      if (done(lv.id)) continue;
      if (!teacher() && M.sectionVisible && !M.sectionVisible(lv.theme, grade(), false)) continue;
      if (!teacher() && grade() && lv.grades && lv.grades.length && lv.grades.indexOf(grade()) === -1) continue;
      if (root.ThinkaQuestGate && !root.ThinkaQuestGate.isOpen(lv.theme) && !teacher()) continue;
      return i;
    }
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
    // Old 2D maze progress becomes Quest progress (safe to repeat; never lowers stars).
    if (root.ThinkaQuestLegacy) root.ThinkaQuestLegacy.run();
    markYoung();
    root.setTimeout(markYoung, 1500);
    if (CUSTOM) {
      openMade(function(ok) {
        if (!ok) { try { root.location.replace('quest-maker.html'); } catch (e) {} return; }
        start();
      });
      return;
    }
    start();
  }

  function start() {
    mountView(LEVELS[startLevel()] || LEVELS[0]);
    wire();
    selectLevel(state.made ? 0 : startLevel());
    mountCoach();
    handForNew();
  }

  /**
   * ?custom=<id>: a maze from the Maze Maker (this laptop, the class, or an
   * old Maze Worlds one). It must pass the level checker's rules again
   * (maze3d/maker.js check()) before anyone plays it.
   */
  function openMade(next) {
    var K = root.ThinkaQuestMaker;
    if (!K) { next(false); return; }
    function tryOpen() {
      var rec = K.find(CUSTOM);
      var res = rec ? K.check(rec) : null;
      if (!res || !res.ok) return false;
      state.made = {lv: res.level, rec: rec};
      document.body.classList.add('m3-made');
      return true;
    }
    if (tryOpen()) { next(true); return; }
    K.loadFriends(function() { next(tryOpen()); });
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
    /** Test hook: the header's level dots, {id, n, open, on, done}. */
    dots: function() {
      return Array.prototype.map.call(document.querySelectorAll('#m3Levels .m3-dot'), function(b) {
        return {id: Number(b.getAttribute('data-id')), n: Number(b.textContent), open: !b.disabled,
          on: b.classList.contains('is-on'), done: b.classList.contains('is-done')};
      });
    },
    /** Test hook: where taps add blocks now (1 = the main program, 0 = nowhere). */
    targetDepth: function() { return state.target ? depthOfList(state.blocks, state.target, 1) : 1; },
    view: function() { return state.view; },
    skipFly: skipFly,
    flyCells: function() { return flyCells(level()); },
    state: function() {
      var v = state.view && state.view.debug ? state.view.debug() : {mode: 'none'};
      return {level: level().id, key: level().key, lesson: LESSON, made: !!state.made, par: level().par, section: level().theme, place: placeInSection(level()),
        sectionLevels: sectionList(level()).map(function(lv) { return lv.id; }),
        idx: state.idx, running: state.running, blocks: M.countBlocks(state.blocks),
        program: clone(state.blocks), last: state.last ? {pass: state.last.pass, reason: state.last.reason} : null,
        view: v, done: LEVELS.filter(function(lv) { return done(lv.id); }).length,
        fly: state.view && state.view.flyState ? state.view.flyState() : {on: false, plays: 0}};
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
