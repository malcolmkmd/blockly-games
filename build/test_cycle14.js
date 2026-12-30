#!/usr/bin/env node
/**
 * Cycle 14: the hero 3D Thinka Bot in Thinka Quest (quest-bot-hero-model),
 * plus the fly-over sweep and the Level 7 goal icon.
 *
 *   - the model loads offline: build/make_quest_bot.js made
 *     appengine/maze3d/bot-model.js (up to date, light), loaded with plain
 *     <script> tags (works from file://), no network requests at all, packed
 *     and checked by the offline ZIP; it decodes into a rig with every part
 *     (head, glass screen, ears, antenna, back vent, torso, arms, legs);
 *   - the back of the head has no face (the vent is behind, the screen in
 *     front), and the head stays with the body (only a slight cheat);
 *   - the animations exist: every clip (idle, walk, turn, jump, land,
 *     celebrate, oops, pickup, press, teeter, splash, shrug, wave) poses the
 *     body with squash and stretch and its own face; a real jump is caught
 *     mid-air, stretched, with wide eyes;
 *   - the facing arrow shows from all four facings (drawn through the bot
 *     when the bot hides it);
 *   - the level fly-over sweeps over the board from Thinka Bot to the flag
 *     and never traces the stored answer;
 *   - without WebGL (no GPU, ?gl=0, or the model file missing) the simple
 *     view still plays;
 *   - Level 7's goal icon is no longer the tower emoji.
 * With THINKA_SHOTS set, saves cycle14-*.png: levels 1, 3 and 6, each
 * facing, the clip sheet, a fly-over frame, the simple view, and the bot
 * close-up from front / side / back next to the reference
 * (cycle14-compare-*.png; reference at THINKA_SHOTS/ref/quest-bot-turnaround.jpg).
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle14.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const vm = require('vm');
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
const CLIPS = ['idle', 'walk', 'turn', 'jump', 'land', 'celebrate', 'oops', 'pickup', 'press', 'teeter', 'splash', 'shrug', 'wave'];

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

function modelChecks() {
  const check = spawnSync(process.execPath, [path.join(__dirname, 'make_quest_bot.js'), '--check'], {encoding: 'utf8'});
  assert.strictEqual(check.status, 0, 'bot-model.js matches its generator: ' + check.stdout + check.stderr);
  const file = path.join(ROOT, 'maze3d', 'bot-model.js');
  const kb = fs.statSync(file).size / 1024;
  assert.ok(kb < 260, 'the model is light (' + Math.round(kb) + ' KB)');
  // Decode it the way the page does (three.js + bot.js), without a browser.
  const ctx = {atob: (s) => Buffer.from(s, 'base64').toString('binary')};
  ctx.window = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of ['third-party/three/three.min.js', 'appengine/maze3d/bot-model.js', 'appengine/maze3d/bot.js']) {
    vm.runInContext(fs.readFileSync(path.join(REPO, f), 'utf8'), ctx, {filename: f});
  }
  const T = ctx.THREE;
  const rig = ctx.Maze3DBot.build(T, {noFace: true});
  const names = [];
  rig.root.traverse((o) => { if (o.isMesh) names.push(o.name); });
  for (const need of ['head', 'screen', 'earL', 'earR', 'antenna', 'vent', 'torso', 'armL', 'armR', 'legL', 'legR']) {
    assert.ok(names.indexOf(need) !== -1, 'the rig has ' + need + ' (' + names.join(', ') + ')');
  }
  assert.ok(rig.stats.tris >= 10000 && rig.stats.tris <= 22000, 'a smooth but light model: ' + rig.stats.tris + ' triangles');
  const box = new T.Box3().setFromObject(rig.root);
  const tall = box.max.y - box.min.y;
  assert.ok(Math.abs(box.min.y) < 0.01 && tall > 0.78 && tall < 0.88, 'stands on its feet, about 0.83 tall: ' + tall.toFixed(3));
  const at = (n) => { const o = rig.root.getObjectByName(n); o.updateWorldMatrix(true, false); return new T.Box3().setFromObject(o); };
  const screen = at('screen'), vent = at('vent'), head = at('head');
  assert.ok(screen.min.z > 0 && vent.max.z < 0, 'the face is on the front, the vent on the back (no face behind)');
  assert.ok(head.max.x - head.min.x > (box.max.x - box.min.x) * 0.8, 'a big head');
  const normals = rig.root.getObjectByName('head').geometry.attributes.normal;
  assert.ok(normals && normals.count > 1000, 'the head has smooth sculpted normals');
  assert.deepStrictEqual(Array.from(ctx.Maze3DBot.CLIPS), CLIPS, 'the clip list');
  // Offline: no network in the new files; plain script tags.
  for (const f of ['appengine/maze3d/bot.js', 'appengine/maze3d/bot-model.js', 'build/make_quest_bot.js']) {
    const src = stripComments(read(f));
    assert.ok(!/https?:\/\//.test(src) && !/\bfetch\s*\(|XMLHttpRequest|import\s*\(/.test(src), f + ' makes no network requests');
  }
  const page = read('appengine/maze3d.html');
  assert.match(page, /<script src="maze3d\/bot-model\.js\?v=cycle14"><\/script>\n<script src="maze3d\/bot\.js\?v=cycle14"><\/script>\n<script src="maze3d\/world\.js/);
  const verify = read('build/verify_offline.py');
  assert.ok(verify.indexOf("'maze3d/bot-model.js'") !== -1 && verify.indexOf("'maze3d/bot.js'") !== -1, 'the offline check requires both files');
  const mk = read('Makefile');
  assert.match(mk, /^quest-bot:\n\tnode build\/make_quest_bot\.js$/m, 'make quest-bot rebuilds the model');
  assert.match(mk, /node build\/test_cycle14\.js/);
  ok('model: up to date, ' + Math.round(kb) + ' KB, ' + rig.stats.tris + ' triangles, every part, face in front and vent behind, plain offline scripts (make quest-bot)');
}

function staticChecks() {
  const game = read('appengine/maze3d/game.js');
  const fly = game.slice(game.indexOf('function flyCells'), game.indexOf('function startFly'));
  assert.ok(fly.length > 50 && !/solution|simulate/.test(fly), 'the fly-over is given only Thinka Bot and the flag, never the answer');
  assert.ok(!/routeCells/.test(game), 'no route-following fly-over left');
  const world = read('appengine/maze3d/world.js');
  assert.match(world, /var HEAD = \{share: 0\.2, max: 0\.32, moving: 0\.08\}/, 'only a slight head cheat');
  const l7 = LEVELS.find((l) => l.id === 7);
  assert.ok(l7.mission[0] !== '🗼', 'Level 7 has a clearer goal icon than the tower');
  assert.strictEqual(l7.mission[0], '🪜', 'Level 7: a ladder for climbing the stairs');
  ok('static: fly-over knows only start and flag, slight head cheat, Level 7 icon ' + l7.mission[0]);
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

const FACINGS = {E: [], N: [{type: 'left'}], W: [{type: 'left'}, {type: 'left'}], S: [{type: 'right'}]};

async function loadChecks(cdp, base, requests) {
  await seed(cdp, base);
  requests.length = 0;
  await open(cdp, base, '?level=1&fly=0&autoadvance=0');
  const info = await chrome.evaluate(cdp, 'ThinkaMaze3D.view().botInfo()');
  assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-view')"), '3d');
  assert.ok(info.tris > 10000 && info.parts.length >= 11, 'the model is in the page ' + JSON.stringify(info));
  assert.ok(info.buildMs < 400, 'it builds quickly (' + info.buildMs + ' ms)');
  assert.ok(info.materials.every((m) => m === 'MeshPhysicalMaterial') && info.env, 'soft vinyl materials with studio reflections');
  assert.ok(info.face && info.face.draws >= 1, 'the face is drawn');
  const outside = requests.filter((u) => !u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:'));
  assert.deepStrictEqual(outside, [], 'no requests leave the laptop');
  assert.ok(!requests.some((u) => /\.(glb|gltf|bin)(\?|$)/.test(u)), 'nothing is fetched for the model');
  assert.ok(requests.some((u) => /maze3d\/bot-model\.js/.test(u)), 'the model came from maze3d/bot-model.js');
  await shot(cdp, 'cycle14-level1.png');
  ok('model loads offline in the page: ' + info.tris + ' triangles, ' + info.parts.length + ' parts, built in ' + info.buildMs + ' ms, ' +
      requests.length + ' local requests, none outside');
}

async function clipChecks(cdp, base) {
  await open(cdp, base, '?level=3&fly=0&fast=1&autoadvance=0');
  const probe = await chrome.evaluate(cdp, 'ThinkaMaze3D.view().clipProbe()');
  assert.deepStrictEqual(Object.keys(probe), CLIPS);
  for (const c of CLIPS) assert.ok(probe[c].moved > 0.2, c + ' moves the body (' + probe[c].moved + ')');
  const faces = (c) => probe[c].faces.join(',');
  assert.match(faces('celebrate'), /happy/);
  assert.match(faces('oops'), /dizzy/);
  assert.match(faces('jump'), /focus/);
  assert.match(faces('jump'), /wide/);
  assert.match(faces('land'), /happy/);
  assert.match(faces('teeter'), /worry/);
  assert.match(faces('shrug'), /unsure/);
  // The clip sheet: every pose up close.
  if (SHOTS) {
    await chrome.evaluate(cdp, "document.querySelectorAll('#m3StageWrap > :not(.m3-stage), .tt-coach, .tt-mech, .tt-look, .tt-pointer, .tt-mission').forEach(function(e){e.style.visibility='hidden'}); ThinkaMaze3D.view().portrait('three', 2.6); 1");
    const poses = [['idle', 0], ['walk', 0.25], ['turn', 0.4], ['jump', 0.15], ['jump', 0.6], ['land', 0.3], ['celebrate', 0.5, 0.8],
      ['oops', 0.45], ['oops', 0.8], ['teeter', 0.5], ['splash', 0.4], ['shrug', 0.5], ['pickup', 0.7], ['press', 0.4], ['wave', 0.5]];
    const tiles = [];
    for (const [n, k, hop] of poses) {
      await chrome.evaluate(cdp, 'ThinkaMaze3D.view().freezePose(' + JSON.stringify(n) + ', ' + k + ', ' + (hop || 0) + '); 1');
      await chrome.sleep(400);
      tiles.push([n, await canvasCrop(cdp, 0.95, 250)]);
    }
    await chrome.evaluate(cdp, 'ThinkaMaze3D.view().freezePose(null); ThinkaMaze3D.view().portrait(null); 1');
    await sheet(cdp, '<div style="display:flex;flex-wrap:wrap;gap:6px;padding:8px">' + tiles.map(([n, d]) =>
      '<div style="width:262px;text-align:center"><img src="data:image/png;base64,' + d + '" style="width:262px;height:240px;object-fit:cover;border-radius:12px;display:block">' + n + '</div>').join('') + '</div>',
    'cycle14-clips.png');
    await open(cdp, base, '?level=3&fly=0&fast=1&autoadvance=0');
  }
  // A real jump, caught in the air: stretched, wide eyes.
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); ThinkaMaze3D.view().hold('jump'); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaMaze3D.state().view.held', 20000);
  const mid = await chrome.evaluate(cdp, 'ThinkaMaze3D.view().debug()');
  assert.ok(mid.pose.squash > 1.02 && mid.pose.face === 'wide', 'mid-jump: stretched with wide eyes ' + JSON.stringify(mid.pose));
  assert.ok(mid.botY > mid.groundY + 0.4, 'really in the air');
  await shot(cdp, 'cycle14-jump.png');
  await chrome.evaluate(cdp, 'ThinkaMaze3D.view().release(); 1');
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running', 40000);
  ok('animations: ' + CLIPS.map((c) => c + ' (' + faces(c) + ')').join(', ') + '; a real jump is stretched mid-air with wide eyes');
}

async function canvasCrop(cdp, frac, px) {
  const r = await chrome.evaluate(cdp, "(function(){var c=document.querySelector('#m3Stage canvas').getBoundingClientRect();return {x:c.left,y:c.top,w:c.width,h:c.height};})()");
  const s = Math.min(r.w, r.h) * frac;
  const clip = {x: r.x + r.w / 2 - s / 2, y: r.y + r.h / 2 - s / 2, width: s, height: s, scale: px / s};
  return (await cdp.send('Page.captureScreenshot', {format: 'png', clip})).data;
}

async function sheet(cdp, body, name) {
  const html = '<meta charset="utf-8"><body style="margin:0;width:1366px;height:768px;overflow:hidden;background:#FFF4DD;font:700 18px sans-serif;color:#3E2549">' + body + '</body>';
  const file = path.join(os.tmpdir(), 'cycle14-sheet.html');
  fs.writeFileSync(file, html);
  await chrome.go(cdp, 'file://' + file);
  await chrome.sleep(300);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function facingChecks(cdp, base) {
  await seed(cdp, base);
  const seen = {};
  for (const d of ['E', 'N', 'W', 'S']) {
    await open(cdp, base, '?level=3&fly=0&fast=1&autoadvance=0');
    await chrome.evaluate(cdp, 'ThinkaMaze3D.setProgram(' + JSON.stringify(FACINGS[d]) + '); 1');
    if (FACINGS[d].length) {
      await chrome.evaluate(cdp, 'ThinkaMaze3D.run(); 1');
      await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running', 40000);
    }
    await chrome.sleep(900);
    seen[d] = await chrome.evaluate(cdp, '({arrow: ThinkaMaze3D.view().arrowCheck(), face: ThinkaMaze3D.view().faceToCamera(), dbg: ThinkaMaze3D.view().debug()})');
    await shot(cdp, 'cycle14-facing-' + d + '.png');
  }
  for (const d of Object.keys(seen)) {
    const a = seen[d].arrow;
    assert.ok(a.visible && a.teal, 'the facing arrow shows facing ' + d + ' ' + JSON.stringify(a));
    assert.ok(Math.abs(seen[d].dbg.headYaw) <= 0.33, 'the head stays with the body facing ' + d + ' (' + seen[d].dbg.headYaw + ')');
  }
  assert.deepStrictEqual(['E', 'N', 'W', 'S'].map((d) => seen[d].dbg.cell.dir), [1, 0, 3, 2], 'really faces E, N, W, S');
  assert.ok(seen.S.face > 0.6, 'facing you: the face (' + seen.S.face + ')');
  assert.ok(seen.N.face < -0.3, 'facing away: the plain back of the head (' + seen.N.face + ')');
  ok('facing: arrow teal and visible E/N/W/S (' + ['E', 'N', 'W', 'S'].map((d) => seen[d].arrow.rgb.join('.')).join(' / ') +
      '), face to camera ' + ['E', 'N', 'W', 'S'].map((d) => seen[d].face).join(' / ') + ', head cheat ≤ 0.33 rad');
}

/** The squares Thinka Bot walks on in the stored answer (Node, from the level data). */
function route(lv) {
  const cells = [[lv.start[0], lv.start[1]]];
  M.simulate(lv, JSON.parse(JSON.stringify(lv.solution || []))).events.forEach((ev) => {
    const t = ev.to;
    if (!t || (ev.type !== 'move' && ev.type !== 'jump')) return;
    const last = cells[cells.length - 1];
    if (last[0] !== t.x || last[1] !== t.y) cells.push([t.x, t.y]);
  });
  return cells;
}

async function flyChecks(cdp, base) {
  const tried = [];
  for (const id of [4, 6, 7]) {
    await seed(cdp, base);
    await open(cdp, base, '?level=' + id + '&fly=1&autoadvance=0');
    const st = await chrome.evaluate(cdp, 'ThinkaMaze3D.state().fly');
    assert.ok(st.on && st.path === 'sweep' && st.cells === 2, 'level ' + id + ': a sweep from two squares ' + JSON.stringify(st));
    assert.ok(st.dur <= 4.5, 'brief (' + st.dur + ' s)');
    const lookPath = await chrome.evaluate(cdp, 'ThinkaMaze3D.view().flyPath(80)');
    const lv = LEVELS.find((l) => l.id === id);
    const r = route(lv), inner = r.slice(1, -1);
    const dists = inner.map((c) => Math.min.apply(null, lookPath.map((p) => Math.hypot(p.x - c[0], p.y - c[1]))));
    const near = dists.filter((x) => x < 0.35).length;
    assert.ok(near <= inner.length / 2, 'level ' + id + ': the camera does not trace the answer (' + near + '/' + inner.length + ' answer squares on its path)');
    assert.ok(Math.max.apply(null, dists) >= 0.7, 'level ' + id + ': the path strays from the answer');
    const d = M.describe(lv), halfway = lookPath[40];
    assert.ok(Math.hypot(halfway.x - (d.cols - 1) / 2, halfway.y - (d.rows - 1) / 2) < 0.2, 'level ' + id + ': halfway it is over the middle of the board');
    const first = lookPath[0], last = lookPath[lookPath.length - 1];
    assert.deepStrictEqual([first.x, first.y, last.x, last.y], [lv.start[0], lv.start[1], lv.goal[0], lv.goal[1]], 'from Thinka Bot to the flag');
    tried.push(id + ' (' + near + '/' + inner.length + ')');
    if (id === 6) {
      await chrome.waitFor(cdp, 'ThinkaMaze3D.state().fly.t >= 1.5', 45000);
      await shot(cdp, 'cycle14-flyover-mid.png');
    }
    await chrome.waitFor(cdp, '!ThinkaMaze3D.state().fly.on', 70000);
  }
  ok('fly-over sweeps over the board, Thinka Bot → middle → flag, never along the answer: levels ' + tried.join(', '));
}

async function gameShots(cdp, base) {
  await seed(cdp, base);
  for (const id of [3, 6]) {
    await open(cdp, base, '?level=' + id + '&fly=0&autoadvance=0');
    await chrome.sleep(900);
    const p = await chrome.evaluate(cdp, '({sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, r: ThinkaMaze3D.view().botRect()})');
    assert.ok(p.sh <= H && p.sw <= W, 'no scroll at 1366×768 on level ' + id);
    assert.ok(p.r.height >= 90, 'Thinka Bot reads at play size on level ' + id + ' (' + Math.round(p.r.height) + ' px)');
    await shot(cdp, 'cycle14-level' + id + '.png');
  }
  // Level 7's goal line shows the new icon.
  await open(cdp, base, '?level=7&fly=0&autoadvance=0');
  await chrome.sleep(500);
  const mission = await chrome.evaluate(cdp, 'ThinkaTutorial.missionState()');
  assert.ok(mission.icon === '🪜' && mission.visible, 'Level 7 goal line: ' + JSON.stringify(mission));
  await shot(cdp, 'cycle14-level7-goal.png');
  ok('in-game at levels 3 and 6 (and 1 above) with no scroll; Level 7 goal line shows ' + mission.icon);
}

async function compareShots(cdp, base) {
  if (!SHOTS) return;
  const ref = path.join(SHOTS, 'ref', 'quest-bot-turnaround.jpg');
  const refData = fs.existsSync(ref) ? fs.readFileSync(ref).toString('base64') : '';
  await open(cdp, base, '?level=1&fly=0&fast=1&autoadvance=0');
  await chrome.evaluate(cdp, "document.querySelectorAll('#m3StageWrap > :not(.m3-stage), .tt-coach, .tt-mech, .tt-look, .tt-pointer, .tt-mission').forEach(function(e){e.style.visibility='hidden'}); 1");
  // Reference crops: each figure in the 1280×720 turnaround (front, side, back).
  const centre = {front: 260, side: 650, back: 1030};
  for (const view of ['front', 'side', 'back']) {
    await chrome.evaluate(cdp, "ThinkaMaze3D.view().freezePose('idle', 0); ThinkaMaze3D.view().portrait('" + view + "', 2.05); 1");
    await chrome.sleep(500);
    const r = await chrome.evaluate(cdp, "(function(){var c=document.querySelector('#m3Stage canvas').getBoundingClientRect();return {x:c.left,y:c.top,w:c.width,h:c.height};})()");
    const ch = Math.min(r.h, r.w), cw = ch * (640 / 720);
    const mine = (await cdp.send('Page.captureScreenshot', {format: 'png', clip: {x: r.x + r.w / 2 - cw / 2, y: r.y + r.h / 2 - ch / 2, width: cw, height: ch, scale: 720 / ch}})).data;
    const sc = 720 / 640;
    const left = refData ? '<div style="width:640px;height:720px;border-radius:18px;background:url(data:image/jpeg;base64,' + refData + ') no-repeat;background-size:' +
      (1280 * sc) + 'px ' + (720 * sc) + 'px;background-position:' + (-(centre[view] - 284) * sc) + 'px ' + (-40 * sc) + 'px"></div>' : '<div style="width:640px;height:720px"></div>';
    await sheet(cdp, '<div style="display:flex;gap:30px;padding:24px 28px 0">' +
      '<div>' + left + '<div style="margin-top:-36px;margin-left:14px;position:relative">Reference (' + view + ')</div></div>' +
      '<div><img src="data:image/png;base64,' + mine + '" style="width:640px;height:720px;border-radius:18px;display:block;object-fit:cover"><div style="margin-top:-36px;margin-left:14px;position:relative">Thinka Quest, in-game light (' + view + ')</div></div>' +
      '</div>', 'cycle14-compare-' + view + '.png');
    await open(cdp, base, '?level=1&fly=0&fast=1&autoadvance=0');
    await chrome.evaluate(cdp, "document.querySelectorAll('#m3StageWrap > :not(.m3-stage), .tt-coach, .tt-mech, .tt-look, .tt-pointer, .tt-mission').forEach(function(e){e.style.visibility='hidden'}); 1");
  }
  ok('close-up compare sheets saved: cycle14-compare-front/side/back.png' + (refData ? '' : ' (no reference image found)'));
}

async function fallbackChecks(base) {
  // A laptop with no WebGL at all: canvases refuse every WebGL context.
  let browser = await chrome.launchChrome(W, H, []);
  try {
    const cdp = browser.cdp;
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source:
      "(function(){var g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){return /webgl/i.test(String(t))?null:g.apply(this,arguments);};})();"});
    await seed(cdp, base);
    await open(cdp, base, '?level=3&autoadvance=0');
    const v = await chrome.evaluate(cdp, "({view: document.body.getAttribute('data-view'), note: !document.getElementById('m3FlatNote').hidden, gl: !!(document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl'))})");
    assert.ok(!v.gl && v.view === 'flat' && v.note, 'no WebGL: the simple view ' + JSON.stringify(v));
    await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
    await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running', 40000);
    assert.ok(await chrome.evaluate(cdp, "localStorage.getItem('maze3d3') === '1'"), 'and level 3 can still be won');
    await shot(cdp, 'cycle14-flat-fallback.png');
    ok('no WebGL at all: the simple view shows and level 3 is won');
  } finally {
    await browser.close();
  }
  browser = await chrome.launchChrome(W, H, GL_FLAGS);
  try {
    const cdp = browser.cdp;
    await seed(cdp, base);
    await open(cdp, base, '?level=3&gl=0&autoadvance=0');
    assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-view')"), 'flat', '?gl=0: the simple view');
    // The model file missing: still the simple view, never a blank screen.
    await cdp.send('Network.setBlockedURLs', {urls: ['*bot-model.js*']});
    await open(cdp, base, '?level=3&autoadvance=0');
    assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-view')"), 'flat', 'no model file: the simple view');
    await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
    await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running', 40000);
    await cdp.send('Network.setBlockedURLs', {urls: []});
    ok('fallback: ?gl=0 and a missing model both give the simple view, which still plays');
  } finally {
    await browser.close();
  }
}

async function main() {
  console.log('Cycle 14: the hero 3D Thinka Bot, fly-over sweep, Level 7 icon');
  modelChecks();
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
    await loadChecks(cdp, base, requests);
    await clipChecks(cdp, base);
    await facingChecks(cdp, base);
    await flyChecks(cdp, base);
    await gameShots(cdp, base);
    await compareShots(cdp, base);
    assert.deepStrictEqual(errors, [], 'no page errors');
    ok('no page errors or console errors');
  } finally {
    if (browser) await browser.close();
  }
  try {
    await fallbackChecks(base);
  } finally {
    server.close();
  }
  console.log('Cycle 14 checks passed (' + passed + ').');
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
