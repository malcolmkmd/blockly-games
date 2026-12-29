/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest (the 3D world, formerly "Thinka Bot's 3D Maze"): levels and
 * the rules (no drawing here).                     @thinka-quest-levels
 *
 * The same file runs in the page (window.Maze3DLevels) and in Node. The
 * level checker (build/quest_check.js, `make test-quest`, also run by
 * `make test-levels`) finds every level here by itself and proves each one
 * can be completed through exactly this code: its solver plays act(), the
 * one rule for what a block does, and the reference solution must win
 * through simulate(). How to add a level: docs/plans/thinka-quest-levels.md.
 *
 * Every level names its theme (a group of levels, e.g. 'garden'), its
 * mapType ('grid3d': this grid world) and its challenge ('build' from an
 * empty program, or 'debug': fix the starter). The checker refuses types it
 * has no check for.
 *
 * Map: one string per row, row 0 is the far side of the board.
 *   '.'  water (a gap: Thinka Bot can Jump over one square of it)
 *   '#'  grass with a tree or bush (in the way; too tall to jump)
 *   '0'…'4'  a path tile; the digit is its height in half steps
 * Directions: 0 north (away from you), 1 east, 2 south, 3 west.
 * A walk or a jump can go up or down one half step. A jump goes over the
 * square in front and lands two squares ahead.
 */
(function(root) {
  'use strict';

  var N = 0, E = 1, S = 2, W = 3;
  var DX = [0, 1, 0, -1];
  var DY = [-1, 0, 1, 0];

  var BLOCKS = {
    forward: {label: 'Move forward', icon: '↑', cat: 'move'},
    left: {label: 'Turn left', icon: '↺', cat: 'turn'},
    right: {label: 'Turn right', icon: '↻', cat: 'turn'},
    jump: {label: 'Jump', icon: '⤴', cat: 'action'},
    pickup: {label: 'Pick up', icon: '★', cat: 'action'},
    press: {label: 'Press button', icon: '◉', cat: 'action'},
    repeat: {label: 'Repeat', icon: '🔁', cat: 'loop'}
  };

  function F() { return {type: 'forward'}; }
  function L() { return {type: 'left'}; }
  function R() { return {type: 'right'}; }
  function J() { return {type: 'jump'}; }
  function P() { return {type: 'pickup'}; }
  function B() { return {type: 'press'}; }
  function REP(n, body) { return {type: 'repeat', count: n, body: body}; }

  var LEVELS = [
    {
      id: 1, title: 'Walk home', concept: 'Sequencing',
      theme: 'garden', mapType: 'grid3d', challenge: 'build',
      story: 'Thinka Bot got lost in the toy garden. Help it walk home to the flag!',
      mission: ['🏁', 'Walk Thinka Bot to the flag'],
      map: ['##.#.',
            '0000.',
            '#.##.'],
      start: [0, 1, E], goal: [3, 1],
      palette: ['forward'],
      par: 3,
      solution: [F(), F(), F()],
      hints: [
        'How many squares away is the flag?',
        'Each Move forward block goes one square.',
        {say: 'Count the squares, then add that many.', glow: 'forward'}
      ]
    },
    {
      id: 2, title: 'Round the corner', concept: 'Sequencing with turns',
      theme: 'garden', mapType: 'grid3d', challenge: 'build',
      story: 'The path bends. Thinka Bot has to turn to stay on it.',
      mission: ['↻', 'Turn the corner to the flag'],
      map: ['#.000',
            '.#0#.',
            '#.0.#'],
      start: [2, 2, N], goal: [4, 0],
      palette: ['forward', 'left', 'right'],
      par: 5,
      solution: [F(), F(), R(), F(), F()],
      hints: [
        'Where does the path bend?',
        'A turn spins Thinka Bot on the spot. It does not move.',
        {say: 'Walk to the bend first, then turn.', glow: 'right'}
      ]
    },
    {
      id: 3, title: 'Hop the gap', concept: 'New action: Jump',
      theme: 'garden', mapType: 'grid3d', challenge: 'build',
      story: 'Splash! A little stream crosses the path. Thinka Bot can jump!',
      mission: ['⤴', 'Jump over the water'],
      map: ['#.##.',
            '00.00',
            '.#.#.'],
      start: [0, 1, E], goal: [4, 1],
      palette: ['forward', 'left', 'right', 'jump'],
      newBlock: 'jump',
      par: 3,
      solution: [F(), J(), F()],
      hints: [
        'What is between Thinka Bot and the flag?',
        'Jump goes over one square and lands on the next one.',
        {say: 'Walk to the edge of the water, then jump.', glow: 'jump'}
      ]
    },
    {
      id: 4, title: 'Rock and steps', concept: 'Sequencing: jump and climb',
      theme: 'garden', mapType: 'grid3d', challenge: 'build',
      story: 'A big rock blocks the path, and the flag is up some steps.',
      mission: ['🪨', 'Hop the rock, climb the steps'],
      map: ['#..2#',
            '.#.1.',
            '0000.'],
      rocks: [[2, 2]],
      start: [0, 2, E], goal: [3, 0],
      palette: ['forward', 'left', 'right', 'jump'],
      par: 5,
      solution: [F(), J(), L(), F(), F()],
      hints: [
        'Can Thinka Bot walk through a rock?',
        'Small steps are fine to walk up. Rocks need a jump.',
        {say: 'Hop the rock first. Then find the steps.', glow: 'jump'}
      ]
    },
    {
      id: 5, title: 'Star snacks', concept: 'New action: Pick up',
      theme: 'garden', mapType: 'grid3d', challenge: 'build',
      story: 'Thinka Bot loves star snacks! Pick up both stars on the way home.',
      mission: ['⭐', 'Pick up both stars'],
      map: ['000.#',
            '0#.#.',
            '0.##.'],
      stars: [[0, 1], [1, 0]],
      start: [0, 2, N], goal: [2, 0],
      palette: ['forward', 'left', 'right', 'jump', 'pickup'],
      newBlock: 'pickup',
      par: 7,
      solution: [F(), P(), F(), R(), F(), P(), F()],
      hints: [
        'Where are the two stars?',
        'Thinka Bot has to stand on a star to pick it up.',
        {say: 'Walk onto the first star, then Pick up.', glow: 'pickup'}
      ]
    },
    {
      id: 6, title: 'Pond loop', concept: 'Loops: repeat a pattern',
      theme: 'garden', mapType: 'grid3d', challenge: 'build',
      story: 'Four stars sit around the pond. The same moves happen again and again.',
      mission: ['🔁', 'Get 4 stars with a loop'],
      map: ['#.#.#',
            '.000.',
            '#0.0#',
            '.000.',
            '#.#.#'],
      stars: [[1, 2], [2, 1], [3, 2], [2, 3]],
      start: [1, 3, N], goal: [1, 3],
      palette: ['forward', 'left', 'right', 'jump', 'pickup', 'repeat'],
      newBlock: 'repeat',
      par: 5,
      solution: [REP(4, [F(), P(), F(), R()])],
      hints: [
        'What does Thinka Bot do on each side of the pond?',
        'Moves inside a Repeat block happen again and again.',
        {say: 'Plan one side. Then repeat it 4 times.', glow: 'repeat'}
      ]
    },
    {
      id: 7, title: 'Stair tower', concept: 'Loops: zigzag pattern',
      theme: 'garden', mapType: 'grid3d', challenge: 'build',
      story: 'The flag is on top of the stair tower. Spot the moves that repeat!',
      mission: ['🗼', 'Climb the stairs with a loop'],
      map: ['#.#.#',
            '...3.',
            '#.23#',
            '.12..',
            '01.#.'],
      start: [0, 4, E], goal: [3, 1],
      palette: ['forward', 'left', 'right', 'jump', 'pickup', 'repeat'],
      par: 5,
      solution: [REP(3, [F(), L(), F(), R()])],
      hints: [
        'Look at the stairs. Which moves come back again?',
        'One stair is: move, turn, move, turn back.',
        {say: 'Put one stair inside a Repeat block.', glow: 'repeat'}
      ]
    },
    {
      id: 8, title: 'Fix the path', concept: 'Debugging',
      theme: 'garden', mapType: 'grid3d', challenge: 'debug',
      story: 'Thinka Bot wrote a plan, but it has a bug! Run it, watch, and fix it.',
      mission: ['🐞', 'Find the bug and fix it'],
      map: ['#2.11',
            '.1#.#',
            '00..#'],
      start: [0, 2, E], goal: [4, 0],
      palette: ['forward', 'left', 'right', 'jump', 'pickup', 'repeat'],
      debug: true,
      starter: [F(), R(), F(), F(), R(), J(), F()],
      par: 7,
      solution: [F(), L(), F(), F(), R(), J(), F()],
      hints: [
        'Press Run. Where does Thinka Bot stop?',
        'Only one block needs to change.',
        {say: 'Look at the first turn. Which way is the path?', glow: 'left'}
      ]
    },
    {
      id: 9, title: 'Bridge home', concept: 'New action: Press button + loops',
      theme: 'garden', mapType: 'grid3d', challenge: 'build',
      story: 'Thinka Bot can see home! Press the button to lift the bridge.',
      mission: ['🌉', 'Press the button, cross home'],
      map: ['#.##.#',
            '#.#..#',
            '00...0',
            '0.#.#.'],
      stars: [[2, 2], [3, 2], [4, 2]],
      switchAt: [1, 2], bridge: [[2, 2], [3, 2], [4, 2]],
      start: [0, 3, N], goal: [5, 2], home: true,
      palette: ['forward', 'left', 'right', 'jump', 'pickup', 'press', 'repeat'],
      newBlock: 'press',
      par: 8,
      solution: [F(), R(), F(), B(), REP(3, [F(), P()]), F()],
      hints: [
        'The river is too wide to jump. What could help?',
        'Stand on the button and press it. A bridge comes up.',
        {say: 'Every bridge step has a star. That pattern repeats!', glow: 'repeat'}
      ]
    }
  ];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function countBlocks(list) {
    var n = 0;
    (list || []).forEach(function(b) {
      if (!b) return;
      n += 1;
      if (b.body) n += countBlocks(b.body);
    });
    return n;
  }

  function cellKey(x, y) { return x + ',' + y; }

  function hasAt(list, x, y) {
    for (var i = 0; i < (list || []).length; i++) {
      if (list[i][0] === x && list[i][1] === y) return true;
    }
    return false;
  }

  /** What is at (x, y) right now: {kind: 'water'|'tree'|'path', h, rock}. */
  function cellAt(lv, world, x, y) {
    var row = lv.map[y];
    var ch = row == null ? undefined : row.charAt(x);
    if (!ch || x < 0) return {kind: 'water', h: 0};
    if (ch === '.') {
      if (world.bridgeUp && hasAt(lv.bridge, x, y)) return {kind: 'path', h: 0, bridge: true};
      return {kind: 'water', h: 0};
    }
    if (ch === '#') return {kind: 'tree', h: 2};
    var h = Number(ch);
    return {kind: 'path', h: h, rock: hasAt(lv.rocks, x, y)};
  }

  /**
   * The child's limits, shared by the page (game.js) and the level checker
   * (build/quest_check.js): the most blocks in a program, the numbers a
   * Repeat block can show (− / + buttons), and a safety cap on steps.
   */
  var LIMITS = {maxBlocks: 24, repeatMin: 2, repeatMax: 9, repeatDefault: 3, maxSteps: 240, maxRepeat: 12};
  var MAX_STEPS = LIMITS.maxSteps;
  var MAX_REPEAT = LIMITS.maxRepeat;

  /** Thinka Bot and the world at the start of a level. */
  function startState(lv) {
    var st = {x: lv.start[0], y: lv.start[1], dir: lv.start[2], h: 0, bridgeUp: false, stars: {}};
    (lv.stars || []).forEach(function(s) { st.stars[cellKey(s[0], s[1])] = true; });
    st.h = cellAt(lv, st, st.x, st.y).h;
    return st;
  }

  /**
   * THE rule for one action block (forward, left, right, jump, pickup,
   * press): the only place the game decides what a block does. Pure: it
   * never changes `st`. Returns {ok: true, st: next, ev} or
   * {ok: false, reason, tip, ev} (ev is the event the 3D view animates).
   * Thinka Bot's world state: {x, y, h, dir, bridgeUp, stars: {"x,y": true}}.
   */
  function act(lv, st, type, b) {
    var from = {x: st.x, y: st.y, h: st.h, dir: st.dir};
    var nx, ny, c;
    function no(reason, tip, ev) { ev.block = b; return {ok: false, reason: reason, tip: tip, ev: ev}; }
    function go(patch, ev) {
      var next = {x: st.x, y: st.y, h: st.h, dir: st.dir, bridgeUp: st.bridgeUp, stars: st.stars};
      for (var k in patch) next[k] = patch[k];
      ev.block = b; ev.from = from; ev.to = {x: next.x, y: next.y, h: next.h, dir: next.dir};
      return {ok: true, st: next, ev: ev};
    }
    if (type === 'forward') {
      nx = st.x + DX[st.dir]; ny = st.y + DY[st.dir];
      c = cellAt(lv, st, nx, ny);
      if (c.kind === 'water') {
        return no('Oops! Water ahead. Thinka Bot stopped at the edge.', 'Use Jump to hop over one square of water.',
            {type: 'teeter', from: from, to: from});
      }
      if (c.kind === 'tree') {
        return no('A bush is in the way.', 'Turn first, then move along the path.',
            {type: 'bump', from: from, to: from, toward: [nx, ny]});
      }
      if (c.rock) {
        return no('A rock is in the way.', 'Jump over the rock.', {type: 'bump', from: from, to: from, toward: [nx, ny]});
      }
      if (Math.abs(c.h - st.h) > 1) {
        return no('That step is too big to walk.', 'Find the small steps, or jump up.',
            {type: 'bump', from: from, to: from, toward: [nx, ny]});
      }
      return go({x: nx, y: ny, h: c.h}, {type: 'move'});
    }
    if (type === 'left' || type === 'right') {
      return go({dir: (st.dir + (type === 'left' ? 3 : 1)) % 4}, {type: 'turn', side: type});
    }
    if (type === 'jump') {
      var mx = st.x + DX[st.dir], my = st.y + DY[st.dir];
      var mid = cellAt(lv, st, mx, my);
      if (mid.kind === 'tree' || (mid.kind === 'path' && mid.h > st.h + 2)) {
        return no('That is too tall to jump over.', 'Jump over water or a rock.',
            {type: 'bump', from: from, to: from, toward: [mx, my]});
      }
      nx = st.x + 2 * DX[st.dir]; ny = st.y + 2 * DY[st.dir];
      c = cellAt(lv, st, nx, ny);
      if (c.kind === 'water') {
        return no('That jump lands in the water. Splash!', 'Jump when only one square of water is in front.',
            {type: 'splash', from: from, to: {x: nx, y: ny, h: -0.6, dir: st.dir}});
      }
      if (c.kind === 'tree' || c.rock || Math.abs(c.h - st.h) > 1) {
        return no('Thinka Bot cannot land there.', 'Jump onto a free path square at about the same height.',
            {type: 'bump', from: from, to: from, toward: [mx, my]});
      }
      return go({x: nx, y: ny, h: c.h}, {type: 'jump', over: [mx, my]});
    }
    if (type === 'pickup') {
      var k = cellKey(st.x, st.y);
      if (!st.stars[k]) return no('There is no star here.', 'Stand on a star, then Pick up.', {type: 'shrug', from: from, to: from});
      var left = {};
      for (var s in st.stars) if (s !== k) left[s] = true;
      return go({stars: left}, {type: 'pickup', star: [st.x, st.y]});
    }
    if (type === 'press') {
      if (!lv.switchAt || lv.switchAt[0] !== st.x || lv.switchAt[1] !== st.y) {
        return no('There is no button here.', 'Stand on the round button, then press it.', {type: 'shrug', from: from, to: from});
      }
      return go({bridgeUp: true}, {type: 'press', bridge: st.bridgeUp ? [] : clone(lv.bridge || [])});
    }
    return no('Thinka Bot does not know that block.', '', {type: 'shrug', from: from, to: from});
  }

  /** Is this the end of the level: on the flag with every star picked up? */
  function isWin(lv, st) {
    return st.x === lv.goal[0] && st.y === lv.goal[1] && Object.keys(st.stars).length === 0;
  }

  /** The count a Repeat block really runs (the page shows 2–9). */
  function repeatTimes(b) {
    return Math.max(1, Math.min(MAX_REPEAT, Math.round(Number(b.count) || 1)));
  }

  /**
   * Run a program through a level. Returns
   *   {pass, reason, tip, events, blocks, failBlock, end, starsLeft}
   * events: [{type, block, from, to, ...}] in the order they happen, for the
   * 3D view to animate. type: move | turn | jump | pickup | press | bump |
   * teeter | splash (a jump into water) | shrug | done.
   */
  function simulate(lv, program) {
    var st = startState(lv);
    var events = [];
    var fail = null;
    var steps = 0;

    function snap() { return {x: st.x, y: st.y, h: st.h, dir: st.dir}; }

    function step(b) {
      if (fail) return;
      if (++steps > MAX_STEPS) { fail = {reason: 'That is a lot of steps! Try a smaller plan.', tip: '', block: b}; return; }
      if (b.type === 'repeat') {
        var n = repeatTimes(b);
        for (var i = 0; i < n && !fail; i++) runList(b.body || []);
        return;
      }
      var r = act(lv, st, b.type, b);
      events.push(r.ev);
      if (!r.ok) { fail = {reason: r.reason, tip: r.tip, block: b}; return; }
      st = r.st;
    }

    function runList(list) {
      for (var i = 0; i < list.length && !fail; i++) step(list[i]);
    }

    var list = program || [];
    var blocks = countBlocks(list);
    if (!blocks) {
      return {pass: false, reason: 'Add some blocks, then press Run.', tip: '', events: [], blocks: 0,
        failBlock: null, end: snap(), starsLeft: Object.keys(st.stars).length, empty: true};
    }
    runList(list);
    var left = Object.keys(st.stars).length;
    var atGoal = st.x === lv.goal[0] && st.y === lv.goal[1];
    var res = {pass: false, reason: '', tip: '', events: events, blocks: blocks, failBlock: null,
      end: snap(), starsLeft: left, bridgeUp: st.bridgeUp};
    if (fail) {
      res.reason = fail.reason; res.tip = fail.tip; res.failBlock = fail.block;
      return res;
    }
    var last = events.length ? events[events.length - 1].block : null;
    if (!atGoal) {
      var went = false;
      for (var e = 0; e < events.length; e++) {
        var t = events[e].to;
        if (t && t.x === lv.goal[0] && t.y === lv.goal[1]) went = true;
      }
      res.reason = went ? 'Thinka Bot walked past the flag.' : 'Thinka Bot stopped before the flag.';
      res.tip = went ? 'Take a block away, or make a Repeat number smaller.' : 'Add a block to finish the path.';
      res.failBlock = last;
      return res;
    }
    if (left > 0) {
      res.reason = left === 1 ? '1 star is still waiting.' : left + ' stars are still waiting.';
      res.tip = 'Stand on each star and Pick up.';
      res.failBlock = last;
      return res;
    }
    res.pass = true;
    events.push({type: 'done', block: null, from: snap(), to: snap()});
    return res;
  }

  /** Board facts the views and the test need. */
  function describe(lv) {
    var rows = lv.map.length;
    var cols = 0;
    lv.map.forEach(function(r) { cols = Math.max(cols, r.length); });
    return {cols: cols, rows: rows};
  }

  var api = {
    N: N, E: E, S: S, W: W, DX: DX, DY: DY,
    BLOCKS: BLOCKS,
    LEVELS: LEVELS,
    clone: clone,
    countBlocks: countBlocks,
    cellAt: function(lv, x, y, bridgeUp) { return cellAt(lv, {bridgeUp: !!bridgeUp}, x, y); },
    LIMITS: LIMITS,
    startState: startState,
    act: act,
    isWin: isWin,
    repeatTimes: repeatTimes,
    simulate: simulate,
    describe: describe
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Maze3DLevels = api;
})(typeof window !== 'undefined' ? window : globalThis);
