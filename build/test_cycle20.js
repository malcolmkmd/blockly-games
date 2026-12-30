#!/usr/bin/env node
/**
 * Cycle 20: Thinka Quest enemies and Freeze, Cloud Hop art, Grade 1-3 map,
 * Teacher Quest panel.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle20.js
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
  assert.ok(M.LEVELS.length >= 135, '135 levels: ' + M.LEVELS.length);
  const wait = M.byKey('tidepool-crab-wait');
  assert.ok(wait.foes && wait.foes.length, 'crab wait has a foe');
  assert.ok(M.simulate(wait, wait.solution).pass, 'wait solution wins');
  assert.ok(!M.simulate(wait, [{type: 'forward'}, {type: 'forward'}, {type: 'forward'}, {type: 'forward'}, {type: 'forward'}, {type: 'forward'}]).pass,
    'walking without Wait hits the crab');
  const freeze = M.byKey('tidepool-bubble-freeze');
  assert.ok(freeze.bubbles && freeze.bubbles.length, 'freeze level has a bubble');
  assert.ok(M.simulate(freeze, freeze.solution).pass, 'freeze solution wins');
  const hop = M.byKey('cloudhop-wait-puff');
  assert.ok(P.simulate(hop, hop.solution).pass, 'Cloud Hop freeze wins');
  const young = M.worldsForGrade(1, false).map((s) => s.id);
  assert.deepStrictEqual(young, ['karoo', 'fynbos', 'tidepool', 'depot', 'cloudhop']);
  const checked = Q.checkAll();
  assert.ok(checked.results.every((r) => !r.errors.length), 'every level still wins');
  ok('enemies, Wait and Freeze win through the game rules; Grades 1-3 worlds stay the same; ' + M.LEVELS.length + ' levels checked');
}

async function browserChecks() {
  const server = await startStatic();
  const base = 'http://127.0.0.1:' + server.address().port;
  const launched = await chrome.launchChrome(W, H, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']);
  const cdp = launched.cdp || launched;
  try {
    await chrome.go(cdp, base + '/maze3d.html?id=tidepool-crab-wait&grade=2&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'tidepool-crab-wait'", 15000);
    await shot(cdp, 'cycle20-enemy-intro.png');

    await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
    await chrome.waitFor(cdp, 'ThinkaMaze3D.state().view && ThinkaMaze3D.state().view.anim', 8000).catch(() => {});
    await shot(cdp, 'cycle20-enemy-mid.png');
    await chrome.waitFor(cdp, 'ThinkaMaze3D.state().last && ThinkaMaze3D.state().last.pass', 20000);

    await chrome.go(cdp, base + '/maze3d.html?id=tidepool-bubble-freeze&grade=3&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'tidepool-bubble-freeze'", 15000);
    await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
    await chrome.waitFor(cdp, 'ThinkaMaze3D.state().last && ThinkaMaze3D.state().last.pass', 20000);
    await shot(cdp, 'cycle20-ability-use.png');

    await chrome.go(cdp, base + '/maze3d.html?id=cloudhop-little-hop&grade=2&fly=0&fast=1');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'cloudhop-little-hop'", 15000);
    await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
    await chrome.waitFor(cdp, "ThinkaMaze3D.state().view && ThinkaMaze3D.state().view.anim === 'jump'", 8000);
    await shot(cdp, 'cycle20-cloudhop-jump.png');
    await chrome.waitFor(cdp, 'ThinkaMaze3D.state().last && ThinkaMaze3D.state().last.pass', 15000);

    await chrome.go(cdp, base + '/quest.html?grade=2');
    await chrome.waitFor(cdp, 'window.ThinkaQuestMap && ThinkaQuestMap.state().sections.length === 5', 10000);
    const map = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
    assert.ok(map.sh <= H, 'Grade 2 map has no scroll');
    await shot(cdp, 'cycle20-map-grade2.png');

    await chrome.go(cdp, base + '/live.html');
    await chrome.evaluate(cdp, "sessionStorage.setItem('thinkaTeacherDash','1'); 1");
    await chrome.go(cdp, base + '/live.html');
    await chrome.waitFor(cdp, "document.getElementById('liveQuest')", 10000);
    await chrome.evaluate(cdp, "document.getElementById('liveTabActivities').click(); document.getElementById('liveQuest').click(); 1");
    await chrome.waitFor(cdp, "document.getElementById('liveQuestPanel') && !document.getElementById('liveQuestPanel').hidden", 8000);
    const panel = await chrome.evaluate(cdp, `(() => {
      const p = document.getElementById('liveQuestPanel');
      const title = document.getElementById('liveQuestTitle');
      const banner = document.getElementById('liveOffline');
      const pr = p.getBoundingClientRect();
      const tr = title.getBoundingClientRect();
      return {top: pr.top, titleTop: tr.top, titleBottom: tr.bottom, panelH: pr.height,
        bannerHidden: banner.hidden, overflow: p.scrollHeight - p.clientHeight};
    })()`);
    assert.ok(panel.titleTop >= 0 && panel.titleBottom < H, 'Quest title is fully on screen');
    await shot(cdp, 'cycle20-teacher-quest.png');
    ok('browser: enemy intro, mid-play, Freeze, Cloud Hop jump, Grade 2 map, Teacher Quest panel');
  } finally {
    await launched.close();
    server.close();
  }
}

(async () => {
  console.log('Cycle 20 tests');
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
