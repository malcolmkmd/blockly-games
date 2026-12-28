#!/usr/bin/env node
/**
 * Wave 4 Slice 2 browser verification:
 *   1. Traffic Boss (trafficboss.html + trafficboss-phaser.js) -> v11-traffic-boss.png
 *   2. Code Breaker (codebreaker.html + codebreaker-phaser.js) -> v11-code-breaker.png
 *   3. Hub promotion (index.html -> trafficboss.html, codebreaker.html)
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

async function testTrafficBoss(cdp, base) {
  await chrome.go(cdp, base + '/trafficboss.html');
  await chrome.waitFor(cdp, '!!document.querySelector("#tbStage canvas") && !!window.ThinkaTrafficBoss', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'trafficboss.html');

  // Empty run triggers gentle jacaranda retry
  await chrome.evaluate(cdp, 'ThinkaTrafficBoss.runProgram();');
  const retryCls = await chrome.evaluate(cdp, 'document.getElementById("tbFeedback").className');
  assert.ok(retryCls.includes('retry'), 'Traffic Boss empty run should trigger gentle jacaranda retry');

  // L6 Fix-it colliding starter triggers jacaranda jam check
  await chrome.evaluate(cdp, 'ThinkaTrafficBoss.selectLevel(5); ThinkaTrafficBoss.runProgram();');
  const jamCls = await chrome.evaluate(cdp, 'document.getElementById("tbFeedback").className');
  assert.ok(jamCls.includes('retry'), 'Traffic Boss L6 broken starter should trigger gentle jacaranda jam check');

  // L12 Championship Joburg Peak Hour passes + persists leaderboard & parent report
  await chrome.evaluate(cdp, 'ThinkaTrafficBoss.selectLevel(11); ThinkaTrafficBoss.loadSolution(); ThinkaTrafficBoss.runProgram();');
  await chrome.sleep(350);
  const passCls = await chrome.evaluate(cdp, 'document.getElementById("tbFeedback").className');
  assert.ok(passCls.includes('pass'), 'Traffic Boss L12 Championship Peak Hour should pass');

  const tbStore = await chrome.evaluate(cdp, '({lb: localStorage.getItem("thinkaLeaderboard_trafficboss") || "", rep: localStorage.getItem("thinkaReport_trafficboss") || ""})');
  assert.ok(tbStore.lb.includes('stars'), 'Traffic Boss should persist per-grade leaderboard');
  assert.ok(tbStore.rep.includes('Traffic Boss'), 'Traffic Boss should persist parent report');

  await shot(cdp, 'v11-traffic-boss.png');
  ok('Traffic Boss (12 levels, Joburg smart intersection, jacaranda feedback, leaderboard + parent report, zero scroll)');
}

async function testCodeBreaker(cdp, base) {
  await chrome.go(cdp, base + '/codebreaker.html');
  await chrome.waitFor(cdp, '!!document.querySelector("#cbStage canvas") && !!window.ThinkaCodeBreaker', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'codebreaker.html');

  // Empty run triggers gentle jacaranda retry
  await chrome.evaluate(cdp, 'ThinkaCodeBreaker.runProgram();');
  const retryCls = await chrome.evaluate(cdp, 'document.getElementById("cbFeedback").className');
  assert.ok(retryCls.includes('retry'), 'Code Breaker empty run should trigger gentle jacaranda retry');

  // L4 Fix-it corrupted bit starter triggers jacaranda hint
  await chrome.evaluate(cdp, 'ThinkaCodeBreaker.selectLevel(3); ThinkaCodeBreaker.runProgram();');
  const fixCls = await chrome.evaluate(cdp, 'document.getElementById("cbFeedback").className');
  assert.ok(fixCls.includes('retry'), 'Code Breaker L4 broken starter should trigger gentle jacaranda hint');

  // L12 Master Cyber Vault passes + persists leaderboard & parent report
  await chrome.evaluate(cdp, 'ThinkaCodeBreaker.selectLevel(11); ThinkaCodeBreaker.loadSolution(); ThinkaCodeBreaker.runProgram();');
  await chrome.sleep(350);
  const passCls = await chrome.evaluate(cdp, 'document.getElementById("cbFeedback").className');
  assert.ok(passCls.includes('pass'), 'Code Breaker L12 Master Cyber Vault should pass');

  const cbStore = await chrome.evaluate(cdp, '({lb: localStorage.getItem("thinkaLeaderboard_codebreaker") || "", rep: localStorage.getItem("thinkaReport_codebreaker") || ""})');
  assert.ok(cbStore.lb.includes('stars'), 'Code Breaker should persist per-grade leaderboard');
  assert.ok(cbStore.rep.includes('Code Breaker'), 'Code Breaker should persist parent report');

  await shot(cdp, 'v11-code-breaker.png');
  ok('Code Breaker (12 levels, binary lamps + Caesar dial + parity/XOR vault, leaderboard + parent report, zero scroll)');
}

async function testHub(cdp, base) {
  // Game cards live on the Games page (games.html), not the home page.
  await chrome.go(cdp, base + '/games.html');
  await chrome.waitFor(cdp, '!!document.getElementById("card-trafficboss") && !!document.getElementById("card-codebreaker")', 10000);
  const hubCheck = await chrome.evaluate(cdp, '({tb: !!document.getElementById("card-trafficboss"), cb: !!document.getElementById("card-codebreaker")})');
  assert.ok(hubCheck.tb && hubCheck.cb, 'Hub should show Traffic Boss and Code Breaker cards');
  ok('Hub promotion (Traffic Boss + Code Breaker) verified');
}

async function main() {
  console.log('Wave 4 Slice 2 browser tests (Traffic Boss + Code Breaker):');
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

    await testTrafficBoss(cdp, base);
    const e1 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e1, [], 'Traffic Boss errors: ' + e1.join('; '));

    await testCodeBreaker(cdp, base);
    const e2 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e2, [], 'Code Breaker errors: ' + e2.join('; '));

    await testHub(cdp, base);
    const e3 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e3, [], 'Hub errors: ' + e3.join('; '));

    console.log('PASS: Wave 4 Slice 2 (' + passed + ' checks, 0 errors)');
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
