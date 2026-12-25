/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 6 Fynbos Garden · module `planner` content and models (Grades 4–9).
 * docs/plans/gr4-9-term1-plan.md §4 W6, §3.4, §4.11, §4.12, §6, §8.3.
 *
 * - Garden bot puzzles (Arcade Crew, Studio Blocks): three per grade on
 *   the grade's grid. The bot walks the garden and tends protea beds. A
 *   bed marked `?` or `!` is different in each test garden (dry, wet,
 *   ripe, a bee on it), so one plan must work in every garden: that is
 *   what makes the `if` necessary. Gr 4 one `if` (puzzle 3), Gr 5 `if/else`
 *   and move n with two decision points, Gr 6 `else if` and `and` with
 *   Peek at the code. Par is the solver's route plus one block per bed.
 * - Signal Relays with jumps (Grade 7): the W5 relay worker, run once
 *   from the top, so JUMP / JUMPZ / JUMPN back to a label are what make it
 *   repeat. Filter zeros, max of two, countdown (overtime: add until zero).
 * - Seed Bank (Grades 8–9, the CAT Desk): a typed table of generated fynbos
 *   seed records, a query engine (=, <>, <, >, <=, >=, contains, one of,
 *   between; AND/OR; sort; count) with type checks in plain words, and
 *   the customer requests per grade (Gr 8 AND, types and a sort; Gr 9 OR,
 *   ranges, contains and counts). Plus the field-design round.
 * - Game rules (both crews): win condition, enemy behaviour, scoring and
 *   one power-up, and a deterministic mini-simulation of the child's own
 *   W5 level that the preview plays and the tests check. The Studio Crew
 *   writes the rule as code: Gr 7 the rival (chase(e, hero) returns a
 *   move), Gr 8 score() with points per item, Gr 9 score() with a
 *   multiplier and the power-up. The preview runs the code they see.
 * Pure functions, no DOM: build/test_planner.js and test_levels.js load this.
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

  function pick(rand, list) {
    return list[Math.floor(rand() * list.length) % list.length];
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

  function clampGrade(g) {
    return Math.max(4, Math.min(9, Number(g) || 5));
  }

  // ---------------------------------------------------------------------
  // Garden bot (Grades 4–6).

  /** §4.11 W6: Gr 4 → 5 one grid up and if/else; Gr 5 → 6 the cart grid, combined rules, Peek. */
  var GARDEN_GRADES = {
    4: {w: 8, h: 6, moveN: false, slack: 4, maxSteps: 10, peek: false, decide: 'if',
      blocks: ['move', 'left', 'right', 'water']},
    5: {w: 10, h: 7, moveN: true, slack: 3, maxSteps: 16, peek: false, decide: 'if-else',
      blocks: ['move', 'moveN', 'left', 'right', 'water', 'pick']},
    6: {w: 12, h: 8, moveN: true, slack: 2, maxSteps: 28, peek: true, decide: 'else-if, and',
      blocks: ['move', 'moveN', 'left', 'right', 'water', 'pick']}
  };

  /** A bed with a bee drinking on it is still a dry bed: only "no bee" tells them apart. */
  function isDry(b) {
    return b === 'dry' || b === 'bee';
  }

  /**
   * Decision blocks. Each is one Studio Blocks chip: a condition and what
   * to do. `test(bed)` → the action to take ('water' | 'pick' | '').
   */
  var RULES = {
    'dry-water': {label: 'if dry → water', short: 'if dry', cond: 'dry',
      js: 'if (bed.dry) {\n  water();\n}', test: function(b) { return isDry(b) ? 'water' : ''; }},
    'wet-water': {label: 'if wet → water', short: 'if wet', cond: 'wet',
      js: 'if (bed.wet) {\n  water();\n}', test: function(b) { return b === 'wet' ? 'water' : ''; }},
    'dry-water-else-pick': {label: 'if dry → water · else → pick seeds', short: 'if dry / else', cond: 'dry',
      js: 'if (bed.dry) {\n  water();\n} else {\n  pickSeeds();\n}', test: function(b) { return isDry(b) ? 'water' : 'pick'; }},
    'dry-pick-else-water': {label: 'if dry → pick seeds · else → water', short: 'if dry / else', cond: 'dry',
      js: 'if (bed.dry) {\n  pickSeeds();\n} else {\n  water();\n}', test: function(b) { return isDry(b) ? 'pick' : 'water'; }},
    'dry-water-elif-ripe-pick': {label: 'if dry → water · else if ripe → pick seeds', short: 'if / else if', cond: 'dry',
      js: 'if (bed.dry) {\n  water();\n} else if (bed.ripe) {\n  pickSeeds();\n}',
      test: function(b) { return isDry(b) ? 'water' : (b === 'ripe' ? 'pick' : ''); }},
    'dry-and-nobee-water': {label: 'if dry and no bee → water', short: 'if dry and no bee', cond: 'dry&!bee',
      js: 'if (bed.dry && !bed.bee) {\n  water();\n}', test: function(b) { return b === 'dry' ? 'water' : ''; }},
    'dry-or-nobee-water': {label: 'if dry or no bee → water', short: 'if dry or no bee', cond: 'dry|!bee',
      js: 'if (bed.dry || !bed.bee) {\n  water();\n}',
      // A bee bed is dry, so "or" waters it too, and a wet bed has no bee: "or" waters that as well.
      test: function(b) { return b === 'dry' || b === 'wet' || b === 'bee' ? 'water' : ''; }}
  };

  var BED_LABEL = {dry: 'Dry: needs water', wet: 'Wet: leave it', ripe: 'Ripe: pick the seeds', bee: 'Dry, a bee drinking: leave it'};

  /**
   * Garden rows legend: # fynbos hedge · . path · S bot · G the water tank
   * (goal) · * a dry protea bed (always water it) · ? and ! beds that
   * change from garden to garden (each garden lists their states).
   * Two authored variants per slot; seeds pick one and a mirror.
   */
  var GARDENS = {
    4: [
      {id: 'g4-water', name: 'Two thirsty proteas', introduces: 'water', task: 'Water both proteas, then reach the tank.',
        rules: [],
        variants: [
          {dir: 'E', rows: ['########', '#S.*...#', '#.##.#.#', '#......#', '####*.G#', '########']},
          {dir: 'E', rows: ['########', '#S*..###', '#.##.###', '#....*G#', '#.##.###', '########']}
        ], gardens: [[]]},
      {id: 'g4-turns', name: 'Winding bed', introduces: 'turns', task: 'Water each protea on the winding path.',
        rules: [],
        variants: [
          {dir: 'E', rows: ['########', '#S*.####', '###.####', '###*..##', '#####G##', '########']},
          {dir: 'S', rows: ['########', '#S######', '#*.*####', '###.####', '###...G#', '########']}
        ], gardens: [[]]},
      {id: 'g4-if', name: 'Dry or wet?', introduces: 'if', task: 'The middle bed is dry in one garden, wet in the other.',
        rules: ['dry-water', 'wet-water'],
        variants: [
          {dir: 'E', rows: ['########', '########', '#S..?..#', '######.#', '######G#', '########']},
          {dir: 'E', rows: ['########', '#S.#####', '##.#####', '##..?.G#', '########', '########']}
        ], gardens: [['dry'], ['wet']]}
    ],
    5: [
      {id: 'g5-moven', name: 'Long beds', introduces: 'move-n', task: 'Long straight beds. Use move with a number.',
        rules: [],
        variants: [
          {dir: 'E', rows: ['##########', '#S.....*.#', '########.#', '#G......*#', '##########', '##########', '##########']},
          {dir: 'E', rows: ['##########', '#S...*...#', '#.######.#', '#.######.#', '#........#', '#######*G#', '##########']}
        ], gardens: [[]]},
      {id: 'g5-ifelse', name: 'Water or seeds?', introduces: 'if-else', task: 'Dry: water it. Ripe: pick the seeds. One plan for both.',
        rules: ['dry-water-else-pick', 'dry-pick-else-water'],
        variants: [
          {dir: 'S', rows: ['##########', '#S########', '#.########', '#...?....#', '########.#', '########G#', '##########']},
          {dir: 'E', rows: ['##########', '#S....####', '#####.####', '#####?####', '#####....#', '########G#', '##########']}
        ], gardens: [['dry'], ['ripe']]},
      {id: 'g5-two', name: 'Two decisions', introduces: 'two-decisions', task: 'Two beds, each dry or ripe. Decide at each one.',
        rules: ['dry-water-else-pick', 'dry-pick-else-water'],
        variants: [
          {dir: 'E', rows: ['##########', '#S..?..###', '######.###', '###!...###', '###.######', '###...G###', '##########']},
          {dir: 'E', rows: ['##########', '#S.....###', '######.###', '#G.!...###', '#####?####', '##########', '##########']}
        ], gardens: [['dry', 'ripe'], ['ripe', 'dry'], ['dry', 'dry']]}
    ],
    6: [
      {id: 'g6-elseif', name: 'Three kinds of bed', introduces: 'else-if', task: 'Dry: water. Ripe: pick. Wet: leave it alone.',
        rules: ['dry-water-elif-ripe-pick', 'dry-water-else-pick'],
        variants: [
          {dir: 'E', rows: ['############', '#S.....#####', '######.#####', '######?.....', '###########.', '###########G', '############', '############']},
          {dir: 'S', rows: ['############', '#S##########', '#.##########', '#.##########', '#....?....##', '#########.##', '#########G##', '############']}
        ], gardens: [['dry'], ['ripe'], ['wet']]},
      {id: 'g6-and', name: 'Mind the bees', introduces: 'and', task: 'Water a dry bed only if no bee is drinking there.',
        rules: ['dry-and-nobee-water', 'dry-or-nobee-water', 'dry-water'],
        variants: [
          {dir: 'E', rows: ['############', '#S..*.######', '#####.######', '#####.######', '#####...?..#', '##########.#', '##########G#', '############']},
          {dir: 'E', rows: ['############', '############', '#S.*.....###', '########.###', '###.....?###', '###.########', '###G########', '############']}
        ], gardens: [['dry'], ['bee'], ['wet']]},
      {id: 'g6-rules', name: 'Two rules', introduces: 'two-rules', task: 'Bees at one bed, seeds at the other. Two rules.',
        rules: ['dry-and-nobee-water', 'dry-water-elif-ripe-pick', 'dry-water-else-pick'],
        bedRules: {'?': 'dry-and-nobee-water', '!': 'dry-water-elif-ripe-pick'},
        variants: [
          {dir: 'E', rows: ['############', '#S...?.....#', '##########.#', '#.......!..#', '#.##########', '#....G######', '############', '############']},
          {dir: 'S', rows: ['############', '#S##########', '#.##########', '#?....######', '#####.######', '#####.!...G#', '############', '############']}
        ], gardens: [['dry', 'ripe'], ['bee', 'wet'], ['wet', 'dry']]}
    ]
  };

  // Tier 4 overtime is the one place two new things combine (§4.11).
  var OVERTIME_GARDENS = {
    4: {id: 'g4-ot', name: 'Two maybes', introduces: 'if+turns', task: 'Two beds, each dry or wet, round a bend.',
      rules: ['dry-water', 'wet-water'],
      variants: [{dir: 'E', rows: ['########', '#S.?####', '###.####', '###..!.#', '######G#', '########']}],
      gardens: [['dry', 'wet'], ['wet', 'dry'], ['dry', 'dry']]},
    5: {id: 'g5-ot', name: 'Seeds past the hedge', introduces: 'if-else+turns', task: 'Three beds, dry or ripe. Plan every bend.',
      rules: ['dry-water-else-pick', 'dry-pick-else-water'],
      variants: [{dir: 'E', rows: ['##########', '#S.?.#####', '####.#####', '####!...##', '#######.##', '####G.%.##', '##########']}],
      gardens: [['dry', 'ripe', 'dry'], ['ripe', 'dry', 'ripe']]},
    6: {id: 'g6-ot', name: 'Busy garden', introduces: 'and+else-if', task: 'Three beds: bees, seeds and thirst. Pick each rule.',
      rules: ['dry-and-nobee-water', 'dry-water-elif-ripe-pick', 'dry-water-else-pick'],
      bedRules: {'?': 'dry-and-nobee-water', '!': 'dry-water-elif-ripe-pick', '%': 'dry-and-nobee-water'},
      variants: [{dir: 'E', rows: ['############', '#S..?......#', '##########.#', '#..%..!....#', '#.##########', '#.....G#####', '############', '############']}],
      gardens: [['bee', 'ripe', 'dry'], ['dry', 'wet', 'bee'], ['wet', 'dry', 'wet']]}
  };

  var UNKNOWN = ['?', '!', '%'];

  var MIRRORS = [
    {id: 'id', x: false, y: false},
    {id: 'flip-x', x: true, y: false},
    {id: 'flip-y', x: false, y: true},
    {id: 'turn-180', x: true, y: true}
  ];

  function mirrorRows(rows, m) {
    var h = rows.length;
    var out = [];
    for (var y = 0; y < h; y++) {
      var src = rows[m.y ? h - 1 - y : y];
      out.push(m.x ? src.split('').reverse().join('') : src);
    }
    return out;
  }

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

  function toolboxFor(grade) {
    var g = GARDEN_GRADES[Math.max(4, Math.min(6, Number(grade) || 4))];
    return {moveN: g.moveN, say: 0, blocks: g.blocks.slice()};
  }

  /** The beds of a garden puzzle: [{x, y, key ('*', '?', '!', '%')}] in rows order. */
  function bedsOf(rows) {
    var out = [];
    rows.forEach(function(line, y) {
      for (var x = 0; x < line.length; x++) {
        var ch = line.charAt(x);
        if (ch === '*' || UNKNOWN.indexOf(ch) !== -1) {
          out.push({x: x, y: y, key: ch});
        }
      }
    });
    return out;
  }

  /** State of every bed in garden gi: {'x,y': 'dry'|'wet'|'ripe'|'bee'}. */
  function bedStates(puzzle, gi) {
    var states = {};
    var g = puzzle.gardens[gi] || [];
    puzzle.beds.forEach(function(b) {
      var k = UNKNOWN.indexOf(b.key);
      states[b.x + ',' + b.y] = k === -1 ? 'dry' : (g[k] || 'dry');
    });
    return states;
  }

  /**
   * The par program: the solver's shortest route, with one block on each
   * bed the first time the bot stands on it (water, or the puzzle's rule).
   */
  function parProgram(level, route, beds, tb, rule, bedRules) {
    var DX = S().DX;
    var DY = S().DY;
    var x = level.start.x;
    var y = level.start.y;
    var d = level.start.dir;
    var seen = {};
    var bedAt = {};
    beds.forEach(function(b) { bedAt[b.x + ',' + b.y] = b; });
    var out = [];
    var run = 0;
    function flush() {
      if (!run) {
        return;
      }
      if (tb.moveN) {
        out.push({op: 'move', n: run});
      } else {
        for (var i = 0; i < run; i++) {
          out.push({op: 'move', n: 1});
        }
      }
      run = 0;
    }
    route.forEach(function(a) {
      if (a === 'F') {
        x += DX[d];
        y += DY[d];
        run++;
        var b = bedAt[x + ',' + y];
        if (b && !seen[x + ',' + y]) {
          seen[x + ',' + y] = true;
          flush();
          out.push(b.key === '*' ? {op: 'water'} : {op: 'if', rule: (bedRules && bedRules[b.key]) || rule});
        }
      } else {
        flush();
        d = (d + (a === 'L' ? 3 : 1)) % 4;
        out.push({op: a === 'L' ? 'left' : 'right'});
      }
    });
    flush();
    return out;
  }

  /** Build one garden puzzle from a slot, a variant and a mirror. */
  function buildGarden(grade, slot, index, variantIndex, mirrorIndex) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var spec = GARDEN_GRADES[g];
    var v = slot.variants[variantIndex % slot.variants.length];
    var m = MIRRORS[mirrorIndex % MIRRORS.length];
    var rows = mirrorRows(v.rows, m);
    var dir = mirrorDir(v.dir, m);
    var tb = toolboxFor(g);
    var solverRows = rows.map(function(r) { return r.replace(/[?!%]/g, '*'); });
    var level = S().fromRows(solverRows, {id: slot.id, moves: 'turtle', dir: dir, toolbox: tb, requireAll: true,
      introduces: slot.introduces});
    var res = S().check(level);
    var beds = bedsOf(rows);
    var rule = slot.rules[0] || '';
    var bedRules = slot.bedRules || null;
    var program = res.ok ? parProgram(level, res.route, beds, tb, rule, bedRules) : [];
    var par = program.length;
    level.cap = {blocks: par + spec.slack, steps: spec.maxSteps};
    var decisions = beds.filter(function(b) { return b.key !== '*'; }).length;
    return {
      id: slot.id,
      index: index,
      grade: g,
      name: slot.name,
      task: slot.task,
      introduces: slot.introduces,
      variant: variantIndex % slot.variants.length,
      mirror: m.id,
      rows: rows,
      dir: dir,
      level: level,
      beds: beds,
      gardens: slot.gardens.map(function(x) { return x.slice(); }),
      rules: slot.rules.slice(),
      rule: rule,
      bedRules: bedRules,
      decisions: decisions,
      toolbox: tb,
      par: par,
      cap: par + spec.slack,
      slack: spec.slack,
      steps: res.steps,
      turns: res.turns,
      route: res.route,
      program: program,
      solvable: res.ok
    };
  }

  function gardens(grade, seed) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var rand = rng((Number(seed) || 1) ^ 0x6A4D);
    return GARDENS[g].map(function(slot, i) {
      return buildGarden(g, slot, i, Math.floor(rand() * 64), Math.floor(rand() * 64));
    });
  }

  function overtimeGarden(grade, seed) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var rand = rng((Number(seed) || 1) ^ 0x0F6);
    return buildGarden(g, OVERTIME_GARDENS[g], 3, 0, Math.floor(rand() * 4));
  }

  function allGardens(grade) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var out = [];
    GARDENS[g].forEach(function(slot, i) {
      slot.variants.forEach(function(v, vi) {
        out.push(buildGarden(g, slot, i, vi, 0));
      });
    });
    return out;
  }

  var FAIL_TEXT = {
    bump: 'Bump: a hedge is in the way. Check the block that ran.',
    soggy: 'Too much water: that bed was not dry.',
    bee: 'Never water a bee! Leave a bed with a bee on it.',
    unripe: 'No seeds to pick there yet.',
    nobed: 'There is no bed under the bot here.',
    thirsty: 'A dry protea was left thirsty.',
    seeds: 'Ripe seeds were left on a bed.',
    short: 'Not at the water tank yet.',
    steps: 'Too many steps.'
  };

  /**
   * Run a garden program in test garden gi. program blocks:
   * {op:'move', n} {op:'left'} {op:'right'} {op:'water'} {op:'pick'} {op:'if', rule}.
   * Returns {ok, reason, failAt (block index), trace, at, garden}.
   */
  function runGarden(puzzle, gi, program) {
    var level = puzzle.level;
    var DX = S().DX;
    var DY = S().DY;
    var states = bedStates(puzzle, gi);
    var done = {};
    var s = {x: level.start.x, y: level.start.y, d: level.start.dir};
    var trace = [];
    var fail = '';
    var failAt = -1;
    function bedHere() {
      var k = s.x + ',' + s.y;
      return Object.prototype.hasOwnProperty.call(states, k) ? k : '';
    }
    function act(kind, i) {
      var k = bedHere();
      if (!k) {
        fail = 'nobed';
        failAt = i;
        trace.push({x: s.x, y: s.y, dir: s.d, block: i, act: kind, fail: true});
        return;
      }
      var st = done[k] ? 'done' : states[k];
      if (kind === 'water') {
        if (st === 'dry') {
          done[k] = 'watered';
        } else {
          fail = st === 'bee' ? 'bee' : 'soggy';
        }
      } else if (kind === 'pick') {
        if (st === 'ripe') {
          done[k] = 'picked';
        } else {
          fail = 'unripe';
        }
      }
      if (fail) {
        failAt = i;
      }
      trace.push({x: s.x, y: s.y, dir: s.d, block: i, act: kind, bed: k, state: st, fail: !!fail});
    }
    for (var i = 0; i < (program || []).length && !fail; i++) {
      var b = program[i];
      if (trace.length > 200) {
        fail = 'steps';
        failAt = i;
        break;
      }
      if (b.op === 'move') {
        var n = Math.max(1, Number(b.n) || 1);
        for (var j = 0; j < n; j++) {
          var nx = s.x + DX[s.d];
          var ny = s.y + DY[s.d];
          if (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h || level.cells[ny * level.w + nx] !== S().OPEN) {
            fail = 'bump';
            failAt = i;
            trace.push({x: s.x, y: s.y, dir: s.d, block: i, bump: true});
            break;
          }
          s.x = nx;
          s.y = ny;
          trace.push({x: s.x, y: s.y, dir: s.d, block: i});
        }
      } else if (b.op === 'left' || b.op === 'right') {
        s.d = (s.d + (b.op === 'left' ? 3 : 1)) % 4;
        trace.push({x: s.x, y: s.y, dir: s.d, block: i});
      } else if (b.op === 'water' || b.op === 'pick') {
        act(b.op, i);
      } else if (b.op === 'if') {
        var rule = RULES[b.rule];
        var k = bedHere();
        var todo = rule && k ? rule.test(done[k] ? 'done' : states[k]) : '';
        trace.push({x: s.x, y: s.y, dir: s.d, block: i, decide: b.rule, bed: k, state: k ? (done[k] ? 'done' : states[k]) : '', took: todo || 'nothing'});
        if (!k) {
          fail = 'nobed';
          failAt = i;
        } else if (todo) {
          act(todo, i);
        }
      }
    }
    if (!fail) {
      var atGoal = s.x === level.goal.x && s.y === level.goal.y;
      var left = puzzle.beds.filter(function(bd) {
        var k2 = bd.x + ',' + bd.y;
        return !done[k2] && (states[k2] === 'dry' || states[k2] === 'ripe');
      });
      if (left.length) {
        fail = states[left[0].x + ',' + left[0].y] === 'ripe' ? 'seeds' : 'thirsty';
        failAt = -1;
      } else if (!atGoal) {
        fail = 'short';
      }
    }
    return {ok: !fail, reason: fail, text: fail ? FAIL_TEXT[fail] : '', failAt: failAt, trace: trace,
      at: {x: s.x, y: s.y, dir: s.d}, garden: gi, done: done};
  }

  /** One plan, every garden. {ok, results, first (first failing garden index)}. */
  function runAll(puzzle, program) {
    var results = puzzle.gardens.map(function(g, gi) {
      return runGarden(puzzle, gi, program);
    });
    var first = -1;
    for (var i = 0; i < results.length; i++) {
      if (!results[i].ok) {
        first = i;
        break;
      }
    }
    return {ok: first === -1, results: results, first: first};
  }

  /** "First wrong block": where the first failing garden stops, else the next block of the par plan. */
  function gardenHint(puzzle, program) {
    var all = runAll(puzzle, program);
    var want = puzzle.program;
    if (all.ok) {
      return {index: -1, want: null, garden: -1};
    }
    var r = all.results[all.first];
    var i = r.failAt;
    if (i < 0) {
      // Program ran out (short, or a bed left): first block that differs from par.
      i = 0;
      while (i < program.length && i < want.length && sameBlock(program[i], want[i])) {
        i++;
      }
    }
    return {index: i, want: want[Math.min(i, want.length - 1)] || null, garden: all.first};
  }

  function sameBlock(a, b) {
    if (!a || !b || a.op !== b.op) {
      return false;
    }
    if (a.op === 'move') {
      return (a.n || 1) === (b.n || 1);
    }
    if (a.op === 'if') {
      return a.rule === b.rule;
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
    if (b.op === 'left') {
      return 'turn left';
    }
    if (b.op === 'right') {
      return 'turn right';
    }
    if (b.op === 'water') {
      return 'water';
    }
    if (b.op === 'pick') {
      return 'pick seeds';
    }
    if (b.op === 'if') {
      return (RULES[b.rule] || {label: 'if'}).label;
    }
    return b.op;
  }

  /** Grade 6 "Peek at the code": blocks → read-only JavaScript. */
  function peekCode(program) {
    var out = [];
    (program || []).forEach(function(b) {
      if (b.op === 'move') {
        out.push('moveForward(' + (b.n > 1 ? b.n : '') + ');');
      } else if (b.op === 'left' || b.op === 'right') {
        out.push('turn' + (b.op === 'left' ? 'Left' : 'Right') + '();');
      } else if (b.op === 'water') {
        out.push('water();');
      } else if (b.op === 'pick') {
        out.push('pickSeeds();');
      } else if (b.op === 'if' && RULES[b.rule]) {
        RULES[b.rule].js.split('\n').forEach(function(line) { out.push(line); });
      }
    });
    return out;
  }

  function blocksUsed(program) {
    var used = {};
    (program || []).forEach(function(b) {
      used[b.op === 'move' && b.n > 1 ? 'moveN' : (b.op === 'if' ? 'if:' + b.rule : b.op)] = 1;
    });
    return Object.keys(used).sort();
  }

  /** Score drives status, never stars: the shorter plan scores more. */
  function gardenScore(par, blocks, runs) {
    var over = Math.max(0, blocks - par);
    return Math.max(40, 200 - over * 25 - Math.max(0, runs - 1) * 15);
  }

  /**
   * §4.12.3 for decisions: a plan with no `if` (every decision bed either
   * always watered/picked or always left) fails at least one garden.
   */
  function needsDecision(puzzle) {
    if (!puzzle.decisions) {
      return false;
    }
    var fixed = ['water', 'pick', ''];
    var ok = false;
    var unknown = puzzle.program.map(function(b, i) { return b.op === 'if' ? i : -1; }).filter(function(i) { return i >= 0; });
    function tryCombo(k, prog) {
      if (ok) {
        return;
      }
      if (k === unknown.length) {
        var p = prog.filter(Boolean);
        if (runAll(puzzle, p).ok) {
          ok = true;
        }
        return;
      }
      fixed.forEach(function(f) {
        var next = prog.slice();
        next[unknown[k]] = f ? {op: f} : null;
        tryCombo(k + 1, next);
      });
    }
    tryCombo(0, puzzle.program.slice());
    return !ok;
  }

  // ---------------------------------------------------------------------
  // Arcade explore: a sorting network, then a first rule.

  /** Four inputs, five comparators in three layers (CS Unplugged). */
  var NETWORK = [[0, 1], [2, 3], [0, 2], [1, 3], [1, 2]];
  var NETWORK_LAYERS = [[0, 1], [2, 3], [4]];

  function networkStep(values, k) {
    var c = NETWORK[k];
    var out = values.slice();
    if (out[c[0]] > out[c[1]]) {
      var t = out[c[0]];
      out[c[0]] = out[c[1]];
      out[c[1]] = t;
    }
    return out;
  }

  function runNetwork(values) {
    var v = values.slice();
    var swaps = 0;
    var steps = [];
    for (var k = 0; k < NETWORK.length; k++) {
      var next = networkStep(v, k);
      var swapped = next[NETWORK[k][0]] !== v[NETWORK[k][0]];
      swaps += swapped ? 1 : 0;
      steps.push({k: k, before: v, after: next, swapped: swapped});
      v = next;
    }
    return {out: v, swaps: swaps, steps: steps, layers: NETWORK_LAYERS.length};
  }

  /** Comparisons a one-by-one (selection) sort makes for n items. */
  function oneByOne(n) {
    return n * (n - 1) / 2;
  }

  function networkPackets(seed) {
    var rand = rng((Number(seed) || 1) ^ 0x50A7);
    var heights = shuffle(rand, [18, 34, 52, 75]);
    if (heights.join() === '18,34,52,75') {
      heights = [52, 18, 75, 34];
    }
    return heights;
  }

  /** Explore 2: one bed, two gardens, three rule cards. */
  var EXPLORE_RULE = {
    rows: ['#######', '#S.?.G#', '#######'], dir: 'E',
    gardens: [['dry'], ['wet']],
    cards: [{id: 'plain', label: 'water', program: 'water'}, {id: 'dry', label: 'if dry → water', rule: 'dry-water'},
      {id: 'wet', label: 'if wet → water', rule: 'wet-water'}],
    answer: 'dry'
  };

  function exploreRulePuzzle() {
    var e = EXPLORE_RULE;
    var level = S().fromRows(e.rows.map(function(r) { return r.replace('?', '*'); }), {id: 'explore-rule', moves: 'turtle', dir: e.dir, requireAll: true});
    return {id: 'explore-rule', level: level, beds: bedsOf(e.rows), gardens: e.gardens, rows: e.rows, rules: ['dry-water', 'wet-water'],
      program: [{op: 'move', n: 1}, {op: 'move', n: 1}, {op: 'if', rule: 'dry-water'}, {op: 'move', n: 1}, {op: 'move', n: 1}], decisions: 1};
  }

  function exploreRuleProgram(card) {
    var mid = card.rule ? {op: 'if', rule: card.rule} : {op: 'water'};
    return [{op: 'move', n: 1}, {op: 'move', n: 1}, mid, {op: 'move', n: 1}, {op: 'move', n: 1}];
  }

  // ---------------------------------------------------------------------
  // Signal Relays with jumps (Grade 7, §4.11 W6 "3 relays with JUMP/JUMPZ").
  // The W5 relay worker again, but this week the station runs the program
  // once: a JUMP back to a label is what makes it repeat (Human Resource
  // Machine rules). IN on an empty inbox ends the run cleanly.

  var JUMP_SLOT = {COPYTO: 1, COPYFROM: 1, ADD: 1, SUB: 1};
  var JUMP_TARGET = {JUMP: 1, JUMPZ: 1, JUMPN: 1};
  var JUMP_OPS = ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'ADD', 'SUB', 'JUMP', 'JUMPZ', 'JUMPN'];
  var JUMP_LABELS = ['top', 'skip', 'loop'];

  function intIn(rand, lo, hi) {
    return lo + Math.floor(rand() * (hi - lo + 1));
  }

  var JUMP_RELAYS = {
    zeros: {id: 'zeros', name: 'Filter zeros', introduces: 'jumpz', ops: ['IN', 'OUT', 'JUMP', 'JUMPZ'],
      task: 'Pass every packet on, but drop the zeros.',
      starter: 'top:\nIN\nOUT\nJUMP top',
      ref: 'top:\nIN\nJUMPZ top\nOUT\nJUMP top',
      make: function(rand, big) {
        var n = big ? 10 : 8;
        var out = [];
        for (var i = 0; i < n; i++) {
          out.push(rand() < 0.35 ? 0 : intIn(rand, 1, 9));
        }
        // At least two zeros and two packets that pass, never two zeros at the very start.
        out[1 + Math.floor(rand() * 3)] = 0;
        out[5 + Math.floor(rand() * 2)] = 0;
        out[0] = out[0] || intIn(rand, 1, 9);
        out[n - 1] = out[n - 1] || intIn(rand, 1, 9);
        return out;
      },
      fn: function(inbox) {
        return inbox.filter(function(v) { return v !== 0; });
      }},
    max: {id: 'max', name: 'Max of two', introduces: 'jumpn', ops: ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'SUB', 'JUMP', 'JUMPZ', 'JUMPN'],
      task: 'Packets come in pairs. Send out the bigger one of each pair.',
      starter: 'top:\n\nJUMP top',
      ref: 'top:\nIN\nCOPYTO 0\nIN\nCOPYTO 1\nSUB 0\nJUMPN skip\nCOPYFROM 1\nOUT\nJUMP top\nskip:\nCOPYFROM 0\nOUT\nJUMP top',
      make: function(rand, big) {
        var pairs = big ? 5 : 4;
        var out = [];
        for (var i = 0; i < pairs; i++) {
          var a = intIn(rand, 0, 9);
          var b = intIn(rand, 0, 9);
          // Pair 1: first is bigger. Pair 2: second is bigger. So both branches run.
          if (i === 0 && a <= b) {
            a = Math.min(9, b + 1 + Math.floor(rand() * 3));
            b = Math.max(0, a - 1 - Math.floor(rand() * 3));
          }
          if (i === 1 && b <= a) {
            b = Math.min(9, a + 1 + Math.floor(rand() * 3));
            a = Math.max(0, b - 1 - Math.floor(rand() * 3));
          }
          out.push(a, b);
        }
        return out;
      },
      fn: function(inbox) {
        var out = [];
        for (var i = 0; i + 1 < inbox.length; i += 2) {
          out.push(Math.max(inbox[i], inbox[i + 1]));
        }
        return out;
      }},
    countdown: {id: 'countdown', name: 'Countdown', introduces: 'loop-back', ops: ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'SUB', 'JUMP', 'JUMPZ'],
      pads: [null, null, 1],
      task: 'For each packet, count down to 0: a 3 sends out 3, 2, 1, 0. Pad 2 always holds a 1.',
      starter: 'top:\nIN\n\nJUMP top',
      ref: 'top:\nIN\nloop:\nCOPYTO 0\nOUT\nCOPYFROM 0\nJUMPZ top\nSUB 2\nJUMP loop',
      make: function(rand, big) {
        var out = [];
        for (var i = 0; i < (big ? 4 : 3); i++) {
          out.push(intIn(rand, 1, 3));
        }
        return out;
      },
      fn: function(inbox) {
        var out = [];
        inbox.forEach(function(v) {
          for (var k = v; k >= 0; k--) {
            out.push(k);
          }
        });
        return out;
      }},
    // Tier 4 overtime: a running total (ADD) and a stop sign (JUMPZ) at once.
    sumzero: {id: 'sumzero', name: 'Add until zero', introduces: 'jumpz+add', ops: ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'ADD', 'JUMP', 'JUMPZ'],
      task: 'Add up each run of packets until a 0 arrives, then send out the total.',
      starter: 'top:\n\nJUMP top',
      ref: 'top:\nIN\nCOPYTO 0\nloop:\nIN\nJUMPZ skip\nADD 0\nCOPYTO 0\nJUMP loop\nskip:\nCOPYFROM 0\nOUT\nJUMP top',
      make: function(rand, big) {
        var out = [];
        for (var g = 0; g < (big ? 4 : 3); g++) {
          var len = intIn(rand, 1, 3);
          for (var k = 0; k < len; k++) {
            out.push(intIn(rand, 1, 9));
          }
          out.push(0);
        }
        return out;
      },
      fn: function(inbox) {
        var out = [];
        var sum = 0;
        inbox.forEach(function(v) {
          if (v === 0) {
            out.push(sum);
            sum = 0;
          } else {
            sum += v;
          }
        });
        return out;
      }}
  };

  /** §4.11 W6 Gr 7: three relays (filter zeros → max of two → countdown), slack +2. */
  var JUMP_GRADES = {7: {puzzles: ['zeros', 'max', 'countdown'], slack: 2, overtime: 'sumzero'}};

  /**
   * "top:" labels and "JUMPZ top" lines → {program: [{op, slot, label, line}],
   * labels: {name: index}, errors: [{line, text}]}. ops limits the toolbox.
   */
  function parseJump(text, ops) {
    var allowed = ops || JUMP_OPS;
    var program = [];
    var labels = {};
    var errors = [];
    var targets = [];
    String(text || '').split('\n').forEach(function(raw, i) {
      var line = raw.replace(/\/\/.*$/, '').trim();
      if (!line) {
        return;
      }
      var lab = /^([A-Za-z_][A-Za-z0-9_]*)\s*:$/.exec(line);
      if (lab) {
        var name = lab[1].toLowerCase();
        if (labels[name] !== undefined) {
          errors.push({line: i, text: 'The label "' + name + ':" is used twice.'});
          return;
        }
        labels[name] = program.length;
        return;
      }
      var parts = line.split(/\s+/);
      var op = parts[0].toUpperCase();
      if (JUMP_OPS.indexOf(op) === -1) {
        errors.push({line: i, text: /:$/.test(line) ? 'A label is one word, then a colon, like top:' :
            '"' + parts[0] + '" is not a relay instruction.'});
        return;
      }
      if (allowed.indexOf(op) === -1) {
        errors.push({line: i, text: op + ' is not in this relay\'s toolbox.'});
        return;
      }
      var ins = {op: op, line: i};
      if (JUMP_SLOT[op]) {
        var slot = Number(parts[1]);
        if (parts.length !== 2 || !(slot >= 0 && slot < 3) || String(slot) !== parts[1]) {
          errors.push({line: i, text: op + ' needs a floor pad: 0, 1 or 2.'});
          return;
        }
        ins.slot = slot;
      } else if (JUMP_TARGET[op]) {
        if (parts.length !== 2) {
          errors.push({line: i, text: op + ' needs a label to jump to, like ' + op + ' top'});
          return;
        }
        ins.label = parts[1].toLowerCase();
        targets.push(ins);
      } else if (parts.length > 1) {
        errors.push({line: i, text: op + ' takes nothing after it.'});
        return;
      }
      program.push(ins);
    });
    targets.forEach(function(ins) {
      if (labels[ins.label] === undefined) {
        errors.push({line: ins.line, text: 'There is no label "' + ins.label + ':" to jump to.'});
      }
    });
    errors.sort(function(a, b) { return a.line - b.line; });
    return {program: program, labels: labels, errors: errors};
  }

  /**
   * Run a jump program once from the top. IN on an empty inbox (or the
   * last line) ends it. Returns {ok, outbox, steps, error, errorAt, trace}.
   */
  function runJump(parsed, inbox, pads0, opts) {
    var o = opts || {};
    var program = parsed.program;
    var labels = parsed.labels || {};
    var queue = (inbox || []).slice();
    var out = [];
    var pads = (pads0 || [null, null, null]).slice();
    var hand = null;
    var steps = 0;
    var trace = [];
    var maxSteps = o.maxSteps || 3000;
    if (!program.length) {
      return {ok: false, outbox: out, steps: 0, error: 'The program is empty.', errorAt: -1, trace: trace};
    }
    if (!program.some(function(p) { return p.op === 'IN'; })) {
      return {ok: false, outbox: out, steps: 0, error: 'Nothing takes a packet IN.', errorAt: 0, trace: trace};
    }
    var pc = 0;
    while (pc < program.length) {
      var ins = program[pc];
      if (ins.op === 'IN' && !queue.length) {
        break;
      }
      steps++;
      if (steps > maxSteps) {
        return {ok: false, outbox: out, steps: steps, error: 'Too many steps. Does a JUMP loop forever?', errorAt: pc, trace: trace};
      }
      var err = '';
      var next = pc + 1;
      if (ins.op === 'IN') {
        hand = queue.shift();
      } else if (ins.op === 'OUT') {
        if (hand === null) {
          err = 'OUT with empty hands.';
        } else {
          out.push(hand);
          hand = null;
        }
      } else if (ins.op === 'COPYTO') {
        if (hand === null) {
          err = 'COPYTO with empty hands.';
        } else {
          pads[ins.slot] = hand;
        }
      } else if (ins.op === 'COPYFROM') {
        if (pads[ins.slot] === null) {
          err = 'Pad ' + ins.slot + ' is empty.';
        } else {
          hand = pads[ins.slot];
        }
      } else if (ins.op === 'ADD' || ins.op === 'SUB') {
        if (hand === null) {
          err = ins.op + ' with empty hands.';
        } else if (pads[ins.slot] === null) {
          err = 'Pad ' + ins.slot + ' is empty.';
        } else {
          hand = ins.op === 'ADD' ? hand + pads[ins.slot] : hand - pads[ins.slot];
        }
      } else if (ins.op === 'JUMP') {
        next = labels[ins.label];
      } else if (ins.op === 'JUMPZ' || ins.op === 'JUMPN') {
        if (hand === null) {
          err = ins.op + ' looks at your hands, and they are empty.';
        } else if (ins.op === 'JUMPZ' ? hand === 0 : hand < 0) {
          next = labels[ins.label];
        }
      }
      trace.push({pc: pc, line: ins.line, op: ins.op, slot: ins.slot, label: ins.label, jumped: next !== pc + 1, hand: hand,
        pads: pads.slice(), inbox: queue.length, outbox: out.slice(), error: err});
      if (err) {
        return {ok: false, outbox: out, steps: steps, error: err, errorAt: pc, trace: trace};
      }
      pc = next === undefined ? program.length : next;
    }
    return {ok: true, outbox: out, steps: steps, error: '', errorAt: -1, trace: trace};
  }

  function jumpFor(grade, id, seed, index) {
    var spec = JUMP_GRADES[7];
    var p = JUMP_RELAYS[id];
    var ref = parseJump(p.ref, p.ops);
    var inbox = p.make(rng((Number(seed) || 1) ^ 0x1A7), false);
    var run = runJump(ref, inbox, p.pads);
    return {
      id: p.id,
      index: index,
      grade: 7,
      name: p.name,
      task: p.task,
      introduces: p.introduces,
      ops: p.ops.slice(),
      pads: (p.pads || [null, null, null]).slice(),
      starter: p.starter,
      inbox: inbox,
      expected: p.fn(inbox),
      sizePar: ref.program.length,
      speedPar: run.steps,
      cap: ref.program.length + spec.slack,
      slack: spec.slack,
      ref: p.ref
    };
  }

  /** The three required Grade 7 jump relays for a seed. */
  function jumpRelays(grade, seed) {
    void grade;
    return JUMP_GRADES[7].puzzles.map(function(id, i) {
      return jumpFor(7, id, (Number(seed) || 1) + i * 131, i);
    });
  }

  function overtimeJump(grade, seed) {
    void grade;
    return jumpFor(7, JUMP_GRADES[7].overtime, (Number(seed) || 1) + 977, 3);
  }

  /** A fresh inbox for a relay (the hidden check and the level tests). */
  function jumpInbox(id, seed) {
    return JUMP_RELAYS[id].make(rng(Number(seed) || 1), true);
  }

  /** Did the program solve the shown inbox and a hidden one, inside the cap? */
  function jumpCheck(puzzle, text, seed) {
    var parsed = typeof text === 'string' ? parseJump(text, puzzle.ops) : text;
    var res = {ok: false, size: parsed.program.length, steps: 0, outbox: [], want: puzzle.expected, error: '', errorAt: -1,
      trace: [], firstWrong: -1};
    if (parsed.errors && parsed.errors.length) {
      res.error = 'Line ' + (parsed.errors[0].line + 1) + ': ' + parsed.errors[0].text;
      return res;
    }
    if (parsed.program.length > puzzle.cap) {
      res.error = 'Size ' + parsed.program.length + ' is over the cap of ' + puzzle.cap + '.';
      return res;
    }
    var shown = runJump(parsed, puzzle.inbox, puzzle.pads);
    res.steps = shown.steps;
    res.outbox = shown.outbox;
    res.trace = shown.trace;
    res.errorAt = shown.errorAt;
    if (!shown.ok) {
      res.error = shown.error;
      return res;
    }
    var want = puzzle.expected;
    for (var i = 0; i < Math.max(want.length, shown.outbox.length); i++) {
      if (shown.outbox[i] !== want[i]) {
        res.firstWrong = i;
        res.error = shown.outbox[i] === undefined ? 'The outbox is short: ' + want.length + ' packets wanted.' :
            (want[i] === undefined ? 'The outbox has extra packets: only ' + want.length + ' wanted.' :
            'Outbox packet ' + (i + 1) + ' is ' + shown.outbox[i] + ', not ' + want[i] + '.');
        return res;
      }
    }
    var hidden = jumpInbox(puzzle.id, (Number(seed) || 7) ^ 0x51DE);
    var hiddenRun = runJump(parsed, hidden, puzzle.pads);
    if (!hiddenRun.ok || hiddenRun.outbox.join(',') !== JUMP_RELAYS[puzzle.id].fn(hidden).join(',')) {
      res.error = 'It worked on these packets but not on a fresh inbox. Let the jumps decide, not the numbers.';
      res.hiddenFail = true;
      return res;
    }
    res.ok = true;
    return res;
  }

  /** "Highlight the first wrong line": the first instruction that leaves the reference. */
  function jumpHint(puzzle, text) {
    var parsed = typeof text === 'string' ? parseJump(text, puzzle.ops) : text;
    var ref = parseJump(puzzle.ref, puzzle.ops).program;
    var mine = parsed.program;
    var same = function(a, b) {
      return a.op === b.op && (!JUMP_SLOT[a.op] || a.slot === b.slot);
    };
    for (var i = 0; i < mine.length; i++) {
      if (!ref[i] || !same(ref[i], mine[i])) {
        return {index: i, line: mine[i].line, want: ref[i] ? ref[i].op + (JUMP_SLOT[ref[i].op] ? ' ' + ref[i].slot : '') : 'remove it'};
      }
    }
    if (mine.length < ref.length) {
      var w = ref[mine.length];
      return {index: mine.length, line: -1, want: w.op + (JUMP_SLOT[w.op] ? ' ' + w.slot : (JUMP_TARGET[w.op] ? ' ' + w.label : ''))};
    }
    return {index: -1, line: -1, want: ''};
  }

  function jumpScore(puzzle, size, steps) {
    var s = 200;
    s += size <= puzzle.sizePar ? 60 : -20 * (size - puzzle.sizePar);
    s += steps <= puzzle.speedPar ? 40 : -Math.min(60, steps - puzzle.speedPar);
    return Math.max(60, s);
  }

  // ---------------------------------------------------------------------
  // Seed Bank (Grades 8–9): a typed table and a query engine.

  var FIELDS = [
    {id: 'id', label: 'id', type: 'AutoNumber', key: true, note: 'Primary key: never repeats'},
    {id: 'species', label: 'species', type: 'Text'},
    {id: 'colour', label: 'colour', type: 'Text'},
    {id: 'height_cm', label: 'height_cm', type: 'Number'},
    {id: 'water', label: 'water', type: 'Text'},
    {id: 'region', label: 'region', type: 'Text'},
    {id: 'in_stock', label: 'in_stock', type: 'Yes/No'},
    {id: 'collected', label: 'collected', type: 'Date'}
  ];

  var SPECIES = [
    {name: 'King Protea', colours: ['pink', 'red', 'white'], h: [60, 150], water: 'low'},
    {name: 'Pincushion', colours: ['orange', 'yellow', 'red'], h: [40, 120], water: 'low'},
    {name: 'Erica', colours: ['pink', 'red', 'white', 'purple'], h: [20, 90], water: 'medium'},
    {name: 'Restio', colours: ['green', 'yellow'], h: [50, 180], water: 'medium'},
    {name: 'Buchu', colours: ['white', 'purple'], h: [30, 100], water: 'low'},
    {name: 'Sugarbush', colours: ['pink', 'white', 'red'], h: [80, 200], water: 'low'},
    {name: 'Red Disa', colours: ['red', 'orange'], h: [20, 60], water: 'high'},
    {name: 'Watsonia', colours: ['pink', 'orange', 'purple'], h: [50, 160], water: 'medium'},
    {name: 'Pelargonium', colours: ['pink', 'red', 'purple'], h: [15, 70], water: 'low'},
    {name: 'Gazania', colours: ['yellow', 'orange'], h: [10, 30], water: 'low'},
    {name: 'Vygie', colours: ['pink', 'purple', 'yellow'], h: [5, 25], water: 'low'},
    {name: 'Agapanthus', colours: ['purple', 'white'], h: [40, 120], water: 'high'}
  ];

  var REGIONS = ['Cederberg', 'Overberg', 'Peninsula', 'Boland', 'Garden Route', 'Karoo edge'];
  var COLOURS = ['pink', 'red', 'white', 'orange', 'yellow', 'purple', 'green'];
  var WATER = ['low', 'medium', 'high'];

  function pad2(v) {
    return (v < 10 ? '0' : '') + v;
  }

  /** n generated records for a seed. Every field is typed (§6 W6). */
  function records(seed, n) {
    var rand = rng((Number(seed) || 1) ^ 0x5EED);
    var out = [];
    var count = n || 84;
    for (var i = 0; i < count; i++) {
      var sp = SPECIES[i < SPECIES.length ? i : Math.floor(rand() * SPECIES.length)];
      var lo = sp.h[0];
      var hi = sp.h[1];
      var year = rand() < 0.55 ? 2026 : 2025;
      var month = 1 + Math.floor(rand() * 12);
      var day = 1 + Math.floor(rand() * 28);
      out.push({
        id: i + 1,
        species: sp.name,
        colour: pick(rand, sp.colours),
        height_cm: lo + Math.floor(rand() * (hi - lo + 1)),
        water: rand() < 0.75 ? sp.water : pick(rand, WATER),
        region: pick(rand, REGIONS),
        in_stock: rand() < 0.62,
        collected: year + '-' + pad2(month) + '-' + pad2(day)
      });
    }
    return out;
  }

  function fieldOf(id) {
    return FIELDS.filter(function(f) { return f.id === id; })[0] || null;
  }

  var OPS = {
    'Text': ['=', '<>', 'contains', 'one of'],
    'Number': ['=', '<', '>', '<=', '>=', 'between'],
    'Yes/No': ['='],
    'Date': ['=', '<', '>', '>=', '<=', 'between'],
    'AutoNumber': ['=', '<', '>']
  };

  /** Ops a grade may use (Gr 9 adds one of, between and contains). */
  function opsFor(grade, type) {
    var g = clampGrade(grade);
    return (OPS[type] || ['=']).filter(function(op) {
      return g >= 9 || (op !== 'one of' && op !== 'between' && op !== 'contains');
    });
  }

  function trim(v) {
    return String(v == null ? '' : v).replace(/^\s+|\s+$/g, '');
  }

  /**
   * The two ends of a range: "20 and 60", "20 to 60", "20, 60", and for a
   * Number field "20-60". A Date keeps its dashes: "2025-03-01 and 2025-06-30".
   */
  function splitRange(field, text) {
    var parts = String(text).split(/\s+(?:to|and)\s+|\s*,\s*/i).filter(Boolean);
    if (parts.length === 1 && field && field.type !== 'Date') {
      parts = parts[0].split(/\s*-\s*/).filter(Boolean);
    }
    return parts;
  }

  /**
   * Turn a typed value into the field's type, or explain in plain words
   * why it can't be compared (a Number field and the word "tall", etc.).
   * Returns {ok, value, why}.
   */
  function coerce(field, op, raw) {
    var f = typeof field === 'string' ? fieldOf(field) : field;
    var text = trim(raw);
    if (!f) {
      return {ok: false, why: 'Pick a field first.'};
    }
    if (op === 'one of' || op === 'between') {
      var parts = op === 'between' ? splitRange(f, text) : text.split(/\s*(?:,|\bor\b)\s*/i).filter(Boolean);
      if (op === 'between' && parts.length !== 2) {
        return {ok: false, why: 'between needs two values, like 20 and 60.'};
      }
      if (op === 'one of' && parts.length < 2) {
        return {ok: false, why: 'one of needs a list, like pink, red.'};
      }
      var vals = [];
      for (var i = 0; i < parts.length; i++) {
        var c = coerce(f, '=', parts[i]);
        if (!c.ok) {
          return c;
        }
        vals.push(c.value);
      }
      return {ok: true, value: vals};
    }
    if (!text) {
      return {ok: false, why: 'Type a value for ' + f.label + '.'};
    }
    if (f.type === 'Number' || f.type === 'AutoNumber') {
      if (!/^-?\d+(\.\d+)?$/.test(text)) {
        return {ok: false, why: f.label + ' is a Number field. Compare it with a number, not "' + text + '".'};
      }
      return {ok: true, value: Number(text)};
    }
    if (f.type === 'Yes/No') {
      if (/^(yes|true|y)$/i.test(text)) {
        return {ok: true, value: true};
      }
      if (/^(no|false|n)$/i.test(text)) {
        return {ok: true, value: false};
      }
      return {ok: false, why: f.label + ' is a Yes/No field. The value must be Yes or No.'};
    }
    if (f.type === 'Date') {
      if (/^\d{4}$/.test(text)) {
        return {ok: true, value: text + '-01-01'};
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        return {ok: false, why: f.label + ' is a Date field. Write dates like 2026-03-01.'};
      }
      return {ok: true, value: text};
    }
    if (/^-?\d+(\.\d+)?$/.test(text) && f.type === 'Text') {
      return {ok: false, why: f.label + ' is a Text field. "' + text + '" is a number: did you mean height_cm?'};
    }
    return {ok: true, value: text.toLowerCase()};
  }

  /** Check one condition's op against its field type. '' when fine. */
  function opProblem(field, op) {
    var f = typeof field === 'string' ? fieldOf(field) : field;
    if (!f) {
      return 'Pick a field first.';
    }
    if ((OPS[f.type] || []).indexOf(op) !== -1) {
      return '';
    }
    if (f.type === 'Text' && (op === '<' || op === '>' || op === '<=' || op === '>=')) {
      return f.label + ' is Text. Text is matched, not measured: use = or contains.';
    }
    if (f.type === 'Yes/No') {
      return f.label + ' is Yes/No: only = Yes or = No.';
    }
    return op + ' does not work on a ' + f.type + ' field.';
  }

  function testCond(rec, c) {
    var v = rec[c.field];
    var w = c.value;
    if (typeof v === 'string' && c.field !== 'collected') {
      v = v.toLowerCase();
    }
    switch (c.op) {
      case '=': return v === w;
      case '<>': return v !== w;
      case '<': return v < w;
      case '>': return v > w;
      case '<=': return v <= w;
      case '>=': return v >= w;
      case 'contains': return String(v).indexOf(String(w)) !== -1;
      case 'one of': return w.indexOf(v) !== -1;
      case 'between': return v >= Math.min(w[0], w[1]) && v <= Math.max(w[0], w[1]) ||
          (typeof w[0] === 'string' && v >= w[0] && v <= w[1]);
    }
    return false;
  }

  /**
   * Run a query. q: {where: [{field, op, value (typed text)}], join: 'AND'|'OR',
   * sort: {field, dir: 'asc'|'desc'} | null, count: bool}.
   * Returns {ok, rows, count, errors: [{index, why}]}.
   */
  function runQuery(recs, q) {
    var errors = [];
    var conds = [];
    (q.where || []).forEach(function(c, i) {
      if (!c || !c.field) {
        return;
      }
      var p = opProblem(c.field, c.op);
      if (p) {
        errors.push({index: i, why: p});
        return;
      }
      var v = coerce(c.field, c.op, c.value);
      if (!v.ok) {
        errors.push({index: i, why: v.why});
        return;
      }
      conds.push({field: c.field, op: c.op, value: v.value});
    });
    if (errors.length) {
      return {ok: false, rows: [], count: 0, errors: errors};
    }
    var or = q.join === 'OR';
    var rows = recs.filter(function(r) {
      if (!conds.length) {
        return true;
      }
      return or ? conds.some(function(c) { return testCond(r, c); }) : conds.every(function(c) { return testCond(r, c); });
    });
    if (q.sort && q.sort.field) {
      var f = q.sort.field;
      var sign = q.sort.dir === 'desc' ? -1 : 1;
      rows = rows.slice().sort(function(a, b) {
        if (a[f] < b[f]) {
          return -sign;
        }
        if (a[f] > b[f]) {
          return sign;
        }
        return a.id - b.id;
      });
    }
    return {ok: true, rows: rows, count: rows.length, errors: []};
  }

  /** Distinct values of a field, for the value suggestions. */
  function distinct(recs, field) {
    var seen = {};
    var out = [];
    recs.forEach(function(r) {
      var v = r[field];
      var k = String(v);
      if (!seen[k]) {
        seen[k] = 1;
        out.push(v);
      }
    });
    return out.sort();
  }

  /**
   * §4.11 W6 Rules in code / §6 W6: Gr 8 one or two criteria (AND) and a
   * sort; Gr 9 adds OR, ranges (between, dates), contains and counting.
   * Each required request adds one new thing; overtime combines two.
   */
  var QUERY_GRADES = {
    8: {records: 84, maxConds: 2, join: false, count: false, cat: true,
      requests: ['and-text', 'and-stock', 'and-sort'], overtime: 'and-date-sort'},
    9: {records: 120, maxConds: 3, join: true, count: true, cat: true,
      requests: ['or-fields', 'between-date', 'count-contains'], overtime: 'or-range'}
  };

  /** What each request adds (shown on the card and checked by test_planner.js). */
  var REQUEST_NEW = {
    'and-text': 'two criteria with AND', 'and-stock': 'a Yes/No field and a Number', 'and-sort': 'a sort',
    'and-date-sort': 'a Date field and a sort', 'or-fields': 'OR', 'between-date': 'a range (between) and a Date',
    'count-contains': 'contains and Count', 'or-range': 'one of, a range and a sort'
  };

  function countWhere(recs, fn) {
    return recs.filter(fn).length;
  }

  /** Pick a value whose result count falls in [lo, hi]; fall back to the closest. */
  function pickValue(rand, recs, candidates, make, lo, hi) {
    var list = shuffle(rand, candidates);
    var best = null;
    var bestGap = 1e9;
    for (var i = 0; i < list.length; i++) {
      var n = runQuery(recs, make(list[i])).count;
      if (n >= lo && n <= hi) {
        return list[i];
      }
      var gap = n < lo ? lo - n : n - hi;
      if (gap < bestGap) {
        bestGap = gap;
        best = list[i];
      }
    }
    return best;
  }

  function cap1(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /** Build one customer request card: {id, text, query (one right answer), par (edits), sorted, count}. */
  function buildRequest(kind, recs, rand) {
    var q;
    var text;
    if (kind === 'and-text') {
      var pair = pickValue(rand, recs, (function() {
        var o = [];
        COLOURS.forEach(function(cc) { WATER.forEach(function(ww) { o.push([cc, ww]); }); });
        return o;
      })(), function(v) { return {where: [{field: 'colour', op: '=', value: v[0]}, {field: 'water', op: '=', value: v[1]}]}; }, 2, 8);
      q = {where: [{field: 'colour', op: '=', value: pair[0]}, {field: 'water', op: '=', value: pair[1]}]};
      text = cap1(pair[0]) + ' seeds that need ' + pair[1] + ' water.';
    } else if (kind === 'and-stock') {
      var hs = pickValue(rand, recs, [30, 40, 50, 60], function(v) {
        return {where: [{field: 'in_stock', op: '=', value: 'Yes'}, {field: 'height_cm', op: '<', value: String(v)}]};
      }, 4, 12);
      q = {where: [{field: 'in_stock', op: '=', value: 'Yes'}, {field: 'height_cm', op: '<', value: String(hs)}]};
      text = 'In stock and under ' + hs + ' cm.';
    } else if (kind === 'and-sort') {
      var rp = pickValue(rand, recs, (function() {
        var o = [];
        REGIONS.forEach(function(r) { [80, 100, 120].forEach(function(n) { o.push([r, n]); }); });
        return o;
      })(), function(v) { return {where: [{field: 'region', op: '=', value: v[0]}, {field: 'height_cm', op: '>', value: String(v[1])}]}; }, 3, 9);
      q = {where: [{field: 'region', op: '=', value: rp[0]}, {field: 'height_cm', op: '>', value: String(rp[1])}],
        sort: {field: 'height_cm', dir: 'desc'}};
      text = rp[0] + ' seeds over ' + rp[1] + ' cm, tallest first.';
    } else if (kind === 'and-date-sort') {
      var wd = pickValue(rand, recs, WATER, function(v) {
        return {where: [{field: 'water', op: '=', value: v}, {field: 'collected', op: '<', value: '2026-01-01'}]};
      }, 3, 10);
      q = {where: [{field: 'water', op: '=', value: wd}, {field: 'collected', op: '<', value: '2026-01-01'}],
        sort: {field: 'collected', dir: 'asc'}};
      text = cap1(wd) + '-water seeds collected before 2026, oldest first.';
    } else if (kind === 'or-fields') {
      // OR across two different fields: no single "one of" can say this.
      var orp = pickValue(rand, recs, (function() {
        var o = [];
        REGIONS.forEach(function(r) { o.push([r, 'high']); });
        return o;
      })(), function(v) { return {where: [{field: 'region', op: '=', value: v[0]}, {field: 'water', op: '=', value: v[1]}], join: 'OR'}; }, 12, 45);
      q = {where: [{field: 'region', op: '=', value: orp[0]}, {field: 'water', op: '=', value: 'high'}], join: 'OR'};
      text = 'Anything from ' + orp[0] + ', or any seed that needs high water.';
    } else if (kind === 'between-date') {
      var rr = pickValue(rand, recs, [[20, 50], [30, 60], [40, 80], [50, 90]], function(v) {
        return {where: [{field: 'height_cm', op: 'between', value: v[0] + ' and ' + v[1]}, {field: 'collected', op: '>=', value: '2026-01-01'}]};
      }, 4, 12);
      q = {where: [{field: 'height_cm', op: 'between', value: rr[0] + ' and ' + rr[1]}, {field: 'collected', op: '>=', value: '2026-01-01'}],
        sort: {field: 'height_cm', dir: 'asc'}};
      text = 'Between ' + rr[0] + ' and ' + rr[1] + ' cm, collected in 2026, shortest first.';
    } else if (kind === 'count-contains') {
      // "…berg" regions (Cederberg, Overberg): contains, then Count.
      q = {where: [{field: 'region', op: 'contains', value: 'berg'}, {field: 'in_stock', op: '=', value: 'Yes'}], count: true};
      text = 'How many in-stock seeds come from a region with "berg" in its name?';
    } else {
      // The plan's own card (§4 W6): pink or red, under 60 cm, low water, tallest first.
      var cp = pickValue(rand, recs, [['pink', 'red'], ['red', 'orange'], ['white', 'purple'], ['pink', 'purple'], ['yellow', 'orange']], function(v) {
        return {where: [{field: 'colour', op: 'one of', value: v.join(', ')}, {field: 'height_cm', op: '<', value: '60'}, {field: 'water', op: '=', value: 'low'}]};
      }, 3, 12);
      q = {where: [{field: 'colour', op: 'one of', value: cp.join(', ')}, {field: 'height_cm', op: '<', value: '60'}, {field: 'water', op: '=', value: 'low'}],
        sort: {field: 'height_cm', dir: 'desc'}};
      text = cap1(cp[0]) + ' or ' + cp[1] + ', under 60 cm, low water, tallest first.';
      kind = 'or-range';
    }
    q.join = q.join || 'AND';
    var res = runQuery(recs, q);
    // Edit par: each condition is field + op + value, the OR switch one, a sort two, Count one.
    var par = q.where.length * 3 + (q.join === 'OR' ? 1 : 0) + (q.sort ? 2 : 0) + (q.count ? 1 : 0);
    return {id: kind, kind: kind, text: text, query: q, sorted: !!q.sort, count: !!q.count, adds: REQUEST_NEW[kind],
      answer: res.rows.map(function(r) { return r.id; }), answerCount: res.count, par: par,
      fields: q.where.map(function(c) { return c.field; })};
  }

  function seedBank(grade, seed) {
    var g = Math.max(8, Math.min(9, Number(grade) || 8));
    var spec = QUERY_GRADES[g];
    var recs = records((Number(seed) || 1) ^ g, spec.records);
    var rand = rng((Number(seed) || 1) ^ 0x0DB);
    return {grade: g, spec: spec, records: recs, requests: spec.requests.map(function(kind, i) {
      var r = buildRequest(kind, recs, rand);
      r.index = i;
      return r;
    })};
  }

  function overtimeRequest(grade, recs, seed) {
    var g = Math.max(8, Math.min(9, Number(grade) || 8));
    return buildRequest(QUERY_GRADES[g].overtime, recs, rng((Number(seed) || 1) ^ 0x07E));
  }

  /**
   * Can this grade's query builder say the answer? Uses only the grade's
   * ops, its condition limit and its AND/OR and Count switches.
   */
  function canAnswer(grade, request) {
    var spec = QUERY_GRADES[Math.max(8, Math.min(9, Number(grade) || 8))];
    var q = request.query;
    if (q.where.length > spec.maxConds) {
      return 'needs ' + q.where.length + ' conditions, the builder has ' + spec.maxConds;
    }
    if (q.join === 'OR' && !spec.join) {
      return 'needs OR';
    }
    if (q.count && !spec.count) {
      return 'needs Count';
    }
    for (var i = 0; i < q.where.length; i++) {
      var c = q.where[i];
      if (opsFor(grade, fieldOf(c.field).type).indexOf(c.op) === -1) {
        return 'needs "' + c.op + '" on ' + c.field;
      }
    }
    return '';
  }

  /**
   * Send to customer. Same records (and the same order when the card asks
   * for a sort), or the right count for a "How many?" card.
   * Returns {ok, why, extra: [ids], missing: [ids]}.
   */
  function checkAnswer(request, recs, q) {
    var res = runQuery(recs, q);
    if (!res.ok) {
      return {ok: false, why: res.errors[0].why, extra: [], missing: [], type: true};
    }
    if (request.count) {
      if (!q.count) {
        return {ok: false, why: 'The customer asked "How many?". Turn on Count and send the number.', extra: [], missing: []};
      }
      return {ok: res.count === request.answerCount, why: res.count === request.answerCount ? '' :
          'You counted ' + res.count + '. Check every part of the request.', extra: [], missing: [], count: res.count};
    }
    var got = res.rows.map(function(r) { return r.id; });
    var want = request.answer;
    var extra = got.filter(function(id) { return want.indexOf(id) === -1; });
    var missing = want.filter(function(id) { return got.indexOf(id) === -1; });
    if (extra.length || missing.length) {
      var why = extra.length ? 'Record #' + extra[0] + ' should not be there.' : 'Record #' + missing[0] + ' is missing.';
      return {ok: false, why: why, extra: extra, missing: missing};
    }
    if (request.sorted && got.join(',') !== want.join(',')) {
      return {ok: false, why: 'The right records, but in the wrong order. ' + (request.query.sort.dir === 'desc' ? 'Tallest first.' : 'Shortest first.'),
        extra: [], missing: [], order: true};
    }
    return {ok: true, why: '', extra: [], missing: []};
  }

  function queryScore(par, edits, sends) {
    return Math.max(60, 220 - Math.max(0, edits - par) * 12 - Math.max(0, sends - 1) * 30);
  }

  /** The field-design round (Gr 8–9): data types and the primary key. */
  function designSpec(grade, recs) {
    var g = Math.max(8, Math.min(9, Number(grade) || 8));
    var kingCount = countWhere(recs, function(r) { return r.species === 'King Protea'; });
    var cards = [
      {id: 'germ', kind: 'type', field: 'germination_days', example: '21', answer: 'Number',
        why: 'Days are counted and compared (21 < 30), so germination_days is a Number.'},
      {id: 'photo', kind: 'type', field: 'has_photo', example: 'Yes', answer: 'Yes/No',
        why: 'Only two answers: Yes or No.'},
      {id: 'key', kind: 'key', field: 'primary key', choices: ['id', 'species', 'colour'], answer: 'id',
        why: 'A primary key never repeats. King Protea appears ' + kingCount + ' times; every id is different.'}
    ];
    if (g >= 9) {
      cards.splice(2, 0, {id: 'sown', kind: 'type', field: 'sown_on', example: '2026-03-14', answer: 'Date',
        why: 'A Date field can be sorted and compared by day.'});
      cards.push({id: 'aggregate', kind: 'count', field: 'records in stock', answer: countWhere(recs, function(r) { return r.in_stock; }),
        choices: null, why: 'Count the records where in_stock = Yes.'});
    }
    return {grade: g, cards: cards, types: ['Text', 'Number', 'Yes/No', 'Date']};
  }

  function designCheck(card, answer) {
    if (card.kind === 'count') {
      var n = Number(answer);
      return {ok: n === card.answer, why: n === card.answer ? '' : card.why + ' Try a query with Count on.'};
    }
    return {ok: String(answer) === String(card.answer), why: String(answer) === String(card.answer) ? '' : card.why};
  }

  // Studio explore: linear search, then binary search (Higher/Lower) on the Seed Bank.
  function searchShelf(seed) {
    var rand = rng((Number(seed) || 1) ^ 0xB1A);
    var recs = records(seed, 16);
    var target = pick(rand, recs.slice(4));
    var sorted = records(seed ^ 0x77, 32).map(function(r, i) {
      return {id: r.id, species: r.species, height_cm: 6 + i * 6 + Math.floor(rand() * 4)};
    });
    var find = sorted[3 + Math.floor(rand() * 26)];
    return {linear: shuffle(rand, recs), target: target.species, targetId: target.id, sorted: sorted, find: find.height_cm,
      worstBinary: Math.ceil(Math.log(sorted.length + 1) / Math.LN2)};
  }

  /** Binary search narrowing: guessing index i in [lo, hi] for the target index t. */
  function narrow(lo, hi, i, t) {
    if (i === t) {
      return {lo: i, hi: i, found: true, hint: 'found'};
    }
    return i < t ? {lo: i + 1, hi: hi, found: false, hint: 'taller'} : {lo: lo, hi: i - 1, found: false, hint: 'shorter'};
  }

  // ---------------------------------------------------------------------
  // Game rules (§3.4 W6) and the mini-simulation.

  var WIN = [
    {id: 'collect-all', label: 'Collect all', note: 'Pick up every collectible.'},
    {id: 'survive', label: 'Survive the timer', note: 'Last until the clock runs out.'},
    {id: 'reach-goal', label: 'Reach the goal', note: 'Get to the goal tile.'}
  ];
  var ENEMY = [
    {id: 'patrol', label: 'Patrol', note: 'Walks back and forth on its row.'},
    {id: 'chase', label: 'Chase', note: 'Steps toward the hero every other tick.'},
    {id: 'bounce', label: 'Bounce', note: 'Flies diagonally, bouncing off walls.'}
  ];
  var POWER = [
    {id: 'sidekick-freeze-3s', label: 'Freeze', note: 'The first pickup freezes the rival for 3 seconds.'},
    {id: 'star-double-5s', label: 'Double', note: 'The first pickup doubles points for 5 seconds.'},
    {id: 'shield-1', label: 'Shield', note: 'The first hit is blocked.'}
  ];
  var POINTS = [5, 10, 25, 50];
  var TICKS_PER_SEC = 2;

  var DEFAULT_RULES = {win: 'collect-all', enemy: 'patrol', points: 10, combo: {after: 3, x: 2}, powerUp: 'shield-1', timerSec: 20};

  function cleanRules(r) {
    var o = r || {};
    var has = function(list, id) { return list.some(function(x) { return x.id === id; }); };
    return {
      win: has(WIN, o.win) ? o.win : DEFAULT_RULES.win,
      enemy: has(ENEMY, o.enemy) ? o.enemy : DEFAULT_RULES.enemy,
      points: POINTS.indexOf(Number(o.points)) !== -1 ? Number(o.points) : (Number(o.points) > 0 && Number(o.points) <= 100 ? Math.round(Number(o.points)) : DEFAULT_RULES.points),
      combo: o.combo === null || o.combo === false ? null : {after: Math.max(2, Math.min(5, Number(o.combo && o.combo.after) || 3)),
        x: Math.max(2, Math.min(3, Number(o.combo && o.combo.x) || 2))},
      powerUp: has(POWER, o.powerUp) ? o.powerUp : DEFAULT_RULES.powerUp,
      timerSec: Math.max(10, Math.min(60, Number(o.timerSec) || DEFAULT_RULES.timerSec))
    };
  }

  /** The built-in score rule: points per item, ×combo after a streak, ×2 while doubled. */
  function scoreOf(rules, combo, doubled) {
    var r = cleanRules(rules);
    var pts = r.points;
    if (r.combo && combo >= r.combo.after) {
      pts = pts * r.combo.x;
    }
    if (doubled) {
      pts = pts * 2;
    }
    return pts;
  }

  /**
   * Default `score()` the Studio Crew edits, written from their rules.
   * §4.11 W6: Gr 8 "points per item" (a multiplier or the double only if
   * they chose one); Gr 9 "a multiplier and a power-up" always.
   */
  function scoreSource(rules, grade) {
    var r = cleanRules(rules);
    var full = Number(grade) !== 8;
    var lines = ['function score(item, combo, doubled) {', '  let points = ' + r.points + ';'];
    if (r.combo) {
      lines.push('  if (combo >= ' + r.combo.after + ') {', '    points = points * ' + r.combo.x + ';', '  }');
    } else if (full) {
      lines.push('  // A streak bonus: if (combo >= 3) { points = points * 2; }');
    }
    if (full || r.powerUp === 'star-double-5s') {
      lines.push('  if (doubled) {', '    points = points * 2;', '  }');
    }
    lines.push('  return points;', '}');
    return lines.join('\n');
  }

  /** The rival's function name is its behaviour: chase(e, hero), patrol(e, hero), bounce(e, hero). */
  function enemyName(rules) {
    return cleanRules(rules).enemy;
  }

  /**
   * The rival rule as code (§4 W6 "write chase(e)"). It returns one move:
   * "left", "right", "up", "down", "stay" or a diagonal like "up-left".
   * wall(x, y) is true for hedges, hazards and the map edge. e.dx / e.dy
   * remember a direction between ticks. opts.starter leaves the Grade 7
   * chase half-written: the up and down lines are theirs to add.
   */
  function enemySource(rules, opts) {
    var r = cleanRules(rules);
    var o = opts || {};
    if (r.enemy === 'chase') {
      var lines = ['function chase(e, hero) {',
        '  if (hero.x < e.x && !wall(e.x - 1, e.y)) return "left";',
        '  if (hero.x > e.x && !wall(e.x + 1, e.y)) return "right";'];
      if (o.starter) {
        lines.push('  // Your turn: when the hero is above or below,', '  // step "up" or "down" (compare hero.y and e.y).');
      } else {
        lines.push('  if (hero.y < e.y && !wall(e.x, e.y - 1)) return "up";', '  if (hero.y > e.y && !wall(e.x, e.y + 1)) return "down";');
      }
      lines.push('  return "stay";', '}');
      return lines.join('\n');
    }
    if (r.enemy === 'bounce') {
      return ['function bounce(e, hero) {', '  if (wall(e.x + e.dx, e.y)) e.dx = -e.dx;', '  if (wall(e.x, e.y + e.dy)) e.dy = -e.dy;',
        '  return (e.dy < 0 ? "up-" : "down-") + (e.dx < 0 ? "left" : "right");', '}'].join('\n');
    }
    return ['function patrol(e, hero) {', '  if (wall(e.x + e.dx, e.y)) {', '    e.dx = -e.dx;   // turn round', '  }',
      '  return e.dx < 0 ? "left" : "right";', '}'].join('\n');
  }

  var MOVES = {
    left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1], stay: [0, 0],
    'up-left': [-1, -1], 'up-right': [1, -1], 'down-left': [-1, 1], 'down-right': [1, 1]
  };

  var BANNED = /\b(while|for|do|function\s*\*|=>|eval|Function|window|document|globalThis|localStorage|fetch|XMLHttpRequest|import|require|constructor|prototype|__proto__|this|new)\b/;

  /** Shared checks for a child's one-function source. Returns {ok, why, line} or {ok, text}. */
  function vetSource(src, name, sig, limit) {
    var text = String(src || '');
    if (text.length > limit) {
      return {ok: false, why: name + '() is too long. Keep it under ' + limit + ' characters.'};
    }
    if (!new RegExp('function\\s+' + name + '\\s*\\(\\s*' + sig.join('\\s*,\\s*') + '\\s*\\)').test(text)) {
      return {ok: false, why: 'Keep the first line: function ' + name + '(' + sig.join(', ') + ') {', line: 0};
    }
    var stripped = text.replace(/\/\/.*$/gm, '').replace(new RegExp('function\\s+' + name + '\\s*\\('), name + '(');
    var bad = stripped.match(BANNED);
    if (bad) {
      var lines = text.split('\n');
      var at = -1;
      for (var i = 0; i < lines.length; i++) {
        if (new RegExp('\\b' + bad[1]).test(lines[i].replace(/\/\/.*$/, ''))) {
          at = i;
          break;
        }
      }
      return {ok: false, why: '"' + bad[1] + '" is not allowed in ' + name + '(). Use let, if, else and return.', line: at};
    }
    return {ok: true, text: text};
  }

  function syntaxLine(err) {
    var m = /<anonymous>:(\d+)/.exec(String(err && err.stack || '')) || /line (\d+)/.exec(String(err && err.stack || ''));
    return m ? Number(m[1]) - 3 : -1;
  }

  /**
   * Compile a child's score() safely: one function named score, no loops,
   * no globals. Then run it on the check cases. Returns {ok, fn, why, line, cases}.
   */
  function compileScore(src, rules) {
    var vet = vetSource(src, 'score', ['item', 'combo', 'doubled'], 1200);
    if (!vet.ok) {
      return vet;
    }
    var fn;
    try {
      /* eslint-disable no-new-func */
      fn = (new Function('"use strict";\n' + vet.text + '\nreturn score;'))();
    } catch (err) {
      return {ok: false, why: 'The console can\'t read it: ' + String(err.message || err), line: syntaxLine(err)};
    }
    var cases = scoreCases(rules).map(function(c) {
      var got;
      try {
        got = fn(c.item, c.combo, c.doubled);
      } catch (err2) {
        got = 'error: ' + err2.message;
      }
      return {item: c.item, combo: c.combo, doubled: c.doubled, got: got, ok: typeof got === 'number' && isFinite(got) && got >= 0 && got <= 10000};
    });
    var badCase = cases.filter(function(c) { return !c.ok; })[0];
    if (badCase) {
      return {ok: false, why: 'score(' + badCase.item + ', ' + badCase.combo + ', ' + badCase.doubled + ') returned ' + badCase.got +
          '. It must return a number from 0 to 10000.', cases: cases};
    }
    var flat = cases.every(function(c) { return c.got === cases[0].got; });
    if (flat && cases[0].got === 0) {
      return {ok: false, why: 'score() always returns 0, so nobody can score.', cases: cases};
    }
    return {ok: true, fn: fn, why: '', cases: cases};
  }

  /**
   * The check cases for the rival rule on an open 7×5 field with a wall
   * ring. For chase, each case must step toward the hero (that is the
   * algorithm); patrol and bounce must return a move the engine knows.
   */
  function enemyCases(rules) {
    var r = cleanRules(rules);
    if (r.enemy === 'chase') {
      return [{e: {x: 3, y: 2}, hero: {x: 1, y: 2}, want: 'left'}, {e: {x: 3, y: 2}, hero: {x: 5, y: 2}, want: 'right'},
        {e: {x: 3, y: 3}, hero: {x: 3, y: 1}, want: 'up'}, {e: {x: 3, y: 1}, hero: {x: 3, y: 3}, want: 'down'}];
    }
    if (r.enemy === 'bounce') {
      return [{e: {x: 3, y: 2, dx: 1, dy: 1}, hero: {x: 1, y: 1}, want: 'down-right'}, {e: {x: 5, y: 3, dx: 1, dy: 1}, hero: {x: 1, y: 1}, want: 'up-left'}];
    }
    return [{e: {x: 3, y: 2, dx: 1, dy: 0}, hero: {x: 1, y: 1}, want: 'right'}, {e: {x: 5, y: 2, dx: 1, dy: 0}, hero: {x: 1, y: 1}, want: 'left'}];
  }

  function fieldWall(x, y) {
    return x <= 0 || y <= 0 || x >= 6 || y >= 4;
  }

  /**
   * Compile the rival rule. Returns {ok, make(wall) → fn(e, hero), why,
   * line, cases}. The engine copies e in and keeps only dx / dy.
   */
  function compileEnemy(src, rules) {
    var name = enemyName(rules);
    var vet = vetSource(src, name, ['e', 'hero'], 1200);
    if (!vet.ok) {
      return vet;
    }
    var maker;
    try {
      maker = new Function('wall', '"use strict";\n' + vet.text + '\nreturn ' + name + ';');
      maker(fieldWall);
    } catch (err) {
      return {ok: false, why: 'The console can\'t read it: ' + String(err.message || err), line: syntaxLine(err)};
    }
    var fn = maker(fieldWall);
    var cases = enemyCases(rules).map(function(c) {
      var e = {x: c.e.x, y: c.e.y, dx: c.e.dx === undefined ? 1 : c.e.dx, dy: c.e.dy === undefined ? 1 : c.e.dy};
      var got;
      try {
        got = fn(e, {x: c.hero.x, y: c.hero.y});
      } catch (err2) {
        got = 'error: ' + err2.message;
      }
      return {e: c.e, hero: c.hero, want: c.want, got: got, valid: Object.prototype.hasOwnProperty.call(MOVES, got), ok: got === c.want};
    });
    var invalid = cases.filter(function(c) { return !c.valid; })[0];
    if (invalid) {
      return {ok: false, why: name + '() returned ' + (typeof invalid.got === 'string' ? '"' + invalid.got + '"' : String(invalid.got)) +
          '. Return a move: "left", "right", "up", "down" or "stay".', cases: cases};
    }
    var wrong = cases.filter(function(c) { return !c.ok; })[0];
    if (wrong && cleanRules(rules).enemy === 'chase') {
      var where = wrong.want === 'up' ? 'above' : (wrong.want === 'down' ? 'below' : (wrong.want === 'left' ? 'to the left' : 'to the right'));
      return {ok: false, why: 'When the hero is straight ' + where + ', chase() says "' + wrong.got + '". It should step "' + wrong.want + '".',
        cases: cases};
    }
    return {ok: true, make: maker, why: '', cases: cases};
  }

  function scoreCases() {
    return [{item: '"seed"', combo: 1, doubled: false}, {item: '"seed"', combo: 3, doubled: false},
      {item: '"seed"', combo: 5, doubled: false}, {item: '"seed"', combo: 1, doubled: true}];
  }

  /**
   * Play the rules on a 12×8 level (the child's W5 cart.level tiles).
   * The hero follows the solver's route through every collectible to the
   * goal (then waits); the rival follows its behaviour. Deterministic.
   * opts: {ticks, scoreFn, enemyMake (compileEnemy().make)}. Returns {frames, result}.
   */
  function simulate(tiles, rules, opts) {
    var o = opts || {};
    var r = cleanRules(rules);
    var W = 12;
    var H = 8;
    var t0 = String(tiles || '');
    if (t0.length !== W * H) {
      t0 = root.RouteBank ? root.RouteBank.starterTiles('trailhead') : t0;
    }
    var walls = {};
    var items = [];
    var start = null;
    var goal = null;
    var rival = null;
    for (var i = 0; i < t0.length; i++) {
      var ch = t0.charAt(i);
      var p = {x: i % W, y: Math.floor(i / W)};
      if (ch === '#' || ch === '^' || ch === '~') {
        walls[p.x + ',' + p.y] = ch;
      } else if (ch === '*') {
        items.push(p);
      } else if (ch === 'S') {
        start = p;
      } else if (ch === 'G') {
        goal = p;
      } else if (ch === 'r') {
        rival = p;
      }
    }
    var blocked = function(x, y) {
      return x < 0 || y < 0 || x >= W || y >= H || !!walls[x + ',' + y];
    };
    // Hero route: the W5 solver's shortest tour (every collectible, then the goal).
    var path = [start];
    if (root.RouteBank && start && goal) {
      var mc = root.RouteBank.mapCheck(t0);
      if (mc.ok) {
        path = mc.path;
      }
    }
    if (!rival) {
      // No rival painted: spawn on the open tile farthest from the start.
      var far = 0;
      for (var k = 0; k < t0.length; k++) {
        var q = {x: k % W, y: Math.floor(k / W)};
        var dd = start ? Math.abs(q.x - start.x) + Math.abs(q.y - start.y) : 0;
        if (!blocked(q.x, q.y) && t0.charAt(k) !== 'G' && dd > far) {
          far = dd;
          rival = q;
        }
      }
    }
    var enemy = rival ? {x: rival.x, y: rival.y, dx: 1, dy: 1} : null;
    if (enemy && blocked(enemy.x + 1, enemy.y)) {
      enemy.dx = -1;
    }
    if (enemy && r.enemy === 'bounce' && blocked(enemy.x, enemy.y + 1)) {
      enemy.dy = -1;
    }
    var ticks = o.ticks || Math.max(40, (path.length + 10), r.timerSec * TICKS_PER_SEC + 2);
    var state = {t: 0, hero: {x: start ? start.x : 0, y: start ? start.y : 0}, enemy: enemy, got: {}, score: 0, combo: 0,
      lives: 3, frozen: 0, doubled: 0, shield: r.powerUp === 'shield-1' ? 1 : 0, power: false, events: []};
    var frames = [];
    var result = {won: false, lost: false, score: 0, at: 0, why: ''};
    function snapshot(events) {
      frames.push({t: state.t, hero: {x: state.hero.x, y: state.hero.y}, enemy: state.enemy ? {x: state.enemy.x, y: state.enemy.y} : null,
        items: items.filter(function(it) { return !state.got[it.x + ',' + it.y]; }).map(function(it) { return {x: it.x, y: it.y}; }),
        score: state.score, lives: state.lives, combo: state.combo, frozen: state.frozen > 0, doubled: state.doubled > 0,
        shield: state.shield, events: events, timer: r.win === 'survive' ? Math.max(0, r.timerSec - Math.floor(state.t / TICKS_PER_SEC)) : null});
    }
    // The Studio Crew's own rival code (compileEnemy().make): it returns a move.
    var enemyFn = null;
    if (o.enemyMake) {
      try {
        enemyFn = o.enemyMake(function(x, y) { return blocked(Number(x), Number(y)); });
      } catch (errMake) {
        enemyFn = null;
      }
    }
    function codeStep(e) {
      var copy = {x: e.x, y: e.y, dx: e.dx, dy: e.dy};
      var mv;
      try {
        mv = MOVES[enemyFn(copy, {x: state.hero.x, y: state.hero.y})];
      } catch (errRun) {
        mv = null;
      }
      e.dx = copy.dx === -1 || copy.dx === 1 ? copy.dx : e.dx;
      e.dy = copy.dy === -1 || copy.dy === 1 ? copy.dy : e.dy;
      if (!mv) {
        return;
      }
      if (!blocked(e.x + mv[0], e.y + mv[1])) {
        e.x += mv[0];
        e.y += mv[1];
      } else if (mv[0] && mv[1] && !blocked(e.x + mv[0], e.y)) {
        e.x += mv[0];
      } else if (mv[0] && mv[1] && !blocked(e.x, e.y + mv[1])) {
        e.y += mv[1];
      }
    }
    function stepEnemy() {
      var e = state.enemy;
      if (!e || state.frozen > 0) {
        return;
      }
      if (enemyFn) {
        if (r.enemy !== 'chase' || state.t % 2 === 0) {
          codeStep(e);
        }
        return;
      }
      if (r.enemy === 'patrol') {
        if (blocked(e.x + e.dx, e.y)) {
          e.dx = -e.dx;
        }
        if (!blocked(e.x + e.dx, e.y)) {
          e.x += e.dx;
        }
      } else if (r.enemy === 'bounce') {
        if (blocked(e.x + e.dx, e.y)) {
          e.dx = -e.dx;
        }
        if (blocked(e.x, e.y + e.dy)) {
          e.dy = -e.dy;
        }
        if (!blocked(e.x + e.dx, e.y + e.dy)) {
          e.x += e.dx;
          e.y += e.dy;
        } else if (!blocked(e.x + e.dx, e.y)) {
          e.x += e.dx;
        } else if (!blocked(e.x, e.y + e.dy)) {
          e.y += e.dy;
        }
      } else if (state.t % 2 === 0) {
        // Chase: one BFS step toward the hero, every other tick.
        var next = bfsStep(e, state.hero, blocked, W, H);
        if (next) {
          e.x = next.x;
          e.y = next.y;
        }
      }
    }
    snapshot([]);
    for (var t = 1; t <= ticks; t++) {
      state.t = t;
      var ev = [];
      var hp = path[Math.min(t, path.length - 1)];
      if (hp) {
        state.hero.x = hp.x;
        state.hero.y = hp.y;
      }
      var key = state.hero.x + ',' + state.hero.y;
      var isItem = items.some(function(it) { return it.x + ',' + it.y === key; });
      if (isItem && !state.got[key]) {
        state.got[key] = 1;
        state.combo++;
        if (!state.power) {
          state.power = true;
          if (r.powerUp === 'sidekick-freeze-3s') {
            state.frozen = 3 * TICKS_PER_SEC;
            ev.push('freeze');
          } else if (r.powerUp === 'star-double-5s') {
            state.doubled = 5 * TICKS_PER_SEC;
            ev.push('double');
          }
        }
        var pts;
        if (o.scoreFn) {
          try {
            pts = Number(o.scoreFn('seed', state.combo, state.doubled > 0)) || 0;
          } catch (err) {
            pts = 0;
          }
        } else {
          pts = scoreOf(r, state.combo, state.doubled > 0);
        }
        state.score += Math.max(0, Math.round(pts));
        ev.push('collect:' + pts);
      }
      stepEnemy();
      if (state.enemy && state.enemy.x === state.hero.x && state.enemy.y === state.hero.y && !(state.frozen > 0)) {
        if (state.shield > 0) {
          state.shield--;
          ev.push('shield');
        } else {
          state.lives--;
          state.combo = 0;
          ev.push('hit');
        }
        // Knock the rival back one tile so a hit isn't counted every tick.
        state.frozen = Math.max(state.frozen, 2);
      }
      if (state.frozen > 0) {
        state.frozen--;
      }
      if (state.doubled > 0) {
        state.doubled--;
      }
      var allGot = items.every(function(it) { return state.got[it.x + ',' + it.y]; });
      if (state.lives <= 0) {
        result = {won: false, lost: true, score: state.score, at: t, why: 'Out of lives.'};
      } else if (r.win === 'collect-all' && allGot && items.length) {
        result = {won: true, lost: false, score: state.score, at: t, why: 'Every collectible picked up.'};
      } else if (r.win === 'reach-goal' && goal && state.hero.x === goal.x && state.hero.y === goal.y) {
        result = {won: true, lost: false, score: state.score, at: t, why: 'Reached the goal.'};
      } else if (r.win === 'survive' && t >= r.timerSec * TICKS_PER_SEC) {
        result = {won: true, lost: false, score: state.score, at: t, why: 'Survived ' + r.timerSec + ' seconds.'};
      }
      snapshot(ev);
      if (result.won || result.lost) {
        break;
      }
    }
    if (!result.won && !result.lost) {
      result = {won: false, lost: false, score: state.score, at: ticks, why: r.win === 'collect-all' && !items.length ?
        'No collectibles on the map: paint some in Level 1, or pick another win.' : 'Still playing when the preview ended.'};
    }
    return {frames: frames, result: result, rules: r, items: items.length, path: path};
  }

  function bfsStep(from, to, blocked, W, H) {
    if (from.x === to.x && from.y === to.y) {
      return null;
    }
    var prev = {};
    var q = [{x: to.x, y: to.y}];
    prev[to.x + ',' + to.y] = 'end';
    var DX = [0, 1, 0, -1];
    var DY = [-1, 0, 1, 0];
    while (q.length) {
      var p = q.shift();
      for (var d = 0; d < 4; d++) {
        var nx = p.x + DX[d];
        var ny = p.y + DY[d];
        var k = nx + ',' + ny;
        if (prev[k] || nx < 0 || ny < 0 || nx >= W || ny >= H) {
          continue;
        }
        if (nx === from.x && ny === from.y) {
          return {x: p.x, y: p.y};
        }
        if (blocked(nx, ny)) {
          continue;
        }
        prev[k] = 1;
        q.push({x: nx, y: ny});
      }
    }
    return null;
  }

  /** The cart.rules record (§8.3). code only for the Studio Crew. */
  function cartRules(rules, from, code) {
    var r = cleanRules(rules);
    var out = {win: r.win, enemy: r.enemy, points: r.points, combo: r.combo, powerUp: r.powerUp, timerSec: r.timerSec,
      from: from || 'preset', setAt: Math.floor(Date.now() / 1000)};
    if (code) {
      out.code = {score: String(code.score || ''), enemy: String(code.enemy || '')};
    }
    return out;
  }

  /** The Studio Blocks view of the rules (Arcade Crew): one block per rule. */
  function ruleBlocks(rules) {
    var r = cleanRules(rules);
    var win = WIN.filter(function(x) { return x.id === r.win; })[0];
    var en = ENEMY.filter(function(x) { return x.id === r.enemy; })[0];
    var pw = POWER.filter(function(x) { return x.id === r.powerUp; })[0];
    var out = [
      {kind: 'event', text: 'when game starts'},
      {kind: 'win', text: r.win === 'survive' ? 'win when timer ' + r.timerSec + ' s ends' : 'win when ' + win.label.toLowerCase()},
      {kind: 'enemy', text: 'rival: ' + en.label.toLowerCase() + (r.enemy === 'chase' ? ' the hero' : '')},
      {kind: 'score', text: 'when hero touches collectible → score + ' + r.points}
    ];
    if (r.combo) {
      out.push({kind: 'score', text: 'if streak ≥ ' + r.combo.after + ' → points × ' + r.combo.x});
    }
    out.push({kind: 'power', text: 'power-up: ' + pw.note.replace(/\.$/, '').toLowerCase()});
    return out;
  }

  /** W4 Ledger target re-checked against the new rules (cart.balance). */
  function balanceCheck(balance, rules, items) {
    if (!balance || !balance.target) {
      return null;
    }
    var r = cleanRules(rules);
    var max = 0;
    for (var i = 1; i <= items; i++) {
      max += scoreOf(r, i, false);
    }
    return {target: Number(balance.target), max: max, ok: max >= Number(balance.target)};
  }

  root.PlannerBank = {
    GARDEN_GRADES: GARDEN_GRADES,
    GARDENS: GARDENS,
    OVERTIME_GARDENS: OVERTIME_GARDENS,
    RULES: RULES,
    BED_LABEL: BED_LABEL,
    FAIL_TEXT: FAIL_TEXT,
    MIRRORS: MIRRORS,
    NETWORK: NETWORK,
    NETWORK_LAYERS: NETWORK_LAYERS,
    EXPLORE_RULE: EXPLORE_RULE,
    JUMP_RELAYS: JUMP_RELAYS,
    JUMP_GRADES: JUMP_GRADES,
    JUMP_OPS: JUMP_OPS,
    JUMP_SLOT: JUMP_SLOT,
    JUMP_TARGET: JUMP_TARGET,
    JUMP_LABELS: JUMP_LABELS,
    MOVES: MOVES,
    FIELDS: FIELDS,
    SPECIES: SPECIES,
    REGIONS: REGIONS,
    REQUEST_NEW: REQUEST_NEW,
    COLOURS: COLOURS,
    OPS: OPS,
    QUERY_GRADES: QUERY_GRADES,
    WIN: WIN,
    ENEMY: ENEMY,
    POWER: POWER,
    POINTS: POINTS,
    TICKS_PER_SEC: TICKS_PER_SEC,
    DEFAULT_RULES: DEFAULT_RULES,
    hashSeed: hashSeed,
    rng: rng,
    shuffle: shuffle,
    clampGrade: clampGrade,
    mirrorRows: mirrorRows,
    toolboxFor: toolboxFor,
    bedsOf: bedsOf,
    bedStates: bedStates,
    buildGarden: buildGarden,
    gardens: gardens,
    overtimeGarden: overtimeGarden,
    allGardens: allGardens,
    runGarden: runGarden,
    runAll: runAll,
    gardenHint: gardenHint,
    sameBlock: sameBlock,
    blockLabel: blockLabel,
    peekCode: peekCode,
    blocksUsed: blocksUsed,
    gardenScore: gardenScore,
    needsDecision: needsDecision,
    networkStep: networkStep,
    runNetwork: runNetwork,
    oneByOne: oneByOne,
    networkPackets: networkPackets,
    exploreRulePuzzle: exploreRulePuzzle,
    exploreRuleProgram: exploreRuleProgram,
    parseJump: parseJump,
    runJump: runJump,
    jumpFor: jumpFor,
    jumpRelays: jumpRelays,
    overtimeJump: overtimeJump,
    jumpInbox: jumpInbox,
    jumpCheck: jumpCheck,
    jumpHint: jumpHint,
    jumpScore: jumpScore,
    records: records,
    fieldOf: fieldOf,
    opsFor: opsFor,
    coerce: coerce,
    splitRange: splitRange,
    opProblem: opProblem,
    runQuery: runQuery,
    distinct: distinct,
    buildRequest: buildRequest,
    seedBank: seedBank,
    overtimeRequest: overtimeRequest,
    canAnswer: canAnswer,
    checkAnswer: checkAnswer,
    queryScore: queryScore,
    designSpec: designSpec,
    designCheck: designCheck,
    searchShelf: searchShelf,
    narrow: narrow,
    cleanRules: cleanRules,
    scoreOf: scoreOf,
    scoreSource: scoreSource,
    enemySource: enemySource,
    compileScore: compileScore,
    enemyName: enemyName,
    enemyCases: enemyCases,
    compileEnemy: compileEnemy,
    scoreCases: scoreCases,
    simulate: simulate,
    cartRules: cartRules,
    ruleBlocks: ruleBlocks,
    balanceCheck: balanceCheck
  };
})(typeof window !== 'undefined' ? window : globalThis);
