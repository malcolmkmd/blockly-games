/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Bot's 3D Maze: levels and the rules (no drawing here).
 *
 * The same file runs in the page (window.Maze3DLevels) and in Node
 * (build/test_cycle9_maze3d.js), so every level is proven winnable by its
 * stored solution through exactly the code the game uses.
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

  var MAX_STEPS = 240;
  var MAX_REPEAT = 12;

  /**
   * Run a program through a level. Returns
   *   {pass, reason, tip, events, blocks, failBlock, end, starsLeft}
   * events: [{type, block, from, to, ...}] in the order they happen, for the
   * 3D view to animate. type: move | turn | jump | pickup | press | bump |
   * teeter | splash (a jump into water) | done.
   */
  function simulate(lv, program) {
    var world = {bridgeUp: false, stars: {}};
    (lv.stars || []).forEach(function(s) { world.stars[cellKey(s[0], s[1])] = true; });
    var bot = {x: lv.start[0], y: lv.start[1], dir: lv.start[2]};
    bot.h = cellAt(lv, world, bot.x, bot.y).h;
    var events = [];
    var fail = null;
    var steps = 0;

    function snap() { return {x: bot.x, y: bot.y, h: bot.h, dir: bot.dir}; }
    function stop(reason, tip, block, extra) {
      fail = {reason: reason, tip: tip, block: block};
      if (extra) events.push(extra);
    }

    function step(b) {
      if (fail) return;
      if (++steps > MAX_STEPS) { stop('That is a lot of steps! Try a smaller plan.', '', b); return; }
      var from = snap();
      var nx, ny, c;
      if (b.type === 'forward') {
        nx = bot.x + DX[bot.dir]; ny = bot.y + DY[bot.dir];
        c = cellAt(lv, world, nx, ny);
        if (c.kind === 'water') {
          return stop('Oops! Water ahead. Thinka Bot stopped at the edge.', 'Use Jump to hop over one square of water.', b,
              {type: 'teeter', block: b, from: from, to: from});
        }
        if (c.kind === 'tree') {
          return stop('A bush is in the way.', 'Turn first, then move along the path.', b,
              {type: 'bump', block: b, from: from, to: from, toward: [nx, ny]});
        }
        if (c.rock) {
          return stop('A rock is in the way.', 'Jump over the rock.', b,
              {type: 'bump', block: b, from: from, to: from, toward: [nx, ny]});
        }
        if (Math.abs(c.h - bot.h) > 1) {
          return stop('That step is too big to walk.', 'Find the small steps, or jump up.', b,
              {type: 'bump', block: b, from: from, to: from, toward: [nx, ny]});
        }
        bot.x = nx; bot.y = ny; bot.h = c.h;
        events.push({type: 'move', block: b, from: from, to: snap()});
      } else if (b.type === 'left' || b.type === 'right') {
        bot.dir = (bot.dir + (b.type === 'left' ? 3 : 1)) % 4;
        events.push({type: 'turn', block: b, from: from, to: snap(), side: b.type});
      } else if (b.type === 'jump') {
        var mx = bot.x + DX[bot.dir], my = bot.y + DY[bot.dir];
        var mid = cellAt(lv, world, mx, my);
        if (mid.kind === 'tree' || (mid.kind === 'path' && mid.h > bot.h + 2)) {
          return stop('That is too tall to jump over.', 'Jump over water or a rock.', b,
              {type: 'bump', block: b, from: from, to: from, toward: [mx, my]});
        }
        nx = bot.x + 2 * DX[bot.dir]; ny = bot.y + 2 * DY[bot.dir];
        c = cellAt(lv, world, nx, ny);
        if (c.kind === 'water') {
          return stop('That jump lands in the water. Splash!', 'Jump when only one square of water is in front.', b,
              {type: 'splash', block: b, from: from, to: {x: nx, y: ny, h: -0.6, dir: bot.dir}});
        }
        if (c.kind === 'tree' || c.rock || Math.abs(c.h - bot.h) > 1) {
          return stop('Thinka Bot cannot land there.', 'Jump onto a free path square at about the same height.', b,
              {type: 'bump', block: b, from: from, to: from, toward: [mx, my]});
        }
        bot.x = nx; bot.y = ny; bot.h = c.h;
        events.push({type: 'jump', block: b, from: from, to: snap(), over: [mx, my]});
      } else if (b.type === 'pickup') {
        var k = cellKey(bot.x, bot.y);
        if (!world.stars[k]) {
          return stop('There is no star here.', 'Stand on a star, then Pick up.', b,
              {type: 'shrug', block: b, from: from, to: from});
        }
        delete world.stars[k];
        events.push({type: 'pickup', block: b, from: from, to: from, star: [bot.x, bot.y]});
      } else if (b.type === 'press') {
        if (!lv.switchAt || lv.switchAt[0] !== bot.x || lv.switchAt[1] !== bot.y) {
          return stop('There is no button here.', 'Stand on the round button, then press it.', b,
              {type: 'shrug', block: b, from: from, to: from});
        }
        if (!world.bridgeUp) {
          world.bridgeUp = true;
          events.push({type: 'press', block: b, from: from, to: from, bridge: clone(lv.bridge || [])});
        } else {
          events.push({type: 'press', block: b, from: from, to: from, bridge: []});
        }
      } else if (b.type === 'repeat') {
        var n = Math.max(1, Math.min(MAX_REPEAT, Math.round(Number(b.count) || 1)));
        for (var i = 0; i < n && !fail; i++) runList(b.body || []);
      }
    }

    function runList(list) {
      for (var i = 0; i < list.length && !fail; i++) step(list[i]);
    }

    var list = program || [];
    var blocks = countBlocks(list);
    if (!blocks) {
      return {pass: false, reason: 'Add some blocks, then press Run.', tip: '', events: [], blocks: 0,
        failBlock: null, end: snap(), starsLeft: Object.keys(world.stars).length, empty: true};
    }
    runList(list);
    var left = Object.keys(world.stars).length;
    var atGoal = bot.x === lv.goal[0] && bot.y === lv.goal[1];
    var res = {pass: false, reason: '', tip: '', events: events, blocks: blocks, failBlock: null,
      end: snap(), starsLeft: left, bridgeUp: world.bridgeUp};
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
    simulate: simulate,
    describe: describe
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Maze3DLevels = api;
})(typeof window !== 'undefined' ? window : globalThis);
