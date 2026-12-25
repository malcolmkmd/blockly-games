#!/usr/bin/env node
/**
 * Term 1 outline and lesson modules. Run: node build/test_lessons.js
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

function loadLessons() {
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(read('appengine/common/thinka_metrics.js'), sandbox);
  vm.runInContext(read('appengine/lessons/outline.js'), sandbox);
  vm.runInContext(read('appengine/lessons/sequence.js'), sandbox);
  vm.runInContext(read('appengine/lessons/computer.js'), sandbox);
  vm.runInContext(read('appengine/lessons/pointer.js'), sandbox);
  vm.runInContext(read('appengine/lessons/keyboard.js'), sandbox);
  vm.runInContext(read('appengine/lessons/typing.js'), sandbox);
  vm.runInContext(read('appengine/lessons/algorithm.js'), sandbox);
  vm.runInContext(read('appengine/lessons/loops.js'), sandbox);
  vm.runInContext(read('appengine/lessons/debug.js'), sandbox);
  vm.runInContext(read('appengine/lessons/load.js'), sandbox);
  vm.runInContext(read('appengine/lessons/player.js'), sandbox);
  return sandbox;
}

const world = loadLessons();
const lessons = world.THINKA_LESSONS;
const plans = world.ThinkaSequence.plans;

function local(value) {
  return JSON.parse(JSON.stringify(value));
}

test('term has eight weeks and week 1 is Knowing Your Computer', () => {
  assert.strictEqual(lessons.length, 8);
  assert.deepStrictEqual(local(lessons.map((lesson) => lesson.concept)), [
    'Knowing Your Computer',
    'Mouse and Trackpad',
    'Keyboard',
    'Typing',
    'Sequencing',
    'Algorithms',
    'Loops',
    'Debugging',
  ]);
  assert.strictEqual(lessons[0].ready, true);
  assert.strictEqual(lessons[0].player, 'computer');
  assert.strictEqual(lessons[0].id, 't1w1');
  assert.strictEqual(lessons[1].ready, true);
  assert.strictEqual(lessons[1].player, 'pointer');
  assert.strictEqual(lessons[1].id, 't1w2');
  assert.strictEqual(lessons[4].player, 'sequence');
  assert.strictEqual(lessons[4].id, 't1w5');
});

test('each lesson is a 20 minute club slot with a cue card', () => {
  lessons.forEach((lesson) => {
    assert.strictEqual(lesson.minutes, 20);
    const total = lesson.parts.reduce((sum, part) => sum + part.minutes, 0);
    assert.strictEqual(total, 20);
    assert.strictEqual(lesson.cueCard.length, 3);
  });
});

test('week 1 bands stay on the Workshop exercise', () => {
  const bands = lessons[0].bands;
  assert.match(bands.foundation.exerciseHref, /part=exercise/);
  assert.ok(lessons[0].teacherNotes.length >= 4);
});

test('sequencing scenes and foundation uses fewer steps', () => {
  ['foundation', 'intermediate', 'senior'].forEach((band) => {
    const ids = world.ThinkaSequence.scenes(band).map((scene) => scene.id);
    assert.deepStrictEqual(local(ids), ['meet', 'arrows', 'order', 'program', 'bug']);
  });
  assert.ok(plans.foundation.program.steps.length < plans.senior.program.steps.length);
});

test('computer and sequence register on ThinkaModules', () => {
  assert.strictEqual(world.ThinkaModules.computer.id, 'computer');
  assert.strictEqual(world.ThinkaModules.sequence.id, 'sequence');
  assert.deepStrictEqual(
      local(world.ThinkaModules.computer.scenes('foundation').map((scene) => scene.id)),
      ['wake', 'build', 'which', 'care', 'lid']);
  assert.strictEqual(world.ThinkaModules.computer.exercise('foundation').length, 10);
  assert.strictEqual(world.ThinkaModules.computer.exercise('senior').length, 10);
  assert.deepStrictEqual(
      local(world.ThinkaModules.computer.exercise('foundation').map((scene) => scene.id)),
      ['hunt1', 'hunt2', 'hunt3', 'hunt4', 'hunt5', 'hunt6', 'hunt7', 'hunt8', 'hunt9', 'hunt10']);
  assert.ok(world.ThinkaModules.keyboard.scenes('foundation').length >= 6);
  assert.ok(world.ThinkaModules.typing.scenes('senior').length >= 4);
  assert.strictEqual(lessons[2].ready, true);
  assert.strictEqual(lessons[2].player, 'keyboard');
  assert.strictEqual(lessons[3].player, 'typing');
  assert.strictEqual(lessons[4].ready, true);
  assert.strictEqual(lessons[5].player, 'algorithm');
  assert.strictEqual(lessons[6].player, 'loops');
  assert.strictEqual(lessons[7].player, 'debug');
  assert.ok(world.ThinkaModules.algorithm.scenes('foundation').length >= 3);
  assert.ok(world.ThinkaModules.loops.scenes('senior').length >= 3);
  assert.ok(world.ThinkaModules.debug.exercise('foundation').length >= 9);
  assert.ok(world.ThinkaModules.debug.exercise('senior').length >= 9);
  assert.ok(world.ThinkaSequence.exercise('foundation').length >= 2);
  const play = read('appengine/lesson-play.html');
  assert.match(play, /lessons\/load\.js/);
  assert.match(play, /id="xpHelp"/);
  assert.match(play, /Need help/);
  world.location = {search: '?week=1'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'computer');
  world.location = {search: '?week=1&grade=5'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'bench');
  world.location = {search: '?week=1&grade=2'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'computer');
  world.location = {search: '?week=5'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'sequence');
  world.location = {search: '?week=2'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'pointer');
  world.location = {search: '?week=2&grade=3'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'pointer');
  world.location = {search: '?week=2&grade=4'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'precision');
  world.location = {search: '?week=2&grade=9'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'precision');
  world.location = {search: '?week=3'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'keyboard');
  world.location = {search: '?week=4'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'typing');
});

test('week 2 pointer scenes cover each band and hand off to Pop', () => {
  const bands = lessons[1].bands;
  assert.strictEqual(bands.foundation.exerciseHref, 'arcade.html?zone=pop&level=1');
  assert.strictEqual(bands.intermediate.exerciseHref, 'arcade.html?zone=pop&level=3');
  assert.strictEqual(bands.senior.exerciseHref, 'arcade.html?zone=pop&level=4');
  ['foundation', 'intermediate', 'senior'].forEach((band) => {
    const ids = world.ThinkaPointer.scenes(band).map((scene) => scene.id);
    assert.ok(ids.indexOf('move') !== -1);
    assert.ok(ids.indexOf('drag') !== -1);
    assert.ok(ids.indexOf('double') !== -1);
  });
  assert.strictEqual(world.ThinkaModules.pointer.id, 'pointer');
});

test('explainer stars follow the 1-3 mastery rubric', () => {
  assert.strictEqual(world.ThinkaMetrics.explainerStars(0, 0), 3);
  assert.strictEqual(world.ThinkaPlayer.explainerStars(1, 2), 2);
});

test('explainer telemetry keys use t1w ids', () => {
  const store = memoryStore({});
  const sandbox = loadLessons();
  sandbox.localStorage = store;
  vm.runInContext(read('appengine/common/thinka_metrics.js'), sandbox);
  sandbox.ThinkaMetrics.saveExplainer(1, {
    attempts: 4, wrongAttempts: 1, hintsUsed: 1, replays: 0,
    sceneIndex: 5, sceneTotal: 5, timeSec: 42, stars: 3,
    needsHelp: false, completedAt: 1700000000, meta: {accuracy: 75},
  });
  const saved = JSON.parse(store.data.thinkaMetric_t1w1_explainer);
  assert.strictEqual(saved.stars, 3);
  sandbox.ThinkaMetrics.saveExplainer(1, {
    attempts: 0, wrongAttempts: 0, hintsUsed: 0, replays: 0,
    sceneIndex: 1, sceneTotal: 5, timeSec: 0, stars: 0,
    needsHelp: false, completedAt: 0, meta: {},
  });
  const kept = JSON.parse(store.data.thinkaMetric_t1w1_explainer);
  assert.strictEqual(kept.stars, 3);
  assert.strictEqual(kept.completedAt, 1700000000);
});

test('explainer has no narration and the hub links it', () => {
  const files = [
    'appengine/lessons/player.js',
    'appengine/lessons/sequence.js',
    'appengine/lessons/computer.js',
    'appengine/lessons/keyboard.js',
    'appengine/lessons/typing.js',
    'appengine/common/thinka-sfx.js',
    'appengine/lessons/load.js',
    'appengine/lesson-play.html',
    'appengine/lessons.html',
  ];
  files.forEach((file) => {
    const text = read(file);
    assert.doesNotMatch(text, /speechSynthesis|new Audio\(|<audio|HTMLAudioElement/);
  });
  const play = read('appengine/lesson-play.html');
  assert.match(play, /id="xpWipe"/);
  assert.doesNotMatch(play, /id="xpCelebrate"/);
  const index = read('appengine/index.html');
  assert.match(index, /id="thinkaPlayNow"/);
  assert.match(index, /This week's lesson/);
  const hub = read('appengine/index/hub.js');
  assert.match(hub, /thinkaLesson_t1w/);
  const player = read('appengine/lessons/player.js');
  assert.match(player, /thinkaLesson_t1w/);
  const mazeMain = read('appengine/maze/src/main.js');
  assert.match(mazeMain, /thinkaLesson_t1w/);
  const explain = read('appengine/maze/src/explain.js');
  assert.match(explain, /lesson/);
  const arcade = read('appengine/arcade/src/main.js');
  assert.match(arcade, /getIntegerParamFromUrl\('lesson'/);
});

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

test('grade wins, otherwise the last chosen band is kept', () => {
  const saved = loadLessons();
  saved.localStorage = memoryStore({thinkaLessonBand: 'foundation'});
  saved.sessionStorage = memoryStore({});
  saved.ThinkaClass = {session: {grade: '8'}};
  assert.strictEqual(saved.ThinkaLessons.bandForGrade(2), 'foundation');
  let resolved = saved.ThinkaLessons.resolveBand();
  assert.strictEqual(resolved.band, 'senior');
  saved.ThinkaClass = {session: null};
  resolved = saved.ThinkaLessons.resolveBand();
  assert.strictEqual(resolved.band, 'foundation');
  assert.strictEqual(saved.ThinkaLessons.progressKey(1, 'exercise'), 'thinkaLesson_t1w1_exercise');
  assert.strictEqual(saved.ThinkaLessons.progressKey(5, 'explainer'), 'thinkaLesson_t1w5_explainer');
});

test('old w1 keys migrate to t1w5', () => {
  const store = memoryStore({
    thinkaLesson_w1_explainer: '1',
    thinkaMetric_w1_explainer: '{"stars":2}',
  });
  const sandbox = {localStorage: store};
  vm.createContext(sandbox);
  vm.runInContext(read('appengine/common/thinka_metrics.js'), sandbox);
  assert.strictEqual(store.data.thinkaLesson_t1w5_explainer, '1');
  assert.strictEqual(store.data.thinkaMetric_t1w5_explainer, '{"stars":2}');
});

console.log('\n' + passed + ' tests passed');
