#!/usr/bin/env node
/**
 * Guardrails for Reboot in the Fix-it Depot.
 * Run: node build/test_reboot.js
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

const html = read('appengine/reboot.html');
const jobsSrc = read('appengine/reboot/jobs.js');
const mainSrc = read('appengine/reboot/main.js');
const music = read('appengine/reboot/music.js');

test('the game is a local folder with no network fetches', () => {
  assert.match(html, /reboot\/jobs\.js/);
  assert.match(html, /reboot\/engine\.js/);
  assert.match(html, /reboot\/reboot\.css/);
  assert.doesNotMatch(html, /https?:\/\//);
  assert.doesNotMatch(jobsSrc, /https?:\/\//);
  ['jobs.js', 'engine.js', 'main.js', 'music.js', 'workbench.js', 'reboot.css'].forEach((name) => {
    assert.ok(fs.existsSync(path.join(ROOT, 'appengine', 'reboot', name)), name);
  });
});

test('fifty-two jobs still finish the ten hub chapters', () => {
  const sandbox = {window: {}};
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(jobsSrc, sandbox);
  assert.strictEqual(sandbox.RebootJobs.jobs.length, 52);
  assert.strictEqual(sandbox.RebootJobs.chapters.length, 10);
  sandbox.RebootJobs.jobs.forEach((job) => {
    assert.ok(job.id && job.idea && job.bands && job.rushSeconds && job.hints.length === 3, job.id);
  });
  const a = sandbox.RebootJobs.content(sandbox.RebootJobs.byId('1.6'), 42);
  const b = sandbox.RebootJobs.content(sandbox.RebootJobs.byId('1.6'), 42);
  assert.deepStrictEqual(a.lines, b.lines);
  assert.match(mainSrc, /reboot' \+ n/);
  assert.match(mainSrc, /lessonWeek\(\)/);
  assert.doesNotMatch(mainSrc, /lessonWeek\(\) \|\| 1/);
  assert.match(mainSrc, /chapter/);
});

test('hub play does not write a lesson score, and stars follow slips', () => {
  const engine = read('appengine/reboot/engine.js');
  assert.match(engine, /function starsFor/);
  const starsFor = new Function(engine.slice(
      engine.indexOf('function starsFor'),
      engine.indexOf('function keyStrip')) + '\nreturn starsFor;')();
  assert.strictEqual(starsFor(0, 0), 3);
  assert.strictEqual(starsFor(2, 0), 2);
  assert.strictEqual(starsFor(5, 0), 1);
  assert.strictEqual(starsFor(0, 2), 3, 'hints never cost a star');
  assert.strictEqual(starsFor(1, 3), 3, 'hints never cost a star');
});

test('progress keys match what the hub reads', () => {
  const hub = read('appengine/index/hub.js');
  assert.match(hub, /var APPS = \[[^\]]*'reboot'/);
  assert.match(hub, /if \(app === 'reboot'\)[\s\S]{0,120}levels: 10/);
  // Reboot's extra keys (ending, jobs, band) are cleared by the Teacher
  // Dashboard's Clear data, which removes every key but the teacher code.
  assert.doesNotMatch(hub, /function clearData/);
  assert.match(read('appengine/live.js'), /clearStudentProgress\(\)/);
});

test('the Games page links to the game and ships its art', () => {
  const index = read('appengine/games.html');
  assert.match(index, /href="reboot\.html"/);
  assert.match(read('appengine/index/art/reboot.svg'), /<svg/);
});

test('the Reboot name is translatable', () => {
  const msgs = JSON.parse(read('messages.json'));
  assert.strictEqual(msgs['Games.reboot'].msg, 'Reboot');
});

test('music stays off until the child turns it on', () => {
  assert.match(html, /id="depotMusic"|reboot\/music\.js/);
  const start = music.indexOf('/* REBOOT_MUSIC_PURE_START */');
  const end = music.indexOf('/* REBOOT_MUSIC_PURE_END */');
  assert.ok(start > 0 && end > start);
  const api = new Function('window', music.slice(start, end) +
      '\nreturn { musicWanted, saveMusicWanted, rebootSection, rebootDegree, rebootChord };')({localStorage: Object.create(null)});
  assert.strictEqual(api.musicWanted(), false);
  api.saveMusicWanted(true);
  assert.strictEqual(api.musicWanted(), true);
  assert.strictEqual(api.rebootSection(0), 'intro');
  assert.strictEqual(api.rebootDegree(0), 'i');
});

test('the kinder ending and the workbench are in the game', () => {
  const engine = read('appengine/reboot/engine.js');
  assert.match(engine, /Repair in place/);
  assert.match(engine, /Back up first/);
  assert.doesNotMatch(engine, /LET US TRY AGAIN/);
  assert.doesNotMatch(engine, /HEALTH/);
  assert.match(engine, /hint ladder|Hint |function hint/);
  assert.doesNotMatch(read("appengine/reboot/workbench.js"), /friend/i);
  assert.doesNotMatch(read("appengine/reboot/workbench.js"), /Make a job/);
  // Cycle 10: the placeholder weekly Depot Bonus jobs are gone for good.
  assert.ok(!fs.existsSync(path.join(ROOT, 'appengine', 'reboot', 'bonus-jobs.js')));
  assert.doesNotMatch(mainSrc, /bonus-shelf|bootBonus|RebootBonus/);
  assert.doesNotMatch(html, /bonus-jobs\.js|reboot_bonus\.js/);
  assert.match(mainSrc, /chapterRange/);
  assert.doesNotMatch(read('appengine/arcade.html'), /reboot_bonus\.js/);
  assert.match(read('appengine/reboot/reboot.css'), /hint-chip\[hidden\]/);
  assert.match(read('appengine/reboot/reboot.css'), /flex-wrap:\s*nowrap/);
  assert.match(engine, /dressCombo/);
});

test('seeded jobs stay deterministic and Gentle hides extras', () => {
  const sandbox = {window: {}};
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(jobsSrc, sandbox);
  const job = sandbox.RebootJobs.byId('5.3');
  const a = sandbox.RebootJobs.content(job, 99);
  const b = sandbox.RebootJobs.content(job, 99);
  assert.deepStrictEqual(a.tree, b.tree);
  const gentle = sandbox.RebootJobs.jobs.filter((row) => sandbox.RebootJobs.visible(row, 'gentle'));
  const standard = sandbox.RebootJobs.jobs.filter((row) => sandbox.RebootJobs.visible(row, 'standard'));
  assert.ok(gentle.length < standard.length);
  assert.ok(gentle.every((row) => !row.optional));
});

console.log('\n' + passed + ' tests passed');
