#!/usr/bin/env node
/**
 * Cycle 12: Laser Vault mirrors turn live (no Run button), Bot Arena aims
 * live and shows classmates' tournament code read-only, and the "Tap this"
 * pill never covers a heading.
 *
 * Part 1, Laser Vault (Malcolm: "The mirrors should change direction as I
 * add the code no need for the run button on this game"):
 *   - no Run button, no Fire laser block, no copy about firing or running;
 *   - adding a block turns its mirror at once (animated: mid-turn angle,
 *     then the target angle, 45 degrees a turn, clockwise for "right"), the
 *     beam runs on along the new path; removing or reordering a block turns
 *     it back; mirror numbers are drawn on the board;
 *   - fair wins: a passing program that changes before its beat is over
 *     never wins, a beam on the door without the vault's special block never
 *     wins, the win card waits for the beat, building the answer block by
 *     block keeps First try!, taking a block out loses it; stars, saved
 *     progress and auto-proceed still work.
 * Part 2, Bot Arena (Malcolm: "Make the beam adjust as you change the code to
 * show where you will be firing"; "In the tournament tapping on other bots
 * should show me their submitted code to help"):
 *   - typed code and blocks move one aim beam (angle label, landing ring,
 *     green on a hit) before Start Match, a swim shows its way;
 *   - labels match the level (typed vs blocks) and typed levels have no
 *     second code panel;
 *   - the class bots list, a lineup tile or a bot on the arena opens a
 *     read-only view with the classmate's bot name and code, for the same
 *     class only (local roster and the Start Class /class/api/bots board).
 * Part 3, the "Tap this" pill never covers heading words (Pixel Pet Lab's
 * "Pick blocks" read "Pick blo").
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle12.js
 *      CYCLE12_ONLY=laser|arena|pill runs one part.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const {spawn} = require('child_process');
const chrome = require('./chrome_cdp');

const REPO = path.join(__dirname, '..');
const ROOT = path.join(REPO, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const ONLY = process.env.CYCLE12_ONLY || '';
const W = 1366;
const H = 768;
const GL_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain',
  '.cur': 'image/x-icon'
};

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}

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

function freePort() {
  return new Promise((resolve, reject) => {
    const s = http.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on('error', reject);
  });
}

/** Start Class (build/serve.py) on a fresh data folder. */
function startClassServer(port, dataDir) {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [path.join(REPO, 'build', 'serve.py'), '--bind', '127.0.0.1', '--port', String(port),
      '--root', ROOT], {cwd: REPO, env: Object.assign({}, process.env, {PYTHONUNBUFFERED: '1', THINKA_DATA_DIR: dataDir,
      THINKA_UPDATE_API: 'http://127.0.0.1:9/none'}), stdio: ['ignore', 'pipe', 'pipe']});
    let log = '';
    const timer = setTimeout(() => { proc.kill('SIGKILL'); reject(new Error('class server did not start\n' + log)); }, 10000);
    const take = (chunk) => {
      log += chunk.toString();
      if (log.indexOf('Thinka hub:') !== -1) { clearTimeout(timer); resolve(proc); }
    };
    proc.stdout.on('data', take);
    proc.stderr.on('data', take);
    proc.on('exit', (code) => { if (code) { clearTimeout(timer); reject(new Error('class server exited ' + code + '\n' + log)); } });
  });
}

function api(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const data = body == null ? null : Buffer.from(JSON.stringify(body));
    const req = http.request({host: '127.0.0.1', port, method, path: urlPath,
      headers: data ? {'Content-Type': 'application/json', 'Content-Length': data.length} : {}}, (res) => {
      let text = '';
      res.on('data', (c) => { text += c; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(text); } catch (e) {}
        resolve({status: res.statusCode, body: json});
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');if(t)t.style.display='none';})()");
  await chrome.sleep(120);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function seed(cdp, base, extra) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear(); ' + (extra || '') + '; 1');
}

const ev = (cdp, x) => chrome.evaluate(cdp, x);
const LIVE = 'ThinkaLaserVault.liveState()';

async function waitLive(cdp, cond, ms, what) {
  try {
    await chrome.waitFor(cdp, '(function(s){ return ' + cond + '; })(' + LIVE + ')', ms || 4000);
  } catch (e) {
    throw new Error((what || cond) + ': ' + JSON.stringify(await ev(cdp, LIVE)));
  }
}

async function openVault(cdp, base, idx) {
  await chrome.go(cdp, base + '/laservault.html');
  await chrome.waitFor(cdp, '!!window.ThinkaLaserVault && !!document.querySelector("#lvStage canvas") && ThinkaLaserVault.liveState().numbers.length > 0', 15000);
  if (idx) await ev(cdp, 'ThinkaLaserVault.selectLevel(' + idx + '); 1');
  await chrome.sleep(250);
}

async function add(cdp, key) {
  await ev(cdp, 'document.querySelector(\'#lvPalette [data-add="' + key + '"]\').click(); 1');
}

/* ------------------------------ Part 1 ------------------------------ */

function laserStatic() {
  const html = fs.readFileSync(path.join(ROOT, 'laservault.html'), 'utf8');
  const src = fs.readFileSync(path.join(ROOT, 'laservault-phaser.js'), 'utf8');
  assert.ok(!/lvRunBtn|Run &amp; Fire|Run & Fire/.test(html), 'laservault.html has no Run button');
  assert.ok(!/fire_beam|Fire laser|lvRunBtn|Run & Fire/.test(src), 'laservault-phaser.js has no Fire block or Run button');
  const LV = require(path.join(ROOT, 'laservault-phaser.js'));
  LV.LEVELS.forEach((lv) => {
    const words = [lv.goal, lv.mission[1]].concat(lv.hints.map((h) => typeof h === 'string' ? h : h.say)).join(' ');
    assert.ok(!/\bfire\b|\brun\b|press run/i.test(words), 'L' + lv.id + ' copy still mentions firing or running: ' + words);
    assert.ok(!LV.simulateLevel(lv, []).pass, 'L' + lv.id + ' opens with no blocks');
    for (let k = 1; k < lv.solution.length; k++) {
      assert.ok(!LV.simulateLevel(lv, lv.solution.slice(0, k)).pass, 'L' + lv.id + ' opens part-way through its answer');
    }
    assert.ok(LV.simulateLevel(lv, lv.solution).pass, 'L' + lv.id + ' worked answer opens the vault');
  });
  // "Right" turns clockwise on screen: upright | turned right is '/', which sends an east beam north.
  const r1 = LV.simulateLevel(LV.LEVELS[0], [{type: 'rotate_mirror', index: 0, dir: 'right'}]);
  assert.strictEqual(r1.state.mirrors[0].angle, 3, 'one right turn of an upright mirror gives "/"');
  assert.strictEqual(r1.state.mirrors[0].turns, 1, 'the mirror remembers its turns for the animation');
  const ny = r1.trace.segments.filter((s) => s.y2 < s.y1).length;
  assert.ok(ny >= 3 && r1.pass, 'the "/" mirror bounces the beam up into the door');
  ok('Laser Vault source: no Run button, no Fire block, no firing/running copy; no vault opens empty or part-way; "right" = clockwise');
}

async function laserLive(cdp, base) {
  await seed(cdp, base);
  await openVault(cdp, base, 0);
  const page = await ev(cdp, `({run: !!document.getElementById('lvRunBtn'), fire: !!document.querySelector('[data-add="fire_beam"]'),
    text: document.body.innerText, chips: Array.from(document.querySelectorAll('#lvPalette [data-add]')).map(function(b){ return b.textContent; })})`);
  assert.ok(!page.run && !page.fire, 'no Run button and no Fire laser chip on screen');
  assert.ok(!/Run & Fire|Fire laser|press Run/i.test(page.text), 'no Run / Fire words on the page: ' + page.text.slice(0, 200));
  // Level 1 tutorial: the one action is the mirror block, never a Run step.
  const coach = await ev(cdp, "(function(){ var s = ThinkaTutorial.state(); var t = ThinkaTutorial.targetElement(); return {kind: s.kind, cue: s.cue, target: t ? t.getAttribute('data-add') : null}; })()");
  assert.strictEqual(coach.target, 'rotate_m0_r', 'Level 1 points at “Turn mirror 1 right”: ' + JSON.stringify(coach));
  assert.ok(/mirror/i.test(coach.cue), 'Level 1 cue is about the mirror: ' + coach.cue);
  const s0 = await ev(cdp, LIVE);
  assert.deepStrictEqual(s0.numbers.map((n) => n.text), ['1'], 'mirror number 1 is drawn on the board');
  assert.deepStrictEqual(s0.shownDeg, [90], 'mirror 1 starts upright');
  await shot(cdp, 'cycle12-laservault-l1-tutorial.png');

  await add(cdp, 'rotate_m0_r');
  await waitLive(cdp, 's.moving && s.shownDeg[0] > 90 && s.shownDeg[0] < 135', 1500, 'mirror 1 turns (mid-turn)');
  const mid = await ev(cdp, LIVE);
  assert.ok(!mid.doorsLit && mid.pendingWin, 'mid-turn: the door is not lit yet, the win waits');
  await waitLive(cdp, '!s.moving && s.shownDeg[0] === 135 && s.doorsLit', 2500, 'mirror 1 reaches 135° and the beam lights the door');
  const after = await ev(cdp, "(function(){ var s = ThinkaTutorial.state(); return {kind: s.kind, cue: s.cue, adv: ThinkaTutorial.autoAdvanceState().open}; })()");
  assert.ok(after.kind !== 'run', 'the coach never asks for Run');
  ok('Laser Vault L1: one tap turns mirror 1 (animated 90° → 135°, clockwise), the beam runs on and lights the door');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 3000);
  const win = await ev(cdp, "({adv: ThinkaTutorial.autoAdvanceState(), saved: JSON.parse(localStorage.getItem('thinkaLaserVault_progress') || '{}'), best: localStorage.getItem('thinkaBestStars_laservault')})");
  assert.ok(win.adv.active && win.adv.stars === 3 && win.adv.firstTry, 'win card: 3 stars, First try!, counting down: ' + JSON.stringify(win.adv));
  assert.strictEqual(win.saved['1'], 3, 'saved progress has Vault 1 with 3 stars');
  await shot(cdp, 'cycle12-laservault-win.png');
  await chrome.waitFor(cdp, 'ThinkaLaserVault.getState().levelId === 2', 6000);
  ok('Laser Vault L1 win: after a beat, 3 stars + First try!, progress saved, auto-proceeds to Vault 2');

  // Vault 2: the first block alone is not a win; the beam stops at mirror 2.
  await chrome.sleep(300);
  await add(cdp, 'rotate_m0_r');
  await chrome.sleep(120);
  await shot(cdp, 'cycle12-laservault-l2-turning.png');
  await waitLive(cdp, '!s.moving && s.beamShown === s.beamSegments', 2500);
  const one = await ev(cdp, LIVE);
  assert.ok(!one.pass && !one.pendingWin && one.shownDeg[0] === 135 && one.shownDeg[1] === 90, 'Vault 2 after mirror 1 only: no win yet ' + JSON.stringify(one));
  assert.deepStrictEqual(one.numbers.map((n) => n.text), ['1', '2'], 'both mirror numbers are on the board');
  await add(cdp, 'rotate_m1_r');
  await chrome.sleep(250);
  assert.ok(!(await ev(cdp, 'ThinkaTutorial.autoAdvanceState().open')), 'the win card waits for the beat (not at once)');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 3500);
  const w2 = await ev(cdp, 'ThinkaTutorial.autoAdvanceState()');
  assert.ok(w2.firstTry && w2.stars === 3, 'building the answer block by block keeps First try!: ' + JSON.stringify(w2));
  await shot(cdp, 'cycle12-laservault-l2-win.png');
  ok('Laser Vault L2: the first mirror alone never wins; the second one wins after the beat with First try!');

  // Removing a block turns its mirror back; then re-adding wins without First try.
  await ev(cdp, 'ThinkaLaserVault.selectLevel(1); 1');
  await chrome.sleep(200);
  await add(cdp, 'rotate_m0_r');
  await add(cdp, 'rotate_m0_r');
  await waitLive(cdp, '!s.moving && s.targetDeg[0] === 180', 2500, 'two right turns: mirror 1 flat');
  await ev(cdp, "document.querySelectorAll('#lvProgram > .lv-block .lv-rm')[1].click(); 1");
  await waitLive(cdp, 's.targetDeg[0] === 135', 1500, 'taking a block out turns mirror 1 back');
  await waitLive(cdp, '!s.moving && s.shownDeg[0] === 135', 2000);
  await add(cdp, 'rotate_m1_r');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 4000);
  const w3 = await ev(cdp, 'ThinkaTutorial.autoAdvanceState()');
  assert.ok(!w3.firstTry, 'a block taken out on the way means no First try!');
  await ev(cdp, 'ThinkaTutorial.cancelAutoAdvance(); 1');
  ok('Laser Vault: removing a block turns its mirror back at once; a fix on the way loses First try! (stars still from blocks)');

  // A passing program that changes during its beat never wins.
  await ev(cdp, 'ThinkaLaserVault.selectLevel(0); 1');
  await chrome.sleep(200);
  const winsBefore = (await ev(cdp, LIVE)).wins;
  await add(cdp, 'rotate_m0_r');
  await waitLive(cdp, 's.doorsLit', 2500);
  await add(cdp, 'rotate_m0_r');
  await chrome.sleep(2600);
  const gone = await ev(cdp, '({s: ' + LIVE + ', adv: ThinkaTutorial.autoAdvanceState().open})');
  assert.ok(!gone.adv && gone.s.wins === winsBefore && !gone.s.pass && !gone.s.pendingWin, 'a door lit for a moment, then turned away, is no win: ' + JSON.stringify(gone));
  ok('Laser Vault: a passing moment that is changed during its beat never wins');

  // Vault 6 needs the Repeat block: four single turns light the door but do not win.
  await ev(cdp, 'ThinkaLaserVault.selectLevel(5); 1');
  await chrome.sleep(200);
  const winsL6 = (await ev(cdp, LIVE)).wins;
  for (let i = 0; i < 4; i++) await add(cdp, 'rotate_next_r');
  await waitLive(cdp, 's.doorsLit', 3000, 'four single turns light the door');
  await chrome.waitFor(cdp, '!!ThinkaTutorial.runState().nudge', 3000);
  const rule = await ev(cdp, '({s: ' + LIVE + ', adv: ThinkaTutorial.autoAdvanceState().open, nudge: ThinkaTutorial.runState().nudge})');
  assert.ok(!rule.adv && rule.s.wins === winsL6 && /Repeat/.test(rule.s.ruleMissing) && /Repeat/.test(rule.nudge.tip), 'no win without the Repeat block, and a nudge says so: ' + JSON.stringify(rule));
  await shot(cdp, 'cycle12-laservault-l6-rule.png');
  ok('Laser Vault L6: the beam on the door without the vault’s special block is no win; a nudge asks for Repeat');

  // Vault 9: order matters; reordering (Alt+↑) runs it again at once.
  await ev(cdp, 'ThinkaLaserVault.selectLevel(8); 1');
  await chrome.sleep(200);
  await add(cdp, 'if_plate_teal');
  await add(cdp, 'move');
  await waitLive(cdp, '!s.moving && s.powered && !s.pass', 2500, 'If before Move: the beam stays orange');
  await ev(cdp, "(function(){ var r = document.querySelectorAll('#lvProgram > .lv-block')[1]; r.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowUp', altKey: true, bubbles: true})); })(); 1");
  await waitLive(cdp, 's.pass', 1500, 'Move then If: the beam turns green');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 4000);
  assert.ok(!(await ev(cdp, 'ThinkaTutorial.autoAdvanceState().firstTry')), 'a reorder counts as a fix');
  await ev(cdp, 'ThinkaTutorial.cancelAutoAdvance(); 1');
  ok('Laser Vault L9: moving a block up runs the program again at once (green beam, vault opens)');

  // Vault 12 with the worked answer: the final level card.
  await ev(cdp, 'ThinkaLaserVault.selectLevel(11); ThinkaLaserVault.loadSolution(); 1');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 5000);
  const fin = await ev(cdp, '({adv: ThinkaTutorial.autoAdvanceState(), s: ' + LIVE + '})');
  assert.ok(fin.adv.isFinal && fin.s.doorsLit && fin.s.numbers.length === 2, 'Vault 12 opens both yellow doors: ' + JSON.stringify(fin));
  await shot(cdp, 'cycle12-laservault-l12.png');
  ok('Laser Vault L12: the worked answer opens both doors, final card');

  // "?" help says how live play works (no Run).
  await ev(cdp, 'ThinkaTutorial.cancelAutoAdvance(); ThinkaLaserVault.selectLevel(3); 1');
  await chrome.sleep(150);
  await ev(cdp, 'ThinkaTutorial.openHelp(); 1');
  const help = await ev(cdp, 'JSON.stringify(ThinkaTutorial.helpState())');
  assert.ok(!/\bRun\b|fire the laser/i.test(help), '"?" card has no Run / fire words: ' + help);
  await ev(cdp, 'ThinkaTutorial.closeHelp(); 1');
  ok('Laser Vault "?" card and New rule! cards never mention Run or firing');
}

/* ------------------------------ Part 2 ------------------------------ */

const ARENA_READY = 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready';
const AIM = 'ThinkaBotArenaPhaser.current.aimState()';

async function openArena(cdp, url) {
  await chrome.go(cdp, url);
  await chrome.waitFor(cdp, ARENA_READY, 15000);
  await chrome.waitFor(cdp, '(function(){ var a = ' + AIM + '; return !!a && a.updates > 0; })()', 8000).catch(() => {});
  await chrome.sleep(500);
}

async function waitAim(cdp, cond, what) {
  try {
    await chrome.waitFor(cdp, '(function(a){ return !!a && (' + cond + '); })(' + AIM + ')', 2000);
  } catch (e) {
    throw new Error((what || cond) + ': ' + JSON.stringify(await ev(cdp, AIM)));
  }
}

async function arenaTyped(cdp, base) {
  await seed(cdp, base);
  await openArena(cdp, base + '/pond-tutor.html?level=2');
  const ui = await ev(cdp, `({head: (document.getElementById('baCodeHeadText') || {}).textContent, banner: document.getElementById('baStatusBanner').textContent,
    js: !!document.getElementById('baJsPanel'), toggle: !!document.getElementById('baToggleJsBtn'),
    shell: document.getElementById('botArenaShell').textContent})`);
  assert.ok(/Type/.test(ui.head) && !/snap/i.test(ui.head), 'typed level header: ' + ui.head);
  assert.ok(/Type your code/.test(ui.banner), 'typed level footer: ' + ui.banner);
  assert.ok(!/snap/i.test(ui.shell), 'no "snap" words anywhere on a typed level');
  assert.ok(!ui.js && !ui.toggle, 'no second "Your blocks as JavaScript" panel or its button on a typed level');
  ok('Bot Arena typed level: header and footer say type, no duplicate code panel');

  // Real typing: select all, type a new line; the beam follows each change.
  const a0 = await ev(cdp, AIM);
  assert.ok(a0.shown && a0.kind === 'cannon' && a0.deg === 0 && a0.label === '0°', 'starter code aims right at 0°: ' + JSON.stringify(a0));
  await ev(cdp, 'var ed = ace.edit("editor"); ed.focus(); ed.selectAll(); 1');
  await cdp.send('Input.insertText', {text: 'cannon(180, 50);'});
  await waitAim(cdp, 'a.deg === 180 && a.range === 50 && a.hit && a.label === "180°"', 'typing cannon(180, 50) aims left and lands on Target Bot');
  const a1 = await ev(cdp, AIM);
  assert.ok(a1.to.x < a1.from.x && Math.abs(a1.to.y - a1.from.y) < 1 && a1.barrel === 180, 'the beam runs left from the cannon: ' + JSON.stringify(a1));
  await shot(cdp, 'cycle12-botarena-l2-typed-hit.png');
  await ev(cdp, 'ace.edit("editor").setValue("cannon(135, 30);", 1); 1');
  await waitAim(cdp, 'a.deg === 135 && !a.hit', 'cannon(135, 30) aims up-left and misses');
  const a2 = await ev(cdp, AIM);
  assert.ok(a2.to.y < a2.from.y && a2.to.x < a2.from.x, 'up-left beam: ' + JSON.stringify(a2));
  await shot(cdp, 'cycle12-botarena-l2-typed-miss.png');
  // A half-typed line never breaks the page; the beam waits.
  await ev(cdp, 'ace.edit("editor").setValue("cannon(9", 1); 1');
  await waitAim(cdp, 'a.kind === "error" && !a.shown', 'half-typed code hides the beam');
  await ev(cdp, 'ace.edit("editor").setValue("cannon(180, 50);", 1); 1');
  await waitAim(cdp, 'a.deg === 180 && a.hit');
  ok('Bot Arena typed level: each edit moves the aim beam at once (angle label, landing ring green on a hit); half-typed code hides it');

  // After Start Match, a change puts the bots back and shows the new aim.
  await ev(cdp, 'document.getElementById("baStartBtn").click(); 1');
  await chrome.waitFor(cdp, '!ThinkaBotArenaPhaser.current.getState().running', 12000);
  await ev(cdp, 'ThinkaTutorial.cancelAutoAdvance(); ace.edit("editor").setValue("cannon(90, 20);", 1); 1');
  await waitAim(cdp, 'a.deg === 90 && a.shown', 'editing after a match shows the new aim from the start spot');
  ok('Bot Arena: editing after a match puts the bots back and the beam shows the next shot');
}

async function arenaBlocks(cdp, base) {
  await seed(cdp, base);
  await openArena(cdp, base + '/pond-tutor.html?level=1');
  const ui = await ev(cdp, `({head: document.getElementById('baCodeHeadText').textContent, js: !!document.getElementById('baJsPanel')})`);
  assert.ok(/snap blocks/.test(ui.head) && ui.js, 'block level keeps "snap blocks" and its blocks-as-JavaScript panel: ' + JSON.stringify(ui));
  const a0 = await ev(cdp, AIM);
  assert.ok(a0.shown && a0.deg === 0 && !a0.hit, 'starter block aims right: ' + JSON.stringify(a0));
  await ev(cdp, `ThinkaBlocklyBridge.setCode('<xml><block type="pond_cannon" x="40" y="40"><value name="DEGREE"><shadow type="pond_math_number"><mutation angle_field="true"></mutation><field name="NUM">90</field></shadow></value><value name="RANGE"><shadow type="pond_math_number"><mutation angle_field="false"></mutation><field name="NUM">40</field></shadow></value></block></xml>'); 1`);
  await waitAim(cdp, 'a.deg === 90 && a.hit && a.label === "90°"', 'setting the block to 90° / 40 aims up onto Target Bot');
  const a1 = await ev(cdp, AIM);
  assert.ok(a1.to.y < a1.from.y && Math.abs(a1.to.x - a1.from.x) < 1, 'beam goes straight up: ' + JSON.stringify(a1));
  await shot(cdp, 'cycle12-botarena-l1-blocks-aim.png');
  ok('Bot Arena block level: changing the cannon block moves the beam at once (90° up, green landing ring on Target Bot)');

  await openArena(cdp, base + '/pond-tutor.html?level=8');
  const sw = await ev(cdp, AIM);
  assert.ok(sw.kind === 'swim' && sw.shown, 'a swim level shows the way the bot will swim: ' + JSON.stringify(sw));
  await ev(cdp, 'ace.edit("editor").setValue("swim(270);", 1); 1');
  await waitAim(cdp, 'a.kind === "swim" && a.deg === 270 && a.to.y > a.from.y', 'swim(270) points down');
  await shot(cdp, 'cycle12-botarena-l8-swim.png');
  ok('Bot Arena swim level: the preview shows the swim direction and updates as you type');
}

const SESSION_ME = JSON.stringify({token: 'tok-ana', studentId: 's_ana', classId: 'c_one', displayName: 'Ana M', firstName: 'Ana'});
const ROSTER = JSON.stringify([
  {id: 'student-1', name: 'Maya K', isAI: false, classId: 'c_one', studentId: 's_maya', submittedAt: 3,
    code: '// Maya\'s bot\nwhile (true) {\n  cannon(45, scan(45));\n}'},
  {id: 'student-2', name: 'Zed Other', isAI: false, classId: 'c_two', studentId: 's_zed', submittedAt: 2, code: 'cannon(0, 70);'},
  {id: 'student-3', name: 'Old laptop bot', isAI: false, submittedAt: 1, code: 'swim(0);'}
]);

async function viewerInfo(cdp) {
  return ev(cdp, `(function(){ var v = document.getElementById('baCodeViewer'); if (!v) return null;
    var pre = document.getElementById('baCodeViewerCode');
    var copy = new Event('copy', {bubbles: true, cancelable: true}); pre.dispatchEvent(copy);
    return {name: document.getElementById('baCodeViewerName').textContent, code: pre.innerText,
      select: getComputedStyle(pre).userSelect, editable: pre.isContentEditable,
      inputs: v.querySelectorAll('input, textarea, [contenteditable="true"]').length, copyBlocked: copy.defaultPrevented,
      buttons: Array.from(v.querySelectorAll('button')).map(function(b){ return b.textContent; })}; })()`);
}

async function arenaClass(cdp, base) {
  await seed(cdp, base, 'localStorage.setItem("thinkaStudentSession", ' + JSON.stringify(SESSION_ME) + '); localStorage.setItem("thinkaBotTournament_v1", ' + JSON.stringify(ROSTER) + ')');
  await openArena(cdp, base + '/pond-duck.html');
  const names = await ev(cdp, 'ThinkaBotArenaPhaser.current.classBots().map(function(b){ return b.name; })');
  assert.deepStrictEqual(names, ['Maya K'], 'only bots from the viewer’s class: ' + names);
  const count = await ev(cdp, 'document.getElementById("baRosterCount").textContent');
  assert.ok(/1 class bot in the tournament/.test(count), 'count: ' + count);
  await ev(cdp, 'document.getElementById("baClassBotsBtn").click(); 1');
  await chrome.sleep(200);
  const list = await ev(cdp, "Array.from(document.querySelectorAll('#baClassBots [data-ba-bot]')).map(function(b){ return b.textContent; })");
  assert.ok(list.length === 1 && /Maya K/.test(list[0]) && /See code/.test(list[0]), 'class list: ' + JSON.stringify(list));
  await shot(cdp, 'cycle12-botarena-class-list.png');
  await ev(cdp, "document.querySelector('#baClassBots [data-ba-bot]').click(); 1");
  await chrome.sleep(200);
  const v = await viewerInfo(cdp);
  assert.ok(v && /Maya K/.test(v.name) && /cannon\(45, scan\(45\)\)/.test(v.code), 'viewer shows Maya’s name and code: ' + JSON.stringify(v));
  assert.ok(v.select === 'none' && !v.editable && v.inputs === 0 && v.copyBlocked, 'read-only: no editing, no selecting or copying: ' + JSON.stringify(v));
  assert.deepStrictEqual(v.buttons, ['Close'], 'one Close button, nothing that copies code into your program');
  await shot(cdp, 'cycle12-botarena-code-view.png');
  await ev(cdp, 'document.getElementById("baCodeViewerClose").click(); 1');
  assert.ok(!(await ev(cdp, '!!document.getElementById("baCodeViewer")')), 'Close closes the viewer');
  ok('Bot Arena class list: only classmates (other class and class-less bots left out); tap → read-only name + code');

  // A lineup tile and the bot on the arena open the same view.
  const tile = await ev(cdp, "(function(){ var t = document.querySelector('#baScoreboard [data-ba-tile]'); if (!t) return null; t.click(); return t.textContent; })()");
  assert.ok(tile && /Maya K/.test(tile), 'Maya’s lineup tile is tappable: ' + tile);
  await chrome.sleep(150);
  assert.ok(/Maya K/.test((await viewerInfo(cdp) || {}).name || ''), 'tile opens Maya’s code');
  await ev(cdp, 'document.getElementById("baCodeViewerClose").click(); 1');
  const hit = await ev(cdp, `(function(){ var c = document.querySelector('#botArenaPhaserStage canvas'); var r = c.getBoundingClientRect();
    var cur = ThinkaBotArenaPhaser.current; var i = 0, b; while ((b = cur.botScreen(i))) { if (b.classmate) break; i++; }
    if (!b) return null; return {x: r.left + b.x * r.width / c.width, y: r.top + b.y * r.height / c.height, name: b.name}; })()`);
  assert.ok(hit, 'Maya’s bot is on the arena');
  // A fresh match (full shields), held still so the tap lands where the bot is.
  await ev(cdp, 'document.getElementById("baResetBtn").click(); ThinkaBotArenaPhaser.current.hold(true); 1');
  await chrome.sleep(150);
  const hit2 = await ev(cdp, `(function(){ var c = document.querySelector('#botArenaPhaserStage canvas'); var r = c.getBoundingClientRect();
    var cur = ThinkaBotArenaPhaser.current; var i = 0, b; while ((b = cur.botScreen(i))) { if (b.classmate) break; i++; }
    return {x: r.left + b.x * r.width / c.width, y: r.top + b.y * r.height / c.height}; })()`);
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: hit2.x, y: hit2.y});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: hit2.x, y: hit2.y, button: 'left', clickCount: 1});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: hit2.x, y: hit2.y, button: 'left', clickCount: 1});
  await chrome.sleep(250);
  const v2 = await viewerInfo(cdp);
  await ev(cdp, 'ThinkaBotArenaPhaser.current.hold(false); 1');
  assert.ok(v2 && /Maya K/.test(v2.name), 'tapping Maya’s bot on the arena opens her code: ' + JSON.stringify(v2));
  await ev(cdp, 'document.getElementById("baCodeViewerClose").click(); 1');
  ok('Bot Arena: Maya’s lineup tile and her bot on the arena open her code too');

  // Teacher Dashboard tournament for class c_one: the class's bots only.
  await seed(cdp, base, 'localStorage.setItem("thinkaBotTournament_v1", ' + JSON.stringify(ROSTER) + ')');
  await openArena(cdp, base + '/pond-duck.html?tournament=1&embed=1&classId=c_one');
  const lineup = await ev(cdp, 'ThinkaBotArenaPhaser.current.getState().bots.map(function(b){ return b.name; })');
  assert.ok(lineup.indexOf('Maya K') !== -1 && lineup.indexOf('Zed Other') === -1 && lineup.indexOf('Old laptop bot') === -1, 'tournament lineup: ' + lineup);
  await ev(cdp, "document.querySelector('#baScoreboard [data-ba-tile]').click(); 1");
  await chrome.sleep(200);
  const v3 = await viewerInfo(cdp);
  assert.ok(v3 && /Maya K/.test(v3.name), 'tournament tile opens Maya’s code');
  await shot(cdp, 'cycle12-tournament-code.png');
  await ev(cdp, 'document.getElementById("baCodeViewerClose").click(); 1');
  await shot(cdp, 'cycle12-tournament.png');
  // Nobody signed in, no class: only this laptop's class-less bots.
  await seed(cdp, base, 'localStorage.setItem("thinkaBotTournament_v1", ' + JSON.stringify(ROSTER) + ')');
  await openArena(cdp, base + '/pond-duck.html');
  assert.deepStrictEqual(await ev(cdp, 'ThinkaBotArenaPhaser.current.classBots().map(function(b){ return b.name; })'), ['Old laptop bot'],
      'offline with no class: only bots saved on this laptop without a class');
  ok('Tournament (Teacher Dashboard, ?classId=): lineup is that class only, tiles open code; offline shows this laptop’s own bots');
}

async function arenaServer(cdp) {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-c12-'));
  const proc = await startClassServer(port, dataDir);
  try {
    const one = (await api(port, 'POST', '/class/api/classes', {name: 'Bots A', grade: 7})).body.class;
    const two = (await api(port, 'POST', '/class/api/classes', {name: 'Bots B', grade: 7})).body.class;
    const student = async (cls, first) => {
      const r = await api(port, 'POST', '/class/api/classes/' + cls.id + '/students', {firstName: first, surnameInitial: 'T'});
      const list = (await api(port, 'GET', '/class/api/classes/' + cls.id + '/students')).body.students;
      const st = list.find((s) => s.firstName === first);
      const sign = await api(port, 'POST', '/class/api/signin', {classId: cls.id, studentId: st.id});
      assert.ok(r.status === 200 && sign.body && sign.body.token, 'sign in ' + first);
      return sign.body;
    };
    const lebo = await student(one, 'Lebo');
    const ana = await student(one, 'Ana');
    const zed = await student(two, 'Zed');
    let r = await api(port, 'POST', '/class/api/bots', {token: lebo.token, bot: {name: 'Lebo T', code: 'cannon(90, 40);'}});
    assert.ok(r.status === 200 && r.body.bot.classId === one.id, 'Lebo submits a bot: ' + JSON.stringify(r.body));
    await api(port, 'POST', '/class/api/bots', {token: lebo.token, bot: {name: 'Lebo T', code: 'cannon(180, 50);'}});
    await api(port, 'POST', '/class/api/bots', {token: zed.token, bot: {name: 'Zed T', code: 'swim(0);'}});
    r = await api(port, 'GET', '/class/api/bots?token=' + encodeURIComponent(ana.token));
    assert.ok(r.status === 200 && r.body.bots.length === 1 && r.body.bots[0].name === 'Lebo T' && /180/.test(r.body.bots[0].code),
        'Ana sees Lebo’s latest bot only (same class, one per child): ' + JSON.stringify(r.body));
    r = await api(port, 'GET', '/class/api/bots?token=' + encodeURIComponent(zed.token));
    assert.ok(r.body.bots.length === 1 && r.body.bots[0].name === 'Zed T', 'Zed (other class) sees only his class');
    r = await api(port, 'GET', '/class/api/bots?classId=' + one.id);
    assert.ok(r.body.bots.length === 1, 'the Teacher Dashboard reads a class by id');
    assert.strictEqual((await api(port, 'GET', '/class/api/bots?token=nope')).status, 401, 'a bad token gets nothing');
    assert.strictEqual((await api(port, 'POST', '/class/api/bots', {token: ana.token, bot: {name: 'x', code: '  '}})).status, 400, 'empty code is refused');
    ok('Start Class /class/api/bots: one bot per child, classmates only, by token or class id; bad token and empty code refused');

    // In the browser on Start Class: Ana (signed in on another laptop) sees Lebo's bot.
    const base = 'http://127.0.0.1:' + port;
    await chrome.go(cdp, base + '/robots.txt');
    await ev(cdp, 'localStorage.clear(); localStorage.setItem("thinkaStudentSession", ' + JSON.stringify(JSON.stringify({
      token: ana.token, studentId: ana.student.id, classId: one.id, displayName: ana.student.displayName, firstName: 'Ana'})) + '); 1');
    await chrome.go(cdp, base + '/pond-duck.html');
    await chrome.waitFor(cdp, ARENA_READY, 15000);
    await chrome.waitFor(cdp, 'ThinkaBotArenaPhaser.current.classBots().length === 1', 6000);
    await ev(cdp, 'document.getElementById("baClassBotsBtn").click(); 1');
    await chrome.sleep(150);
    await ev(cdp, "document.querySelector('#baClassBots [data-ba-bot]').click(); 1");
    await chrome.sleep(150);
    const v = await viewerInfo(cdp);
    assert.ok(v && /Lebo T/.test(v.name) && /cannon\(180, 50\)/.test(v.code), 'Ana sees Lebo’s code from another laptop: ' + JSON.stringify(v));
    // Ana submits: it reaches the class board.
    await ev(cdp, 'document.getElementById("baCodeViewerClose").click(); document.getElementById("baSubmitBtn").click(); 1');
    await new Promise((res) => setTimeout(res, 800));
    const after = await api(port, 'GET', '/class/api/bots?classId=' + one.id);
    assert.ok(after.body.bots.some((b) => b.studentId === ana.student.id), 'Ana’s submitted bot is on the class board');
    ok('Start Class in the browser: a classmate’s bot from another laptop opens read-only; Submit puts yours on the class board');
  } finally {
    proc.kill('SIGTERM');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
}

/* ------------------------------ Part 3 ------------------------------ */

const PILL_GAMES = ['pixelpet', 'farmbot', 'trafficboss', 'codebreaker', 'rhythmrunner', 'robosoccer', 'laservault', 'botfactory', 'beatlab', 'movie2'];

async function pillChecks(cdp, base) {
  await seed(cdp, base);
  for (const g of PILL_GAMES) {
    await chrome.go(cdp, base + '/' + g + '.html');
    await chrome.waitFor(cdp, '!!document.querySelector(".tt-pointer") && !document.querySelector(".tt-pointer").hidden', 12000);
    await chrome.sleep(700);
    const r = await ev(cdp, `(function(){ var p = document.querySelector('.tt-pointer'); var b = p.getBoundingClientRect(); var bad = [];
      document.querySelectorAll('.tt-step-label, h1, h2, h3, h4').forEach(function(h){ if (h.closest('.tt-pointer,.tt-win,.tt-coach')) return;
        var rg = document.createRange(); rg.selectNodeContents(h);
        Array.from(rg.getClientRects()).forEach(function(q){ if (q.width && b.right > q.left + 1 && b.left < q.right - 1 && b.bottom > q.top + 1 && b.top < q.bottom - 1) bad.push(h.textContent.trim().slice(0, 30)); }); });
      return {bad: bad, cls: p.className}; })()`);
    assert.deepStrictEqual(r.bad, [], g + ': the "Tap this" pill covers a heading: ' + JSON.stringify(r));
    if (g === 'pixelpet') await shot(cdp, 'cycle12-pixelpet-pill.png');
  }
  ok('the "Tap this" pill covers no heading in any list game (' + PILL_GAMES.length + ' games; Pixel Pet "Pick blocks" readable)');
}

async function main() {
  console.log('Cycle 12: live Laser Vault, Bot Arena aim + class code, pill placement');
  if (!ONLY || ONLY === 'laser') laserStatic();
  const {server, base} = await startServer();
  let browser = null;
  try {
    browser = await chrome.launchChrome(W, H, GL_FLAGS);
    const cdp = browser.cdp;
    await cdp.send('Runtime.enable');
    await chrome.setViewport(cdp, W, H);
    const errors = [];
    cdp.ws.addEventListener('message', (e) => {
      const msg = JSON.parse(e.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(String((msg.params.exceptionDetails.exception || {}).description || msg.params.exceptionDetails.text).slice(0, 300));
      }
    });
    if (!ONLY || ONLY === 'laser') await laserLive(cdp, base);
    if (!ONLY || ONLY === 'arena') {
      await arenaTyped(cdp, base);
      await arenaBlocks(cdp, base);
      await arenaClass(cdp, base);
      await arenaServer(cdp);
    }
    if (!ONLY || ONLY === 'pill') await pillChecks(cdp, base);
    assert.deepStrictEqual(errors, [], 'no page errors');
    ok('no page errors');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log('Cycle 12 checks passed (' + passed + ').');
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err && err.stack || err);
    process.exit(1);
  });
}
