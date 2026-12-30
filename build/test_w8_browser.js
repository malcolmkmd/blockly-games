#!/usr/bin/env node
/**
 * Week 8 (t1w8) end to end on the class hub at 1366×768: Fix-it Depot →
 * Signal Tower (module launch, Grades 4–9), the in-class Play-Swap Arcade
 * Launch, the printable showcase page, and the Grades 1–3 showcase piece.
 *
 * A Grade 5 child (Arcade Crew) catches the Gremlin in a copy of their own
 * cart (their W5 Level 1, W6 rules, W7 spawn rhythm; one free purple run
 * first), runs the Signal Tower (eight lamps at Grade 5, one wrong try and
 * one hint, splits and a personal best), fixes the Grade 5 bugs in their
 * own cart (a failed run is one wrong attempt), writes the bug log, polishes
 * (title colour, win message, a balance tweak), plays their own game with
 * the arrow keys, presses Snap and launches v1.0.
 * A Grade 8 child (Studio Crew) does the same in their own console code
 * (Run checks, Step mode, the hint), with lamp 8 as the CAT Desk Safe
 * Launch in Signal OS (one wrong verdict, clues, the launch checklist and a
 * passphrase that is never stored).
 * A Grade 2 child lights the Grades 1–3 Signal Tower, then (no tap-through)
 * stamps a scene with an arrow route for Thinka Bot and saves it.
 * The facilitator starts Play-Swap from the live board; every laptop gets a
 * classmate's cart, never its own (the Grade 2 child gets an easy one); a
 * kind word and a bug report reach the board; Next round re-pairs; the
 * second A4 showcase page renders in report.html for each child and fits
 * an A4 page in print.
 *
 * Checks: Grade 6 gets the Arcade Crew and Grade 7 the Studio Crew, Grades
 * 1–3 keep the debug lesson (and its showcase), no Next button in Gr 4–9,
 * purple (never red) mistakes, nothing clipped or scrolling at 1366×768 on
 * every screen (every lamp for Gr 4–9, Safe Launch, Fix it, the launch
 * screen, the Gr 1–3 showcase makers, Play-Swap), the badge toast never
 * covers a primary control, no page errors, and progress, metrics,
 * personal bests, CAT stars, the v1.0 cart (snapshot ≤ 12 KB, cart ≤ 40 KB)
 * and thinkaShowcase_t1 (≤ 16 KB) reach the hub.
 * Screenshots: $THINKA_SHOTS (default /Users/malcolmk/Development/thinka-gr49-shots)
 *   w8-gr5.png, w8-gr8.png, w8-gr8-safelaunch.png, w8-playswap.png,
 *   w8-report-showcase.png, w8-gr2-showcase.png and stage shots.
 * Run: CHROME=/path/to/chrome node build/test_w8_browser.js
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
const ONLY = process.env.W8_ONLY || '';
const W = 1366;
const H = 768;
const BRICK = 'rgb(217, 63, 76)';
let passed = 0;

function ok(name) {
  passed++;
  console.log('ok  ' + name);
}

function want(part) {
  return !ONLY || ONLY.split(',').indexOf(part) !== -1;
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

function storeData(dataDir) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, 'thinka-class.json'), 'utf8'));
}

function studentOf(dataDir, firstName) {
  return Object.values(storeData(dataDir).students).find((s) => s.firstName === firstName);
}

function progressOf(dataDir, firstName) {
  const s = studentOf(dataDir, firstName);
  return (s && s.progress) || {};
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
  const named = {Enter: 13, Escape: 27, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40};
  const vk = named[key];
  const base = {key: key, code: key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk};
  await cdp.send('Input.dispatchKeyEvent', Object.assign({type: 'rawKeyDown'}, base));
  await chrome.sleep(60);
  await cdp.send('Input.dispatchKeyEvent', Object.assign({type: 'keyUp'}, base));
}

async function centre(cdp, selector) {
  const box = await chrome.evaluate(cdp, `(function(){var el=document.querySelector(${JSON.stringify(selector)});` +
    `if(!el)return null;el.scrollIntoView({block:'nearest'});var r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};})()`);
  if (!box) throw new Error('missing ' + selector);
  return box;
}

async function tap(cdp, selector, opts) {
  const p = await centre(cdp, selector);
  await click(cdp, p.x, p.y, opts);
  await chrome.sleep(40);
}

async function scene(cdp, id, timeout) {
  try {
    await chrome.waitFor(cdp, `document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')===${JSON.stringify(id)} && document.querySelector('.ln-app')`, timeout || 9000);
  } catch (err) {
    const at = await chrome.evaluate(cdp, "JSON.stringify({scene: document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene'), " +
      "url: location.pathname + location.search, errs: window.__errs, text: document.body.innerText.slice(0, 200)})");
    throw new Error('waiting for scene ' + id + ', on ' + at);
  }
  await chrome.sleep(160);
}

async function noErrors(cdp, label) {
  const errs = await chrome.evaluate(cdp, 'window.__errs || []');
  assert.deepStrictEqual(errs, [], label + ': page errors ' + JSON.stringify(errs));
}

/** Nothing critical leaves the 1366×768 frame or its card, and the page never scrolls. */
async function checkLayout(cdp, label, appSel) {
  const app = appSel || '.ln-app';
  const report = await chrome.evaluate(cdp, `(function(){
    var bad = [];
    var doc = document.documentElement;
    if (doc.scrollHeight > ${H} + 1) bad.push('page scrolls vertically: ' + doc.scrollHeight);
    if (doc.scrollWidth > ${W} + 1) bad.push('page scrolls sideways: ' + doc.scrollWidth);
    var app = document.querySelector(${JSON.stringify(app)});
    if (!app) return ['no app ' + ${JSON.stringify(app)}];
    var ar = app.getBoundingClientRect();
    if (ar.bottom > ${H} + 1 || ar.right > ${W} + 1) bad.push('app outside frame');
    app.querySelectorAll('[data-critical]').forEach(function(el) {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var name = (el.id || el.getAttribute('data-ans') || el.getAttribute('data-stamp') || el.getAttribute('data-chip') || el.getAttribute('data-verdict') ||
        el.getAttribute('data-clue') || el.getAttribute('data-tweak') || el.getAttribute('data-msg') || el.getAttribute('data-row') || el.className.baseVal || el.className || el.tagName) + '';
      if (r.top < -1 || r.left < -1 || r.bottom > ${H} + 1 || r.right > ${W} + 1) bad.push('off frame: ' + name);
      var card = el.parentElement && el.parentElement.closest('.pr-card, .os-win, .kl-desk, .sc-left, .sc-right, .sc-centre, .ps-card');
      if (card) {
        var c = card.getBoundingClientRect();
        if (r.top < c.top - 2 || r.bottom > c.bottom + 2 || r.left < c.left - 2 || r.right > c.right + 2) {
          bad.push('clipped by its card: ' + name + ' ' + Math.round(r.bottom) + '>' + Math.round(c.bottom) + ' / ' + Math.round(r.right) + '>' + Math.round(c.right));
        }
      }
    });
    app.querySelectorAll('.kl-left .pr-card, .kl-right .pr-card, .kl-centre > .pr-card, .sc-left, .sc-right, .sc-centre, .ps-card').forEach(function(card) {
      if (card.scrollHeight > card.clientHeight + 2) bad.push('card overflows: ' + card.className + ' ' + card.scrollHeight + '>' + card.clientHeight);
      if (card.scrollWidth > card.clientWidth + 2) bad.push('card overflows sideways: ' + card.className + ' ' + card.scrollWidth + '>' + card.clientWidth);
    });
    app.querySelectorAll('.ln-progwrap, .rt-editor, .ln-lampbody, .ln-oswin, .os-body, .ln-mapwrap, .ln-screenwrap, .ln-maillist, .ln-checklist, .sc-canvas, .sc-stamps').forEach(function(el) {
      if (el.scrollHeight > el.clientHeight + 2) bad.push('clipped inside: ' + el.className + ' ' + el.scrollHeight + '>' + el.clientHeight);
      if (el.scrollWidth > el.clientWidth + 2) bad.push('clipped sideways inside: ' + el.className + ' ' + el.scrollWidth + '>' + el.clientWidth);
    });
    app.querySelectorAll('.ln-row .ln-rowtext, .td-choice, .ln-msg, .ln-tweak b, .ln-test span, .sc-kind, .sc-title, .ps-chipbtn, .ln-verdict, .ln-line').forEach(function(el) {
      if (el.scrollWidth > el.clientWidth + 2) bad.push('text cut: ' + (el.textContent || '').trim().slice(0, 30));
    });
    var stage = document.querySelector('.kl-stage');
    var status = document.querySelector('.kl-status');
    if (stage && status) {
      if (status.getBoundingClientRect().bottom > ${H} + 1) bad.push('status strip below the frame');
      if (stage.getBoundingClientRect().bottom > status.getBoundingClientRect().top + 1) bad.push('stage runs under the status strip');
    }
    var next = document.getElementById('xpNext');
    if (next && !next.hidden && next.offsetParent && ${JSON.stringify(app)} === '.ln-app') bad.push('Next button showing (no tap-through)');
    return bad;
  })()`);
  assert.deepStrictEqual(report, [], label + ': ' + report.join('; '));
}

/** A real "New badge" toast (.badge-toast) never touches a primary control or a [data-critical] element. */
async function checkToast(cdp, label) {
  await chrome.waitFor(cdp, 'window.ThinkaRewards && ThinkaRewards.showToast && ThinkaRewards.AVOID', 8000);
  await chrome.evaluate(cdp, "ThinkaRewards.showToast('shipped')");
  await chrome.waitFor(cdp, "(function(){var t=document.querySelector('.badge-toast');" +
    "return t&&!t.hidden&&getComputedStyle(t).visibility!=='hidden'&&t.getBoundingClientRect().width>0;})()", 5000);
  await chrome.sleep(320);
  const report = await chrome.evaluate(cdp, `(function(){
    var t = document.querySelector('.badge-toast');
    var tr = t.getBoundingClientRect();
    var hits = [];
    document.querySelectorAll(ThinkaRewards.AVOID + ', [data-critical], .pr-go, .sc-save, button').forEach(function(el) {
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
  await chrome.evaluate(cdp, "(function(){var t=document.querySelector('.badge-toast');t.hidden=true;return 1;})()");
  return report;
}

async function oopsColour(cdp) {
  return chrome.evaluate(cdp, "getComputedStyle(document.getElementById('lnOops')).color");
}

async function textOf(cdp, selector) {
  return chrome.evaluate(cdp, `document.querySelector(${JSON.stringify(selector)}).textContent.replace(/\\u00a0/g, ' ')`);
}

async function peek(cdp, expr) {
  return chrome.evaluate(cdp, `JSON.parse(JSON.stringify((function(r){return ${expr};})(ThinkaLaunch.peek())))`);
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
  await chrome.evaluate(cdp, 'window.ThinkaClass && ThinkaClass.signOut && ThinkaClass.signOut()');
  await chrome.sleep(250);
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

/**
 * The child's W1–W7 cart: machine, theme and palette, own hero and rival,
 * title, tagline, story, sound pack, W5 Level 1, W6 rules, W7 spawn rhythm
 * and twist (and, for the Studio Crew, their W7 console code).
 */
async function seedCart(cdp, base, opts) {
  await chrome.go(cdp, base + '/lesson-play.html?week=8&fast=1');
  await chrome.waitFor(cdp, 'window.ThinkaCart && window.RouteBank && window.TidesBank && document.querySelector(".ln-app")', 10000);
  await chrome.evaluate(cdp, `(function(o){
    ThinkaCart.setTheme(o.theme);
    ThinkaCart.patch('title', o.title);
    ThinkaCart.patch('tagline', o.tagline);
    ThinkaCart.patch('story', o.story);
    ThinkaCart.patch('machine', o.machine);
    ThinkaCart.patch('soundPack', {pack: 'marimba', swap: {}});
    var hero = PrecisionBank.starter('runner', 16);
    hero = hero.map(function(v, i) { return i % 7 === 3 && v ? 4 : v; });
    ThinkaCart.setSprite('hero', {w: 16, h: 16, frames: [ThinkaCart.encodeSprite(hero, 16, 16)], from: 'own'});
    var rival = KeylineBank.castSprite(KeylineBank.castFor(o.theme).rivals[1], 16);
    ThinkaCart.setSprite('enemy', {w: 16, h: 16, frames: [ThinkaCart.encodeSprite(rival, 16, 16)], from: 'own'});
    var t = RouteBank.starterTiles(o.starter);
    ThinkaCart.patch('level', RouteBank.cartLevel(t, o.theme, 'own:starter:' + o.starter, RouteBank.mapCheck(t)));
    var rules = {win: o.win, enemy: o.enemy, points: o.points, combo: null, powerUp: 'shield-1', timerSec: 30, from: 'own', setAt: 1772450000,
      spawn: {everySec: 3, burst: o.burst}, twist: o.twist, anim: {frames: 2, fps: 4, style: 'step'}, loop: 'forever', tideFrom: 'own'};
    ThinkaCart.patch('rules', rules);
    if (o.code) {
      ThinkaCart.patch('code', {kind: 'js', src: TidesBank.gameSource(TidesBank.cleanTide(rules), {title: o.title}), week: 7});
    }
    ThinkaCart.version('v0.1', 5);
    ThinkaCart.version('v0.2', 6);
    ThinkaCart.version('v0.3', 7);
    return true;
  })(${JSON.stringify(opts)})`);
  await chrome.go(cdp, base + '/lesson-play.html?week=8&fast=1');
}

// ---------------------------------------------------------------------------
// Answers, the way a child gives them.

/** Answer the Tower lamp on screen correctly through the UI. */
async function answerLamp(cdp, lamp) {
  const k = lamp.kind;
  if (k === 'choice') {
    await tap(cdp, '[data-ans="' + lamp.opts.indexOf(lamp.answer) + '"]');
  } else if (k === 'query' || k === 'fold' || k === 'bugline' || k === 'bugsteps') {
    await tap(cdp, '[data-ans="' + lamp.answer + '"]');
  } else if (k === 'plans') {
    await tap(cdp, '[data-ans="short"]');
  } else if (k === 'pixels') {
    for (let i = 0; i < lamp.target.length; i++) {
      if (lamp.target[i]) await tap(cdp, '[data-px="' + i + '"]');
    }
    await tap(cdp, '#lnCheck');
  } else if (k === 'type' || k === 'edit') {
    await typeInto(cdp, '#lnType', lamp.target);
    await stroke(cdp, 'Enter');
  } else if (k === 'ledger') {
    await typeInto(cdp, '#lnType', lamp.answers[0]);
    await tap(cdp, '#lnCheck');
  } else if (k === 'trail') {
    for (const m of lamp.route) {
      await tap(cdp, '[data-move="' + m + '"]');
    }
    await tap(cdp, '#lnCheck');
  } else if (k === 'parsons') {
    for (let i = 0; i < lamp.lines.length; i++) {
      await tap(cdp, '[data-line="' + i + '"]');
    }
  } else {
    throw new Error('no answer for lamp kind ' + k);
  }
}

/** A wrong answer for the lamp on screen (one purple wrong try). */
async function wrongLamp(cdp, lamp) {
  if (lamp.kind === 'choice') {
    const i = lamp.opts.findIndex((o) => o !== lamp.answer);
    await tap(cdp, '[data-ans="' + i + '"]');
  } else if (lamp.kind === 'type' || lamp.kind === 'edit') {
    await typeInto(cdp, '#lnType', 'qqq');
    await tap(cdp, '#lnCheck');
  } else if (lamp.kind === 'pixels') {
    await tap(cdp, '#lnCheck');
  } else if (lamp.kind === 'fold') {
    await tap(cdp, '[data-ans="' + lamp.opts.find((o) => o !== lamp.answer) + '"]');
  } else {
    throw new Error('no wrong answer for ' + lamp.kind);
  }
}

/** Run the whole Tower (lamps 1–7 or 1–8) through the UI, checking each screen. */
async function runTower(cdp, label, opts) {
  const o = opts || {};
  const lamps = await peek(cdp, 'r.lamps');
  const count = lamps[7].kind === 'safe' ? 7 : 8;
  for (let i = 0; i < count; i++) {
    await chrome.waitFor(cdp, 'ThinkaLaunch.peek().tower.index === ' + i + ' && !!document.getElementById("lnLamp")', 6000);
    await chrome.sleep(60);
    assert.match(await textOf(cdp, '.ln-lampcard .pr-kicker'), new RegExp('Lamp ' + (i + 1) + ' of 8 · W' + (i + 1)));
    if (o.layout !== false) {
      await checkLayout(cdp, label + ' lamp ' + (i + 1) + ' (' + lamps[i].kind + ')');
    }
    if (o.toast) {
      await checkToast(cdp, label + ' lamp ' + (i + 1));
    }
    if (o.onLamp) {
      await o.onLamp(i, lamps[i]);
    }
    await answerLamp(cdp, lamps[i]);
  }
  return lamps;
}

/** Fix the Arcade Crew bugs through the block editor: last bug seeded, first fixed. */
async function fixArcade(cdp, prog) {
  const bugs = prog.bugs.slice().reverse();
  for (const b of bugs) {
    if (b.kind === 'swap') {
      await tap(cdp, '[data-down="' + b.rows[0] + '"]');
    } else if (b.kind === 'offbyone') {
      await tap(cdp, '[data-ndown="' + b.row + '"]');
    } else if (b.kind === 'compare') {
      for (let k = 0; k < 3; k++) {
        if ((await chrome.evaluate(cdp, `document.querySelector('[data-cmp="${b.row}"]').textContent`)) === '=') break;
        await tap(cdp, '[data-cmp="' + b.row + '"]');
      }
    } else if (b.kind === 'missing' || b.kind === 'collision') {
      await tap(cdp, '[data-row="' + (b.row - 1) + '"] .ln-rowtext');
      await tap(cdp, b.kind === 'missing' ? '#lnAddWalk' : '#lnAddRule');
      if (b.kind === 'missing') {
        for (let k = 0; k < 4; k++) {
          const dir = await chrome.evaluate(cdp, `ThinkaLaunch.peek() && document.querySelector('[data-dir="${b.row}"]').textContent`);
          if (dir === {up: '↑', right: '→', down: '↓', left: '←'}[b.block.dir]) break;
          await tap(cdp, '[data-dir="' + b.row + '"]');
        }
        for (let k = 1; k < b.block.n; k++) {
          await tap(cdp, '[data-nup="' + b.row + '"]');
        }
      }
    }
  }
}

/** Fix the Studio Crew bugs the way a child would: retype each buggy line. */
async function fixStudio(cdp, prog, onlyFirst) {
  const src = await chrome.evaluate(cdp, "document.getElementById('lnSrc').value");
  const lines = src.split('\n');
  (onlyFirst ? prog.bugs.slice(0, 1) : prog.bugs).forEach((b) => { lines[b.line] = b.before; });
  await typeInto(cdp, '#lnSrc', lines.join('\n'));
}

// ---------------------------------------------------------------------------
// Grade 5 · Arcade Crew.

async function playGrade5(cdp, base, dataDir) {
  await seedCart(cdp, base, {theme: 'tidepool-coral', title: 'Shell Shock', tagline: 'Outrun the tide', story: 'The crabs want their shells back.',
    starter: 'switchback', machine: {cpu: 4, ramGb: 8, maxEntities: 24}, win: 'collect-all', enemy: 'patrol', points: 25, burst: 2,
    twist: {kind: 'wave-pattern', rows: [2, 4, 6]}, code: false});

  // Explore: the Gremlin in a copy of their own cart. A failed run is purple and free.
  await scene(cdp, 'gremlin');
  assert.match(await textOf(cdp, '#lnCrew'), /Gr 5 · Arcade Crew/);
  await checkLayout(cdp, 'gr5 gremlin');
  const g = await peek(cdp, 'r.gremlin');
  assert.strictEqual(g.bugs.length, 1);
  assert.ok(['swap', 'missing'].indexOf(g.bugs[0].kind) !== -1, 'the explore bug is a swapped or missing step');
  assert.strictEqual(g.meta.ownLevel, true, 'the Gremlin uses their own W5 Level 1');
  assert.strictEqual(await textOf(cdp, '.ln-gremhead .pr-h'), 'Shell Shock');
  await tap(cdp, '#lnRun');
  await chrome.waitFor(cdp, "document.getElementById('lnOops').textContent.length > 0 && !!document.querySelector('.ln-row.is-stop')", 3000);
  assert.ok(await chrome.evaluate(cdp, "!!document.querySelector('.ln-test.is-stop') && !!document.querySelector('#lnMap .ln-stopcell, #lnMap circle[stroke-dasharray]')"),
    'the test list and the map stop purple at the first wrong behaviour');
  assert.notStrictEqual(await oopsColour(cdp), BRICK, 'mistakes are purple, never red');
  assert.strictEqual(await peek(cdp, 'r.wrong'), 0, 'an explore run never counts as wrong');
  await checkLayout(cdp, 'gr5 gremlin stopped');
  await shot(cdp, 'w8-gr5-gremlin.png');
  await fixArcade(cdp, g);
  await tap(cdp, '#lnRun');
  ok('Gr 5 explore: the Gremlin hides one bug in their own cart; the run stops purple on their own Level 1 (free); one fix, run, caught');

  // Tower Run: eight lamps at Grade 5, one wrong try (purple) and one hint.
  await scene(cdp, 'tower', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!document.getElementById('xpNext').hidden"), false);
  ok('the explore flows straight into the Tower Run with no tap-through');
  const lamps = await runTower(cdp, 'gr5', {onLamp: async (i, lamp) => {
    if (i === 0) {
      await wrongLamp(cdp, lamp);
      await chrome.waitFor(cdp, 'ThinkaLaunch.peek().wrong === 1', 3000);
      assert.notStrictEqual(await oopsColour(cdp), BRICK);
    }
    if (i === 4) {
      assert.strictEqual(lamp.kind, 'trail');
      assert.deepStrictEqual([lamp.rows[0].length, lamp.rows.length, lamp.cap - lamp.par], [7, 5, 3], 'Gr 5 trail lamp: 7×5, slack 3');
      await tap(cdp, '#lnHint');
      assert.strictEqual(await peek(cdp, 'r.hints'), 1);
      await shot(cdp, 'w8-gr5-tower.png');
    }
  }});
  assert.deepStrictEqual(lamps.map((l) => l.week), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepStrictEqual(lamps.map((l) => l.kind), ['choice', 'pixels', 'type', 'type', 'trail', 'plans', 'fold', 'bugsteps'], 'Gr 5 lamps, one per week');
  ok('Gr 5 Tower Run: eight lamps (bench, blueprint, stall, typing burst, trail, plan, loop fold, bug), one purple wrong try and a hint');

  // Fix it: the Grade 5 bugs (a missing or swapped block + a loop count off by one) in their own cart.
  await scene(cdp, 'fixit', 10000);
  await checkLayout(cdp, 'gr5 fixit');
  const best = JSON.parse(await chrome.evaluate(cdp, "localStorage.getItem('thinkaBest_tower')"));
  assert.strictEqual(best.splits.length, 8);
  assert.ok(best.sec >= 0 && best.grade === 5 && best.lamps === 8);
  const fx = await peek(cdp, 'r.fix');
  assert.deepStrictEqual(fx.bugs.map((b) => b.kind).sort(), [fx.bugs[0].kind, 'offbyone'].sort());
  assert.ok(['missing', 'swap'].indexOf(fx.bugs[0].kind) !== -1);
  // One fix, then run: the other bug still stops it (one wrong attempt).
  await fixArcade(cdp, {bugs: fx.bugs.slice(1)});
  await tap(cdp, '#lnRun');
  await chrome.waitFor(cdp, 'ThinkaLaunch.peek().wrong === 2', 3000);
  await fixArcade(cdp, {bugs: fx.bugs.slice(0, 1)});
  await checkLayout(cdp, 'gr5 fixit fixed');
  await shot(cdp, 'w8-gr5-fixit.png');
  await stroke(cdp, 'Enter');
  await chrome.waitFor(cdp, "!!document.getElementById('lnLogGo')", 4000);
  assert.match(await chrome.evaluate(cdp, "document.getElementById('lnLog0').value"), /\w+ \w+ \w+ \w+/, 'Gr 4–6 get a starter line to edit');
  await checkLayout(cdp, 'gr5 bug log');
  await tap(cdp, '#lnLogGo');
  ok('Gr 5 Fix it: a missing or swapped block and a loop count off by one in their own cart; one fix then run is a wrong try; the bug log');

  // Polish, play their own game, Snap, Launch v1.0.
  await scene(cdp, 'launch', 10000);
  await checkLayout(cdp, 'gr5 launch');
  await tap(cdp, '[data-tc="2"]');
  await tap(cdp, '[data-msg="Home safe!"]');
  await tap(cdp, '[data-tweak="extra-life"]');
  await tap(cdp, '#lnGame');
  await stroke(cdp, 'ArrowRight');
  await chrome.sleep(400);
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowRight']) {
    await stroke(cdp, k);
    await chrome.sleep(120);
  }
  await chrome.waitFor(cdp, "/Score/.test(document.getElementById('lnPlayState').textContent)", 4000);
  await tap(cdp, '#lnSnap');
  await chrome.waitFor(cdp, "!!document.getElementById('lnSnapImg')", 3000);
  const snap = await peek(cdp, 'r.snapshot');
  assert.ok(snap.bytes <= 12 * 1024, 'snapshot ≤ 12 KB: ' + snap.bytes);
  assert.strictEqual(await peek(cdp, 'r.wrong'), 2, 'polish and play are never wrong');
  await checkLayout(cdp, 'gr5 launch snapped');
  await shot(cdp, 'w8-gr5.png');
  const toast = await checkToast(cdp, 'gr5 launch');
  await tap(cdp, '#lnLaunch');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w8_exercise')==='1'", 8000);
  ok('Gr 5 launch: title colour, win message and a balance tweak; played with the arrow keys; Snap ' + snap.bytes + ' B (' + snap.type + '); Launch v1.0 (toast at ' + toast.slot + ')');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  await noErrors(cdp, 'gr5');
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Thabo');
  assert.strictEqual(prog.thinkaLesson_t1w8_explainer, '1');
  assert.strictEqual(prog.thinkaLesson_t1w8_exercise, '1');
  const metric = JSON.parse(prog.thinkaMetric_t1w8_exercise);
  assert.deepStrictEqual([metric.game, metric.track, metric.grade], ['launch', 'g4-9', 5]);
  assert.strictEqual(metric.wrongAttempts, 2, 'one wrong lamp and one failed fix run; explore and choices never count');
  assert.strictEqual(metric.hintsUsed, 1);
  assert.strictEqual(metric.meta.tower.splits.length, 8);
  assert.strictEqual(metric.meta.cartVersion, 'v1.0');
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.strictEqual(cart.title, 'Shell Shock');
  assert.strictEqual(cart.theme, 'tidepool-coral');
  assert.strictEqual(cart.sprites.hero.from, 'own');
  assert.strictEqual(cart.level.from, 'own:starter:switchback', 'the W5 level is untouched');
  assert.deepStrictEqual([cart.rules.win, cart.rules.enemy, cart.rules.points, cart.rules.twist.kind], ['collect-all', 'patrol', 25, 'wave-pattern'],
    'the W6 rules and W7 twist are kept');
  assert.deepStrictEqual(cart.polish, {titleColour: 2, winMsg: 'Home safe!', tweak: {kind: 'extra-life'}});
  assert.ok(cart.launchedAt > 0);
  assert.ok(cart.snapshot && /^data:image\/(png|webp|jpeg)/.test(cart.snapshot.img) && cart.snapshot.img.length <= 12 * 1024);
  assert.ok(cart.bugs.some((b) => b.week === 8 && b.fixed && b.found.split(' ').length >= 4));
  assert.ok(cart.versions.some((v) => v.tag === 'v1.0' && v.week === 8));
  assert.ok(Buffer.byteLength(JSON.stringify(cart)) <= 40 * 1024, 'cart ≤ 40 KB');
  const tower = JSON.parse(prog.thinkaTower_t1);
  assert.deepStrictEqual(tower.lamps, [true, true, true, true, true, true, true, true]);
  assert.ok(JSON.parse(prog.thinkaBest_tower).sec >= 0);
  ok('Gr 5 progress, the launch metric, thinkaBest_tower, thinkaTower_t1 and the v1.0 cart (snapshot, polish, bug log, launchedAt) are on the hub');
}

// ---------------------------------------------------------------------------
// Grade 8 · Studio Crew with the CAT Desk Safe Launch.

async function playGrade8(cdp, base, dataDir) {
  await seedCart(cdp, base, {theme: 'space-veld', title: 'Comet Run', tagline: 'Dodge the comets', story: 'A comet storm is coming.',
    starter: 'crossroads', machine: {cpu: 2, ramGb: 4, maxEntities: 12}, win: 'survive', enemy: 'chase', points: 10, burst: 0,
    twist: {kind: 'speed-ramp', everySec: 20, step: 1.1}, code: true});

  await scene(cdp, 'gremlin');
  assert.match(await textOf(cdp, '#lnCrew'), /Gr 8 · Studio Crew/);
  await checkLayout(cdp, 'gr8 gremlin');
  const g = await peek(cdp, 'r.gremlin');
  assert.strictEqual(g.own, true, 'the Gremlin edits their own W7 code');
  assert.strictEqual(g.bugs.length, 1);
  await chrome.waitFor(cdp, "/TIC #[1-9]/.test(document.getElementById('lnFrame').textContent)", 4000);
  await tap(cdp, '#lnRun');
  await chrome.waitFor(cdp, "document.getElementById('lnOops').textContent.length > 0", 4000);
  assert.strictEqual(await peek(cdp, 'r.wrong'), 0);
  await tap(cdp, '#lnStep');
  await chrome.waitFor(cdp, "/Step mode/.test(document.getElementById('lnQuip').textContent)", 6000);
  await checkLayout(cdp, 'gr8 gremlin step');
  await fixStudio(cdp, g);
  await tap(cdp, '#lnRun');
  ok('Gr 8 explore: one bug in their own console code; Run checks stops it (free), Step mode walks the frame line by line; one line fixed');

  await scene(cdp, 'tower', 10000);
  const lamps = await runTower(cdp, 'gr8', {onLamp: async (i, lamp) => {
    if (i === 6) {
      assert.match(lamp.answer, /^for \(let i = 0; i < \d;/);
    }
  }});
  assert.deepStrictEqual(lamps.map((l) => l.kind), ['choice', 'choice', 'edit', 'ledger', 'parsons', 'query', 'choice', 'safe']);
  ok('Gr 8 Tower Run: lamps 1–7 at Grade 8 (storage units, project folders, edit golf, a Ledger SUM, Parsons, a Seed Bank count, a for loop)');

  // Lamp 8: CAT Desk · Safe Launch inside Signal OS.
  await scene(cdp, 'safe', 10000);
  await checkLayout(cdp, 'gr8 safe inbox');
  const safe = await peek(cdp, 'r.safe');
  assert.strictEqual(safe.mails.length, 4);
  for (let i = 0; i < safe.mails.length; i++) {
    const mail = safe.mails[i];
    if (i === 0) {
      await tap(cdp, '[data-verdict="' + (mail.kind === 'phish' ? 'legit' : 'phish') + '"]');
      await chrome.waitFor(cdp, 'ThinkaLaunch.peek().cat.wrong === 1', 3000);
      assert.notStrictEqual(await oopsColour(cdp), BRICK);
    }
    await tap(cdp, '[data-verdict="' + mail.kind + '"]');
    if (mail.kind === 'phish') {
      await chrome.waitFor(cdp, "!!document.querySelector('[data-clue]')", 3000);
      if (i === 0 || !safe.shotDone) {
        await checkLayout(cdp, 'gr8 safe clue');
        await shot(cdp, 'w8-gr8-safelaunch.png');
        safe.shotDone = true;
      }
      await tap(cdp, '[data-clue="' + mail.clues[0] + '"]');
    }
    await chrome.sleep(120);
  }
  await chrome.waitFor(cdp, "!!document.getElementById('lnCheckList')", 4000);
  await checkLayout(cdp, 'gr8 safe checklist');
  for (const note of safe.check.notes) {
    await tap(cdp, '[data-' + (note.personal ? 'remove' : 'keep') + '="' + note.id + '"]');
  }
  for (const cr of safe.check.credits) {
    await tap(cdp, '[data-credit="' + cr.slot + '"]');
  }
  await shot(cdp, 'w8-gr8-checklist.png');
  await tap(cdp, '#lnCheckList');
  await chrome.waitFor(cdp, "!!document.getElementById('lnPass')", 4000);
  await checkLayout(cdp, 'gr8 safe passphrase');
  await typeInto(cdp, '#lnPass', 'comet123');
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('lnPassGo').disabled"), true, 'a weak passphrase is refused');
  await typeInto(cdp, '#lnPass', 'purple kettle river dance');
  await chrome.evaluate(cdp, "document.getElementById('lnPass').dispatchEvent(new Event('input'))");
  await chrome.waitFor(cdp, "!document.getElementById('lnPassGo').disabled", 2000);
  await tap(cdp, '#lnPassGo');
  ok('Gr 8 Safe Launch: one wrong verdict (purple), phish or safe with the clue, the launch checklist (personal details out, credits in), a passphrase');

  await scene(cdp, 'fixit', 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "/purple kettle/.test(JSON.stringify(localStorage))"), false, 'the passphrase is never stored');
  await checkLayout(cdp, 'gr8 fixit');
  const fx = await peek(cdp, 'r.fix');
  assert.deepStrictEqual(fx.bugs.map((b) => b.kind)[0], 'offbyone');
  assert.ok(['compare', 'compare2'].indexOf(fx.bugs[1].kind) !== -1, 'Gr 8: an off-by-one for loop and a wrong comparison');
  await fixStudio(cdp, fx, true);
  await tap(cdp, '#lnRun');
  // The Safe Launch slip was wrong try 1; this half fix is wrong try 2.
  await chrome.waitFor(cdp, 'ThinkaLaunch.peek().wrong === 2', 4000);
  await tap(cdp, '#lnHint');
  await chrome.waitFor(cdp, "!!document.querySelector('#lnSrcGutter li.is-hint')", 2000);
  assert.match(await textOf(cdp, '#lnQuip'), /comparison/);
  await fixStudio(cdp, fx);
  await checkLayout(cdp, 'gr8 fixit fixed');
  await shot(cdp, 'w8-gr8-fixit.png');
  await tap(cdp, '#lnRun');
  await chrome.waitFor(cdp, "!!document.getElementById('lnLogGo')", 6000);
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('lnLog0').value"), '', 'Gr 7–9 write their own line');
  await typeInto(cdp, '#lnLog0', 'Line 60: the loop ran one past the end of crabs. Changed <= to <.');
  await tap(cdp, '#lnLogGo');
  ok('Gr 8 Fix it: an off-by-one for loop and a wrong comparison in their own code; a half fix is one wrong run; the hint marks the line; a typed bug log');

  await scene(cdp, 'launch', 10000);
  await checkLayout(cdp, 'gr8 launch');
  await tap(cdp, '[data-tc="3"]');
  await typeInto(cdp, '#lnMsgIn', 'Storm survived!');
  await chrome.evaluate(cdp, "document.getElementById('lnMsgIn').dispatchEvent(new Event('change'))");
  await tap(cdp, '[data-tweak="rival-slower"]');
  await tap(cdp, '#lnGame');
  await stroke(cdp, 'ArrowRight');
  await chrome.waitFor(cdp, "/Score/.test(document.getElementById('lnPlayState').textContent)", 4000);
  // Play for a few seconds (comets spawn every 3 s), steering with the arrow keys.
  for (const k of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowRight']) {
    await cdp.send('Input.dispatchKeyEvent', {type: 'rawKeyDown', key: k, code: k, windowsVirtualKeyCode: {ArrowDown: 40, ArrowRight: 39, ArrowUp: 38}[k]});
    await chrome.sleep(650);
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: {ArrowDown: 40, ArrowRight: 39, ArrowUp: 38}[k]});
  }
  assert.strictEqual(await chrome.evaluate(cdp, "/Crash/.test(document.getElementById('lnReadout').textContent)"), false, 'their console game runs in the safe runner');
  await tap(cdp, '#lnSnap');
  await chrome.waitFor(cdp, "!!document.getElementById('lnSnapImg')", 3000);
  assert.ok((await peek(cdp, 'r.snapshot.bytes')) <= 12 * 1024);
  await checkLayout(cdp, 'gr8 launch snapped');
  await shot(cdp, 'w8-gr8.png');
  await tap(cdp, '#lnLaunch');
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w8_exercise')==='1'", 10000);
  ok('Gr 8 launch: polish in place, their own console game played inside the safe runner with the arrow keys, Snap, Launch v1.0');

  await chrome.waitFor(cdp, "(document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden) || (document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden)", 8000);
  await chrome.evaluate(cdp, "window.ThinkaTakeaway && ThinkaTakeaway.pass && ThinkaTakeaway.pass(); 1");
  await chrome.waitFor(cdp, "document.getElementById('thinkaBonus') && !document.getElementById('thinkaBonus').hidden", 6000);
  await noErrors(cdp, 'gr8');
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Kagiso');
  const metric = JSON.parse(prog.thinkaMetric_t1w8_exercise);
  assert.deepStrictEqual([metric.game, metric.grade, metric.meta.crew], ['launch', 8, 'studio']);
  assert.strictEqual(metric.wrongAttempts, 2, 'one wrong Safe Launch verdict and one failed fix run');
  assert.strictEqual(metric.meta.cat.strand, 'safety');
  const cat = JSON.parse(prog.thinkaCat_t1);
  assert.ok(cat.safety >= 1 && cat.solution >= 1, 'thinkaCat_t1.safety and .solution');
  const cart = JSON.parse(prog.thinkaCart_t1);
  assert.match(cart.code.src, /function TIC\(\)/);
  assert.strictEqual(cart.code.week, 7, 'their own W7 code is kept, not replaced');
  assert.deepStrictEqual(cart.polish, {titleColour: 3, winMsg: 'Storm survived!', tweak: {kind: 'rival-slower'}});
  assert.ok(cart.snapshot.img.length <= 12 * 1024 && cart.launchedAt > 0);
  assert.ok(Buffer.byteLength(JSON.stringify(cart)) <= 40 * 1024);
  assert.strictEqual(JSON.parse(prog.thinkaTower_t1).lamps.filter(Boolean).length, 8, 'Safe Launch lights lamp 8');
  assert.strictEqual(JSON.parse(prog.thinkaBest_tower).splits.length, 8);
  ok('Gr 8 progress, CAT stars (safety, solution), the tower with lamp 8 and the v1.0 cart with their own code are on the hub');
}

// ---------------------------------------------------------------------------
// Grade 2 · the Grades 1–3 Signal Tower, then the showcase piece.

async function playGrade2(cdp, base, dataDir) {
  await chrome.go(cdp, base + '/lesson-play.html?week=8&fast=1&part=exercise');
  await chrome.waitFor(cdp, "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')==='tower1'", 9000);
  assert.strictEqual(await chrome.evaluate(cdp, '!!document.querySelector(".ln-app")'), false, 'Grades 1–3 never see the launch module');
  const steps = [['[data-tower="screen"]'], ['[data-tower="firefly"]'], ['[data-tower="F"]'], ['[data-tower="shift"]', '[data-tower="A"]'],
    ['[data-tower="1"]', '[data-tower="2"]', '[data-tower="3"]'], ['[data-tower="short"]'], ['[data-tower="repeat"]'], ['[data-tower="bug"]']];
  for (let i = 0; i < 8; i++) {
    await chrome.waitFor(cdp, `document.getElementById('xpRoot').getAttribute('data-scene')==='tower${i + 1}'`, 6000);
    for (const sel of steps[i]) {
      await tap(cdp, sel);
    }
    await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden", 3000);
    await tap(cdp, '#xpNext');
  }
  // The tower lights, then the showcase opens by itself (no tap-through).
  await chrome.waitFor(cdp, "document.getElementById('xpRoot').getAttribute('data-scene')==='showcase' && !!document.querySelector('.sc-app')", 8000);
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('xpNext').hidden"), true);
  await checkLayout(cdp, 'gr2 showcase', '.sc-app');
  assert.deepStrictEqual(await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('.sc-kind'),function(b){return b.getAttribute('data-kind');})"),
    ['scene', 'story'], 'Grade 2: a stamped scene or a three-picture story');
  await tap(cdp, '[data-world="coast"]');
  const box = await centre(cdp, '#scSvg');
  const at = (fx, fy) => [box.x - box.w / 2 + box.w * fx, box.y - box.h / 2 + box.h * fy];
  for (const [stamp, fx, fy, colour] of [['lighthouse', 0.14, 0.45, 2], ['sun', 0.86, 0.16, 3], ['boat', 0.5, 0.55, 0], ['crab', 0.3, 0.85, 2],
    ['bot', 0.55, 0.85, 1], ['arrow-right', 0.66, 0.85, 3], ['arrow-right', 0.76, 0.85, 3], ['arrow-up', 0.86, 0.85, 3]]) {
    await tap(cdp, '[data-colour="' + colour + '"]');
    await tap(cdp, '[data-stamp="' + stamp + '"]');
    const p = at(fx, fy);
    await click(cdp, p[0], p[1]);
    await chrome.sleep(40);
  }
  // Drag the boat a little to the right (real pointer drag).
  const b0 = at(0.5, 0.55);
  await mouse(cdp, 'mouseMoved', b0[0], b0[1]);
  await mouse(cdp, 'mousePressed', b0[0], b0[1]);
  for (let k = 1; k <= 5; k++) {
    await mouse(cdp, 'mouseMoved', b0[0] + k * 12, b0[1], {buttons: 1});
  }
  await mouse(cdp, 'mouseReleased', b0[0] + 60, b0[1]);
  await tap(cdp, '#scBigger');
  await typeInto(cdp, '#scTitle', 'Thinka at the lighthouse');
  await checkLayout(cdp, 'gr2 showcase stamped', '.sc-app');
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('scSave').disabled"), false);
  await shot(cdp, 'w8-gr2-showcase.png');
  await checkToast(cdp, 'gr2 showcase');
  // The story maker fits too, then back to the scene.
  await tap(cdp, '.sc-kind[data-kind="story"]');
  await checkLayout(cdp, 'gr2 story', '.sc-app');
  await tap(cdp, '.sc-kind[data-kind="scene"]');
  await tap(cdp, '#scSave');
  await chrome.waitFor(cdp, "!!localStorage.getItem('thinkaShowcase_t1')", 6000);
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w8_exercise')==='1'", 6000);
  await noErrors(cdp, 'gr2');
  assert.strictEqual(await flush(cdp), true);
  const prog = progressOf(dataDir, 'Mpho');
  const raw = prog.thinkaShowcase_t1;
  assert.ok(Buffer.byteLength(raw) <= 16 * 1024, 'thinkaShowcase_t1 ≤ 16 KB: ' + Buffer.byteLength(raw));
  const piece = JSON.parse(raw);
  assert.deepStrictEqual([piece.kind, piece.world, piece.title, piece.week], ['scene', 'coast', 'Thinka at the lighthouse', 8]);
  assert.strictEqual(piece.data.stamps.length, 8);
  assert.ok(piece.data.stamps.filter((s) => /^arrow-/.test(s[0])).length === 3, 'an arrow route for Thinka Bot');
  const boat = piece.data.stamps.find((s) => s[0] === 'boat');
  assert.ok(boat[1] > 175 && boat[3] > 1, 'the boat was dragged and made bigger');
  assert.ok(/^data:image\/(png|webp|jpeg)/.test(piece.thumb) && piece.thumb.length <= 6 * 1024, 'thumbnail ≤ 6 KB');
  assert.strictEqual(prog.thinkaLesson_t1w8_exercise, '1');
  ok('Gr 2: the Signal Tower, then (no tap-through) a stamped Tidepool Coast scene with an arrow route, a drag and a resize; thinkaShowcase_t1 ' +
    Buffer.byteLength(raw) + ' B with a ' + piece.thumb.length + ' B thumbnail is on the hub');
}

// ---------------------------------------------------------------------------
// Every screen for Gr 4–9 (and the Gr 1–3 makers) fits 1366×768.

async function startScene(cdp, grade, id, module) {
  await chrome.evaluate(cdp, `(function(){
    if (window.ThinkaLaunch) ThinkaLaunch.reset();
    var mod = ThinkaModules[${JSON.stringify(module || 'launch')}];
    var sc = mod.scenes('', ${grade}).concat(mod.exercise('', ${grade})).filter(function(s){return s.id===${JSON.stringify(id)};});
    ThinkaPlayer.start({scenes: sc, band: '', grade: ${grade}, week: 8, fast: true, stay: true, lessonId: 't1w8'});
    return true;
  })()`);
  if (module === 'debug') {
    await chrome.waitFor(cdp, "!!document.querySelector('.sc-app')", 6000);
    return;
  }
  await scene(cdp, id);
}

async function layoutSweep(cdp, base) {
  let screens = 0;
  for (const grade of [4, 5, 6, 7, 8, 9]) {
    await chrome.go(cdp, base + '/lesson-play.html?week=8&fast=1&grade=' + grade);
    try {
      await chrome.waitFor(cdp, "!!document.querySelector('.ln-app') && !!window.ThinkaPlayer", 10000);
    } catch (err) {
      throw new Error('sweep gr' + grade + ' did not open: ' + await chrome.evaluate(cdp,
          "JSON.stringify({url: location.href, errs: window.__errs, scene: (document.getElementById('xpRoot') || {}).getAttribute && document.getElementById('xpRoot').getAttribute('data-scene'), text: document.body.innerText.slice(0, 300)})"));
    }
    const ids = await chrome.evaluate(cdp, 'ThinkaModules.launch.scenes("",' + grade + ').map(function(s){return s.id;})' +
      '.concat(ThinkaModules.launch.exercise("",' + grade + ').map(function(s){return s.id;}))');
    assert.deepStrictEqual(ids, grade >= 8 ? ['gremlin', 'tower', 'safe', 'fixit', 'launch'] : ['gremlin', 'tower', 'fixit', 'launch']);
    for (const id of ids) {
      await startScene(cdp, grade, id);
      assert.match(await textOf(cdp, '#lnCrew'), new RegExp('Gr ' + grade + ' · ' + (grade >= 7 ? 'Studio' : 'Arcade') + ' Crew'));
      await checkLayout(cdp, 'gr' + grade + ' ' + id);
      await checkToast(cdp, 'gr' + grade + ' ' + id);
      screens++;
      if (id === 'tower') {
        // Every lamp at this grade, answered through the UI.
        await runTower(cdp, 'gr' + grade, {toast: grade === 4 || grade === 9});
        screens += 7;
      }
      if (id === 'fixit' && grade <= 6) {
        // Fill the program with spare blocks: rows never hide under the box.
        for (let k = 0; k < 3; k++) await tap(cdp, '#lnAddWalk');
        await checkLayout(cdp, 'gr' + grade + ' fixit with spare blocks');
        const bugs = await peek(cdp, 'r.fix.bugs.map(function(b){return b.kind;})');
        assert.strictEqual(bugs.length, grade === 4 ? 1 : 2, 'Gr ' + grade + ' bug count');
        if (grade === 6) {
          assert.ok(bugs.indexOf('offbyone') !== -1 && (bugs.indexOf('compare') !== -1 || bugs.indexOf('collision') !== -1),
            'Gr 6: + a wrong comparison or a missing collision');
        }
      }
      if (id === 'fixit' && grade >= 7) {
        const bugs = await peek(cdp, 'r.fix.bugs.map(function(b){return b.kind;})');
        assert.deepStrictEqual(bugs.length, grade === 7 ? 1 : 2, 'Gr ' + grade + ' bug count');
        if (grade === 9) {
          assert.ok(await chrome.evaluate(cdp, "document.querySelectorAll('.ln-bugtags li').length === 2 && /:/.test(document.querySelector('.ln-bugtags li').textContent)"),
            'Gr 9 sees both bugs named');
        }
        await tap(cdp, '#lnRun');
        await chrome.waitFor(cdp, "document.getElementById('lnOops').textContent.length > 0", 4000);
        await checkLayout(cdp, 'gr' + grade + ' fixit failed run');
      }
      if (id === 'safe' && grade === 9) {
        const s = await peek(cdp, 'r.safe');
        assert.strictEqual(s.check.footprint, true, 'Gr 9 adds the digital footprint');
      }
      if (id === 'launch' && grade === 9) {
        await shot(cdp, 'w8-gr9-launch.png');
        // Never pressed Snap: Launch plays for a moment and takes the picture by itself.
        await tap(cdp, '#lnLaunch');
        await chrome.waitFor(cdp, "!!JSON.parse(localStorage.getItem('thinkaCart_t1') || '{}').launchedAt", 8000);
        const c9 = JSON.parse(await chrome.evaluate(cdp, "localStorage.getItem('thinkaCart_t1')"));
        assert.ok(c9.snapshot && c9.snapshot.img.length > 100 && c9.snapshot.img.length <= 12 * 1024, 'Launch took a snapshot by itself');
        assert.ok(Buffer.byteLength(JSON.stringify(c9)) <= 40 * 1024);
        await chrome.sleep(400);
        // The sweep child goes on to the overtime and Gr 1–3 screens with a fresh week.
        await chrome.evaluate(cdp, "['thinkaLesson_t1w8_exercise','thinkaMetric_t1w8_exercise','thinkaLesson_t1w8_explainer'].forEach(function(k){localStorage.removeItem(k);});true");
        continue;
      }
      if (id === 'launch') {
        await tap(cdp, '#lnSnap');
        await chrome.waitFor(cdp, "!!document.getElementById('lnSnapImg')", 3000);
        assert.ok((await peek(cdp, 'r.snapshot.bytes')) <= 12 * 1024);
        await checkLayout(cdp, 'gr' + grade + ' launch snapped');
        if (grade === 6) await shot(cdp, 'w8-gr' + grade + '-launch.png');
      }
      if (grade === 7 && id === 'gremlin') await shot(cdp, 'w8-gr7-gremlin.png');
      if (grade === 4 && id === 'gremlin') await shot(cdp, 'w8-gr4-gremlin.png');
    }
    await noErrors(cdp, 'sweep gr' + grade);
  }
  // Overtime ("Keep going"): another Tower Run.
  for (const grade of [4, 8]) {
    await chrome.go(cdp, base + '/lesson-play.html?week=8&overtime=1&fast=1&stay=1&grade=' + grade);
    await scene(cdp, 'overtime', 10000);
    await checkLayout(cdp, 'gr' + grade + ' overtime');
    await checkToast(cdp, 'gr' + grade + ' overtime');
    screens++;
  }
  // The Grades 1–3 makers: Grade 1 scene, Grade 3 Turtle picture and story.
  for (const grade of [1, 3]) {
    await chrome.go(cdp, base + '/lesson-play.html?week=8&fast=1&grade=' + grade);
    await chrome.waitFor(cdp, "!!window.ThinkaModules && !!ThinkaModules.debug && !!window.ThinkaShowcase", 10000);
    await startScene(cdp, grade, 'showcase', 'debug');
    await checkLayout(cdp, 'gr' + grade + ' showcase', '.sc-app');
    await checkToast(cdp, 'gr' + grade + ' showcase');
    screens++;
    const kinds = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('.sc-kind'),function(b){return b.getAttribute('data-kind');})");
    if (grade === 1) {
      assert.deepStrictEqual(kinds, [], 'Grade 1 stamps a scene');
      assert.ok(await chrome.evaluate(cdp, "document.querySelectorAll('[data-title]').length === 3"), 'Grade 1 picks a title from 3');
      assert.ok(await chrome.evaluate(cdp, "!document.querySelector('[data-stamp^=\"arrow\"]')"), 'arrow routes arrive in Grade 2');
    } else {
      assert.deepStrictEqual(kinds, ['turtle', 'story']);
      const box = await centre(cdp, '#scSvg');
      for (const [shape, fx, fy] of [['star', 0.25, 0.4], ['flower', 0.6, 0.45], ['spiral', 0.82, 0.3]]) {
        await tap(cdp, '[data-shape="' + shape + '"]');
        await tap(cdp, '#scTimesUp');
        await click(cdp, box.x - box.w / 2 + box.w * fx, box.y - box.h / 2 + box.h * fy);
      }
      assert.match(await textOf(cdp, '#scBlock'), /^repeat \d+ \[/);
      await typeInto(cdp, '#scTitle', 'Stars over the Karoo');
      await checkLayout(cdp, 'gr3 turtle drawn', '.sc-app');
      await shot(cdp, 'w8-gr3-turtle.png');
      await tap(cdp, '.sc-kind[data-kind="story"]');
      await checkLayout(cdp, 'gr3 story', '.sc-app');
      screens++;
    }
    await noErrors(cdp, 'sweep gr' + grade + ' showcase');
  }
  ok('all ' + screens + ' screens (Gr 4–9: the Gremlin, every Tower lamp, Safe Launch, Fix it, the launch, overtime; the Gr 1–3 makers) fit 1366×768 ' +
    'with nothing clipped, and the badge toast never covers a primary control');
}

// ---------------------------------------------------------------------------
// The in-class launch: Play-Swap from the live board.

/** The Teacher Dashboard opens behind the teacher code (a masked text box). */
async function teacherLogin(cdp) {
  await chrome.waitFor(cdp, "document.getElementById('liveGate')", 8000);
  if (await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden")) {
    await chrome.evaluate(cdp, "document.getElementById('liveGateCode').focus()");
    await cdp.send('Input.insertText', {text: 'thinka'});
    await chrome.click(cdp, '#liveGateGo');
    await chrome.waitFor(cdp, "document.getElementById('liveGate').hidden", 4000);
  }
}

async function playSwap(cdp, base, port, dataDir, classId) {
  // Two more launched carts in the class (a Grade 5 and a Grade 6), seeded as those children.
  for (const [kid, theme, title] of [['Naledi', 'karoo-dusk', 'Dust Devil'], ['Zanele', 'fynbos-neon', 'Bee Line']]) {
    await signIn(cdp, base, 'Depot Mixed', kid);
    await seedCart(cdp, base, {theme: theme, title: title, tagline: 'Play it!', story: '', starter: 'trailhead', machine: {cpu: 2, ramGb: 4, maxEntities: 12},
      win: 'reach-goal', enemy: 'bounce', points: 5, burst: 0, twist: {kind: 'speed-ramp', everySec: 20, step: 1.1}, code: false});
    await chrome.evaluate(cdp, "(function(){var c=document.createElement('canvas');ThinkaCartPlayer.paintTitle(c, ThinkaCartPlayer.facts(ThinkaCart.read()), 1);" +
      "var s=ThinkaCartPlayer.snapshot(c);ThinkaCart.setSnapshot(s.img,s.w,s.h,8);ThinkaCart.patch('launchedAt',Math.floor(Date.now()/1000));ThinkaCart.version('v1.0',8);return 1;})()");
    assert.strictEqual(await flush(cdp), true);
    await signOut(cdp);
  }

  // The teacher opens the Teacher Dashboard and starts Play-Swap: no terminal.
  await chrome.go(cdp, base + '/live.html');
  await teacherLogin(cdp);
  await chrome.waitFor(cdp, "document.getElementById('liveClassPick') && document.getElementById('liveClassPick').options.length > 0", 8000);
  await chrome.evaluate(cdp, `(function(){var p=document.getElementById('liveClassPick');p.value=${JSON.stringify(classId)};p.dispatchEvent(new Event('change'));return 1;})()`);
  // Play-Swap shows on the dashboard because 2 or more children launched a game.
  await chrome.waitFor(cdp, "!document.getElementById('liveArcade').hidden", 8000);
  await tap(cdp, '#liveTabActivities');
  await tap(cdp, '#liveArcade');
  await chrome.waitFor(cdp, "document.querySelectorAll('.live-cart').length === 3", 8000);
  await tap(cdp, '#liveSwapStart');
  await chrome.waitFor(cdp, "/on · round 1/.test(document.getElementById('liveSwapState').textContent) && document.querySelectorAll('#livePairs li').length === 4", 8000);
  const pairs = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('#livePairs li'),function(li){return [li.getAttribute('data-player'), li.getAttribute('data-owner'), li.textContent];})");
  const students = storeData(dataDir).students;
  const nameOf = (id) => students[id].firstName;
  pairs.forEach((p) => assert.notStrictEqual(p[0], p[1], nameOf(p[0]) + ' got their own cart'));
  const owners = pairs.filter((p) => ['Thabo', 'Naledi', 'Zanele'].indexOf(nameOf(p[0])) !== -1).map((p) => p[1]).sort();
  assert.deepStrictEqual(owners, pairs.filter((p) => ['Thabo', 'Naledi', 'Zanele'].indexOf(nameOf(p[0])) !== -1).map((p) => p[0]).sort(),
    'every launched cart is played by exactly one of the developers');
  const mpho = pairs.find((p) => nameOf(p[0]) === 'Mpho');
  assert.ok(mpho[1] && students[mpho[1]].grade <= 6, 'the Grade 2 child gets an easy (Arcade Crew) game');
  await chrome.evaluate(cdp, "document.getElementById('liveArcadePanel').scrollIntoView();true");
  await shot(cdp, 'w8-playswap-teacher.png');
  ok('the facilitator starts Play-Swap from the live board (Arcade panel): 3 launched games, every child paired with a classmate\'s game, never their own');

  // Thabo's laptop opens Play-Swap by itself and plays a classmate's game.
  await signIn(cdp, base, 'Depot Mixed', 'Thabo');
  await chrome.waitFor(cdp, "location.pathname.indexOf('playswap.html') !== -1", 12000);
  await chrome.waitFor(cdp, "document.getElementById('psApp').getAttribute('data-state') === 'play'", 8000);
  const thabo = studentOf(dataDir, 'Thabo').id;
  const first = await chrome.evaluate(cdp, "document.getElementById('psApp').getAttribute('data-owner')");
  assert.notStrictEqual(first, thabo, 'Play-Swap never shows a child their own game');
  assert.strictEqual(first, pairs.find((p) => p[0] === thabo)[1], 'the laptop plays the cart the board paired');
  if (process.env.W8_DEBUG) {
    await shot(cdp, 'debug-playswap.png');
    console.log(await chrome.evaluate(cdp, "Array.prototype.map.call(document.body.children,function(e){var r=e.getBoundingClientRect();return e.tagName+'#'+e.id+'.'+e.className+' '+Math.round(r.top)+'-'+Math.round(r.bottom);}).join('\\n')"));
  }
  await checkLayout(cdp, 'playswap', '.ps-app');
  await tap(cdp, '#psCanvas');
  await stroke(cdp, 'ArrowRight');
  await chrome.sleep(300);
  await stroke(cdp, 'ArrowDown');
  await chrome.sleep(300);
  await tap(cdp, '[data-chip="fun"]');
  await chrome.waitFor(cdp, "/Sent/.test(document.getElementById('psThanks').textContent)", 4000);
  await typeInto(cdp, '#psDid', 'walked into the top wall');
  await typeInto(cdp, '#psExpected', 'to stop');
  await typeInto(cdp, '#psGot', 'went back to the start');
  await tap(cdp, '#psSend');
  await chrome.waitFor(cdp, "/Bug report sent/.test(document.getElementById('psThanks').textContent)", 4000);
  await checkLayout(cdp, 'playswap reviewed', '.ps-app');
  await shot(cdp, 'w8-playswap.png');
  await checkToast(cdp, 'playswap');
  await tap(cdp, '#psSwap');
  await chrome.waitFor(cdp, `document.getElementById('psApp').getAttribute('data-owner') !== ${JSON.stringify(first)}`, 6000);
  const second = await chrome.evaluate(cdp, "document.getElementById('psApp').getAttribute('data-owner')");
  assert.notStrictEqual(second, thabo, 'Swap never lands on their own game');
  await noErrors(cdp, 'playswap');
  ok('Thabo\'s laptop opens Play-Swap by itself on a classmate\'s game, plays it, leaves a kind word and a bug report, and Swap moves to another classmate\'s game');

  // The reports reach the board; the facilitator marks the bug report helpful, then Next round re-pairs.
  const view = await api(port, 'GET', '/class/api/classes/' + classId + '/arcade');
  const reviewed = view.carts.find((c) => c.ownerId === first);
  assert.ok(reviewed.plays >= 1 && reviewed.reports.some((r) => r.kind === 'kind' && r.chip === 'fun') &&
    reviewed.reports.some((r) => r.kind === 'bug' && r.did === 'walked into the top wall'));
  const own = await api(port, 'POST', '/class/api/carts/' + thabo + '/report', {token: await chrome.evaluate(cdp, 'ThinkaClass.session.token'),
    report: {kind: 'kind', chip: 'fun'}});
  assert.strictEqual(own.ok, false, 'nobody can review their own game');
  await signOut(cdp);

  // The Grade 2 child joins too and gets a game marked easy (Made for Minis).
  await signIn(cdp, base, 'Depot Mixed', 'Mpho');
  await chrome.waitFor(cdp, "location.pathname.indexOf('playswap.html') !== -1", 12000);
  await chrome.waitFor(cdp, "document.getElementById('psApp').getAttribute('data-state') === 'play'", 8000);
  const minisCart = await chrome.evaluate(cdp, "document.getElementById('psApp').getAttribute('data-owner')");
  assert.ok(students[minisCart].grade <= 6, 'an easy (Arcade Crew) game for Grade 2');
  assert.match(await textOf(cdp, '#psBy'), /made for Grades 1–3 too/);
  await checkLayout(cdp, 'playswap gr2', '.ps-app');
  await tap(cdp, '[data-chip="again"]');
  await chrome.waitFor(cdp, "/Sent/.test(document.getElementById('psThanks').textContent)", 4000);
  await shot(cdp, 'w8-playswap-gr2.png');
  await signOut(cdp);
  await chrome.go(cdp, base + '/live.html');
  await teacherLogin(cdp);
  await chrome.waitFor(cdp, "document.getElementById('liveClassPick') && document.getElementById('liveClassPick').options.length > 0", 8000);
  await chrome.evaluate(cdp, `(function(){var p=document.getElementById('liveClassPick');p.value=${JSON.stringify(classId)};p.dispatchEvent(new Event('change'));return 1;})()`);
  await chrome.waitFor(cdp, "!document.getElementById('liveArcade').hidden", 8000);
  await tap(cdp, '#liveTabActivities');
  await tap(cdp, '#liveArcade');
  await chrome.waitFor(cdp, "!!document.querySelector('.live-helpful')", 8000);
  await tap(cdp, '.live-helpful');
  await chrome.waitFor(cdp, "!!document.querySelector('.live-cart-reports li.is-helpful')", 6000);
  await tap(cdp, '#liveSwapNext');
  await chrome.waitFor(cdp, "/round 2/.test(document.getElementById('liveSwapState').textContent)", 6000);
  const pairs2 = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('#livePairs li'),function(li){return [li.getAttribute('data-player'), li.getAttribute('data-owner')];})");
  pairs2.forEach((p) => assert.notStrictEqual(p[0], p[1]));
  assert.notDeepStrictEqual(pairs2.filter((p) => p[0] === thabo), pairs.filter((p) => p[0] === thabo).map((p) => [p[0], p[1]]), 'Next round gives Thabo a different game');
  await tap(cdp, '#liveSwapStop');
  await chrome.waitFor(cdp, "/off/.test(document.getElementById('liveSwapState').textContent)", 6000);
  ok('kind words and bug reports reach the live board; the facilitator marks one helpful, Next round re-pairs (still never their own), Stop ends it');
}

// ---------------------------------------------------------------------------
// The printable showcase page (page 2 of the parent report).

async function reportShowcase(cdp, base, port, dataDir, classId) {
  await chrome.go(cdp, base + '/report.html');
  await chrome.waitFor(cdp, "document.getElementById('reportClass').options.length > 0", 8000);
  await chrome.evaluate(cdp, `(function(){var p=document.getElementById('reportClass');p.value=${JSON.stringify(classId)};p.dispatchEvent(new Event('change'));return 1;})()`);
  await chrome.waitFor(cdp, "document.querySelectorAll('.report-showcase').length === 4", 8000);
  const students = storeData(dataDir).students;
  const thabo = studentOf(dataDir, 'Thabo').id;
  const mpho = studentOf(dataDir, 'Mpho').id;
  const info = await chrome.evaluate(cdp, `(function(){
    var out = {};
    document.querySelectorAll('.report-showcase').forEach(function(p){
      var id = p.getAttribute('data-child');
      var prev = p.previousElementSibling;
      out[id] = {text: p.innerText, snap: !!p.querySelector('img.sc-snap'), snapSrc: (p.querySelector('img.sc-snap') || {}).src || '',
        card: !!p.querySelector('.sc-titlecard'), piece: !!p.querySelector('.sc-frame--piece svg'), pixel: p.querySelector('img.sc-snap') ? getComputedStyle(p.querySelector('img.sc-snap')).imageRendering : '',
        afterOwnPage: !!prev && prev.getAttribute('data-child') === id && !prev.classList.contains('report-showcase'),
        words: Array.prototype.map.call(p.querySelectorAll('.sc-card li, .sc-played, .sc-home p'), function(e){return e.textContent;}).join(' ').split(/\\s+/).length};
    });
    return out;
  })()`);
  const t = info[thabo];
  assert.ok(t.afterOwnPage, 'the showcase page follows the child\'s own report page');
  assert.ok(t.snap && /^data:image\//.test(t.snapSrc), 'Thabo\'s page shows the snapshot of his actual game');
  assert.strictEqual(t.pixel, 'pixelated', 'pixel art prints as sharp blocks');
  assert.ok(t.card, 'the title card is drawn from the cart');
  assert.match(t.text, /Thabo's term project/);
  assert.match(t.text, /Shell Shock\s*· Tidepool Coral/);
  assert.match(t.text, /Thabo built a game called Shell Shock/);
  assert.match(t.text, /Thabo drew the hero and the rival/);
  assert.match(t.text, /Thabo designed the first level and checked that it could be finished/);
  // Played lines follow the hub's real counts.
  const arcade = await api(port, 'GET', '/class/api/classes/' + classId + '/arcade');
  arcade.carts.forEach((c) => {
    const page = info[c.ownerId];
    if (!page) return;
    if (c.plays) {
      assert.match(page.text, new RegExp('played ' + (c.plays === 1 ? 'once' : c.plays + ' times') + ' by classmates at the class Arcade Launch' +
        (c.minis ? ', including younger children in Grades 1 to 3' : '')), students[c.ownerId].firstName);
    } else {
      assert.match(page.text, /launched version 1\.0 of the game at the class Arcade Launch/);
    }
  });
  assert.ok(arcade.carts.some((c) => c.minis > 0), 'a Grade 1–3 play is counted for Made for Minis');
  assert.match(t.text, /What Thabo learned/);
  assert.match(t.text, /Extra-curricular/);
  assert.doesNotMatch(t.text, /after-school/i);
  assert.ok(t.words <= 120, 'at most 120 words of notes: ' + t.words);
  const m = info[mpho];
  assert.ok(m.piece && !m.snap, 'Mpho\'s page shows the Grade 2 showcase picture as SVG');
  assert.match(m.text, /Thinka at the lighthouse\s*· Tidepool Coast/);
  assert.match(m.text, /Mpho made a picture of the coast/);
  assert.match(m.text, /Mpho stamped a route of arrows for Thinka Bot to follow/);
  Object.keys(info).forEach((id) => {
    const text = info[id].text.replace(/Print this showcase page/, '');
    assert.doesNotMatch(text.replace(/thinka\./, ''), /\b(CAT|Gr|e\.g\.|etc\.)\b/, students[id].firstName + ' page has an abbreviation');
  });
  await chrome.evaluate(cdp, `document.getElementById('showcase-${thabo}').scrollIntoView();true`);
  await chrome.sleep(200);
  await setViewportSize(cdp, 900, 1200);
  await chrome.evaluate(cdp, `document.getElementById('showcase-${thabo}').scrollIntoView();true`);
  await chrome.sleep(250);
  await chrome.screenshot(cdp, path.join(SHOTS, 'w8-report-showcase.png'));
  await chrome.evaluate(cdp, `document.getElementById('showcase-${mpho}').scrollIntoView();true`);
  await chrome.sleep(200);
  await chrome.screenshot(cdp, path.join(SHOTS, 'w8-report-showcase-gr2.png'));
  // Printed: two A4 pages per child, and each showcase page fits one A4 page.
  await cdp.send('Emulation.setEmulatedMedia', {media: 'print'});
  await chrome.sleep(200);
  const print = await chrome.evaluate(cdp, `(function(){
    var mm = 96 / 25.4;
    var out = [];
    document.querySelectorAll('.report-showcase').forEach(function(p){
      var r = p.getBoundingClientRect();
      out.push({h: Math.round(r.height), w: Math.round(r.width), limit: Math.round((297 - 28) * mm), wlimit: Math.round((210 - 28) * mm),
        brk: getComputedStyle(p).breakAfter, pages: document.querySelectorAll('.report-page[data-child="' + p.getAttribute('data-child') + '"]').length});
    });
    return out;
  })()`);
  print.forEach((p) => {
    assert.ok(p.h <= p.limit, 'the showcase page fits one A4 page in print: ' + p.h + ' > ' + p.limit);
    assert.strictEqual(p.pages, 2, 'two pages per child');
  });
  await cdp.send('Emulation.setEmulatedMedia', {media: ''});
  await setViewportSize(cdp, W, H);
  // Frozen for the term on the hub when reports are printed.
  const frozen = storeData(dataDir).students[thabo].showcase.t1;
  assert.strictEqual(frozen.cart.title, 'Shell Shock');
  assert.ok(frozen.cart.snapshot.img.length <= 12 * 1024 && frozen.cart.hasCode === false && !frozen.cart.code, 'the frozen copy keeps the picture, never the code');
  assert.strictEqual(storeData(dataDir).students[mpho].showcase.t1.piece.kind, 'scene');
  ok('report.html prints a second A4 showcase page per child: Thabo\'s game snapshot (pixel-sharp), title card, theme, what he built and learned, plays; ' +
    'Mpho\'s Grade 2 scene; each fits one A4 page and is frozen into students[sid].showcase.t1');
}

async function setViewportSize(cdp, w, h) {
  await chrome.setViewport(cdp, w, h);
}

async function main() {
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-w8-'));
  const port = await freePort();
  const hub = await startHub(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  let browser = null;
  try {
    const classes = {};
    for (const [name, grade, kids] of [['Depot Mixed', 5, [['Thabo', 5], ['Naledi', 5], ['Zanele', 6], ['Mpho', 2]]], ['Grade 8 Studio', 8, [['Kagiso', 8], ['Ayanda', 8]]],
      ['Grade 6 Depot', 6, [['Lindiwe', 6]]], ['Grade 7 Studio', 7, [['Pieter', 7]]]]) {
      const c = await api(port, 'POST', '/class/api/classes', {name: name, grade: grade, pinRequired: false});
      assert.ok(c.ok);
      classes[name] = c['class'].id;
      // This test plays Week 8: the Teacher opens the weeks for every class
      // (Teacher Dashboard → Lessons open to students; test_lesson_gating.js).
      await api(port, 'POST', '/class/api/classes/' + c['class'].id + '/weeks', {openWeeks: [1, 2, 3, 4, 5, 6, 7, 8]});
      for (const [kid, g] of kids) {
        await api(port, 'POST', '/class/api/classes/' + c['class'].id + '/students', {firstName: kid, surnameInitial: 'T', grade: g});
      }
    }
    ok('hub is up with Grade 2, 5, 6, 7 and 8 test children (Grade 2 and 6 in a mixed Grade 5 class)');

    browser = await chrome.launchChrome(W, H);
    const cdp = browser.cdp;
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source:
      'window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e)+" @ "+(e.filename||"")+":"+(e.lineno||""));});' +
      'window.addEventListener("unhandledrejection",function(e){window.__errs.push("rejection: "+String(e.reason));});'});
    await cdp.send('Page.navigate', {url: base + '/index.html'});
    await chrome.sleep(300);
    await chrome.evaluate(cdp, "localStorage.setItem('thinkaTeacherPassword', 'off'); localStorage.setItem('thinkaOpenWeeks', '[1,2,3,4,5,6,7,8]')");

    if (want('routing')) {
      // Routing by ?grade=: Grades 1–3 keep debug (Fix-it Depot + Signal Tower + showcase), 4–9 get launch.
      for (const [grade, slug] of [[1, 'debug'], [3, 'debug'], [4, 'launch'], [6, 'launch'], [7, 'launch'], [9, 'launch']]) {
        await chrome.go(cdp, base + '/lesson-play.html?week=8&grade=' + grade);
        await chrome.waitFor(cdp, 'window.ThinkaLessonLoader && document.getElementById("xpRoot")');
        assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaLessonLoader.resolveSlug().slug'), slug, 'grade ' + grade);
      }
      for (const [cls, kid, grade, crewName] of [['Grade 6 Depot', 'Lindiwe', 6, 'Arcade Crew'], ['Grade 7 Studio', 'Pieter', 7, 'Studio Crew']]) {
        await signIn(cdp, base, cls, kid);
        await chrome.go(cdp, base + '/lesson-play.html?week=8&fast=1');
        await scene(cdp, 'gremlin');
        assert.match(await textOf(cdp, '#lnCrew'), new RegExp('Gr ' + grade + ' · ' + crewName));
        assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.ln-app').getAttribute('data-crew')"), grade >= 7 ? 'studio' : 'arcade');
        assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-band')"), grade >= 7 ? 'senior' : 'intermediate');
        assert.strictEqual(await chrome.evaluate(cdp, grade >= 7 ? "!!document.getElementById('lnSrc')" : "!!document.getElementById('lnProgram')"), true,
          grade >= 7 ? 'Gr 7 debugs text code' : 'Gr 6 debugs Studio Blocks');
        const flow = await chrome.evaluate(cdp, 'ThinkaModules.launch.exercise("",' + grade + ').map(function(s){return s.id;}).join()');
        assert.strictEqual(flow, 'tower,fixit,launch');
        await checkLayout(cdp, 'gr' + grade + ' signed in');
        await shot(cdp, 'w8-gr' + grade + '-signedin.png');
        await signOut(cdp);
      }
      ok('Grade 6 gets the Arcade Crew (Studio Blocks), Grade 7 the Studio Crew (console code); Grades 1–3 keep Fix-it Depot and the Signal Tower');
    }

    if (want('sweep')) {
      await signIn(cdp, base, 'Grade 8 Studio', 'Ayanda');
      await layoutSweep(cdp, base);
      await signOut(cdp);
    }
    if (want('gr5')) {
      await signIn(cdp, base, 'Depot Mixed', 'Thabo');
      await playGrade5(cdp, base, dataDir);
      await signOut(cdp);
    }
    if (want('gr8')) {
      await signIn(cdp, base, 'Grade 8 Studio', 'Kagiso');
      await playGrade8(cdp, base, dataDir);
      await signOut(cdp);
    }
    if (want('gr2')) {
      await signIn(cdp, base, 'Depot Mixed', 'Mpho');
      await playGrade2(cdp, base, dataDir);
      await signOut(cdp);
    }
    if (want('swap')) {
      await playSwap(cdp, base, port, dataDir, classes['Depot Mixed']);
      await signOut(cdp);
    }
    if (want('report')) {
      await reportShowcase(cdp, base, port, dataDir, classes['Depot Mixed']);
    }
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
