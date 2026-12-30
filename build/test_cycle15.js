#!/usr/bin/env node
/**
 * Cycle 15: Thinka Quest phase 1 (maze3d-replace-2d).
 *
 *   - Home has a big Thinka Quest tile beside Games (quest.html); Thinka
 *     Quest is no longer on the Games list;
 *   - the world map (quest.html) shows every section in order, built ones
 *     open, planned ones "Soon", the next one glowing with Thinka Bot; a
 *     section opens its level picker (one trail of stones, the next level
 *     glowing, later ones locked, one Play button), grade-filtered, and the
 *     browser Back button returns to the map;
 *   - a level opens directly by its stable name (maze3d.html?id=…), the old
 *     ?level=N still works, winning goes to the next level of the section
 *     and the last one offers "Map →";
 *   - the Teacher chooses which sections are open (Teacher Dashboard →
 *     Activities → Thinka Quest), on one laptop and on the class hub (class
 *     store + API + sync); a closed section shows a padlock and its levels
 *     send a child back to the map;
 *   - levels are plain text per section, packed offline into
 *     maze3d/quest-data.js (fresh, no network, in the offline ZIP check);
 *     every level passes the checker, which refuses the 2D platformer until
 *     it is built;
 *   - porting coverage: Karoo Trails and the Stage 1 fix-it levels are
 *     ported one for one; the coverage test fails when a ported level goes
 *     missing;
 *   - the bot touch-ups (rounder screen corners, smaller eyes, boxier torso
 *     with arms at the shoulders, warmer cream) are in the rebuilt model.
 * With THINKA_SHOTS set, saves cycle15-home.png, cycle15-world-map.png,
 * cycle15-karoo-trails.png, cycle15-ported-level.png,
 * cycle15-teacher-sections.png, cycle15-closed-section.png and
 * cycle15-bot-compare.png.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle15.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const {spawnSync} = require('child_process');
const chrome = require('./chrome_cdp');

const REPO = path.join(__dirname, '..');
const ROOT = path.join(REPO, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const W = 1366;
const H = 768;
const GL_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.json': 'application/json', '.txt': 'text/plain', '.jpg': 'image/jpeg',
};

const M = require(path.join(ROOT, 'maze3d', 'levels.js'));
const LEVELS = M.LEVELS;

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}
function read(rel) {
  return fs.readFileSync(path.join(REPO, rel), 'utf8');
}
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
}

// ---------------------------------------------------------------------------
// Node checks

function dataChecks() {
  const pack = spawnSync(process.execPath, [path.join(__dirname, 'pack_quest.js'), '--check'], {encoding: 'utf8'});
  assert.strictEqual(pack.status, 0, 'quest-data.js is packed from quest/*.txt: ' + pack.stdout + pack.stderr);
  const files = fs.readdirSync(path.join(REPO, 'quest')).filter((n) => /\.txt$/.test(n)).sort();
  // Cycle 16 added firefly, market, safari and space.
  for (const f of ['depot.txt', 'fynbos.txt', 'karoo.txt', 'sections.txt', 'tidepool.txt']) assert.ok(files.indexOf(f) !== -1, 'one text file per built section: ' + f);
  const karoo = read('quest/karoo.txt');
  assert.match(karoo, /^level 12 karoo-long-walk$/m, 'levels are readable text: "level <number> <name>"');
  assert.match(karoo, /^ {4}#00000# \| \.>\.\.\.F\.$/m, 'maps are text grids: ground | things');
  // Data shape: stable names, numbers, map type, challenge, grades, lessons, concepts.
  const keys = new Set(), ids = new Set();
  for (const lv of LEVELS) {
    assert.ok(/^[a-z]+-[a-z0-9-]+$/.test(lv.key) && !keys.has(lv.key), 'a unique stable name: ' + lv.key);
    assert.ok(Number.isInteger(lv.id) && !ids.has(lv.id), 'a unique number: ' + lv.id);
    keys.add(lv.key); ids.add(lv.id);
    assert.ok(lv.mapType === 'grid3d' || lv.mapType === 'platform2d', lv.key + ' map type');
    assert.ok(['build', 'debug'].indexOf(lv.challenge) !== -1);
    assert.ok(lv.grades.length && lv.lessons.length && lv.concepts.length, lv.key + ' has grades, lessons and concepts');
  }
  for (let n = 1; n <= 9; n++) assert.ok(M.byId(n), 'the first 9 levels keep their numbers (progress maze3d' + n + ')');
  assert.strictEqual(M.byId(1).key, 'karoo-walk-home');
  assert.strictEqual(M.byId(3).theme, 'fynbos');
  assert.strictEqual(M.byId(6).theme, 'tidepool');
  assert.strictEqual(M.byId(9).theme, 'depot');
  assert.strictEqual(M.byKey('karoo-two-bends').id, 22, 'levels open by name');
  const secs = M.SECTIONS.map((s) => s.id);
  assert.deepStrictEqual(secs, ['karoo', 'fynbos', 'tidepool', 'depot', 'cloudhop', 'firefly', 'safari', 'robotlab', 'market', 'space'], 'the themed layout');
  assert.ok(M.SECTIONS.reduce((n, s) => n + s.planned, 0) >= 100, 'planned for 100+ levels');
  assert.ok(M.sectionLevels('karoo').length >= 22, 'Karoo Trails is built: at least 22 levels');
  assert.ok(M.forGrade(M.sectionLevels('karoo'), 5).length >= 8, 'Grade 5 sees the Karoo levels tagged for them');
  assert.strictEqual(M.SECTIONS.find((s) => s.id === 'karoo').status, 'built');
  // Offline: plain script, no network, in the offline ZIP check.
  const data = stripComments(read('appengine/maze3d/quest-data.js'));
  assert.ok(!/https?:\/\//.test(data) && !/fetch\s*\(|XMLHttpRequest/.test(data), 'packed data makes no requests');
  for (const f of ['appengine/maze3d/quest-map.js', 'appengine/common/quest_gate.js', 'appengine/quest.html', 'appengine/maze3d/quest-map.css']) {
    const src = stripComments(read(f));
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(src) && !/\bfetch\s*\(|XMLHttpRequest/.test(src), f + ' is offline');
  }
  const verify = read('build/verify_offline.py');
  for (const need of ['quest.html', 'maze3d/quest-data.js', 'maze3d/quest-map.js', 'maze3d/quest-map.css', 'common/quest_gate.js']) {
    assert.ok(verify.indexOf("'" + need + "'") !== -1, 'the offline check requires ' + need);
  }
  // The offline ZIP (when built after these files) holds the Quest home and data.
  const zip = path.join(REPO, 'offline', 'Thinka-Coding-Games-offline.zip');
  const newest = Math.max.apply(null, ['appengine/quest.html', 'appengine/maze3d/quest-data.js', 'appengine/maze3d/quest-map.js', 'appengine/common/quest_gate.js']
    .map((rel) => fs.statSync(path.join(REPO, rel)).mtimeMs));
  let zipNote = 'offline ZIP not rebuilt yet (make offline runs verify_offline.py, which requires the files)';
  if (fs.existsSync(zip) && fs.statSync(zip).mtimeMs > newest) {
    const list = require('child_process').execFileSync('unzip', ['-Z1', zip], {maxBuffer: 64 * 1024 * 1024}).toString();
    for (const need of ['quest.html', 'maze3d/quest-data.js', 'maze3d/quest-map.js', 'maze3d/quest-map.css', 'common/quest_gate.js']) {
      assert.ok(list.indexOf('Thinka Coding Games/game-files/' + need) !== -1, 'offline ZIP has ' + need);
    }
    zipNote = 'the offline ZIP holds them';
  }
  const mk = read('Makefile');
  assert.match(mk, /^quest-levels:\n\tnode build\/pack_quest\.js$/m, 'make quest-levels');
  assert.match(mk, /^games: three quest-levels /m, 'make games packs the levels');
  assert.match(mk, /node build\/test_quest_ports\.js\n\tnode build\/test_cycle15\.js/);
  for (const page of ['maze3d.html', 'quest.html']) {
    const html = read('appengine/' + page);
    assert.ok(html.indexOf('maze3d/quest-data.js') < html.indexOf('maze3d/levels.js'), page + ' loads the data before the rules');
  }
  ok('levels as text per section, packed offline (fresh, no network, in the ZIP check; ' + zipNote + '); names, numbers, map type, challenge, grades, lessons, concepts; 9 sections planned for ' +
    M.SECTIONS.reduce((n, s) => n + s.planned, 0) + ' levels');
}

function checkerChecks() {
  const Q = require('./quest_check.js');
  const all = spawnSync(process.execPath, [path.join(__dirname, 'quest_check.js'), '--json'], {encoding: 'utf8'});
  assert.strictEqual(all.status, 0, all.stdout.slice(-3000));
  const rep = JSON.parse(all.stdout);
  assert.strictEqual(rep.results.length, LEVELS.length);
  assert.deepStrictEqual(rep.selfTest.fails, []);
  // Cycle 18 built the 2D platformer: Cloud Hop levels pass, a grid map tagged platform2d does not.
  assert.ok(Q.MAP_TYPES.platform2d && !Q.MAP_TYPES.platform2d.planned, 'platform2d is built');
  const hop = M.byKey('cloudhop-first-steps');
  const hopOk = Q.checkLevel(hop, {rules: M, file: 'test', chips: null, opts: {}});
  assert.deepStrictEqual(hopOk.errors, [], 'a Cloud Hop level passes: ' + hopOk.errors.join(' | '));
  const lv = Object.assign(M.clone(M.byKey('karoo-one-step')), {mapType: 'platform2d'});
  const r = Q.checkLevel(lv, {rules: M, file: 'test', chips: null, opts: {}});
  assert.ok(r.errors.length, 'a 3D map tagged as a platformer is refused: ' + r.errors.join(' | '));
  // Debugging levels fixed by adding or taking away a block are proven.
  const add = rep.results.find((x) => x.id === 30), del = rep.results.find((x) => x.id === 34);
  assert.ok(add.notes.some((n) => /add forward/.test(n)) && del.notes.some((n) => /take away/.test(n)), 'add / take-away fixes are found');
  const one = spawnSync('make', ['-s', 'test-quest', 'LEVEL=karoo-two-bends'], {cwd: REPO, encoding: 'utf8'});
  assert.strictEqual(one.status, 0, one.stdout);
  assert.match(one.stdout, /✓ Level 22 · Two bends/);
  ok('every one of ' + LEVELS.length + ' levels passes the checker (self-test ' + rep.selfTest.cases + ' cases); platform2d is built; add / take-away fixes proven; make test-quest LEVEL=<name>');
}

function portChecks() {
  const run = spawnSync(process.execPath, [path.join(__dirname, 'test_quest_ports.js')], {encoding: 'utf8'});
  assert.strictEqual(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /still to port: \d+/, 'pending 2D levels are listed');
  const T = require('./test_quest_ports.js');
  const P = require('./quest_ports.js');
  const data = P.questData();
  const base = T.coverage(data, {skipDoc: true});
  assert.deepStrictEqual(base.errors, []);
  assert.ok(base.ported >= 29, 'Stage 1 (29 levels) is ported one for one (Cycle 16: all ' + base.ported + ')');
  // A ported level goes missing: the coverage test must fail.
  const gone = {sections: data.sections, levels: data.levels.filter((lv) => lv.key !== 'karoo-two-bends')};
  const res = T.coverage(gone, {skipDoc: true});
  assert.ok(res.errors.some((e) => /2d:1\/turns\/3 has no Thinka Quest counterpart/.test(e)), 'a missing port fails: ' + res.errors.join(' | '));
  // A port that is not one for one fails too.
  const bent = JSON.parse(JSON.stringify(data));
  bent.levels.find((lv) => lv.key === 'karoo-one-step').ports = ['2d:1/sequence/2'];
  const r2 = T.coverage(bent, {skipDoc: true});
  assert.ok(r2.errors.some((e) => /ported twice|walks/.test(e)), 'a wrong port fails');
  assert.ok(P.docFresh(), 'the porting table in the plan is current');
  const doc = read('docs/plans/maze3d-term1-plan.md');
  assert.match(doc, /\| `2d:1\/turns\/3` \| .* \| Karoo Trails \| .* \| ported → `karoo-two-bends` \(22\) \|/);
  assert.match(doc, /\| `2d:2\/repeat\/1` \| .* \| Tidepool Coast \| .* \| (to do \(phase 2\)|ported → .*) \|/);
  assert.match(doc, /Lesson links into Thinka Quest/);  // Cycle 17: they open Quest levels now
  ok('porting coverage: ' + base.ported + ' of ' + base.total + ' 2D levels ported one for one, ' + base.pending.length + ' listed as pending; a missing or wrong port fails; the plan table is current');
}

function staticChecks() {
  const games = read('appengine/games.html');
  assert.ok(games.indexOf('maze3d') === -1, 'Thinka Quest is not on the Games list');
  assert.match(games, /data-count="logic">5</);
  const home = read('appengine/index.html');
  assert.match(home, /<a class="home-quest" id="homeQuest" href="quest\.html">/);
  assert.ok(home.indexOf('id="homeQuest"') < home.indexOf('id="homeGames"'), 'Quest sits beside (before) Games');
  const live = read('appengine/live.html');
  assert.match(live, /id="liveQuestPanel"/);
  assert.match(live, /data-panel="liveQuestPanel">Choose sections</);
  const store = read('build/class_store.py');
  assert.match(store, /def set_quest_sections\(self, class_id, sections\)/);
  assert.match(read('build/class_api.py'), /_QUEST = re\.compile\(r'\^\/class\/api\/classes\/\(\[A-Za-z0-9_\]\+\)\/quest\$'\)/);
  assert.match(read('appengine/common/class_sync.js'), /function applyQuest\(list\)/);
  assert.match(read('appengine/common/class_sync_core.js'), /'thinkaQuestSections': 1/);
  // Bot touch-ups in the sculpt and the face.
  const bot = read('build/make_quest_bot.js');
  assert.match(bot, /var SCREEN = \{[^}]*r: px\(60\)/, 'rounder face-screen corners');
  assert.match(bot, /var a = px\(95\) - px\(4\) \* t, .*n = 3\.0;/, 'a less egg-shaped torso');
  assert.match(bot, /var SHOULDER = \{x: px\(84\), y: px\(635 - 386\)/, 'arms at the shoulders');
  const face = read('appengine/maze3d/bot.js');
  assert.match(face, /var rx = W \* 0\.085 \* st\.size, ry = H \* 0\.155 \* st\.size;/, 'slightly smaller eyes');
  assert.match(face, /cream: 0xFCEBCF/, 'a warmer, lighter cream head');
  const check = spawnSync(process.execPath, [path.join(__dirname, 'make_quest_bot.js'), '--check'], {encoding: 'utf8'});
  assert.strictEqual(check.status, 0, 'bot-model.js rebuilt after the touch-ups: ' + check.stdout + check.stderr);
  ok('static: Quest off the Games list, Home tile before Games, dashboard panel, class store / API / sync, bot touch-ups rebuilt (make quest-bot)');
}

function classHubChecks() {
  const py = [
    'import json, os, sys, tempfile',
    'sys.path.insert(0, ' + JSON.stringify(path.join(REPO, 'build')) + ')',
    'import class_store, class_api',
    'd = tempfile.mkdtemp()',
    'store = class_store.ClassStore(os.path.join(d, "classes.json"))',
    'c, err = store.create_class("Quest Club", 2)',
    's, err = store.add_student(c["id"], "Ama", "K")',
    'sid = s["id"] if isinstance(s, dict) and "id" in s else s["student"]["id"]',
    'tok = store.sign_in(c["id"], sid)',
    'tok = tok[0] if isinstance(tok, tuple) else tok',
    'token = tok.get("token") or (tok.get("session") or {}).get("token")',
    'before = store.today_for_token(token)["questSections"]',
    'saved, err = store.set_quest_sections(c["id"], ["karoo", "fynbos", "karoo", "Bad id!"])',
    'after = store.today_for_token(token)["questSections"]',
    'rows = [r for r in store.list_classes() if r["id"] == c["id"]]',
    'print(json.dumps({"before": before, "saved": saved, "after": after, "row": rows[0]["questSections"], "get": store.get_quest_sections(c["id"])}))',
  ].join('\n');
  const out = spawnSync('python3', ['-c', py], {encoding: 'utf8'});
  assert.strictEqual(out.status, 0, out.stderr);
  const r = JSON.parse(out.stdout.trim().split('\n').pop());
  assert.deepStrictEqual(r, {before: null, saved: ['karoo', 'fynbos'], after: ['karoo', 'fynbos'], row: ['karoo', 'fynbos'], get: ['karoo', 'fynbos']});
  ok('class hub: a class starts with no choice (every built section open); the Teacher\'s list is cleaned, saved on the class and reaches the child\'s today poll');
}

// ---------------------------------------------------------------------------
// Browser checks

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
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');if(t)t.style.display='none';})()");
  await chrome.sleep(250);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function seed(cdp, base, js) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear(); ' + (js || '') + '; 1');
}

async function homeChecks(cdp, base) {
  await seed(cdp, base);
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.getElementById('homeQuestState') && document.getElementById('homeQuestState').textContent === 'Karoo Trails'", 10000);
  const h = await chrome.evaluate(cdp, `(function(){
    var q=document.getElementById('homeQuest').getBoundingClientRect(), g=document.getElementById('homeGames').getBoundingClientRect(),
      t=document.getElementById('thinkaToday').getBoundingClientRect();
    return {q:[q.left,q.top,q.width,q.height], g:[g.left,g.top,g.width,g.height], todayBottom:t.bottom,
      href:document.getElementById('homeQuest').getAttribute('href'), sh:document.documentElement.scrollHeight};
  })()`);
  assert.ok(h.q[2] > 500 && h.q[3] >= 90, 'a big Quest tile ' + JSON.stringify(h.q));
  assert.ok(Math.abs(h.q[1] - h.g[1]) < 4 && h.q[0] < h.g[0], 'beside Games, in the same row');
  assert.ok(h.q[1] > h.todayBottom - 2, 'under the lesson card');
  assert.match(h.href, /^quest\.html\?lang=en$/);
  assert.ok(h.sh <= H, 'Home has no scroll');
  await shot(cdp, 'cycle15-home.png');
  await chrome.go(cdp, base + '/games.html?teacher=1');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub')", 10000);
  const g = await chrome.evaluate(cdp, "({card: !!document.getElementById('card-maze3d'), quest: document.body.textContent.indexOf('Thinka Quest') !== -1})");
  assert.deepStrictEqual(g, {card: false, quest: false}, 'Thinka Quest is off the Games list');
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.getElementById('homeQuest')", 10000);
  await chrome.evaluate(cdp, "document.getElementById('homeQuest').click(); 1");
  await chrome.waitFor(cdp, "/quest\\.html$/.test(location.pathname) && window.ThinkaQuestMap", 10000);
  ok('Home: a big Thinka Quest tile beside Games under the lesson (no scroll) opens the Quest map; the Games list has no Quest card');
}

async function mapChecks(cdp, base) {
  // Cycle 16: Karoo's order mixes the straight walks with the bends (1, 10, 2, 11, ...).
  await seed(cdp, base, "localStorage.setItem('maze3d1','1');localStorage.setItem('maze3d10','1');localStorage.setItem('maze3d2','1');" +
    "localStorage.setItem('thinkaBestStars_maze3d', JSON.stringify({1:3,10:3,2:2}))");
  await chrome.go(cdp, base + '/quest.html');
  await chrome.waitFor(cdp, 'window.ThinkaQuestMap && document.querySelectorAll(".qm-stop").length === 9', 10000);
  let s = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
  assert.strictEqual(s.view, 'map');
  // Cycle 16: Firefly Veld, Safari Trail, Market Lane and Space Station have levels too.
  assert.deepStrictEqual(s.sections.map((x) => x.state), ['open', 'open', 'open', 'open', 'open', 'open', 'open', 'open', 'open']);
  assert.strictEqual(s.next, 'karoo');
  assert.ok(s.sh <= H, 'the map has no scroll');
  const m = await chrome.evaluate(cdp, `(function(){
    var next=document.querySelector('.qm-stop.is-next'), bot=document.querySelector('#qmBot svg');
    var boxes=[].map.call(document.querySelectorAll('.qm-stop'), function(e){var r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];});
    var map=document.getElementById('qmMap').getBoundingClientRect();
    var inside=boxes.every(function(b){return b[0]>=map.left-1&&b[2]<=map.right+1&&b[1]>=map.top-1&&b[3]<=map.bottom+1;});
    var words=document.getElementById('qmMap').innerText.trim().split(/\\s+/).length;
    return {next: next && next.getAttribute('data-section'), bot: !!bot, inside: inside, words: words,
      soonLinks: document.querySelectorAll('.qm-stop.is-soon a').length};
  })()`);
  assert.deepStrictEqual([m.next, m.bot, m.inside, m.soonLinks], ['karoo', true, true, 0], 'one glowing next stop with Thinka Bot; all stops on screen; planned ones not tappable');
  assert.ok(m.words <= 32, 'few words on the map (' + m.words + ')');
  await shot(cdp, 'cycle15-world-map.png');
  // Open Karoo Trails from the map (no reload), then Back returns to the map.
  await chrome.evaluate(cdp, "document.querySelector('.qm-stop[data-section=karoo] a').click(); 1");
  await chrome.waitFor(cdp, "ThinkaQuestMap.state().view === 'section'", 5000);
  s = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
  assert.strictEqual(s.section, 'karoo');
  assert.strictEqual(s.levels.length, M.sectionLevels('karoo').length, 'every Karoo level (no grade known)');
  assert.deepStrictEqual(s.levels.slice(0, 5).map((l) => [l.done, l.open]), [[true, true], [true, true], [true, true], [false, true], [false, false]],
    'done levels, then the next one open, later ones locked');
  assert.strictEqual(s.nextLevel, 'karoo-two-steps');
  const p = await chrome.evaluate(cdp, `(function(){
    var play=document.getElementById('qmPlay'), next=document.querySelector('.qm-stone.is-next');
    var spots=[].map.call(document.querySelectorAll('.qm-stone-spot'), function(e){var r=e.getBoundingClientRect();return r.bottom;});
    return {play: play.getAttribute('href'), playVisible: play.getBoundingClientRect().width > 100, next: next && next.textContent,
      maxBottom: Math.max.apply(null, spots), playTop: play.getBoundingClientRect().top, locked: document.querySelectorAll('span.qm-stone.is-locked').length};
  })()`);
  assert.deepStrictEqual([p.play, p.playVisible, p.next], ['maze3d.html?id=karoo-two-steps', true, '4'], 'one Play button for the glowing next level');
  assert.strictEqual(p.locked, M.sectionLevels('karoo').length - 4, 'locked levels are not links');
  assert.ok(s.sh <= H, 'the picker has no scroll');
  await shot(cdp, 'cycle15-karoo-trails.png');
  await chrome.evaluate(cdp, 'history.back(); 1');
  await chrome.waitFor(cdp, "ThinkaQuestMap.state().view === 'map'", 5000);
  // A Grade 5 child sees the 8 Karoo levels tagged for them.
  await chrome.go(cdp, base + '/quest.html?section=karoo&grade=5');
  await chrome.waitFor(cdp, "window.ThinkaQuestMap && ThinkaQuestMap.state().view === 'section'", 5000);
  s = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
  assert.strictEqual(s.levels.length, M.forGrade(M.sectionLevels('karoo'), 5).length, 'Grade 5: ' + s.levels.length + ' levels');
  // A world with no levels stays off the map; its URL returns to the map.
  await chrome.go(cdp, base + '/quest.html?section=robotlab');
  await chrome.waitFor(cdp, "window.ThinkaQuestMap && ThinkaQuestMap.state().view === 'map'", 5000);
  ok('world map: worlds with levels, Robot Lab hidden until it has levels, one glowing next stop with Thinka Bot, few words, no scroll; Karoo Trails picker: done / next / locked, one Play, Back to the map; Grade 5 sees its Karoo levels');
}

async function levelChecks(cdp, base) {
  await seed(cdp, base);
  await chrome.go(cdp, base + '/maze3d.html?id=karoo-two-bends&fly=0&autoadvance=0');
  await chrome.waitFor(cdp, "window.ThinkaMaze3D && document.body.getAttribute('data-view') && ThinkaMaze3D.state().view.frames > 3", 35000);
  let s = await chrome.evaluate(cdp, 'ThinkaMaze3D.state()');
  assert.deepStrictEqual([s.level, s.key, s.section, s.place], [22, 'karoo-two-bends', 'karoo', 9], 'opened directly by name (place 9 in the Cycle 16 order)');
  const head = await chrome.evaluate(cdp, `({back: document.querySelector('.m3-back').getAttribute('href'), backText: document.querySelector('.m3-back').textContent,
    section: document.getElementById('m3Section').textContent, chip: document.getElementById('m3LevelChip').textContent,
    dots: [].map.call(document.querySelectorAll('#m3Levels .m3-dot'), function(d){return d.textContent;}), look: document.body.getAttribute('data-look'),
    url: location.search, sh: document.documentElement.scrollHeight})`);
  assert.deepStrictEqual([head.back, head.backText, head.section, head.chip, head.look], ['quest.html?section=karoo', '← Map', 'Karoo Trails', 'Level 9 · Two bends', 'karoo']);
  assert.ok(head.dots.length === 9 && head.dots.indexOf('9') !== -1, 'the section\'s level dots around this one: ' + head.dots.join(','));
  assert.match(head.url, /[?&]id=karoo-two-bends/);
  assert.ok(head.sh <= H);
  await chrome.sleep(600);
  await shot(cdp, 'cycle15-ported-level.png');
  // Win it with the stored answer: saved, and the next level is the next Karoo level.
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, "!ThinkaMaze3D.state().running && ThinkaTutorial.autoAdvanceState().open", 180000);
  let a = await chrome.evaluate(cdp, "({adv: ThinkaTutorial.autoAdvanceState(), key: localStorage.getItem('maze3d22')})");
  assert.strictEqual(a.key, '1');
  assert.strictEqual(a.adv.nextLevel, M.byKey('karoo-other-way').id, 'next: the next level in Karoo Trails');
  // The last Karoo level: "Map →" back to the section on the map.
  await chrome.go(cdp, base + '/maze3d.html?id=karoo-zigzag-path&fly=0&autoadvance=0');
  await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().view.frames > 3", 35000);
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, "!ThinkaMaze3D.state().running && ThinkaTutorial.autoAdvanceState().open", 180000);
  a = await chrome.evaluate(cdp, "ThinkaTutorial.autoAdvanceState()");
  assert.ok(a.isFinal && a.buttonLabel === 'Map →', 'the last level of a section offers the map: ' + JSON.stringify(a));
  await chrome.evaluate(cdp, "document.querySelector('.tt-win [data-tt-final]').click(); 1");
  await chrome.waitFor(cdp, "/quest\\.html$/.test(location.pathname) && window.ThinkaQuestMap && ThinkaQuestMap.state().section === 'karoo'", 10000);
  // The old ?level=N links still work.
  await chrome.go(cdp, base + '/maze3d.html?level=4&fly=0');
  await chrome.waitFor(cdp, 'window.ThinkaMaze3D && ThinkaMaze3D.state().level === 4', 35000);
  s = await chrome.evaluate(cdp, 'ThinkaMaze3D.state()');
  assert.deepStrictEqual([s.key, s.section], ['fynbos-rock-and-steps', 'fynbos']);
  ok('a level opens by name (?id=karoo-two-bends) with ← Map, its section and dots; winning saves and goes to the next Karoo level; the last one says "Map →" and returns to Karoo Trails; ?level=4 still opens Rock and steps');
}

/** waitFor that survives the page navigating away while it polls. */
async function waitThrough(cdp, expr, timeout) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      if (await chrome.evaluate(cdp, expr)) return true;
    } catch (err) {
      // The page is mid-navigation; try again.
    }
    await chrome.sleep(150);
  }
  throw new Error('timed out waiting for ' + expr);
}

async function teacherChecks(cdp, base) {
  await seed(cdp, base, "sessionStorage.setItem('thinkaTeacherDash','1')");
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveQuest')", 10000);
  await chrome.evaluate(cdp, "document.getElementById('liveTabActivities').click(); document.getElementById('liveQuest').click(); 1");
  await chrome.waitFor(cdp, "!document.getElementById('liveQuestPanel').hidden && document.querySelectorAll('.live-quest-card').length === 10", 5000);
  let d = await chrome.evaluate(cdp, `({open: [].map.call(document.querySelectorAll('.live-quest-toggle[aria-pressed=true]'), function(b){return b.getAttribute('data-section');}),
    soon: document.querySelectorAll('.live-quest-card.is-soon').length, note: document.getElementById('liveQuestNote').textContent,
    open2: document.getElementById('liveQuestOpen').getAttribute('href'), sh: document.documentElement.scrollHeight})`);
  assert.deepStrictEqual(d.open, ['karoo', 'fynbos', 'tidepool', 'depot', 'cloudhop', 'firefly', 'safari', 'market', 'space'], 'every section with levels starts open');
  assert.strictEqual(d.soon, 1);
  assert.strictEqual(d.open2, 'quest.html');
  await chrome.evaluate(cdp, "document.querySelector('.live-quest-toggle[data-section=depot]').click(); 1");
  d = await chrome.evaluate(cdp, "({saved: localStorage.getItem('thinkaQuestSections'), note: document.getElementById('liveQuestNote').textContent, pressed: document.querySelector('.live-quest-toggle[data-section=depot]').getAttribute('aria-pressed')})");
  assert.deepStrictEqual(JSON.parse(d.saved), ['karoo', 'fynbos', 'tidepool', 'cloudhop', 'firefly', 'safari', 'market', 'space']);
  assert.strictEqual(d.pressed, 'false');
  assert.match(d.note, /Saved on this laptop\. Children can play: Karoo Trails, Fynbos Garden, Tidepool Coast, Cloud Hop, Firefly Veld, Safari Trail, Market Lane, Space Station\./);
  await shot(cdp, 'cycle15-teacher-sections.png');
  // A child on this laptop: the Depot is closed on the map, its levels go back to the map.
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'sessionStorage.clear(); 1');
  await chrome.go(cdp, base + '/quest.html');
  await chrome.waitFor(cdp, 'window.ThinkaQuestMap', 5000);
  const s = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
  assert.strictEqual(s.sections.find((x) => x.id === 'depot').state, 'closed');
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.qm-stop[data-section=depot] .qm-lock')"), 'a padlock on the closed section');
  await chrome.go(cdp, base + '/quest.html?section=depot');
  await chrome.waitFor(cdp, "window.ThinkaQuestMap && ThinkaQuestMap.state().view === 'section'", 5000);
  const c = await chrome.evaluate(cdp, "({closed: !document.getElementById('qmClosed').hidden, text: document.getElementById('qmClosed').textContent.trim(), stones: document.querySelectorAll('.qm-stone').length})");
  assert.deepStrictEqual(c, {closed: true, text: 'Your Teacher opens this soon.', stones: 0});
  await shot(cdp, 'cycle15-closed-section.png');
  // The page sends a child straight back to the map, so navigate without
  // waiting on the page and poll through the redirect.
  await cdp.send('Page.navigate', {url: base + '/maze3d.html?id=depot-one-short&fly=0'});
  await waitThrough(cdp, "/quest\\.html$/.test(location.pathname) && !!window.ThinkaQuestMap", 45000);
  // A Teacher in preview still opens it.
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, "sessionStorage.setItem('thinkaTeacherDash','1'); 1");
  await chrome.go(cdp, base + '/maze3d.html?id=depot-one-short&fly=0');
  await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'depot-one-short'", 35000);
  ok('Teacher Dashboard → Thinka Quest: every built section starts open, Fix-it Depot closed in one tap (saved, said in words); the child sees a padlock and "Your Teacher opens this soon."; its levels go back to the map; a Teacher still opens them');
}

async function sheet(cdp, body, name) {
  const html = '<meta charset="utf-8"><body style="margin:0;width:1366px;height:768px;overflow:hidden;background:#FFF4DD;font:700 18px sans-serif;color:#3E2549">' + body + '</body>';
  const file = path.join(os.tmpdir(), 'cycle15-sheet.html');
  fs.writeFileSync(file, html);
  await chrome.go(cdp, 'file://' + file);
  await chrome.sleep(300);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function botShot(cdp, base) {
  if (!SHOTS) return;
  const ref = path.join(SHOTS, 'ref', 'quest-bot-turnaround-approved.jpg');
  const refData = fs.existsSync(ref) ? fs.readFileSync(ref).toString('base64') : '';
  const mine = {};
  for (const view of ['front', 'side']) {
    await seed(cdp, base);
    await chrome.go(cdp, base + '/maze3d.html?level=1&fly=0&fast=1&autoadvance=0');
    await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().view.frames > 3", 35000);
    await chrome.evaluate(cdp, "document.querySelectorAll('#m3StageWrap > :not(.m3-stage), .tt-coach, .tt-mech, .tt-look, .tt-pointer, .tt-mission').forEach(function(e){e.style.visibility='hidden'}); 1");
    await chrome.evaluate(cdp, "ThinkaMaze3D.view().freezePose('idle', 0); ThinkaMaze3D.view().portrait('" + view + "', 2.05); 1");
    await chrome.sleep(600);
    const r = await chrome.evaluate(cdp, "(function(){var c=document.querySelector('#m3Stage canvas').getBoundingClientRect();return {x:c.left,y:c.top,w:c.width,h:c.height};})()");
    const ch = Math.min(r.h, r.w), cw = ch * (420 / 700);
    mine[view] = (await cdp.send('Page.captureScreenshot', {format: 'png', clip: {x: r.x + r.w / 2 - cw / 2, y: r.y + r.h / 2 - ch / 2, width: cw, height: ch, scale: 700 / ch}})).data;
  }
  const sc = 700 / 600;
  const refBox = (cx) => refData ? '<div style="width:420px;height:700px;border-radius:18px;background:url(data:image/jpeg;base64,' + refData + ') no-repeat;background-size:' +
    (1280 * sc) + 'px ' + (720 * sc) + 'px;background-position:' + (-(cx - 180) * sc) + 'px ' + (-50 * sc) + 'px"></div>' : '<div style="width:420px;height:700px"></div>';
  const label = (t) => '<div style="margin-top:-34px;margin-left:14px;position:relative">' + t + '</div>';
  await sheet(cdp, '<div style="display:flex;gap:22px;padding:22px 24px 0">' +
    '<div>' + refBox(260) + label('Approved reference (front)') + '</div>' +
    '<div><img src="data:image/png;base64,' + mine.front + '" style="width:420px;height:700px;border-radius:18px;display:block;object-fit:cover">' + label('Thinka Quest (front)') + '</div>' +
    '<div><img src="data:image/png;base64,' + mine.side + '" style="width:420px;height:700px;border-radius:18px;display:block;object-fit:cover">' + label('Thinka Quest (side)') + '</div>' +
    '</div>', 'cycle15-bot-compare.png');
  ok('bot close-up next to the approved reference saved: cycle15-bot-compare.png' + (refData ? '' : ' (no reference image found)'));
}

async function main() {
  console.log('Cycle 15: Thinka Quest phase 1 (own home, world map, levels as data, Karoo Trails, Teacher sections)');
  dataChecks();
  checkerChecks();
  portChecks();
  staticChecks();
  classHubChecks();
  const {server, base} = await startServer();
  let browser = null;
  try {
    browser = await chrome.launchChrome(W, H, GL_FLAGS);
    const cdp = browser.cdp;
    const errors = [], requests = [];
    cdp.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(String((msg.params.exceptionDetails.exception || {}).description || msg.params.exceptionDetails.text).slice(0, 300));
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push('console.error ' + msg.params.args.map((a) => a.value || a.description).join(' ').slice(0, 300));
      } else if (msg.method === 'Network.requestWillBeSent') {
        requests.push(msg.params.request.url);
      }
    });
    await homeChecks(cdp, base);
    await mapChecks(cdp, base);
    await levelChecks(cdp, base);
    await teacherChecks(cdp, base);
    await botShot(cdp, base);
    const outside = requests.filter((u) => !/^(http:\/\/127\.0\.0\.1|data:|file:|blob:|about:)/.test(u));
    assert.deepStrictEqual(outside, [], 'no requests leave the laptop');
    const real = errors.filter((e) => !/class\/api|Failed to load resource/.test(e));
    assert.deepStrictEqual(real, [], 'no page errors');
    ok('no page errors, no requests off the laptop');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log('Cycle 15 checks passed (' + passed + ').');
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
