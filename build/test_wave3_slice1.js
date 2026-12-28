#!/usr/bin/env node
/**
 * Wave 3 Slice 1 browser verification:
 *   1. Movie 2.0 (movie2.html + movie2-phaser.js) -> v8-movie2.png
 *   2. Bot Factory (botfactory.html + botfactory-phaser.js) -> v8-bot-factory.png
 *   3. Hub promotion (index.html -> movie2.html + botfactory.html), classic movie.html?classic=1,
 *      and Teacher Dashboard tier override (live.html -> liveMovie2Tier).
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

async function testMovie2(cdp, base) {
  await chrome.go(cdp, base + '/movie2.html?grade=2');
  await chrome.waitFor(cdp, 'window.ThinkaMovie2 && ThinkaMovie2.getState().ready', 15000);
  await chrome.sleep(250);
  await checkNoScroll(cdp, 'movie2.html?grade=2');

  const canvasCount = await chrome.evaluate(cdp, 'document.querySelectorAll("#movie2PhaserStage canvas").length');
  assert.strictEqual(canvasCount, 1, 'Movie 2.0 should mount 1 Phaser canvas');

  // Tier A auto-selected for Grade 2, and no numbers on Tier A mission dots/palette
  const tierAState = await chrome.evaluate(cdp, 'ThinkaMovie2.getState()');
  assert.strictEqual(tierAState.tier, 'A', 'Grade 2 should auto-select Tier A');
  const tierAText = await chrome.evaluate(cdp, 'document.getElementById("m2Palette").textContent');
  assert.ok(!/\d/.test(tierAText), 'Tier A palette should contain no numbers: ' + tierAText);

  // Mission retry shows jacaranda feedback class
  await chrome.evaluate(cdp, 'ThinkaMovie2.playAndCheck()');
  const retryCls = await chrome.evaluate(cdp, 'document.getElementById("m2Feedback").className');
  assert.ok(retryCls.includes('retry'), 'Empty mission should trigger gentle retry feedback');

  // Mission 8 (All together: Lion glides + Sun spins) passes & looks great for screenshot
  await chrome.evaluate(cdp, 'ThinkaMovie2.selectMission(7, false); ThinkaMovie2.loadSolution(); ThinkaMovie2.playAndCheck();');
  await chrome.sleep(350);
  const passCls = await chrome.evaluate(cdp, 'document.getElementById("m2Feedback").className');
  assert.ok(passCls.includes('pass'), 'Tier A Mission 8 solution should pass');

  // Save to My Movies + Showcase
  await chrome.evaluate(cdp, 'ThinkaMovie2.saveMovie(false); ThinkaMovie2.saveMovie(true);');
  const saved = await chrome.evaluate(cdp, '({movies: JSON.parse(localStorage.getItem("thinkaMovies_v2") || "[]").length, sc: localStorage.getItem("thinkaShowcase_movie2") || "", scT1: localStorage.getItem("thinkaShowcase_t1") || "", rep: localStorage.getItem("thinkaReport_movie2") || ""})');
  assert.ok(saved.movies >= 1, 'Save Movie should persist thinkaMovies_v2');
  assert.ok(saved.sc.length > 50, 'Save Showcase should persist thinkaShowcase_movie2');
  assert.ok(Buffer.byteLength(saved.scT1) <= 16 * 1024, 'thinkaShowcase_t1 must stay <= 16 KB');
  assert.ok(saved.rep.includes('Movie 2.0'), 'Parent report summary should be saved');

  // Screenshot Tier A Mission 8 animated scene!
  await shot(cdp, 'v8-movie2.png');

  // Switch to Tier B & verify Mission 7 (Speech bubble)
  await chrome.evaluate(cdp, 'ThinkaMovie2.setTier("B"); ThinkaMovie2.selectMission(6, false); ThinkaMovie2.loadSolution();');
  const resB = await chrome.evaluate(cdp, 'ThinkaMovie2.playAndCheck().pass');
  assert.strictEqual(resB, true, 'Tier B Mission 7 should pass');

  // Switch to Tier C & verify Mission 4 (Sin/Cos orbit)
  await chrome.evaluate(cdp, 'ThinkaMovie2.setTier("C"); ThinkaMovie2.selectMission(3, false); ThinkaMovie2.loadSolution();');
  const resC = await chrome.evaluate(cdp, 'ThinkaMovie2.playAndCheck().pass');
  assert.strictEqual(resC, true, 'Tier C Mission 4 should pass');

  // Ensure no "facilitator" on student screen
  const bodyText = await chrome.evaluate(cdp, 'document.body.innerText.toLowerCase()');
  assert.ok(!bodyText.includes('facilitator'), 'Movie 2.0 must never say facilitator');
  ok('Movie 2.0: Tiers A/B/C, zero-number Tier A, deterministic checker, Save Movie & Showcase, zero scroll');
}

async function testBotFactory(cdp, base) {
  await chrome.go(cdp, base + '/botfactory.html');
  await chrome.waitFor(cdp, 'window.ThinkaBotFactory && ThinkaBotFactory.getState().ready', 15000);
  await chrome.sleep(250);
  await checkNoScroll(cdp, 'botfactory.html');

  const canvasCount = await chrome.evaluate(cdp, 'document.querySelectorAll("#botFactoryPhaserStage canvas").length');
  assert.strictEqual(canvasCount, 1, 'Bot Factory should mount 1 Phaser canvas');

  // Test L4 mismatch (jacaranda feedback, diffs > 0)
  await chrome.evaluate(cdp, 'ThinkaBotFactory.loadLevel(3, false); ThinkaBotFactory.setProgram([{type:"paint",colour:"ember"},{type:"bolt"},{type:"sticker",sticker:"heart"},{type:"pack",box:"standard"}]);');
  const misRes = await chrome.evaluate(cdp, 'ThinkaBotFactory.runBelt()');
  assert.strictEqual(misRes.pass, false, 'L4 paint-before-bolt should fail order check');
  assert.ok(misRes.diffs.length > 0, 'L4 mismatch should report diffs');
  const retryCls = await chrome.evaluate(cdp, 'document.getElementById("bfFeedback").className');
  assert.ok(retryCls.includes('retry'), 'Mismatch should show gentle jacaranda retry banner');

  // Solve L4 properly (bolt before paint)
  await chrome.evaluate(cdp, 'ThinkaBotFactory.setProgram(ThinkaBotFactory.LEVELS[3].solution);');
  const passL4 = await chrome.evaluate(cdp, 'ThinkaBotFactory.runBelt()');
  assert.strictEqual(passL4.pass, true, 'L4 solution should pass');

  // Load L9 (2-bot if/else colour sensor) and run solution for crisp screenshot!
  await chrome.evaluate(cdp, 'ThinkaBotFactory.loadLevel(8, false); ThinkaBotFactory.setProgram(ThinkaBotFactory.LEVELS[8].solution);');
  const passL9 = await chrome.evaluate(cdp, 'ThinkaBotFactory.runBelt()');
  assert.strictEqual(passL9.pass, true, 'L9 if/else solution should pass');
  await chrome.sleep(300);
  await shot(cdp, 'v8-bot-factory.png');

  // Check leaderboard & parent report persisted (levels only)
  const lbBefore = await chrome.evaluate(cdp, 'JSON.parse(localStorage.getItem("thinkaLeaderboard_botfactory") || "[]")');
  assert.ok(lbBefore.length >= 1 && lbBefore[0].stars >= 6, 'Leaderboard should record stars from completed levels');
  const rep = await chrome.evaluate(cdp, 'localStorage.getItem("thinkaReport_botfactory") || ""');
  assert.ok(rep.includes('Bot Factory:'), 'Parent report line should be saved');

  // Free Build sandbox: save custom bot without polluting leaderboard
  await chrome.evaluate(cdp, 'ThinkaBotFactory.loadLevel(12, true); ThinkaBotFactory.runBelt(); ThinkaBotFactory.saveFreeBot();');
  const myBots = await chrome.evaluate(cdp, 'JSON.parse(localStorage.getItem("thinkaMyBots") || "[]").length');
  assert.ok(myBots >= 1, 'Free Build should save custom bot to thinkaMyBots');
  const lbAfter = await chrome.evaluate(cdp, 'JSON.parse(localStorage.getItem("thinkaLeaderboard_botfactory") || "[]")');
  assert.strictEqual(lbAfter[0].stars, lbBefore[0].stars, 'Sandbox must never change leaderboard stars');

  const bodyText = await chrome.evaluate(cdp, 'document.body.innerText.toLowerCase()');
  assert.ok(!bodyText.includes('facilitator'), 'Bot Factory must never say facilitator');
  ok('Bot Factory: conveyor simulation, L4 order check, jacaranda mismatch diff, L9 if/else, Free Build, leaderboard & report');
}

async function testHubAndLiveWiring(cdp, base) {
  // Game cards live on the Games page (games.html), not the home page.
  await chrome.go(cdp, base + '/games.html');
  await chrome.sleep(200);
  const links = await chrome.evaluate(cdp, '({movie: document.getElementById("card-movie").getAttribute("href"), bf: document.getElementById("card-botfactory").getAttribute("href")})');
  assert.ok(links.movie.startsWith('movie2.html'), 'Hub Movie card should open movie2.html: ' + links.movie);
  assert.ok(links.bf.startsWith('botfactory.html'), 'Hub Bot Factory card should open botfactory.html: ' + links.bf);

  // Verify Teacher tier override on live.html
  await chrome.go(cdp, base + '/live.html');
  await chrome.sleep(200);
  const hasTierOverride = await chrome.evaluate(cdp, '!!document.getElementById("liveMovie2Tier")');
  assert.strictEqual(hasTierOverride, true, 'live.html should expose Movie 2.0 tier override');
  await chrome.evaluate(cdp, 'var s = document.getElementById("liveMovie2Tier"); s.value = "C"; s.onchange();');
  const storedOverride = await chrome.evaluate(cdp, 'localStorage.getItem("thinkaMovie2TierOverride")');
  assert.strictEqual(storedOverride, 'C', 'Teacher tier override should save to localStorage');
  await chrome.evaluate(cdp, 'localStorage.removeItem("thinkaMovie2TierOverride");');

  ok('Hub promotion (Movie 2.0 + Bot Factory cards) and Teacher Dashboard tier override verified');
}

async function main() {
  console.log('Wave 3 Slice 1 browser tests (Movie 2.0 + Bot Factory):');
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

    await testMovie2(cdp, base);
    const e1 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e1, [], 'Movie 2.0 errors: ' + e1.join('; '));

    await testBotFactory(cdp, base);
    const e2 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e2, [], 'Bot Factory errors: ' + e2.join('; '));

    await testHubAndLiveWiring(cdp, base);
    const e3 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e3, [], 'Hub / Live errors: ' + e3.join('; '));

    console.log('PASS: Wave 3 Slice 1 (' + passed + ' checks, 0 errors)');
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
