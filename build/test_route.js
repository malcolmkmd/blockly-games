#!/usr/bin/env node
/**
 * Week 5 Karoo Trails (module route) model checks: the per-grade ramp
 * Gr 4–9 (§4.11), the Grade 6 / Grades 7–9 split in the outline, loader
 * and module, ThinkaSolver on child-made maps (rejects unwinnable, accepts
 * winnable), the Signal Relay interpreter and pars, the CAT Network Lab
 * checks, the Parsons explore, and the cart v0.1 save.
 * Run: node build/test_route.js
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
['appengine/common/thinka_solver.js', 'appengine/lessons/route-bank.js', 'appengine/common/thinka_cart.js',
  'appengine/lessons/outline.js', 'appengine/lessons/route.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});

const B = sandbox.RouteBank;
const S = sandbox.ThinkaSolver;
const Cart = sandbox.ThinkaCart;
const Route = sandbox.ThinkaRoute;
// The model runs in its own vm realm, so compare plain JSON copies.
const plain = (x) => JSON.parse(JSON.stringify(x));
const deepEq = (a, b, msg) => assert.deepStrictEqual(plain(a), plain(b), msg);
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

// ---------------------------------------------------------------------------
// Per-grade ramp: Arcade Crew trails.

test('Arcade Crew grids and dials step up one or two at a time (§4.11 W5)', () => {
  const g = B.TRAIL_GRADES;
  deepEq([4, 5, 6].map((n) => [g[n].w, g[n].h]), [[8, 6], [10, 7], [12, 8]]);
  deepEq([4, 5, 6].map((n) => g[n].slack), [4, 3, 2], 'slack tightens by one per grade');
  deepEq([4, 5, 6].map((n) => g[n].maxSteps), [8, 12, 16]);
  deepEq([4, 5, 6].map((n) => [g[n].moveN, g[n].say, g[n].peek]), [[false, 0, false], [true, 0, false], [true, 1, true]]);
  deepEq(B.toolboxFor(4).blocks, ['move', 'left', 'right'], 'Gr 4: move and turn only');
  assert.ok(B.toolboxFor(5).blocks.includes('moveN') && !B.toolboxFor(5).blocks.includes('say'), 'Gr 5 adds move n');
  assert.ok(B.toolboxFor(6).blocks.includes('say'), 'Gr 6 adds say');
});

test('three trails per grade, each introducing exactly one new thing', () => {
  deepEq(B.trails(4, 1).map((t) => t.introduces), ['turn', 'turns', 'hazard']);
  deepEq(B.trails(5, 1).map((t) => t.introduces), ['move-n', 'turns', 'collectible']);
  deepEq(B.trails(6, 1).map((t) => t.introduces), ['say', 'turns', 'ordered']);
  for (const g of [4, 5, 6]) {
    const list = B.trails(g, 1);
    assert.strictEqual(new Set(list.map((t) => t.introduces)).size, 3, 'no twist repeats within Gr ' + g);
  }
});

test('every seeded trail is solvable inside its cap, grid and route limit (200 seeds × Gr 4–6)', () => {
  for (const g of [4, 5, 6]) {
    const spec = B.TRAIL_GRADES[g];
    for (let seed = 1; seed <= 200; seed++) {
      const list = B.trails(g, seed).concat([B.overtimeTrail(g, seed)]);
      list.forEach((t, i) => {
        assert.ok(t.solvable, 'Gr ' + g + ' seed ' + seed + ' trail ' + (i + 1));
        assert.strictEqual(t.cap - t.par, spec.slack);
        assert.ok(t.steps <= spec.maxSteps, 'route within ' + spec.maxSteps + ' steps');
        assert.strictEqual(t.level.w, spec.w);
        assert.strictEqual(t.level.h, spec.h);
        const program = S.programFor(t.route, t.toolbox);
        assert.strictEqual(program.length, t.par, 'par is the block count of the shortest program');
        assert.ok(S.run(t.level, program).ok, 'the par program runs clean');
      });
      assert.strictEqual(list[0].turns, 1, 'trail 1 has one turn');
      assert.ok(list[1].turns >= 2, 'trail 2 has several turns');
    }
  }
});

test('trail 3 adds a hazard (Gr 4), a drop (Gr 5) or two drops in order (Gr 6)', () => {
  const t4 = B.trails(4, 9)[2];
  const t5 = B.trails(5, 9)[2];
  const t6 = B.trails(6, 9)[2];
  assert.ok(t4.level.cells.includes(S.HAZARD) && t4.level.items.length === 0);
  assert.strictEqual(t5.level.items.length, 1);
  assert.ok(t6.level.ordered && t6.level.items.length === 2);
  // Order matters: walking straight through drop 2 then 1 is not enough.
  const greedy = S.fromRows(t6.rows, {moves: 'turtle', dir: t6.dir});
  greedy.ordered = false;
  assert.ok(S.solve(greedy).steps < t6.steps, 'the ordered route is longer than the unordered one');
});

test('seeds vary the trail (variant and mirror) so a table rarely shares one', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    seen.add(B.trails(5, seed).map((t) => t.variant + t.mirror).join('|'));
  }
  assert.ok(seen.size >= 15, 'at least 15 different Gr 5 trail sets in 40 seeds, got ' + seen.size);
});

test('the runner reports bumps, thorns, missing drops, order and a missing say', () => {
  const t4 = B.trails(4, 3)[2];
  assert.strictEqual(S.run(t4.level, [{op: 'move', n: 1}, {op: 'move', n: 1}, {op: 'move', n: 1}]).reason !== '', true);
  const hazardFirst = B.buildTrail(4, B.TRAILS[4][2], 2, 0, 0);
  assert.strictEqual(S.run(hazardFirst.level, [{op: 'move', n: 1}, {op: 'move', n: 1}]).reason, 'hazard');
  const t1 = B.buildTrail(4, B.TRAILS[4][0], 0, 0, 0);
  assert.strictEqual(S.run(t1.level, [{op: 'right'}, {op: 'move', n: 1}]).reason, 'bump');
  assert.strictEqual(S.run(t1.level, [{op: 'move', n: 1}]).reason, 'short');
  const drop = B.buildTrail(5, B.TRAILS[5][2], 2, 0, 0);
  assert.strictEqual(S.run(drop.level, [{op: 'move', n: 7}]).reason, 'items');
  const say = B.buildTrail(6, B.TRAILS[6][0], 0, 0, 0);
  const noSay = S.programFor(say.route, {moveN: true});
  assert.strictEqual(S.run(say.level, noSay).reason, 'say');
  assert.strictEqual(S.run(say.level, noSay.concat([{op: 'say', text: 'Water!'}])).ok, true);
  const ord = B.buildTrail(6, B.TRAILS[6][2], 2, 0, 0);
  assert.strictEqual(S.run(ord.level, [{op: 'move', n: 7}, {op: 'left'}, {op: 'left'}, {op: 'move', n: 2}, {op: 'right'},
    {op: 'move', n: 2}, {op: 'say'}]).reason !== '', true);
  assert.match(B.trailOops({reason: 'order'}, ord), /in order/);
});

test('the hint finds the first block that leaves every shortest trail', () => {
  const t = B.buildTrail(4, B.TRAILS[4][0], 0, 0, 0);
  const good = S.programFor(t.route, t.toolbox);
  assert.strictEqual(Route.firstWrongBlock(t.level, good), good.length, 'a par program has no wrong block');
  const bad = good.slice();
  bad.splice(1, 0, {op: 'left'});
  assert.strictEqual(Route.firstWrongBlock(t.level, bad), 1);
});

test('Grade 6 Peek at the code turns blocks into read-only JavaScript', () => {
  deepEq(B.peekCode([{op: 'move', n: 3}, {op: 'right'}, {op: 'move', n: 1}, {op: 'say', text: 'Water!'}]),
      ['moveForward(3);', 'turnRight();', 'moveForward();', 'say("Water!");']);
  assert.ok(B.trailScore(8, 8, 1) > B.trailScore(8, 10, 1), 'par scores more than over par');
  assert.ok(B.trailScore(8, 8, 1) > B.trailScore(8, 8, 3), 'fewer runs score more');
});

// ---------------------------------------------------------------------------
// Per-grade ramp: Studio Crew relays.

test('Studio Crew relays: Gr 7 starts small, Gr 8 tighter, Gr 9 at exact size par', () => {
  deepEq(B.relays(7, 1).map((p) => p.id), ['pass', 'swap', 'add']);
  deepEq(B.relays(8, 1).map((p) => p.id), ['swap', 'add', 'triple']);
  deepEq(B.relays(9, 1).map((p) => p.id), ['add', 'triple', 'sub']);
  deepEq([7, 8, 9].map((g) => B.RELAY_GRADES[g].slack), [2, 1, 0]);
  for (const g of [7, 8, 9]) {
    const list = B.relays(g, 5);
    assert.strictEqual(new Set(list.map((p) => p.introduces)).size, 3, 'each relay introduces something new');
    list.forEach((p) => assert.strictEqual(p.cap - p.sizePar, B.RELAY_GRADES[g].slack));
  }
  assert.ok(B.relays(9, 2).some((p) => p.inbox.some((v) => v < 0)) || B.relayInbox(B.RELAYS.sub, 9, 77).some((v) => v < 0),
      'Gr 9 inboxes include negatives');
});

test('reference relay programs meet size and speed par on 50 random inboxes', () => {
  for (const id of Object.keys(B.RELAYS)) {
    const p = B.RELAYS[id];
    const ref = B.parseRelay(p.ref).program;
    for (let s = 1; s <= 50; s++) {
      for (const g of [7, 8, 9]) {
        const inbox = B.relayInbox(p, g, s * 31);
        const run = B.runRelay(ref, inbox);
        assert.ok(run.ok, id + ' runs');
        deepEq(run.outbox, B.expected(p, inbox), id + ' outbox');
        assert.strictEqual(run.steps, ref.length * inbox.length / p.group, id + ' speed = size × groups');
      }
    }
  }
});

test('relay check rejects wrong outboxes, over-cap programs and hard-coded runs', () => {
  const swap = B.relayFor(7, 'swap', 11, 1);
  assert.strictEqual(B.relayCheck(swap, B.parseRelay('IN\nOUT').program, 1).ok, false, 'pass-through is not a swap');
  const long = B.parseRelay('IN\nCOPYTO 0\nCOPYTO 1\nCOPYTO 2\nIN\nOUT\nCOPYFROM 0\nOUT\nCOPYFROM 1').program;
  const over = B.relayCheck(swap, long, 1);
  assert.strictEqual(over.ok, false);
  assert.match(over.error, /over the limit of/);
  assert.strictEqual(B.relayCheck(swap, B.parseRelay(swap.ref).program, 1).ok, true);
  const add = B.relayFor(8, 'add', 3, 1);
  const wrongOrder = B.relayCheck(add, B.parseRelay('IN\nADD 0\nCOPYTO 0\nIN\nOUT').program, 1);
  assert.strictEqual(wrongOrder.ok, false);
  assert.match(wrongOrder.error, /Pad 0 is empty/, 'ADD before COPYTO stops at an empty pad');
  const dry = B.runRelay(B.parseRelay('IN\nIN\nOUT').program, [1, 2, 3]);
  assert.match(dry.error, /ran dry/);
  assert.strictEqual(B.parseRelay('IN\nCOPYTO 3\nJUMP').errors.length, 2, 'pad 3 and JUMP are refused');
  assert.strictEqual(B.relayHint(swap, B.parseRelay('IN\nOUT').program).line, 1);
});

// ---------------------------------------------------------------------------
// The Grade 6 / Grades 7–9 split.

test('t1w5 routes Gr 1–3 to sequence, Gr 4–6 to the Arcade Crew and Gr 7–9 to the Studio Crew', () => {
  const lesson = sandbox.ThinkaLessons.lessonByWeek(5);
  assert.strictEqual(lesson.player, 'sequence', 'Grades 1–3 keep the sequence lesson');
  const tr = (g) => sandbox.ThinkaLessons.trackForGrade(lesson, g);
  deepEq([1, 2, 3].map((g) => tr(g).player), ['sequence', 'sequence', 'sequence']);
  deepEq([4, 5, 6].map((g) => [tr(g).player, tr(g).crew]), [['route', 'arcade'], ['route', 'arcade'], ['route', 'arcade']]);
  deepEq([7, 8, 9].map((g) => [tr(g).player, tr(g).crew]), [['route', 'studio'], ['route', 'studio'], ['route', 'studio']]);
  assert.strictEqual(sandbox.ThinkaLessons.bandForGrade(6), 'intermediate');
  assert.strictEqual(sandbox.ThinkaLessons.bandForGrade(7), 'senior');
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'appengine/common/progress_catalog.json'), 'utf8'));
  const w5 = catalog.lessons ? catalog.lessons.find((l) => l.id === 't1w5') :
      JSON.stringify(catalog).indexOf('"t1w5"') !== -1 && null;
  if (w5) {
    deepEq(w5.tracks.arcade.grades, [4, 6]);
    deepEq(w5.tracks.studio.grades, [7, 9]);
  }
});

test('the route module decides the crew by grade, never by band', () => {
  const M = sandbox.ThinkaModules.route;
  const ids = (list) => list.map((s) => s.id);
  deepEq(ids(M.scenes('intermediate', 6)), ['gap', 'swap']);
  deepEq(ids(M.scenes('senior', 6)), ['gap', 'swap'], 'a Grade 6 with a senior band is still Arcade Crew');
  deepEq(ids(M.exercise('senior', 6)), ['trail1', 'trail2', 'trail3', 'map']);
  deepEq(ids(M.scenes('intermediate', 7)), ['parsons', 'trace'], 'a Grade 7 with an intermediate band is Studio Crew');
  deepEq(ids(M.exercise('intermediate', 7)), ['relay1', 'relay2', 'relay3', 'map'], 'Grade 7 has no CAT Desk');
  deepEq(ids(M.exercise('senior', 8)), ['relay1', 'relay2', 'relay3', 'netlab', 'map']);
  deepEq(ids(M.exercise('senior', 9)), ['relay1', 'relay2', 'relay3', 'netlab', 'map']);
  deepEq([4, 5, 6, 7, 8, 9].map((g) => Route.crew(g)), ['Arcade Crew', 'Arcade Crew', 'Arcade Crew', 'Studio Crew', 'Studio Crew', 'Studio Crew']);
  assert.strictEqual(typeof M.overtime, 'function');
});

test('the loader sends ?grade=6 to route with an intermediate band and ?grade=2 to sequence', () => {
  const src = fs.readFileSync(path.join(ROOT, 'appengine/lessons/load.js'), 'utf8');
  const world = {console, THINKA_LESSONS: sandbox.THINKA_LESSONS, ThinkaLessons: sandbox.ThinkaLessons, localStorage: sandbox.localStorage};
  world.window = world;
  vm.createContext(world);
  vm.runInContext(src, world);
  const at = (search) => {
    world.location = {search: search};
    return world.ThinkaLessonLoader.resolveSlug();
  };
  assert.strictEqual(at('?week=5&grade=2').slug, 'sequence');
  assert.strictEqual(at('?week=5&grade=6').slug, 'route');
  assert.strictEqual(at('?week=5&grade=7').slug, 'route');
  assert.strictEqual(at('?week=5').slug, 'sequence', 'no grade: the Grades 1–3 default');
  deepEq(world.ThinkaLessonLoader.MODULE_FILES.route.slice(0, 2), ['common/thinka_cart.js', 'common/thinka_solver.js']);
  assert.ok(src.indexOf('ThinkaLessons.bandForGrade(grade)') !== -1, 'an explicit grade decides the band');
});

// ---------------------------------------------------------------------------
// ThinkaSolver on a child's own Level 1.

test('starter layouts can be finished; the blank map cannot (yet)', () => {
  B.STARTERS.forEach((s) => {
    const c = B.mapCheck(B.starterTiles(s.id));
    assert.ok(c.ok, s.id + ': ' + c.reason);
    assert.ok(c.counts.items >= 1 && c.counts.hazards >= 1 && c.counts.rivals === 1);
    assert.ok(c.par > 10);
  });
  const blank = B.mapCheck(B.blankTiles());
  assert.strictEqual(blank.ok, false);
  assert.match(blank.reason, /cannot be reached/);
  assert.ok(blank.blocked.length > 0, 'the blocked spot is shaded');
});

test('the solver rejects unwinnable maps and accepts winnable ones', () => {
  // Paint a straight trail across the blank map: winnable, par 9.
  let t = B.blankTiles();
  for (let x = 2; x <= 9; x++) t = B.paint(t, x, 4, '.');
  let c = B.mapCheck(t);
  assert.ok(c.ok);
  assert.strictEqual(c.par, 9);
  // A thorn across the only trail: unwinnable, blocked spot next to it.
  const thorn = B.paint(t, 6, 4, '^');
  c = B.mapCheck(thorn);
  assert.strictEqual(c.ok, false);
  assert.ok(c.blocked.some((p) => p.x === 6 && p.y === 4), 'the thorn tile is shaded');
  // The second hazard kind blocks too.
  assert.strictEqual(B.mapCheck(B.paint(t, 6, 4, '~')).ok, false);
  // A detour around the thorn makes it winnable again, and par grows.
  let detour = thorn;
  [[5, 3], [6, 3], [7, 3]].forEach((p) => { detour = B.paint(detour, p[0], p[1], '.'); });
  c = B.mapCheck(detour);
  assert.ok(c.ok);
  assert.strictEqual(c.par, 11);
  // A collectible walled off: unwinnable until it is reachable.
  const sealed = B.paint(t, 5, 1, '*');
  c = B.mapCheck(sealed);
  assert.strictEqual(c.ok, false);
  assert.match(c.reason, /collectible/i);
  let opened = sealed;
  [[5, 2], [5, 3]].forEach((p) => { opened = B.paint(opened, p[0], p[1], '.'); });
  assert.ok(B.mapCheck(opened).ok);
  assert.strictEqual(B.mapCheck(opened).par, 9 + 6);
  // The rival's spawn is walkable.
  assert.ok(B.mapCheck(B.paint(t, 4, 4, 'r')).ok);
});

test('start and goal move rather than multiply; missing ones are named', () => {
  let t = B.starterTiles('trailhead');
  t = B.paint(t, 2, 1, 'S');
  assert.strictEqual(t.split('S').length - 1, 1, 'one start');
  assert.strictEqual(B.paint(t, 2, 1, '#'), t, 'painting over the start does nothing');
  const noGoal = t.replace('G', '.');
  assert.match(B.mapCheck(noGoal).reason, /goal/i);
  assert.match(B.mapCheck('#'.repeat(95) + 'S').reason, /goal/i);
  assert.match(B.mapCheck('S'.repeat(2) + '#'.repeat(94)).reason, /one hero/i);
});

test('the solver is the same code in Node and the browser (UMD) and checks Maze and lesson boards', () => {
  const solverSrc = fs.readFileSync(path.join(ROOT, 'appengine/common/thinka_solver.js'), 'utf8');
  assert.match(solverSrc, /module\.exports = api/);
  assert.match(solverSrc, /root\.ThinkaSolver = api/);
  const Node = require(path.join(ROOT, 'appengine/common/thinka_solver.js'));
  const m = {map: [[0, 0, 0, 0], [0, 2, 1, 3], [0, 0, 0, 0]], maxBlocks: 2};
  assert.ok(Node.check(Node.fromMaze(m)).ok);
  assert.strictEqual(Node.check(Node.fromMaze({map: m.map, maxBlocks: 1})).ok, false, 'over the block cap');
  const board = Node.fromBoard({cols: 3, rows: 2, start: {c: 0, r: 1}, charge: {c: 2, r: 0}, walls: [{c: 0, r: 0}]});
  deepEq(Node.solve(board).actions, ['right', 'right', 'up']);
  const gate = Node.fromRows(['S.a', '.#A', '.#G'], {moves: 'abs'});
  deepEq(Node.solve(gate).actions, ['right', 'right', 'down', 'down'], 'switch first, then the gate');
  assert.ok(Node.layoutSimilarity(Node.fromRows(['S.G']), Node.fromRows(['G', '.', 'S'])) === 1, 'rotations are the same layout');
});

// ---------------------------------------------------------------------------
// Explore.

test('the Arcade explore answers solve; the Studio Parsons needs init → update → draw', () => {
  const gap = B.EXPLORE_ARCADE.gap;
  const filled = gap.program.slice();
  filled[2] = {op: gap.answer};
  assert.ok(S.run(B.exploreLevel('gap'), filled).ok);
  ['right', 'move'].forEach((wrong) => {
    const f = gap.program.slice();
    f[2] = wrong === 'move' ? {op: 'move', n: 1} : {op: wrong};
    assert.strictEqual(S.run(B.exploreLevel('gap'), f).ok, false);
  });
  const sw = B.EXPLORE_ARCADE.swap;
  assert.strictEqual(S.run(B.exploreLevel('swap'), sw.program).ok, false, 'the swapped program bumps');
  const fixed = sw.program.slice();
  [fixed[sw.fix[0]], fixed[sw.fix[1]]] = [fixed[sw.fix[1]], fixed[sw.fix[0]]];
  assert.ok(S.run(B.exploreLevel('swap'), fixed).ok);
  const right = B.PARSONS.map((l) => l.id);
  assert.ok(B.parsonsRun(right).ok);
  const drawFirst = ['hero', 'x', 'tic', 'cls', 'move', 'spr', 'end'];
  const res = B.parsonsRun(drawFirst);
  assert.strictEqual(res.ok, false);
  assert.strictEqual(res.stopAt, 3, 'the signal stops at the line that runs too early');
  for (let seed = 1; seed <= 30; seed++) {
    const sh = B.parsonsShuffle(seed);
    assert.strictEqual(sh.length, 7);
    assert.strictEqual(B.parsonsRun(sh).ok, false, 'the shuffle never starts solved');
  }
  const tr = B.TRACE;
  deepEq(B.runRelay(B.parseRelay(tr.program).program, tr.inbox).outbox, tr.choices[tr.answer]);
});

// ---------------------------------------------------------------------------
// CAT Desk · Network Lab.

test('Network Lab: Gr 8 four cards, Gr 9 adds the URL; answers are checked', () => {
  const s8 = B.netlabSpec(8, 4, {});
  const s9 = B.netlabSpec(9, 4, {});
  deepEq(s8.tasks.map((t) => t.id), ['trace', 'lanwan', 'ip', 'fix']);
  deepEq(s9.tasks.map((t) => t.id), ['trace', 'lanwan', 'ip', 'fix', 'url']);
  const [trace, lanwan, ip, fix] = s8.tasks;
  assert.ok(B.netlabCheck(trace, ['ap', 'switch', 'hub']).ok);
  assert.strictEqual(B.netlabCheck(trace, ['switch', 'ap', 'hub']).ok, false);
  const right = {};
  lanwan.cards.forEach((c) => { right[c.id] = c.kind; });
  assert.ok(B.netlabCheck(lanwan, right).ok);
  assert.ok(lanwan.cards.some((c) => c.kind === 'lan') && lanwan.cards.some((c) => c.kind === 'wan'));
  const flipped = Object.assign({}, right, {[lanwan.cards[0].id]: lanwan.cards[0].kind === 'lan' ? 'wan' : 'lan'});
  const bad = B.netlabCheck(lanwan, flipped);
  assert.strictEqual(bad.ok, false);
  deepEq(bad.wrong, [lanwan.cards[0].id]);
  const good = ip.choices.find((c) => c.ok);
  assert.ok(B.sameSubnet(good.ip, ip.hubIp) && good.ip !== ip.hubIp);
  assert.ok(B.netlabCheck(ip, good.ip).ok);
  ip.choices.filter((c) => !c.ok).forEach((c) => {
    const r = B.netlabCheck(ip, c.ip);
    assert.strictEqual(r.ok, false);
    assert.ok(r.why.length > 10, 'a purple reason for ' + c.ip);
  });
  assert.ok(B.netlabCheck(fix, 'ip').ok, 'the fix is the laptop\'s address');
  assert.strictEqual(B.netlabCheck(fix, 'router').ok, false);
  assert.strictEqual(B.sameSubnet(fix.labIp, s8.hubIp), false, 'the broken laptop is on the wrong subnet');
  const url = s9.tasks[4];
  assert.ok(B.netlabCheck(url, ['protocol', 'domain', 'path', 'query']).ok);
  assert.strictEqual(B.netlabCheck(url, ['domain', 'protocol', 'path', 'query']).ok, false);
  assert.ok(/internet/i.test(B.DEVICES.router) && /LAN/.test(B.DEVICES.switch));
});

// ---------------------------------------------------------------------------
// Cart v0.1.

test('Level 1 and the intro save to thinkaCart_t1 and tag the cart v0.1', () => {
  Cart.setTheme('space-veld');
  const tiles = B.starterTiles('crossroads');
  const check = B.mapCheck(tiles);
  const level = B.cartLevel(tiles, 'space-veld', 'own:starter:crossroads', check);
  assert.strictEqual(level.w, 12);
  assert.strictEqual(level.h, 8);
  assert.strictEqual(level.tiles.length, 96);
  assert.strictEqual(level.par, check.par);
  deepEq(level.hazards, ['crater', 'rockfall'], 'Space Veld hazards');
  assert.strictEqual(level.goal, 'pad', 'Space Veld lands on a pad');
  assert.ok(Cart.byteSize(level) <= 1024, 'level ≤ 1 KB (§8.3)');
  assert.ok(Cart.patch('level', level));
  assert.ok(Cart.patch('intro', {steps: B.INTRO_PRESET.slice(), code: B.introCode(B.INTRO_PRESET).join('\n'), from: 'preset'}));
  Cart.version('v0.1', 5);
  const cart = Cart.read();
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.level.tiles, tiles);
  assert.ok(cart.versions.some((v) => v.tag === 'v0.1' && v.week === 5));
  assert.ok(B.mapCheck(cart.level.tiles).ok, 'what is saved can be finished');
  deepEq(B.introCode(['title', 'walk', 'go']), ['function intro() {', '  title();', '  walk(3);', '  go();', '}']);
  assert.strictEqual(B.levelCode(tiles).length, 10);
  assert.ok(Cart.fits(cart));
});

console.log('\n' + passed + ' tests passed');
