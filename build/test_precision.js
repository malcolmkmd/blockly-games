#!/usr/bin/env node
/**
 * Week 2 `precision`: Pixel Forge blueprints and click par, the Gr 4–9
 * ramp, the Desk Speedrun tasks and validators, CAT file tasks, the
 * cart v2 schema and v1 upgrade, and t1w2 routing by grade.
 * Run: node build/test_precision.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const store = {data: {}};
const sandbox = {
  console: console,
  localStorage: {
    getItem(key) { return Object.prototype.hasOwnProperty.call(store.data, key) ? store.data[key] : null; },
    setItem(key, value) { store.data[key] = String(value); },
    removeItem(key) { delete store.data[key]; }
  }
};
vm.createContext(sandbox);
['appengine/lessons/kit.js', 'appengine/lessons/kit-os.js', 'appengine/lessons/precision-bank.js',
  'appengine/common/thinka_cart.js', 'appengine/common/thinka_metrics.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});
const B = sandbox.PrecisionBank;
const OS = sandbox.ThinkaOS;
const Cart = sandbox.ThinkaCart;

const plain = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b, msg) => assert.deepStrictEqual(plain(a), plain(b), msg);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

// ---------------------------------------------------------------------------
// Pixel Forge

test('the blueprint bank has 40 sprites with the right sizes and colours', () => {
  const all = B.allBlueprints();
  assert.strictEqual(all.length, 40);
  assert.strictEqual(new Set(all.map((bp) => bp.id)).size, 40);
  all.forEach((bp) => {
    assert.strictEqual(bp.grid.length, bp.w * bp.h, bp.id);
    assert.ok([8, 12, 16].indexOf(bp.size) !== -1);
    assert.ok(bp.letters.length >= 1 && bp.letters.length <= (bp.size === 8 ? 3 : 4), bp.id + ' colours');
    assert.ok(bp.grid.some((v) => v > 0), bp.id + ' not empty');
    bp.palette.forEach((hex) => assert.match(hex, /^#[0-9A-F]{6}$/i));
  });
  [8, 12, 16].forEach((size) => {
    [1, 2, 3].forEach((tier) => {
      assert.ok(B.TIERS[size][tier].length >= 4, size + ' tier ' + tier + ' has a pool to seed from');
    });
  });
});

test('round 1 is one colour, round 2 adds a colour, round 3 adds more or an outline', () => {
  B.allBlueprints().forEach((bp) => {
    if (bp.tier === 1) assert.strictEqual(bp.letters.length, 1, bp.id);
    if (bp.tier === 2) assert.strictEqual(bp.letters.length, 2, bp.id);
    if (bp.tier === 3) assert.ok(bp.letters.length >= 3 || bp.letters.indexOf('k') !== -1, bp.id);
  });
});

test('per grade: Gr 4 8×8 3 colours no timer, Gr 5 12×12 + line, Gr 6 16×16 + mirror and select-move', () => {
  const g4 = B.forgeSpec(4);
  const g5 = B.forgeSpec(5);
  const g6 = B.forgeSpec(6);
  same([g4.size, g4.colours, g4.timer], [8, 3, false]);
  same([g5.size, g5.colours, g5.timer], [12, 4, true]);
  same([g6.size, g6.colours], [16, 4]);
  assert.strictEqual(g4.tools.indexOf('line'), -1);
  assert.notStrictEqual(g5.tools.indexOf('line'), -1);
  assert.strictEqual(g5.tools.indexOf('mirror'), -1);
  assert.notStrictEqual(g6.tools.indexOf('mirror'), -1);
  assert.notStrictEqual(g6.tools.indexOf('select'), -1);
  assert.ok(g4.slack > g5.slack && g5.slack > g6.slack, 'slack tightens 40% → 25% → 15%');
  assert.strictEqual(g6.frames, 2);
});

test('three seeded blueprint rounds: deterministic, tiers 1-2-3, no repeats, swatches per grade', () => {
  [4, 5, 6].forEach((grade) => {
    const a = B.forgeRounds(grade, 42);
    const b = B.forgeRounds(grade, 42);
    same(a.map((r) => r.id), b.map((r) => r.id));
    same(a.map((r) => r.tier), [1, 2, 3]);
    assert.strictEqual(new Set(a.map((r) => r.key)).size, 3);
    a.forEach((bp) => {
      assert.strictEqual(bp.size, B.forgeSpec(grade).size);
      assert.strictEqual(bp.palette.length, grade === 4 ? 3 : 4, 'swatches');
      assert.ok(bp.par >= bp.expert, 'par includes slack');
    });
    const seen = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      seen.add(B.forgeRounds(grade, seed).map((r) => r.key).join(','));
    }
    assert.ok(seen.size >= 8, 'seeds give different rounds (' + seen.size + ')');
  });
});

test('click par: fill and lines beat pixel-by-pixel, mirror halves symmetric work', () => {
  const ring = B.blueprint(12, 'ring', 1);
  const cells = ring.grid.filter(Boolean).length;
  assert.ok(B.expertClicks(ring, ['pencil', 'fill', 'line']) < cells, 'expert beats clicking every pixel');
  const shield = B.blueprint(12, 'shield', 2);
  assert.ok(shield.symmetric);
  assert.ok(B.expertClicks(shield, ['pencil', 'fill', 'line', 'mirror']) < B.expertClicks(shield, ['pencil', 'fill', 'line']));
  const heart = B.blueprint(8, 'heart', 1);
  const heartCells = heart.grid.filter(Boolean).length;
  const heartExpert = B.expertClicks(heart, ['pencil']);
  assert.strictEqual(heartExpert, 7, 'one drag per row beats 38 single clicks');
  assert.ok(heartExpert < heartCells / 4);
  assert.strictEqual(B.clickPar(heart, 4), Math.ceil(heartExpert * 1.4));
  const crest = B.blueprint(12, 'shield', 2);
  const inside = crest.letters.indexOf('b') + 1;
  assert.strictEqual(B.strokes(crest.grid, 12, 12, inside, {}), 1, 'a region inside an outline is one fill press');
  const potion = B.blueprint(8, 'potion', 2);
  assert.ok(B.strokes(potion.grid, 8, 8, potion.letters.indexOf('j') + 1, {}) > 1, 'a leaky outline cannot be filled');
  const arrow = B.blueprint(12, 'arrow', 1);
  assert.ok(B.clickPar(arrow, 5) >= 10, 'a solid 12×12 shape is not a two-click job');
});

test('score: under par beats over par; misses and ghosts cost a little, never below 100', () => {
  assert.ok(B.forgeScore(5, 6, 0, 0) > B.forgeScore(12, 6, 0, 0));
  assert.ok(B.forgeScore(5, 6, 1, 0) < B.forgeScore(5, 6, 0, 0));
  assert.ok(B.forgeScore(5, 6, 0, 1) < B.forgeScore(5, 6, 0, 0));
  assert.strictEqual(B.forgeScore(100, 5, 20, 20), 100);
});

test('pixel tools: flood fill, Bresenham line, mirror paint, select-move', () => {
  const w = 8;
  let grid = new Array(64).fill(0);
  grid = B.paintCells(grid, w, 8, B.lineCells(0, 0, 7, 7), 1, false);
  assert.strictEqual(grid.filter((v) => v === 1).length, 8);
  same(B.lineCells(1, 6, 6, 1)[0], [1, 6]);
  same(B.lineCells(1, 6, 6, 1).slice(-1)[0], [6, 1]);
  const filled = B.floodFill(grid, w, 8, 7, 0, 2);
  assert.strictEqual(filled.filter((v) => v === 2).length, 28, 'fills the triangle above the diagonal');
  const mirrored = B.paintCells(new Array(64).fill(0), w, 8, [[1, 2]], 3, true);
  assert.strictEqual(mirrored[2 * 8 + 1], 3);
  assert.strictEqual(mirrored[2 * 8 + 6], 3);
  const moved = B.moveSelection(mirrored, w, 8, {x: 0, y: 2, w: 2, h: 1}, 2, 3);
  assert.strictEqual(moved[2 * 8 + 1], 0);
  assert.strictEqual(moved[5 * 8 + 3], 3);
});

test('Check: 100% only on an exact copy, and the diff names every wrong pixel', () => {
  const bp = B.forgeRounds(5, 9)[1];
  assert.strictEqual(B.accuracy(bp.grid.slice(), bp.grid), 100);
  const off = bp.grid.slice();
  off[0] = off[0] ? 0 : 1;
  off[5] = off[5] ? 0 : 2;
  assert.ok(B.accuracy(off, bp.grid) < 100, 'below 100% counts as a wrong Check');
  same(B.diffCells(off, bp.grid), [0, 5]);
});

test('Gr 6 round 3 starts with the outline slipped; select-move puts it home', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const bp = B.forgeRounds(6, seed)[2];
    assert.ok(bp.start && bp.start.kind === 'offset', 'seed ' + seed);
    assert.ok(B.accuracy(bp.startGrid, bp.grid) < 100);
    const box = {x: 0, y: 0, w: 16, h: 16};
    let grid = B.moveSelection(bp.startGrid, 16, 16, box, -bp.start.dx, -bp.start.dy);
    bp.grid.forEach((v, i) => {
      if (v && v !== bp.start.slot) grid[i] = v;
    });
    assert.strictEqual(B.accuracy(grid, bp.grid), 100, 'seed ' + seed);
  }
  B.forgeRounds(4, 3).concat(B.forgeRounds(5, 3)).forEach((bp) => assert.ok(!bp.start));
});

test('hero starters fit every hero canvas size', () => {
  [12, 16].forEach((size) => {
    Object.keys(B.HERO_STARTERS).forEach((key) => {
      const grid = B.starter(key, size);
      assert.strictEqual(grid.length, size * size);
      assert.ok(grid.filter(Boolean).length >= 12, key + ' ' + size);
      assert.ok(Math.max.apply(null, grid) <= 4);
    });
  });
});

// ---------------------------------------------------------------------------
// Desk Speedrun

function kinds(run) {
  return run.tasks.map((t) => (t.kb ? 'kb:' : '') + t.kind);
}

test('ten tasks per grade, seeded, with the Gr 7 → 8 → 9 ramp', () => {
  [7, 8, 9].forEach((grade) => {
    const a = B.speedrun(grade, 77);
    const b = B.speedrun(grade, 77);
    assert.strictEqual(a.tasks.length, 10);
    same(a.tasks.map((t) => t.text), b.tasks.map((t) => t.text));
    a.tasks.forEach((t) => assert.ok(t.text.split(/\s+/).length <= 14, 'one line ≤ 14 words: ' + t.text));
  });
  const g7 = B.speedrun(7, 5);
  const g8 = B.speedrun(8, 5);
  const g9 = B.speedrun(9, 5);
  assert.strictEqual(g7.tasks.filter((t) => t.kb).length, 0, 'Gr 7 mouse and keys');
  assert.strictEqual(g7.tasks.filter((t) => t.cat).length, 0);
  assert.strictEqual(g8.tasks.filter((t) => t.kb).length, 3, 'Gr 8 three keyboard-only tasks');
  assert.strictEqual(g9.tasks.filter((t) => t.kb).length, 5, 'Gr 9 longer keyboard-only segment');
  assert.ok(g8.tasks.filter((t) => t.cat).length >= 4, 'Gr 8 CAT file tasks');
  same([g7.parFactor, g8.parFactor, g9.parFactor], [1.5, 1.4, 1.3]);
  const kb9 = g9.tasks.map((t) => t.kb);
  same(kb9.slice(5), [true, true, true, true, true], 'one unbroken keyboard-only segment');
});

test('Gr 7 and 8 runs cover select, rename, undo, find/replace, sort, snap and zoom', () => {
  [7, 8].forEach((grade) => {
    for (let seed = 1; seed <= 10; seed++) {
      const list = B.speedrun(grade, seed).tasks.map((t) => t.kind);
      ['range-move', 'rename', 'undo-delete', 'find-replace', 'snap', 'zoom'].forEach((k) => {
        assert.notStrictEqual(list.indexOf(k), -1, grade + ' ' + k);
      });
      assert.ok(list.indexOf('sort-size') !== -1 || list.indexOf('cat-sort') !== -1, 'sort');
    }
  });
});

test('CAT file tasks: extensions, sort by size/date/type, zip and compare, naming conventions', () => {
  const seen = new Set();
  [8, 9].forEach((grade) => {
    for (let seed = 1; seed <= 30; seed++) {
      B.speedrun(grade, seed).tasks.filter((t) => t.cat).forEach((t) => {
        seen.add(t.kind);
        if (t.kind === 'cat-sort') seen.add('sort:' + t.target.key);
      });
    }
  });
  ['cat-ext', 'cat-zip', 'cat-name', 'cat-sort', 'cat-search', 'sort:size', 'sort:modified', 'sort:type'].forEach((k) => {
    assert.ok(seen.has(k), k);
  });
  const g9 = B.speedrun(9, 3);
  const ext = g9.tasks.find((t) => t.kind === 'cat-ext');
  const traps = ext.fs.children.find((c) => c.name === 'inbox').children.map((c) => c.name);
  assert.ok(traps.indexOf('xlsx_notes.txt') !== -1, 'Gr 9 extension traps');
});

// A tiny solver: does each task the right way and checks it passes.
function world(task) {
  const f = OS.createFs(task.fs);
  B.prepare(task, f);
  return {fs: f, files: {cwd: null, sort: {key: 'name', dir: 'asc'}, sel: []},
    notes: task.notes ? {lines: task.notes.lines.slice(), saved: false, dirty: false, bold: ''} : null,
    snapped: {}, zoom: 100, answer: null, zipped: false};
}

function idsByName(f, dirPath, names) {
  const dir = f.byPath(dirPath);
  return f.children(dir.id).filter((n) => names.indexOf(n.name) !== -1).map((n) => n.id);
}

function solve(task, w) {
  const f = w.fs;
  const t = task.target;
  switch (task.kind) {
    case 'range-move': case 'cat-ext': case 'cat-search':
      f.move(idsByName(f, t.src, t.names), task.ids.dest); break;
    case 'rename': f.rename(task.ids.from, t.to); break;
    case 'undo-delete': f.undo(); break;
    case 'find-replace': w.notes.lines = t.expected.slice(); w.notes.saved = true; break;
    case 'sort-size': w.files.sort = {key: 'size', dir: 'desc'}; break;
    case 'cat-sort':
      w.files.sort = {key: t.key, dir: t.dir || 'asc'};
      w.files.sel = idsByName(f, task.cwd, t.pick); break;
    case 'snap': w.snapped[t.win] = t.zone; break;
    case 'zoom': w.zoom = 400; break;
    case 'delete': f.remove([task.ids.path]); break;
    case 'copy-all': f.copy(task.ids.srcKids, task.ids.dest); break;
    case 'bold': w.notes.bold = t.bold; break;
    case 'cat-zip': f.zip(task.ids.path); w.zipped = true; w.answer = B.zipChoice(task, f); break;
    case 'cat-name': task.ids.pairs.forEach((p) => f.rename(p.id, p.to)); break;
    default: throw new Error('no solver for ' + task.kind);
  }
}

test('every task in every grade is solvable, and not solved before you start', () => {
  [7, 8, 9].forEach((grade) => {
    for (let seed = 1; seed <= 25; seed++) {
      B.speedrun(grade, seed).tasks.forEach((task) => {
        const w = world(task);
        assert.strictEqual(B.check(task, w), false, grade + '/' + seed + ' ' + task.kind + ' starts unsolved');
        solve(task, w);
        assert.strictEqual(B.check(task, w), true, grade + '/' + seed + ' ' + task.kind + ' solves');
      });
    }
  });
});

function firstTask(grade, kind) {
  for (let seed = 1; seed < 200; seed++) {
    const task = B.speedrun(grade, seed).tasks.find((t) => t.kind === kind);
    if (task) return task;
  }
  throw new Error('no ' + kind);
}

test('wrong actions are caught: wrong file, wrong folder, wrong name, cut instead of copy', () => {
  let task = firstTask(7, 'range-move');
  let w = world(task);
  const inbox = w.fs.byPath('/Studio/inbox');
  const stray = w.fs.children(inbox.id).find((n) => task.target.names.indexOf(n.name) === -1);
  let res = w.fs.move([stray.id], task.ids.dest);
  assert.ok(B.judge(task, w.fs.log[w.fs.log.length - 1], w).wrong, 'wrong file');
  w.fs.undo();
  const good = idsByName(w.fs, '/Studio/inbox', task.target.names);
  w.fs.move(good, w.fs.byPath('/Studio/code').id);
  assert.ok(B.judge(task, w.fs.log[w.fs.log.length - 1], w).wrong, 'wrong target folder');

  task = firstTask(7, 'rename');
  w = world(task);
  w.fs.rename(task.ids.from, 'Hero.png');
  assert.ok(B.judge(task, w.fs.log[w.fs.log.length - 1], w).wrong);

  task = firstTask(7, 'copy-all');
  w = world(task);
  w.fs.move(task.ids.srcKids, task.ids.dest);
  assert.match(B.judge(task, w.fs.log[w.fs.log.length - 1], w).note, /Copy/);

  task = firstTask(7, 'delete');
  w = world(task);
  const other = w.fs.children(w.fs.byPath('/Studio/art').id).find((n) => n.id !== task.ids.path);
  w.fs.remove([other.id]);
  assert.ok(B.judge(task, w.fs.log[w.fs.log.length - 1], w).wrong);

  task = firstTask(7, 'find-replace');
  w = world(task);
  assert.ok(B.judge(task, {op: 'replace', find: 'TODO', replace: 'Done'}, w).wrong);
  assert.strictEqual(B.judge(task, {op: 'replace', find: 'TODO', replace: 'DONE'}, w), null);

  task = firstTask(8, 'cat-zip');
  w = world(task);
  w.fs.zip(task.ids.path);
  const right = B.zipChoice(task, w.fs);
  assert.ok(B.judge(task, {op: 'answer', choice: (right + 1) % 3}, w).wrong, 'wrong zip comparison');
  assert.strictEqual(B.judge(task, {op: 'answer', choice: right}, w), null);

  task = firstTask(8, 'cat-name');
  w = world(task);
  const pair = task.ids.pairs[0];
  w.fs.rename(pair.id, 'Lvl01_Forest.png');
  assert.ok(B.judge(task, w.fs.log[w.fs.log.length - 1], w).wrong, 'naming convention');
  void res;
});

test('zip comparisons are never borderline (art barely shrinks, text shrinks a lot)', () => {
  [8, 9].forEach((grade) => {
    for (let seed = 1; seed <= 150; seed++) {
      const task = B.speedrun(grade, seed).tasks.find((t) => t.kind === 'cat-zip');
      if (!task) continue;
      const w = world(task);
      const ratio = w.fs.zipSize(task.ids.path) / w.fs.dirSize(task.ids.path);
      assert.ok(Math.abs(ratio - 0.8) > 0.04 && Math.abs(ratio - 0.42) > 0.04, grade + '/' + seed + ' ' + ratio.toFixed(2));
      if (/art$/.test(task.target.path)) assert.strictEqual(B.zipChoice(task, w.fs), 0);
    }
  });
});

test('file system model: undo/redo, bin, name rules, 1024-byte units', () => {
  const f = OS.createFs({name: 'Studio', children: [{name: 'art', children: [{name: 'a.png', size: 2048}]}, {name: 'docs', children: []}]});
  const a = f.byPath('/Studio/art/a.png');
  assert.strictEqual(f.path(a.id), '/Studio/art/a.png');
  assert.ok(f.remove([a.id]).ok);
  assert.strictEqual(f.get(a.id).parent, f.binId);
  assert.ok(f.undo());
  assert.strictEqual(f.path(a.id), '/Studio/art/a.png');
  assert.ok(f.redo());
  f.undo();
  assert.ok(f.rename(a.id, 'bad:name.png').error);
  assert.ok(f.mkdir(f.rootId, 'art').error, 'duplicate names refused');
  assert.ok(f.move([f.byPath('/Studio/art').id], f.byPath('/Studio/art').id).error, 'no folder inside itself');
  assert.strictEqual(OS.formatSize(1024), '1.0 KB');
  assert.strictEqual(OS.formatSize(3 * 1024 * 1024), '3.0 MB');
  assert.strictEqual(OS.typeOf({name: 'x.XLSX'}), 'Spreadsheet');
});

test('speedrun score: faster is better and each wrong action costs 5 s', () => {
  assert.ok(B.speedScore(60, 0, 100) > B.speedScore(120, 0, 100));
  assert.strictEqual(B.speedScore(60, 2, 100), B.speedScore(70, 0, 100));
});

test('Gr 9 project folders follow the naming convention; Gr 7–8 just need a safe name', () => {
  assert.strictEqual(B.projectNameOk('dune-dash', 9), true);
  assert.strictEqual(B.projectNameOk('Dune Dash', 9), false);
  assert.strictEqual(B.projectNameOk('dune_dash', 9), false);
  assert.strictEqual(B.projectNameOk('Dune Dash', 8), true);
  assert.strictEqual(B.projectNameOk('Dune/Dash', 7), false);
  assert.strictEqual(B.slug('  Dune Dash! 2 '), 'dune-dash-2');
});

// ---------------------------------------------------------------------------
// Cart v2

test('an empty cart is v2 with theme, palette, sprites, soundPack, rules and snapshot', () => {
  const cart = Cart.empty(5);
  assert.strictEqual(cart.v, 2);
  ['theme', 'palette', 'sprites', 'soundPack', 'rules', 'snapshot'].forEach((k) => {
    assert.ok(Object.prototype.hasOwnProperty.call(cart, k), k);
  });
  ['hero', 'heroFrame2', 'enemy', 'collectible', 'sidekick'].forEach((k) => {
    assert.ok(Object.prototype.hasOwnProperty.call(cart.sprites, k), k);
  });
  assert.strictEqual(cart.palette.colours.length, 4);
  same(Array.from(Cart.THEME_IDS),
      ['karoo-dusk', 'fynbos-neon', 'tidepool-coral', 'rooftop-rain', 'space-veld']);
});

test('a v1 cart upgrades in place: hero → sprites.hero, Karoo Dusk default, machine kept', () => {
  store.data = {};
  const pixels = '0'.repeat(100) + '1234'.repeat(39);
  store.data.thinkaCart_t1 = JSON.stringify({v: 1, grade: 8, machine: {kind: 'dev', cartKb: 32}, hero: pixels, versions: [{tag: 'v0'}]});
  const cart = Cart.read();
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.machine.cartKb, 32);
  assert.strictEqual(cart.theme, 'karoo-dusk');
  assert.strictEqual(cart.palette.preset, 'karoo-dusk');
  assert.strictEqual(cart.sprites.hero.frames[0], pixels);
  assert.strictEqual(cart.sprites.hero.w, 16);
  assert.strictEqual(cart.hero, undefined);
  assert.strictEqual(cart.versions.length, 1);
  assert.strictEqual(JSON.parse(store.data.thinkaCart_t1).v, 2, 'written back so sync carries v2');
  store.data.thinkaCart_t1 = '{"v":1}';
  assert.strictEqual(Cart.read().sprites.hero, null);
  store.data.thinkaCart_t1 = 'not json';
  assert.strictEqual(Cart.read().v, 2);
});

test('the W2 choices save: theme and palette, hero and frame 2', () => {
  store.data = {};
  assert.ok(Cart.setTheme('space-veld'));
  let cart = Cart.read();
  assert.strictEqual(cart.theme, 'space-veld');
  same(Array.from(cart.palette.colours), Array.from(Cart.THEMES['space-veld'].colours));
  assert.ok(Cart.setTheme('custom', ['#241C35', '#FBF6EC', '#FF5A1F', '#3FA9F5']));
  cart = Cart.read();
  assert.strictEqual(cart.theme, 'custom');
  assert.strictEqual(cart.palette.preset, 'custom');
  assert.strictEqual(Cart.setTheme('custom', ['#241C35', 'red']), null, 'custom needs four hex colours');
  const grid = B.starter('runner', 16);
  const text = Cart.encodeSprite(grid, 16, 16);
  same(Array.from(Cart.decodeSprite(text, 16, 16)), grid);
  assert.ok(Cart.setSprite('hero', {w: 16, h: 16, frames: [text], from: 'own'}));
  assert.ok(Cart.setSprite('heroFrame2', {w: 16, h: 16, frames: [text], from: 'own'}));
  assert.strictEqual(Cart.setSprite('boss', {frames: [text]}), null);
  cart = Cart.read();
  assert.strictEqual(cart.sprites.hero.frames[0], text);
  assert.strictEqual(cart.sprites.heroFrame2.from, 'own');
  assert.strictEqual(cart.theme, 'custom', 'earlier choices survive');
});

test('the cart stays ≤ 40 KB: oversize writes are refused, a full cart still fits', () => {
  store.data = {};
  const frame = Cart.encodeSprite(new Array(256).fill(3), 16, 16);
  ['hero', 'heroFrame2', 'sidekick', 'enemy', 'collectible'].forEach((slot) => {
    assert.ok(Cart.setSprite(slot, {w: 16, h: 16, frames: [frame, frame]}));
  });
  assert.ok(Cart.patch('code', {kind: 'js', src: 'x'.repeat(16 * 1024)}));
  assert.ok(Cart.patch('snapshot', {img: 'data:image/webp;base64,' + 'A'.repeat(11 * 1024), w: 240, h: 136}));
  assert.ok(Cart.byteSize(Cart.read()) <= Cart.MAX_BYTES);
  assert.strictEqual(Cart.patch('code', {kind: 'js', src: 'x'.repeat(41 * 1024)}), null);
  assert.strictEqual(Cart.lastError, 'too-big');
  assert.strictEqual(Cart.read().code.src.length, 16 * 1024, 'refused write left the cart alone');
  assert.strictEqual(Cart.setSnapshot('A'.repeat(13 * 1024), 240, 136, 8), null, 'snapshot ≤ 12 KB');
});

test('palette contrast check flags colours too close to tell apart', () => {
  assert.strictEqual(Cart.tooClose(Cart.THEMES['karoo-dusk'].colours).length, 0);
  Cart.THEME_IDS.forEach((id) => assert.strictEqual(Cart.tooClose(Cart.THEMES[id].colours).length, 0, id));
  assert.ok(Cart.tooClose(['#241C35', '#2A2147', '#FF5A1F', '#FBF6EC']).length > 0);
});

// ---------------------------------------------------------------------------
// Routing

test('t1w2 routes Gr 4–9 to precision and keeps Gr 1–3 on the pointer lesson', () => {
  const world2 = {console: console, location: {search: ''}, ThinkaModules: {}};
  vm.createContext(world2);
  ['appengine/lessons/outline.js', 'appengine/lessons/load.js'].forEach((rel) => {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), world2);
  });
  const lesson = world2.THINKA_LESSONS[1];
  assert.strictEqual(lesson.id, 't1w2');
  assert.strictEqual(lesson.player, 'pointer');
  assert.strictEqual(lesson.bands.foundation.exerciseHref, 'arcade.html?zone=pop&level=1');
  for (let g = 1; g <= 9; g++) {
    world2.location = {search: '?week=2&grade=' + g};
    assert.strictEqual(world2.ThinkaLessonLoader.resolveSlug().slug, g >= 4 ? 'precision' : 'pointer', 'grade ' + g);
  }
  world2.location = {search: '?week=2'};
  assert.strictEqual(world2.ThinkaLessonLoader.resolveSlug().slug, 'pointer');
  world2.location = {search: '?week=1&grade=5'};
  assert.strictEqual(world2.ThinkaLessonLoader.resolveSlug().slug, 'basics');
  world2.ThinkaLessonLoader.MODULE_FILES.precision.forEach((rel) => {
    assert.ok(fs.existsSync(path.join(ROOT, 'appengine', rel)), rel);
  });
  ['precision.css', 'kit-os.css'].forEach((css) => assert.ok(fs.existsSync(path.join(ROOT, 'appengine/lessons', css))));
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'appengine/common/progress_catalog.json'), 'utf8'));
  assert.strictEqual(catalog.lessons[1].tracks.studio.player, 'precision');
  assert.strictEqual(catalog.lessons[1].exerciseTrack, 'arcade_pop', 'Gr 1–3 still finish W2 through Pop');
});

test('Week 2 art stays inside the 40 KB world budget', () => {
  const size = fs.statSync(path.join(ROOT, 'appengine/lessons/art/precision-art.js')).size;
  assert.ok(size <= 40 * 1024, size + ' bytes');
});

console.log('\n' + passed + ' tests passed');
