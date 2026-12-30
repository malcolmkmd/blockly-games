#!/usr/bin/env node
/**
 * Week 5 (t1w5, module route) end to end on the class hub at 1366×768.
 *
 * A Grade 5 child (Arcade Crew) fills the missing block and fixes a
 * swapped order, flies three Karoo Trails built from Studio Blocks (one
 * failed run in purple, one hint), then paints their own Level 1: a blank
 * map the solver says can't be finished, a dragged trail, thorns that
 * block it, a detour that fixes it, a collectible and a rival, the intro
 * sequence, then Save (cart v0.1).
 * A Grade 8 child (Studio Crew) orders the Parsons lines, predicts a
 * relay, solves three Signal Relays (one wrong outbox, one built from the
 * instruction buttons), completes the CAT Network Lab (a real ping to the
 * hub, LAN vs WAN, IP addressing, the broken route) and saves Level 1 from
 * the console map editor. Real keyboard and mouse events through CDP.
 *
 * Checks: Grade 6 gets the Arcade Crew and Grade 7 the Studio Crew,
 * Grades 1–3 keep the sequence lesson, no Next button, purple (never red)
 * mistakes, nothing clipped or scrolling at 1366×768 for Gr 4–9, the badge
 * toast stays off primary controls, and progress, metrics, personal bests,
 * CAT stars and the v0.1 cart reach the hub.
 * Screenshots: $THINKA_SHOTS (default /Users/malcolmk/Development/thinka-gr49-shots)
 *   w5-gr5.png, w5-gr5-map.png, w5-gr8.png, w5-gr8-netlab.png and stage shots.
 * Run: CHROME=/path/to/chrome node build/test_w5_browser.js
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
  await chrome.waitFor(cdp, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')===${JSON.stringify(id)} && document.querySelector('.rt-app')`, timeout || 8000);
  await chrome.sleep(140);
}

/** Nothing critical leaves the 1366×768 frame or its card, and the page never scrolls. */
async function checkLayout(cdp, label) {
  const report = await chrome.evaluate(cdp, `(function(){
    var bad = [];
    var doc = document.documentElement;
    if (doc.scrollHeight > ${H} + 1) bad.push('page scrolls vertically: ' + doc.scrollHeight);
    if (doc.scrollWidth > ${W} + 1) bad.push('page scrolls sideways: ' + doc.scrollWidth);
    var app = document.querySelector('.rt-app');
    if (!app) return ['no lesson app'];
    var ar = app.getBoundingClientRect();
    if (ar.bottom > ${H} + 1 || ar.right > ${W} + 1) bad.push('app outside frame');
    document.querySelectorAll('.rt-app [data-critical]').forEach(function(el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var name = (el.id || el.getAttribute('data-add') || el.getAttribute('data-tool') || el.getAttribute('data-starter') ||
        el.className.baseVal || el.className || el.tagName) + '';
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
    document.querySelectorAll('.rt-progwrap, .rt-lines, .rt-editor, .rt-mapwrap, .rt-boardwrap, .rt-stationwrap').forEach(function(el) {
      if (el.scrollHeight > el.clientHeight + 2) bad.push('clipped inside: ' + el.className + ' ' + el.scrollHeight + '>' + el.clientHeight);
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

/** A real "New badge" toast never touches a primary control or a [data-critical] element. */
async function checkToast(cdp, label) {
  await chrome.waitFor(cdp, 'window.ThinkaRewards && ThinkaRewards.showToast && ThinkaRewards.AVOID', 8000);
  await chrome.evaluate(cdp, "ThinkaRewards.showToast('typing-speed')");
  await chrome.waitFor(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');" +
    "return t&&!t.hidden&&getComputedStyle(t).visibility!=='hidden'&&t.getBoundingClientRect().width>0;})()", 5000);
  await chrome.sleep(320);
  const report = await chrome.evaluate(cdp, `(function(){
    var t = document.getElementById('thinkaBadgeToast');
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
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');t.hidden=true;})()");
  return report;
}

async function oopsColour(cdp) {
  return chrome.evaluate(cdp, "getComputedStyle(document.getElementById('rtOops')).color");
}

async function textOf(cdp, selector) {
  return chrome.evaluate(cdp, `document.querySelector(${JSON.stringify(selector)}).textContent.replace(/\\u00a0/g, ' ')`);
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
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');if(t)t.hidden=true;return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

// ---------------------------------------------------------------------------
// Studio Blocks helpers.

async function setN(cdp, n) {
  for (let k = 0; k < 10; k++) {
    const cur = Number(await textOf(cdp, '#rtN'));
    if (cur === n) return;
    await tap(cdp, cur < n ? '#rtNUp' : '#rtNDown');
  }
  throw new Error('could not set move n to ' + n);
}

/** Tap the palette to build a program: [{op, n}]. */
async function buildProgram(cdp, program) {
  for (const b of program) {
    if (b.op === 'move' && b.n > 1) {
      await setN(cdp, b.n);
      await tap(cdp, '[data-add="moveN"]');
    } else {
      await tap(cdp, '[data-add="' + (b.op === 'move' ? 'move' : b.op) + '"]');
    }
  }
}

async function parProgram(cdp, index) {
  return chrome.evaluate(cdp, `(function(){var t=ThinkaRoute.peek().trails[${index}];` +
    'return JSON.parse(JSON.stringify(ThinkaSolver.programFor(t.route,t.toolbox)));})()');
}

async function cellAt(cdp, x, y) {
  return centre(cdp, '#rtHit i[data-x="' + x + '"][data-y="' + y + '"]');
}

async function paintCell(cdp, x, y) {
  const p = await cellAt(cdp, x, y);
  await click(cdp, p.x, p.y);
  await chrome.sleep(40);
}

/** A real drag across the map: press, move through each cell, release. */
async function dragCells(cdp, cells) {
  const pts = [];
  for (const [x, y] of cells) pts.push(await cellAt(cdp, x, y));
  await mouse(cdp, 'mouseMoved', pts[0].x, pts[0].y);
  await mouse(cdp, 'mousePressed', pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) {
    await mouse(cdp, 'mouseMoved', p.x, p.y, {buttons: 1, button: 'left'});
    await chrome.sleep(30);
  }
  const last = pts[pts.length - 1];
  await mouse(cdp, 'mouseReleased', last.x, last.y, {buttons: 0});
}

async function mapCheck(cdp) {
  return chrome.evaluate(cdp, 'JSON.parse(JSON.stringify(RouteBank.mapCheck(ThinkaRoute.peek().map.tiles)))');
}

// ---------------------------------------------------------------------------
// Grade 5 · Arcade Crew.

async function playGrade5(cdp, base, dataDir) {
  // The child's W2–W3 cart: Karoo Dusk, a title and tagline.
  await chrome.go(cdp, base + '/lesson-play.html?week=5&fast=1');
  await chrome.waitFor(cdp, 'window.ThinkaCart && document.querySelector(".rt-app")');
  await chrome.evaluate(cdp, "ThinkaCart.setTheme('karoo-dusk');ThinkaCart.patch('title','Dune Dash');" +
    "ThinkaCart.patch('tagline','Beat the dust storm');true");
  await chrome.go(cdp, base + '/lesson-play.html?week=5&fast=1');

  await scene(cdp, 'gap');
  assert.match(await textOf(cdp, '#rtCrew'), /Gr 5 · Arcade Crew/);
  await checkLayout(cdp, 'gr5 gap');
  await tap(cdp, '[data-fill="right"]');
  await chrome.waitFor(cdp, "document.getElementById('rtOops').textContent.length > 0", 4000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK, 'bumps are purple, never red');
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaRoute.peek().wrong'), 0, 'an explore bump never counts as wrong');
  await shot(cdp, 'w5-gr5-gap.png');
  await chrome.waitFor(cdp, "!!document.querySelector('.rt-block--gap')", 4000);
  await tap(cdp, '[data-fill="left"]');

  await scene(cdp, 'swap');
  await checkLayout(cdp, 'gr5 swap');
  await tap(cdp, '#rtRun');
  await chrome.waitFor(cdp, "/Bump at block 3\\. The turn at block 2 came too early/.test(document.getElementById('rtReadout').textContent)", 4000);
  assert.match(await textOf(cdp, '#rtOops'), /turn at block 2 runs too early/);
  await chrome.sleep(200);
  await tap(cdp, '#rtProgram .rt-block[data-i="1"]');
  await tap(cdp, '#rtProgram .rt-block[data-i="2"]');
  ok('Gr 5 explore: fill the gap (a free purple bump first), then swap two blocks back into order');

  // Trail 1: one failed run (a wrong attempt, in purple), then par.
  await scene(cdp, 'trail1', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  ok('the explore flows straight into Karoo Trails with no tap-through');
  await checkLayout(cdp, 'gr5 trail 1');
  const t1 = await chrome.evaluate(cdp, 'JSON.parse(JSON.stringify((function(t){return {w:t.level.w,h:t.level.h,par:t.par,cap:t.cap,introduces:t.introduces,turns:t.turns};})(ThinkaRoute.peek().trails[0])))');
  assert.deepStrictEqual([t1.w, t1.h, t1.cap - t1.par, t1.introduces, t1.turns], [10, 7, 3, 'move-n', 1], 'Gr 5: 10×7, slack 3, move n, one turn');
  await tap(cdp, '[data-add="left"]');
  await tap(cdp, '#rtRun');
  await chrome.waitFor(cdp, 'ThinkaRoute.peek().wrong === 1', 6000);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await chrome.waitFor(cdp, "/Not there|Bump/.test(document.getElementById('rtOops').textContent)", 3000);
  await chrome.sleep(250);
  await tap(cdp, '#rtClear');
  await buildProgram(cdp, await parProgram(cdp, 0));
  assert.strictEqual(Number(await textOf(cdp, '#rtCount')), t1.par);
  await stroke(cdp, 'Enter');
  ok('Gr 5 trail 1: a wrong run bumps in purple (one wrong attempt), then move n at par with Enter');

  // Trail 2: the hint marks the first wrong block.
  await scene(cdp, 'trail2', 10000);
  await checkLayout(cdp, 'gr5 trail 2');
  const p2 = await parProgram(cdp, 1);
  await buildProgram(cdp, [p2[0], {op: p2[1].op === 'left' ? 'right' : 'left'}]);
  await tap(cdp, '#rtHint');
  await chrome.waitFor(cdp, "!!document.querySelector('#rtProgram .rt-block.is-hint[data-i=\"1\"]')", 3000);
  assert.match(await textOf(cdp, '#rtQuip'), /Block 2 leaves the shortest trail/);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaRoute.peek().hints'), 1);
  await tap(cdp, '#rtProgram [data-del="1"]');
  await buildProgram(cdp, p2.slice(1));
  await tap(cdp, '#rtRun');
  ok('Gr 5 trail 2: "first wrong block" hint highlights block 2 in purple; fixed and flown');

  // Trail 3: the water drop.
  await scene(cdp, 'trail3', 10000);
  await checkLayout(cdp, 'gr5 trail 3');
  const p3 = await parProgram(cdp, 2);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaRoute.peek().trails[2].level.items.length'), 1);
  await buildProgram(cdp, p3);
  await checkLayout(cdp, 'gr5 trail 3 built');
  await shot(cdp, 'w5-gr5.png');
  await tap(cdp, '#rtRun');
  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_trail')", 6000);
  ok('Gr 5 trail 3: collects the drop on the spur and lands at the windpump; thinkaBest_trail saved');

  // Level 1: blank → unwinnable → dragged trail → thorns → detour → save.
  await scene(cdp, 'map', 10000);
  await checkLayout(cdp, 'gr5 map');
  assert.ok(await chrome.evaluate(cdp, "document.getElementById('rtVerdict').classList.contains('is-ok')"), 'the starter can be finished');
  await tap(cdp, '[data-starter="blank"]');
  await chrome.waitFor(cdp, "document.getElementById('rtVerdict').classList.contains('is-no')");
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('rtSaveMap').disabled"), true, 'no save until it can be finished');
  assert.match(await textOf(cdp, '#rtVerdict'), /No way through yet/);
  assert.ok(await chrome.evaluate(cdp, "document.querySelectorAll('.rt-blocked').length > 0"), 'the blocked spot is shaded');
  assert.notStrictEqual(await chrome.evaluate(cdp, "getComputedStyle(document.querySelector('#rtVerdict b')).color"), BRICK);
  await tap(cdp, '[data-tool="trail"]');
  await dragCells(cdp, [[2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4]]);
  await chrome.waitFor(cdp, "document.getElementById('rtVerdict').classList.contains('is-ok')", 3000);
  let mc = await mapCheck(cdp);
  assert.strictEqual(mc.par, 9, 'a dragged trail of 8 tiles: par 9');
  await tap(cdp, '[data-tool="hazA"]');
  await paintCell(cdp, 6, 4);
  await chrome.waitFor(cdp, "document.getElementById('rtVerdict').classList.contains('is-no')");
  assert.ok(await chrome.evaluate(cdp, "document.getElementById('rtSaveMap').disabled"));
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaRoute.peek().wrong'), 1, 'an unwinnable map is never a wrong attempt');
  await tap(cdp, '[data-tool="trail"]');
  await dragCells(cdp, [[5, 3], [6, 3], [7, 3]]);
  await chrome.waitFor(cdp, "document.getElementById('rtVerdict').classList.contains('is-ok')", 3000);
  mc = await mapCheck(cdp);
  assert.strictEqual(mc.par, 11, 'the detour adds two steps');
  await tap(cdp, '[data-tool="item"]');
  await paintCell(cdp, 3, 5);
  await tap(cdp, '[data-tool="rival"]');
  await paintCell(cdp, 8, 4);
  await tap(cdp, '[data-tool="hazB"]');
  await paintCell(cdp, 4, 2);
  mc = await mapCheck(cdp);
  assert.ok(mc.ok && mc.par === 13 && mc.counts.items === 1 && mc.counts.rivals === 1 && mc.counts.hazards === 2, JSON.stringify(mc.counts));
  assert.match(await textOf(cdp, '#rtVerdict'), /Can be finished.*13 steps/);
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.rt-map .rt-preview')"), 'the shortest route is previewed');
  await tap(cdp, '[data-intro="tagline"]');
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaRoute.peek().map.intro.length'), 5);
  await tap(cdp, '#rtPlayIntro');
  await chrome.sleep(400);
  await checkLayout(cdp, 'gr5 map painted');
  await chrome.evaluate(cdp, "document.getElementById('rtMapFx').innerHTML=''");
  await shot(cdp, 'w5-gr5-map.png');
  const toast = await checkToast(cdp, 'gr5 level 1');
  await tap(cdp, '#rtSaveMap');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w5_exercise')==='1'", 8000);
  ok('Gr 5 Level 1: blank map is purple "No way through yet", a dragged trail, thorns block it, a detour fixes it (par 13), intro, saved (toast at ' + toast.slot + ')');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Thabo');
  assert.strictEqual(prog.thinkaLesson_t1w5_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w5_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w5_exercise);
  assert.strictEqual(metric.game, 'trails');
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.grade, 5);
  assert.strictEqual(metric.wrongAttempts, 1, 'only the failed trail run counts; explore bumps and map checks never do');
  assert.strictEqual(metric.hintsUsed, 1);
  assert.strictEqual(metric.meta.trails.length, 3);
  assert.deepStrictEqual(metric.meta.trails.map((t) => t.introduces), ['move-n', 'turns', 'collectible']);
  assert.ok(metric.meta.trails.every((t) => t.blocks <= t.cap));
  assert.strictEqual(metric.meta.level.par, 13);
  assert.strictEqual(metric.meta.cartVersion, 'v0.1');
  const best = JSON.parse(prog.thinkaBest_trail);
  assert.ok(best['g5-moven'] && best['g5-turns'] && best['g5-drop']);
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.title, 'Dune Dash');
  assert.strictEqual(cart.level.w, 12);
  assert.strictEqual(cart.level.h, 8);
  assert.strictEqual(cart.level.par, 13);
  assert.strictEqual(cart.level.tiles.length, 96);
  assert.deepStrictEqual(cart.level.hazards, ['thorns', 'rockfall']);
  assert.strictEqual(cart.level.from, 'own:blank');
  assert.deepStrictEqual(cart.intro.steps, ['title', 'walk', 'goal', 'go', 'tagline']);
  assert.ok(cart.versions.some((v) => v.tag === 'v0.1' && v.week === 5));
  ok('Gr 5 progress, trails metric, thinkaBest_trail and the v0.1 cart (level par 13, intro) are on the hub');
}

// ---------------------------------------------------------------------------
// Grade 8 · Studio Crew.

async function typeCode(cdp, text) {
  await chrome.evaluate(cdp, "(function(){var c=document.getElementById('rtCode');c.focus();c.select();return 1;})()");
  await cdp.send('Input.insertText', {text: text});
  await chrome.sleep(60);
}

async function playGrade8(cdp, base, dataDir) {
  await chrome.go(cdp, base + '/lesson-play.html?week=5&fast=1');
  await chrome.waitFor(cdp, 'window.ThinkaCart && document.querySelector(".rt-app")');
  await chrome.evaluate(cdp, "ThinkaCart.setTheme('space-veld');ThinkaCart.patch('title','Night Market');true");
  await chrome.go(cdp, base + '/lesson-play.html?week=5&fast=1');

  // Parsons: the shuffled order stops the signal (free), then the right order runs.
  await scene(cdp, 'parsons');
  assert.match(await textOf(cdp, '#rtCrew'), /Gr 8 · Studio Crew/);
  await checkLayout(cdp, 'gr8 parsons');
  for (let k = 0; k < 7; k++) {
    await tap(cdp, '#rtTray .rt-line');
  }
  await chrome.waitFor(cdp, "!!document.querySelector('#rtProg .rt-line.is-stop')", 4000);
  assert.match(await textOf(cdp, '#rtOops'), /^Line \d/);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  for (let k = 0; k < 7; k++) {
    await tap(cdp, '#rtProg .rt-line[data-line]');
  }
  for (const id of ['hero', 'x', 'tic', 'move', 'cls', 'spr', 'end']) {
    await tap(cdp, '#rtTray [data-line="' + id + '"]');
  }
  await scene(cdp, 'trace', 8000);
  await checkLayout(cdp, 'gr8 trace');
  await tap(cdp, '[data-choice="0"]');
  ok('Gr 8 explore: Parsons stops at the line that runs too early (free), then init → update → draw; the relay trace');

  // Relay 1 (swap pairs): a wrong outbox first.
  await scene(cdp, 'relay1', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  await checkLayout(cdp, 'gr8 relay 1');
  const r1 = await chrome.evaluate(cdp, 'JSON.parse(JSON.stringify(ThinkaRoute.peek().relays))');
  assert.deepStrictEqual(r1.map((p) => p.id), ['swap', 'add', 'triple'], 'Gr 8 relays');
  assert.deepStrictEqual(r1.map((p) => p.cap - p.sizePar), [1, 1, 1], 'Gr 8 slack +1');
  await typeCode(cdp, 'IN\nOUT');
  await tap(cdp, '#rtRun');
  await chrome.waitFor(cdp, 'ThinkaRoute.peek().wrong === 1', 6000);
  assert.match(await textOf(cdp, '#rtOops'), /Outbox packet 1/);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await typeCode(cdp, r1[0].ref);
  await tap(cdp, '#rtRun');
  ok('Gr 8 relay 1: a wrong outbox is one purple wrong attempt; the swap at size par');

  // Relay 2 (add pairs), typed.
  await scene(cdp, 'relay2', 10000);
  await checkLayout(cdp, 'gr8 relay 2');
  await typeCode(cdp, r1[1].ref);
  assert.strictEqual(Number(await textOf(cdp, '#rtCount')), r1[1].sizePar);
  await shot(cdp, 'w5-gr8.png');
  await tap(cdp, '#rtRun');

  // Relay 3 (triple), built from the instruction and pad buttons.
  await scene(cdp, 'relay3', 10000);
  await checkLayout(cdp, 'gr8 relay 3');
  for (const op of ['IN', 'COPYTO', 'ADD', 'ADD', 'OUT']) {
    await tap(cdp, '[data-op="' + op + '"]');
  }
  assert.match(await chrome.evaluate(cdp, "document.getElementById('rtCode').value"), /^IN\nCOPYTO 0\nADD 0\nADD 0\nOUT\n$/);
  await tap(cdp, '#rtRun');
  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_relay_triple')", 6000);
  ok('Gr 8 relays 2–3: add pairs typed, triple built from the instruction buttons; thinkaBest_relay_<id> saved');

  // CAT Network Lab.
  await scene(cdp, 'netlab', 10000);
  assert.match(await textOf(cdp, '.pr-chip--cat'), /CAT Desk · Network Lab/);
  await checkLayout(cdp, 'gr8 netlab');
  await tap(cdp, '#rtPing');
  await chrome.waitFor(cdp, "/Round trip: \\d+ ms \\(real/.test(document.getElementById('rtRtt').textContent)", 8000);
  await chrome.waitFor(cdp, "!!document.querySelector('[data-hop]:not([disabled])')", 4000);
  await tap(cdp, '[data-hop="switch"]');
  await tap(cdp, '[data-hop="ap"]');
  await tap(cdp, '[data-hop="hub"]');
  await chrome.waitFor(cdp, 'ThinkaRoute.peek().netlab.wrong === 1', 3000);
  assert.match(await textOf(cdp, '#rtOops'), /access point/);
  for (const id of ['ap', 'switch', 'hub']) {
    await tap(cdp, '[data-hop="' + id + '"]');
  }
  await chrome.waitFor(cdp, "ThinkaRoute.peek().netlab.done.trace === true", 3000);
  const cards = await chrome.evaluate(cdp, 'JSON.parse(JSON.stringify(ThinkaRoute.peek().netlab.spec.tasks[1].cards))');
  for (const c of cards) {
    await tap(cdp, '[data-sort="' + c.id + ':' + c.kind + '"]');
  }
  await checkLayout(cdp, 'gr8 netlab sort');
  await shot(cdp, 'w5-gr8-netlab.png');
  await tap(cdp, '#rtCheckSort');
  await chrome.waitFor(cdp, "ThinkaRoute.peek().netlab.done.lanwan === true", 3000);
  const ipOk = await chrome.evaluate(cdp, 'ThinkaRoute.peek().netlab.spec.tasks[2].choices.filter(function(c){return c.ok;})[0].ip');
  await tap(cdp, '[data-pick="' + ipOk + '"]');
  await chrome.waitFor(cdp, "ThinkaRoute.peek().netlab.done.ip === true", 3000);
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.rt-net .is-broken')"), 'the broken laptop shows on the map');
  await tap(cdp, '[data-pick="ip"]');
  await scene(cdp, 'map', 10000);
  ok('Gr 8 Network Lab: a real ping to the hub, the hops (one purple miss), LAN vs WAN, IP addressing and the broken route');

  // Level 1 in the console's map editor.
  await checkLayout(cdp, 'gr8 map');
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.rt-bezel') && /const LEVEL1 = \\[/.test(document.getElementById('rtLevelCode').textContent)"));
  await tap(cdp, '[data-starter="switchback"]');
  await chrome.waitFor(cdp, "document.getElementById('rtVerdict').classList.contains('is-ok')");
  const before = await mapCheck(cdp);
  await tap(cdp, '[data-tool="hazA"]');
  await paintCell(cdp, 8, 2);
  await chrome.waitFor(cdp, "document.getElementById('rtVerdict').classList.contains('is-no')", 3000);
  await tap(cdp, '[data-tool="trail"]');
  await paintCell(cdp, 8, 2);
  await chrome.waitFor(cdp, "document.getElementById('rtVerdict').classList.contains('is-ok')", 3000);
  assert.strictEqual((await mapCheck(cdp)).par, before.par);
  await tap(cdp, '#rtIntro [data-istep="1"]');
  await tap(cdp, '[data-intro="count"]');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('rtIntro').textContent"), /countdown\(3\);/);
  await checkLayout(cdp, 'gr8 map edited');
  await shot(cdp, 'w5-gr8-map.png');
  await tap(cdp, '#rtSaveMap');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w5_exercise')==='1'", 8000);
  ok('Gr 8 Level 1 in the Signal Console map editor: a thorn breaks the switchback, clearing it restores par, intro in code');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Kagiso');
  assert.strictEqual(prog.thinkaLesson_t1w5_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w5_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w5_exercise);
  assert.strictEqual(metric.game, 'relay');
  assert.strictEqual(metric.grade, 8);
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.wrongAttempts, 2, 'the wrong outbox and the misordered hops');
  assert.deepStrictEqual(metric.meta.relays.map((r) => r.id), ['swap', 'add', 'triple']);
  assert.ok(metric.meta.relays.every((r) => r.size <= r.cap));
  assert.strictEqual(metric.meta.netlab.tasks, 4);
  assert.strictEqual(metric.meta.netlab.wrong, 1);
  assert.ok(metric.meta.netlab.rttMs > 0, 'the real round trip is recorded');
  for (const id of ['swap', 'add', 'triple']) {
    const best = JSON.parse(prog['thinkaBest_relay_' + id]);
    assert.ok(best.size > 0 && best.steps > 0 && best.size <= best.sizePar + 1, id);
  }
  const cat = JSON.parse(prog.thinkaCat_t1);
  assert.ok(cat.networks >= 1, 'Network Lab feeds thinkaCat_t1.networks');
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.title, 'Night Market');
  assert.strictEqual(cart.level.theme, 'space-veld');
  assert.strictEqual(cart.level.goal, 'pad');
  assert.strictEqual(cart.level.from, 'own:starter:switchback');
  assert.strictEqual(cart.level.par, before.par);
  assert.deepStrictEqual(cart.intro.steps, ['title', 'count', 'goal', 'go']);
  assert.match(cart.intro.code, /function intro\(\) \{\n {2}title\(\);\n {2}countdown\(3\);/);
  assert.ok(cart.versions.some((v) => v.tag === 'v0.1' && v.week === 5));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  ok('Gr 8 relay metric with the Network Lab, thinkaBest_relay_*, thinkaCat_t1.networks and the v0.1 cart are on the hub');
}

// ---------------------------------------------------------------------------
// Every scene for Grades 4, 6, 7 and 9 fits 1366×768, including a full program box.

async function layoutSweep(cdp, base) {
  for (const grade of [4, 6, 7, 9]) {
    await chrome.go(cdp, base + '/lesson-play.html?week=5&fast=1&grade=' + grade);
    await scene(cdp, grade >= 7 ? 'parsons' : 'gap');
    assert.match(await textOf(cdp, '#rtCrew'), new RegExp('Gr ' + grade + ' · ' + (grade >= 7 ? 'Studio' : 'Arcade') + ' Crew'));
    await checkLayout(cdp, 'gr' + grade + ' explore');
    const ids = await chrome.evaluate(cdp, 'ThinkaModules.route.scenes("",' + grade + ').map(function(s){return s.id;})' +
      '.concat(ThinkaModules.route.exercise("",' + grade + ').map(function(s){return s.id;}))');
    for (const id of ids.slice(1)) {
      await chrome.evaluate(cdp, `(function(){
        var all = ThinkaModules.route.scenes('', ${grade}).concat(ThinkaModules.route.exercise('', ${grade}));
        var sc = all.filter(function(s){return s.id === ${JSON.stringify(id)};});
        ThinkaPlayer.start({scenes: sc, band: '', grade: ${grade}, week: 5, fast: true, stay: true, lessonId: 't1w5'});
        return true;
      })()`);
      await scene(cdp, id);
      await checkLayout(cdp, 'gr' + grade + ' ' + id);
      if (/^trail/.test(id)) {
        // Fill the program box to the cap: nothing hides under it.
        for (let k = 0; k < 24; k++) {
          if (await chrome.evaluate(cdp, "document.querySelector('[data-add=\"move\"]').disabled")) break;
          await tap(cdp, '[data-add="' + (k % 3 === 2 ? 'right' : 'move') + '"]');
        }
        assert.ok(await chrome.evaluate(cdp, "document.querySelector('[data-add=\"move\"]').disabled"), 'the cap stops the palette');
        await checkLayout(cdp, 'gr' + grade + ' ' + id + ' at cap');
      }
      if (grade === 6 && id === 'trail1') {
        await tap(cdp, '#rtPeek');
        assert.match(await textOf(cdp, '#rtPeekCode'), /moveForward\(\);/);
        await checkLayout(cdp, 'gr6 peek');
      }
      if ((grade === 4 && id === 'trail3') || (grade === 6 && id === 'trail1') || (grade === 9 && (id === 'relay3' || id === 'netlab')) ||
          (grade === 7 && id === 'map')) {
        await shot(cdp, 'w5-gr' + grade + '-' + id + '.png');
      }
      if (grade === 9 && id === 'netlab') {
        assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaRoute.peek().netlab.spec.tasks.length'), 5, 'Gr 9 takes a URL apart too');
      }
      if (grade === 7) {
        assert.ok(ids.indexOf('netlab') === -1, 'Grade 7 has no CAT Desk');
      }
    }
  }
  ok('every explore and exercise scene for Gr 4, 6, 7 and 9 fits 1366×768 with nothing clipped (program box filled to the cap)');
}

async function main() {
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-w5-'));
  const port = await freePort();
  const hub = await startHub(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  let browser = null;
  try {
    const classes = {};
    for (const [name, grade, kids] of [['Grade 5 Trails', 5, ['Thabo', 'Naledi']], ['Grade 8 Studio', 8, ['Kagiso']],
      ['Grade 6 Trails', 6, ['Lindiwe']], ['Grade 7 Studio', 7, ['Pieter']], ['Grade 2 Karoo', 2, ['Mpho']]]) {
      const c = await api(port, 'POST', '/class/api/classes', {name: name, grade: grade, pinRequired: false});
      assert.ok(c.ok);
      classes[name] = c['class'].id;
      // This test plays Week 5: the Teacher opens the weeks for every class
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

    // Routing by ?grade=: Grades 1–3 keep sequence, 4–9 get route.
    for (const [grade, slug] of [[1, 'sequence'], [3, 'sequence'], [4, 'route'], [6, 'route'], [7, 'route'], [9, 'route']]) {
      await chrome.go(cdp, base + '/lesson-play.html?week=5&grade=' + grade);
      await chrome.waitFor(cdp, 'window.ThinkaLessonLoader && document.getElementById("xpRoot")');
      assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaLessonLoader.resolveSlug().slug'), slug, 'grade ' + grade);
    }

    // Signed-in children: the session's grade picks the crew (no ?grade=).
    for (const [cls, kid, grade, crewName, first] of [['Grade 6 Trails', 'Lindiwe', 6, 'Arcade Crew', 'gap'],
      ['Grade 7 Studio', 'Pieter', 7, 'Studio Crew', 'parsons']]) {
      await signIn(cdp, base, cls, kid);
      await chrome.go(cdp, base + '/lesson-play.html?week=5&fast=1');
      await scene(cdp, first);
      assert.match(await textOf(cdp, '#rtCrew'), new RegExp('Gr ' + grade + ' · ' + crewName));
      assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.rt-app').getAttribute('data-crew')"), grade >= 7 ? 'studio' : 'arcade');
      assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-band')"), grade >= 7 ? 'senior' : 'intermediate');
      await checkLayout(cdp, 'gr' + grade + ' signed in');
      await signOut(cdp);
    }
    await signIn(cdp, base, 'Grade 2 Karoo', 'Mpho');
    await chrome.go(cdp, base + '/lesson-play.html?week=5&fast=1&stay=1');
    await chrome.waitFor(cdp, "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='meet'", 8000);
    assert.strictEqual(await chrome.evaluate(cdp, "!!document.querySelector('.rt-app')"), false, 'Gr 2 never sees route');
    await signOut(cdp);
    ok('Grade 6 gets the Arcade Crew (Karoo Trails), Grade 7 the Studio Crew (Signal Relays); Grades 1–3 keep the sequence lesson');

    // The sweep runs as its own child so Thabo and Kagiso start clean.
    await signIn(cdp, base, 'Grade 5 Trails', 'Naledi');
    await layoutSweep(cdp, base);
    await signOut(cdp);

    await signIn(cdp, base, 'Grade 5 Trails', 'Thabo');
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
