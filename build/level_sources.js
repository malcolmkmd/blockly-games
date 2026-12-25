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
 * the Grade 7 Signal Relays with jumps) is registered below. Weeks 7–8 add theirs with register(): tides (Tide
 * puzzles) and launch (Signal Tower lamps, the Gremlin). Any file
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

const SOURCES = [maze, lessons13, route, planner, reboot];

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
