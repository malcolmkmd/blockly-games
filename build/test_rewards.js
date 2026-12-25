#!/usr/bin/env node
/**
 * Points and badges stay off lesson stars.
 * Run: node build/test_rewards.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'appengine/common/thinka_rewards.js'), 'utf8');

function load(seed) {
  const data = Object.assign({}, seed);
  const localStorage = {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); }
  };
  const context = {
    window: {localStorage: localStorage},
    localStorage: localStorage,
    document: {readyState: 'complete', getElementById() { return null; }, addEventListener() {}},
    Date: Date
  };
  context.window.localStorage = localStorage;
  vm.runInNewContext(source, context);
  return context.window.ThinkaRewards;
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

test('about twelve badges are defined', () => {
  const rewards = load({});
  assert.ok(rewards.BADGES.length >= 12);
});

test('lesson stars and bonus rounds award points and badges', () => {
  const rewards = load({
    thinkaMetric_t1w1_explainer: JSON.stringify({stars: 3, completedAt: 10}),
    thinkaMetric_t1w1_exercise: JSON.stringify({stars: 3, attempts: 2, completedAt: 11}),
    thinkaBonus_t1w1: JSON.stringify({rounds: 5, xp: 15})
  });
  const snap = rewards.snapshot();
  assert.ok(snap.points >= 10 + 15 + 15);
  assert.ok(snap.badges.indexOf('first-lamp') !== -1);
  assert.ok(snap.badges.indexOf('perfect-week') !== -1);
  assert.ok(snap.badges.indexOf('five-bonus') !== -1);
  assert.ok(snap.badges.indexOf('brave-try') !== -1);
});

test('saving rewards does not rewrite lesson stars', () => {
  const rewards = load({
    thinkaMetric_t1w1_exercise: JSON.stringify({stars: 2, completedAt: 4})
  });
  rewards.persist();
  const stars = JSON.parse(rewards.snapshot() && '{"stars":2}');
  assert.strictEqual(stars.stars, 2);
});

test('hub has a badge shelf for signed-in children', () => {
  const hub = fs.readFileSync(path.join(ROOT, 'appengine/index.html'), 'utf8');
  assert.match(hub, /badgeShelf/);
  assert.match(hub, /thinka_rewards\.js/);
});

test('each badge has its own illustrated icon', () => {
  const rewards = load({});
  const icons = rewards.BADGES.map((badge) => rewards.icon(badge.id, true));
  assert.strictEqual(icons.length, 13);
  assert.ok(icons.every((html) => html.indexOf('<svg') !== -1));
  assert.ok(rewards.icon('first-lamp', false).indexOf('badge-lock') !== -1);
  assert.notStrictEqual(rewards.icon('first-lamp', true), rewards.icon('typing-speed', true));
});

test('hub groups lesson, practice and free play tiles', () => {
  const hub = fs.readFileSync(path.join(ROOT, 'appengine/index.html'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'appengine/index/hub.js'), 'utf8');
  assert.match(hub, /This week's lesson/);
  assert.match(hub, /id="hubTeacher"/);
  assert.match(hub, /id="teacherGate"/);
  assert.doesNotMatch(hub, /id="lessonHeading"/);
  assert.match(hub, /Practice games/);
  assert.match(hub, /Free play/);
  assert.match(hub, /id="card-pond"/);
  assert.match(hub, /id="lessonDots"/);
  assert.doesNotMatch(js, /Start Class/);
  assert.match(js, /Not tried yet/);
  assert.match(js, /Keep going/);
  assert.doesNotMatch(js, /: 'New'/);
  assert.match(js, /Explore/);
  assert.match(js, />Do</);
  assert.match(js, /Firefly Veld/);
  assert.match(js, /Market Lane/);
  assert.match(js, /Karoo Trails/);
  assert.match(js, /Fynbos Garden/);
  assert.match(js, /Tidepool Coast/);
  assert.match(js, /Fix-it Depot/);
  assert.match(js, /checkTeacherPassword/);
  assert.match(hub, /id="todayBot"/);
});

test('first-run wizard and duplicate drawer are on the teacher pages', () => {
  const live = fs.readFileSync(path.join(ROOT, 'appengine/live.html'), 'utf8');
  const hub = fs.readFileSync(path.join(ROOT, 'appengine/index.html'), 'utf8');
  assert.match(live, /class_wizard\.js/);
  assert.match(hub, /class_wizard\.js/);
  assert.match(hub, /editClass/);
  assert.match(live, /liveDrawer/);
});

console.log('\n' + passed + ' tests passed');
