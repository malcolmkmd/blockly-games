#!/usr/bin/env node
/**
 * Cycle 6 checks: a one-line mission with an icon on every level (backlog #5)
 * and the round "?" button that shows the level's intro again (backlog #7).
 *
 * Node checks (no browser):
 *   - the shared helpers in common/thinka-tutorial.js (missionLine,
 *     missionState, missionWords, helpButton, openHelp, closeHelp,
 *     helpState) and their CSS: the mission text is 16px+ and bold with the
 *     icon in a soft circle; the "?" card text is 14px+; nothing is red;
 *     the help code never touches stars or the First-try badge;
 *   - every level of the 15 shared-win-card games has a mission
 *     [icon, text]: verb first, plain words, Grade R-3 levels 6 words or
 *     fewer, Grade 4-9 levels 10 or fewer, an offline emoji icon (no URL);
 *   - every game calls ThinkaTutorial.missionLine and helpButton; Traffic
 *     Boss no longer paints a second "Goal: …" line on its canvas; Art Bot
 *     no longer has its own "🎯 Mission:" line.
 *
 * Browser checks at 1366x768 (static server, every request stays local),
 * EVERY level of the 15 games:
 *   - the mission line shows the level's mission, is the first thing in its
 *     panel, sits inside the screen, 16px+ bold, nothing cut off; the
 *     longer level text (when there is one) is smaller;
 *   - the "?" button shows (aria-label "Show me how again") next to Hint;
 *   - "?" opens Thinka Bot's card: the Level 1 tutorial steps, the level's
 *     New block! / New rule! card, or the game's How to play card; it has
 *     ONE "Got it" button, sits inside the screen, 14px+ text, no red;
 *     Got it closes it;
 *   - zero page scroll at 1366x768 with the mission line and the card open.
 * Then: "?" never changes stars or First try (Farm Bot Level 1), Escape and
 * Run close the card, a new level closes it, and the button hides in Free
 * Studio / Maze Maker.
 *
 * Screenshots: cycle6-mission-farmbot.png, cycle6-mission-farmbot-l12.png,
 * cycle6-mission-maze-l12.png, cycle6-mission-beatlab-gr1.png,
 * cycle6-mission-artbot.png, cycle6-help-newblock-farmbot.png,
 * cycle6-help-tutorial-botfactory.png, cycle6-help-howto-<first game with one>.png,
 * cycle6-help-newrule-maze.png.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle6_mission_help.js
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
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain'
};
const GAMES15 = ['farmbot', 'codebreaker', 'trafficboss', 'pixelpet', 'rhythmrunner', 'botfactory', 'robosoccer',
  'laservault', 'beatlab', 'movie2', 'maze', 'drone', 'artbot', 'botarena', 'puzzle'];

// Mission lines start with a doing word.
const VERBS = ('Add Aim Answer Bounce Build Celebrate Charge Check Clap Clear Climb Code Dash Design Dip Dodge Double Draw ' +
  'Duck Feed Find Finish Fix Fly Follow Give Go Grab Guide Harvest Jump Keep Kick Land Launch Let Light Listen Make ' +
  'Match Move Open Paint Pick Plant Play Power Press Put Repeat Rescue Run Scan Score Send Share Shift Slow Snap Sort ' +
  'Sparkle Speed Spell Steer Step Super Swap Swim Tap Tell Tend Time Turn Type Unlock Use Walk Warp Water Weave Win ' +
  'Zigzag Scroll').split(' ');

let passed = 0;
function ok(msg) { passed++; console.log('ok  ' + msg); }
function read(rel) { return fs.readFileSync(path.join(REPO, rel), 'utf8'); }
function json(x) { return JSON.parse(JSON.stringify(x)); }
function words(s) { return String(s).trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length; }

/** A `var NAME = …;` literal from a browser-only game file, evaluated on its own. */
function literal(rel, name, close) {
  const src = read(rel);
  const start = src.indexOf('var ' + name + ' = ');
  assert.ok(start >= 0, rel + ' has ' + name);
  const end = src.indexOf(close, start);
  const code = src.slice(start, end + close.length);
  const box = {};
  vm.runInNewContext(code + '\n__out = ' + name + ';', box);
  return json(box.__out);
}

/** Every level of the 15 games as {game, n, young, mission: [icon, text]}. */
function allMissions() {
  const out = [];
  const req = (g) => require('../appengine/' + g + '-phaser.js');
  const youngGrades = (lv) => /^(Gr )?[R1-3]\b|^[1-3]–/.test(String(lv.grades || ''));
  const byLevels = {
    farmbot: (lv, i) => i < 4, pixelpet: (lv, i) => i < 3, rhythmrunner: (lv, i) => i < 3,
    codebreaker: () => false, trafficboss: () => false,
    botfactory: youngGrades, robosoccer: youngGrades, laservault: youngGrades, beatlab: youngGrades
  };
  for (const g of Object.keys(byLevels)) {
    req(g).LEVELS.forEach((lv, i) => out.push({game: g, n: i + 1, young: byLevels[g](lv, i), mission: json(lv.mission || null)}));
  }
  const M = req('movie2').MISSIONS;
  ['A', 'B', 'C'].forEach((t) => M[t].forEach((m, i) => out.push({game: 'movie2', n: t + (i + 1), tier: t, idx: i,
    young: t === 'A', mission: json(m.mission || null)})));
  const maze = literal('appengine/maze-phaser.js', 'LEVEL_MISSIONS', '\n  };');
  for (let n = 1; n <= 15; n++) out.push({game: 'maze', n, young: n <= 5, mission: maze[n] || null});
  literal('appengine/drone-phaser.js', 'LEVELS', '\n  ];').forEach((lv) => out.push({game: 'drone', n: lv.level, young: false, mission: lv.mission || null}));
  const art = literal('appengine/artbot-phaser.js', 'ART_MISSIONS', '\n  };');
  for (let n = 1; n <= 10; n++) out.push({game: 'artbot', n, young: false, mission: art[n] || null});
  const arena = literal('appengine/botarena-phaser.js', 'ARENA_MISSIONS', '\n    };');
  for (let n = 1; n <= 10; n++) out.push({game: 'botarena', n, young: false, mission: arena[n] || null});
  literal('appengine/puzzle-phaser.js', 'ROUNDS', '\n  ];').forEach((r, i) => out.push({game: 'puzzle', n: i + 1, young: true, mission: r.mission || null}));
  return out;
}

function cssBlock(css, startMark) {
  const at = css.indexOf(startMark);
  assert.ok(at >= 0, 'CSS has ' + startMark);
  return css.slice(at);
}

function helperChecks() {
  console.log('Node checks:');
  const T = require('../appengine/common/thinka-tutorial.js');
  for (const fn of ['missionLine', 'missionState', 'missionWords', 'helpButton', 'openHelp', 'closeHelp', 'helpState']) {
    assert.strictEqual(typeof T[fn], 'function', 'ThinkaTutorial.' + fn);
  }
  assert.strictEqual(T.missionWords('Plant all 4 seeds'), 4);
  assert.strictEqual(T.missionWords('Warp, grab the key, open the vault'), 7);
  assert.strictEqual(T.missionWords(''), 0);
  assert.strictEqual(T.howToSteps.length, 3, 'How to play: 3 steps');
  const tut = read('appengine/common/thinka-tutorial.js');
  const code = tut.slice(tut.indexOf('---------- One-line mission (Cycle 6)'), tut.indexOf('Blockly helpers (read through'));
  assert.ok(code.length > 2000, 'Cycle 6 helper code found');
  assert.ok(!/tries\.|saveBestStars|efficiencyStars|firstTry|noteRun\(/.test(code), 'help code never touches stars or First try');
  assert.ok(/'Got it'/.test(code) && !/'Another hint'/.test(code), 'the card has one "Got it" button');
  assert.ok(/'Show me how again'/.test(code), '"?" is labelled "Show me how again"');
  assert.ok(/kind: 'tutorial'/.test(code) && /kind: 'new-block'/.test(code) && /kind: 'how'/.test(code),
      'the card replays the tutorial, the New block! card, or How to play');
  assert.ok(/function noteRun\(pass, key\) \{[\s\S]{0,260}closeHelp\(\);/.test(tut), 'Run closes the card');
  assert.ok(/function levelVisit\(key\) \{[\s\S]{0,300}closeHelp\(\);/.test(tut), 'a new level closes the card');
  // Cycle 11: direct mode (the bubble on the game screen) drops it as well.
  assert.ok(/if \(!g \|\| (this\.stageBar \|\| )?missionShown\(\)\) \{ this\.goalEl\.hidden = true;/.test(tut),
      'the Level 1 coach drops its own "Goal:" line while the mission line shows');

  const css = read('appengine/common/thinka-tutorial.css');
  const block = cssBlock(css, 'One-line mission (Cycle 6)').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/#f00\b|#ff0000|\bred\b|#e53|#d00|crimson|tomato/i.test(block), 'no red in the Cycle 6 CSS');
  block.replace(/([^{}]+)\{([^}]*)\}/g, (all, sel, body) => {
    const m = body.match(/font-size:\s*([\d.]+)px/);
    if (m) assert.ok(Number(m[1]) >= 14, sel.trim() + ' is ' + m[1] + 'px');
    if (/^\s*\.tt-mission(-text)?\s*$/.test(sel) && m) assert.ok(Number(m[1]) >= 16, sel.trim() + ' mission text 16px+');
    return all;
  });
  assert.ok(/\.tt-mission-text \{[^}]*font-weight: 900/.test(block), 'mission text is bold');
  assert.ok(/\.tt-mission-ico \{[^}]*border-radius: 50%/.test(block), 'icon sits in a soft circle');
  assert.ok(/\.tt-qbtn \{[^}]*border-radius: 50%/.test(block), '"?" is round');
  ok('shared helpers: missionLine / missionState / helpButton / openHelp / closeHelp / helpState; one Got it; ' +
      'Run and new levels close the card; never touches stars; mission 16px+ bold, icon in a circle, CSS 14px+, no red');
}

function missionDataChecks() {
  const all = allMissions();
  const perGame = {};
  for (const L of all) {
    const tag = L.game + ' L' + L.n;
    perGame[L.game] = (perGame[L.game] || 0) + 1;
    assert.ok(Array.isArray(L.mission) && L.mission.length === 2, tag + ': mission is [icon, text] ' + JSON.stringify(L.mission));
    const [icon, text] = L.mission;
    assert.ok(icon && icon.length <= 8 && !/[a-z]{2,}|\/|\./i.test(icon), tag + ': icon is one offline emoji: ' + icon);
    assert.ok(/\p{Extended_Pictographic}|[←-⇿☀-➿]/u.test(icon), tag + ': icon is an emoji: ' + icon);
    const max = L.young ? 6 : 10;
    assert.ok(words(text) >= 2 && words(text) <= max, tag + ': ' + words(text) + ' words (max ' + max + '): ' + text);
    const first = text.split(/[\s,:]/)[0];
    assert.ok(VERBS.indexOf(first) >= 0, tag + ': starts with a doing word: ' + text);
    assert.ok(!/wrong|facilitator|https?:|www\./i.test(text), tag + ': plain, kind words: ' + text);
    assert.ok(!/[.!]$/.test(text), tag + ': a short line, not a sentence: ' + text);
  }
  for (const g of GAMES15) assert.ok(perGame[g] > 0, g + ' has missions');
  const young = all.filter((L) => L.young).length;
  ok('all 15 games: ' + all.length + ' levels each have one mission [icon, text], verb first; ' + young +
      ' Grade R-3 levels ≤ 6 words, the rest ≤ 10 (' + GAMES15.map((g) => g + ' ' + perGame[g]).join(', ') + ')');

  for (const g of GAMES15) {
    const src = read('appengine/' + g + '-phaser.js');
    assert.ok(/ThinkaTutorial\.missionLine\(/.test(src), g + ' calls missionLine');
    assert.ok(/ThinkaTutorial\.helpButton\(\{near: '#/.test(src), g + ' adds the "?" button next to Hint');
  }
  const tb = read('appengine/trafficboss-phaser.js');
  assert.ok(!/hudTexts\.aim|\baim: '/.test(tb), 'Traffic Boss: no second "Goal:" line on the canvas');
  const art = read('appengine/artbot-phaser.js');
  assert.ok(!/🎯 Mission: /.test(art), 'Art Bot: its old "🎯 Mission:" line is now the shared mission line');
  ok('every game calls ThinkaTutorial.missionLine and helpButton; Traffic Boss and Art Bot goal lines unified into the shared style');
  return all;
}

// ---------------------------------------------------------------------------

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
      const full = path.join(ROOT, decodeURIComponent(rel));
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

// Shared page helpers: visibility, red, small text.
const PAGE_LIB = `
  var vis = function(e){ if (!e || e.hidden) return false; var r = e.getBoundingClientRect(); var cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  var isRed = function(v) {
    var m = /rgba?\\((\\d+), (\\d+), (\\d+)(, ([\\d.]+))?\\)/.exec(v || '');
    if (!m || (m[5] != null && Number(m[5]) === 0)) return false;
    return +m[1] > 180 && +m[2] < 110 && +m[3] < 110;
  };
  var audit = function(root) {
    var small = [], red = [];
    [root].concat([].slice.call(root.querySelectorAll('*'))).forEach(function(e) {
      if (!vis(e) || (e.closest('svg') && e.tagName.toLowerCase() !== 'svg')) return;
      var cs = getComputedStyle(e);
      var own = [].slice.call(e.childNodes).some(function(n){ return n.nodeType === 3 && n.textContent.trim(); });
      if (own && parseFloat(cs.fontSize) < 14) small.push((e.className || e.tagName) + ' ' + cs.fontSize);
      ['color', 'backgroundColor', 'borderTopColor'].forEach(function(k){ if (isRed(cs[k])) red.push((e.className || e.tagName) + ' ' + k + ' ' + cs[k]); });
    });
    return {small: small, red: red};
  };
  var onScreen = function(r) { return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5; };
  var scroll = function() { var de = document.documentElement; return {sh: de.scrollHeight, ch: de.clientHeight, sw: de.scrollWidth, cw: de.clientWidth}; };
  // A panel around e (4 levels up) that clips or scrolls its own content.
  var clipped = function(e) {
    var out = [];
    for (var p = e && e.parentElement, i = 0; p && p !== document.body && i < 4; p = p.parentElement, i++) {
      var cs = getComputedStyle(p);
      if (/hidden|auto|scroll|clip/.test(cs.overflowY + cs.overflowX) && (p.scrollHeight > p.clientHeight + 2 || p.scrollWidth > p.clientWidth + 2)) {
        out.push((p.id || p.className || p.tagName) + ' ' + p.scrollWidth + 'x' + p.scrollHeight + ' in ' + p.clientWidth + 'x' + p.clientHeight);
      }
    }
    return out;
  };
`;

/** The mission line, its panel, the "?" button and the page scroll. */
const MISSION_JS = `(function(){ ${PAGE_LIB}
  var lines = [].slice.call(document.querySelectorAll('.tt-mission')).filter(vis);
  var out = {count: lines.length, state: ThinkaTutorial.missionState(), scroll: scroll()};
  // Cycle 11 (direct mode): while the coach bubble or a "New block!" card
  // is on the game screen, the goal line steps aside (one thing to read).
  var bar = document.querySelector('.tt-stagebar.has-coach, .tt-stagebar.has-mech');
  if (bar && !lines.length) {
    var all = document.querySelectorAll('.tt-mission');
    out.stepAside = {bubble: !!bar.querySelector('.tt-coach:not([hidden]), .tt-mech:not([hidden])'),
      count: all.length, inBar: !!(all[0] && all[0].parentNode.classList.contains('tt-stagebar')),
      text: all[0] ? all[0].querySelector('.tt-mission-text').textContent : '',
      icon: all[0] ? all[0].querySelector('.tt-mission-ico').textContent : ''};
  }
  var line = lines[0];
  if (line) {
    var t = line.querySelector('.tt-mission-text'), ic = line.querySelector('.tt-mission-ico');
    var r = line.getBoundingClientRect();
    out.rect = [r.left, r.top, r.right, r.bottom].map(Math.round);
    out.onScreen = onScreen(r);
    out.first = line.parentNode.firstElementChild === line;
    out.size = parseFloat(getComputedStyle(t).fontSize);
    out.weight = Number(getComputedStyle(t).fontWeight);
    out.cut = t.scrollWidth > t.clientWidth + 1 || line.scrollHeight > line.clientHeight + 2;
    var icr = ic.getBoundingClientRect();
    out.circle = getComputedStyle(ic).borderTopLeftRadius === '50%' || parseFloat(getComputedStyle(ic).borderTopLeftRadius) >= icr.width / 2 - 1;
    out.icon = ic.textContent;
    // Covered by something else (a card or the canvas)?
    var cx = r.left + Math.min(r.width / 2, 60), cy = r.top + r.height / 2;
    var hit = document.elementFromPoint(cx, cy);
    out.covered = !!(hit && !line.contains(hit) && !(document.querySelector('.tt-help') && document.querySelector('.tt-help').contains(hit)));
    var a = audit(line); out.small = a.small; out.red = a.red;
    out.clipped = clipped(line);
    var desc = document.querySelector('.tt-mission-desc');
    out.descSize = desc && vis(desc) ? parseFloat(getComputedStyle(desc).fontSize) : null;
  }
  var q = [].slice.call(document.querySelectorAll('.tt-qbtn')).filter(vis);
  out.q = q.length;
  if (q[0]) {
    var qr = q[0].getBoundingClientRect();
    out.qLabel = q[0].getAttribute('aria-label');
    out.qText = q[0].textContent;
    out.qOnScreen = onScreen(qr);
    out.qSize = [Math.round(qr.width), Math.round(qr.height)];
    var hintNear = q[0].previousElementSibling || q[0].nextElementSibling;
    out.qNearHint = [q[0].previousElementSibling, q[0].nextElementSibling].some(function(s){ return s && /hint/i.test(s.textContent || '') && /Hint|Help/.test(s.id || ''); });
    var qa = audit(q[0]); out.qRed = qa.red;
    out.qClipped = clipped(q[0]);
  }
  out.expect = ThinkaTutorial.state().active ? 'tutorial' : (ThinkaTutorial.mechanicState().title ? 'new-block' : 'how');
  return out;
})()`;

const HELP_JS = `(function(){ ${PAGE_LIB}
  var s = ThinkaTutorial.helpState();
  var c = document.querySelector('.tt-help');
  s.visible = vis(c);
  if (s.visible) {
    var r = c.getBoundingClientRect();
    s.rect = [r.left, r.top, r.right, r.bottom].map(Math.round);
    s.onScreen = onScreen(r);
    var a = audit(c); s.small = a.small; s.red = a.red;
    s.bot = !!c.querySelector('.tt-help-bot svg.tb');
    s.cut = [].slice.call(c.querySelectorAll('.tt-help-title, .tt-help-step-text, .tt-help-tip, button')).filter(vis)
        .some(function(e){ return e.scrollWidth > e.clientWidth + 1; });
    s.gotRect = (function(){ var g = c.querySelector('.tt-help-got').getBoundingClientRect(); return [g.left + g.width / 2, g.top + g.height / 2]; })();
  }
  s.scroll = scroll();
  return s;
})()`;

function assertMission(m, tag, want) {
  if (m.stepAside) {
    const a = m.stepAside;
    assert.ok(a.bubble && a.count === 1 && a.inBar, tag + ': the goal line waits on the game screen behind the bubble/card ' + JSON.stringify(a));
    assert.strictEqual(a.text, want[1], tag + ': the waiting goal line is the level\'s mission');
    assert.strictEqual(a.icon, want[0], tag + ': with the mission icon');
    assert.strictEqual(m.q, 1, tag + ': one "?" button');
    assert.ok(m.qOnScreen && m.qNearHint, tag + ': "?" on screen, right next to Hint');
    assert.ok(m.scroll.sh <= m.scroll.ch + 1 && m.scroll.sw <= m.scroll.cw + 1, tag + ': zero scroll');
    return;
  }
  assert.strictEqual(m.count, 1, tag + ': one mission line ' + JSON.stringify(m));
  assert.strictEqual(m.state.text, want[1], tag + ': shows the level\'s mission');
  assert.strictEqual(m.icon, want[0], tag + ': shows the mission icon');
  assert.ok(m.onScreen && !m.covered, tag + ': mission inside the screen and not covered ' + JSON.stringify(m.rect));
  assert.ok(m.first, tag + ': mission is the first thing in its panel');
  assert.ok(m.size >= 16 && m.weight >= 700, tag + ': mission 16px+ bold (' + m.size + 'px ' + m.weight + ')');
  assert.ok(m.circle, tag + ': icon in a soft circle');
  assert.ok(!m.cut, tag + ': mission not cut off');
  assert.deepStrictEqual(m.small, [], tag + ': mission text 14px+');
  assert.deepStrictEqual(m.red, [], tag + ': nothing red in the mission line');
  assert.deepStrictEqual(m.clipped, [], tag + ': the mission\'s panel fits without clipping or scrolling');
  assert.deepStrictEqual(m.qClipped, [], tag + ': the "?" button\'s row fits without clipping');
  if (m.descSize != null) assert.ok(m.descSize < m.size, tag + ': the longer level text is smaller (' + m.descSize + 'px)');
  assert.strictEqual(m.q, 1, tag + ': one "?" button');
  assert.strictEqual(m.qLabel, 'Show me how again', tag + ': "?" aria-label');
  assert.strictEqual(m.qText, '?', tag + ': "?" text');
  assert.ok(m.qOnScreen && m.qNearHint, tag + ': "?" on screen, right next to Hint');
  assert.deepStrictEqual(m.qRed, [], tag + ': "?" not red');
  const s = m.scroll;
  assert.ok(s.sh <= s.ch + 1 && s.sw <= s.cw + 1, tag + ': zero scroll (' + s.sw + 'x' + s.sh + ')');
}

function assertHelp(h, tag, expect) {
  assert.ok(h.open && h.visible, tag + ': "?" opens the card ' + JSON.stringify(h));
  assert.strictEqual(h.kind, expect, tag + ': card kind');
  assert.deepStrictEqual(h.buttons, ['Got it'], tag + ': one "Got it" button');
  assert.ok(h.bot, tag + ': Thinka Bot on the card');
  assert.ok(h.title.trim().length > 0, tag + ': the card has a title');
  if (expect !== 'new-block') assert.ok(h.steps.length >= 2, tag + ': the card lists the steps');
  assert.ok(h.onScreen, tag + ': card inside 1366x768 ' + h.rect);
  assert.deepStrictEqual(h.small, [], tag + ': card text 14px+');
  assert.deepStrictEqual(h.red, [], tag + ': nothing red on the card');
  assert.ok(!h.cut, tag + ': nothing cut off on the card');
  const s = h.scroll;
  assert.ok(s.sh <= s.ch + 1 && s.sw <= s.cw + 1, tag + ': zero scroll with the card open');
}

const READY = {
  maze: 'window.ThinkaMazePhaser && ThinkaMazePhaser.current && ThinkaMazePhaser.current.getState().ready',
  drone: 'window.ThinkaDronePhaser && ThinkaDronePhaser.current && ThinkaDronePhaser.current.getState().ready',
  artbot: 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready',
  botarena: 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready',
  puzzle: 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready'
};
const LIST = {
  farmbot: 'ThinkaFarmBot', codebreaker: 'ThinkaCodeBreaker', trafficboss: 'ThinkaTrafficBoss', pixelpet: 'ThinkaPixelPet',
  rhythmrunner: 'ThinkaRhythmRunner', robosoccer: 'ThinkaRoboSoccer', laservault: 'ThinkaLaserVault', beatlab: 'ThinkaBeatLab'
};

/** How to open one level: {page, ready, go} (page reloads only when it changes). */
function levelPlan(L) {
  const g = L.game;
  if (LIST[g]) return {page: g + '.html', ready: '!!window.' + LIST[g], go: LIST[g] + '.selectLevel(' + (L.n - 1) + ')'};
  if (g === 'botfactory') {
    return {page: 'botfactory.html', ready: '!!window.ThinkaBotFactory && document.querySelectorAll("#bfLevelDots button").length > 11',
      go: 'document.querySelectorAll("#bfLevelDots button")[' + (L.n - 1) + '].click()'};
  }
  if (g === 'movie2') {
    return {page: 'movie2.html', ready: '!!window.ThinkaMovie2 && document.querySelectorAll("#m2MissionDots button").length > 2',
      go: 'ThinkaMovie2.setTier(' + JSON.stringify(L.tier) + '); ThinkaMovie2.selectMission(' + L.idx + ')'};
  }
  if (g === 'maze') return {page: 'maze.html?level=1', ready: READY.maze, go: 'document.querySelector(\'[data-mw-level="' + L.n + '"]\').click()'};
  if (g === 'drone') return {page: 'bird.html?level=' + L.n, ready: READY.drone};
  if (g === 'artbot') return {page: 'turtle.html?level=' + L.n, ready: READY.artbot};
  if (g === 'botarena') return {page: 'pond-tutor.html?level=' + L.n, ready: READY.botarena};
  if (g === 'puzzle') return {page: 'puzzle.html', ready: READY.puzzle, go: 'ThinkaPuzzlePhaser.current.selectRound(' + (L.n - 1) + ')'};
  throw new Error('no plan for ' + g);
}

const SHOT_AT = {
  'farmbot 3': ['cycle6-mission-farmbot.png', 'cycle6-help-newblock-farmbot.png'],
  'farmbot 12': ['cycle6-mission-farmbot-l12.png'],
  'maze 12': ['cycle6-mission-maze-l12.png', 'cycle6-help-newrule-maze.png'],
  'beatlab 2': ['cycle6-mission-beatlab-gr1.png'],
  'artbot 3': ['cycle6-mission-artbot.png'],
  'botfactory 1': [null, 'cycle6-help-tutorial-botfactory.png']
};

async function tap(cdp, js) { await chrome.evaluate(cdp, js); await chrome.sleep(300); }

async function browserChecks(base, all) {
  const browser = await chrome.launchChrome(W, H);
  const cdp = browser.cdp;
  const errors = [];
  const requests = [];
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails || {};
      errors.push((d.exception && d.exception.description) || d.text);
    }
  });
  try {
    console.log('Browser checks at ' + W + 'x' + H + ', every level:');
    let page = null;
    const kinds = {tutorial: 0, 'new-block': 0, how: 0};
    const perGame = {};
    for (const L of all) {
      const plan = levelPlan(L);
      const tag = L.game + ' L' + L.n;
      if (plan.page !== page) {
        await chrome.go(cdp, base + '/' + plan.page + (plan.page.indexOf('?') >= 0 ? '&' : '?') + 'autoadvance=0');
        await chrome.waitFor(cdp, plan.ready + ' && !!window.ThinkaTutorial && !!document.querySelector(".tt-qbtn")', 25000);
        await chrome.sleep(700);
        page = plan.page;
      }
      if (plan.go) { await chrome.evaluate(cdp, plan.go); await chrome.sleep(650); }
      const m = await chrome.evaluate(cdp, MISSION_JS);
      assertMission(m, tag, L.mission);
      const shots = SHOT_AT[L.game + ' ' + L.n] || [];
      if (shots[0]) await shot(cdp, shots[0]);
      // "?" opens the level's intro card; Got it closes it.
      const runsBefore = await chrome.evaluate(cdp, 'ThinkaTutorial.tryState().runs');
      await tap(cdp, 'document.querySelector(".tt-qbtn").click()');
      const h = await chrome.evaluate(cdp, HELP_JS);
      assertHelp(h, tag, m.expect);
      kinds[h.kind]++;
      if (shots[1]) await shot(cdp, shots[1]);
      if (h.kind === 'how' && !kinds.shotHow) { kinds.shotHow = tag; await shot(cdp, 'cycle6-help-howto-' + L.game + '.png'); }
      await tap(cdp, 'document.querySelector(".tt-help-got").click()');
      const after = await chrome.evaluate(cdp, HELP_JS);
      assert.ok(!after.open && !after.visible, tag + ': Got it closes the card');
      assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaTutorial.tryState().runs'), runsBefore, tag + ': "?" is not a run');
      perGame[L.game] = (perGame[L.game] || 0) + 1;
    }
    for (const g of GAMES15) {
      ok(g + ': ' + perGame[g] + ' levels: mission line first in the panel, 16px+ bold, icon in a circle, smaller level text, ' +
          '"?" next to Hint opens one-"Got it" card; 14px+, no red, zero scroll');
    }
    ok('"?" cards: ' + kinds.tutorial + ' Level 1 tutorials, ' + kinds['new-block'] + ' New block!/New rule! cards, ' +
        kinds.how + ' How to play cards');

    // "?" never changes stars or First try; Escape, Run and a new level close it.
    await chrome.go(cdp, base + '/farmbot.html?autoadvance=0');
    await chrome.waitFor(cdp, '!!window.ThinkaFarmBot && !!document.querySelector(".tt-qbtn")', 20000);
    await chrome.sleep(600);
    await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(0)');
    await chrome.sleep(500);
    await tap(cdp, 'document.querySelector(".tt-qbtn").click()');
    let h = await chrome.evaluate(cdp, HELP_JS);
    assertHelp(h, 'Farm Bot L1', 'tutorial');
    assert.ok(/Move forward/.test(h.steps.join(' ')) && /Run Rover/.test(h.steps.join(' ')), 'Farm Bot L1 card replays the tutorial steps ' + h.steps);
    await chrome.evaluate(cdp, "document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))");
    await chrome.sleep(200);
    assert.ok(!(await chrome.evaluate(cdp, 'ThinkaTutorial.helpState().open')), 'Escape closes the card');
    await tap(cdp, 'document.querySelector(".tt-qbtn").click()');
    await chrome.evaluate(cdp, 'ThinkaFarmBot.loadSolution()');
    await chrome.sleep(300);
    await tap(cdp, "document.getElementById('fbRunBtn').click()");
    assert.ok(!(await chrome.evaluate(cdp, 'ThinkaTutorial.helpState().open')), 'Run closes the card');
    await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 15000);
    const card = await chrome.evaluate(cdp, 'ThinkaTutorial.autoAdvanceState()');
    assert.strictEqual(card.stars, 3, '"?" used, still 3 stars ' + JSON.stringify(card));
    assert.strictEqual(card.firstTry, true, '"?" used, still First try!');
    await chrome.evaluate(cdp, 'ThinkaTutorial.cancelAutoAdvance(); ThinkaFarmBot.selectLevel(2)');
    await chrome.sleep(500);
    await tap(cdp, 'document.querySelector(".tt-qbtn").click()');
    h = await chrome.evaluate(cdp, HELP_JS);
    assert.ok(h.open && h.kind === 'new-block' && /Repeat/.test(h.title) && h.glow, 'Farm Bot L3: New block! card again, Repeat glowing ' + JSON.stringify(h));
    await chrome.evaluate(cdp, "document.querySelectorAll('#fbLevels button')[4].click()");
    await chrome.sleep(900);
    assert.ok(!(await chrome.evaluate(cdp, 'ThinkaTutorial.helpState().open')), 'a new level closes the card');
    // Hint and "?" never show at once.
    await tap(cdp, 'document.querySelector(".tt-qbtn").click()');
    await tap(cdp, "document.getElementById('fbHintBtn').click()");
    let both = await chrome.evaluate(cdp, '[ThinkaTutorial.helpState().open, ThinkaTutorial.hintState().open]');
    assert.deepStrictEqual(both, [false, true], 'Hint closes the "?" card');
    await tap(cdp, 'document.querySelector(".tt-qbtn").click()');
    both = await chrome.evaluate(cdp, '[ThinkaTutorial.helpState().open, ThinkaTutorial.hintState().open]');
    assert.deepStrictEqual(both, [true, false], '"?" closes the hint bubble');
    await tap(cdp, 'document.querySelector(".tt-help-got").click()');
    ok('"?" keeps 3 stars and First try!; Escape, Run and a new level close it; Level 1 card replays the tutorial steps; ' +
        'Level 3 shows the New block! card with the block glowing; "?" and Hint never open together');

    // Hidden where it makes no sense: Free Studio and Maze Maker.
    await chrome.go(cdp, base + '/movie2.html?autoadvance=0');
    await chrome.waitFor(cdp, '!!window.ThinkaMovie2 && !!document.querySelector(".tt-qbtn")', 20000);
    await chrome.sleep(500);
    await chrome.evaluate(cdp, 'ThinkaMovie2.selectMission(0, true)');
    await chrome.sleep(700);
    let free = await chrome.evaluate(cdp, '({q: !!document.querySelector(".tt-qbtn:not([hidden])"), m: ThinkaTutorial.missionState()})');
    assert.ok(!free.q && free.m.visible && /movie/i.test(free.m.text), 'Movie 2 Free Studio: no "?", a free-play mission ' + JSON.stringify(free));
    await chrome.go(cdp, base + '/maze.html?autoadvance=0');
    await chrome.waitFor(cdp, READY.maze + ' && !!document.querySelector(".tt-qbtn")', 20000);
    await chrome.sleep(500);
    await chrome.evaluate(cdp, "document.getElementById('mwMakerToggle').click()");
    await chrome.sleep(900);
    free = await chrome.evaluate(cdp, '({q: !!document.querySelector(".tt-qbtn:not([hidden])"), m: ThinkaTutorial.missionState()})');
    assert.ok(!free.q && free.m.visible && /maze/i.test(free.m.text), 'Maze Maker: no "?", a maker mission ' + JSON.stringify(free));
    ok('"?" hides in Movie 2 Free Studio and Maze Maker (the mission line still says what to do)');

    const outside = requests.filter((u) => !u.startsWith(base) && !/^(data|blob|about):/.test(u));
    assert.deepStrictEqual(outside, [], 'every request stays local');
    assert.deepStrictEqual(errors, [], 'no page errors');
    ok('no page errors and no requests outside the local server');
  } finally {
    await browser.close();
  }
}

async function main() {
  helperChecks();
  const all = missionDataChecks();
  if (!process.env.CHROME && !fs.existsSync('/usr/bin/chromium')) {
    console.log('skip browser checks: set CHROME to a Chromium binary');
  } else {
    const {server, base} = await startStaticServer();
    try {
      await browserChecks(base, all);
    } finally {
      server.close();
    }
  }
  console.log('Cycle 6 mission + help: ' + passed + ' checks passed');
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
