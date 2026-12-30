#!/usr/bin/env node
/**
 * Week 6 (t1w6, module planner) end to end on the class hub at 1366×768.
 *
 * A Grade 5 child (Arcade Crew) is the comparators of a sorting network
 * (one free purple slip), picks the one rule card that works in both
 * gardens (after a free wrong card), solves three Fynbos Garden puzzles
 * built from Studio Blocks (one failed run in purple, one "first wrong
 * block" hint, if/else in every test garden), then makes the creative
 * choice: their game's rules (win condition, rival behaviour, power-up,
 * points and combo) with a live preview of their own W5 Level 1. Save →
 * cart v0.2.
 * A Grade 8 child (Studio Crew) searches the Seed Bank one by one, then
 * halves it, answers three CAT Desk Seed Bank requests inside Signal OS
 * (a Number-vs-text mix-up explained in purple, one wrong Send, one "odd
 * record out" hint, AND and a sort), types the new fields and picks the
 * primary key, then writes score() for the rules they chose (a refused
 * loop first). Save → cart v0.2 and thinkaCat_t1.database.
 * Real keyboard and mouse events through CDP.
 *
 * Checks: Grade 6 gets the Arcade Crew and Grade 7 the Studio Crew,
 * Grades 1–3 keep the algorithm lesson, no Next button, purple (never
 * red) mistakes, nothing clipped or scrolling at 1366×768 on every screen
 * for Gr 4–9 (and the overtime screens), the badge toast never covers a
 * primary control on any of them, and progress, metrics, personal bests,
 * CAT stars and the v0.2 cart reach the hub.
 * Screenshots: $THINKA_SHOTS (default /Users/malcolmk/Development/thinka-gr49-shots)
 *   w6-gr5.png, w6-gr5-rules.png, w6-gr8.png, w6-gr8-seedbank.png and stage shots.
 * Run: CHROME=/path/to/chrome node build/test_w6_browser.js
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
    await chrome.waitFor(cdp, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')===${JSON.stringify(id)} && document.querySelector('.pl-app')`, timeout || 8000);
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
    var app = document.querySelector('.pl-app');
    if (!app) return ['no lesson app'];
    var ar = app.getBoundingClientRect();
    if (ar.bottom > ${H} + 1 || ar.right > ${W} + 1) bad.push('app outside frame');
    document.querySelectorAll('.pl-app [data-critical]').forEach(function(el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var name = (el.id || el.getAttribute('data-add') || el.getAttribute('data-rule') || el.getAttribute('data-card') ||
        el.getAttribute('data-type') || el.className.baseVal || el.className || el.tagName) + '';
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
    document.querySelectorAll('.rt-progwrap, .rt-editor, .rt-boardwrap, .rt-stationwrap, .pl-tablewrap, .pl-simwrap, .os-body, .pl-where').forEach(function(el) {
      if (el.scrollHeight > el.clientHeight + 2) bad.push('clipped inside: ' + el.className + ' ' + el.scrollHeight + '>' + el.clientHeight);
      if (el.scrollWidth > el.clientWidth + 2) bad.push('clipped sideways inside: ' + el.className + ' ' + el.scrollWidth + '>' + el.clientWidth);
    });
    var last = document.querySelector('.rt-program .rt-block:last-child');
    var wrap = document.querySelector('.rt-progwrap');
    if (last && wrap && last.getBoundingClientRect().bottom > wrap.getBoundingClientRect().bottom + 1) bad.push('last block hidden under the program box');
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
  return chrome.evaluate(cdp, "getComputedStyle(document.getElementById('plOops')).color");
}

async function textOf(cdp, selector) {
  return chrome.evaluate(cdp, `document.querySelector(${JSON.stringify(selector)}).textContent.replace(/\\u00a0/g, ' ')`);
}

async function peek(cdp, expr) {
  return chrome.evaluate(cdp, `JSON.parse(JSON.stringify((function(r){return ${expr};})(ThinkaPlanner.peek())))`);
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
  await chrome.evaluate(cdp, "(function(){var t=document.querySelector('.badge-toast');if(t)t.hidden=true;return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

/** Type into a field the way a child does: focus, select what is there, type. */
async function typeInto(cdp, selector, text) {
  await chrome.evaluate(cdp, `(function(){var c=document.querySelector(${JSON.stringify(selector)});c.focus();c.select();return 1;})()`);
  await cdp.send('Input.insertText', {text: text});
  await chrome.sleep(60);
}

/** Choose an option in a native select (Chrome draws its popup outside the page, so set it and fire change). */
async function choose(cdp, selector, value) {
  const done = await chrome.evaluate(cdp, `(function(){var s=document.querySelector(${JSON.stringify(selector)});if(!s)return false;` +
    `s.focus();s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change',{bubbles:true}));return s.value===${JSON.stringify(value)};})()`);
  if (!done) throw new Error('could not choose ' + value + ' in ' + selector);
  await chrome.sleep(40);
}

/** The child's W2–W5 cart: theme, title, Level 1 and the W4 Ledger target. */
async function seedCart(cdp, base, theme, title, starter) {
  await chrome.go(cdp, base + '/lesson-play.html?week=6&fast=1');
  await chrome.waitFor(cdp, 'window.ThinkaCart && window.RouteBank && document.querySelector(".pl-app")', 10000);
  await chrome.evaluate(cdp, `(function(){ThinkaCart.setTheme(${JSON.stringify(theme)});ThinkaCart.patch('title',${JSON.stringify(title)});` +
    `var t=RouteBank.starterTiles(${JSON.stringify(starter)});ThinkaCart.patch('level',RouteBank.cartLevel(t,${JSON.stringify(theme)},'own:starter:${starter}',RouteBank.mapCheck(t)));` +
    `ThinkaCart.patch('balance',{pointsPerCoin:10,target:60});ThinkaCart.version('v0.1',5);return true;})()`);
  await chrome.go(cdp, base + '/lesson-play.html?week=6&fast=1');
}

// ---------------------------------------------------------------------------
// Studio Blocks helpers.

async function setN(cdp, n) {
  for (let k = 0; k < 12; k++) {
    const cur = Number(await textOf(cdp, '#plN'));
    if (cur === n) return;
    await tap(cdp, cur < n ? '#plNUp' : '#plNDown');
  }
  throw new Error('could not set move n to ' + n);
}

/** Tap the palette to build a garden plan: [{op, n, rule}]. */
async function buildProgram(cdp, program) {
  for (const b of program) {
    if (b.op === 'move' && b.n > 1) {
      await setN(cdp, b.n);
      await tap(cdp, '[data-add="moveN"]');
    } else if (b.op === 'if') {
      await tap(cdp, '[data-add="if:' + b.rule + '"]');
    } else {
      await tap(cdp, '[data-add="' + b.op + '"]');
    }
  }
}

async function parPlan(cdp, index) {
  return peek(cdp, 'r.gardens[' + index + '].program');
}

// ---------------------------------------------------------------------------
// Grade 5 · Arcade Crew.

async function playGrade5(cdp, base, dataDir) {
  await seedCart(cdp, base, 'fynbos-neon', 'Seed Sprint', 'switchback');

  // Explore 1: the sorting network. A wrong call is purple and free.
  await scene(cdp, 'sortnet');
  assert.match(await textOf(cdp, '#plCrew'), /Gr 5 · Arcade Crew/);
  await checkLayout(cdp, 'gr5 sortnet');
  const calls = await chrome.evaluate(cdp, `(function(){var v=PlannerBank.networkPackets(ThinkaPlanner.peek().seed);var out=[];` +
    `PlannerBank.NETWORK.forEach(function(c,k){out.push(v[c[0]]>v[c[1]]);v=PlannerBank.networkStep(v,k);});return out;})()`);
  await tap(cdp, calls[0] ? '#plKeep' : '#plSwap');
  await chrome.waitFor(cdp, "document.getElementById('plOops').textContent.length > 0", 3000);
  assert.match(await textOf(cdp, '#plOops'), calls[0] ? /swap them/ : /keep them/);
  assert.notStrictEqual(await oopsColour(cdp), BRICK, 'mistakes are purple, never red');
  assert.strictEqual(await peek(cdp, 'r.wrong'), 0, 'an explore slip never counts as wrong');
  for (const swap of calls) {
    await tap(cdp, swap ? '#plSwap' : '#plKeep');
  }
  await shot(cdp, 'w6-gr5-sortnet.png');

  // Explore 2: one rule, two gardens. Plain water drowns Garden B (free), then "if dry → water".
  await scene(cdp, 'rule', 10000);
  await checkLayout(cdp, 'gr5 rule');
  await tap(cdp, '[data-card="plain"]');
  await chrome.waitFor(cdp, "/drowns the wet bed/.test(document.getElementById('plOops').textContent)", 5000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await chrome.waitFor(cdp, "!!document.querySelector('#plMiniProg .rt-block--gap')", 4000);
  await tap(cdp, '[data-card="dry"]');
  ok('Gr 5 explore: the sorting network (a free purple slip), then the one rule card that works in both gardens');

  // Garden 1: one failed run (a wrong attempt, in purple), then the par plan with Enter.
  await scene(cdp, 'garden1', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  ok('the explore flows straight into the Fynbos Garden puzzles with no tap-through');
  await checkLayout(cdp, 'gr5 garden 1');
  const g1 = await peek(cdp, '(function(p){return {w:p.level.w,h:p.level.h,par:p.par,cap:p.cap,introduces:p.introduces,decisions:p.decisions};})(r.gardens[0])');
  assert.deepStrictEqual([g1.w, g1.h, g1.cap - g1.par, g1.introduces, g1.decisions], [10, 7, 3, 'move-n', 0], 'Gr 5: 10×7, slack 3, move n first');
  await tap(cdp, '[data-add="left"]');
  await tap(cdp, '#plRun');
  await chrome.waitFor(cdp, 'ThinkaPlanner.peek().wrong === 1', 6000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await chrome.waitFor(cdp, "document.getElementById('plOops').textContent.length > 0", 3000);
  await chrome.sleep(250);
  await tap(cdp, '#plClear');
  const p1 = await parPlan(cdp, 0);
  await buildProgram(cdp, p1);
  assert.strictEqual(Number(await textOf(cdp, '#plCount')), g1.par);
  await stroke(cdp, 'Enter');
  ok('Gr 5 garden 1: a wrong run is one purple wrong attempt, then move n at par with Enter');

  // Garden 2: if/else in two gardens. The hint marks the wrong rule card.
  await scene(cdp, 'garden2', 10000);
  await checkLayout(cdp, 'gr5 garden 2');
  const g2 = await peek(cdp, '(function(p){return {gardens:p.gardens.length,decisions:p.decisions,introduces:p.introduces};})(r.gardens[1])');
  assert.deepStrictEqual([g2.introduces, g2.decisions, g2.gardens], ['if-else', 1, 2], 'Gr 5 if/else from puzzle 2');
  const p2 = await parPlan(cdp, 1);
  const ifAt = p2.findIndex((b) => b.op === 'if');
  const other = p2[ifAt].rule === 'dry-water-else-pick' ? 'dry-pick-else-water' : 'dry-water-else-pick';
  await buildProgram(cdp, p2.slice(0, ifAt).concat([{op: 'if', rule: other}]));
  await tap(cdp, '#plHint');
  await chrome.waitFor(cdp, `!!document.querySelector('#plProgram .rt-block.is-hint[data-i="${ifAt}"]')`, 3000);
  assert.match(await textOf(cdp, '#plQuip'), new RegExp('Block ' + (ifAt + 1) + ' goes wrong'));
  assert.strictEqual(await peek(cdp, 'r.hints'), 1);
  await tap(cdp, '#plProgram [data-del="' + ifAt + '"]');
  await buildProgram(cdp, p2.slice(ifAt));
  await tap(cdp, '#plRun');
  ok('Gr 5 garden 2: the "first wrong block" hint marks the wrong if/else card; fixed, it passes Garden A and B');

  // Garden 3: two decisions, three gardens.
  await scene(cdp, 'garden3', 10000);
  await checkLayout(cdp, 'gr5 garden 3');
  const p3 = await parPlan(cdp, 2);
  assert.strictEqual(p3.filter((b) => b.op === 'if').length, 2, 'two decision points');
  await buildProgram(cdp, p3);
  await checkLayout(cdp, 'gr5 garden 3 built');
  await shot(cdp, 'w6-gr5.png');
  await tap(cdp, '#plRun');
  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_planner') && JSON.parse(localStorage.getItem('thinkaBest_planner'))['g5-two']", 8000);
  ok('Gr 5 garden 3: one plan with two if/else blocks tends all three gardens; thinkaBest_planner saved');

  // The creative choice point: rules and scoring, previewed on their own Level 1.
  await scene(cdp, 'rules', 10000);
  await checkLayout(cdp, 'gr5 rules');
  assert.match(await textOf(cdp, '.pl-previewcard .rt-readout'), /Your Week 5 level/);
  await tap(cdp, '[data-rule="win:survive"]');
  await tap(cdp, '[data-rule="enemy:chase"]');
  await tap(cdp, '[data-rule="powerUp:sidekick-freeze-3s"]');
  await tap(cdp, '#plPtsUp');
  await tap(cdp, '#plCombo');
  assert.strictEqual(await textOf(cdp, '#plPts'), '25');
  const blocks = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('#plRuleBlocks .pl-rblock'),function(b){return b.textContent;})");
  assert.ok(blocks.some((b) => /win when timer 20 s ends/.test(b)), blocks.join(' | '));
  assert.ok(blocks.some((b) => /rival: chase the hero/.test(b)));
  assert.ok(blocks.some((b) => /score \+ 25/.test(b)));
  assert.ok(!blocks.some((b) => /streak/.test(b)), 'the combo block leaves when switched off');
  assert.ok(blocks.some((b) => /freezes the rival/.test(b)));
  assert.match(await textOf(cdp, '#plBalance'), /Week 4 Ledger target 60: reachable/);
  assert.strictEqual(await peek(cdp, 'r.wrong'), 1, 'choices are never wrong');
  await chrome.waitFor(cdp, "/Survived 20 seconds|Out of lives/.test(document.getElementById('plSimHud').textContent)", 15000);
  await chrome.evaluate(cdp, "document.querySelectorAll('.pl-fx').forEach(function(f){f.remove();});true");
  await checkLayout(cdp, 'gr5 rules chosen');
  await shot(cdp, 'w6-gr5-rules.png');
  const toast = await checkToast(cdp, 'gr5 rules');
  await tap(cdp, '#plSaveRules');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w6_exercise')==='1'", 8000);
  ok('Gr 5 rules: survive the timer, a chasing rival, freeze, 25 points, no combo; blocks and the W4 target follow; saved (toast at ' + toast.slot + ')');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Thabo');
  assert.strictEqual(prog.thinkaLesson_t1w6_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w6_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w6_exercise);
  assert.strictEqual(metric.game, 'garden');
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.grade, 5);
  assert.strictEqual(metric.wrongAttempts, 1, 'only the failed garden run counts; explore slips and choices never do');
  assert.strictEqual(metric.hintsUsed, 1);
  assert.deepStrictEqual(metric.meta.puzzles.map((p) => p.introduces), ['move-n', 'if-else', 'two-decisions']);
  assert.ok(metric.meta.puzzles.every((p) => p.blocks <= p.cap));
  assert.strictEqual(metric.meta.grid, '10x7');
  assert.strictEqual(metric.meta.cartVersion, 'v0.2');
  assert.deepStrictEqual([metric.meta.rules.win, metric.meta.rules.enemy, metric.meta.rules.points, metric.meta.rules.combo, metric.meta.rules.from],
    ['survive', 'chase', 25, false, 'own']);
  const best = JSON.parse(prog.thinkaBest_planner);
  assert.ok(best['g5-moven'] && best['g5-ifelse'] && best['g5-two']);
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.title, 'Seed Sprint');
  assert.strictEqual(cart.theme, 'fynbos-neon');
  assert.deepStrictEqual([cart.rules.win, cart.rules.enemy, cart.rules.points, cart.rules.combo, cart.rules.powerUp, cart.rules.from],
    ['survive', 'chase', 25, null, 'sidekick-freeze-3s', 'own']);
  assert.strictEqual(cart.rules.code, undefined, 'the Arcade Crew saves rule cards, not code');
  assert.strictEqual(cart.level.from, 'own:starter:switchback', 'the W5 level is untouched');
  assert.ok(cart.versions.some((v) => v.tag === 'v0.1' && v.week === 5));
  assert.ok(cart.versions.some((v) => v.tag === 'v0.2' && v.week === 6));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  ok('Gr 5 progress, garden metric, thinkaBest_planner and the v0.2 cart (cart.rules) are on the hub');
}

// ---------------------------------------------------------------------------
// Grade 8 · Studio Crew with the CAT Desk.

/** Build condition i of the query: field, then test, then the typed value. */
async function condition(cdp, i, field, op, value) {
  await choose(cdp, '[data-cf="' + i + '"]', field);
  await choose(cdp, '[data-co="' + i + '"]', op);
  await typeInto(cdp, '[data-cv="' + i + '"]', String(value));
}

async function playGrade8(cdp, base, dataDir) {
  await seedCart(cdp, base, 'space-veld', 'Night Market', 'crossroads');

  // Explore 1: linear search, two empty drawers first.
  await scene(cdp, 'linear');
  assert.match(await textOf(cdp, '#plCrew'), /Gr 8 · Studio Crew/);
  await checkLayout(cdp, 'gr8 linear');
  const shelf = await peek(cdp, 'PlannerBank.searchShelf(r.seed)');
  const hits = shelf.linear.map((rec, i) => (rec.species === shelf.target ? i : -1)).filter((i) => i >= 0);
  const misses = shelf.linear.map((rec, i) => i).filter((i) => hits.indexOf(i) === -1).slice(0, 2);
  for (const i of misses.concat([hits[0]])) {
    await tap(cdp, '[data-drawer="' + i + '"]');
  }
  await scene(cdp, 'binary', 8000);
  await checkLayout(cdp, 'gr8 binary');

  // Explore 2: binary search. A far-off drawer gets the purple "middle" tip (free), then halving.
  const target = shelf.sorted.findIndex((d) => d.height_cm === shelf.find);
  let lo = 0;
  let hi = 31;
  let first = target > 8 ? 0 : 31;
  for (let k = 0; k < 8; k++) {
    const guess = k === 0 ? first : Math.floor((lo + hi) / 2);
    await tap(cdp, '[data-drawer="' + guess + '"]');
    if (k === 0) {
      await chrome.waitFor(cdp, "/middle drawer/.test(document.getElementById('plOops').textContent)", 3000);
      assert.notStrictEqual(await oopsColour(cdp), BRICK);
    }
    if (guess === target) break;
    if (guess < target) lo = guess + 1;
    else hi = guess - 1;
  }
  assert.strictEqual(await peek(cdp, 'r.wrong'), 0, 'explore tips never count as wrong');
  ok('Gr 8 explore: linear search drawer by drawer, then binary search (a free purple "middle drawer" tip)');

  // Request 1 (AND): a Number-vs-text mix-up is explained (free), then one wrong Send.
  await scene(cdp, 'query1', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  assert.match(await textOf(cdp, '.pr-chip--cat'), /CAT Desk · Seed Bank/);
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.os-win[data-win=\"seedbank\"] .pl-table')"), 'the table opens in Signal OS');
  await checkLayout(cdp, 'gr8 query 1');
  const reqs = await peek(cdp, 'r.bank.requests');
  assert.deepStrictEqual(reqs.map((r) => r.id), ['and-text', 'and-stock', 'and-sort']);
  assert.strictEqual(await peek(cdp, 'r.bank.records.length'), 84);
  await condition(cdp, 0, 'height_cm', '>', 'tall');
  await tap(cdp, '#plRunQ');
  await chrome.waitFor(cdp, "/height_cm is a Number field/.test(document.getElementById('plOops').textContent)", 3000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  assert.ok(await chrome.evaluate(cdp, "document.querySelector('[data-cond=\"0\"]').classList.contains('is-wrong')"));
  assert.strictEqual(await peek(cdp, 'r.wrong'), 0, 'a type mix-up is explained, never counted');
  const [c1, c2] = reqs[0].query.where;
  await condition(cdp, 0, c1.field, c1.op, c1.value);
  await tap(cdp, '#plRunQ');
  await chrome.waitFor(cdp, "/record/.test(document.getElementById('plResult').textContent)", 3000);
  await tap(cdp, '#plSend');
  await chrome.waitFor(cdp, 'ThinkaPlanner.peek().wrong === 1', 3000);
  assert.match(await textOf(cdp, '#plOops'), /should not be there/);
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.pl-table tr.is-odd')"), 'the record that should not be there is marked');
  await tap(cdp, '#plAddCond');
  await condition(cdp, 1, c2.field, c2.op, c2.value);
  assert.match(await textOf(cdp, '#plSql'), new RegExp("WHERE colour = '" + c1.value + "' AND water = '" + c2.value + "'"));
  await stroke(cdp, 'Enter');
  await chrome.waitFor(cdp, `document.getElementById('plResult').textContent === '${reqs[0].answerCount} record${reqs[0].answerCount === 1 ? '' : 's'} match'`, 3000);
  await tap(cdp, '#plSend');
  ok('Gr 8 request 1: "height_cm > tall" explained in purple (free), one condition sent (one wrong attempt, the odd record marked), then colour AND water');

  // Request 2: the "odd record out" hint, then the second criterion.
  await scene(cdp, 'query2', 10000);
  await checkLayout(cdp, 'gr8 query 2');
  const [s1, s2] = reqs[1].query.where;
  await condition(cdp, 0, s1.field, s1.op, s1.value);
  await tap(cdp, '#plHint');
  await chrome.waitFor(cdp, "/should not be there/.test(document.getElementById('plQuip').textContent)", 3000);
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.pl-table tr.is-odd')"));
  assert.strictEqual(await peek(cdp, 'r.hints'), 1);
  await tap(cdp, '#plAddCond');
  await condition(cdp, 1, s2.field, s2.op, s2.value);
  await tap(cdp, '#plSend');
  ok('Gr 8 request 2: the "odd record out" hint marks a record; in_stock = Yes AND height_cm < n');

  // Request 3: AND and a sort, tallest first.
  await scene(cdp, 'query3', 10000);
  await checkLayout(cdp, 'gr8 query 3');
  const [t1, t2] = reqs[2].query.where;
  await condition(cdp, 0, t1.field, t1.op, t1.value);
  await tap(cdp, '#plAddCond');
  await condition(cdp, 1, t2.field, t2.op, t2.value);
  await choose(cdp, '#plSortField', 'height_cm');
  await choose(cdp, '#plSortDir', 'desc');
  await tap(cdp, '#plRunQ');
  await chrome.waitFor(cdp, "/record/.test(document.getElementById('plResult').textContent)", 3000);
  const shown = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('.pl-table tbody tr[data-rec]'),function(r){return Number(r.getAttribute('data-rec'));})");
  assert.deepStrictEqual(shown, reqs[2].answer.slice(0, 10), 'tallest first');
  assert.match(await textOf(cdp, '#plSql'), /ORDER BY height_cm DESC;$/);
  await checkLayout(cdp, 'gr8 query 3 built');
  await shot(cdp, 'w6-gr8-seedbank.png');
  await tap(cdp, '#plSend');
  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_query') && JSON.parse(localStorage.getItem('thinkaBest_query'))['and-sort']", 6000);
  ok('Gr 8 request 3: region AND height, sorted descending; thinkaBest_query saved');

  // Design view: data types and the primary key (one wrong type).
  await scene(cdp, 'design', 10000);
  await checkLayout(cdp, 'gr8 design');
  const cards = await peek(cdp, 'r.design.spec.cards');
  assert.deepStrictEqual(cards.map((c) => c.id), ['germ', 'photo', 'key']);
  await tap(cdp, '[data-type="Text"]');
  await chrome.waitFor(cdp, 'ThinkaPlanner.peek().wrong === 2', 3000);
  assert.match(await textOf(cdp, '#plOops'), /counted and compared/);
  for (const [k, c] of cards.entries()) {
    if (k === cards.length - 1) {
      await checkLayout(cdp, 'gr8 design typed');
      await shot(cdp, 'w6-gr8-design.png');
    }
    await tap(cdp, '[data-type="' + c.answer + '"]');
    await chrome.sleep(60);
  }
  ok('Gr 8 design view: germination_days is a Number (after a purple Text), has_photo Yes/No, the primary key is id');

  // Rules in code: score() with points per item (a loop is refused first).
  await scene(cdp, 'rules', 10000);
  await checkLayout(cdp, 'gr8 rules');
  const starter = await chrome.evaluate(cdp, "document.getElementById('plSrc').value");
  assert.ok(/let points = 10;/.test(starter) && !/combo >=/.test(starter), 'Gr 8 score() starts with points per item');
  await tap(cdp, '[data-rule="enemy:chase"]');
  await tap(cdp, '[data-rule="powerUp:star-double-5s"]');
  assert.match(await textOf(cdp, '#plEnemyCode'), /function chase\(e, hero\)/);
  assert.match(await chrome.evaluate(cdp, "document.getElementById('plSrc').value"), /if \(doubled\)/, 'choosing Double adds the doubled lines');
  await typeInto(cdp, '#plSrc', 'function score(item, combo, doubled) {\n  let points = 25;\n  while (doubled) {\n    points = points * 2;\n  }\n  return points;\n}');
  await chrome.waitFor(cdp, "/\"while\" is not allowed/.test(document.getElementById('plOops').textContent)", 3000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('plSaveRules').disabled"), true, 'no save while it does not compile');
  const mine = 'function score(item, combo, doubled) {\n  let points = 25;\n  if (doubled) {\n    points = points * 2;\n  }\n  return points;\n}';
  await typeInto(cdp, '#plSrc', mine);
  await chrome.waitFor(cdp, "!document.getElementById('plSaveRules').disabled", 3000);
  const cases = await textOf(cdp, '#plCases');
  assert.match(cases, /score\("seed", 1, false\) → 25/);
  assert.match(cases, /score\("seed", 1, true\) → 50/);
  await chrome.waitFor(cdp, "/Win|Out of lives|Still playing/.test(document.getElementById('plSimHud').textContent)", 15000);
  await chrome.evaluate(cdp, "document.querySelectorAll('.pl-fx').forEach(function(f){f.remove();});true");
  await checkLayout(cdp, 'gr8 rules written');
  await shot(cdp, 'w6-gr8.png');
  const toast = await checkToast(cdp, 'gr8 rules');
  await tap(cdp, '#plSaveRules');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w6_exercise')==='1'", 8000);
  ok('Gr 8 rules in code: a while loop refused in purple, then score() with 25 points and the double; the preview replays it (toast at ' + toast.slot + ')');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Kagiso');
  assert.strictEqual(prog.thinkaLesson_t1w6_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w6_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w6_exercise);
  assert.strictEqual(metric.game, 'seedbank');
  assert.strictEqual(metric.grade, 8);
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.wrongAttempts, 2, 'the wrong Send and the wrong data type');
  assert.strictEqual(metric.hintsUsed, 1);
  assert.deepStrictEqual(metric.meta.queries.map((q) => q.id), ['and-text', 'and-stock', 'and-sort']);
  assert.deepStrictEqual(metric.meta.queries.map((q) => q.criteria), [2, 2, 2]);
  assert.strictEqual(metric.meta.queries[2].sorted, true);
  assert.strictEqual(metric.meta.records, 84);
  assert.strictEqual(metric.meta.design.cards, 3);
  assert.strictEqual(metric.meta.cat.strand, 'database');
  assert.deepStrictEqual([metric.meta.cat.wrong, metric.meta.cat.hints], [2, 1]);
  assert.deepStrictEqual([metric.meta.rules.enemy, metric.meta.rules.powerUp, metric.meta.rules.points, metric.meta.rules.code], ['chase', 'star-double-5s', 10, true]);
  const best = JSON.parse(prog.thinkaBest_query);
  assert.ok(best['and-text'] && best['and-stock'] && best['and-sort']);
  assert.strictEqual(best['and-sort'].grade, 8);
  const cat = JSON.parse(prog.thinkaCat_t1);
  assert.ok(cat.database >= 1, 'the Seed Bank feeds thinkaCat_t1.database');
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.title, 'Night Market');
  assert.strictEqual(cart.theme, 'space-veld');
  assert.deepStrictEqual([cart.rules.win, cart.rules.enemy, cart.rules.powerUp, cart.rules.from], ['collect-all', 'chase', 'star-double-5s', 'own']);
  assert.strictEqual(cart.rules.code.score, mine, 'their own score() is saved');
  assert.match(cart.rules.code.enemy, /function chase\(e, hero\)/);
  assert.strictEqual(cart.level.from, 'own:starter:crossroads');
  assert.ok(cart.versions.some((v) => v.tag === 'v0.2' && v.week === 6));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  ok('Gr 8 Seed Bank metric with the design round, thinkaBest_query, thinkaCat_t1.database and the v0.2 cart (score() code) are on the hub');
}

// ---------------------------------------------------------------------------
// Every screen for Grades 4–9 fits 1366×768 with the toast off its controls.

async function startScene(cdp, grade, id) {
  await chrome.evaluate(cdp, `(function(){
    var all = ThinkaModules.planner.scenes('', ${grade}).concat(ThinkaModules.planner.exercise('', ${grade}));
    var sc = all.filter(function(s){return s.id === ${JSON.stringify(id)};});
    ThinkaPlayer.start({scenes: sc, band: '', grade: ${grade}, week: 6, fast: true, stay: true, lessonId: 't1w6'});
    return true;
  })()`);
  await scene(cdp, id);
}

async function layoutSweep(cdp, base) {
  const shots = {4: ['garden3'], 6: ['garden1'], 7: ['relay2', 'rules'], 9: ['query1', 'query2', 'design', 'rules']};
  let screens = 0;
  for (const grade of [4, 5, 6, 7, 8, 9]) {
    // Solving a single scene can mark the explainer done for this child, so every scene is started by id.
    await chrome.go(cdp, base + '/lesson-play.html?week=6&fast=1&grade=' + grade);
    await chrome.waitFor(cdp, "!!document.querySelector('.pl-app') && !!window.ThinkaPlayer", 10000);
    const ids = await chrome.evaluate(cdp, 'ThinkaModules.planner.scenes("",' + grade + ').map(function(s){return s.id;})' +
      '.concat(ThinkaModules.planner.exercise("",' + grade + ').map(function(s){return s.id;}))');
    for (const id of ids) {
      await startScene(cdp, grade, id);
      assert.match(await textOf(cdp, '#plCrew'), new RegExp('Gr ' + grade + ' · ' + (grade >= 7 ? 'Studio' : 'Arcade') + ' Crew'));
      await checkLayout(cdp, 'gr' + grade + ' ' + id);
      await checkToast(cdp, 'gr' + grade + ' ' + id);
      screens++;
      if (grade === 6 && id === 'garden1') {
        // Peek at the code: the rule card reads as an if / else if statement.
        await tap(cdp, '[data-add^="if:dry-water-elif"]');
        await tap(cdp, '#plPeek');
        assert.match(await textOf(cdp, '#plPeekCode'), /if \(bed\.dry\) \{\n {2}water\(\);\n\} else if \(bed\.ripe\)/);
        await checkLayout(cdp, 'gr6 peek');
      }
      if (/^garden/.test(id)) {
        // Fill the program box to the cap: nothing hides under it.
        for (let k = 0; k < 30; k++) {
          if (await chrome.evaluate(cdp, "document.querySelector('[data-add=\"move\"]').disabled")) break;
          await tap(cdp, '[data-add="' + (k % 3 === 2 ? 'right' : 'move') + '"]');
        }
        assert.ok(await chrome.evaluate(cdp, "document.querySelector('[data-add=\"move\"]').disabled"), 'the cap stops the palette');
        await checkLayout(cdp, 'gr' + grade + ' ' + id + ' at cap');
      }
      if (grade === 7 && id === 'relay1') {
        // The jump relay end to end: the starter is a pass-through loop; JUMPZ makes it a filter.
        assert.match(await chrome.evaluate(cdp, "document.getElementById('plCode').value"), /^top:\nIN\nOUT\nJUMP top$/);
        const ref = await peek(cdp, 'r.relays[0].ref');
        await typeInto(cdp, '#plCode', ref);
        assert.strictEqual(Number(await textOf(cdp, '#plCount')), 4, 'labels do not count towards size');
        await tap(cdp, '#plRun');
        await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_relay_zeros')", 8000);
        assert.match(await textOf(cdp, '#plReadout'), /Outbox matches/);
      }
      if (grade === 7 && id === 'relay2') {
        // Over the cap: the editor scrolls inside, the card never grows.
        await typeInto(cdp, '#plCode', 'top:\n' + 'IN\nCOPYTO 0\n'.repeat(9) + 'JUMP top');
        await chrome.waitFor(cdp, "document.querySelector('.rt-count').classList.contains('is-full')", 2000);
        await checkLayout(cdp, 'gr7 relay2 over cap');
        await tap(cdp, '#plRun');
        await chrome.waitFor(cdp, "/over the limit of/.test(document.getElementById('plOops').textContent)", 2000);
        await typeInto(cdp, '#plCode', 'top:\nIN\nCOPYTO 0\nIN\nCOPYTO 1\nSUB 0\nJUMPN skip\nCOPYFROM 1\nOUT\nJUMP top\nskip:\nCOPYFROM 0\nOUT\nJUMP top');
      }
      if (grade === 7 && id === 'rules') {
        // Gr 7 writes the rival: chase() is half-written, so Save waits for the up and down lines.
        assert.match(await chrome.evaluate(cdp, "document.getElementById('plSrc').value"), /function chase\(e, hero\)[\s\S]*Your turn/);
        assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('plSaveRules').disabled"), true);
        assert.match(await textOf(cdp, '#plCases'), /straight above, chase\(\) says "stay"/);
        await typeInto(cdp, '#plSrc', await chrome.evaluate(cdp, "PlannerBank.enemySource({enemy:'chase'})"));
        await chrome.waitFor(cdp, "!document.getElementById('plSaveRules').disabled", 3000);
        await checkLayout(cdp, 'gr7 rules written');
      }
      if (/^query/.test(id)) {
        // Every condition the grade allows, at once: the builder still fits.
        const max = grade === 9 ? 3 : 2;
        for (let k = 1; k < max; k++) await tap(cdp, '#plAddCond');
        assert.strictEqual(await chrome.evaluate(cdp, "document.querySelectorAll('.pl-cond').length"), max);
        assert.strictEqual(await chrome.evaluate(cdp, "!!document.getElementById('plJoin')"), grade === 9, 'only Gr 9 can switch AND to OR');
        if (grade === 9 && id === 'query1') {
          await tap(cdp, '#plJoin');
          assert.strictEqual(await textOf(cdp, '#plJoin'), 'OR');
        }
        await checkLayout(cdp, 'gr' + grade + ' ' + id + ' full builder');
      }
      if (id === 'rules' && grade <= 6) {
        await tap(cdp, '[data-rule="win:reach-goal"]');
        await tap(cdp, '[data-rule="enemy:bounce"]');
        await checkLayout(cdp, 'gr' + grade + ' rules changed');
      }
      if ((shots[grade] || []).indexOf(id) !== -1) {
        await chrome.evaluate(cdp, "document.querySelectorAll('.pl-fx').forEach(function(f){f.remove();});true");
        await shot(cdp, 'w6-gr' + grade + '-' + id + '.png');
      }
      if (grade === 7) {
        assert.ok(ids.indexOf('query1') === -1 && ids.indexOf('design') === -1, 'Grade 7 has no CAT Desk');
      }
    }
  }
  // Overtime ("Keep going") screens: a tier-4 garden, a jump relay, an extra request.
  for (const [grade, want] of [[5, /Seeds past the hedge/], [7, /Add until zero/], [8, /collected before 2026/], [9, /tallest first/]]) {
    await chrome.go(cdp, base + '/lesson-play.html?week=6&overtime=1&fast=1&stay=1&grade=' + grade);
    await scene(cdp, 'overtime', 10000);
    assert.match(await chrome.evaluate(cdp, "document.querySelector('.pl-app').textContent"), want);
    await checkLayout(cdp, 'gr' + grade + ' overtime');
    await checkToast(cdp, 'gr' + grade + ' overtime');
    screens++;
  }
  ok('all ' + screens + ' screens for Gr 4–9 (with overtime) fit 1366×768 with nothing clipped (programs at the cap, full query builders), ' +
    'and the badge toast never covers a primary control on any of them');
}

async function main() {
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-w6-'));
  const port = await freePort();
  const hub = await startHub(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  let browser = null;
  try {
    const classes = {};
    for (const [name, grade, kids] of [['Grade 5 Garden', 5, ['Thabo', 'Naledi']], ['Grade 8 Studio', 8, ['Kagiso']],
      ['Grade 6 Garden', 6, ['Lindiwe']], ['Grade 7 Studio', 7, ['Pieter']], ['Grade 2 Garden', 2, ['Mpho']]]) {
      const c = await api(port, 'POST', '/class/api/classes', {name: name, grade: grade, pinRequired: false});
      assert.ok(c.ok);
      classes[name] = c['class'].id;
      // This test plays Week 6: the Teacher opens the weeks for every class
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

    // Routing by ?grade=: Grades 1–3 keep algorithm, 4–9 get planner.
    for (const [grade, slug] of [[1, 'algorithm'], [3, 'algorithm'], [4, 'planner'], [6, 'planner'], [7, 'planner'], [9, 'planner']]) {
      await chrome.go(cdp, base + '/lesson-play.html?week=6&grade=' + grade);
      await chrome.waitFor(cdp, 'window.ThinkaLessonLoader && document.getElementById("xpRoot")');
      assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaLessonLoader.resolveSlug().slug'), slug, 'grade ' + grade);
    }

    // Signed-in children: the session's grade picks the crew (no ?grade=).
    for (const [cls, kid, grade, crewName, first] of [['Grade 6 Garden', 'Lindiwe', 6, 'Arcade Crew', 'sortnet'],
      ['Grade 7 Studio', 'Pieter', 7, 'Studio Crew', 'linear']]) {
      await signIn(cdp, base, cls, kid);
      await chrome.go(cdp, base + '/lesson-play.html?week=6&fast=1');
      await scene(cdp, first);
      assert.match(await textOf(cdp, '#plCrew'), new RegExp('Gr ' + grade + ' · ' + crewName));
      assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.pl-app').getAttribute('data-crew')"), grade >= 7 ? 'studio' : 'arcade');
      assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-band')"), grade >= 7 ? 'senior' : 'intermediate');
      const flow = await chrome.evaluate(cdp, 'ThinkaModules.planner.exercise("",' + grade + ').map(function(s){return s.id;}).join()');
      assert.strictEqual(flow, grade >= 7 ? 'relay1,relay2,relay3,rules' : 'garden1,garden2,garden3,rules');
      await checkLayout(cdp, 'gr' + grade + ' signed in');
      await signOut(cdp);
    }
    await signIn(cdp, base, 'Grade 2 Garden', 'Mpho');
    await chrome.go(cdp, base + '/lesson-play.html?week=6&fast=1&stay=1');
    await chrome.waitFor(cdp, "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='recipe'", 8000);
    assert.strictEqual(await chrome.evaluate(cdp, "!!document.querySelector('.pl-app')"), false, 'Gr 2 never sees planner');
    assert.strictEqual(await chrome.evaluate(cdp, "!!window.ThinkaModules && !!ThinkaModules.planner"), false, 'planner.js is not even loaded');
    await signOut(cdp);
    ok('Grade 6 gets the Arcade Crew (Fynbos Garden), Grade 7 the Studio Crew (jump relays); Grades 1–3 keep the algorithm lesson');

    // The sweep runs as its own child so Thabo and Kagiso start clean.
    await signIn(cdp, base, 'Grade 5 Garden', 'Naledi');
    await layoutSweep(cdp, base);
    await signOut(cdp);

    await signIn(cdp, base, 'Grade 5 Garden', 'Thabo');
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
