#!/usr/bin/env node
/**
 * Cycle 19: Sky Drone Rescue, Bot Arena and Art Bot brought to the shared
 * Bright Toybox standard.
 *
 * Sky Drone: bigger drone, round landing pad (not a green H), continuous
 * barriers whose drawn width matches the 4.5-unit hit radius, shorter copy
 * (no lengthy prompt, angles cheat sheet, Flight blocks header, radar status).
 * Bot Arena: free matches and the tournament draw aim lines, not filled
 * cones; lineup names stay whole; tournament and code dialog are Bright
 * Toybox; the code dialog hugs its content.
 * Art Bot: light studio, bigger bot, no stacked instruction lines, Level 1
 * opens on an empty canvas.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle19.js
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
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain'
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

async function shot(cdp, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, {recursive: true});
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

const ev = (cdp, x) => chrome.evaluate(cdp, x);

function visJs(sel) {
  return `(function(){ var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false;
    var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    for (var p = e; p && p.nodeType === 1; p = p.parentElement) {
      var cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden' || p.hidden) return false;
    } return true; })()`;
}

function staticChecks() {
  const drone = fs.readFileSync(path.join(ROOT, 'drone-phaser.js'), 'utf8');
  const arena = fs.readFileSync(path.join(ROOT, 'botarena-phaser.js'), 'utf8');
  const art = fs.readFileSync(path.join(ROOT, 'artbot-phaser.js'), 'utf8');
  assert.ok(!/Flight blocks/.test(drone), 'Sky Drone: no Flight blocks header');
  assert.ok(!/Radar Live/.test(drone), 'Sky Drone: no Radar Live badge');
  assert.ok(!/Angles: 0° right/.test(drone), 'Sky Drone: no angles cheat sheet in the panel');
  assert.ok(!/drChipZones/.test(drone), 'Sky Drone: no radar zone counter');
  assert.ok(/WALL_HALF = 4\.5/.test(drone), 'Sky Drone: wall drawing uses the 4.5-unit hit radius');
  assert.ok(/PAD_HIT = 8\.5/.test(drone), 'Sky Drone: landing pad drawing uses the 8.5-unit land radius');
  assert.ok(!/H helipad/.test(drone), 'Sky Drone: landing pad is no longer a green H');
  assert.ok(!/fillCircle\(px, py, 12\)/.test(drone), 'Sky Drone: walls are no longer overlapping beads');
  assert.ok(/aim line, same language as the live beam/.test(arena), 'Bot Arena: free matches draw aim lines');
  assert.ok(!/Live radar sweep cone/.test(arena), 'Bot Arena: filled radar cones are gone');
  assert.ok(!/max-width:86px/.test(arena), 'Bot Arena: lineup names are not clipped at 86px');
  assert.ok(/background:#FBF6EC/.test(arena), 'Bot Arena: Bright Toybox paper ground');
  assert.ok(!/playTemplate\('ndebele', true\)/.test(art), 'Art Bot: Level 1 does not auto-draw a demo');
  assert.ok(!/Snap blocks on the right/.test(art), 'Art Bot: no stacked snap-blocks instruction');
  assert.ok(!/Watch Art Bot draw:/.test(art), 'Art Bot: no Watch Art Bot draw label');
  ok('static: Drone, Bot Arena and Art Bot copy, art and collision comments match Cycle 19');
}

async function droneChecks(cdp, base) {
  await chrome.go(cdp, base + '/bird.html?level=1&autoadvance=0');
  await chrome.waitFor(cdp, 'window.ThinkaDronePhaser && ThinkaDronePhaser.current && ThinkaDronePhaser.current.getState().ready', 20000);
  await chrome.sleep(400);
  const ui = await ev(cdp, `({
    canvas: document.querySelectorAll('#dronePhaserStage canvas').length,
    flight: /Flight blocks/.test(document.body.innerText),
    radar: /Radar Live/.test(document.body.innerText),
    angles: /Angles: 0/.test(document.body.innerText),
    zones: !!document.getElementById('drChipZones'),
    prompt: (document.getElementById('drPrompt') || {}).hidden,
    compass: !!document.querySelector('#dronePhaserStage .dr-compass'),
    run: !!document.getElementById('drRunBtn')
  })`);
  assert.strictEqual(ui.canvas, 1, 'drone canvas');
  assert.ok(!ui.flight && !ui.radar && !ui.angles && !ui.zones, 'drone clutter gone: ' + JSON.stringify(ui));
  assert.ok(ui.prompt && ui.compass && ui.run, 'drone keeps hidden prompt, compass and Launch: ' + JSON.stringify(ui));
  await shot(cdp, 'cycle19-drone-l1-tutorial.png');

  await ev(cdp, `ThinkaBlocklyBridge.setCode('<xml><block type="bird_heading" x="70" y="70"><field name="ANGLE">45</field></block></xml>'); 1`);
  await ev(cdp, 'ThinkaDronePhaser.current.launch(); 1');
  await chrome.sleep(700);
  await shot(cdp, 'cycle19-drone-l1-mid.png');
  await chrome.waitFor(cdp, 'ThinkaDronePhaser.current.getState().drone.won === true', 12000);
  await chrome.sleep(400);
  await shot(cdp, 'cycle19-drone-l1-win.png');
  ok('Sky Drone Level 1: clutter gone, compass stays, 45° flight wins');

  await chrome.go(cdp, base + '/bird.html?level=4&autoadvance=0');
  await chrome.waitFor(cdp, 'window.ThinkaDronePhaser && ThinkaDronePhaser.current && ThinkaDronePhaser.current.getState().ready', 20000);
  await chrome.sleep(400);
  await shot(cdp, 'cycle19-drone-l4-mid.png');
  const walls = await ev(cdp, 'ThinkaDronePhaser.LEVELS[3].walls.length');
  assert.ok(walls >= 1, 'Level 4 still has its wall');
  ok('Sky Drone Level 4: wall level still loads');
}

async function artChecks(cdp, base) {
  await chrome.go(cdp, base + '/turtle.html?level=1&autoadvance=0');
  await chrome.waitFor(cdp, 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready', 20000);
  await chrome.sleep(400);
  const ui = await ev(cdp, `({
    canvas: document.querySelectorAll('#artBotPhaserStage canvas').length,
    snap: /Snap blocks on the right/.test(document.body.innerText),
    watch: /Watch Art Bot draw/.test(document.body.innerText),
    paint: !!document.getElementById('abRunBtn'),
    bg: ThinkaArtBotPhaser.BRUSHES[0].bgCss
  })`);
  assert.strictEqual(ui.canvas, 1, 'art canvas');
  assert.ok(!ui.snap && !ui.watch && ui.paint, 'art clutter gone: ' + JSON.stringify(ui));
  assert.strictEqual(ui.bg, '#FBF6EC', 'Art Bot studio is paper, not night');
  await shot(cdp, 'cycle19-artbot-l1-tutorial.png');
  const toolsHidden = await ev(cdp, visJs('#abTools') + ' === false');
  assert.ok(toolsHidden, 'Art Bot Level 1 hides brush, mirror and demo tools');
  const square = '<xml><block type="turtle_repeat_internal" x="40" y="40"><field name="TIMES">4</field><statement name="DO">' +
    '<block type="turtle_move_internal"><field name="DIR">moveForward</field><field name="VALUE">100</field>' +
    '<next><block type="turtle_turn_internal"><field name="DIR">turnRight</field><field name="VALUE">90</field></block></next>' +
    '</block></statement></block></xml>';
  await ev(cdp, 'ThinkaBlocklyBridge.setCode(' + JSON.stringify(square) + '); 1');
  await ev(cdp, 'ThinkaArtBotPhaser.current.runBlockly(); 1');
  await chrome.sleep(900);
  await shot(cdp, 'cycle19-artbot-l1-mid.png');
  await chrome.waitFor(cdp, '/Mission done/.test((document.getElementById("abPrompt") || {}).textContent || "")', 12000);
  await chrome.sleep(300);
  await shot(cdp, 'cycle19-artbot-l1-win.png');
  ok('Art Bot Level 1: empty paper studio, tools wait until free draw, square wins');
}

async function arenaChecks(cdp, base) {
  await chrome.go(cdp, base + '/pond-tutor.html?level=1&autoadvance=0');
  await chrome.waitFor(cdp, 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready', 20000);
  await chrome.sleep(400);
  await shot(cdp, 'cycle19-botarena-l1-tutorial.png');
  await ev(cdp, `ThinkaBlocklyBridge.setCode('<xml><block type="pond_cannon" x="40" y="40"><value name="DEGREE"><shadow type="pond_math_number"><mutation angle_field="true"></mutation><field name="NUM">90</field></shadow></value><value name="RANGE"><shadow type="pond_math_number"><mutation angle_field="false"></mutation><field name="NUM">40</field></shadow></value></block></xml>'); 1`);
  await chrome.sleep(400);
  await ev(cdp, 'document.getElementById("baStartBtn").click(); 1');
  await chrome.sleep(700);
  await shot(cdp, 'cycle19-botarena-l1-mid.png');
  await chrome.waitFor(cdp, '!ThinkaBotArenaPhaser.current.getState().running', 12000);
  await chrome.sleep(400);
  await shot(cdp, 'cycle19-botarena-l1-win.png');
  ok('Bot Arena Tutor Level 1 loads on the paper arena');

  const roster = JSON.stringify([
    {id: 'student-1', name: 'Maya K', isAI: false, classId: 'c_one', studentId: 's_maya', submittedAt: 3,
      code: '// Maya\'s bot\nwhile (true) {\n  cannon(45, scan(45));\n}'}
  ]);
  await chrome.go(cdp, base + '/robots.txt');
  await ev(cdp, 'localStorage.clear(); sessionStorage.clear(); localStorage.setItem("thinkaBotTournament_v1", ' + JSON.stringify(roster) + '); 1');
  await chrome.go(cdp, base + '/pond-duck.html?tournament=1&embed=1&classId=c_one');
  await chrome.waitFor(cdp, 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready', 20000);
  await chrome.sleep(500);
  const tourney = await ev(cdp, `({
    names: ThinkaBotArenaPhaser.current.getState().bots.map(function(b){ return b.name; }),
    tiles: Array.from(document.querySelectorAll('#baScoreboard span')).map(function(s){ return {t: s.textContent, cut: s.scrollWidth > s.clientWidth + 1}; }),
    header: getComputedStyle(document.querySelector('#botArenaShell header')).backgroundColor,
    body: getComputedStyle(document.body).backgroundColor
  })`);
  assert.ok(tourney.names.indexOf('Maya K') !== -1, 'Maya K in tournament: ' + tourney.names);
  assert.ok(tourney.names.indexOf('Radar Bot 💻') !== -1, 'Radar Bot in tournament: ' + tourney.names);
  const mayaTile = tourney.tiles.find((t) => /Maya K/.test(t.t));
  assert.ok(mayaTile && !mayaTile.cut, 'Maya K name is not cut off: ' + JSON.stringify(tourney.tiles));
  await shot(cdp, 'cycle19-botarena-tournament.png');

  await ev(cdp, "document.querySelector('#baScoreboard [data-ba-tile]').click(); 1");
  await chrome.sleep(250);
  const viewer = await ev(cdp, `(function(){
    var v = document.getElementById('baCodeViewer');
    var card = v && v.firstElementChild;
    var pre = document.getElementById('baCodeViewerCode');
    if (!v || !card || !pre) return null;
    var cr = card.getBoundingClientRect();
    return {name: document.getElementById('baCodeViewerName').textContent,
      bg: getComputedStyle(pre).backgroundColor, color: getComputedStyle(pre).color,
      cardH: Math.round(cr.height), preH: Math.round(pre.getBoundingClientRect().height),
      close: document.getElementById('baCodeViewerClose').textContent};
  })()`);
  assert.ok(viewer && /Maya K/.test(viewer.name), 'code dialog shows Maya K: ' + JSON.stringify(viewer));
  assert.ok(viewer.cardH < 520, 'code dialog hugs its content, no tall empty card: ' + JSON.stringify(viewer));
  assert.strictEqual(viewer.close, 'Close');
  await shot(cdp, 'cycle19-botarena-code-view.png');
  ok('Tournament: Bright Toybox, whole names, compact look-only code dialog');
}

(async function main() {
  console.log('Cycle 19 browser tests (Sky Drone, Bot Arena, Art Bot):');
  staticChecks();
  const {server, base} = await startServer();
  const browser = await chrome.launchChrome(W, H);
  const cdp = browser.cdp;
  try {
    await droneChecks(cdp, base);
    await artChecks(cdp, base);
    await arenaChecks(cdp, base);
    console.log(passed + ' checks passed');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
