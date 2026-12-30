/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * ThinkaSolver: one grid/maze solver for the whole repo. It runs in Node
 * (build/test_levels.js, `make test-levels`) and in the browser (the W5
 * Level 1 map builder checks a child's own map before it can be saved).
 * docs/plans/gr4-9-term1-plan.md §4.12.
 *
 * A level, after normalize():
 *   {id, w, h, cells: [type per cell, row-major], start: {x, y, dir},
 *    goal: {x, y}, items: [{x, y, order}], keys: {id: {x, y}},
 *    doors: {id: [{x, y}]}, ordered, requireAll, moves: 'abs'|'turtle',
 *    cap: {blocks, steps}, moveN, say, introduces}
 * Cell types: WALL, OPEN, HAZARD (never walkable), and the start / goal /
 * item / key / door markers sit on OPEN cells. Directions are 0 N, 1 E,
 * 2 S, 3 W (the Maze's DirectionType).
 *
 * solve(level) is a BFS over (x, y, dir, keys held, items collected); with
 * moves:'turtle' a step is forward / turn left / turn right (blocks), and
 * with moves:'abs' a step is up / down / left / right (arrow cards). The
 * BFS layer is an A* with a tiny turn cost, so the route it returns is
 * the shortest with the fewest turns. That route is the level's par.
 */
(function(root) {
  'use strict';

  var WALL = 0;
  var OPEN = 1;
  var HAZARD = 5;
  var DX = [0, 1, 0, -1];
  var DY = [-1, 0, 1, 0];
  var ABS = ['up', 'right', 'down', 'left'];
  var DIR_NAMES = {N: 0, E: 1, S: 2, W: 3, up: 0, right: 1, down: 2, left: 3};

  // ---------------------------------------------------------------------
  // Building levels.

  /**
   * Text map legend (one string per row):
   *   # wall (scrub, koppie)   . open trail   S start   G goal
   *   ^ hazard (thorns, rockfall, puddle: never walkable)
   *   * collectible (any order)   1–9 collectibles that must go in order
   *   a–e key / switch   A–E the gate it opens
   */
  function fromRows(rows, extra) {
    var o = extra || {};
    var h = rows.length;
    var w = rows[0].length;
    var cells = [];
    var level = {id: o.id || '', w: w, h: h, cells: cells, start: null, goal: null, items: [], keys: {}, doors: {},
      hazardKinds: {}};
    for (var y = 0; y < h; y++) {
      if (rows[y].length !== w) {
        throw new Error('ThinkaSolver: row ' + y + ' of ' + (o.id || 'level') + ' is ' + rows[y].length + ' wide, not ' + w);
      }
      for (var x = 0; x < w; x++) {
        var ch = rows[y].charAt(x);
        var type = OPEN;
        if (ch === '#') {
          type = WALL;
        } else if (ch === '^') {
          type = HAZARD;
        } else if (ch === 'S') {
          level.start = {x: x, y: y};
        } else if (ch === 'G') {
          level.goal = {x: x, y: y};
        } else if (ch === '*') {
          level.items.push({x: x, y: y, order: 0});
        } else if (/[1-9]/.test(ch)) {
          level.items.push({x: x, y: y, order: Number(ch)});
          level.ordered = true;
        } else if (/[a-e]/.test(ch)) {
          level.keys[ch] = {x: x, y: y};
        } else if (/[A-E]/.test(ch)) {
          var id = ch.toLowerCase();
          (level.doors[id] = level.doors[id] || []).push({x: x, y: y});
        } else if (ch !== '.') {
          throw new Error('ThinkaSolver: unknown tile "' + ch + '" in ' + (o.id || 'level'));
        }
        cells.push(type);
      }
    }
    if (level.ordered) {
      level.items.sort(function(a, b) { return a.order - b.order; });
    }
    return normalize(Object.assign(level, o, {w: w, h: h, cells: cells, start: o.start || level.start,
      goal: o.goal || level.goal, items: level.items, keys: level.keys, doors: level.doors}));
  }

  /** Blockly Maze: map[row][col] of 0 wall, 1 open, 2 start, 3 finish, 4 gem. */
  function fromMaze(levelData, extra) {
    var map = levelData.map;
    var rows = map.map(function(row) {
      return row.map(function(sq) {
        return sq === 0 ? '#' : (sq === 2 ? 'S' : (sq === 3 ? 'G' : (sq === 4 ? '*' : '.')));
      }).join('');
    });
    var o = Object.assign({moves: 'turtle', requireAll: !!levelData.requireAllCollectibles,
      dir: levelData.startDirection === undefined ? 1 : levelData.startDirection,
      cap: {blocks: levelData.maxBlocks === undefined ? 0 : levelData.maxBlocks},
      // Loops, conditionals and functions fold a route, so the unrolled
      // route is no measure of the cap there (the program search is).
      toolbox: {loops: /repeat|forever|while|if|procedures/.test((levelData.toolbox || []).join(' '))}}, extra || {});
    return fromRows(rows, o);
  }

  /** Grades 1–3 lesson boards: {cols, rows, start: {c, r}, charge: {c, r}, walls: [{c, r}]}. */
  function fromBoard(spec, extra) {
    var rows = [];
    var walls = {};
    (spec.walls || []).forEach(function(wl) {
      walls[wl.c + ',' + wl.r] = true;
    });
    for (var r = 0; r < spec.rows; r++) {
      var line = '';
      for (var c = 0; c < spec.cols; c++) {
        if (spec.start.c === c && spec.start.r === r) {
          line += 'S';
        } else if (spec.charge.c === c && spec.charge.r === r) {
          line += 'G';
        } else {
          line += walls[c + ',' + r] ? '#' : '.';
        }
      }
      rows.push(line);
    }
    return fromRows(rows, Object.assign({moves: 'abs'}, extra || {}));
  }

  /**
   * A cart level (§8.3): {w, h, tiles} where tiles is one character per
   * cell in the fromRows legend, row by row.
   */
  function fromTiles(level, extra) {
    var w = Number(level && level.w) || 12;
    var h = Number(level && level.h) || 8;
    var tiles = String((level && level.tiles) || '');
    var rows = [];
    for (var y = 0; y < h; y++) {
      var row = tiles.substr(y * w, w);
      while (row.length < w) {
        row += '#';
      }
      rows.push(row);
    }
    return fromRows(rows, Object.assign({moves: 'abs', requireAll: true}, extra || {}));
  }

  function normalize(level) {
    var lv = level;
    lv.moves = lv.moves || 'turtle';
    lv.items = lv.items || [];
    lv.keys = lv.keys || {};
    lv.doors = lv.doors || {};
    lv.requireAll = lv.requireAll === undefined ? lv.items.length > 0 : !!lv.requireAll;
    lv.cap = lv.cap || {};
    if (lv.start) {
      var d = lv.start.dir !== undefined ? lv.start.dir : lv.dir;
      lv.start = {x: lv.start.x, y: lv.start.y, dir: typeof d === 'string' ? DIR_NAMES[d] : (d === undefined ? 1 : Number(d))};
    }
    return lv;
  }

  function toRows(level) {
    var out = [];
    var marks = {};
    function mark(p, ch) {
      if (p) {
        marks[p.x + ',' + p.y] = ch;
      }
    }
    level.items.forEach(function(it) {
      mark(it, it.order ? String(it.order) : '*');
    });
    Object.keys(level.keys).forEach(function(id) {
      mark(level.keys[id], id);
    });
    Object.keys(level.doors).forEach(function(id) {
      level.doors[id].forEach(function(p) {
        mark(p, id.toUpperCase());
      });
    });
    mark(level.start, 'S');
    mark(level.goal, 'G');
    for (var y = 0; y < level.h; y++) {
      var line = '';
      for (var x = 0; x < level.w; x++) {
        var t = level.cells[y * level.w + x];
        line += marks[x + ',' + y] || (t === WALL ? '#' : (t === HAZARD ? '^' : '.'));
      }
      out.push(line);
    }
    return out;
  }

  function toTiles(level) {
    return toRows(level).join('');
  }

  // ---------------------------------------------------------------------
  // Searching.

  function inside(level, x, y) {
    return x >= 0 && y >= 0 && x < level.w && y < level.h;
  }

  function doorAt(level, x, y) {
    var ids = Object.keys(level.doors);
    for (var i = 0; i < ids.length; i++) {
      var list = level.doors[ids[i]];
      for (var j = 0; j < list.length; j++) {
        if (list[j].x === x && list[j].y === y) {
          return ids[i];
        }
      }
    }
    return '';
  }

  function walkable(level, x, y, keyMask, keyIds) {
    if (!inside(level, x, y)) {
      return false;
    }
    var t = level.cells[y * level.w + x];
    if (t === WALL || t === HAZARD) {
      return false;
    }
    var door = doorAt(level, x, y);
    if (door) {
      var bit = keyIds.indexOf(door);
      return bit !== -1 && !!(keyMask & (1 << bit));
    }
    return true;
  }

  /** What collecting looks like after stepping on (x, y). */
  function pickUp(level, x, y, mask) {
    var items = level.items;
    for (var i = 0; i < items.length; i++) {
      if (items[i].x === x && items[i].y === y && !(mask & (1 << i))) {
        if (level.ordered) {
          // In order: only the next one counts; an early one stays put.
          var next = 0;
          while (next < items.length && (mask & (1 << next))) {
            next++;
          }
          return next === i ? mask | (1 << i) : mask;
        }
        return mask | (1 << i);
      }
    }
    return mask;
  }

  function grabKey(level, x, y, keyMask, keyIds) {
    for (var i = 0; i < keyIds.length; i++) {
      var k = level.keys[keyIds[i]];
      if (k.x === x && k.y === y) {
        return keyMask | (1 << i);
      }
    }
    return keyMask;
  }

  /** A binary heap keyed by f, for the A* layer. */
  function Heap() {
    this.a = [];
  }
  Heap.prototype.push = function(node) {
    var a = this.a;
    a.push(node);
    var i = a.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) {
        break;
      }
      var t = a[p];
      a[p] = a[i];
      a[i] = t;
      i = p;
    }
  };
  Heap.prototype.pop = function() {
    var a = this.a;
    var top = a[0];
    var last = a.pop();
    if (a.length) {
      a[0] = last;
      var i = 0;
      for (;;) {
        var l = i * 2 + 1;
        var r = l + 1;
        var m = i;
        if (l < a.length && a[l].f < a[m].f) {
          m = l;
        }
        if (r < a.length && a[r].f < a[m].f) {
          m = r;
        }
        if (m === i) {
          break;
        }
        var t = a[m];
        a[m] = a[i];
        a[i] = t;
        i = m;
      }
    }
    return top;
  };

  /**
   * Shortest route. Returns {ok, actions, path, steps, turns, cost, reason}.
   * actions: turtle → 'F' | 'L' | 'R'; abs → 'up' | 'right' | 'down' | 'left'.
   * Cost is steps (moves) for abs, blocks-without-loops (every action) for
   * turtle; turns break ties so the preview hugs the obvious trail.
   */
  function solve(level, opts) {
    var o = opts || {};
    var lv = level;
    var problems = structure(lv);
    if (problems.length) {
      return {ok: false, reason: problems[0], problems: problems, actions: [], path: [], steps: 0, turns: 0};
    }
    var keyIds = Object.keys(lv.keys);
    var need = lv.requireAll ? (1 << lv.items.length) - 1 : 0;
    var turtle = lv.moves === 'turtle';
    var TURN = 1 / 1024;
    var start = {x: lv.start.x, y: lv.start.y, d: turtle ? lv.start.dir : 4, k: grabKey(lv, lv.start.x, lv.start.y, 0, keyIds),
      m: pickUp(lv, lv.start.x, lv.start.y, 0), g: 0, prev: null, act: ''};
    function id(s) {
      return s.x + ',' + s.y + ',' + s.d + ',' + s.k + ',' + s.m;
    }
    function h(s) {
      // Admissible: Manhattan to the goal once every needed item is in.
      return (s.m & need) === need ? Math.abs(s.x - lv.goal.x) + Math.abs(s.y - lv.goal.y) : 0;
    }
    var best = {};
    var heap = new Heap();
    start.f = h(start);
    heap.push(start);
    best[id(start)] = 0;
    var limit = o.limit || 400000;
    var expanded = 0;
    var found = null;
    while (heap.a.length && expanded < limit) {
      var s = heap.pop();
      if (best[id(s)] < s.g) {
        continue;
      }
      expanded++;
      if (s.x === lv.goal.x && s.y === lv.goal.y && (s.m & need) === need) {
        found = s;
        break;
      }
      var next = [];
      if (turtle) {
        var nx = s.x + DX[s.d];
        var ny = s.y + DY[s.d];
        if (walkable(lv, nx, ny, s.k, keyIds)) {
          next.push({x: nx, y: ny, d: s.d, act: 'F', cost: 1});
        }
        next.push({x: s.x, y: s.y, d: (s.d + 3) % 4, act: 'L', cost: 1 + TURN});
        next.push({x: s.x, y: s.y, d: (s.d + 1) % 4, act: 'R', cost: 1 + TURN});
      } else {
        for (var dir = 0; dir < 4; dir++) {
          var ax = s.x + DX[dir];
          var ay = s.y + DY[dir];
          if (walkable(lv, ax, ay, s.k, keyIds)) {
            next.push({x: ax, y: ay, d: 4, act: ABS[dir], cost: 1 + (s.act && s.act !== ABS[dir] ? TURN : 0)});
          }
        }
      }
      for (var i = 0; i < next.length; i++) {
        var n = next[i];
        var k = n.act === 'F' || !turtle ? grabKey(lv, n.x, n.y, s.k, keyIds) : s.k;
        var m = n.act === 'F' || !turtle ? pickUp(lv, n.x, n.y, s.m) : s.m;
        var ns = {x: n.x, y: n.y, d: n.d, k: k, m: m, g: s.g + n.cost, prev: s, act: n.act};
        var key = id(ns);
        if (best[key] === undefined || ns.g < best[key] - 1e-9) {
          best[key] = ns.g;
          ns.f = ns.g + h(ns);
          heap.push(ns);
        }
      }
    }
    if (!found) {
      var why = expanded >= limit ? 'search limit' : reasonFor(lv);
      return {ok: false, reason: why, actions: [], path: [], steps: 0, turns: 0, blocked: blockedSpots(lv)};
    }
    var actions = [];
    var path = [];
    for (var c = found; c; c = c.prev) {
      path.unshift({x: c.x, y: c.y});
      if (c.act) {
        actions.unshift(c.act);
      }
    }
    var cells = [path[0]];
    for (var p = 1; p < path.length; p++) {
      if (path[p].x !== path[p - 1].x || path[p].y !== path[p - 1].y) {
        cells.push(path[p]);
      }
    }
    var steps = turtle ? actions.filter(function(a) { return a === 'F'; }).length : actions.length;
    return {ok: true, actions: actions, path: cells, steps: steps, turns: countTurns(actions, turtle),
      reason: '', blocked: []};
  }

  function countTurns(actions, turtle) {
    if (turtle) {
      return actions.filter(function(a) { return a !== 'F'; }).length;
    }
    var t = 0;
    for (var i = 1; i < actions.length; i++) {
      if (actions[i] !== actions[i - 1]) {
        t++;
      }
    }
    return t;
  }

  /** Flood fill from the start, ignoring keys and order: what can be reached at all. */
  function reach(level) {
    var keyIds = Object.keys(level.keys);
    var all = (1 << keyIds.length) - 1;
    var seen = {};
    var list = [];
    if (!level.start) {
      return {seen: seen, list: list};
    }
    var q = [level.start];
    seen[level.start.x + ',' + level.start.y] = true;
    while (q.length) {
      var p = q.shift();
      list.push(p);
      for (var d = 0; d < 4; d++) {
        var x = p.x + DX[d];
        var y = p.y + DY[d];
        if (!seen[x + ',' + y] && walkable(level, x, y, all, keyIds)) {
          seen[x + ',' + y] = true;
          q.push({x: x, y: y});
        }
      }
    }
    return {seen: seen, list: list};
  }

  function reasonFor(level) {
    var r = reach(level);
    if (!r.seen[level.goal.x + ',' + level.goal.y]) {
      return 'The goal cannot be reached from the start.';
    }
    for (var i = 0; i < level.items.length; i++) {
      if (level.requireAll && !r.seen[level.items[i].x + ',' + level.items[i].y]) {
        return 'A collectible cannot be reached.';
      }
    }
    var keyIds = Object.keys(level.keys);
    for (var k = 0; k < keyIds.length; k++) {
      var kp = level.keys[keyIds[k]];
      if (!r.seen[kp.x + ',' + kp.y]) {
        return 'A switch is behind its own gate.';
      }
    }
    return 'No route visits everything in order.';
  }

  /**
   * The "blocked spot" to shade on a child's map: walls or hazards on the
   * edge of what the hero can reach, nearest the first thing it can't.
   */
  function blockedSpots(level) {
    if (!level.start || !level.goal) {
      return [];
    }
    var r = reach(level);
    var targets = [level.goal].concat(level.requireAll ? level.items : []).filter(function(t) {
      return !r.seen[t.x + ',' + t.y];
    });
    if (!targets.length) {
      return [];
    }
    var t = targets[0];
    var edge = [];
    var seenEdge = {};
    r.list.forEach(function(p) {
      for (var d = 0; d < 4; d++) {
        var x = p.x + DX[d];
        var y = p.y + DY[d];
        var key = x + ',' + y;
        if (inside(level, x, y) && !r.seen[key] && !seenEdge[key]) {
          seenEdge[key] = true;
          edge.push({x: x, y: y, dist: Math.abs(x - t.x) + Math.abs(y - t.y)});
        }
      }
    });
    edge.sort(function(a, b) { return a.dist - b.dist; });
    return edge.slice(0, 3).map(function(e) { return {x: e.x, y: e.y}; });
  }

  /** Structural problems, in the words a child sees. */
  function structure(level) {
    var out = [];
    if (!level.start) {
      out.push('Place a start.');
    }
    if (!level.goal) {
      out.push('Place a goal.');
    }
    if (level.start && level.goal && level.start.x === level.goal.x && level.start.y === level.goal.y) {
      out.push('The start and the goal are on the same tile.');
    }
    if (level.start && !inside(level, level.start.x, level.start.y)) {
      out.push('The start is off the map.');
    }
    if (level.items.length > 15) {
      out.push('Too many collectibles (15 at most).');
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Programs and blocks.

  /** Run-length: ['F','F','R','F'] → [{a:'F', n:2}, {a:'R', n:1}, {a:'F', n:1}]. */
  function runs(actions) {
    var out = [];
    (actions || []).forEach(function(a) {
      var last = out[out.length - 1];
      if (last && last.a === a && (a === 'F' || ABS.indexOf(a) !== -1)) {
        last.n++;
      } else {
        out.push({a: a, n: 1});
      }
    });
    return out;
  }

  /**
   * Blocks needed for a route with a given toolbox. moveN folds a straight
   * run into one `move n` block; say adds the `say` blocks the level asks for.
   */
  function blocksFor(actions, toolbox) {
    var tb = toolbox || {};
    var count = tb.moveN ? runs(actions).length : (actions || []).length;
    return count + (Number(tb.say) || 0);
  }

  /** The route as the move string the repetition check compares: "F3 R F2". */
  function moveString(actions) {
    return runs(actions).map(function(r) {
      return r.n > 1 ? r.a + r.n : r.a;
    });
  }

  function editDistance(a, b) {
    var m = a.length;
    var n = b.length;
    var prev = [];
    var cur = [];
    var i;
    var j;
    for (j = 0; j <= n; j++) {
      prev[j] = j;
    }
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  /**
   * Run a turtle program (with nested repeat) against the level.
   * program: [{op:'move', n}, {op:'left'}, {op:'right'}, {op:'say', text},
   *           {op:'repeat', times, body}]
   * Returns {ok, reason, trace: [{x, y, dir, block}], at, collected, said}.
   * Mirrors the lesson's runner so tests and the screen agree.
   */
  function run(level, program, opts) {
    var o = opts || {};
    var keyIds = Object.keys(level.keys);
    var s = {x: level.start.x, y: level.start.y, d: level.start.dir, k: grabKey(level, level.start.x, level.start.y, 0, keyIds),
      m: pickUp(level, level.start.x, level.start.y, 0)};
    var trace = [];
    var said = [];
    var stepCap = o.maxSteps || 500;
    var fail = '';
    var failAt = -1;
    function step(block, path) {
      if (fail) {
        return;
      }
      if (trace.length > stepCap) {
        fail = 'Too many steps.';
        return;
      }
      if (block.op === 'move' || block.op === 'forward') {
        var n = Math.max(1, Number(block.n) || 1);
        for (var i = 0; i < n; i++) {
          var nx = s.x + DX[s.d];
          var ny = s.y + DY[s.d];
          if (!inside(level, nx, ny) || level.cells[ny * level.w + nx] === WALL) {
            fail = 'bump';
            failAt = path;
            trace.push({x: s.x, y: s.y, dir: s.d, block: path, bump: true});
            return;
          }
          if (level.cells[ny * level.w + nx] === HAZARD) {
            fail = 'hazard';
            failAt = path;
            trace.push({x: nx, y: ny, dir: s.d, block: path, hazard: true});
            return;
          }
          if (!walkable(level, nx, ny, s.k, keyIds)) {
            fail = 'gate';
            failAt = path;
            trace.push({x: s.x, y: s.y, dir: s.d, block: path, bump: true});
            return;
          }
          s.x = nx;
          s.y = ny;
          s.k = grabKey(level, nx, ny, s.k, keyIds);
          var before = s.m;
          s.m = pickUp(level, nx, ny, s.m);
          trace.push({x: s.x, y: s.y, dir: s.d, block: path, got: s.m !== before});
        }
      } else if (block.op === 'left' || block.op === 'right') {
        s.d = (s.d + (block.op === 'left' ? 3 : 1)) % 4;
        trace.push({x: s.x, y: s.y, dir: s.d, block: path});
      } else if (block.op === 'say') {
        said.push({x: s.x, y: s.y, text: block.text || ''});
        trace.push({x: s.x, y: s.y, dir: s.d, block: path, say: block.text || ''});
      } else if (block.op === 'repeat') {
        for (var r = 0; r < (Number(block.times) || 0) && !fail; r++) {
          (block.body || []).forEach(function(b, j) {
            step(b, path + '.' + j);
          });
        }
      }
    }
    (program || []).forEach(function(b, i) {
      step(b, String(i));
    });
    var need = level.requireAll ? (1 << level.items.length) - 1 : 0;
    var atGoal = s.x === level.goal.x && s.y === level.goal.y;
    var collected = 0;
    for (var b = 0; b < level.items.length; b++) {
      if (s.m & (1 << b)) {
        collected++;
      }
    }
    var reason = fail;
    if (!fail) {
      if (!atGoal) {
        reason = 'short';
      } else if ((s.m & need) !== need) {
        reason = level.ordered ? 'order' : 'items';
      } else if (level.sayAtGoal && !said.some(function(x) { return x.x === level.goal.x && x.y === level.goal.y; })) {
        reason = 'say';
      }
    }
    return {ok: !reason, reason: reason, trace: trace, at: {x: s.x, y: s.y, dir: s.d}, collected: collected,
      items: level.items.length, said: said, failAt: failAt};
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

  /** Turn a solver route into the program a child would build. */
  function programFor(actions, toolbox) {
    var tb = toolbox || {};
    var out = [];
    runs(actions).forEach(function(r) {
      if (r.a === 'F') {
        if (tb.moveN) {
          out.push({op: 'move', n: r.n});
        } else {
          for (var i = 0; i < r.n; i++) {
            out.push({op: 'move', n: 1});
          }
        }
      } else {
        for (var j = 0; j < r.n; j++) {
          out.push({op: r.a === 'L' ? 'left' : 'right'});
        }
      }
    });
    if (tb.say) {
      out.push({op: 'say', text: tb.sayText || 'Water is here!'});
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Checks used by make test-levels and by the map builder.

  /**
   * check(level) → {ok, solvable, par, steps, turns, route, path, blocked,
   * reason, problems}. par is in blocks for turtle levels (with the
   * level's toolbox) and in steps for arrow/abs levels and cart maps.
   */
  function check(level, opts) {
    var res = solve(level, opts);
    var tb = level.toolbox || {};
    var out = {ok: res.ok, solvable: res.ok, reason: res.reason, problems: res.problems || [],
      route: res.actions, path: res.path, steps: res.steps, turns: res.turns, blocked: res.blocked || [], par: 0};
    if (!res.ok) {
      return out;
    }
    out.par = level.moves === 'turtle' ? blocksFor(res.actions, tb) : res.steps;
    var cap = level.cap || {};
    if (cap.blocks && level.moves === 'turtle' && !tb.loops && out.par > cap.blocks) {
      out.ok = false;
      out.reason = 'Needs ' + out.par + ' blocks but the cap is ' + cap.blocks + '.';
    }
    if (cap.steps && res.steps > cap.steps) {
      out.ok = false;
      out.reason = 'The shortest route is ' + res.steps + ' steps but the limit is ' + cap.steps + '.';
    }
    return out;
  }

  /** The 8 symmetries of a grid of rows (only same-shape ones for non-squares are compared too). */
  function transforms(rows) {
    var h = rows.length;
    var w = rows[0].length;
    function at(fn, W, H) {
      var out = [];
      for (var y = 0; y < H; y++) {
        var line = '';
        for (var x = 0; x < W; x++) {
          line += fn(x, y);
        }
        out.push(line);
      }
      return out;
    }
    var list = [
      rows,
      at(function(x, y) { return rows[y].charAt(w - 1 - x); }, w, h),
      at(function(x, y) { return rows[h - 1 - y].charAt(x); }, w, h),
      at(function(x, y) { return rows[h - 1 - y].charAt(w - 1 - x); }, w, h),
      at(function(x, y) { return rows[x].charAt(y); }, h, w),
      at(function(x, y) { return rows[h - 1 - x].charAt(y); }, h, w),
      at(function(x, y) { return rows[x].charAt(w - 1 - y); }, h, w),
      at(function(x, y) { return rows[h - 1 - x].charAt(w - 1 - y); }, h, w)
    ];
    return list;
  }

  function tileClass(ch) {
    if (ch === '#') {
      return '';
    }
    if (ch === '^') {
      return 'h';
    }
    if (ch === 'S' || ch === 'G') {
      return ch;
    }
    if (ch === '*' || /[1-9]/.test(ch)) {
      return 'c';
    }
    if (/[a-e]/.test(ch)) {
      return 'k';
    }
    if (/[A-E]/.test(ch)) {
      return 'D';
    }
    return 'o';
  }

  /**
   * Share of identical tiles over the union of the two levels' walkable
   * footprints, after lining up the start points; the best of the 8
   * rotations and mirrors of b. Big empty borders of wall don't count, so
   * two tiny trails are compared on their trails.
   */
  function layoutSimilarity(a, b) {
    var ra = toRows(a);
    var best = 0;
    var sa = a.start;
    var mapA = {};
    ra.forEach(function(line, y) {
      for (var x = 0; x < line.length; x++) {
        var c = tileClass(line.charAt(x));
        if (c) {
          mapA[(x - sa.x) + ',' + (y - sa.y)] = c;
        }
      }
    });
    transforms(toRows(b)).forEach(function(rb) {
      var mapB = {};
      var sb = null;
      rb.forEach(function(line, y) {
        for (var x = 0; x < line.length; x++) {
          if (line.charAt(x) === 'S') {
            sb = {x: x, y: y};
          }
        }
      });
      if (!sb) {
        return;
      }
      rb.forEach(function(line, y) {
        for (var x = 0; x < line.length; x++) {
          var c = tileClass(line.charAt(x));
          if (c) {
            mapB[(x - sb.x) + ',' + (y - sb.y)] = c;
          }
        }
      });
      var keys = {};
      Object.keys(mapA).forEach(function(k) { keys[k] = 1; });
      Object.keys(mapB).forEach(function(k) { keys[k] = 1; });
      var all = Object.keys(keys);
      var same = all.filter(function(k) { return mapA[k] && mapA[k] === mapB[k]; }).length;
      best = Math.max(best, all.length ? same / all.length : 1);
    });
    return best;
  }

  /**
   * Compare two consecutive levels (§4.12 point 5). Each entry:
   * {level, solution: {actions, steps, turns, blocks: [block names]},
   *  introduces, decisions}. Returns {repeat, layout, distance, reasons}.
   */
  function compare(prev, next, opts) {
    var o = opts || {};
    var reasons = [];
    var layout = prev.level && next.level ? layoutSimilarity(prev.level, next.level) : 0;
    var threshold = o.layout || 0.85;
    if (layout >= threshold) {
      reasons.push('layouts are ' + Math.round(layout * 100) + '% the same');
    }
    var pa = prev.solution || {};
    var na = next.solution || {};
    var ms1 = pa.moves || moveString(pa.actions || []);
    var ms2 = na.moves || moveString(na.actions || []);
    var distance = editDistance(ms1, ms2);
    var grows = (na.steps || 0) > (pa.steps || 0) || (na.turns || 0) > (pa.turns || 0) ||
        (next.decisions || 0) > (prev.decisions || 0);
    var sameBlocks = sameSet(pa.blocks || [], na.blocks || []);
    var newTwist = !!next.introduces && next.introduces !== prev.introduces;
    if (distance <= (o.distance === undefined ? 2 : o.distance) && sameBlocks && !grows && !newTwist) {
      reasons.push('the same route shape (' + [].concat(ms1).join(' ') + ' → ' + [].concat(ms2).join(' ') + ') with no new twist');
    }
    if (next.introduces && prev.introduces && next.introduces === prev.introduces && !grows) {
      reasons.push('both introduce "' + next.introduces + '" and nothing grows');
    }
    return {repeat: reasons.length > 0, layout: layout, distance: distance, reasons: reasons};
  }

  function sameSet(a, b) {
    var x = a.slice().sort().join('|');
    var y = b.slice().sort().join('|');
    return x === y;
  }

  var api = {
    WALL: WALL,
    OPEN: OPEN,
    HAZARD: HAZARD,
    DX: DX,
    DY: DY,
    ABS: ABS,
    fromRows: fromRows,
    fromMaze: fromMaze,
    fromBoard: fromBoard,
    fromTiles: fromTiles,
    normalize: normalize,
    toRows: toRows,
    toTiles: toTiles,
    solve: solve,
    check: check,
    reach: reach,
    blockedSpots: blockedSpots,
    runs: runs,
    blocksFor: blocksFor,
    moveString: moveString,
    editDistance: editDistance,
    run: run,
    countBlocks: countBlocks,
    programFor: programFor,
    transforms: transforms,
    layoutSimilarity: layoutSimilarity,
    compare: compare
  };
  root.ThinkaSolver = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
