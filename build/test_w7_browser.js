#!/usr/bin/env node
/**
 * Week 7 (t1w7, module tides) end to end on the class hub at 1366×768.
 *
 * A Grade 5 child (Arcade Crew) taps where the pattern starts again and
 * folds twelve blocks into repeat 3 (free purple slips first), matches the
 * lighthouse jobs to repeat, forever and every 2 s, then solves three
 * Tidepool Coast loop puzzles built from Studio Blocks (one failed run in
 * purple, one "repeating chunk" hint, a repeat with move n, crab waves and
 * a forever loop), then makes the creative choice: the spawn rhythm
 * (sooner, in bursts), a wave-pattern twist, and a pixel of frame 2 of the
 * hero's walk, with a live preview of their own W5 Level 1. Save → cart
 * v0.3.
 * A Grade 8 child (Studio Crew) watches TIC() run 30 times a second, picks
 * the loop condition that draws all ten crabs (the off-by-one crash is
 * free), writes timed spawns capped by their W1 machine (one failed check
 * over MAX, a refused while loop, a hint) and a collect loop with the
 * collision view on, runs the CAT Desk Survey Loop in Signal OS (one
 * wrong judgement, cleaning, COUNTIF, AVERAGE, a bar chart, a decision),
 * then sets the spawn rhythm and a combo twist in code; the survey's
 * decision sets the starting rhythm. Save → cart v0.3, thinkaCat_t1.info.
 * Real keyboard and mouse events through CDP.
 *
 * Checks: Grade 6 gets the Arcade Crew and Grade 7 the Studio Crew, Grades
 * 1–3 keep the loops lesson, no Next button, purple (never red) mistakes,
 * nothing clipped or scrolling at 1366×768 on every screen for Gr 4–9 (and
 * the overtime screens), the badge toast never covers a primary control
 * on any of them, and progress, metrics, personal bests, CAT stars and the
 * v0.3 cart reach the hub.
 * Screenshots: $THINKA_SHOTS (default /Users/malcolmk/Development/thinka-gr49-shots)
 *   w7-gr5.png, w7-gr5-twist.png, w7-gr8.png, w7-gr8-survey.png and stage shots.
 * Run: CHROME=/path/to/chrome node build/test_w7_browser.js
 */
'use strict';

const assert = require('assert');
const {spawn} = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const chrome = require('./chrome_cdp.js');

const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.THINKA_SHOTS || '/Users/malcolmk/Development/thinka-gr49-shots';
const W = 1366;
const H = 768;
const BRICK = 'rgb(217, 63, 76)';
let passed = 0;

function ok(name) {
  passed++;
  console.log('ok  ' + name);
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

function startHub(port, dataDir) {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [
      path.join(ROOT, 'build', 'serve.py'),
      '--bind', '127.0.0.1',
      '--port', String(port),
      '--root', path.join(ROOT, 'appengine'),
    ], {
      cwd: ROOT,
      env: Object.assign({}, process.env, {PYTHONUNBUFFERED: '1', THINKA_DATA_DIR: dataDir}),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('hub did not start\n' + log));
    }, 10000);
    function take(chunk) {
      log += chunk.toString();
      if (log.indexOf('Thinka hub:') !== -1) {
        clearTimeout(timer);
        resolve(proc);
      }
    }
    proc.stdout.on('data', take);
    proc.stderr.on('data', take);
    proc.on('exit', (code) => {
      if (code) {
        clearTimeout(timer);
        reject(new Error('hub exited ' + code + '\n' + log));
      }
    });
  });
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

function progressOf(dataDir, firstName) {
  const data = JSON.parse(fs.readFileSync(path.join(dataDir, 'thinka-class.json'), 'utf8'));
  const student = Object.values(data.students).find((s) => s.firstName === firstName);
  return (student && student.progress) || {};
}

// ---------------------------------------------------------------------------
// Real input through CDP.

async function mouse(cdp, type, x, y, opts) {
  const o = opts || {};
  await cdp.send('Input.dispatchMouseEvent', {
    type: type, x: x, y: y,
    button: o.button || (type === 'mouseMoved' && !o.buttons ? 'none' : 'left'),
    buttons: o.buttons != null ? o.buttons : (type === 'mousePressed' ? 1 : 0),
    clickCount: o.clickCount || (type === 'mouseMoved' ? 0 : 1),
    modifiers: o.modifiers || 0,
  });
}

async function click(cdp, x, y, opts) {
  await mouse(cdp, 'mouseMoved', x, y);
  await mouse(cdp, 'mousePressed', x, y, opts);
  await mouse(cdp, 'mouseReleased', x, y, Object.assign({}, opts || {}, {buttons: 0}));
}

async function stroke(cdp, key) {
  const named = {Enter: 13, Escape: 27, Delete: 46};
  const vk = named[key];
  const base = {key: key, code: key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk};
  await cdp.send('Input.dispatchKeyEvent', Object.assign({type: 'rawKeyDown'}, base));
  await cdp.send('Input.dispatchKeyEvent', Object.assign({type: 'keyUp'}, base));
}

async function centre(cdp, selector) {
  const box = await chrome.evaluate(cdp, `(function(){var el=document.querySelector(${JSON.stringify(selector)});` +
    `if(!el)return null;var r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};})()`);
  if (!box) throw new Error('missing ' + selector);
  return box;
}

async function tap(cdp, selector, opts) {
  const p = await centre(cdp, selector);
  await click(cdp, p.x, p.y, opts);
}

async function scene(cdp, id, timeout) {
  try {
    await chrome.waitFor(cdp, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')===${JSON.stringify(id)} && document.querySelector('.td-app')`, timeout || 8000);
  } catch (err) {
    const at = await chrome.evaluate(cdp, "JSON.stringify({scene: document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene'), " +
      "url: location.pathname + location.search, text: document.body.innerText.slice(0, 160)})");
    throw new Error('waiting for scene ' + id + ', on ' + at);
  }
  await chrome.sleep(140);
}

/** Nothing critical leaves the 1366×768 frame or its card, and the page never scrolls. */
async function checkLayout(cdp, label) {
  const report = await chrome.evaluate(cdp, `(function(){
    var bad = [];
    var doc = document.documentElement;
    if (doc.scrollHeight > ${H} + 1) bad.push('page scrolls vertically: ' + doc.scrollHeight);
    if (doc.scrollWidth > ${W} + 1) bad.push('page scrolls sideways: ' + doc.scrollWidth);
    var app = document.querySelector('.td-app');
    if (!app) return ['no lesson app'];
    var ar = app.getBoundingClientRect();
    if (ar.bottom > ${H} + 1 || ar.right > ${W} + 1) bad.push('app outside frame');
    document.querySelectorAll('.td-app [data-critical]').forEach(function(el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var name = (el.id || el.getAttribute('data-add') || el.getAttribute('data-twist') || el.getAttribute('data-pick') || el.getAttribute('data-loop') ||
        el.getAttribute('data-tap') || el.className.baseVal || el.className || el.tagName) + '';
      if (r.top < -1 || r.left < -1 || r.bottom > ${H} + 1 || r.right > ${W} + 1) bad.push('off frame: ' + name);
      var card = el.parentElement && el.parentElement.closest('.pr-card, .os-win, .kl-desk');
      if (card) {
        var c = card.getBoundingClientRect();
        if (r.top < c.top - 2 || r.bottom > c.bottom + 2 || r.left < c.left - 2 || r.right > c.right + 2) {
          bad.push('clipped by its card: ' + name + ' ' + Math.round(r.bottom) + '>' + Math.round(c.bottom));
        }
      }
    });
    document.querySelectorAll('.kl-left .pr-card, .kl-right .pr-card, .kl-centre > .pr-card').forEach(function(card) {
      if (card.scrollHeight > card.clientHeight + 2) bad.push('card overflows: ' + card.className + ' ' + card.scrollHeight + '>' + card.clientHeight);
      if (card.scrollWidth > card.clientWidth + 2) bad.push('card overflows sideways: ' + card.className + ' ' + card.scrollWidth + '>' + card.clientWidth);
    });
    document.querySelectorAll('.rt-progwrap, .rt-editor, .rt-boardwrap, .td-viewwrap, .pl-simwrap, .os-body, .td-strip, .td-foldbox, .td-loopblocks, .td-qlist, .td-sheetcols').forEach(function(el) {
      if (el.scrollHeight > el.clientHeight + 2) bad.push('clipped inside: ' + el.className + ' ' + el.scrollHeight + '>' + el.clientHeight);
      if (el.scrollWidth > el.clientWidth + 2) bad.push('clipped sideways inside: ' + el.className + ' ' + el.scrollWidth + '>' + el.clientWidth);
    });
    document.querySelectorAll('.td-strip .rt-block, .td-program .rt-block, .td-choice, .td-pick, .pl-choice').forEach(function(el) {
      if (el.scrollWidth > el.clientWidth + 2) bad.push('text cut: ' + (el.textContent || '').trim().slice(0, 24));
    });
    var rows = document.querySelectorAll('.td-program > li');
    var wrap = document.querySelector('.td-progwrap');
    if (rows.length && wrap && rows[rows.length - 1].getBoundingClientRect().bottom > wrap.getBoundingClientRect().bottom + 1) bad.push('last row hidden under the program box');
    var stage = document.querySelector('.kl-stage').getBoundingClientRect();
    var status = document.querySelector('.kl-status').getBoundingClientRect();
    if (status.bottom > ${H} + 1) bad.push('status strip below the frame');
    if (stage.bottom > status.top + 1) bad.push('stage runs under the status strip');
    var next = document.getElementById('xpNext');
    if (next && !next.hidden && next.offsetParent) bad.push('Next button showing (no tap-through)');
    return bad;
  })()`);
  assert.deepStrictEqual(report, [], label + ': ' + report.join('; '));
}

/** A real "New badge" toast (.badge-toast) never touches a primary control or a [data-critical] element. */
async function checkToast(cdp, label) {
  await chrome.waitFor(cdp, 'window.ThinkaRewards && ThinkaRewards.showToast && ThinkaRewards.AVOID', 8000);
  await chrome.evaluate(cdp, "ThinkaRewards.showToast('typing-speed')");
  await chrome.waitFor(cdp, "(function(){var t=document.querySelector('.badge-toast');" +
    "return t&&!t.hidden&&getComputedStyle(t).visibility!=='hidden'&&t.getBoundingClientRect().width>0;})()", 5000);
  await chrome.sleep(320);
  const report = await chrome.evaluate(cdp, `(function(){
    var t = document.querySelector('.badge-toast');
    var tr = t.getBoundingClientRect();
    var hits = [];
    document.querySelectorAll(ThinkaRewards.AVOID + ', [data-critical], .pr-go, button').forEach(function(el) {
      if (t.contains(el)) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (tr.left < r.right && tr.right > r.left && tr.top < r.bottom && tr.bottom > r.top) {
        hits.push((el.id || el.className.baseVal || el.className || el.tagName) + '');
      }
    });
    return {hits: hits, slot: t.getAttribute('data-slot'), events: getComputedStyle(t).pointerEvents};
  })()`);
  assert.deepStrictEqual(report.hits, [], label + ': toast at ' + report.slot + ' covers ' + report.hits.join(', '));
  assert.strictEqual(report.events, 'none');
  await chrome.evaluate(cdp, "(function(){var t=document.querySelector('.badge-toast');t.hidden=true;})()");
  return report;
}

async function oopsColour(cdp) {
  return chrome.evaluate(cdp, "getComputedStyle(document.getElementById('tdOops')).color");
}

async function textOf(cdp, selector) {
  return chrome.evaluate(cdp, `document.querySelector(${JSON.stringify(selector)}).textContent.replace(/\\u00a0/g, ' ')`);
}

async function peek(cdp, expr) {
  return chrome.evaluate(cdp, `JSON.parse(JSON.stringify((function(r){return ${expr};})(ThinkaTides.peek())))`);
}

async function signIn(cdp, base, className, name) {
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body && (document.body.innerText.indexOf('Your class') !== -1 || document.body.innerText.indexOf('Tap your name') !== -1)");
  if (await chrome.evaluate(cdp, "document.body.innerText.indexOf('Your class') !== -1")) {
    await chrome.clickText(cdp, '[data-class]', className);
  }
  await chrome.waitFor(cdp, 'document.body.innerText.indexOf(' + JSON.stringify(name) + ') !== -1');
  await chrome.clickText(cdp, '[data-student]', name);
  await chrome.waitFor(cdp, "document.getElementById('whoYes')");
  await chrome.click(cdp, '#whoYes');
  await chrome.waitFor(cdp, "window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.token");
}

async function signOut(cdp) {
  await chrome.evaluate(cdp, 'ThinkaClass.signOut && ThinkaClass.signOut()');
  await chrome.sleep(200);
}

async function flush(cdp) {
  return chrome.evaluate(cdp, 'new Promise(function(r){ThinkaClass.flushNow(function(ok){r(!!ok);});})');
}

async function shot(cdp, name) {
  // Badge toasts come and go; keep them out of the review shots.
  await chrome.evaluate(cdp, "(function(){var t=document.querySelector('.badge-toast');if(t)t.hidden=true;" +
    "var b=document.getElementById('thinkaBadgeToast');if(b)b.hidden=true;return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

/** Type into a field the way a child does: focus, select what is there, type. */
async function typeInto(cdp, selector, text) {
  await chrome.evaluate(cdp, `(function(){var c=document.querySelector(${JSON.stringify(selector)});c.focus();c.select();return 1;})()`);
  await cdp.send('Input.insertText', {text: text});
  await chrome.sleep(80);
}

/** The child's W1–W6 cart: theme, title, machine, Level 1 and W6 rules. */
async function seedCart(cdp, base, theme, title, starter, machine) {
  await chrome.go(cdp, base + '/lesson-play.html?week=7&fast=1');
  await chrome.waitFor(cdp, 'window.ThinkaCart && window.RouteBank && document.querySelector(".td-app")', 10000);
  await chrome.evaluate(cdp, `(function(){ThinkaCart.setTheme(${JSON.stringify(theme)});ThinkaCart.patch('title',${JSON.stringify(title)});` +
    `ThinkaCart.patch('machine',${JSON.stringify(machine)});` +
    `var t=RouteBank.starterTiles(${JSON.stringify(starter)});ThinkaCart.patch('level',RouteBank.cartLevel(t,${JSON.stringify(theme)},'own:starter:${starter}',RouteBank.mapCheck(t)));` +
    `ThinkaCart.patch('rules',{win:'survive',enemy:'chase',points:25,combo:null,powerUp:'shield-1',timerSec:20,from:'own',setAt:1772450000});` +
    `ThinkaCart.version('v0.1',5);ThinkaCart.version('v0.2',6);return true;})()`);
  await chrome.go(cdp, base + '/lesson-play.html?week=7&fast=1');
}

// ---------------------------------------------------------------------------
// Studio Blocks helpers.

async function setStepper(cdp, readSel, upSel, downSel, n) {
  for (let k = 0; k < 14; k++) {
    const cur = Number(await textOf(cdp, readSel));
    if (cur === n) return;
    await tap(cdp, cur < n ? upSel : downSel);
  }
  throw new Error('could not set ' + readSel + ' to ' + n);
}

/** Tap the palette to build a tide plan (a tree): loops take the caret inside, the end cap takes it out. */
async function buildProgram(cdp, program, prefix) {
  for (let i = 0; i < program.length; i++) {
    const b = program[i];
    const p = prefix === undefined || prefix === '' ? String(i) : prefix + '.' + i;
    if (b.op === 'repeat') {
      await setStepper(cdp, '#tdR', '#tdRUp', '#tdRDown', b.times);
      await tap(cdp, '[data-add="repeat"]');
      await buildProgram(cdp, b.body, p);
      await tap(cdp, '[data-cap="' + p + '"]');
    } else if (b.op === 'forever') {
      await tap(cdp, '[data-add="forever"]');
      await buildProgram(cdp, b.body, p);
      await tap(cdp, '[data-cap="' + p + '"]');
    } else if (b.op === 'move' && b.n > 1) {
      await setStepper(cdp, '#tdN', '#tdNUp', '#tdNDown', b.n);
      await tap(cdp, '[data-add="moveN"]');
    } else {
      await tap(cdp, '[data-add="' + b.op + '"]');
    }
  }
}

async function parPlan(cdp, index) {
  return peek(cdp, 'r.tides[' + index + '].program');
}

// ---------------------------------------------------------------------------
// Grade 5 · Arcade Crew.

async function playGrade5(cdp, base, dataDir) {
  await seedCart(cdp, base, 'tidepool-coral', 'Shell Shock', 'switchback', {cpu: 4, ramGb: 8, maxEntities: 24});

  // Explore 1: spot where the pattern starts again (a wrong tap is purple and free), then the count.
  await scene(cdp, 'chunk');
  assert.match(await textOf(cdp, '#tdCrew'), /Gr 5 · Arcade Crew/);
  await checkLayout(cdp, 'gr5 chunk');
  await tap(cdp, '[data-tap="2"]');
  await chrome.waitFor(cdp, "document.getElementById('tdOops').textContent.length > 0", 3000);
  assert.match(await textOf(cdp, '#tdOops'), /pattern starts with move, turn left/);
  assert.notStrictEqual(await oopsColour(cdp), BRICK, 'mistakes are purple, never red');
  await tap(cdp, '[data-tap="4"]');
  await chrome.waitFor(cdp, "!!document.querySelector('[data-times=\"3\"]')", 3000);
  assert.ok(await chrome.evaluate(cdp, "document.querySelectorAll('.td-strip .is-chunk').length === 4"), 'the first chunk lights up');
  await tap(cdp, '[data-times="2"]');
  await chrome.waitFor(cdp, "/stop short/.test(document.getElementById('tdOops').textContent)", 3000);
  assert.strictEqual(await peek(cdp, 'r.wrong'), 0, 'an explore slip never counts as wrong');
  await tap(cdp, '[data-times="3"]');
  await chrome.waitFor(cdp, "!!document.querySelector('.td-foldbox .td-loophead')", 3000);
  assert.match(await textOf(cdp, '.td-foldbox'), /repeat\s*3\s*times/);
  await shot(cdp, 'w7-gr5-chunk.png');

  // Explore 2: count or forever? One free wrong loop, then the three jobs.
  await scene(cdp, 'beam', 10000);
  await checkLayout(cdp, 'gr5 beam');
  await tap(cdp, '[data-card="sweep"][data-loop="repeat"]');
  await chrome.waitFor(cdp, "/beam all night/.test(document.getElementById('tdOops').textContent)", 3000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await tap(cdp, '[data-card="sweep"][data-loop="forever"]');
  await tap(cdp, '[data-card="horn"][data-loop="repeat"]');
  await tap(cdp, '[data-card="crab"][data-loop="every"]');
  await chrome.sleep(300);
  await shot(cdp, 'w7-gr5-beam.png');
  ok('Gr 5 explore: tap where the pattern starts again and fold 12 blocks into repeat 3, then repeat / forever / every 2 s (free purple slips)');

  // Tide 1: one failed run (a wrong attempt, in purple), then the par plan with Enter.
  await scene(cdp, 'tide1', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  ok('the explore flows straight into the Tidepool Coast puzzles with no tap-through');
  await checkLayout(cdp, 'gr5 tide 1');
  const t1 = await peek(cdp, '(function(p){return {w:p.level.w,h:p.level.h,par:p.par,cap:p.cap,introduces:p.introduces,loopFree:p.loopFree};})(r.tides[0])');
  assert.deepStrictEqual([t1.w, t1.h, t1.cap - t1.par, t1.introduces], [10, 7, 2, 'repeat-move-n'], 'Gr 5: 10×7, slack 2, move n in a repeat first');
  assert.ok(t1.loopFree > t1.cap, 'the cap needs the loop');
  await tap(cdp, '[data-add="left"]');
  await tap(cdp, '#tdRun');
  await chrome.waitFor(cdp, 'ThinkaTides.peek().wrong === 1', 6000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await chrome.sleep(250);
  await tap(cdp, '#tdClear');
  const p1 = await parPlan(cdp, 0);
  await buildProgram(cdp, p1);
  assert.strictEqual(Number(await textOf(cdp, '#tdCount')), t1.par);
  await stroke(cdp, 'Enter');
  ok('Gr 5 tide 1: a wrong run is one purple wrong attempt, then repeat with move n at par with Enter');

  // Tide 2: crab waves. The hint shows the repeating chunk on the board and marks the first wrong block.
  await scene(cdp, 'tide2', 10000);
  await checkLayout(cdp, 'gr5 tide 2');
  const t2 = await peek(cdp, '(function(p){return {introduces:p.introduces,crabs:p.level.cells.filter(function(c){return c===5;}).length};})(r.tides[1])');
  assert.deepStrictEqual([t2.introduces, t2.crabs > 0], ['count', true], 'Gr 5 crab waves: work out the count beside crab burrows');
  const p2 = await parPlan(cdp, 1);
  const wrongCount = JSON.parse(JSON.stringify(p2));
  wrongCount[0].times = wrongCount[0].times + 1;
  await buildProgram(cdp, wrongCount);
  await tap(cdp, '#tdHint');
  await chrome.waitFor(cdp, "!!document.querySelector('#tdProgram .rt-block.is-hint[data-path=\"0\"]')", 3000);
  assert.match(await textOf(cdp, '#tdQuip'), /The repeating chunk: /);
  assert.ok(await chrome.evaluate(cdp, "document.querySelectorAll('.td-chunkcell').length > 2"), 'the chunk glows on the board');
  assert.strictEqual(await peek(cdp, 'r.hints'), 1);
  await tap(cdp, '[data-tdown="0"]');
  await tap(cdp, '#tdRun');
  ok('Gr 5 tide 2: the "repeating chunk" hint lights the chunk on the board and the wrong count; one tap down and it runs');

  // Tide 3: forever, no counting: it stops at the rock pool.
  await scene(cdp, 'tide3', 10000);
  await checkLayout(cdp, 'gr5 tide 3');
  assert.strictEqual(await chrome.evaluate(cdp, "!!document.querySelector('[data-add=\"repeat\"]')"), false, 'no repeat chip: forever only');
  const p3 = await parPlan(cdp, 2);
  assert.strictEqual(p3[0].op, 'forever');
  await buildProgram(cdp, p3);
  assert.match(await textOf(cdp, '.td-cap--forever'), /until the rock pool/);
  await checkLayout(cdp, 'gr5 tide 3 built');
  await shot(cdp, 'w7-gr5.png');
  await tap(cdp, '#tdRun');
  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_tides') && JSON.parse(localStorage.getItem('thinkaBest_tides'))['t5-forever']", 8000);
  ok('Gr 5 tide 3: a forever loop walks to the rock pool and stops; thinkaBest_tides saved');

  // The creative choice point: spawn rhythm, frames and the twist, previewed on their own Level 1.
  await scene(cdp, 'twist', 10000);
  await checkLayout(cdp, 'gr5 twist');
  assert.match(await textOf(cdp, '.td-previewcard .rt-readout'), /Your Week 5 level/);
  await tap(cdp, '#tdSpDown');
  await tap(cdp, '#tdBurst');
  await tap(cdp, '[data-twist="wave-pattern"]');
  await tap(cdp, '[data-rows="1"]');
  assert.strictEqual(await textOf(cdp, '#tdSp'), '2 s');
  const blocks = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('#tdLoopBlocks .pl-rblock'),function(b){return b.textContent;})");
  assert.ok(blocks.some((b) => /every 2 s: spawn a row of 2, 4, 6/.test(b)), blocks.join(' | '));
  assert.ok(blocks.some((b) => /forever: rival chases the hero/.test(b)), 'the W6 rival rule runs forever');
  assert.ok(blocks.some((b) => /repeat for each wave: 2 → 4 → 6/.test(b)));
  assert.ok(await chrome.evaluate(cdp, "document.querySelectorAll('.td-rhythmbar i').length >= 14"), 'the rhythm bar shows a spawn every 2 s');
  // Tweak frame 2: one pixel of the hero.
  const before = await chrome.evaluate(cdp, "document.querySelector('#tdF2 [data-px=\"5\"]').getAttribute('fill')");
  await tap(cdp, '[data-ink="4"]');
  await tap(cdp, '#tdF2 [data-px="5"]');
  assert.notStrictEqual(await chrome.evaluate(cdp, "document.querySelector('#tdF2 [data-px=\"5\"]').getAttribute('fill')"), before, 'the pixel changes');
  assert.strictEqual(await peek(cdp, 'r.wrong'), 1, 'choices are never wrong');
  await chrome.waitFor(cdp, "/Crabs/.test(document.getElementById('tdSimHud').textContent) && document.querySelectorAll('#tdSim .rt-map').length === 1", 6000);
  await chrome.evaluate(cdp, "document.querySelectorAll('.pl-fx').forEach(function(f){f.remove();});true");
  await checkLayout(cdp, 'gr5 twist chosen');
  await shot(cdp, 'w7-gr5-twist.png');
  const toast = await checkToast(cdp, 'gr5 twist');
  await tap(cdp, '#tdSave');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w7_exercise')==='1'", 8000);
  ok('Gr 5 twist: a spawn every 2 s in bursts, a 2-4-6 wave pattern and their own frame 2; blocks and the rhythm follow; saved (toast at ' + toast.slot + ')');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Thabo');
  assert.strictEqual(prog.thinkaLesson_t1w7_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w7_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w7_exercise);
  assert.strictEqual(metric.game, 'tides');
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.grade, 5);
  assert.strictEqual(metric.wrongAttempts, 1, 'only the failed tide run counts; explore slips and choices never do');
  assert.strictEqual(metric.hintsUsed, 1);
  assert.deepStrictEqual(metric.meta.puzzles.map((p) => p.introduces), ['repeat-move-n', 'count', 'forever']);
  assert.ok(metric.meta.puzzles.every((p) => p.blocks <= p.cap && p.loopFree > p.cap));
  assert.ok(metric.meta.puzzles[2].used.indexOf('forever') !== -1);
  assert.strictEqual(metric.meta.grid, '10x7');
  assert.strictEqual(metric.meta.cartVersion, 'v0.3');
  assert.deepStrictEqual([metric.meta.tide.spawn.everySec, metric.meta.tide.spawn.burst, metric.meta.tide.twist.kind, metric.meta.tide.from],
    [2, 3, 'wave-pattern', 'own']);
  const best = JSON.parse(prog.thinkaBest_tides);
  assert.ok(best['t5-param'] && best['t5-waves'] && best['t5-forever']);
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.title, 'Shell Shock');
  assert.strictEqual(cart.theme, 'tidepool-coral');
  assert.deepStrictEqual(cart.rules.spawn, {everySec: 2, burst: 3});
  assert.deepStrictEqual(cart.rules.twist, {kind: 'wave-pattern', rows: [2, 4, 6]});
  assert.strictEqual(cart.rules.anim.frames, 2);
  assert.strictEqual(cart.rules.loop, 'forever');
  assert.deepStrictEqual([cart.rules.win, cart.rules.enemy, cart.rules.points], ['survive', 'chase', 25], 'the W6 rules are kept');
  assert.strictEqual(cart.sprites.hero.frames.length, 2, 'the hero walks in two frames');
  assert.notStrictEqual(cart.sprites.hero.frames[0], cart.sprites.hero.frames[1]);
  assert.strictEqual(cart.sprites.enemy.frames.length, 2);
  assert.strictEqual(cart.code, null, 'the Arcade Crew saves choices, not code');
  assert.strictEqual(cart.level.from, 'own:starter:switchback', 'the W5 level is untouched');
  assert.ok(cart.versions.some((v) => v.tag === 'v0.2' && v.week === 6));
  assert.ok(cart.versions.some((v) => v.tag === 'v0.3' && v.week === 7));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  ok('Gr 5 progress, tides metric, thinkaBest_tides and the v0.3 cart (rules.spawn, rules.twist, two-frame sprites) are on the hub');
}

// ---------------------------------------------------------------------------
// Grade 8 · Studio Crew with the CAT Desk.

async function playGrade8(cdp, base, dataDir) {
  await seedCart(cdp, base, 'space-veld', 'Night Market', 'crossroads', {cpu: 2, ramGb: 4, maxEntities: 12});

  // Explore 1: the game loop. A wrong answer is purple and free.
  await scene(cdp, 'tic');
  assert.match(await textOf(cdp, '#tdCrew'), /Gr 8 · Studio Crew/);
  await checkLayout(cdp, 'gr8 tic');
  await chrome.waitFor(cdp, "/TIC #[1-9]/.test(document.getElementById('tdFrame').textContent)", 4000);
  await tap(cdp, '[data-px="30"]');
  await chrome.waitFor(cdp, "/Each run adds 2/.test(document.getElementById('tdOops').textContent)", 3000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await tap(cdp, '[data-px="60"]');

  // Explore 2: the loop over an array. <= crashes at crabs[10] (free), < crabs.length draws all ten.
  await scene(cdp, 'array', 8000);
  await checkLayout(cdp, 'gr8 array');
  await tap(cdp, '[data-cond="le"]');
  await chrome.waitFor(cdp, "/crabs\\[10\\] doesn't exist/.test(document.getElementById('tdOops').textContent)", 3000);
  assert.match(await textOf(cdp, '#tdDrawn'), /crash at i = 10/);
  await tap(cdp, '[data-cond="lt"]');
  assert.strictEqual(await peek(cdp, 'r.wrong'), 0, 'explore slips never count as wrong');
  ok('Gr 8 explore: TIC() counted at 30 a second (a free purple slip), then i < crabs.length (the <= crash is free)');

  // Loop 1: timed spawns capped by the W1 machine.
  await scene(cdp, 'loop1', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  await checkLayout(cdp, 'gr8 loop 1');
  const c1 = await peek(cdp, 'r.consoles[0]');
  assert.deepStrictEqual([c1.id, c1.max, c1.consts.SPAWN], ['c8-spawn', 12, 10], 'MAX comes from the W1 machine');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('tdSrc').value"), /MAX = 12 entities/);
  // A refused while loop is explained, not counted.
  await typeInto(cdp, '#tdSrc', c1.starter.replace('  // into crabs, but only while crabs.length < MAX.', '  while (crabs.length > MAX) { crabs.pop(); }'));
  await tap(cdp, '#tdRun');
  await chrome.waitFor(cdp, "/\"while\" is not allowed/.test(document.getElementById('tdOops').textContent)", 3000);
  assert.strictEqual(await peek(cdp, 'r.wrong'), 0, 'a refused word is explained, never counted');
  // Spawning without the cap: one failed check, the screen holds on the frame that broke it.
  const noCap = c1.ref.replace('if (t % SPAWN === 0 && crabs.length < MAX) {', 'if (t % SPAWN === 0) {');
  await typeInto(cdp, '#tdSrc', noCap);
  await tap(cdp, '#tdRun');
  await chrome.waitFor(cdp, 'ThinkaTides.peek().wrong === 1', 4000);
  assert.match(await textOf(cdp, '#tdOops'), /over your machine's MAX of 12/);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await tap(cdp, '#tdHint');
  await chrome.waitFor(cdp, "!!document.querySelector('#tdSrcGutter li.is-hint')", 2000);
  assert.match(await textOf(cdp, '#tdQuip'), /crabs\.length < MAX/);
  assert.strictEqual(await peek(cdp, 'r.hints'), 1);
  await typeInto(cdp, '#tdSrc', c1.ref);
  await tap(cdp, '#tdRun');
  ok('Gr 8 loop 1: a while loop refused (free), spawning past MAX = 12 is one purple wrong check, the hint marks the line, then the capped spawn');

  // Loop 2: the collect loop, with the collision view on.
  await scene(cdp, 'loop2', 10000);
  await checkLayout(cdp, 'gr8 loop 2');
  const c2 = await peek(cdp, 'r.consoles[1]');
  assert.strictEqual(c2.id, 'c8-collect');
  await typeInto(cdp, '#tdSrc', c2.ref);
  await tap(cdp, '#tdBoxes');
  await chrome.waitFor(cdp, "/score/.test(document.getElementById('tdWatch').textContent) && /TIC #[1-9]\\d/.test(document.getElementById('tdFrame').textContent)", 6000);
  await checkLayout(cdp, 'gr8 loop 2 written');
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('tdSrc');t.scrollTop=0;t.dispatchEvent(new Event('scroll'));return 1;})()");
  await shot(cdp, 'w7-gr8.png');
  await tap(cdp, '#tdRun');
  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_tides') && JSON.parse(localStorage.getItem('thinkaBest_tides'))['c8-collect']", 6000);
  ok('Gr 8 loop 2: the collect loop runs live with hitboxes; 240 frames match; thinkaBest_tides saved');

  // Survey Loop · question and collect (one wrong judgement).
  await scene(cdp, 'survey', 10000);
  assert.match(await textOf(cdp, '.pr-chip--cat'), /CAT Desk · Survey Loop/);
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.os-win[data-win=\"survey\"] .td-form')"), 'the form opens in Signal OS');
  await checkLayout(cdp, 'gr8 survey');
  const cards = await peek(cdp, 'r.survey.cards');
  const qCards = cards.filter((c) => c.stage === 'Question' || c.stage === 'Collect');
  assert.deepStrictEqual(qCards.map((c) => c.id).sort(), ['collect', 'q-double', 'q-fair', 'q-leading', 't-finished', 't-twist'].sort());
  for (const [k, c] of qCards.entries()) {
    if (c.kind === 'collect') {
      await tap(cdp, '#tdCollect');
      continue;
    }
    if (k === 0) {
      const wrong = c.choices.find((x) => x.id !== c.answer).id;
      await tap(cdp, '[data-pick="' + wrong + '"]');
      await chrome.waitFor(cdp, 'ThinkaTides.peek().wrong === 2', 3000);
      assert.notStrictEqual(await oopsColour(cdp), BRICK);
    }
    await tap(cdp, '[data-pick="' + c.answer + '"]');
    await chrome.sleep(60);
  }
  ok('Gr 8 Survey Loop: leading and two-in-one questions spotted (one wrong judgement in purple), answer types chosen, 24 responses collected');

  // Survey Loop · process, present, decide.
  await scene(cdp, 'tally', 10000);
  await checkLayout(cdp, 'gr8 tally');
  const data = await peek(cdp, 'r.survey.data');
  const clean = data.rows.findIndex((r, i) => !data.dirty.some((d) => d.row === i && d.field === 'finished'));
  await tap(cdp, '[data-cell="' + clean + ':finished"]');
  await chrome.waitFor(cdp, "/is fine/.test(document.getElementById('tdOops').textContent)", 3000);
  assert.strictEqual(await peek(cdp, 'r.wrong'), 2, 'a clean cell tapped is a free nudge');
  for (const d of data.dirty) {
    await tap(cdp, '[data-cell="' + d.row + ':' + d.field + '"]');
  }
  const pCards = cards.filter((c) => c.stage !== 'Question' && c.stage !== 'Collect' && c.kind !== 'clean');
  for (const c of pCards) {
    if (c.id === 'decide') {
      await checkLayout(cdp, 'gr8 decide');
      await shot(cdp, 'w7-gr8-survey.png');
    }
    await tap(cdp, '[data-pick="' + c.answer + '"]');
    await chrome.sleep(60);
  }
  ok('Gr 8 Survey Loop: ' + data.dirty.length + ' messy answers cleaned, COUNTIF and AVERAGE, a bar chart, and the decision the data supports');

  // Twist in code: the survey's decision sets the starting spawn rhythm; pick the combo twist.
  await scene(cdp, 'twist', 10000);
  await checkLayout(cdp, 'gr8 twist');
  const decided = pCards.find((c) => c.id === 'decide').spawn;
  assert.strictEqual(await textOf(cdp, '#tdSp'), decided + ' s', 'the survey decision is the starting rhythm');
  assert.match(await textOf(cdp, '.td-surveytip'), new RegExp('a crab every ' + decided + ' s'));
  assert.match(await chrome.evaluate(cdp, "document.getElementById('tdSrc').value"), new RegExp('const SPAWN_EVERY = ' + decided * 30 + ';'));
  await tap(cdp, '[data-twist="collectible-combo"]');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('tdSrc').value"), /function twist\(streak\)/);
  await chrome.waitFor(cdp, "/twist\\(3\\) → 2/.test(document.getElementById('tdCases').textContent)", 3000);
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('tdSave').disabled"), false);
  // Change a constant by hand: the cards follow.
  const src = await chrome.evaluate(cdp, "document.getElementById('tdSrc').value");
  await typeInto(cdp, '#tdSrc', src.replace('const COMBO_X = 2;', 'const COMBO_X = 3;'));
  await chrome.waitFor(cdp, "/twist\\(3\\) → 3/.test(document.getElementById('tdCases').textContent) && document.getElementById('tdTw2').textContent === '3'", 3000);
  await chrome.waitFor(cdp, "/TIC #[1-9]/.test(document.getElementById('tdFrame').textContent)", 4000);
  await checkLayout(cdp, 'gr8 twist written');
  await shot(cdp, 'w7-gr8-twist.png');
  const toast = await checkToast(cdp, 'gr8 twist');
  await tap(cdp, '#tdSave');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w7_exercise')==='1'", 8000);
  ok('Gr 8 twist in code: the survey picked the rhythm, the combo twist rewrote twist(), COMBO_X = 3 by hand; the console runs it (toast at ' + toast.slot + ')');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Kagiso');
  assert.strictEqual(prog.thinkaLesson_t1w7_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w7_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w7_exercise);
  assert.strictEqual(metric.game, 'survey');
  assert.strictEqual(metric.grade, 8);
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.wrongAttempts, 2, 'the failed MAX check and the wrong judgement');
  assert.strictEqual(metric.hintsUsed, 1);
  assert.deepStrictEqual(metric.meta.consoles.map((c) => c.id), ['c8-spawn', 'c8-collect']);
  assert.ok(metric.meta.consoles.every((c) => c.lines <= c.cap));
  assert.strictEqual(metric.meta.max, 12);
  assert.strictEqual(metric.meta.survey.responses, 24);
  assert.strictEqual(metric.meta.survey.cleaned, data.dirty.length);
  assert.strictEqual(metric.meta.survey.spawn, decided);
  assert.strictEqual(metric.meta.cat.strand, 'info');
  assert.deepStrictEqual([metric.meta.cat.wrong, metric.meta.cat.hints], [1, 0]);
  assert.deepStrictEqual([metric.meta.tide.twist.kind, metric.meta.tide.twist.x, metric.meta.tide.code], ['collectible-combo', 3, true]);
  const best = JSON.parse(prog.thinkaBest_tides);
  assert.ok(best['c8-spawn'] && best['c8-collect']);
  assert.strictEqual(best['c8-spawn'].grade, 8);
  const cat = JSON.parse(prog.thinkaCat_t1);
  assert.ok(cat.info >= 1, 'the Survey Loop feeds thinkaCat_t1.info');
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.title, 'Night Market');
  assert.deepStrictEqual(cart.rules.spawn, {everySec: decided, burst: 0});
  assert.deepStrictEqual(cart.rules.twist, {kind: 'collectible-combo', after: 3, x: 3});
  assert.strictEqual(cart.rules.enemy, 'chase', 'the W6 rules are kept');
  assert.strictEqual(cart.code.kind, 'js');
  assert.strictEqual(cart.code.week, 7);
  assert.match(cart.code.src, /function TIC\(\)/);
  assert.match(cart.code.src, /const COMBO_X = 3;/);
  assert.ok(cart.versions.some((v) => v.tag === 'v0.3' && v.week === 7));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  ok('Gr 8 survey metric with the console loops, thinkaBest_tides, thinkaCat_t1.info and the v0.3 cart (game.js code) are on the hub');
}

// ---------------------------------------------------------------------------
// Every screen for Grades 4–9 fits 1366×768 with the toast off its controls.

async function startScene(cdp, grade, id) {
  await chrome.evaluate(cdp, `(function(){
    var all = ThinkaModules.tides.scenes('', ${grade}).concat(ThinkaModules.tides.exercise('', ${grade}));
    var sc = all.filter(function(s){return s.id === ${JSON.stringify(id)};});
    ThinkaPlayer.start({scenes: sc, band: '', grade: ${grade}, week: 7, fast: true, stay: true, lessonId: 't1w7'});
    return true;
  })()`);
  await scene(cdp, id);
}

async function layoutSweep(cdp, base) {
  const shots = {4: ['tide2'], 6: ['tide3', 'twist'], 7: ['loop3', 'twist'], 9: ['loop2', 'survey', 'tally', 'twist']};
  let screens = 0;
  for (const grade of [4, 5, 6, 7, 8, 9]) {
    // Solving a single scene can mark the explainer done for this child, so every scene is started by id.
    await chrome.go(cdp, base + '/lesson-play.html?week=7&fast=1&grade=' + grade);
    await chrome.waitFor(cdp, "!!document.querySelector('.td-app') && !!window.ThinkaPlayer", 10000);
    const ids = await chrome.evaluate(cdp, 'ThinkaModules.tides.scenes("",' + grade + ').map(function(s){return s.id;})' +
      '.concat(ThinkaModules.tides.exercise("",' + grade + ').map(function(s){return s.id;}))');
    for (const id of ids) {
      await startScene(cdp, grade, id);
      assert.match(await textOf(cdp, '#tdCrew'), new RegExp('Gr ' + grade + ' · ' + (grade >= 7 ? 'Studio' : 'Arcade') + ' Crew'));
      await checkLayout(cdp, 'gr' + grade + ' ' + id);
      await checkToast(cdp, 'gr' + grade + ' ' + id);
      screens++;
      if (/^tide/.test(id)) {
        const p = await peek(cdp, '(function(p){return {cap:p.cap,depth:p.depth,animate:p.animate};})(r.tides[' + (Number(id.slice(4)) - 1) + '])');
        if (grade === 6) {
          assert.strictEqual(p.depth, 2, 'Grade 6 tide puzzles nest their loops');
        }
        if (grade === 6 && id === 'tide1') {
          // Peek at the code: nested repeat blocks read as nested for loops.
          await tap(cdp, '[data-add="repeat"]');
          await tap(cdp, '[data-add="repeat"]');
          await tap(cdp, '[data-add="move"]');
          await tap(cdp, '#tdPeek');
          assert.match(await textOf(cdp, '#tdPeekCode'), /for \(let i = 0; i < 2; i\+\+\) \{\n {2}for \(let j = 0; j < 2; j\+\+\) \{\n {4}move\(\);/);
          await checkLayout(cdp, 'gr6 peek');
          await tap(cdp, '#tdClear');
        }
        if (grade <= 5 && id === 'tide1') {
          // Grades 4–5 keep loops side by side: a loop inside a loop is refused for free.
          await tap(cdp, '[data-add="repeat"]');
          await tap(cdp, '[data-add="repeat"]');
          await chrome.waitFor(cdp, "/arrives in Grade 6/.test(document.getElementById('tdOops').textContent)", 2000);
          await tap(cdp, '#tdClear');
        }
        if (grade === 6 && id === 'tide3') {
          assert.ok(p.animate, 'the Gr 6 hardest puzzle is the two-frame walk');
          assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('[data-add=\"frame\"]') && !document.querySelector('[data-add=\"moveN\"]')"),
            'next frame, and single steps only');
        }
        // Fill the program box to the cap with loops inside loops: nothing hides under it.
        for (let k = 0; k < 30; k++) {
          if (await chrome.evaluate(cdp, "document.querySelector('[data-add=\"move\"]').disabled")) break;
          const chip = k % 4 === 0 && grade === 6 && k < 8 ? 'repeat' : (k % 3 === 2 ? 'right' : 'move');
          await tap(cdp, '[data-add="' + (chip === 'repeat' && !(await chrome.evaluate(cdp, "!!document.querySelector('[data-add=\"repeat\"]')")) ? 'move' : chip) + '"]');
        }
        assert.ok(await chrome.evaluate(cdp, "document.querySelector('[data-add=\"move\"]').disabled"), 'the cap stops the palette');
        await checkLayout(cdp, 'gr' + grade + ' ' + id + ' at cap');
      }
      if (/^loop/.test(id)) {
        // Over the line cap: the editor scrolls inside, the card never grows, and Run refuses for free.
        const ex = await peek(cdp, 'r.consoles[' + (Number(id.slice(4)) - 1) + ']');
        await typeInto(cdp, '#tdSrc', ex.starter.replace('function TIC() {', 'function TIC() {\n' + '  spr(CRAB, 0, 0);\n'.repeat(ex.cap)));
        await chrome.waitFor(cdp, "document.querySelector('.td-ctask .kl-meter').classList.contains('is-over')", 2000);
        await checkLayout(cdp, 'gr' + grade + ' ' + id + ' over cap');
        await tap(cdp, '#tdRun');
        await chrome.waitFor(cdp, "/over the limit of/.test(document.getElementById('tdOops').textContent)", 2000);
        if (grade === 7 && id === 'loop1') {
          // The draw loop end to end: the reference passes 4 frames.
          await typeInto(cdp, '#tdSrc', ex.ref);
          await tap(cdp, '#tdRun');
          await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_tides') && !!JSON.parse(localStorage.getItem('thinkaBest_tides'))['c7-draw']", 6000);
          assert.match(await textOf(cdp, '#tdReadout'), /frames match/);
        }
        if (grade === 9 && id === 'loop2') {
          // Counting up while splicing skips a star: the check names it.
          await typeInto(cdp, '#tdSrc', ex.starter);
          await tap(cdp, '#tdRun');
          await chrome.waitFor(cdp, "/splice\\(\\) slides the next star/.test(document.getElementById('tdOops').textContent)", 4000);
        }
      }
      if (id === 'survey' || id === 'tally') {
        const n = await peek(cdp, 'r.survey.data.n');
        assert.strictEqual(n, grade === 9 ? 30 : 24);
        if (grade === 9 && id === 'survey') {
          const ids2 = await peek(cdp, 'r.survey.cards.map(function(c){return c.id;})');
          assert.ok(ids2.indexOf('q-vague') !== -1 && ids2.indexOf('sample') !== -1 && ids2.indexOf('misleading') !== -1, 'Gr 9 adds vague, sampling bias and a misleading chart');
        }
      }
      if (id === 'twist' && grade >= 7) {
        if (grade === 9) {
          // Gr 9 writes twist() itself: Save waits for it.
          assert.match(await chrome.evaluate(cdp, "document.getElementById('tdSrc').value"), /return 1; \/\/ Your turn/);
          assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('tdSave').disabled"), true);
          const src = await chrome.evaluate(cdp, "document.getElementById('tdSrc').value");
          await typeInto(cdp, '#tdSrc', src.replace(/  return 1; \/\/ Your turn[^\n]*/, '  return Math.pow(RAMP_STEP, Math.floor(t / RAMP_EVERY));'));
          await chrome.waitFor(cdp, "!document.getElementById('tdSave').disabled", 3000);
        }
        await tap(cdp, '[data-twist="wave-pattern"]');
        await checkLayout(cdp, 'gr' + grade + ' twist changed');
      }
      if (id === 'twist' && grade <= 6) {
        await tap(cdp, '[data-twist="collectible-combo"]');
        await tap(cdp, '[data-slot="enemy"]');
        await tap(cdp, '[data-style="bob"]');
        await checkLayout(cdp, 'gr' + grade + ' twist changed');
      }
      if ((shots[grade] || []).indexOf(id) !== -1) {
        await chrome.evaluate(cdp, "document.querySelectorAll('.pl-fx').forEach(function(f){f.remove();});true");
        await shot(cdp, 'w7-gr' + grade + '-' + id + '.png');
      }
      if (grade === 7) {
        assert.ok(ids.indexOf('survey') === -1 && ids.indexOf('tally') === -1, 'Grade 7 has no CAT Desk');
      }
    }
  }
  // Overtime ("Keep going") screens: a tier-4 tide puzzle and an extra console loop.
  for (const [grade, want] of [[4, /Mower lanes/], [6, /Walking the terraces/], [7, /Crabs and stars/], [8, /Spawn and dodge/], [9, /Waves wash out/]]) {
    await chrome.go(cdp, base + '/lesson-play.html?week=7&overtime=1&fast=1&stay=1&grade=' + grade);
    await scene(cdp, 'overtime', 10000);
    assert.match(await chrome.evaluate(cdp, "document.querySelector('.td-app').textContent"), want);
    await checkLayout(cdp, 'gr' + grade + ' overtime');
    await checkToast(cdp, 'gr' + grade + ' overtime');
    screens++;
  }
  ok('all ' + screens + ' screens for Gr 4–9 (with overtime) fit 1366×768 with nothing clipped (programs at the cap, code over the cap), ' +
    'and the badge toast never covers a primary control on any of them');
}

async function main() {
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-w7-'));
  const port = await freePort();
  const hub = await startHub(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  let browser = null;
  try {
    const classes = {};
    for (const [name, grade, kids] of [['Grade 5 Coast', 5, ['Thabo', 'Naledi']], ['Grade 8 Studio', 8, ['Kagiso']],
      ['Grade 6 Coast', 6, ['Lindiwe']], ['Grade 7 Studio', 7, ['Pieter']], ['Grade 2 Coast', 2, ['Mpho']]]) {
      const c = await api(port, 'POST', '/class/api/classes', {name: name, grade: grade, pinRequired: false});
      assert.ok(c.ok);
      classes[name] = c['class'].id;
      // This test plays Week 7: the Teacher opens the weeks for every class
      // (Teacher Dashboard → Lessons open to students; test_lesson_gating.js).
      await api(port, 'POST', '/class/api/classes/' + c['class'].id + '/weeks', {openWeeks: [1, 2, 3, 4, 5, 6, 7, 8]});
      for (const kid of kids) {
        await api(port, 'POST', '/class/api/classes/' + c['class'].id + '/students', {firstName: kid, surnameInitial: 'T'});
      }
    }
    ok('hub is up with Grade 2, 5, 6, 7 and 8 test children');

    browser = await chrome.launchChrome(W, H);
    const cdp = browser.cdp;
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.navigate', {url: base + '/index.html'});
    await chrome.sleep(300);
    await chrome.evaluate(cdp, "localStorage.setItem('thinkaTeacherPassword', 'off'); localStorage.setItem('thinkaOpenWeeks', '[1,2,3,4,5,6,7,8]')");

    // Routing by ?grade=: Grades 1–3 keep loops, 4–9 get tides.
    for (const [grade, slug] of [[1, 'loops'], [3, 'loops'], [4, 'tides'], [6, 'tides'], [7, 'tides'], [9, 'tides']]) {
      await chrome.go(cdp, base + '/lesson-play.html?week=7&grade=' + grade);
      await chrome.waitFor(cdp, 'window.ThinkaLessonLoader && document.getElementById("xpRoot")');
      assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaLessonLoader.resolveSlug().slug'), slug, 'grade ' + grade);
    }

    // Signed-in children: the session's grade picks the crew (no ?grade=).
    for (const [cls, kid, grade, crewName, first] of [['Grade 6 Coast', 'Lindiwe', 6, 'Arcade Crew', 'chunk'],
      ['Grade 7 Studio', 'Pieter', 7, 'Studio Crew', 'tic']]) {
      await signIn(cdp, base, cls, kid);
      await chrome.go(cdp, base + '/lesson-play.html?week=7&fast=1');
      await scene(cdp, first);
      assert.match(await textOf(cdp, '#tdCrew'), new RegExp('Gr ' + grade + ' · ' + crewName));
      assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.td-app').getAttribute('data-crew')"), grade >= 7 ? 'studio' : 'arcade');
      assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-band')"), grade >= 7 ? 'senior' : 'intermediate');
      const flow = await chrome.evaluate(cdp, 'ThinkaModules.tides.exercise("",' + grade + ').map(function(s){return s.id;}).join()');
      assert.strictEqual(flow, grade >= 7 ? 'loop1,loop2,loop3,twist' : 'tide1,tide2,tide3,twist');
      await checkLayout(cdp, 'gr' + grade + ' signed in');
      await signOut(cdp);
    }
    await signIn(cdp, base, 'Grade 2 Coast', 'Mpho');
    await chrome.go(cdp, base + '/lesson-play.html?week=7&fast=1&stay=1');
    await chrome.waitFor(cdp, "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='waves'", 8000);
    assert.strictEqual(await chrome.evaluate(cdp, "!!document.querySelector('.td-app')"), false, 'Gr 2 never sees tides');
    assert.strictEqual(await chrome.evaluate(cdp, "!!window.ThinkaModules && !!ThinkaModules.tides"), false, 'tides.js is not even loaded');
    assert.strictEqual(await chrome.evaluate(cdp, "!!window.ThinkaModules && !!ThinkaModules.loops"), true, 'loops.js runs for Grade 2');
    await signOut(cdp);
    ok('Grade 6 gets the Arcade Crew (Tidepool Coast), Grade 7 the Studio Crew (console loops); Grades 1–3 keep the loops lesson');

    // The sweep runs as its own child so Thabo and Kagiso start clean.
    await signIn(cdp, base, 'Grade 5 Coast', 'Naledi');
    await layoutSweep(cdp, base);
    await signOut(cdp);

    await signIn(cdp, base, 'Grade 5 Coast', 'Thabo');
    await playGrade5(cdp, base, dataDir);
    await signOut(cdp);

    await signIn(cdp, base, 'Grade 8 Studio', 'Kagiso');
    await playGrade8(cdp, base, dataDir);
  } finally {
    if (browser) await browser.close();
    hub.kill('SIGKILL');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
  console.log('\n' + passed + ' tests passed · screenshots in ' + SHOTS);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
