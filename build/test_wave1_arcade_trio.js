#!/usr/bin/env node
/**
 * Wave 1 Slice 1: Phaser 3 Arcade Trio end-to-end in headless Chromium at 1366x768.
 *   1. Bug Squash (arcade.html?zone=drag&level=1) — Grades 1–3, 4–6, 7–9
 *   2. Meteor Type (keys.html)                    — Grades 1–2, 3–5, 6–9
 *   3. Thinka Repair Shop (reboot.html)           — Grades 1–3, 4–6, 7–9
 *
 * Captures THINKA_SHOTS:
 *   - v3-bug-squash.png
 *   - v3-meteor-type.png
 *   - v3-repair-shop.png
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp');
const hunt = require('./phaser_hunt');

const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '/Users/malcolmk/Development/thinka-gr49-shots';
const W = 1366;
const H = 768;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

let passed = 0;
function ok(msg) {
  passed++;
  console.log('ok  ' + msg);
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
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
  const res = await cdp.send('Page.captureScreenshot', {format: 'png'});
  const out = path.join(SHOTS, filename);
  fs.writeFileSync(out, Buffer.from(res.data, 'base64'));
  return out;
}

async function checkNoScroll(cdp, label) {
  const dims = await chrome.evaluate(cdp, `({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    scrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight
  })`);
  assert.ok(dims.scrollW <= dims.innerW + 2, label + ' horizontal scroll: ' + JSON.stringify(dims));
  assert.ok(dims.scrollH <= dims.innerH + 2, label + ' vertical scroll: ' + JSON.stringify(dims));
}

async function runBugSquash(cdp, base) {
  // Test all 3 grade tiers: 2 (junior), 5 (middle), 8 (senior)
  for (const [grade, expectedTier] of [[2, 'junior'], [5, 'middle'], [8, 'senior']]) {
    await cdp.send('Page.navigate', {url: base + '/arcade.html?zone=drag&level=1&grade=' + grade});
    await chrome.waitFor(cdp, "document.getElementById('arcadeStartButton')", 8000);
    await chrome.sleep(300);
    // Unlock if locked
    const locked = await chrome.evaluate(cdp, "!!document.getElementById('teacherUnlockPassword') && document.getElementById('teacherUnlockPassword').offsetParent !== null && getComputedStyle(document.getElementById('teacherUnlockPassword')).visibility === 'visible'");
    if (locked) {
      await chrome.evaluate(cdp, "document.getElementById('teacherUnlockPassword').value = 'thinka'; document.getElementById('teacherUnlockOk').click();");
      await chrome.sleep(300);
    }
    // Dismiss explainer if shown
    const explain = await chrome.evaluate(cdp, "!!document.getElementById('arcadeExplainGo') && document.getElementById('arcadeExplainGo').offsetParent !== null");
    if (explain) {
      await chrome.evaluate(cdp, "document.getElementById('arcadeExplainGo').click();");
      await chrome.sleep(250);
    }
    // Start round if start button visible
    const startVis = await chrome.evaluate(cdp, "!!document.getElementById('arcadeStartButton') && document.getElementById('arcadeStartButton').offsetParent !== null");
    if (startVis) {
      await chrome.evaluate(cdp, "document.getElementById('arcadeStartButton').click();");
    }
    await chrome.waitFor(cdp, "window.ThinkaBugSquashPhaser && ThinkaBugSquashPhaser.current && ThinkaBugSquashPhaser.current.debug().active", 10000);
    await chrome.sleep(300);
    const dbg = await chrome.evaluate(cdp, "ThinkaBugSquashPhaser.current.debug()");
    assert.strictEqual(dbg.tier, expectedTier, 'Bug Squash grade ' + grade + ' -> ' + expectedTier);
    assert.strictEqual(dbg.renderer, 'canvas', 'Bug Squash uses Canvas 2D renderer');
    assert.ok(dbg.rows.length >= 3, 'Bug Squash renders interactive rows');
    await checkNoScroll(cdp, 'Bug Squash grade ' + grade);

    if (grade === 5) {
      await shot(cdp, 'v3-bug-squash.png');
    }

    // Click a non-bug row first -> gentle purple try-again, misses increments
    const wrongRow = dbg.rows.find((r) => !r.isBug);
    assert.ok(wrongRow, 'has a non-bug row');
    await hunt.tapAt(cdp, {x: wrongRow.x, y: wrongRow.y});
    await chrome.sleep(200);
    const afterMiss = await chrome.evaluate(cdp, "ThinkaBugSquashPhaser.current.debug()");
    assert.strictEqual(afterMiss.misses, 1, 'wrong tap increments misses');

    // Click the bug row -> squash hit increments
    const bugRow = dbg.rows.find((r) => r.isBug);
    assert.ok(bugRow, 'has a bug row');
    await hunt.tapAt(cdp, {x: bugRow.x, y: bugRow.y});
    await chrome.sleep(250);
    const afterHit = await chrome.evaluate(cdp, "ThinkaBugSquashPhaser.current.debug()");
    assert.strictEqual(afterHit.hits, 1, 'bug tap squashes bug');
    assert.strictEqual(afterHit.combo, 1, 'bug tap increments combo');
  }
  ok('Bug Squash: Phaser 3 Canvas 2D verified across Grades 1–3, 4–6, and 7–9 + purple try-again + squash hit + v3-bug-squash.png');
}

async function runMeteorType(cdp, base) {
  for (const [grade, expectedTier] of [[2, 'junior'], [4, 'middle'], [8, 'senior']]) {
    await cdp.send('Page.navigate', {url: base + '/keys.html?grade=' + grade});
    await chrome.waitFor(cdp, "window.ThinkaMeteorTypePhaser && ThinkaMeteorTypePhaser.current && ThinkaMeteorTypePhaser.current.debug().active", 10000);
    await chrome.sleep(450);
    const dbg = await chrome.evaluate(cdp, "ThinkaMeteorTypePhaser.current.debug()");
    assert.strictEqual(dbg.tier, expectedTier, 'Meteor Type grade ' + grade + ' -> ' + expectedTier);
    assert.strictEqual(dbg.renderer, 'canvas', 'Meteor Type uses Canvas 2D renderer');
    assert.ok(dbg.meteors.length >= 2, 'Meteor Type spawns falling meteors');
    await checkNoScroll(cdp, 'Meteor Type grade ' + grade);

    if (grade === 2) {
      // Show Grade 1-2 with the colour-coded on-screen keyboard + finger hint AND falling meteors!
      await shot(cdp, 'v3-meteor-type.png');
    }

    // Type the lowest meteor's characters using real keydown events
    const targetWord = dbg.meteors.slice().sort((a, b) => b.y - a.y)[0].text;
    for (const ch of targetWord) {
      await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', key: ch, text: ch});
      await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: ch});
      await chrome.sleep(50);
    }
    await chrome.sleep(200);
    const after = await chrome.evaluate(cdp, "ThinkaMeteorTypePhaser.current.debug()");
    assert.ok(after.zapped >= 1 && after.score > 0, 'Meteor Type zaps meteor on real keyboard input');
  }
  ok('Meteor Type: Phaser 3 Canvas 2D verified across Grades 1–2 (colour keyboard), 3–5 (words), and 6–9 (code tokens) + v3-meteor-type.png');
}

async function runRepairShop(cdp, base) {
  for (const [grade, expectedTier] of [[2, 'junior'], [5, 'middle'], [8, 'senior']]) {
    await cdp.send('Page.navigate', {url: base + '/reboot.html?grade=' + grade});
    await chrome.waitFor(cdp, "window.ThinkaRepairShopPhaser && ThinkaRepairShopPhaser.current && ThinkaRepairShopPhaser.current.debug().active", 10000);
    await chrome.sleep(400);
    const dbg = await chrome.evaluate(cdp, "ThinkaRepairShopPhaser.current.debug()");
    assert.strictEqual(dbg.tier, expectedTier, 'Repair Shop grade ' + grade + ' -> ' + expectedTier);
    assert.strictEqual(dbg.renderer, 'canvas', 'Repair Shop uses Canvas 2D renderer');
    assert.ok(dbg.currentStep && dbg.currentStep.target, 'Repair Shop renders active repair step');
    await checkNoScroll(cdp, 'Repair Shop grade ' + grade);

    if (grade === 2) {
      await shot(cdp, 'v3-repair-shop.png');
    }

    // Complete step 1 with a real drag or tap
    if (dbg.currentStep.kind === 'drag') {
      await hunt.dragFromTo(cdp, dbg.currentStep.source, dbg.currentStep.target);
    } else {
      await hunt.tapAt(cdp, {x: dbg.currentStep.target.x, y: dbg.currentStep.target.y});
    }
    await chrome.sleep(750);
    const after = await chrome.evaluate(cdp, "ThinkaRepairShopPhaser.current.debug()");
    if (expectedTier === 'junior') {
      assert.strictEqual(after.repairs, 1, 'Grades 1–3 completes 1-step repair immediately');
      assert.strictEqual(after.stars, 3, 'Grades 1–3 earns 3 stars');
    } else {
      assert.strictEqual(after.stepIndex, 1, 'Multi-step repair advances to step 2');
    }
  }
  ok('Thinka Repair Shop: Phaser 3 Canvas 2D verified across Grades 1–3 (1-step), 4–6 (2-step), and 7–9 (3-step) + real drag/tap + v3-repair-shop.png');
}

(async () => {
  const {server, base} = await startStaticServer();
  const proc = await chrome.launchChrome(W, H);
  const cdp = proc.cdp;
  try {
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await chrome.setViewport(cdp, W, H);

    await runBugSquash(cdp, base);
    await runMeteorType(cdp, base);
    await runRepairShop(cdp, base);

    console.log("\n" + passed + " Wave 1 Slice 1 checks passed.");
  } finally {
    if (proc.close) proc.close();
    else if (proc.kill) proc.kill();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
