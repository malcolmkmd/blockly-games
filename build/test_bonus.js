#!/usr/bin/env node
/**
 * Fast-finisher bonus framework.
 * Run: node build/test_bonus.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function memoryStore(initial) {
  const data = Object.assign({}, initial || {});
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    data,
  };
}

function load() {
  const sandbox = {localStorage: memoryStore({
    thinkaMetric_t1w1_exercise: JSON.stringify({stars: 3, attempts: 4}),
  })};
  vm.createContext(sandbox);
  vm.runInContext(read('appengine/common/thinka_metrics.js'), sandbox);
  vm.runInContext(read('appengine/common/thinka_bonus.js'), sandbox);
  vm.runInContext(read('appengine/lessons/bonus-computer.js'), sandbox);
  vm.runInContext(read('appengine/lessons/bonus-pointer.js'), sandbox);
  return sandbox;
}

test('week 1 registers a bonus track', () => {
  const world = load();
  const track = world.ThinkaBonus.trackFor('t1w1');
  assert.ok(track);
  assert.strictEqual(typeof track.generate, 'function');
  const first = world.ThinkaBonus.generate('t1w1', 'foundation', 2, 1, 7);
  const again = world.ThinkaBonus.generate('t1w1', 'foundation', 2, 1, 7);
  assert.ok(first.prompt);
  assert.ok(first.choices.indexOf(first.answer) !== -1);
  assert.deepStrictEqual(first.choices, again.choices);
  const harder = world.ThinkaBonus.generate('t1w1', 'senior', 8, 6, 7);
  assert.match(harder.prompt, /Harder|RAM|hub|progress|memory|Client|Server/i);
});

test('bonus metrics stay off lesson stars', () => {
  const world = load();
  const before = world.localStorage.getItem('thinkaMetric_t1w1_exercise');
  world.ThinkaBonus.recordRound('t1w1', true);
  world.ThinkaBonus.recordRound('t1w1', false);
  world.ThinkaBonus.recordCreation('t1w1', {prompt: 'Which part shows pictures?', answer: 'Screen'});
  const bonus = world.ThinkaBonus.read('t1w1');
  assert.strictEqual(bonus.rounds, 2);
  assert.strictEqual(bonus.correct, 1);
  assert.ok(bonus.xp >= 5);
  assert.ok(bonus.badges.indexOf('bonus-maker') !== -1);
  assert.strictEqual(world.localStorage.getItem('thinkaMetric_t1w1_exercise'), before);
  assert.strictEqual(world.localStorage.getItem('thinkaLesson_t1w1_exercise'), null);
  const saved = JSON.parse(world.localStorage.getItem('thinkaBonus_t1w1'));
  assert.strictEqual(saved.rounds, 2);
});

test('live bonus status is distinct from done', () => {
  const world = load();
  world.ThinkaMetrics.saveLive({week: 1, part: 'bonus', status: 'bonus', scene: 'challenge 1'});
  const live = JSON.parse(world.localStorage.getItem('thinkaLive'));
  assert.strictEqual(live.status, 'bonus');
  assert.strictEqual(live.part, 'bonus');
  const store = read('build/class_store.py');
  assert.match(store, /'status': 'bonus'/);
  assert.match(store, /'label': 'Bonus'/);
  const board = read('appengine/class.js');
  assert.match(board, /is-bonus/);
  assert.match(board, /Bonus /);
});

test('framework files stay offline and documented for later weeks', () => {
  const js = read('appengine/common/thinka_bonus.js');
  assert.match(js, /offerKeepGoing/);
  assert.match(js, /Keep going/);
  assert.match(js, /Make your own/);
  assert.match(js, /thinkaBonus_/);
  assert.match(js, /\/class\/api\/puzzles/);
  assert.doesNotMatch(js, /https?:\/\//);
  const week2Hint = read('appengine/lessons/bonus-computer.js');
  assert.match(week2Hint, /ThinkaBonus.register\('t1w1'/);
});

test('week 2 registers Firefly bonus play and keeps lesson stars', () => {
  const world = load();
  const track = world.ThinkaBonus.trackFor('t1w2');
  assert.ok(track);
  assert.strictEqual(typeof track.start, 'function');
  const before = world.localStorage.getItem('thinkaMetric_t1w2_exercise');
  world.ThinkaBonus.recordRound('t1w2', true);
  world.ThinkaBonus.recordCreation('t1w2', {
    id: 'p1', prompt: 'Firefly pattern', answer: 'play',
    map: {notes: [{n: 1, x: 0.5, y: 0.5}], moths: []},
  });
  const bonus = world.ThinkaBonus.read('t1w2');
  assert.ok(bonus.rounds >= 1);
  assert.ok(bonus.xp >= 4);
  assert.strictEqual(world.localStorage.getItem('thinkaMetric_t1w2_exercise'), before);
  const page = read('appengine/bonus.html');
  assert.match(page, /Keep going/);
  assert.match(page, /Make your own/);
  assert.match(page, /bonus=1/);
  assert.match(page, /class\/api\/patterns/);
  assert.doesNotMatch(page, /https?:\/\//);
  const live = read('appengine/live.html');
  assert.match(live, /Firefly patterns/);
});

console.log('\n' + passed + ' tests passed');
