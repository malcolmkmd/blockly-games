#!/usr/bin/env node
/**
 * Cycle 9: Thinka Bot's 3D Maze (appengine/maze3d.html), the first playable
 * slice of a 3D animated maze, beside the existing games.
 *
 * Node checks (no browser):
 *   - every level is completable: its stored solution runs through the same
 *     rules the game uses (appengine/maze3d/levels.js) and reaches the flag
 *     with every star; the solution fits the level's target (par);
 *   - par is honest: a breadth-first solver over plain moves finds the same
 *     shortest program on sequence levels, and a longer one on loop levels
 *     (so a Repeat really helps there);
 *   - 6–10 levels, all different maps; they cover sequencing, jump, pick up,
 *     loops, debugging and press button; blocks unlock week-by-week style
 *     (each palette keeps the last one's blocks);
 *   - the debugging level starts unsolved: a pre-filled program with one
 *     changed block that does not reach the flag;
 *   - each level has a one-line mission and three gentle hints; child copy
 *     never says "wrong", "error" or "facilitator";
 *   - offline: no external URLs in the new files; three.js is vendored in
 *     third-party/three/ (SHA matches VERSION.txt, MIT licence), copied by
 *     `make three` (run by `make games` and `make deps`), packed by
 *     pack_offline.sh and required by verify_offline.py; the page loads it
 *     as a plain script (works from file:// too); if the offline ZIP exists,
 *     it contains the page and the library;
 *   - Games page: the card sits in Logic & Puzzles inside #hubGames (the
 *     shared games lock), and hub.js counts maze3d1…maze3d9.
 *
 * Browser checks at 1366×768 (static server; software WebGL via SwiftShader
 * so the 3D world really renders):
 *   - WebGL view renders a real scene (many colours, not a flat canvas),
 *     pixel ratio capped, the shared Thinka code blocks (tb-block, C-shaped
 *     Repeat), one Run button, mission line, three-step hints and "?";
 *   - zero page scroll and nothing cut off on every level, with the stored
 *     solution loaded and with a failure tip open;
 *   - every level's solution wins in the browser: win card with stars and
 *     the next-star line, auto-advance to the next level, "What's next →"
 *     on the last; progress keys saved;
 *   - the debugging level's starter program stops with a violet nudge
 *     (never red) and no win card;
 *   - big text: nothing children read is under 15px (panel, HUD, coach,
 *     "New block!" card, nudge, hint, win card); Grades 1–3 (?grade=2) see
 *     less text (no story line, no step sub-labels, no coach kicker);
 *   - a real drag (CDP drag interception) of one block over another, and a
 *     palette block over a Repeat's inner blocks: every label stays visible,
 *     one grip per row, and the drop really reorders / inserts;
 *   - Thinka Bot really leaves the ground mid-jump;
 *   - rendering pauses while the tab is hidden;
 *   - fallback: ?gl=0 and a blocked three.js both give the simple view,
 *     no page errors, and a level can still be won;
 *   - gating: locked Games page hides the card; Teacher pass and Teacher
 *     Dashboard → Open Games show it.
 * With THINKA_SHOTS set, saves cycle9-maze3d-idle.png, cycle9-maze3d-jump.png,
 * cycle9-maze3d-win.png, cycle9-maze3d-games.png and cycle9-maze3d-drag.png.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle9_maze3d.js
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');
const {execFileSync} = require('child_process');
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
const NEW_FILES = ['appengine/maze3d.html', 'appengine/maze3d/levels.js', 'appengine/maze3d/world.js',
  'appengine/maze3d/flat.js', 'appengine/maze3d/game.js', 'appengine/maze3d/maze3d.css', 'appengine/games/art/maze3d.svg'];

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  \u2713 ' + msg);
}
function read(rel) {
  return fs.readFileSync(path.join(REPO, rel), 'utf8');
}
function stripComments(src) {
  return src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
}

const M = require(path.join(ROOT, 'maze3d', 'levels.js'));
const LEVELS = M.LEVELS;

function uses(list, type) {
  return (list || []).some((b) => b.type === type || (b.body && uses(b.body, type)));
}

/** Breadth-first search over plain moves (no Repeat): the shortest program. */
function shortestPlain(lv) {
  const acts = lv.palette.filter((k) => k !== 'repeat');
  const startStars = (lv.stars || []).map((s) => s.join(','));
  const start = {x: lv.start[0], y: lv.start[1], dir: lv.start[2], stars: startStars, bridge: false};
  const key = (s) => [s.x, s.y, s.dir, s.stars.slice().sort().join('|'), s.bridge].join(';');
  const seen = new Set([key(start)]);
  let frontier = [start];
  for (let depth = 1; depth <= 18; depth++) {
    const next = [];
    for (const s of frontier) {
      for (const a of acts) {
        const lv2 = JSON.parse(JSON.stringify(lv));
        lv2.start = [s.x, s.y, s.dir];
        lv2.stars = s.stars.map((t) => t.split(',').map(Number));
        if (s.bridge) {
          lv2.map = lv2.map.map((row, y) => row.split('').map((ch, x) =>
            (lv.bridge || []).some((c) => c[0] === x && c[1] === y) ? '0' : ch).join(''));
        }
        const res = M.simulate(lv2, [{type: a}]);
        if (res.events.some((e) => /bump|teeter|splash|shrug/.test(e.type))) continue;
        const ev = res.events[0];
        const n = {x: res.end.x, y: res.end.y, dir: res.end.dir, stars: s.stars.slice(), bridge: s.bridge || !!res.bridgeUp};
        if (ev && ev.type === 'pickup') n.stars = n.stars.filter((t) => t !== ev.star.join(','));
        if (n.x === lv.goal[0] && n.y === lv.goal[1] && !n.stars.length) return depth;
        const k = key(n);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push(n);
      }
    }
    frontier = next;
  }
  return Infinity;
}

// ---------------------------------------------------------------------------
// Node checks

function levelChecks() {
  assert.ok(LEVELS.length >= 6 && LEVELS.length <= 10, '6-10 levels, got ' + LEVELS.length);
  LEVELS.forEach((lv, i) => {
    assert.strictEqual(lv.id, i + 1, 'level ids run 1..N');
    const res = M.simulate(lv, M.clone(lv.solution));
    assert.ok(res.pass, 'level ' + lv.id + ' stored solution wins: ' + res.reason);
    assert.strictEqual(res.starsLeft, 0);
    assert.deepStrictEqual([res.end.x, res.end.y], lv.goal, 'level ' + lv.id + ' ends on the flag');
    assert.ok(res.events.some((e) => e.type === 'done'), 'level ' + lv.id + ' ends with the celebration');
    assert.ok(M.countBlocks(lv.solution) <= lv.par, 'level ' + lv.id + ' solution fits the target');
    lv.solution.forEach(function walk(b) {
      assert.ok(lv.palette.indexOf(b.type) !== -1, 'level ' + lv.id + ' solution only uses its palette (' + b.type + ')');
      (b.body || []).forEach(walk);
    });
    assert.strictEqual(M.simulate(lv, []).pass, false, 'level ' + lv.id + ': an empty program does not win');
  });
  ok('all ' + LEVELS.length + ' levels are completable by their stored solutions (same rules as the game)');

  for (const lv of LEVELS) {
    const plain = shortestPlain(lv);
    if (uses(lv.solution, 'repeat')) {
      assert.ok(plain > lv.par, 'level ' + lv.id + ': a loop beats plain moves (' + plain + ' > ' + lv.par + ')');
    } else {
      assert.strictEqual(plain, lv.par, 'level ' + lv.id + ': par is the true shortest program');
    }
  }
  ok('par is honest: a solver finds the same shortest program on sequence levels and a longer one without loops');

  const maps = LEVELS.map((lv) => lv.map.join('/'));
  assert.strictEqual(new Set(maps).size, maps.length, 'every level has its own map');
  const concepts = LEVELS.map((lv) => lv.concept.toLowerCase()).join(' | ');
  for (const word of ['sequencing', 'jump', 'pick up', 'loops', 'debugging', 'press button']) {
    assert.ok(concepts.indexOf(word) !== -1, 'a level teaches ' + word);
  }
  assert.ok(LEVELS.some((lv) => uses(lv.solution, 'jump')) && LEVELS.some((lv) => (lv.rocks || []).length),
      'jumps over water and over a rock');
  assert.ok(LEVELS.some((lv) => /[1-4]/.test(lv.map.join(''))), 'height: raised tiles and steps');
  assert.ok(LEVELS.filter((lv) => uses(lv.solution, 'repeat')).length >= 2, 'at least two loop levels');
  for (let i = 1; i < LEVELS.length; i++) {
    const prev = LEVELS[i - 1].palette, cur = LEVELS[i].palette;
    assert.ok(prev.every((k) => cur.indexOf(k) !== -1), 'level ' + LEVELS[i].id + ' keeps the blocks already unlocked');
    if (LEVELS[i].newBlock) {
      assert.ok(prev.indexOf(LEVELS[i].newBlock) === -1 && cur.indexOf(LEVELS[i].newBlock) !== -1,
          'level ' + LEVELS[i].id + ' unlocks ' + LEVELS[i].newBlock);
    }
  }
  assert.deepStrictEqual(LEVELS[0].palette, ['forward'], 'level 1 starts with one block');
  assert.ok(/home|lost|friend/i.test(LEVELS[0].story), 'level 1 has a small story hook');
  ok('levels are varied: own maps, sequencing → jump → pick up → loops → debugging → press button, blocks unlock in order, heights and rocks');

  const bugs = LEVELS.filter((lv) => lv.debug);
  assert.ok(bugs.length >= 1, 'at least one debugging level');
  for (const lv of bugs) {
    assert.ok(Array.isArray(lv.starter) && lv.starter.length, 'debugging level ' + lv.id + ' has a pre-filled program');
    const res = M.simulate(lv, M.clone(lv.starter));
    assert.strictEqual(res.pass, false, 'debugging level ' + lv.id + ' starts unsolved');
    assert.ok(res.failBlock, 'the starter stops on a block');
    assert.strictEqual(lv.starter.length, lv.solution.length);
    const diff = lv.starter.filter((b, i) => JSON.stringify(b) !== JSON.stringify(lv.solution[i])).length;
    assert.strictEqual(diff, 1, 'exactly one block is the bug');
  }
  ok('debugging level starts unsolved: a pre-filled program with one changed block that stops before the flag');

  const words = (t) => String(t).trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
  for (const lv of LEVELS) {
    assert.ok(lv.mission && lv.mission[0] && words(lv.mission[1]) <= 6, 'level ' + lv.id + ' mission is one short line');
    assert.strictEqual(lv.hints.length, 3, 'level ' + lv.id + ' has three hints');
    const glow = lv.hints[2] && lv.hints[2].glow;
    assert.ok(glow && lv.palette.indexOf(glow) !== -1, 'hint 3 glows a block on this level');
    const copy = [lv.title, lv.story, lv.mission[1]].concat(lv.hints.map((h) => h.say || h)).join(' ');
    assert.ok(!/\b(wrong|error|facilitator|fail)\b/i.test(copy), 'level ' + lv.id + ' copy is gentle: ' + copy);
  }
  const src = read('appengine/maze3d/levels.js') + read('appengine/maze3d/game.js');
  const strings = src.match(/'[^'\n]{12,}'/g) || [];
  assert.ok(!strings.some((s) => /\b(wrong|facilitator)\b/i.test(s)), 'no "wrong" / "facilitator" in game copy');
  ok('every level has a one-line mission and three gentle hints; copy never says wrong, error or facilitator');
}

function offlineChecks() {
  for (const rel of NEW_FILES) {
    const text = read(rel);
    const urls = (text.match(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"')]*/gi) || [])
        .filter((u) => !/^http:\/\/www\.w3\.org\//.test(u));
    assert.deepStrictEqual(urls, [], rel + ' has no external URLs');
    assert.ok(!/\bfetch\(|XMLHttpRequest|import\(|type="module"/.test(stripComments(text)), rel + ' makes no network requests');
  }
  const ver = read('third-party/three/VERSION.txt');
  const sha = (ver.match(/SHA-256:\s+([0-9a-f]{64})/) || [])[1];
  const lib = fs.readFileSync(path.join(REPO, 'third-party/three/three.min.js'));
  assert.strictEqual(crypto.createHash('sha256').update(lib).digest('hex'), sha, 'three.min.js matches VERSION.txt');
  assert.match(ver, /r188/);
  assert.match(read('third-party/three/LICENSE'), /MIT License/);
  assert.match(lib.slice(0, 400).toString(), /@license three\.js r188/);
  assert.ok(!/sourceMappingURL/.test(lib.toString()), 'no source map fetch');
  const mk = read('Makefile');
  assert.match(mk, /^three:\n\tmkdir -p appengine\/third-party\/three\n\tcp third-party\/three\/three\.min\.js third-party\/three\/LICENSE appengine\/third-party\/three\/$/m);
  assert.match(mk, /^games: three /m);
  assert.match(mk, /^deps: phaser three$/m);
  assert.match(mk, /node build\/test_cycle9_maze3d\.js/);
  assert.match(read('build/pack_offline.sh'), /cp third-party\/three\/three\.min\.js third-party\/three\/LICENSE "\$GAMES\/third-party\/three\/"/);
  const verify = read('build/verify_offline.py');
  for (const need of ['third-party/three/three.min.js', 'maze3d.html', 'maze3d/levels.js', 'maze3d/world.js', 'maze3d/flat.js', 'maze3d/game.js', 'games/art/maze3d.svg']) {
    assert.ok(verify.indexOf("'" + need + "'") !== -1, 'verify_offline.py requires ' + need);
  }
  assert.match(verify, /three\.min\.js does not match third-party\/three\/VERSION\.txt/);
  const page = read('appengine/maze3d.html');
  assert.match(page, /<script src="third-party\/three\/three\.min\.js"><\/script>/);
  assert.ok(!/type="password"/.test(stripComments(page)), 'no password field');
  assert.match(page, /<html lang="en" data-theme="toybox">/);
  assert.match(page, /href="games\.html">← Games</);
  const zip = path.join(REPO, 'offline', 'Thinka-Coding-Games-offline.zip');
  let zipNote = 'no offline ZIP built since the 3D Maze landed (make offline runs verify_offline.py, which requires it); pack script and verifier checked';
  const newest = Math.max.apply(null, NEW_FILES.map((rel) => fs.statSync(path.join(REPO, rel)).mtimeMs));
  if (fs.existsSync(zip) && fs.statSync(zip).mtimeMs > newest) {
    const list = execFileSync('unzip', ['-Z1', zip], {maxBuffer: 64 * 1024 * 1024}).toString();
    for (const need of ['game-files/maze3d.html', 'game-files/third-party/three/three.min.js', 'game-files/maze3d/world.js', 'game-files/maze3d/levels.js']) {
      assert.ok(list.indexOf('Thinka Coding Games/' + need) !== -1, 'offline ZIP has ' + need);
    }
    zipNote = 'the offline ZIP holds maze3d.html, maze3d/*.js and three.min.js';
  }
  ok('offline: no external URLs or requests in the new files; three.js r188 vendored (SHA, MIT), copied by make three/games/deps, packed and verified; ' + zipNote);

  const games = read('appengine/games.html');
  const hubStart = games.indexOf('id="hubGames"');
  const logic = games.indexOf('id="cat-logic"');
  const card = games.indexOf('id="card-maze3d"');
  assert.ok(hubStart !== -1 && logic > hubStart && card > logic && card < games.indexOf('</section>', logic),
      'the 3D Maze card is in Logic & Puzzles inside the locked #hubGames');
  assert.match(games, /href="maze3d\.html" data-app="maze3d"/);
  assert.match(games, /data-count="logic">6</);
  const hub = read('appengine/index/hub.js');
  assert.match(hub, /'maze', 'maze3d',/);
  assert.match(hub, new RegExp("app === 'maze3d'\\) \\{\\n\\s+return \\[\\{name: 'maze3d', levels: " + LEVELS.length + '\\}\\]'));
  ok('Games page: card in Logic & Puzzles behind the shared games lock; hub.js counts maze3d1…maze3d' + LEVELS.length);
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
  await chrome.sleep(200);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function seed(cdp, base, js) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear();' + (js || '') + ';1');
}

async function openLevel(cdp, base, query) {
  await chrome.go(cdp, base + '/maze3d.html' + query);
  await chrome.waitFor(cdp, "window.ThinkaMaze3D && document.body.getAttribute('data-view') && ThinkaMaze3D.state().view.frames > 3", 15000);
  await chrome.sleep(150);
}


const SMALL_TEXT = `(function(){ var out = []; var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { var t = w.currentNode; if (!t.nodeValue.trim()) continue; var e = t.parentElement, r = e.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > ${H}) continue; var cs = getComputedStyle(e);
    if (cs.visibility !== 'visible' || parseFloat(cs.opacity) === 0) continue;
    var hid = false; for (var p = e; p; p = p.parentElement) { if (getComputedStyle(p).display === 'none') { hid = true; break; } } if (hid) continue;
    if (parseFloat(cs.fontSize) < 15) out.push(cs.fontSize + ' "' + t.nodeValue.trim().slice(0, 24) + '" .' + String(e.className).split(' ')[0]); }
  return out; })()`;

const LABELS_OK = `(function(){
  var rows = Array.prototype.slice.call(document.querySelectorAll('#m3Program > .m3-block'));
  var grips = rows.map(function(r){ return r.querySelectorAll('.tb-grip').length; });
  var pr = document.getElementById('m3Program').getBoundingClientRect();
  var bad = Array.prototype.filter.call(document.querySelectorAll('#m3Program .m3-label, #m3Palette .m3-chip:not([hidden])'), function(l){
    var r = l.getBoundingClientRect(), cs = getComputedStyle(l);
    if (l.closest('#m3Program') && (r.bottom < pr.top || r.top > pr.bottom)) return false;  // scrolled out of view
    return r.width < 20 || r.height < 12 || cs.visibility !== 'visible' || parseFloat(cs.opacity) < 0.5 || l.scrollWidth > l.clientWidth + 1;
  }).map(function(l){ return l.textContent.trim(); });
  return {grips: grips, bad: bad, dragging: !!document.querySelector('.tb-is-dragging'), slot: !!document.querySelector('.tb-drop-slot')};
})()`;

/** A real HTML5 drag: press, move (Chrome hands us the drag), drag over, then drop. */
async function realDrag(cdp, from, to, mid) {
  let data = null;
  const listen = (ev) => { const m = JSON.parse(ev.data); if (m.method === 'Input.dragIntercepted') data = m.params.data; };
  cdp.ws.addEventListener('message', listen);
  await cdp.send('Input.setInterceptDrags', {enabled: true});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: from.x, y: from.y, button: 'left', buttons: 1, clickCount: 1});
  for (let i = 1; i <= 6; i++) {
    await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6, button: 'left', buttons: 1});
  }
  await chrome.sleep(150);
  assert.ok(data, 'Chrome started a real drag');
  await cdp.send('Input.dispatchDragEvent', {type: 'dragEnter', x: to.x, y: to.y, data: data});
  for (let k = 0; k < 4; k++) {
    await cdp.send('Input.dispatchDragEvent', {type: 'dragOver', x: to.x + k, y: to.y + k, data: data});
    await chrome.sleep(50);
  }
  const during = mid ? await mid() : null;
  await cdp.send('Input.dispatchDragEvent', {type: 'drop', x: to.x + 3, y: to.y + 3, data: data});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: to.x, y: to.y, button: 'left', buttons: 0, clickCount: 1});
  await cdp.send('Input.setInterceptDrags', {enabled: false});
  cdp.ws.removeEventListener('message', listen);
  await chrome.sleep(250);
  return during;
}

async function centre(cdp, sel, dy) {
  return chrome.evaluate(cdp, `(function(){ var r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
    return {x: r.left + r.width * 0.45, y: r.top + r.height / 2 + ${dy || 0}}; })()`);
}

const LAYOUT = `(function(){
  var de = document.documentElement, panel = document.getElementById('m3Panel'), pr = panel.getBoundingClientRect();
  var chips = Array.prototype.filter.call(document.querySelectorAll('#m3Palette [data-add]'), function(b){ return !b.hidden; });
  var clipped = chips.filter(function(b){ var r = b.getBoundingClientRect(); return r.top < pr.top || r.bottom > pr.bottom + 1 || r.height < 30; }).map(function(b){ return b.getAttribute('data-add'); });
  var run = document.getElementById('m3RunBtn').getBoundingClientRect();
  var cut = Array.prototype.filter.call(document.querySelectorAll('.m3-label, .m3-chip, .tt-mission-text, .m3-level-chip, .m3-target'), function(e){ return e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 1; }).length;
  return {sh: de.scrollHeight, sw: de.scrollWidth, bodySh: document.body.scrollHeight, panelOver: panel.scrollHeight - panel.clientHeight,
    clipped: clipped, runInView: run.bottom <= ${H} && run.top >= 0 && run.height >= 44, cut: cut};
})()`;

async function browserChecks(cdp, base, errors) {
  await seed(cdp, base, '');
  // 1. The 3D world renders, with the shared blocks and guided flow.
  await openLevel(cdp, base, '?level=1&autoadvance=0');
  let s = await chrome.evaluate(cdp, `(function(){
    var v = ThinkaMaze3D.view();
    var pal = document.querySelector('#m3Palette [data-add="forward"]');
    return {view: document.body.getAttribute('data-view'), colors: v.sample(), dbg: v.debug(),
      canvas: !!document.querySelector('#m3Stage canvas.m3-canvas'), threeRev: window.THREE && THREE.REVISION,
      palBlock: pal.classList.contains('tb-block') && pal.classList.contains('tb-cat--move'),
      runs: Array.prototype.filter.call(document.querySelectorAll('button'), function(b){ return b.getBoundingClientRect().width > 0 && /\\brun\\b/i.test(b.textContent); }).length,
      ttRun: document.querySelectorAll('button.tt-run').length,
      skip: Array.prototype.some.call(document.querySelectorAll('button, a'), function(b){ return /^\\s*skip\\b/i.test(b.textContent) && b.getBoundingClientRect().width > 0; }),
      mission: ThinkaTutorial.missionState(), coach: ThinkaTutorial.state(), help: !!document.getElementById('ttHelpBtn'),
      text: document.body.innerText};
  })()`);
  assert.strictEqual(s.view, '3d', '3D view with WebGL');
  assert.strictEqual(s.threeRev, '188');
  assert.ok(s.canvas && s.dbg.frames > 3 && s.dbg.running, 'the render loop runs');
  assert.ok(s.colors >= 12, 'the 3D canvas shows a real scene, not a flat colour (' + s.colors + ' colours)');
  assert.ok(s.dbg.pixelRatio <= 1.5, 'pixel ratio capped');
  assert.ok(s.palBlock, 'palette chips are the shared Thinka code blocks');
  assert.deepStrictEqual([s.runs, s.ttRun, s.skip], [1, 1, false], 'one Run button, no Skip');
  assert.ok(s.mission.visible && s.mission.game === 'maze3d' && s.mission.text === LEVELS[0].mission[1], 'mission line');
  assert.ok(s.coach.active, 'Level 1 coach is on');
  assert.ok(s.help, 'the "?" help button');
  assert.ok(!/facilitator/i.test(s.text), 'no "facilitator" on the student screen');
  await chrome.click(cdp, '#m3HintBtn');
  await chrome.sleep(200);
  const hint = await chrome.evaluate(cdp, 'ThinkaTutorial.hintState()');
  assert.ok(hint.open && hint.step === 1 && hint.text === LEVELS[0].hints[0], 'Hint opens the first gentle hint');
  await chrome.evaluate(cdp, "ThinkaTutorial.closeHint(); 1");
  // Level 1 coach: three taps, then Run.
  for (let i = 0; i < 3; i++) await chrome.click(cdp, '#m3Palette [data-add="forward"]');
  s = await chrome.evaluate(cdp, '({coach: ThinkaTutorial.state(), blocks: ThinkaMaze3D.state().blocks})');
  assert.strictEqual(s.blocks, 3);
  ok('3D world renders through WebGL (three.js r188, ' + s.coach.step + '/' + s.coach.total + ' coach steps), shared blocks, one Run, mission, hints, "?"; pixel ratio capped');

  // 2. Layout on every level: idle with the solution loaded, and with a tip open.
  for (const lv of LEVELS) {
    await openLevel(cdp, base, '?level=' + lv.id + '&fast=1&autoadvance=0');
    await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); 1');
    await chrome.sleep(120);
    let L = await chrome.evaluate(cdp, LAYOUT);
    assert.ok(L.sh <= H && L.sw <= W && L.bodySh <= H, 'level ' + lv.id + ' no page scroll ' + JSON.stringify(L));
    assert.ok(L.panelOver <= 1, 'level ' + lv.id + ' panel does not overflow ' + JSON.stringify(L));
    assert.deepStrictEqual(L.clipped, [], 'level ' + lv.id + ' palette chips are whole');
    assert.ok(L.runInView && L.cut === 0, 'level ' + lv.id + ' Run visible, no cut text ' + JSON.stringify(L));
    if (lv.id === 7 || lv.id === 4) {
      const blocks = await chrome.evaluate(cdp, "({c: document.querySelectorAll('#m3Program .tb-block--c').length, rows: document.querySelectorAll('#m3Program .tb-block').length})");
      if (lv.id === 7) assert.ok(blocks.c === 1 && blocks.rows === 5, 'Repeat is a C-shaped shared block');
    }
    if (lv.id === 4) await shot(cdp, 'cycle9-maze3d-idle.png');
    // A failure tip open (empty program) must not squeeze anything off screen.
    await chrome.evaluate(cdp, "ThinkaMaze3D.setProgram([]); document.getElementById('m3RunBtn').click(); 1");
    await chrome.sleep(150);
    L = await chrome.evaluate(cdp, LAYOUT);
    assert.ok(L.sh <= H && L.panelOver <= 1 && L.clipped.length === 0 && L.runInView,
        'level ' + lv.id + ' fits with a tip open ' + JSON.stringify(L));
  }
  ok('all ' + LEVELS.length + ' levels fit 1366×768: zero page scroll, panel never overflows, palette whole, Run visible (also with a tip open)');

  // 2b. Big text everywhere children read, and less of it for Grades 1–3.
  const smallSeen = {};
  const noteSmall = async (where) => { const sm = await chrome.evaluate(cdp, SMALL_TEXT); if (sm.length) smallSeen[where] = sm; };
  await openLevel(cdp, base, '?level=1&autoadvance=0');
  await noteSmall('level 1 + coach');
  const coachKicker = await chrome.evaluate(cdp, "(function(){ var k = document.querySelector('.tt-coach-kicker'); return k ? getComputedStyle(k).display : 'none'; })()");
  assert.strictEqual(coachKicker, 'none', 'no "Level 1 tutorial · Step 1 of 4" line (the dots show the step)');
  await openLevel(cdp, base, '?level=9&autoadvance=0');
  await noteSmall('level 9 + New block card');
  await openLevel(cdp, base, '?level=' + LEVELS.find((l) => l.debug).id + '&fast=1&autoadvance=0');
  await chrome.click(cdp, '#m3RunBtn');
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running && ThinkaTutorial.runState().nudge', 20000);
  await noteSmall('failure tip');
  await openLevel(cdp, base, '?level=3&fast=1&autoadvance=0');
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  await chrome.sleep(700);
  await noteSmall('win card');
  await chrome.click(cdp, '#m3HintBtn');
  await chrome.sleep(250);
  await noteSmall('hint bubble');
  assert.deepStrictEqual(smallSeen, {}, 'no text under 15px');
  await openLevel(cdp, base, '?level=4&grade=2&autoadvance=0');
  const young = await chrome.evaluate(cdp, `({young: document.body.classList.contains('m3-young'),
    story: getComputedStyle(document.getElementById('m3Story')).display,
    subs: Array.prototype.filter.call(document.querySelectorAll('.tt-step-sub'), function(e){ return getComputedStyle(e).display !== 'none'; }).length,
    counter: !!document.getElementById('m3Count'), mission: ThinkaTutorial.missionState().visible})`);
  assert.deepStrictEqual(young, {young: true, story: 'none', subs: 0, counter: false, mission: true}, 'Grades 1–3 see the mission and blocks, not extra words');
  ok('big text: nothing under 15px on the level, coach, New block card, tip, win card or hint; Grades 1–3 drop the story line, sub-labels and the coach kicker');

  // 2c. Real drags keep every label visible.
  await openLevel(cdp, base, '?level=6&fast=1&autoadvance=0');
  await chrome.evaluate(cdp, "ThinkaMaze3D.setProgram([{type:'forward'},{type:'left'},{type:'jump'},{type:'repeat',count:4,body:[{type:'forward'},{type:'pickup'},{type:'right'}]}]); 1");
  await chrome.sleep(250);
  let d = await realDrag(cdp, await centre(cdp, '#m3Program > .m3-block:nth-child(1) .m3-label'),
      await centre(cdp, '#m3Program > .m3-block:nth-child(3)', 6), async () => {
        const st = await chrome.evaluate(cdp, LABELS_OK);
        await shot(cdp, 'cycle9-maze3d-drag.png');
        return st;
      });
  assert.ok(d.dragging && d.slot, 'mid-drag: the block is lifted and a drop slot shows');
  assert.deepStrictEqual(d.bad, [], 'mid-drag: every block label stays visible');
  assert.ok(d.grips.every((g) => g === 1), 'one grip per row while dragging: ' + JSON.stringify(d.grips));
  let prog = await chrome.evaluate(cdp, "ThinkaMaze3D.program().map(function(b){ return b.type; }).join(' ')");
  assert.strictEqual(prog, 'left jump forward repeat', 'the drop moved the block');
  await chrome.evaluate(cdp, "var p = document.getElementById('m3Program'); p.scrollTop = p.scrollHeight; 1");
  await chrome.sleep(150);
  d = await realDrag(cdp, await centre(cdp, '#m3Palette [data-add="forward"]'),
      await centre(cdp, '#m3Program .tb-nested > .m3-block:nth-child(2) .m3-label'), () => chrome.evaluate(cdp, LABELS_OK));
  assert.deepStrictEqual(d.bad, [], 'dragging over a Repeat: every label stays visible');
  assert.ok(d.grips.every((g) => g === 1));
  prog = await chrome.evaluate(cdp, 'ThinkaMaze3D.program().length');
  assert.strictEqual(prog, 5, 'the palette block was added');
  const after = await chrome.evaluate(cdp, LABELS_OK);
  assert.deepStrictEqual(after.bad, []);
  ok('real drags (a block over another, a palette block over a Repeat): labels stay visible, one grip per row, drops land');

  // 3. Every level is won in the browser by its stored solution.
  await seed(cdp, base, '');
  for (const lv of LEVELS) {
    await openLevel(cdp, base, '?level=' + lv.id + '&fast=1');
    await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
    await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 25000);
    const a = await chrome.evaluate(cdp, "({adv: ThinkaTutorial.autoAdvanceState(), st: ThinkaMaze3D.state(), key: localStorage.getItem('maze3d" + lv.id + "'), best: JSON.parse(localStorage.getItem('thinkaBestStars_maze3d') || '{}')})");
    assert.strictEqual(a.st.last.pass, true, 'level ' + lv.id + ' wins in the browser');
    assert.strictEqual(a.adv.stars, 3, 'level ' + lv.id + ' 3 stars at par');
    assert.strictEqual(a.adv.starLine, 'You used the fewest blocks. 3 stars!');
    assert.strictEqual(a.key, '1', 'progress saved');
    assert.strictEqual(a.best[lv.id], 3);
    assert.deepStrictEqual([a.st.view.cell.x, a.st.view.cell.y], lv.goal, 'Thinka Bot ends on the flag in the 3D view');
    if (lv.id < LEVELS.length) {
      assert.ok(a.adv.active && a.adv.buttonLabel === 'Next level →' && a.adv.nextLevel === lv.id + 1, 'auto-advance card');
    } else {
      assert.ok(a.adv.isFinal && !a.adv.active && a.adv.buttonLabel === "What's next →" && a.adv.whatsNextHref === 'games.html', 'final card');
    }
    if (lv.id === 6) {
      await chrome.sleep(900);
      await shot(cdp, 'cycle9-maze3d-win.png');
    }
  }
  // Auto-advance really moves on, and a run over par shows 2 stars with the next-star line.
  await openLevel(cdp, base, '?level=2&fast=1');
  await chrome.evaluate(cdp, "ThinkaMaze3D.setProgram([{type:'forward'},{type:'forward'},{type:'right'},{type:'forward'},{type:'forward'},{type:'left'},{type:'right'}]); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  let adv = await chrome.evaluate(cdp, 'ThinkaTutorial.autoAdvanceState()');
  assert.deepStrictEqual([adv.stars, adv.starLine], [2, 'Use 2 fewer blocks for 3 stars!'], 'one star rule: par+2 → 2 stars');
  await chrome.waitFor(cdp, 'ThinkaMaze3D.state().level === 3 && !ThinkaTutorial.autoAdvanceState().open', 8000);
  const games = await chrome.evaluate(cdp, "document.querySelector('.m3-dot.is-done') ? document.querySelectorAll('.m3-dot.is-done').length : 0");
  assert.strictEqual(games, LEVELS.length, 'every level dot shows done');
  ok('every level is won in the browser by its stored solution: 3 stars, next-star line, auto-advance, "What\'s next →" on Level ' + LEVELS.length + '; par+2 gives 2 stars');

  // 4. The debugging level starts unsolved and stops with a violet nudge.
  const bug = LEVELS.find((l) => l.debug);
  await openLevel(cdp, base, '?level=' + bug.id + '&fast=1');
  const before = await chrome.evaluate(cdp, 'ThinkaMaze3D.program()');
  assert.deepStrictEqual(before, bug.starter, 'the debugging level opens with the buggy program');
  await chrome.click(cdp, '#m3RunBtn');
  await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running && ThinkaMaze3D.state().last && ThinkaTutorial.runState().nudge', 20000);
  const nud = await chrome.evaluate(cdp, `(function(){
    var n = document.querySelector('.tt-nudge'), f = document.querySelector('#m3Program .is-failed-step');
    var bg = getComputedStyle(n).backgroundColor, bd = f ? getComputedStyle(f).outlineColor + ' ' + getComputedStyle(f).borderColor + ' ' + getComputedStyle(f).boxShadow : '';
    return {run: ThinkaTutorial.runState(), adv: ThinkaTutorial.autoAdvanceState().open, bg: bg, bd: bd, failed: !!f, pass: ThinkaMaze3D.state().last.pass};
  })()`);
  assert.strictEqual(nud.pass, false);
  assert.strictEqual(nud.adv, false, 'no win card');
  assert.ok(nud.failed && nud.run.failedStep >= 0, 'the stop block is marked');
  const red = (c) => { const m = String(c).match(/rgba?\((\d+), (\d+), (\d+)/g) || []; return m.some((x) => { const [r, g, b] = x.match(/\d+/g).map(Number); return r > 180 && g < 90 && b < 90; }); };
  assert.ok(!red(nud.bg) && !red(nud.bd), 'the nudge and the stop block are never red: ' + nud.bg + ' / ' + nud.bd);
  assert.match(nud.run.nudge.tip, /before the purple one/);
  ok('debugging level opens unsolved with its buggy program; Run stops on a violet-marked block with a gentle tip, no win card');

  // 5. Thinka Bot really leaves the ground mid-jump; screenshot it.
  await openLevel(cdp, base, '?level=4');
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); ThinkaMaze3D.view().hold('jump'); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaMaze3D.state().view.held', 15000);
  await chrome.sleep(300);
  const j = await chrome.evaluate(cdp, 'ThinkaMaze3D.state().view');
  assert.strictEqual(j.anim, 'jump');
  assert.ok(j.botY > j.groundY + 0.6, 'mid-jump Thinka Bot is high above the ground (' + j.botY + ' vs ' + j.groundY + ')');
  await shot(cdp, 'cycle9-maze3d-jump.png');
  await chrome.evaluate(cdp, 'ThinkaMaze3D.view().release(); 1');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  ok('mid-jump Thinka Bot is ' + (j.botY - j.groundY).toFixed(2) + ' above the ground, then lands and wins');

  // 6. Rendering pauses while the tab is hidden.
  const paused = await chrome.evaluate(cdp, `new Promise(function(done){
    Object.defineProperty(document, 'hidden', {configurable: true, get: function(){ return true; }});
    document.dispatchEvent(new Event('visibilitychange'));
    var a = ThinkaMaze3D.state().view.frames;
    setTimeout(function(){
      var b = ThinkaMaze3D.state().view.frames, running = ThinkaMaze3D.state().view.running;
      Object.defineProperty(document, 'hidden', {configurable: true, get: function(){ return false; }});
      document.dispatchEvent(new Event('visibilitychange'));
      setTimeout(function(){ done({a: a, b: b, running: running, after: ThinkaMaze3D.state().view.frames, back: ThinkaMaze3D.state().view.running}); }, 300);
    }, 400);
  })`);
  assert.ok(!paused.running && paused.b - paused.a <= 1, 'no frames while hidden ' + JSON.stringify(paused));
  assert.ok(paused.back && paused.after > paused.b, 'rendering resumes when visible');
  ok('rendering pauses while the tab is hidden and resumes after');

  // 7. Fallbacks: ?gl=0, then three.js blocked.
  await openLevel(cdp, base, '?level=3&gl=0&fast=1');
  let f = await chrome.evaluate(cdp, "({view: document.body.getAttribute('data-view'), note: !document.getElementById('m3FlatNote').hidden, colors: ThinkaMaze3D.view().sample()})");
  assert.ok(f.view === 'flat' && f.note && f.colors >= 5, 'simple view ' + JSON.stringify(f));
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  await cdp.send('Network.setBlockedURLs', {urls: ['*three.min.js*']});
  await openLevel(cdp, base, '?level=5&fast=1');
  f = await chrome.evaluate(cdp, "({view: document.body.getAttribute('data-view'), three: typeof window.THREE})");
  assert.deepStrictEqual(f, {view: 'flat', three: 'undefined'}, 'no three.js: simple view');
  await chrome.evaluate(cdp, "ThinkaMaze3D.loadSolution(); document.getElementById('m3RunBtn').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  await cdp.send('Network.setBlockedURLs', {urls: []});
  ok('fallback: ?gl=0 and a missing three.js both give the simple view (never blank), and levels can still be won');

  // 8. Gating on the Games page, exactly like the other games.
  await seed(cdp, base, '');
  await chrome.go(cdp, base + '/games.html?cat=logic');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub')", 10000);
  await chrome.sleep(300);
  let g = await chrome.evaluate(cdp, "({hub: document.body.getAttribute('data-hub'), shown: document.getElementById('card-maze3d').getBoundingClientRect().width > 0})");
  assert.deepStrictEqual(g, {hub: 'locked', shown: false}, 'locked until the lesson is done');
  await seed(cdp, base, "localStorage.setItem('thinkaHubPass_t1w1','1')");
  await chrome.go(cdp, base + '/games.html?cat=logic');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open'", 10000);
  g = await chrome.evaluate(cdp, "({shown: document.getElementById('card-maze3d').getBoundingClientRect().width > 0})");
  assert.ok(g.shown, 'Teacher pass opens it');
  await seed(cdp, base, "sessionStorage.setItem('thinkaTeacherDash','1');localStorage.setItem('maze3d1','1');localStorage.setItem('maze3d2','1')");
  await chrome.go(cdp, base + '/games.html?teacher=1&cat=logic');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open'", 10000);
  await chrome.sleep(400);
  g = await chrome.evaluate(cdp, `({open: document.body.getAttribute('data-hub-open'), shown: document.getElementById('card-maze3d').getBoundingClientRect().width > 0,
    label: document.getElementById('progress-label-maze3d').textContent, cta: document.getElementById('cta-maze3d').textContent,
    href: document.getElementById('card-maze3d').getAttribute('href'), sh: document.documentElement.scrollHeight})`);
  assert.deepStrictEqual([g.open, g.shown, g.label, g.cta], ['teacher', true, '2 of ' + LEVELS.length + ' levels', 'Continue']);
  assert.match(g.href, /^maze3d\.html\?lang=/);
  assert.ok(g.sh <= H, 'Logic & Puzzles still fits: ' + g.sh);
  await shot(cdp, 'cycle9-maze3d-games.png');
  await chrome.evaluate(cdp, "document.getElementById('card-maze3d').click(); 1");
  await chrome.waitFor(cdp, "/maze3d\\.html$/.test(location.pathname) && window.ThinkaMaze3D && ThinkaMaze3D.state().level === 3", 15000);
  ok('gating: locked Games page hides the card; Teacher pass and Teacher Dashboard → Open Games show it ("2 of ' + LEVELS.length + ' levels", Continue) and it opens at the next level');

  assert.deepStrictEqual(errors, [], 'no page errors');
  ok('no page errors or console errors');
}

async function main() {
  console.log('Cycle 9: Thinka Bot\'s 3D Maze');
  levelChecks();
  offlineChecks();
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
    await browserChecks(cdp, base, errors);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log('Cycle 9 3D Maze checks passed (' + passed + ').');
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
