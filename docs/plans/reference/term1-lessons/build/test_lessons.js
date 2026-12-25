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
  vm.runInContext(read('appengine/lessons/outline.js'), sandbox);
  vm.runInContext(read('appengine/lessons/sequence.js'), sandbox);
  return sandbox;
}

const world = loadLessons();
const lessons = world.THINKA_LESSONS;
const plans = world.ThinkaSequence.plans;

function local(value) {
  return JSON.parse(JSON.stringify(value));
}

test('term has ten weeks in two cycles of three concept and two robot weeks', () => {
  assert.strictEqual(lessons.length, 10);
  assert.deepStrictEqual(local(lessons.map((lesson) => lesson.concept)), [
    'Sequencing',
    'Algorithms',
    'Debugging',
    'Robot build: sequences',
    'Robot challenge: sequences',
    'Loops',
    'Debugging loops',
    'Loops with a goal',
    'Robot build: loops',
    'Robot challenge and showcase',
  ]);
  assert.deepStrictEqual(local(lessons.map((lesson) => lesson.type)), [
    'concept', 'concept', 'concept', 'robot', 'robot',
    'concept', 'concept', 'concept', 'robot', 'robot',
  ]);
  lessons.forEach((lesson, index) => {
    assert.strictEqual(lesson.week, index + 1);
    assert.strictEqual(lesson.ready, true);
    assert.ok(lesson.teacherNotes.length >= 4);
  });
  assert.strictEqual(lessons[0].player, 'sequence');
  lessons.slice(1).forEach((lesson) => {
    assert.strictEqual(lesson.player, undefined);
  });
  assert.strictEqual(world.ThinkaLessons.lessonByWeek(7).concept, 'Debugging loops');
  assert.strictEqual(world.ThinkaLessons.lessonByWeek(11), null);
});

test('each lesson is a 20 minute club slot', () => {
  lessons.forEach((lesson) => {
    assert.strictEqual(lesson.minutes, 20);
    const total = lesson.parts.reduce((sum, part) => sum + part.minutes, 0);
    assert.strictEqual(total, 20);
    assert.deepStrictEqual(local(lesson.parts.map((part) => part.id)),
        lesson.type === 'robot' ?
            ['brief', 'connect', 'build', 'showcase'] :
            ['hook', 'explainer', 'exercise', 'share']);
  });
});

test('concept weeks link real Maze units within their level counts', () => {
  const levelsSrc = read('appengine/maze/src/levels.js');
  const catalog = JSON.parse(read('appengine/common/progress_catalog.json'));
  const tracks = {};
  catalog.games.forEach((game) => {
    game.tracks.forEach((track) => {
      tracks[track.name] = track.levels;
    });
  });
  const hrefRe = /^maze\.html\?stage=(\d)&unit=([a-z-]+)&level=(\d+)$/;
  lessons.filter((lesson) => lesson.type === 'concept').forEach((lesson) => {
    assert.ok(tracks[lesson.track], lesson.track + ' is in the progress catalog');
    ['foundation', 'intermediate', 'senior'].forEach((band) => {
      const info = lesson.bands[band];
      assert.ok(info.levels >= 1 && info.levels <= tracks[lesson.track]);
      [info.exerciseHref, info.earlyHref].forEach((href) => {
        const match = hrefRe.exec(href);
        assert.ok(match, href);
        const track = 'maze_g' + match[1] + '_' + match[2];
        assert.ok(levelsSrc.includes("id: '" + match[2] + "'"), match[2]);
        assert.ok(Number(match[3]) <= tracks[track], href + ' is past the last level');
      });
      const exercise = hrefRe.exec(info.exerciseHref);
      assert.strictEqual('maze_g' + exercise[1] + '_' + exercise[2], lesson.track);
      if (!info.earlyPlain) {
        assert.strictEqual(hrefRe.exec(info.earlyHref)[3], String(info.levels + 1));
      }
    });
    const entry = catalog.lessons.find((item) => item.id === 'w' + lesson.week);
    assert.ok(entry, 'week ' + lesson.week + ' is in the progress catalog');
    assert.strictEqual(entry.exerciseTrack, lesson.track);
    assert.deepStrictEqual(entry.exerciseLevels, {
      foundation: lesson.bands.foundation.levels,
      intermediate: lesson.bands.intermediate.levels,
      senior: lesson.bands.senior.levels,
    });
  });
  assert.strictEqual(lessons[6].bands.senior.earlyPlain, true);
  assert.strictEqual(lessons[6].bands.senior.earlyButton, 'Stretch');
});

test('robot weeks give every band a Novice Bot and a micro:bit task', () => {
  lessons.filter((lesson) => lesson.type === 'robot').forEach((lesson) => {
    assert.strictEqual(lesson.track, undefined);
    ['foundation', 'intermediate', 'senior'].forEach((band) => {
      const info = lesson.bands[band];
      assert.strictEqual(info.exerciseHref, undefined);
      ['novice', 'microbit'].forEach((kit) => {
        assert.ok(info[kit].name.length > 3);
        assert.ok(info[kit].task.length > 20);
      });
    });
  });
});

test('week 1 bands deep-link Maze and name the senior words', () => {
  const bands = lessons[0].bands;
  assert.strictEqual(bands.foundation.exerciseHref, 'maze.html?stage=1&unit=sequence&level=1');
  assert.strictEqual(bands.foundation.earlyHref, 'maze.html?stage=1&unit=sequence&level=2');
  assert.strictEqual(bands.foundation.levels, 1);
  assert.strictEqual(bands.foundation.exerciseNote, undefined);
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

test('explainer has no narration and the hub links it', () => {
  const files = [
    'appengine/lessons/player.js',
    'appengine/lessons/sequence.js',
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
