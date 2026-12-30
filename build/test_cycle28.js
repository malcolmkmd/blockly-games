#!/usr/bin/env node
/**
 * Cycle 28: Bot Factory art, opening tutorial, basic colour words and
 * paint swatches; Puzzle Warm-Up illustrations, layout and lively matching.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle28.js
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
  '.jpg': 'image/jpeg', '.webp': 'image/webp'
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

function nodeChecks() {
  const BotFactory = require('../appengine/botfactory-phaser.js');
  const results = BotFactory.verifyAllLevels();
  assert.strictEqual(results.length, 12, 'Bot Factory still has 12 levels');
  results.forEach((r) => assert.ok(r.pass, 'Bot Factory L' + r.id + ' solution still wins'));
  const src = read('botfactory-phaser.js') + '\n' + read('botfactory.html');
  const visible = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/\bl:\s*'teal'|\bl:\s*'gold'|pick teal|pick gold|it is teal|gold box|teal box|Paint: teal|Paint: gold/i.test(visible),
      'Bot Factory child-facing paint words are basic colours');
  assert.ok(/l: 'green'/.test(src) && /l: 'yellow'/.test(src), 'green and yellow paint labels exist');
  assert.ok(/bf-swatch/.test(src), 'paint blocks show a colour swatch');
  assert.ok(/thinkaBotFactory_introDone/.test(src), 'opening tutorial progress key exists');
  assert.ok(/PAINT_CHOICES/.test(src), 'paint starts empty so the child chooses');
  const puzzle = read('puzzle-phaser.js');
  assert.ok(!/2 long legs/.test(puzzle), 'puzzle pieces no longer print the clue answer');
  ['lion', 'penguin', 'pangolin', 'ostrich', 'sensor', 'motor', 'battery', 'screen'].forEach((name) => {
    const file = path.join(ROOT, 'thinka-art', 'puzzle', name + '.png');
    assert.ok(fs.existsSync(file) && fs.statSync(file).size > 1000, name + ' illustration exists');
    assert.ok(puzzle.indexOf('thinka-art/puzzle/' + name + '.png') !== -1, name + ' illustration is loaded');
  });
  assert.ok(/thinka-art\/bot\/thinka-bot\.png/.test(puzzle), 'Puzzle uses the Thinka Bot art');
  const makefile = fs.readFileSync(path.join(REPO, 'Makefile'), 'utf8');
  assert.match(makefile, /node build\/test_cycle28\.js/);
  ok('levels stay solvable; colour words, swatches, intro key and puzzle art are in place');
}

async function browserChecks() {
  const server = await startStatic();
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chrome.launchChrome(W, H);
  const cdp = browser.cdp;
  await chrome.setViewport(cdp, W, H);
  try {
    await chrome.go(cdp, base + '/botfactory.html?intro=1');
    await chrome.waitFor(cdp, 'window.ThinkaBotFactory && ThinkaBotFactory.getState().ready', 15000);
    await chrome.sleep(500);
    let st = await chrome.evaluate(cdp, 'ThinkaBotFactory.getState()');
    assert.ok(st.intro, 'first visit can open the factory tour');
    const introPal = await chrome.evaluate(cdp, 'document.querySelectorAll("#bfPalette button").length');
    assert.ok(introPal >= 5, 'factory tour shows the building blocks');
    await shot(cdp, 'cycle28-botfactory-intro.png');

    await chrome.go(cdp, base + '/botfactory.html?intro=0');
    await chrome.waitFor(cdp, 'window.ThinkaBotFactory && ThinkaBotFactory.getState().ready', 15000);
    await chrome.sleep(500);
    const l1 = await chrome.evaluate(cdp, `(function(){
      var pal = [].map.call(document.querySelectorAll('#bfPalette button'), function(b){ return b.getAttribute('data-add'); });
      var text = document.body.innerText;
      var stats = document.querySelector('.bf-stats');
      return {pal: pal, teal: /\\bteal\\b/i.test(text), gold: /\\bgold\\b/i.test(text),
        stars: /Stars:/.test(text), target: /Target:/.test(text), blocks: /0 blocks/.test(text),
        statsHidden: !stats || stats.hidden || getComputedStyle(stats).display === 'none',
        scroll: document.documentElement.scrollHeight - innerHeight};
    })()`);
    assert.deepStrictEqual(l1.pal, ['paint'], 'Level 1 shows only the Paint block');
    assert.ok(!l1.teal && !l1.gold, 'Level 1 screen has no teal or gold words');
    assert.ok(!l1.stars && !l1.target && !l1.blocks, 'Level 1 hides star and block clutter');
    assert.ok(l1.statsHidden, 'star counter stays hidden');
    assert.ok(l1.scroll <= 2, 'Bot Factory Level 1 fits 1366x768');
    await shot(cdp, 'cycle28-botfactory-l1.png');

    await chrome.evaluate(cdp, 'ThinkaBotFactory.setProgram([{type:"paint",colour:"ember"}])');
    await chrome.sleep(200);
    const swatch = await chrome.evaluate(cdp, `(function(){
      var sw = document.querySelector('#bfProgram .bf-swatch');
      var sel = document.querySelector('#bfProgram select');
      return {sw: !!sw, bg: sw ? getComputedStyle(sw).backgroundColor : '', colour: sel ? sel.options[sel.selectedIndex].textContent : ''};
    })()`);
    assert.ok(swatch.sw, 'paint step shows a colour swatch');
    assert.strictEqual(swatch.colour, 'orange', 'paint drop-down uses the basic colour word');
    await shot(cdp, 'cycle28-botfactory-l1-mid.png');
    const win = await chrome.evaluate(cdp, 'ThinkaBotFactory.runBelt()');
    assert.ok(win.pass, 'Level 1 orange paint still wins');
    await chrome.sleep(500);
    await shot(cdp, 'cycle28-botfactory-l1-win.png');

    await chrome.evaluate(cdp, 'ThinkaBotFactory.loadLevel(2, false)');
    await chrome.sleep(250);
    const l3 = await chrome.evaluate(cdp, 'document.body.innerText');
    assert.ok(!/\bteal\b|\bgold\b/i.test(l3), 'Level 3 screen uses yellow, not gold');
    await shot(cdp, 'cycle28-botfactory-l3.png');

    const puzzleReady = fs.existsSync(path.join(ROOT, 'puzzle', 'generated', 'compressed.js')) ||
        fs.existsSync(path.join(ROOT, 'puzzle', 'generated', 'uncompressed.js'));
    if (!puzzleReady) {
      console.log('  (puzzle bundle missing; browser puzzle checks wait for make games)');
    } else {
      await chrome.go(cdp, base + '/puzzle.html?debug=1');
      await chrome.waitFor(cdp, 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready', 20000);
      await chrome.sleep(700);
      const pz = await chrome.evaluate(cdp, `(function(){
        var header = document.querySelector('header');
        var hr = header.getBoundingClientRect();
        var text = document.body.innerText;
        return {h: hr.height, top: hr.top, clipped: hr.bottom > innerHeight || hr.right > innerWidth,
          longLegs: /2 long legs/.test(text),
          scroll: document.documentElement.scrollHeight - innerHeight,
          art: !!ThinkaPuzzlePhaser.ROUNDS[0].items[0].art};
      })()`);
      assert.ok(pz.top >= 0 && !pz.clipped, 'Puzzle top bar stays on screen');
      assert.ok(!pz.longLegs, 'Puzzle does not print the clue answer on the piece');
      assert.ok(pz.art, 'Round 1 animals use illustration keys');
      assert.ok(pz.scroll <= 2, 'Puzzle fits 1366x768');
      await shot(cdp, 'cycle28-puzzle-r1.png');
      await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.solveNext()');
      await chrome.sleep(350);
      await shot(cdp, 'cycle28-puzzle-r1-mid.png');
      await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.completeRound()');
      await chrome.sleep(700);
      await shot(cdp, 'cycle28-puzzle-r1-win.png');
      await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.selectRound(2)');
      await chrome.sleep(400);
      await shot(cdp, 'cycle28-puzzle-r3.png');
    }
    ok('browser: Bot Factory Level 1 is colour-only with swatches; Puzzle layout and art load');
  } finally {
    browser.proc.kill();
    server.close();
  }
}

(async () => {
  nodeChecks();
  await browserChecks();
  console.log('cycle28: ' + passed + ' checks passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
