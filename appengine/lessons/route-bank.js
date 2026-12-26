/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 5 Karoo Trails · module `route` content and models (Grades 4–9).
 * docs/plans/gr4-9-term1-plan.md §4 W5, §4.11, §4.12.
 *
 * - Karoo Trails (Arcade Crew, Studio Blocks): three trails per grade on
 *   the grade's grid (Gr 4 8×6 move/turn, Gr 5 10×7 + move n and one
 *   collectible, Gr 6 12×8 + say and two collectibles in order). Each
 *   trail declares the one thing it introduces; the solver gives par and
 *   the cap is par + the grade's slack. Seeds pick a variant and a mirror.
 * - Signal Relays (Studio Crew): a relay worker programmed with IN, OUT,
 *   COPYTO, COPYFROM, ADD, SUB. The station runs the program once per
 *   packet group until the inbox is empty. Each puzzle ships a reference
 *   solution with a size par and a speed par.
 * - Parsons explore, the CAT Network Lab tasks, the Level 1 map builder
 *   (starter layouts per theme, hazards per theme, the intro sequence).
 * Pure functions, no DOM: build/test_route.js and test_levels.js load this.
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
  // Karoo Trails (Grades 4–6): Studio Blocks on the grade's grid.

  /** §4.11 W5: one or two dials per grade, never all of them. */
  var TRAIL_GRADES = {
    4: {w: 8, h: 6, moveN: false, say: 0, slack: 4, maxSteps: 8, peek: false,
      blocks: ['move', 'left', 'right']},
    5: {w: 10, h: 7, moveN: true, say: 0, slack: 3, maxSteps: 12, peek: false,
      blocks: ['move', 'moveN', 'left', 'right']},
    6: {w: 12, h: 8, moveN: true, say: 1, slack: 2, maxSteps: 16, peek: true,
      blocks: ['move', 'moveN', 'left', 'right', 'say']}
  };

  // Two authored variants per slot; the seed picks one and a mirror, so
  // two children at one table rarely fly the same trail.
  var TRAILS = {
    4: [
      {id: 'g4-turn', name: 'One turn', introduces: 'turn', task: 'Fly the drone to the windpump. One turn.',
        variants: [
          {dir: 'E', rows: ['########', '#S...###', '####.###', '####.###', '####G###', '########']},
          {dir: 'E', rows: ['########', '#S.....#', '######.#', '######G#', '########', '########']}
        ]},
      {id: 'g4-turns', name: 'Switchback', introduces: 'turns', task: 'Follow the switchback. Count every turn.',
        variants: [
          {dir: 'E', rows: ['########', '#S..####', '###.####', '###...##', '#####.##', '#####G##']},
          {dir: 'E', rows: ['########', '#S.#####', '##.#####', '##...###', '####..G#', '########']}
        ]},
      {id: 'g4-hazard', name: 'Thorn bush', introduces: 'hazard', task: 'Thorns on the trail. Fly around them.',
        variants: [
          {dir: 'E', rows: ['########', '##....##', '#S.^.G.#', '##....##', '########', '########']},
          {dir: 'E', rows: ['########', '#S..^..#', '#.#.##.#', '#.....G#', '########', '########']}
        ]}
    ],
    5: [
      {id: 'g5-moven', name: 'Long legs', introduces: 'move-n', task: 'Long straights. Use move with a number.',
        variants: [
          {dir: 'E', rows: ['##########', '#S......##', '#######.##', '#######.##', '#######.##', '#######G##', '##########']},
          {dir: 'E', rows: ['##########', '#S.......#', '########.#', '########.#', '########G#', '##########', '##########']}
        ]},
      {id: 'g5-turns', name: 'Dry riverbed', introduces: 'turns', task: 'Wind down the dry riverbed to the windpump.',
        variants: [
          {dir: 'E', rows: ['##########', '#S...#####', '####.#####', '####....##', '#######.##', '#####G..##', '##########']},
          {dir: 'E', rows: ['##########', '#S..######', '###.######', '###.....##', '#######.##', '#######.G#', '##########']}
        ]},
      {id: 'g5-drop', name: 'Water drop', introduces: 'collectible', task: 'Pick up the water drop, then the windpump.',
        variants: [
          {dir: 'E', rows: ['##########', '####*#####', '####.#####', '#S......G#', '##########', '##########', '##########']},
          {dir: 'E', rows: ['##########', '##########', '##########', '#S......G#', '######.###', '######*###', '##########']}
        ]}
    ],
    6: [
      {id: 'g6-say', name: 'Deliver the news', introduces: 'say', task: 'Reach the windpump, then say "Water!"',
        variants: [
          {dir: 'E', rows: ['############', '#S........##', '#########.##', '#########.##', '#########.##', '#########G##', '############', '############']},
          {dir: 'E', rows: ['############', '############', '#S.......###', '########.###', '########.###', '########.###', '########G###', '############']}
        ]},
      {id: 'g6-turns', name: 'Five bends', introduces: 'turns', task: 'Five bends to the windpump. Say it when you land.',
        variants: [
          {dir: 'E', rows: ['############', '#S..########', '###.########', '###.########', '###....#####', '######.#####', '######.....#', '##########G#']},
          {dir: 'E', rows: ['############', '#S...#######', '####.#######', '####...#####', '######.#####', '######....##', '#########.##', '#########G##']}
        ]},
      {id: 'g6-order', name: 'First things first', introduces: 'ordered', task: 'Drop 1, then drop 2, then the windpump.',
        variants: [
          {dir: 'E', rows: ['############', '######G#####', '######.#####', '#S..2...1###', '############', '############', '############', '############']},
          {dir: 'E', rows: ['############', '############', '############', '#S.2....1###', '#####.######', '#####G######', '############', '############']}
        ]}
    ]
  };

  // Tier 4 overtime is the one place two new things combine (§4.11).
  var OVERTIME_TRAILS = {
    4: {id: 'g4-ot', name: 'Thorny loop', introduces: 'turns+hazard', task: 'Thorns block the short way. Take the long loop.',
      variants: [
        {dir: 'E', rows: ['########', '#S.^.G##', '#.#.#.##', '#.....##', '########', '########']}
      ]},
    5: {id: 'g5-ot', name: 'Drop past the thorns', introduces: 'collectible+hazard', task: 'Get the drop. Keep off the thorns.',
      variants: [
        {dir: 'E', rows: ['##########', '#S...^..G#', '####.#.###', '####.*.###', '##########', '##########', '##########']}
      ]},
    6: {id: 'g6-ot', name: 'The gate switch', introduces: 'switch+ordered', task: 'Flip the switch to open the gate. Drops in order.',
      variants: [
        {dir: 'E', rows: ['############', '####a#######', '####.#######', '#S....A2.G##', '####.#######', '####1#######', '############', '############']}
      ]}
  };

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
    var g = TRAIL_GRADES[Math.max(4, Math.min(6, Number(grade) || 4))];
    return {moveN: g.moveN, say: g.say, sayText: 'Water!', blocks: g.blocks.slice()};
  }

  /** Build one trail from a slot, a variant and a mirror. */
  function buildTrail(grade, slot, index, variantIndex, mirrorIndex) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var spec = TRAIL_GRADES[g];
    var v = slot.variants[variantIndex % slot.variants.length];
    var m = MIRRORS[mirrorIndex % MIRRORS.length];
    var rows = mirrorRows(v.rows, m);
    var dir = mirrorDir(v.dir, m);
    var tb = toolboxFor(g);
    var level = S().fromRows(rows, {id: slot.id, moves: 'turtle', dir: dir, toolbox: tb, sayAtGoal: !!tb.say,
      introduces: slot.introduces});
    var res = S().check(level);
    var par = res.ok ? res.par : 0;
    level.cap = {blocks: par + spec.slack, steps: spec.maxSteps};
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
      toolbox: tb,
      par: par,
      cap: par + spec.slack,
      slack: spec.slack,
      steps: res.steps,
      turns: res.turns,
      route: res.route,
      solvable: res.ok
    };
  }

  /** The three required trails for a grade and seed. */
  function trails(grade, seed) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var rand = rng((Number(seed) || 1) ^ 0x5EED5);
    return TRAILS[g].map(function(slot, i) {
      return buildTrail(g, slot, i, Math.floor(rand() * 64), Math.floor(rand() * 64));
    });
  }

  function overtimeTrail(grade, seed) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var rand = rng((Number(seed) || 1) ^ 0x0F7);
    return buildTrail(g, OVERTIME_TRAILS[g], 3, 0, Math.floor(rand() * 4));
  }

  /** Every authored trail (each variant, identity mirror), for the level registry. */
  function allTrails(grade) {
    var g = Math.max(4, Math.min(6, Number(grade) || 4));
    var out = [];
    TRAILS[g].forEach(function(slot, i) {
      slot.variants.forEach(function(v, vi) {
        out.push(buildTrail(g, slot, i, vi, 0));
      });
    });
    return out;
  }

  /** The block chips a program is made of, in the lesson's wire format. */
  function blockLabel(b) {
    if (b.op === 'move') {
      return b.n > 1 ? 'move ' + b.n : 'move';
    }
    if (b.op === 'left') {
      return 'turn left';
    }
    if (b.op === 'right') {
      return 'turn right';
    }
    if (b.op === 'say') {
      return 'say "' + (b.text || 'Water!') + '"';
    }
    return b.op;
  }

  /** Grade 6's "Peek at the code": blocks → read-only JavaScript. */
  function peekCode(program) {
    return (program || []).map(function(b) {
      if (b.op === 'move') {
        return 'moveForward(' + (b.n > 1 ? b.n : '') + ');';
      }
      if (b.op === 'left' || b.op === 'right') {
        return 'turn' + (b.op === 'left' ? 'Left' : 'Right') + '();';
      }
      if (b.op === 'say') {
        return 'say("' + String(b.text || 'Water!').replace(/"/g, '\\"') + '");';
      }
      return '';
    });
  }

  function blocksUsed(program) {
    var used = {};
    (program || []).forEach(function(b) {
      used[b.op === 'move' && b.n > 1 ? 'moveN' : b.op] = 1;
    });
    return Object.keys(used).sort();
  }

  /** Score drives status, never stars: par earns the most. */
  function trailScore(par, blocks, runs) {
    var over = Math.max(0, blocks - par);
    return Math.max(40, 200 - over * 25 - Math.max(0, runs - 1) * 15);
  }

  /** Why a run missed, in purple words. */
  function trailOops(result, trail) {
    var r = result.reason;
    if (r === 'bump') {
      return 'Bump: scrub in the way. Check the block that ran.';
    }
    if (r === 'hazard') {
      return 'Ouch, thorns. Find a way around them.';
    }
    if (r === 'gate') {
      return 'The gate is shut. Flip the switch first.';
    }
    if (r === 'items') {
      return 'The windpump needs the water drop first.';
    }
    if (r === 'order') {
      return 'Drops go in order: 1 first, then 2.';
    }
    if (r === 'say') {
      return 'You landed. Now say "Water!" at the windpump.';
    }
    if (r === 'short') {
      return trail && trail.level.items.length ? 'Not there yet. The trail keeps going.' : 'Not there yet. Add the missing steps.';
    }
    return 'Not quite. Watch where the drone stops.';
  }

  // ---------------------------------------------------------------------
  // Signal Relays (Grades 7–9): a Human Resource Machine-style worker.

  var OPS = ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'ADD', 'SUB'];
  var NEEDS_SLOT = {COPYTO: 1, COPYFROM: 1, ADD: 1, SUB: 1};
  var SLOTS = 3;

  var RELAYS = {
    pass: {id: 'pass', name: 'Pass-through', introduces: 'in-out', group: 1, ops: ['IN', 'OUT'],
      task: 'Send every packet straight to the outbox.',
      fn: function(v) { return [v[0]]; },
      ref: 'IN\nOUT'},
    swap: {id: 'swap', name: 'Swap pairs', introduces: 'copyto', group: 2, ops: ['IN', 'OUT', 'COPYTO', 'COPYFROM'],
      task: 'Packets come in pairs. Send each pair out swapped.',
      fn: function(v) { return [v[1], v[0]]; },
      ref: 'IN\nCOPYTO 0\nIN\nOUT\nCOPYFROM 0\nOUT'},
    add: {id: 'add', name: 'Add pairs', introduces: 'add', group: 2, ops: ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'ADD'],
      task: 'Add each pair. Send out the total.',
      fn: function(v) { return [v[0] + v[1]]; },
      ref: 'IN\nCOPYTO 0\nIN\nADD 0\nOUT'},
    triple: {id: 'triple', name: 'Triple', introduces: 'reuse', group: 1, ops: ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'ADD'],
      task: 'Send out three times every packet.',
      fn: function(v) { return [v[0] * 3]; },
      ref: 'IN\nCOPYTO 0\nADD 0\nADD 0\nOUT'},
    sub: {id: 'sub', name: 'First minus second', introduces: 'sub', group: 2, ops: ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'ADD', 'SUB'],
      task: 'For each pair, send out first minus second.',
      fn: function(v) { return [v[0] - v[1]]; },
      ref: 'IN\nCOPYTO 0\nIN\nCOPYTO 1\nCOPYFROM 0\nSUB 1\nOUT'},
    sum3: {id: 'sum3', name: 'Add triples', introduces: 'add-three', group: 3, ops: ['IN', 'OUT', 'COPYTO', 'COPYFROM', 'ADD', 'SUB'],
      task: 'Packets come in threes. Send out each total.',
      fn: function(v) { return [v[0] + v[1] + v[2]]; },
      ref: 'IN\nCOPYTO 0\nIN\nADD 0\nCOPYTO 0\nIN\nADD 0\nOUT'}
  };

  /** §4.11 W5 Relay: Gr 7 starts small (the medium is new), Gr 9 at exact size par. */
  var RELAY_GRADES = {
    7: {puzzles: ['pass', 'swap', 'add'], slack: 2, groups: 3, lo: 1, hi: 9, overtime: 'triple'},
    8: {puzzles: ['swap', 'add', 'triple'], slack: 1, groups: 3, lo: 0, hi: 20, overtime: 'sub'},
    9: {puzzles: ['add', 'triple', 'sub'], slack: 0, groups: 4, lo: -9, hi: 20, overtime: 'sum3'}
  };

  /** "COPYTO 0" lines → [{op, slot, line}]; errors name the line. */
  function parseRelay(text) {
    var program = [];
    var errors = [];
    String(text || '').split('\n').forEach(function(raw, i) {
      var line = raw.replace(/\/\/.*$/, '').trim();
      if (!line) {
        return;
      }
      var parts = line.toUpperCase().split(/\s+/);
      var op = parts[0];
      if (OPS.indexOf(op) === -1) {
        errors.push({line: i, text: '"' + parts[0] + '" is not a relay instruction.'});
        return;
      }
      var ins = {op: op, line: i};
      if (NEEDS_SLOT[op]) {
        var slot = Number(parts[1]);
        if (parts.length < 2 || !(slot >= 0 && slot < SLOTS) || String(slot) !== parts[1]) {
          errors.push({line: i, text: op + ' needs a floor pad: 0, 1 or 2.'});
          return;
        }
        ins.slot = slot;
      } else if (parts.length > 1) {
        errors.push({line: i, text: op + ' takes no pad number.'});
        return;
      }
      program.push(ins);
    });
    return {program: program, errors: errors};
  }

  function formatRelay(program) {
    return program.map(function(ins) {
      return ins.op + (NEEDS_SLOT[ins.op] ? ' ' + ins.slot : '');
    }).join('\n');
  }

  /**
   * Run the program once per packet group until the inbox is empty.
   * Returns {ok, outbox, steps, error, errorAt (instruction index), trace}.
   */
  function runRelay(program, inbox, opts) {
    var o = opts || {};
    var queue = (inbox || []).slice();
    var out = [];
    var pads = [null, null, null];
    var hand = null;
    var steps = 0;
    var trace = [];
    var maxSteps = o.maxSteps || 2000;
    if (!program.length) {
      return {ok: false, outbox: out, steps: 0, error: 'The program is empty.', errorAt: -1, trace: trace};
    }
    if (!program.some(function(p) { return p.op === 'IN'; })) {
      return {ok: false, outbox: out, steps: 0, error: 'Nothing takes a packet IN.', errorAt: 0, trace: trace};
    }
    var pass = 0;
    while (queue.length) {
      pass++;
      for (var pc = 0; pc < program.length; pc++) {
        var ins = program[pc];
        steps++;
        if (steps > maxSteps) {
          return {ok: false, outbox: out, steps: steps, error: 'Too many steps.', errorAt: pc, trace: trace};
        }
        var err = '';
        if (ins.op === 'IN') {
          if (!queue.length) {
            err = 'The inbox ran dry in the middle of a run.';
          } else {
            hand = queue.shift();
          }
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
        }
        trace.push({pc: pc, pass: pass, op: ins.op, slot: ins.slot, hand: hand, pads: pads.slice(),
          inbox: queue.length, outbox: out.slice(), error: err});
        if (err) {
          return {ok: false, outbox: out, steps: steps, error: err, errorAt: pc, trace: trace};
        }
      }
    }
    return {ok: true, outbox: out, steps: steps, error: '', errorAt: -1, trace: trace};
  }

  function expected(puzzle, inbox) {
    var out = [];
    for (var i = 0; i + puzzle.group <= inbox.length; i += puzzle.group) {
      out = out.concat(puzzle.fn(inbox.slice(i, i + puzzle.group)));
    }
    return out;
  }

  function relayInbox(puzzle, grade, seed, groups) {
    var spec = RELAY_GRADES[Math.max(7, Math.min(9, Number(grade) || 7))];
    var rand = rng(seed);
    var n = (groups || spec.groups) * puzzle.group;
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push(spec.lo + Math.floor(rand() * (spec.hi - spec.lo + 1)));
    }
    return out;
  }

  /** The required puzzles for a grade, each with its size cap and the shown inbox. */
  function relays(grade, seed) {
    var g = Math.max(7, Math.min(9, Number(grade) || 7));
    var spec = RELAY_GRADES[g];
    return spec.puzzles.map(function(id, i) {
      return relayFor(g, id, (Number(seed) || 1) + i * 101, i);
    });
  }

  function relayFor(grade, id, seed, index) {
    var g = Math.max(7, Math.min(9, Number(grade) || 7));
    var spec = RELAY_GRADES[g];
    var p = RELAYS[id];
    var ref = parseRelay(p.ref).program;
    var inbox = relayInbox(p, g, seed);
    var run = runRelay(ref, inbox);
    return {
      id: p.id,
      index: index,
      grade: g,
      name: p.name,
      task: p.task,
      introduces: p.introduces,
      group: p.group,
      ops: p.ops.slice(),
      inbox: inbox,
      expected: expected(p, inbox),
      sizePar: ref.length,
      speedPar: run.steps,
      cap: ref.length + spec.slack,
      slack: spec.slack,
      ref: p.ref
    };
  }

  /** Did the child's program solve the shown inbox and a hidden one? */
  function relayCheck(puzzle, program, seed) {
    var shown = runRelay(program, puzzle.inbox);
    var want = puzzle.expected;
    var res = {ok: false, size: program.length, steps: shown.steps, outbox: shown.outbox, want: want, error: shown.error,
      errorAt: shown.errorAt, trace: shown.trace, firstWrong: -1};
    if (program.length > puzzle.cap) {
      res.error = program.length + ' lines is over the limit of ' + puzzle.cap + '.';
      return res;
    }
    if (!shown.ok) {
      return res;
    }
    for (var i = 0; i < Math.max(want.length, shown.outbox.length); i++) {
      if (shown.outbox[i] !== want[i]) {
        res.firstWrong = i;
        res.error = shown.outbox[i] === undefined ? 'The outbox is short: ' + want.length + ' packets wanted.' :
            'Outbox packet ' + (i + 1) + ' is ' + shown.outbox[i] + ', not ' + want[i] + '.';
        return res;
      }
    }
    var hidden = relayInbox(RELAYS[puzzle.id], puzzle.grade, (Number(seed) || 7) ^ 0x51DE, 3);
    var hiddenRun = runRelay(program, hidden);
    var hiddenWant = expected(RELAYS[puzzle.id], hidden);
    if (!hiddenRun.ok || hiddenRun.outbox.join(',') !== hiddenWant.join(',')) {
      res.error = 'It worked on these packets but not on a fresh inbox. Use the pads, not the numbers.';
      res.hiddenFail = true;
      return res;
    }
    res.ok = true;
    return res;
  }

  /** The first line to look at for the "highlight the first wrong line" hint. */
  function relayHint(puzzle, program) {
    var ref = parseRelay(puzzle.ref).program;
    for (var i = 0; i < program.length; i++) {
      if (!ref[i] || ref[i].op !== program[i].op || (NEEDS_SLOT[ref[i].op] && ref[i].slot !== program[i].slot)) {
        var res = runRelay(program, puzzle.inbox);
        return {line: res.errorAt >= 0 ? Math.min(res.errorAt, i) : i, want: ref[i] ? ref[i].op : 'remove it'};
      }
    }
    return {line: program.length < ref.length ? program.length : -1, want: ref[program.length] ? ref[program.length].op : ''};
  }

  function relayScore(puzzle, size, steps) {
    var s = 200;
    s += size <= puzzle.sizePar ? 60 : -20 * (size - puzzle.sizePar);
    s += steps <= puzzle.speedPar ? 40 : -Math.min(60, steps - puzzle.speedPar);
    return Math.max(60, s);
  }

  // ---------------------------------------------------------------------
  // Explore.

  /** Arcade explore: fill the gap, then swap two blocks back into order. */
  var EXPLORE_ARCADE = {
    gap: {rows: ['######', '###G##', '#S..##', '######'], dir: 'E',
      program: [{op: 'move', n: 1}, {op: 'move', n: 1}, null, {op: 'move', n: 1}, {op: 'say', text: 'Water!'}],
      answer: 'left', choices: ['left', 'right', 'move']},
    swap: {rows: ['######', '#S..##', '###.##', '###G##', '######'], dir: 'E',
      program: [{op: 'move', n: 1}, {op: 'right'}, {op: 'move', n: 1}, {op: 'move', n: 1}, {op: 'move', n: 1}],
      fix: [1, 2]}
  };

  function exploreLevel(which) {
    var e = EXPLORE_ARCADE[which];
    return S().fromRows(e.rows, {moves: 'turtle', dir: e.dir, id: 'explore-' + which});
  }

  /** Studio explore: a Parsons problem. Lines carry what must run before them. */
  var PARSONS = [
    {id: 'hero', text: 'const HERO = 1;', part: 'init', needs: []},
    {id: 'x', text: 'let x = 20;', part: 'init', needs: []},
    {id: 'tic', text: 'function TIC() {', part: 'loop', needs: ['x'], why: 'TIC opens before x exists: init comes first.'},
    {id: 'move', text: '  x = x + 1;', part: 'update', needs: ['tic', 'x'], why: 'x changes before it has a value.'},
    {id: 'cls', text: '  cls(0);', part: 'draw', needs: ['tic', 'move'], why: 'Draw runs before update: the hero lags a frame.'},
    {id: 'spr', text: '  spr(HERO, x, 60);', part: 'draw', needs: ['cls', 'hero'], why: 'cls runs after spr and wipes your hero.'},
    {id: 'end', text: '}', part: 'loop', needs: ['spr'], why: 'The block closes before the drawing is done.'}
  ];

  function parsonsShuffle(seed) {
    var rand = rng(seed ^ 0xBA2);
    var order = PARSONS.map(function(l) { return l.id; });
    var out;
    do {
      out = shuffle(rand, order);
    } while (parsonsRun(out).ok);
    return out;
  }

  /** Run the lines in this order: stop at the first line that runs too early. */
  function parsonsRun(order) {
    var seen = {};
    for (var i = 0; i < order.length; i++) {
      var line = PARSONS.filter(function(l) { return l.id === order[i]; })[0];
      if (!line) {
        return {ok: false, stopAt: i, why: 'Unknown line.'};
      }
      for (var j = 0; j < line.needs.length; j++) {
        if (!seen[line.needs[j]]) {
          return {ok: false, stopAt: i, why: line.why || 'This line runs too early.'};
        }
      }
      seen[line.id] = true;
    }
    return {ok: order.length === PARSONS.length, stopAt: -1, why: order.length === PARSONS.length ? '' : 'Some lines are missing.'};
  }

  /** Studio explore 2: predict a relay's outbox, then watch it run. */
  var TRACE = {program: 'IN\nCOPYTO 0\nADD 0\nOUT', inbox: [4, 7], choices: [[4, 7], [8, 14], [11]], answer: 1};

  // ---------------------------------------------------------------------
  // CAT Desk · Network Lab (Grades 8–9).

  var HOPS = [
    {id: 'laptop', label: 'Your laptop', note: 'client'},
    {id: 'ap', label: 'Wi-Fi access point', note: 'radio to cable'},
    {id: 'switch', label: 'Switch', note: 'joins the LAN'},
    {id: 'hub', label: 'Hub server', note: 'saves progress'}
  ];

  var LANWAN = [
    {id: 'save', text: 'Saving progress to the class hub', kind: 'lan'},
    {id: 'print', text: 'Printing to the library printer', kind: 'lan'},
    {id: 'race', text: 'Market Dash between two laptops', kind: 'lan'},
    {id: 'video', text: 'Watching a video from overseas', kind: 'wan'},
    {id: 'mail', text: 'Emailing a cousin in Durban', kind: 'wan'},
    {id: 'update', text: 'Downloading a browser update', kind: 'wan'},
    {id: 'share', text: 'Opening a shared folder on the lab server', kind: 'lan'},
    {id: 'search', text: 'Searching the web', kind: 'wan'}
  ];

  var DEVICES = {
    router: 'Joins the LAN to the internet (the WAN) and picks routes.',
    switch: 'Joins wired devices inside one LAN.',
    ap: 'Turns Wi-Fi radio into cable for the switch.',
    hub: 'The class hub server: it stores everyone\'s progress.'
  };

  /** Network Lab tasks for a grade. info: {classmates, hubIp}. */
  function netlabSpec(grade, seed, info) {
    var g = Math.max(8, Math.min(9, Number(grade) || 8));
    var rand = rng((Number(seed) || 1) ^ 0x4E7);
    var o = info || {};
    var third = 10 + Math.floor(rand() * 80);
    var hubIp = o.hubIp || '192.168.1.' + third;
    var sorted = shuffle(rand, LANWAN).slice(0, g >= 9 ? 6 : 4);
    if (!sorted.some(function(c) { return c.kind === 'lan'; })) {
      sorted[0] = LANWAN[0];
    }
    if (!sorted.some(function(c) { return c.kind === 'wan'; })) {
      sorted[sorted.length - 1] = LANWAN[3];
    }
    var host = 20 + Math.floor(rand() * 60);
    var good = '192.168.1.' + host;
    var ipChoices = shuffle(rand, [
      {ip: good, ok: true},
      {ip: '192.168.2.' + host, ok: false, why: 'Different network: 192.168.2 is not 192.168.1.'},
      {ip: hubIp, ok: false, why: 'That is the hub\'s own address. Two devices can\'t share one.'},
      {ip: '192.168.1.255', ok: false, why: '.255 is the broadcast address for the whole LAN.'}
    ]);
    var lab = 'Lab-' + (2 + Math.floor(rand() * 7));
    var broken = '192.168.2.' + (30 + Math.floor(rand() * 40));
    var fixChoices = shuffle(rand, [
      {id: 'ip', label: 'Set ' + lab + ' to 192.168.1.' + broken.split('.')[3], ok: true},
      {id: 'router', label: 'Restart the router', ok: false, why: 'The router is fine: every other laptop saves.'},
      {id: 'gateway', label: 'Set the gateway to 192.168.2.1', ok: false, why: 'There is no 192.168.2.1 on this LAN.'},
      {id: 'switch', label: 'Unplug the switch', ok: false, why: 'That cuts everyone off, not just ' + lab + '.'}
    ]);
    var tasks = [
      {id: 'trace', kind: 'order', title: 'Trace a save', prompt: 'Ping the hub, then put the hops of a save in order.',
        items: shuffle(rand, HOPS.slice(1)).map(function(h) { return h.id; }), answer: ['ap', 'switch', 'hub']},
      {id: 'lanwan', kind: 'sort', title: 'LAN or WAN?', prompt: 'Sort each job: inside the school network (LAN), or out on the wide internet (WAN)?',
        cards: sorted},
      {id: 'ip', kind: 'pick', title: 'IP addresses', prompt: 'Which IP address (a laptop\'s number on the network) can a new laptop use here?',
        hubIp: hubIp, mask: '255.255.255.0', choices: ipChoices},
      {id: 'fix', kind: 'pick', title: 'Fix the broken route', prompt: lab + ' can\'t save. Pick the one fix.',
        lab: lab, labIp: broken, choices: fixChoices}
    ];
    if (g >= 9) {
      tasks.push({id: 'url', kind: 'label', title: 'Take a URL apart', prompt: 'Label each part of the address.',
        url: 'https://hub.thinka.school/class/report?week=5',
        parts: [{text: 'https://', answer: 'protocol'}, {text: 'hub.thinka.school', answer: 'domain'},
          {text: '/class/report', answer: 'path'}, {text: '?week=5', answer: 'query'}],
        labels: ['protocol', 'domain', 'path', 'query']});
    }
    return {grade: g, hubIp: hubIp, lab: lab, tasks: tasks, classmates: o.classmates || 0};
  }

  function netlabCheck(task, answer) {
    if (task.kind === 'order') {
      return {ok: answer.join(',') === task.answer.join(','),
        why: 'A save goes laptop → access point → switch → hub server, then the reply comes back.'};
    }
    if (task.kind === 'sort') {
      var wrong = task.cards.filter(function(c) { return answer[c.id] !== c.kind; });
      return {ok: !wrong.length, wrong: wrong.map(function(c) { return c.id; }),
        why: wrong.length ? '"' + wrong[0].text + '" is ' + (wrong[0].kind === 'lan' ? 'inside the school LAN.' : 'out on the WAN (the internet).') : ''};
    }
    if (task.kind === 'pick') {
      var c = task.choices.filter(function(x) { return x.ip === answer || x.id === answer; })[0];
      return {ok: !!(c && c.ok), why: c && c.why ? c.why : ''};
    }
    if (task.kind === 'label') {
      var bad = task.parts.filter(function(p, i) { return answer[i] !== p.answer; });
      return {ok: !bad.length, why: bad.length ? '"' + bad[0].text + '" is the ' + bad[0].answer + '.' : ''};
    }
    return {ok: false, why: ''};
  }

  function sameSubnet(a, b) {
    return String(a).split('.').slice(0, 3).join('.') === String(b).split('.').slice(0, 3).join('.');
  }

  // ---------------------------------------------------------------------
  // Level 1 map builder (both crews): the child's own 12×8 level.

  var MAP_W = 12;
  var MAP_H = 8;

  /** Hazards per theme (§3.4 W5: thorns, rockfall, puddles, by theme). */
  var THEME_HAZARDS = {
    'karoo-dusk': {a: 'thorns', b: 'rockfall', goal: 'windpump', wall: 'koppie'},
    'fynbos-neon': {a: 'thorns', b: 'puddle', goal: 'protea', wall: 'bush'},
    'tidepool-coral': {a: 'puddle', b: 'rockfall', goal: 'lighthouse', wall: 'rock'},
    'rooftop-rain': {a: 'puddle', b: 'rockfall', goal: 'antenna', wall: 'chimney'},
    'space-veld': {a: 'crater', b: 'rockfall', goal: 'pad', wall: 'boulder'},
    custom: {a: 'thorns', b: 'rockfall', goal: 'windpump', wall: 'koppie'}
  };

  var HAZARD_LABEL = {thorns: 'Thorns', rockfall: 'Rockfall', puddle: 'Puddle', crater: 'Crater'};
  var GOAL_LABEL = {windpump: 'Windpump', protea: 'Protea', lighthouse: 'Lighthouse', antenna: 'Antenna', pad: 'Landing pad'};

  // Map tiles use the solver legend; '~' is the theme's second hazard and
  // 'r' the rival's spawn (walkable: the rival moves in W6).
  var STARTERS = [
    {id: 'trailhead', names: {'karoo-dusk': 'Windpump run', 'fynbos-neon': 'Garden path', 'tidepool-coral': 'Rock walk',
      'rooftop-rain': 'Roof run', 'space-veld': 'Moon walk'},
      rows: ['############', '#S...#....*#', '#.#.^#.##..#', '#.#...*#..r#', '#.###.##.#.#', '#*..^......#', '####.###~.G#', '############']},
    {id: 'switchback', names: {'karoo-dusk': 'Koppie switchback', 'fynbos-neon': 'Fynbos zigzag', 'tidepool-coral': 'Tide steps',
      'rooftop-rain': 'Fire escape', 'space-veld': 'Crater zigzag'},
      rows: ['############', '#S.......^.#', '########.#*#', '#*........r#', '#.######~###', '#....^.....#', '#.##..*..#G#', '############']},
    {id: 'crossroads', names: {'karoo-dusk': 'Four roads', 'fynbos-neon': 'Bee crossing', 'tidepool-coral': 'Pool cross',
      'rooftop-rain': 'Gutter cross', 'space-veld': 'Star cross'},
      rows: ['############', '#*...#S...*#', '#.#.^#.#.#.#', '#.#........#', '#....~#.#r.#', '###.###.##.#', '#*.......^G#', '############']}
  ];

  function blankTiles() {
    var rows = [];
    for (var y = 0; y < MAP_H; y++) {
      var line = '';
      for (var x = 0; x < MAP_W; x++) {
        line += (y === 4 && x === 1) ? 'S' : ((y === 4 && x === 10) ? 'G' : '#');
      }
      rows.push(line);
    }
    return rows.join('');
  }

  function starterTiles(id) {
    var s = STARTERS.filter(function(x) { return x.id === id; })[0];
    return s ? s.rows.join('') : blankTiles();
  }

  function starterName(id, theme) {
    var s = STARTERS.filter(function(x) { return x.id === id; })[0];
    return s ? (s.names[theme] || s.names['karoo-dusk']) : 'Blank';
  }

  /** The solver's view of a cart map (hazard kinds and the rival collapse to its legend). */
  function mapLevel(tiles) {
    var t = String(tiles || '').replace(/~/g, '^').replace(/r/g, '.');
    return S().fromTiles({w: MAP_W, h: MAP_H, tiles: t}, {id: 'cart-level', moves: 'abs', requireAll: true});
  }

  /**
   * Live check for a child's map. Never a wrong attempt: it only says
   * what to fix. {ok, par, route, path, blocked, reason, counts}.
   */
  function mapCheck(tiles) {
    var t = String(tiles || '');
    var counts = {S: 0, G: 0, items: 0, hazards: 0, rivals: 0, open: 0};
    for (var i = 0; i < t.length; i++) {
      var ch = t.charAt(i);
      if (ch === 'S') {
        counts.S++;
      } else if (ch === 'G') {
        counts.G++;
      } else if (ch === '*') {
        counts.items++;
      } else if (ch === '^' || ch === '~') {
        counts.hazards++;
      } else if (ch === 'r') {
        counts.rivals++;
      }
      if (ch !== '#' && ch !== '^' && ch !== '~') {
        counts.open++;
      }
    }
    var out = {ok: false, par: 0, route: [], path: [], blocked: [], reason: '', counts: counts};
    if (t.length !== MAP_W * MAP_H) {
      out.reason = 'The map must be 12 by 8.';
      return out;
    }
    if (counts.S !== 1) {
      out.reason = counts.S ? 'Only one hero start.' : 'Place the hero\'s start.';
      return out;
    }
    if (counts.G !== 1) {
      out.reason = counts.G ? 'Only one goal.' : 'Place the goal.';
      return out;
    }
    var res = S().check(mapLevel(t));
    out.ok = res.ok;
    out.par = res.par;
    out.route = res.route;
    out.path = res.path;
    out.steps = res.steps;
    out.turns = res.turns;
    out.blocked = res.blocked;
    out.reason = res.ok ? '' : (res.reason || 'No way through yet.');
    return out;
  }

  /** Change one tile; S and G move rather than multiply. */
  function paint(tiles, x, y, ch) {
    var t = String(tiles).split('');
    var i = y * MAP_W + x;
    if (i < 0 || i >= t.length) {
      return tiles;
    }
    if (ch === 'S' || ch === 'G') {
      for (var k = 0; k < t.length; k++) {
        if (t[k] === ch) {
          t[k] = '.';
        }
      }
    }
    if ((t[i] === 'S' || t[i] === 'G') && ch !== 'S' && ch !== 'G') {
      return tiles;
    }
    t[i] = ch;
    return t.join('');
  }

  var INTRO_STEPS = [
    {id: 'title', label: 'Show the title', code: 'title();'},
    {id: 'tagline', label: 'Say the tagline', code: 'say(TAGLINE);'},
    {id: 'walk', label: 'Hero walks in', code: 'walk(3);'},
    {id: 'goal', label: 'Flash the goal', code: 'flash(GOAL);'},
    {id: 'rival', label: 'Rival appears', code: 'spawn(RIVAL);'},
    {id: 'count', label: 'Count 3-2-1', code: 'countdown(3);'},
    {id: 'go', label: 'Go!', code: 'go();'}
  ];
  var INTRO_PRESET = ['title', 'walk', 'goal', 'go'];

  function introCode(steps) {
    return ['function intro() {'].concat((steps || []).map(function(id) {
      var s = INTRO_STEPS.filter(function(x) { return x.id === id; })[0];
      return s ? '  ' + s.code : '';
    }).filter(Boolean)).concat(['}']);
  }

  /** const LEVEL1 = [...] for the Signal Console. */
  function levelCode(tiles) {
    var t = String(tiles || '');
    var rows = [];
    for (var y = 0; y < MAP_H; y++) {
      rows.push('  "' + t.substr(y * MAP_W, MAP_W) + '"');
    }
    return ['const LEVEL1 = ['].concat(rows.map(function(r, i) { return r + (i < MAP_H - 1 ? ',' : ''); })).concat(['];']);
  }

  /** The cart.level record (§8.3), ≤ 1 KB. */
  function cartLevel(tiles, theme, from, check) {
    var t = String(tiles);
    var hz = THEME_HAZARDS[theme] || THEME_HAZARDS['karoo-dusk'];
    var kinds = [];
    if (t.indexOf('^') !== -1) {
      kinds.push(hz.a);
    }
    if (t.indexOf('~') !== -1) {
      kinds.push(hz.b);
    }
    var c = check || mapCheck(t);
    return {w: MAP_W, h: MAP_H, tiles: t, hazards: kinds, goal: hz.goal, par: c.par, turns: c.turns || 0,
      collectibles: c.counts.items, rivals: c.counts.rivals, from: from || 'own', theme: theme || 'karoo-dusk',
      solvedAt: Math.floor(Date.now() / 1000)};
  }

  root.RouteBank = {
    TRAIL_GRADES: TRAIL_GRADES,
    TRAILS: TRAILS,
    OVERTIME_TRAILS: OVERTIME_TRAILS,
    MIRRORS: MIRRORS,
    RELAYS: RELAYS,
    RELAY_GRADES: RELAY_GRADES,
    OPS: OPS,
    NEEDS_SLOT: NEEDS_SLOT,
    EXPLORE_ARCADE: EXPLORE_ARCADE,
    PARSONS: PARSONS,
    TRACE: TRACE,
    HOPS: HOPS,
    LANWAN: LANWAN,
    DEVICES: DEVICES,
    MAP_W: MAP_W,
    MAP_H: MAP_H,
    THEME_HAZARDS: THEME_HAZARDS,
    HAZARD_LABEL: HAZARD_LABEL,
    GOAL_LABEL: GOAL_LABEL,
    STARTERS: STARTERS,
    INTRO_STEPS: INTRO_STEPS,
    INTRO_PRESET: INTRO_PRESET,
    hashSeed: hashSeed,
    rng: rng,
    shuffle: shuffle,
    clampGrade: clampGrade,
    mirrorRows: mirrorRows,
    toolboxFor: toolboxFor,
    buildTrail: buildTrail,
    trails: trails,
    overtimeTrail: overtimeTrail,
    allTrails: allTrails,
    blockLabel: blockLabel,
    peekCode: peekCode,
    blocksUsed: blocksUsed,
    trailScore: trailScore,
    trailOops: trailOops,
    exploreLevel: exploreLevel,
    parseRelay: parseRelay,
    formatRelay: formatRelay,
    runRelay: runRelay,
    expected: expected,
    relayInbox: relayInbox,
    relays: relays,
    relayFor: relayFor,
    relayCheck: relayCheck,
    relayHint: relayHint,
    relayScore: relayScore,
    parsonsShuffle: parsonsShuffle,
    parsonsRun: parsonsRun,
    netlabSpec: netlabSpec,
    netlabCheck: netlabCheck,
    sameSubnet: sameSubnet,
    blankTiles: blankTiles,
    starterTiles: starterTiles,
    starterName: starterName,
    mapLevel: mapLevel,
    mapCheck: mapCheck,
    paint: paint,
    introCode: introCode,
    levelCode: levelCode,
    cartLevel: cartLevel
  };
})(typeof window !== 'undefined' ? window : globalThis);
