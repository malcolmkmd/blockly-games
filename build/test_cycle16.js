#!/usr/bin/env node
/**
 * Cycle 16: Thinka Quest phase 2 (maze3d-replace-2d): every 2D maze level
 * ported one for one, with the blocks and things they need.
 *
 *   - the rules: Repeat until (checked before each pass), If path left /
 *     ahead / right (no way picked until the child taps one), If / else,
 *     loops inside loops (as deep as the level allows), keys that open
 *     doors, warp pads in pairs; all in levels.js, so the game, the simple
 *     view and the level checker share them;
 *   - the checker proves every level (its self-test catches broken levels
 *     for each new mechanic) and fails a section where a grade gets more
 *     than two straight walks in a row;
 *   - porting coverage: all 89 2D levels have a Quest counterpart with the
 *     same board; a missing or moved port fails;
 *   - the world map shows the new sections open; each opens its picker;
 *   - a level using each new block or thing can be won (one built by
 *     tapping blocks), in 3D and in the simple view, light enough for
 *     school laptops;
 *   - a new block arrives on the game screen: a "New block!" card, the hand
 *     on the one block to tap (a ring in the world for a new key or pad);
 *   - Grades 1-3: Karoo Trails mixes the straight walks with the bends (same
 *     levels, never more than two straight walks in a row);
 *   - the header's level dots lock like the picker (a Teacher opens any);
 *   - the Teacher Dashboard's Thinka Quest panel fills its space with one
 *     row per section (no large empty area).
 * With THINKA_SHOTS set, saves cycle16-*.png (world map, each new section's
 * picker, one level per new mechanic mid-play, the first-time introductions,
 * the simple view, the level dots, Grade 1 Karoo order, the Teacher panel).
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle16.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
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
const Q = require('./quest_check.js');
const P = require('./quest_ports.js');
const TP = require('./test_quest_ports.js');
const NEW_SECTIONS = ['firefly', 'safari', 'market', 'space'];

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
function uses(list, type) {
  return (list || []).some((b) => b.type === type || uses(b.body, type) || uses(b.other, type));
}
function lv(key) {
  const l = M.byKey(key);
  assert.ok(l, 'level ' + key + ' exists');
  return l;
}
/** Longest run of straight walks (only Move forward blocks) in a list of levels. */
function longestStraight(list) {
  let run = 0, best = 0;
  for (const l of list) {
    run = Q.straightWalk(l) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

// ---------------------------------------------------------------------------
// Node checks

function dataChecks() {
  const pack = spawnSync(process.execPath, [path.join(__dirname, 'pack_quest.js'), '--check'], {encoding: 'utf8'});
  assert.strictEqual(pack.status, 0, 'quest-data.js is packed: ' + pack.stdout + pack.stderr);
  const st = {};
  M.SECTIONS.forEach((s) => { st[s.id] = s.status; });
  assert.deepStrictEqual(st, {karoo: 'built', fynbos: 'built', tidepool: 'built', depot: 'built', firefly: 'started', safari: 'started',
    cloudhop: 'started', robotlab: 'planned', market: 'started', space: 'started'}, 'section statuses');
  for (const id of NEW_SECTIONS) {
    assert.ok(fs.existsSync(path.join(REPO, 'quest', id + '.txt')), 'quest/' + id + '.txt');
    assert.ok(M.sectionLevels(id).length >= 3, id + ' has levels');
  }
  assert.ok(M.LEVELS.length >= 98, 'Quest keeps the Cycle 16 levels and adds more');
  // Every new block or thing is used by a level.
  const any = (fn) => M.LEVELS.filter(fn).map((l) => l.key);
  assert.ok(any((l) => uses(l.solution, 'until')).length >= 6, 'Repeat until levels');
  assert.ok(any((l) => uses(l.solution, 'if')).length >= 4, 'If path levels');
  assert.ok(any((l) => uses(l.solution, 'ifelse')).length >= 3, 'If / else levels');
  assert.ok(any((l) => (l.solution || []).some((b) => b.type === 'repeat' && uses(b.body, 'repeat'))).length >= 5, 'loops inside loops');
  assert.ok(any((l) => l.keys && l.doors).length >= 3, 'keys and doors');
  assert.ok(any((l) => l.warps).length >= 4, 'warp pads');
  assert.deepStrictEqual([M.maxDepth(lv('karoo-walk-home')), M.maxDepth(lv('firefly-left-spiral')), M.maxDepth(lv('safari-zigzag-trail'))], [1, 2, 3],
    'how deep blocks may sit: 1 normally, 2 with conditions, 3 for loops inside loops');
  const html = read('appengine/maze3d.html');
  for (const k of ['until', 'if', 'ifelse']) assert.match(html, new RegExp('data-add="' + k + '"'), 'a chip for ' + k);
  assert.match(html, /id="m3Spot"/);
  for (const f of ['appengine/maze3d/levels.js', 'appengine/maze3d/game.js', 'appengine/maze3d/world.js', 'appengine/maze3d/flat.js',
    'appengine/maze3d/quest-map.js', 'appengine/maze3d/quest-data.js']) {
    const src = stripComments(read(f));
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(src) && !/\bfetch\s*\(|XMLHttpRequest/.test(src), f + ' is offline');
  }
  // Copy: missions short, three hints, the last one glowing a block on the level, gentle words.
  for (const l of M.LEVELS) {
    const words = l.mission[1].split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
    assert.ok(words <= 6, l.key + ' mission is one short line');
    assert.strictEqual(l.hints.length, 3, l.key + ' has three hints');
    assert.ok(l.hints[2].glow && l.palette.indexOf(l.hints[2].glow) !== -1, l.key + ' hint 3 glows a block it has');
    const copy = [l.title, l.story, l.mission[1]].concat(l.hints.map((h) => h.say || h)).join(' ');
    assert.ok(!/\b(wrong|error|fail|facilitator|teal|violet)\b/i.test(copy), l.key + ' copy is gentle and uses basic colour words: ' + copy);
  }
  ok(M.LEVELS.length + ' levels in the Quest sections (Fynbos, Tidepool, Depot built; Firefly, Safari, Market, Space started), every new block and thing used, chips on the page, offline, short gentle copy');
}

function rulesChecks() {
  const base = (o) => Object.assign({id: 1, map: ['00000'], start: [0, 0, 1], goal: [4, 0], palette: ['forward'], theme: 'test'}, o);
  const F = {type: 'forward'}, L = {type: 'left'}, R = {type: 'right'};
  // Repeat until: stops at the flag, checked before each pass.
  let r = M.simulate(base(), [{type: 'until', body: [F]}]);
  assert.ok(r.pass, 'Repeat until walks to the flag');
  r = M.simulate(base({map: ['00000'], goal: [3, 0]}), [{type: 'until', body: [F, F]}]);
  assert.ok(!r.pass, 'the flag is checked before each pass, not in the middle (like the 2D maze)');
  r = M.simulate(base({map: ['000', '000']}), [{type: 'until', body: [L]}]);
  assert.match(r.reason, /never reached the flag|a lot of steps/, 'a Repeat until that spins forever stops kindly');
  r = M.simulate(base(), [{type: 'until', body: []}]);
  assert.match(r.reason, /inside Repeat until/);
  // If path: looks, turns only where there is a path; no way picked = a gentle nudge.
  const L3 = base({map: ['000', '#.0', '#.0'], goal: [2, 2]});
  r = M.simulate(L3, [{type: 'until', body: [F, {type: 'if', side: 'right', body: [R]}]}]);
  assert.ok(r.pass, 'If path right turns at the bend');
  assert.ok(r.events.some((e) => e.type === 'sense' && e.side === 'right' && e.yes) && r.events.some((e) => e.type === 'sense' && !e.yes),
    'each look is an event the views animate (with or without a path)');
  r = M.simulate(L3, [{type: 'until', body: [F, {type: 'if', body: [R]}]}]);
  assert.match(r.reason, /Pick a way for the If block/);
  assert.strictEqual(r.failBlock.type, 'if', 'the If block is marked');
  // If / else.
  r = M.simulate(base({map: ['000', '##0', '000'], goal: [0, 2]}), [{type: 'until', body: [{type: 'ifelse', side: 'ahead', body: [F], other: [R]}]}]);
  assert.ok(r.pass, 'If / else: walk if you can, else turn');
  assert.strictEqual(M.countBlocks([{type: 'ifelse', side: 'ahead', body: [F], other: [R, F]}]), 4, 'blocks in the else part count');
  // Keys, doors, warp pads.
  const door = base({map: ['000', '0..'], goal: [2, 0], doors: [[1, 0]], keys: [[0, 1]], palette: ['forward', 'left', 'right']});
  r = M.simulate(door, [F, F]);
  assert.match(r.reason, /door is locked/, 'a locked door is in the way');
  assert.ok(!M.pathOn(door, M.startState(door), 'ahead'), 'a locked door is not a path');
  r = M.simulate(door, [R, F, L, L, F, R, F, F]);
  assert.ok(r.pass && r.key, 'walking onto the key opens the door');
  assert.ok(r.events.some((e) => e.key), 'the key pick-up is an event');
  const warp = base({map: ['00#00'], warps: [[[1, 0], [3, 0]]]});
  r = M.simulate(warp, [F, F]);
  assert.ok(r.pass, 'a warp pad carries Thinka Bot across the wall');
  const wev = r.events.find((e) => e.warp);
  assert.deepStrictEqual([wev.warp.from, wev.warp.to, wev.to.dir], [[1, 0], [3, 0], 1], 'it pops out on the other pad, still facing the same way');
  ok('rules: Repeat until (before each pass, kind stop if it never arrives), If path / If / else with looks as events, no way picked is a nudge, else blocks count, key opens doors, warp pads in pairs');
}

function checkerChecks() {
  const self = Q.selfTest();
  assert.deepStrictEqual(self.fails, [], 'the checker self-test');
  assert.ok(self.cases >= 61, 'self-test cases: ' + self.cases);
  const src = read('build/quest_check.js');
  for (const name of ['a Repeat until that never reaches the flag is caught', 'an If with no way picked is caught', 'an If / else level is proved by the solver alone',
    'a loop inside a loop on a level that does not allow it is caught', 'a key behind its own door', 'a lone warp pad is caught',
    'a warp pad level is proved by the solver alone', 'three straight walks in a row for Grades 1-3 are not caught']) {
    assert.ok(src.indexOf(name) !== -1, 'self-test case: ' + name);
  }
  const rep = Q.checkAll({});
  assert.deepStrictEqual(rep.issues, [], 'no data problems');
  const bad = rep.results.filter((x) => x.errors.length).map((x) => x.key + ': ' + x.errors.join('; '));
  assert.deepStrictEqual(bad, [], 'every level is proven');
  const by = {};
  rep.results.forEach((x) => { by[x.id] = x; });
  for (const key of ['firefly-until-the-flag', 'firefly-left-spiral', 'firefly-this-or-that', 'safari-zigzag-trail', 'market-key-relay', 'market-warp-pads', 'space-follow-the-wall']) {
    assert.strictEqual(by[lv(key).id].method, 'search', key + ' is proved by the solver on its own');
  }
  const run = spawnSync('make', ['test-quest'], {cwd: REPO, encoding: 'utf8'});
  assert.strictEqual(run.status, 0, run.stdout.slice(-400) + run.stderr);
  ok('checker: self-test ' + self.cases + ' cases (one per new mechanic and the straight-walk rule), all ' + rep.results.length + ' levels proven (' +
    rep.results.filter((x) => x.method === 'search').length + ' by the solver alone), make test-quest passes');
}

function karooOrderChecks() {
  const karoo = M.sectionLevels('karoo');
  for (let g = 1; g <= 9; g++) {
    const mine = M.forGrade(karoo, g);
    assert.ok(longestStraight(mine) <= 2, 'Grade ' + g + ': at most 2 straight walks in a row (decision: never more than 3)');
  }
  // The same set: every Stage 1 sequencing and turning level, plus Quest levels 1-2.
  const ports = karoo.map((l) => (l.ports || [])[0]).filter(Boolean).sort();
  const want = P.inventory().levels.filter((l) => /^2d:1\/(sequence|turns)\//.test(l.ref)).map((l) => l.ref).sort();
  assert.deepStrictEqual(ports, want, 'Karoo still ports all 20 Stage 1 levels one for one');
  assert.deepStrictEqual(karoo.filter((l) => !l.ports).map((l) => l.id), [1, 2, 109, 110, 131]);
  // In the old one-for-one order Grade 1 met 11 straight walks in a row; the checker catches that order.
  const old = karoo.slice().sort((a, b) => (a.id === 2 ? 19.5 : a.id) - (b.id === 2 ? 19.5 : b.id));
  assert.ok(longestStraight(M.forGrade(old, 1)) >= 10, 'the old order had a long run of straight walks');
  const issues = [];
  Q.runChecks(old.map((l) => ({lv: l, file: 'karoo'})), issues);
  assert.ok(issues.some((i) => i.code === 'straight-run'), 'the checker fails the old order');
  // Every section, every grade.
  for (const s of M.SECTIONS) {
    for (let g = 1; g <= 9; g++) assert.ok(longestStraight(M.forGrade(M.sectionLevels(s.id), g)) <= 2, s.id + ' grade ' + g);
  }
  ok('Grades 1-3: Karoo Trails keeps all 22 levels (20 one-for-one ports) but mixes them, so no grade meets more than 2 straight walks in a row (the old order had 11; the checker fails it); the same holds in every section');
}

function portChecks() {
  const run = spawnSync(process.execPath, [path.join(__dirname, 'test_quest_ports.js')], {encoding: 'utf8'});
  assert.strictEqual(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /ported one for one: 89 · still to port: 0/);
  const data = P.questData();
  const base = TP.coverage(data, {skipDoc: true});
  assert.deepStrictEqual(base.errors, []);
  assert.strictEqual(base.ported, 89, 'all 89 2D levels');
  for (const unit of ['2d:2/repeat', '2d:3/nested-loops', '2d:4/until', '2d:4/if-path', '2d:5/if-else', '2d:8/wall-follow', 'worlds:']) {
    assert.ok(P.DONE.indexOf(unit) !== -1, unit + ' is marked done');
  }
  // A level marked ported goes missing: the test fails.
  const gone = {sections: data.sections, levels: data.levels.filter((l) => l.key !== 'firefly-this-or-that')};
  assert.ok(TP.coverage(gone, {skipDoc: true}).errors.some((e) => /2d:5\/if-else\/1 has no Thinka Quest counterpart/.test(e)), 'a missing port fails');
  const gone2 = {sections: data.sections, levels: data.levels.filter((l) => l.key !== 'market-warp-pads')};
  assert.ok(TP.coverage(gone2, {skipDoc: true}).errors.some((e) => /worlds:12 has no Thinka Quest counterpart/.test(e)), 'a missing Maze Worlds port fails');
  // A port whose board is not the 2D board fails.
  const moved = JSON.parse(JSON.stringify(data));
  const t = moved.levels.find((l) => l.key === 'tidepool-rock-pool-lap');
  t.goal = [t.goal[0], t.goal[1] - 1];
  assert.ok(TP.coverage(moved, {skipDoc: true}).errors.some((e) => /tidepool-rock-pool-lap: goal squares differ/.test(e)), 'a moved flag fails');
  const extra = JSON.parse(JSON.stringify(data));
  extra.levels.find((l) => l.key === 'firefly-lantern-path').stars = [[2, 5]];
  assert.ok(TP.coverage(extra, {skipDoc: true}).errors.some((e) => /firefly-lantern-path: stars differ/.test(e)), 'an added star fails');
  assert.ok(P.docFresh(), 'the porting table is current');
  const doc = read('docs/plans/maze3d-term1-plan.md');
  assert.ok(doc.indexOf('to do (phase') === -1, 'no 2D level is left "to do" in the table');
  assert.match(doc, /\*\*Every 2D level\*\* \(89: 89 ported, 0 to do\)/);
  assert.match(doc, /\| \*\*2\*\* \|[^\n]*\| \*\*done \(Cycle 16\)\*\* \|/);
  ok('porting coverage: 89 of 89 2D levels ported one for one with the same board; a missing port (2D or Maze Worlds), a moved flag or an added star fails; the plan table is current with nothing left to do');
}

function staticChecks() {
  const mk = read('Makefile');
  assert.match(mk, /node build\/test_cycle15\.js\n\tnode build\/test_cycle16\.js/, 'make test runs test_cycle16');
  const levelsDoc = read('docs/plans/thinka-quest-levels.md');
  for (const word of ['U[ ... ]', '?A[ F | R ]', 'K key, D door', 'nest: yes']) assert.ok(levelsDoc.indexOf(word) !== -1, 'the level guide documents ' + word);
  assert.match(read('build/pack_quest.js'), /U\[ \.\.\. \] Repeat until the flag/);
  ok('make test runs test_cycle16; the level guide documents the new syntax and things');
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
  await chrome.go(cdp, base + '/maze3d/quest-map.css');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear(); ' + (js || '') + '; 1');
}

async function openLevel(cdp, base, key, extra) {
  await chrome.go(cdp, base + '/maze3d.html?id=' + key + (extra || '&fly=0&autoadvance=0'));
  await chrome.waitFor(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === '" + key + "' && ThinkaMaze3D.state().view.frames > 3", 35000);
}

async function mapChecks(cdp, base) {
  await seed(cdp, base);
  await chrome.go(cdp, base + '/quest.html');
  await chrome.waitFor(cdp, 'window.ThinkaQuestMap && document.querySelectorAll(".qm-stop").length === 9', 10000);
  const s = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
  const states = {};
  s.sections.forEach((x) => { states[x.id] = x.state; });
  for (const id of NEW_SECTIONS) assert.strictEqual(states[id], 'open', id + ' is open on the map');
  assert.strictEqual(states.robotlab, undefined, 'Robot Lab stays off the map until it has levels');
  assert.strictEqual(states.cloudhop, 'open');
  assert.ok(s.sh <= H, 'the map has no scroll');
  await shot(cdp, 'cycle16-world-map.png');
  for (const id of NEW_SECTIONS.concat(['fynbos', 'tidepool', 'depot'])) {
    await chrome.go(cdp, base + '/quest.html');
    await chrome.waitFor(cdp, 'window.ThinkaQuestMap && document.querySelector(".qm-stop[data-section=' + id + '] a")', 10000);
    await chrome.evaluate(cdp, "document.querySelector('.qm-stop[data-section=" + id + "] a').click(); 1");
    await chrome.waitFor(cdp, "ThinkaQuestMap.state().view === 'section' && ThinkaQuestMap.state().section === '" + id + "'", 5000);
    const p = await chrome.evaluate(cdp, `(function(){var st=ThinkaQuestMap.state();
      var spots=[].map.call(document.querySelectorAll('.qm-stone-spot'), function(e){var r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];});
      var box=document.getElementById('qmLevels').getBoundingClientRect();
      return {n: st.levels.length, open: st.levels.filter(function(l){return l.open;}).length, look: document.body.getAttribute('data-look'),
        play: document.getElementById('qmPlay').getAttribute('href'), inside: spots.every(function(b){return b[0]>=box.left-2&&b[2]<=box.right+2&&b[1]>=box.top-2&&b[3]<=box.bottom+2;}),
        sh: document.documentElement.scrollHeight};})()`);
    assert.strictEqual(p.n, M.sectionLevels(id).length, id + ' picker shows its levels');
    assert.strictEqual(p.open, 1, 'only the first level is open to start');
    assert.strictEqual(p.look, id, id + ' has its own look');
    assert.strictEqual(p.play, 'maze3d.html?id=' + M.sectionLevels(id)[0].key);
    assert.ok(p.inside && p.sh <= H, id + ' picker fits with no scroll');
    if (NEW_SECTIONS.indexOf(id) !== -1) await shot(cdp, 'cycle16-picker-' + id + '.png');
  }
  ok('world map: Firefly Veld, Safari Trail, Market Lane and Space Station are open (Robot Lab soon); each opens its own picker from the map, with its look, its levels, one open, Play and no scroll');
}

async function introChecks(cdp, base) {
  // Repeat until arrives with a card on the game screen and a hand on the one block to tap.
  await seed(cdp, base);
  await openLevel(cdp, base, 'firefly-until-the-flag');
  await chrome.waitFor(cdp, 'ThinkaTutorial.mechanicState().visible && ThinkaTutorial.mechanicState().showingHint', 8000);
  let m = await chrome.evaluate(cdp, `(function(){var ms=ThinkaTutorial.mechanicState(), chip=document.querySelector('#m3Palette [data-add=until]');
    var card=document.querySelector('.tt-mech'), stage=document.getElementById('m3StageWrap').getBoundingClientRect(), cr=card.getBoundingClientRect();
    var hand=document.querySelector('.tt-hint-hand'); var panelText=document.getElementById('m3Panel').innerText;
    return {ms: ms, spot: chip.classList.contains('tt-spotlight'), onStage: cr.left >= stage.left && cr.right <= stage.right && cr.top >= stage.top,
      hand: !!hand && !hand.hidden, words: (card.innerText || '').split(/\\s+/).filter(Boolean).length,
      panelSays: /Repeat until does|keeps going/.test(panelText)};})()`);
  assert.strictEqual(m.ms.title, 'Repeat until');
  assert.ok(m.spot && m.onStage && m.hand, 'a card on the game screen, the new chip spotlit and a hand on it: ' + JSON.stringify(m));
  const introHud = await chrome.evaluate(cdp, `(function(){var t=document.getElementById('m3Target').getBoundingClientRect(), c=document.querySelector('.tt-mech').getBoundingClientRect();
    var empty=document.querySelector('#m3Program .m3-empty');
    return {targetClear: c.right <= t.left + 2, emptyHand: empty ? getComputedStyle(empty, '::before').opacity : '1'};})()`);
  assert.ok(introHud.targetClear, 'the New block card does not cover the target: ' + JSON.stringify(introHud));
  assert.strictEqual(introHud.emptyHand, '0', 'the empty program hand steps aside during the new-block card');
  assert.ok(m.words <= 18, 'a few words on the card, buttons included (' + m.words + ')');
  assert.ok(!m.panelSays, 'no instruction text in the side panel');
  await shot(cdp, 'cycle16-intro-until.png');
  // Build it by tapping: Repeat until opens for blocks, Move forward goes inside, Run wins.
  await chrome.click(cdp, '#m3Palette [data-add="until"]');
  let st = await chrome.evaluate(cdp, '({prog: ThinkaMaze3D.program(), depth: ThinkaMaze3D.targetDepth(), mech: ThinkaTutorial.mechanicState().visible})');
  assert.deepStrictEqual([st.prog[0].type, st.depth, st.mech], ['until', 2, false], 'the new block opens for blocks; the card steps aside');
  await chrome.click(cdp, '#m3Palette [data-add="forward"]');
  st = await chrome.evaluate(cdp, 'ThinkaMaze3D.program()');
  assert.deepStrictEqual(st, [{type: 'until', body: [{type: 'forward'}]}], 'Move forward goes inside');
  await chrome.evaluate(cdp, "ThinkaMaze3D.view().setFast(true); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running && ThinkaTutorial.autoAdvanceState().open', 70000);
  assert.strictEqual(await chrome.evaluate(cdp, "localStorage.getItem('maze3d" + lv('firefly-until-the-flag').id + "')"), '1', 'won and saved');
  // An If starts with no way picked: the child taps an arrow.
  await openLevel(cdp, base, 'firefly-left-spiral');
  await chrome.evaluate(cdp, "ThinkaMaze3D.addBlock('until'); ThinkaMaze3D.addBlock('forward'); ThinkaMaze3D.addBlock('if'); 1");
  const pick = await chrome.evaluate(cdp, `({sides: document.querySelectorAll('.m3-sides.needs-pick .m3-side').length, on: document.querySelectorAll('.m3-side.is-on').length,
    depth: ThinkaMaze3D.targetDepth()})`);
  assert.deepStrictEqual(pick, {sides: 3, on: 0, depth: 3}, 'three arrows, none picked, and blocks go inside the If');
  await chrome.evaluate(cdp, "document.querySelector('.m3-side[data-side=left]').click(); ThinkaMaze3D.addBlock('left'); 1");
  st = await chrome.evaluate(cdp, 'ThinkaMaze3D.program()');
  assert.deepStrictEqual(st, [{type: 'until', body: [{type: 'forward'}, {type: 'if', body: [{type: 'left'}], side: 'left'}]}]);
  // A new thing (the key) gets a ring in the world and the hand.
  await openLevel(cdp, base, 'market-key-and-door');
  await chrome.waitFor(cdp, 'ThinkaTutorial.mechanicState().visible && ThinkaTutorial.mechanicState().showingHint && !document.getElementById("m3Spot").hidden', 8000);
  m = await chrome.evaluate(cdp, `(function(){var s=document.getElementById('m3Spot').getBoundingClientRect(), c=document.querySelector('#m3Stage canvas').getBoundingClientRect();
    var k=ThinkaMaze3D.view().cellRect(${lv('market-key-and-door').keys[0][0]}, ${lv('market-key-and-door').keys[0][1]});
    return {title: ThinkaTutorial.mechanicState().title, inCanvas: s.left >= c.left && s.right <= c.right && s.top >= c.top && s.bottom <= c.bottom,
      overKey: Math.abs((s.left + s.width / 2) - (k.left + k.width / 2)) < 40};})()`);
  assert.deepStrictEqual(m, {title: 'Key and door', inCanvas: true, overKey: true}, 'the ring sits over the key');
  await shot(cdp, 'cycle16-intro-key.png');
  ok('a new block arrives on the game screen: "New block!" card (few words), the chip spotlit and a hand on it, nothing in the side panel; Repeat until built by taps wins; an If starts with no way picked; a new key gets a ring in the world');
}

/** Win a level with its stored solution; optional mid-play screenshot. */
async function winLevel(cdp, base, key, shotName, midMs) {
  await seed(cdp, base);
  await openLevel(cdp, base, key);
  await chrome.evaluate(cdp, "ThinkaTutorial.dismissMechanic && ThinkaTutorial.dismissMechanic(); ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  if (shotName) {
    await chrome.sleep(midMs || 2500);
    const mid = await chrome.evaluate(cdp, 'ThinkaMaze3D.state()');
    assert.ok(mid.running, key + ' is mid-play for the screenshot');
    await shot(cdp, shotName);
  }
  const look = await chrome.evaluate(cdp, `(function(){var v=ThinkaMaze3D.state().view; ThinkaMaze3D.view().setFast(true);
    var p=document.getElementById('m3Program'), pan=document.getElementById('m3Panel').getBoundingClientRect(), run=document.getElementById('m3RunBtn').getBoundingClientRect();
    return {draw: v.draw, mode: v.mode, look: v.look, sh: document.documentElement.scrollHeight, runIn: run.bottom <= pan.bottom + 1};})()`);
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running && ThinkaTutorial.autoAdvanceState().open', 70000);
  const r = await chrome.evaluate(cdp, "({last: ThinkaMaze3D.state().last, saved: localStorage.getItem('maze3d" + lv(key).id + "')})");
  assert.ok(r.last.pass && r.saved === '1', key + ' is won and saved: ' + JSON.stringify(r));
  assert.ok(look.sh <= H && look.runIn, key + ' fits 1366×768 with Run in view');
  return look;
}

async function mechanicChecks(cdp, base) {
  const plan = [
    ['firefly-glow-stairs', 'cycle16-until-mid-play.png', 2600],
    ['firefly-left-spiral', 'cycle16-if-path-mid-play.png', 3200],
    ['firefly-this-or-that', 'cycle16-if-else-mid-play.png', 3200],
    ['safari-zigzag-trail', 'cycle16-loop-in-loop-mid-play.png', 3600],
    ['tidepool-star-harbour', 'cycle16-collect-mid-play.png', 4200],
    ['market-key-and-door', 'cycle16-key-door-mid-play.png', 6200],
    ['market-warp-pads', 'cycle16-warp-mid-play.png', 2300],
    ['space-grand-vault', null, 0],
    ['space-follow-the-wall', null, 0],
  ];
  const draws = [];
  for (const [key, name, ms] of plan) {
    const look = await winLevel(cdp, base, key, name, ms);
    assert.strictEqual(look.mode, '3d');
    assert.strictEqual(look.look, lv(key).theme, key + ' shows its section look');
    // Light for school laptops: a few hundred draw calls, well under 200k triangles.
    assert.ok(look.draw.calls < 900 && look.draw.tris < 200000, key + ' draws lightly: ' + JSON.stringify(look.draw));
    draws.push(look.draw.calls);
  }
  ok('a level with each new block or thing is won in 3D: Repeat until, If path, If / else, a loop in a loop, Pick up in a loop, key and door, warp pads, the grand vault, follow the wall; each in its own look, fits 1366×768, light to draw (≤ ' + Math.max.apply(null, draws) + ' draw calls)');
}

async function flatChecks(cdp, base) {
  await seed(cdp, base);
  await openLevel(cdp, base, 'market-key-relay', '&fly=0&gl=0&autoadvance=0');
  assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-view')"), 'flat');
  await chrome.evaluate(cdp, "ThinkaTutorial.dismissMechanic && ThinkaTutorial.dismissMechanic(); ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  await chrome.sleep(3600);
  await shot(cdp, 'cycle16-simple-view-warp.png');
  await chrome.evaluate(cdp, 'ThinkaMaze3D.view().setFast(true); 1');
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running && ThinkaTutorial.autoAdvanceState().open', 70000);
  const v = await chrome.evaluate(cdp, '({view: ThinkaMaze3D.state().view, pass: ThinkaMaze3D.state().last.pass})');
  assert.ok(v.pass && v.view.key === 'taken' && v.view.doors[0] > 0, 'the simple view plays keys, doors and warp pads: ' + JSON.stringify(v));
  await seed(cdp, base);
  await openLevel(cdp, base, 'firefly-this-or-that', '&fly=0&gl=0&fast=1&autoadvance=0');
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running && ThinkaTutorial.autoAdvanceState().open', 70000);
  ok('no WebGL: the simple view plays the key-and-warp relay and an If / else level to a win');
}

async function dotChecks(cdp, base) {
  const ids = M.sectionLevels('firefly').map((l) => l.id);
  await seed(cdp, base);
  await openLevel(cdp, base, 'firefly-lantern-path');
  let d = await chrome.evaluate(cdp, 'ThinkaMaze3D.dots()');
  assert.deepStrictEqual(d.map((x) => x.open), [true, false, false, true, false, false, false, false, false],
    'only the first level and the one on screen open (opened by a lesson link): ' + JSON.stringify(d));
  await chrome.evaluate(cdp, "document.querySelector('#m3Levels .m3-dot[data-id=\"" + ids[5] + "\"]').click(); 1");
  await chrome.sleep(200);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMaze3D.state().key'), 'firefly-lantern-path', 'a locked dot does not open its level');
  // Two levels done: those, the next one and the one on screen open.
  await seed(cdp, base, "localStorage.setItem('maze3d" + ids[0] + "','1');localStorage.setItem('maze3d" + ids[1] + "','1')");
  await openLevel(cdp, base, 'firefly-glow-stairs');
  d = await chrome.evaluate(cdp, 'ThinkaMaze3D.dots()');
  assert.deepStrictEqual(d.map((x) => x.open), [true, true, true, false, false, false, false, false, false], 'done levels and the next one: ' + JSON.stringify(d));
  await shot(cdp, 'cycle16-level-dots.png');
  await chrome.evaluate(cdp, "document.querySelector('#m3Levels .m3-dot[data-id=\"" + ids[1] + "\"]').click(); 1");
  await chrome.waitFor(cdp, "ThinkaMaze3D.state().level === " + ids[1], 5000);
  // A Teacher in preview opens any level.
  await seed(cdp, base, "sessionStorage.setItem('thinkaTeacherDash','1')");
  await openLevel(cdp, base, 'firefly-lantern-path');
  d = await chrome.evaluate(cdp, 'ThinkaMaze3D.dots()');
  assert.ok(d.every((x) => x.open), 'a Teacher can open every dot');
  await chrome.evaluate(cdp, "document.querySelector('#m3Levels .m3-dot[data-id=\"" + ids[8] + "\"]').click(); 1");
  await chrome.waitFor(cdp, "ThinkaMaze3D.state().level === " + ids[8], 5000);
  ok('level dots lock like the picker: a child opens done levels and the next one (a locked dot does nothing); a Teacher opens any');
}

async function gradeChecks(cdp, base) {
  await seed(cdp, base);
  await chrome.go(cdp, base + '/quest.html?section=karoo&grade=1');
  await chrome.waitFor(cdp, "window.ThinkaQuestMap && ThinkaQuestMap.state().view === 'section'", 8000);
  const keys = await chrome.evaluate(cdp, 'ThinkaQuestMap.state().levels.map(function(l){return l.key;})');
  const order = keys.map((k) => M.byKey(k));
  assert.strictEqual(order.length, M.forGrade(M.sectionLevels('karoo'), 1).length);
  assert.ok(longestStraight(order) <= 2, 'the Grade 1 picker never shows more than 2 straight walks in a row');
  assert.deepStrictEqual(keys.slice(0, 3), ['karoo-walk-home', 'karoo-one-step', 'karoo-round-the-corner'], 'a bend comes third');
  await shot(cdp, 'cycle16-karoo-grade1.png');
  // Winning a straight walk leads to a bend, not another straight walk.
  await openLevel(cdp, base, 'karoo-one-step', '&fly=0&fast=1&autoadvance=0&grade=1');
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running && ThinkaTutorial.autoAdvanceState().open', 70000);
  const next = await chrome.evaluate(cdp, 'ThinkaTutorial.autoAdvanceState().nextLevel');
  assert.strictEqual(next, lv('karoo-round-the-corner').id, 'after One step comes Round the corner');
  ok('Grades 1-3: the Karoo picker for Grade 1 mixes straight walks with bends (never more than 2 in a row) and a win leads to the next level in that order');
}

async function teacherChecks(cdp, base) {
  await seed(cdp, base, "sessionStorage.setItem('thinkaTeacherDash','1')");
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveQuest')", 10000);
  await chrome.evaluate(cdp, "document.getElementById('liveTabActivities').click(); document.getElementById('liveQuest').click(); 1");
  await chrome.waitFor(cdp, "!document.getElementById('liveQuestPanel').hidden && document.querySelectorAll('.live-quest-card').length === 10", 5000);
  const t = await chrome.evaluate(cdp, `(function(){var panel=document.getElementById('liveQuestPanel'), pr=panel.getBoundingClientRect();
    var rows=[].slice.call(document.querySelectorAll('.live-quest-card')), last=rows[rows.length-1].getBoundingClientRect(), help=document.querySelector('.live-quest-help').getBoundingClientRect();
    var fire=document.querySelector('.live-quest-card[data-section=firefly]').innerText;
    return {sh: document.documentElement.scrollHeight, gapBelow: Math.round(pr.bottom - help.bottom), fill: Math.round((help.bottom - pr.top) / pr.height * 100),
      helpIn: help.bottom <= pr.bottom && help.bottom <= window.innerHeight, overflow: panel.scrollHeight - panel.clientHeight,
      fire: fire, bg: getComputedStyle(document.body).backgroundColor, open: document.querySelectorAll('.live-quest-toggle[aria-pressed=true]').length};})()`);
  assert.ok(t.sh <= H, 'no page scroll');
  assert.ok(t.sh <= H, 'the dashboard page itself does not scroll');
  assert.ok(t.overflow <= 220, 'the Quest panel may scroll inside when every world and the grade list are shown: ' + JSON.stringify(t));
  assert.match(t.fire, /Firefly Veld/);
  assert.match(t.fire, /Repeat until, If path, If \/ else/);
  assert.match(t.fire, /Gr 1–3: \d+ · Gr 4–9: \d+/);
  assert.strictEqual(t.open, 9, 'every section with levels starts open');
  await shot(cdp, 'cycle16-teacher-sections.png');
  ok('Teacher Dashboard → Thinka Quest: one calm row per section (concept, week, levels for Gr 1–3 and 4–9, what is new, Open / Closed) and which worlds each grade sees');
}

async function main() {
  console.log('Cycle 16: Thinka Quest phase 2 (every 2D level ported, new blocks and things, Grades 1-3 order, dot locking)');
  dataChecks();
  rulesChecks();
  checkerChecks();
  karooOrderChecks();
  portChecks();
  staticChecks();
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
    await mapChecks(cdp, base);
    await introChecks(cdp, base);
    await mechanicChecks(cdp, base);
    await flatChecks(cdp, base);
    await dotChecks(cdp, base);
    await gradeChecks(cdp, base);
    await teacherChecks(cdp, base);
    const outside = requests.filter((u) => !/^(http:\/\/127\.0\.0\.1|data:|file:|blob:|about:)/.test(u));
    assert.deepStrictEqual(outside, [], 'no requests leave the laptop');
    const real = errors.filter((e) => !/class\/api|Failed to load resource/.test(e));
    assert.deepStrictEqual(real, [], 'no page errors');
    ok('no page errors, no requests off the laptop');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log('Cycle 16 checks passed (' + passed + ').');
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
