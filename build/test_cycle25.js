#!/usr/bin/env node
/**
 * Cycle 25: Grade 1 friendly enemies, Pop, longer Cloud Hop levels.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle25.js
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
};

const M = require(path.join(ROOT, 'maze3d', 'levels.js'));
const P = require(path.join(ROOT, 'maze3d', 'platform.js'));
const S = require(path.join(ROOT, 'common', 'quest_surprise.js'));
const Q = require('./quest_check.js');

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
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
  assert.strictEqual(M.LEVELS.length, 153, '153 levels: ' + M.LEVELS.length);
  const hello = M.byKey('tidepool-hello-crab');
  assert.deepStrictEqual(hello.grades, [1], 'Grade 1 sees the crab hello');
  assert.ok(hello.foes && hello.foes.length, 'hello crab has a friend');
  assert.ok(M.simulate(hello, hello.solution).pass, 'hello crab solution wins');
  const wait = M.byKey('tidepool-one-wait');
  assert.deepStrictEqual(wait.grades, [1]);
  assert.ok(M.simulate(wait, wait.solution).pass, 'Grade 1 wait wins');
  const puff = M.byKey('cloudhop-puff-hello');
  assert.deepStrictEqual(puff.grades, [1]);
  assert.ok(P.simulate(puff, puff.solution).pass, 'Grade 1 puff hello wins');

  const pop = M.byKey('fynbos-pop-hello');
  assert.ok(pop.orbs && pop.orbs.length, 'Pop intro has an orb');
  assert.ok(pop.palette.indexOf('pop') !== -1, 'Pop intro gives the Pop block');
  assert.ok(M.simulate(pop, pop.solution).pass, 'Pop intro wins');
  assert.ok(!M.simulate(pop, [{type: 'forward'}, {type: 'forward'}, {type: 'forward'}, {type: 'forward'}, {type: 'forward'}, {type: 'forward'}]).pass,
    'walking without Pop hits the friend');

  const combo = M.byKey('market-freeze-pop');
  assert.ok(combo.orbs && combo.bubbles && combo.foes.length === 2, 'combo has Pop, Freeze and two friends');
  assert.ok(M.simulate(combo, combo.solution).pass, 'Freeze and Pop combo wins');

  const ridge = M.byKey('cloudhop-long-ridge');
  assert.ok(P.simulate(ridge, ridge.solution).pass, 'long Cloud Hop ridge wins');
  const hop = M.byKey('cloudhop-pop-and-hop');
  assert.ok(P.simulate(hop, hop.solution).pass, 'Cloud Hop Pop and hop wins');

  const young = M.worldsForGrade(1, false).map((s) => s.id);
  assert.deepStrictEqual(young, ['karoo', 'fynbos', 'tidepool', 'depot', 'cloudhop']);
  const grade1 = M.LEVELS.filter((lv) => lv.grades && lv.grades.indexOf(1) !== -1);
  grade1.forEach((lv) => {
    assert.ok(['karoo', 'fynbos', 'tidepool', 'depot', 'cloudhop'].indexOf(lv.theme) !== -1,
      lv.key + ' stays in a Grades 1-3 world');
  });

  const issues = [];
  Q.checkSurprises(issues);
  assert.deepStrictEqual(issues, [], 'every surprise badge is earnable: ' + JSON.stringify(issues));
  ['surprise-tidepool-hello', 'surprise-fynbos-pop', 'surprise-cloudhop-ridge'].forEach((id) => {
    const badge = S.byId(id);
    assert.ok(badge, id);
    const lv = M.byKey(badge.level);
    const rules = lv.mapType === 'platform2d' ? P : M;
    const program = S.parseProof(badge.proof);
    const res = rules.simulate(lv, program);
    assert.ok(res.pass, id + ' proof wins');
    assert.ok(S.earnedOnRun(lv, program, res, {runs: 1}).some((b) => b.id === id), id + ' is earned');
  });

  const checked = Q.checkAll();
  assert.ok(checked.results.every((r) => !r.errors.length), 'every level still wins');
  ok('Grade 1 friends, Pop, combo, Cloud Hop and surprise proofs win through the game rules; ' + M.LEVELS.length + ' levels');
}

async function browserChecks() {
  const server = await startStatic();
  const base = 'http://127.0.0.1:' + server.address().port;
  const launched = await chrome.launchChrome(W, H, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']);
  const cdp = launched.cdp || launched;
  try {
    await chrome.go(cdp, base + '/maze3d.html?id=tidepool-hello-crab&grade=1&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'tidepool-hello-crab'", 20000);
    const intro = await chrome.evaluate(cdp, `({
      young: document.body.classList.contains('m3-young'),
      mission: (document.querySelector('.tt-mission, .m3-mission, #m3Story') || {}).innerText || document.body.innerText,
      w: innerWidth, h: innerHeight
    })`);
    assert.ok(intro.young, 'Grade 1 uses the young layout');
    assert.deepStrictEqual([intro.w, intro.h], [W, H]);
    const youngUi = await chrome.evaluate(cdp, `({
      targetHidden: getComputedStyle(document.getElementById('m3Target')).display === 'none',
      mission: document.body.innerText
    })`);
    assert.ok(youngUi.targetHidden, 'Grade 1 hides the block counter');
    await shot(cdp, 'cycle25-grade1-enemy.png');

    await chrome.go(cdp, base + '/maze3d.html?id=fynbos-pop-hello&grade=2&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'fynbos-pop-hello'", 20000);
    await shot(cdp, 'cycle25-pop-collect.png');
    await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
    await chrome.waitFor(cdp, "ThinkaMaze3D.state().view && ThinkaMaze3D.state().view.anim === 'pop'", 15000);
    await shot(cdp, 'cycle25-pop-use.png');
    await chrome.waitFor(cdp, 'ThinkaMaze3D.state().last && ThinkaMaze3D.state().last.pass', 25000);

    await chrome.go(cdp, base + '/maze3d.html?id=cloudhop-long-ridge&grade=2&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'cloudhop-long-ridge'", 20000);
    await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
    await chrome.waitFor(cdp, "ThinkaMaze3D.state().view && ThinkaMaze3D.state().view.anim === 'jump'", 10000);
    await shot(cdp, 'cycle25-cloudhop-ridge.png');
    await chrome.waitFor(cdp, 'ThinkaMaze3D.state().last && ThinkaMaze3D.state().last.pass', 25000);

    await chrome.go(cdp, base + '/maze3d.html?id=space-pop-deck&grade=6&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'space-pop-deck'", 20000);
    await shot(cdp, 'cycle25-space-pop.png');

    await chrome.go(cdp, base + '/quest.html?grade=2');
    await chrome.waitFor(cdp, 'window.ThinkaQuestMap && ThinkaQuestMap.state().sections.length === 5', 10000);
    const map2 = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
    assert.ok(map2.sh <= H, 'Grade 2 map has no scroll');
    await shot(cdp, 'cycle25-map-grade2.png');

    await chrome.go(cdp, base + '/quest.html?grade=6');
    await chrome.waitFor(cdp, 'window.ThinkaQuestMap && ThinkaQuestMap.state().sections.length >= 8', 10000);
    await shot(cdp, 'cycle25-map-grade6.png');
    ok('browser: Grade 1 enemy, Pop, Cloud Hop ridge, Space Pop, Grade 2 and Grade 6 maps');
  } finally {
    await launched.close();
    server.close();
  }
}

(async () => {
  console.log('Cycle 25 tests');
  nodeChecks();
  if (process.env.SKIP_BROWSER) {
    console.log(passed + ' checks (browser skipped)');
    return;
  }
  await browserChecks();
  console.log(passed + ' checks passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
