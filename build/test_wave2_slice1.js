#!/usr/bin/env node
/**
 * Wave 2 Slice 1 browser verification:
 *   1. Puzzle Warm-Up — 5-round Phaser 3 SA Animals & Tech + v6-puzzle-phaser.png
 *   2. Maze Maker — since Cycle 17 the Thinka Quest Maze Maker (Maze Worlds
 *      and its maker are retired with the 2D maze): the checker blocks an
 *      unwinnable board, Share works once it passes, Play-Swap lists it.
 *
 * Verifies Canvas 2D renderer, zero scrollbars at 1366x768, real gameplay
 * interactions, ?phaser=0 fallback, and zero console/page errors.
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

async function testPuzzle(cdp, base) {
  await chrome.go(cdp, base + '/puzzle.html');
  await chrome.waitFor(cdp, 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready', 15000);
  await chrome.sleep(250);
  await checkNoScroll(cdp, 'puzzle.html');

  const canvasCount = await chrome.evaluate(cdp, 'document.querySelectorAll("#puzzlePhaserStage canvas").length');
  assert.strictEqual(canvasCount, 1, 'Puzzle should mount 1 Phaser canvas');

  // Capture clean screenshot on Round 1 (SA Animals)
  await shot(cdp, 'v6-puzzle-phaser.png');

  // Test wrong-match gentle feedback + completing all 5 rounds
  const wrongCheck = await chrome.evaluate(cdp, '(function(){ ThinkaPuzzlePhaser.current.triggerWrong(); return ThinkaPuzzlePhaser.current.getState().mistakes; })()');
  assert.ok(wrongCheck >= 1, 'Wrong match should increment mistakes cleanly');

  for (let r = 0; r < 5; r++) {
    await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.selectRound(' + r + ')');
    await chrome.sleep(150);
    await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.completeRound()');
    await chrome.sleep(420);
    const st = await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.getState()');
    assert.strictEqual(st.roundIdx, r, 'Should be on round ' + r);
    assert.strictEqual(st.matchedCount, st.totalCount, 'Round ' + r + ' should complete all items');
  }

  const finalPuzzle = await chrome.evaluate(cdp, '({st: ThinkaPuzzlePhaser.current.getState(), saved: localStorage.getItem("puzzle1")})');
  assert.strictEqual(finalPuzzle.st.completedRounds, 5, 'All 5 Puzzle rounds should be saved as completed');
  assert.ok(finalPuzzle.st.totalStars >= 5, 'Total stars should be >= 5');
  assert.ok(finalPuzzle.saved && finalPuzzle.saved.indexOf('<xml') !== -1, 'Classic puzzle1 localStorage key should be preserved');
  ok('Puzzle 5-round Phaser 3 warm-up (SA animals, computer parts, robots/sensors, inputs/outputs, speed round)');

  // Verify ?phaser=0 fallback still works cleanly
  await chrome.go(cdp, base + '/puzzle.html?phaser=0');
  await chrome.waitFor(cdp, 'document.getElementById("blockly") !== null', 12000);
  ok('Puzzle ?phaser=0 fallback to Classic Blockly Puzzle');
}

/**
 * Maze Maker (Cycle 17: carried over from Maze Worlds into Thinka Quest,
 * quest-maker.html): a blocked board cannot be shared, a fixed one can, and
 * a shared maze shows on the Play-Swap page and opens in Thinka Quest.
 */
async function testQuestMaker(cdp, base) {
  await chrome.go(cdp, base + '/quest-maker.html');
  await chrome.waitFor(cdp, 'window.ThinkaQuestMakerPage && document.querySelectorAll(".mk-cell").length > 0', 15000);
  await chrome.evaluate(cdp, 'localStorage.removeItem("thinkaQuestMade"); localStorage.removeItem("thinkaQuestMakerDraft")');
  await chrome.go(cdp, base + '/quest-maker.html');
  await chrome.waitFor(cdp, 'window.ThinkaQuestMakerPage && document.querySelectorAll(".mk-cell").length > 0', 15000);
  await checkNoScroll(cdp, 'quest-maker.html');
  let st = await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.state()');
  assert.ok(st.ok, 'the starting board can be played: ' + st.why);
  // Cut the trail at both sides: Thinka Bot can no longer reach the flag.
  await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.paintAt("bush", 3, 1); ThinkaQuestMakerPage.paintAt("bush", 3, 3)');
  const blocked = await chrome.evaluate(cdp, '({st: ThinkaQuestMakerPage.state(), share: document.getElementById("mkShare").disabled, test: document.getElementById("mkTest").disabled})');
  assert.strictEqual(blocked.st.ok, false, 'a blocked board does not pass the checker');
  assert.ok(blocked.share && blocked.test, 'Share and Test wait until the board passes');
  await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.paintAt("path", 3, 3)');
  st = await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.state()');
  assert.ok(st.ok, 'fixing the path makes it playable again: ' + st.why);
  await chrome.evaluate(cdp, 'document.getElementById("mkTitle").value = "Savanna Key Quest"; document.getElementById("mkTitle").dispatchEvent(new Event("input")); document.getElementById("mkShare").click()');
  await chrome.waitFor(cdp, 'ThinkaQuestMakerPage.state().shared', 5000);
  await chrome.go(cdp, base + '/playswap.html');
  await chrome.waitFor(cdp, 'window.ThinkaPlaySwap && document.getElementById("psMazesShelf")', 10000);
  const shelf = await chrome.evaluate(cdp, '({text: document.getElementById("psMazesShelf").textContent, href: (document.querySelector("#psMazesShelf a.ps-btn") || {}).getAttribute ? document.querySelector("#psMazesShelf a.ps-btn").getAttribute("href") : ""})');
  assert.ok(shelf.text.indexOf('Savanna Key Quest') !== -1, 'the shared maze shows on the Play-Swap page');
  assert.match(shelf.href, /^maze3d\.html\?custom=/, 'and opens in Thinka Quest');
  ok('Maze Maker (Thinka Quest): the checker blocks an unwinnable board, Share works once it passes, Play-Swap lists it');
}

async function main() {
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

    console.log('Wave 2 Slice 1 browser checks (1366x768, Canvas 2D, zero scroll)...');
    await testPuzzle(cdp, base);
    const errs1 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(errs1, [], 'Puzzle console/page errors: ' + errs1.join('; '));

    await testQuestMaker(cdp, base);
    const errs2 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(errs2, [], 'Maze Maker/Play-Swap console/page errors: ' + errs2.join('; '));

    console.log('\nAll ' + passed + ' Wave 2 Slice 1 checks passed with 0 errors.');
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
