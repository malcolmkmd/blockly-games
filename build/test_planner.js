#!/usr/bin/env node
/**
 * Week 6 Fynbos Garden (module planner) model checks: the per-grade ramp
 * Gr 4–9 (§4.11 W6), Fynbos Garden puzzle execution and solution checks,
 * the Grade 7 Signal Relays with jumps, the Seed Bank query engine
 * (sorting; AND for Gr 8; OR, ranges, contains, Count and data types for
 * Gr 9; type mix-ups in plain words), the field-design round, the custom
 * rules and scoring choice point (win condition, rival behaviour,
 * power-up and score) with its simulation and the child's own code, the
 * cart v0.2 save, and the Grade 6 / Grade 7 split in outline, loader and
 * module (Grades 1–3 keep algorithm.js).
 * Run: node build/test_planner.js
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
['appengine/common/thinka_solver.js', 'appengine/lessons/route-bank.js', 'appengine/lessons/planner-bank.js',
  'appengine/common/thinka_cart.js', 'appengine/lessons/outline.js', 'appengine/lessons/planner.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});

const B = sandbox.PlannerBank;
const Cart = sandbox.ThinkaCart;
const Planner = sandbox.ThinkaPlanner;
const RB = sandbox.RouteBank;
// The model runs in its own vm realm, so compare plain JSON copies.
const plain = (x) => JSON.parse(JSON.stringify(x));
const deepEq = (a, b, msg) => assert.deepStrictEqual(plain(a), plain(b), ...(msg ? [msg] : []));
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

const ifRules = (p) => p.program.filter((b) => b.op === 'if').map((b) => b.rule);

// ---------------------------------------------------------------------------
// Per-grade ramp across Grades 4–9 (§4.11 W6).

test('Arcade Crew garden dials: Gr 4 → 5 one grid up and if/else, Gr 5 → 6 the cart grid, else if, Peek (§4.11 W6)', () => {
  const g = B.GARDEN_GRADES;
  deepEq([4, 5, 6].map((n) => [g[n].w, g[n].h]), [[8, 6], [10, 7], [12, 8]]);
  deepEq([4, 5, 6].map((n) => g[n].slack), [4, 3, 2], 'slack +4, +3, +2');
  deepEq([4, 5, 6].map((n) => [g[n].moveN, g[n].peek]), [[false, false], [true, false], [true, true]]);
  deepEq(B.toolboxFor(4).blocks, ['move', 'left', 'right', 'water'], 'Gr 4: move, turn and water');
  assert.ok(B.toolboxFor(5).blocks.includes('moveN') && B.toolboxFor(5).blocks.includes('pick'), 'Gr 5 adds move n and pick');
});

test('three garden puzzles per grade, each introducing one new thing; the decision arrives where §4.11 says', () => {
  deepEq(B.gardens(4, 1).map((p) => p.introduces), ['water', 'turns', 'if']);
  deepEq(B.gardens(5, 1).map((p) => p.introduces), ['move-n', 'if-else', 'two-decisions']);
  deepEq(B.gardens(6, 1).map((p) => p.introduces), ['else-if', 'and', 'two-rules']);
  // Gr 4: one `if`, in puzzle 3 only.
  deepEq(B.gardens(4, 1).map((p) => p.decisions), [0, 0, 1]);
  deepEq(ifRules(B.gardens(4, 1)[2]), ['dry-water']);
  // Gr 5: if/else from puzzle 2, two decision points in puzzle 3.
  deepEq(B.gardens(5, 1).map((p) => p.decisions), [0, 1, 2]);
  assert.ok(ifRules(B.gardens(5, 1)[1]).every((r) => /else/.test(r)), 'Gr 5 decides with if/else');
  // Gr 6: else if, then `and` (the bee), then two rules combined.
  deepEq(ifRules(B.gardens(6, 1)[0]), ['dry-water-elif-ripe-pick']);
  deepEq(ifRules(B.gardens(6, 1)[1]), ['dry-and-nobee-water']);
  deepEq(ifRules(B.gardens(6, 1)[2]), ['dry-and-nobee-water', 'dry-water-elif-ripe-pick']);
  // Tier 4 overtime combines two new things.
  deepEq([4, 5, 6].map((n) => B.overtimeGarden(n, 1).introduces), ['if+turns', 'if-else+turns', 'and+else-if']);
});

test('Studio Crew: Gr 7 three jump relays and chase(e); Gr 8 three Seed Bank requests (1–2 criteria + sort); Gr 9 OR, ranges and types', () => {
  deepEq(B.jumpRelays(7, 1).map((p) => [p.id, p.introduces]), [['zeros', 'jumpz'], ['max', 'jumpn'], ['countdown', 'loop-back']]);
  assert.ok(B.jumpRelays(7, 1).every((p) => p.cap - p.sizePar === 2), 'Gr 7 slack +2');
  assert.ok(B.jumpRelays(7, 1).every((p) => p.ops.includes('JUMP')), 'every Gr 7 relay has JUMP');
  assert.ok(B.jumpRelays(7, 1)[0].ops.includes('JUMPZ'));
  const q8 = B.seedBank(8, 1);
  const q9 = B.seedBank(9, 1);
  deepEq(q8.requests.map((r) => r.id), ['and-text', 'and-stock', 'and-sort']);
  deepEq(q9.requests.map((r) => r.id), ['or-fields', 'between-date', 'count-contains']);
  assert.ok(q8.requests.every((r) => r.query.where.length >= 1 && r.query.where.length <= 2 && r.query.join === 'AND'), 'Gr 8: 1–2 criteria, AND');
  assert.ok(q8.requests[2].sorted, 'Gr 8 request 3 adds a sort');
  assert.strictEqual(q9.requests[0].query.join, 'OR', 'Gr 9 request 1 needs OR');
  assert.strictEqual(q9.requests[1].query.where[0].op, 'between', 'Gr 9 request 2 is a range');
  assert.ok(q9.requests[2].count && q9.requests[2].query.where.some((c) => c.op === 'contains'), 'Gr 9 request 3 counts with contains');
  deepEq([q8.records.length, q9.records.length], [84, 120], '60–120 records (§4 W6)');
  deepEq([B.QUERY_GRADES[8].maxConds, B.QUERY_GRADES[9].maxConds], [2, 3]);
  deepEq([B.QUERY_GRADES[8].join, B.QUERY_GRADES[9].join, B.QUERY_GRADES[8].count, B.QUERY_GRADES[9].count], [false, true, false, true]);
  // score(): Gr 8 points per item, Gr 9 a multiplier and the power-up.
  const flat = {points: 10, combo: null, powerUp: 'shield-1'};
  assert.ok(!/combo >=|if \(doubled\)/.test(B.scoreSource(flat, 8)), 'Gr 8 starts with points per item');
  assert.ok(/combo >= 3/.test(B.scoreSource({points: 10}, 9)) && /if \(doubled\)/.test(B.scoreSource(flat, 9)), 'Gr 9 multiplier and power-up');
});

test('the planner module decides the crew by grade, never by band (Gr 6 Arcade, Gr 7 Studio)', () => {
  const M = sandbox.ThinkaModules.planner;
  const ids = (list) => list.map((s) => s.id);
  deepEq(ids(M.scenes('intermediate', 6)), ['sortnet', 'rule']);
  deepEq(ids(M.scenes('senior', 6)), ['sortnet', 'rule'], 'a Grade 6 with a senior band is still Arcade Crew');
  deepEq(ids(M.exercise('senior', 6)), ['garden1', 'garden2', 'garden3', 'rules']);
  deepEq(ids(M.scenes('intermediate', 7)), ['linear', 'binary'], 'a Grade 7 with an intermediate band is Studio Crew');
  deepEq(ids(M.exercise('intermediate', 7)), ['relay1', 'relay2', 'relay3', 'rules'], 'Grade 7 has no CAT Desk');
  deepEq(ids(M.exercise('senior', 8)), ['query1', 'query2', 'query3', 'design', 'rules']);
  deepEq(ids(M.exercise('senior', 9)), ['query1', 'query2', 'query3', 'design', 'rules']);
  deepEq(ids(M.exercise('', 4)), ['garden1', 'garden2', 'garden3', 'rules']);
  deepEq([4, 5, 6, 7, 8, 9].map((g) => Planner.crew(g)), ['Arcade Crew', 'Arcade Crew', 'Arcade Crew', 'Studio Crew', 'Studio Crew', 'Studio Crew']);
  assert.strictEqual(typeof M.overtime, 'function');
});

test('t1w6 routes Gr 1–3 to algorithm, Gr 4–6 to the Arcade Crew and Gr 7–9 to the Studio Crew', () => {
  const lesson = sandbox.ThinkaLessons.lessonByWeek(6);
  assert.strictEqual(lesson.player, 'algorithm', 'Grades 1–3 keep algorithm.js');
  const tr = (g) => sandbox.ThinkaLessons.trackForGrade(lesson, g);
  deepEq([1, 2, 3].map((g) => tr(g).player), ['algorithm', 'algorithm', 'algorithm']);
  deepEq([4, 5, 6].map((g) => [tr(g).player, tr(g).crew]), [['planner', 'arcade'], ['planner', 'arcade'], ['planner', 'arcade']]);
  deepEq([7, 8, 9].map((g) => [tr(g).player, tr(g).crew]), [['planner', 'studio'], ['planner', 'studio'], ['planner', 'studio']]);
  const catalog = fs.readFileSync(path.join(ROOT, 'appengine/common/progress_catalog.json'), 'utf8');
  const block = catalog.slice(catalog.indexOf('"t1w6"'), catalog.indexOf('"t1w7"'));
  assert.ok(/"early": \{"grades": \[1, 3\], "player": "algorithm"\}/.test(block));
  assert.ok(/"arcade": \{"grades": \[4, 6\], "player": "planner"\}/.test(block));
  assert.ok(/"studio": \{"grades": \[7, 9\], "player": "planner"\}/.test(block));
});

test('the loader sends ?grade=6 and ?grade=7 to planner and ?grade=2 to algorithm', () => {
  const src = fs.readFileSync(path.join(ROOT, 'appengine/lessons/load.js'), 'utf8');
  const world = {console, THINKA_LESSONS: sandbox.THINKA_LESSONS, ThinkaLessons: sandbox.ThinkaLessons, localStorage: sandbox.localStorage};
  world.window = world;
  vm.createContext(world);
  vm.runInContext(src, world);
  const at = (search) => {
    world.location = {search: search};
    return world.ThinkaLessonLoader.resolveSlug();
  };
  assert.strictEqual(at('?week=6&grade=2').slug, 'algorithm');
  assert.strictEqual(at('?week=6&grade=3').slug, 'algorithm');
  assert.strictEqual(at('?week=6&grade=6').slug, 'planner');
  assert.strictEqual(at('?week=6&grade=7').slug, 'planner');
  assert.strictEqual(at('?week=6').slug, 'algorithm', 'no grade: the Grades 1–3 default');
  const files = world.ThinkaLessonLoader.MODULE_FILES.planner;
  ['common/thinka_cart.js', 'common/thinka_solver.js', 'lessons/kit-os.js', 'lessons/route-bank.js', 'lessons/planner-bank.js',
    'lessons/art/planner-art.js', 'lessons/planner.js'].forEach((f) => assert.ok(files.includes(f), f));
  assert.ok(files.indexOf('lessons/planner-bank.js') < files.indexOf('lessons/planner.js'));
});

// ---------------------------------------------------------------------------
// Fynbos Garden puzzle execution and solution checking.

test('every seeded garden: the par plan passes every test garden inside the cap; decisions are needed; distractors fail (200 seeds × Gr 4–6)', () => {
  for (const g of [4, 5, 6]) {
    const spec = B.GARDEN_GRADES[g];
    for (let seed = 1; seed <= 200; seed++) {
      B.gardens(g, seed).concat([B.overtimeGarden(g, seed)]).forEach((p, i) => {
        const where = 'Gr ' + g + ' seed ' + seed + ' puzzle ' + (i + 1);
        assert.ok(p.solvable, where);
        assert.strictEqual(p.level.w, spec.w, where);
        assert.strictEqual(p.cap - p.par, spec.slack, where);
        assert.strictEqual(p.program.length, p.par, where + ': par is the par plan');
        assert.ok(B.runAll(p, p.program).ok, where + ': the par plan passes every garden');
        if (p.decisions) {
          assert.ok(p.gardens.length >= 2, where + ': a decision needs two gardens');
          assert.ok(B.needsDecision(p), where + ': no if-free plan passes');
          for (const rule of p.rules) {
            if (ifRules(p).includes(rule)) continue;
            const swapped = p.program.map((b) => (b.op === 'if' ? {op: 'if', rule: rule} : b));
            assert.ok(!B.runAll(p, swapped).ok, where + ': distractor ' + rule + ' fails');
          }
        }
      });
    }
  }
});

test('the garden runner: hedges bump, a wet bed drowns, a dry bed left behind wilts, short plans stop short', () => {
  const p = B.gardens(4, 1)[2];
  const ifAt = p.program.findIndex((b) => b.op === 'if');
  const plainWater = p.program.map((b, i) => (i === ifAt ? {op: 'water'} : b));
  const wet = p.gardens.findIndex((g) => g[0] === 'wet');
  const dry = p.gardens.findIndex((g) => g[0] === 'dry');
  assert.strictEqual(B.runGarden(p, wet, plainWater).reason, 'soggy', 'plain water drowns the wet bed');
  assert.ok(B.runGarden(p, dry, plainWater).ok, 'plain water is fine in the dry garden: one garden is not enough');
  const skipped = p.program.filter((b, i) => i !== ifAt);
  assert.strictEqual(B.runGarden(p, dry, skipped).reason, 'thirsty', 'skipping the bed leaves it thirsty');
  const first = B.gardens(4, 1)[0];
  const bump = B.runGarden(first, 0, [{op: 'right'}, {op: 'move', n: 1}]);
  assert.strictEqual(bump.reason, 'bump');
  assert.strictEqual(bump.failAt, 1, 'the signal stops at the block that bumped');
  assert.strictEqual(B.runGarden(first, 0, first.program.slice(0, 3)).ok, false);
  // The bee: "dry and no bee" leaves a bee bed alone; plain "if dry" disturbs it.
  const bee = B.gardens(6, 1)[1];
  const gi = bee.gardens.findIndex((g) => g.includes('bee'));
  assert.ok(B.runGarden(bee, gi, bee.program).ok);
  const dryOnly = bee.program.map((b) => (b.op === 'if' ? {op: 'if', rule: 'dry-water'} : b));
  assert.strictEqual(B.runGarden(bee, gi, dryOnly).reason, 'bee');
});

test('the garden hint names the first wrong block and the garden it fails in; score rewards par', () => {
  const p = B.gardens(5, 1)[1];
  const wrong = p.program.map((b) => (b.op === 'if' ? {op: 'if', rule: 'dry-pick-else-water'} : b));
  const h = B.gardenHint(p, wrong);
  assert.strictEqual(h.index, p.program.findIndex((b) => b.op === 'if'));
  assert.ok(h.garden >= 0);
  deepEq(h.want, {op: 'if', rule: 'dry-water-else-pick'});
  assert.strictEqual(B.gardenHint(p, p.program).index, -1, 'a passing plan gets no hint');
  assert.ok(B.gardenScore(p.par, p.par, 1) > B.gardenScore(p.par, p.par + 2, 1), 'the shorter plan scores');
  assert.ok(B.gardenScore(p.par, p.par, 1) > B.gardenScore(p.par, p.par, 3), 'fewer runs score more');
});

test('Grade 6 Peek at the code turns if / else if / and into read-only JavaScript', () => {
  const code = B.peekCode(B.gardens(6, 1)[2].program).join('\n');
  assert.ok(/if \(bed\.dry && !bed\.bee\) \{\n {2}water\(\);\n\}/.test(code));
  assert.ok(/\} else if \(bed\.ripe\) \{\n {2}pickSeeds\(\);/.test(code));
  assert.ok(/moveForward\(\d\);/.test(code));
});

test('explore: the 5-comparator network sorts every order of 4 packets in 3 rounds; one rule card passes both gardens', () => {
  const perms = [];
  (function permute(a, used) {
    if (a.length === 4) {
      perms.push(a.slice());
      return;
    }
    [12, 30, 55, 80].forEach((v) => {
      if (!used.has(v)) {
        used.add(v);
        a.push(v);
        permute(a, used);
        a.pop();
        used.delete(v);
      }
    });
  })([], new Set());
  assert.strictEqual(perms.length, 24);
  perms.forEach((p) => deepEq(B.runNetwork(p).out, [12, 30, 55, 80], p.join(',')));
  assert.strictEqual(B.NETWORK.length, 5);
  assert.strictEqual(B.NETWORK_LAYERS.length, 3);
  assert.strictEqual(B.oneByOne(4), 6, 'one by one takes 6 checks');
  const ex = B.exploreRulePuzzle();
  const pass = B.EXPLORE_RULE.cards.filter((c) => B.runAll(ex, B.exploreRuleProgram(c)).ok).map((c) => c.id);
  deepEq(pass, ['dry'], 'only "if dry → water" works in both gardens');
});

test('Studio explore: binary search with the middle drawer finds any of 32 in at most 6 looks', () => {
  const shelf = B.searchShelf(5);
  assert.strictEqual(shelf.sorted.length, 32);
  assert.strictEqual(shelf.worstBinary, 6);
  for (let i = 1; i < 32; i++) assert.ok(shelf.sorted[i].height_cm > shelf.sorted[i - 1].height_cm, 'shelf is sorted');
  for (let t = 0; t < 32; t++) {
    let lo = 0;
    let hi = 31;
    let looks = 0;
    for (;;) {
      looks++;
      const n = B.narrow(lo, hi, Math.floor((lo + hi) / 2), t);
      if (n.found) break;
      lo = n.lo;
      hi = n.hi;
    }
    assert.ok(looks <= 6, 'target ' + t + ' took ' + looks);
  }
  assert.strictEqual(shelf.linear.length, 16);
  assert.ok(shelf.linear.some((r) => r.species === shelf.target));
});

// ---------------------------------------------------------------------------
// Grade 7 Signal Relays with jumps.

test('jump relays: the reference meets size and speed par on 50 fresh inboxes; starters do not solve them', () => {
  for (let seed = 1; seed <= 30; seed++) {
    B.jumpRelays(7, seed).concat([B.overtimeJump(7, seed)]).forEach((p) => {
      const ref = B.parseJump(p.ref, p.ops);
      assert.deepStrictEqual(ref.errors.length, 0, p.id);
      assert.strictEqual(ref.program.length, p.sizePar, p.id + ' size par');
      assert.strictEqual(B.runJump(ref, p.inbox, p.pads).steps, p.speedPar, p.id + ' speed par');
      assert.ok(B.jumpCheck(p, p.ref, seed).ok, p.id + ' seed ' + seed);
      assert.strictEqual(B.jumpCheck(p, p.starter, seed).ok, false, p.id + ' starter must not already solve it');
    });
  }
  for (const id of ['zeros', 'max', 'countdown', 'sumzero']) {
    const R = B.JUMP_RELAYS[id];
    const ref = B.parseJump(R.ref, R.ops);
    for (let s = 1; s <= 50; s++) {
      const inbox = B.jumpInbox(id, s * 7919);
      const run = B.runJump(ref, inbox, R.pads);
      assert.ok(run.ok, id + ' ' + inbox.join(','));
      deepEq(run.outbox, R.fn(inbox), id + ' ' + inbox.join(','));
    }
  }
});

test('jump relays run once from the top: JUMP repeats, JUMPZ skips zeros, JUMPN picks a branch, IN on an empty inbox ends', () => {
  const zeros = B.jumpRelays(7, 2)[0];
  // Without a JUMP the station stops after one packet.
  const once = B.runJump(B.parseJump('IN\nOUT', zeros.ops), [4, 5, 6]);
  deepEq(once.outbox, [4]);
  assert.ok(once.ok);
  const all = B.runJump(B.parseJump('top:\nIN\nOUT\nJUMP top', zeros.ops), [4, 0, 6]);
  deepEq(all.outbox, [4, 0, 6], 'JUMP top repeats; the empty inbox ends it cleanly');
  const filt = B.runJump(B.parseJump('top:\nIN\nJUMPZ top\nOUT\nJUMP top', zeros.ops), [4, 0, 6, 0]);
  deepEq(filt.outbox, [4, 6]);
  assert.ok(filt.trace.some((t) => t.op === 'JUMPZ' && t.jumped), 'JUMPZ jumped on a 0');
  const max = B.jumpRelays(7, 2)[1];
  deepEq(B.runJump(B.parseJump(max.ref, max.ops), [2, 9, 8, 1, 5, 5]).outbox, [9, 8, 5]);
  const cd = B.jumpRelays(7, 2)[2];
  deepEq(cd.pads, [null, null, 1], 'pad 2 holds a 1 for the countdown');
  deepEq(B.runJump(B.parseJump(cd.ref, cd.ops), [2, 1], cd.pads).outbox, [2, 1, 0, 1, 0]);
  const loop = B.runJump(B.parseJump('top:\nJUMP top\nIN', zeros.ops), [1]);
  assert.strictEqual(loop.ok, false);
  assert.ok(/loop forever/.test(loop.error));
  const empty = B.runJump(B.parseJump('top:\nIN\nOUT\nOUT\nJUMP top', zeros.ops), [1]);
  assert.strictEqual(empty.error, 'OUT with empty hands.');
  assert.strictEqual(B.runJump(B.parseJump('JUMPZ top\ntop:\nIN', zeros.ops), [1]).error, 'JUMPZ looks at your hands, and they are empty.');
});

test('jump relays explain mistakes: unknown words, missing labels, the toolbox, the cap and a hard-coded outbox', () => {
  const zeros = B.jumpRelays(7, 3)[0];
  assert.match(B.parseJump('top:\nIN\nJUMP nowhere', zeros.ops).errors[0].text, /no label "nowhere:"/);
  assert.match(B.parseJump('JUMP', zeros.ops).errors[0].text, /needs a label/);
  assert.match(B.parseJump('GRAB', zeros.ops).errors[0].text, /not a relay instruction/);
  assert.match(B.parseJump('COPYTO 0', zeros.ops).errors[0].text, /not in this relay's toolbox/);
  assert.match(B.parseJump('top:\ntop:\nIN', zeros.ops).errors[0].text, /used twice/);
  assert.strictEqual(B.parseJump('Top:\nin\njumpz TOP\nout\njump top', zeros.ops).errors.length, 0, 'case does not matter');
  const long = 'top:\n' + 'IN\nOUT\n'.repeat(4) + 'JUMP top';
  assert.match(B.jumpCheck(zeros, long, 3).error, /over the limit of/);
  // Hard-coding this inbox's answer fails on a fresh inbox.
  const max = B.jumpRelays(7, 3)[1];
  const cheat = max.inbox.map((v, i) => (i % 2 ? 'IN\nOUT' : 'IN')).join('\n');
  const res = B.jumpCheck(max, cheat, 3);
  assert.strictEqual(res.ok, false);
  const wrongOut = B.jumpCheck(zeros, 'top:\nIN\nOUT\nJUMP top', 3);
  assert.match(wrongOut.error, /Outbox packet \d+ is 0/);
  assert.ok(wrongOut.firstWrong >= 0);
  const h = B.jumpHint(zeros, 'top:\nIN\nOUT\nJUMP top');
  deepEq([h.index, h.line, h.want], [1, 2, 'JUMPZ'], 'the hint points at line 3: try JUMPZ');
  assert.ok(B.jumpScore(zeros, zeros.sizePar, zeros.speedPar) > B.jumpScore(zeros, zeros.sizePar + 2, zeros.speedPar));
});

// ---------------------------------------------------------------------------
// Seed Bank: the database query engine.

const recs = B.records(42, 120);

test('records are typed (Text, Number, Yes/No, Date, an AutoNumber key) and deterministic', () => {
  deepEq(B.FIELDS.map((f) => [f.id, f.type]), [['id', 'AutoNumber'], ['species', 'Text'], ['colour', 'Text'], ['height_cm', 'Number'],
    ['water', 'Text'], ['region', 'Text'], ['in_stock', 'Yes/No'], ['collected', 'Date']]);
  deepEq(B.records(42, 120), recs, 'the same seed gives the same table');
  recs.forEach((r, i) => {
    assert.strictEqual(r.id, i + 1);
    assert.strictEqual(typeof r.height_cm, 'number');
    assert.strictEqual(typeof r.in_stock, 'boolean');
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(r.collected));
  });
  assert.ok(B.FIELDS.filter((f) => f.key).length === 1, 'one primary key');
});

test('sorting: ascending and descending on Number, Text and Date fields, ties broken by id', () => {
  const up = B.runQuery(recs, {where: [], sort: {field: 'height_cm', dir: 'asc'}}).rows;
  const down = B.runQuery(recs, {where: [], sort: {field: 'height_cm', dir: 'desc'}}).rows;
  for (let i = 1; i < up.length; i++) {
    assert.ok(up[i].height_cm >= up[i - 1].height_cm);
    assert.ok(down[i].height_cm <= down[i - 1].height_cm);
    if (up[i].height_cm === up[i - 1].height_cm) assert.ok(up[i].id > up[i - 1].id, 'ties by id');
  }
  const bySpecies = B.runQuery(recs, {where: [], sort: {field: 'species', dir: 'asc'}}).rows;
  assert.ok(bySpecies[0].species <= bySpecies[bySpecies.length - 1].species);
  const byDate = B.runQuery(recs, {where: [], sort: {field: 'collected', dir: 'desc'}}).rows;
  assert.ok(byDate[0].collected >= byDate[byDate.length - 1].collected);
  assert.strictEqual(B.runQuery(recs, {where: []}).count, 120, 'no conditions: every record');
});

test('filtering with AND (Gr 8): every condition must hold; Number and Yes/No values are typed', () => {
  const q = {where: [{field: 'in_stock', op: '=', value: 'Yes'}, {field: 'height_cm', op: '<', value: '40'}], join: 'AND'};
  const res = B.runQuery(recs, q);
  assert.ok(res.ok);
  deepEq(res.rows.map((r) => r.id), recs.filter((r) => r.in_stock && r.height_cm < 40).map((r) => r.id));
  const colour = B.runQuery(recs, {where: [{field: 'colour', op: '=', value: 'PINK'}, {field: 'water', op: '<>', value: 'low'}]});
  deepEq(colour.rows.map((r) => r.id), recs.filter((r) => r.colour === 'pink' && r.water !== 'low').map((r) => r.id), 'text matches ignore case');
  const ops8 = B.opsFor(8, 'Text').concat(B.opsFor(8, 'Number'));
  assert.ok(!ops8.includes('one of') && !ops8.includes('between') && !ops8.includes('contains'), 'Gr 8 has no Gr 9 ops');
  deepEq(B.opsFor(8, 'Yes/No'), ['=']);
});

test('Gr 9: OR across fields, ranges (between, Dates), one of, contains and Count', () => {
  const or = B.runQuery(recs, {where: [{field: 'region', op: '=', value: 'Boland'}, {field: 'water', op: '=', value: 'high'}], join: 'OR'});
  deepEq(or.rows.map((r) => r.id), recs.filter((r) => r.region === 'Boland' || r.water === 'high').map((r) => r.id));
  const and = B.runQuery(recs, {where: [{field: 'region', op: '=', value: 'Boland'}, {field: 'water', op: '=', value: 'high'}], join: 'AND'});
  assert.ok(and.count < or.count, 'OR finds more than AND');
  const range = B.runQuery(recs, {where: [{field: 'height_cm', op: 'between', value: '30 and 60'}]});
  deepEq(range.rows.map((r) => r.id), recs.filter((r) => r.height_cm >= 30 && r.height_cm <= 60).map((r) => r.id), 'between includes both ends');
  deepEq(B.runQuery(recs, {where: [{field: 'height_cm', op: 'between', value: '60 to 30'}]}).count, range.count, 'either order, "to" works');
  deepEq(B.runQuery(recs, {where: [{field: 'height_cm', op: 'between', value: '30-60'}]}).count, range.count, 'a Number range can use a dash');
  const dates = B.runQuery(recs, {where: [{field: 'collected', op: 'between', value: '2025-03-01 and 2025-06-30'}]});
  deepEq(dates.rows.map((r) => r.id), recs.filter((r) => r.collected >= '2025-03-01' && r.collected <= '2025-06-30').map((r) => r.id));
  const since = B.runQuery(recs, {where: [{field: 'collected', op: '>=', value: '2026'}]});
  deepEq(since.rows.map((r) => r.id), recs.filter((r) => r.collected >= '2026-01-01').map((r) => r.id), 'a bare year means 1 January');
  const oneOf = B.runQuery(recs, {where: [{field: 'colour', op: 'one of', value: 'pink, red'}]});
  deepEq(oneOf.rows.map((r) => r.id), recs.filter((r) => r.colour === 'pink' || r.colour === 'red').map((r) => r.id));
  const has = B.runQuery(recs, {where: [{field: 'region', op: 'contains', value: 'berg'}]});
  assert.ok(has.rows.every((r) => /berg/.test(r.region)) && has.count === recs.filter((r) => /berg/.test(r.region)).length);
  const count = B.runQuery(recs, {where: [{field: 'in_stock', op: '=', value: 'Yes'}], count: true});
  assert.strictEqual(count.count, recs.filter((r) => r.in_stock).length);
  ['one of', 'between', 'contains'].forEach((op) => assert.ok(B.opsFor(9, 'Text').concat(B.opsFor(9, 'Number')).includes(op), op));
});

test('data types: comparing a Number field to text, measuring Text, or a Yes/No that is not Yes or No is explained, not run', () => {
  const tall = B.runQuery(recs, {where: [{field: 'height_cm', op: '>', value: 'tall'}]});
  assert.strictEqual(tall.ok, false);
  assert.match(tall.errors[0].why, /height_cm is a Number field\. Compare it with a number, not "tall"/);
  assert.match(B.runQuery(recs, {where: [{field: 'colour', op: '>', value: 'pink'}]}).errors[0].why, /Text is matched, not measured/);
  assert.match(B.runQuery(recs, {where: [{field: 'in_stock', op: '=', value: 'maybe'}]}).errors[0].why, /Yes\/No field\. The value must be Yes or No/);
  assert.match(B.runQuery(recs, {where: [{field: 'in_stock', op: '<', value: 'Yes'}]}).errors[0].why, /only = Yes or = No/);
  assert.match(B.runQuery(recs, {where: [{field: 'colour', op: '=', value: '60'}]}).errors[0].why, /Text field\. "60" is a number/);
  assert.match(B.runQuery(recs, {where: [{field: 'collected', op: '<', value: 'March'}]}).errors[0].why, /Date field\. Write dates like/);
  assert.match(B.runQuery(recs, {where: [{field: 'height_cm', op: 'between', value: '30'}]}).errors[0].why, /between needs two values/);
  assert.strictEqual(B.runQuery(recs, {where: [{field: 'height_cm', op: '<', value: ''}]}).errors[0].index, 0, 'the bad condition is named');
});

test('every request in 200 seeds can be answered with its own grade\'s builder; overtime too', () => {
  for (const g of [8, 9]) {
    for (let seed = 1; seed <= 200; seed++) {
      const bank = B.seedBank(g, seed);
      bank.requests.concat([B.overtimeRequest(g, bank.records, seed)]).forEach((r) => {
        const where = 'Gr ' + g + ' seed ' + seed + ' ' + r.id;
        assert.strictEqual(B.canAnswer(g, r), '', where + ': ' + B.canAnswer(g, r));
        assert.ok(r.answerCount > 0, where + ': the answer is not empty');
        assert.ok(B.checkAnswer(r, bank.records, r.query).ok, where + ': the reference query is accepted');
        assert.ok(r.par >= r.query.where.length * 3, where + ': edit par counts every chip');
        assert.ok(r.adds, where + ': says what it adds');
      });
    }
  }
  deepEq([B.QUERY_GRADES[8].overtime, B.QUERY_GRADES[9].overtime], ['and-date-sort', 'or-range']);
});

test('Gr 9 OR is really needed: the AND version of the OR request gives a different answer', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const bank = B.seedBank(9, seed);
    const r = bank.requests[0];
    const asAnd = Object.assign({}, r.query, {join: 'AND'});
    assert.strictEqual(B.checkAnswer(r, bank.records, asAnd).ok, false, 'seed ' + seed);
  }
});

test('Send to customer: right records pass (any equivalent query), extra / missing / order / Count are named', () => {
  const bank = B.seedBank(8, 7);
  const [r1, r2, r3] = bank.requests;
  // Equivalent: height_cm < n is height_cm <= n - 1.
  const n = Number(r2.query.where[1].value);
  const alt = {where: [{field: 'height_cm', op: '<=', value: String(n - 1)}, {field: 'in_stock', op: '=', value: 'yes'}], join: 'AND'};
  assert.ok(B.checkAnswer(r2, bank.records, alt).ok, 'an equivalent query is accepted');
  const loose = {where: [r1.query.where[0]], join: 'AND'};
  const extra = B.checkAnswer(r1, bank.records, loose);
  assert.strictEqual(extra.ok, false);
  assert.ok(extra.extra.length > 0);
  assert.match(extra.why, /^Record #\d+ should not be there\./);
  const tight = {where: r2.query.where.concat([]), join: 'AND'};
  tight.where = [r2.query.where[0], {field: 'height_cm', op: '<', value: '1'}];
  const missing = B.checkAnswer(r2, bank.records, tight);
  assert.ok(missing.missing.length > 0 && /is missing/.test(missing.why));
  const unsorted = Object.assign({}, r3.query, {sort: {field: 'height_cm', dir: 'asc'}});
  const order = B.checkAnswer(r3, bank.records, unsorted);
  if (r3.answer.length > 1) {
    assert.strictEqual(order.ok, false);
    assert.match(order.why, /wrong order\. Tallest first/);
  }
  const b9 = B.seedBank(9, 7);
  const cnt = b9.requests[2];
  assert.match(B.checkAnswer(cnt, b9.records, Object.assign({}, cnt.query, {count: false})).why, /Turn on Count/);
  const off = B.checkAnswer(cnt, b9.records, {where: [cnt.query.where[0]], join: 'AND', count: true});
  assert.ok(!off.ok && /You counted \d+/.test(off.why));
  assert.ok(B.queryScore(8, 8, 1) > B.queryScore(8, 12, 1) && B.queryScore(8, 8, 1) > B.queryScore(8, 8, 3), 'edits and sends under par score');
});

test('the field-design round: Gr 8 two types and the primary key; Gr 9 adds a Date and a count', () => {
  const d8 = B.designSpec(8, recs);
  const d9 = B.designSpec(9, recs);
  deepEq(d8.cards.map((c) => [c.id, c.answer]), [['germ', 'Number'], ['photo', 'Yes/No'], ['key', 'id']]);
  deepEq(d9.cards.map((c) => c.id), ['germ', 'photo', 'sown', 'key', 'aggregate']);
  assert.strictEqual(d9.cards[4].answer, recs.filter((r) => r.in_stock).length);
  assert.ok(B.designCheck(d8.cards[0], 'Number').ok);
  assert.match(B.designCheck(d8.cards[0], 'Text').why, /counted and compared/);
  assert.match(B.designCheck(d8.cards[2], 'species').why, /never repeats/);
  deepEq(d8.types, ['Text', 'Number', 'Yes/No', 'Date']);
});

// ---------------------------------------------------------------------------
// Custom rules and scoring: the choice point (§3.4 W6), never wrong.

const tiles = RB.starterTiles('trailhead');

test('rules are cleaned to the menu: three wins, three rivals, three power-ups, points and a combo', () => {
  deepEq(B.WIN.map((w) => w.id), ['collect-all', 'survive', 'reach-goal']);
  deepEq(B.ENEMY.map((e) => e.id), ['patrol', 'chase', 'bounce']);
  deepEq(B.POWER.map((p) => p.id), ['sidekick-freeze-3s', 'star-double-5s', 'shield-1']);
  const r = B.cleanRules({win: 'nonsense', enemy: 'chase', points: 9999, combo: {after: 9, x: 9}, powerUp: 'x'});
  deepEq([r.win, r.enemy, r.points, r.combo, r.powerUp], ['collect-all', 'chase', 10, {after: 5, x: 3}, 'shield-1']);
  assert.strictEqual(B.cleanRules({combo: null}).combo, null, 'the combo can be switched off');
  assert.strictEqual(B.scoreOf({points: 10, combo: {after: 3, x: 2}}, 2, false), 10);
  assert.strictEqual(B.scoreOf({points: 10, combo: {after: 3, x: 2}}, 3, false), 20, '×2 after 3 in a row');
  assert.strictEqual(B.scoreOf({points: 10, combo: {after: 3, x: 2}}, 3, true), 40, 'and doubled by the power-up');
  assert.strictEqual(B.scoreOf({points: 25, combo: null}, 5, false), 25);
});

test('the win condition decides how the preview ends: collect all, survive the timer, reach the goal', () => {
  const collect = B.simulate(tiles, {win: 'collect-all', enemy: 'patrol', powerUp: 'shield-1'});
  assert.ok(collect.result.won && /Every collectible/.test(collect.result.why));
  assert.strictEqual(collect.frames[collect.frames.length - 1].items.length, 0);
  const survive = B.simulate(tiles, {win: 'survive', enemy: 'patrol', timerSec: 15, powerUp: 'shield-1'});
  assert.ok(survive.result.won && survive.result.at === 15 * B.TICKS_PER_SEC);
  const goal = B.simulate(tiles, {win: 'reach-goal', enemy: 'patrol', powerUp: 'shield-1'});
  const last = goal.frames[goal.frames.length - 1];
  assert.ok(goal.result.won && /goal/.test(goal.result.why));
  const g = tiles.indexOf('G');
  deepEq([last.hero.x, last.hero.y], [g % 12, Math.floor(g / 12)]);
  deepEq(B.simulate(tiles, {win: 'survive', timerSec: 15}), B.simulate(tiles, {win: 'survive', timerSec: 15}), 'deterministic');
  const bare = tiles.replace(/\*/g, '.');
  assert.match(B.simulate(bare, {win: 'collect-all'}).result.why, /No collectibles on the map/);
});

test('rival behaviour: patrol stays on its row, bounce moves diagonally, chase closes in every other tick', () => {
  const path = (enemy) => B.simulate(tiles, {win: 'survive', timerSec: 10, enemy: enemy, powerUp: 'shield-1'}).frames.map((f) => f.enemy);
  const patrol = path('patrol');
  assert.ok(patrol.every((e) => e.y === patrol[0].y), 'patrol keeps its row');
  assert.ok(new Set(patrol.map((e) => e.x)).size > 1, 'and walks');
  const bounce = path('bounce');
  assert.ok(new Set(bounce.map((e) => e.y)).size > 1 && new Set(bounce.map((e) => e.x)).size > 1, 'bounce changes row and column');
  const chaseSim = B.simulate(tiles, {win: 'survive', timerSec: 10, enemy: 'chase', powerUp: 'shield-1'});
  const f = chaseSim.frames;
  assert.ok(f.slice(1).filter((x, i) => x.enemy.x === f[i].enemy.x && x.enemy.y === f[i].enemy.y).length >= Math.floor(f.length / 3),
    'chase rests every other tick');
  assert.notDeepStrictEqual(plain(patrol), plain(bounce));
});

test('power-ups and scoring: freeze stops the rival, double doubles points, shield blocks the first hit, the combo pays', () => {
  const freeze = B.simulate(tiles, {win: 'collect-all', enemy: 'patrol', powerUp: 'sidekick-freeze-3s'});
  const fi = freeze.frames.findIndex((f) => f.events.includes('freeze'));
  assert.ok(fi > 0, 'the first pickup freezes');
  assert.ok(freeze.frames.slice(fi, fi + 5).every((f) => f.enemy.x === freeze.frames[fi].enemy.x && f.frozen), 'the rival stands still');
  const dbl = B.simulate(tiles, {win: 'collect-all', enemy: 'patrol', points: 10, combo: null, powerUp: 'star-double-5s'});
  const firstGet = dbl.frames.find((f) => f.events.some((e) => /^collect:/.test(e)));
  assert.ok(firstGet.events.includes('collect:20') && firstGet.events.includes('double'), 'the pickup that starts the double pays double');
  const plainRun = B.simulate(tiles, {win: 'collect-all', enemy: 'patrol', points: 10, combo: null, powerUp: 'shield-1'});
  assert.ok(dbl.result.score > plainRun.result.score);
  // A rival parked on the hero's route: the shield takes the first hit, then lives drop.
  const near = tiles.split('');
  const route = B.simulate(tiles, {win: 'reach-goal'}).path;
  const spot = route[3];
  near[spot.y * 12 + spot.x] = 'r';
  const hitTiles = near.join('');
  const shield = B.simulate(hitTiles, {win: 'survive', timerSec: 20, enemy: 'chase', powerUp: 'shield-1'});
  const noShield = B.simulate(hitTiles, {win: 'survive', timerSec: 20, enemy: 'chase', powerUp: 'star-double-5s'});
  const hits = (s) => s.frames.filter((f) => f.events.includes('hit')).length;
  assert.ok(shield.frames.some((f) => f.events.includes('shield')), 'the shield blocks a hit');
  assert.ok(hits(noShield) > 0, 'without the shield the rival lands a hit');
  assert.ok(hits(shield) < hits(noShield), 'the shield saves a life');
  const combo = B.simulate(tiles, {win: 'collect-all', enemy: 'patrol', points: 10, combo: {after: 3, x: 2}, powerUp: 'shield-1'});
  const pays = combo.frames.flatMap((f) => f.events.filter((e) => /^collect:/.test(e)).map((e) => Number(e.split(':')[1])));
  if (pays.length >= 3) assert.strictEqual(pays[2], 20, 'the third in a row pays ×2');
  const balance = B.balanceCheck({pointsPerCoin: 10, target: 1000}, {points: 10, combo: null}, 3);
  deepEq(balance, {target: 1000, max: 30, ok: false}, 'the W4 Ledger target is re-checked against the new rules');
  assert.ok(B.balanceCheck({target: 20}, {points: 10, combo: null}, 3).ok);
  assert.strictEqual(B.balanceCheck(null, {}, 3), null);
});

test('score(): the starter compiles and drives the preview; loops, globals, a renamed function and non-numbers are refused', () => {
  const rules = {win: 'collect-all', enemy: 'patrol', points: 10, combo: {after: 3, x: 2}, powerUp: 'star-double-5s'};
  const ok = B.compileScore(B.scoreSource(rules, 9), rules);
  assert.ok(ok.ok, ok.why);
  deepEq(ok.cases.map((c) => c.got), [10, 20, 20, 20]);
  const mine = 'function score(item, combo, doubled) {\n  let points = 50;\n  if (combo >= 2) {\n    points = points + 25;\n  }\n  return points;\n}';
  const c = B.compileScore(mine, rules);
  assert.ok(c.ok);
  const sim = B.simulate(tiles, rules, {scoreFn: c.fn});
  assert.strictEqual(sim.frames.find((f) => f.events.some((e) => /^collect:/.test(e))).events.find((e) => /^collect:/.test(e)), 'collect:50');
  assert.match(B.compileScore(mine.replace('let points = 50;', 'while (true) {}'), rules).why, /"while" is not allowed/);
  assert.match(B.compileScore(mine.replace('let points = 50;', 'let points = window.x;'), rules).why, /"window" is not allowed/);
  assert.match(B.compileScore(mine.replace('function score', 'function points'), rules).why, /Keep the first line/);
  assert.match(B.compileScore(mine.replace('return points;', 'return "lots";'), rules).why, /must return a number/);
  assert.match(B.compileScore('function score(item, combo, doubled) {\n  return 0;\n}', rules).why, /always returns 0/);
  assert.match(B.compileScore('function score(item, combo, doubled) {\n  return (\n}', rules).why, /can't read it/);
});

test('the rival in code (Gr 7): chase(e, hero) starts half-written; finished, it chases in the preview; bad moves are named', () => {
  const rules = {win: 'survive', timerSec: 10, enemy: 'chase', powerUp: 'shield-1'};
  const starter = B.enemySource(rules, {starter: true});
  assert.ok(/function chase\(e, hero\)/.test(starter) && /Your turn/.test(starter));
  const half = B.compileEnemy(starter, rules);
  assert.strictEqual(half.ok, false);
  assert.match(half.why, /straight above, chase\(\) says "stay"\. It should step "up"/);
  const done = B.compileEnemy(B.enemySource(rules), rules);
  assert.ok(done.ok, done.why);
  deepEq(done.cases.map((c) => c.got), ['left', 'right', 'up', 'down']);
  assert.match(B.compileEnemy(starter.replace('return "stay";', 'return "sideways";'), rules).why, /returned "sideways"\. Return a move/);
  assert.match(B.compileEnemy(starter.replace('function chase', 'function hunt'), rules).why, /function chase\(e, hero\)/);
  // The code drives the preview: a rival that always stays never moves.
  const still = B.compileEnemy('function patrol(e, hero) {\n  return "stay";\n}', {enemy: 'patrol'});
  assert.ok(still.ok);
  const sim = B.simulate(tiles, {win: 'survive', timerSec: 10, enemy: 'patrol'}, {enemyMake: still.make});
  assert.ok(sim.frames.every((f) => f.enemy.x === sim.frames[0].enemy.x && f.enemy.y === sim.frames[0].enemy.y));
  const chasing = B.simulate(tiles, rules, {enemyMake: done.make});
  assert.notDeepStrictEqual(plain(chasing.frames.map((f) => f.enemy)), plain(sim.frames.map((f) => f.enemy)));
  ['patrol', 'bounce'].forEach((e) => assert.ok(B.compileEnemy(B.enemySource({enemy: e}), {enemy: e}).ok, e + ' starter compiles'));
  assert.match(B.compileEnemy('function bounce(e, hero) {\n  for (;;) {}\n}', {enemy: 'bounce'}).why, /"for" is not allowed/);
});

test('the Arcade Crew sees the rules as Studio Blocks; the cart record keeps the choice, code only for the Studio Crew', () => {
  const blocks = B.ruleBlocks({win: 'survive', timerSec: 30, enemy: 'chase', points: 25, combo: {after: 3, x: 2}, powerUp: 'sidekick-freeze-3s'});
  deepEq(blocks.map((b) => b.kind), ['event', 'win', 'enemy', 'score', 'score', 'power']);
  assert.match(blocks[1].text, /win when timer 30 s ends/);
  assert.match(blocks[2].text, /rival: chase the hero/);
  assert.match(blocks[3].text, /score \+ 25/);
  const rec = B.cartRules({win: 'reach-goal', enemy: 'bounce', points: 5, combo: null, powerUp: 'shield-1'}, 'own');
  deepEq([rec.win, rec.enemy, rec.points, rec.combo, rec.powerUp, rec.from], ['reach-goal', 'bounce', 5, null, 'shield-1', 'own']);
  assert.ok(rec.setAt > 0);
  assert.strictEqual(rec.code, undefined, 'blocks only: no code');
  const withCode = B.cartRules({enemy: 'chase'}, 'own', {score: 'function score(item, combo, doubled) { return 1; }', enemy: B.enemySource({enemy: 'chase'})});
  assert.ok(/function chase/.test(withCode.code.enemy) && /function score/.test(withCode.code.score));
});

// ---------------------------------------------------------------------------
// Cart v0.2.

test('the rules save to thinkaCart_t1 as cart.rules and tag the cart v0.2 (§8.3), under 40 KB', () => {
  Cart.setTheme('fynbos-neon');
  Cart.patch('title', 'Seed Sprint');
  Cart.patch('level', RB.cartLevel(tiles, 'fynbos-neon', 'own:starter:trailhead', RB.mapCheck(tiles)));
  Cart.version('v0.1', 5);
  const rules = {win: 'collect-all', enemy: 'chase', points: 25, combo: {after: 3, x: 2}, powerUp: 'star-double-5s'};
  const score = 'function score(item, combo, doubled) {\n  let points = 25;\n  if (doubled) {\n    points = points * 2;\n  }\n  return points;\n}';
  const rec = B.cartRules(rules, 'own', {score: score, enemy: B.enemySource(rules)});
  assert.ok(Cart.patch('rules', rec));
  Cart.version('v0.2', 6);
  const cart = Cart.read();
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.title, 'Seed Sprint');
  deepEq([cart.rules.win, cart.rules.enemy, cart.rules.points, cart.rules.powerUp, cart.rules.from],
    ['collect-all', 'chase', 25, 'star-double-5s', 'own']);
  deepEq(cart.rules.combo, {after: 3, x: 2});
  assert.strictEqual(cart.rules.code.score, score);
  assert.ok(B.compileScore(cart.rules.code.score, cart.rules).ok, 'what is saved still compiles');
  assert.ok(B.compileEnemy(cart.rules.code.enemy, cart.rules).ok);
  assert.ok(cart.versions.some((v) => v.tag === 'v0.1' && v.week === 5), 'v0.1 is kept');
  assert.ok(cart.versions.some((v) => v.tag === 'v0.2' && v.week === 6));
  assert.ok(cart.level.tiles === tiles, 'the W5 level is untouched');
  assert.ok(Cart.fits(cart));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  // The rules screen starts from what is saved, not the defaults.
  assert.strictEqual(B.cleanRules(cart.rules).points, 25);
});

test('Planner exposes its run for tests and the facilitator; SQL is written from the query chips', () => {
  assert.strictEqual(Planner.studio(6), false);
  assert.strictEqual(Planner.studio(7), true);
  assert.strictEqual(Planner.sqlOf({where: [{field: 'colour', op: 'one of', value: 'pink, red'}, {field: 'height_cm', op: '<', value: '60'}],
    join: 'AND', sort: {field: 'height_cm', dir: 'desc'}}),
  "SELECT * FROM seeds WHERE colour IN ('pink', 'red') AND height_cm < 60 ORDER BY height_cm DESC;");
  assert.strictEqual(Planner.sqlOf({where: [{field: 'region', op: 'contains', value: 'berg'}, {field: 'in_stock', op: '=', value: 'Yes'}],
    join: 'AND', count: true}), "SELECT COUNT(*) FROM seeds WHERE region LIKE '%berg%' AND in_stock = Yes;");
  assert.strictEqual(Planner.sqlOf({where: [{field: 'height_cm', op: 'between', value: '20 and 50'}], join: 'OR'}),
    'SELECT * FROM seeds WHERE height_cm BETWEEN 20 AND 50;');
  assert.strictEqual(Planner.sqlOf({where: [{field: 'collected', op: 'between', value: '2025-03-01 and 2025-06-30'}]}),
    "SELECT * FROM seeds WHERE collected BETWEEN '2025-03-01' AND '2025-06-30';", 'dates keep their dashes');
});

console.log('\n' + passed + ' tests passed');
