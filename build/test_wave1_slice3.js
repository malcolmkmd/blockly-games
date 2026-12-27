#!/usr/bin/env node
/**
 * Wave 1 Slice 3 browser verification:
 *   1. Term 1 Weeks 5 & 6 Phaser 3 (Gr 1, Gr 5, Gr 8) + v5-w56-phaser.png
 *   2. Term 1 Week 7 Phaser 3 (Gr 1, Gr 5, Gr 8) + v5-w7-phaser.png
 *   3. Term 1 Week 8 Phaser 3 Debug & Launch (Gr 1, Gr 5, Gr 8) + v5-w8-phaser.png
 *
 * Verifies Canvas 2D renderer, zero scrollbars at 1366x768, real gameplay
 * interactions, and zero console/page errors.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp');

const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const W = 1366;
const H = 768;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let file = path.join(APP, urlPath === '/' ? 'index.html' : urlPath.replace(/^\//, ''));
      if (!file.startsWith(APP) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {'Content-Type': MIME[ext] || 'application/octet-stream'});
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({server, base: 'http://127.0.0.1:' + server.address().port});
    });
  });
}

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  OK:', msg);
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, {recursive: true});
  const out = path.join(SHOTS, name);
  const {data} = await cdp.send('Page.captureScreenshot', {format: 'png'});
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
  console.log('  SHOT:', out);
}

async function checkNoScroll(cdp, label) {
  const scroll = await chrome.evaluate(cdp,
      '({sw: document.documentElement.scrollWidth, iw: window.innerWidth, ' +
      'sh: document.documentElement.scrollHeight, ih: window.innerHeight})');
  assert.ok(scroll.sw <= scroll.iw + 2,
      label + ' horizontal overflow: ' + scroll.sw + ' > ' + scroll.iw);
  assert.ok(scroll.sh <= scroll.ih + 2,
      label + ' vertical overflow: ' + scroll.sh + ' > ' + scroll.ih);
}

async function runWeeks56Phaser(cdp, base) {
  const cases = [
    {week: 5, grade: 1, url: '/lesson-play.html?week=5&grade=1&fast=1&stay=1', tier: 'junior', compact: true},
    {week: 5, grade: 1, url: '/lesson-play.html?week=5&grade=1&mode=phaser&fast=1&stay=1', tier: 'junior', compact: false},
    {week: 5, grade: 5, url: '/lesson-play.html?week=5&grade=5&mode=phaser&fast=1&stay=1', tier: 'middle', compact: false, shoot: true},
    {week: 6, grade: 8, url: '/lesson-play.html?week=6&grade=8&mode=phaser&fast=1&stay=1', tier: 'senior', compact: false},
  ];

  await chrome.go(cdp, base + '/lessons.html');
  for (const tc of cases) {
    // Weeks 2-8 open only once the Teacher opens them (common/lesson_gate.js).
    await chrome.evaluate(cdp, "try{localStorage.clear();localStorage.setItem('thinkaOpenWeeks','[1,2,3,4,5,6,7,8]');}catch(e){}");
    console.log('  -> testing', tc.url);
    await chrome.go(cdp, base + tc.url);
    await chrome.waitFor(cdp, 'window.ThinkaW56Phaser && ThinkaW56Phaser.current && ThinkaW56Phaser.current.debug().ready', 12000);
    await chrome.sleep(300);
    const dbg = await chrome.evaluate(cdp, 'ThinkaW56Phaser.current.debug()');
    assert.strictEqual(dbg.renderer, 'canvas', 'W' + tc.week + ' Gr ' + tc.grade + ' uses Canvas 2D');
    assert.strictEqual(dbg.tier, tc.tier, 'W' + tc.week + ' Gr ' + tc.grade + ' tier -> ' + tc.tier);
    assert.strictEqual(dbg.compact, tc.compact, 'W' + tc.week + ' Gr ' + tc.grade + ' compact mode');
    assert.ok(dbg.prompt && dbg.prompt.length > 5, 'W' + tc.week + ' Gr ' + tc.grade + ' shows concrete prompt');
    await checkNoScroll(cdp, 'W' + tc.week + ' Phaser Gr ' + tc.grade);

    if (!tc.compact) {
      // Queue first 2 steps so the screenshot shows active program + breadcrumbs
      if (tc.shoot) {
        await chrome.evaluate(cdp, 'ThinkaW56Phaser.current.addCmd(ThinkaW56Phaser.current.debug().solution[0]); ThinkaW56Phaser.current.addCmd(ThinkaW56Phaser.current.debug().solution[1]);');
        await chrome.sleep(200);
        await shot(cdp, 'v5-w56-phaser.png');
        await chrome.evaluate(cdp, 'ThinkaW56Phaser.current.clearCmds();');
      }
      // Run full solution and verify mission advances
      await chrome.evaluate(cdp, '(function(){ var sol = ThinkaW56Phaser.current.debug().solution; sol.forEach(function(d){ ThinkaW56Phaser.current.addCmd(d); }); ThinkaW56Phaser.current.runProgram(); })()');
      await chrome.waitFor(cdp, 'ThinkaW56Phaser.current.debug().missionIndex >= 1 || ThinkaW56Phaser.current.debug().completed', 8000);
    }
  }
  const errs = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
  assert.deepStrictEqual(errs, [], 'W5-6 Phaser zero console/page errors: ' + errs.join('; '));
  ok('Term 1 Weeks 5-6 Phaser 3: verified Gr 1, Gr 5, Gr 8 Canvas 2D + path execution + zero scroll + v5-w56-phaser.png');
}

async function runWeek7Phaser(cdp, base) {
  const cases = [
    {grade: 1, url: '/lesson-play.html?week=7&grade=1&mode=phaser&fast=1&stay=1', tier: 'junior'},
    {grade: 5, url: '/lesson-play.html?week=7&grade=5&mode=phaser&fast=1&stay=1', tier: 'middle', shoot: true},
    {grade: 8, url: '/lesson-play.html?week=7&grade=8&mode=phaser&fast=1&stay=1', tier: 'senior'},
  ];

  for (const tc of cases) {
    // Weeks 2-8 open only once the Teacher opens them (common/lesson_gate.js).
    await chrome.evaluate(cdp, "try{localStorage.clear();localStorage.setItem('thinkaOpenWeeks','[1,2,3,4,5,6,7,8]');}catch(e){}");
    console.log('  -> testing', tc.url);
    await chrome.go(cdp, base + tc.url);
    await chrome.waitFor(cdp, 'window.ThinkaW7Phaser && ThinkaW7Phaser.current && ThinkaW7Phaser.current.debug().ready', 12000);
    await chrome.sleep(300);
    const dbg = await chrome.evaluate(cdp, 'ThinkaW7Phaser.current.debug()');
    assert.strictEqual(dbg.renderer, 'canvas', 'W7 Gr ' + tc.grade + ' uses Canvas 2D');
    assert.strictEqual(dbg.tier, tc.tier, 'W7 Gr ' + tc.grade + ' tier -> ' + tc.tier);
    assert.ok(dbg.prompt && dbg.prompt.length > 5, 'W7 Gr ' + tc.grade + ' shows concrete prompt');
    await checkNoScroll(cdp, 'W7 Phaser Gr ' + tc.grade);

    await chrome.evaluate(cdp, 'ThinkaW7Phaser.current.selectRepeat(ThinkaW7Phaser.current.debug().targetRepeat);');
    if (tc.shoot) {
      await chrome.sleep(200);
      await shot(cdp, 'v5-w7-phaser.png');
    }
    await chrome.evaluate(cdp, 'ThinkaW7Phaser.current.runLoop();');
    await chrome.waitFor(cdp, 'ThinkaW7Phaser.current.debug().missionIndex >= 1 || ThinkaW7Phaser.current.debug().completed', 8000);
  }
  const errs = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
  assert.deepStrictEqual(errs, [], 'W7 Phaser zero console/page errors: ' + errs.join('; '));
  ok('Term 1 Week 7 Phaser 3: verified Gr 1, Gr 5, Gr 8 Canvas 2D + loop execution + zero scroll + v5-w7-phaser.png');
}

async function runWeek8Phaser(cdp, base) {
  const cases = [
    {grade: 1, url: '/lesson-play.html?week=8&grade=1&mode=phaser&fast=1&stay=1', tier: 'junior', kind: 'debug'},
    {grade: 5, url: '/lesson-play.html?week=8&grade=5&mode=phaser&fast=1&stay=1', tier: 'middle', kind: 'debug', shoot: true},
    {grade: 8, url: '/lesson-play.html?week=8&grade=8&mode=phaser&fast=1&stay=1', tier: 'senior', kind: 'debug'},
    {grade: 5, url: '/lesson-play.html?week=8&grade=5&part=exercise&mode=phaser&fast=1&stay=1', tier: 'middle', kind: 'launch'},
  ];

  for (const tc of cases) {
    // Weeks 2-8 open only once the Teacher opens them (common/lesson_gate.js).
    await chrome.evaluate(cdp, "try{localStorage.clear();localStorage.setItem('thinkaOpenWeeks','[1,2,3,4,5,6,7,8]');}catch(e){}");
    console.log('  -> testing', tc.url);
    await chrome.go(cdp, base + tc.url);
    await chrome.waitFor(cdp, 'window.ThinkaW8Phaser && ThinkaW8Phaser.current && ThinkaW8Phaser.current.debug().ready', 12000);
    await chrome.sleep(300);
    const dbg = await chrome.evaluate(cdp, 'ThinkaW8Phaser.current.debug()');
    assert.strictEqual(dbg.renderer, 'canvas', 'W8 Gr ' + tc.grade + ' uses Canvas 2D');
    assert.strictEqual(dbg.tier, tc.tier, 'W8 Gr ' + tc.grade + ' tier -> ' + tc.tier);
    assert.strictEqual(dbg.kind, tc.kind, 'W8 Gr ' + tc.grade + ' kind -> ' + tc.kind);
    await checkNoScroll(cdp, 'W8 Phaser Gr ' + tc.grade + ' ' + tc.kind);

    if (tc.shoot) {
      await shot(cdp, 'v5-w8-phaser.png');
    }

    if (tc.kind === 'debug') {
      await chrome.evaluate(cdp, 'ThinkaW8Phaser.current.tapRow(ThinkaW8Phaser.current.debug().bugRow);');
      await chrome.waitFor(cdp, 'ThinkaW8Phaser.current.debug().fixedCount >= 1', 6000);
    } else {
      await chrome.evaluate(cdp, 'ThinkaW8Phaser.current.triggerLaunch();');
      await chrome.waitFor(cdp, 'ThinkaW8Phaser.current.debug().completed === true', 6000);
    }
  }
  const errs = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
  assert.deepStrictEqual(errs, [], 'W8 Phaser zero console/page errors: ' + errs.join('; '));
  ok('Term 1 Week 8 Phaser 3: verified Gr 1, Gr 5, Gr 8 Debug + Signal Tower Launch + zero scroll + v5-w8-phaser.png');
}

(async () => {
  const {server, base} = await startStaticServer();
  const proc = await chrome.launchChrome(W, H);
  const cdp = proc.cdp;
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: 'window.__thinkaErrors=[];window.addEventListener("error",function(e){window.__thinkaErrors.push(e.message||String(e));});window.addEventListener("unhandledrejection",function(e){window.__thinkaErrors.push(String(e.reason||e));});'
    });

    await runWeeks56Phaser(cdp, base);
    await runWeek7Phaser(cdp, base);
    await runWeek8Phaser(cdp, base);

    console.log('\n' + passed + ' Wave 1 Slice 3 checks passed.');
  } finally {
    if (proc.close) proc.close();
    else if (proc.kill) proc.kill();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
