/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Every maze / path / grid level source in the repo, and how to load it
 * in Node for `make test-levels` (build/test_levels.js).
 * docs/plans/gr4-9-term1-plan.md §4.12.
 *
 * A source is {id, label, files: [paths that define grid levels], load()}.
 * load() returns tracks: [{id, label, levels: [entry]}], in play order.
 * An entry is:
 *   {id, level (a ThinkaSolver level), introduces, decisions,
 *    blocks: [block types the intended program uses],
 *    checks: [fn(entry, result) → '' or a failure reason],
 *    allowRepeat: 'why this repeat is on purpose',
 *    relay: {...} (Signal Relay puzzles, checked by running, not solving)}
 *
 * Week 6 (planner: Fynbos Garden bot puzzles and their explore garden, and
 * the Grade 7 Signal Relays with jumps) and Week 7 (tides: Tide puzzles
 * for Gr 4–6 and the Signal Console loop exercises for Gr 7–9) are
 * registered below, and so is Week 8 (launch: the Signal Tower lamp grids
 * for Gr 4–6 and the Gremlin's seeded bugs on every starter Level 1). Any file
 * under appengine/ that defines a grid map and isn't listed in a source's
 * `files` fails the test, so a new game can't skip the check.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const Solver = require(path.join(ROOT, 'appengine', 'common', 'thinka_solver.js'));

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

/** Run browser files in a fresh realm with the solver available. */
function sandbox(files, extra) {
  const store = {};
  const box = Object.assign({
    console,
    localStorage: {
      getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem(k, v) { store[k] = String(v); },
      removeItem(k) { delete store[k]; },
    },
  }, extra || {});
  box.window = box;
  vm.createContext(box);
  vm.runInContext(read('appengine/common/thinka_solver.js'), box);
  for (const rel of files) {
    vm.runInContext(read(rel), box);
  }
  return box;
}

function plain(x) {
  return JSON.parse(JSON.stringify(x));
}

// ---------------------------------------------------------------------------
// 1. Blockly Maze (Grades 1–9 authored curriculum).

const maze = {
  id: 'maze',
  label: 'Blockly Maze (appengine/maze/src/levels.js)',
  files: ['appengine/maze/src/levels.js'],
  load() {
    const M = require('./test_maze_levels.js');
    const tracks = [];
    for (const {stage, unit} of M.Levels.allUnits()) {
      if (!unit.levels.length) continue;
      const levels = [];
      unit.levels.forEach((data, i) => {
        const id = stage + '/' + unit.id + '/' + (i + 1);
        const level = Solver.fromMaze(data, {id: id});
        const recorded = M.SOLUTIONS[id];
        const entry = {
          id: id,
          level: level,
          blocks: [],
          // The maze's own program search: a program from this toolbox, inside
          // maxBlocks, that reaches the flag (and every gem) without crashing.
          checks: [(e) => {
            const program = (recorded && M.passes(data, recorded)) ? recorded : M.findPass(data);
            if (!program) {
              return 'no program from this toolbox fits the cap of ' + data.maxBlocks + ' blocks';
            }
            e.blocks = Array.from(new Set(flat(program).map((s) => s.op))).sort();
            e.program = program;
            return '';
          }, () => {
            for (const extra of data.validateMaps || []) {
              const lv = Solver.fromMaze(Object.assign({}, data, {map: extra}), {id: id + ' (validate map)'});
              if (!Solver.solve(lv).ok) return 'a validate map has no route';
            }
            return '';
          }],
        };
        // §4.12.3: a loop level must not fit its cap without the loop block.
        if (/repeat|loop/.test(unit.id) && !data.startXml) {
          entry.checks.push(() => {
            const tb = data.toolbox.filter((t) => !/repeat|forever/.test(t));
            return M.findPass(Object.assign({}, data, {toolbox: tb})) ?
                'fits its cap of ' + data.maxBlocks + ' without a loop, so it does not teach the loop' : '';
          });
        }
        entry.introduces = data.introduces;
        if (data.practice) {
          entry.allowRepeat = data.practice;
        }
        if (data.startXml) {
          entry.allowRepeat = 'debugging levels hand over broken code; the twist is the bug, not the map';
          entry.introduces = 'debug';
        }
        levels.push(entry);
      });
      tracks.push({id: 'maze ' + stage + '/' + unit.id, label: 'Stage ' + stage + ' · ' + unit.name, levels: levels});
    }
    return tracks;
  },
};

function flat(program) {
  const out = [];
  for (const step of program || []) {
    out.push(step);
    if (step.body) out.push(...flat(step.body));
    if (step.elseBody) out.push(...flat(step.elseBody));
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Grades 1–3 lessons: Karoo Trails (sequence.js) boards, the garden path
//    (algorithm.js), and every lesson link into a Maze level (sequence,
//    algorithm, loops, outline). The lessons themselves are not changed by
//    Grades 4–9 work; these checks keep their trails honest.

function boardEntry(id, spec, introduces, opts) {
  const o = opts || {};
  const level = Solver.fromBoard(spec, {id: id});
  return {
    id: id,
    level: level,
    introduces: introduces,
    blocks: ['arrow'],
    allowRepeat: o.allowRepeat,
    checks: (o.checks || []),
  };
}

function walks(spec, steps) {
  const level = Solver.fromBoard(spec, {});
  let x = level.start.x;
  let y = level.start.y;
  for (const s of steps) {
    const d = Solver.ABS.indexOf(s);
    const nx = x + Solver.DX[d];
    const ny = y + Solver.DY[d];
    if (nx < 0 || ny < 0 || nx >= level.w || ny >= level.h || level.cells[ny * level.w + nx] === Solver.WALL) {
      return false;
    }
    x = nx;
    y = ny;
  }
  return x === level.goal.x && y === level.goal.y;
}

const lessons13 = {
  id: 'lessons-g1-3',
  label: 'Grades 1–3 lessons (sequence.js, algorithm.js, loops.js)',
  files: ['appengine/lessons/sequence.js', 'appengine/lessons/algorithm.js', 'appengine/lessons/loops.js'],
  load() {
    const box = sandbox(['appengine/lessons/sequence.js']);
    const plans = plain(box.ThinkaSequence.plans);
    const tracks = [];
    for (const band of ['foundation', 'intermediate', 'senior']) {
      const p = plans[band];
      const levels = [
        boardEntry('sequence ' + band + ' arrows', p.scene2, 'one-arrow'),
        boardEntry('sequence ' + band + ' predict', p.predict, 'predict', {checks: [
          () => walks(p.predict, p.predict.good) ? '' : 'the "good" path does not reach the windpump',
          () => !walks(p.predict, p.predict.bad) ? '' : 'the "bad" path reaches the windpump too',
        ]}),
        boardEntry('sequence ' + band + ' program', p.program, band === 'foundation' ? 'turn' : 'program', {checks: [
          () => walks(p.program, p.program.steps) ? '' : 'the answer steps do not reach the charger',
          () => {
            const best = Solver.solve(Solver.fromBoard(p.program, {}));
            return best.steps === p.program.steps.length ? '' : 'the answer is ' + p.program.steps.length + ' steps but the shortest is ' + best.steps;
          },
        ]}),
        boardEntry('sequence ' + band + ' bug', p.program, 'debug', {
          allowRepeat: 'the debug scene replays the program trail with one swapped step on purpose',
          checks: [() => {
            const fixed = p.bug.shown.slice();
            fixed[p.bug.fixIndex] = p.bug.fixTo;
            if (walks(p.program, p.bug.shown)) return 'the buggy steps already reach the charger';
            return walks(p.program, fixed) ? '' : 'the fixed steps do not reach the charger';
          }],
        }),
      ];
      tracks.push({id: 'karoo ' + band, label: 'Karoo Trails explainer · ' + band, levels: levels});
    }
    // Fynbos Garden: plan then run A → B → C along a straight bed.
    tracks.push({id: 'garden path', label: 'Fynbos Garden plan', levels: [
      {id: 'algorithm garden1', level: Solver.fromRows(['S.G'], {moves: 'abs', id: 'garden1'}), introduces: 'plan', blocks: ['tap']},
    ]});
    // Lesson links into the Maze must name a real, solvable level.
    const M = require('./test_maze_levels.js');
    const links = [];
    for (const rel of ['appengine/lessons/sequence.js', 'appengine/lessons/algorithm.js', 'appengine/lessons/loops.js',
      'appengine/lessons/outline.js']) {
      for (const m of read(rel).matchAll(/maze\.html\?stage=(\d+)&unit=([a-z-]+)&level=(\d+)/g)) {
        links.push({rel: rel, stage: Number(m[1]), unit: m[2], n: Number(m[3])});
      }
    }
    const seen = new Set();
    const linkLevels = [];
    for (const l of links) {
      const key = l.stage + '/' + l.unit + '/' + l.n;
      if (seen.has(key)) continue;
      seen.add(key);
      const data = M.Levels.resolve(l.stage, l.unit, l.n);
      linkLevels.push({
        id: 'link ' + key + ' (' + path.basename(l.rel) + ')',
        level: data ? Solver.fromMaze(data, {id: key}) : null,
        allowRepeat: 'lesson links are not a sequence',
        missing: !data,
      });
    }
    tracks.push({id: 'lesson maze links', label: 'Lesson links into Maze', levels: linkLevels, noRepeatCheck: true});
    return tracks;
  },
};

// ---------------------------------------------------------------------------
// 3. Week 5 Karoo Trails (Gr 4–6) and Signal Relays (Gr 7–9), module route.

const SEEDS = Number(process.env.THINKA_LEVEL_SEEDS) || 200;

function trailEntry(t, Bank) {
  const toolbox = t.toolbox;
  return {
    id: t.id + ' v' + t.variant + ' ' + t.mirror,
    level: t.level,
    introduces: t.introduces,
    blocks: Solver.programFor(t.route, toolbox).map((b) => (b.op === 'move' && b.n > 1 ? 'moveN' : b.op))
        .filter((v, i, a) => a.indexOf(v) === i).sort(),
    checks: [
      () => t.solvable ? '' : 'no route',
      () => t.steps <= Bank.TRAIL_GRADES[t.grade].maxSteps ? '' :
          'route is ' + t.steps + ' steps, over the Grade ' + t.grade + ' limit of ' + Bank.TRAIL_GRADES[t.grade].maxSteps,
      () => t.level.w === Bank.TRAIL_GRADES[t.grade].w && t.level.h === Bank.TRAIL_GRADES[t.grade].h ? '' :
          'grid is ' + t.level.w + '×' + t.level.h + ', not the Grade ' + t.grade + ' grid',
      () => t.cap - t.par === Bank.TRAIL_GRADES[t.grade].slack ? '' : 'slack is ' + (t.cap - t.par),
      // The program built from the solver's route runs on the lesson's own runner.
      () => Solver.run(t.level, Solver.programFor(t.route, toolbox)).ok ? '' : 'the par program does not run clean',
      () => t.index !== 0 || t.turns === 1 ? '' : 'trail 1 should have exactly one turn',
      () => t.index !== 1 || t.turns >= 2 ? '' : 'trail 2 should have several turns',
      () => t.index !== 2 || (t.level.items.length > 0 || t.level.cells.indexOf(Solver.HAZARD) !== -1) ? '' :
          'trail 3 needs a hazard or a collectible',
    ],
  };
}

function relayEntry(p, Bank) {
  return {
    id: p.id + ' (Gr ' + p.grade + ')',
    level: null,
    introduces: p.introduces,
    relay: p,
    solution: {moves: Bank.parseRelay(p.ref).program.map((i) => i.op + (i.slot !== undefined ? i.slot : '')),
      steps: p.sizePar, turns: 0},
    checks: [() => {
      // Reference solution on 50 random inboxes, at the published pars.
      const ref = Bank.parseRelay(p.ref).program;
      if (ref.length !== p.sizePar) return 'reference size ' + ref.length + ' is not the size par ' + p.sizePar;
      if (p.cap < p.sizePar) return 'cap ' + p.cap + ' is under the size par';
      for (let s = 1; s <= 50; s++) {
        const inbox = Bank.relayInbox(Bank.RELAYS[p.id], p.grade, s * 7919);
        const run = Bank.runRelay(ref, inbox);
        const want = Bank.expected(Bank.RELAYS[p.id], inbox);
        if (!run.ok || run.outbox.join(',') !== want.join(',')) return 'reference fails on inbox ' + inbox.join(',');
        const perGroup = run.steps / (inbox.length / p.group);
        if (perGroup !== p.sizePar) return 'speed is not size × groups';
      }
      const shown = Bank.runRelay(ref, p.inbox);
      return shown.steps === p.speedPar ? '' : 'speed par ' + p.speedPar + ' but the reference takes ' + shown.steps;
    }],
  };
}

const route = {
  id: 'route',
  label: 'Week 5 route: Karoo Trails Gr 4–6 + Signal Relays Gr 7–9',
  files: ['appengine/lessons/route-bank.js'],
  load() {
    const box = sandbox(['appengine/lessons/route-bank.js']);
    const Bank = box.RouteBank;
    const tracks = [];
    for (const g of [4, 5, 6]) {
      // Authored order (every variant), then sampled seeds.
      for (let v = 0; v < 2; v++) {
        tracks.push({id: 'trails gr' + g + ' variant ' + v, label: 'Karoo Trails · Gr ' + g + ' · authored',
          levels: Bank.TRAILS[g].map((slot, i) => trailEntry(Bank.buildTrail(g, slot, i, v, 0), Bank))});
      }
      for (let seed = 1; seed <= SEEDS; seed++) {
        tracks.push({id: 'trails gr' + g + ' seed ' + seed, label: 'Karoo Trails · Gr ' + g + ' · seeds', seeded: true,
          levels: Bank.trails(g, seed).map((t) => trailEntry(t, Bank))
              .concat([Object.assign(trailEntry(Bank.overtimeTrail(g, seed), Bank), {overtime: true})])});
      }
    }
    for (const g of [7, 8, 9]) {
      for (let seed = 1; seed <= 20; seed++) {
        const list = Bank.relays(g, seed).map((p) => relayEntry(p, Bank));
        const ot = Bank.relayFor(g, Bank.RELAY_GRADES[g].overtime, seed + 999, 3);
        list.push(Object.assign(relayEntry(ot, Bank), {overtime: true}));
        tracks.push({id: 'relays gr' + g + ' seed ' + seed, label: 'Signal Relays · Gr ' + g, seeded: seed > 1, levels: list});
      }
    }
    // Map builder starter layouts must be finishable before a child edits them.
    tracks.push({id: 'level 1 starters', label: 'Level 1 starter layouts', noRepeatCheck: true,
      levels: Bank.STARTERS.map((s) => ({id: 'starter ' + s.id, level: Bank.mapLevel(Bank.starterTiles(s.id))}))});
    return tracks;
  },
};

// ---------------------------------------------------------------------------
// 4. Week 6 Fynbos Garden bot puzzles (Gr 4–6), module planner. Each puzzle
//    is a solver level (beds are collectibles the bot must reach) plus test
//    gardens where the `?` / `!` / `%` beds change. The par plan (the
//    solver's route with one block per bed) must pass every garden inside
//    the cap, and a decision puzzle must fail without its `if`.

function gardenEntry(p, Bank) {
  const spec = Bank.GARDEN_GRADES[p.grade];
  return {
    id: p.id + ' v' + p.variant + ' ' + p.mirror,
    level: p.level,
    introduces: p.introduces,
    decisions: p.decisions,
    blocks: Bank.blocksUsed(p.program),
    solution: {actions: p.route, steps: p.steps, turns: p.turns, blocks: Bank.blocksUsed(p.program)},
    checks: [
      () => p.solvable ? '' : 'no route through every bed to the tank',
      () => p.level.w === spec.w && p.level.h === spec.h ? '' : 'grid is ' + p.level.w + '×' + p.level.h + ', not the Grade ' + p.grade + ' grid',
      () => p.steps <= spec.maxSteps ? '' : 'route is ' + p.steps + ' steps, over the Grade ' + p.grade + ' limit of ' + spec.maxSteps,
      () => p.cap - p.par === spec.slack ? '' : 'slack is ' + (p.cap - p.par) + ', not ' + spec.slack,
      () => p.program.length === p.par && p.par <= p.cap ? '' : 'the par plan does not fit the cap',
      () => {
        const all = Bank.runAll(p, p.program);
        return all.ok ? '' : 'the par plan fails ' + 'ABC'.charAt(all.first) + ': ' + all.results[all.first].reason;
      },
      () => p.gardens.length === (p.decisions ? Math.max(2, p.gardens.length) : 1) ? '' : 'a decision puzzle needs two or more test gardens',
      // §4.12.3 for decisions: without the `if` (always or never acting) some garden fails.
      () => !p.decisions || Bank.needsDecision(p) ? '' : 'solvable without an if, so it does not teach the decision',
      // Every distractor rule card fails at least one garden.
      () => {
        for (const rule of p.rules) {
          const used = p.program.filter((b) => b.op === 'if').map((b) => b.rule);
          if (used.indexOf(rule) !== -1) continue;
          const swapped = p.program.map((b) => (b.op === 'if' ? {op: 'if', rule: rule} : b));
          if (Bank.runAll(p, swapped).ok) return 'the distractor "' + rule + '" also passes every garden';
        }
        return '';
      },
      () => p.index !== 0 || p.grade === 6 || !p.decisions ? '' : 'puzzle 1 is a plain plan below Grade 6',
      () => p.grade !== 4 || p.index === 2 || p.overtime || !p.decisions ? '' : 'Grade 4 decides in puzzle 3 only',
    ],
  };
}

// Week 6 Grade 7 Signal Relays with jumps: run once from the top, so the
// reference must loop with JUMP. Checked by running, like the W5 relays.
function jumpEntry(p, Bank) {
  const ref = Bank.parseJump(p.ref, p.ops);
  return {
    id: p.id + ' (Gr 7 jumps)',
    level: null,
    introduces: p.introduces,
    relay: p,
    solution: {moves: ref.program.map((i) => i.op + (i.slot !== undefined ? i.slot : '') + (i.label ? ':' + i.label : '')),
      steps: p.sizePar, turns: 0},
    checks: [
      () => ref.errors.length ? 'reference does not parse: ' + ref.errors[0].text : '',
      () => ref.program.length === p.sizePar ? '' : 'reference size ' + ref.program.length + ' is not the size par ' + p.sizePar,
      () => p.cap - p.sizePar === Bank.JUMP_GRADES[7].slack ? '' : 'slack is ' + (p.cap - p.sizePar),
      () => ref.program.some((i) => i.op === 'JUMP') ? '' : 'the reference never jumps back, so it does not teach the loop',
      () => {
        for (let s = 1; s <= 50; s++) {
          const inbox = Bank.jumpInbox(p.id, s * 7919);
          const run = Bank.runJump(ref, inbox, p.pads);
          if (!run.ok || run.outbox.join(',') !== Bank.JUMP_RELAYS[p.id].fn(inbox).join(',')) return 'reference fails on inbox ' + inbox.join(',');
        }
        const shown = Bank.runJump(ref, p.inbox, p.pads);
        return shown.steps === p.speedPar ? '' : 'speed par ' + p.speedPar + ' but the reference takes ' + shown.steps;
      },
      // The starter in the editor must not already solve it.
      () => Bank.jumpCheck(p, p.starter, 1).ok ? 'the starter program already solves it' : '',
    ],
  };
}

const planner = {
  id: 'planner',
  label: 'Week 6 planner: Fynbos Garden Gr 4–6 + Jump Relays Gr 7',
  files: ['appengine/lessons/planner-bank.js'],
  load() {
    const box = sandbox(['appengine/lessons/route-bank.js', 'appengine/lessons/planner-bank.js']);
    const Bank = box.PlannerBank;
    const tracks = [];
    for (const g of [4, 5, 6]) {
      for (let v = 0; v < 2; v++) {
        tracks.push({id: 'gardens gr' + g + ' variant ' + v, label: 'Fynbos Garden · Gr ' + g + ' · authored',
          levels: Bank.GARDENS[g].map((slot, i) => gardenEntry(Bank.buildGarden(g, slot, i, v, 0), Bank))});
      }
      for (let seed = 1; seed <= SEEDS; seed++) {
        const ot = Object.assign(Bank.overtimeGarden(g, seed), {overtime: true});
        tracks.push({id: 'gardens gr' + g + ' seed ' + seed, label: 'Fynbos Garden · Gr ' + g + ' · seeds', seeded: true,
          levels: Bank.gardens(g, seed).map((p) => gardenEntry(p, Bank)).concat([Object.assign(gardenEntry(ot, Bank), {overtime: true})])});
      }
    }
    for (let seed = 1; seed <= 20; seed++) {
      const list = Bank.jumpRelays(7, seed).map((p) => jumpEntry(p, Bank));
      list.push(Object.assign(jumpEntry(Bank.overtimeJump(7, seed), Bank), {overtime: true}));
      tracks.push({id: 'jump relays gr7 seed ' + seed, label: 'Signal Relays with jumps · Gr 7', seeded: seed > 1, levels: list});
    }
        // The explore garden: one bed, two gardens, and only "if dry → water" passes both.
    const ex = Bank.exploreRulePuzzle();
    tracks.push({id: 'planner explore', label: 'Fynbos Garden explore', noRepeatCheck: true, levels: [{
      id: 'explore rule', level: ex.level, introduces: 'if', blocks: ['if'],
      checks: [() => {
        const pass = Bank.EXPLORE_RULE.cards.filter((c) => Bank.runAll(ex, Bank.exploreRuleProgram(c)).ok).map((c) => c.id);
        return pass.join() === Bank.EXPLORE_RULE.answer ? '' : 'cards that pass both gardens: ' + (pass.join(', ') || 'none');
      }],
    }]});
    return tracks;
  },
};

// ---------------------------------------------------------------------------
// 4b. Week 7 Tidepool Coast (module tides). Tide puzzles (Gr 4–6): the map
//     is the channel the par program walks, so the par plan solves it; the
//     cap (par + the grade's slack) must sit below the shortest plan with
//     no loop at all (§4.12.3), the plan may only use the puzzle's toolbox,
//     and Gr 6 nests its loops. Signal Console loops (Gr 7–9): each
//     exercise's reference program matches itself and its own invariant on
//     the machine's MAX, the starter does not pass, and the line cap is
//     below a loop-free version.

function tideEntry(p, Bank) {
  const spec = Bank.TIDE_GRADES[p.grade];
  const used = Bank.blocksUsed(p.program);
  return {
    id: p.id + ' v' + p.variant + ' ' + p.mirror + ' j' + p.jitter,
    level: p.level,
    introduces: p.introduces,
    blocks: used,
    solution: {moves: Bank.loopTokens(p.program), steps: p.steps, turns: p.turns, blocks: used},
    checks: [
      () => p.fits ? '' : 'the par program walks off the Grade ' + p.grade + ' grid',
      () => p.solvable ? '' : 'no route through every sea star to the rock pool',
      () => p.level.w === spec.w && p.level.h === spec.h ? '' : 'grid is ' + p.level.w + '×' + p.level.h + ', not the Grade ' + p.grade + ' grid',
      () => p.cap - p.par === spec.slack ? '' : 'slack is ' + (p.cap - p.par) + ', not ' + spec.slack,
      () => p.par === Bank.countBlocks(p.program) && p.par <= p.cap ? '' : 'the par plan does not fit the cap',
      () => {
        const run = Bank.runTide(p, p.program);
        return run.ok ? '' : 'the par plan fails: ' + run.reason;
      },
      () => Bank.hasLoop(p.program) ? '' : 'the par plan has no loop',
      // §4.12.3: the cap can't be met without the week's loop block.
      () => p.loopFree > p.cap ? '' : 'fits its cap of ' + p.cap + ' with ' + p.loopFree + ' blocks and no loop, so it does not teach the loop',
      () => used.every((k) => p.toolbox.blocks.indexOf(k) !== -1) ? '' : 'the par plan uses a block outside the toolbox (' + used.join(', ') + ')',
      () => p.depth <= spec.depth ? '' : 'loops nest ' + p.depth + ' deep; Grade ' + p.grade + ' allows ' + spec.depth,
      () => p.grade !== 6 || p.depth === 2 ? '' : 'a Grade 6 tide puzzle should nest its loops',
      () => p.introduces !== 'forever' || (used.indexOf('forever') !== -1 && used.indexOf('repeat') === -1) ? '' : 'the forever puzzle must use forever, not a count',
      () => !p.animate || Bank.runTide(p, Bank.parseProg(Bank.progText(p.program).replace(/ ?X/g, ''))).reason === 'slide' ? '' :
          'a two-frame walk passes without next frame',
      () => p.stars > 0 ? '' : 'no sea stars to collect',
    ],
  };
}

function consoleEntry(c, Bank) {
  return {
    id: c.id + ' (Gr ' + c.grade + ', MAX ' + c.max + ')',
    level: null,
    introduces: c.introduces,
    relay: c,
    solution: {moves: Bank.lineCount(c.ref) + ' lines ' + c.id, steps: c.refLines, turns: 0},
    checks: [
      () => {
        const run = Bank.runConsole(c.ref, {frames: c.frames, consts: c.consts, watch: c.watch, seed: c.seed});
        return run.ok ? c.verify(run) : 'the reference crashes: ' + run.error;
      },
      () => Bank.consoleCheck(c, c.ref).ok ? '' : 'the reference does not pass its own check',
      () => Bank.consoleCheck(c, c.starter).ok ? 'the starter already passes' : '',
      () => /\bfor\s*\(/.test(c.ref) ? '' : 'the reference has no for loop',
      () => c.loopFree > c.cap ? '' : 'a loop-free version (' + c.loopFree + ' lines) fits the cap of ' + c.cap,
      () => c.cap - c.refLines === Bank.CONSOLE_GRADES[c.grade].slack ? '' : 'line slack is ' + (c.cap - c.refLines),
    ],
  };
}

const tides = {
  id: 'tides',
  label: 'Week 7 tides: Tide puzzles Gr 4–6 + console loops Gr 7–9',
  files: ['appengine/lessons/tides-bank.js', 'appengine/lessons/tides.js'],
  load() {
    const box = sandbox(['appengine/lessons/route-bank.js', 'appengine/lessons/tides-bank.js']);
    const Bank = box.TidesBank;
    const tracks = [];
    for (const g of [4, 5, 6]) {
      for (let v = 0; v < 2; v++) {
        for (let m = 0; m < 4; m++) {
          tracks.push({id: 'tides gr' + g + ' variant ' + v + ' mirror ' + m, label: 'Tidepool Coast · Gr ' + g + ' · authored',
            levels: Bank.TIDES[g].map((slot, i) => tideEntry(Bank.buildTide(g, slot, i, v, m, 4), Bank))
                .concat([Object.assign(tideEntry(Bank.buildTide(g, Bank.OVERTIME_TIDES[g], 3, 0, m, 4), Bank), {overtime: true})])});
        }
      }
      for (let seed = 1; seed <= SEEDS; seed++) {
        tracks.push({id: 'tides gr' + g + ' seed ' + seed, label: 'Tidepool Coast · Gr ' + g + ' · seeds', seeded: true,
          levels: Bank.tides(g, seed).map((p) => tideEntry(p, Bank))
              .concat([Object.assign(tideEntry(Bank.overtimeTide(g, seed), Bank), {overtime: true})])});
      }
    }
    for (const g of [7, 8, 9]) {
      for (const machine of [{maxEntities: 12}, {maxEntities: 24}, {maxEntities: 48}]) {
        for (let seed = 1; seed <= 8; seed++) {
          const list = Bank.consoles(g, seed, machine).map((c) => consoleEntry(c, Bank));
          list.push(Object.assign(consoleEntry(Bank.overtimeConsole(g, seed, machine), Bank), {overtime: true}));
          tracks.push({id: 'console gr' + g + ' max ' + machine.maxEntities + ' seed ' + seed, label: 'Signal Console loops · Gr ' + g,
            seeded: seed > 1, levels: list});
        }
      }
    }
    // The explore staircase: the unrolled plan has 12 blocks, the fold has 5.
    const ex = Bank.exploreChunk();
    tracks.push({id: 'tides explore', label: 'Tidepool Coast explore', noRepeatCheck: true, levels: [{
      id: 'explore chunk', level: ex.level, introduces: 'repeat', blocks: ['repeat'],
      checks: [
        () => Bank.runTide(ex, ex.program).ok ? '' : 'the folded plan does not reach the pool',
        () => Bank.runTide(ex, ex.unrolled).ok ? '' : 'the unrolled plan does not reach the pool',
        () => ex.unrolled.length === Bank.EXPLORE_CHUNK.chunk * Bank.EXPLORE_CHUNK.times ? '' : 'the unrolled plan is not chunk × times',
        () => Bank.chunkTap(Bank.EXPLORE_CHUNK.chunk).ok && !Bank.chunkTap(0).ok ? '' : 'the chunk tap answer is wrong',
      ],
    }]});
    return tracks;
  },
};

// ---------------------------------------------------------------------------
// 4c. Week 8 Fix-it Depot → Signal Tower (module launch). Tower Run lamps
//     (Gr 4–6) that are grids: lamp 5 programs a route (par from the
//     solver, cap = par + the grade's slack, at least three runs), lamp 6
//     picks the shortest plan that still works (the detour works and is
//     longer; from Gr 5 a shorter broken plan stops early), lamp 8 finds
//     the buggy step (the bug walks into a rock inside that step; the fix
//     reaches the goal). The Gremlin (explore and Fix it, Gr 4–6) on every
//     starter Level 1 and theme: the cart's own program passes all its
//     tests, every seeded bug makes one fail, and the grade gets the bugs
//     §4.11 W8 names.

function lampLevel(rows, id) {
  return Solver.fromRows(rows, {moves: 'abs', requireAll: true, id: id});
}

const launch = {
  id: 'launch',
  label: 'Week 8 launch: Signal Tower lamps Gr 4–6 + the Gremlin',
  files: ['appengine/lessons/launch-bank.js', 'appengine/lessons/launch.js'],
  load() {
    const box = sandbox(['appengine/lessons/precision-bank.js', 'appengine/lessons/keyline-bank.js', 'appengine/lessons/route-bank.js',
      'appengine/lessons/planner-bank.js', 'appengine/lessons/tides-bank.js', 'appengine/lessons/launch-bank.js']);
    const L = box.LaunchBank;
    const tracks = [];
    const towerSeeds = Math.min(SEEDS, 120);
    for (const g of [4, 5, 6]) {
      const spec = L.TRAIL_LAMP[g];
      for (let seed = 1; seed <= towerSeeds; seed++) {
        const lamps = L.tower(g, seed, {title: 'Dune Dash'});
        const trail = lamps[4];
        const plan = lamps[5];
        const bug = lamps[7];
        const levels = [];
        levels.push({
          id: 'gr' + g + ' seed ' + seed + ' lamp 5 trail', level: lampLevel(trail.rows, 'lamp5-' + g + '-' + seed), introduces: 'route', blocks: ['arrows'],
          checks: [
            (e, res) => res && res.steps === trail.par ? '' : 'par ' + trail.par + ' is not the solver\'s ' + (res && res.steps),
            () => trail.cap - trail.par === spec.slack ? '' : 'slack is ' + (trail.cap - trail.par) + ', not ' + spec.slack,
            () => L.walkAbs(trail.rows, trail.route).ok ? '' : 'the par route does not reach the goal',
            () => L.runsOf(trail.route).length >= 3 ? '' : 'the route has fewer than three runs',
            () => trail.par >= spec.minSteps && trail.par <= spec.maxSteps ? '' : 'route length ' + trail.par + ' is outside the grade range',
            () => trail.rows.length === spec.h && trail.rows[0].length === spec.w ? '' : 'grid is not ' + spec.w + '×' + spec.h,
            () => (trail.rows.join('').split('*').length - 1) === spec.items ? '' : 'collectibles do not match the grade',
            () => L.lampCheck(trail, trail.route).ok && !L.lampCheck(trail, trail.route.slice(0, -1)).ok ? '' : 'lampCheck does not judge the route',
          ],
        });
        const short = plan.plans.filter((p) => p.id === 'short')[0];
        const long = plan.plans.filter((p) => p.id === 'long')[0];
        const broken = plan.plans.filter((p) => p.id === 'broken')[0];
        levels.push({
          id: 'gr' + g + ' seed ' + seed + ' lamp 6 plan', level: lampLevel(plan.rows, 'lamp6-' + g + '-' + seed), introduces: 'shorter-plan', blocks: ['arrows'],
          decisions: 1,
          checks: [
            () => L.walkAbs(plan.rows, short.moves).ok ? '' : 'the short plan fails',
            () => long && L.walkAbs(plan.rows, long.moves).ok && long.moves.length > short.moves.length ? '' : 'the long plan fails or is not longer',
            () => g === 4 || (broken && !L.walkAbs(plan.rows, broken.moves).ok && broken.moves.length < short.moves.length) ? '' : 'the broken plan works or is not shorter',
            () => g !== 4 || plan.plans.length === 2 ? '' : 'Grade 4 compares two working plans',
          ],
        });
        const moves = L.expand(bug.steps);
        const run = L.walkAbs(bug.rows, moves);
        const before = L.expand(bug.steps.slice(0, bug.answer)).length;
        levels.push({
          id: 'gr' + g + ' seed ' + seed + ' lamp 8 bug', level: lampLevel(bug.rows, 'lamp8-' + g + '-' + seed), introduces: 'debug', blocks: ['arrows'],
          allowRepeat: 'the bug lamp may reuse a map shape: the twist is the bug, not the map',
          checks: [
            () => !run.ok && run.bump ? '' : 'the buggy steps do not stop at a rock',
            () => run.step >= before && run.step < before + bug.steps[bug.answer].n ? '' : 'the stop is not inside the buggy step',
            () => L.walkAbs(bug.rows, L.expand(bug.fixed)).ok ? '' : 'the fixed steps do not reach the goal',
            () => bug.steps.filter((s2, i) => s2.dir !== bug.fixed[i].dir).length === 1 ? '' : 'more than one step differs',
          ],
        });
        tracks.push({id: 'tower gr' + g + ' seed ' + seed, label: 'Signal Tower lamps · Gr ' + g, seeded: seed > 1, levels: levels});
      }
    }
    // The Gremlin on every starter Level 1, in every theme.
    const themes = ['karoo-dusk', 'fynbos-neon', 'tidepool-coral', 'rooftop-rain', 'space-veld'];
    const rules = [{win: 'collect-all', enemy: 'patrol', points: 10}, {win: 'survive', enemy: 'chase', points: 25}, {win: 'reach-goal', enemy: 'bounce', points: 5}];
    for (const starter of box.RouteBank.STARTERS) {
      const tiles = box.RouteBank.starterTiles(starter.id);
      themes.forEach((theme, ti) => {
        const cart = {title: 'Gremlin test', theme: theme, level: {tiles: tiles}, rules: rules[ti % 3]};
        const levels = [];
        for (const g of [4, 5, 6]) {
          for (const phase of ['explore', 'fixit']) {
            for (let seed = 1; seed <= 6; seed++) {
              const p = L.seedArcade(cart, g, seed, phase);
              const want = phase === 'explore' ? 1 : (g === 4 ? 1 : 2);
              levels.push({
                id: starter.id + ' ' + theme + ' gr' + g + ' ' + phase + ' seed ' + seed, level: null, introduces: 'debug',
                checks: [
                  () => L.runArcade(p.original, p.meta).ok ? '' : 'the cart\'s own program fails: ' + L.runArcade(p.original, p.meta).fail.why,
                  () => p.bugs.length === want ? '' : p.bugs.length + ' bugs seeded, want ' + want,
                  () => !L.runArcade(p.rows, p.meta).ok ? '' : 'the bugged program still passes',
                  () => p.meta.ownLevel ? '' : 'the Gremlin did not use the child\'s own level',
                  () => phase === 'explore' || g < 5 || p.bugs.some((b) => b.kind === 'offbyone') ? '' : 'Grade ' + g + ' needs a loop count off by one',
                  () => phase === 'explore' || g < 6 || p.bugs.some((b) => b.kind === 'compare' || b.kind === 'collision') ? '' : 'Grade 6 needs a comparison or collision bug',
                  () => phase === 'fixit' || ['swap', 'missing'].indexOf(p.bugs[0].kind) !== -1 ? '' : 'the explore bug is not a swapped or missing step',
                ],
              });
            }
          }
        }
        tracks.push({id: 'gremlin ' + starter.id + ' ' + theme, label: 'The Gremlin · Gr 4–6 carts', noRepeatCheck: true, levels: levels});
      });
    }
    return tracks;
  },
};

// ---------------------------------------------------------------------------
// 5. Fix-it Depot grid jobs (reboot 3.1–3.3): generated crack boards.

const reboot = {
  id: 'reboot',
  label: 'Fix-it Depot grid jobs (appengine/reboot/jobs.js)',
  files: ['appengine/reboot/jobs.js', 'appengine/reboot/engine.js'],
  load() {
    const box = sandbox(['appengine/reboot/jobs.js']);
    const J = box.RebootJobs;
    const tracks = [];
    const grids = J.jobs.filter((j) => j.type === 'grid');
    for (let seed = 1; seed <= SEEDS; seed++) {
      const levels = grids.map((job) => {
        const pack = J.content(job, seed);
        const cols = job.wide ? 10 : 5;
        const rows = job.wide ? 5 : 3;
        const cracks = pack.cracks || [1, 2, 3];
        const lines = [];
        for (let y = 0; y < rows; y++) {
          let line = '';
          for (let x = 0; x < cols; x++) {
            const i = y * cols + x;
            const crack = (job.fix && cracks.indexOf(i) !== -1) || (!job.fix && i === 4);
            line += i === 0 ? 'S' : (crack ? '*' : '.');
          }
          lines.push(line);
        }
        // The goal is "fix enough cracks"; model it as reaching the last one.
        const flatLines = lines.join('');
        const last = flatLines.lastIndexOf('*');
        const g = lines.map((l, y) => l.split('').map((c, x) => (y * cols + x === last ? 'G' : c)).join(''));
        const need = job.fix ? (job.tiles || 3) : 1;
        const level = Solver.fromRows(g, {moves: 'abs', id: job.id, requireAll: true});
        return {id: 'job ' + job.id, level: level, introduces: job.idea, blocks: ['arrows'],
          checks: [() => (flatLines.split('*').length - 1) >= need ? '' : 'fewer cracks than the job needs']};
      });
      tracks.push({id: 'reboot grids seed ' + seed, label: 'Fix-it Depot grid jobs', seeded: seed > 1, levels: levels});
    }
    return tracks;
  },
};

const w56Phaser = {
  id: 'w56-phaser',
  label: 'Weeks 5–6 Phaser 3 missions (appengine/lessons/w56-phaser.js)',
  files: ['appengine/lessons/w56-phaser.js'],
  load() {
    const box = sandbox(['appengine/lessons/w56-phaser.js']);
    const tracks = [];
    for (const week of [5, 6]) {
      for (const tier of ['junior', 'middle', 'senior']) {
        const list = box.ThinkaW56Phaser.missionsFor(week, tier);
        tracks.push({
          id: 'w' + week + '-' + tier,
          label: 'Week ' + week + ' Phaser (' + tier + ')',
          levels: list.map((m, i) => {
            const rows = [];
            for (let y = 0; y < m.rows; y++) {
              let row = '';
              for (let x = 0; x < m.cols; x++) {
                if (m.start.x === x && m.start.y === y) row += 'S';
                else if (m.goal.x === x && m.goal.y === y) row += 'G';
                else if (m.obstacles.some((o) => o.x === x && o.y === y)) row += '#';
                else row += '.';
              }
              rows.push(row);
            }
            const level = Solver.fromRows(rows, {moves: 'abs', id: 'w' + week + '-' + tier + '-' + (i + 1)});
            return {
              id: m.title,
              level: level,
              introduces: week === 6 ? 'algorithm' : 'sequence',
              blocks: ['arrows'],
              checks: [() => {
                const delta = {U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0]};
                let x = m.start.x, y = m.start.y;
                for (const d of m.solution) {
                  x += delta[d][0]; y += delta[d][1];
                  if (x < 0 || y < 0 || x >= m.cols || y >= m.rows) return 'solution walks off board';
                  if (m.obstacles.some((o) => o.x === x && o.y === y)) return 'solution hits obstacle';
                }
                return (x === m.goal.x && y === m.goal.y) ? '' : 'solution does not end at goal';
              }],
            };
          }),
        });
      }
    }
    return tracks;
  },
};

const mazeWorlds = {
  id: 'maze-worlds',
  label: 'Maze Worlds + Bonus Levels 11–15 (appengine/maze-phaser.js)',
  files: ['appengine/maze-phaser.js'],
  load() {
    const box = sandbox(['appengine/maze-phaser.js']);
    const M = box.ThinkaMazePhaser;
    function pathSolution(res) {
      const dirs = res.path.slice(1).map((p) => p.dir || 'R');
      let turns = 0;
      for (let i = 1; i < dirs.length; i++) {
        if (dirs[i] !== dirs[i - 1]) turns++;
      }
      return {moves: dirs.join(''), steps: res.steps, turns: turns};
    }
    const bonusTrack = {
      id: 'maze-worlds-bonus',
      label: 'Maze Worlds Bonus Levels 11–15 (Keys/Doors & Teleporters)',
      levels: M.BONUS_LEVELS.map((lv) => {
        const res = M.solveMaze(lv.grid);
        return {
          id: lv.id,
          level: null,
          introduces: lv.id,
          blocks: ['move', 'turn'],
          solution: pathSolution(res),
          checks: [
            () => res.solvable ? '' : 'bonus level is unsolvable: ' + res.reason,
            () => res.steps >= 4 ? '' : 'too short: ' + res.steps + ' steps',
            () => res.starsCount >= 2 ? '' : 'needs at least 2 collectible stars',
            () => (res.hasKeyDoor || res.hasTeleporter) ? '' : 'bonus level must use key/door or teleporter',
          ],
        };
      }),
    };
    const classicTrack = {
      id: 'maze-worlds-classic',
      label: 'Maze Worlds Levels 1–10',
      levels: M.CLASSIC_WORLDS_LEVELS.map((lv) => {
        const res = M.solveMaze(lv.grid);
        return {
          id: 'world-lv-' + lv.level,
          level: null,
          introduces: 'world-lv-' + lv.level,
          blocks: ['move', 'turn'],
          solution: pathSolution(res),
          checks: [
            () => res.solvable ? '' : 'level is unsolvable: ' + res.reason,
            () => res.starsCount >= 1 ? '' : 'needs at least 1 collectible star',
          ],
        };
      }),
    };
    return [classicTrack, bonusTrack];
  },
};

// Thinka Quest (the 3D world, Cycle 9; was "Thinka Bot's 3D Maze"): its own
// rules (heights, jump, pick up, press button). Here each level's stored
// solution runs through the game's simulator and the no-repeat check runs;
// the full proof (data checks, an independent solver, debugging starters,
// the target) is build/quest_check.js, which `make test-levels` also runs.
// Thinka Quest (the 3D world, Cycle 9; was "Thinka Bot's 3D Maze"): its own
// rules (heights, jump, pick up, press button). Here each level's stored
// solution runs through the game's simulator and the no-repeat check runs,
// one track per section (Cycle 15). A level ported from the 2D maze
// (`ports: 2d:...`) is compared on its 2D original's map and carries the
// original's declared twist or practice reason, so a one-for-one port
// passes exactly when the 2D unit does. The full proof (data checks, an
// independent solver, debugging starters, the target) is
// build/quest_check.js, which `make test-levels` also runs.
const maze3d = {
  id: 'maze3d',
  label: "Thinka Quest (quest/*.txt packed into appengine/maze3d/quest-data.js)",
  files: ['appengine/maze3d/levels.js'],
  load() {
    const M = require(path.join(ROOT, 'appengine', 'maze3d', 'levels.js'));
    const Mz = require('./test_maze_levels.js');
    function flatTypes(list) {
      const out = [];
      (list || []).forEach((b) => {
        if (b.type === 'repeat') {
          for (let i = 0; i < b.count; i++) out.push.apply(out, flatTypes(b.body));
        } else {
          out.push(b.type);
        }
      });
      return out;
    }
    function original(ref) {
      const m = /^2d:(\d+)\/([a-z-]+)\/(\d+)$/.exec(ref || '');
      return m ? Mz.Levels.resolve(Number(m[1]), m[2], Number(m[3])) : null;
    }
    return M.SECTIONS.filter((sec) => sec.levels.length).map((sec) => ({
      id: 'maze3d ' + sec.id,
      label: 'Thinka Quest · ' + sec.name,
      levels: M.sectionLevels(sec.id).map((lv) => {
        const res = M.simulate(lv, M.clone(lv.solution));
        const acts = flatTypes(lv.solution);
        const from = original((lv.ports || [])[0]);
        const entry = {
          id: 'maze3d-' + lv.id,
          level: from ? Solver.fromMaze(from, {id: 'maze3d-' + lv.id}) : null,
          // A fix-it level's twist is what it mixes in (Fix the path: a jump).
          introduces: lv.debug ? 'debug: ' + lv.concepts.join(' ') : (lv.newBlock || lv.concept),
          blocks: Array.from(new Set(acts)),
          solution: {moves: acts.map((a) => a.charAt(0)).join(''), steps: acts.filter((a) => a === 'forward' || a === 'jump').length,
            turns: acts.filter((a) => a === 'left' || a === 'right').length, blocks: acts},
          checks: [
            () => res.pass ? '' : 'stored solution does not win: ' + res.reason,
            () => M.countBlocks(lv.solution) <= lv.par ? '' : 'solution is over the target',
            () => !lv.debug || !M.simulate(lv, M.clone(lv.starter)).pass ? '' : 'the debugging level starts solved',
          ],
        };
        if (from) {
          entry.introduces = from.startXml ? 'debug' : from.introduces;
          if (from.practice) entry.allowRepeat = from.practice;
          if (from.startXml) entry.allowRepeat = 'debugging levels hand over broken code; the twist is the bug, not the map';
        }
        return entry;
      }),
    }));
  },
};

const SOURCES = [maze, lessons13, route, planner, tides, launch, reboot, w56Phaser, mazeWorlds, maze3d];

/** Weeks 6–8: register({id, label, files, load}) before running test_levels. */
function register(source) {
  if (!source || !source.id || typeof source.load !== 'function') {
    throw new Error('level source needs id and load()');
  }
  SOURCES.push(source);
  return source;
}

/** Files under appengine/ that look like they define grid levels. */
function gridFiles() {
  const out = [];
  const skip = /third-party|generated|node_modules/;
  // A Maze map, a crack-board job, a lesson board, or rows of a text map
  // (they start with a wall '#'; sprite rows start with '.' or a digit).
  const looks = /\bmap:\s*\[\s*\[|^\s*[^/*\s].*\btiles\s*:\s*\d|\bcols:\s*\d+,\s*rows:\s*\d+|rows:\s*\[\s*'#[#.SG^~*0-9a-eA-Er]{3,}'/m;
  function walk(dir) {
    for (const name of fs.readdirSync(path.join(ROOT, dir))) {
      const rel = path.join(dir, name);
      if (skip.test(rel)) continue;
      const stat = fs.statSync(path.join(ROOT, rel));
      if (stat.isDirectory()) {
        walk(rel);
      } else if (/\.js$/.test(name) && looks.test(read(rel))) {
        out.push(rel.split(path.sep).join('/'));
      }
    }
  }
  walk('appengine');
  return out.sort();
}

module.exports = {SOURCES, register, gridFiles, sandbox, Solver};
