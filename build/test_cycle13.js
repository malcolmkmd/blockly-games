#!/usr/bin/env node
/**
 * Cycle 13: Thinka Quest (the 3D world, formerly "Thinka Bot's 3D Maze").
 *
 * ITEM 1: a cuter 3D Thinka Bot, a better camera and a level fly-over.
 *   - the bot renders in WebGL, big enough to read (on-screen height); the
 *     body faces the way it walks. (Cycle 13's big head-turn toward the
 *     camera was superseded in Cycle 14: the head stays with the body, only
 *     a slight cheat, so the facing is obvious; see test_cycle14.js.)
 *   - the chosen camera angle is the default; several candidates are
 *     rendered side by side (cycle13-camera-*.png) when THINKA_SHOTS is set;
 *   - the fly-over plays on a level's first visit only: not on a retry
 *     (Run, Start over), not when the level is picked again, not after a
 *     reload in the same visit; a real tap ends it; left alone it settles on
 *     the play view in under 4.5 s; ?fast=1 and ?fly=0 skip it;
 *   - direct mode: the coach, goal line, "New block!" card and the miss
 *     tip sit on the game screen; the left panel holds blocks, the program
 *     and the controls only (no sentences), at 1366×768 with no scroll;
 *   - the student-facing name is Thinka Quest (page header, Games card).
 * ITEM 2: the Thinka Quest level checker (build/quest_check.js).
 *   - `make test-levels` runs it; `make test-quest` runs it alone, for one
 *     level (LEVEL=3 or LEVEL=garden/3) or one theme (THEME=garden);
 *   - its self-test catches a deliberately impossible level (and other
 *     broken ones); an unknown level filter fails with a clear message;
 *   - every Quest level is found and proven from the level data alone.
 * With THINKA_SHOTS set, saves cycle13-*.png (and cycle13-camera-*.png).
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle13.js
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
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain'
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

// ---------------------------------------------------------------------------
// Node checks

function staticChecks() {
  const world = read('appengine/maze3d/world.js');
  // Cycle 14 replaced the Cycle 13 bot with the sculpted one in maze3d/bot.js.
  for (const part of ['Maze3DBot.build', 'function lively', 'flyOver', 'skipFly', 'faceToCamera']) {
    assert.ok(world.indexOf(part) !== -1, 'world.js has ' + part);
  }
  assert.ok(read('appengine/maze3d/bot.js').indexOf('blush') !== -1, 'the bot still blushes');
  assert.match(world, /var CAM = \{pitch: 38, yaw: 18, fov: 30\}/, 'the chosen camera angle is the default');
  const game = read('appengine/maze3d/game.js');
  assert.ok(!/direct: false/.test(game), 'Thinka Quest runs the tutorial on the game screen');
  assert.match(game, /stage: '#m3StageWrap'/);
  assert.match(game, /M\.LIMITS/, 'the page uses the same limits as the level checker');
  const page = read('appengine/maze3d.html');
  assert.match(page, /<span>Thinka Quest<\/span>/);
  assert.match(page, /<title>Thinka Games : Thinka Quest<\/title>/);
  assert.ok(!/3D Maze/.test(page), 'no "3D Maze" left on the page');
  // Cycle 15: Thinka Quest has its own home (a Home tile), not a Games card.
  assert.match(read('appengine/index.html'), /<strong>Thinka Quest<\/strong>/);
  const mk = read('Makefile');
  assert.match(mk, /^test-levels:\n\tnode build\/test_levels\.js\n\tnode build\/quest_check\.js$/m, 'make test-levels runs the Quest checker');
  assert.match(mk, /^test-quest:\n\tnode build\/quest_check\.js \$\(if \$\(LEVEL\),--level \$\(LEVEL\)\) \$\(if \$\(THEME\),--theme \$\(THEME\)\)$/m, 'make test-quest LEVEL=… THEME=…');
  assert.match(mk, /node build\/test_cycle13\.js/);
  assert.ok(fs.existsSync(path.join(REPO, 'docs/plans/thinka-quest-levels.md')), 'how to add and check a level is written down');
  assert.match(read('appengine/maze3d/levels.js'), /@thinka-quest-levels/, 'the level file carries the discovery marker');
  ok('static: new bot parts, chosen camera, direct mode, shared limits, Thinka Quest name, make test-levels / test-quest wiring, docs');
}

function runMake(args) {
  return spawnSync('make', ['-s', 'test-quest'].concat(args || []), {cwd: REPO, encoding: 'utf8'});
}

function checkerChecks() {
  const Q = require('./quest_check.js');
  // The impossible level: the flag sits across two squares of water.
  const impossible = {id: 1, title: 'Cut off', theme: 'test', mapType: 'grid3d', challenge: 'build', mission: ['🏁', 'Go'],
    map: ['00..0'], start: [0, 0, 1], goal: [4, 0], palette: ['forward', 'left', 'right', 'jump'], par: 3};
  const r = Q.checkLevel(impossible, {rules: M, file: 'test', chips: null, opts: {}});
  assert.ok(r.errors.some((e) => /unsolvable/.test(e)), 'an impossible level fails: ' + JSON.stringify(r.errors));
  const self = Q.selfTest();
  assert.deepStrictEqual(self.fails, [], 'the self-test catches every broken level');
  assert.ok(self.cases >= 20, 'the self-test has many broken-level cases');

  let out = runMake(['LEVEL=3']);
  assert.strictEqual(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /Checking level 3 \(1 of \d+ levels\)/);
  assert.match(out.stdout, /✓ Level 3 · Hop the gap/);
  assert.ok(!/Level 4 ·/.test(out.stdout), 'only the one level');
  out = runMake(['LEVEL=depot/8']);
  assert.strictEqual(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /one-block fix/);
  out = runMake(['THEME=karoo']);
  assert.strictEqual(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, new RegExp('Checking theme karoo \\(' + LEVELS.filter((l) => l.theme === 'karoo').length + ' of'));
  assert.match(out.stdout, /Self-test: \d+\/\d+ deliberately broken levels caught/);
  out = runMake(['LEVEL=999']);
  assert.notStrictEqual(out.status, 0, 'an unknown level fails');
  assert.match(out.stdout, /no Thinka Quest level matches level 999/);
  const all = spawnSync(process.execPath, [path.join(__dirname, 'quest_check.js'), '--json'], {encoding: 'utf8'});
  assert.strictEqual(all.status, 0, all.stdout.slice(-2000));
  const rep = JSON.parse(all.stdout);
  assert.strictEqual(rep.results.length, LEVELS.length, 'every level is found from the level data');
  assert.ok(rep.results.every((x) => x.method === 'search' || x.method === 'reference'), 'each level names its proof');
  ok('level checker: an impossible level fails; self-test ' + self.cases + '/' + self.cases + '; make test-quest LEVEL=3, LEVEL=depot/8, THEME=karoo pass; LEVEL=999 fails clearly; all ' + LEVELS.length + ' levels found and proven');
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
  await chrome.sleep(150);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function seed(cdp, base) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear(); 1');
}

async function open(cdp, base, query) {
  await chrome.go(cdp, base + '/maze3d.html' + query);
  await chrome.waitFor(cdp, "window.ThinkaMaze3D && document.body.getAttribute('data-view') && ThinkaMaze3D.state().view.frames > 3", 35000);
}

async function tapStage(cdp) {
  const at = await chrome.evaluate(cdp, "(function(){ var r = document.getElementById('m3StageWrap').getBoundingClientRect(); return {x: r.left + r.width * 0.5, y: r.top + r.height * 0.8}; })()");
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: at.x, y: at.y, button: 'left', buttons: 1, clickCount: 1});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: at.x, y: at.y, button: 'left', buttons: 0, clickCount: 1});
}

const FACINGS = {E: [], N: [{type: 'left'}], W: [{type: 'left'}, {type: 'left'}], S: [{type: 'right'}]};

/** Turn Thinka Bot on Level 3 (starts facing east) and let it settle. */
async function face(cdp, d) {
  await chrome.evaluate(cdp, 'ThinkaMaze3D.setProgram(' + JSON.stringify(FACINGS[d]) + '); 1');
  if (FACINGS[d].length) {
    await chrome.evaluate(cdp, 'ThinkaMaze3D.run(); 1');
    await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running', 40000);
  }
  await chrome.sleep(900);
  return chrome.evaluate(cdp, '({face: ThinkaMaze3D.view().faceToCamera(), rect: ThinkaMaze3D.view().botRect(), dbg: ThinkaMaze3D.view().debug(), colors: ThinkaMaze3D.view().sample()})');
}

async function botChecks(cdp, base) {
  await seed(cdp, base);
  const seen = {};
  for (const d of ['E', 'N', 'W', 'S']) {
    await open(cdp, base, '?level=3&fast=1&autoadvance=0');
    seen[d] = await face(cdp, d);
    if (d === 'N') await shot(cdp, 'cycle13-bot-looks-back.png');
  }
  const e = seen.E;
  const stage = await chrome.evaluate(cdp, "(function(){ var r = document.getElementById('m3StageWrap').getBoundingClientRect(); return {left: r.left, top: r.top, right: r.right, bottom: r.bottom}; })()");
  assert.strictEqual(e.dbg.mode, '3d');
  assert.ok(e.colors >= 12, 'the 3D world shows a real scene (' + e.colors + ' colours)');
  assert.ok(e.rect.height >= 90 && e.rect.left >= stage.left && e.rect.left + e.rect.width <= stage.right && e.rect.top >= stage.top,
      'Thinka Bot is on screen and big ' + JSON.stringify([e.rect, stage]));
  // Cycle 14: the face shows when Thinka Bot faces you or sideways, and
  // facing away you see the plain back of its head (no looking back).
  assert.ok(seen.S.face >= 0.5 && seen.E.face > 0, 'the face reads facing S and E ' + JSON.stringify([seen.S.face, seen.E.face]));
  assert.ok(seen.N.face < 0, 'facing away, you see the back of the head (' + seen.N.face + ')');
  const dirs = Object.keys(seen).map((d) => seen[d].dbg.cell.dir);
  assert.deepStrictEqual(dirs, [1, 0, 3, 2], 'Thinka Bot really faces east, north, west, south');
  const n = seen.N.dbg;
  for (const d of Object.keys(seen)) {
    assert.ok(Math.abs(seen[d].dbg.headYaw) <= 0.35, 'the head stays with the body facing ' + d + ' (' + seen[d].dbg.headYaw + ' rad)');
  }
  assert.deepStrictEqual(n.cam, {pitch: 38, yaw: 18, fov: 30}, 'the chosen camera');
  ok('Thinka Bot renders (' + Math.round(e.rect.height) + 'px); face to camera E/N/W/S ' +
      ['E', 'N', 'W', 'S'].map((d) => seen[d].face).join(' / ') + ' (head stays with the body); it really faces the way it walks');
}

async function cameraCandidates(cdp, base) {
  if (!SHOTS) return;
  const cands = [
    {name: 'a-old-47', cam: '47,14,34', note: 'Cycle 9 angle: face hidden facing away, top of head'},
    {name: 'b-34-low', cam: '34,18,30', note: 'lowest: biggest faces, rows squash, trees hide more'},
    {name: 'c-38-chosen', cam: '38,18,30', note: 'chosen: faces read every way, grid and arrow clear'},
    {name: 'd-55-top', cam: '55,10,34', note: 'high: grid clearest, faces mostly hidden'},
  ];
  const sheet = [];
  for (const c of cands) {
    const crops = [];
    let full = null;
    for (const d of ['E', 'N', 'W', 'S']) {
      await open(cdp, base, '?level=3&fast=1&autoadvance=0&cam=' + c.cam);
      const st = await face(cdp, d);
      const r = st.rect, size = Math.max(r.width, r.height) + 30;
      const clip = {x: Math.max(0, r.left + r.width / 2 - size / 2), y: Math.max(0, r.top + r.height / 2 - size / 2), width: size, height: size, scale: 200 / size};
      crops.push({d: d, face: st.face, img: (await cdp.send('Page.captureScreenshot', {format: 'png', clip})).data});
      if (d === 'E') full = (await cdp.send('Page.captureScreenshot', {format: 'png'})).data;
    }
    sheet.push({c: c, full: full, crops: crops});
  }
  for (const s of sheet) {
    const html = '<meta charset="utf-8"><body style="margin:0;background:#FFF8E8;font:600 18px sans-serif;color:#3E2549"><div style="display:flex">' +
      '<img src="data:image/png;base64,' + s.full + '" style="width:968px;height:544px">' +
      '<div style="display:grid;grid-template-columns:196px 196px;gap:4px;padding:4px">' +
      s.crops.map((k) => '<div><img src="data:image/png;base64,' + k.img + '" style="width:196px;height:196px;display:block;border-radius:10px">' +
        '<div>Facing ' + k.d + ' · face ' + k.face + '</div></div>').join('') +
      '</div></div><div style="padding:10px 14px;font-size:22px">Camera ' + s.c.name + ' (pitch, yaw, zoom = ' + s.c.cam + '): ' + s.c.note + '</div></body>';
    const file = path.join(require('os').tmpdir(), 'cycle13-sheet.html');
    fs.writeFileSync(file, html);
    await chrome.go(cdp, 'file://' + file);
    await chrome.sleep(250);
    await chrome.screenshot(cdp, path.join(SHOTS, 'cycle13-camera-' + s.c.name + '.png'));
  }
  ok('camera candidates rendered side by side: ' + cands.map((c) => c.name).join(', '));
}

async function flyChecks(cdp, base) {
  await seed(cdp, base);
  // First visit: the fly-over plays.
  await open(cdp, base, '?level=2&autoadvance=0');
  let f = await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly');
  assert.ok(f.on && f.plays === 1, 'first visit: the fly-over plays ' + JSON.stringify(f));
  assert.ok(f.dur > 1.5 && f.dur <= 4.5, 'brief: ' + f.dur + ' s');
  await chrome.sleep(250);
  await shot(cdp, 'cycle13-flyover-start.png');
  // A real tap on the game screen ends it.
  await tapStage(cdp);
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().fly.on', 15000);
  f = await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly');
  assert.ok(f.skipped, 'a tap ended it ' + JSON.stringify(f));
  // Retries: Run, Start over, the same level again, a reload: no fly-over.
  await chrome.evaluate(cdp, "ThinkaMaze3D.setProgram([{type:'forward'}]); ThinkaMaze3D.run(); 1");
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running', 40000);
  await chrome.click(cdp, '#m3ResetBtn');
  await chrome.evaluate(cdp, 'ThinkaMaze3D.selectLevel(ThinkaMaze3D.LEVELS.findIndex(function(l){return l.id === 2;})); 1');
  f = await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly');
  assert.ok(!f.on && f.plays === 1, 'Run, Start over and picking the level again do not replay it ' + JSON.stringify(f));
  await open(cdp, base, '?level=2&autoadvance=0');
  f = await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly');
  assert.ok(!f.on && f.plays === 0, 'a reload in the same visit does not replay it ' + JSON.stringify(f));
  // A new level flies; left alone it settles on the play view by itself.
  // (Since Cycle 16 the dots of levels not reached yet are locked, so the test opens them directly.)
  await chrome.evaluate(cdp, 'ThinkaMaze3D.selectLevel(ThinkaMaze3D.LEVELS.findIndex(function(l){return l.id === 22;})); 1');
  f = await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly');
  assert.ok(f.on, 'a level not seen yet flies ' + JSON.stringify(f));
  await chrome.waitFor(cdp, 'ThinkaMaze3D.state().fly.t >= 1.3', 45000);
  await shot(cdp, 'cycle13-flyover-mid.png');
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().fly.on', 70000);
  f = await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly');
  assert.ok(!f.skipped && f.t >= f.dur - 0.05, 'it settled by itself ' + JSON.stringify(f));
  // A tap on a block during the fly-over ends it and still adds the block.
  await chrome.evaluate(cdp, 'ThinkaMaze3D.selectLevel(ThinkaMaze3D.LEVELS.findIndex(function(l){return l.id === 12;})); 1');
  assert.ok((await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly')).on);
  const chip = await chrome.evaluate(cdp, "(function(){ var r = document.querySelector('#m3Palette [data-add=\"forward\"]').getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()");
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: chip.x, y: chip.y, button: 'left', buttons: 1, clickCount: 1});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: chip.x, y: chip.y, button: 'left', buttons: 0, clickCount: 1});
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().fly.on', 15000);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMaze3D.state().blocks'), 1, 'the tapped block was still added');
  // ?fast=1 and ?fly=0 never fly.
  await seed(cdp, base);
  await open(cdp, base, '?level=5&fast=1');
  assert.strictEqual((await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly')).plays, 0, '?fast=1 skips it');
  await open(cdp, base, '?level=5&fly=0');
  assert.strictEqual((await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly')).plays, 0, '?fly=0 skips it');
  // Cycle 14: the fly-over only knows Thinka Bot's square and the flag's
  // (it sweeps over the board and never traces the answer).
  const ends = await chrome.evaluate(cdp, 'ThinkaMaze3D.flyCells()');
  const lv5 = M.byId(5);
  assert.strictEqual(ends.length, 2);
  assert.deepStrictEqual([ends[0].x, ends[0].y], lv5.start.slice(0, 2));
  assert.deepStrictEqual([ends[1].x, ends[1].y], lv5.goal, 'the fly-over goes from Thinka Bot to the flag');
  ok('fly-over: plays on first entry (' + f.dur + ' s), a tap ends it (a block tap still adds the block), never on Run / Start over / picking the level again / a reload; settles by itself; ?fast=1 and ?fly=0 skip it');
}

/** Text in the left panel that is not a block, a button or a control. */
const PANEL = `(function(){
  function vis(e){ if (!e) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    for (var p = e; p && p.nodeType === 1; p = p.parentElement) { var cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false; } return true; }
  var panel = document.getElementById('m3Panel'), stage = document.getElementById('m3StageWrap');
  var essays = [], w = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    var n = w.currentNode, pe = n.parentElement, txt = n.nodeValue.replace(/\\s+/g, ' ').trim();
    if (!txt || !vis(pe)) continue;
    if (pe.closest('button, .tb-block, .tt-palette, .tt-pointer')) continue;
    if (txt.split(' ').filter(function(x){ return /[A-Za-z]/.test(x); }).length > 3) essays.push(txt.slice(0, 60));
  }
  var inPanel = [].filter.call(panel.querySelectorAll('.tt-coach, .tt-mission, .tt-mech, .tt-nudge, .tt-step-sub, .m3-story'), vis).map(function(e){ return e.className.split(' ')[0]; });
  var onStage = [].filter.call(stage.querySelectorAll('.tt-coach, .tt-mission, .tt-mech, .tt-nudge'), vis).map(function(e){ return e.className.split(' ')[0]; });
  var labels = [].filter.call(panel.querySelectorAll('.tt-step-label'), vis).map(function(e){ return e.innerText.replace(/\\s+/g, '').trim(); });
  return {essays: essays, inPanel: inPanel, onStage: onStage, labels: labels, sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth};
})()`;

async function panelChecks(cdp, base) {
  await seed(cdp, base);
  const seen = [];
  const look = async (what, name) => {
    const p = await chrome.evaluate(cdp, PANEL);
    assert.deepStrictEqual(p.essays, [], what + ': no instruction sentences in the left panel');
    assert.deepStrictEqual(p.inPanel, [], what + ': no coach, goal, card or tip in the left panel');
    assert.ok(p.sh <= H && p.sw <= W, what + ': no scroll at 1366×768 ' + JSON.stringify([p.sh, p.sw]));
    seen.push(what + ' → stage: ' + (p.onStage.join(', ') || 'world only'));
    if (name) await shot(cdp, name);
    return p;
  };
  await open(cdp, base, '?level=1&autoadvance=0&fly=0');
  await chrome.waitFor(cdp, 'ThinkaTutorial.state().active', 5000);
  await chrome.sleep(700);
  let p = await look('Level 1 coach', 'cycle13-level1-coach.png');
  assert.ok(p.onStage.indexOf('tt-coach') !== -1, 'the Level 1 coach is on the game screen');
  assert.deepStrictEqual(p.labels, ['1Pickblocks', '2Yourprogram'], 'the panel keeps its two short labels');
  const coach = await chrome.evaluate(cdp, "({say: document.querySelector('.tt-coach .tt-coach-say').textContent, look: !document.querySelector('.tt-look').hidden})");
  assert.ok(coach.say.split(/\s+/).length <= 5 && coach.look, 'a few big words, and a ring on the flag: ' + JSON.stringify(coach));
  // Follow the coach like a child, then win.
  for (let i = 0; i < 3; i++) await chrome.click(cdp, '#m3Palette [data-add="forward"]');
  await chrome.sleep(500);
  await look('Level 1 ready to run', 'cycle13-level1-run.png');
  await chrome.click(cdp, '#m3RunBtn');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 70000);
  await chrome.sleep(1200);
  await look('Level 1 win card', 'cycle13-level1-win.png');
  // A "New block!" card.
  await open(cdp, base, '?level=3&autoadvance=0&fly=0');
  await chrome.sleep(700);
  p = await look('Level 3 New block card', 'cycle13-level3-newblock.png');
  assert.ok(p.onStage.indexOf('tt-mech') !== -1, 'the New block card is on the game screen');
  // A miss on the debugging level: the tip is on the game screen.
  const bug = LEVELS.find((l) => l.debug);
  await open(cdp, base, '?level=' + bug.id + '&autoadvance=0&fly=0&fast=1');
  await chrome.click(cdp, '#m3RunBtn');
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running && ThinkaTutorial.runState().nudge', 40000);
  await chrome.waitFor(cdp, "(function(){var n=document.querySelector('#m3StageWrap .tt-nudge'); return n && !n.hidden && parseFloat(getComputedStyle(n).opacity) > 0.9;})()", 10000);
  p = await look('debugging miss', 'cycle13-debug-miss.png');
  assert.ok(p.onStage.indexOf('tt-nudge') !== -1, 'the miss tip is on the game screen');
  // Grades 1–3 and the simple view.
  await open(cdp, base, '?level=6&grade=2&autoadvance=0&fly=0');
  await chrome.sleep(700);
  await look('Grade 2, Level 6', 'cycle13-young-level6.png');
  await open(cdp, base, '?level=7&gl=0&autoadvance=0');
  await chrome.sleep(500);
  await look('simple view (no WebGL)', 'cycle13-flat-level7.png');
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly.plays'), 0, 'the simple view has no fly-over');
  ok('the left panel holds blocks, program and controls only; the tutorial is on the game screen: ' + seen.join('; '));
}

async function main() {
  console.log('Cycle 13: Thinka Quest bot, camera, fly-over and level checker');
  staticChecks();
  checkerChecks();
  const {server, base} = await startServer();
  let browser = null;
  try {
    browser = await chrome.launchChrome(W, H, GL_FLAGS);
    const cdp = browser.cdp;
    const errors = [];
    cdp.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(String((msg.params.exceptionDetails.exception || {}).description || msg.params.exceptionDetails.text).slice(0, 300));
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push('console.error ' + msg.params.args.map((a) => a.value || a.description).join(' ').slice(0, 300));
      }
    });
    await botChecks(cdp, base);
    await flyChecks(cdp, base);
    await panelChecks(cdp, base);
    await cameraCandidates(cdp, base);
    assert.deepStrictEqual(errors, [], 'no page errors');
    ok('no page errors or console errors');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log('Cycle 13 checks passed (' + passed + ').');
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
