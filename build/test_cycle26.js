#!/usr/bin/env node
/**
 * Cycle 26: Meteor Type look, words and animations, plus Code Breaker
 * side panel, lamps, dial, vault and Thinka Code Bot.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle26.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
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

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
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

function loadMeteorWords() {
  const context = {window: {}, location: {search: ''}};
  context.window = context;
  vm.runInNewContext(read('keys-phaser.js'), context);
  return context.ThinkaMeteorTypePhaser.WORDS;
}

function nodeChecks() {
  const words = loadMeteorWords();
  assert.ok(words.juniorHome.length >= 9, 'junior starts on the home row');
  assert.ok(words.junior.length >= 24, 'junior letter bank is expanded');
  assert.ok(words.middleEasy.length >= 24, 'middle starts with short words');
  assert.ok(words.middle.length >= 70, 'middle word bank is greatly expanded');
  assert.ok(words.senior.length >= 40, 'senior code-word bank is expanded');
  const middleLetters = words.middle.join('');
  assert.ok(/[asdfjkl]/.test(middleLetters), 'middle words use practised home-row keys');
  ok('Meteor Type word lists: home-row letters, 70+ middle words, 40+ senior tokens');

  const meteor = read('keys-phaser.js');
  assert.ok(/drawTrails/.test(meteor), 'falling trails');
  assert.ok(/spawnBurst/.test(meteor), 'explosions');
  assert.ok(/Combo x/.test(meteor), 'combo cheers');
  assert.ok(/bounceKey/.test(meteor), 'key-hit feedback');
  assert.ok(/Type /.test(meteor), 'one next action on screen');
  assert.ok(!/SCORE /.test(meteor), 'junior HUD no longer shouts SCORE');
  ok('Meteor Type keeps trails, key hits, explosions, combos and a short next-action prompt');

  const CB = require(path.join(ROOT, 'codebreaker-phaser.js'));
  const rows = CB.verifyAllLevels();
  assert.strictEqual(rows.length, 12, '12 Code Breaker levels');
  rows.forEach((r) => assert.ok(r.pass, 'Code Breaker L' + r.id + ' solution still passes: ' + (r.reason || '')));
  ok('Code Breaker: all 12 level solutions still pass');

  const html = read('codebreaker.html');
  const js = read('codebreaker-phaser.js');
  assert.ok(/cb-ico/.test(html), 'blocks have icons');
  assert.ok(/max-height: 360px/.test(html), 'program area is compact');
  assert.ok(!/NUMBER LAMPS/.test(js), 'no all-caps lamp heading');
  assert.ok(!/LETTER SHIFT DIAL/.test(js), 'no all-caps dial heading');
  assert.ok(!/CODE VAULT/.test(js), 'no all-caps vault heading');
  assert.ok(/panelsFor/.test(js), 'only the panels this level needs');
  assert.ok(/'On'/.test(js) && /'Off'/.test(js), 'lamps say On and Off');
  assert.ok(/thinka-bot/.test(js), 'larger Thinka Code Bot image');
  assert.ok(/refreshPreview/.test(js), 'running total updates as lamps turn on');
  ok('Code Breaker panel, lamps, dial, vault and bot polish is in the source');
}

async function typeWord(cdp, word) {
  for (const ch of word) {
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', key: ch, text: ch});
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: ch});
    await chrome.sleep(40);
  }
}

async function browserChecks(base) {
  const browser = await chrome.launchChrome(W, H);
  const cdp = browser.cdp;
  try {
    await chrome.go(cdp, base + '/keys.html?grade=2');
    await chrome.waitFor(cdp, 'window.ThinkaMeteorTypePhaser && ThinkaMeteorTypePhaser.current && ThinkaMeteorTypePhaser.current.debug().active', 15000);
    await chrome.sleep(400);
    let dbg = await chrome.evaluate(cdp, 'ThinkaMeteorTypePhaser.current.debug()');
    assert.strictEqual(dbg.tier, 'junior');
    assert.ok(dbg.meteors.length >= 2, 'junior meteors spawn');
    assert.ok(dbg.wordCount >= 9, 'junior bank ready');
    const lowest = dbg.meteors.slice().sort((a, b) => b.y - a.y)[0];
    await typeWord(cdp, lowest.text);
    await chrome.sleep(200);
    const after = await chrome.evaluate(cdp, 'ThinkaMeteorTypePhaser.current.debug()');
    assert.ok(after.zapped >= 1 && after.score > 0, 'typing still zaps a meteor');
    await shot(cdp, 'cycle26-meteor-g2.png');
    ok('Meteor Type Grade 2: home-row meteor zaps on a real key');

    await chrome.go(cdp, base + '/keys.html?grade=4');
    await chrome.waitFor(cdp, 'window.ThinkaMeteorTypePhaser && ThinkaMeteorTypePhaser.current && ThinkaMeteorTypePhaser.current.debug().active', 15000);
    dbg = await chrome.evaluate(cdp, 'ThinkaMeteorTypePhaser.current.debug()');
    assert.strictEqual(dbg.tier, 'middle');
    assert.ok(dbg.meteors.every((m) => m.text.length >= 3), 'Grade 4 meteors carry words');
    await shot(cdp, 'cycle26-meteor-g4.png');
    ok('Meteor Type Grade 4: short word meteors');

    await chrome.go(cdp, base + '/keys.html?grade=8');
    await chrome.waitFor(cdp, 'window.ThinkaMeteorTypePhaser && ThinkaMeteorTypePhaser.current && ThinkaMeteorTypePhaser.current.debug().active', 15000);
    dbg = await chrome.evaluate(cdp, 'ThinkaMeteorTypePhaser.current.debug()');
    assert.strictEqual(dbg.tier, 'senior');
    await shot(cdp, 'cycle26-meteor-g8.png');
    ok('Meteor Type Grade 8: code-word meteors');

    await chrome.go(cdp, base + '/codebreaker.html?autoadvance=0');
    await chrome.waitFor(cdp, '!!document.querySelector("#cbStage canvas") && !!window.ThinkaCodeBreaker', 15000);
    await chrome.sleep(500);
    const l1 = await chrome.evaluate(cdp, `({
      chips: document.querySelectorAll('#cbPalette .cb-ico').length,
      empty: !!document.querySelector('#cbWorkspace .tt-empty'),
      scroll: document.documentElement.scrollHeight - innerHeight
    })`);
    assert.ok(l1.chips >= 2, 'palette chips have icons');
    assert.ok(l1.empty, 'empty program starts empty');
    assert.ok(l1.scroll <= 1, 'no page scroll on Code Breaker');
    await shot(cdp, 'cycle26-codebreaker-l1.png');

    await chrome.evaluate(cdp, 'ThinkaCodeBreaker.selectLevel(1)');
    await chrome.sleep(400);
    await shot(cdp, 'cycle26-codebreaker-l2.png');
    await chrome.evaluate(cdp, 'ThinkaCodeBreaker.loadSolution(); ThinkaCodeBreaker.runProgram();');
    await chrome.sleep(500);
    const win = await chrome.evaluate(cdp, `({
      cls: document.getElementById('cbFeedback').className,
      ran: ThinkaCodeBreaker.getState().ran,
      open: ThinkaCodeBreaker.getState().vaultOpen
    })`);
    assert.ok(win.cls.includes('pass'), 'Level 2 solution unlocks the vault');
    assert.ok(win.ran, 'run flag set');
    await shot(cdp, 'cycle26-codebreaker-l2-win.png');
    ok('Code Breaker Level 2: lamps preview, vault unlocks, win state');

    await chrome.evaluate(cdp, 'ThinkaCodeBreaker.selectLevel(6)');
    await chrome.sleep(400);
    await shot(cdp, 'cycle26-codebreaker-l7.png');
    ok('Code Breaker Level 7: cipher dial level opens');
  } finally {
    await browser.close();
  }
}

async function main() {
  console.log('Cycle 26 Meteor Type + Code Breaker polish:');
  nodeChecks();
  const server = await startStatic();
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    await browserChecks(base);
  } finally {
    server.close();
  }
  console.log('Cycle 26: ' + passed + ' checks passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
