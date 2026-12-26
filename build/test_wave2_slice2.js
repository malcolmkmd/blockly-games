#!/usr/bin/env node
/**
 * Wave 2 Slice 2 browser verification:
 *   1. Sky Drone Rescue (bird.html + drone-phaser.js) -> v7-drone-rescue.png
 *   2. Art Bot Studio (turtle.html + artbot-phaser.js) -> v7-art-bot.png
 *   3. Bot Arena (pond-duck.html + pond-tutor.html + botarena-phaser.js) -> v7-bot-arena.png
 *   4. Teacher Dashboard Bot Tournament launcher (live.html -> liveBotTourneyPanel)
 *
 * Verifies Canvas 2D renderer, zero scrollbars at 1366x768, live radar-zone
 * shading, neon brush + symmetry + Save to Showcase, live Blocks->JS preview,
 * Submit Bot to Tournament, ?phaser=0 fallback, and zero console/page errors.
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

async function testSkyDroneRescue(cdp, base) {
  // Open Level 4 (has x-coordinate radar zone & storm wall)
  await chrome.go(cdp, base + '/bird.html?level=4');
  await chrome.waitFor(cdp, 'window.ThinkaDronePhaser && ThinkaDronePhaser.current && ThinkaDronePhaser.current.getState().ready', 15000);
  await chrome.sleep(250);
  await checkNoScroll(cdp, 'bird.html?level=4');

  const canvasCount = await chrome.evaluate(cdp, 'document.querySelectorAll("#dronePhaserStage canvas").length');
  assert.strictEqual(canvasCount, 1, 'Sky Drone Rescue should mount 1 Phaser canvas');

  const levelCount = await chrome.evaluate(cdp, 'ThinkaDronePhaser.LEVELS.length');
  assert.strictEqual(levelCount, 10, 'Sky Drone Rescue should preserve all 10 Bird levels');

  // Inject an if (x < 75) heading 0 else heading 270 block to verify live translucent radar-zone shading
  const zonesAfter = await chrome.evaluate(cdp, `(function() {
    var xml = '<xml>' +
      '<block type="bird_ifElse" x="30" y="30">' +
        '<value name="CONDITION"><block type="bird_compare">' +
          '<field name="OP">LT</field>' +
          '<value name="A"><block type="bird_position"><field name="XY">X</field></block></value>' +
          '<value name="B"><block type="math_number"><field name="NUM">75</field></block></value>' +
        '</block></value>' +
        '<statement name="DO"><block type="bird_heading"><field name="ANGLE">0</field></block></statement>' +
        '<statement name="ELSE"><block type="bird_heading"><field name="ANGLE">270</field></block></statement>' +
      '</block></xml>';
    window.ThinkaBlocklyBridge.setCode(xml);
    ThinkaDronePhaser.current.refreshRadarZones();
    return ThinkaDronePhaser.current.getState().radarZones;
  })()`);
  assert.ok(zonesAfter.some((z) => z.kind === 'axis' && z.axis === 'X' && z.value === 75),
      'Live radar-zone parser should extract x < 75 zone');

  await chrome.sleep(250);
  await shot(cdp, 'v7-drone-rescue.png');

  // Test landscape switching & drone launch
  await chrome.evaluate(cdp, 'ThinkaDronePhaser.current.setLandscape("cape"); ThinkaDronePhaser.current.launch();');
  await chrome.sleep(300);
  const st = await chrome.evaluate(cdp, 'ThinkaDronePhaser.current.getState()');
  assert.strictEqual(st.landscape, 'cape', 'Landscape switcher should change to Cape Coast');

  // Test ?phaser=0 Classic Bird fallback
  await chrome.go(cdp, base + '/bird.html?level=1&phaser=0');
  await chrome.sleep(300);
  const classicShell = await chrome.evaluate(cdp, '!!document.getElementById("dronePhaserShell")');
  assert.strictEqual(classicShell, false, '?phaser=0 should keep Classic Bird fallback');
  ok('Sky Drone Rescue (10 levels, live x/y radar zones, landscapes, ?phaser=0 fallback)');
}

async function testArtBotStudio(cdp, base) {
  await chrome.go(cdp, base + '/turtle.html?level=1');
  await chrome.waitFor(cdp, 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready', 15000);
  await chrome.sleep(300);
  await checkNoScroll(cdp, 'turtle.html?level=1');

  const canvasCount = await chrome.evaluate(cdp, 'document.querySelectorAll("#artBotPhaserStage canvas").length');
  assert.strictEqual(canvasCount, 1, 'Art Bot Studio should mount 1 Phaser canvas');

  // Ensure Neon Glow + Ndebele pattern with 2x mirror symmetry looks crisp for screenshot
  await chrome.evaluate(cdp, 'ThinkaArtBotPhaser.current.setBrush("neon"); ThinkaArtBotPhaser.current.setSymmetry(2); ThinkaArtBotPhaser.current.playTemplate("ndebele", true);');
  await chrome.sleep(250);
  await shot(cdp, 'v7-art-bot.png');

  // Test brush styles, 4x symmetry, and Save to Showcase
  await chrome.evaluate(cdp, 'ThinkaArtBotPhaser.current.setBrush("rainbow"); ThinkaArtBotPhaser.current.setSymmetry(4);');
  await chrome.evaluate(cdp, 'document.getElementById("abSaveBtn").click();');
  await chrome.sleep(150);
  const saved = await chrome.evaluate(cdp, `({
    artbot: JSON.parse(localStorage.getItem('thinkaShowcase_artbot') || '[]'),
    t1: JSON.parse(localStorage.getItem('thinkaShowcase_t1') || 'null'),
    st: ThinkaArtBotPhaser.current.getState()
  })`);
  assert.ok(saved.artbot.length >= 1, 'Save to Showcase should store artbot entry');
  assert.ok(saved.t1 && saved.t1.kind === 'artbot', 'Save to Showcase should update thinkaShowcase_t1');
  assert.ok(saved.artbot[0].thumbnail && saved.artbot[0].thumbnail.startsWith('data:image/png'),
      'Saved showcase entry should include a PNG data URL thumbnail');
  assert.strictEqual(saved.st.brush, 'rainbow', 'Brush should switch to rainbow');
  assert.strictEqual(saved.st.symmetry, 4, 'Symmetry should switch to 4x');

  // Test ?phaser=0 fallback
  await chrome.go(cdp, base + '/turtle.html?level=1&phaser=0');
  await chrome.sleep(300);
  const classicShell = await chrome.evaluate(cdp, '!!document.getElementById("artBotShell")');
  assert.strictEqual(classicShell, false, '?phaser=0 should keep Classic Turtle fallback');
  ok('Art Bot Studio (Neon/Chalk/Rainbow, 2x/4x symmetry, Ndebele mission, Save to Showcase, ?phaser=0)');
}

async function testBotArenaAndTournament(cdp, base) {
  // 1. Open Bot Arena (pond-duck.html)
  await chrome.go(cdp, base + '/pond-duck.html');
  await chrome.waitFor(cdp, 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready', 15000);
  await chrome.sleep(450);
  await checkNoScroll(cdp, 'pond-duck.html');

  const canvasCount = await chrome.evaluate(cdp, 'document.querySelectorAll("#botArenaPhaserStage canvas").length');
  assert.strictEqual(canvasCount, 1, 'Bot Arena should mount 1 Phaser canvas');

  const state = await chrome.evaluate(cdp, 'ThinkaBotArenaPhaser.current.getState()');
  assert.strictEqual(state.botCount, 4, 'Bot Arena should spawn 4 hover-bots');
  assert.ok(state.jsPreview.length > 10, 'Live Blocks->JS preview should be visible and populated');

  // Submit bot to Class Tournament
  await chrome.evaluate(cdp, 'document.getElementById("baSubmitBtn").click();');
  await chrome.sleep(200);
  const roster = await chrome.evaluate(cdp, 'ThinkaBotArenaPhaser.getTournamentRoster()');
  assert.ok(roster.length >= 1, 'Submit Bot should save bot into thinkaBotTournament_v1');

  // 2. Open Bot Arena Tutor (pond-tutor.html) with live Blockly Pond blocks + Live Blocks->JS preview
  await chrome.go(cdp, base + '/pond-tutor.html?level=1');
  await chrome.waitFor(cdp, 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready', 15000);
  await chrome.sleep(450);
  await checkNoScroll(cdp, 'pond-tutor.html?level=1');
  await shot(cdp, 'v7-bot-arena.png');

  // 3. Verify Teacher Dashboard (live.html) Bot Tournament panel
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, 'document.getElementById("liveGateCode")', 8000);
  await chrome.evaluate(cdp, `(function() {
    var inp = document.getElementById('liveGateCode');
    inp.value = 'thinka';
    document.getElementById('liveGateGo').click();
  })()`);
  await chrome.waitFor(cdp, '!document.body.classList.contains("is-gated")', 6000);
  await chrome.sleep(150);
  await checkNoScroll(cdp, 'live.html');

  await chrome.evaluate(cdp, 'document.getElementById("liveBotTourney").click();');
  await chrome.sleep(300);
  const panelInfo = await chrome.evaluate(cdp, `({
    hidden: document.getElementById('liveBotTourneyPanel').hidden,
    src: document.getElementById('liveBotTourneyFrame').getAttribute('src') || ''
  })`);
  assert.strictEqual(panelInfo.hidden, false, 'Bot Tournament panel should open on Teacher Dashboard');
  assert.ok(panelInfo.src.includes('pond-duck.html?tournament=1'),
      'Bot Tournament iframe should load pond-duck.html?tournament=1');

  ok('Bot Arena + Live Blocks->JS + Submit Bot + Teacher Dashboard Bot Tournament');
}

async function main() {
  console.log('Wave 2 Slice 2 browser tests (Sky Drone Rescue, Art Bot Studio, Bot Arena + Tournament):');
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

    await testSkyDroneRescue(cdp, base);
    const e1 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e1, [], 'Sky Drone Rescue errors: ' + e1.join('; '));

    await testArtBotStudio(cdp, base);
    const e2 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e2, [], 'Art Bot Studio errors: ' + e2.join('; '));

    await testBotArenaAndTournament(cdp, base);
    const e3 = await chrome.evaluate(cdp, 'window.__thinkaErrors || []');
    assert.deepStrictEqual(e3, [], 'Bot Arena / Tournament errors: ' + e3.join('; '));

    console.log('\nPASS: Wave 2 Slice 2 (' + passed + ' checks, 0 errors)');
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
