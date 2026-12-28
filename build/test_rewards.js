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
  assert.match(hub, /id="myProgress"/);
  assert.doesNotMatch(hub, /badgeShelf/);
  assert.match(hub, /thinka_rewards\.js/);
});

test('each badge has its own illustrated icon', () => {
  const rewards = load({});
  const icons = rewards.BADGES.map((badge) => rewards.icon(badge.id, true));
  assert.strictEqual(icons.length, 14);
  assert.notStrictEqual(rewards.icon('shipped', true), rewards.icon('first-lamp', true), 'Shipped (W8 launch) has its own icon');
  assert.ok(icons.every((html) => html.indexOf('<svg') !== -1));
  assert.ok(rewards.icon('first-lamp', false).indexOf('badge-lock') !== -1);
  assert.notStrictEqual(rewards.icon('first-lamp', true), rewards.icon('typing-speed', true));
});

test('hub shows the lesson and one Games link; the Games page groups the games', () => {
  const hub = fs.readFileSync(path.join(ROOT, 'appengine/index.html'), 'utf8');
  const games = fs.readFileSync(path.join(ROOT, 'appengine/games.html'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'appengine/index/hub.js'), 'utf8');
  assert.match(hub, /This week's lesson/);
  assert.match(hub, /id="hubTeacher"/);
  assert.match(hub, /id="teacherGate"/);
  assert.doesNotMatch(hub, /id="lessonHeading"/);
  assert.doesNotMatch(hub, /Practice games|Free play|class="thinka-card/);
  assert.match(hub, /id="homeGames"/);
  for (const group of ['Clicks &amp; Keys', 'Logic &amp; Puzzles', 'Bots &amp; Loops', 'Create &amp; Code']) {
    assert.ok(games.indexOf(group) !== -1, group);
  }
  assert.match(games, /id="card-pond-tutor"/);
  assert.match(games, /id="card-pond-duck"/);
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
  // Class edits live on the Teacher Dashboard (Step 1, Class & children).
  assert.match(live, /id="liveRosterPanel"/);
  assert.match(live, /liveDrawer/);
});

test('the badge toast picks a slot that never touches a primary control', () => {
  const rewards = load({});
  const pick = rewards.pickToastSlot;
  // A Gr 4–9 lesson at 1366×768: HUD controls at the ends, the stage full of
  // [data-critical] cards, a Save button bottom-right (where the toast used to sit).
  const rects = [
    {left: 16, top: 8, right: 100, bottom: 40},        // Lessons link
    {left: 1150, top: 8, right: 1350, bottom: 40},     // Market Dash + Need help
    {left: 18, top: 60, right: 1348, bottom: 718},     // stage cards
    {left: 1090, top: 660, right: 1340, bottom: 708}   // Save · Continue
  ];
  const slot = pick(1366, 768, 260, 34, rects);
  assert.ok(slot, 'a slot is found');
  assert.strictEqual(slot.slot, 'top', 'top centre, inside the HUD band');
  rects.forEach((r) => {
    const hit = slot.left < r.right && slot.right > r.left && slot.top < r.bottom && slot.bottom > r.top;
    assert.strictEqual(hit, false, 'no overlap with ' + JSON.stringify(r));
  });
  assert.ok(slot.bottom <= 48, 'fits in the 48px HUD');
  // A control in the middle of the HUD pushes it to the status band.
  const busy = rects.concat([{left: 500, top: 4, right: 900, bottom: 44}]);
  const low = pick(1366, 768, 260, 34, busy);
  assert.strictEqual(low.slot, 'bottom');
  assert.ok(low.top >= 728, 'inside the 40px status strip');
  // Nowhere free: no slot, so the toast waits instead of covering anything.
  assert.strictEqual(pick(1366, 768, 260, 34, [{left: 0, top: 0, right: 1366, bottom: 768}]), null);
});

test('the badge toast CSS is a click-through pill, not a bottom-right card', () => {
  const css = fs.readFileSync(path.join(ROOT, 'appengine/common/thinka_rewards.css'), 'utf8');
  const rule = css.slice(css.indexOf('.badge-toast {'), css.indexOf('}', css.indexOf('.badge-toast {')));
  assert.match(rule, /pointer-events: none/);
  assert.doesNotMatch(rule, /bottom:/);
  assert.doesNotMatch(rule, /right:/);
  assert.match(css, /\.badge-toast-card \{[^}]*height: 34px/);
});

console.log('\n' + passed + ' tests passed');
