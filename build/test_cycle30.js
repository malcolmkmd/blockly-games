#!/usr/bin/env node
/**
 * Cycle 30: Rhythm Runner 3D beat platformer.
 * The program is the beat chart: sequences, loops, conditions, song sync.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle30.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp');

const REPO = path.join(__dirname, '..');
const ROOT = path.join(REPO, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const W = 1366;
const H = 768;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.json': 'application/json', '.txt': 'text/plain', '.woff2': 'font/woff2',
};

const M = require(path.join(ROOT, 'rhythmrunner-phaser.js'));

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}

function startStatic() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : decodeURIComponent(clean.replace(/^\/+/, ''));
      const full = path.join(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404); res.end('no'); return;
      }
      res.writeHead(200, {'Content-Type': MIME[path.extname(full)] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, {recursive: true});
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

function nodeChecks() {
  assert.strictEqual(M.LEVELS.length, 12, '12 courses keep saved progress mapped');
  M.LEVELS.forEach((lv, i) => {
    assert.strictEqual(lv.id, i + 1, 'level ids stay 1..12');
    const res = M.simulateCourse(lv, lv.solution);
    assert.ok(res.pass, 'L' + lv.id + ' solution passes: ' + res.reason);
    assert.ok(res.blocks <= lv.par, 'L' + lv.id + ' solution meets the fewest-blocks target');
  });
  ok('12 courses stay solvable, ids 1–12, solutions meet the star target');

  const jump = M.simulateCourse(M.LEVELS[0], [{type: 'jump'}, {type: 'jump'}, {type: 'jump'}]);
  assert.ok(jump.pass, 'three Jump blocks clear Level 1');
  const miss = M.simulateCourse(M.LEVELS[0], [{type: 'duck'}, {type: 'duck'}, {type: 'duck'}]);
  assert.ok(!miss.pass && miss.bumps > 0, 'the wrong beat move bumps');
  ok('sequence blocks drive each beat; a wrong move bumps gently');

  const loop = M.expandProgram([{type: 'repeat', count: 4, action: 'jump'}]);
  assert.strictEqual(loop.steps.length, 4, 'Repeat 4 times Jump expands to 4 beats');
  const pair = M.expandProgram([{type: 'repeat', count: 3, action: 'jump', action2: 'duck'}]);
  assert.deepStrictEqual(pair.steps.map((s) => s.type), ['jump', 'duck', 'jump', 'duck', 'jump', 'duck']);
  ok('loops expand into repeated beat patterns');

  const look = M.simulateCourse(M.LEVELS[9], M.LEVELS[9].solution);
  assert.ok(look.pass, 'When blocks look ahead on Level 10');
  const empty = M.simulateCourse(M.LEVELS[0], []);
  assert.ok(!empty.pass, 'an empty program does not win');
  ok('conditions look at the current beat; empty programs wait for blocks');

  const html = fs.readFileSync(path.join(ROOT, 'rhythmrunner.html'), 'utf8');
  assert.ok(/three\.min\.js/.test(html), 'page loads vendored three.js');
  assert.ok(/id="rrMuteBtn"/.test(html), 'sound toggle is on the page');
  assert.ok(/rhythmrunner-phaser\.js/.test(html), 'game script stays on the tested path');
  const plan = fs.readFileSync(path.join(REPO, 'docs/plans/rhythm-runner-overhaul.md'), 'utf8');
  assert.ok(/beat chart/.test(plan) && /phase:/.test(plan), 'design plan records the mechanic and phase');
  ok('page loads three.js, has a sound toggle, and the design plan is in docs/plans');
}

async function browserChecks() {
  const server = await startStatic();
  const base = 'http://127.0.0.1:' + server.address().port;
  let browser = null;
  try {
    browser = await chrome.launchChrome(W, H, ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']);
    const cdp = browser.cdp;
    await chrome.go(cdp, base + '/rhythmrunner.html');
    await chrome.waitFor(cdp, '!!window.ThinkaRhythmRunner', 15000);
    await chrome.sleep(900);
    const start = await chrome.evaluate(cdp, `({
      canvas: !!document.querySelector('#rrStage canvas'),
      mute: document.getElementById('rrMuteBtn') && document.getElementById('rrMuteBtn').textContent,
      levels: document.querySelectorAll('#rrLevels button').length,
      jump: !!document.querySelector('#rrPalette [data-add="jump"]:not([hidden])'),
      view: ThinkaRhythmRunner.getState().view,
      scroll: document.scrollingElement.scrollHeight - innerHeight
    })`);
    assert.ok(start.canvas, 'stage has a canvas');
    assert.strictEqual(start.levels, 12, '12 course buttons');
    assert.ok(start.jump, 'Level 1 shows Jump');
    assert.ok(start.scroll <= 1, 'no page scroll at 1366x768');
    assert.ok(/Sound/.test(start.mute), 'mute button is labelled');
    await shot(cdp, 'cycle30-tutorial.png');
    ok('Level 1 opens with a canvas, Jump, mute, 12 courses, view=' + start.view);

    await chrome.evaluate(cdp, 'ThinkaRhythmRunner.loadSolution(); ThinkaRhythmRunner.runProgram();');
    await chrome.sleep(700);
    await shot(cdp, 'cycle30-midplay.png');
    await chrome.waitFor(cdp, 'document.getElementById("rrFeedback").className.indexOf("pass")>=0', 8000);
    await chrome.waitFor(cdp, '!!document.querySelector(".tt-win")', 10000);
    await chrome.sleep(300);
    await shot(cdp, 'cycle30-win.png');
    const saved = await chrome.evaluate(cdp, 'localStorage.getItem("rhythmrunner1")');
    assert.ok(saved === '1' || saved === '2', 'Level 1 progress still saves on rhythmrunner1');
    ok('Level 1 solution runs to a win and keeps rhythmrunner1 progress');

    await chrome.evaluate(cdp, 'ThinkaRhythmRunner.selectLevel(3)');
    await chrome.sleep(400);
    await shot(cdp, 'cycle30-grade13-level4.png');
    await chrome.evaluate(cdp, 'ThinkaRhythmRunner.selectLevel(11); ThinkaRhythmRunner.loadSolution();');
    await chrome.sleep(400);
    await shot(cdp, 'cycle30-grade79-level12.png');
    ok('Grades 1–3 and 7–9 courses both open');

    await chrome.click(cdp, '#rrMuteBtn');
    const muted = await chrome.evaluate(cdp, 'document.getElementById("rrMuteBtn").textContent');
    assert.ok(/off/i.test(muted), 'mute toggles to Sound off');
    ok('sound toggle switches to Sound off');

    await chrome.go(cdp, base + '/rhythmrunner.html?gl=0');
    await chrome.waitFor(cdp, '!!window.ThinkaRhythmRunner', 15000);
    await chrome.sleep(700);
    const flat = await chrome.evaluate(cdp, `({
      view: ThinkaRhythmRunner.getState().view,
      canvas: !!document.querySelector('#rrStage canvas'),
      note: !document.getElementById('rrFlatNote').hidden
    })`);
    assert.strictEqual(flat.view, 'flat', 'gl=0 uses the simple view');
    assert.ok(flat.canvas && flat.note, 'fallback canvas and note show');
    await shot(cdp, 'cycle30-fallback.png');
    await chrome.evaluate(cdp, 'ThinkaRhythmRunner.loadSolution(); ThinkaRhythmRunner.runProgram();');
    await chrome.waitFor(cdp, 'document.getElementById("rrFeedback").className.indexOf("pass")>=0', 8000);
    ok('no-WebGL fallback still plays and wins Level 1');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

(async () => {
  console.log('Cycle 30: Rhythm Runner 3D beat platformer');
  nodeChecks();
  await browserChecks();
  console.log('Cycle 30 passed (' + passed + ' checks)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
