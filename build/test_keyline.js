#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const sandbox = {console};
vm.createContext(sandbox);
['appengine/lessons/keyline-bank.js', 'appengine/common/thinka_cart.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});

const B = sandbox.KeylineBank;
let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

test('stall orders ramp across Grades 4, 5, and 6', () => {
  const g4 = B.stallOrders(4, 11);
  const g5 = B.stallOrders(5, 11);
  const g6 = B.stallOrders(6, 11);
  assert.strictEqual(g4.length, 8);
  assert.strictEqual(g5.length, 8);
  assert.strictEqual(g6.length, 8);
  assert.notStrictEqual(g4.map(o => o.text).join('|'), g6.map(o => o.text).join('|'));
});

test('golf holes have reference solutions that reach target and ramp Gr 7 -> 8 -> 9', () => {
  for (const grade of [7, 8, 9]) {
    const holes = B.golfHoles(grade, 19);
    assert.strictEqual(holes.length, 6);
    for (const h of holes) {
      const st = B.play(h.before, h.caret, h.solution);
      assert.strictEqual(st.text, h.after, 'grade ' + grade + ' hole ' + h.kind);
      assert.ok(h.par >= h.ref);
    }
  }
  assert.ok(B.golfSpec(7).slack > B.golfSpec(8).slack);
  assert.ok(B.golfSpec(8).slack > B.golfSpec(9).slack);
});

test('docSpec differs between Grade 8 (9 checks) and Grade 9 (10 checks with page break)', () => {
  const s8 = B.docSpec(8, {title: 'Dune Dash', tagline: 'Fast sand', rival: 'crow', collectible: 'coin'});
  const s9 = B.docSpec(9, {title: 'Dune Dash', tagline: 'Fast sand', rival: 'crow', collectible: 'coin'});
  assert.strictEqual(s8.checks.length, 9);
  assert.strictEqual(s9.checks.length, 10);
  assert.ok(s9.checks.some(c => c.id === 'break'));
});

test('docCheck flags unformatted draft and passes a properly formatted document', () => {
  const spec = B.docSpec(8, {title: 'Night Market', tagline: 'Catch every star', rival: 'crow', collectible: 'water drop'});
  const rawRes = B.docCheck(spec.blocks, spec);
  assert.ok(rawRes.some(r => !r.ok));
  const formatted = [
    {type: 'h1', align: 'center', text: 'Night Market', runs: [{text: 'Night Market'}]},
    {type: 'p', align: 'left', text: 'Catch every star', runs: [{text: 'Catch every star', i: true}]},
    {type: 'h2', align: 'left', text: 'How to play', runs: [{text: 'How to play'}]},
    ...spec.steps.map(t => ({type: 'li', list: 'ol', align: 'left', text: t, runs: [{text: t}]})),
    {type: 'h2', align: 'left', text: 'Controls', runs: [{text: 'Controls'}]},
    ...spec.controls.map(t => ({type: 'li', list: 'ul', align: 'left', text: t, runs: [{text: t}]})),
    {type: 'h2', align: 'left', text: 'Cast', runs: [{text: 'Cast'}]},
    {type: 'p', align: 'left', text: 'In Night Market the crow guards every water drop. Night Market is made by our studio.',
      runs: [{text: 'In Night Market the '}, {text: 'crow', b: true}, {text: ' guards every '}, {text: 'water drop', u: true}, {text: '. Night Market is made by our studio.'}]}
  ];
  const okRes = B.docCheck(formatted, spec);
  assert.ok(okRes.every(r => r.ok), 'failed: ' + okRes.filter(r => !r.ok).map(r => r.id).join(','));
});

console.log('\n' + passed + ' tests passed');
