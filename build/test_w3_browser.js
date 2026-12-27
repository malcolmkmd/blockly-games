#!/usr/bin/env node
/**
 * Week 3 (t1w3, module keyline) end to end on the class hub at 1366×768.
 * A Grade 5 child plays the Key Warm-up, Stall Rush (8 customers), names
 * the game and casts the rival and collectible. A Grade 8 child plays Text
 * Navigation, six Edit Golf holes, the title and cast, then formats and
 * saves the game brief in Doc Lab (CAT). Real keyboard and mouse events
 * through CDP. Checks the layout fits with nothing clipped or scrolling,
 * no Next button, purple (never red) mistakes, and that progress, metrics,
 * personal bests, CAT stars and the v2 cart reach the hub.
 * Screenshots: $THINKA_SHOTS (default /Users/malcolmk/Development/thinka-gr49-shots)
 *   w3-gr5.png, w3-gr8.png and stage shots.
 * Run: CHROME=/path/to/chrome node build/test_w3_browser.js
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

const NAMED = {
  Enter: 13, Backspace: 8, Delete: 46, Escape: 27, Home: 36, End: 35,
  ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
};
const CTRL = 2;
const SHIFT = 8;

/** One stroke in the KeylineBank notation: 'a', ' ', 'Enter', 'Ctrl+Shift+ArrowLeft'. */
async function stroke(cdp, s) {
  if (s.length === 1) {
    const upper = /[A-Z!@#$%^&*()_+{}|:"<>?~]/.test(s);
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', key: s, text: s, unmodifiedText: s, modifiers: upper ? SHIFT : 0});
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: s, modifiers: upper ? SHIFT : 0});
    return;
  }
  const parts = s.split('+');
  const key = parts.pop();
  let mods = 0;
  if (parts.indexOf('Ctrl') !== -1) mods |= CTRL;
  if (parts.indexOf('Shift') !== -1) mods |= SHIFT;
  const named = NAMED[key];
  const vk = named || key.toUpperCase().charCodeAt(0);
  const k = named ? key : key.toLowerCase();
  const code = named ? key : 'Key' + key.toUpperCase();
  const base = {key: k, code: code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers: mods};
  await cdp.send('Input.dispatchKeyEvent', Object.assign({type: 'rawKeyDown'}, base));
  await cdp.send('Input.dispatchKeyEvent', Object.assign({type: 'keyUp'}, base));
}

async function typeText(cdp, text) {
  for (const ch of text) {
    await stroke(cdp, ch);
  }
}

async function centre(cdp, selector) {
  const box = await chrome.evaluate(cdp, `(function(){var el=document.querySelector(${JSON.stringify(selector)});` +
    `if(!el)return null;var r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};})()`);
  if (!box) throw new Error('missing ' + selector);
  return box;
}

async function tap(cdp, selector) {
  const p = await centre(cdp, selector);
  await click(cdp, p.x, p.y);
}

async function scene(cdp, id, timeout) {
  await chrome.waitFor(cdp, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')===${JSON.stringify(id)} && document.querySelector('.kl-app')`, timeout || 8000);
  await chrome.sleep(120);
}

/** Nothing critical leaves the 1366×768 frame or its card, and the page never scrolls. */
async function checkLayout(cdp, label) {
  const report = await chrome.evaluate(cdp, `(function(){
    var bad = [];
    var doc = document.documentElement;
    if (doc.scrollHeight > ${H} + 1) bad.push('page scrolls vertically: ' + doc.scrollHeight);
    if (doc.scrollWidth > ${W} + 1) bad.push('page scrolls sideways: ' + doc.scrollWidth);
    var app = document.querySelector('.kl-app');
    if (!app) return ['no lesson app'];
    var ar = app.getBoundingClientRect();
    if (ar.bottom > ${H} + 1 || ar.right > ${W} + 1) bad.push('app outside frame');
    document.querySelectorAll('.kl-app [data-critical]').forEach(function(el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var name = (el.id || el.className.baseVal || el.className || el.tagName) + '';
      if (r.top < -1 || r.left < -1 || r.bottom > ${H} + 1 || r.right > ${W} + 1) bad.push('off frame: ' + name);
      var card = el.parentElement && el.parentElement.closest('.pr-card, .os-win, .kl-desk, .kl-rightstack');
      if (card) {
        var c = card.getBoundingClientRect();
        if (r.top < c.top - 2 || r.bottom > c.bottom + 2 || r.left < c.left - 2 || r.right > c.right + 2) {
          bad.push('clipped by its card: ' + name + ' ' + Math.round(r.bottom) + '>' + Math.round(c.bottom));
        }
      }
    });
    document.querySelectorAll('.kl-left .pr-card, .kl-right .pr-card, .kl-centre > .pr-card').forEach(function(card) {
      if (card.scrollHeight > card.clientHeight + 2) bad.push('card overflows: ' + card.className + ' ' + card.scrollHeight + '>' + card.clientHeight);
    });
    document.querySelectorAll('.kl-page, .kl-code-view').forEach(function(el) {
      var host = el.parentElement;
      if (host && el.scrollHeight > host.clientHeight + 4 && host.classList.contains('kl-pagewrap')) {
        bad.push('document page clipped: ' + el.scrollHeight + '>' + host.clientHeight);
      }
    });
    var next = document.getElementById('xpNext');
    if (next && !next.hidden && next.offsetParent) bad.push('Next button showing (no tap-through)');
    return bad;
  })()`);
  assert.deepStrictEqual(report, [], label + ': ' + report.join('; '));
}

async function oopsColour(cdp) {
  return chrome.evaluate(cdp, "getComputedStyle(document.getElementById('klOops')).color");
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

async function shot(cdp, name) {
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

// ---------------------------------------------------------------------------
// Shared: title, tagline and controls, then the cast.

async function nameAndCast(cdp, opts) {
  await scene(cdp, 'title', 8000);
  await checkLayout(cdp, opts.label + ' title');
  await tap(cdp, '#klTitle');
  await chrome.evaluate(cdp, "document.getElementById('klTitle').select()");
  await cdp.send('Input.insertText', {text: opts.title});
  await tap(cdp, '#klTagline');
  await cdp.send('Input.insertText', {text: opts.tagline});
  await tap(cdp, '[data-controls="' + opts.controls + '"]');
  await tap(cdp, '[data-action="' + opts.action + '"]');
  await chrome.waitFor(cdp, "!document.getElementById('klSaveTitle').disabled");
  const words = await chrome.evaluate(cdp, "document.getElementById('klWords').textContent");
  assert.match(words, /\/6 words/);
  await shot(cdp, 'w3-' + opts.label + '-title.png');
  await tap(cdp, '#klSaveTitle');

  await scene(cdp, 'cast', 8000);
  await checkLayout(cdp, opts.label + ' cast');
  const presets = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('[data-preset]'),function(b){return b.getAttribute('data-preset');})");
  assert.strictEqual(presets.length, 4, 'three rivals plus sketch my own');
  await tap(cdp, '[data-preset="' + presets[1] + '"]');
  // Make it yours: a few pixels in colour 4.
  await tap(cdp, '.pr-swatch[data-colour="4"]');
  for (const i of [0, 1, 2]) {
    await tap(cdp, '.pe-c[data-i="' + i + '"]');
  }
  await tap(cdp, '[data-slot="collectible"]');
  await chrome.waitFor(cdp, "document.querySelector('[data-slot=\"collectible\"].is-on')");
  const items = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('[data-preset]'),function(b){return b.getAttribute('data-preset');})");
  await tap(cdp, '[data-preset="' + items[0] + '"]');
  await shot(cdp, 'w3-' + opts.label + '-cast.png');
  await tap(cdp, '#klSaveCast');
  return {rival: presets[1], item: items[0]};
}

function checkCart(prog, opts, cast) {
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.title, opts.title);
  assert.strictEqual(cart.tagline, opts.tagline);
  assert.strictEqual(cart.controls, opts.controls);
  assert.strictEqual(cart.action, opts.action);
  assert.strictEqual(cart.sprites.enemy.from, 'own', 'an edited preset counts as their own');
  assert.strictEqual(cart.sprites.enemy.w, opts.enemySize);
  assert.ok(cart.sprites.enemy.frames[0].replace(/0/g, '').length >= 10);
  assert.strictEqual(cart.sprites.collectible.from, 'preset:' + cast.item);
  assert.strictEqual(cart.sprites.collectible.w, 8);
  assert.ok(cart.cast && cart.cast.collectible);
  assert.ok(cart.versions.some((v) => v.tag === 'w3-cast' && v.week === 3));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  return cart;
}

// ---------------------------------------------------------------------------
// Grade 5: Key Warm-up → Stall Rush → name → cast.

async function playGrade5(cdp, base, dataDir) {
  await chrome.go(cdp, base + '/lesson-play.html?week=3&fast=1');
  await scene(cdp, 'warm-bumps');
  assert.match(await chrome.evaluate(cdp, "document.querySelector('.pr-chip').textContent"), /Gr 5 · Arcade Crew/);
  await checkLayout(cdp, 'gr5 warm-up');
  await shot(cdp, 'w3-gr5-warm.png');
  await stroke(cdp, 'k');
  await chrome.waitFor(cdp, "document.getElementById('klOops').textContent.length > 0 && document.querySelector('.kl-key.is-slip')");
  assert.notStrictEqual(await oopsColour(cdp), BRICK, 'slips are purple, never red');
  await typeText(cdp, 'fj');
  await scene(cdp, 'warm-home');
  await typeText(cdp, 'asdf jkl;');
  await scene(cdp, 'warm-peek');
  await chrome.waitFor(cdp, "document.getElementById('klCover').classList.contains('is-on')");
  await checkLayout(cdp, 'gr5 no peeking');
  await typeText(cdp, 'flask lad');
  await scene(cdp, 'warm-shift');
  await typeText(cdp, 'Sipho');
  await scene(cdp, 'warm-symbols');
  await typeText(cdp, 'R12.50!');
  await scene(cdp, 'warm-fix');
  await checkLayout(cdp, 'gr5 fix the sign');
  for (const s of ['Backspace', 'Backspace', 'e', 's']) {
    await stroke(cdp, s);
  }
  await scene(cdp, 'warm-undo');
  await chrome.waitFor(cdp, "document.getElementById('klQuip').textContent.indexOf('Delete') !== -1");
  await stroke(cdp, 'Ctrl+Z');
  ok('Gr 5 warm-up: bumps, home row, no peeking, Shift capitals and symbols, arrows/Backspace, Ctrl+Z');

  await scene(cdp, 'stall', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  ok('the warm-up flows straight into Stall Rush with no tap-through');
  await checkLayout(cdp, 'gr5 stall');
  const orders = await chrome.evaluate(cdp, 'ThinkaKeyline.peek().stall.orders.map(function(o){return {text:o.text,kind:o.kind,p:o.patienceSec};})');
  assert.strictEqual(orders.length, 8);
  assert.deepStrictEqual(orders.map((o) => o.kind),
      ['lowercase', 'lowercase', 'capitals', 'capitals', 'numbers', 'numbers', 'punctuation', 'punctuation']);
  assert.match(orders[5].text, /^R\d+\.\d\d$/, 'Gr 5 prices like R12.50 from customer 6');
  assert.ok(orders.every((o) => o.p >= 10), 'Gr 5 patience starts at 10 s');
  ok('Gr 5 orders ramp lowercase → capitals → numbers → punctuation, prices from customer 6');

  for (let i = 0; i < orders.length; i++) {
    await chrome.waitFor(cdp, 'ThinkaKeyline.peek().stall.index===' + i + " && document.getElementById('klOrder')");
    await chrome.sleep(60);
    const text = orders[i].text;
    if (i === 0) {
      await stroke(cdp, text.charAt(0) === 'q' ? 'z' : 'q');
      await chrome.waitFor(cdp, "document.querySelector('.kl-bubble') && document.getElementById('klOops').textContent.length > 0");
      assert.notStrictEqual(await oopsColour(cdp), BRICK);
      await typeText(cdp, text.slice(0, 2));
      await shot(cdp, 'w3-gr5.png');
      await typeText(cdp, text.slice(2));
    } else {
      await typeText(cdp, text);
    }
  }
  ok('Gr 5 serves all 8 customers; a slip is purple and only costs a little');

  const cast = await nameAndCast(cdp, {label: 'gr5', title: 'Dune Dash', tagline: 'Outrun the dust storm', controls: 'wasd',
    action: 'space'});
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w3_exercise')==='1'", 8000);
  ok('Gr 5 names the game (title, tagline, WASD + Space) and casts a rival and collectible');

  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Sipho');
  assert.strictEqual(prog.thinkaLesson_t1w3_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w3_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w3_exercise);
  assert.strictEqual(metric.game, 'stall');
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.grade, 5);
  assert.strictEqual(metric.wrongAttempts, 0, 'slips and choices are never wrong attempts');
  assert.strictEqual(metric.meta.served, 8);
  assert.strictEqual(metric.meta.customers, 8);
  assert.ok(metric.meta.slips >= 1);
  assert.ok(metric.stars >= 1);
  const best = JSON.parse(prog.thinkaBest_stall);
  assert.ok(best.score > 0 && best.served === 8);
  const keys = JSON.parse(prog.thinkaMetric_keys);
  assert.ok(Object.keys(keys.missedKeys).length >= 1, 'missed keys merge into thinkaMetric_keys');
  checkCart(prog, {title: 'Dune Dash', tagline: 'Outrun the dust storm', controls: 'wasd', action: 'space', enemySize: 16}, cast);
  ok('Gr 5 progress, stall metric, thinkaBest_stall, missed keys and the v2 cart are on the hub');
}

// ---------------------------------------------------------------------------
// Grade 8: Text Navigation → Edit Golf → name → cast → Doc Lab.

const DOC_HELPERS = `(function(){
  var page = document.getElementById('klPage');
  function blockWith(text) {
    return Array.prototype.find.call(page.querySelectorAll('h1,h2,p,li'), function(b) {
      return b.textContent.replace(/\\s+/g, ' ').trim().indexOf(text) === 0;
    });
  }
  function textPos(el, offset) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var node;
    var left = offset;
    while ((node = walker.nextNode())) {
      if (left <= node.nodeValue.length) return {node: node, offset: left};
      left -= node.nodeValue.length;
    }
    return null;
  }
  function select(a, ao, b, bo) {
    var s = textPos(a, ao);
    var e = textPos(b, bo);
    var r = document.createRange();
    r.setStart(s.node, s.offset);
    r.setEnd(e.node, e.offset);
    page.focus();
    var sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
  }
  window.__doc = {
    caretIn: function(text) { var b = blockWith(text); select(b, 0, b, 0); return !!b; },
    selectBlock: function(text) { var b = blockWith(text); select(b, 0, b, b.textContent.length); return !!b; },
    selectRange: function(first, last) { var a = blockWith(first); var b = blockWith(last); select(a, 0, b, b.textContent.length); return !!(a && b); },
    selectWord: function(blockText, word) { var b = blockWith(blockText); var at = b.textContent.indexOf(word); select(b, at, b, at + word.length); return at; }
  };
  return true;
})()`;

async function playGrade8(cdp, base, dataDir) {
  await chrome.go(cdp, base + '/lesson-play.html?week=3&fast=1');
  await scene(cdp, 'nav-jump');
  assert.match(await chrome.evaluate(cdp, "document.querySelector('.pr-chip').textContent"), /Gr 8 · Studio Crew/);
  await checkLayout(cdp, 'gr8 nav');
  await shot(cdp, 'w3-gr8-nav.png');
  for (let i = 0; i < 3; i++) await stroke(cdp, 'Ctrl+ArrowRight');
  await scene(cdp, 'nav-ends');
  for (const s of ['End', ';', 'Home', '/', '/', ' ']) await stroke(cdp, s);
  await scene(cdp, 'nav-select');
  await stroke(cdp, 'Ctrl+Shift+ArrowLeft');
  await chrome.waitFor(cdp, "document.querySelector('#klView .is-sel')");
  await typeText(cdp, 'jackal');
  await scene(cdp, 'nav-tail');
  await stroke(cdp, 'Shift+End');
  await stroke(cdp, 'Delete');
  await scene(cdp, 'nav-lines');
  for (const s of ['Shift+ArrowDown', 'Ctrl+X', 'ArrowUp', 'Ctrl+V']) await stroke(cdp, s);
  await scene(cdp, 'nav-undo');
  await chrome.waitFor(cdp, "document.getElementById('klQuip').textContent.indexOf('coins') !== -1");
  await stroke(cdp, 'Ctrl+Z');
  ok('Gr 8 text navigation: Ctrl+→, Home/End, Ctrl+Shift+←, Shift+End, move a line, Ctrl+Z');

  await scene(cdp, 'golf', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  await checkLayout(cdp, 'gr8 golf');
  const holes = await chrome.evaluate(cdp, 'ThinkaKeyline.peek().golf.holes.map(function(h){return {kind:h.kind,tier:h.tier,par:h.par,ref:h.ref,solution:h.solution,lang:h.lang};})');
  assert.strictEqual(holes.length, 6);
  assert.deepStrictEqual(holes.map((h) => h.tier), ['text', 'text', 'line', 'line', 'multi', 'multi']);
  holes.forEach((h) => assert.strictEqual(h.par, h.ref + 2, 'Gr 8 par slack +2'));
  // The mouse is parked inside the editor.
  const view = await centre(cdp, '#klView');
  await click(cdp, view.x, view.y);
  await chrome.waitFor(cdp, "document.querySelector('.os-desk.is-kbonly')");
  // Putt before it matches: a purple wrong attempt.
  await stroke(cdp, 'Ctrl+S');
  await chrome.waitFor(cdp, 'ThinkaKeyline.peek().golf.wrong===1');
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  for (let i = 0; i < holes.length; i++) {
    await chrome.waitFor(cdp, 'ThinkaKeyline.peek().golf.index===' + i + " && document.getElementById('klPutt')");
    await chrome.sleep(60);
    const sol = holes[i].solution;
    for (let k = 0; k < sol.length; k++) {
      await stroke(cdp, sol[k]);
      if (i === 0 && k === Math.floor(sol.length / 2)) {
        await shot(cdp, 'w3-gr8.png');
      }
    }
    await chrome.waitFor(cdp, "document.getElementById('klMatch').classList.contains('is-match')");
    if (i === 4) {
      await checkLayout(cdp, 'gr8 multi-line hole');
      await shot(cdp, 'w3-gr8-golf-multi.png');
    }
    await stroke(cdp, 'Ctrl+S');
  }
  const results = await chrome.evaluate(cdp, 'ThinkaKeyline.peek().golf.results.map(function(r){return r.name;})');
  assert.strictEqual(results.length, 6);
  assert.ok(results.every((n) => n === 'birdie' || n === 'eagle'), 'the reference route beats par: ' + results.join(','));
  ok('Gr 8 plays six holes (text → one-line code → multi-line) with the mouse parked; an early putt is purple');

  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_golf')", 4000);
  assert.strictEqual(await flush(cdp), true);
  let prog = progressOf(dataDir, 'Lerato');
  assert.strictEqual(prog.thinkaLesson_t1w3_explainer, '1');
  assert.ok(JSON.parse(prog.thinkaBest_golf).underPar >= 6);
  ok('Gr 8 explainer and thinkaBest_golf reach the hub after the first exercise');

  const cast = await nameAndCast(cdp, {label: 'gr8', title: 'Night Market', tagline: 'Catch every star', controls: 'arrows',
    action: 'enter'});
  const header = await chrome.evaluate(cdp, 'ThinkaCart.read().header');
  assert.match(header, /\/\/ Night Market · Catch every star/);
  assert.match(header, /const CONTROLS = "arrows";/);

  await scene(cdp, 'doclab', 8000);
  assert.match(await chrome.evaluate(cdp, "document.querySelector('.pr-chip--cat').textContent"), /CAT Desk · Doc Lab/);
  await checkLayout(cdp, 'gr8 doc lab');
  await shot(cdp, 'w3-gr8-doclab-draft.png');
  await chrome.evaluate(cdp, DOC_HELPERS);
  const spec = await chrome.evaluate(cdp, 'ThinkaKeyline.peek().doc.spec');
  assert.strictEqual(spec.checks.length, 9);
  // Saving too early fails the style check (a wrong attempt, in purple).
  await stroke(cdp, 'Ctrl+S');
  await chrome.waitFor(cdp, 'ThinkaKeyline.peek().doc.wrong===1');
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  // Find & replace the placeholder with the title.
  await tap(cdp, '.kl-ribbon [data-cmd="find"]');
  await chrome.waitFor(cdp, "!document.getElementById('klFindBar').hidden");
  await tap(cdp, '#klFind');
  await cdp.send('Input.insertText', {text: spec.find});
  await tap(cdp, '#klReplace');
  await cdp.send('Input.insertText', {text: spec.title});
  await tap(cdp, '#klReplaceAll');
  // Heading 1, centred; Heading 2 for each section.
  await chrome.evaluate(cdp, '__doc.caretIn(' + JSON.stringify(spec.title) + ')');
  await tap(cdp, '.kl-ribbon [data-cmd="h1"]');
  await tap(cdp, '.kl-ribbon [data-cmd="justifyCenter"]');
  for (const name of spec.sections) {
    await chrome.evaluate(cdp, '__doc.caretIn(' + JSON.stringify(name) + ')');
    await tap(cdp, '.kl-ribbon [data-cmd="h2"]');
  }
  await chrome.evaluate(cdp, '__doc.selectBlock(' + JSON.stringify(spec.tagline) + ')');
  await stroke(cdp, 'Ctrl+I');
  await chrome.evaluate(cdp, '__doc.selectRange(' + JSON.stringify(spec.steps[0]) + ',' + JSON.stringify(spec.steps[2]) + ')');
  await tap(cdp, '.kl-ribbon [data-cmd="insertOrderedList"]');
  await chrome.evaluate(cdp, '__doc.selectRange(' + JSON.stringify(spec.controls[0]) + ',' + JSON.stringify(spec.controls[1]) + ')');
  await tap(cdp, '.kl-ribbon [data-cmd="insertUnorderedList"]');
  await chrome.evaluate(cdp, '__doc.selectWord("In ", ' + JSON.stringify(spec.rival) + ')');
  await tap(cdp, '.kl-ribbon [data-cmd="bold"]');
  await chrome.evaluate(cdp, '__doc.selectWord("In ", ' + JSON.stringify(spec.collectible) + ')');
  await stroke(cdp, 'Ctrl+U');
  await chrome.waitFor(cdp, "document.getElementById('klPassed').textContent==='9/9'", 4000).catch(async () => {
    const res = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('#klChecks li'),function(l){return l.className+':'+l.textContent;}).join(' | ')");
    throw new Error('doc checks not all ticked: ' + res);
  });
  await checkLayout(cdp, 'gr8 doc lab formatted');
  await shot(cdp, 'w3-gr8-doclab.png');
  await stroke(cdp, 'Ctrl+S');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w3_exercise')==='1'", 8000);
  ok('Gr 8 Doc Lab: find & replace, Heading 1/2, centre, italic, numbered and bulleted lists, bold, underline, Ctrl+S');

  assert.strictEqual(await flush(cdp), true);
  prog = progressOf(dataDir, 'Lerato');
  assert.strictEqual(prog.thinkaLesson_t1w3_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w3_exercise);
  assert.strictEqual(metric.game, 'golf');
  assert.strictEqual(metric.grade, 8);
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.wrongAttempts, 2, 'one early putt plus one early save');
  assert.strictEqual(metric.meta.holes, 6);
  assert.ok(metric.meta.underPar >= 6);
  assert.strictEqual(metric.meta.doclab.saved, true);
  const cat = JSON.parse(prog.thinkaCat_t1);
  assert.ok(cat.docs >= 1, 'Doc Lab feeds thinkaCat_t1.docs');
  const cart = checkCart(prog, {title: 'Night Market', tagline: 'Catch every star', controls: 'arrows', action: 'enter', enemySize: 16}, cast);
  assert.match(cart.docs.brief.path, /\/docs\/brief\.docx$/);
  assert.ok(cart.docs.brief.blocks.some((b) => b.s === 'h1' && b.t === 'Night Market'));
  ok('Gr 8 golf metric with Doc Lab, thinkaCat_t1.docs, the brief and the v2 cart are on the hub');
}

async function main() {
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-w3-'));
  const port = await freePort();
  const hub = await startHub(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  let browser = null;
  try {
    const c5 = await api(port, 'POST', '/class/api/classes', {name: 'Grade 5 Market', grade: 5, pinRequired: false});
    const c8 = await api(port, 'POST', '/class/api/classes', {name: 'Grade 8 Studio', grade: 8, pinRequired: false});
    assert.ok(c5.ok && c8.ok);
    // This test plays Week 3: the Teacher opens the weeks for both classes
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

    await signIn(cdp, base, 'Grade 5 Market', 'Sipho');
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
