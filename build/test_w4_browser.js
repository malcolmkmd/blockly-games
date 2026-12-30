#!/usr/bin/env node
/**
 * Week 4 (t1w4, module rush) end to end on the class hub at 1366×768.
 * A Grade 5 child runs the benchmark, the net-speed hook and the ghost,
 * two Evening Rush waves (the first one under the accuracy floor, so it
 * runs again), types a story card and picks a sound palette with a swap.
 * A Grade 8 child does the same explore, types the cart v0.0 blueprint,
 * writes their own opening screen, tunes a sound with sfx(), then
 * completes the CAT Market Ledger in Signal OS. Real keyboard and mouse
 * events through CDP.
 *
 * Checks: the layout fits with nothing clipped or scrolling, no Next
 * button, purple (never red) mistakes, the "New badge" toast never touches
 * a primary control or a [data-critical] element, the Market Dash
 * launcher, Grades 1–3 still get the Week 4 typing lesson, and progress,
 * metrics, personal bests, CAT stars and the v0.0 cart reach the hub.
 * Screenshots: $THINKA_SHOTS (default /Users/malcolmk/Development/thinka-gr49-shots)
 *   w4-gr5.png, w4-gr5-sound.png, w4-gr8.png, w4-gr8-ledger.png and stage shots.
 * Run: CHROME=/path/to/chrome node build/test_w4_browser.js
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

const CTRL = 2;
const SHIFT = 8;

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
  Enter: 13, Backspace: 8, Delete: 46, Escape: 27, Home: 36, End: 35, F2: 113,
  ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
};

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

async function tap(cdp, selector, opts) {
  const p = await centre(cdp, selector);
  await click(cdp, p.x, p.y, opts);
}

async function scene(cdp, id, timeout) {
  await chrome.waitFor(cdp, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')===${JSON.stringify(id)} && document.querySelector('.rs-app')`, timeout || 8000);
  await chrome.sleep(140);
}

/** Nothing critical leaves the 1366×768 frame or its card, and the page never scrolls. */
async function checkLayout(cdp, label) {
  const report = await chrome.evaluate(cdp, `(function(){
    var bad = [];
    var doc = document.documentElement;
    if (doc.scrollHeight > ${H} + 1) bad.push('page scrolls vertically: ' + doc.scrollHeight);
    if (doc.scrollWidth > ${W} + 1) bad.push('page scrolls sideways: ' + doc.scrollWidth);
    var app = document.querySelector('.rs-app');
    if (!app) return ['no lesson app'];
    var ar = app.getBoundingClientRect();
    if (ar.bottom > ${H} + 1 || ar.right > ${W} + 1) bad.push('app outside frame');
    document.querySelectorAll('.rs-app [data-critical]').forEach(function(el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var name = (el.id || el.getAttribute('data-play') || el.getAttribute('data-pick') || el.className.baseVal || el.className || el.tagName) + '';
      if (r.top < -1 || r.left < -1 || r.bottom > ${H} + 1 || r.right > ${W} + 1) bad.push('off frame: ' + name);
      var card = el.parentElement && el.parentElement.closest('.pr-card, .os-win, .kl-desk, .rs-dashpop');
      if (card) {
        var c = card.getBoundingClientRect();
        if (r.top < c.top - 2 || r.bottom > c.bottom + 2 || r.left < c.left - 2 || r.right > c.right + 2) {
          bad.push('clipped by its card: ' + name + ' ' + Math.round(r.bottom) + '>' + Math.round(c.bottom));
        }
      }
    });
    document.querySelectorAll('.kl-left .pr-card, .kl-right .pr-card, .kl-centre > .pr-card').forEach(function(card) {
      if (card.scrollHeight > card.clientHeight + 2) bad.push('card overflows: ' + card.className + ' ' + card.scrollHeight + '>' + card.clientHeight);
      if (card.scrollWidth > card.clientWidth + 2) {
        var cr = card.getBoundingClientRect();
        var wide = Array.prototype.filter.call(card.querySelectorAll('*'), function(el) {
          return el.getBoundingClientRect().right > cr.right - 2;
        }).map(function(el) { return el.tagName + '.' + (el.className.baseVal || el.className); }).slice(-2).join(' ');
        bad.push('card overflows sideways: ' + card.className + ' ' + card.scrollWidth + '>' + card.clientWidth + ' (' + wide + ')');
      }
    });
    document.querySelectorAll('.rs-pack, .rs-gridwrap, .rs-blueprint, .rs-codebox, .kl-scene').forEach(function(el) {
      if (el.scrollHeight > el.clientHeight + 2) bad.push('clipped inside: ' + el.className + ' ' + el.scrollHeight + '>' + el.clientHeight);
    });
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

/**
 * Fire a real "New badge" toast and assert it touches no primary control
 * and no [data-critical] element on the current lesson screen.
 */
async function checkToast(cdp, label, shotName) {
  await chrome.waitFor(cdp, 'window.ThinkaRewards && ThinkaRewards.showToast && ThinkaRewards.AVOID', 8000);
  await chrome.evaluate(cdp, "ThinkaRewards.showToast('typing-speed')");
  await chrome.waitFor(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');" +
    "return t&&!t.hidden&&getComputedStyle(t).visibility!=='hidden'&&t.getBoundingClientRect().width>0;})()", 5000);
  await chrome.sleep(320);
  const report = await chrome.evaluate(cdp, `(function(){
    var t = document.getElementById('thinkaBadgeToast');
    var tr = t.getBoundingClientRect();
    var hits = [];
    var primaries = 0;
    var critical = 0;
    document.querySelectorAll(ThinkaRewards.AVOID + ', [data-critical], .pr-go, button').forEach(function(el) {
      if (t.contains(el)) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (el.matches('[data-critical]')) critical++;
      if (el.matches('.pr-go, [data-critical] button, button[data-critical]')) primaries++;
      if (tr.left < r.right && tr.right > r.left && tr.top < r.bottom && tr.bottom > r.top) {
        hits.push((el.id || el.className.baseVal || el.className || el.tagName) + '');
      }
    });
    return {slot: t.getAttribute('data-slot'), rect: [Math.round(tr.left), Math.round(tr.top), Math.round(tr.width), Math.round(tr.height)],
      hits: hits, primaries: primaries, critical: critical, events: getComputedStyle(t).pointerEvents,
      text: t.textContent};
  })()`);
  assert.ok(report.primaries > 0 && report.critical > 0, label + ': the screen has primary controls to protect');
  assert.deepStrictEqual(report.hits, [], label + ': toast ' + report.slot + ' ' + report.rect.join(',') + ' covers ' + report.hits.join(', '));
  assert.strictEqual(report.events, 'none', 'the toast never takes clicks');
  assert.match(report.text, /New badge/);
  if (shotName) await shot(cdp, shotName);
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');t.hidden=true;})()");
  return report;
}

async function oopsColour(cdp) {
  return chrome.evaluate(cdp, "getComputedStyle(document.getElementById('rsOops')).color");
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

async function textOf(cdp, selector) {
  return chrome.evaluate(cdp, `document.querySelector(${JSON.stringify(selector)}).textContent.replace(/\\u00a0/g, ' ')`);
}

// ---------------------------------------------------------------------------
// Shared explore: benchmark → net speed → ghost.

async function explore(cdp, label, grade, crewName) {
  await scene(cdp, 'bench');
  assert.match(await chrome.evaluate(cdp, "document.querySelector('.pr-chip').textContent"), new RegExp('Gr ' + grade + ' · ' + crewName));
  await checkLayout(cdp, label + ' benchmark');
  // Market Dash: the team race launcher in the HUD.
  await tap(cdp, '#rsDash');
  await chrome.waitFor(cdp, "!document.getElementById('rsDashPop').hidden");
  await chrome.waitFor(cdp, "document.getElementById('rsDashHub').classList.contains('is-on')", 5000);
  const href = await chrome.evaluate(cdp, "document.getElementById('rsDashJoin').getAttribute('href')");
  assert.match(href, /^race\.html\?join=1&name=[A-Za-z]+&team=market-dash&back=lesson-play\.html/);
  await checkLayout(cdp, label + ' market dash');
  if (label === 'gr5') await shot(cdp, 'w4-gr5-dash.png');
  await stroke(cdp, 'Escape');
  await chrome.waitFor(cdp, "document.getElementById('rsDashPop').hidden");
  const passage = await textOf(cdp, '#rsTyped');
  await stroke(cdp, passage.charAt(0) === 'q' ? 'z' : 'q');
  await chrome.waitFor(cdp, "document.getElementById('rsOops').textContent.length > 0 && document.querySelector('.kl-key.is-slip')");
  assert.notStrictEqual(await oopsColour(cdp), BRICK, 'slips are purple, never red');
  await typeText(cdp, passage.slice(0, 12));
  await shot(cdp, 'w4-' + label + '-bench.png');
  await typeText(cdp, passage.slice(12));
  await chrome.waitFor(cdp, "JSON.parse(localStorage.getItem('thinkaMetric_keys')||'{}').baselineAt > 0", 4000);
  const keys = await chrome.evaluate(cdp, "JSON.parse(localStorage.getItem('thinkaMetric_keys'))");
  assert.ok(keys.baselineWpm >= 0 && keys.accuracyPct < 100 && keys.accuracyPct > 90, 'baseline and accuracy written');

  await scene(cdp, 'net');
  await checkLayout(cdp, label + ' net speed');
  if (grade >= 7) {
    await stroke(cdp, 'b');
  } else {
    await tap(cdp, '[data-typist="a"]');
  }
  await chrome.waitFor(cdp, "document.querySelector('.rs-typist.is-win[data-typist=\"b\"]')");
  assert.match(await textOf(cdp, '#rsNet_a'), /40 − 20 = 20 net/);
  if (label === 'gr5') await shot(cdp, 'w4-gr5-net.png');

  await scene(cdp, 'ghost');
  await checkLayout(cdp, label + ' ghost');
  const line = (await textOf(cdp, '#rsLine')).trim();
  await typeText(cdp, line.slice(0, 4));
  await chrome.waitFor(cdp, "document.querySelector('.rs-ghost')");
  if (label === 'gr8') await shot(cdp, 'w4-gr8-ghost.png');
  await typeText(cdp, line.slice(4));
  ok(label + ' explore: benchmark (baseline WPM saved), net-speed hook, beat the ghost; Market Dash launcher ready');
}

// ---------------------------------------------------------------------------
// Grade 5: explore → Evening Rush (2 waves, floor) → story card → sound.

async function typeWave(cdp, w, opts) {
  const o = opts || {};
  const orders = await chrome.evaluate(cdp, 'ThinkaRush.peek().waves[' + w + '].orders.map(function(x){return x.text;})');
  for (let i = 0; i < orders.length; i++) {
    await chrome.waitFor(cdp, 'ThinkaRush.peek().waves[' + w + '].index===' + i + " && document.getElementById('rsOrder')");
    await chrome.sleep(50);
    const text = orders[i];
    if (i === 0 && o.slips) {
      for (let k = 0; k < o.slips; k++) {
        await stroke(cdp, text.charAt(0) === 'q' ? 'z' : 'q');
      }
    }
    if (i === 1 && o.shot) {
      await typeText(cdp, text.slice(0, 2));
      await shot(cdp, o.shot);
      await typeText(cdp, text.slice(2));
    } else {
      await typeText(cdp, text);
    }
  }
  return orders;
}

async function playGrade5(cdp, base, dataDir) {
  await chrome.go(cdp, base + '/lesson-play.html?week=4&fast=1');
  await explore(cdp, 'gr5', 5, 'Arcade Crew');

  await scene(cdp, 'wave1', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  ok('the explore flows straight into Evening Rush with no tap-through');
  await checkLayout(cdp, 'gr5 wave 1');
  const w1 = await chrome.evaluate(cdp, 'ThinkaRush.peek().waves[0].spec');
  assert.strictEqual(w1.orders.length, 5, 'Gr 5 wave 1 has 5 customers');
  assert.strictEqual(w1.floor, 87);
  assert.strictEqual(w1.kind, 'capitals');
  // Under the floor: the wave runs again (one wrong attempt, in purple).
  await typeWave(cdp, 0, {slips: 12});
  await chrome.waitFor(cdp, 'ThinkaRush.peek().waveTries[0]===1', 4000);
  assert.match(await textOf(cdp, '#rsOops'), /pass mark is 87%/);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  await chrome.waitFor(cdp, 'ThinkaRush.peek().waves[0] && ThinkaRush.peek().waves[0].index===0 && ThinkaRush.peek().waves[0].tries===1', 6000);
  await chrome.sleep(120);
  await typeWave(cdp, 0, {shot: 'w4-gr5.png', slips: 1});
  ok('Gr 5 wave 1 under the 87% floor runs again with new customers, then clears it');

  await scene(cdp, 'wave2', 10000);
  await checkLayout(cdp, 'gr5 wave 2');
  const w2 = await chrome.evaluate(cdp, 'ThinkaRush.peek().waves[1].spec');
  assert.strictEqual(w2.orders.length, 7, 'Gr 5 wave 2 has 7 customers');
  assert.strictEqual(w2.kind, 'numbers');
  assert.ok(w2.orders.every((o, i) => o.patienceSec < w1.orders[Math.min(i, 4)].patienceSec + 5), 'wave 2 is not slower');
  await typeWave(cdp, 1, {});
  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaBest_rush')", 4000);
  ok('Gr 5 wave 2 (7 customers, prices) is served; thinkaBest_rush saved');

  await scene(cdp, 'story', 10000);
  await checkLayout(cdp, 'gr5 story');
  const starters = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('[data-starter]'),function(b){return b.getAttribute('data-starter');})");
  assert.strictEqual(starters.length, 4, 'three starters plus write my own');
  await tap(cdp, '[data-starter="' + starters[1] + '"]');
  const target = await chrome.evaluate(cdp, "document.getElementById('rsGuide').textContent.replace(/^Type\\s*/, '')");
  await tap(cdp, '#rsStory');
  await cdp.send('Input.insertText', {text: target.replace('market', 'makret')});
  await chrome.waitFor(cdp, "document.querySelector('#rsMirror mark.is-typo')");
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('rsSaveStory').disabled"), true, 'a typo stays purple until fixed');
  const markColour = await chrome.evaluate(cdp, "getComputedStyle(document.querySelector('#rsMirror mark')).backgroundColor");
  assert.notStrictEqual(markColour, BRICK);
  await chrome.evaluate(cdp, "document.getElementById('rsStory').select()");
  await cdp.send('Input.insertText', {text: target});
  await chrome.waitFor(cdp, "!document.getElementById('rsSaveStory').disabled");
  await tap(cdp, '[data-titlecol="2"]');
  await tap(cdp, '[data-bg="1"]');
  await tap(cdp, '[data-prompt="Press Enter"]');
  assert.match(await textOf(cdp, '#rsOpening .rs-op-story'), /night market/);
  await checkLayout(cdp, 'gr5 story typed');
  const toast1 = await checkToast(cdp, 'gr5 story card', 'w4-gr5-toast.png');
  await shot(cdp, 'w4-gr5-story.png');
  await tap(cdp, '#rsSaveStory');
  ok('Gr 5 story card: a typo stays purple until fixed; title colour, dim backdrop, Press Enter (toast at ' + toast1.slot + ')');

  await scene(cdp, 'sound', 8000);
  await checkLayout(cdp, 'gr5 sound');
  for (const pack of ['synth', 'marimba', 'arcade', 'chimes']) {
    for (const s of ['jump', 'coin', 'hit', 'win']) {
      await tap(cdp, '[data-play="' + pack + ':' + s + '"]');
    }
  }
  const log = await chrome.evaluate(cdp, 'ThinkaRush.audio.log.map(function(e){return e.pack+":"+e.sound+":"+e.wave;})');
  assert.ok(log.length >= 16, 'every preview plays through Web Audio');
  assert.strictEqual(new Set(log.map((e) => e.split(':')[0])).size, 4);
  assert.ok(new Set(log.map((e) => e.split(':')[2])).size >= 3, 'different waveforms per pack');
  await tap(cdp, '[data-pick="marimba"]');
  await tap(cdp, '[data-swapsound="win"]');
  await tap(cdp, '[data-swapfrom="chimes"]');
  await chrome.waitFor(cdp, "document.querySelector('[data-packcard=\"marimba\"].is-on') && document.getElementById('rsSoundList').textContent.indexOf('swapped') !== -1");
  await checkLayout(cdp, 'gr5 sound chosen');
  await tap(cdp, '[data-final="win"]');
  await shot(cdp, 'w4-gr5-sound.png');
  const toast2 = await checkToast(cdp, 'gr5 sound palette');
  await tap(cdp, '#rsSaveSound');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w4_exercise')==='1'", 8000);
  ok('Gr 5 sound palette: 16 live previews, Marimba Clicks with Win swapped to Cozy Chimes (toast at ' + toast2.slot + ')');

  // The finish screen (Keep going?) with any real badge toasts that fire.
  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  await checkToast(cdp, 'gr5 keep going');

  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Sipho');
  assert.strictEqual(prog.thinkaLesson_t1w4_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w4_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w4_exercise);
  assert.strictEqual(metric.game, 'rush');
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.grade, 5);
  assert.strictEqual(metric.wrongAttempts, 1, 'only the wave under the floor counts; choices never do');
  assert.strictEqual(metric.meta.waves.length, 2);
  assert.ok(metric.meta.waves.every((w) => w.passed));
  assert.strictEqual(metric.meta.waveRetries, 1);
  assert.strictEqual(metric.meta.floor, 87);
  assert.ok(metric.stars >= 1);
  const best = JSON.parse(prog.thinkaBest_rush);
  assert.ok(best.score > 0 && best.accuracyPct >= 87);
  const keys = JSON.parse(prog.thinkaMetric_keys);
  assert.ok(keys.baselineAt > 0 && Object.keys(keys.missedKeys).length >= 1);
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.v, 2);
  assert.strictEqual(cart.story, target);
  assert.deepStrictEqual(cart.opening, {bg: 1, titleColour: 2, prompt: 'Press Enter', layout: 'centre'});
  assert.deepStrictEqual(cart.soundPack, {pack: 'marimba', swap: {win: 'chimes'}});
  assert.ok(cart.versions.some((v) => v.tag === 'v0.0' && v.week === 4));
  ok('Gr 5 progress, rush metric, thinkaBest_rush, baseline and the v0.0 cart (story, opening, soundPack) are on the hub');
}

// ---------------------------------------------------------------------------
// Grade 8: explore → Code Blueprint → opening → sfx() → Market Ledger.

async function cell(cdp, ref, opts) {
  await tap(cdp, 'td[data-ref="' + ref + '"]', opts);
}

async function enter(cdp, ref, text) {
  await cell(cdp, ref);
  await typeText(cdp, text);
  await stroke(cdp, 'Enter');
  await chrome.sleep(60);
}

async function playGrade8(cdp, base, dataDir) {
  // The child's W2–W3 cart: world, title, controls and cast.
  await chrome.go(cdp, base + '/lesson-play.html?week=4&fast=1');
  await chrome.waitFor(cdp, 'window.ThinkaCart && document.querySelector(".rs-app")');
  await chrome.evaluate(cdp, "ThinkaCart.setTheme('space-veld');ThinkaCart.patch('title','Night Market');" +
    "ThinkaCart.patch('tagline','Catch every star');ThinkaCart.patch('controls','arrows');ThinkaCart.patch('action','enter');" +
    "ThinkaCart.patch('cast',{rival:'Comet',collectible:'Star',theme:'space-veld'});true");
  await chrome.go(cdp, base + '/lesson-play.html?week=4&fast=1');
  await explore(cdp, 'gr8', 8, 'Studio Crew');

  await scene(cdp, 'blueprint', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  await checkLayout(cdp, 'gr8 blueprint');
  const lines = await chrome.evaluate(cdp, 'RushBank.skeleton(8, ThinkaCart.read()).lines.map(function(l){return l.text;})');
  assert.strictEqual(lines.length, 8, 'Gr 8 types an 8-line skeleton');
  assert.match(lines[0], /Night Market - Catch every star/, 'built from the W3 title and tagline');
  for (let i = 0; i < lines.length; i++) {
    if (i === 0) await stroke(cdp, 'x');
    if (i === 3) {
      await typeText(cdp, lines[i].slice(0, 6));
      await shot(cdp, 'w4-gr8.png');
      await typeText(cdp, lines[i].slice(6));
    } else {
      await typeText(cdp, lines[i]);
    }
    await stroke(cdp, 'Enter');
  }
  await chrome.waitFor(cdp, "document.getElementById('rsRunState').classList.contains('is-on')", 4000);
  const bp = await chrome.evaluate(cdp, 'ThinkaRush.peek().blueprint.result');
  assert.ok(bp.symbolPct >= 93 && bp.passed, 'symbol accuracy over the Gr 8 floor');
  await checkLayout(cdp, 'gr8 blueprint done');
  await shot(cdp, 'w4-gr8-blueprint.png');
  ok('Gr 8 types the v0.0 skeleton line by line (auto-indent, Enter), symbols ' + bp.symbolPct + '%, and it runs');

  await scene(cdp, 'story', 8000);
  await checkLayout(cdp, 'gr8 opening');
  await tap(cdp, '[data-starter="own"]');
  await tap(cdp, '#rsStory');
  const own = 'A comet fell on the Night Market. Catch every star before the lamps go out.';
  await cdp.send('Input.insertText', {text: own.toLowerCase()});
  await chrome.waitFor(cdp, "document.querySelector('#rsMirror mark.is-capital')");
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('rsSaveStory').disabled"), true);
  await chrome.evaluate(cdp, "document.getElementById('rsStory').select()");
  await cdp.send('Input.insertText', {text: own});
  await chrome.waitFor(cdp, "!document.getElementById('rsSaveStory').disabled");
  assert.match(await textOf(cdp, '#rsStoryCode'), /const STORY = "A comet fell/);
  await tap(cdp, '[data-titlecol="3"]');
  await checkLayout(cdp, 'gr8 opening typed');
  await shot(cdp, 'w4-gr8-opening.png');
  await tap(cdp, '#rsSaveStory');
  ok('Gr 8 writes their own opening screen; capitals stay purple until fixed; it becomes const STORY');

  await scene(cdp, 'sound', 8000);
  await checkLayout(cdp, 'gr8 sound');
  await tap(cdp, '[data-pick="arcade"]');
  await tap(cdp, '[data-sfxsound="coin"]');
  await tap(cdp, '#rsNoteUp');
  await tap(cdp, '#rsNoteUp');
  await tap(cdp, '#rsLenUp');
  await tap(cdp, '#rsSfxRun');
  assert.match(await textOf(cdp, '#rsSfxCode'), /sfx\(COIN, "G5", 5\);/);
  await shot(cdp, 'w4-gr8-sound.png');
  await tap(cdp, '#rsSaveSound');

  await scene(cdp, 'ledger', 8000);
  assert.match(await chrome.evaluate(cdp, "document.querySelector('.pr-chip--cat').textContent"), /CAT Desk · Market Ledger/);
  await checkLayout(cdp, 'gr8 ledger');
  const tasks = await chrome.evaluate(cdp, 'ThinkaRush.peek().ledger.spec.tasks.map(function(t){return {id:t.id,kind:t.kind,cell:t.cell,ref:t.ref,from:t.from,to:t.to};})');
  assert.ok(tasks.length >= 5);
  assert.deepStrictEqual(tasks.map((t) => t.id), ['line', 'fill', 'sum', 'avg', 'max', 'profit', 'format', 'balance']);
  // A typed answer instead of a formula: a wrong attempt, in purple.
  const plain = await chrome.evaluate(cdp, "String(ThinkaRush.peek().ledger.sheet.evaluate('=B2*C2'))");
  await enter(cdp, 'D2', plain);
  await chrome.waitFor(cdp, 'ThinkaRush.peek().ledger.wrong===1');
  assert.match(await textOf(cdp, '#rsOops'), /Start with =/);
  assert.notStrictEqual(await oopsColour(cdp), BRICK);
  assert.ok(await chrome.evaluate(cdp, "document.querySelector('td[data-ref=\"D2\"]').classList.contains('is-flag')"));
  for (const t of tasks) {
    if (t.kind === 'formula' && t.id !== 'balance') {
      await enter(cdp, t.cell, t.ref);
    } else if (t.kind === 'fill') {
      await cell(cdp, t.from);
      await cell(cdp, t.to, {modifiers: SHIFT});
      await tap(cdp, '#rsFill');
    } else if (t.kind === 'format') {
      await cell(cdp, t.from);
      await cell(cdp, t.to, {modifiers: SHIFT});
      await tap(cdp, '#rsCur');
      await checkLayout(cdp, 'gr8 ledger formatted');
      await checkToast(cdp, 'gr8 ledger', 'w4-gr8-toast.png');
      await shot(cdp, 'w4-gr8-ledger.png');
    } else if (t.id === 'balance') {
      await enter(cdp, 'B17', '25');
      await enter(cdp, 'B18', '12');
      await enter(cdp, 'B19', '=B17*B18');
    }
    await chrome.waitFor(cdp, 'ThinkaRush.peek().ledger.done[' + JSON.stringify(t.id) + ']===true', 3000).catch(async () => {
      const why = await chrome.evaluate(cdp, "document.getElementById('rsOops').textContent + ' | ' + document.getElementById('rsSheetStatus').textContent");
      throw new Error('ledger task ' + t.id + ' not ticked: ' + why);
    });
  }
  assert.strictEqual(await textOf(cdp, 'td[data-ref="D9"]'), await chrome.evaluate(cdp,
      "RushBank.formatValue(ThinkaRush.peek().ledger.sheet.value('D9'),'currency')"));
  assert.match(await textOf(cdp, 'td[data-ref="D9"]'), /^R \d/);
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w4_exercise')==='1'", 8000);
  ok('Gr 8 Market Ledger: =B2*C2, fill down, SUM, AVERAGE, MAX, profit, Rand format and the game balance in Signal OS');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  await checkToast(cdp, 'gr8 keep going');

  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Lerato');
  assert.strictEqual(prog.thinkaLesson_t1w4_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w4_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w4_exercise);
  assert.strictEqual(metric.game, 'blueprint');
  assert.strictEqual(metric.grade, 8);
  assert.strictEqual(metric.track, 'g4-9');
  assert.strictEqual(metric.wrongAttempts, 1, 'only the typed-number cell');
  assert.strictEqual(metric.meta.lines, 8);
  assert.strictEqual(metric.meta.floor, 93);
  assert.strictEqual(metric.meta.ledger.tasks, 8);
  assert.deepStrictEqual(metric.meta.ledger.balance, {pointsPerCoin: 25, coins: 12, target: 300});
  const cat = JSON.parse(prog.thinkaCat_t1);
  assert.ok(cat.sheets >= 1, 'Market Ledger feeds thinkaCat_t1.sheets');
  const bestL = JSON.parse(prog.thinkaBest_ledger);
  assert.ok(bestL.score > 0 && bestL.tasks === 8);
  const bestR = JSON.parse(prog.thinkaBest_rush);
  assert.ok(bestR.symbolPct >= 93);
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.title, 'Night Market');
  assert.match(cart.code.src, /function TIC\(\) \{/);
  assert.strictEqual(cart.code.version, 'v0.0');
  assert.strictEqual(cart.story, own);
  assert.strictEqual(cart.opening.titleColour, 3);
  assert.deepStrictEqual(cart.soundPack, {pack: 'arcade', swap: {}, sfx: {coin: {note: 'G5', len: 5}}});
  assert.deepStrictEqual(cart.balance, {pointsPerCoin: 25, coins: 12, target: 300});
  assert.ok(cart.versions.some((v) => v.tag === 'v0.0' && v.week === 4));
  assert.ok(JSON.stringify(cart).length <= 40 * 1024);
  ok('Gr 8 blueprint metric with the ledger, thinkaCat_t1.sheets, thinkaBest_ledger and the v0.0 cart are on the hub');
}

// ---------------------------------------------------------------------------
// Every scene for Grades 4, 6, 7 and 9 fits 1366×768 too (each grade's
// content differs: Gr 4 gentle waves, Gr 6 help text, Gr 9 spec + $ ledger).

async function layoutSweep(cdp, base) {
  const plan = {4: 'intermediate', 6: 'intermediate', 7: 'senior', 9: 'senior'};
  for (const grade of Object.keys(plan).map(Number)) {
    await chrome.go(cdp, base + '/lesson-play.html?week=4&fast=1&grade=' + grade);
    await scene(cdp, 'bench');
    await checkLayout(cdp, 'gr' + grade + ' bench');
    const ids = await chrome.evaluate(cdp, 'ThinkaModules.rush.scenes("' + plan[grade] + '",' + grade + ').map(function(s){return s.id;})' +
      '.concat(ThinkaModules.rush.exercise("' + plan[grade] + '",' + grade + ').map(function(s){return s.id;}))');
    for (const id of ids.slice(1)) {
      await chrome.evaluate(cdp, `(function(){
        var all = ThinkaModules.rush.scenes(${JSON.stringify(plan[grade])}, ${grade}).concat(ThinkaModules.rush.exercise(${JSON.stringify(plan[grade])}, ${grade}));
        var sc = all.filter(function(s){return s.id === ${JSON.stringify(id)};});
        ThinkaPlayer.start({scenes: sc, band: ${JSON.stringify(plan[grade])}, grade: ${grade}, week: 4, fast: true, stay: true, lessonId: 't1w4'});
        return true;
      })()`);
      await scene(cdp, id);
      assert.ok(await chrome.evaluate(cdp, "location.pathname.indexOf('lesson-play') !== -1"), 'still on the lesson');
      await checkLayout(cdp, 'gr' + grade + ' ' + id);
      if ((grade === 4 && id === 'wave1') || (grade === 9 && (id === 'blueprint' || id === 'ledger')) || (grade === 6 && id === 'story')) {
        await shot(cdp, 'w4-gr' + grade + '-' + id + '.png');
      }
      if (grade === 4 && id === 'wave1') {
        assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.kl-pbar.is-gentle') && /no rush/.test(document.querySelector('.kl-patience').textContent)"),
            'Grade 4 has the gentle timer');
      }
      if (grade === 9 && id === 'ledger') {
        assert.ok(await chrome.evaluate(cdp, "ThinkaRush.peek().ledger.spec.tasks.some(function(t){return t.id==='if';}) && !!document.querySelector('td[data-ref=\"E1\"]')"),
            'Grade 9 ledger has IF and the $ share column');
      }
    }
  }
  ok('every explore and exercise scene for Gr 4, 6, 7 and 9 fits 1366×768 with nothing clipped');
}

async function main() {
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-w4-'));
  const port = await freePort();
  const hub = await startHub(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  let browser = null;
  try {
    const c5 = await api(port, 'POST', '/class/api/classes', {name: 'Grade 5 Evening', grade: 5, pinRequired: false});
    const c8 = await api(port, 'POST', '/class/api/classes', {name: 'Grade 8 Studio', grade: 8, pinRequired: false});
    assert.ok(c5.ok && c8.ok);
    // This test plays Week 4: the Teacher opens the weeks for both classes
    // (Teacher Dashboard → Lessons open to students; test_lesson_gating.js).
    for (const made of [c5, c8]) {
      await api(port, 'POST', '/class/api/classes/' + made['class'].id + '/weeks', {openWeeks: [1, 2, 3, 4, 5, 6, 7, 8]});
    }
    await api(port, 'POST', '/class/api/classes/' + c5['class'].id + '/students', {firstName: 'Sipho', surnameInitial: 'N'});
    await api(port, 'POST', '/class/api/classes/' + c5['class'].id + '/students', {firstName: 'Zola', surnameInitial: 'K'});
    await api(port, 'POST', '/class/api/classes/' + c8['class'].id + '/students', {firstName: 'Lerato', surnameInitial: 'M'});
    ok('hub is up with a Grade 5 and a Grade 8 test child');

    browser = await chrome.launchChrome(W, H);
    const cdp = browser.cdp;
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.navigate', {url: base + '/index.html'});
    await chrome.sleep(300);
    await chrome.evaluate(cdp, "localStorage.setItem('thinkaTeacherPassword', 'off'); localStorage.setItem('thinkaOpenWeeks', '[1,2,3,4,5,6,7,8]')");

    // Grades 1–3 keep the Week 4 typing lesson; Grades 4–9 get rush.
    for (const [grade, slug] of [[1, 'typing'], [3, 'typing'], [4, 'rush'], [9, 'rush']]) {
      await chrome.go(cdp, base + '/lesson-play.html?week=4&grade=' + grade);
      await chrome.waitFor(cdp, 'window.ThinkaLessonLoader && document.getElementById("xpRoot")');
      assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaLessonLoader.resolveSlug().slug'), slug, 'grade ' + grade);
    }
    await chrome.go(cdp, base + '/lesson-play.html?week=4&grade=2');
    await chrome.waitFor(cdp, "document.getElementById('xpRoot').getAttribute('data-scene') !== 'meet' || document.getElementById('xpRoot').children.length > 0", 6000);
    assert.strictEqual(await chrome.evaluate(cdp, "!!document.querySelector('.rs-app')"), false, 'Gr 2 never sees Evening Rush');
    const live = fs.readFileSync(path.join(ROOT, 'appengine/live.html'), 'utf8');
    assert.match(live, /id="liveDash"[^>]*data-panel="liveDashPanel"/, 'teachers open Market Dash from Step 2 of the dashboard');
    assert.match(live, /id="liveDashFrame"/, 'the race host runs inline on the dashboard');
    assert.match(fs.readFileSync(path.join(ROOT, 'appengine/live.js'), 'utf8'), /race\.html\?host=1&embed=1/);
    ok('t1w4 routes Grades 4–9 to rush and keeps the Grades 1–3 typing lesson; Market Dash runs inline on the Teacher Dashboard');

    // The sweep runs as its own child so Sipho and Lerato start clean.
    await signIn(cdp, base, 'Grade 5 Evening', 'Zola');
    await layoutSweep(cdp, base);
    await chrome.evaluate(cdp, 'ThinkaClass.signOut && ThinkaClass.signOut()');
    await chrome.sleep(200);

    await signIn(cdp, base, 'Grade 5 Evening', 'Sipho');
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
