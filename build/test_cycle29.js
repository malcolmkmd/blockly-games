#!/usr/bin/env node
/**
 * Cycle 29: Robo-Soccer rebuilt in lightweight offline 3D.
 *
 *   - Same 12 levels and verified solutions as the 2D game.
 *   - three.js is the vendored offline copy; the page never loads a CDN.
 *   - Default view is 3D when WebGL works; ?gl=0 keeps the 2D pitch.
 *   - Planned path and shot are smooth ribbons, not a dashed line.
 *   - Progress keys stay thinkaRoboSoccer_progress / leaderboard / report.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle29.js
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
const GL_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain'
};

const RS = require(path.join(ROOT, 'robosoccer-phaser.js'));

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : decodeURIComponent(clean.replace(/^\/+/, ''));
      const full = path.join(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404, {'Content-Type': 'text/plain'});
        res.end('Not found');
        return;
      }
      res.writeHead(200, {'Content-Type': MIME[path.extname(full)] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({server, base: 'http://127.0.0.1:' + server.address().port}));
  });
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, {recursive: true});
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

function staticChecks() {
  const html = fs.readFileSync(path.join(ROOT, 'robosoccer.html'), 'utf8');
  const js3d = fs.readFileSync(path.join(ROOT, 'robosoccer-3d.js'), 'utf8');
  const js2d = fs.readFileSync(path.join(ROOT, 'robosoccer-phaser.js'), 'utf8');
  assert.ok(/third-party\/three\/three\.min\.js/.test(html), 'page loads vendored three.js');
  assert.ok(/robosoccer-3d\.js/.test(html), 'page loads the 3D pitch');
  assert.ok(/robosoccer-phaser\.js/.test(html), 'page still loads the game rules and 2D fallback');
  assert.ok(/maze3d\/bot-model\.js/.test(html) && /maze3d\/bot\.js/.test(html), 'page loads the approved Thinka Bot model');
  assert.ok(/Maze3DBot\.build/.test(js3d), '3D striker reuses the Quest Thinka Bot');
  assert.ok(/HERO_SCALE = 1\.72/.test(js3d), '3D striker uses the Quest hero scale');
  assert.ok(/drawThinkaBot/.test(js2d), '2D fallback draws the approved Thinka Bot');
  assert.ok(/0xFCEBCF/.test(js2d) && /0x5EF2E2/.test(js2d), '2D fallback uses the approved cream head and teal ring eyes');
  assert.ok(!/fillRoundedRect\(botPt\.x - 22/.test(js2d), '2D fallback no longer draws the old square bot');
  assert.ok(!/https?:\/\//.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'robosoccer.html has no remote URLs');
  assert.ok(!/https?:\/\//.test(js3d.replace(/\/\*[\s\S]*?\*\//g, '')), '3D pitch has no remote URLs');
  assert.ok(/TubeGeometry/.test(js3d) && /roundCorners/.test(js3d), '3D path uses a smooth tube with rounded corners');
  assert.ok(/preserveDrawingBuffer:\s*true/.test(js3d), '3D canvas can be checked in tests');
  assert.ok(/\?gl=0/.test(js2d) || /gl=0/.test(js2d), '2D fallback can be forced');
  assert.ok(/thinkaRoboSoccer_progress/.test(js2d), 'saved progress key is unchanged');
  assert.ok(/drawSmoothPath/.test(js2d), '2D fallback also draws a smooth path');
  const three = path.join(ROOT, 'third-party/three/three.min.js');
  const tracked = path.join(REPO, 'third-party/three/three.min.js');
  assert.ok(fs.existsSync(tracked), 'tracked three.js is present');
  if (fs.existsSync(three)) {
    assert.strictEqual(fs.readFileSync(three).length, fs.readFileSync(tracked).length, 'runtime three.js matches the vendored copy');
  }
  ok('static: offline 3D page, vendored three.js, smooth path, saved progress key');
}

function levelChecks() {
  const rows = RS.verifyAllLevels();
  assert.strictEqual(rows.length, 12, '12 Robo-Soccer levels');
  rows.forEach((r) => {
    assert.ok(r.pass, 'level ' + r.id + ' solution still scores: ' + (r.reason || r.outcome));
    assert.strictEqual(r.stars, 3, 'level ' + r.id + ' solution still earns 3 stars');
  });
  const l1 = RS.simulateLevel(RS.LEVELS[0], RS.LEVELS[0].solution);
  assert.ok(l1.botPath.length > 4 && l1.ballPath.length > 4, 'level 1 still records a run and a shot');
  ok('all 12 stored solutions still score a goal with 3 stars');
}

async function browserChecks(base) {
  const browser = await chrome.launchChrome(W, H, GL_FLAGS);
  const cdp = browser.cdp;
  try {
    await chrome.go(cdp, base + '/robosoccer.html');
    await chrome.waitFor(cdp, 'window.ThinkaRoboSoccer && document.querySelector("#rsStage canvas")', 15000);
    await chrome.sleep(700);
    const view = await chrome.evaluate(cdp, `({
      view: document.body.getAttribute('data-view'),
      debug: ThinkaRoboSoccer.getView() && ThinkaRoboSoccer.getView().debug(),
      three: !!(window.THREE && THREE.REVISION),
      panelText: document.getElementById('rsPanel').innerText
    })`);
    assert.strictEqual(view.view, '3d', 'WebGL laptop opens the 3D pitch');
    assert.ok(view.three, 'THREE is on the page');
    assert.ok(view.debug && view.debug.frames > 2, '3D pitch is drawing frames');
    assert.ok(view.debug.bot && view.debug.ball, '3D bot and ball are on the pitch');
    assert.ok(view.debug.hero, '3D striker is the approved Thinka Bot');
    await shot(cdp, 'cycle29-robo-soccer-3d-l1.png');

    await chrome.evaluate(cdp, 'ThinkaRoboSoccer.selectLevel(2); ThinkaRoboSoccer.loadSolution();');
    await chrome.sleep(400);
    const preview = await chrome.evaluate(cdp, 'ThinkaRoboSoccer.getView().debug()');
    assert.ok(preview.pathMeshes >= 2, 'planned path and shot show as smooth 3D lines before Kick Off');
    await shot(cdp, 'cycle29-robo-soccer-3d-l3-preview.png');

    await chrome.evaluate(cdp, 'ThinkaRoboSoccer.runProgram();');
    await chrome.sleep(1600);
    const ran = await chrome.evaluate(cdp, `({
      pass: document.getElementById('rsFeedback').className,
      debug: ThinkaRoboSoccer.getView().debug()
    })`);
    assert.ok(/pass/.test(ran.pass), 'level 3 solution still scores in 3D');
    await shot(cdp, 'cycle29-robo-soccer-3d-l3-run.png');

    await chrome.evaluate(cdp, 'ThinkaRoboSoccer.selectLevel(0); ThinkaRoboSoccer.loadSolution(); ThinkaRoboSoccer.runProgram();');
    await chrome.sleep(2000);
    const win = await chrome.evaluate(cdp, `({
      store: localStorage.getItem('thinkaRoboSoccer_progress') || '',
      report: localStorage.getItem('thinkaReport_robosoccer') || ''
    })`);
    assert.ok(win.store.indexOf('"1"') !== -1 || /"1":/.test(win.store), 'level 1 progress is saved');
    assert.ok(/Robo-Soccer/.test(win.report), 'parent report still saves');
    await shot(cdp, 'cycle29-robo-soccer-3d-win.png');

    await chrome.evaluate(cdp, 'ThinkaRoboSoccer.selectLevel(1)');
    await chrome.sleep(400);
    await shot(cdp, 'cycle29-robo-soccer-3d-l2-facing.png');

    await chrome.evaluate(cdp, 'ThinkaRoboSoccer.selectLevel(9)');
    await chrome.sleep(400);
    await shot(cdp, 'cycle29-robo-soccer-3d-l10.png');
    ok('browser: 3D pitch, smooth preview lines, level 3 goal, saved progress');
  } finally {
    await browser.close();
  }

  const flat = await chrome.launchChrome(W, H, GL_FLAGS);
  try {
    await chrome.go(flat.cdp, base + '/robosoccer.html?gl=0');
    await chrome.waitFor(flat.cdp, 'window.ThinkaRoboSoccer && document.querySelector("#rsStage canvas")', 15000);
    await chrome.sleep(500);
    const fb = await chrome.evaluate(flat.cdp, `({
      view: document.body.getAttribute('data-view'),
      phaser: document.getElementById('rsStage').getAttribute('data-phaser'),
      note: !document.getElementById('rsFlatNote').hidden
    })`);
    assert.strictEqual(fb.view, '2d', '?gl=0 uses the 2D pitch');
    assert.strictEqual(fb.phaser, 'ready', '2D fallback boots Phaser');
    assert.ok(fb.note, 'fallback tells the child it is the simple view');
    await chrome.evaluate(flat.cdp, 'ThinkaRoboSoccer.loadSolution(); ThinkaRoboSoccer.runProgram();');
    await chrome.sleep(1800);
    const fbWin = await chrome.evaluate(flat.cdp, 'document.getElementById("rsFeedback").className');
    assert.ok(/pass/.test(fbWin), '2D fallback can still score level 1');
    await shot(flat.cdp, 'cycle29-robo-soccer-2d-fallback.png');
    ok('browser: ?gl=0 fallback still plays and scores');
  } finally {
    await flat.close();
  }
}

(async () => {
  console.log('Cycle 29 Robo-Soccer 3D');
  staticChecks();
  levelChecks();
  const {server, base} = await startServer();
  try {
    await browserChecks(base);
  } finally {
    server.close();
  }
  console.log(passed + ' checks passed');
})().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
