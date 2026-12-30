#!/usr/bin/env node
/**
 * The one Teacher Dashboard, the locked student hub, extra-game rewards,
 * per-grade leaderboards, the parent report and the Grade 1 Week 1 "Build
 * it" scene, end to end in headless Chromium at 1366×768 against a real
 * class hub.
 *
 *   - Teacher Dashboard (live.html) opens behind the teacher code in a
 *     masked text box (no form, no type=password: no "Save password").
 *     Step 1 manages the class and children inline (add, rename, grade,
 *     remove, class code), Step 2 starts the lesson and runs Market Dash
 *     inline, Step 3 has passes, inline per-grade leaderboards, parent
 *     reports, and Play-Swap only once two or more children launched a
 *     game. Clear data is only here, behind the teacher code.
 *     teacher.html, class.html and facilitator.html redirect into it.
 *   - Student hub: no W1–W8 strip, no Clear data, a My Progress panel that
 *     never rebuilds unless its data changes, and "Finish Week N first"
 *     catch-up that goes straight on to this week's lesson.
 *   - Every teacher code box in the codebase is a masked text input outside
 *     any form; nothing uses window.prompt.
 *   - Arcade: a signed-in child is never asked "Who is playing?"; Fill Jars
 *     shows the jar filling (pour, rising light, bubbles, bounce).
 *
 *   - Live board: Step 1 → 2 → 3. With no class (or none picked), Start
 *     Today's Lesson guides to Step 1 with a visible note and never posts.
 *     The first class is made from the UI (no terminal).
 *   - Student hub: only this week's lesson is open. The games (games.html,
 *     one Games link on Home) unlock when
 *     the lesson is finished, with the teacher code on the child's screen,
 *     or with a games pass from the live board (one child or everyone).
 *   - Extra games award stars and trophies; the parent report shows them in
 *     plain English (no acronyms, "extra-curricular").
 *   - Leaderboards are one per grade (Grade 1 … Grade 9). A child never
 *     shows on another grade's board; names only for opted-in Grades 7–9
 *     when the facilitator turns names on. Works offline too.
 *   - Grade 1 "Build it": dashed slots, illustrated tiles and a hand guide
 *     before the first move; tap-then-tap and drag-and-drop both snap parts
 *     into place.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_ux_flow.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const vm = require('vm');
const {spawn, spawnSync} = require('child_process');
const chrome = require('./chrome_cdp');
const phaserHunt = require('./phaser_hunt');

const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.THINKA_SHOTS || '/opt/cursor/artifacts/screenshots';
const W = 1366;
const H = 768;
const CLASS = 'Tuesday Workshop';

let passed = 0;
function ok(name) {
  passed++;
  console.log('ok  ' + name);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

function waitForLog(proc, marker, label) {
  return new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error(label + ' did not start\n' + log));
    }, 10000);
    function take(chunk) {
      log += chunk.toString();
      if (log.indexOf(marker) !== -1) {
        clearTimeout(timer);
        resolve(proc);
      }
    }
    proc.stdout.on('data', take);
    proc.stderr.on('data', take);
    proc.on('exit', (code) => {
      if (code) {
        clearTimeout(timer);
        reject(new Error(label + ' exited ' + code + '\n' + log));
      }
    });
  });
}

function startHub(port, dataDir) {
  const proc = spawn('python3', [
    path.join(ROOT, 'build', 'serve.py'),
    '--bind', '127.0.0.1', '--port', String(port), '--root', path.join(ROOT, 'appengine'),
  ], {
    cwd: ROOT,
    env: Object.assign({}, process.env, {PYTHONUNBUFFERED: '1', THINKA_DATA_DIR: dataDir}),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return waitForLog(proc, 'Thinka hub:', 'hub');
}

async function startStatic(port) {
  const proc = spawn('python3', ['-u', '-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: path.join(ROOT, 'appengine'),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const start = Date.now();
  while (Date.now() - start < 8000) {
    try {
      await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:' + port + '/leaderboard.html', (res) => {
          res.resume();
          res.statusCode === 200 ? resolve() : reject(new Error(String(res.statusCode)));
        }).on('error', reject);
      });
      return proc;
    } catch (err) {
      await chrome.sleep(50);
    }
  }
  proc.kill('SIGKILL');
  throw new Error('static server did not start');
}

function api(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request({
      host: '127.0.0.1', port: port, path: urlPath, method: method,
      headers: data ? {'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data)} : {},
    }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(raw));
        } catch (err) {
          resolve(raw);
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function storeData(dataDir) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, 'thinka-class.json'), 'utf8'));
}

function studentOf(dataDir, firstName) {
  return Object.values(storeData(dataDir).students).find((s) => s.firstName === firstName);
}

// ---------------------------------------------------------------------------
// Browser helpers.

async function shot(cdp, name) {
  // Badge toasts come and go; keep them out of the review shots.
  await chrome.evaluate(cdp, "(function(){var b=document.getElementById('thinkaBadgeToast');if(b)b.hidden=true;return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function center(cdp, selector) {
  const c = await chrome.evaluate(cdp, `(function(){
    var el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    if (el.scrollIntoView) el.scrollIntoView({block: 'nearest'});
    var shape = el.querySelector && el.querySelector('.ws-slot-shape');
    var r = (shape || el).getBoundingClientRect();
    return {x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), left: r.left, right: r.right, top: r.top, bottom: r.bottom};
  })()`);
  if (!c) throw new Error('missing ' + selector);
  return c;
}

async function mouse(cdp, type, x, y, buttons) {
  await cdp.send('Input.dispatchMouseEvent', {type: type, x: x, y: y, button: 'left', buttons: buttons, clickCount: 1});
}

/** A real click at the element's centre (pointer events, then click). */
async function realClick(cdp, selector) {
  const c = await center(cdp, selector);
  await mouse(cdp, 'mouseMoved', c.x, c.y, 0);
  await mouse(cdp, 'mousePressed', c.x, c.y, 1);
  await mouse(cdp, 'mouseReleased', c.x, c.y, 0);
  await chrome.sleep(60);
}

/** A real drag: press, move in small steps (buttons held), release. */
async function realDrag(cdp, from, to, onMid) {
  await mouse(cdp, 'mouseMoved', from.x, from.y, 0);
  await mouse(cdp, 'mousePressed', from.x, from.y, 1);
  const steps = 14;
  for (let i = 1; i <= steps; i++) {
    const x = Math.round(from.x + (to.x - from.x) * i / steps);
    const y = Math.round(from.y + (to.y - from.y) * i / steps);
    await mouse(cdp, 'mouseMoved', x, y, 1);
    await chrome.sleep(16);
    if (i === steps && onMid) await onMid();
  }
  await mouse(cdp, 'mouseReleased', to.x, to.y, 0);
  await chrome.sleep(80);
}

async function typeInto(cdp, selector, text) {
  await chrome.evaluate(cdp, `(function(){var c=document.querySelector(${JSON.stringify(selector)});c.focus();c.value='';return 1;})()`);
  await cdp.send('Input.insertText', {text: text});
  await chrome.sleep(40);
}

/**
 * Zero clipping and zero overlap at 1366×768:
 *   within: elements that must be fully inside the viewport;
 *   apart: pairs (selector lists) whose visible boxes must not overlap;
 *   text: elements whose text must not be cut (scrollWidth/Height);
 *   noScrollX: the page never scrolls sideways.
 */
async function layoutCheck(cdp, name, opts) {
  const bad = await chrome.evaluate(cdp, `(function(o){
    var bad = [];
    var vw = innerWidth, vh = innerHeight;
    function boxes(sel) {
      return Array.prototype.filter.call(document.querySelectorAll(sel), function(el) {
        var cs = getComputedStyle(el);
        var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
      }).map(function(el) { return {el: el, r: el.getBoundingClientRect()}; });
    }
    function label(el) { return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && el.className.baseVal == null ? '.' + String(el.className).split(' ').join('.') : ''); }
    if (document.documentElement.scrollWidth > vw + 1) bad.push('page scrolls sideways: ' + document.documentElement.scrollWidth);
    (o.within || []).forEach(function(sel) {
      var list = boxes(sel);
      if (!list.length) bad.push('nothing visible for ' + sel);
      list.forEach(function(b) {
        var r = b.r;
        if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
          bad.push('outside 1366x768: ' + label(b.el) + ' ' + [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)].join(','));
        }
      });
    });
    (o.apart || []).forEach(function(pair) {
      var a = boxes(pair[0]);
      var b = boxes(pair[1]);
      a.forEach(function(x) {
        b.forEach(function(y) {
          if (x.el === y.el || x.el.contains(y.el) || y.el.contains(x.el)) return;
          var r = x.r, s = y.r;
          var w = Math.min(r.right, s.right) - Math.max(r.left, s.left);
          var h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
          if (w > 1 && h > 1) bad.push('overlap: ' + label(x.el) + ' / ' + label(y.el) + ' ' + Math.round(w) + 'x' + Math.round(h));
        });
      });
    });
    (o.text || []).forEach(function(sel) {
      boxes(sel).forEach(function(b) {
        var el = b.el;
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) {
          bad.push('text cut: ' + label(el) + ' ' + JSON.stringify(el.textContent.trim().slice(0, 40)) + ' ' + el.scrollWidth + '>' + el.clientWidth);
        }
      });
    });
    return bad;
  })(${JSON.stringify(opts)})`);
  if (bad.length) {
    await chrome.screenshot(cdp, path.join(SHOTS, 'debug-' + name.replace(/[^a-z0-9]+/gi, '-') + '.png'));
  }
  assert.deepStrictEqual(bad, [], name + ': ' + bad.join(' | '));
}

async function noErrors(cdp, where) {
  const errs = await chrome.evaluate(cdp, 'window.__errs || []');
  assert.deepStrictEqual(errs, [], where + ' page errors: ' + errs.join(' | '));
}

async function go(cdp, url) {
  await chrome.go(cdp, url);
}

async function signIn(cdp, base, className, name) {
  await go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body && (document.body.innerText.indexOf('Your class') !== -1 || document.body.innerText.indexOf('Tap your name') !== -1)");
  if (await chrome.evaluate(cdp, "document.body.innerText.indexOf('Your class') !== -1")) {
    await chrome.clickText(cdp, '[data-class]', className);
  }
  await chrome.waitFor(cdp, 'document.body.innerText.indexOf(' + JSON.stringify(name) + ') !== -1');
  await chrome.clickText(cdp, '[data-student]', name);
  await chrome.waitFor(cdp, "document.getElementById('whoYes')");
  await chrome.click(cdp, '#whoYes');
  await chrome.waitFor(cdp, "document.body && window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.token && document.body.getAttribute('data-hub')");
}

async function signOut(cdp) {
  await chrome.evaluate(cdp, 'window.ThinkaClass && ThinkaClass.signOut && ThinkaClass.signOut()');
  await chrome.sleep(300);
}

async function flush(cdp) {
  return chrome.evaluate(cdp, 'new Promise(function(r){ThinkaClass.flushNow(function(ok){r(!!ok);});})');
}

async function hubState(cdp) {
  return chrome.evaluate(cdp, `(function(){
    function shown(id) { var el = document.getElementById(id); return !!el && !el.hidden && el.getBoundingClientRect().height > 0; }
    return {
      hub: document.body.getAttribute('data-hub'),
      open: document.body.getAttribute('data-hub-open'),
      lock: shown('hubLock'),
      games: shown('hubGames'),
      // One group shows at a time; Laser Vault can be opened when the games are shown.
      vault: !!document.getElementById('card-laservault') && shown('hubGames'),
      chip: (document.getElementById('hubOpenChip') || {}).textContent || '',
      start: document.getElementById('thinkaPlayNow') ? document.getElementById('thinkaPlayNow').getAttribute('href') || '' : '',
      startVisible: shown('thinkaPlayNow'),
      homeGames: document.getElementById('homeGames') ? document.getElementById('homeGames').getAttribute('data-locked') : null,
      cards: document.querySelectorAll('.thinka-card').length
    };
  })()`);
}

// Home (index.html): this week's lesson, My Progress and one Games link.
const HUB_LAYOUT = {
  within: ['.hub-top', '#thinkaToday', '#thinkaPlayNow', '#myProgress', '#homeGames'],
  apart: [['.hub-top', '#thinkaToday'], ['#thinkaToday', '#homeGames'], ['#myProgress', '#homeGames'],
    ['#thinkaToday', '#myProgress'], ['.mp-stat', '.mp-stat'], ['.mp-badge', '.mp-badge'], ['.home-games-copy', '.home-games-go']],
  text: ['#thinkaPlayNow', '#featuredName', '.mp-stat b', '.mp-board', '.home-games-go', '.home-games-copy strong'],
};

// Games page (games.html) while locked: the lock card and the Teacher pass.
const GAMES_LOCK_LAYOUT = {
  within: ['.hub-top', '#hubLock', '#gamesLessonGo', '#hubPassOpen, #hubPassForm', '.hub-lock-strip'],
  apart: [['.hub-top', '#hubLock'], ['.hub-lock-copy', '.hub-pass'], ['.hub-lock-strip', '.hub-pass'], ['.hub-lock-icon', '.hub-lock-copy'],
    ['.hub-lock-copy', '#gamesLessonGo'], ['#gamesLessonGo', '.hub-lock-strip']],
  text: ['#gamesLessonGo', '#hubPassOpen', '#hubPassGo', '.hub-lock-copy strong'],
};

/** The page never scrolls at 1366×768. */
async function noScroll(cdp, where) {
  const h = await chrome.evaluate(cdp, 'document.documentElement.scrollHeight');
  assert.ok(h <= H + 1, where + ' scrolls: ' + h + 'px tall');
}

/** A teacher code box: masked text input, no form, no autofill. */
async function codeBoxOk(cdp, selector, where) {
  const box = await chrome.evaluate(cdp, `(function(){
    var el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    return {type: el.type, tag: el.tagName, auto: el.getAttribute('autocomplete'), corr: el.getAttribute('autocorrect'),
      cap: el.getAttribute('autocapitalize'), spell: el.getAttribute('spellcheck'), op: el.hasAttribute('data-1p-ignore'),
      lp: el.getAttribute('data-lpignore'), form: !!el.closest('form'), mask: getComputedStyle(el).webkitTextSecurity};
  })()`);
  assert.deepStrictEqual(box, {type: 'text', tag: 'INPUT', auto: 'off', corr: 'off', cap: 'off', spell: 'false', op: true,
    lp: 'true', form: false, mask: 'disc'}, where + ': the teacher code box never offers to save a password');
}

/** The Teacher Dashboard gate: wrong code stays shut, the right one opens. */
async function teacherLogin(cdp, check) {
  await chrome.waitFor(cdp, "document.getElementById('liveGate')", 8000);
  if (!(await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden"))) {
    return false;
  }
  if (check) {
    await codeBoxOk(cdp, '#liveGateCode', 'dashboard gate');
    assert.strictEqual(await chrome.evaluate(cdp, "document.body.classList.contains('is-gated') && getComputedStyle(document.getElementById('livePage')).visibility"),
        'hidden', 'nothing on the dashboard shows before the code');
    await typeInto(cdp, '#liveGateCode', 'nope');
    await realClick(cdp, '#liveGateGo');
    assert.match(await chrome.evaluate(cdp, "document.getElementById('liveGateMsg').textContent"), /Try again/);
    assert.strictEqual(await chrome.evaluate(cdp, "getComputedStyle(document.getElementById('liveGateMsg')).color"), 'rgb(110, 79, 224)',
        'a wrong code is purple (Jacaranda), never red');
    assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden"), true);
  }
  await typeInto(cdp, '#liveGateCode', 'thinka');
  await realClick(cdp, '#liveGateGo');
  await chrome.waitFor(cdp, "document.getElementById('liveGate').hidden && !document.body.classList.contains('is-gated')", 4000);
  return true;
}

// ---------------------------------------------------------------------------
// 0. Pure checks: same maths in the browser and on the class hub.

function loadRewards(seed) {
  const data = Object.assign({}, seed);
  const localStorage = {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
  };
  const context = {window: {localStorage: localStorage}, localStorage: localStorage,
    document: {readyState: 'complete', getElementById() { return null; }, addEventListener() {}}, Date: Date};
  vm.runInNewContext(read('appengine/common/thinka_rewards.js'), context);
  return {rewards: context.window.ThinkaRewards, data: data};
}

function pureChecks() {
  const progress = {
    bird1: 'a', bird2: 'a', bird3: 'a', bird4: 'a', bird5: 'a', bird6: 'a', bird7: 'a', bird8: 'a', bird9: 'a', bird10: 'a',
    maze3d1: '1', maze3d10: '1', 'pond-duck3': 'x', keys_code2: 'x', puzzle1: 'x',
    thinkaGame_race: JSON.stringify({races: 3, best: 1}),
    thinkaBonus_t1w1: JSON.stringify({rounds: 4, xp: 12}), thinkaBonus_t1w2: JSON.stringify({rounds: 7, xp: 20}),
  };
  const {rewards} = loadRewards(progress);
  const js = JSON.parse(JSON.stringify(rewards.extraGames()));
  const py = spawnSync('python3', ['-c', [
    'import json, sys',
    'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'build')) + ')',
    'import class_store as cs, class_api',
    'print(json.dumps(cs.extra_games(json.loads(sys.argv[1]), class_api.load_catalog())))',
  ].join('\n'), JSON.stringify(progress)], {encoding: 'utf8'});
  assert.strictEqual(py.status, 0, py.stderr);
  const server = JSON.parse(py.stdout.trim());
  assert.deepStrictEqual(js, server, 'the browser and the class hub agree on extra-game stars, trophies and points');
  const byId = {};
  js.forEach((g) => { byId[g.id] = g; });
  assert.deepStrictEqual(['quest', 'bird', 'turtle', 'movie', 'music', 'pond', 'keys', 'arcade', 'race', 'reboot', 'puzzle', 'bonus']
      .every((id) => byId[id]), true, 'every extra game has a reward track');
  assert.strictEqual(byId.bird.stars, 3);
  assert.strictEqual(byId.bird.trophy, true, 'all Bird levels is a trophy');
  assert.ok(!byId.maze, 'the retired 2D maze has no reward track (Cycle 17)');
  assert.strictEqual(byId.quest.stars, 1, 'Thinka Quest levels earn the first star');
  assert.strictEqual(byId.race.stars, 2, 'three races of five is past half');
  assert.strictEqual(byId.bonus.done, 10, 'bonus challenges cap at ten');
  assert.strictEqual(byId.bonus.points, 0, 'bonus already scores through bonus points');
  assert.strictEqual(byId.turtle.stars, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(rewards.gameRewardIds(js).filter((id) => /bird/.test(id)))),
      ['game-bird-1', 'game-bird-2', 'game-bird-3']);
  assert.strictEqual(rewards.badgeById('game-bird-3').name, 'Bird trophy');
  ok('extra games award stars (first level, half, all) and trophies, the same in the browser and on the class hub');

  const rows = [
    {id: 'a2', grade: 2, points: 40}, {id: 'b2', grade: 2, points: 90}, {id: 'c8', grade: 8, points: 300, name: 'Lerato M'},
    {id: 'd8', grade: 8, points: 50}, {id: 'e1', grade: 1, points: 0}, {id: 'f9', grade: 9, points: 5}, {id: 'g0', grade: 0, points: 99},
    {id: 'h10', grade: 10, points: 99}, {id: 'i5', grade: '5', points: 12},
  ];
  const boards = JSON.parse(JSON.stringify(rewards.buildBoards(rows)));
  assert.deepStrictEqual(Object.keys(boards), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
  Object.keys(boards).forEach((g) => {
    boards[g].forEach((row) => assert.strictEqual(Number(row.grade), Number(g), row.id + ' sits on the Grade ' + g + ' board'));
  });
  assert.deepStrictEqual(boards['2'].map((r) => [r.id, r.rank]), [['b2', 1], ['a2', 2]], 'Grade 2 board ranks only Grade 2');
  assert.deepStrictEqual(boards['8'].map((r) => r.id), ['c8', 'd8'], 'Grade 8 never mixes with Grade 2');
  assert.strictEqual(boards['1'].length, 0, 'no points, no row');
  assert.strictEqual(boards['5'].length, 1);
  const py2 = spawnSync('python3', ['-c', [
    'import json, sys',
    'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'build')) + ')',
    'import class_store as cs',
    'print(json.dumps(cs.build_boards(json.loads(sys.argv[1]))))',
  ].join('\n'), JSON.stringify(rows)], {encoding: 'utf8'});
  assert.strictEqual(py2.status, 0, py2.stderr);
  const pyBoards = JSON.parse(py2.stdout.trim());
  Object.keys(boards).forEach((g) => {
    assert.deepStrictEqual(pyBoards[g].map((r) => [r.id, r.rank]), boards[g].map((r) => [r.id, r.rank]), 'Grade ' + g);
  });
  assert.strictEqual(rewards.boardNameOk('names', 8, true, false), true);
  assert.strictEqual(rewards.boardNameOk('names', 6, true, false), false, 'Grades 4–6 never show names');
  assert.strictEqual(rewards.boardNameOk('names', 2, true, false), false, 'Grades 1–3 never show names');
  assert.strictEqual(rewards.boardNameOk('teams', 8, true, false), false, 'names stay off until the facilitator turns them on');
  assert.strictEqual(rewards.boardNameOk('names', 8, false, false), false, 'only children who opt in');
  assert.strictEqual(rewards.boardNameOk('names', 9, true, true), false, 'a hidden child stays hidden');
  ok('leaderboards are strictly per grade (Grade 1 … Grade 9) in the browser and on the class hub; names only for opted-in Grades 7–9');

  const copyCtx = {window: {}};
  vm.runInNewContext(read('appengine/common/report-copy.js'), copyCtx);
  const copy = copyCtx.window.ThinkaReportCopy;
  const lines = [copy.extraGamesSentence('Amahle', js), copy.extraGamesSentence('Amahle', [])].concat(js.map(copy.gameLine));
  lines.forEach((line) => {
    assert.doesNotMatch(line, /\b[A-Z]{2,}\b/, 'no acronyms: ' + line);
    assert.doesNotMatch(line, /\b(e\.g\.|etc\.|i\.e\.|Gr |no\.)/, 'no abbreviations: ' + line);
    assert.doesNotMatch(line, /after-school/i);
    assert.ok(line.split(/\s+/).length <= 30, 'short: ' + line);
  });
  assert.strictEqual(copy.gameLine(byId.bird), 'Bird: all 3 stars and a trophy, every level finished.');
  assert.strictEqual(copy.gameLine(byId.quest), 'Thinka Quest: 1 of 3 stars, 2 of 135 levels finished.');
  assert.match(copy.extraGamesSentence('Amahle', js), /^Amahle earned \d+ stars and \d+ trophies? in \d+ extra games/);
  ok('parent copy for extra games is plain, warm and short, with no acronyms or abbreviations');
}

// ---------------------------------------------------------------------------
// 1. Facilitator: the three steps, from an empty laptop.

async function facilitator(cdp, base, port, dataDir) {
  await go(cdp, base + '/live.html');
  await chrome.evaluate(cdp, "sessionStorage.removeItem('thinkaTeacherDash');1");
  await go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveGate') && !document.getElementById('liveGate').hidden", 6000);
  await layoutCheck(cdp, 'dashboard gate', {within: ['.live-gate-card', '#liveGateCode', '#liveGateGo'], text: ['#liveGateGo']});
  await shot(cdp, 'ux-teacher-gate.png');
  assert.strictEqual(await teacherLogin(cdp, true), true);
  ok('the Teacher Dashboard opens behind the teacher code: a masked text box (no form, no password field), a wrong code is a purple try again');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online'");
  const empty = await chrome.evaluate(cdp, `(function(){
    return {
      newClass: !document.getElementById('liveNewClass').hidden,
      wizard: !!document.getElementById('thinkaWizard') && !document.getElementById('thinkaWizard').hidden,
      tab: ThinkaLive.state().tab,
      empty: !document.getElementById('liveEmptyState').hidden,
      emptyTitle: document.getElementById('liveEmptyTitle').textContent,
      startDisabled: document.getElementById('liveStart').getAttribute('aria-disabled'),
      note: document.getElementById('liveToday').textContent,
      monitor: document.getElementById('liveMonitor').hidden
    };
  })()`);
  assert.strictEqual(empty.newClass, true, 'the top bar offers Create your first class');
  assert.strictEqual(empty.wizard, false, 'the dashboard shows its tabs, not a wizard on top');
  assert.strictEqual(empty.tab, 'today', 'the dashboard opens on Today\'s Class');
  assert.strictEqual(empty.empty, true, 'with no class, Today\'s Class asks the teacher to create one');
  assert.match(empty.emptyTitle, /Create your first class/);
  assert.strictEqual(empty.startDisabled, 'true');
  assert.match(empty.note, /Pick a class/);
  assert.strictEqual(empty.monitor, true, 'no empty lanes before there is a class');
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('liveArcade').hidden"), true, 'no Play-Swap without launched games');
  // Start with no class: guided to Step 1, never a silent failure.
  await realClick(cdp, '#liveStart');
  const guided = await chrome.evaluate(cdp, `({
    alert: document.getElementById('liveStepAlert').textContent,
    attention: document.getElementById('liveClassPickWrap').classList.contains('is-attention'),
    focus: document.activeElement && document.activeElement.id
  })`);
  assert.match(guided.alert, /Create a class first/);
  assert.strictEqual(guided.attention, true, 'the class picker in the top bar lights up');
  assert.strictEqual(guided.focus, 'liveNewName', 'focus goes to the Create class form right on Today\'s Class (Cycle 10)');
  assert.deepStrictEqual((await api(port, 'GET', '/class/api/classes')).classes, [], 'nothing was posted');
  await layoutCheck(cdp, 'live board, no class', {
    within: ['.live-bar', '#liveNewClass', '#liveLessonCard', '#liveWeeks', '#liveEmptyState'],
    apart: [['.live-bar', '#liveViewToday']],
    text: ['.live-btn', '.live-tab', '#liveEmptyTitle'],
  });
  await shot(cdp, 'ux-facilitator-noclass.png');
  ok('dashboard with no class: Today\'s Class offers Create your first class, and Start Today\'s Lesson guides to the class picker (outline, note, focus) instead of failing quietly');

  // Step 1 from the UI, right on Today's Class (Cycle 10): name the class,
  // then add a child in the empty class's inline form. No wizard, no terminal.
  await realClick(cdp, '#liveNewClass');
  await chrome.waitFor(cdp, "!document.getElementById('liveNewForm').hidden && document.activeElement && document.activeElement.id === 'liveNewName'");
  await typeInto(cdp, '#liveNewName', CLASS);
  await realClick(cdp, '#liveNewCreate');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online' && !document.getElementById('liveMonitor').hidden && !document.getElementById('liveKidsAdd').hidden", 8000);
  await typeInto(cdp, '#liveQuickFirst', 'Amahle');
  await typeInto(cdp, '#liveQuickInitial', 'K');
  await chrome.evaluate(cdp, "(function(){var s=document.getElementById('liveQuickGrade');s.value='2';s.dispatchEvent(new Event('change',{bubbles:true}));return 1;})()");
  await realClick(cdp, '#liveQuickAdd');
  await chrome.waitFor(cdp, "document.querySelectorAll('.live-kid').length === 1", 8000);
  const classId = (await api(port, 'GET', '/class/api/classes')).classes[0].id;
  ok('Step 1 from the UI: Create your first class opens the form right on Today\'s Class, the class and a Grade 2 child are saved, and the board shows that class');

  for (const [first, initial, grade] of [['Thabo', '', 2], ['Lerato', 'M', 8], ['Pieter', '', 8], ['Sipho', 'N', 5]]) {
    await api(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: first, surnameInitial: initial, grade: grade});
  }
  const friday = (await api(port, 'POST', '/class/api/classes', {name: 'Friday Juniors', grade: 2, day: 'Friday'}))['class'];
  await api(port, 'POST', '/class/api/classes/' + friday.id + '/students', {firstName: 'Naledi', surnameInitial: '', grade: 2});

  // Two classes and none picked: Start guides to the class picker.
  await chrome.evaluate(cdp, "sessionStorage.removeItem('thinkaLiveClass');location.reload();1");
  await chrome.sleep(300);
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online' && document.getElementById('liveClassPick').options.length === 4");
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('liveClassPick').value"), '', 'no class is picked for the facilitator');
  await realClick(cdp, '#liveStart');
  const pickFirst = await chrome.evaluate(cdp, `({alert: document.getElementById('liveStepAlert').textContent,
    focus: document.activeElement && document.activeElement.getAttribute('data-class-id')})`);
  assert.match(pickFirst.alert, /Pick a class first/);
  assert.ok(pickFirst.focus, 'focus goes to the first class card on Today\'s Class (Cycle 10)');
  assert.strictEqual(((await api(port, 'GET', '/class/api/classes')).classes.find((c) => c.id === classId) || {}).today, null);
  ok('two classes and none picked: Start Today\'s Lesson lights up the class cards on Today\'s Class, nothing starts');

  // Step 1 → 2 → 3.
  await chrome.evaluate(cdp, `(function(){var p=document.getElementById('liveClassPick');p.value=${JSON.stringify(classId)};p.dispatchEvent(new Event('change'));return 1;})()`);
  await chrome.waitFor(cdp, "document.querySelectorAll('.live-kid').length === 5 && (!document.getElementById('liveGuideStart').hidden || document.getElementById('liveStart').getAttribute('aria-disabled') === 'false')");
  await chrome.evaluate(cdp, "(function(){var p=document.getElementById('liveWeekPick');p.value='1';p.dispatchEvent(new Event('change'));return 1;})()");
  await chrome.evaluate(cdp, "(document.getElementById('liveGuideStart').hidden ? document.getElementById('liveStart') : document.getElementById('liveGuideStart')).click();1");
  await chrome.waitFor(cdp, "!document.getElementById('liveRunning').hidden && document.getElementById('liveStart').hidden");
  const today = (await api(port, 'GET', '/class/api/classes/' + classId + '/today')).today;
  assert.strictEqual(today.week, 1);
  assert.strictEqual(today.part, 'hook');
  const steps = await chrome.evaluate(cdp, `({
    title: document.getElementById('liveToday').textContent,
    start: document.getElementById('liveStart').hidden,
    reports: document.getElementById('liveReports').getAttribute('href'),
    boards: document.getElementById('liveBoardLink').tagName,
    unlockNext: !!document.getElementById('liveUnlock'),
    swap: document.getElementById('liveArcade').hidden,
    buttons: document.querySelectorAll('.live-bar .tk-btn, .live-steps .tk-btn').length
  })`);
  assert.match(steps.title, /Week 1/);
  assert.match(await chrome.evaluate(cdp, "document.getElementById('liveWeekName').textContent"), /Knowing Your Computer/);
  assert.strictEqual(steps.start, true, 'once started, Step 2 shows the running controls');
  assert.strictEqual(steps.reports, 'report.html?class=' + classId);
  assert.strictEqual(steps.boards, 'BUTTON', 'leaderboards open inline, not on another page');
  assert.strictEqual(steps.unlockNext, false, 'the dead Unlock next button is gone');
  assert.strictEqual(steps.swap, true, 'Play-Swap stays hidden: nobody has launched a game (Weeks 1–7)');
  const refused = await api(port, 'POST', '/class/api/classes/' + classId + '/playswap', {action: 'start'});
  assert.strictEqual(refused.ok, false);
  assert.match(refused.error, /2 children have launched/);
  // Cycle 8: Start Today's Lesson opens the Teach Guide in the students'
  // place (students wait on "Eyes up"); the Teacher can still look at who is
  // signed in without opening the activity.
  await chrome.waitFor(cdp, "!document.getElementById('liveGuide').hidden && !document.getElementById('liveGuideOpen').hidden");
  await chrome.evaluate(cdp, 'scrollTo(0,0);1');
  await layoutCheck(cdp, 'live board steps', {
    within: ['.live-bar', '#liveLessonCard', '#liveWeeks', '#liveGuideOpen', '#livePassAll', '#liveLiveCounts', '#liveMonitor', '#liveGuide', '#liveSideJoin'],
    apart: [['.live-bar', '#liveViewToday'],
      ['.live-today-main', '.live-side'], ['.live-kid', '.live-kid']],
    text: ['.live-btn', '.live-tab', '.live-kid strong', '.live-pill', '#liveToday'],
  });
  assert.deepStrictEqual(await chrome.evaluate(cdp, "['livePause','liveNext','liveOpenActivity'].map(function(id){return document.getElementById(id).hidden;})"),
      [true, true, true], 'while teaching, the guide has the only Open Activity action');
  await noScroll(cdp, 'Teacher Dashboard');
  await shot(cdp, 'ux-facilitator-steps.png');
  // Focused check: the approved 3-tab Teacher Dashboard.
  const tabs = await chrome.evaluate(cdp, `(function(){
    var vis = function(el){ if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[hidden]'); };
    var names = Array.prototype.map.call(document.querySelectorAll('.live-bar .live-tab'), function(t){ return t.textContent.trim(); });
    var resetNav = document.querySelector('#liveViewSettings .live-snav #liveProgressNav .live-snav-label');
    return {
      names: names,
      top: ['liveClassPick', 'liveJoinBtn', 'liveProjector', 'liveLock'].every(function(id){ return vis(document.getElementById(id)); }),
      cue: vis(document.getElementById('liveGuide')),
      startSeparate: !!document.getElementById('liveStart'),
      scroll: document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1,
      passwords: document.querySelectorAll('input[type=password]').length,
      resetLabel: resetNav ? resetNav.textContent.trim() : '',
      dangerInSettings: !!(document.querySelector('#liveViewSettings #liveProgressPanel #liveClearData') && document.querySelector('#liveViewSettings #liveProgressPanel #liveResetAll')),
      dangerOutside: document.querySelectorAll('#liveViewToday #liveResetAll, #liveViewActivities #liveResetAll, .live-bar #liveResetAll').length,
      facilitator: /facilitator/i.test(document.getElementById('livePage').innerText)
    };
  })()`);
  assert.deepStrictEqual(tabs.names, ["Today's Class", 'Activities & Reports', 'Settings'], 'three tabs in the top bar');
  assert.strictEqual(tabs.top, true, 'class picker, Join link & QR, Projector and Lock are in the top bar');
  assert.strictEqual(tabs.cue, true, 'the Teacher guide stays on Today\'s Class');
  assert.strictEqual(tabs.startSeparate, true, 'Start Today\'s Lesson stays its own button');
  assert.strictEqual(tabs.scroll, true, 'Today\'s Class fits 1366×768 with no scrolling');
  assert.strictEqual(tabs.passwords, 0, 'no password fields on the dashboard');
  assert.strictEqual(tabs.resetLabel, 'Reset student progress', 'Settings lists Reset student progress as its own section');
  assert.strictEqual(tabs.dangerInSettings, true, 'Clear data and Reset all student progress sit in Settings → Reset student progress');
  assert.strictEqual(tabs.dangerOutside, 0, 'danger actions are not on the other tabs');
  assert.strictEqual(tabs.facilitator, false, 'the dashboard says Teacher, never facilitator');
  ok('3-tab Teacher Dashboard: Today\'s Class | Activities & Reports | Settings, Teacher guide on Today\'s Class, zero scroll at 1366×768, no password fields, Reset student progress inside Settings');
  ok('Start Today\'s Lesson starts Week 1 for the class; Today\'s Class shows the lesson, open weeks, students and Teacher guide with no clipping, overlap or scrolling at 1366×768');

  // Settings: Class & children (was class.html).
  await realClick(cdp, '#liveTabSettings');
  await realClick(cdp, '#liveEditClass');
  await chrome.waitFor(cdp, "!document.getElementById('liveRosterPanel').hidden && document.querySelectorAll('#liveKidTable tr[data-kid]').length === 5 && /^(\\d+\\.){3}\\d+:\\d+$|^localhost/.test(document.getElementById('liveJoin').textContent)", 6000);
  const head = await chrome.evaluate(cdp, `({code: document.getElementById('liveCode').textContent, name: document.getElementById('liveClassName').value,
    todayHidden: document.getElementById('liveViewToday').hidden, expanded: document.getElementById('liveEditClass').getAttribute('aria-expanded')})`);
  assert.strictEqual(head.code, classId.replace(/^c_/, '').slice(0, 4).toUpperCase(), 'the class code shows');
  assert.strictEqual(head.name, CLASS);
  assert.strictEqual(head.todayHidden, true, 'the roster opens in Settings, away from Today\'s Class');
  assert.strictEqual(head.expanded, 'true');
  await typeInto(cdp, '#liveKidFirst', 'Zola');
  await chrome.evaluate(cdp, "(function(){var s=document.getElementById('liveKidGrade');s.value='6';s.dispatchEvent(new Event('change'));return 1;})()");
  await realClick(cdp, '#liveKidAdd');
  await chrome.waitFor(cdp, "document.querySelectorAll('#liveKidTable tr[data-kid]').length === 6");
  const zola = studentOf(dataDir, 'Zola');
  assert.strictEqual(zola.grade, 6, 'added inline with a grade');
  const row = '#liveKidTable tr[data-kid="' + zola.id + '"]';
  await typeInto(cdp, row + ' .live-kid-first', 'Zolani');
  await chrome.evaluate(cdp, `(function(){var s=document.querySelector(${JSON.stringify(row + ' .live-kid-grade')});s.value='7';return 1;})()`);
  await realClick(cdp, row + ' .live-kid-save');
  await chrome.waitFor(cdp, "/Saved Zolani/.test(document.getElementById('liveKidNote').textContent)");
  assert.deepStrictEqual([storeData(dataDir).students[zola.id].firstName, storeData(dataDir).students[zola.id].grade], ['Zolani', 7],
      'renamed and moved to Grade 7 inline');
  await layoutCheck(cdp, 'dashboard roster', {within: ['#liveRosterPanel', '#liveKidAdd'], apart: [['.live-snav', '#liveRosterPanel']],
    text: ['#liveKidAdd', '.live-kid-save', '#liveRosterTitle']});
  await noScroll(cdp, 'dashboard roster');
  await shot(cdp, 'ux-teacher-roster.png');
  await realClick(cdp, row + ' .live-kid-remove');
  assert.match(await chrome.evaluate(cdp, `document.querySelector(${JSON.stringify(row + ' .live-kid-remove')}).textContent`), /Tap again/,
      'remove asks once, with no browser pop-up');
  await realClick(cdp, row + ' .live-kid-remove');
  await chrome.waitFor(cdp, "document.querySelectorAll('#liveKidTable tr[data-kid]').length === 5");
  assert.strictEqual(storeData(dataDir).students[zola.id], undefined);
  await realClick(cdp, '#liveTabToday');
  await chrome.waitFor(cdp, "ThinkaLive.state().tab === 'today' && !document.getElementById('liveMonitor').hidden");
  ok('Settings: Class & children shows the class code and address, adds a child with a grade, renames and re-grades them, and removes them (two taps), all on the dashboard');

  // Activities & Reports: Market Dash runs in the dashboard, never "go elsewhere".
  await realClick(cdp, '#liveTabActivities');
  await realClick(cdp, '#liveDash');
  await chrome.waitFor(cdp, "!document.getElementById('liveDashPanel').hidden && /race\\.html\\?host=1&embed=1/.test(document.getElementById('liveDashFrame').getAttribute('src') || '')");
  await chrome.waitFor(cdp, "(function(){try{var d=document.getElementById('liveDashFrame').contentDocument;return d && /Host the class|Opening the class/.test(d.body.innerText);}catch(e){return false;}})()", 8000);
  await layoutCheck(cdp, 'dashboard Market Dash', {within: ['#liveDashPanel', '#liveDashFrame'], apart: [['.live-bar', '#liveDashPanel']]});
  await noScroll(cdp, 'dashboard Market Dash');
  await realClick(cdp, '#liveDashPanel .live-close');
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('liveDashFrame').hasAttribute('src')"), false, 'closing stops the race page');
  ok('Activities & Reports: Market Dash opens its host controls inside the dashboard (class address, racers, Start), and closes cleanly');

  // Clear data: only here, behind the teacher code, in a dialog (never window.prompt).
  await chrome.evaluate(cdp, "localStorage.setItem('puzzle1','<xml/>');localStorage.setItem('arcade_player','Kid');1");
  await realClick(cdp, '#liveTabSettings');
  await realClick(cdp, '#liveSettings');
  await chrome.waitFor(cdp, "!document.getElementById('liveSettingsPanel').hidden");
  await codeBoxOk(cdp, '#liveNewCode', 'new teacher code');
  await codeBoxOk(cdp, '#liveNewCode2', 'new teacher code again');
  await typeInto(cdp, '#liveNewCode', 'abc1');
  await typeInto(cdp, '#liveNewCode2', 'abc2');
  await realClick(cdp, '#liveSaveCode');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('liveCodeNote').textContent"), /not the same/);
  await realClick(cdp, '#liveProgressNav');
  await chrome.waitFor(cdp, "!document.getElementById('liveProgressPanel').hidden");
  await realClick(cdp, '#liveClearData');
  await chrome.waitFor(cdp, "document.getElementById('thinkaCodeDialog') && !document.getElementById('thinkaCodeDialog').hidden && document.getElementById('thinkaCodeInput')");
  await codeBoxOk(cdp, '#thinkaCodeInput', 'Clear data confirmation');
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('#thinkaCodeDialog [role=dialog]') !== null"), true);
  await typeInto(cdp, '#thinkaCodeInput', 'nope');
  await realClick(cdp, '#thinkaCodeOk');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('thinkaCodeMsg').textContent"), /Try again/);
  assert.strictEqual(await chrome.evaluate(cdp, "localStorage.getItem('puzzle1')"), '<xml/>', 'a wrong code clears nothing');
  await shot(cdp, 'ux-teacher-cleardata.png');
  await typeInto(cdp, '#thinkaCodeInput', 'thinka');
  await realClick(cdp, '#thinkaCodeOk');
  await chrome.waitFor(cdp, "/cleared/.test(document.getElementById('liveClearNote').textContent)");
  assert.deepStrictEqual(await chrome.evaluate(cdp, "[localStorage.getItem('puzzle1'), localStorage.getItem('arcade_player'), document.getElementById('liveGate').hidden]"),
      [null, null, true], 'the right code clears this laptop and the dashboard stays open');
  await layoutCheck(cdp, 'dashboard settings', {within: ['#liveProgressPanel', '#liveClearData', '#liveResetAll'], apart: [['.live-settings-card', '.live-settings-card']]});
  await realClick(cdp, '#liveTabToday');
  ok('Clear data is only on the Teacher Dashboard, behind the teacher code in a masked dialog: a wrong code clears nothing, the right one clears this laptop');

  // Old teacher pages land on the dashboard (meta refresh + JS + fallback link).
  for (const [page, hash, panel] of [['teacher.html', '#settings', 'liveSettingsPanel'], ['class.html', '#roster', 'liveRosterPanel'],
    ['facilitator.html', '#cue', '']]) {
    const html = read('appengine/' + page);
    assert.match(html, new RegExp('http-equiv="refresh" content="0; url=live\\.html' + hash + '"'), page + ' meta refresh');
    assert.match(html, new RegExp('href="live\\.html' + hash + '"'), page + ' fallback link');
    await go(cdp, base + '/' + page);
    await chrome.waitFor(cdp, `location.pathname === '/live.html' && location.hash === ${JSON.stringify(hash)}`, 6000);
    if (panel) {
      await chrome.waitFor(cdp, `!document.getElementById(${JSON.stringify(panel)}).hidden`, 6000);
    } else {
      await chrome.waitFor(cdp, "document.getElementById('liveGuide') && !document.getElementById('liveGuide').hidden", 6000);
    }
  }
  await go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online' && !document.getElementById('liveMonitor').hidden", 8000);
  ok('teacher.html, class.html and facilitator.html redirect into the Teacher Dashboard (settings, roster, cue card)');
  return {classId: classId, fridayId: friday.id};
}

// ---------------------------------------------------------------------------
// 2–4. The student hub lock.

async function playWeek1Exercise(cdp, base) {
  // Grades 1–3 play the Workshop Hunt in Phaser 3 (lessons/computer-phaser.js):
  // real canvas taps and drags, the same finishExercise hook.
  await go(cdp, base + '/lesson-play.html?week=1&fast=1&part=exercise');
  await chrome.waitFor(cdp, "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene') === 'hunt1'", 8000);
  await phaserHunt.playHunt(cdp);
}

async function studentHub(cdp, base, port, dataDir, ids) {
  // Locked by default: only this week's lesson.
  await signIn(cdp, base, CLASS, 'Amahle');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked'");
  let s = await hubState(cdp);
  assert.strictEqual(s.cards, 0, 'no game cards are stacked under the lesson on Home');
  assert.strictEqual(s.homeGames, 'yes', 'the one Games link shows the games are locked');
  assert.strictEqual(s.startVisible, true);
  assert.match(s.start, /^lesson-play\.html\?week=1&band=foundation&grade=2/, 'this week\'s lesson is the open path');
  // Extra-game progress for the boards and the report (as if played on another day).
  await chrome.evaluate(cdp, "(function(){for(var i=1;i<=10;i++)localStorage.setItem('bird'+i,'<xml/>');" +
    "['maze3d10','maze3d11','maze3d12'].forEach(function(k){localStorage.setItem(k,'1');});" +
    "localStorage.setItem('thinkaGame_race',JSON.stringify({races:2,best:2}));return 1;})()");
  assert.strictEqual(await flush(cdp), true);
  await chrome.evaluate(cdp, 'scrollTo(0,0);1');
  await layoutCheck(cdp, 'student hub locked', HUB_LAYOUT);
  await noScroll(cdp, 'student hub');
  const hubBits = await chrome.evaluate(cdp, `({
    strip: !!document.getElementById('termMap'),
    clear: /Clear data|Want to start over/.test(document.body.innerText) || !!document.getElementById('clearData'),
    facilitator: /facilitator/i.test(document.body.innerText),
    lessons: document.querySelector('.mp-stat[data-stat="lessons"] b').textContent,
    badges: document.querySelectorAll('.mp-badge').length,
    locked: document.querySelectorAll('.mp-badge.is-locked').length,
    board: document.getElementById('myProgressBoard').textContent,
    swap: /Play-Swap/.test(document.body.innerText)
  })`);
  assert.strictEqual(hubBits.strip, false, 'no W1–W8 strip on the student hub');
  assert.strictEqual(hubBits.clear, false, 'no Clear data on any student screen');
  assert.strictEqual(hubBits.facilitator, false, 'students only ever see "Teacher"');
  assert.strictEqual(hubBits.swap, false, 'no Play-Swap for students before two games are launched');
  assert.strictEqual(hubBits.lessons, '0 of 8', 'My Progress shows before the first badge');
  assert.strictEqual(hubBits.badges, 14, 'every badge has a card');
  assert.ok(hubBits.locked >= 12, 'badges still to find are calm silhouettes');
  assert.match(hubBits.board, /Grade 2 board/);
  // Zero flicker: polls (5 s), the lock check (0.8 s) and hover never rebuild My Progress.
  // Fresh load, let the first paint and the board lookup settle, then watch.
  await go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked' && document.querySelector('.mp-stat')", 8000);
  await chrome.sleep(3000);
  await chrome.evaluate(cdp, `(function(){
    var body = document.getElementById('myProgressBody');
    body.__keep = true;
    window.__mpMutations = 0;
    new MutationObserver(function(list){ window.__mpMutations += list.length; }).observe(body, {childList: true, subtree: true, attributes: true, characterData: true});
    return 1;
  })()`);
  const badge = await center(cdp, '.mp-badge.is-locked');
  await mouse(cdp, 'mouseMoved', badge.x, badge.y, 0);
  await chrome.sleep(6200);
  assert.deepStrictEqual(await chrome.evaluate(cdp, "[window.__mpMutations, document.getElementById('myProgressBody').__keep === true]"), [0, true],
      'My Progress was not rebuilt across a today poll, lock checks and a hover');
  await shot(cdp, 'ux-student-locked.png');
  ok('student home (Grade 2): this week\'s lesson is the one open path; one Games link says the games are locked');

  // The Games page: the same lock, a way back to the lesson, the Teacher pass.
  await go(cdp, base + '/games.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked'", 8000);
  s = await hubState(cdp);
  assert.strictEqual(s.lock, true, 'the lock card shows');
  assert.strictEqual(s.games, false, 'the other games are hidden');
  assert.strictEqual(s.vault, false, 'Laser Vault cannot be opened from the Games page');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('hubLockTitle').textContent"), /Lesson first/);
  assert.match(await chrome.evaluate(cdp, "document.getElementById('gamesLessonGo').getAttribute('href')"),
      /^lesson-play\.html\?week=1&band=foundation&grade=2/, 'the locked Games page sends the child to this week\'s lesson');
  await layoutCheck(cdp, 'games page locked', GAMES_LOCK_LAYOUT);
  await noScroll(cdp, 'games page locked');
  await shot(cdp, 'ux-student-games-locked.png');
  ok('Games page (Grade 2): every game waits behind one calm lock card with "Go to this week\'s lesson" and a Teacher pass button');

  // (c) The teacher code on the child's screen.
  await realClick(cdp, '#hubPassOpen');
  await codeBoxOk(cdp, '#hubPassCode', 'hub Teacher pass');
  assert.strictEqual(await chrome.evaluate(cdp, "document.activeElement && document.activeElement.id"), 'hubPassCode', 'the code box is ready to type');
  await typeInto(cdp, '#hubPassCode', 'nope');
  await realClick(cdp, '#hubPassGo');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('hubPassMsg').textContent"), /Try again/);
  assert.strictEqual((await hubState(cdp)).hub, 'locked', 'a wrong code keeps the games locked');
  await layoutCheck(cdp, 'games page code box', GAMES_LOCK_LAYOUT);
  await typeInto(cdp, '#hubPassCode', 'thinka');
  if (process.env.UX_DEBUG) {
    console.log(await chrome.evaluate(cdp, "JSON.stringify({v: document.getElementById('hubPassCode').value, pw: localStorage.getItem('thinkaTeacherPassword'), ok: ThinkaConfig.checkTeacherPassword(document.getElementById('hubPassCode').value), form: document.getElementById('hubPassForm').hidden, go: document.getElementById('hubPassGo').getBoundingClientRect().toJSON()})"));
  }
  await realClick(cdp, '#hubPassGo');
  if (process.env.UX_DEBUG) {
    console.log(await chrome.evaluate(cdp, "JSON.stringify({msg: document.getElementById('hubPassMsg').textContent, key: localStorage.getItem('thinkaHubPass_t1w1'), hub: document.body.getAttribute('data-hub'), errs: window.__errs})"));
  }
  s = await hubState(cdp);
  assert.strictEqual(s.hub, 'open');
  assert.strictEqual(s.open, 'code');
  assert.strictEqual(s.lock, false);
  assert.strictEqual(s.games, true);
  assert.strictEqual(s.vault, true, 'Laser Vault is open now');
  assert.match(s.chip, /Teacher pass · games open/);
  assert.strictEqual(await flush(cdp), true);
  assert.strictEqual(studentOf(dataDir, 'Amahle').progress.thinkaHubPass_t1w1, '1', 'the pass follows the child to the class hub');
  await chrome.evaluate(cdp, 'scrollTo(0,0);1');
  await layoutCheck(cdp, 'games page unlocked', {
    within: ['.hub-top', '.gm-head', '.gm-pills', '#hubGames'],
    apart: [['.hub-top', '.gm-head'], ['.thinka-card', '.thinka-card'], ['.hub-open-chip', '.gm-pills'], ['.gm-pill', '.gm-pill']],
    text: ['.hub-open-chip', '.thinka-card-name', '.gm-pill', '.gm-cta'],
  });
  await noScroll(cdp, 'games page unlocked');
  await shot(cdp, 'ux-student-unlocked.png');
  // Reloading keeps it open for the week, on the Games page and at Home.
  await go(cdp, base + '/games.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open'");
  assert.strictEqual((await hubState(cdp)).open, 'code');
  await go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open'");
  s = await hubState(cdp);
  assert.strictEqual(s.open, 'code');
  assert.strictEqual(s.homeGames, 'no', 'the Games link on Home is open too');
  ok('teacher code "thinka" typed on the child\'s screen opens the games (a wrong code does not), and it stays open for the week');
  await signOut(cdp);

  // (a) Finishing this week's lesson.
  await signIn(cdp, base, CLASS, 'Thabo');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked'");
  await chrome.evaluate(cdp, "localStorage.setItem('puzzle1','<xml/>');1");
  await playWeek1Exercise(cdp, base);
  assert.strictEqual(await flush(cdp), true);
  await go(cdp, base + '/games.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open'");
  s = await hubState(cdp);
  assert.strictEqual(s.open, 'lesson');
  assert.match(s.chip, /Lesson done · games open/);
  assert.strictEqual(s.games, true);
  ok('Thabo plays the Week 1 Workshop Hunt to the end (drag and tap rounds) and the Games page opens every game: Lesson done');
  await signOut(cdp);

  // (b) A games pass from the live board.
  await signIn(cdp, base, CLASS, 'Lerato');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked'");
  await chrome.evaluate(cdp, "(function(){localStorage.setItem('thinkaPref_showName','1');" +
    "[['keys_lessons',8],['keys_race',5],['keys_code',6],['reboot',10]].forEach(function(t){for(var i=1;i<=t[1];i++)localStorage.setItem(t[0]+i,'1');});" +
    "for(var j=1;j<=6;j++)localStorage.setItem('arcade_pop'+j,'1');return 1;})()");
  assert.strictEqual(await flush(cdp), true);
  const lerato = studentOf(dataDir, 'Lerato').id;
  await go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, `document.querySelector('.live-kid[data-student="${lerato}"]')`, 8000);
  assert.strictEqual(await chrome.evaluate(cdp, `document.querySelector('.live-kid[data-student="${studentOf(dataDir, 'Amahle').id}"] .live-open').textContent`),
      'Games open · Teacher code', 'the board shows who is open and why');
  await realClick(cdp, `.live-kid[data-student="${lerato}"]`);
  await chrome.waitFor(cdp, "!document.getElementById('liveDrawer').hidden");
  assert.match(await chrome.evaluate(cdp, "document.getElementById('liveDrawerOpen').textContent"), /locked/);
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('liveDrawerPass').textContent"), 'Give a games pass');
  await realClick(cdp, '#liveDrawerPass');
  await chrome.waitFor(cdp, `/Games pass/.test((document.querySelector('.live-kid[data-student="${lerato}"] .live-open')||{}).textContent||'')`, 8000);
  assert.deepStrictEqual(storeData(dataDir).classes[ids.classId].passes.students, [lerato]);
  await realClick(cdp, '#liveDrawerClose');
  await go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open'", 8000);
  assert.strictEqual((await hubState(cdp)).open, 'pass');
  ok('the facilitator taps Lerato on the live board, gives a games pass, and her hub opens: Teacher pass');
  await signOut(cdp);

  // Everyone at once, and back.
  await signIn(cdp, base, CLASS, 'Pieter');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked'");
  await chrome.evaluate(cdp, "(function(){for(var i=1;i<=4;i++)localStorage.setItem('bird'+i,'1');return 1;})()");
  assert.strictEqual(await flush(cdp), true);
  assert.strictEqual((await api(port, 'POST', '/class/api/classes/' + ids.classId + '/pass', {all: true})).ok, true);
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open'", 9000);
  assert.strictEqual((await hubState(cdp)).open, 'pass', 'the class-wide pass reaches an open hub within one poll');
  await api(port, 'POST', '/class/api/classes/' + ids.classId + '/pass', {all: false});
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked'", 9000);
  ok('Games pass for everyone opens every hub in the class within a poll, and taking it back locks them again');
  await signOut(cdp);

  // Sipho (Grade 5) opts in to names but is below Grade 7.
  await signIn(cdp, base, CLASS, 'Sipho');
  await chrome.evaluate(cdp, "(function(){localStorage.setItem('thinkaPref_showName','1');for(var i=1;i<=3;i++)localStorage.setItem('turtle'+i,'1');return 1;})()");
  assert.strictEqual(await flush(cdp), true);
  await signOut(cdp);

  // Catch-up: the class moves to Week 2; Amahle has not finished Week 1.
  await api(port, 'POST', '/class/api/classes/' + ids.classId + '/today', {term: 1, week: 2, part: 'hook', paused: false});
  await signIn(cdp, base, CLASS, 'Amahle');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-catchup') === '1'", 8000);
  const behind = await chrome.evaluate(cdp, `({
    kicker: document.getElementById('featuredKicker').textContent,
    name: document.getElementById('featuredName').textContent,
    then: document.getElementById('todayThen').textContent,
    start: document.getElementById('thinkaPlayNow').getAttribute('href'),
    label: document.getElementById('thinkaPlayNow').textContent,
    strip: !!document.getElementById('termMap'),
    lessons: document.querySelector('.mp-stat[data-stat="lessons"] b').textContent,
    hub: document.body.getAttribute('data-hub')
  })`);
  assert.strictEqual(behind.kicker, 'Finish Week 1 first');
  assert.match(behind.name, /^Week 1 · /);
  assert.match(behind.then, /^Then straight on to Week 2 · /);
  assert.match(behind.start, /^lesson-play\.html\?week=1&band=foundation&grade=2&then=2/);
  assert.match(behind.label, /Week 1/);
  assert.strictEqual(behind.strip, false);
  assert.strictEqual(behind.hub, 'locked', 'her Week 1 teacher pass does not open Week 2: last week\'s lesson comes first');
  await chrome.evaluate(cdp, 'scrollTo(0,0);1');
  await layoutCheck(cdp, 'student hub catch-up', {
    within: ['.hub-top', '#thinkaToday', '#thinkaPlayNow', '#todayThen', '#myProgress'],
    apart: [['#thinkaToday', '#myProgress'], ['#featuredKicker', '#featuredName'], ['#thinkaPlayNow', '#todayThen']],
    text: ['#thinkaPlayNow', '#featuredKicker', '#todayThen', '.mp-stat b'],
  });
  await shot(cdp, 'ux-student-catchup.png');
  ok('catch-up: the class is on Week 2, so Amahle\'s hub says "Finish Week 1 first", opens Week 1 with &then=2, and shows Week 2 is next');

  // Finishing Week 1 goes straight on to Week 2 (no Keep going card).
  await chrome.evaluate(cdp, "localStorage.setItem('thinkaLesson_t1w1_explainer','1');localStorage.setItem('thinkaLesson_t1w1_exercise','1');1");
  assert.strictEqual(await flush(cdp), true);
  await go(cdp, base + '/' + behind.start.replace(/&lang=[^&]*/, '') + '&fast=1');
  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('bonusNext') && /Week 2/.test(document.getElementById('bonusNext').textContent))", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('bonusNext') && /Week 2/.test(document.getElementById('bonusNext').textContent)", 8000);
  assert.strictEqual(await chrome.evaluate(cdp, "!!document.getElementById('bonusKeep')"), false, 'no Keep going detour while catching up');
  await chrome.waitFor(cdp, "/[?&]week=2(&|$)/.test(location.search) && location.pathname.indexOf('lesson-play.html') !== -1", 8000);
  await go(cdp, base + '/index.html');
  // The class week arrives with the first today poll.
  await chrome.waitFor(cdp, "document.body.getAttribute('data-catchup') === '' && /^Week 2 /.test(document.getElementById('featuredName').textContent)", 8000);
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('featuredKicker').textContent"), 'This week\'s lesson');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('featuredName').textContent"), /^Week 2 · /);
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.mp-stat[data-stat=\"lessons\"] b').textContent"), '1 of 8');
  ok('once Week 1 is finished the lesson goes straight on to Week 2, and the hub shows Week 2 with My Progress at 1 of 8');
  await signOut(cdp);
  await api(port, 'POST', '/class/api/classes/' + ids.classId + '/today', {term: 1, week: 1, part: 'hook', paused: false});
}

// ---------------------------------------------------------------------------
// Student hub screenshot for review: catch-up + lock + My Progress.

async function hubShot(cdp, base, port, ids) {
  await api(port, 'POST', '/class/api/classes/' + ids.classId + '/today', {term: 1, week: 2, part: 'hook', paused: false});
  // Pieter (Grade 8) never finished Week 1, so his hub shows the catch-up.
  await signIn(cdp, base, CLASS, 'Pieter');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-catchup') === '1' && document.body.getAttribute('data-hub') === 'locked'", 8000);
  await chrome.evaluate(cdp, 'scrollTo(0,0);1');
  await layoutCheck(cdp, 'v2 student hub', HUB_LAYOUT);
  await noScroll(cdp, 'v2 student hub');
  await chrome.sleep(400);
  await shot(cdp, 'v2-student-hub.png');
  ok('v2-student-hub.png: no W1–W8 strip, My Progress, "Finish Week 1 first" and the calm lock card, all on one 1366×768 screen');
  await signOut(cdp);
  await api(port, 'POST', '/class/api/classes/' + ids.classId + '/today', {term: 1, week: 1, part: 'hook', paused: false});
}

// ---------------------------------------------------------------------------
// Play-Swap appears only once two or more children launched a game.

async function playSwapGate(cdp, base, port) {
  const lab = (await api(port, 'POST', '/class/api/classes', {name: 'Launch Lab', grade: 5, day: 'Monday'}))['class'];
  const kids = [];
  for (const name of ['Ayanda', 'Bongi', 'Chris']) {
    kids.push((await api(port, 'POST', '/class/api/classes/' + lab.id + '/students', {firstName: name, surnameInitial: '', grade: 5})).student);
  }
  const tokens = [];
  for (const kid of kids) {
    tokens.push((await api(port, 'POST', '/class/api/signin', {classId: lab.id, studentId: kid.id})).token);
  }
  const cart = (title) => JSON.stringify({v: 2, title: title, launchedAt: 1772450000, theme: 'karoo-dusk', snapshot: {img: '', w: 240, h: 136}});
  const ready = async () => (await api(port, 'GET', '/class/api/today?token=' + encodeURIComponent(tokens[2]))).playswap.ready;
  await go(cdp, base + '/live.html');
  await teacherLogin(cdp, false);
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online'");
  await chrome.evaluate(cdp, `(function(){var p=document.getElementById('liveClassPick');p.value=${JSON.stringify(lab.id)};p.dispatchEvent(new Event('change'));return 1;})()`);
  await chrome.waitFor(cdp, "document.querySelectorAll('.live-kid').length === 3", 8000);
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('liveArcade').hidden"), true, 'no launched games: no Play-Swap');
  assert.strictEqual(await ready(), false);
  await api(port, 'PUT', '/class/api/progress', {token: tokens[0], changes: {thinkaCart_t1: cart('Dust Devil')}});
  await chrome.sleep(5600);
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('liveArcade').hidden"), true, 'one launched game: still no Play-Swap');
  assert.strictEqual(await ready(), false, 'laptops are not sent to Play-Swap with one game');
  assert.strictEqual((await api(port, 'POST', '/class/api/classes/' + lab.id + '/playswap', {action: 'start'})).ok, false);
  await api(port, 'PUT', '/class/api/progress', {token: tokens[1], changes: {thinkaCart_t1: cart('Bee Line')}});
  await chrome.waitFor(cdp, "!document.getElementById('liveArcade').hidden", 8000);
  assert.strictEqual(await ready(), true);
  await realClick(cdp, '#liveTabActivities');
  await realClick(cdp, '#liveArcade');
  await chrome.waitFor(cdp, "document.querySelectorAll('.live-cart').length === 2");
  await realClick(cdp, '#liveSwapStart');
  await chrome.waitFor(cdp, "/on · round 1/.test(document.getElementById('liveSwapState').textContent)", 6000);
  await layoutCheck(cdp, 'dashboard Play-Swap', {within: ['#liveArcadePanel', '#liveSwapStart'], apart: [['.live-bar', '#liveArcadePanel']]});
  await realClick(cdp, '#liveSwapStop');
  ok('Play-Swap stays hidden on the dashboard and for laptops with 0 or 1 launched games, and appears (and starts) once 2 children launched');
}

// ---------------------------------------------------------------------------
// Arcade: no "Who is playing?" for a signed-in child; Fill Jars fills.

async function arcadeFlow(cdp, base) {
  await signIn(cdp, base, CLASS, "Sipho");
  await go(cdp, base + "/arcade.html");
  await chrome.waitFor(cdp, "document.getElementById('arcadePlayerName') && document.getElementById('arcadePlayerName').textContent", 8000);
  const chip = await chrome.evaluate(cdp, "({text: document.getElementById('arcadePlayerName').textContent, disabled: document.getElementById('arcadePlayerName').disabled, ask: /Who is playing/.test(document.body.innerText)})");
  assert.deepStrictEqual(chip, {text: "Sipho", disabled: true, ask: false}, "Arcade knows who is playing");
  await go(cdp, base + "/arcade.html?zone=drag&level=1");
  await chrome.waitFor(cdp, "document.getElementById('arcadeStartButton')", 8000);
  await chrome.sleep(400);
  const unlockShown = "!!document.getElementById('teacherUnlockPassword') && document.getElementById('teacherUnlockPassword').offsetParent !== null && getComputedStyle(document.getElementById('teacherUnlockPassword')).visibility === 'visible'";
  if (await chrome.evaluate(cdp, unlockShown)) {
    await codeBoxOk(cdp, "#teacherUnlockPassword", "locked level dialog");
    await typeInto(cdp, "#teacherUnlockPassword", "nope");
    await realClick(cdp, "#teacherUnlockOk");
    assert.match(await chrome.evaluate(cdp, "document.getElementById('teacherUnlockError').textContent"), /Try again/);
    await typeInto(cdp, "#teacherUnlockPassword", "thinka");
    await realClick(cdp, "#teacherUnlockOk");
    await chrome.waitFor(cdp, "!(" + unlockShown + ")", 4000);
  }
  assert.match(await chrome.evaluate(cdp, "document.body.innerText"), /Bug Squash/i);
  await chrome.sleep(300);
  if (await chrome.evaluate(cdp, "!!document.getElementById('arcadeExplainGo') && document.getElementById('arcadeExplainGo').offsetParent !== null")) {
    await realClick(cdp, "#arcadeExplainGo");
    await chrome.sleep(300);
  }
  if (await chrome.evaluate(cdp, "!!document.getElementById('arcadeStartButton') && document.getElementById('arcadeStartButton').offsetParent !== null")) {
    await realClick(cdp, "#arcadeStartButton");
  }
  await chrome.waitFor(cdp, "window.ThinkaBugSquashPhaser && ThinkaBugSquashPhaser.current && ThinkaBugSquashPhaser.current.debug().active", 8000);
  await chrome.sleep(300);
  for (let i = 0; i < 4; i++) {
    await chrome.waitFor(cdp, "ThinkaBugSquashPhaser.current.debug().round === " + (i + 1), 5000);
    await chrome.sleep(100);
    const bugRow = await chrome.evaluate(cdp, "ThinkaBugSquashPhaser.current.debug().rows.find(function(r){ return r.isBug; })");
    assert.ok(bugRow, "Bug Squash round " + (i + 1) + " has a bug row");
    await cdp.send("Input.dispatchMouseEvent", {type: "mouseMoved", x: bugRow.x, y: bugRow.y});
    await cdp.send("Input.dispatchMouseEvent", {type: "mousePressed", x: bugRow.x, y: bugRow.y, button: "left", clickCount: 1});
    await cdp.send("Input.dispatchMouseEvent", {type: "mouseReleased", x: bugRow.x, y: bugRow.y, button: "left", clickCount: 1});
    await chrome.waitFor(cdp, "ThinkaBugSquashPhaser.current.debug().hits >= " + (i + 1), 5000);
  }
  await chrome.waitFor(cdp, "/Sipho/.test(localStorage.getItem(\"arcade_scores\") || \"\")", 5000);
  const end = await chrome.evaluate(cdp, "({text: document.body.innerText, scores: localStorage.getItem('arcade_scores') || ''})");
  assert.doesNotMatch(end.text, /Who is playing/, "no name prompt at the end of the round");
  assert.match(end.scores, /Sipho/, "the score is filed under the signed-in name");
  await noErrors(cdp, "arcade");
  ok("Arcade: signed-in Sipho is never asked Who is playing; Bug Squash runs in Phaser 3, squashes all 4 bugs, and files the score as Sipho");
  await signOut(cdp);
}

// ---------------------------------------------------------------------------
// Every teacher code box in the codebase (static audit).

function autofillAudit() {
  const files = [];
  (function walk(dir) {
    fs.readdirSync(dir, {withFileTypes: true}).forEach((d) => {
      const full = path.join(dir, d.name);
      if (d.isDirectory()) {
        if (!/^(third-party|generated|msg)$/.test(d.name)) walk(full);
      } else if (/\.(html|js)$/.test(d.name)) {
        files.push(full);
      }
    });
  })(path.join(ROOT, 'appengine'));
  const offenders = [];
  files.forEach((file) => {
    // Code only: comments that say "never type=password" are fine.
    const text = fs.readFileSync(file, 'utf8')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
    const rel = path.relative(ROOT, file);
    if (/type\s*=\s*["']password["']/.test(text)) offenders.push(rel + ': type=password');
    if (/window\.prompt\s*\(|[^.\w]prompt\s*\(\s*['"]/.test(text)) offenders.push(rel + ': prompt()');
  });
  assert.deepStrictEqual(offenders, [], 'no password fields and no prompt() anywhere: ' + offenders.join(' | '));
  const boxes = [
    // The games lock and its Teacher pass live on the Games page (Cycle 2).
    ['appengine/games.html', 'hubPassCode'], ['appengine/live.html', 'liveGateCode'], ['appengine/live.html', 'liveNewCode'],
    ['appengine/live.html', 'liveNewCode2'], ['appengine/lessons.html', 'notesPassword'], ['appengine/src/html.js', 'teacherUnlockPassword'],
  ];
  boxes.forEach(([rel, id]) => {
    const text = read(rel);
    const tag = (text.match(new RegExp('<input[^>]*id="' + id + '"[^>]*>')) || [''])[0];
    ['type="text"', 'autocomplete="off"', 'autocorrect="off"', 'autocapitalize="off"', 'spellcheck="false"', 'data-1p-ignore', 'data-lpignore="true"']
        .forEach((attr) => assert.ok(tag.indexOf(attr) !== -1, rel + ' #' + id + ' needs ' + attr));
    // Not inside a form: no <form> opens before it without closing.
    const before = text.slice(0, text.indexOf(tag));
    assert.ok(before.lastIndexOf('<form') <= before.lastIndexOf('</form>'), rel + ' #' + id + ' sits outside any form');
  });
  assert.match(read('appengine/common/teacher_code.js'), /-webkit-text-security:disc/);
  assert.match(read('appengine/src/lib-games.js'), /teacherCodeBox_/);
  assert.doesNotMatch(read('appengine/src/lib-dialogs.js'), /onsubmit/);
  ok('every teacher code box (hub pass, dashboard gate, new code, notes, locked-level dialog) is a masked text input outside any form; no password fields or prompt() anywhere');
}

// ---------------------------------------------------------------------------
// 5. Leaderboards.

async function leaderboards(cdp, base, port, dataDir, ids) {
  await api(port, 'POST', '/class/api/classes/' + ids.classId + '/boards', {mode: 'names'});
  const board = await api(port, 'GET', '/class/api/leaderboard');
  const students = storeData(dataDir).students;
  const seen = {};
  Object.keys(board.grades).forEach((g) => {
    board.grades[g].forEach((row) => {
      assert.strictEqual(students[row.id].grade, Number(g), students[row.id].firstName + ' only on the Grade ' + students[row.id].grade + ' board');
      assert.strictEqual(seen[row.id], undefined, 'nobody is on two boards');
      seen[row.id] = g;
    });
  });
  const name = (id) => students[id].firstName;
  assert.deepStrictEqual(board.grades['2'].map((r) => name(r.id)).sort(), ['Amahle', 'Thabo']);
  assert.deepStrictEqual(board.grades['8'].map((r) => name(r.id)), ['Lerato', 'Pieter']);
  assert.deepStrictEqual(board.grades['5'].map((r) => name(r.id)), ['Sipho']);
  const lerato = board.grades['8'][0];
  assert.strictEqual(lerato.name, 'Lerato M', 'Grade 8 who opted in shows a name');
  assert.strictEqual(board.grades['8'][1].name, '', 'Grade 8 who did not opt in stays a classmate');
  assert.strictEqual(board.grades['5'][0].name, '', 'Grade 5 never shows a name, even opted in');
  board.grades['2'].forEach((r) => assert.strictEqual(r.name, '', 'Grade 2 never shows a name'));
  assert.ok(lerato.trophies === 2 && lerato.stars === 7, 'Keys and Reboot trophies and an Arcade star count: ' + JSON.stringify(lerato));
  const one = await api(port, 'GET', '/class/api/leaderboard?classId=' + ids.fridayId);
  assert.deepStrictEqual(Object.values(one.grades).reduce((n, rows) => n + rows.length, 0), 0, 'a class filter keeps other classes off');
  ok('class hub leaderboard: one board per grade from lesson, bonus and extra-game points; Grade 2 and Grade 8 never mix; names only for opted-in Grades 7–9');

  // Inline on the Teacher Dashboard (Step 3): one board per grade.
  await go(cdp, base + '/live.html');
  await teacherLogin(cdp, false);
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online' && !document.getElementById('liveMonitor').hidden", 8000);
  await chrome.evaluate(cdp, `(function(){var p=document.getElementById('liveClassPick');p.value=${JSON.stringify(ids.classId)};p.dispatchEvent(new Event('change'));return 1;})()`);
  await chrome.waitFor(cdp, "document.querySelectorAll('.live-kid').length >= 5", 8000);
  await realClick(cdp, '#liveTabActivities');
  await realClick(cdp, '#liveBoardLink');
  await chrome.waitFor(cdp, "!document.getElementById('liveLeaderPanel').hidden && document.querySelectorAll('.live-lb-row').length > 0", 6000);
  await realClick(cdp, '.live-lb-tab[data-grade="8"]');
  const inline = await chrome.evaluate(cdp, `({tabs: document.querySelectorAll('.live-lb-tab').length,
    grades: Array.prototype.map.call(document.querySelectorAll('.live-lb-row'), function(r){ return r.getAttribute('data-grade'); }),
    names: Array.prototype.map.call(document.querySelectorAll('.live-lb-row strong'), function(r){ return r.textContent; })})`);
  assert.strictEqual(inline.tabs, 9);
  assert.deepStrictEqual(inline.grades, ['8', '8'], 'the Grade 8 board shows only Grade 8');
  assert.deepStrictEqual(inline.names, ['Lerato M', 'Pieter'], 'the teacher sees every name');
  await layoutCheck(cdp, 'dashboard leaderboards', {within: ['#liveLeaderPanel', '.live-lb-tab'], apart: [['.live-lb-tab', '.live-lb-tab'], ['.live-lb-row', '.live-lb-row']],
    text: ['.live-lb-tab', '.live-lb-row strong']});
  await noScroll(cdp, 'dashboard leaderboards');
  await shot(cdp, 'ux-teacher-leaderboards.png');
  ok('Activities & Reports: per-grade leaderboards open on the dashboard (nine grade tabs; Grade 8 shows only Grade 8)');

  // The full page still works for the projector or a child.
  await go(cdp, base + '/leaderboard.html?from=live&grade=8');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-board-source') === 'class' && document.querySelectorAll('.board-row').length === 2");
  const g8 = await chrome.evaluate(cdp, `({
    tabs: document.querySelectorAll('.board-tab').length,
    on: document.querySelector('.board-tab.is-on').getAttribute('data-grade'),
    grades: Array.prototype.map.call(document.querySelectorAll('.board-row'), function(r){ return r.getAttribute('data-grade'); }),
    names: Array.prototype.map.call(document.querySelectorAll('.board-row .board-name'), function(r){ return r.textContent; }),
    back: document.getElementById('boardBack').getAttribute('href')
  })`);
  assert.strictEqual(g8.tabs, 9, 'Grade 1 to Grade 9 tabs');
  assert.strictEqual(g8.on, '8');
  assert.deepStrictEqual(g8.grades, ['8', '8']);
  assert.deepStrictEqual(g8.names, ['Lerato M', 'Classmate']);
  assert.strictEqual(g8.back, 'live.html');
  await layoutCheck(cdp, 'leaderboard', {
    within: ['.board-bar', '.board-tabs', '.board-tab', '#boardPanel .board-row'],
    apart: [['.board-tab', '.board-tab'], ['.board-tabs', '#boardPanel'], ['.board-row', '.board-row'], ['.board-row > span', '.board-row > span']],
    text: ['.board-tab span', '.board-name', '.board-points', '.board-stat', '#boardBack'],
  });
  await shot(cdp, 'ux-leaderboard-grades.png');
  await realClick(cdp, '.board-tab[data-grade="2"]');
  const g2 = await chrome.evaluate(cdp, `({
    grades: Array.prototype.map.call(document.querySelectorAll('.board-row'), function(r){ return r.getAttribute('data-grade'); }),
    ids: Array.prototype.map.call(document.querySelectorAll('.board-row'), function(r){ return r.getAttribute('data-id'); }),
    text: document.getElementById('boardList').innerText
  })`);
  assert.deepStrictEqual(g2.grades, ['2', '2']);
  assert.strictEqual(g2.ids.indexOf(lerato.id), -1, 'the Grade 8 leader is not on the Grade 2 board');
  assert.doesNotMatch(g2.text, /Lerato|Pieter|Sipho/);
  ok('leaderboard page: nine grade tabs, the Grade 8 board shows only Grade 8 (opted-in name, others "Classmate"), the Grade 2 board only Grade 2');

  // A child sees their own row as "You".
  await signIn(cdp, base, CLASS, 'Amahle');
  await go(cdp, base + '/leaderboard.html');
  await chrome.waitFor(cdp, "document.querySelector('.board-tab.is-on') && document.querySelector('.board-row.is-you')");
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.board-tab.is-on').getAttribute('data-grade')"), '2', 'opens on the child\'s own grade');
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.board-row.is-you .board-name').textContent"), 'You');
  await go(cdp, base + '/index.html');
  // The old "More games" shelf (and its Leaderboard link) moved off Home;
  // My Progress links to the grade board.
  await chrome.waitFor(cdp, "document.getElementById('myProgressBoard') && document.getElementById('myProgressBoard').getBoundingClientRect().height > 0");
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('myProgressBoard').getAttribute('href')"), 'leaderboard.html');
  ok('signed in, the leaderboard opens on the child\'s grade and marks their row "You"; the hub links to it from My Progress');
  await signOut(cdp);
}

async function offlineBoard(cdp, staticBase) {
  await go(cdp, staticBase + '/leaderboard.html');
  await chrome.evaluate(cdp, "localStorage.clear();for(var i=1;i<=6;i++)localStorage.setItem('music'+i,'1');localStorage.setItem('turtle1','1');1");
  await go(cdp, staticBase + '/leaderboard.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-board-source') === 'local'");
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('boardPick').hidden"), true, 'offline with no grade, it asks which grade');
  await chrome.clickText(cdp, '#boardPickRow .tk-btn', 'Grade 3');
  await chrome.waitFor(cdp, "document.querySelector('.board-tab.is-on').getAttribute('data-grade') === '3' && document.querySelector('.board-row.is-you')");
  const off = await chrome.evaluate(cdp, `({
    rows: document.querySelectorAll('.board-row').length,
    grade: document.querySelector('.board-row').getAttribute('data-grade'),
    source: document.getElementById('boardSource').textContent,
    stored: JSON.parse(localStorage.getItem('thinkaBoard_local')).rows.laptop.grade
  })`);
  assert.strictEqual(off.rows, 1);
  assert.strictEqual(off.grade, '3');
  assert.strictEqual(off.stored, 3);
  assert.match(off.source, /This laptop only/);
  await realClick(cdp, '.board-tab[data-grade="8"]');
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelectorAll('.board-row').length"), 0, 'the Grade 3 laptop is not on the Grade 8 board');
  ok('offline (no Start Class): the leaderboard works from this laptop\'s own data, filed under the chosen grade only');
}

// ---------------------------------------------------------------------------
// 6. The parent report.

async function report(cdp, base, dataDir, ids) {
  const amahle = studentOf(dataDir, 'Amahle').id;
  await go(cdp, base + '/report.html?class=' + ids.classId);
  await chrome.waitFor(cdp, `document.querySelector('#report-${amahle} .report-game')`, 8000);
  const info = await chrome.evaluate(cdp, `(function(){
    var page = document.getElementById('report-${amahle}');
    var box = page.querySelector('.report-extra');
    return {
      head: box.querySelector('strong').textContent,
      text: box.innerText,
      games: Array.prototype.map.call(box.querySelectorAll('.report-game'), function(li){ return li.getAttribute('data-game'); }),
      page: page.innerText
    };
  })()`);
  assert.strictEqual(info.head, 'Extra-curricular games and challenges');
  assert.match(info.text, /Amahle earned 5 stars and 1 trophy in 3 extra games after finishing the weekly lessons\./);
  assert.match(info.text, /Bird: all 3 stars and a trophy, every level finished\./);
  assert.match(info.text, /Thinka Quest: 1 of 3 stars, 3 of 135 levels finished\./);
  assert.match(info.text, /Race: 1 of 3 stars, 2 of 5 races finished\./);
  assert.deepStrictEqual(info.games, ['quest', 'bird', 'race']);
  assert.doesNotMatch(info.text, /\b[A-Z]{2,}\b/, 'no acronyms in the extra games box');
  const plain = info.page.replace(/^thinka\./, '').replace(/Print this child \(2 pages\)/, '');
  assert.doesNotMatch(plain, /\b(Gr|e\.g\.|etc\.|WPM|CAT)\b/, 'no abbreviations on the page');
  assert.doesNotMatch(plain, /after-school/i);
  assert.match(plain, /Extra-curricular/);
  const thabo = studentOf(dataDir, 'Thabo').id;
  assert.match(await chrome.evaluate(cdp, `document.querySelector('#report-${thabo} .report-extra').innerText`), /Puzzle: all 3 stars and a trophy/);
  const sipho = studentOf(dataDir, 'Naledi');
  assert.ok(sipho, 'Friday child exists');
  await chrome.evaluate(cdp, 'scrollTo(0,0);1');
  await layoutCheck(cdp, 'report bar', {within: ['.report-bar', '.report-bar .tk-btn'], text: ['.report-bar .tk-btn', '.report-game-line'],
    apart: [['.report-bar > *', '.report-bar > *'], ['.report-game', '.report-game']]});
  await chrome.evaluate(cdp, `document.getElementById('report-${amahle}').scrollIntoView();scrollBy(0, 300);1`);
  await chrome.sleep(150);
  await layoutCheck(cdp, 'report extra games box', {within: ['#report-' + amahle + ' .report-extra'], apart: [['.report-game', '.report-game']]});
  await shot(cdp, 'ux-report-rewards.png');
  // Printed, page 1 still fits one A4 page with the new box.
  await cdp.send('Emulation.setEmulatedMedia', {media: 'print'});
  await chrome.sleep(150);
  const print = await chrome.evaluate(cdp, `(function(){
    var mm = 96 / 25.4;
    return Array.prototype.map.call(document.querySelectorAll('.report-page:not(.report-showcase)'), function(p){
      return {h: Math.round(p.getBoundingClientRect().height), limit: Math.round((297 - 28) * mm)};
    });
  })()`);
  await cdp.send('Emulation.setEmulatedMedia', {media: ''});
  print.forEach((p) => assert.ok(p.h <= p.limit, 'page 1 fits one A4 page in print: ' + p.h + ' > ' + p.limit));
  ok('parent report: extra-game stars and trophies in plain English under Extra-curricular games and challenges; page 1 still fits A4');
}

// ---------------------------------------------------------------------------
// 7. Grade 1 Week 1 "Build it" (straight from a lesson URL, nobody signed in).
// Week 1 now opens on Knowing Your Computer (test_lesson_gating.js); the
// Workshop "Build it" explainer still plays by module.

async function buildIt(cdp, base) {
  await go(cdp, base + '/lesson-play.html?week=1&grade=1&fast=1&stay=1');
  await chrome.evaluate(cdp, "localStorage.removeItem('thinkaLesson_t1w1_explainer');localStorage.removeItem('thinkaLesson_t1w1_exercise');1");
  await chrome.waitFor(cdp, "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene') === 'care' && document.querySelector('.kc-care')", 8000);
  await go(cdp, base + '/lesson-play.html?week=1&grade=1&module=computer&fast=1&stay=1');
  await chrome.waitFor(cdp, "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene') === 'wake'", 8000);
  const gate = await chrome.evaluate(cdp, `({
    maybe: document.documentElement.classList.contains('thinka-maybe-gate'),
    who: !!document.getElementById('thinkaWho') && !document.getElementById('thinkaWho').hidden,
    band: document.body.getAttribute('data-band')
  })`);
  assert.deepStrictEqual(gate, {maybe: false, who: false, band: 'foundation'}, 'a direct lesson URL with a grade opens with no sign-in');
  // The scene id is set before Phaser mounts the scene and its #xpWake
  // tap target, so wait for the button itself (it lost the race under load).
  await chrome.waitFor(cdp, "!!document.getElementById('xpWake')", 10000);
  await chrome.click(cdp, '#xpWake');
  await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden");
  await chrome.click(cdp, '#xpNext');
  await chrome.waitFor(cdp, "document.getElementById('xpRoot').getAttribute('data-scene') === 'build' && document.querySelector('.ws-guide-hand')", 6000);
  await chrome.sleep(900);
  const before = await chrome.evaluate(cdp, `(function(){
    function vis(el) { var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom <= innerHeight && r.right <= innerWidth; }
    var slots = Array.prototype.map.call(document.querySelectorAll('.ws-slot'), function(s){
      var shape = s.querySelector('.ws-slot-shape');
      return {id: s.getAttribute('data-slot'), dash: getComputedStyle(shape).strokeDasharray, glow: getComputedStyle(s.querySelector('.ws-slot-glow')).animationName,
        ghost: !!s.querySelector('.ws-slot-ghost'), visible: vis(shape)};
    });
    var chips = Array.prototype.map.call(document.querySelectorAll('.ws-chip'), function(c){
      var r = c.getBoundingClientRect();
      return {id: c.getAttribute('data-part'), art: !!c.querySelector('svg.ws-chip-art'), label: c.querySelector('.ws-chip-label').textContent,
        h: Math.round(r.height), w: Math.round(r.width), visible: vis(c)};
    });
    var hand = document.querySelector('.ws-guide-hand');
    var guide = document.querySelector('.ws-guide');
    return {
      slots: slots, chips: chips,
      realScreen: !!document.querySelector('.ws-part[data-part-art="screen"]'),
      realKeys: !!document.querySelector('.ws-part[data-part-art="keyboard"]'),
      guide: {from: guide.getAttribute('data-from'), to: guide.getAttribute('data-to'), anim: getComputedStyle(hand).animationName,
        path: !!guide.querySelector('.ws-guide-path path'), ring: !!guide.querySelector('.ws-guide-ring'), events: getComputedStyle(guide).pointerEvents},
      caption: document.getElementById('xpCaption').textContent
    };
  })()`);
  assert.deepStrictEqual(before.slots.map((s) => s.id), ['screen', 'keyboard'], 'two empty cut-outs: screen and keys');
  before.slots.forEach((s) => {
    assert.notStrictEqual(s.dash, 'none', s.id + ' slot is dashed');
    assert.strictEqual(s.glow, 'ws-slot-glow', s.id + ' slot glows');
    assert.strictEqual(s.ghost, true, s.id + ' slot shows a faint picture of the part');
    assert.strictEqual(s.visible, true, s.id + ' slot is on screen');
  });
  assert.strictEqual(before.realScreen, false, 'the laptop is not already complete');
  assert.strictEqual(before.realKeys, false);
  assert.deepStrictEqual(before.chips.map((c) => [c.id, c.art, c.label]), [['screen', true, 'Screen'], ['keyboard', true, 'Keys']],
      'each tile has a picture and a big label');
  before.chips.forEach((c) => {
    assert.ok(c.h >= 64 && c.w >= 140, c.id + ' tile is big: ' + c.w + 'x' + c.h);
    assert.strictEqual(c.visible, true);
  });
  assert.deepStrictEqual(before.guide, {from: 'screen', to: 'screen', anim: 'ws-guide-move', path: true, ring: true, events: 'none'},
      'a moving hand shows the first tile going to its slot');
  assert.strictEqual(before.caption, 'Build it');
  await layoutCheck(cdp, 'Grade 1 build scene', {
    within: ['.xp-bar', '.ws-stage', '.ws-side--bot', '.ws-bench', '.ws-side--tools', '.ws-chip', '.ws-laptop'],
    apart: [['.ws-side--bot', '.ws-bench'], ['.ws-bench', '.ws-side--tools'], ['.ws-chip', '.ws-chip'], ['.xp-bar', '.ws-stage'], ['#xpCaption', '.ws-stage']],
    text: ['.ws-chip-label', '.ws-prompt', '#xpCaption'],
  });
  await shot(cdp, 'ux-gr1-drag-part.png');
  ok('Grade 1 Build it before the first move: dashed glowing slots for Screen and Keys, picture tiles with big labels, and a moving hand from the Screen tile to its slot');

  // Tap the tile, then tap the laptop.
  await realClick(cdp, '.ws-chip[data-part="screen"]');
  const picked = await chrome.evaluate(cdp, `({
    guide: !!document.querySelector('.ws-guide'),
    pick: document.querySelector('.ws-chip[data-part="screen"]').classList.contains('is-pick'),
    ready: document.querySelector('.ws-slot[data-slot="screen"]').classList.contains('is-ready')
  })`);
  assert.deepStrictEqual(picked, {guide: false, pick: true, ready: true}, 'the first tap hides the guide, picks the tile and lights its slot');
  await realClick(cdp, '.ws-slot[data-slot="screen"]');
  await chrome.waitFor(cdp, "document.querySelector('.ws-placed[data-part-art=\"screen\"]')");
  const tapped = await chrome.evaluate(cdp, `({
    slot: !!document.querySelector('.ws-slot[data-slot="screen"]'),
    snap: getComputedStyle(document.querySelector('.ws-placed[data-part-art="screen"]')).animationName,
    chip: document.querySelector('.ws-chip[data-part="screen"]').disabled,
    placed: document.getElementById('xpRoot').getAttribute('data-placed')
  })`);
  assert.deepStrictEqual(tapped, {slot: false, snap: 'ws-snap', chip: true, placed: 'screen'}, 'tap-then-tap snaps the real screen into the laptop');
  ok('tap the Screen tile, then tap its slot: the illustrated screen snaps into the laptop');

  // Drag the Keys tile, dropping a little outside the slot (forgiving).
  const from = await center(cdp, '.ws-chip[data-part="keyboard"]');
  const slot = await center(cdp, '.ws-slot[data-slot="keyboard"]');
  const to = {x: Math.round(slot.left - 14), y: slot.y};
  await realDrag(cdp, from, to, async () => {
    const mid = await chrome.evaluate(cdp, `({
      ghost: !!document.querySelector('.ws-chip-ghost'),
      over: document.querySelector('.ws-slot[data-slot="keyboard"]').classList.contains('is-over'),
      match: document.querySelector('.ws-slot[data-slot="keyboard"]').classList.contains('is-match'),
      lifted: document.querySelector('.ws-chip[data-part="keyboard"]').classList.contains('is-lifted')
    })`);
    assert.deepStrictEqual(mid, {ghost: true, over: true, match: true, lifted: true}, 'while dragging, the target slot lights up');
  });
  await chrome.waitFor(cdp, "document.querySelector('.ws-placed[data-part-art=\"keyboard\"]') && !document.getElementById('xpNext').hidden");
  const dragged = await chrome.evaluate(cdp, `({
    slots: document.querySelectorAll('.ws-slot').length,
    ghost: !!document.querySelector('.ws-chip-ghost'),
    placed: document.getElementById('xpRoot').getAttribute('data-placed'),
    build: document.getElementById('xpRoot').getAttribute('data-build')
  })`);
  assert.deepStrictEqual(dragged, {slots: 0, ghost: false, placed: 'screen,keyboard', build: 'done'});
  ok('drag the Keys tile onto the laptop (even a near miss): the keys snap in and the scene is done');
  await noErrors(cdp, 'build it');

  // Wrong slot: a gentle try-again, nothing placed.
  await go(cdp, base + '/lesson-play.html?week=1&grade=1&module=computer&fast=1&stay=1');
  await chrome.waitFor(cdp, "document.getElementById('xpRoot').getAttribute('data-scene') === 'wake'", 8000);
  // The scene id is set before Phaser mounts the scene and its #xpWake
  // tap target, so wait for the button itself (it lost the race under load).
  await chrome.waitFor(cdp, "!!document.getElementById('xpWake')", 10000);
  await chrome.click(cdp, '#xpWake');
  await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden");
  await chrome.click(cdp, '#xpNext');
  await chrome.waitFor(cdp, "document.getElementById('xpRoot').getAttribute('data-scene') === 'build' && document.querySelector('.ws-guide')");
  await realClick(cdp, '.ws-chip[data-part="keyboard"]');
  await realClick(cdp, '.ws-slot[data-slot="screen"]');
  const wrong = await chrome.evaluate(cdp, `({
    placed: document.getElementById('xpRoot').getAttribute('data-placed'),
    slots: document.querySelectorAll('.ws-slot').length,
    hint: document.getElementById('xpHint').textContent
  })`);
  assert.deepStrictEqual(wrong, {placed: null, slots: 2, hint: 'Try again'}, 'a wrong slot is a soft try again');
  ok('a tile on the wrong slot is a soft "Try again" and nothing snaps in');
}

// ---------------------------------------------------------------------------

function copyAudit() {
  const studentFiles = ['appengine/leaderboard.html', 'appengine/index.html', 'appengine/index/hub.js', 'appengine/playswap.html',
    'appengine/playswap.js', 'appengine/bonus.html', 'appengine/arcade/src/levels.js', 'appengine/arcade/src/main.js', 'appengine/race/client.js',
    'appengine/reboot/main.js', 'appengine/common/class_sync.js', 'appengine/common/class_signin.js', 'appengine/lessons/launch-bank.js',
    'appengine/lessons/rush.js', 'appengine/lessons/bench.js', 'appengine/lessons/computer-phaser.js',
    'appengine/lessons/basics.js', 'appengine/lessons/lessons.js', 'appengine/lessons.html', 'appengine/common/lesson_gate.js',
    'appengine/arcade/src/pop-phaser.js', 'appengine/common/thinka-phaser.js'];
  const hits = [];
  studentFiles.forEach((rel) => {
    read(rel).split('\n').forEach((line, i) => {
      // Strings only: identifiers like unlockedBy === 'facilitator' and page regexps are not copy.
      const strings = line.match(/'[^']*'|"[^"]*"|`[^`]*`|>[^<]+</g) || [];
      strings.forEach((str) => {
        if (/facilitator/i.test(str) && !/\.html|unlockedBy/.test(str)) hits.push(rel + ':' + (i + 1) + ' ' + str.slice(0, 60));
      });
    });
  });
  assert.deepStrictEqual(hits, [], 'students only ever see "Teacher": ' + hits.join(' | '));
  ok('no "facilitator" on any student-facing screen (hub, leaderboard, Play-Swap, Arcade, Race, Reboot, lessons)');
}

async function main() {
  pureChecks();
  autofillAudit();
  copyAudit();
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-ux-'));
  const port = await freePort();
  const staticPort = await freePort();
  let hub = null;
  let stat = null;
  let browser = null;
  try {
    hub = await startHub(port, dataDir);
    stat = await startStatic(staticPort);
    const base = 'http://127.0.0.1:' + port;
    browser = await chrome.launchChrome(W, H);
    const cdp = browser.cdp;
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source:
      'window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e)+" @ "+(e.filename||"")+":"+(e.lineno||""));});'});
    await cdp.send('Emulation.setEmulatedMedia', {media: '', features: [{name: 'prefers-reduced-motion', value: 'no-preference'}]});
    const ids = await facilitator(cdp, base, port, dataDir);
    // Cycle 8: Start Today's Lesson put the class in the teaching phase
    // (students wait on "Eyes up"). The Teacher has finished teaching but
    // not opened the lesson yet, so children can use Home and Games.
    for (const row of (await api(port, 'GET', '/class/api/classes')).classes || []) {
      if (row.today && row.today.phase === 'teach') {
        await api(port, 'POST', '/class/api/classes/' + row.id + '/today', {phase: 'activity'});
      }
    }
    await studentHub(cdp, base, port, dataDir, ids);
    await leaderboards(cdp, base, port, dataDir, ids);
    await report(cdp, base, dataDir, ids);
    await hubShot(cdp, base, port, ids);
    await arcadeFlow(cdp, base);
    await playSwapGate(cdp, base, port);
    await buildIt(cdp, base);
    await offlineBoard(cdp, 'http://127.0.0.1:' + staticPort);
  } finally {
    if (browser) await browser.close();
    if (hub) hub.kill('SIGKILL');
    if (stat) stat.kill('SIGKILL');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
  console.log('\n' + passed + ' tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
