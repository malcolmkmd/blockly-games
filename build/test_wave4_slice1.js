#!/usr/bin/env node
/**
 * Wave 4 Slice 1 browser verification:
 *   1. Pixel Pet Lab (pixelpet.html + pixelpet-phaser.js) -> v10-pixel-pet.png
 *   2. Farm Bot (farmbot.html + farmbot-phaser.js) -> v10-farm-bot.png
 *   3. Rhythm Runner (rhythmrunner.html + rhythmrunner-phaser.js) -> v10-rhythm-runner.png
 *   4. Hub promotion (index.html -> pixelpet.html, farmbot.html, rhythmrunner.html)
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp');

const ROOT = path.join(__dirname, '..', 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const W = 1366;
const H = 768;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2'
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
      const full = path.join(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full);
      res.writeHead(200, {'Content-Type': MIME[ext] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({server, base: 'http://127.0.0.1:' + addr.port});
    });
  });
}

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}

async function shot(cdp, filename) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, {recursive: true});
  const out = path.join(SHOTS, filename);
  const res = await cdp.send('Page.captureScreenshot', {format: 'png'});
  fs.writeFileSync(out, Buffer.from(res.data, 'base64'));
}

async function checkNoScroll(cdp, label) {
  const m = await chrome.evaluate(cdp, '({sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight})');
  assert.ok(m.sw <= m.cw + 2, label + ' horizontal overflow: ' + m.sw + ' > ' + m.cw);
  assert.ok(m.sh <= m.ch + 2, label + ' vertical overflow: ' + m.sh + ' > ' + m.ch);
}

async function testPixelPet(cdp, base) {
  await chrome.go(cdp, base + '/pixelpet.html');
  await chrome.waitFor(cdp, '!!document.querySelector("#ppStage canvas") && !!window.ThinkaPixelPet', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'pixelpet.html');

  // Empty run triggers gentle jacaranda retry
  await chrome.evaluate(cdp, 'ThinkaPixelPet.runProgram();');
  const retryCls = await chrome.evaluate(cdp, 'document.getElementById("ppFeedback").className');
  assert.ok(retryCls.includes('retry'), 'Pixel Pet empty run should trigger gentle jacaranda retry');

  // L12 solution passes + persists parent report
  await chrome.evaluate(cdp, 'ThinkaPixelPet.selectLevel(11); ThinkaPixelPet.loadSolution(); ThinkaPixelPet.runProgram();');
  await chrome.sleep(350);
  const passCls = await chrome.evaluate(cdp, 'document.getElementById("ppFeedback").className');
  assert.ok(passCls.includes('pass'), 'Pixel Pet L12 solution should pass');

  // Free Pet Sandbox -> Save to My Pets & Save to Showcase (<= 16 KB)
  await chrome.evaluate(cdp, 'ThinkaPixelPet.toggleSandbox(true); ThinkaPixelPet.petNow(); ThinkaPixelPet.saveToMyPets(); ThinkaPixelPet.saveToShowcase();');
  await chrome.sleep(300);
  const ppSaved = await chrome.evaluate(cdp, '({pets: JSON.parse(localStorage.getItem("thinkaMyPets_v1") || "[]").length, sc: localStorage.getItem("thinkaShowcase_pixelpet") || "", scT1: localStorage.getItem("thinkaShowcase_t1") || "", rep: localStorage.getItem("thinkaReport_pixelpet") || ""})');
  assert.ok(ppSaved.pets >= 1, 'Pixel Pet should save thinkaMyPets_v1');
  assert.ok(ppSaved.sc.length > 40, 'Pixel Pet should save thinkaShowcase_pixelpet');
  assert.ok(Buffer.byteLength(ppSaved.scT1) <= 16 * 1024, 'thinkaShowcase_t1 must stay <= 16 KB');
  assert.ok(ppSaved.rep.includes('Pixel Pet Lab'), 'Pixel Pet parent report should be saved');

  // Screenshot on L12 with pet active & happy
  await chrome.evaluate(cdp, 'ThinkaPixelPet.selectLevel(11); ThinkaPixelPet.loadSolution(); ThinkaPixelPet.runProgram();');
  await chrome.sleep(300);
  await shot(cdp, 'v10-pixel-pet.png');
  ok('Pixel Pet Lab (12 levels, Free Pet Sandbox, My Pets + Showcase + Report, zero scroll)');
}

async function testFarmBot(cdp, base) {
  await chrome.go(cdp, base + '/farmbot.html');
  await chrome.waitFor(cdp, '!!document.querySelector("#fbStage canvas") && !!window.ThinkaFarmBot', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'farmbot.html');

  await chrome.evaluate(cdp, 'ThinkaFarmBot.runProgram();');
  const retryCls = await chrome.evaluate(cdp, 'document.getElementById("fbFeedback").className');
  assert.ok(retryCls.includes('retry'), 'Farm Bot empty run should trigger gentle jacaranda retry');

  await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(11); ThinkaFarmBot.loadSolution(); ThinkaFarmBot.runProgram();');
  await chrome.sleep(350);
  const passCls = await chrome.evaluate(cdp, 'document.getElementById("fbFeedback").className');
  assert.ok(passCls.includes('pass'), 'Farm Bot L12 Master Harvest solution should pass');

  const fbStore = await chrome.evaluate(cdp, '({lb: localStorage.getItem("thinkaLeaderboard_farmbot") || "", rep: localStorage.getItem("thinkaReport_farmbot") || ""})');
  assert.ok(fbStore.lb.includes('stars'), 'Farm Bot should persist per-grade leaderboard');
  assert.ok(fbStore.rep.includes('Farm Bot'), 'Farm Bot should persist parent report');

  await shot(cdp, 'v10-farm-bot.png');
  ok('Farm Bot (12 levels, Karoo solar grid, leaderboard + parent report, zero scroll)');
}

async function testRhythmRunner(cdp, base) {
  await chrome.go(cdp, base + '/rhythmrunner.html');
  await chrome.waitFor(cdp, '!!document.querySelector("#rrStage canvas") && !!window.ThinkaRhythmRunner', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'rhythmrunner.html');

  await chrome.evaluate(cdp, 'ThinkaRhythmRunner.runProgram();');
  const retryCls = await chrome.evaluate(cdp, 'document.getElementById("rrFeedback").className');
  assert.ok(retryCls.includes('retry'), 'Rhythm Runner empty run should trigger gentle jacaranda retry');

  await chrome.evaluate(cdp, 'ThinkaRhythmRunner.selectLevel(11); ThinkaRhythmRunner.loadSolution(); ThinkaRhythmRunner.runProgram();');
  await chrome.sleep(450);
  const passCls = await chrome.evaluate(cdp, 'document.getElementById("rrFeedback").className');
  assert.ok(passCls.includes('pass'), 'Rhythm Runner L12 Championship Sprint should pass');

  const rrStore = await chrome.evaluate(cdp, '({lb: localStorage.getItem("thinkaLeaderboard_rhythmrunner") || "", rep: localStorage.getItem("thinkaReport_rhythmrunner") || ""})');
  assert.ok(rrStore.lb.includes('stars'), 'Rhythm Runner should persist per-grade leaderboard');
  assert.ok(rrStore.rep.includes('Rhythm Runner'), 'Rhythm Runner should persist parent report');

  await shot(cdp, 'v10-rhythm-runner.png');
  await chrome.evaluate(cdp, 'ThinkaRhythmRunner.stopRun();');
  ok('Rhythm Runner (12 courses, sunset track, leaderboard + parent report, zero scroll)');
}

async function testHub(cdp, base) {
  // Game cards live on the Games page (games.html), not the home page.
  await chrome.go(cdp, base + '/games.html');
  await chrome.waitFor(cdp, '!!document.getElementById("card-pixelpet")', 10000);
  const hubCheck = await chrome.evaluate(cdp, '({pp: !!document.getElementById("card-pixelpet"), fb: !!document.getElementById("card-farmbot"), rr: !!document.getElementById("card-rhythmrunner")})');
  assert.ok(hubCheck.pp && hubCheck.fb && hubCheck.rr, 'Hub should show Pixel Pet Lab, Farm Bot, and Rhythm Runner cards');
  ok('Hub promotion (Pixel Pet Lab + Farm Bot + Rhythm Runner) verified');
}

async function main() {
  console.log('Wave 4 Slice 1 browser tests (Pixel Pet Lab + Farm Bot + Rhythm Runner):');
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

    await testPixelPet(cdp, base);
    const e1 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e1, [], 'Pixel Pet Lab errors: ' + e1.join('; '));

    await testFarmBot(cdp, base);
    const e2 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e2, [], 'Farm Bot errors: ' + e2.join('; '));

    await testRhythmRunner(cdp, base);
    const e3 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e3, [], 'Rhythm Runner errors: ' + e3.join('; '));

    await testHub(cdp, base);
    const e4 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e4, [], 'Hub errors: ' + e4.join('; '));

    console.log('PASS: Wave 4 Slice 1 (' + passed + ' checks, 0 errors)');
  } finally {
    if (proc.close) proc.close();
    else if (proc.kill) proc.kill();
    server.close();
  }
}

main().catch((err) => {
  console.error('FAIL:', err && err.stack ? err.stack : err);
  process.exit(1);
});
