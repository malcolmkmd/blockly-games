#!/usr/bin/env node
/**
 * Cycle 27: Traffic Boss and Pixel Pet polish.
 *
 * Traffic Boss: colour-named roads, illustrated cars and lights, and cars
 * that actually drive during a run. Pixel Pet: Tummy meter (fuller is
 * better), icon meters, and a room that fills the stage.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle27.js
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
  const Traffic = require('../appengine/trafficboss-phaser.js');
  const Pet = require('../appengine/pixelpet-phaser.js');
  const tb = Traffic.verifyAllLevels();
  const pp = Pet.verifyAllLevels();
  assert.strictEqual(tb.length, 12, 'Traffic Boss has 12 levels');
  assert.strictEqual(pp.length, 12, 'Pixel Pet has 12 levels');
  tb.forEach((r) => assert.ok(r.pass, 'Traffic Boss L' + r.id + ' solution still passes: ' + (r.reason || '')));
  pp.forEach((r) => assert.ok(r.pass, 'Pixel Pet L' + r.id + ' solution still passes'));
  ok('both games: every level solution still passes');

  const tbSrc = fs.readFileSync(path.join(ROOT, 'trafficboss-phaser.js'), 'utf8') +
    fs.readFileSync(path.join(ROOT, 'trafficboss.html'), 'utf8');
  assert.ok(!/Up-Down|Left-Right|UP-DOWN|LEFT-RIGHT/.test(tbSrc), 'Traffic Boss drops Up-Down / Left-Right labels');
  assert.ok(/Orange road/.test(tbSrc) && /Blue road/.test(tbSrc), 'Traffic Boss names roads by colour');
  assert.ok(/Wait seconds/.test(tbSrc), 'Traffic Boss wait chip keeps its full words');
  assert.ok(/startPlayback/.test(tbSrc) && /carPoses/.test(tbSrc), 'Traffic Boss plays cars along the recorded ticks');
  ok('Traffic Boss copy and playback hooks');

  const ppSrc = fs.readFileSync(path.join(ROOT, 'pixelpet-phaser.js'), 'utf8') +
    fs.readFileSync(path.join(ROOT, 'pixelpet.html'), 'utf8');
  assert.ok(/Tummy/.test(ppSrc), 'Pixel Pet shows a Tummy meter');
  assert.ok(!/low = full tummy/.test(ppSrc), 'Pixel Pet no longer says low hunger means a full tummy');
  assert.ok(!/#241C35;\s*border-radius: 16px/.test(fs.readFileSync(path.join(ROOT, 'pixelpet.html'), 'utf8')) ||
    /pp-stage-wrap \{\s*position: relative; background: #FBF6EC/.test(fs.readFileSync(path.join(ROOT, 'pixelpet.html'), 'utf8')),
    'Pixel Pet stage is no longer a dark band');
  const l1 = Pet.simulateLevel(Pet.LEVELS[0], Pet.LEVELS[0].solution);
  assert.ok(l1.pass && l1.finalStats.hunger <= 45, 'feeding still lowers hunger');
  assert.ok(Pet.LEVELS[0].mission[1].indexOf('Feed') === 0, 'Level 1 mission still starts with Feed');
  ok('Pixel Pet Tummy copy and Level 1 feed rule');
}

async function browserChecks() {
  const server = await startStatic();
  const base = 'http://127.0.0.1:' + server.address().port;
  const launched = await chrome.launchChrome(W, H);
  const cdp = launched.cdp;
  try {
    await chrome.setViewport(cdp, W, H);

    await chrome.go(cdp, base + '/trafficboss.html?autoadvance=0');
    await chrome.waitFor(cdp, 'document.querySelector("#tbStage canvas") && window.ThinkaTrafficBoss', 15000);
    await chrome.sleep(500);
    const tbUi = await chrome.evaluate(cdp, `(() => {
      const wait = document.querySelector('#tbPalette [data-add="wait"]');
      const orange = document.querySelector('#tbPalette [data-add="set_ns"]');
      const steps = [...document.querySelectorAll('.tt-step-label')].filter((e) => e.offsetParent !== null);
      return {
        wait: wait ? wait.textContent.replace(/\\s+/g, ' ').trim() : '',
        waitClip: wait ? wait.scrollWidth > wait.clientWidth + 1 : true,
        orange: orange ? orange.textContent.replace(/\\s+/g, ' ').trim() : '',
        steps: steps.length,
        body: document.body.innerText
      };
    })()`);
    assert.ok(/Wait seconds/.test(tbUi.wait), 'wait chip reads Wait seconds: ' + tbUi.wait);
    assert.ok(!tbUi.waitClip, 'wait chip is not clipped');
    assert.ok(/Orange road light/.test(tbUi.orange), 'orange road chip: ' + tbUi.orange);
    assert.strictEqual(tbUi.steps, 0, 'Traffic Boss panel hides stacked step labels');
    assert.ok(!/Up-Down|Left-Right/.test(tbUi.body), 'Traffic Boss page text has no Up-Down / Left-Right');
    await shot(cdp, 'cycle27_after_traffic_l1.png');

    await chrome.evaluate(cdp, 'ThinkaTrafficBoss.loadSolution(); ThinkaTrafficBoss.runProgram(); 1');
    await chrome.sleep(900);
    const poseA = await chrome.evaluate(cdp, 'ThinkaTrafficBoss.carPoses()');
    await chrome.sleep(500);
    const poseB = await chrome.evaluate(cdp, 'ThinkaTrafficBoss.carPoses()');
    const moved = (poseA || []).some((a) => {
      const b = (poseB || []).find((p) => p.id === a.id);
      return b && (Math.abs(b.x - a.x) > 4 || Math.abs(b.y - a.y) > 4);
    }) || ((poseA || []).length !== (poseB || []).length);
    assert.ok((poseA || []).length > 0, 'cars are drawn during the run');
    assert.ok(moved, 'cars move during the run: ' + JSON.stringify({poseA, poseB}));
    await shot(cdp, 'cycle27_after_traffic_run.png');
    await chrome.waitFor(cdp, 'ThinkaTrafficBoss.playbackDone()', 8000);
    await shot(cdp, 'cycle27_after_traffic_win.png');
    const passCls = await chrome.evaluate(cdp, 'document.getElementById("tbFeedback").className');
    assert.ok(/pass/.test(passCls), 'Traffic Boss Level 1 solution still wins');
    ok('Traffic Boss: full wait label, colour roads, cars drive, Level 1 still wins');

    await chrome.evaluate(cdp, 'ThinkaTrafficBoss.selectLevel(2); 1');
    await chrome.sleep(400);
    await shot(cdp, 'cycle27_after_traffic_l3.png');

    await chrome.go(cdp, base + '/pixelpet.html?autoadvance=0');
    await chrome.waitFor(cdp, 'document.querySelector("#ppStage canvas") && window.ThinkaPixelPet', 15000);
    await chrome.sleep(500);
    const ppUi = await chrome.evaluate(cdp, `(() => {
      const run = document.getElementById('ppRunBtn');
      const stage = document.querySelector('.pp-stage-wrap');
      const steps = [...document.querySelectorAll('.tt-step-label')].filter((e) => e.offsetParent !== null);
      return {
        run: run.textContent.trim(),
        runClip: run.scrollWidth > run.clientWidth + 1,
        stageBg: getComputedStyle(stage).backgroundColor,
        steps: steps.length,
        meters: ThinkaPixelPet.meterFill(),
        body: document.body.innerText
      };
    })()`);
    assert.ok(/Run Rules/.test(ppUi.run), 'Run Rules label');
    assert.ok(!ppUi.runClip, 'Run Rules is not clipped');
    assert.strictEqual(ppUi.steps, 0, 'Pixel Pet panel hides stacked step labels');
    assert.ok(!/HUNGER|low = full/.test(ppUi.body), 'Pixel Pet page has no backwards hunger label');
    assert.ok(ppUi.meters.hunger < 40, 'Level 1 tummy starts low: ' + JSON.stringify(ppUi.meters));
    await shot(cdp, 'cycle27_after_pixel_l1.png');

    await chrome.evaluate(cdp, 'ThinkaPixelPet.loadSolution(); ThinkaPixelPet.runProgram(); 1');
    await chrome.sleep(1700);
    const after = await chrome.evaluate(cdp, 'ThinkaPixelPet.meterFill()');
    assert.ok(after.hunger > ppUi.meters.hunger + 10, 'feeding fills the Tummy meter: ' + JSON.stringify({before: ppUi.meters, after}));
    await shot(cdp, 'cycle27_after_pixel_win.png');
    const ppPass = await chrome.evaluate(cdp, 'document.getElementById("ppFeedback").className');
    assert.ok(/pass/.test(ppPass), 'Pixel Pet Level 1 solution still wins');

    await chrome.evaluate(cdp, 'ThinkaPixelPet.selectLevel(1); 1');
    await chrome.sleep(400);
    const l2 = await chrome.evaluate(cdp, 'ThinkaPixelPet.meterFill()');
    assert.ok(l2.hunger != null && l2.clean != null, 'Level 2 shows tummy and clean');
    await shot(cdp, 'cycle27_after_pixel_l2.png');

    await chrome.evaluate(cdp, 'ThinkaPixelPet.selectLevel(9); 1');
    await chrome.sleep(400);
    await shot(cdp, 'cycle27_after_pixel_l10.png');
    ok('Pixel Pet: Tummy fills after food, Run Rules fits, Level 1 still wins');
  } finally {
    await launched.close();
    server.close();
  }
}

(async () => {
  console.log('Cycle 27 tests');
  nodeChecks();
  if (process.env.SKIP_BROWSER) {
    console.log(passed + ' checks (browser skipped)');
    return;
  }
  await browserChecks();
  console.log(passed + ' checks passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
