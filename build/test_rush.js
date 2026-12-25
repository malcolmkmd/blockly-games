#!/usr/bin/env node
/**
 * Week 4 Market Lane · Evening Rush (module rush) model checks: waves and
 * accuracy floors, the per-grade ramp Gr 4–9, the benchmark and net WPM,
 * story card checks, the four sound packs, the v0.0 skeleton, the Market
 * Ledger formula engine and tasks, and the cart v0.0 save.
 * Run: node build/test_rush.js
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
    removeItem(k) { delete store[k]; }
  }
};
vm.createContext(sandbox);
['appengine/lessons/rush-bank.js', 'appengine/common/thinka_cart.js', 'appengine/lessons/kit-os.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});

const B = sandbox.RushBank;
const Cart = sandbox.ThinkaCart;
// The model runs in its own vm realm, so compare plain JSON copies.
const plain = (x) => JSON.parse(JSON.stringify(x));
const deepEq = (a, b, msg) => assert.deepStrictEqual(plain(a), plain(b), msg);
const notDeepEq = (a, b, msg) => assert.notDeepStrictEqual(plain(a), plain(b), msg);
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

// ---------------------------------------------------------------------------
// Per-grade ramp and waves.

test('accuracy floors climb Gr 4 85% → Gr 9 95% (§4.10)', () => {
  deepEq([4, 5, 6, 7, 8, 9].map((g) => B.floorFor(g)), [85, 87, 89, 91, 93, 95]);
  assert.strictEqual(B.passesFloor(5, 87), true);
  assert.strictEqual(B.passesFloor(5, 86), false);
  assert.strictEqual(B.accuracyPct(0, 0), 100);
  assert.strictEqual(B.accuracyPct(9, 1), 90);
});

test('two waves per grade with the §4.11 sizes: Gr 4 4+6, Gr 5 5+7, Gr 6 6+8', () => {
  const want = {4: [4, 6], 5: [5, 7], 6: [6, 8]};
  for (const g of [4, 5, 6]) {
    for (let seed = 1; seed <= 30; seed++) {
      const w1 = B.waveOrders(g, seed, 0);
      const w2 = B.waveOrders(g, seed, 1);
      assert.strictEqual(w1.orders.length, want[g][0], 'gr ' + g + ' wave 1');
      assert.strictEqual(w2.orders.length, want[g][1], 'gr ' + g + ' wave 2');
      assert.strictEqual(w1.floor, B.floorFor(g));
      w1.orders.concat(w2.orders).forEach((o) => {
        assert.ok(/^[ -~]+$/.test(o.text), 'typeable on a school keyboard: ' + o.text);
        assert.ok(o.patienceSec > 0);
      });
    }
  }
});

test('the second wave is faster (evening speed) for the same order', () => {
  for (const g of [4, 5, 6]) {
    assert.ok(B.patience(g, 'vetkoek', 1) < B.patience(g, 'vetkoek', 0), 'gr ' + g);
  }
});

test('each wave introduces exactly one new kind of key, and the grades differ', () => {
  const kinds = (g) => [0, 1].map((w) => B.waveOrders(g, 7, w).kind);
  deepEq(kinds(4), ['lowercase', 'capitals']);
  deepEq(kinds(5), ['capitals', 'numbers']);
  deepEq(kinds(6), ['numbers', 'punctuation']);
  for (const g of [4, 5, 6]) {
    const w = B.waveOrders(g, 7, 0);
    assert.ok(w.orders[0].introduces, 'first customer names the new thing');
    assert.ok(w.orders.slice(1).every((o) => !o.introduces));
    assert.ok(w.orders.every((o) => o.kind === w.kind), 'one kind per wave');
  }
  const t4 = B.waveOrders(4, 3, 1).orders.map((o) => o.text);
  assert.ok(t4.every((t) => !/[0-9.,!?]/.test(t)), 'Gr 4 required rounds stop at capitals');
  const t5 = B.waveOrders(5, 3, 1).orders.map((o) => o.text);
  assert.ok(t5.some((t) => /^R\d+\.\d\d$/.test(t)), 'Gr 5 prices like R12.50');
  const t6 = B.waveOrders(6, 3, 1).orders.map((o) => o.text);
  assert.ok(t6.every((t) => /[,!?]/.test(t)), 'Gr 6 wave 2 is punctuation');
});

test('Grade 4 has the gentle timer; Grades 5–6 do not', () => {
  assert.strictEqual(B.waveOrders(4, 1, 0).gentle, true);
  assert.ok(B.waveOrders(4, 1, 0).orders.every((o) => o.gentle));
  assert.strictEqual(B.waveOrders(5, 1, 0).gentle, false);
  assert.strictEqual(B.waveOrders(6, 1, 0).gentle, false);
  assert.ok(B.patience(4, 'tea', 0) > B.patience(5, 'tea', 0), 'Gr 4 patience is the longest');
  assert.ok(B.patience(5, 'tea', 0) > B.patience(6, 'tea', 0));
});

test('waves are seeded and replayable; overtime adds customers', () => {
  deepEq(B.waveOrders(5, 42, 0).orders.map((o) => o.text), B.waveOrders(5, 42, 0).orders.map((o) => o.text));
  notDeepEq(B.waveOrders(5, 42, 0).orders.map((o) => o.text + o.name),
      B.waveOrders(5, 43, 0).orders.map((o) => o.text + o.name));
  assert.strictEqual(B.waveOrders(6, 1, 1, true).orders.length, 10);
});

test('wave results: under the floor fails, accuracy weighs more than speed', () => {
  const ok = B.waveResult(5, 90, 5, 5, 5);
  assert.strictEqual(ok.accuracyPct, 95);
  assert.strictEqual(ok.passed, true);
  const low = B.waveResult(5, 80, 20, 5, 5);
  assert.strictEqual(low.passed, false);
  assert.strictEqual(low.floor, 87);
  assert.ok(B.rushScore(1000, 100) > B.rushScore(1200, 80), 'accuracy beats raw points');
  assert.ok(B.orderPoints(10, 1, 0, 0) > B.orderPoints(10, 0, 0, 0), 'patience left adds points');
  assert.ok(B.orderPoints(10, 1, 0, 5) > B.orderPoints(10, 1, 0, 0), 'combo');
});

// ---------------------------------------------------------------------------
// Explore.

test('net WPM answers the hook: 40 with 20 mistakes is 20 net, 25 with none wins', () => {
  assert.strictEqual(B.netWpm(200, 20, 60), 20);
  assert.strictEqual(B.netWpm(125, 0, 60), 25);
  assert.strictEqual(B.grossWpm(200, 60), 40);
  assert.strictEqual(B.hookWinner(), 'b');
  assert.strictEqual(B.netWpm(10, 50, 60), 0, 'never negative');
  assert.strictEqual(B.grossWpm(5000, 1), 200, 'a scripted burst is capped at 200');
  assert.strictEqual(B.netWpm(5000, 0, 1), 200);
});

test('benchmark passages and ghost lines differ by crew and are typeable', () => {
  for (const g of [4, 5, 6, 7, 8, 9]) {
    const p = B.benchPassage(g, 9);
    assert.ok(/^[ -~]+$/.test(p) && p.length >= 40, 'gr ' + g + ': ' + p);
    assert.ok(B.ghostLine(g).length >= 10);
  }
  assert.ok(/[{}();=]/.test(B.benchPassage(8, 2)), 'Studio Crew passage has code symbols');
  assert.ok(!/[A-Z]/.test(B.benchPassage(4, 2)), 'Grade 4 passage is lowercase');
  assert.ok(B.ghostCps(0) > 0, 'a ghost always moves');
});

// ---------------------------------------------------------------------------
// Story card (choice point, never marked).

const CART = {title: 'Dune Dash', tagline: 'Outrun the dust storm', controls: 'wasd', action: 'space',
  cast: {rival: 'Jackal', collectible: 'Water drop'}, theme: 'karoo-dusk'};

test('three story starters use the child\'s own title and cast, with the grade\'s sentence count', () => {
  for (const g of [4, 5, 6]) {
    const list = B.storyStarters(CART, g);
    assert.strictEqual(list.length, 3);
    list.forEach((s) => {
      assert.ok(/water drop/.test(s.text) && /jackal/.test(s.text), s.text);
      const res = B.checkStory(s.text, g, s.text);
      assert.strictEqual(res.ok, true, 'gr ' + g + ' starter types clean: ' + s.text + ' ' + res.note);
    });
  }
  assert.ok(B.storyStarters(CART, 4).every((s) => B.splitSentences(s.text).length === 2), 'Gr 4: 2 sentences');
  assert.ok(B.storyStarters(CART, 6).every((s) => B.splitSentences(s.text).length === 3), 'Gr 6: 3 sentences');
});

test('typos stay purple until fixed; Gr 5+ checks capitals; free writing is never "wrong"', () => {
  const target = B.storyStarters(CART, 5)[0].text;
  const typo = target.replace('lamps', 'lmaps');
  const res = B.checkStory(typo, 5, target);
  assert.strictEqual(res.ok, false);
  assert.ok(res.words.some((w) => w.flag === 'typo' && w.text === 'lmaps'));
  assert.strictEqual(B.checkStory(target, 5, target).ok, true);
  // A deliberate change (not a near miss) is the child's own words.
  assert.strictEqual(B.checkStory(target.replace('lamps', 'fireflies'), 5, target).ok, true);
  const lower = B.checkStory('the lamps are out. find the drop.', 5, null);
  assert.strictEqual(lower.ok, false);
  assert.ok(lower.words.filter((w) => w.flag === 'capital').length === 2);
  assert.strictEqual(B.checkStory('the lamps are out. find the drop.', 4, null).ok, true, 'Gr 4 does not check capitals');
  assert.strictEqual(B.checkStory('One sentence only.', 6, null).ok, false, 'Gr 6 needs 3');
  assert.strictEqual(B.checkStory('One. Two is here. Three!', 6, null).ok, true);
});

test('opening screen and help text are cleaned', () => {
  deepEq(JSON.parse(JSON.stringify(B.cleanOpening({bg: 7, titleColour: 9, prompt: 'Hack'}))),
      {bg: 0, titleColour: 3, prompt: 'Press Space', layout: 'centre'});
  assert.strictEqual(B.cleanOpening({prompt: 'Press Enter', bg: 1, titleColour: 2}).prompt, 'Press Enter');
  assert.ok(B.checkHelp(B.helpStarter(CART)).ok);
  assert.match(B.helpStarter(CART), /^WASD moves\. Space jumps\./);
  assert.strictEqual(B.cleanStory('Hi <b>there</b>—friend'), 'Hi <b>there</b>-friend'.replace(/[<>]/g, (c) => c));
});

// ---------------------------------------------------------------------------
// Sound packs.

test('four sound packs, each with Jump, Coin, Hit and Win, and they sound different', () => {
  deepEq(Array.from(B.PACK_IDS), ['synth', 'marimba', 'arcade', 'chimes']);
  deepEq(Array.from(B.SOUNDS), ['jump', 'coin', 'hit', 'win']);
  const labels = B.PACK_IDS.map((id) => B.PACKS[id].label);
  deepEq(labels, ['Synth Bleeps', 'Marimba Clicks', 'Arcade Zap', 'Cozy Chimes']);
  for (const s of B.SOUNDS) {
    const sigs = B.PACK_IDS.map((id) => B.soundSignature(B.PACKS[id].sounds[s]));
    assert.strictEqual(new Set(sigs).size, 4, s + ' differs in every pack');
  }
  const waves = new Set(B.PACK_IDS.map((id) => B.PACKS[id].sounds.coin.wave + (B.PACKS[id].sounds.coin.sweep ? 'z' : '')));
  assert.ok(waves.size >= 3, 'different timbres, not just different notes');
  B.PACK_IDS.forEach((id) => B.SOUNDS.forEach((s) => {
    const snd = B.PACKS[id].sounds[s];
    assert.ok(['sine', 'square', 'triangle', 'sawtooth'].indexOf(snd.wave) !== -1);
    assert.ok(snd.gain > 0 && snd.gain <= 0.4, 'gentle volume');
    assert.ok(B.soundLength(snd) < 1.7, id + ' ' + s + ' is short');
  }));
});

test('Gr 4–6 swap one sound; Gr 7–9 sfx(id, note, length) retunes a sound', () => {
  const sp = B.cleanSoundPack({pack: 'marimba', swap: {win: 'chimes', hit: 'arcade'}});
  assert.strictEqual(sp.pack, 'marimba');
  deepEq(Object.keys(sp.swap), ['win'], 'only one swap kept');
  assert.strictEqual(B.resolveSound(sp, 'win').pack, 'chimes');
  assert.strictEqual(B.resolveSound(sp, 'coin').pack, 'marimba');
  deepEq(JSON.parse(JSON.stringify(B.cleanSoundPack({pack: 'nope', swap: {win: 'synth'}}))), {pack: 'synth', swap: {}});
  const tuned = B.cleanSoundPack({pack: 'arcade', sfx: {coin: {note: 'E5', len: 12}}});
  deepEq(JSON.parse(JSON.stringify(tuned.sfx)), {coin: {note: 'E5', len: 8}});
  const res = B.resolveSound(tuned, 'coin').sound;
  assert.ok(Math.abs(res.notes[0][0] - B.NOTE_HZ.E5) < 1, 'first note is the chosen pitch');
  assert.strictEqual(res.notes[res.notes.length - 1][1], 0.5, 'length 8 sixteenths');
  assert.strictEqual(B.sfxCode('coin', 'E5', 4), 'sfx(COIN, "E5", 4);');
});

// ---------------------------------------------------------------------------
// Code blueprint.

test('skeleton sizes per grade: Gr 7 12 lines, Gr 8 8 lines, Gr 9 a spec block + skeleton', () => {
  const s7 = B.skeleton(7, CART);
  const s8 = B.skeleton(8, CART);
  const s9 = B.skeleton(9, CART);
  assert.strictEqual(s7.lines.length, 12);
  assert.strictEqual(s8.lines.length, 8);
  assert.ok(s9.lines.length >= 12);
  assert.strictEqual(s9.spec, true);
  ['GOAL', 'PLAYER', 'INPUTS', 'STATE', 'WIN'].forEach((k) => {
    assert.ok(s9.lines.some((l) => l.text.indexOf('// ' + k + ':') === 0), 'Gr 9 spec has ' + k);
  });
  [s7, s8, s9].forEach((s) => {
    assert.ok(/function TIC\(\)/.test(s.src), 'runs on the console');
    assert.ok(/spr\(HERO, x, y\)/.test(s.src));
    assert.ok(s.src.indexOf('Dune Dash') !== -1, 'uses the W3 title');
    assert.ok(s.lines.every((l) => /^[ -~]+$/.test(l.text)), 'typeable');
    assert.ok(s.symbols >= 30, 'symbol-heavy');
  });
  assert.match(s8.src, /btn\(2\)/, 'Gr 8 moves left/right');
  assert.match(s9.src, /WASD \+ Space/, 'Gr 9 spec uses the W3 controls');
  assert.match(s9.src, /every water drop/, 'Gr 9 spec uses the cast');
  assert.strictEqual(B.skeleton(7, {title: 'Zap "Pro" · Max'}).lines[0].text.indexOf('·'), -1, 'no untypeable characters');
});

test('blueprint passes on symbol accuracy against the grade floor', () => {
  assert.strictEqual(B.blueprintResult(8, {correct: 200, slips: 4, symCorrect: 60, symSlips: 2}).passed, true);
  assert.strictEqual(B.blueprintResult(8, {correct: 200, slips: 4, symCorrect: 60, symSlips: 8}).passed, false);
  assert.strictEqual(B.blueprintResult(7, {correct: 100, slips: 0, symCorrect: 50, symSlips: 4}).passed, true, 'Gr 7 floor 91');
  assert.strictEqual(B.blueprintResult(9, {correct: 100, slips: 0, symCorrect: 50, symSlips: 4}).passed, false, 'Gr 9 floor 95');
  assert.strictEqual(B.isSymbol('('), true);
  assert.strictEqual(B.isSymbol('a'), false);
});

// ---------------------------------------------------------------------------
// Market Ledger formula engine.

test('formulas: arithmetic, precedence, references and $absolute references', () => {
  const s = B.createSheet({A1: '6', A2: '14', A3: '=A1*A2', A4: '=A1+A2*2', A5: '=(A1+A2)*2', A6: '=$A$1^2', A7: '=-A1+10',
    A8: '=50%', A9: 'R12.50', A10: '=A9*2'});
  assert.strictEqual(s.value('A3'), 84);
  assert.strictEqual(s.value('A4'), 34);
  assert.strictEqual(s.value('A5'), 40);
  assert.strictEqual(s.value('A6'), 36);
  assert.strictEqual(s.value('A7'), 4);
  assert.strictEqual(s.value('A8'), 0.5);
  assert.strictEqual(s.value('A10'), 25, 'R12.50 reads as a number');
  s.set('A1', '7');
  assert.strictEqual(s.value('A3'), 98, 'formulas update when an input changes');
});

test('functions: SUM AVERAGE MIN MAX COUNT IF COUNTIF ROUND', () => {
  const s = B.createSheet({B1: '10', B2: '20', B3: '30', B4: 'text', C1: '=SUM(B1:B4)', C2: '=AVERAGE(B1:B3)', C3: '=MIN(B1:B3)',
    C4: '=MAX(B1:B3)', C5: '=COUNT(B1:B4)', C6: '=IF(C1>50,"Top","")', C7: '=IF(C1>100,"Top","Short")', C8: '=COUNTIF(B1:B3,">15")',
    C9: '=ROUND(10/3,2)', C10: '=sum(b1:b2)', C11: '=COUNTIF(B1:B4,"text")', C12: '=SUM(B1,B2,5)'});
  assert.strictEqual(s.value('C1'), 60);
  assert.strictEqual(s.value('C2'), 20);
  assert.strictEqual(s.value('C3'), 10);
  assert.strictEqual(s.value('C4'), 30);
  assert.strictEqual(s.value('C5'), 3);
  assert.strictEqual(s.value('C6'), 'Top');
  assert.strictEqual(s.value('C7'), 'Short');
  assert.strictEqual(s.value('C8'), 2);
  assert.strictEqual(s.value('C9'), 3.33);
  assert.strictEqual(s.value('C10'), 30, 'lower-case function names work');
  assert.strictEqual(s.value('C11'), 1);
  assert.strictEqual(s.value('C12'), 35);
});

test('errors show in the cell (#DIV/0!, #NAME?, #VALUE!, #CYCLE!, #REF!) with a plain note', () => {
  const s = B.createSheet({A1: '=1/0', A2: '=FOO(1)', A3: '=1+', A4: '=A4+1', A5: '=A1+1', A6: '="a"*2', A7: '=Z99'});
  assert.strictEqual(s.value('A1'), '#DIV/0!');
  assert.strictEqual(s.value('A2'), '#NAME?');
  assert.strictEqual(s.value('A3'), '#VALUE!');
  assert.strictEqual(s.value('A4'), '#CYCLE!');
  assert.strictEqual(s.value('A5'), '#DIV/0!', 'errors flow to dependants');
  assert.strictEqual(s.value('A6'), '#VALUE!');
  assert.ok(s.note('A1').length > 0);
  assert.notStrictEqual(s.value('A7'), 0);
});

test('fill-down shifts relative references and keeps $ references', () => {
  assert.strictEqual(B.shiftFormula('=B2*C2', 3, 0), '=B5*C5');
  assert.strictEqual(B.shiftFormula('=D2/$D$9', 2, 0), '=D4/$D$9');
  assert.strictEqual(B.shiftFormula('=B$1+$C2', 1, 1), '=C$1+$C3');
  assert.strictEqual(B.shiftFormula('=SUM(D2:D7)', 1, 0), '=SUM(D3:D8)');
  assert.strictEqual(B.shiftFormula('=IF(A1>1,"B2","")', 1, 0), '=IF(A2>1,"B2","")', 'text in quotes is left alone');
  const s = B.createSheet({B2: '2', C2: '3', B3: '4', C3: '5', D2: '=B2*C2'});
  s.fillDown('D2', 2);
  assert.strictEqual(s.get('D3'), '=B3*C3');
  assert.strictEqual(s.value('D3'), 20);
  assert.strictEqual(B.formatValue(1234.5, 'currency'), 'R 1 234.50');
  assert.strictEqual(B.formatValue(0.25, 'percent'), '25%');
});

function solveLedger(grade, seed) {
  const spec = B.ledgerSpec(grade, seed, {});
  const sheet = B.createSheet(spec.cells);
  const formats = {};
  spec.tasks.forEach((t) => {
    if (t.kind === 'formula') sheet.set(t.cell, t.ref);
    if (t.kind === 'fill') sheet.fillDown(t.from, B.parseRef(t.to).r);
    if (t.kind === 'value') sheet.set(t.cell, t.want);
    if (t.kind === 'format') B.rangeRefs(t.from, t.to).forEach((r) => { formats[r] = t.format; });
    const res = B.checkTask(t, sheet, {formats});
    assert.strictEqual(res.ok, true, 'gr ' + grade + ' seed ' + seed + ' ' + t.id + ': ' + res.note);
  });
  return {spec, sheet};
}

test('Market Ledger: Gr 8 and Gr 9 task lists teach the §6 functions, 5+ cells each', () => {
  const t8 = B.ledgerSpec(8, 1, {}).tasks;
  const t9 = B.ledgerSpec(9, 1, {}).tasks;
  assert.ok(t8.length >= 5 && t9.length >= 5);
  const teaches = (t) => t.map((x) => x.teaches);
  ['cell references', '=SUM', '=AVERAGE', '=MAX', 'totals and budget', 'number formats'].forEach((k) => {
    assert.ok(teaches(t8).indexOf(k) !== -1, 'Gr 8 teaches ' + k);
  });
  ['=SUM', '=MIN', '=MAX', '$absolute references', '=IF', 'what-if', 'number formats'].forEach((k) => {
    assert.ok(teaches(t9).indexOf(k) !== -1, 'Gr 9 teaches ' + k);
  });
  assert.strictEqual(t8[t8.length - 1].id, 'balance', 'last task balances your own game');
  assert.ok(t8.every((t) => t.prompt.split(' ').length <= 14), 'one line of task text, ≤ 14 words');
  assert.ok(t9.every((t) => t.prompt.split(' ').length <= 14));
});

test('every seeded ledger is solvable with the reference formulas (200 seeds × Gr 8, 9)', () => {
  for (const g of [8, 9]) {
    for (let seed = 1; seed <= 200; seed++) {
      solveLedger(g, seed);
    }
  }
  const {sheet} = solveLedger(9, 5);
  assert.strictEqual(sheet.get('B2'), '8', 'the what-if took');
  assert.ok(['Target met', 'Short'].indexOf(sheet.value('D15')) !== -1);
});

test('ledger checks are strict but kind: typed numbers, missing functions, missing $ and wrong cells', () => {
  const spec = B.ledgerSpec(8, 3, {});
  const sheet = B.createSheet(spec.cells);
  const line = spec.tasks.find((t) => t.id === 'line');
  sheet.set('D2', String(sheet.evaluate('=B2*C2')));
  let res = B.checkTask(line, sheet, {});
  assert.strictEqual(res.ok, false);
  assert.strictEqual(res.counts, true);
  assert.match(res.note, /=/);
  sheet.set('D2', '=' + sheet.value('B2') + '*' + sheet.value('C2'));
  res = B.checkTask(line, sheet, {});
  assert.strictEqual(res.ok, false, 'typed numbers in a formula');
  assert.match(res.note, /cell references/);
  sheet.set('D2', '=B2*C3');
  assert.strictEqual(B.checkTask(line, sheet, {}).ok, false, 'wrong cell');
  sheet.set('D2', '=C2*B2');
  assert.strictEqual(B.checkTask(line, sheet, {}).ok, true, 'any correct formula is right');
  sheet.fillDown('D2', 6);
  const sum = spec.tasks.find((t) => t.id === 'sum');
  sheet.set('D9', '=D2+D3+D4+D5+D6+D7');
  res = B.checkTask(sum, sheet, {});
  assert.strictEqual(res.ok, false);
  assert.match(res.note, /SUM/);
  const fill = spec.tasks.find((t) => t.id === 'fill');
  const empty = B.createSheet(spec.cells);
  empty.set('D2', '=B2*C2');
  assert.strictEqual(B.checkTask(fill, empty, {}).counts, false, 'an unfinished fill is a nudge, not a wrong attempt');
  const s9 = B.ledgerSpec(9, 3, {});
  const sh9 = B.createSheet(s9.cells);
  s9.tasks.slice(0, 4).forEach((t) => {
    if (t.kind === 'formula') sh9.set(t.cell, t.ref);
    if (t.kind === 'fill') sh9.fillDown(t.from, B.parseRef(t.to).r);
  });
  const share = s9.tasks.find((t) => t.id === 'share');
  sh9.set('E2', '=D2/D9');
  res = B.checkTask(share, sh9, {});
  assert.strictEqual(res.ok, false);
  assert.match(res.note, /\$D\$9/);
  sh9.set('E2', '=D2/$D$9');
  assert.strictEqual(B.checkTask(share, sh9, {}).ok, true);
  assert.ok(B.ledgerScore(8, 0, 0) > B.ledgerScore(8, 2, 1));
});

test('the balance task feeds cart.balance from the child\'s own numbers', () => {
  const {sheet} = solveLedger(8, 4);
  sheet.set('B17', '25');
  sheet.set('B18', '8');
  deepEq(JSON.parse(JSON.stringify(B.balanceFrom(sheet))), {pointsPerCoin: 25, coins: 8, target: 200});
  const spec = B.ledgerSpec(8, 4, {balance: {pointsPerCoin: 15, coins: 20}});
  assert.strictEqual(spec.cells.B17, '15', 'a saved balance is reloaded');
});

// ---------------------------------------------------------------------------
// Cart v0.0.

test('cart v0.0: story, opening, soundPack, code and balance all save within 40 KB', () => {
  Object.keys(store).forEach((k) => delete store[k]);
  Cart.patch('title', 'Dune Dash');
  const starter = B.storyStarters(CART, 5)[1].text;
  assert.ok(Cart.patch('story', B.cleanStory(starter)));
  assert.ok(Cart.patch('opening', B.cleanOpening({bg: 1, titleColour: 2, prompt: 'Press Enter'})));
  assert.ok(Cart.patch('soundPack', B.cleanSoundPack({pack: 'chimes', swap: {hit: 'arcade'}})));
  assert.ok(Cart.patch('code', {kind: 'js', src: B.skeleton(9, CART).src, lines: 14, version: 'v0.0'}));
  assert.ok(Cart.patch('balance', {pointsPerCoin: 10, coins: 12, target: 120}));
  Cart.version('v0.0', 4);
  const c = Cart.read();
  assert.strictEqual(c.v, 2);
  assert.strictEqual(c.story, starter);
  deepEq(JSON.parse(JSON.stringify(c.opening)), {bg: 1, titleColour: 2, prompt: 'Press Enter', layout: 'centre'});
  deepEq(JSON.parse(JSON.stringify(c.soundPack)), {pack: 'chimes', swap: {hit: 'arcade'}});
  assert.match(c.code.src, /function TIC/);
  assert.strictEqual(c.balance.target, 120);
  assert.ok(c.versions.some((v) => v.tag === 'v0.0' && v.week === 4));
  assert.ok(Cart.fits(c));
});

test('only browser-capturable shortcuts appear in the Week 4 sources', () => {
  const OS = sandbox.ThinkaOS;
  ['appengine/lessons/rush.js', 'appengine/lessons/rush-bank.js'].forEach((rel) => {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const re = /'((?:Ctrl|Alt|Shift|Meta)\+[A-Za-z0-9+]*[A-Za-z0-9])'/g;
    let m;
    while ((m = re.exec(src))) {
      assert.ok(OS.isAllowed(m[1]), rel + ' uses ' + m[1]);
    }
  });
});

console.log('\n' + passed + ' tests passed');
