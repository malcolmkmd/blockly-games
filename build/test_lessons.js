#!/usr/bin/env node
/**
 * Week outline and sequencing plans. Run: node build/test_lessons.js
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

test('term has ten weeks and only week 1 is ready', () => {
  assert.strictEqual(lessons.length, 10);
  assert.deepStrictEqual(local(lessons.map((lesson) => lesson.concept)), [
    'Sequencing',
    'Algorithms',
    'Loops',
    'Events',
    'Conditionals',
    'Debugging',
    'Variables',
    'Functions',
    'Sensors and robots',
    'How computers work and internet safety',
  ]);
  assert.strictEqual(lessons.filter((lesson) => lesson.ready).length, 1);
  assert.strictEqual(lessons[0].ready, true);
  assert.strictEqual(lessons[0].player, 'sequence');
  lessons.slice(1).forEach((lesson) => {
    assert.strictEqual(lesson.ready, false);
  });
});

test('each lesson is a 20 minute club slot', () => {
  lessons.forEach((lesson) => {
    assert.strictEqual(lesson.minutes, 20);
    const total = lesson.parts.reduce((sum, part) => sum + part.minutes, 0);
    assert.strictEqual(total, 20);
    assert.deepStrictEqual(local(lesson.parts.map((part) => part.id)),
        ['hook', 'explainer', 'exercise', 'share']);
  });
});

test('week 1 bands deep-link Maze and name the senior words', () => {
  const bands = lessons[0].bands;
  assert.strictEqual(bands.foundation.exerciseHref, 'maze.html?stage=1&unit=sequence&level=1');
  assert.strictEqual(bands.foundation.earlyHref, 'maze.html?stage=1&unit=sequence&level=2');
  assert.strictEqual(bands.foundation.levels, 1);
  assert.match(bands.foundation.exerciseNote, /pairs/i);
  assert.strictEqual(bands.intermediate.levels, 2);
  assert.strictEqual(bands.intermediate.earlyHref, 'maze.html?stage=1&unit=sequence&level=3');
  assert.strictEqual(bands.senior.levels, 3);
  assert.strictEqual(bands.senior.earlyHref, 'maze.html?stage=1&unit=sequence&level=4');
  assert.deepStrictEqual(local(bands.senior.terms.map((term) => term.word)), ['sequence', 'algorithm']);
  assert.ok(lessons[0].teacherNotes.length >= 4);
});

test('sequencing scenes and foundation uses fewer steps', () => {
  ['foundation', 'intermediate', 'senior'].forEach((band) => {
    const ids = world.ThinkaSequence.scenes(band).map((scene) => scene.id);
    assert.deepStrictEqual(local(ids), ['meet', 'arrows', 'order', 'program', 'bug']);
  });
  assert.ok(plans.foundation.program.steps.length < plans.senior.program.steps.length);
  assert.ok(plans.foundation.arrows.length < plans.senior.arrows.length);
  assert.deepStrictEqual(local(plans.foundation.program.steps), ['right', 'right']);
  assert.deepStrictEqual(local(plans.intermediate.program.steps), ['right', 'right', 'up']);
  assert.deepStrictEqual(local(plans.senior.program.steps), ['right', 'right', 'up', 'right']);
  assert.strictEqual(plans.foundation.bug.fixIndex, 1);
  assert.strictEqual(plans.senior.bug.fixTo, 'up');
  assert.deepStrictEqual(local(plans.foundation.predict.good), ['right', 'right']);
  assert.deepStrictEqual(local(plans.foundation.predict.bad), ['up', 'right']);
});

test('sequence registers on ThinkaModules and keeps ThinkaSequence', () => {
  assert.ok(world.ThinkaModules);
  assert.strictEqual(world.ThinkaModules.sequence.id, 'sequence');
  assert.strictEqual(typeof world.ThinkaModules.sequence.scenes, 'function');
  assert.deepStrictEqual(
      local(world.ThinkaModules.sequence.scenes('foundation').map((scene) => scene.id)),
      ['meet', 'arrows', 'order', 'program', 'bug']);
  assert.strictEqual(world.ThinkaSequence.scenes, world.ThinkaModules.sequence.scenes);
  const play = read('appengine/lesson-play.html');
  assert.match(play, /lessons\/load\.js/);
  assert.match(play, /id="xpHelp"/);
  assert.match(play, /Need help/);
  assert.doesNotMatch(play, /lessons\/sequence\.js/);
  const loader = read('appengine/lessons/load.js');
  assert.match(loader, /ThinkaModules/);
  assert.match(loader, /lessons\/' \+ slug \+ '\.js/);
  assert.strictEqual(typeof world.ThinkaLessonLoader.resolveSlug, 'function');
  world.location = {search: '?week=1'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'sequence');
  world.location = {search: '?week=2&module=loops'};
  assert.strictEqual(world.ThinkaLessonLoader.resolveSlug().slug, 'loops');
});

test('explainer stars follow the 1-3 mastery rubric', () => {
  assert.strictEqual(world.ThinkaMetrics.explainerStars(0, 0), 3);
  assert.strictEqual(world.ThinkaMetrics.explainerStars(1, 1), 3);
  assert.strictEqual(world.ThinkaMetrics.explainerStars(2, 0), 2);
  assert.strictEqual(world.ThinkaMetrics.explainerStars(4, 3), 2);
  assert.strictEqual(world.ThinkaMetrics.explainerStars(5, 0), 1);
  assert.strictEqual(world.ThinkaPlayer.explainerStars(1, 2), 2);
});

test('explainer telemetry keys stay compact JSON', () => {
  const store = memoryStore({});
  const sandbox = loadLessons();
  sandbox.localStorage = store;
  vm.runInContext(read('appengine/common/thinka_metrics.js'), sandbox);
  sandbox.ThinkaMetrics.saveExplainer(1, {
    attempts: 4,
    wrongAttempts: 1,
    hintsUsed: 1,
    replays: 0,
    sceneIndex: 5,
    sceneTotal: 5,
    timeSec: 42,
    stars: 3,
    needsHelp: false,
    completedAt: 1700000000,
    meta: {accuracy: 75},
  });
  const saved = JSON.parse(store.data.thinkaMetric_w1_explainer);
  assert.strictEqual(saved.stars, 3);
  assert.strictEqual(saved.wrongAttempts, 1);
  sandbox.ThinkaMetrics.saveLive({
    week: 1,
    part: 'explainer',
    scene: 'order',
    sceneIndex: 3,
    sceneTotal: 5,
    stuckCount: 3,
    needsHelp: false,
    status: 'working',
    stars: 0,
  });
  const live = JSON.parse(store.data.thinkaLive);
  assert.strictEqual(live.needsHelp, true);
  assert.strictEqual(live.stuckCount, 3);
});

test('explainer has no narration and the hub links it', () => {
  const files = [
    'appengine/lessons/player.js',
    'appengine/lessons/sequence.js',
    'appengine/lessons/load.js',
    'appengine/lessons/player.css',
    'appengine/lesson-play.html',
    'appengine/lessons.html',
    'appengine/lessons/lessons.js',
  ];
  files.forEach((file) => {
    const text = read(file);
    assert.doesNotMatch(text, /speechSynthesis|new Audio\(|<audio|HTMLAudioElement/);
  });
  const play = read('appengine/lesson-play.html');
  assert.match(play, /id="xpReplay"/);
  assert.match(play, /id="xpNext"/);
  assert.match(play, /id="xpMaze"/);
  assert.match(play, /id="xpBand"/);
  assert.match(play, /class="xp-handoff"/);
  assert.match(play, /href="maze\.html\?stage=1&unit=sequence&level=1"/);
  assert.doesNotMatch(play, /You did it/);
  assert.match(play, /class_sync\.js/);
  const index = read('appengine/index.html');
  assert.match(index, /id="card-lessons"/);
  assert.match(index, /lessons\.html/);
  assert.match(index, /lessons\/outline\.js/);
  assert.doesNotMatch(index, /boot\.js/);
  assert.doesNotMatch(index, /compressed\.js/);
  const hub = read('appengine/index/hub.js');
  assert.match(hub, /paintLessons/);
  assert.match(hub, /ThinkaLessons\.resolveBand/);
  assert.match(hub, /thinkaLesson_w1_explainer/);
  assert.match(hub, /thinkaLesson_w1_exercise/);
  const player = read('appengine/lessons/player.js');
  assert.match(player, /exerciseHref/);
  assert.match(player, /location\.href = state\.exerciseHref/);
  assert.match(player, /recordAttempt/);
  assert.match(player, /onCleanup/);
  assert.match(player, /thinkaMetric_w/);
  const mazePage = read('appengine/maze.html');
  assert.match(mazePage, /thinka_metrics\.js/);
  const arcadeHtml = read('appengine/arcade.html');
  assert.match(arcadeHtml, /thinka_metrics\.js/);
  const keysHtml = read('appengine/keys.html');
  assert.match(keysHtml, /thinka_metrics\.js/);
  assert.doesNotMatch(player, /You did it/);
  const mazeMain = read('appengine/maze/src/main.js');
  assert.match(mazeMain, /function lessonQuery_/);
  assert.match(mazeMain, /function leaveLessonLevel_/);
  assert.match(mazeMain, /thinkaLesson_w/);
  assert.match(mazeMain, /lessonBack:/);
  assert.match(mazeMain, /lessons\.html/);
  const mazeHtml = read('appengine/maze/src/html.js');
  assert.match(mazeHtml, /id="lessonBack"/);
  assert.match(mazeHtml, /mazeLessonBack/);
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
  assert.strictEqual(saved.ThinkaLessons.bandForGrade(5), 'intermediate');
  assert.strictEqual(saved.ThinkaLessons.bandForGrade(9), 'senior');
  let resolved = saved.ThinkaLessons.resolveBand();
  assert.strictEqual(resolved.band, 'senior');
  assert.strictEqual(resolved.source, 'grade');
  saved.ThinkaClass = {session: null};
  resolved = saved.ThinkaLessons.resolveBand();
  assert.strictEqual(resolved.band, 'foundation');
  assert.strictEqual(resolved.source, 'saved');
  saved.localStorage = memoryStore({});
  resolved = saved.ThinkaLessons.resolveBand();
  assert.strictEqual(resolved.band, 'foundation');
  assert.strictEqual(resolved.source, 'default');
  assert.strictEqual(
      saved.ThinkaLessons.exerciseUrl('maze.html?stage=1&unit=sequence&level=2', 1, 'intermediate', 2),
      'maze.html?stage=1&unit=sequence&level=2&lesson=1&band=intermediate&lessonLevels=2');
  assert.strictEqual(saved.ThinkaLessons.progressKey(1, 'exercise'), 'thinkaLesson_w1_exercise');
});

console.log('\n' + passed + ' tests passed');
