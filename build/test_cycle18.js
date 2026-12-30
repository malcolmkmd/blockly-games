#!/usr/bin/env node
/**
 * Cycle 18: more Thinka Quest levels, per-grade worlds, Cloud Hop platformer.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle18.js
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
  const key = M.byKey('market-key-and-door');
  assert.deepStrictEqual(key.grades, [4, 5, 6, 7, 8, 9], 'Key and door is Grades 4-9');
  assert.ok(M.LEVELS.length >= 120, 'many more levels: ' + M.LEVELS.length);
  assert.ok(M.sectionLevels('cloudhop').length >= 8, 'Cloud Hop has a playable set');
  assert.ok(M.sectionLevels('cloudhop').every((lv) => lv.mapType === 'platform2d'));
  for (const lv of M.sectionLevels('cloudhop')) {
    const res = P.simulate(lv, lv.solution);
    assert.ok(res.pass, lv.key + ' platformer solution wins: ' + res.reason);
  }
  const young = M.worldsForGrade(1, false).map((s) => s.id);
  assert.deepStrictEqual(young, ['karoo', 'fynbos', 'tidepool', 'depot', 'cloudhop']);
  assert.ok(M.worldsForGrade(3, false).every((s) => young.indexOf(s.id) !== -1));
  const older = M.worldsForGrade(5, false).map((s) => s.id);
  assert.ok(older.indexOf('firefly') !== -1 && older.indexOf('safari') !== -1);
  assert.ok(older.indexOf('market') !== -1 && older.indexOf('space') !== -1);
  assert.ok(M.worldsForGrade(1, false).every((s) => s.id !== 'firefly' && s.id !== 'robotlab'));
  const bands = M.worldsByBand();
  assert.strictEqual(bands.length, 3);
  assert.ok(bands[0].worlds.indexOf('Karoo Trails') !== -1);
  assert.ok(bands[0].worlds.indexOf('Firefly Veld') === -1);
  const loops = fs.readFileSync(path.join(ROOT, 'lessons', 'loops.js'), 'utf8');
  assert.match(loops, /tidepool-two-stars/);
  assert.doesNotMatch(loops, /safari-loop-in-a-loop/);
  const lv = M.byKey('tidepool-two-stars');
  assert.ok(lv.grades.indexOf(3) !== -1, 'Grade 3 Week 7 opens a Tidepool level they can play');
  const checked = Q.checkAll();
  assert.ok(checked.results.every((r) => !r.errors.length), 'every level still wins');
  ok('Key and door is Grades 4-9; Grades 1-3 see Term 1 worlds and Cloud Hop; later worlds stay for Grades 4-9; platformer solutions win; ' + M.LEVELS.length + ' levels checked');
}

async function browserChecks() {
  const server = await startStatic();
  const base = 'http://127.0.0.1:' + server.address().port;
  const launched = await chrome.launchChrome(W, H, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']);
  const cdp = launched.cdp || launched;
  try {
    console.log('  … Grade 2 map');
    await chrome.go(cdp, base + '/quest.html?grade=2');
    await chrome.waitFor(cdp, 'window.ThinkaQuestMap && ThinkaQuestMap.state().sections.length', 10000);
    let s = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
    assert.deepStrictEqual(s.sections.map((x) => x.id), ['karoo', 'fynbos', 'tidepool', 'depot', 'cloudhop']);
    assert.ok(s.hidden.indexOf('firefly') !== -1 && s.hidden.indexOf('safari') !== -1);
    assert.ok(s.sh <= H, 'Grade 2 map has no scroll');
    await shot(cdp, 'cycle18-map-grade2.png');

    await chrome.go(cdp, base + '/quest.html?grade=6');
    await chrome.waitFor(cdp, 'window.ThinkaQuestMap && ThinkaQuestMap.state().sections.length > 5', 10000);
    s = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
    assert.ok(s.sections.some((x) => x.id === 'firefly') && s.sections.some((x) => x.id === 'market'));
    await shot(cdp, 'cycle18-map-grade6.png');

    await chrome.go(cdp, base + '/quest.html?section=karoo&grade=2');
    await chrome.waitFor(cdp, "ThinkaQuestMap.state().view === 'section'", 5000);
    await shot(cdp, 'cycle18-picker-karoo-grade2.png');

    await chrome.go(cdp, base + '/quest.html?section=firefly&grade=2');
    await chrome.waitFor(cdp, "ThinkaQuestMap.state().view === 'map'", 5000);

    await chrome.go(cdp, base + '/maze3d.html?id=cloudhop-little-hop&grade=2&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'cloudhop-little-hop'", 15000);
    const plat = await chrome.evaluate(cdp, 'ThinkaMaze3D.state()');
    assert.strictEqual(plat.view.mode, 'platform');
    await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
    await chrome.waitFor(cdp, 'ThinkaMaze3D.state().last && ThinkaMaze3D.state().last.pass', 15000);
    await shot(cdp, 'cycle18-platformer-play.png');

    await chrome.go(cdp, base + '/maze3d.html?id=karoo-short-hop&grade=2&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'karoo-short-hop'", 15000);
    await shot(cdp, 'cycle18-level-grade2.png');

    await chrome.go(cdp, base + '/maze3d.html?id=karoo-zigzag-path&grade=6&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'karoo-zigzag-path'", 15000);
    await shot(cdp, 'cycle18-level-grade6.png');

    await cdp.send('Page.navigate', {url: base + '/maze3d.html?id=firefly-until-the-flag&grade=2&fly=0'});
    const end = Date.now() + 15000;
    let back = false;
    while (Date.now() < end && !back) {
      try { back = await chrome.evaluate(cdp, "/quest\\.html/.test(location.pathname)"); } catch (e) { back = false; }
      if (!back) await chrome.sleep(150);
    }
    assert.ok(back, 'a Grade 2 child opening Firefly returns to the map');

    await chrome.go(cdp, base + '/live.html');
    await chrome.evaluate(cdp, "sessionStorage.setItem('thinkaTeacherDash','1'); 1");
    await chrome.go(cdp, base + '/live.html');
    await chrome.waitFor(cdp, "document.getElementById('liveQuest')", 10000);
    await chrome.evaluate(cdp, "document.getElementById('liveTabActivities').click(); document.getElementById('liveQuest').click(); 1");
    await chrome.waitFor(cdp, "document.getElementById('liveQuestGrades') && document.getElementById('liveQuestGrades').textContent.indexOf('Grades 1') !== -1", 8000);
    const dash = await chrome.evaluate(cdp, "document.getElementById('liveQuestGrades').innerText");
    assert.match(dash, /Grades 1–3/);
    assert.match(dash, /Karoo Trails/);
    assert.doesNotMatch(dash.split('Grades 4')[0], /Firefly Veld/);
    await chrome.evaluate(cdp, "document.getElementById('liveQuestGrades').scrollIntoView({block:'center'}); 1");
    await shot(cdp, 'cycle18-teacher-quest-grades.png');
    ok('browser: Grade 2 map hides later worlds, Grade 6 sees them, Cloud Hop plays and wins, a Grade 2 child cannot open Firefly, Teacher panel names worlds per grade');
  } finally {
    await launched.close();
    server.close();
  }
}

(async () => {
  console.log('Cycle 18 tests');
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
