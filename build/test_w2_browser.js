#!/usr/bin/env node
/**
 * Week 2 (t1w2, module precision) end to end on the class hub at 1366×768.
 * A Grade 5 child plays the Gesture Gym and the whole Pixel Forge exercise;
 * a Grade 8 child plays Selection Mastery and the first Desk Speedrun tasks.
 * Real mouse and keyboard events through CDP. Checks the layout fits with
 * nothing clipped, and that progress reaches the hub.
 * Screenshots: /tmp/thinka-shots/w2-gr5.png and w2-gr8.png (plus extras).
 * Run: CHROME=/path/to/chrome node build/test_w2_browser.js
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
const SHOTS = '/tmp/thinka-shots';
const W = 1366;
const H = 768;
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
    buttons: o.buttons != null ? o.buttons : (type === 'mousePressed' ? (o.button === 'right' ? 2 : 1) : 0),
    clickCount: o.clickCount || (type === 'mouseMoved' ? 0 : 1),
    modifiers: o.modifiers || 0,
    deltaX: o.deltaX || 0,
    deltaY: o.deltaY || 0,
  });
}

async function click(cdp, x, y, opts) {
  const o = opts || {};
  await mouse(cdp, 'mouseMoved', x, y, {modifiers: o.modifiers});
  await mouse(cdp, 'mousePressed', x, y, o);
  await mouse(cdp, 'mouseReleased', x, y, Object.assign({}, o, {buttons: 0}));
}

async function multiClick(cdp, x, y, count) {
  await mouse(cdp, 'mouseMoved', x, y);
  for (let n = 1; n <= count; n++) {
    await mouse(cdp, 'mousePressed', x, y, {clickCount: n});
    await mouse(cdp, 'mouseReleased', x, y, {clickCount: n, buttons: 0});
  }
}

async function drag(cdp, points, opts) {
  const o = opts || {};
  await mouse(cdp, 'mouseMoved', points[0].x, points[0].y);
  await mouse(cdp, 'mousePressed', points[0].x, points[0].y, o);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    for (let s = 1; s <= 6; s++) {
      await mouse(cdp, 'mouseMoved', a.x + (b.x - a.x) * s / 6, a.y + (b.y - a.y) * s / 6, {buttons: 1, button: 'left'});
    }
  }
  const last = points[points.length - 1];
  await mouse(cdp, 'mouseReleased', last.x, last.y, {buttons: 0});
}

const KEYS = {
  z: {code: 'KeyZ', vk: 90}, y: {code: 'KeyY', vk: 89}, c: {code: 'KeyC', vk: 67}, v: {code: 'KeyV', vk: 86},
  a: {code: 'KeyA', vk: 65}, F2: {code: 'F2', vk: 113}, Enter: {code: 'Enter', vk: 13},
};

async function key(cdp, name, modifiers) {
  const k = KEYS[name];
  const base = {key: name, code: k.code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk, modifiers: modifiers || 0};
  await cdp.send('Input.dispatchKeyEvent', Object.assign({type: 'rawKeyDown'}, base));
  await cdp.send('Input.dispatchKeyEvent', Object.assign({type: 'keyUp'}, base));
}

const CTRL = 2;
const SHIFT = 8;

async function centre(cdp, selector) {
  const box = await chrome.evaluate(cdp, `(function(){var el=document.querySelector(${JSON.stringify(selector)});` +
    `if(!el)return null;var r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,top:r.top,bottom:r.bottom,left:r.left};})()`);
  if (!box) throw new Error('missing ' + selector);
  return box;
}

async function rowCentre(cdp, name) {
  return centre(cdp, '.os-row[data-name="' + name + '"] .os-name span');
}

async function scene(cdp, id, timeout) {
  await chrome.waitFor(cdp, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')===${JSON.stringify(id)} && document.querySelector('.pr-app')`, timeout || 8000);
  await chrome.sleep(120);
}

/** Nothing critical leaves the 1366×768 frame or its card, and the page never scrolls. */
async function checkLayout(cdp, label) {
  const report = await chrome.evaluate(cdp, `(function(){
    var bad = [];
    var doc = document.documentElement;
    if (doc.scrollHeight > ${H} + 1) bad.push('page scrolls vertically: ' + doc.scrollHeight);
    if (doc.scrollWidth > ${W} + 1) bad.push('page scrolls sideways: ' + doc.scrollWidth);
    var app = document.querySelector('.pr-app');
    if (!app) bad.push('no lesson app');
    var ar = app.getBoundingClientRect();
    if (ar.bottom > ${H} + 1 || ar.right > ${W} + 1) bad.push('app outside frame');
    document.querySelectorAll('.pr-app [data-critical]').forEach(function(el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var name = (el.id || el.className.baseVal || el.className || el.tagName) + '';
      if (r.top < -1 || r.left < -1 || r.bottom > ${H} + 1 || r.right > ${W} + 1) bad.push('off frame: ' + name);
      var card = el.parentElement && el.parentElement.closest('.pr-card, .os-win, .pr-desk');
      if (card) {
        var c = card.getBoundingClientRect();
        if (r.top < c.top - 2 || r.bottom > c.bottom + 2 || r.left < c.left - 2 || r.right > c.right + 2) {
          bad.push('clipped by its card: ' + name + ' ' + Math.round(r.bottom) + '>' + Math.round(c.bottom));
        }
      }
    });
    ['.pr-left .pr-card', '.pr-right .pr-card'].forEach(function(sel) {
      var card = document.querySelector(sel);
      if (card && card.scrollHeight > card.clientHeight + 2) bad.push('rail overflows: ' + sel + ' ' + card.scrollHeight + '>' + card.clientHeight);
    });
    var next = document.getElementById('xpNext');
    if (next && !next.hidden && next.offsetParent) bad.push('Next button showing (no tap-through)');
    return bad;
  })()`);
  assert.deepStrictEqual(report, [], label + ': ' + report.join('; '));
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

async function flush(cdp) {
  return chrome.evaluate(cdp, 'new Promise(function(r){ThinkaClass.flushNow(function(ok){r(!!ok);});})');
}

// ---------------------------------------------------------------------------
// Grade 5: Gesture Gym → three blueprints → world → hero.

async function cellXY(cdp, i) {
  return centre(cdp, '.pe-c[data-i="' + i + '"]');
}

async function paintRound(cdp, bp) {
  for (let slot = 1; slot <= bp.palette.length; slot++) {
    const cells = [];
    bp.grid.forEach((v, i) => { if (v === slot) cells.push(i); });
    if (!cells.length) continue;
    const sw = await centre(cdp, '.pr-swatch[data-colour="' + slot + '"]');
    await click(cdp, sw.x, sw.y);
    for (const i of cells) {
      const c = await cellXY(cdp, i);
      await click(cdp, c.x, c.y);
    }
  }
}

async function playGrade5(cdp, base, dataDir) {
  await chrome.go(cdp, base + '/lesson-play.html?week=2&fast=1');
  await scene(cdp, 'gym-tap');
  const chip = await chrome.evaluate(cdp, "document.querySelector('.pr-chip').textContent");
  assert.match(chip, /Gr 5 · Arcade Crew/);
  await checkLayout(cdp, 'gr5 gym');
  await chrome.screenshot(cdp, path.join(SHOTS, 'w2-gr5-gym.png'));
  for (let n = 0; n < 5; n++) {
    await chrome.waitFor(cdp, "document.querySelector('.pr-fly:not([data-gone])')");
    const fly = await centre(cdp, '.pr-fly:not([data-gone])');
    await click(cdp, fly.x, fly.y);
  }
  ok('Gr 5 taps five shrinking fireflies');

  await scene(cdp, 'gym-drag');
  const a = await cellXY(cdp, 17);
  const b = await cellXY(cdp, 22);
  const c = await cellXY(cdp, 46);
  await drag(cdp, [a, b, c]);
  await scene(cdp, 'gym-line');
  await click(cdp, (await cellXY(cdp, 49)).x, (await cellXY(cdp, 49)).y);
  const end = await cellXY(cdp, 14);
  await click(cdp, end.x, end.y, {modifiers: SHIFT});
  await scene(cdp, 'gym-erase');
  for (const i of [0, 15, 57]) {
    const p = await cellXY(cdp, i);
    await click(cdp, p.x, p.y, {button: 'right'});
  }
  await scene(cdp, 'gym-zoom');
  const frame = await centre(cdp, '.pe-frame');
  for (let n = 0; n < 8; n++) {
    await mouse(cdp, 'mouseWheel', frame.x, frame.y, {deltaY: -120});
    await chrome.sleep(30);
  }
  await scene(cdp, 'gym-undo');
  await chrome.waitFor(cdp, "document.querySelector('.pe-c[data-v=\"2\"]')");
  await key(cdp, 'z', CTRL);
  ok('Gr 5 drag-paints, shift-click lines, right-click erases, scroll zooms and Ctrl+Z undoes');

  await scene(cdp, 'blueprints', 10000);
  const nextShown = await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden");
  assert.strictEqual(nextShown, false);
  ok('the Gym flows straight into the exercise with no tap-through');
  await checkLayout(cdp, 'gr5 blueprint');

  const spec = await chrome.evaluate(cdp, 'ThinkaPrecision.peek().forge.rounds.map(function(r){return {grid:r.grid,palette:r.palette,size:r.size,par:r.par,tools:r.tools};})');
  assert.strictEqual(spec.length, 3);
  spec.forEach((r) => {
    assert.strictEqual(r.size, 12);
    assert.strictEqual(r.palette.length, 4);
    assert.ok(r.tools.indexOf('line') !== -1);
  });
  const tools = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('.pr-toolbtn'),function(b){return b.getAttribute('data-tool');})");
  assert.deepStrictEqual(tools, ['pencil', 'fill', 'line']);

  await chrome.click(cdp, '#prCheck');
  await chrome.waitFor(cdp, "document.querySelector('.pr-acc.is-miss')");
  const miss = await chrome.evaluate(cdp, "({text: document.getElementById('prAcc').textContent, colour: getComputedStyle(document.getElementById('prAcc')).color, diff: document.querySelectorAll('.pe-c.is-diff').length})");
  assert.match(miss.text, /\d+ squares? (is|are) different/);
  assert.ok(miss.diff > 0);
  assert.notStrictEqual(miss.colour, 'rgb(217, 63, 76)', 'mistakes are never brick red');
  ok('Check below 100% marks the differing pixels in purple');

  for (let round = 0; round < 3; round++) {
    await chrome.waitFor(cdp, 'ThinkaPrecision.peek().forge.index===' + round + " && document.getElementById('prCheck')");
    await chrome.sleep(80);
    await paintRound(cdp, spec[round]);
    if (round === 0) {
      await chrome.screenshot(cdp, path.join(SHOTS, 'w2-gr5.png'));
    }
    await chrome.click(cdp, '#prCheck');
  }
  await scene(cdp, 'theme', 8000);
  ok('Gr 5 copies three 12×12 blueprints to 100%');

  await checkLayout(cdp, 'gr5 theme');
  await chrome.click(cdp, '[data-theme="custom"]');
  await chrome.waitFor(cdp, "document.querySelector('.pr-swatchcard')");
  await checkLayout(cdp, 'gr5 custom palette');
  await chrome.click(cdp, '[data-theme="fynbos-neon"]');
  await chrome.waitFor(cdp, "document.querySelector('[data-theme=\"fynbos-neon\"].is-on')");
  await chrome.screenshot(cdp, path.join(SHOTS, 'w2-gr5-theme.png'));
  await chrome.click(cdp, '#prUseWorld');
  await scene(cdp, 'forge', 8000);
  await checkLayout(cdp, 'gr5 forge');
  await chrome.click(cdp, '[data-starter="runner"]');
  for (const i of [20, 21, 36]) {
    const p = await cellXY(cdp, i);
    await click(cdp, p.x, p.y);
  }
  await chrome.waitFor(cdp, "!document.getElementById('prSaveHero').disabled");
  await chrome.screenshot(cdp, path.join(SHOTS, 'w2-gr5-forge.png'));
  await chrome.click(cdp, '#prSaveHero');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w2_exercise')==='1'", 8000);
  ok('Gr 5 picks Fynbos Neon and forges a hero; the exercise finishes');

  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Sipho');
  assert.strictEqual(prog.thinkaLesson_t1w2_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w2_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w2_exercise);
  assert.strictEqual(metric.game, 'forge');
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.grade, 5);
  assert.ok(metric.wrongAttempts >= 1, 'the early Check counted as a wrong attempt');
  assert.strictEqual(metric.meta.rounds, 3);
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.theme, 'fynbos-neon');
  assert.strictEqual(cart.palette.colours.length, 4);
  assert.strictEqual(cart.sprites.hero.w, 16);
  assert.ok(cart.sprites.hero.frames[0].replace(/0/g, '').length >= 6);
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  assert.ok(JSON.parse(prog.thinkaBest_forge).score > 0);
  ok('Gr 5 progress, metric, best and the v2 cart (theme, palette, hero) are on the hub');
}

// ---------------------------------------------------------------------------
// Grade 8: Selection Mastery → Desk Speedrun tasks 1–3.

async function wordRect(cdp, word) {
  return chrome.evaluate(cdp, `(function(){
    var lines = document.querySelectorAll('.os-page .os-line');
    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].firstChild;
      var at = t && t.textContent.indexOf(${JSON.stringify(word)});
      if (t && at !== -1) {
        var r = document.createRange();
        r.setStart(t, at + 1);
        r.setEnd(t, at + 2);
        var b = r.getBoundingClientRect();
        return {x: b.left + b.width / 2, y: b.top + b.height / 2};
      }
    }
    return null;
  })()`);
}

async function playGrade8(cdp, base, dataDir) {
  await chrome.go(cdp, base + '/lesson-play.html?week=2&fast=1');
  await scene(cdp, 'sel-word');
  assert.match(await chrome.evaluate(cdp, "document.querySelector('.pr-chip').textContent"), /Gr 8 · Studio Crew/);
  await checkLayout(cdp, 'gr8 drill');
  await chrome.screenshot(cdp, path.join(SHOTS, 'w2-gr8-drill.png'));
  let p = await wordRect(cdp, 'jackal');
  await multiClick(cdp, p.x, p.y, 2);
  await scene(cdp, 'sel-line');
  p = await wordRect(cdp, 'water');
  await multiClick(cdp, p.x, p.y, 3);
  await scene(cdp, 'sel-range');
  p = await rowCentre(cdp, 'coin.png');
  await click(cdp, p.x, p.y);
  p = await rowCentre(cdp, 'moon.png');
  await click(cdp, p.x, p.y, {modifiers: SHIFT});
  await scene(cdp, 'sel-multi');
  p = await rowCentre(cdp, 'coin.wav');
  await click(cdp, p.x, p.y);
  for (const name of ['hit.wav', 'jump.wav']) {
    p = await rowCentre(cdp, name);
    await click(cdp, p.x, p.y, {modifiers: CTRL});
  }
  await scene(cdp, 'sel-lasso');
  const wrap = await centre(cdp, '.os-listwrap');
  const last = await centre(cdp, '.os-row[data-name="rock_4.png"]');
  const first = await centre(cdp, '.os-row[data-name="rock_1.png"]');
  assert.ok(wrap.bottom - last.bottom > 30, 'room to start a lasso below the list');
  await drag(cdp, [{x: wrap.left + 160, y: last.bottom + 24}, {x: wrap.left + 260, y: first.top + 6}]);
  await scene(cdp, 'sel-clip');
  p = await rowCentre(cdp, 'hero.png');
  await click(cdp, p.x, p.y);
  await key(cdp, 'c', CTRL);
  const artFold = await chrome.evaluate(cdp, "(function(){var b=Array.prototype.find.call(document.querySelectorAll('.os-fold'),function(x){return x.textContent.trim()==='art';});var r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()");
  await click(cdp, artFold.x, artFold.y);
  await key(cdp, 'v', CTRL);
  await chrome.waitFor(cdp, "document.getElementById('prTask').textContent.indexOf('Ctrl+Z')!==-1");
  await key(cdp, 'z', CTRL);
  await chrome.waitFor(cdp, "document.getElementById('prTask').textContent.indexOf('Ctrl+Y')!==-1");
  await key(cdp, 'y', CTRL);
  ok('Gr 8 double-clicks, triple-clicks, shift-clicks, ctrl-clicks, lassos and uses Ctrl+C/V/Z/Y');

  await scene(cdp, 'speedrun', 10000);
  await checkLayout(cdp, 'gr8 speedrun task 1');
  const tasks = await chrome.evaluate(cdp, 'ThinkaPrecision.peek().speed.tasks.map(function(t){return {kind:t.kind,kb:t.kb,cat:t.cat,target:t.target};})');
  assert.strictEqual(tasks.length, 10);
  assert.strictEqual(tasks.filter((t) => t.kb).length, 3);
  assert.ok(tasks.filter((t) => t.cat).length >= 4);
  assert.deepStrictEqual(tasks.slice(0, 3).map((t) => t.kind), ['range-move', 'rename', 'cat-ext']);

  // Task 1: click the first, shift-click the last, drag onto art.
  const names = tasks[0].target.names;
  p = await rowCentre(cdp, names[0]);
  await click(cdp, p.x, p.y);
  p = await rowCentre(cdp, names[names.length - 1]);
  await click(cdp, p.x, p.y, {modifiers: SHIFT});
  let fold = await chrome.evaluate(cdp, "(function(){var b=Array.prototype.find.call(document.querySelectorAll('.os-fold'),function(x){return x.textContent.trim()==='art';});var r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()");
  p = await rowCentre(cdp, names[1]);
  await drag(cdp, [p, {x: fold.x, y: fold.y}]);
  await chrome.waitFor(cdp, 'ThinkaPrecision.peek().speed.index===1 && document.querySelector(".pr-split.is-now .pr-num") && document.querySelector(".pr-split.is-now .pr-num").textContent==="2"');
  ok('Speedrun task 1: select a range and drag it into /Studio/art');

  // Task 2: rename, first with the wrong case (purple, undone), then right.
  const from = tasks[1].target.from.split('/').pop();
  p = await rowCentre(cdp, from);
  await click(cdp, p.x, p.y);
  await key(cdp, 'F2');
  await chrome.waitFor(cdp, "document.activeElement && document.activeElement.classList.contains('os-rename')");
  await chrome.evaluate(cdp, 'document.activeElement.select()');
  await cdp.send('Input.insertText', {text: 'Hero.png'});
  await key(cdp, 'Enter');
  await chrome.waitFor(cdp, "ThinkaPrecision.peek().speed.wrong===1 && document.getElementById('prOops').textContent.length>0");
  const oops = await chrome.evaluate(cdp, "getComputedStyle(document.getElementById('prOops')).color");
  assert.notStrictEqual(oops, 'rgb(217, 63, 76)');
  await chrome.waitFor(cdp, `document.querySelector('.os-row[data-name="${from}"]')`);
  p = await rowCentre(cdp, from);
  await click(cdp, p.x, p.y);
  await key(cdp, 'F2');
  await chrome.waitFor(cdp, "document.activeElement && document.activeElement.classList.contains('os-rename')");
  await chrome.evaluate(cdp, 'document.activeElement.select()');
  await cdp.send('Input.insertText', {text: 'hero.png'});
  await key(cdp, 'Enter');
  await chrome.waitFor(cdp, 'ThinkaPrecision.peek().speed.index===2');
  ok('Speedrun task 2: a wrong rename is purple and undone; F2 rename to hero.png passes');

  // Task 3 (CAT): Ctrl-click every spreadsheet, drag them into docs.
  await chrome.waitFor(cdp, "document.querySelector('.pr-badge--cat')");
  await checkLayout(cdp, 'gr8 CAT task');
  const sheets = tasks[2].target.names;
  p = await rowCentre(cdp, sheets[0]);
  await click(cdp, p.x, p.y);
  for (const name of sheets.slice(1)) {
    p = await rowCentre(cdp, name);
    await click(cdp, p.x, p.y, {modifiers: CTRL});
  }
  await chrome.screenshot(cdp, path.join(SHOTS, 'w2-gr8.png'));
  fold = await chrome.evaluate(cdp, "(function(){var b=Array.prototype.find.call(document.querySelectorAll('.os-fold'),function(x){return x.textContent.trim()==='docs';});var r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()");
  p = await rowCentre(cdp, sheets[0]);
  await drag(cdp, [p, {x: fold.x, y: fold.y}]);
  await chrome.waitFor(cdp, 'ThinkaPrecision.peek().speed.index===3');
  const splits = await chrome.evaluate(cdp, 'ThinkaPrecision.peek().speed.splits.length');
  assert.strictEqual(splits, 3);
  await checkLayout(cdp, 'gr8 speedrun task 4');
  await chrome.screenshot(cdp, path.join(SHOTS, 'w2-gr8-task4.png'));
  ok('Speedrun task 3 (CAT): move every .xlsx and .csv into docs; splits recorded');

  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Lerato');
  assert.strictEqual(prog.thinkaLesson_t1w2_explainer, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w2_explainer);
  assert.ok(metric.completedAt > 0);
  const liveNow = JSON.parse(prog.thinkaLive);
  assert.strictEqual(liveNow.week, 2);
  assert.strictEqual(liveNow.part, 'exercise');
  assert.match(liveNow.scene, /^Task 4\/10$/);
  ok('Gr 8 explainer and live speedrun progress ("Task 4/10") are on the hub');
}

async function main() {
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-w2-'));
  const port = await freePort();
  const hub = await startHub(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  let browser = null;
  try {
    const c5 = await api(port, 'POST', '/class/api/classes', {name: 'Grade 5 Firefly', grade: 5, pinRequired: false});
    const c8 = await api(port, 'POST', '/class/api/classes', {name: 'Grade 8 Studio', grade: 8, pinRequired: false});
    assert.ok(c5.ok && c8.ok);
    // This test plays Week 2: the Teacher opens the weeks for both classes
    // (Teacher Dashboard → Lessons open to students; test_lesson_gating.js).
    for (const made of [c5, c8]) {
      await api(port, 'POST', '/class/api/classes/' + made['class'].id + '/weeks', {openWeeks: [1, 2, 3, 4, 5, 6, 7, 8]});
    }
    await api(port, 'POST', '/class/api/classes/' + c5['class'].id + '/students', {firstName: 'Sipho', surnameInitial: 'N'});
    await api(port, 'POST', '/class/api/classes/' + c8['class'].id + '/students', {firstName: 'Lerato', surnameInitial: 'M'});
    ok('hub is up with a Grade 5 and a Grade 8 test child');

    browser = await chrome.launchChrome(W, H);
    const cdp = browser.cdp;
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.navigate', {url: base + '/index.html'});
    await chrome.sleep(300);
    await chrome.evaluate(cdp, "localStorage.setItem('thinkaTeacherPassword', 'off'); localStorage.setItem('thinkaOpenWeeks', '[1,2,3,4,5,6,7,8]')");

    await signIn(cdp, base, 'Grade 5 Firefly', 'Sipho');
    await playGrade5(cdp, base, dataDir);
    await chrome.evaluate(cdp, 'ThinkaClass.signOut && ThinkaClass.signOut()');
    await chrome.sleep(200);

    await signIn(cdp, base, 'Grade 8 Studio', 'Lerato');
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
