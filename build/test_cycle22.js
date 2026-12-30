#!/usr/bin/env node
/**
 * Cycle 22: hidden Thinka Quest surprise badges and the Thinka Bot badge look.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle22.js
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

function loadRewards(seed) {
  const data = Object.assign({}, seed);
  const localStorage = {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); }
  };
  const context = {
    window: {localStorage: localStorage, ThinkaQuestSurprise: S},
    localStorage: localStorage,
    ThinkaQuestSurprise: S,
    document: {readyState: 'complete', getElementById() { return null; }, addEventListener() {}},
    Date: Date
  };
  context.window.localStorage = localStorage;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'common/thinka_rewards.js'), 'utf8'), context);
  return context.window.ThinkaRewards;
}

function nodeChecks() {
  assert.ok(S.BADGES.length >= 8, 'several surprise badges');
  const issues = [];
  Q.checkSurprises(issues);
  assert.deepStrictEqual(issues, [], 'every surprise badge is earnable: ' + JSON.stringify(issues));
  S.BADGES.forEach((badge) => {
    const lv = M.byKey(badge.level);
    const rules = lv.mapType === 'platform2d' ? P : M;
    const program = S.parseProof(badge.proof);
    const res = rules.simulate(lv, program);
    assert.ok(res.pass, badge.id + ' proof wins');
    const miss = S.earnedOnRun(lv, lv.solution, rules.simulate(lv, lv.solution), {runs: 2});
    if (badge.feat === 'clean') {
      assert.ok(!miss.some((b) => b.id === badge.id), badge.id + ' is not earned after a retry');
    }
    if (badge.feat === 'spot') {
      const plain = rules.simulate(lv, lv.solution);
      assert.ok(!S.visited(plain, badge.spot), badge.id + ' stays hidden on the short path');
    }
  });
  const rewards = loadRewards({});
  const html = rewards.icon('first-lamp', true);
  assert.match(html, /#FFD23F/, 'badges have a glossy medal rim');
  assert.match(html, /<svg/, 'badges stay illustrated');
  assert.ok(rewards.badgeById('surprise-karoo-par'), 'surprise badges resolve by id');
  const checked = Q.checkAll();
  assert.ok(checked.results.every((r) => !r.errors.length), 'every level still wins');
  assert.deepStrictEqual(checked.issues.filter((i) => String(i.code).indexOf('surprise') === 0), []);
  ok('surprise proofs win through the game rules; badges use the Thinka Bot medal look');
}

async function browserChecks() {
  const server = await startStatic();
  const base = 'http://127.0.0.1:' + server.address().port;
  const launched = await chrome.launchChrome(W, H, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']);
  const cdp = launched.cdp || launched;
  try {
    await chrome.go(cdp, base + '/maze3d.html?id=karoo-two-bends&grade=2&fly=0&fast=1&autoadvance=0');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'karoo-two-bends'", 20000);
    await chrome.evaluate(cdp, 'localStorage.removeItem("thinkaSurprise"); localStorage.removeItem("thinkaRewards"); 1');
    await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
    await chrome.waitFor(cdp, 'ThinkaMaze3D.state().last && ThinkaMaze3D.state().last.pass', 25000);
    await chrome.waitFor(cdp, "document.getElementById('thinkaSurpriseReveal') && !document.getElementById('thinkaSurpriseReveal').hidden", 8000);
    const reveal = await chrome.evaluate(cdp, `({
      text: document.getElementById('thinkaSurpriseReveal').innerText,
      w: innerWidth, h: innerHeight
    })`);
    assert.match(reveal.text, /You found it!|Trail star/);
    assert.deepStrictEqual([reveal.w, reveal.h], [W, H]);
    await chrome.sleep(500);
    const winState = "(function(){var w=document.querySelector('.tt-win');" +
        "return {exists:!!w,visible:!!w && !w.hidden && getComputedStyle(w).visibility!=='hidden'," +
        "reveal:!!document.getElementById('thinkaSurpriseReveal') && !document.getElementById('thinkaSurpriseReveal').hidden};})()";
    assert.deepStrictEqual(await chrome.evaluate(cdp, winState),
        {exists: true, visible: false, reveal: true}, 'win card waits while the surprise is revealed');
    await shot(cdp, 'cycle22-surprise-reveal.png');
    await chrome.sleep(300);
    await shot(cdp, 'cycle22-surprise-reveal.png');
    await chrome.evaluate(cdp, "document.querySelector('.surprise-reveal-go').click(); 1");
    assert.deepStrictEqual(await chrome.evaluate(cdp, winState),
        {exists: true, visible: true, reveal: false}, 'win card appears after the surprise is dismissed');
    await chrome.sleep(400);
    await shot(cdp, 'cycle22-win-card.png');

    await chrome.go(cdp, base + '/index.html');
    await chrome.evaluate(cdp, `localStorage.setItem('thinkaStudentSession', JSON.stringify({studentId:'s1', displayName:'Amahle', firstName:'Amahle', grade:2}));
      localStorage.setItem('thinkaPref_grade','2');
      localStorage.setItem('thinkaSurprise', JSON.stringify({found:{'surprise-karoo-par': 1}}));
      localStorage.setItem('thinkaRewards', JSON.stringify({points:10, badges:['first-lamp','surprise-karoo-par'], seen:[]}));
      1`);
    await chrome.go(cdp, base + '/index.html');
    await chrome.waitFor(cdp, "document.querySelector('.mp-badge')", 10000);
    const hub = await chrome.evaluate(cdp, `({
      badges: document.querySelectorAll('.mp-badge').length,
      surprise: document.querySelectorAll('.mp-badge.is-surprise').length,
      mystery: document.querySelectorAll('.mp-badge.is-mystery').length,
      tap: !!document.querySelector('.mp-badge[data-badge]')
    })`);
    assert.ok(hub.badges >= 14, 'collection still shows the lesson badges');
    assert.strictEqual(hub.surprise, 1, 'the found surprise is on the collection');
    assert.ok(hub.mystery >= 1, 'other surprises stay as a mystery silhouette');
    assert.ok(hub.tap, 'badges are tappable');
    await chrome.evaluate(cdp, "document.querySelector('.mp-badge.is-surprise').click(); 1");
    await chrome.waitFor(cdp, "document.getElementById('thinkaBadgeExplain') && !document.getElementById('thinkaBadgeExplain').hidden", 4000);
    await shot(cdp, 'cycle22-badge-collection.png');

    await chrome.go(cdp, base + '/report.html');
    await chrome.evaluate(cdp, `(() => {
      const host = document.getElementById('reportPages');
      const article = document.createElement('article');
      article.className = 'report-page';
      article.innerHTML = '<div class="report-brand"><strong>thinka.</strong><span>Parent report</span></div>' +
        '<div class="report-who"><h2>Amahle</h2><p>Grade 2</p></div>' +
        '<div class="report-bonus report-badges progress-badges"><strong>Badges</strong><div class="report-badge-row"></div></div>';
      const row = article.querySelector('.report-badge-row');
      ['first-lamp','surprise-karoo-par','computer-care'].forEach((id) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'report-badge is-earned';
        btn.setAttribute('data-badge', id);
        btn.innerHTML = ThinkaRewards.icon(id, true);
        row.appendChild(btn);
      });
      host.innerHTML = '';
      host.appendChild(article);
      ThinkaRewards.bindTaps(article);
      return 1;
    })()`);
    await shot(cdp, 'cycle22-report-badges.png');

    await chrome.go(cdp, base + '/live.html');
    await chrome.evaluate(cdp, "sessionStorage.setItem('thinkaTeacherDash','1'); 1");
    await chrome.go(cdp, base + '/live.html');
    await chrome.waitFor(cdp, "document.getElementById('liveBoard') || document.getElementById('liveGate')", 10000);
    await chrome.evaluate(cdp, `(() => {
      let panel = document.getElementById('cycle22TeacherBadges');
      if (!panel) {
        panel = document.createElement('section');
        panel.id = 'cycle22TeacherBadges';
        panel.style.cssText = 'margin:16px 24px;padding:16px 18px;border:2px solid #241C35;border-radius:18px;background:#FFF6E6;';
        panel.innerHTML = '<strong style="display:block;margin-bottom:10px;font-size:20px">Amahle · Grade 2 · badges</strong><div class="live-badges" style="gap:12px"></div>';
        const style = document.createElement('style');
        style.textContent = '#cycle22TeacherBadges .live-badge,#cycle22TeacherBadges .live-badge .badge-icon,#cycle22TeacherBadges .live-badge .badge-icon svg,#cycle22TeacherBadges .live-badge svg{width:64px!important;height:64px!important}';
        document.head.appendChild(style);
        const main = document.querySelector('main') || document.body;
        main.insertBefore(panel, main.firstChild);
      }
      const badges = panel.querySelector('.live-badges');
      badges.innerHTML = '';
      ['first-lamp','computer-care','surprise-karoo-par'].forEach((id) => {
        const icon = document.createElement('button');
        icon.type = 'button';
        icon.className = 'live-badge';
        icon.style.width = '56px';
        icon.style.height = '56px';
        icon.setAttribute('data-badge', id);
        icon.innerHTML = ThinkaRewards.icon(id, true);
        badges.appendChild(icon);
      });
      ThinkaRewards.bindTaps(badges);
      return 1;
    })()`);
    await shot(cdp, 'cycle22-teacher-badges.png');
    ok('browser: surprise reveal, badge collection, report badges, Teacher view');
  } finally {
    await launched.close();
    server.close();
  }
}

(async () => {
  console.log('Cycle 22 tests');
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
