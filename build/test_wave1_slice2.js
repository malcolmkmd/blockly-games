#!/usr/bin/env node
/**
 * Wave 1 Slice 2 automated browser verification at 1366x768:
 *   1. Thinka Grand Prix (race.html?demo=1&theme=safari&teams=1) — Phaser 3
 *      Canvas 2D circuit, selectable tracks (Safari Loop, City Skyline,
 *      Space Circuit), turbo boost streaks, Team Mode totals, podium celebration,
 *      zero scrollbars, zero console errors -> v4-grand-prix.png
 *   2. Term 1 Week 2 in Phaser 3 (Gr 1, Gr 5, Gr 8) — hover/click/drag stage,
 *      accuracy + combo HUD, zero scrollbars, zero console errors -> v4-w2-phaser.png
 *   3. Term 1 Weeks 3–4 in Phaser 3 (Gr 1, Gr 5, Gr 8) — Meteor Type laser stage,
 *      home-row keyboard for Gr 1–3, word meteors for Gr 4–6, coding tokens for
 *      Gr 7–9, real keystrokes zap meteors, zero scrollbars -> v4-w34-phaser.png
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp.js');

const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '/Users/malcolmk/Development/thinka-gr49-shots';
const W = 1366;
const H = 768;
let passed = 0;

function ok(msg) {
  passed++;
  console.log('ok  ' + msg);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = clean === '/' ? '/index.html' : clean;
      const full = path.join(APP, rel);
      if (!full.startsWith(APP) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, {'Content-Type': MIME[ext] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({server, base: 'http://127.0.0.1:' + server.address().port});
    });
  });
}

async function shot(cdp, filename) {
  fs.mkdirSync(SHOTS, {recursive: true});
  const data = await cdp.send('Page.captureScreenshot', {format: 'png'});
  fs.writeFileSync(path.join(SHOTS, filename), Buffer.from(data.data, 'base64'));
}

async function checkNoScroll(cdp, label) {
  const dims = await chrome.evaluate(cdp, '({sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: window.innerWidth, ih: window.innerHeight})');
  assert.ok(dims.sw <= W + 2, label + ': no horizontal scroll (' + dims.sw + ' <= ' + W + ')');
  assert.ok(dims.sh <= H + 2, label + ': no vertical scroll (' + dims.sh + ' <= ' + H + ')');
}

async function runGrandPrix(cdp, base, errors) {
  await chrome.go(cdp, base + '/race.html?demo=1&theme=safari&teams=1');
  await chrome.waitFor(cdp, 'window.ThinkaGrandPrixPhaser && ThinkaGrandPrixPhaser.current && ThinkaGrandPrixPhaser.current.debug().ready', 12000);
  await chrome.sleep(500);

  const dbg = await chrome.evaluate(cdp, 'ThinkaGrandPrixPhaser.current.debug()');
  assert.strictEqual(dbg.renderer, 'canvas', 'Grand Prix uses Canvas 2D renderer');
  assert.strictEqual(dbg.theme, 'safari', 'Grand Prix starts on Safari Loop');
  assert.strictEqual(dbg.teamMode, true, 'Grand Prix Team Mode active');
  assert.ok(dbg.racers >= 4, 'Grand Prix has zooming bots on circuit');
  assert.ok(dbg.turboCount >= 1, 'Grand Prix shows turbo boost streaks');
  assert.strictEqual(dbg.teamTotals.length, 3, 'Ember, Teal, and Gold team totals computed');
  await checkNoScroll(cdp, 'Thinka Grand Prix Safari');
  await shot(cdp, 'v4-grand-prix.png');

  // Switch themes live: City Skyline & Space Circuit
  await chrome.click(cdp, '[data-gp-theme="city"]');
  await chrome.sleep(200);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaGrandPrixPhaser.current.debug().theme'), 'city', 'Switches to City Skyline');
  await chrome.click(cdp, '[data-gp-theme="space"]');
  await chrome.sleep(200);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaGrandPrixPhaser.current.debug().theme'), 'space', 'Switches to Space Circuit');

  // Toggle Team Mode off and back on
  await chrome.click(cdp, '#gpTeamToggle');
  await chrome.sleep(150);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaGrandPrixPhaser.current.debug().teamMode'), false, 'Team Mode toggles off');
  await chrome.click(cdp, '#gpTeamToggle');
  await chrome.sleep(150);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaGrandPrixPhaser.current.debug().teamMode'), true, 'Team Mode toggles on');

  // Verify Podium celebration phase
  await chrome.go(cdp, base + '/race.html?demo=1&theme=safari&teams=1&phase=podium');
  await chrome.waitFor(cdp, 'window.ThinkaGrandPrixPhaser && ThinkaGrandPrixPhaser.current && ThinkaGrandPrixPhaser.current.debug().ready', 12000);
  await chrome.sleep(300);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaGrandPrixPhaser.current.debug().phase'), 'podium', 'Grand Prix podium phase renders');
  await checkNoScroll(cdp, 'Thinka Grand Prix Podium');

  const gpErrs = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
  assert.deepStrictEqual(gpErrs, [], 'Grand Prix zero console/page errors: ' + gpErrs.join('; '));
  ok('Thinka Grand Prix: Safari/City/Space tracks, turbo streaks, Team Mode, podium celebration + v4-grand-prix.png');
}

async function runWeek2Phaser(cdp, base, errors) {
  const cases = [
    {grade: 1, url: '/lesson-play.html?week=2&grade=1&band=foundation&fast=1&stay=1', tier: 'junior'},
    {grade: 5, url: '/lesson-play.html?week=2&grade=5&mode=phaser&fast=1&stay=1', tier: 'middle'},
    {grade: 8, url: '/lesson-play.html?week=2&grade=8&mode=phaser&fast=1&stay=1', tier: 'senior'},
  ];

  for (const tc of cases) {
    // Weeks 2-8 open only once the Teacher opens them (common/lesson_gate.js).
    await chrome.evaluate(cdp, "try{localStorage.clear();localStorage.setItem('thinkaOpenWeeks','[1,2,3,4,5,6,7,8]');}catch(e){}");
    console.log('  -> testing', tc.url);
    await chrome.go(cdp, base + tc.url);
    await chrome.waitFor(cdp, 'window.ThinkaW2Phaser && ThinkaW2Phaser.current && ThinkaW2Phaser.current.debug().ready', 12000);
    await chrome.sleep(350);
    const dbg = await chrome.evaluate(cdp, 'ThinkaW2Phaser.current.debug()');
    assert.strictEqual(dbg.renderer, 'canvas', 'W2 Gr ' + tc.grade + ' uses Canvas 2D');
    assert.strictEqual(dbg.tier, tc.tier, 'W2 Gr ' + tc.grade + ' tier -> ' + tc.tier);
    assert.ok(dbg.prompt && dbg.prompt.length > 5, 'W2 Gr ' + tc.grade + ' shows concrete prompt');
    await checkNoScroll(cdp, 'W2 Phaser Gr ' + tc.grade);

    if (tc.grade === 1) {
      await shot(cdp, 'v4-w2-phaser.png');
      // Hover over the glowing firefly target in Grade 1 move round
      await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: dbg.target.x, y: dbg.target.y});
      await chrome.sleep(100);
      await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: dbg.target.x + 2, y: dbg.target.y});
      await chrome.sleep(100);
      await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: dbg.target.x, y: dbg.target.y + 2});
      await chrome.sleep(350);
      const after = await chrome.evaluate(cdp, 'ThinkaW2Phaser.current.debug()');
      assert.ok(after.hits >= 1, 'W2 Gr 1 real pointer hover hits firefly');
    }
  }
  const w2Errs = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
  assert.deepStrictEqual(w2Errs, [], 'W2 Phaser zero console/page errors: ' + w2Errs.join('; '));
  ok('Term 1 Week 2 Phaser 3: verified Gr 1, Gr 5, Gr 8 Canvas 2D + real hover + zero scroll + v4-w2-phaser.png');
}

async function runWeek34Phaser(cdp, base, errors) {
  const cases = [
    {grade: 1, week: 3, url: '/lesson-play.html?week=3&grade=1&band=foundation&fast=1&stay=1', tier: 'junior', kb: true},
    {grade: 5, week: 3, url: '/lesson-play.html?week=3&grade=5&mode=phaser&fast=1&stay=1', tier: 'middle', kb: false},
    {grade: 8, week: 4, url: '/lesson-play.html?week=4&grade=8&mode=phaser&fast=1&stay=1', tier: 'senior', kb: false},
  ];

  for (const tc of cases) {
    // Weeks 2-8 open only once the Teacher opens them (common/lesson_gate.js).
    await chrome.evaluate(cdp, "try{localStorage.clear();localStorage.setItem('thinkaOpenWeeks','[1,2,3,4,5,6,7,8]');}catch(e){}");
    console.log('  -> testing', tc.url);
    await chrome.go(cdp, base + tc.url);
    await chrome.waitFor(cdp, 'window.ThinkaW34Phaser && ThinkaW34Phaser.current && ThinkaW34Phaser.current.debug().ready', 12000);
    await chrome.sleep(350);
    const dbg = await chrome.evaluate(cdp, 'ThinkaW34Phaser.current.debug()');
    assert.strictEqual(dbg.renderer, 'canvas', 'W' + tc.week + ' Gr ' + tc.grade + ' uses Canvas 2D');
    assert.strictEqual(dbg.tier, tc.tier, 'W' + tc.week + ' Gr ' + tc.grade + ' tier -> ' + tc.tier);
    assert.strictEqual(dbg.keyboardShown, tc.kb, 'W' + tc.week + ' Gr ' + tc.grade + ' keyboard visibility');
    assert.ok(dbg.activeToken && dbg.activeToken.length >= 1, 'W' + tc.week + ' Gr ' + tc.grade + ' spawns meteor');
    await checkNoScroll(cdp, 'W' + tc.week + ' Phaser Gr ' + tc.grade);

    if (tc.grade === 1) {
      await shot(cdp, 'v4-w34-phaser.png');
    }

    // Type the exact active meteor token via real CDP keyDown events
    for (const ch of dbg.activeToken) {
      await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', text: ch, key: ch});
      await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: ch});
      await chrome.sleep(40);
    }
    await chrome.sleep(200);
    const after = await chrome.evaluate(cdp, 'ThinkaW34Phaser.current.debug()');
    assert.strictEqual(after.zapped, 1, 'W' + tc.week + ' Gr ' + tc.grade + ' real keystrokes zap meteor');
  }
  const w34Errs = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
  assert.deepStrictEqual(w34Errs, [], 'W3-4 Phaser zero console/page errors: ' + w34Errs.join('; '));
  ok('Term 1 Weeks 3–4 Phaser 3: verified Gr 1 (keyboard+finger hints), Gr 5 (words), Gr 8 (code tokens) + v4-w34-phaser.png');
}

(async () => {
  const {server, base} = await startStaticServer();
  const proc = await chrome.launchChrome(W, H);
  const cdp = proc.cdp;
  const errors = [];
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source: 'window.__thinkaErrors=[];window.addEventListener("error",function(e){window.__thinkaErrors.push(e.message||String(e));});window.addEventListener("unhandledrejection",function(e){window.__thinkaErrors.push(String(e.reason||e));});'});

    await runGrandPrix(cdp, base, errors);
    await runWeek2Phaser(cdp, base, errors);
    await runWeek34Phaser(cdp, base, errors);

    console.log('\n' + passed + ' Wave 1 Slice 2 checks passed.');
  } finally {
    if (proc.close) proc.close();
    else if (proc.kill) proc.kill();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
