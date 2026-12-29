#!/usr/bin/env node
/**
 * Cycle 4 checks: one star rule, the next-star line, the First-try badge and
 * the final-level "What's next →" button on the shared win card
 * (ThinkaTutorial.showWinAutoAdvance, appengine/common/thinka-tutorial.js).
 *
 * Node checks (no browser):
 *   - the one efficiency rule: 3 stars at or under the fewest-blocks target
 *     (par), 2 stars up to par + 2, 1 star above that;
 *   - the next-star line: singular / plural, the proud 3-star line, other
 *     measures (tries, pads, lines);
 *   - every win-card game passes blocks + par (no hard-coded stars) and
 *     tracks runs for First try!;
 *   - every worked level solution in the Node-loadable games earns 3 stars,
 *     so the target can always be reached.
 *
 * Browser checks at 1366x768 (static server, every request stays local):
 *   - Farm Bot: a 2-star win (after a missed run: no badge) shows "Use 2
 *     fewer blocks for 3 stars!" and one "Next level →" with the countdown;
 *     a first-run 3-star win shows the proud line and the First try! badge;
 *     running again on the same visit drops the badge; reopening the level
 *     brings it back; a 1-star win shows "Use 2 fewer blocks for 2 stars!";
 *   - the final level shows one button, "What's next →", that opens
 *     games.html and keeps ?lang=; Maze Level 10 sends the child to the gold
 *     bonus levels; Puzzle counts tries;
 *   - Sky Drone, Art Bot and Bot Arena Tutor (no par in the classic games):
 *     a worked solution with exactly the target number of blocks / lines wins
 *     every level, so their targets are fair;
 *   - zero scroll with the card open; the card, line, badge and button sit
 *     inside the screen and inside the card with nothing cut off.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle4_stars.js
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
const CALLERS = ['rhythmrunner', 'movie2', 'farmbot', 'artbot', 'botarena', 'codebreaker', 'pixelpet',
  'botfactory', 'puzzle', 'robosoccer', 'trafficboss', 'drone', 'beatlab', 'maze', 'laservault'];

let passed = 0;
function ok(msg) { passed++; console.log('ok  ' + msg); }
function read(rel) { return fs.readFileSync(path.join(REPO, rel), 'utf8'); }

// ---------------------------------------------------------------------------

function ruleChecks() {
  console.log('Node checks:');
  const T = require('../appengine/common/thinka-tutorial.js');
  const S = T.efficiencyStars;
  assert.deepStrictEqual([3, 4, 5, 6, 7, 8, 20].map((b) => S(b, 4)), [3, 3, 2, 2, 1, 1, 1], 'par 4 boundaries');
  assert.deepStrictEqual([1, 2, 3, 4].map((b) => S(b, 1)), [3, 2, 2, 1], 'par 1 boundaries');
  assert.strictEqual(S(9, null), 3, 'no target: nothing to beat');
  assert.strictEqual(T.starSlack, 2);
  ok('one star rule: 3 stars at or under par, 2 stars up to par + 2, 1 star above (par 4: 4→3, 5→2, 6→2, 7→1)');

  const L = T.nextStarLine;
  assert.strictEqual(L(4, 4), 'You used the fewest blocks. 3 stars!');
  assert.strictEqual(L(3, 4), 'You used the fewest blocks. 3 stars!');
  assert.strictEqual(L(5, 4), 'Use 1 fewer block for 3 stars!');
  assert.strictEqual(L(6, 4), 'Use 2 fewer blocks for 3 stars!');
  assert.strictEqual(L(7, 4), 'Use 1 fewer block for 2 stars!');
  assert.strictEqual(L(9, 4), 'Use 3 fewer blocks for 2 stars!');
  assert.strictEqual(L(5, 4, null, {one: 'try', many: 'tries'}), 'Use 1 fewer try for 3 stars!');
  assert.strictEqual(L(8, 4, null, {one: 'try', many: 'tries'}), 'Use 2 fewer tries for 2 stars!');
  assert.strictEqual(L(4, 4, null, {one: 'pad', many: 'pads'}), 'You used the fewest pads. 3 stars!');
  assert.strictEqual(L(3, 2, null, {one: 'line', many: 'lines'}), 'Use 1 fewer line for 3 stars!');
  ok('next-star line: "Use 1 fewer block for 3 stars!", "Use 2 fewer blocks…", "…for 2 stars!", proud 3-star line, tries / pads / lines');

  // First try: only the first run of a level visit, and only when it wins.
  T.levelVisit(3);
  assert.strictEqual(T.noteRun(true, 3), true, 'first run wins: first try');
  assert.strictEqual(T.noteRun(true, 3), false, 'a second run on the same visit is not a first try');
  T.levelVisit(3);
  assert.strictEqual(T.noteRun(false, 3), false);
  assert.strictEqual(T.noteRun(true, 3), false, 'a win after a missed run is not a first try');
  assert.strictEqual(T.noteRun(true, 4), true, 'a new level is a new visit');
  ok('first-try tracker: first run of a visit that wins; a missed run or a second run means no badge; a new level resets it');

  for (const g of CALLERS) {
    const src = read('appengine/' + g + '-phaser.js');
    const calls = src.split('showWinAutoAdvance({').slice(1).map((s) => s.slice(0, 900));
    assert.ok(calls.length >= 1, g + ': calls the shared win card');
    for (const c of calls) {
      assert.ok(/\bblocks:/.test(c) && /\bpar:/.test(c), g + ': win card gets blocks + par');
      assert.ok(!/stars:\s*3\s*,/.test(c) && !/\?\s*3\s*:\s*2/.test(c), g + ': no hard-coded stars on the card');
    }
    // Puzzle and Laser Vault (Cycle 12, live mirrors) have no Run button:
    // they pass firstTry themselves (no wrong drop / no block taken out).
    assert.ok(/noteRun\(/.test(src) || (/^(puzzle|laservault)$/.test(g) && /firstTry:/.test(src)), g + ': notes every run for First try!');
  }
  ok('all 15 win-card games pass blocks + par to the card, none hard-codes stars, all track First try! (Puzzle: no wrong drop)');

  const tut = read('appengine/common/thinka-tutorial.js');
  assert.ok(/c\.__replay\.hidden = true;/.test(tut), 'Replay never competes with the one button');
  assert.ok(/What\\'s next →/.test(tut) && /gamesHref\(\)/.test(tut), 'final card: What\'s next → to the Games page');
  ok('win card source: one button (Replay always hidden), final card says "What\'s next →" and goes to games.html');

  // Worked solutions reach 3 stars in every Node-loadable par game.
  const games = {
    farmbot: (M, lv) => { const r = M.simulateLevel(lv, lv.solution); return [r.pass, T.efficiencyStars(r.blocks, lv.par)]; },
    rhythmrunner: (M, lv) => { const r = M.simulateCourse(lv, lv.solution); return [r.pass, T.efficiencyStars(r.blocks, lv.par)]; },
    pixelpet: (M, lv) => { const r = M.simulateLevel(lv, lv.solution); return [r.pass, T.efficiencyStars(r.blocks, lv.par)]; },
    codebreaker: (M, lv) => { const r = M.simulate(lv, lv.solution); return [r.pass, T.efficiencyStars(r.used, lv.par)]; },
    trafficboss: (M, lv) => { const r = M.simulate(lv, lv.solution); return [r.pass, T.efficiencyStars(r.used, lv.par)]; },
    robosoccer: (M, lv) => { const r = M.simulateLevel(lv, lv.solution); return [r.pass, r.stars]; },
    laservault: (M, lv) => { const r = M.simulateLevel(lv, lv.solution); return [r.pass, r.stars]; },
    botfactory: (M, lv) => { const r = M.simulateLevel(lv, lv.solution); return [r.pass, r.stars]; }
  };
  let n = 0;
  for (const g of Object.keys(games)) {
    const M = require('../appengine/' + g + '-phaser.js');
    if (g === 'rhythmrunner') assert.ok(M.simulateCourse, 'rhythmrunner exports simulateCourse');
    for (const lv of M.LEVELS) {
      const res = games[g](M, lv);
      assert.deepStrictEqual(res, [true, 3], g + ' L' + lv.id + ': worked solution wins with 3 stars');
      n++;
    }
  }
  ok('every worked solution earns 3 stars (' + n + ' levels in Farm Bot, Rhythm Runner, Pixel Pet, Code Breaker, Traffic Boss, Robo-Soccer, Laser Vault, Bot Factory)');
}

// ---------------------------------------------------------------------------

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
      const full = path.join(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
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
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast'); if (t) t.style.display='none'; return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

/** The open win card: state, visible buttons, layout. */
const CARD_JS = `(function(){
  var a = ThinkaTutorial.autoAdvanceState();
  var c = document.querySelector('.tt-win');
  var vis = function(e){ if (!e || e.hidden) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  var r = c && vis(c) ? c.getBoundingClientRect() : null;
  var inCard = function(e){ if (!vis(e)) return true; var q = e.getBoundingClientRect();
    return q.left >= r.left - 0.5 && q.right <= r.right + 0.5 && q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5; };
  var tip = c && c.querySelector('.tt-win-tip');
  var badge = c && c.querySelector('.tt-win-first');
  var de = document.documentElement;
  a.card = r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null;
  a.buttons = c ? [].slice.call(c.querySelectorAll('button')).filter(vis).map(function(b){ return b.textContent; }) : [];
  a.href = c ? (c.querySelector('[data-tt-action="next"]') || {getAttribute: function(){ return null; }}).getAttribute('data-href') : null;
  a.starsOn = c ? c.querySelectorAll('.tt-win-star.is-on').length : 0;
  a.starsAll = c ? c.querySelectorAll('.tt-win-star').length : 0;
  a.tip = vis(tip) ? tip.textContent : '';
  a.tipCut = vis(tip) ? tip.scrollWidth > tip.clientWidth + 1 : false;
  a.badge = vis(badge);
  a.badgeText = badge ? badge.textContent : '';
  a.bar = !!(c && vis(c.querySelector('.tt-win-bar')));
  a.inside = r ? [].slice.call(c.querySelectorAll('.tt-win-medal, .tt-win-body, .tt-win-tip, .tt-win-first, .tt-win-actions button')).every(inCard) : false;
  a.onScreen = r ? r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight : false;
  a.sh = de.scrollHeight; a.ch = de.clientHeight; a.sw = de.scrollWidth; a.cw = de.clientWidth;
  return a;
})()`;

function assertLayout(c, tag) {
  assert.ok(c.open && c.card, tag + ': card open ' + JSON.stringify(c));
  assert.ok(c.onScreen, tag + ': card inside 1366x768 ' + c.card);
  assert.ok(c.inside, tag + ': stars, line, badge and button sit inside the card');
  assert.ok(!c.tipCut, tag + ': next-star line is not cut off');
  assert.ok(c.sh <= c.ch + 1 && c.sw <= c.cw + 1, tag + ': zero scroll with the card open (' + c.sw + 'x' + c.sh + ')');
}

const FB_READY = '!!window.ThinkaTutorial && !!window.ThinkaFarmBot && !!document.getElementById("fbRunBtn")';

async function farmRun(cdp, idx, extra, opts) {
  opts = opts || {};
  await chrome.evaluate(cdp, 'ThinkaTutorial.cancelAutoAdvance(); 1');
  if (!opts.stay) {
    await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(' + idx + ')');
    await chrome.sleep(300);
  }
  if (opts.missFirst) {
    await chrome.evaluate(cdp, "document.getElementById('fbClearBtn').click(); document.getElementById('fbRunBtn').click(); 1");
    await chrome.sleep(400);
  }
  // The worked solution, then extra blocks through the palette (as a child
  // would tap them; a hidden palette button still adds its block).
  await chrome.evaluate(cdp, `(function(){
    ThinkaFarmBot.loadSolution();
    ${JSON.stringify(extra || [])}.forEach(function(k){ document.querySelector('#fbPalette [data-add="' + k + '"]').click(); });
    document.getElementById('fbRunBtn').click();
    return 1;
  })()`);
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  await chrome.sleep(opts.settle || 700);
  return chrome.evaluate(cdp, CARD_JS);
}

const TURNS = (n) => Array.from({length: n}, (_, i) => (i % 2 ? 'right' : 'left'));

async function farmChecks(cdp, base) {
  console.log('Browser checks:');
  // 2 stars on a normal level, after a missed run (no badge), countdown on.
  await chrome.go(cdp, base + '/farmbot.html');
  await chrome.waitFor(cdp, FB_READY, 20000);
  await chrome.sleep(900);
  let c = await farmRun(cdp, 2, TURNS(2), {missFirst: true, settle: 500});
  assert.strictEqual(c.starsOn, 2, 'Farm Bot L3 +2 blocks: 2 stars ' + JSON.stringify(c));
  assert.strictEqual(c.stars, 2);
  assert.strictEqual(c.tip, 'Use 2 fewer blocks for 3 stars!');
  assert.strictEqual(c.badge, false, 'no First try! after a missed run');
  assert.deepStrictEqual(c.buttons, ['Next level →'], 'non-final card: one "Next level →" button');
  assert.ok(c.active && c.bar && !c.isFinal, 'non-final card keeps its countdown');
  assertLayout(c, 'Farm Bot 2 stars');
  await shot(cdp, 'cycle4-win-2star.png');
  ok('Farm Bot 2-star win: "Use 2 fewer blocks for 3 stars!", no badge after a missed run, one "Next level →" with the countdown, fits 1366x768');

  // 3 stars on the first run: proud line + First try!
  await chrome.go(cdp, base + '/farmbot.html?autoadvance=0');
  await chrome.waitFor(cdp, FB_READY, 20000);
  await chrome.sleep(900);
  c = await farmRun(cdp, 3, [], {settle: 1100});
  assert.strictEqual(c.starsOn, 3, 'Farm Bot L4 solution: 3 stars ' + JSON.stringify(c));
  assert.strictEqual(c.tip, 'You used the fewest blocks. 3 stars!');
  assert.ok(c.badge && /First try!/.test(c.badgeText) && c.firstTry, 'First try! badge on a first-run win');
  assert.strictEqual(c.starsAll, 3, 'the badge is not a star');
  assert.deepStrictEqual(c.buttons, ['Next level →']);
  assertLayout(c, 'Farm Bot 3 stars first try');
  await shot(cdp, 'cycle4-win-3star-firsttry.png');
  // Run again on the same visit: still 3 stars, no badge.
  c = await farmRun(cdp, 3, [], {stay: true});
  assert.ok(c.starsOn === 3 && !c.badge && !c.firstTry, 'second run on the same visit: no badge ' + JSON.stringify(c));
  // Reopen the level (a new visit): the badge can come back.
  c = await farmRun(cdp, 3, []);
  assert.ok(c.badge, 'reopening the level is a new visit: First try! again');
  ok('Farm Bot first-run win: 3 stars, proud line, First try! badge (separate from the stars); a second run drops it, reopening the level brings it back');

  // 1 star: far over the target.
  c = await farmRun(cdp, 3, TURNS(4));
  assert.strictEqual(c.starsOn, 1, 'Farm Bot L4 +4 blocks: 1 star ' + JSON.stringify(c));
  assert.strictEqual(c.tip, 'Use 2 fewer blocks for 2 stars!');
  assertLayout(c, 'Farm Bot 1 star');
  await shot(cdp, 'cycle4-win-1star.png');
  ok('Farm Bot 1-star win: "Use 2 fewer blocks for 2 stars!", fits 1366x768');

  // Final level: one "What's next →" button to the Games page, keeps ?lang=.
  await chrome.go(cdp, base + '/farmbot.html?lang=en');
  await chrome.waitFor(cdp, FB_READY, 20000);
  await chrome.sleep(900);
  c = await farmRun(cdp, 11, [], {settle: 1100});
  assert.ok(c.isFinal && !c.active && !c.bar, 'final card: no countdown ' + JSON.stringify(c));
  assert.deepStrictEqual(c.buttons, ['What\'s next →'], 'final card: the one button is "What\'s next →"');
  assert.strictEqual(c.href, 'games.html?lang=en', 'What\'s next goes to games.html and keeps ?lang=');
  assertLayout(c, 'Farm Bot final');
  await shot(cdp, 'cycle4-win-final-whatsnext.png');
  await chrome.evaluate(cdp, "document.querySelector('.tt-win [data-tt-action=\"next\"]').click(); 1");
  await chrome.waitFor(cdp, "/\\/games\\.html$/.test(location.pathname) && /lang=en/.test(location.search) && document.readyState === 'complete'", 15000);
  ok('Farm Bot final level: one "What\'s next →" button, no countdown, opens games.html?lang=en');
}

async function otherGameChecks(cdp, base) {
  // Maze Level 10: the last main level opens the gold bonus levels.
  const MAZE_READY = 'window.ThinkaMazePhaser && ThinkaMazePhaser.current && ThinkaMazePhaser.current.getState().ready && !!document.querySelector(".blocklySvg .blocklyMainBackground")';
  const L10 = '<xml><block type="maze_forever" x="40" y="40"><statement name="DO"><block type="maze_ifElse"><field name="DIR">isPathForward</field>' +
    '<statement name="DO"><block type="maze_moveForward"></block></statement><statement name="ELSE"><block type="maze_turn"><field name="DIR">turnRight</field></block></statement></block></statement></block></xml>';
  await chrome.go(cdp, base + '/maze.html?level=10');
  await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!(' + MAZE_READY + ')', 20000);
  await chrome.sleep(900);
  await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.setCode(' + JSON.stringify(L10) + ')');
  await chrome.sleep(300);
  await chrome.evaluate(cdp, "document.getElementById('mwRunBtn').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 15000);
  await chrome.sleep(600);
  let c = await chrome.evaluate(cdp, CARD_JS);
  assert.ok(c.isFinal && c.starsOn === 3 && c.tip === 'You used the fewest blocks. 3 stars!', 'Maze L10: 3 stars by blocks ' + JSON.stringify(c));
  assert.ok(c.badge, 'Maze L10: first run wins, First try!');
  assert.deepStrictEqual(c.buttons, ['Bonus levels →'], 'Maze L10: the one button opens the bonus levels');
  assertLayout(c, 'Maze L10');
  await chrome.evaluate(cdp, "document.querySelector('.tt-win [data-tt-action=\"next\"]').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaMazePhaser.current.getState().level === 11', 5000);
  ok('Maze Level 10: stars from blocks only, First try!, one "Bonus levels →" button that opens gold Level 11');

  // Puzzle: tries. Three wrong drops on round 1 = 1 star.
  await chrome.go(cdp, base + '/puzzle.html?autoadvance=0');
  await chrome.waitFor(cdp, 'window.ThinkaTutorial && window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready', 20000);
  await chrome.sleep(900);
  for (let i = 0; i < 3; i++) {
    await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.triggerWrong(); 1');
    await chrome.sleep(150);
  }
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.completeRound(); 1');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 5000);
  await chrome.sleep(500);
  c = await chrome.evaluate(cdp, CARD_JS);
  assert.ok(c.starsOn === 1 && c.tip === 'Use 1 fewer try for 2 stars!' && !c.badge, 'Puzzle 3 misses: 1 star in tries ' + JSON.stringify(c));
  assertLayout(c, 'Puzzle');
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.selectRound(4); 1');
  await chrome.sleep(500);
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.completeRound(); 1');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 5000);
  await chrome.sleep(400);
  c = await chrome.evaluate(cdp, CARD_JS);
  assert.ok(c.isFinal && c.starsOn === 3 && c.badge, 'Puzzle speed round, no misses: 3 stars + First try! ' + JSON.stringify(c));
  assert.deepStrictEqual(c.buttons, ['What\'s next →']);
  assert.strictEqual(c.href, 'games.html');
  ok('Puzzle counts tries (3 misses: 1 star, "Use 1 fewer try for 2 stars!"); last round: First try! and one "What\'s next →" to games.html');
}

// Worked solutions for the classic games that had no par: each has exactly
// the target number of blocks (or lines) and wins.
const BIRD = (() => {
  const Hd = (a) => `<block type="bird_heading"><field name="ANGLE">${a}</field></block>`;
  const NW = '<block type="bird_noWorm"></block>';
  const CMP = (xy, op, n) => `<block type="bird_compare"><field name="OP">${op}</field><value name="A"><block type="bird_position"><field name="XY">${xy}</field></block></value><value name="B"><block type="math_number"><field name="NUM">${n}</field></block></value></block>`;
  const AND = (a, b) => `<block type="bird_and"><value name="A">${a}</value><value name="B">${b}</value></block>`;
  const IFELSE = (c, a, b) => `<xml><block type="bird_ifElse" x="70" y="70" deletable="false"><value name="CONDITION">${c}</value><statement name="DO">${a}</statement><statement name="ELSE">${b}</statement></block></xml>`;
  const CIF = (pairs, els) => {
    let s = `<xml><block type="controls_if" x="70" y="70" deletable="false"><mutation elseif="${pairs.length - 1}" else="1"></mutation>`;
    pairs.forEach(([c, st], i) => { s += `<value name="IF${i}">${c}</value><statement name="DO${i}">${st}</statement>`; });
    return s + `<statement name="ELSE">${els}</statement></block></xml>`;
  };
  return {
    1: '<xml><block type="bird_heading" x="70" y="70" deletable="false"><field name="ANGLE">45</field></block></xml>',
    2: IFELSE(NW, Hd(0), Hd(90)),
    3: IFELSE(NW, Hd(300), Hd(60)),
    4: IFELSE(CMP('X', 'LT', 80), Hd(0), Hd(270)),
    5: CIF([[CMP('Y', 'GT', 20), Hd(270)]], Hd(180)),
    6: CIF([[NW, Hd(345)], [CMP('Y', 'LT', 80), Hd(90)]], Hd(180)),
    7: CIF([[CMP('Y', 'GT', 40), Hd(240)], [NW, Hd(319)]], Hd(180)),
    8: CIF([[CMP('X', 'LT', 50), Hd(40)], [NW, Hd(320)], [CMP('Y', 'LT', 50), Hd(140)]], Hd(40)),
    9: CIF([[AND(NW, CMP('X', 'GT', 35)), Hd(198)], [NW, Hd(247)], [CMP('X', 'LT', 40), Hd(70)]], Hd(307)),
    10: CIF([[AND(NW, CMP('X', 'GT', 65)), Hd(305)], [AND(CMP('Y', 'LT', 70), NW), Hd(75)], [NW, Hd(0)],
      [CMP('X', 'LT', 34), Hd(255)], [CMP('Y', 'LT', 70), Hd(125)]], Hd(180))
  };
})();

const TURTLE = (() => {
  const M = (d, back) => `<block type="turtle_move_internal"><field name="DIR">${back ? 'moveBackward' : 'moveForward'}</field><field name="VALUE">${d}</field>`;
  const T = (a, left) => `<block type="turtle_turn_internal"><field name="DIR">${left ? 'turnLeft' : 'turnRight'}</field><field name="VALUE">${a}</field>`;
  const C = (col) => `<block type="turtle_colour_internal"><field name="COLOUR">${col}</field>`;
  const P = (up) => `<block type="turtle_pen"><field name="PEN">${up ? 'penUp' : 'penDown'}</field>`;
  const R = (n, body) => `<block type="turtle_repeat_internal"><field name="TIMES">${n}</field><statement name="DO">${body}</statement>`;
  const chain = (items) => items.length ? items[0] + (items.length > 1 ? '<next>' + chain(items.slice(1)) + '</next>' : '') + '</block>' : '';
  const prog = (items) => '<xml>' + chain(items).replace('<block ', '<block x="40" y="40" ') + '</xml>';
  const star = (len) => R(5, chain([M(len), T(144)]));
  const three = [C('#ffff00'), R(3, chain([star(50), P(true), M(150), T(120), P(false)])), P(true), T(90, true), M(100), P(false), C('#ffffff')];
  const moon = R(360, chain([M(50), M(50, true), T(1)]));
  return {
    1: prog([R(4, chain([M(100), T(90)]))]),
    2: prog([R(5, chain([M(100), T(72)]))]),
    3: prog([C('#ffff00'), star(100)]),
    4: prog([C('#ffff00'), star(50), P(true), M(150), P(false), M(20)]),
    5: prog([C('#ffff00'), R(4, chain([star(50), P(true), M(150), T(90), P(false)]))]),
    6: prog(three.concat([M(50)])),
    7: prog(three.concat([R(4, chain([M(50), M(50, true), T(45)]))])),
    8: prog(three.concat([moon])),
    9: prog(three.concat([moon, T(120), M(20), C('#000000'), moon]))
  };
})();

const POND = (() => {
  const num = (n, angle) => `<shadow type="pond_math_number"><mutation angle_field="${angle ? 'true' : 'false'}"></mutation><field name="NUM">${n}</field></shadow>`;
  const scan = (d) => `<block type="pond_scan"><value name="DEGREE">${num(d, true)}</value></block>`;
  const cannon = (d, range) => `<block type="pond_cannon"><value name="DEGREE">${num(d, true)}</value><value name="RANGE">${range}</value>`;
  const forever = (body) => `<xml><block type="controls_whileUntil" x="40" y="40"><field name="MODE">WHILE</field><value name="BOOL"><block type="logic_boolean"><field name="BOOL">TRUE</field></block></value><statement name="DO">${body}</statement></block></xml>`;
  return {
    2: 'cannon(180, 50);',
    3: forever(cannon(45, num(60)) + '</block>'),
    4: 'while (true) {\n  cannon(270, 60);\n}',
    5: forever(cannon(180, scan(180)) + '</block>'),
    6: 'while (true) {\n  cannon(0, scan(0));\n}',
    7: `<xml><block type="pond_swim" x="40" y="40"><value name="DEGREE">${num(315, true)}</value></block></xml>`,
    8: 'swim(270);',
    9: forever('<block type="controls_if"><mutation else="1"></mutation><value name="IF0"><block type="logic_compare"><field name="OP">LT</field>' +
      '<value name="A"><block type="pond_getX"></block></value><value name="B"><block type="pond_math_number"><mutation angle_field="false"></mutation><field name="NUM">50</field></block></value></block></value>' +
      `<statement name="DO0"><block type="pond_swim"><value name="DEGREE">${num(0, true)}</value></block></statement><statement name="ELSE"><block type="pond_stop"></block></statement><next>` +
      cannon(0, scan(0)) + '</block></next></block>'),
    10: 'while (true) {\n  if (scan(45) > 40) swim(45); else stop();\n  cannon(45, scan(45));\n}'
  };
})();

async function parChecks(cdp, base) {
  const setCode = (code) => '(window.ThinkaBlocklyBridge ? ThinkaBlocklyBridge.setCode(' + JSON.stringify(code) + ') : ace.edit("editor").setValue(' + JSON.stringify(code) + ', -1)), 1';
  const runs = [
    {name: 'Sky Drone', page: 'bird.html', sol: BIRD, ready: 'window.ThinkaDronePhaser && ThinkaDronePhaser.current && ThinkaDronePhaser.current.getState().ready',
      check: 'ThinkaDronePhaser.current.simulate()', win: (r) => r.outcome === 'win', used: (r) => r.blocks},
    {name: 'Art Bot', page: 'turtle.html', sol: TURTLE, ready: 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready',
      check: 'ThinkaArtBotPhaser.current.check()', win: (r) => r.pass, used: (r) => r.blocks},
    {name: 'Bot Arena Tutor', page: 'pond-tutor.html', sol: POND, ready: 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready && !!window.Interpreter',
      check: 'ThinkaBotArenaPhaser.current.simulateDrill()', win: (r) => r.outcome === 'win', used: (r) => r.used}
  ];
  for (const g of runs) {
    const levels = Object.keys(g.sol);
    for (const lv of levels) {
      await chrome.go(cdp, base + '/' + g.page + '?level=' + lv);
      await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!(' + g.ready + ')', 20000);
      await chrome.sleep(500);
      await chrome.evaluate(cdp, setCode(g.sol[lv]));
      await chrome.sleep(200);
      const r = await chrome.evaluate(cdp, g.check);
      assert.ok(r && g.win(r), g.name + ' L' + lv + ': worked solution wins ' + JSON.stringify(r));
      assert.strictEqual(g.used(r), r.par, g.name + ' L' + lv + ': worked solution uses exactly the target (' + JSON.stringify(r) + ')');
    }
    ok(g.name + ': a worked solution with exactly the fewest-blocks target wins every level (' + levels.join(', ') + ')');
  }
}

async function main() {
  console.log('Cycle 4: one star rule, next-star line, First try!, What\'s next');
  ruleChecks();
  const {server, base} = await startStaticServer();
  const proc = await chrome.launchChrome(W, H);
  const cdp = proc.cdp;
  const offsite = [];
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request.url;
      if (!/^(data:|blob:|about:)/.test(url) && url.indexOf(base + '/') !== 0) offsite.push(url);
    }
  });
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await chrome.setViewport(cdp, W, H);
    await farmChecks(cdp, base);
    await otherGameChecks(cdp, base);
    await parChecks(cdp, base);
    assert.deepStrictEqual(offsite, [], 'every request stays on the local server (offline)');
    ok('offline: every browser request stayed on the local server');
    console.log('PASS: cycle 4 stars (' + passed + ' checks)');
  } finally {
    await proc.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
