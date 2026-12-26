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
  vm.runInContext(read('appengine/common/reboot_bonus.js'), sandbox);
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
  const senior = world.ThinkaBonus.generate('t1w1', 'senior', 8, 3, 7);
  assert.match(senior.prompt, /RAM|hub|progress|memory|Client|Server/i);
  // Bonus questions never repeat: each round is a new question, and once
  // every question has been asked the track reports done.
  const seen = [];
  for (let round = 1; round <= 10; round++) {
    seen.push(world.ThinkaBonus.generate('t1w1', 'foundation', 1, round, 7).prompt);
  }
  assert.strictEqual(new Set(seen).size, 10, 'ten different foundation bonus questions');
  assert.strictEqual(world.ThinkaBonus.generate('t1w1', 'foundation', 1, 11, 7).done, true);
  assert.strictEqual(world.ThinkaBonus.generate('t1w1', 'senior', 8, 4, 7).done, true);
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
  // The Teacher Dashboard (live.js) shows the Bonus lane and pill.
  const board = read('appengine/live.js');
  assert.match(board, /is-bonus/);
  assert.match(board, /Bonus /);
});

test('framework files stay offline and documented for later weeks', () => {
  const js = read('appengine/common/thinka_bonus.js');
  assert.match(js, /offerKeepGoing/);
  assert.match(js, /Keep going/);
  assert.doesNotMatch(js, /Make your own|for a friend/);
  assert.doesNotMatch(js, /bonusMake/);
  assert.match(js, /thinkaBonus_/);
  assert.doesNotMatch(js, /\/class\/api\/puzzles/);
  assert.match(js, /Bonus finished!/);
  assert.doesNotMatch(js, /https?:\/\//);
  const week2Hint = read('appengine/lessons/bonus-computer.js');
  assert.match(week2Hint, /ThinkaBonus.register\('t1w1'/);
  assert.match(week2Hint, /overtime=1/);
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

test('Depot Bonus is a second card for Grades 4-9 after the class task', () => {
  const world = load();
  world.localStorage.setItem('thinkaLesson_t1w2_exercise', '1');
  assert.strictEqual(world.RebootBonus.eligible({week: 2, grade: 2, band: 'foundation'}), false);
  assert.strictEqual(world.RebootBonus.eligible({week: 2, grade: 5, band: 'intermediate'}), true);
  const extra = world.ThinkaBonus.extrasFor({week: 2, grade: 8, band: 'senior'})[0];
  assert.strictEqual(extra.id, 'reboot');
  assert.match(extra.href, /bonus=t1w2/);
  world.ThinkaBonus.snapshotLessonStars('t1w2');
  const before = world.localStorage.getItem('thinkaMetric_t1w1_exercise');
  world.ThinkaBonus.recordLevel('t1w2', 'reboot-t1w2', {ok: true, hints: 0, seed: 9, timeSec: 40, acc: 100});
  const bonus = world.ThinkaBonus.read('t1w2');
  assert.strictEqual(bonus.xp, 15);
  assert.ok(bonus.levels['reboot-t1w2'].done);
  world.ThinkaBonus.recordRound('t1w2', true);
  assert.ok(world.ThinkaBonus.read('t1w2').levels['reboot-t1w2'].done);
  assert.strictEqual(world.localStorage.getItem('thinkaMetric_t1w1_exercise'), before);
  assert.strictEqual(world.ThinkaBonus.lessonStarsUntouched('t1w2'), true);
  world.ThinkaBonus.offerKeepGoing({week: 2, band: 'intermediate', grade: 5});
  assert.ok(world.ThinkaBonus.read('t1w2').unlockedAt > 0);
  const page = read('appengine/lesson-play.html');
  assert.match(page, /reboot_bonus\.js/);
  assert.match(read('appengine/arcade.html'), /reboot_bonus\.js/);
  assert.match(read('appengine/common/thinka_bonus.js'), /Depot Bonus|bonusExtra/);
  world.ThinkaBonus.recordLevel('t1w2', 'reboot-t1w2', {ok: true, hints: 0, seed: 9, timeSec: 40, acc: 100});
  world.ThinkaBonus.recordLevel('t1w2', 'reboot-t1w2', {ok: true, hints: 0, seed: 10, timeSec: 30, acc: 100});
  assert.ok(world.ThinkaBonus.read('t1w2').xp <= 25);
});

console.log('\n' + passed + ' tests passed');
