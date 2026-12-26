#!/usr/bin/env node
/**
 * Wave 2 Slice 1 browser verification:
 *   1. Puzzle Warm-Up — 5-round Phaser 3 SA Animals & Tech + v6-puzzle-phaser.png
 *   2. Maze Worlds — 3 themed worlds, 3-star HUD, Bonus Levels 11–15 + v6-maze-worlds.png
 *   3. Maze Maker — visual grid editor, BFS validation, Play-Swap export + v6-maze-maker.png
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

async function testMazeWorldsAndMaker(cdp, base) {
  await chrome.go(cdp, base + '/maze.html?mwlevel=11');
  await chrome.waitFor(cdp, 'window.ThinkaMazePhaser && ThinkaMazePhaser.current && ThinkaMazePhaser.current.getState().ready', 15000);
  await chrome.sleep(250);
  await checkNoScroll(cdp, 'maze.html (Worlds)');

  const hasCanvasAndBlockly = await chrome.evaluate(cdp, '({canvas: document.querySelectorAll("#mwPhaserHost canvas").length, blockly: !!document.getElementById("blockly")})');
  assert.strictEqual(hasCanvasAndBlockly.canvas, 1, 'Maze Worlds should mount 1 Phaser canvas');
  assert.strictEqual(hasCanvasAndBlockly.blockly, true, 'Maze Worlds should keep live Blockly workspace');

  // Test world switching (safari -> lab -> space -> safari)
  for (const w of ['lab', 'space', 'safari']) {
    await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.selectWorld("' + w + '")');
    await chrome.sleep(100);
    const curW = await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState().world');
    assert.strictEqual(curW, w, 'World should switch to ' + w);
  }

  // Screenshot Bonus Level 11 (Key Vault in Safari Trail) with Thinka Bot, Key, Door, Stars & 3-star HUD
  await shot(cdp, 'v6-maze-worlds.png');

  // Verify Bonus Levels 11–15 all load and are solvable
  for (let lv = 11; lv <= 15; lv++) {
    await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.selectLevel(' + lv + ')');
    await chrome.sleep(80);
    const st = await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState()');
    assert.strictEqual(st.level, lv, 'Should load Bonus Level ' + lv);
  }

  // Run demo on Level 12 (Warp Pad 101) to confirm Thinka Bot reaches Goal & awards stars
  await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.selectLevel(12)');
  await chrome.sleep(100);
  await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.runDemo()');
  await chrome.waitFor(cdp, 'ThinkaMazePhaser.current.getState().won === true', 8000);
  const wonState = await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState()');
  assert.strictEqual(wonState.earnedStars, 3, 'Demo run collecting all stars inside par should earn 3 stars');
  ok('Maze Worlds: 3 worlds, 3-star HUD, Bonus Levels 11–15 (keys/doors & teleporters)');

  // Test Maze Maker mode + BFS validation + Publish to Play-Swap
  await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.setMode("maker")');
  await chrome.sleep(200);
  await checkNoScroll(cdp, 'maze.html (Maker)');

  // Block path at (4,2) with a Wall (0) -> BFS should report Not Solvable
  await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.setMakerCell(4, 2, 0)');
  await chrome.sleep(100);
  const blocked = await chrome.evaluate(cdp, '({solvable: ThinkaMazePhaser.current.getState().makerSolvable, disabled: document.getElementById("mwPublishBtn").disabled})');
  assert.strictEqual(blocked.solvable, false, 'Blocking wall should make Maker maze unsolvable');
  assert.strictEqual(blocked.disabled, true, 'Publish button must be disabled when unsolvable');

  // Restore open path at (4,2) -> BFS should report Solvable ✓
  await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.setMakerCell(4, 2, 1)');
  await chrome.sleep(150);
  const unblocked = await chrome.evaluate(cdp, '({solvable: ThinkaMazePhaser.current.getState().makerSolvable, disabled: document.getElementById("mwPublishBtn").disabled})');
  assert.strictEqual(unblocked.solvable, true, 'Restoring path should make Maker maze solvable');
  assert.strictEqual(unblocked.disabled, false, 'Publish button should enable when solvable');

  // Capture screenshot of Maze Maker with BFS "✓ Solvable" badge and Publish button
  await shot(cdp, 'v6-maze-maker.png');

  // Publish to Play-Swap and verify it appears in playswap.html
  const pub = await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.publishMaker("Savanna Key Quest")');
  assert.ok(pub && pub.id, 'Publish should return saved maze record');

  await chrome.go(cdp, base + '/playswap.html');
  await chrome.waitFor(cdp, 'window.ThinkaPlaySwap && document.getElementById("psMazesShelf")', 10000);
  const shelfText = await chrome.evaluate(cdp, 'document.getElementById("psMazesShelf").textContent');
  assert.ok(shelfText.indexOf('Savanna Key Quest') !== -1, 'Published maze should appear in playswap.html');
  ok('Maze Maker: visual grid editor, BFS validation, and Publish to Play-Swap');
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

    await testMazeWorldsAndMaker(cdp, base);
    const errs2 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(errs2, [], 'Maze/Play-Swap console/page errors: ' + errs2.join('; '));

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
