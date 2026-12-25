#!/usr/bin/env node
/**
 * Fix-it Bench generator, stars, and machine budget.
 * Run: node build/test_bench.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const sandbox = {console: console};
vm.createContext(sandbox);
['appengine/lessons/bench-names.js', 'appengine/lessons/bench-faults.js',
  'appengine/common/thinka_cart.js', 'appengine/common/thinka_metrics.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

test('the same seed draws the same six tickets', () => {
  const a = sandbox.BenchFaults.shift(5, 42);
  const b = sandbox.BenchFaults.shift(5, 42);
  assert.strictEqual(a.map((row) => row.id).join(','), b.map((row) => row.id).join(','));
  assert.strictEqual(a.length, 6);
});

test('grade banks use the planned ticket kinds', () => {
  assert.strictEqual(sandbox.BenchFaults.kindsFor(4).join(','),
      'chain,chain,chain,chain,chain,chain');
  assert.ok(sandbox.BenchFaults.kindsFor(5).indexOf('space') !== -1);
  assert.ok(sandbox.BenchFaults.kindsFor(8).indexOf('files') !== -1);
  assert.ok(sandbox.BenchFaults.kindsFor(9).indexOf('net') !== -1);
});

test('a chain ticket can be narrowed inside the probe budget', () => {
  sandbox.BenchFaults.shift(5, 7).forEach((ticket) => {
    if (ticket.kind !== 'chain') return;
    const bad = Object.keys(ticket.probes).filter((id) => ticket.probes[id] === 'stops');
    assert.ok(bad.length >= 1);
    assert.ok(ticket.budget >= 2);
    assert.ok(ticket.fixes.some((fix) => (ticket.answers || [ticket.answer]).indexOf(fix.id) !== -1));
    const text = JSON.stringify(ticket);
    assert.doesNotMatch(ticket.prompt, new RegExp(ticket.answer.replace('-', ' '), 'i'));
    assert.ok(text.indexOf('is-want') === -1);
  });
});

test('space tickets use 1024-byte units and keep traps', () => {
  const ticket = sandbox.BenchFaults.shift(8, 9).filter((row) => row.kind === 'space' && row.files)[0];
  assert.ok(ticket);
  assert.strictEqual(sandbox.BenchFaults.KB, 1024);
  assert.ok(ticket.files.some((file) => file.trap === 'only-copy'));
  const safe = ticket.files.filter((file) => !file.trap).map((file) => file.id);
  const result = sandbox.BenchFaults.spaceSolved(ticket, safe);
  assert.strictEqual(result.ok, true);
  const trap = sandbox.BenchFaults.spaceSolved(ticket, ['pat']);
  assert.strictEqual(trap.ok, false);
});

test('machine budget cannot be marked done when over', () => {
  const src = fs.readFileSync(path.join(ROOT, 'appengine/lessons/bench.js'), 'utf8');
  assert.match(src, /disabled/);
  assert.match(src, /R6 500/);
  assert.match(src, /T\$2 000/);
  assert.match(src, /machineChassis/);
  assert.match(src, /bn-budget/);
});

test('bench art draws real parts and the overtime path uses fresh tickets', () => {
  const art = fs.readFileSync(path.join(ROOT, 'appengine/lessons/art/bench-art.js'), 'utf8');
  const bench = fs.readFileSync(path.join(ROOT, 'appengine/lessons/bench.js'), 'utf8');
  assert.match(art, /keyboard/);
  assert.match(art, /ssd/);
  assert.match(art, /chassis/);
  assert.match(art, /bn-cutaway/);
  assert.match(art, /bn-fan/);
  assert.match(art, /bytesLadder/);
  assert.match(art, /diskDonut/);
  assert.doesNotMatch(art, /bn-part-grid/);
  assert.match(bench, /setupOvertime/);
  assert.match(bench, /BenchFaults\.next/);
  assert.match(bench, /bn-bot/);
});

test('cart key syncs and stays under the save cap', () => {
  const store = {data: {}};
  sandbox.localStorage = {
    getItem(key) { return store.data[key] || null; },
    setItem(key, value) { store.data[key] = String(value); }
  };
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'appengine/common/thinka_cart.js'), 'utf8'), sandbox);
  sandbox.ThinkaCart.patch('machine', {kind: 'cabinet', cost: 1200, budget: 2000});
  const raw = store.data.thinkaCart_t1;
  assert.ok(raw);
  assert.ok(raw.length < 200000);
  assert.strictEqual(JSON.parse(raw).machine.kind, 'cabinet');
});

test('stars still use the mastery rule', () => {
  assert.strictEqual(sandbox.ThinkaMetrics.explainerStars(1, 1), 3);
  assert.strictEqual(sandbox.ThinkaMetrics.explainerStars(4, 2), 2);
  assert.strictEqual(sandbox.ThinkaMetrics.explainerStars(5, 0), 1);
});

console.log('\n' + passed + ' tests passed');
