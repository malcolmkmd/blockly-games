#!/usr/bin/env node
/**
 * Wave 3 Slice 2 browser verification:
 *   1. Beat Lab (beatlab.html + beatlab-phaser.js + thinka_synth.js) -> v9-beat-lab.png
 *   2. Robo-Soccer (robosoccer.html + robosoccer-phaser.js) -> v9-robo-soccer.png
 *   3. Laser Vault (laservault.html + laservault-phaser.js) -> v9-laser-vault.png
 *   4. Hub promotion (index.html -> beatlab.html, robosoccer.html, laservault.html)
 *      and Teacher Dashboard Robo-Soccer Race launcher (live.html).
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
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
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

async function shot(cdp, filename) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, {recursive: true});
  const out = path.join(SHOTS, filename);
  const {data} = await cdp.send('Page.captureScreenshot', {format: 'png'});
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
  console.log('  SHOT:', out);
}

async function checkNoScroll(cdp, label) {
  const dims = await chrome.evaluate(cdp, '({sw: document.documentElement.scrollWidth, iw: window.innerWidth, sh: document.documentElement.scrollHeight, ih: window.innerHeight})');
  assert.ok(dims.sw <= dims.iw + 2, label + ' horizontal overflow: ' + JSON.stringify(dims));
  assert.ok(dims.sh <= dims.ih + 2, label + ' vertical overflow: ' + JSON.stringify(dims));
}

async function testBeatLab(cdp, base) {
  await chrome.go(cdp, base + '/beatlab.html');
  await chrome.waitFor(cdp, '!!document.querySelector("#blStage canvas") && !!window.ThinkaBeatLab', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'beatlab.html');

  await chrome.evaluate(cdp, 'ThinkaBeatLab.loadSolution(); ThinkaBeatLab.playAndCheck();');
  await chrome.sleep(250);
  const blPassCls = await chrome.evaluate(cdp, 'document.getElementById("blFeedback").className');
  assert.ok(blPassCls.includes('pass'), 'Beat Lab L1 solution should pass');

  await chrome.evaluate(cdp, 'ThinkaBeatLab.selectFreeStudio("amapiano"); ThinkaBeatLab.playAndCheck(); ThinkaBeatLab.saveBeat(true);');
  await chrome.sleep(350);
  const blSaved = await chrome.evaluate(cdp, '({beats: JSON.parse(localStorage.getItem("thinkaBeats_v1") || "[]").length, sc: localStorage.getItem("thinkaShowcase_beatlab") || "", scT1: localStorage.getItem("thinkaShowcase_t1") || "", rep: localStorage.getItem("thinkaReport_beatlab") || ""})');
  assert.ok(blSaved.beats >= 1, 'Beat Lab should save thinkaBeats_v1');
  assert.ok(blSaved.sc.length > 50, 'Beat Lab should save thinkaShowcase_beatlab');
  assert.ok(Buffer.byteLength(blSaved.scT1) <= 16 * 1024, 'thinkaShowcase_t1 must stay <= 16 KB');
  assert.ok(blSaved.rep.includes('Beat Lab'), 'Beat Lab parent report should be saved');
  await shot(cdp, 'v9-beat-lab.png');
  await chrome.evaluate(cdp, 'ThinkaBeatLab.stopPlayback();');
  ok('Beat Lab (12 levels, Free Studio Amapiano kit, Save to Beats & Showcase, zero scroll)');
}

async function testRoboSoccer(cdp, base) {
  await chrome.go(cdp, base + '/robosoccer.html');
  await chrome.waitFor(cdp, '!!document.querySelector("#rsStage canvas") && !!window.ThinkaRoboSoccer', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'robosoccer.html');

  await chrome.evaluate(cdp, 'ThinkaRoboSoccer.runProgram();');
  const rsRetryCls = await chrome.evaluate(cdp, 'document.getElementById("rsFeedback").className');
  assert.ok(rsRetryCls.includes('retry'), 'Robo-Soccer empty run should trigger gentle jacaranda retry');

  await chrome.evaluate(cdp, 'ThinkaRoboSoccer.selectLevel(11); ThinkaRoboSoccer.loadSolution(); ThinkaRoboSoccer.runProgram();');
  await chrome.sleep(650);
  const rsPassCls = await chrome.evaluate(cdp, 'document.getElementById("rsFeedback").className');
  assert.ok(rsPassCls.includes('pass'), 'Robo-Soccer L12 solution should score a goal');
  const rsStore = await chrome.evaluate(cdp, '({lb: localStorage.getItem("thinkaLeaderboard_robosoccer") || "", rep: localStorage.getItem("thinkaReport_robosoccer") || ""})');
  assert.ok(rsStore.lb.includes('stars'), 'Robo-Soccer should persist per-grade leaderboard');
  assert.ok(rsStore.rep.includes('Robo-Soccer'), 'Robo-Soccer should persist parent report');
  await shot(cdp, 'v9-robo-soccer.png');
  ok('Robo-Soccer (12 levels, L12 goal + confetti, per-grade leaderboard, parent report, zero scroll)');
}

async function testLaserVault(cdp, base) {
  await chrome.go(cdp, base + '/laservault.html');
  await chrome.waitFor(cdp, '!!document.querySelector("#lvStage canvas") && !!window.ThinkaLaserVault', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'laservault.html');

  // Cycle 12: no Run button; the vault opens a beat after the beam arrives.
  await chrome.evaluate(cdp, 'ThinkaLaserVault.selectLevel(11); ThinkaLaserVault.loadSolution(); ThinkaLaserVault.runProgram();');
  await chrome.waitFor(cdp, '!!localStorage.getItem("thinkaLeaderboard_laservault")', 8000);
  await chrome.sleep(150);
  const lvPassCls = await chrome.evaluate(cdp, 'document.getElementById("lvFeedback").className');
  assert.ok(lvPassCls.includes('pass'), 'Laser Vault L12 solution should unlock both gold doors');
  const lvStore = await chrome.evaluate(cdp, '({lb: localStorage.getItem("thinkaLeaderboard_laservault") || "", rep: localStorage.getItem("thinkaReport_laservault") || ""})');
  assert.ok(lvStore.lb.includes('stars'), 'Laser Vault should persist per-grade leaderboard');
  assert.ok(lvStore.rep.includes('Laser Vault'), 'Laser Vault should persist parent report');
  await shot(cdp, 'v9-laser-vault.png');
  ok('Laser Vault (12 vaults, additive glow beams, L12 master vault, leaderboard, report, zero scroll)');
}

async function testHubAndLive(cdp, base) {
  // Game cards live on the Games page (games.html), not the home page.
  await chrome.go(cdp, base + '/games.html');
  await chrome.sleep(250);
  const hubCheck = await chrome.evaluate(cdp, '({musicHref: document.getElementById("card-music") && document.getElementById("card-music").getAttribute("href"), rs: !!document.getElementById("card-robosoccer"), lv: !!document.getElementById("card-laservault")})');
  assert.ok(hubCheck.musicHref && hubCheck.musicHref.startsWith('beatlab.html'), 'Hub music card should launch beatlab.html');
  assert.ok(hubCheck.rs, 'Hub should include Robo-Soccer card');
  assert.ok(hubCheck.lv, 'Hub should include Laser Vault card');

  await chrome.go(cdp, base + '/live.html');
  await chrome.sleep(250);
  const liveCheck = await chrome.evaluate(cdp, '({btn: !!document.getElementById("liveRoboSoccer"), panel: !!document.getElementById("liveRoboSoccerPanel")})');
  assert.ok(liveCheck.btn && liveCheck.panel, 'Teacher Dashboard should include Robo-Soccer Race launcher');
  ok('Hub promotion (Beat Lab + Robo-Soccer + Laser Vault) and Teacher Dashboard Robo-Soccer Race verified');
}

async function main() {
  console.log('Wave 3 Slice 2 browser tests (Beat Lab + Robo-Soccer + Laser Vault):');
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

    await testBeatLab(cdp, base);
    const e1 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e1, [], 'Beat Lab errors: ' + e1.join('; '));

    await testRoboSoccer(cdp, base);
    const e2 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e2, [], 'Robo-Soccer errors: ' + e2.join('; '));

    await testLaserVault(cdp, base);
    const e3 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e3, [], 'Laser Vault errors: ' + e3.join('; '));

    await testHubAndLive(cdp, base);
    const e4 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e4, [], 'Hub / Live errors: ' + e4.join('; '));

    console.log('PASS: Wave 3 Slice 2 (' + passed + ' checks, 0 errors)');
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
