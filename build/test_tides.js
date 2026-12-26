#!/usr/bin/env node
/**
 * Week 7 Tidepool Coast (module tides) model checks: the per-grade ramp
 * Gr 4–9 (§4.11 W7), the tide-puzzle runner and its loop-necessity rule
 * (the cap can't be met without a loop, §4.12.3), hints, scores and Peek
 * at the code; the Signal Console sandbox (refused words, loop guards,
 * crashes) and the console loop / collision exercises per grade with the
 * W1 machine's MAX; the CAT Survey Loop (question quality, answer types,
 * Gr 9 sampling bias and misleading charts, cleaning, COUNTIF, AVERAGE,
 * the decision); the spawn rhythm, animation frames and bonus twist with
 * their simulation and the Studio Crew's game code; the cart v0.3 save;
 * and the Grade 6 / Grade 7 split in outline, loader, catalog and module
 * (Grades 1–3 keep loops.js).
 * Run: node build/test_tides.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const store = {};
const sandbox = {
  console,
  localStorage: {
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; },
  },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
['appengine/common/thinka_solver.js', 'appengine/lessons/route-bank.js', 'appengine/lessons/tides-bank.js',
  'appengine/lessons/art/tides-art.js', 'appengine/common/thinka_cart.js', 'appengine/lessons/outline.js',
  'appengine/lessons/tides.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});

const B = sandbox.TidesBank;
const Cart = sandbox.ThinkaCart;
const Tides = sandbox.ThinkaTides;
const RB = sandbox.RouteBank;
const S = sandbox.ThinkaSolver;
// The model runs in its own vm realm, so compare plain JSON copies.
const plain = (x) => JSON.parse(JSON.stringify(x));
const deepEq = (a, b, msg) => assert.deepStrictEqual(plain(a), plain(b), ...(msg ? [msg] : []));
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

// ---------------------------------------------------------------------------
// Per-grade ramp across Grades 4–9 (§4.11 W7).

test('Arcade Crew tide dials: Gr 4 → 5 one grid up, move n and forever, Gr 5 → 6 the cart grid, nested loops, Peek (§4.11 W7)', () => {
  const g = B.TIDE_GRADES;
  deepEq([4, 5, 6].map((n) => [g[n].w, g[n].h]), [[8, 6], [10, 7], [12, 8]]);
  deepEq([4, 5, 6].map((n) => g[n].slack), [3, 2, 1], 'slack +3, +2, +1');
  deepEq([4, 5, 6].map((n) => [g[n].moveN, g[n].peek, g[n].depth]), [[false, false, 1], [true, false, 1], [true, true, 2]]);
  deepEq(B.toolboxFor(4, B.TIDES[4][0]).blocks, ['move', 'left', 'right', 'repeat'], 'Gr 4: repeat n only');
  const f = B.toolboxFor(5, B.TIDES[5][2]);
  assert.ok(f.forever && !f.repeat && f.moveN, 'Gr 5 puzzle 3: forever, no count');
  const a = B.toolboxFor(6, B.TIDES[6][2]);
  assert.ok(a.frame && a.repeat && !a.moveN, 'Gr 6 puzzle 3: next frame and single steps');
});

test('three tide puzzles per grade, each introducing one new thing; overtime combines two', () => {
  deepEq(B.tides(4, 1).map((p) => p.introduces), ['repeat', 'count', 'patrol']);
  deepEq(B.tides(5, 1).map((p) => p.introduces), ['repeat-move-n', 'count', 'forever']);
  deepEq(B.tides(6, 1).map((p) => p.introduces), ['nested', 'nested-count', 'animate']);
  deepEq([4, 5, 6].map((g) => B.overtimeTide(g, 1).introduces), ['repeat+both-turns', 'forever+lanes', 'animate+nested']);
  assert.ok(B.tides(5, 1)[1].level.cells.indexOf(S.HAZARD) !== -1, 'Gr 5 crab waves have crab burrows');
  assert.ok(B.tides(6, 1).every((p) => p.depth === 2), 'every Gr 6 puzzle nests its loops');
  assert.ok(B.tides(4, 1).concat(B.tides(5, 1)).every((p) => p.depth === 1), 'Gr 4–5 keep loops side by side');
  // Patrols of 4–6 steps in Gr 4 (§4.11): the loop body.
  B.tides(4, 7).forEach((p) => {
    const body = p.program.filter((b) => b.body)[0].body;
    assert.ok(body.length >= 1 && body.length <= 6, p.id + ' body ' + body.length);
  });
});

test('Studio Crew: Gr 7 three console loops (up to 8 entities); Gr 8 timed spawns capped by the W1 machine + collect; Gr 9 waves + safe removal', () => {
  deepEq(B.consoles(7, 1).map((c) => c.id), ['c7-draw', 'c7-move', 'c7-hit']);
  deepEq(B.consoles(7, 1).map((c) => c.introduces), ['array-loop', 'update-loop', 'collision']);
  assert.ok(B.consoles(7, 1).every((c) => c.entities <= 8));
  deepEq(B.consoles(8, 1, {maxEntities: 12}).map((c) => c.id), ['c8-spawn', 'c8-collect']);
  deepEq(B.consoles(9, 1).map((c) => c.introduces), ['spawn-wave', 'remove-safely']);
  deepEq([12, 24, 48].map((m) => B.consoleFor(8, 'c8-spawn', 1, {maxEntities: m}).consts.MAX), [12, 24, 48], 'MAX is the W1 machine\'s maxEntities');
  assert.strictEqual(B.maxFor(null), 24, 'no machine: a mid-range default');
  deepEq([7, 8, 9].map((g) => B.CONSOLE_GRADES[g].slack), [3, 2, 1], 'line slack tightens each grade');
});

test('the tides module decides the crew by grade, never by band (Gr 6 Arcade, Gr 7 Studio)', () => {
  const M = sandbox.ThinkaModules.tides;
  const ids = (list) => list.map((s) => s.id);
  deepEq(ids(M.scenes('intermediate', 6)), ['chunk', 'beam']);
  deepEq(ids(M.scenes('senior', 6)), ['chunk', 'beam'], 'a Grade 6 with a senior band is still Arcade Crew');
  deepEq(ids(M.exercise('senior', 6)), ['tide1', 'tide2', 'tide3', 'twist']);
  deepEq(ids(M.scenes('intermediate', 7)), ['tic', 'array'], 'a Grade 7 with an intermediate band is Studio Crew');
  deepEq(ids(M.exercise('intermediate', 7)), ['loop1', 'loop2', 'loop3', 'twist'], 'Grade 7 has no CAT Desk');
  deepEq(ids(M.exercise('senior', 8)), ['loop1', 'loop2', 'survey', 'tally', 'twist']);
  deepEq(ids(M.exercise('senior', 9)), ['loop1', 'loop2', 'survey', 'tally', 'twist']);
  deepEq(ids(M.exercise('', 4)), ['tide1', 'tide2', 'tide3', 'twist']);
  deepEq([4, 5, 6, 7, 8, 9].map((g) => Tides.crew(g)), ['Arcade Crew', 'Arcade Crew', 'Arcade Crew', 'Studio Crew', 'Studio Crew', 'Studio Crew']);
  assert.strictEqual(typeof M.overtime, 'function');
  assert.strictEqual(M.wipe, true);
});

test('t1w7 routes Gr 1–3 to loops, Gr 4–6 to the Arcade Crew and Gr 7–9 to the Studio Crew', () => {
  const lesson = sandbox.ThinkaLessons.lessonByWeek(7);
  assert.strictEqual(lesson.player, 'loops', 'Grades 1–3 keep loops.js');
  assert.strictEqual(lesson.world, 'coast');
  const tr = (g) => sandbox.ThinkaLessons.trackForGrade(lesson, g);
  deepEq([1, 2, 3].map((g) => tr(g).player), ['loops', 'loops', 'loops']);
  deepEq([4, 5, 6].map((g) => [tr(g).player, tr(g).crew]), [['tides', 'arcade'], ['tides', 'arcade'], ['tides', 'arcade']]);
  deepEq([7, 8, 9].map((g) => [tr(g).player, tr(g).crew]), [['tides', 'studio'], ['tides', 'studio'], ['tides', 'studio']]);
  const catalog = fs.readFileSync(path.join(ROOT, 'appengine/common/progress_catalog.json'), 'utf8');
  const block = catalog.slice(catalog.indexOf('"t1w7"'), catalog.indexOf('"t1w8"'));
  assert.ok(/"early": \{"grades": \[1, 3\], "player": "loops"\}/.test(block));
  assert.ok(/"arcade": \{"grades": \[4, 6\], "player": "tides"\}/.test(block));
  assert.ok(/"studio": \{"grades": \[7, 9\], "player": "tides"\}/.test(block));
  const bonus = fs.readFileSync(path.join(ROOT, 'appengine/lessons/bonus-trails.js'), 'utf8');
  assert.ok(/week=7&overtime=1&grade=/.test(bonus), 'Keep going for Grades 4–9 opens a tides overtime round');
});

test('the loader sends ?grade=6 and ?grade=7 to tides and ?grade=2 to loops', () => {
  const src = fs.readFileSync(path.join(ROOT, 'appengine/lessons/load.js'), 'utf8');
  const world = {console, THINKA_LESSONS: sandbox.THINKA_LESSONS, ThinkaLessons: sandbox.ThinkaLessons, localStorage: sandbox.localStorage};
  world.window = world;
  vm.createContext(world);
  vm.runInContext(src, world);
  const at = (search) => {
    world.location = {search: search};
    return world.ThinkaLessonLoader.resolveSlug();
  };
  assert.strictEqual(at('?week=7&grade=1').slug, 'loops');
  assert.strictEqual(at('?week=7&grade=3').slug, 'loops');
  assert.strictEqual(at('?week=7&grade=4').slug, 'tides');
  assert.strictEqual(at('?week=7&grade=6').slug, 'tides');
  assert.strictEqual(at('?week=7&grade=7').slug, 'tides');
  assert.strictEqual(at('?week=7&grade=9').slug, 'tides');
  assert.strictEqual(at('?week=7').slug, 'loops', 'no grade: the Grades 1–3 default');
  const files = world.ThinkaLessonLoader.MODULE_FILES.tides;
  ['common/thinka_cart.js', 'common/thinka_solver.js', 'lessons/kit-os.js', 'lessons/route-bank.js', 'lessons/art/route-art.js',
    'lessons/tides-bank.js', 'lessons/art/tides-art.js', 'lessons/tides.js'].forEach((f) => assert.ok(files.includes(f), f));
  assert.ok(files.indexOf('lessons/tides-bank.js') < files.indexOf('lessons/tides.js'));
  assert.ok(/tides: \['kit-os', 'precision', 'keyline', 'route', 'planner'\]/.test(src), 'tides borrows the W2–W6 stylesheets');
});

// ---------------------------------------------------------------------------
// Tide puzzles: solver, runner and the loop-necessity rule.

test('every seeded tide puzzle: the par plan reaches the pool inside the cap, and no loop-free plan fits (200 seeds × Gr 4–6)', () => {
  for (const g of [4, 5, 6]) {
    for (let seed = 1; seed <= 200; seed++) {
      const list = B.tides(g, seed).concat([B.overtimeTide(g, seed)]);
      list.forEach((p) => {
        assert.ok(p.fits && p.solvable, p.id + ' seed ' + seed + ' solvable');
        const run = B.runTide(p, p.program);
        assert.ok(run.ok, p.id + ' seed ' + seed + ': ' + run.reason);
        assert.strictEqual(run.collected, run.items, 'every sea star');
        assert.strictEqual(p.cap - p.par, B.TIDE_GRADES[g].slack);
        assert.ok(p.loopFree > p.cap, p.id + ' seed ' + seed + ': loop-free ' + p.loopFree + ' vs cap ' + p.cap);
        // The loop-free count is the solver's own: the shortest route, folded with move n where allowed.
        const lf = S.check(Object.assign({}, p.level, {toolbox: {moveN: p.toolbox.moveN}, cap: {}}));
        assert.ok(lf.solvable && lf.steps === p.steps);
        assert.ok(B.blocksUsed(p.program).every((k) => p.toolbox.blocks.indexOf(k) !== -1), 'toolbox only');
      });
    }
  }
});

test('the runner: rocks bump, crab burrows block, a count too small stops short, too big walks past the pool', () => {
  const p = B.buildTide(4, B.TIDES[4][1], 1, 0, 0, 4);
  const prog = plain(p.program);
  assert.ok(B.runTide(p, prog).ok);
  const less = plain(prog);
  less[0].times--;
  assert.strictEqual(B.runTide(p, less).reason, 'short');
  const more = plain(prog);
  more[0].times++;
  const past = B.runTide(p, more);
  assert.strictEqual(past.reason, 'past');
  assert.match(past.text, /kept going/);
  const bump = B.runTide(p, [{op: 'left'}, {op: 'move', n: 1}]);
  assert.strictEqual(bump.reason, 'bump');
  assert.strictEqual(bump.failAt, '1');
  // A crab burrow is never walkable.
  const burrow = {level: S.fromRows(['S^G'], {moves: 'turtle', dir: 'E'}), animate: false};
  assert.strictEqual(B.runTide(burrow, [{op: 'move', n: 1}]).reason, 'crab');
  assert.ok(B.tides(5, 3)[1].level.cells.indexOf(S.HAZARD) !== -1, 'crab waves have burrows');
  // Every sea star counts: add one off the channel and the same walk leaves it behind.
  const noStar = Object.assign({}, p, {level: Object.assign({}, p.level, {items: p.level.items.concat([{x: 0, y: 0, order: 0}])})});
  assert.strictEqual(B.runTide(noStar, prog).reason, 'items');
});

test('forever stops at the rock pool; a forever that never moves is caught; nested loops run inside out', () => {
  const f = B.tides(5, 4)[2];
  assert.strictEqual(f.program[0].op, 'forever');
  const run = B.runTide(f, f.program);
  assert.ok(run.ok && run.steps === f.steps, 'it walks exactly to the pool');
  assert.strictEqual(B.runTide(f, [{op: 'forever', body: [{op: 'right'}]}]).reason, 'forever');
  const n = B.tides(6, 2)[0];
  assert.strictEqual(B.depthOf(n.program), 2);
  assert.ok(B.runTide(n, n.program).ok);
  // Flattened, the nested plan is the same walk.
  const flat = [];
  (function unroll(list) {
    list.forEach((b) => {
      if (b.op === 'repeat') {
        for (let r = 0; r < b.times; r++) unroll(b.body);
      } else flat.push(b);
    });
  })(n.program);
  assert.ok(B.runTide(n, flat).ok);
  assert.ok(B.countBlocks(flat) > n.cap, 'and far over the cap without the loops');
});

test('the two-frame walk: next frame after every step, never two in a row', () => {
  const a = B.tides(6, 5)[2];
  assert.ok(a.animate);
  assert.ok(B.runTide(a, a.program).ok);
  const noFlip = B.parseProg(B.progText(a.program).replace(/ ?X/g, ''));
  assert.strictEqual(B.runTide(a, noFlip).reason, 'slide');
  assert.match(B.FAIL_TEXT.slide, /next frame after every step/);
  const twice = B.parseProg(B.progText(a.program).replace('X', 'X X'));
  assert.strictEqual(B.runTide(a, twice).reason, 'flip');
  const frames = B.runTide(a, a.program).trace.filter((t) => t.flip).map((t) => t.frame);
  assert.ok(frames.every((f, i) => f === (i % 2 ? 0 : 1)), 'the frame alternates 1, 0, 1, …');
});

test('the "repeating chunk" hint names the first block that differs and the chunk; score rewards par', () => {
  const p = B.tides(5, 3)[1];
  const wrong = plain(p.program);
  wrong[0].times++;
  const h = B.tideHint(p, wrong);
  assert.strictEqual(h.path, '0');
  assert.strictEqual(h.want.times, p.program[0].times);
  deepEq(h.chunk, p.program[0].body.map(B.blockLabel));
  assert.ok(p.chunkCells.length >= 3, 'the chunk\'s cells light on the board');
  assert.ok(B.tideHint(p, p.program).ok);
  assert.ok(B.tideScore(5, 5, 1) > B.tideScore(5, 7, 1), 'par beats over par');
  assert.ok(B.tideScore(5, 5, 1) > B.tideScore(5, 5, 3), 'fewer runs score more');
});

test('Grade 6 Peek at the code turns repeat into for loops (nested ones too) and forever into while', () => {
  deepEq(B.peekCode(B.parseProg('2[3[F L] F2]')), ['for (let i = 0; i < 2; i++) {', '  for (let j = 0; j < 3; j++) {', '    move();', '    turnLeft();', '  }',
    '  move(2);', '}']);
  deepEq(B.peekCode(B.parseProg('*[F X R]')), ['while (!atRockPool()) {', '  move();', '  nextFrame();', '  turnRight();', '}']);
});

test('programs parse, print, count and compress the same way the screen shows them', () => {
  const p = B.parseProg('2[3[F L F R] F2] R');
  assert.strictEqual(B.progText(p), '2[3[F L F R] F2] R');
  assert.strictEqual(B.countBlocks(p), 8);
  deepEq(B.blocksUsed(p), ['left', 'move', 'moveN', 'repeat', 'right']);
  deepEq(B.loopTokens(B.parseProg('3[F2 L]')), ['x3(', 'F2', 'L', ')']);
  deepEq(B.mirrorProg(B.parseProg('2[F L]'), B.MIRRORS[1]), B.parseProg('2[F R]'), 'a single flip swaps turns');
  deepEq(B.mirrorProg(B.parseProg('2[F L]'), B.MIRRORS[3]), B.parseProg('2[F L]'), 'a half turn keeps them');
  // The program box rows: the loop, its body indented, the end cap, the caret inside the loop.
  const rows = Tides.programRows(B.parseProg('2[F L]'), {list: '0', index: 2}).join('');
  assert.ok(/data-head="1"/.test(rows) && /--d:1/.test(rows) && /td-cap--repeat/.test(rows) && /td-caret" style="--d:1"/.test(rows));
});

test('explore: the pattern starts again at block 5; the lighthouse jobs need repeat, forever and every', () => {
  const ex = B.exploreChunk();
  assert.strictEqual(ex.unrolled.length, 12);
  assert.ok(B.runTide(ex, ex.program).ok && B.runTide(ex, ex.unrolled).ok, 'folded and unrolled walk the same steps');
  assert.strictEqual(B.countBlocks(ex.program), 5);
  assert.ok(B.chunkTap(4).ok);
  assert.ok(!B.chunkTap(0).ok && !B.chunkTap(2).ok && !B.chunkTap(8).ok);
  assert.match(B.chunkTap(2).why, /move, turn left/);
  deepEq(B.BEAM_CARDS.map((c) => [c.id, c.answer]), [['sweep', 'forever'], ['horn', 'repeat'], ['crab', 'every']]);
  B.BEAM_CARDS.forEach((c) => {
    assert.ok(B.beamCheck(c.id, c.answer).ok);
    B.BEAM_LOOPS.filter((l) => l.id !== c.answer).forEach((l) => {
      const r = B.beamCheck(c.id, l.id);
      assert.ok(!r.ok && r.why.length > 10, c.id + ' with ' + l.id + ' is explained');
    });
  });
});

// ---------------------------------------------------------------------------
// Signal Console sandbox and the loop / collision exercises.

test('the console refuses while, Math.random, arrows and globals; every for needs braces; TIC() must stay', () => {
  const tic = (body) => 'let x = 0;\nfunction TIC() {\n' + body + '\n}';
  assert.match(B.compileConsole(tic('  while (x < 3) { x++; }')).why, /"while" is not allowed.*for loop/);
  assert.match(B.compileConsole(tic('  x = Math.random();')).why, /rnd\(n\)/);
  assert.match(B.compileConsole(tic('  const f = () => 1;')).why, /not allowed/);
  assert.match(B.compileConsole(tic('  window.x = 1;')).why, /"window" is not allowed/);
  assert.strictEqual(B.compileConsole(tic('  // while we wait\n  x++;')).ok, true, 'a word in a comment is fine');
  assert.strictEqual(B.compileConsole(tic('  print("do it", 1, 1, 2);')).ok, true, 'a word in a string is fine');
  assert.match(B.compileConsole(tic('  for (let i = 0; i < 3; i++) x++;')).why, /\{ \} after for/);
  assert.match(B.compileConsole('let x = 0;').why, /function TIC\(\)/);
  assert.strictEqual(B.compileConsole(tic('  x = x +')).ok, false, 'a syntax error is reported');
});

test('a loop that never stops is caught inside one frame; a crash past the end of an array is explained', () => {
  const run = B.runConsole('function TIC() {\n  for (let i = 0; i >= 0; i++) {\n  }\n}', {frames: 2});
  assert.ok(!run.ok && /5000 times in one frame/.test(run.error));
  const crash = B.runConsole('let a = [{x: 1}];\nfunction TIC() {\n  for (let i = 0; i <= a.length; i++) {\n    spr(1, a[i].x, 0);\n  }\n}', {frames: 2});
  assert.ok(!crash.ok && /index past the end/.test(crash.error), crash.error);
  assert.strictEqual(crash.line, 3, 'the crash names its line');
  const r1 = B.runConsole('let v = 0;\nfunction TIC() {\n  v = rnd(100);\n}', {frames: 3, seed: 5, watch: ['v']});
  const r2 = B.runConsole('let v = 0;\nfunction TIC() {\n  v = rnd(100);\n}', {frames: 3, seed: 5, watch: ['v']});
  deepEq(r1.frames.map((f) => f.state.v), r2.frames.map((f) => f.state.v), 'rnd() is seeded: the same run every time');
});

test('every console exercise: the reference passes frame by frame, the starter does not, and a loop-free version breaks the line cap', () => {
  for (const g of [7, 8, 9]) {
    for (const machine of [{maxEntities: 12}, {maxEntities: 24}, {maxEntities: 48}]) {
      for (let seed = 1; seed <= 6; seed++) {
        B.consoles(g, seed, machine).concat([B.overtimeConsole(g, seed, machine)]).forEach((c) => {
          const ref = B.runConsole(c.ref, {frames: c.frames, consts: c.consts, watch: c.watch, seed: c.seed});
          assert.ok(ref.ok, c.id + ': ' + ref.error);
          assert.strictEqual(c.verify(ref), '', c.id + ' invariant');
          assert.ok(B.consoleCheck(c, c.ref).ok, c.id + ' reference');
          assert.ok(!B.consoleCheck(c, c.starter).ok, c.id + ' starter must not pass');
          assert.ok(c.loopFree > c.cap, c.id + ' loop-free ' + c.loopFree + ' vs cap ' + c.cap);
          assert.ok(B.lineCount(c.starter) <= c.cap, c.id + ' starter fits the cap');
        });
      }
    }
  }
});

test('console diagnostics: 8 spr lines instead of a loop break the cap; spawning past MAX; splicing while counting up skips a star', () => {
  const draw = B.consoleFor(7, 'c7-draw', 1);
  const unrolled = draw.ref.replace(/  for \(let i = 0; i < crabs\.length; i\+\+\) \{\n {4}spr\(CRAB, crabs\[i\]\.x, crabs\[i\]\.y\);\n {2}\}/,
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => '  spr(CRAB, crabs[' + i + '].x, crabs[' + i + '].y);').join('\n'));
  assert.ok(B.runConsole(unrolled, {frames: 2}).ok, 'the unrolled version draws the crabs');
  const res = B.consoleCheck(draw, unrolled);
  assert.ok(res.over && /over the limit of/.test(res.why), 'but needs more lines than the cap allows');
  const spawn = B.consoleFor(8, 'c8-spawn', 1, {maxEntities: 12});
  const noCap = B.consoleCheck(spawn, spawn.ref.replace(' && crabs.length < MAX', ''));
  assert.ok(!noCap.ok && /over your machine's MAX of 12/.test(noCap.why), noCap.why);
  const late = B.consoleCheck(spawn, spawn.ref.replace('t % SPAWN === 0', 't % 20 === 0'));
  assert.match(late.why, /Spawn when t % SPAWN === 0/);
  const rm = B.consoleFor(9, 'c9-remove', 1);
  const fwd = B.consoleCheck(rm, rm.starter);
  assert.match(fwd.why, /splice\(\) slides the next star into slot i/);
  const hit = B.consoleFor(7, 'c7-hit', 2);
  const noReset = B.consoleCheck(hit, hit.ref.replace('      crabs[i].x = 240;\n    }\n  }', '    }\n  }'));
  assert.ok(!noReset.ok);
  assert.ok(B.consoleScore(draw, 1, draw.refLines) > B.consoleScore(draw, 3, draw.refLines + 2));
});

test('Studio explore: TIC() 30 times × 2 pixels = 60; i < crabs.length draws all ten, <= crashes at crabs[10]', () => {
  assert.ok(B.ticCheck(60).ok);
  assert.match(B.ticCheck(2).why, /one frame/);
  assert.match(B.ticCheck(30).why, /adds 2/);
  const run = B.runConsole(B.TIC_EXPLORE.src, {frames: 30, watch: ['x']});
  assert.strictEqual(run.final.state.x, 60, 'the console agrees');
  const lt = B.arrayCheck('lt');
  assert.ok(lt.ok && lt.drawn === 10);
  const le = B.arrayCheck('le');
  assert.ok(!le.ok && le.crash);
  const three = B.arrayCheck('three');
  assert.ok(!three.ok && three.drawn === 3);
});

// ---------------------------------------------------------------------------
// CAT Desk · Survey Loop (information management).

test('the Survey Loop follows question → collect → process → present → decide; Gr 9 adds vague questions, sampling bias and a misleading chart', () => {
  const g8 = B.surveyCards(8, 3, 'Shell Shock');
  const g9 = B.surveyCards(9, 3, 'Shell Shock');
  deepEq(B.SURVEY_STAGES, ['Question', 'Collect', 'Process', 'Present', 'Decide']);
  const stages = (s) => s.cards.map((c) => c.stage).filter((x, i, a) => a.indexOf(x) === i);
  deepEq(stages(g8), B.SURVEY_STAGES);
  deepEq(stages(g9), B.SURVEY_STAGES);
  deepEq(g8.cards.map((c) => c.id).filter((id) => id.indexOf('q-') === 0).sort(), ['q-double', 'q-fair', 'q-leading']);
  assert.ok(g9.cards.some((c) => c.id === 'q-vague') && g9.cards.some((c) => c.id === 'sample') && g9.cards.some((c) => c.id === 'misleading'));
  assert.ok(!g8.cards.some((c) => c.id === 'sample' || c.id === 'misleading'));
  deepEq([g8.data.n, g9.data.n], [24, 30]);
  assert.ok(g8.cards.some((c) => /Shell Shock/.test(c.quote || '')), 'the leading question is about their own game');
});

test('every Survey Loop card has one right answer, and every other choice is explained in plain words', () => {
  for (const g of [8, 9]) {
    for (let seed = 1; seed <= 30; seed++) {
      const s = B.surveyCards(g, seed);
      s.cards.forEach((c) => {
        if (c.kind === 'collect' || c.kind === 'clean') return;
        assert.ok(B.surveyCheck(c, c.answer).ok, c.id);
        c.choices.filter((x) => String(x.id) !== String(c.answer)).forEach((x) => {
          const r = B.surveyCheck(c, x.id);
          assert.ok(!r.ok && r.why.length > 12 && !/^Not quite/.test(r.why), g + ' ' + c.id + ' ' + x.id + ': ' + r.why);
        });
      });
    }
  }
});

test('the playtest data: messy answers to clean, COUNTIF and AVERAGE match the cleaned sheet, the decision follows the average', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = B.surveyCards(8, seed);
    const d = s.data;
    assert.strictEqual(d.dirty.length, 3);
    d.dirty.forEach((x) => {
      const raw = B.rawCell(d, x.row, x.field);
      assert.strictEqual(raw, x.raw);
      assert.ok(raw === '' || raw !== String(d.rows[x.row][x.field]), 'a dirty cell shows its messy text');
      assert.ok(B.cleanTap(d, x.row, x.field).ok);
    });
    const clean = d.rows.findIndex((r, i) => !d.dirty.some((x) => x.row === i));
    assert.ok(!B.cleanTap(d, clean, 'finished').ok, 'a clean cell is a free nudge');
    const countif = s.cards.find((c) => c.id === 'countif');
    assert.strictEqual(countif.result, d.rows.filter((r) => r.finished === 'Yes').length);
    const avg = Math.round(d.rows.reduce((a, r) => a + r.speed, 0) / d.n * 10) / 10;
    assert.strictEqual(s.cards.find((c) => c.id === 'average').answer, String(avg));
    const decide = s.cards.find((c) => c.id === 'decide');
    assert.strictEqual(decide.answer, d.tooFast ? 'slow' : 'faster');
    assert.strictEqual(decide.spawn, d.tooFast ? 4 : 2, 'the decision becomes a spawn rhythm');
    assert.strictEqual(d.tooFast, avg >= 3, 'the data says what the decision says');
  }
  const d9 = B.surveyData(9, 2);
  const honest = B.chartBars(d9, 0);
  const cut = B.chartBars(d9, Math.floor(Math.max.apply(null, honest.map((b) => b.value)) / 2));
  assert.ok(cut.some((b, i) => b.frac < honest[i].frac), 'a cut axis exaggerates the gaps');
});

// ---------------------------------------------------------------------------
// Spawn rhythm, frames and the bonus twist.

test('the choices are cleaned to the menu: spawn every 1–5 s or bursts of 3, three twists with their numbers, two frames', () => {
  deepEq(B.cleanTide({}), B.DEFAULT_TIDE);
  deepEq(B.cleanSpawn({everySec: 9, burst: 7}), {everySec: 3, burst: 0});
  deepEq(B.cleanSpawn({everySec: 1, burst: 3}), {everySec: 1, burst: 3});
  deepEq(B.cleanTwist({kind: 'speed-ramp', everySec: 30, step: 1.5}), {kind: 'speed-ramp', everySec: 30, step: 1.5});
  deepEq(B.cleanTwist({kind: 'wave-pattern', rows: [9, 9]}), {kind: 'wave-pattern', rows: [3, 5, 7]});
  deepEq(B.cleanTwist({kind: 'collectible-combo', after: 9, x: 9}), {kind: 'collectible-combo', after: 5, x: 3});
  deepEq(B.cleanTwist({kind: 'nope'}).kind, 'speed-ramp');
  deepEq(B.TWISTS.map((t) => t.id), ['speed-ramp', 'wave-pattern', 'collectible-combo']);
});

test('each twist is a loop: the speed steps up every N s, waves cycle 3 → 5 → 7, three in a row doubles', () => {
  const ramp = {kind: 'speed-ramp', everySec: 20, step: 1.1};
  deepEq([0, 19, 20, 40].map((s) => B.twistSpeed(ramp, s)), [1, 1, 1.1, 1.21]);
  deepEq([0, 1, 2, 3, 4].map((w) => B.waveSize({twist: {kind: 'wave-pattern', rows: [3, 5, 7]}}, w)), [3, 5, 7, 3, 5]);
  deepEq([1, 2, 3, 4].map((s) => B.comboMult({kind: 'collectible-combo', after: 3, x: 2}, s)), [1, 1, 2, 2]);
  assert.strictEqual(B.waveSize({spawn: {everySec: 2, burst: 3}, twist: ramp}, 0), 3, 'bursts of 3');
});

test('the preview simulation: spawns on the rhythm, bursts and waves, the speed ramp and the combo; deterministic', () => {
  const tiles = RB.starterTiles('switchback');
  const base = B.simulate(tiles, {spawn: {everySec: 3, burst: 0}, twist: {kind: 'speed-ramp', everySec: 10, step: 1.5}});
  deepEq(base.spawns.map((s) => s.sec), [3, 6, 9, 12, 15, 18, 21, 24, 27, 30], 'every 3 s for 30 s');
  assert.ok(base.frames.every((f) => f.crabs.length <= 10), 'the cap washes old crabs out');
  assert.strictEqual(base.frames.find((f) => f.sec === 5).speed, 1);
  assert.strictEqual(base.frames.find((f) => f.sec === 25).speed, 2.25);
  const burst = B.simulate(tiles, {spawn: {everySec: 5, burst: 3}});
  assert.ok(burst.spawns.every((s) => s.count === 3));
  const wave = B.simulate(tiles, {spawn: {everySec: 4}, twist: {kind: 'wave-pattern', rows: [2, 4, 6]}}, {cap: 24});
  deepEq(wave.spawns.slice(0, 4).map((s) => s.count), [2, 4, 6, 2]);
  const combo = B.simulate(tiles, {twist: {kind: 'collectible-combo', after: 2, x: 3}});
  const plainScore = B.simulate(tiles, {twist: {kind: 'speed-ramp'}});
  assert.ok(combo.result.score > plainScore.result.score, 'streaks pay more with the combo');
  deepEq(B.simulate(tiles, B.DEFAULT_TIDE), B.simulate(tiles, B.DEFAULT_TIDE), 'same choices, same preview');
  const anim = B.simulate(tiles, {anim: {frames: 2, fps: 4}});
  assert.ok(anim.frames.some((f) => f.frame === 1) && anim.frames.some((f) => f.frame === 0), 'the walk flips frames');
  assert.ok(B.simulate(tiles, {anim: {frames: 1}}).frames.every((f) => f.frame === 0));
});

test('frame 2: step swaps the feet, bob lifts the body, lean tilts the top; the size never changes', () => {
  const g = [];
  for (let i = 0; i < 256; i++) g.push((i % 16 < 6 && Math.floor(i / 16) > 2) ? 2 : (i % 7 === 0 ? 1 : 0));
  ['step', 'bob', 'wave'].forEach((style) => {
    const f2 = B.frame2(g, 16, 16, style);
    assert.strictEqual(f2.length, 256);
    assert.ok(!B.sameGrid(f2, g), style + ' changes something');
  });
});

test('the console game: the cards write the constants, the code writes the cards back, and Gr 9 must write twist() itself', () => {
  ['speed-ramp', 'wave-pattern', 'collectible-combo'].forEach((kind) => {
    const tide = B.cleanTide({spawn: {everySec: 2, burst: 3}, twist: {kind: kind}});
    const src = B.gameSource(tide, {title: 'Night Market'});
    const chk = B.checkGame(src, {MAX: 24});
    assert.ok(chk.ok, kind + ': ' + chk.why);
    deepEq(chk.tide.twist, tide.twist, 'readConsts gives the choices back');
    assert.strictEqual(chk.tide.spawn.everySec, 2);
    const run = B.runConsole(src, {frames: 200, consts: {MAX: 24}, watch: ['crabs']});
    assert.ok(run.ok && run.frames.some((f) => f.state.crabs.length > 0), kind + ' spawns crabs');
    assert.ok(run.frames.every((f) => f.state.crabs.length <= 24), 'never more than MAX');
    const starter = B.checkGame(B.gameSource(tide, {starter: true}), {MAX: 24});
    assert.ok(!starter.ok && /twist\(/.test(starter.why), kind + ' starter waits for twist()');
  });
  const t1 = B.cleanTide({twist: {kind: 'speed-ramp', everySec: 20, step: 1.1}});
  const src = B.gameSource(t1, {});
  const swapped = B.withConsts(src, B.cleanTide({spawn: {everySec: 5}, twist: {kind: 'speed-ramp', everySec: 30, step: 1.5}}));
  assert.ok(/const SPAWN_EVERY = 150;/.test(swapped) && /const RAMP_STEP = 1.5;/.test(swapped));
  assert.ok(swapped.indexOf('function TIC()') !== -1, 'the rest of the file stays');
  deepEq(B.readConsts(swapped.replace('const RAMP_EVERY = 900;', 'const RAMP_EVERY = 300;')).twist, {kind: 'speed-ramp', everySec: 10, step: 1.5});
  const bad = B.checkGame(src.replace('return Math.pow(RAMP_STEP, Math.floor(t / RAMP_EVERY));', 'return 2;'), {MAX: 24});
  assert.match(bad.why, /twist\(0\) returns 2\. For speed-ramp it should be 1/);
});

// ---------------------------------------------------------------------------
// Cart v0.3.

test('the game loop saves to thinkaCart_t1 (rules.spawn, rules.twist, two-frame sprites, Studio code) and tags the cart v0.3 (§8.3)', () => {
  const tiles = RB.starterTiles('trailhead');
  Cart.setTheme('tidepool-coral');
  Cart.patch('title', 'Shell Shock');
  Cart.patch('level', RB.cartLevel(tiles, 'tidepool-coral', 'own:starter:trailhead', RB.mapCheck(tiles)));
  Cart.patch('rules', {win: 'survive', enemy: 'chase', points: 25, combo: null, powerUp: 'shield-1', from: 'own', setAt: 1});
  Cart.version('v0.2', 6);
  const rec = B.cartTide({spawn: {everySec: 2, burst: 3}, twist: {kind: 'wave-pattern', rows: [2, 4, 6]}, anim: {frames: 2, fps: 6, style: 'bob'}}, 'own', true);
  deepEq([rec.spawn, rec.twist, rec.anim.frames, rec.loop, rec.from, rec.code], [{everySec: 2, burst: 3}, {kind: 'wave-pattern', rows: [2, 4, 6]}, 2, 'forever', 'own', true]);
  const c = Cart.read();
  assert.ok(Cart.patch('rules', Object.assign({}, c.rules, {spawn: rec.spawn, twist: rec.twist, anim: rec.anim, loop: rec.loop})));
  const f1 = [];
  for (let i = 0; i < 256; i++) f1.push(i % 5 === 0 ? 3 : 0);
  const f2 = B.frame2(f1, 16, 16, 'bob');
  assert.ok(Cart.setSprite('hero', {w: 16, h: 16, frames: [Cart.encodeSprite(f1, 16, 16), Cart.encodeSprite(f2, 16, 16)], from: 'own'}));
  const src = B.gameSource(B.cleanTide(rec), {title: 'Shell Shock'});
  assert.ok(Cart.patch('code', {kind: 'js', src: src, week: 7}));
  Cart.version('v0.3', 7);
  const cart = Cart.read();
  assert.strictEqual(cart.v, 2);
  deepEq(cart.rules.spawn, {everySec: 2, burst: 3});
  deepEq(cart.rules.twist, {kind: 'wave-pattern', rows: [2, 4, 6]});
  deepEq([cart.rules.win, cart.rules.enemy, cart.rules.points], ['survive', 'chase', 25], 'the W6 rules stay');
  assert.strictEqual(cart.sprites.hero.frames.length, 2);
  deepEq(Cart.decodeSprite(cart.sprites.hero.frames[1], 16, 16), f2);
  assert.ok(B.checkGame(cart.code.src, {MAX: 24}).ok, 'the saved code still runs');
  assert.ok(cart.versions.some((v) => v.tag === 'v0.2' && v.week === 6), 'v0.2 is kept');
  assert.ok(cart.versions.some((v) => v.tag === 'v0.3' && v.week === 7));
  assert.strictEqual(cart.level.tiles, tiles, 'the W5 level is untouched');
  assert.ok(Cart.fits(cart));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
});

test('ThinkaTides exposes its run for tests and the facilitator; Grade 6 is Arcade, Grade 7 Studio', () => {
  assert.strictEqual(Tides.studio(6), false);
  assert.strictEqual(Tides.studio(7), true);
  deepEq(Tides.flowNames(5), ['Tide 1', 'Tide 2', 'Tide 3', 'Twist']);
  deepEq(Tides.flowNames(7), ['Loop 1', 'Loop 2', 'Loop 3', 'Twist']);
  deepEq(Tides.flowNames(9), ['Loop 1', 'Loop 2', 'Survey', 'Tally', 'Twist']);
  assert.strictEqual(Tides.peek(), null, 'no run until a scene starts');
});

console.log('\n' + passed + ' tests passed');
