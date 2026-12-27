#!/usr/bin/env node
/**
 * Play the Week 1 Workshop explainer in headless Chromium.
 * Run: node build/test_lessons_play.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const {spawn} = require('child_process');
const cdp = require('./chrome_cdp');
const hunt = require('./phaser_hunt');
const basics = require('./basics_walk');

const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.THINKA_SHOTS || '/opt/cursor/artifacts/screenshots';

function freePort() {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close((err) => err ? reject(err) : resolve(port));
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitUp(port) {
  const start = Date.now();
  while (Date.now() - start < 8000) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get('http://127.0.0.1:' + port + '/lessons.html', (res) => {
          res.resume();
          if (res.statusCode === 200) resolve();
          else reject(new Error('status ' + res.statusCode));
        });
        req.on('error', reject);
      });
      return;
    } catch (err) {
      await sleep(40);
    }
  }
  throw new Error('lessons page did not start');
}

async function tap(browser, selector) {
  const ok = await cdp.evaluate(browser, `(function(){
    var el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    el.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, view: window}));
    return true;
  })()`);
  if (!ok) {
    throw new Error('missing ' + selector);
  }
}

// The older Workshop explainer (lessons/computer.js) is no longer the Week 1
// opening (Knowing Your Computer is), but it still plays by module.
async function playComputer(browser, band) {
  const base = browser._origin;
  await cdp.go(browser, base + '/lesson-play.html?week=1&module=computer&band=' + band + '&fast=1&stay=1');
  await cdp.evaluate(browser, `localStorage.removeItem('thinkaLesson_t1w1_explainer'); localStorage.removeItem('thinkaLesson_t1w1_exercise');`);
  await cdp.go(browser, base + '/lesson-play.html?week=1&module=computer&band=' + band + '&fast=1&stay=1');
  await cdp.waitFor(browser,
      `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='wake' && document.getElementById('xpHelp')`);
  await cdp.click(browser, '#xpWake');
  await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
  await cdp.click(browser, '#xpNext');
  await cdp.waitFor(browser, `document.getElementById('xpRoot').getAttribute('data-scene')==='build'`);
  await tap(browser, '.ws-chip[data-part="screen"]');
  await tap(browser, '.ws-hot[data-part="screen"]');
  await tap(browser, '.ws-chip[data-part="keyboard"]');
  await tap(browser, '.ws-hot[data-part="keyboard"]');
  if (band !== 'foundation') {
    await tap(browser, '.ws-chip[data-part="trackpad"]');
    await tap(browser, '.ws-hot[data-part="trackpad"]');
  }
  await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
  await cdp.click(browser, '#xpNext');
  await cdp.waitFor(browser, `document.getElementById('xpRoot').getAttribute('data-scene')==='which'`);
  const ask = band === 'senior' ? 'keyboard' : 'screen';
  await tap(browser, '.ws-hot[data-part="' + ask + '"]');
  await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
  await cdp.click(browser, '#xpNext');
  await cdp.waitFor(browser, `document.getElementById('xpRoot').getAttribute('data-scene')==='care'`);
  await cdp.click(browser, '#wsCareGood');
  await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
  await cdp.click(browser, '#xpNext');
  await cdp.waitFor(browser, `document.getElementById('xpRoot').getAttribute('data-scene')==='lid'`);
  await cdp.evaluate(browser, `(function(){
    var el = document.getElementById('wsLid');
    el.value = 100;
    el.dispatchEvent(new Event('input', {bubbles: true}));
  })()`);
  if (band !== 'foundation') {
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    await cdp.click(browser, '#xpNext');
    await cdp.waitFor(browser, `document.getElementById('xpRoot').getAttribute('data-scene')==='signal'`);
    await tap(browser, '.ws-hot[data-part="keyboard"]');
  }
  await cdp.waitFor(browser, `localStorage.getItem('thinkaLesson_t1w1_explainer')==='1'`, 8000);
  const done = await cdp.evaluate(browser, `(function(){
    return {
      flag: localStorage.getItem('thinkaLesson_t1w1_explainer'),
      metric: localStorage.getItem('thinkaMetric_t1w1_explainer'),
      wipe: !!document.getElementById('xpWipe'),
      celebrate: !!document.getElementById('xpCelebrate')
    };
  })()`);
  assert.strictEqual(done.flag, '1');
  assert.ok(JSON.parse(done.metric).stars >= 1);
  assert.strictEqual(done.wipe, true);
  assert.strictEqual(done.celebrate, false);
}

async function main() {
  const port = await freePort();
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: path.join(ROOT, 'appengine'),
    stdio: 'ignore',
  });
  let chrome = null;
  try {
    await waitUp(port);
    const origin = 'http://127.0.0.1:' + port;
    chrome = await cdp.launchChrome(1366, 900);
    const browser = chrome.cdp;
    browser._origin = origin;
    await cdp.go(browser, origin + '/index.html');
    await cdp.waitFor(browser, `document.getElementById('thinkaPlayNow')`);
    const hub = await cdp.evaluate(browser, `document.getElementById('thinkaPlayNow').textContent`);
    assert.match(hub, /Start|Keep going/);
    await cdp.go(browser, origin + '/lessons.html');
    await cdp.waitFor(browser, `document.body.innerText.indexOf('Knowing Your Computer')!==-1`);
    // This test plays every week, so the Teacher has opened them all on
    // this laptop (common/lesson_gate.js; test_lesson_gating.js covers the gate).
    await cdp.evaluate(browser, `localStorage.setItem('thinkaOpenWeeks', '[1,2,3,4,5,6,7,8]');1`);
    await playComputer(browser, 'foundation');
    // Week 1 opens on Knowing Your Computer for every grade, then the bench.
    await cdp.go(browser, origin + '/lesson-play.html?week=1&grade=5&fast=1&stay=1');
    await cdp.evaluate(browser, `localStorage.removeItem('thinkaLesson_t1w1_explainer'); localStorage.removeItem('thinkaLesson_t1w1_exercise');`);
    await cdp.go(browser, origin + '/lesson-play.html?week=1&grade=5&fast=1&stay=1');
    await basics.pass(cdp, browser);
    await cdp.waitFor(browser, `document.querySelector('.bn-app') && document.querySelector('[data-screw]')`);
    await cdp.go(browser, origin + '/lesson-play.html?week=1&grade=8&fast=1&stay=1&part=exercise');
    await cdp.waitFor(browser, `document.querySelector('.bn-app') && document.body.innerText.indexOf('Fix-it Bench')!==-1`);
    const g8 = await cdp.evaluate(browser, `document.body.innerText`);
    assert.match(g8, /CAT Desk|Studio Crew|Fix-it Bench/);
    // Grades 1–3 hunt: Phaser 3 stage, then the same finishExercise hook.
    await cdp.go(browser, origin + '/lesson-play.html?week=1&band=foundation&fast=1&part=exercise');
    const round1 = await hunt.waitRound(browser, 1);
    assert.deepStrictEqual([round1.mode, round1.answer], ['which', 'camera']);
    assert.strictEqual(await cdp.evaluate(browser, `!!document.querySelector('#xpRoot > .tk-phaser-stage canvas')`), true,
        'foundation Week 1 mounts the Phaser stage');
    await hunt.playHunt(browser);
    const finished = await cdp.evaluate(browser, `JSON.parse(localStorage.getItem('thinkaMetric_t1w1_exercise') || '{}')`);
    assert.ok(finished.completedAt > 0, 'finishExercise ran after round 10');
    // Without Phaser the SVG hunt still plays.
    await cdp.evaluate(browser, `localStorage.removeItem('thinkaLesson_t1w1_exercise');1`);
    await cdp.go(browser, origin + '/lesson-play.html?week=1&band=foundation&fast=1&part=exercise&phaser=0');
    await cdp.waitFor(browser, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='hunt1' && document.querySelector('.ws-laptop')`);
    await tap(browser, '.ws-hot[data-part="screen"]');
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    await cdp.go(browser, origin + '/lesson-play.html?week=3&band=foundation&fast=1&stay=1');
    await cdp.waitFor(browser, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='mirror'`);
    await cdp.go(browser, origin + '/lesson-play.html?week=4&band=foundation&fast=1&stay=1');
    await cdp.waitFor(browser, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='shift'`);
    await cdp.go(browser, origin + '/lesson-play.html?week=5&band=foundation&fast=1&stay=1');
    await cdp.waitFor(browser, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='meet'`);
    await cdp.click(browser, '#xpWake');
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    await cdp.go(browser, origin + '/lesson-play.html?week=5&band=foundation&fast=1&stay=1&part=exercise');
    await cdp.waitFor(browser, `document.getElementById('xpRoot').getAttribute('data-scene')==='trail1'`);
    await tap(browser, '.wd-stone[data-n="1"]');
    await tap(browser, '.wd-stone[data-n="2"]');
    await tap(browser, '.wd-stone[data-n="3"]');
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    await cdp.go(browser, origin + '/lesson-play.html?week=6&band=foundation&fast=1&stay=1');
    await cdp.waitFor(browser, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='recipe'`);
    await tap(browser, '.wd-card[data-step="Dig"]');
    await tap(browser, '.wd-card[data-step="Seed"]');
    await tap(browser, '.wd-card[data-step="Cover"]');
    await tap(browser, '.wd-card[data-step="Water"]');
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    await cdp.go(browser, origin + '/lesson-play.html?week=6&band=foundation&fast=1&stay=1&part=exercise');
    await cdp.waitFor(browser, `document.getElementById('xpRoot').getAttribute('data-scene')==='garden1'`);
    await tap(browser, '.wd-cell[data-cell="A"]');
    await tap(browser, '.wd-cell[data-cell="B"]');
    await tap(browser, '.wd-cell[data-cell="C"]');
    await tap(browser, '#trRun');
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    await cdp.go(browser, origin + '/lesson-play.html?week=7&band=foundation&fast=1&stay=1');
    await cdp.waitFor(browser, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='waves'`);
    await tap(browser, '#trWave');
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    await cdp.go(browser, origin + '/lesson-play.html?week=8&band=foundation&fast=1&stay=1');
    await cdp.waitFor(browser, `document.getElementById('xpRoot').getAttribute('data-scene')==='spot'`);
    await tap(browser, '#trBug');
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    await cdp.go(browser, origin + '/lesson-play.html?week=8&band=foundation&fast=1&stay=1&part=exercise');
    await cdp.waitFor(browser, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='tower1'`);
    await tap(browser, '[data-tower="screen"]');
    await cdp.waitFor(browser, `!document.getElementById('xpNext').hidden`);
    console.log('lessons play passed');
  } finally {
    if (chrome) await chrome.close();
    server.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
