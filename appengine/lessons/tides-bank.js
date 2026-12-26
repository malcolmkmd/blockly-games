/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 7 Tidepool Coast · Loops · module `tides` content and models
 * (Grades 4–9). docs/plans/gr4-9-term1-plan.md §4 W7, §3.4, §4.11, §4.12,
 * §6, §8.3.
 *
 * - Tide puzzles (Arcade Crew, Studio Blocks): three per grade. The tide
 *   bot walks a channel between the rocks, picks up every sea star and
 *   stops in the rock pool. Each map is drawn by running its par program,
 *   so the loop is what built it, and the block cap (par + the grade's
 *   slack) is always below the shortest plan without a loop: §4.12.3.
 *   Gr 4 `repeat n` on 8×6 (fold, work out the count, a patrol), slack 3.
 *   Gr 5 + move n, `forever` (no counting: it stops at the pool), crab
 *   waves on 10×7, slack 2. Gr 6 nested `repeat` for tile patterns and a
 *   two-frame walk (`next frame` after every step) on 12×8, slack 1, with
 *   Peek at the code.
 * - Signal Console loops (Studio Crew): small `function TIC()` programs
 *   run frame by frame in a sandbox (no while, no globals, loop guards).
 *   Gr 7 up to 8 entities (draw them all, move them all, the collision
 *   loop); Gr 8 timed spawns capped by the W1 machine's maxEntities and a
 *   collect loop; Gr 9 a spawn wave (a loop inside the spawn) and removing
 *   entities safely while looping (count down when you splice).
 * - Survey Loop (Gr 8–9 CAT Desk, information management): question →
 *   collect → process → present → decide on a seeded classroom playtest
 *   dataset. Fair, leading, two-in-one and vague questions, answer types,
 *   Gr 9 sampling bias; cleaning raw answers, COUNTIF and AVERAGE, the
 *   right chart, Gr 9 a misleading axis; a decision the data supports.
 * - Spawn rhythm, animation frames and the bonus twist (both crews): the
 *   creative choice point, a deterministic mini-simulation of the child's
 *   own W5 level that the preview plays and the tests check, the console
 *   game the Studio Crew edits, and the cart v0.3 record.
 * Pure functions, no DOM: build/test_tides.js and test_levels.js load this.
 */
(function(root) {
  var S = function() { return root.ThinkaSolver; };

  // ---------------------------------------------------------------------
  // Seeds.

  function hashSeed(text) {
    var h = 2166136261;
    var s = String(text);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 1;
  }

  function rng(seed) {
    var s = (Number(seed) >>> 0) || 1;
    return function() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(rand, list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = out[i];
      out[i] = out[j];
      out[j] = t;
    }
    return out;
  }

  function intIn(rand, lo, hi) {
    return lo + Math.floor(rand() * (hi - lo + 1));
  }

  function clampGrade(g) {
    return Math.max(4, Math.min(9, Number(g) || 5));
  }

  function plain(x) {
    return JSON.parse(JSON.stringify(x));
  }

  // ---------------------------------------------------------------------
  // Studio Blocks programs. Text form for authoring and tests:
  //   F   move 1      F3  move 3      L / R  turn      X  next frame
  //   4[ … ]  repeat 4      *[ … ]  forever (stops at the rock pool)

  function parseProg(text) {
    var src = String(text || '');
    var i = 0;
    function skip() {
      while (i < src.length && /\s/.test(src.charAt(i))) {
        i++;
      }
    }
    function list(close) {
      var out = [];
      for (;;) {
        skip();
        if (i >= src.length) {
          if (close) {
            throw new Error('TidesBank: missing ] in ' + src);
          }
          return out;
        }
        var ch = src.charAt(i);
        if (ch === ']') {
          if (!close) {
            throw new Error('TidesBank: stray ] in ' + src);
          }
          i++;
          return out;
        }
        if (ch === 'F') {
          i++;
          var num = '';
          while (/[0-9]/.test(src.charAt(i))) {
            num += src.charAt(i++);
          }
          out.push({op: 'move', n: num ? Number(num) : 1});
        } else if (ch === 'L' || ch === 'R') {
          i++;
          out.push({op: ch === 'L' ? 'left' : 'right'});
        } else if (ch === 'X') {
          i++;
          out.push({op: 'frame'});
        } else if (ch === '*' || /[0-9]/.test(ch)) {
          var times = '';
          if (ch === '*') {
            i++;
          } else {
            while (/[0-9]/.test(src.charAt(i))) {
              times += src.charAt(i++);
            }
          }
          skip();
          if (src.charAt(i) !== '[') {
            throw new Error('TidesBank: expected [ in ' + src);
          }
          i++;
          var body = list(true);
          out.push(ch === '*' ? {op: 'forever', body: body} : {op: 'repeat', times: Number(times), body: body});
        } else {
          throw new Error('TidesBank: unknown "' + ch + '" in ' + src);
        }
      }
    }
    return list(false);
  }

  function progText(program) {
    return (program || []).map(function(b) {
      if (b.op === 'move') {
        return b.n > 1 ? 'F' + b.n : 'F';
      }
      if (b.op === 'left' || b.op === 'right') {
        return b.op === 'left' ? 'L' : 'R';
      }
      if (b.op === 'frame') {
        return 'X';
      }
      return (b.op === 'forever' ? '*' : String(b.times)) + '[' + progText(b.body) + ']';
    }).join(' ');
  }

  function countBlocks(program) {
    var n = 0;
    (program || []).forEach(function(b) {
      n++;
      if (b.body) {
        n += countBlocks(b.body);
      }
    });
    return n;
  }

  function depthOf(program) {
    var d = 0;
    (program || []).forEach(function(b) {
      if (b.body) {
        d = Math.max(d, 1 + depthOf(b.body));
      }
    });
    return d;
  }

  /** Block kinds used: move, moveN, left, right, frame, repeat, forever. */
  function blocksUsed(program) {
    var seen = {};
    (function walk(list) {
      (list || []).forEach(function(b) {
        seen[b.op === 'move' && b.n > 1 ? 'moveN' : b.op] = 1;
        if (b.body) {
          walk(b.body);
        }
      });
    })(program);
    return Object.keys(seen).sort();
  }

  function hasLoop(program) {
    return blocksUsed(program).some(function(k) { return k === 'repeat' || k === 'forever'; });
  }

  /** Loop-compressed move tokens for the repetition check: "x3(", "F2", "L", ")". */
  function loopTokens(program) {
    var out = [];
    (program || []).forEach(function(b) {
      if (b.body) {
        out.push((b.op === 'forever' ? 'x*' : 'x' + b.times) + '(');
        out.push.apply(out, loopTokens(b.body));
        out.push(')');
      } else {
        out.push(progText([b]));
      }
    });
    return out;
  }

  function cloneProg(program) {
    return plain(program || []);
  }

  // ---------------------------------------------------------------------
  // Tide puzzles (Grades 4–6).

  /** §4.11 W7: Gr 4 repeat n, slack +3; Gr 5 + forever, move n, crab waves, slack +2; Gr 6 nested, two frames, Peek, slack +1. */
  var TIDE_GRADES = {
    4: {w: 8, h: 6, moveN: false, slack: 3, depth: 1, peek: false, loops: 'repeat n', patrol: [4, 6]},
    5: {w: 10, h: 7, moveN: true, slack: 2, depth: 1, peek: false, loops: 'repeat, forever and move n', patrol: [4, 8]},
    6: {w: 12, h: 8, moveN: true, slack: 1, depth: 2, peek: true, loops: 'nested repeat and next frame', patrol: [4, 10]}
  };

  var DIRS = {N: 0, E: 1, S: 2, W: 3};
  var DIR_LETTER = ['N', 'E', 'S', 'W'];

  /**
   * Three slots per grade, each introducing one new thing (§4.11). Each
   * variant is a par program and a start direction; `iter` unrolls a
   * forever loop to draw the map. Seeds pick a variant and a mirror.
   */
  var TIDES = {
    4: [
      {id: 't4-fold', name: 'Low-tide run', introduces: 'repeat', tb: ['move', 'left', 'right', 'repeat'],
        task: 'Fold the long run of moves into one repeat.',
        variants: [{dir: 'E', prog: '6[F]', stars: [2, 4]}, {dir: 'N', prog: 'L 6[F]', stars: [2, 5]}]},
      {id: 't4-count', name: 'Rock steps', introduces: 'count', tb: ['move', 'left', 'right', 'repeat'],
        task: 'Count the steps up the rocks, then set the repeat.',
        variants: [{dir: 'E', prog: '4[F L F R]'}, {dir: 'E', prog: '5[F R F L]'}]},
      {id: 't4-patrol', name: 'Sea star patrol', introduces: 'patrol', tb: ['move', 'left', 'right', 'repeat'],
        task: 'Patrol the pool edge and pick up every sea star.',
        variants: [{dir: 'E', prog: '3[F F L F R]'}, {dir: 'N', prog: '3[F L F F R]'}]}
    ],
    5: [
      {id: 't5-param', name: 'Kelp corners', introduces: 'repeat-move-n', tb: ['move', 'moveN', 'left', 'right', 'repeat'],
        task: 'A repeat with move n inside: set both numbers.',
        variants: [{dir: 'E', prog: '3[F2 L F2 R]'}, {dir: 'E', prog: '3[F3 R F L]'}]},
      {id: 't5-waves', name: 'Crab waves', introduces: 'count', tb: ['move', 'moveN', 'left', 'right', 'repeat'],
        task: 'Weave between the crab burrows. How many waves?',
        variants: [{dir: 'E', prog: '2[F L F R F2 R F L F]'}, {dir: 'E', prog: '2[F L F2 R F2 R F2 L F]'}], crabs: 4},
      {id: 't5-forever', name: 'To the rock pool', introduces: 'forever', tb: ['move', 'moveN', 'left', 'right', 'forever'],
        task: 'No number this time: forever stops at the rock pool.',
        variants: [{dir: 'E', prog: '*[F2 R F2 L]', iter: 3}, {dir: 'E', prog: '*[F2 R F L]', iter: 4}]}
    ],
    6: [
      {id: 't6-nested', name: 'Terrace pools', introduces: 'nested', tb: ['move', 'moveN', 'left', 'right', 'repeat'],
        task: 'Steps, then a flat ledge, twice: a loop inside a loop.',
        variants: [{dir: 'E', prog: '2[3[F L F R] F2]'}, {dir: 'E', prog: '2[2[F R F L] F3]'}]},
      {id: 't6-counts', name: 'Barnacle rows', introduces: 'nested-count', tb: ['move', 'moveN', 'left', 'right', 'repeat'],
        task: 'Work out both counts: the inner loop and the outer one.',
        variants: [{dir: 'E', prog: '3[2[F L F R] F]'}, {dir: 'E', prog: '3[2[F R F L] F]'}]},
      {id: 't6-animate', name: 'Two-frame walk', introduces: 'animate', tb: ['move', 'left', 'right', 'frame', 'repeat'], animate: true,
        task: 'Flip to the next frame after every single step.',
        variants: [{dir: 'E', prog: '3[2[F X] L 2[F X] R]'}, {dir: 'E', prog: '3[3[F X] R F X L]'}]}
    ]
  };

  // Tier 4 overtime is the one place two new things combine (§4.11).
  var OVERTIME_TIDES = {
    4: {id: 't4-ot', name: 'Mower lanes', introduces: 'repeat+both-turns', tb: ['move', 'left', 'right', 'repeat'],
      task: 'Sweep the sand in lanes: left turns and right turns in one loop.',
      variants: [{dir: 'E', prog: '2[F F F L F L F F F R F R]'}]},
    5: {id: 't5-ot', name: 'Kelp maze', introduces: 'forever+lanes', tb: ['move', 'moveN', 'left', 'right', 'forever'],
      task: 'Lanes through the kelp, forever, until the rock pool.',
      variants: [{dir: 'N', prog: '*[F3 R F2 R F3 L F2 L]', iter: 2}]},
    6: {id: 't6-ot', name: 'Walking the terraces', introduces: 'animate+nested', tb: ['move', 'left', 'right', 'frame', 'repeat'], animate: true,
      task: 'Two-frame walk down the terraces: loops inside loops.',
      variants: [{dir: 'E', prog: '2[3[F X] R 2[F X] L]'}]}
  };

  var MIRRORS = [
    {id: 'id', x: false, y: false},
    {id: 'flip-x', x: true, y: false},
    {id: 'flip-y', x: false, y: true},
    {id: 'turn-180', x: true, y: true}
  ];

  function mirrorDir(dir, m) {
    var d = dir;
    if (m.x && (d === 'E' || d === 'W')) {
      d = d === 'E' ? 'W' : 'E';
    }
    if (m.y && (d === 'N' || d === 'S')) {
      d = d === 'N' ? 'S' : 'N';
    }
    return d;
  }

  /** A single-axis mirror swaps left and right turns; a half turn keeps them. */
  function mirrorProg(program, m) {
    var swap = m.x !== m.y;
    return (program || []).map(function(b) {
      if (b.body) {
        return Object.assign({}, b, {body: mirrorProg(b.body, m)});
      }
      if (swap && (b.op === 'left' || b.op === 'right')) {
        return {op: b.op === 'left' ? 'right' : 'left'};
      }
      return Object.assign({}, b);
    });
  }

  function toolboxFor(grade, slot) {
    var g = TIDE_GRADES[Math.max(4, Math.min(6, Number(grade) || 4))];
    var tb = slot && slot.tb ? slot.tb.slice() : ['move', 'left', 'right', 'repeat'];
    return {moveN: tb.indexOf('moveN') !== -1, repeat: tb.indexOf('repeat') !== -1, forever: tb.indexOf('forever') !== -1,
      frame: tb.indexOf('frame') !== -1, depth: g.depth, blocks: tb, loops: true, say: 0};
  }

  /**
   * Walk a program from (0, 0) on an open plane; a forever loop runs `iter`
   * times. Returns {cells: [{x, y}], dir, firstChunk: {'x,y': 1}}.
   */
  function walkPath(program, dir, iter) {
    var DX = [0, 1, 0, -1];
    var DY = [-1, 0, 1, 0];
    var x = 0;
    var y = 0;
    var d = dir;
    var cells = [{x: 0, y: 0}];
    var chunk = {};
    var firstLoop = -1;
    (program || []).forEach(function(b, i) {
      if (firstLoop < 0 && b.body) {
        firstLoop = i;
      }
    });
    function exec(list, inChunk) {
      list.forEach(function(b) {
        if (b.op === 'move') {
          for (var k = 0; k < (b.n || 1); k++) {
            x += DX[d];
            y += DY[d];
            cells.push({x: x, y: y});
            if (inChunk) {
              chunk[x + ',' + y] = 1;
            }
          }
        } else if (b.op === 'left' || b.op === 'right') {
          d = (d + (b.op === 'left' ? 3 : 1)) % 4;
        } else if (b.body) {
          var times = b.op === 'forever' ? (iter || 1) : b.times;
          for (var r = 0; r < times; r++) {
            exec(b.body, inChunk && r === 0);
          }
        }
      });
    }
    (program || []).forEach(function(b, i) {
      exec([b], i === firstLoop);
    });
    return {cells: cells, dir: d, firstChunk: chunk};
  }

  /** Where the sea stars go: on each corner (where the bot turns), at most five; a straight run gets the listed cells. */
  function starCells(cells, list) {
    if (list && list.length) {
      return list.filter(function(i) { return i > 0 && i < cells.length - 1; });
    }
    var out = [];
    for (var i = 1; i < cells.length - 1; i++) {
      var a = cells[i - 1];
      var b = cells[i];
      var c = cells[i + 1];
      if ((b.x - a.x) !== (c.x - b.x) || (b.y - a.y) !== (c.y - b.y)) {
        out.push(i);
      }
    }
    if (out.length > 5) {
      var step = out.length / 5;
      var picked = [];
      for (var k = 0; k < 5; k++) {
        picked.push(out[Math.floor(k * step)]);
      }
      out = picked;
    }
    return out;
  }

  /**
   * Build one tide puzzle from a slot, a variant, a mirror and a jitter.
   * The map is the channel the par program walks; everything else is rock,
   * kelp or (Gr 5 crab waves) crab burrows.
   */
  function buildTide(grade, slot, index, variantIndex, mirrorIndex, jitter) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var spec = TIDE_GRADES[g];
    var v = slot.variants[variantIndex % slot.variants.length];
    var m = MIRRORS[mirrorIndex % MIRRORS.length];
    var program = mirrorProg(parseProg(v.prog), m);
    var dirL = mirrorDir(v.dir, m);
    var geo = walkPath(program, DIRS[dirL], v.iter);
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    geo.cells.forEach(function(c) {
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x);
      maxY = Math.max(maxY, c.y);
    });
    var bw = maxX - minX + 1;
    var bh = maxY - minY + 1;
    var roomX = spec.w - bw;
    var roomY = spec.h - bh;
    var j = Math.abs(Number(jitter) || 0);
    var ox = roomX < 0 ? 0 : Math.floor(roomX / 2) + (roomX >= 2 ? (j % 3) - 1 : 0);
    var oy = roomY < 0 ? 0 : Math.floor(roomY / 2) + (roomY >= 2 ? (Math.floor(j / 3) % 3) - 1 : 0);
    ox = Math.max(0, Math.min(Math.max(0, roomX), ox)) - minX;
    oy = Math.max(0, Math.min(Math.max(0, roomY), oy)) - minY;
    var grid = [];
    for (var y = 0; y < spec.h; y++) {
      grid.push(new Array(spec.w + 1).join('#').split(''));
    }
    var fits = roomX >= 0 && roomY >= 0;
    var path = geo.cells.map(function(c) { return {x: c.x + ox, y: c.y + oy}; });
    var stars = starCells(geo.cells, v.stars);
    if (fits) {
      path.forEach(function(c, i) {
        grid[c.y][c.x] = i === 0 ? 'S' : (i === path.length - 1 ? 'G' : '.');
      });
      stars.forEach(function(i) {
        grid[path[i].y][path[i].x] = '*';
      });
      // Crab burrows beside the channel (Gr 5 crab waves): never walkable, like rock.
      var want = slot.crabs || 0;
      var placed = 0;
      for (var k = 1; k < path.length - 1 && placed < want; k += 2) {
        var p = path[k];
        [[0, -1], [0, 1], [-1, 0], [1, 0]].some(function(dd) {
          var nx = p.x + dd[0];
          var ny = p.y + dd[1];
          if (nx >= 0 && ny >= 0 && nx < spec.w && ny < spec.h && grid[ny][nx] === '#') {
            grid[ny][nx] = '^';
            placed++;
            return true;
          }
          return false;
        });
      }
    }
    var rows = grid.map(function(r) { return r.join(''); });
    var tb = toolboxFor(g, slot);
    var level = fits ? S().fromRows(rows, {id: slot.id, moves: 'turtle', dir: dirL, toolbox: {moveN: tb.moveN, loops: true},
      requireAll: true, introduces: slot.introduces}) : null;
    var res = level ? S().check(level) : {ok: false, solvable: false, route: [], steps: 0, turns: 0};
    var par = countBlocks(program);
    if (level) {
      level.cap = {blocks: par + spec.slack};
    }
    var chunkCells = Object.keys(geo.firstChunk).map(function(key) {
      var xy = key.split(',');
      return {x: Number(xy[0]) + ox, y: Number(xy[1]) + oy};
    });
    var puzzle = {
      id: slot.id,
      index: index,
      grade: g,
      name: slot.name,
      task: slot.task,
      introduces: slot.introduces,
      animate: !!slot.animate,
      variant: variantIndex % slot.variants.length,
      mirror: m.id,
      jitter: j,
      rows: rows,
      dir: dirL,
      level: level,
      fits: fits,
      toolbox: tb,
      program: program,
      par: par,
      cap: par + spec.slack,
      slack: spec.slack,
      depth: depthOf(program),
      steps: res.steps,
      turns: res.turns,
      route: res.route,
      path: path,
      chunkCells: chunkCells,
      stars: stars.length,
      solvable: !!res.solvable
    };
    puzzle.loopFree = res.solvable ? loopFreeBlocks(puzzle, res.route) : 0;
    return puzzle;
  }

  /**
   * The fewest blocks for this level with no loop at all, from the solver's
   * shortest route: one block per straight run (move n) or per step, one
   * per turn, and for a two-frame walk a `next frame` after every step but
   * the last (the bot stops in the pool).
   */
  function loopFreeBlocks(puzzle, route) {
    var r = route || [];
    if (puzzle.animate) {
      var f = r.filter(function(a) { return a === 'F'; }).length;
      return f * 2 - 1 + (r.length - f);
    }
    return S().blocksFor(r, {moveN: puzzle.toolbox.moveN});
  }

  function tides(grade, seed) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var rand = rng((Number(seed) || 1) ^ 0x71DE);
    return TIDES[g].map(function(slot, i) {
      return buildTide(g, slot, i, Math.floor(rand() * 64), Math.floor(rand() * 64), Math.floor(rand() * 9));
    });
  }

  function overtimeTide(grade, seed) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var rand = rng((Number(seed) || 1) ^ 0x07E);
    return buildTide(g, OVERTIME_TIDES[g], 3, 0, Math.floor(rand() * 4), Math.floor(rand() * 9));
  }

  // ---------------------------------------------------------------------
  // The tide runner: the same rules on screen and in the tests.

  var FAIL_TEXT = {
    bump: 'Bump: rock in the way. Check the block that ran.',
    crab: 'A crab burrow! The bot backed off. Steer round it.',
    short: 'The bot stopped before the rock pool. Is the count big enough?',
    items: 'The bot reached the pool but left a sea star behind.',
    forever: 'The forever loop never reaches the rock pool. Check its body.',
    slide: 'The bot slid: flip to the next frame after every step.',
    flip: 'Two frame flips in a row: one flip per step, no more.',
    long: 'Too many steps: the tide came back in.',
    past: 'The bot reached the rock pool and kept going. Is the count too big?',
    nested: 'A loop inside a loop arrives in Grade 6. Keep loops side by side.',
    toolbox: 'That block is not in this puzzle\'s toolbox.'
  };

  /**
   * Run a program on a tide puzzle. Returns {ok, reason, text, trace:
   * [{x, y, dir, block, frame, got, bump, crab, turn, flip}], failAt (block
   * path such as "1.2"), steps, collected, items, at}.
   */
  function runTide(puzzle, program, opts) {
    var o = opts || {};
    var lv = puzzle.level;
    var DX = [0, 1, 0, -1];
    var DY = [-1, 0, 1, 0];
    var s = {x: lv.start.x, y: lv.start.y, d: lv.start.dir};
    var got = {};
    var collected = 0;
    var trace = [];
    var fail = '';
    var failAt = '';
    var done = false;
    var frame = 0;
    var last = '';
    var steps = 0;
    var forever = 0;
    var reached = false;
    var cap = o.maxSteps || 600;
    var itemAt = {};
    lv.items.forEach(function(it) { itemAt[it.x + ',' + it.y] = 1; });
    var need = lv.items.length;
    function win() {
      return s.x === lv.goal.x && s.y === lv.goal.y && collected === need;
    }
    function exec(list, path) {
      for (var i = 0; i < list.length && !fail && !done; i++) {
        step(list[i], path === '' ? String(i) : path + '.' + i);
      }
    }
    function step(b, p) {
      if (trace.length > cap) {
        fail = 'long';
        failAt = p;
        return;
      }
      if (b.op === 'move') {
        var n = Math.max(1, Number(b.n) || 1);
        for (var k = 0; k < n && !fail && !done; k++) {
          if (puzzle.animate && last === 'move') {
            fail = 'slide';
            failAt = p;
            trace.push({x: s.x, y: s.y, dir: s.d, block: p, frame: frame, slide: true});
            return;
          }
          var nx = s.x + DX[s.d];
          var ny = s.y + DY[s.d];
          var inside = nx >= 0 && ny >= 0 && nx < lv.w && ny < lv.h;
          var cell = inside ? lv.cells[ny * lv.w + nx] : 0;
          if (!inside || cell === 0) {
            fail = reached ? 'past' : 'bump';
            failAt = p;
            trace.push({x: s.x, y: s.y, dir: s.d, block: p, frame: frame, bump: true});
            return;
          }
          if (cell === 5) {
            fail = 'crab';
            failAt = p;
            trace.push({x: s.x, y: s.y, dir: s.d, block: p, frame: frame, bump: true, crab: true});
            return;
          }
          s.x = nx;
          s.y = ny;
          steps++;
          last = 'move';
          var key = nx + ',' + ny;
          var pick = !!itemAt[key] && !got[key];
          if (pick) {
            got[key] = 1;
            collected++;
          }
          trace.push({x: s.x, y: s.y, dir: s.d, block: p, frame: frame, got: pick});
          reached = win();
          // forever stops at the rock pool; a count must land there by itself.
          if (reached && forever > 0) {
            done = true;
            return;
          }
        }
      } else if (b.op === 'left' || b.op === 'right') {
        s.d = (s.d + (b.op === 'left' ? 3 : 1)) % 4;
        trace.push({x: s.x, y: s.y, dir: s.d, block: p, frame: frame, turn: true});
      } else if (b.op === 'frame') {
        if (puzzle.animate && last !== 'move') {
          fail = 'flip';
          failAt = p;
          trace.push({x: s.x, y: s.y, dir: s.d, block: p, frame: frame, flip: true, stop: true});
          return;
        }
        frame = 1 - frame;
        last = 'frame';
        trace.push({x: s.x, y: s.y, dir: s.d, block: p, frame: frame, flip: true});
      } else if (b.op === 'repeat') {
        for (var r = 0; r < (Number(b.times) || 0) && !fail && !done; r++) {
          exec(b.body || [], p);
        }
      } else if (b.op === 'forever') {
        forever++;
        for (var guard = 0; !fail && !done; guard++) {
          var before = steps;
          exec(b.body || [], p);
          if (!fail && !done && (steps === before || guard > 80)) {
            fail = 'forever';
            failAt = p;
          }
        }
        forever--;
      }
    }
    exec(program || [], '');
    var reason = fail;
    if (!fail && !done && !win()) {
      reason = s.x === lv.goal.x && s.y === lv.goal.y ? 'items' : 'short';
    }
    return {ok: !reason, reason: reason, text: reason ? FAIL_TEXT[reason] : '', trace: trace, failAt: failAt, steps: steps,
      collected: collected, items: need, at: {x: s.x, y: s.y, dir: s.d}, frame: frame};
  }

  /** Every block in pre-order with its path: [{path, block, depth}]. */
  function flatten(program) {
    var out = [];
    (function walk(list, prefix, depth) {
      (list || []).forEach(function(b, i) {
        var p = prefix === '' ? String(i) : prefix + '.' + i;
        out.push({path: p, block: b, depth: depth});
        if (b.body) {
          walk(b.body, p, depth + 1);
        }
      });
    })(program, '', 0);
    return out;
  }

  function sameBlock(a, b) {
    if (!a || !b || a.op !== b.op) {
      return false;
    }
    if (a.op === 'move') {
      return (a.n || 1) === (b.n || 1);
    }
    if (a.op === 'repeat') {
      return a.times === b.times && (a.body || []).length === (b.body || []).length;
    }
    if (a.op === 'forever') {
      return (a.body || []).length === (b.body || []).length;
    }
    return true;
  }

  function blockLabel(b) {
    if (!b) {
      return '';
    }
    if (b.op === 'move') {
      return b.n > 1 ? 'move ' + b.n : 'move';
    }
    if (b.op === 'left' || b.op === 'right') {
      return 'turn ' + b.op;
    }
    if (b.op === 'frame') {
      return 'next frame';
    }
    if (b.op === 'forever') {
      return 'forever';
    }
    return 'repeat ' + b.times;
  }

  /**
   * "Highlight the repeating chunk" (§4.10 W7): the first block that
   * differs from the par plan, and the par plan's repeating chunk.
   * Returns {path, index, want, chunk: [labels], ok}.
   */
  function tideHint(puzzle, program) {
    var mine = flatten(program);
    var par = flatten(puzzle.program);
    var firstLoop = puzzle.program.filter(function(b) { return b.body; })[0];
    var chunk = firstLoop ? firstLoop.body.map(blockLabel) : [];
    var res = runTide(puzzle, program);
    if (res.ok) {
      return {ok: true, index: -1, path: '', want: null, chunk: chunk};
    }
    for (var i = 0; i < par.length; i++) {
      if (!mine[i] || !sameBlock(mine[i].block, par[i].block) || mine[i].depth !== par[i].depth) {
        return {ok: false, index: i, path: mine[i] ? mine[i].path : '', want: par[i].block, wantDepth: par[i].depth, chunk: chunk};
      }
    }
    return {ok: false, index: mine.length > par.length ? par.length : -1, path: mine[par.length] ? mine[par.length].path : '',
      want: null, extra: true, chunk: chunk};
  }

  function tideScore(par, blocks, runs) {
    var base = 300;
    var over = Math.max(0, blocks - par);
    return Math.max(60, base - over * 40 - Math.max(0, runs - 1) * 25 + (blocks <= par ? 60 : 0));
  }

  /** Grade 6 Peek at the code: the blocks as read-only JavaScript. */
  function peekCode(program) {
    var lines = [];
    var vars = ['i', 'j', 'k'];
    (function walk(list, indent, depth) {
      (list || []).forEach(function(b) {
        var pad = new Array(indent + 1).join('  ');
        if (b.op === 'repeat') {
          var v = vars[Math.min(depth, 2)];
          lines.push(pad + 'for (let ' + v + ' = 0; ' + v + ' < ' + b.times + '; ' + v + '++) {');
          walk(b.body, indent + 1, depth + 1);
          lines.push(pad + '}');
        } else if (b.op === 'forever') {
          lines.push(pad + 'while (!atRockPool()) {');
          walk(b.body, indent + 1, depth + 1);
          lines.push(pad + '}');
        } else if (b.op === 'move') {
          lines.push(pad + 'move(' + (b.n > 1 ? b.n : '') + ');');
        } else if (b.op === 'frame') {
          lines.push(pad + 'nextFrame();');
        } else {
          lines.push(pad + (b.op === 'left' ? 'turnLeft();' : 'turnRight();'));
        }
      });
    })(program, 0, 0);
    return lines;
  }

  // ---------------------------------------------------------------------
  // Arcade explore: spot the repeating chunk; count-controlled vs forever.

  var EXPLORE_CHUNK = {prog: '3[F L F R]', dir: 'E', chunk: 4, times: 3, picks: [2, 3, 4]};

  function exploreChunk() {
    var slot = {id: 'explore-chunk', name: 'Rock steps', introduces: 'repeat', tb: ['move', 'left', 'right', 'repeat'],
      variants: [{dir: EXPLORE_CHUNK.dir, prog: EXPLORE_CHUNK.prog}]};
    var p = buildTide(4, slot, 0, 0, 0, 4);
    var flat = [];
    (function unroll(list) {
      list.forEach(function(b) {
        if (b.op === 'repeat') {
          for (var r = 0; r < b.times; r++) {
            unroll(b.body);
          }
        } else {
          flat.push(Object.assign({}, b));
        }
      });
    })(p.program);
    p.unrolled = flat;
    return p;
  }

  /** Tap where the pattern starts again: index EXPLORE_CHUNK.chunk is the start of chunk 2. */
  function chunkTap(index) {
    var c = EXPLORE_CHUNK.chunk;
    if (index === c) {
      return {ok: true, why: ''};
    }
    if (index === 0) {
      return {ok: false, why: 'That is where the first chunk starts. Where does the same pattern start again?'};
    }
    if (index % c === 0) {
      return {ok: false, why: 'That is a repeat too, but an earlier one starts the second chunk.'};
    }
    return {ok: false, why: 'Block ' + (index + 1) + ' is ' + ['move', 'turn left', 'move', 'turn right'][index % c] +
        ': the pattern starts with move, turn left.'};
  }

  var BEAM_CARDS = [
    {id: 'sweep', text: 'Sweep the lighthouse beam all night long.', answer: 'forever',
      why: 'All night has no count: it repeats forever.'},
    {id: 'horn', text: 'Sound the foghorn three times, then stop.', answer: 'repeat',
      why: 'A known number of times: repeat 3.'},
    {id: 'crab', text: 'Send a crab out of its burrow every 2 seconds.', answer: 'every',
      why: 'On a timer: every 2 seconds is a loop with a clock in it.'}
  ];

  var BEAM_LOOPS = [
    {id: 'repeat', label: 'repeat 3'},
    {id: 'forever', label: 'forever'},
    {id: 'every', label: 'every 2 s'}
  ];

  function beamCheck(card, loop) {
    var c = BEAM_CARDS.filter(function(x) { return x.id === card; })[0];
    if (!c) {
      return {ok: false, why: ''};
    }
    if (c.answer === loop) {
      return {ok: true, why: c.why};
    }
    var why = {
      sweep: {repeat: 'Three sweeps, then dark? The ships need the beam all night.', every: 'The beam never pauses between sweeps: it just keeps going.'},
      horn: {forever: 'Forever would wake the whole coast. Three times, then stop.', every: 'No timer in this one: exactly three blasts.'},
      crab: {repeat: 'Three crabs and done? The crabs keep coming, two seconds apart.', forever: 'Close, but forever has no clock. These come every 2 seconds.'}
    };
    return {ok: false, why: (why[card] || {})[loop] || 'Try another loop.'};
  }

  // ---------------------------------------------------------------------
  // Signal Console sandbox (Grades 7–9).

  var CONSOLE_W = 240;
  var CONSOLE_H = 136;
  var CONST = {HERO: 0, CRAB: 1, STAR: 2, SEA: 0, SAND: 1, INK: 2, POP: 3, W: 240, H: 136};
  var API_NAMES = ['cls', 'spr', 'rect', 'circ', 'print', 'btn', 'hit', 'sfx', 'rnd'];
  var BANNED_C = /\b(while|do|eval|Function|window|document|globalThis|self|localStorage|fetch|XMLHttpRequest|import|require|constructor|prototype|__proto__|this|new|class|async|await|yield|setTimeout|setInterval)\b|=>|Math\s*\.\s*random/;
  var LOOP_LIMIT = 5000;

  /** Lines that count: not blank, not only a comment, not a lone brace. */
  function lineCount(src) {
    return String(src || '').split('\n').filter(function(l) {
      var t = l.replace(/\/\/.*$/, '').trim();
      return t && !/^[{}\]);,]*$/.test(t);
    }).length;
  }

  /**
   * Put a guard call as the first statement of every for loop, so a loop
   * that never stops is caught inside one frame. Every for needs braces.
   */
  function guardLoops(src) {
    var out = '';
    var i = 0;
    var re = /\bfor\s*\(/g;
    var m;
    while ((m = re.exec(src))) {
      var open = m.index + m[0].length - 1;
      var depth = 0;
      var j = open;
      for (; j < src.length; j++) {
        var ch = src.charAt(j);
        if (ch === '(') {
          depth++;
        } else if (ch === ')') {
          depth--;
          if (depth === 0) {
            break;
          }
        }
      }
      if (j >= src.length) {
        return {ok: false, why: 'A for ( … ) is missing its closing bracket.', index: m.index};
      }
      var k = j + 1;
      while (k < src.length && /\s/.test(src.charAt(k))) {
        k++;
      }
      if (src.charAt(k) !== '{') {
        return {ok: false, why: 'Put the loop body in { } after for ( … ).', index: m.index};
      }
      out += src.slice(i, k + 1) + ' __g();';
      i = k + 1;
      re.lastIndex = k + 1;
    }
    return {ok: true, text: out + src.slice(i)};
  }

  function lineOfIndex(src, index) {
    return String(src).slice(0, Math.max(0, index)).split('\n').length - 1;
  }

  /** The 0-based line of the child's code an error points at (the Function header takes two lines, "use strict" one). */
  function errLine(err) {
    var st = String(err && err.stack || '');
    var m = /,\s*<anonymous>:(\d+):\d+\)/.exec(st) || /^\s*at [^(]*\(?<anonymous>:(\d+):\d+/m.exec(st) || /line (\d+)/.exec(st);
    return m ? Math.max(-1, Number(m[1]) - 4) : -1;
  }

  function stateNames(src) {
    var names = {};
    var re = /\b(?:let|const|var)\s+([A-Za-z_$][\w$]*)/g;
    var m;
    while ((m = re.exec(src))) {
      names[m[1]] = 1;
    }
    re = /\bfunction\s+([A-Za-z_$][\w$]*)/g;
    while ((m = re.exec(src))) {
      names[m[1]] = 1;
    }
    return Object.keys(names);
  }

  /**
   * Compile a console program. env: {consts: {MAX, SPAWN, …}}. Returns
   * {ok, why, line, boot(api) → {TIC, get(), fn(name)}}. Top-level code
   * runs once at boot (the cart's setup), TIC() once per frame.
   */
  function compileConsole(src, env) {
    var text = String(src || '');
    var e = env || {};
    if (text.length > 8000) {
      return {ok: false, why: 'The program is too long for the console (8000 characters).', line: -1};
    }
    var stripped = text.replace(/\/\/.*$/gm, '').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, '""');
    var bad = stripped.match(BANNED_C);
    if (bad) {
      var word = bad[1] || (/random/.test(bad[0]) ? 'Math.random' : '=>');
      var at = -1;
      text.split('\n').some(function(l, i) {
        if (l.replace(/\/\/.*$/, '').indexOf(word === 'Math.random' ? 'random' : word) !== -1) {
          at = i;
          return true;
        }
        return false;
      });
      var tip = word === 'while' || word === 'do' ? 'Use a for loop: the console counts it.' :
          (word === 'Math.random' ? 'Use rnd(n): the console needs the same run every time.' : 'Use let, for, if and functions.');
      return {ok: false, why: '"' + word + '" is not allowed in the console. ' + tip, line: at};
    }
    if (!/\bfunction\s+TIC\s*\(\s*\)/.test(text)) {
      return {ok: false, why: 'Keep the game loop: function TIC() { … }', line: -1};
    }
    var guarded = guardLoops(text);
    if (!guarded.ok) {
      return {ok: false, why: guarded.why, line: lineOfIndex(text, guarded.index)};
    }
    var consts = Object.assign({}, CONST, e.consts || {});
    var constNames = Object.keys(consts);
    var names = stateNames(text).filter(function(n) { return constNames.indexOf(n) === -1 && API_NAMES.indexOf(n) === -1; });
    var getter = 'return {TIC: typeof TIC === "function" ? TIC : null, get: function() { return {' +
      names.map(function(n) { return JSON.stringify(n) + ': typeof ' + n + ' === "undefined" ? undefined : ' + n; }).join(', ') +
      '}; }};';
    var maker;
    try {
      /* eslint-disable no-new-func */
      maker = new Function(API_NAMES.concat(constNames, ['__g']).join(','), '"use strict";\n' + guarded.text + '\n' + getter);
    } catch (err) {
      return {ok: false, why: 'The console can\'t read it: ' + String(err.message || err), line: errLine(err)};
    }
    return {
      ok: true,
      why: '',
      names: names,
      consts: consts,
      boot: function(api, guard) {
        var args = API_NAMES.map(function(n) { return api[n]; }).concat(constNames.map(function(n) { return consts[n]; }), [guard]);
        return maker.apply(null, args);
      }
    };
  }

  /** The scripted joypad: up 0, down 1, left 2, right 3. Repeats every 240 frames. */
  var PAD = [[3, 46], [1, 22], [3, 40], [0, 34], [3, 38], [1, 30], [2, 30]];

  function padAt(frame, script) {
    var s = script || PAD;
    var total = s.reduce(function(n, x) { return n + x[1]; }, 0);
    var f = frame % total;
    for (var i = 0; i < s.length; i++) {
      if (f < s[i][1]) {
        return s[i][0];
      }
      f -= s[i][1];
    }
    return -1;
  }

  function seeded(seed) {
    var rand = rng(seed || 1);
    return function(n) {
      return Math.floor(rand() * (Number(n) || 1));
    };
  }

  /**
   * Run a console program for `frames` frames (opts.frames), recording each
   * frame's draw calls and the watched state. opts: {consts, pad, seed,
   * watch: [names], keys(frame) → btn index or -1}. Returns {ok, error,
   * line, frames: [{t, draws, hits, state}], final}.
   */
  function runConsole(src, opts) {
    var o = opts || {};
    var comp = compileConsole(src, {consts: o.consts});
    if (!comp.ok) {
      return {ok: false, compile: true, error: comp.why, line: comp.line, frames: []};
    }
    var frames = [];
    var draws = [];
    var hits = [];
    var t = 0;
    var loops = 0;
    var pressed = -1;
    var api = {
      cls: function(c) { draws = [{k: 'cls', c: c}]; },
      spr: function(id, x, y, f) { draws.push({k: 'spr', id: id, x: Number(x), y: Number(y), f: Number(f) || 0}); },
      rect: function(x, y, w, h, c) { draws.push({k: 'rect', x: x, y: y, w: w, h: h, c: c}); },
      circ: function(x, y, r, c) { draws.push({k: 'circ', x: x, y: y, r: r, c: c}); },
      print: function(text, x, y, c) { draws.push({k: 'print', text: String(text), x: x, y: y, c: c}); },
      btn: function(i) { return pressed === Number(i); },
      hit: function(a, b) {
        if (!a || !b || typeof a.x !== 'number' || typeof b.x !== 'number') {
          throw new Error('hit(a, b) needs two things with x and y');
        }
        var yes = Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 10;
        if (yes) {
          hits.push([Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y)]);
        }
        return yes;
      },
      sfx: function() {},
      rnd: seeded(o.seed || 7)
    };
    function guard() {
      if (++loops > LOOP_LIMIT) {
        throw new Error('LOOP_LIMIT');
      }
    }
    var game;
    try {
      game = comp.boot(api, guard);
    } catch (err) {
      return {ok: false, error: runtimeWhy(err), line: errLine(err), frames: []};
    }
    if (!game.TIC) {
      return {ok: false, error: 'Keep the game loop: function TIC() { … }', line: -1, frames: []};
    }
    var n = o.frames || 60;
    var watch = o.watch || comp.names;
    for (var f = 0; f < n; f++) {
      t = f;
      loops = 0;
      hits = [];
      pressed = o.keys ? o.keys(f) : padAt(f, o.pad);
      try {
        game.TIC();
      } catch (err2) {
        return {ok: false, error: runtimeWhy(err2), line: errLine(err2), frames: frames, at: f};
      }
      var st = {};
      var all = game.get();
      watch.forEach(function(name) {
        var v = all[name];
        st[name] = v === undefined || typeof v === 'function' ? undefined : JSON.parse(JSON.stringify(v));
      });
      frames.push({t: t, draws: draws.slice(), hits: hits.slice(), state: st, pad: pressed});
    }
    return {ok: true, frames: frames, final: frames[frames.length - 1] || null, game: game};
  }

  function runtimeWhy(err) {
    var msg = String(err && err.message || err);
    if (msg === 'LOOP_LIMIT') {
      return 'A loop ran ' + LOOP_LIMIT + ' times in one frame. Does its count ever stop?';
    }
    var m = /Cannot read propert(?:y|ies) of undefined \(reading '([^']+)'\)/.exec(msg) || /undefined is not an object \(evaluating '([^']+)'\)/.exec(msg);
    if (m) {
      return 'Crash: something was undefined when the code read .' + m[1].replace(/^.*\./, '') + '. An index past the end of the array?';
    }
    if (/is not defined/.test(msg)) {
      return 'Crash: ' + msg + '. Check the spelling.';
    }
    return 'Crash: ' + msg;
  }

  function sprList(frame, id) {
    return frame.draws.filter(function(d) { return d.k === 'spr' && d.id === id; }).map(function(d) {
      return Math.round(d.x) + ',' + Math.round(d.y);
    }).sort();
  }

  // Console exercises per grade. starter/ref are whole programs built from seeded positions.

  function crabRow(rand, n, y0, spread) {
    var out = [];
    var gap = Math.floor(224 / n);
    for (var i = 0; i < n; i++) {
      out.push({x: 8 + i * gap, y: y0 + intIn(rand, 0, spread)});
    }
    return out;
  }

  function objList(list, keys) {
    var parts = list.map(function(o) {
      return '{' + keys.map(function(k) { return k + ': ' + o[k]; }).join(', ') + '}';
    });
    var lines = [];
    for (var i = 0; i < parts.length; i += 4) {
      lines.push('  ' + parts.slice(i, i + 4).join(', ') + (i + 4 < parts.length ? ',' : ''));
    }
    return '[\n' + lines.join('\n') + '\n]';
  }

  var HERO_PAD = ['  if (btn(0)) hero.y -= 1;', '  if (btn(1)) hero.y += 1;', '  if (btn(2)) hero.x -= 1;', '  if (btn(3)) hero.x += 1;'];

  /** Where the scripted joypad takes a hero starting at (x0, y0): one point per frame. */
  function heroTrack(x0, y0, frames) {
    var out = [];
    var x = x0;
    var y = y0;
    for (var f = 0; f < frames; f++) {
      var p = padAt(f);
      if (p === 0) {
        y -= 1;
      } else if (p === 1) {
        y += 1;
      } else if (p === 2) {
        x -= 1;
      } else if (p === 3) {
        x += 1;
      }
      out.push({x: x, y: y});
    }
    return out;
  }

  var CONSOLE_GRADES = {
    7: {slack: 3, entities: 8, exercises: ['c7-draw', 'c7-move', 'c7-hit'], overtime: 'c7-ot'},
    8: {slack: 2, entities: 'machine', exercises: ['c8-spawn', 'c8-collect'], overtime: 'c8-ot'},
    9: {slack: 1, entities: 'machine', exercises: ['c9-wave', 'c9-remove'], overtime: 'c9-ot'}
  };

  /** The W1 machine's entity cap, kept small enough to watch fill up (§4.11 W7 Gr 8). */
  function maxFor(machine) {
    var m = Number(machine && machine.maxEntities) || 24;
    return Math.max(6, Math.min(48, m));
  }

  /**
   * Build one console exercise. Returns {id, name, task, introduces,
   * starter, ref, consts, frames, watch, sig(frame), explain(mine, want,
   * frame, i), verify(run), entities, cap, refLines, loopFree, hintLine,
   * hintText}.
   */
  function consoleFor(grade, id, seed, machine) {
    var g = Math.max(7, Math.min(9, Number(grade) || 7));
    var rand = rng((Number(seed) || 1) ^ hashSeed(id));
    var spec = CONSOLE_GRADES[g];
    var MAX = maxFor(machine);
    var x;
    if (id === 'c7-draw') {
      var crabs = crabRow(rand, 8, 84, 18);
      x = {name: 'The crab line', task: 'Draw all 8 crabs, not just the first.', introduces: 'array-loop',
        head: ['let crabs = ' + objList(crabs, ['x', 'y']) + ';', ''],
        tic: ['  cls(SEA);', '  // Draw every crab, not just crabs[0].', '  spr(CRAB, crabs[0].x, crabs[0].y);'],
        ticRef: ['  cls(SEA);', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }'],
        frames: 4, watch: ['crabs'], entities: 8, loopBody: 1,
        sig: function(fr) { return sprList(fr, 1).join('|'); },
        explain: function(mine, want) {
          var a = sprList(mine, 1).length;
          return a < 8 ? 'Only ' + a + ' of 8 crabs drawn. Loop over the array: crabs[i].' : 'The crabs are drawn in the wrong places.';
        },
        verify: function(run) { return run.frames.every(function(fr) { return sprList(fr, 1).length === 8; }) ? '' : 'the reference does not draw 8 crabs'; },
        hintText: 'for (let i = 0; i < crabs.length; i++) {', hintAt: 2};
    } else if (id === 'c7-move') {
      var row = crabRow(rand, 8, 60, 50);
      x = {name: 'Scuttle left', task: 'Move every crab 1 pixel left each frame.', introduces: 'update-loop',
        head: ['let crabs = ' + objList(row, ['x', 'y']) + ';', ''],
        tic: ['  for (let i = 0; i < crabs.length; i++) {', '    // Move crab i left by 1 pixel here.', '    if (crabs[i].x < -16) {',
          '      crabs[i].x = 240;', '    }', '  }', '  cls(SEA);', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }'],
        ticRef: ['  for (let i = 0; i < crabs.length; i++) {', '    crabs[i].x -= 1;', '    if (crabs[i].x < -16) {', '      crabs[i].x = 240;', '    }', '  }',
          '  cls(SEA);', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }'],
        frames: 240, watch: ['crabs'], entities: 8, loopBody: 1,
        sig: function(fr) { return (fr.state.crabs || []).map(function(c) { return Math.round(c.x); }).join(','); },
        explain: function(mine, want, f) {
          var a = (mine.state.crabs || []).filter(function(c, i) { return want.state.crabs[i] && Math.round(c.x) !== Math.round(want.state.crabs[i].x); }).length;
          return 'Frame ' + (f + 1) + ': ' + a + ' crab' + (a === 1 ? ' is' : 's are') + ' in the wrong place. Each frame, every crab: x -= 1.';
        },
        verify: function(run) {
          var a = run.frames[0].state.crabs;
          var b = run.frames[1].state.crabs;
          return a.every(function(c, i) { return b[i].x === c.x - 1 || b[i].x === 240; }) ? '' : 'the reference crabs do not move 1 pixel left';
        },
        hintText: 'crabs[i].x -= 1;', hintAt: 1};
    } else if (id === 'c7-hit' || id === 'c7-ot') {
      var hc = crabRow(rand, 8, 40, 60);
      var ot = id === 'c7-ot';
      var stars7 = ot ? heroTrack(20, 60, 200).filter(function(p, i) { return i % 40 === 30; }).map(function(p) { return {x: p.x, y: p.y, got: false}; }) : [];
      x = {name: ot ? 'Crabs and stars' : 'Ouch, a crab', introduces: ot ? 'collision+collect' : 'collision',
        task: ot ? 'Two collision loops: crabs cost a life, stars score 10.' : 'Inside the loop: if a crab hits the hero, lose a life.',
        head: ['let hero = {x: 20, y: 60};', 'let crabs = ' + objList(hc, ['x', 'y']) + ';', 'let lives = 3;'].concat(ot ?
          ['let stars = ' + objList(stars7, ['x', 'y', 'got']) + ';', 'let score = 0;'] : []).concat(['']),
        tic: HERO_PAD.concat(['  for (let i = 0; i < crabs.length; i++) {', '    crabs[i].x -= 1;', '    if (crabs[i].x < -16) {', '      crabs[i].x = 240;', '    }',
          '    // If crab i hits the hero: lives -= 1, and send that crab back to x = 240.', '  }'],
          ot ? ['  // Loop over the stars too: a star the hero hits (not got yet) is got, score += 10.'] : [],
          ['  cls(SEA);', '  spr(HERO, hero.x, hero.y);', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }'],
          ot ? ['  for (let i = 0; i < stars.length; i++) {', '    if (!stars[i].got) {', '      spr(STAR, stars[i].x, stars[i].y);', '    }', '  }'] : [],
          ['  print("Lives " + lives, 4, 4, INK);']),
        ticRef: HERO_PAD.concat(['  for (let i = 0; i < crabs.length; i++) {', '    crabs[i].x -= 1;', '    if (crabs[i].x < -16) {', '      crabs[i].x = 240;', '    }',
          '    if (hit(hero, crabs[i])) {', '      lives -= 1;', '      crabs[i].x = 240;', '    }', '  }'],
          ot ? ['  for (let i = 0; i < stars.length; i++) {', '    if (!stars[i].got && hit(hero, stars[i])) {', '      stars[i].got = true;', '      score += 10;', '    }', '  }'] : [],
          ['  cls(SEA);', '  spr(HERO, hero.x, hero.y);', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }'],
          ot ? ['  for (let i = 0; i < stars.length; i++) {', '    if (!stars[i].got) {', '      spr(STAR, stars[i].x, stars[i].y);', '    }', '  }'] : [],
          ['  print("Lives " + lives, 4, 4, INK);']),
        frames: 360, watch: ot ? ['lives', 'crabs', 'score', 'stars'] : ['lives', 'crabs'], entities: 8, loopBody: 4,
        sig: function(fr) {
          return fr.state.lives + '|' + (fr.state.crabs || []).map(function(c) { return Math.round(c.x); }).join(',') +
            (ot ? '|' + fr.state.score : '');
        },
        explain: function(mine, want, f) {
          if (ot && mine.state.score !== want.state.score) {
            return 'Frame ' + (f + 1) + ': score is ' + mine.state.score + ' but the hero has touched stars worth ' + want.state.score + '.';
          }
          if (mine.state.lives !== want.state.lives) {
            return 'Frame ' + (f + 1) + ': a crab touched the hero. Lives should be ' + want.state.lives + ', yours says ' + mine.state.lives + '.';
          }
          return 'Frame ' + (f + 1) + ': after a hit, send that crab back to x = 240 so it can\'t hit again.';
        },
        verify: function(run) {
          var l = run.final.state.lives;
          if (!(l <= 1)) {
            return 'the reference run only loses ' + (3 - l) + ' lives';
          }
          return !ot || run.final.state.score >= 20 ? '' : 'the reference run collects too few stars';
        },
        hintText: 'if (hit(hero, crabs[i])) {', hintAt: 9};
    } else if (id === 'c8-spawn' || id === 'c8-ot') {
      var ot8 = id === 'c8-ot';
      x = {name: ot8 ? 'Spawn and dodge' : 'Timed spawns', introduces: ot8 ? 'spawn+collision' : 'spawn',
        task: ot8 ? 'Spawn every SPAWN frames up to MAX, and hits cost a life.' : 'Every SPAWN frames, push a crab. Never more than MAX.',
        consts: {MAX: MAX, SPAWN: 10},
        head: ['// Your W1 machine runs MAX = ' + MAX + ' entities at once.', ot8 ? 'let hero = {x: 20, y: 60};' : '', 'let crabs = [];',
          'let t = 0;'].concat(ot8 ? ['let lives = 3;'] : []).concat(['']).filter(function(l, i) { return l || i > 1; }),
        tic: ['  t = t + 1;'].concat(ot8 ? HERO_PAD : [], ['  // Every SPAWN frames (t % SPAWN === 0), push {x: 240, y: rnd(120)}', '  // into crabs, but only while crabs.length < MAX.',
          '  for (let i = 0; i < crabs.length; i++) {', '    crabs[i].x -= 2;', '    if (crabs[i].x < -16) {', '      crabs[i].x = 240;', '    }'],
          ot8 ? ['    if (hit(hero, crabs[i])) {', '      lives -= 1;', '      crabs[i].x = 240;', '    }'] : [],
          ['  }', '  cls(SEA);'], ot8 ? ['  spr(HERO, hero.x, hero.y);'] : [],
          ['  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }', '  print(crabs.length + " / " + MAX, 4, 4, INK);']),
        ticRef: ['  t = t + 1;'].concat(ot8 ? HERO_PAD : [], ['  if (t % SPAWN === 0 && crabs.length < MAX) {', '    crabs.push({x: 240, y: rnd(120)});', '  }',
          '  for (let i = 0; i < crabs.length; i++) {', '    crabs[i].x -= 2;', '    if (crabs[i].x < -16) {', '      crabs[i].x = 240;', '    }'],
          ot8 ? ['    if (hit(hero, crabs[i])) {', '      lives -= 1;', '      crabs[i].x = 240;', '    }'] : [],
          ['  }', '  cls(SEA);'], ot8 ? ['  spr(HERO, hero.x, hero.y);'] : [],
          ['  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }', '  print(crabs.length + " / " + MAX, 4, 4, INK);']),
        frames: 10 * (MAX + 6), watch: ot8 ? ['crabs', 'lives'] : ['crabs'], entities: MAX, loopFree: Infinity,
        sig: function(fr) { return (fr.state.crabs || []).length + (ot8 ? '|' + fr.state.lives : ''); },
        explain: function(mine, want, f) {
          var a = (mine.state.crabs || []).length;
          var b = (want.state.crabs || []).length;
          if (a > MAX) {
            return 'Frame ' + (f + 1) + ': ' + a + ' crabs, over your machine\'s MAX of ' + MAX + '. Check crabs.length < MAX first.';
          }
          if (a !== b) {
            return 'Frame ' + (f + 1) + ' (t = ' + (f + 1) + '): there should be ' + b + ' crabs, you have ' + a + '. Spawn when t % SPAWN === 0.';
          }
          return 'Frame ' + (f + 1) + ': lives should be ' + want.state.lives + '. Check the hit inside the loop.';
        },
        verify: function(run) {
          var lens = run.frames.map(function(fr) { return fr.state.crabs.length; });
          if (Math.max.apply(null, lens) !== MAX) {
            return 'the reference never reaches MAX';
          }
          return lens[29] === 3 ? '' : 'the reference does not spawn every 10 frames';
        },
        hintText: 'if (t % SPAWN === 0 && crabs.length < MAX) {', hintAt: ot8 ? 5 : 1};
    } else if (id === 'c8-collect') {
      var track = heroTrack(14, 60, 240);
      var st8 = [];
      for (var k8 = 0; k8 < 6; k8++) {
        var p8 = track[18 + k8 * 34 + intIn(rand, 0, 6)];
        st8.push({x: p8.x, y: p8.y, got: false});
      }
      x = {name: 'Star sweep', task: 'Loop over the stars: the hero collects each one it touches.', introduces: 'collision',
        consts: {MAX: MAX},
        head: ['let hero = {x: 14, y: 60};', 'let stars = ' + objList(st8, ['x', 'y', 'got']) + ';', 'let score = 0;', ''],
        tic: HERO_PAD.concat(['  // Loop over the stars: if the hero hits one that is not got,', '  // set got to true and add 10 to score.', '  cls(SEA);',
          '  spr(HERO, hero.x, hero.y);', '  for (let i = 0; i < stars.length; i++) {', '    if (!stars[i].got) {', '      spr(STAR, stars[i].x, stars[i].y);', '    }', '  }',
          '  print("Score " + score, 4, 4, INK);']),
        ticRef: HERO_PAD.concat(['  for (let i = 0; i < stars.length; i++) {', '    if (!stars[i].got && hit(hero, stars[i])) {', '      stars[i].got = true;',
          '      score += 10;', '    }', '  }', '  cls(SEA);', '  spr(HERO, hero.x, hero.y);', '  for (let i = 0; i < stars.length; i++) {', '    if (!stars[i].got) {',
          '      spr(STAR, stars[i].x, stars[i].y);', '    }', '  }', '  print("Score " + score, 4, 4, INK);']),
        frames: 240, watch: ['score', 'stars'], entities: 6, loopBody: 4,
        sig: function(fr) { return fr.state.score + '|' + (fr.state.stars || []).map(function(s) { return s.got ? 1 : 0; }).join(''); },
        explain: function(mine, want, f) {
          if (mine.state.score > want.state.score) {
            return 'Frame ' + (f + 1) + ': score ' + mine.state.score + ' is too high. A star that is got must not score again.';
          }
          return 'Frame ' + (f + 1) + ': the hero is touching a star. Score should be ' + want.state.score + ', yours is ' + mine.state.score + '.';
        },
        verify: function(run) { return run.final.state.score === 60 ? '' : 'the reference collects ' + run.final.state.score / 10 + ' of 6 stars'; },
        hintText: 'for (let i = 0; i < stars.length; i++) {', hintAt: 4};
    } else if (id === 'c9-wave' || id === 'c9-ot') {
      var ot9 = id === 'c9-ot';
      x = {name: ot9 ? 'Waves wash out' : 'Crab waves', introduces: ot9 ? 'wave+remove' : 'spawn-wave',
        task: ot9 ? 'Waves of WAVE crabs; a crab past the left edge is spliced out.' : 'Every SPAWN frames a wave of WAVE crabs: a loop inside the spawn.',
        consts: {MAX: MAX, SPAWN: 30, WAVE: 3},
        head: ['// MAX = ' + MAX + ' (your W1 machine) · a wave every SPAWN = 30 frames', 'let crabs = [];', 'let t = 0;', ''],
        tic: ['  t = t + 1;', '  if (t % SPAWN === 0) {', '    // Push WAVE crabs: {x: 240 + k * 14, y: 16 + k * 36},', '    // but never more than MAX in total.', '  }',
          '  for (let i = ' + (ot9 ? 'crabs.length - 1; i >= 0; i--' : '0; i < crabs.length; i++') + ') {', '    crabs[i].x -= 1;'].concat(ot9 ?
          ['    // Past the left edge (x < -16)? Remove crab i from the array.'] : ['    if (crabs[i].x < -16) {', '      crabs[i].x = 240;', '    }'],
          ['  }', '  cls(SEA);', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }', '  print(crabs.length + " / " + MAX, 4, 4, INK);']),
        ticRef: ['  t = t + 1;', '  if (t % SPAWN === 0) {', '    for (let k = 0; k < WAVE; k++) {', '      if (crabs.length < MAX) {', '        crabs.push({x: 240 + k * 14, y: 16 + k * 36});',
          '      }', '    }', '  }', '  for (let i = ' + (ot9 ? 'crabs.length - 1; i >= 0; i--' : '0; i < crabs.length; i++') + ') {', '    crabs[i].x -= 1;'].concat(ot9 ?
          ['    if (crabs[i].x < -16) {', '      crabs.splice(i, 1);', '    }'] : ['    if (crabs[i].x < -16) {', '      crabs[i].x = 240;', '    }'],
          ['  }', '  cls(SEA);', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }', '  print(crabs.length + " / " + MAX, 4, 4, INK);']),
        frames: ot9 ? 420 : 30 * (Math.ceil(MAX / 3) + 3), watch: ['crabs'], entities: MAX, loopFree: Infinity,
        sig: function(fr) { return (fr.state.crabs || []).length + '|' + (fr.state.crabs || []).map(function(c) { return Math.round(c.x); }).join(','); },
        explain: function(mine, want, f) {
          var a = (mine.state.crabs || []).length;
          var b = (want.state.crabs || []).length;
          if (a > MAX) {
            return 'Frame ' + (f + 1) + ': ' + a + ' crabs, over MAX = ' + MAX + '. Check crabs.length < MAX inside the wave loop.';
          }
          if (a !== b) {
            return 'Frame ' + (f + 1) + ': there should be ' + b + ' crabs, you have ' + a + '. ' +
              (ot9 && a > b ? 'Crabs past the left edge must leave the array.' : 'A wave is WAVE pushes in a for loop.');
          }
          return 'Frame ' + (f + 1) + ': the crabs are in the wrong places. Start each wave at x = 240 + k * 14.';
        },
        verify: function(run) {
          var lens = run.frames.map(function(fr) { return fr.state.crabs.length; });
          if (lens[29] !== 3) {
            return 'the reference first wave is not 3 crabs';
          }
          if (ot9) {
            return Math.min.apply(null, lens.slice(300)) < Math.max.apply(null, lens) ? '' : 'the reference never removes a crab';
          }
          return Math.max.apply(null, lens) === MAX ? '' : 'the reference never reaches MAX';
        },
        hintText: ot9 ? 'crabs.splice(i, 1);' : 'for (let k = 0; k < WAVE; k++) {', hintAt: ot9 ? 7 : 2};
    } else if (id === 'c9-remove') {
      var tr = heroTrack(14, 60, 240);
      var st9 = [];
      for (var k9 = 0; k9 < 4; k9++) {
        var p9 = tr[20 + k9 * 50 + intIn(rand, 0, 8)];
        // Pairs side by side: the hero touches both in the same frame.
        st9.push({x: p9.x, y: p9.y - 3});
        st9.push({x: p9.x, y: p9.y + 3});
      }
      x = {name: 'Pick up and remove', introduces: 'remove-safely',
        task: 'Collected stars leave the array. Two side by side: none skipped.',
        consts: {MAX: MAX},
        head: ['let hero = {x: 14, y: 60};', 'let stars = ' + objList(st9, ['x', 'y']) + ';', 'let score = 0;', ''],
        tic: HERO_PAD.concat(['  // Stars come in pairs. This loop skips one of each pair. Why?', '  for (let i = 0; i < stars.length; i++) {', '    if (hit(hero, stars[i])) {',
          '      stars.splice(i, 1);', '      score += 10;', '    }', '  }', '  cls(SEA);', '  spr(HERO, hero.x, hero.y);', '  for (let i = 0; i < stars.length; i++) {',
          '    spr(STAR, stars[i].x, stars[i].y);', '  }', '  print("Score " + score, 4, 4, INK);']),
        ticRef: HERO_PAD.concat(['  for (let i = stars.length - 1; i >= 0; i--) {', '    if (hit(hero, stars[i])) {', '      stars.splice(i, 1);', '      score += 10;',
          '    }', '  }', '  cls(SEA);', '  spr(HERO, hero.x, hero.y);', '  for (let i = 0; i < stars.length; i++) {', '    spr(STAR, stars[i].x, stars[i].y);', '  }',
          '  print("Score " + score, 4, 4, INK);']),
        frames: 240, watch: ['score', 'stars'], entities: 8, loopBody: 4,
        sig: function(fr) { return fr.state.score + '|' + (fr.state.stars || []).length; },
        explain: function(mine, want, f) {
          var a = (mine.state.stars || []).length;
          var b = (want.state.stars || []).length;
          if (a > b) {
            return 'Frame ' + (f + 1) + ': two stars touched the hero but only one left. splice() slides the next star into slot i, then i++ skips it. Count down.';
          }
          return 'Frame ' + (f + 1) + ': score should be ' + want.state.score + ', yours is ' + mine.state.score + '.';
        },
        verify: function(run) {
          var double = run.frames.some(function(fr, i) { return i > 0 && run.frames[i - 1].state.stars.length - fr.state.stars.length === 2; });
          if (!double) {
            return 'no frame in the reference picks up two stars at once';
          }
          return run.final.state.stars.length === 0 && run.final.state.score === 80 ? '' : 'the reference leaves stars behind';
        },
        hintText: 'for (let i = stars.length - 1; i >= 0; i--) {', hintAt: 5};
    } else {
      return null;
    }
    var head = ['// Signal Console · 240×136 · TIC() runs 30 times a second.'].concat(x.head);
    x.starter = head.concat(['function TIC() {'], x.tic, ['}']).join('\n');
    x.ref = head.concat(['function TIC() {'], x.ticRef, ['}']).join('\n');
    x.id = id;
    x.grade = g;
    x.consts = Object.assign({MAX: MAX}, x.consts || {});
    x.refLines = lineCount(x.ref);
    x.cap = x.refLines + spec.slack;
    x.slack = spec.slack;
    if (x.loopFree === undefined) {
      x.loopFree = x.refLines - 2 + x.loopBody * (x.entities - 1);
    }
    // Hint: the line of the starter to change, counted from the top of the file.
    x.hintLine = head.length + 1 + (x.hintAt || 0);
    x.seed = Number(seed) || 1;
    x.max = MAX;
    return x;
  }

  function consoles(grade, seed, machine) {
    var g = Math.max(7, Math.min(9, Number(grade) || 7));
    return CONSOLE_GRADES[g].exercises.map(function(id, i) {
      var c = consoleFor(g, id, seed, machine);
      c.index = i;
      return c;
    });
  }

  function overtimeConsole(grade, seed, machine) {
    var g = Math.max(7, Math.min(9, Number(grade) || 7));
    var c = consoleFor(g, CONSOLE_GRADES[g].overtime, (Number(seed) || 1) + 999, machine);
    c.index = 3;
    return c;
  }

  /**
   * Check a child's program against the reference, frame by frame.
   * Returns {ok, why, line, frame, compile, crash, run, over}.
   */
  function consoleCheck(ex, src) {
    var lines = lineCount(src);
    if (lines > ex.cap) {
      return {ok: false, over: true, why: lines + ' lines is over the limit of ' + ex.cap + '. A loop says it in fewer lines.', lines: lines};
    }
    var opts = {frames: ex.frames, consts: ex.consts, watch: ex.watch, seed: ex.seed};
    var mine = runConsole(src, opts);
    if (!mine.ok) {
      return {ok: false, compile: !!mine.compile, crash: !mine.compile, why: mine.error, line: mine.line, frame: mine.at, run: mine, lines: lines};
    }
    var want = runConsole(ex.ref, opts);
    for (var f = 0; f < want.frames.length; f++) {
      if (ex.sig(mine.frames[f]) !== ex.sig(want.frames[f])) {
        return {ok: false, why: ex.explain(mine.frames[f], want.frames[f], f), frame: f, run: mine, lines: lines};
      }
    }
    if (!/\bfor\s*\(/.test(src.replace(/\/\/.*$/gm, ''))) {
      return {ok: false, why: 'It works, but write it with a for loop: that is today\'s tool.', run: mine, lines: lines};
    }
    return {ok: true, why: '', run: mine, lines: lines};
  }

  function consoleScore(ex, runs, lines) {
    return Math.max(80, 320 - Math.max(0, runs - 1) * 30 - Math.max(0, lines - ex.refLines) * 15 + (lines <= ex.refLines ? 40 : 0));
  }

  // Studio explore: the game loop made visible, then a for loop over an array.

  var TIC_EXPLORE = {dx: 2, fps: 30, answer: 60, picks: [2, 30, 60],
    src: ['let x = 0;', '', 'function TIC() {', '  cls(SEA);', '  x = x + 2;', '  spr(HERO, x, 60);', '}'].join('\n')};

  function ticCheck(v) {
    if (Number(v) === TIC_EXPLORE.answer) {
      return {ok: true, why: '30 frames × 2 pixels = 60. The loop is the game.'};
    }
    if (Number(v) === 2) {
      return {ok: false, why: 'That is one frame. TIC() ran 30 times in that second.'};
    }
    return {ok: false, why: '30 is how many times TIC() ran. Each run adds 2 to x.'};
  }

  var ARRAY_EXPLORE = {
    picks: [{id: 'three', code: 'i < 3'}, {id: 'le', code: 'i <= crabs.length'}, {id: 'lt', code: 'i < crabs.length'}],
    answer: 'lt'
  };

  function arrayExploreSrc(cond) {
    var crabs = [];
    for (var i = 0; i < 10; i++) {
      crabs.push({x: 10 + i * 22, y: 54 + (i % 3) * 18});
    }
    return ['let crabs = ' + objList(crabs, ['x', 'y']) + ';', '', 'function TIC() {', '  cls(SEA);', '  for (let i = 0; ' + cond + '; i++) {',
      '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }', '}'].join('\n');
  }

  function arrayCheck(id) {
    var pick = ARRAY_EXPLORE.picks.filter(function(p) { return p.id === id; })[0];
    var run = runConsole(arrayExploreSrc(pick ? pick.code : 'i < 0'), {frames: 2});
    var drawn = run.ok ? sprList(run.final, 1).length : 0;
    if (id === 'lt') {
      return {ok: true, drawn: drawn, why: 'i runs 0 to 9: all 10 crabs. crabs.length keeps it right if the array grows.', run: run};
    }
    if (id === 'le') {
      return {ok: false, drawn: drawn, crash: !run.ok, why: 'Crash at i = 10: crabs[10] doesn\'t exist. Indexes run 0 to length − 1.', run: run};
    }
    return {ok: false, drawn: drawn, why: 'Only 3 of 10 crabs. A number in the loop goes stale when the array grows.', run: run};
  }

  // ---------------------------------------------------------------------
  // Survey Loop · CAT Desk information management (Grades 8–9).

  var SURVEY_STAGES = ['Question', 'Collect', 'Process', 'Present', 'Decide'];

  var TWISTS = [
    {id: 'speed-ramp', label: 'Speed ramp', note: 'Everything speeds up every 20 seconds.'},
    {id: 'wave-pattern', label: 'Wave pattern', note: 'Crabs spawn in rows of 3, 5, 7.'},
    {id: 'collectible-combo', label: 'Collectible combo', note: 'Three in a row doubles the score.'}
  ];

  /**
   * A seeded playtest dataset: 24 (Gr 8) or 30 (Gr 9) classmates played
   * a Tidepool cart. Fields: grade, finished (Yes/No), crab speed (1–5,
   * 5 = far too fast), favourite twist. Some raw answers are messy: "Y",
   * "yes " or a 7 on a 1–5 scale. Returns {rows, dirty: [{row, field,
   * raw, clean}], clean rows}.
   */
  function surveyData(grade, seed) {
    var g = Number(grade) >= 9 ? 9 : 8;
    var rand = rng((Number(seed) || 1) ^ 0x5A7E);
    var n = g === 9 ? 30 : 24;
    var rows = [];
    var tooFast = rand() < 0.5;
    for (var i = 0; i < n; i++) {
      var speed = tooFast ? [3, 4, 4, 5, 5, 4, 3, 5, 4, 2][intIn(rand, 0, 9)] : [1, 2, 2, 3, 1, 2, 3, 2, 4, 1][intIn(rand, 0, 9)];
      rows.push({id: i + 1, grade: [4, 5, 6, 7, 8, 9][intIn(rand, 0, 5)], finished: rand() < (tooFast ? 0.34 : 0.75) ? 'Yes' : 'No', speed: speed,
        twist: ['Speed ramp', 'Wave pattern', 'Combo', 'Wave pattern'][intIn(rand, 0, 3)]});
    }
    var dirty = [];
    var spots = shuffle(rand, rows.map(function(r, i) { return i; })).slice(0, g === 9 ? 4 : 3);
    spots.forEach(function(ri, k) {
      var r = rows[ri];
      var kind = ['yes', 'scale', 'yes', 'blank'][k];
      if (kind === 'yes') {
        var raw = r.finished === 'Yes' ? ['Y', 'yes ', 'YES!'][k % 3] : ['n', 'no ', 'nope'][k % 3];
        dirty.push({row: ri, field: 'finished', raw: raw, clean: r.finished, why: 'Yes/No answers must be exactly Yes or No to be counted.'});
      } else if (kind === 'scale') {
        dirty.push({row: ri, field: 'speed', raw: String(r.speed + 5 > 9 ? 7 : r.speed + 5), clean: r.speed, why: 'The scale is 1 to 5: a 7 can\'t be right. Ask again or leave it out.'});
      } else {
        dirty.push({row: ri, field: 'twist', raw: '', clean: r.twist, why: 'A blank answer: mark it as missing so the count stays honest.'});
      }
    });
    var counts = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0};
    rows.forEach(function(r) { counts[r.speed]++; });
    var finished = rows.filter(function(r) { return r.finished === 'Yes'; }).length;
    var avg = Math.round(rows.reduce(function(s, r) { return s + r.speed; }, 0) / n * 10) / 10;
    return {grade: g, n: n, rows: rows, dirty: dirty, counts: counts, finished: finished, average: avg, tooFast: tooFast};
  }

  /** The cell as the raw sheet shows it (dirty cells keep their messy text). */
  function rawCell(data, ri, field) {
    var d = data.dirty.filter(function(x) { return x.row === ri && x.field === field; })[0];
    return d ? d.raw : String(data.rows[ri][field]);
  }

  /**
   * The Survey Loop cards, in order. Each card: {id, stage, kind ('pick' |
   * 'clean' | 'chart' | 'collect'), prompt, choices: [{id, label}], answer,
   * why (shown when right), wrong: {choice: why}}.
   */
  function surveyCards(grade, seed, title) {
    var g = Number(grade) >= 9 ? 9 : 8;
    var data = surveyData(g, seed);
    var rand = rng((Number(seed) || 1) ^ 0x0C47);
    var name = title || 'my game';
    var drafts = [
      {id: 'q-leading', text: 'Didn\'t you just love the crabs in ' + name + '?', answer: 'leading',
        why: 'It tells the player what to think. Ask: "How did the crabs feel?"'},
      {id: 'q-double', text: 'Did you finish Level 1 and like the music?', answer: 'double',
        why: 'Two questions in one: a "No" could mean either. Split it.'},
      {id: 'q-fair', text: 'How fast did the crabs feel, from 1 (too slow) to 5 (too fast)?', answer: 'fair',
        why: 'One thing, neutral words, a clear scale. Keep it.'}
    ];
    if (g === 9) {
      drafts.push({id: 'q-vague', text: 'Was it good?', answer: 'vague', why: 'Good how? Too vague to act on. Ask about one part.'});
    }
    var kinds = [{id: 'fair', label: 'Fair'}, {id: 'leading', label: 'Leading'}, {id: 'double', label: 'Two in one'}];
    if (g === 9) {
      kinds.push({id: 'vague', label: 'Vague'});
    }
    var wrongKind = {
      fair: 'Read it again: does it push an answer, ask two things, or say nothing clear?',
      leading: 'Leading questions push an answer ("Didn\'t you…"). This one doesn\'t.',
      double: 'Two in one asks two things with one "and". This asks one.',
      vague: 'Vague means it could mean anything. This one is specific.'
    };
    var cards = shuffle(rand, drafts).map(function(d) {
      var wrong = {};
      kinds.forEach(function(k) {
        if (k.id !== d.answer) {
          wrong[k.id] = wrongKind[k.id];
        }
      });
      return {id: d.id, stage: 'Question', kind: 'pick', prompt: 'Is this playtest question fair?', quote: d.text, choices: kinds, answer: d.answer, why: d.why,
        wrong: wrong};
    });
    var types = [{id: 'yesno', label: 'Yes / No'}, {id: 'scale', label: '1 to 5 scale'}, {id: 'choice', label: 'Pick one'}];
    cards.push({id: 't-finished', stage: 'Question', kind: 'pick', prompt: 'Best answer type?', quote: 'Did you finish Level 1?', choices: types, answer: 'yesno',
      why: 'Finished or not: two answers, easy to count with COUNTIF.', wrong: {scale: 'Finishing isn\'t "a bit": it\'s yes or no.', choice: 'There are only two answers here.'}});
    cards.push({id: 't-twist', stage: 'Question', kind: 'pick', prompt: 'Best answer type?', quote: 'Which twist did you like best?', choices: types, answer: 'choice',
      why: 'A list to pick one from: Speed ramp, Wave pattern or Combo.', wrong: {yesno: 'Yes or no doesn\'t say which twist.', scale: 'A scale measures how much, not which one.'}});
    if (g === 9) {
      cards.push({id: 'sample', stage: 'Collect', kind: 'pick', prompt: 'Who should answer the survey?', quote: 'Your cart is for Grades 4 to 9.',
        choices: [{id: 'friends', label: 'My 5 best friends'}, {id: 'gr9', label: 'Only Grade 9s'}, {id: 'mix', label: '30 players from every grade'}],
        answer: 'mix', why: 'A mix of the people who will play it. Friends and one grade give a biased sample.',
        wrong: {friends: 'Friends are kind, not fair: that is sampling bias.', gr9: 'One grade can\'t speak for Grade 4 players: a biased sample.'}});
    }
    cards.push({id: 'collect', stage: 'Collect', kind: 'collect', prompt: data.n + ' playtesters answered.', answer: 'go', why: 'Raw answers are in. Messy, as always.'});
    cards.push({id: 'clean', stage: 'Process', kind: 'clean', prompt: 'Tap the ' + data.dirty.length + ' messy answers to clean them.', answer: data.dirty.length,
      why: 'Clean data first, or the counts lie.'});
    var cf = data.finished;
    cards.push({id: 'countif', stage: 'Process', kind: 'pick', prompt: 'How many finished Level 1?', quote: 'Column C · Finished',
      choices: [{id: 'count', label: '=COUNT(C2:C' + (data.n + 1) + ')'}, {id: 'countif', label: '=COUNTIF(C2:C' + (data.n + 1) + ',"Yes")'},
        {id: 'sum', label: '=SUM(C2:C' + (data.n + 1) + ')'}],
      answer: 'countif', why: cf + ' of ' + data.n + ' finished. COUNTIF counts only the cells that match.',
      wrong: {count: 'COUNT counts numbers, and these are words.', sum: 'You can\'t add up Yes and No.'}, result: cf});
    var avgs = [data.average, Math.round((data.average + (data.tooFast ? -1.3 : 1.4)) * 10) / 10, Math.round(data.n / 5 * 10) / 10];
    cards.push({id: 'average', stage: 'Process', kind: 'pick', prompt: '=AVERAGE(D2:D' + (data.n + 1) + ') · crab speed',
      quote: 'Fill the formula down and the sheet loops over every row.',
      choices: shuffle(rand, avgs).map(function(v) { return {id: String(v), label: String(v)}; }), answer: String(data.average),
      why: 'Average crab speed ' + data.average + ' out of 5' + (data.tooFast ? ': players feel the crabs are too fast.' : ': players feel the crabs are slow.'),
      wrong: {}, result: data.average});
    cards[cards.length - 1].choices.forEach(function(c) {
      if (c.id !== String(data.average)) {
        cards[cards.length - 1].wrong[c.id] = Number(c.id) === avgs[2] ? 'That is the row count divided by 5, not an average of the answers.' :
            'Add up all the speeds and divide by ' + data.n + '. Check the sheet.';
      }
    });
    cards.push({id: 'chart', stage: 'Present', kind: 'chart', prompt: 'Which chart shows how many chose each speed, 1 to 5?',
      choices: [{id: 'bar', label: 'Bar chart'}, {id: 'line', label: 'Line chart'}, {id: 'pie', label: 'Pie chart'}], answer: 'bar',
      why: 'Separate categories, compared side by side: bars.',
      wrong: {line: 'A line joins points over time. These are separate answers.', pie: 'Five thin slices are hard to compare. Bars line them up.'}});
    if (g === 9) {
      cards.push({id: 'misleading', stage: 'Present', kind: 'chart', prompt: 'Same data, two charts. Which one misleads?',
        choices: [{id: 'axis0', label: 'Chart A'}, {id: 'axis-cut', label: 'Chart B'}], answer: 'axis-cut',
        why: 'Chart B starts its axis above zero, so a small gap looks huge.',
        wrong: {axis0: 'Chart A starts at zero: the bars are honest. Look at B\'s axis.'}});
    }
    var decide = data.tooFast ? [
      {id: 'slow', label: 'Slow the spawns: a crab every 4 s instead of 2 s', spawn: 4},
      {id: 'faster', label: 'Spawn crabs faster to make it exciting', spawn: 1},
      {id: 'music', label: 'Change the music', spawn: 0}
    ] : [
      {id: 'faster', label: 'Speed it up: a crab every 2 s and a speed ramp', spawn: 2},
      {id: 'slow', label: 'Slow the crabs even more', spawn: 5},
      {id: 'music', label: 'Change the music', spawn: 0}
    ];
    var good = data.tooFast ? 'slow' : 'faster';
    cards.push({id: 'decide', stage: 'Decide', kind: 'pick', prompt: 'Average speed ' + data.average + '. What does the data support?',
      choices: decide.map(function(d) { return {id: d.id, label: d.label}; }), answer: good,
      why: 'A decision you can point to in the data. It becomes your spawn rhythm.',
      wrong: {faster: 'Most players already said the crabs are too fast.', slow: 'Players said the crabs are slow already.', music: 'Nobody was asked about the music: the data can\'t support that.'},
      spawn: decide.filter(function(d) { return d.id === good; })[0].spawn});
    return {grade: g, data: data, cards: cards};
  }

  function surveyCheck(card, answer) {
    if (!card) {
      return {ok: false, why: ''};
    }
    if (card.kind === 'collect') {
      return {ok: true, why: card.why};
    }
    if (String(answer) === String(card.answer)) {
      return {ok: true, why: card.why};
    }
    return {ok: false, why: (card.wrong && card.wrong[answer]) || 'Not quite. Read the card again.'};
  }

  /** Tapping a cell while cleaning: a dirty cell cleans, a clean one is a free purple nudge. */
  function cleanTap(data, ri, field) {
    var d = data.dirty.filter(function(x) { return x.row === ri && x.field === field; })[0];
    if (d) {
      return {ok: true, why: d.why, dirty: d};
    }
    return {ok: false, why: 'Row ' + (ri + 1) + ' is fine. Look for answers that aren\'t Yes, No, 1–5 or a twist name.'};
  }

  /** Bar heights for a chart: counts per speed 1–5. axisFrom > 0 makes the misleading version. */
  function chartBars(data, axisFrom) {
    var from = Number(axisFrom) || 0;
    var max = 0;
    [1, 2, 3, 4, 5].forEach(function(k) { max = Math.max(max, data.counts[k]); });
    return [1, 2, 3, 4, 5].map(function(k) {
      var v = data.counts[k];
      return {label: String(k), value: v, frac: max - from > 0 ? Math.max(0, (v - from) / (max - from)) : 0};
    });
  }

  // ---------------------------------------------------------------------
  // Spawn rhythm, animation frames and the bonus twist (§3.4 W7).

  var SPAWN_SECS = [1, 2, 3, 4, 5];
  var RAMP_EVERY = [10, 20, 30];
  var RAMP_STEP = [1.1, 1.25, 1.5];
  var WAVE_ROWS = [[3, 5, 7], [2, 4, 6], [3, 3, 5]];
  var DEFAULT_TIDE = {spawn: {everySec: 3, burst: 0}, twist: {kind: 'speed-ramp', everySec: 20, step: 1.1}, anim: {frames: 2, fps: 4, style: 'step'}};
  var TICK = 0.25;

  function cleanSpawn(s) {
    var o = s || {};
    var e = Math.round(Number(o.everySec));
    return {everySec: SPAWN_SECS.indexOf(e) !== -1 ? e : DEFAULT_TIDE.spawn.everySec, burst: Number(o.burst) === 3 ? 3 : 0};
  }

  function cleanTwist(t) {
    var o = t || {};
    var kind = TWISTS.some(function(x) { return x.id === o.kind; }) ? o.kind : DEFAULT_TIDE.twist.kind;
    if (kind === 'speed-ramp') {
      return {kind: kind, everySec: RAMP_EVERY.indexOf(Number(o.everySec)) !== -1 ? Number(o.everySec) : 20,
        step: RAMP_STEP.indexOf(Number(o.step)) !== -1 ? Number(o.step) : 1.1};
    }
    if (kind === 'wave-pattern') {
      var rows = Array.isArray(o.rows) ? o.rows.map(Number) : WAVE_ROWS[0];
      var ok = WAVE_ROWS.some(function(w) { return w.join() === rows.join(); });
      return {kind: kind, rows: ok ? rows : WAVE_ROWS[0].slice()};
    }
    return {kind: kind, after: Math.max(2, Math.min(5, Math.round(Number(o.after)) || 3)), x: Math.max(2, Math.min(3, Math.round(Number(o.x)) || 2))};
  }

  function cleanTide(r) {
    var o = r || {};
    var a = o.anim || {};
    return {spawn: cleanSpawn(o.spawn), twist: cleanTwist(o.twist),
      anim: {frames: Number(a.frames) === 1 ? 1 : 2, fps: [2, 4, 6].indexOf(Number(a.fps)) !== -1 ? Number(a.fps) : 4,
        style: ['step', 'bob', 'wave'].indexOf(a.style) !== -1 ? a.style : 'step'}};
  }

  /** The twist as a number at time t (sec) or wave index: speed multiplier, crabs per spawn, points multiplier. */
  function twistSpeed(twist, sec) {
    var t = cleanTwist(twist);
    return t.kind === 'speed-ramp' ? Math.round(Math.pow(t.step, Math.floor(sec / t.everySec)) * 1000) / 1000 : 1;
  }

  function waveSize(tide, waveIndex) {
    var r = cleanTide(tide);
    if (r.twist.kind === 'wave-pattern') {
      return r.twist.rows[waveIndex % r.twist.rows.length];
    }
    return r.spawn.burst || 1;
  }

  function comboMult(twist, streak) {
    var t = cleanTwist(twist);
    return t.kind === 'collectible-combo' && streak >= t.after ? t.x : 1;
  }

  /**
   * Second walk frames from frame 1. style: step (the feet swap), bob (the
   * body lifts a pixel) or wave (the top rows lean). grid is w×h palette
   * slots (0 is see-through).
   */
  function frame2(grid, w, h, style) {
    var out = grid.slice();
    var g = grid;
    var at = function(x, y) { return x >= 0 && y >= 0 && x < w && y < h ? g[y * w + x] : 0; };
    var x;
    var y;
    if (style === 'bob') {
      for (y = 0; y < h; y++) {
        for (x = 0; x < w; x++) {
          out[y * w + x] = y < h - 2 ? at(x, y + 1) : at(x, y);
        }
      }
      return out;
    }
    if (style === 'wave') {
      for (y = 0; y < h; y++) {
        var shift = y < Math.floor(h / 3) ? 1 : 0;
        for (x = 0; x < w; x++) {
          out[y * w + x] = at(x - shift, y);
        }
      }
      return out;
    }
    // step: mirror the bottom quarter (the feet) left to right.
    var from = h - Math.max(2, Math.round(h / 4));
    for (y = from; y < h; y++) {
      for (x = 0; x < w; x++) {
        out[y * w + x] = at(w - 1 - x, y);
      }
    }
    return out;
  }

  function sameGrid(a, b) {
    return (a || []).join('') === (b || []).join('');
  }

  /**
   * Play the spawn rhythm and twist on a 12×8 level (the child's W5 cart
   * level). The hero walks the solver's route round and round (the game
   * loop), crabs spawn on the rhythm at open cells on the far side and
   * patrol their row forever, bouncing off rock. 4 ticks a second, 30 s.
   * Returns {frames: [{t, sec, hero, frame, crabs, items, score, speed,
   * events}], spawns: [{sec, count}], result}.
   */
  function simulate(tiles, tide, opts) {
    var o = opts || {};
    var r = cleanTide(tide);
    var W = 12;
    var H = 8;
    var t0 = String(tiles || '');
    if (t0.length !== W * H && root.RouteBank) {
      t0 = root.RouteBank.starterTiles('trailhead');
    }
    var walls = {};
    var items = [];
    var start = null;
    var goal = null;
    var open = [];
    for (var i = 0; i < t0.length; i++) {
      var ch = t0.charAt(i);
      var p = {x: i % W, y: Math.floor(i / W)};
      if (ch === '#' || ch === '^' || ch === '~') {
        walls[p.x + ',' + p.y] = 1;
      } else {
        open.push(p);
        if (ch === '*') {
          items.push(p);
        } else if (ch === 'S') {
          start = p;
        } else if (ch === 'G') {
          goal = p;
        }
      }
    }
    var blocked = function(x, y) {
      return x < 0 || y < 0 || x >= W || y >= H || !!walls[x + ',' + y];
    };
    start = start || open[0] || {x: 0, y: 0};
    var path = [start];
    if (root.RouteBank && goal) {
      var mc = root.RouteBank.mapCheck(t0);
      if (mc.ok && mc.path && mc.path.length) {
        path = mc.path;
      }
    }
    // The loop: walk the route, then back again.
    var loop = path.concat(path.slice(1, -1).reverse());
    if (!loop.length) {
      loop = [start];
    }
    // Spawn points: open cells in the right half, far from the start, seeded order.
    var rand = rng(o.seed || 77);
    var spawnAt = shuffle(rand, open.filter(function(c) { return c.x >= 6 && Math.abs(c.x - start.x) + Math.abs(c.y - start.y) > 3; }));
    if (!spawnAt.length) {
      spawnAt = open.slice();
    }
    var cap = Math.max(1, Math.min(Number(o.cap) || 10, 24));
    var ticks = Math.round((o.seconds || 30) / TICK);
    var spawnTicks = Math.round(r.spawn.everySec / TICK);
    var frames = [];
    var spawns = [];
    var crabs = [];
    var got = {};
    var score = 0;
    var streak = 0;
    var lastPick = -99;
    var hits = 0;
    var nextSpawn = 0;
    var wave = 0;
    var animEvery = Math.max(1, Math.round(1 / TICK / r.anim.fps * 2));
    for (var t = 0; t <= ticks; t++) {
      var sec = Math.round(t * TICK * 100) / 100;
      var events = [];
      var speed = twistSpeed(r.twist, sec);
      if (t > 0 && t % spawnTicks === 0) {
        var count = waveSize(r, wave);
        wave++;
        var made = 0;
        for (var k = 0; k < count; k++) {
          if (crabs.length >= cap) {
            crabs.shift();
            events.push('wash');
          }
          var sp = spawnAt[nextSpawn % spawnAt.length];
          nextSpawn++;
          crabs.push({x: sp.x, y: sp.y, dx: -1, acc: 0, id: nextSpawn});
          made++;
        }
        spawns.push({sec: sec, count: made, wave: wave});
        events.push('spawn');
      }
      // Crabs patrol their row forever: step when the speed adds up to a whole cell.
      crabs.forEach(function(c) {
        c.acc += 0.5 * speed;
        while (c.acc >= 1) {
          c.acc -= 1;
          if (blocked(c.x + c.dx, c.y)) {
            c.dx = -c.dx;
          }
          if (!blocked(c.x + c.dx, c.y)) {
            c.x += c.dx;
          }
        }
      });
      var hero = loop[t % loop.length];
      if (t % loop.length === 0) {
        got = {};
      }
      items.forEach(function(it) {
        var key = it.x + ',' + it.y;
        if (!got[key] && it.x === hero.x && it.y === hero.y) {
          got[key] = 1;
          streak = t - lastPick <= 12 ? streak + 1 : 1;
          lastPick = t;
          score += 10 * comboMult(r.twist, streak);
          events.push(comboMult(r.twist, streak) > 1 ? 'combo' : 'pick');
        }
      });
      if (crabs.some(function(c) { return c.x === hero.x && c.y === hero.y; })) {
        hits++;
        events.push('hit');
      }
      frames.push({t: t, sec: sec, hero: {x: hero.x, y: hero.y}, frame: r.anim.frames === 2 ? Math.floor(t / animEvery) % 2 : 0,
        crabs: crabs.map(function(c) { return {x: c.x, y: c.y, id: c.id}; }), items: items.filter(function(it) { return !got[it.x + ',' + it.y]; }),
        score: score, speed: speed, streak: streak, events: events});
    }
    return {frames: frames, spawns: spawns, result: {score: score, hits: hits, spawned: nextSpawn, seconds: o.seconds || 30}};
  }

  /** Studio Blocks view of the game loop (Arcade Crew). */
  function loopBlocks(tide, enemyRule) {
    var r = cleanTide(tide);
    var out = [{kind: 'event', text: 'when the game starts'}];
    out.push({kind: 'forever', text: 'forever: rival ' + (enemyRule === 'chase' ? 'chases the hero' : (enemyRule === 'bounce' ? 'bounces' : 'patrols'))});
    out.push({kind: 'every', text: 'every ' + r.spawn.everySec + ' s: spawn ' + (r.twist.kind === 'wave-pattern' ? 'a row of ' + r.twist.rows.join(', ') :
      (r.spawn.burst ? 'a burst of 3 crabs' : 'a crab'))});
    if (r.twist.kind === 'speed-ramp') {
      out.push({kind: 'twist', text: 'every ' + r.twist.everySec + ' s: speed × ' + r.twist.step});
    } else if (r.twist.kind === 'collectible-combo') {
      out.push({kind: 'twist', text: r.twist.after + ' in a row: score × ' + r.twist.x});
    } else {
      out.push({kind: 'twist', text: 'repeat for each wave: ' + r.twist.rows.join(' → ') + ' crabs'});
    }
    out.push({kind: 'anim', text: r.anim.frames === 2 ? 'forever: walk frame 1, frame 2 (' + r.anim.fps + ' a second)' : 'walk: one frame (no animation)'});
    return out;
  }

  /** The console game the Studio Crew edits: constants from the choices, their twist(), the loops from the exercises. */
  function twistSource(twist, opts) {
    var t = cleanTwist(twist);
    var o = opts || {};
    if (t.kind === 'speed-ramp') {
      return ['function twist(t) {', '  // Speed multiplier at frame t: × RAMP_STEP every RAMP_EVERY frames.',
        o.starter ? '  return 1; // Your turn: Math.pow(RAMP_STEP, Math.floor(t / RAMP_EVERY))' : '  return Math.pow(RAMP_STEP, Math.floor(t / RAMP_EVERY));', '}'].join('\n');
    }
    if (t.kind === 'wave-pattern') {
      return ['function twist(wave) {', '  // How many crabs in wave number 0, 1, 2, … (ROWS cycles).',
        o.starter ? '  return 1; // Your turn: ROWS[wave % ROWS.length]' : '  return ROWS[wave % ROWS.length];', '}'].join('\n');
    }
    return ['function twist(streak) {', '  // Points multiplier: × COMBO_X once the streak reaches COMBO_AFTER.',
      o.starter ? '  return 1; // Your turn: if (streak >= COMBO_AFTER) return COMBO_X;' : '  if (streak >= COMBO_AFTER) {\n    return COMBO_X;\n  }\n  return 1;', '}'].join('\n');
  }

  function constLines(tide) {
    var r = cleanTide(tide);
    var lines = ['const SPAWN_EVERY = ' + (r.spawn.everySec * 30) + ';   // frames: a spawn every ' + r.spawn.everySec + ' s',
      'const BURST = ' + (r.spawn.burst || 1) + ';', 'const TWIST = "' + r.twist.kind + '";'];
    if (r.twist.kind === 'speed-ramp') {
      lines.push('const RAMP_EVERY = ' + (r.twist.everySec * 30) + ';   // frames (' + r.twist.everySec + ' s)', 'const RAMP_STEP = ' + r.twist.step + ';');
    } else if (r.twist.kind === 'wave-pattern') {
      lines.push('const ROWS = [' + r.twist.rows.join(', ') + '];');
    } else {
      lines.push('const COMBO_AFTER = ' + r.twist.after + ';', 'const COMBO_X = ' + r.twist.x + ';');
    }
    return lines;
  }

  var CONST_START = '// --- your choices (the cards on the left write these) ---';
  var CONST_END = '// --- end of choices ---';

  function gameSource(tide, opts) {
    var o = opts || {};
    var r = cleanTide(tide);
    var title = o.title || 'My game';
    var spawnLine = r.twist.kind === 'wave-pattern' ? '    const n = twist(wave);' : '    const n = BURST;';
    var lines = ['// ' + title + ' · Signal Console · cart v0.3', CONST_START].concat(constLines(r), [CONST_END, '',
      'let hero = {x: 20, y: 60};', 'let crabs = [];', 'let stars = [];', 'let score = 0;', 'let streak = 0;', 'let wave = 0;', 'let t = 0;', '',
      o.twistSrc || twistSource(r.twist, {starter: o.starter}), '',
      'function TIC() {', '  t = t + 1;']).concat(HERO_PAD, [
      '  if (t % SPAWN_EVERY === 0) {', spawnLine, '    for (let k = 0; k < n; k++) {', '      if (crabs.length < MAX) {',
      '        crabs.push({x: 240 + k * 14, y: 10 + rnd(110)});', '      }', '    }', '    wave += 1;', '  }',
      '  if (t % 45 === 0 && stars.length < 4) {', '    stars.push({x: 30 + rnd(180), y: 14 + rnd(100)});', '  }',
      '  const speed = ' + (r.twist.kind === 'speed-ramp' ? 'twist(t)' : '1') + ';',
      '  for (let i = crabs.length - 1; i >= 0; i--) {', '    crabs[i].x -= speed;', '    if (crabs[i].x < -16) {', '      crabs.splice(i, 1);',
      '    } else if (hit(hero, crabs[i])) {', '      streak = 0;', '      crabs.splice(i, 1);', '    }', '  }',
      '  for (let i = stars.length - 1; i >= 0; i--) {', '    if (hit(hero, stars[i])) {', '      streak += 1;',
      '      score += 10 * ' + (r.twist.kind === 'collectible-combo' ? 'twist(streak)' : '1') + ';', '      stars.splice(i, 1);', '    }', '  }',
      '  cls(SEA);', '  spr(HERO, hero.x, hero.y, (t >> 3) % 2);', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y, (t >> 3) % 2);', '  }',
      '  for (let i = 0; i < stars.length; i++) {', '    spr(STAR, stars[i].x, stars[i].y);', '  }', '  print("Score " + score, 4, 4, INK);', '}']);
    return lines.join('\n');
  }

  /** Swap in new choices between the markers; the rest of the child's file stays. */
  function withConsts(src, tide) {
    var text = String(src || '');
    var a = text.indexOf(CONST_START);
    var b = text.indexOf(CONST_END);
    if (a === -1 || b === -1 || b < a) {
      return null;
    }
    return text.slice(0, a + CONST_START.length) + '\n' + constLines(tide).join('\n') + '\n' + text.slice(b);
  }

  /** Read the choices back out of the code (a Grade 9 can set them by hand). */
  function readConsts(src, fallback) {
    var text = String(src || '');
    var num = function(name) {
      var m = new RegExp('const\\s+' + name + '\\s*=\\s*([0-9.]+)').exec(text);
      return m ? Number(m[1]) : null;
    };
    var kindM = /const\s+TWIST\s*=\s*"([a-z-]+)"/.exec(text);
    var base = cleanTide(fallback);
    var out = {spawn: {everySec: base.spawn.everySec, burst: base.spawn.burst}, twist: Object.assign({}, base.twist), anim: base.anim};
    var se = num('SPAWN_EVERY');
    if (se) {
      out.spawn.everySec = Math.round(se / 30);
    }
    var bu = num('BURST');
    if (bu !== null) {
      out.spawn.burst = bu >= 3 ? 3 : 0;
    }
    if (kindM) {
      out.twist = {kind: kindM[1]};
      if (kindM[1] === 'speed-ramp') {
        out.twist.everySec = Math.round((num('RAMP_EVERY') || 600) / 30);
        out.twist.step = num('RAMP_STEP') || 1.1;
      } else if (kindM[1] === 'wave-pattern') {
        var rows = /const\s+ROWS\s*=\s*\[([0-9,\s]+)\]/.exec(text);
        out.twist.rows = rows ? rows[1].split(',').map(Number) : WAVE_ROWS[0];
      } else {
        out.twist.after = num('COMBO_AFTER') || 3;
        out.twist.x = num('COMBO_X') || 2;
      }
    }
    return cleanTide(out);
  }

  function twistCases(twist) {
    var t = cleanTwist(twist);
    if (t.kind === 'speed-ramp') {
      var every = t.everySec * 30;
      return [0, every, every * 2].map(function(f) { return {arg: f, want: Math.round(Math.pow(t.step, Math.floor(f / every)) * 1000) / 1000}; });
    }
    if (t.kind === 'wave-pattern') {
      return [0, 1, 2, 3].map(function(w) { return {arg: w, want: t.rows[w % t.rows.length]}; });
    }
    return [1, t.after - 1, t.after, t.after + 2].map(function(s) { return {arg: s, want: s >= t.after ? t.x : 1}; });
  }

  /**
   * Compile the whole twist game and check twist() against the cases for
   * the chosen kind. Returns {ok, why, line, cases, tide (read from the code)}.
   */
  function checkGame(src, consts) {
    var tide = readConsts(src);
    var run = runConsole(src, {frames: 3, consts: consts});
    if (!run.ok) {
      return {ok: false, why: run.error, line: run.line, cases: [], tide: tide};
    }
    if (!/\bfunction\s+twist\s*\(/.test(src)) {
      return {ok: false, why: 'Keep twist() as its own function: the game calls it.', line: -1, cases: [], tide: tide};
    }
    var fn;
    try {
      fn = (run.game.get().twist);
    } catch (err) {
      fn = null;
    }
    if (typeof fn !== 'function') {
      return {ok: false, why: 'Keep twist() as its own function: the game calls it.', line: -1, cases: [], tide: tide};
    }
    var cases = twistCases(tide.twist).map(function(c) {
      var got;
      try {
        got = fn(c.arg);
      } catch (err2) {
        got = 'error';
      }
      var n = typeof got === 'number' ? Math.round(got * 1000) / 1000 : got;
      return {arg: c.arg, want: c.want, got: n, ok: n === c.want};
    });
    var bad = cases.filter(function(c) { return !c.ok; })[0];
    if (bad) {
      return {ok: false, why: 'twist(' + bad.arg + ') returns ' + bad.got + '. For ' + tide.twist.kind + ' it should be ' + bad.want + '.', line: -1,
        cases: cases, tide: tide};
    }
    return {ok: true, why: '', cases: cases, tide: tide};
  }

  /** The cart record (§8.3): cart.rules.spawn, cart.rules.twist, cart.rules.anim; code for the Studio Crew. */
  function cartTide(tide, from, code) {
    var r = cleanTide(tide);
    var out = {spawn: r.spawn, twist: r.twist, anim: r.anim, loop: 'forever', from: from || 'preset', setAt: Math.floor(Date.now() / 1000)};
    if (code) {
      out.code = true;
    }
    return out;
  }

  root.TidesBank = {
    TIDE_GRADES: TIDE_GRADES,
    TIDES: TIDES,
    OVERTIME_TIDES: OVERTIME_TIDES,
    MIRRORS: MIRRORS,
    FAIL_TEXT: FAIL_TEXT,
    EXPLORE_CHUNK: EXPLORE_CHUNK,
    BEAM_CARDS: BEAM_CARDS,
    BEAM_LOOPS: BEAM_LOOPS,
    CONSOLE_GRADES: CONSOLE_GRADES,
    CONST: CONST,
    API_NAMES: API_NAMES,
    PAD: PAD,
    TIC_EXPLORE: TIC_EXPLORE,
    ARRAY_EXPLORE: ARRAY_EXPLORE,
    SURVEY_STAGES: SURVEY_STAGES,
    TWISTS: TWISTS,
    SPAWN_SECS: SPAWN_SECS,
    RAMP_EVERY: RAMP_EVERY,
    RAMP_STEP: RAMP_STEP,
    WAVE_ROWS: WAVE_ROWS,
    DEFAULT_TIDE: DEFAULT_TIDE,
    TICK: TICK,
    CONSOLE_W: CONSOLE_W,
    CONSOLE_H: CONSOLE_H,
    CONST_START: CONST_START,
    CONST_END: CONST_END,
    hashSeed: hashSeed,
    rng: rng,
    shuffle: shuffle,
    clampGrade: clampGrade,
    parseProg: parseProg,
    progText: progText,
    countBlocks: countBlocks,
    depthOf: depthOf,
    blocksUsed: blocksUsed,
    hasLoop: hasLoop,
    loopTokens: loopTokens,
    cloneProg: cloneProg,
    mirrorProg: mirrorProg,
    toolboxFor: toolboxFor,
    walkPath: walkPath,
    buildTide: buildTide,
    loopFreeBlocks: loopFreeBlocks,
    tides: tides,
    overtimeTide: overtimeTide,
    runTide: runTide,
    flatten: flatten,
    sameBlock: sameBlock,
    blockLabel: blockLabel,
    tideHint: tideHint,
    tideScore: tideScore,
    peekCode: peekCode,
    exploreChunk: exploreChunk,
    chunkTap: chunkTap,
    beamCheck: beamCheck,
    lineCount: lineCount,
    guardLoops: guardLoops,
    compileConsole: compileConsole,
    runConsole: runConsole,
    padAt: padAt,
    heroTrack: heroTrack,
    sprList: sprList,
    maxFor: maxFor,
    consoleFor: consoleFor,
    consoles: consoles,
    overtimeConsole: overtimeConsole,
    consoleCheck: consoleCheck,
    consoleScore: consoleScore,
    ticCheck: ticCheck,
    arrayExploreSrc: arrayExploreSrc,
    arrayCheck: arrayCheck,
    surveyData: surveyData,
    rawCell: rawCell,
    surveyCards: surveyCards,
    surveyCheck: surveyCheck,
    cleanTap: cleanTap,
    chartBars: chartBars,
    cleanSpawn: cleanSpawn,
    cleanTwist: cleanTwist,
    cleanTide: cleanTide,
    twistSpeed: twistSpeed,
    waveSize: waveSize,
    comboMult: comboMult,
    frame2: frame2,
    sameGrid: sameGrid,
    simulate: simulate,
    loopBlocks: loopBlocks,
    twistSource: twistSource,
    constLines: constLines,
    gameSource: gameSource,
    withConsts: withConsts,
    readConsts: readConsts,
    twistCases: twistCases,
    checkGame: checkGame,
    cartTide: cartTide
  };
})(typeof window !== 'undefined' ? window : globalThis);
