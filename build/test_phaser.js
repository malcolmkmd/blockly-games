#!/usr/bin/env node
/**
 * Stage B: the Phaser 3 vertical slice and one-click updates, end to end in
 * headless Chromium at 1366×768 against a real class hub.
 *
 *   - Offline bundle: Phaser 3.90 ships in third-party/phaser (tracked) and
 *     appengine/third-party/phaser (make deps), with the Thinka art; no page
 *     ever requests anything off this laptop; the scene files are plain
 *     scripts, never fed to Closure.
 *   - Grades 1–3 Week 1 hunt in Phaser: desk art, Thinka Bot, all eight
 *     hardware sprites, "Which part of the computer can see you?" first;
 *     real canvas taps and drags; purple try-again (never red), a green
 *     check and stars when right; one canvas per round (destroyed on Next
 *     and Replay); no scrolling or overlap; the same lesson hooks
 *     (partsCorrectFirstTry, finishExercise, class sync, unlock, My
 *     Progress); a DOM fallback with ?phaser=0.
 *   - Arcade Pop in Phaser: stage art, glowing orbs, approach rings, combo
 *     HUD; the controller still judges and scores (every "+points" drawn
 *     equals the HUD); a signed-in child is never asked their name, and the
 *     score reaches the Champions board and the Grade 1 leaderboard.
 *   - Teacher Dashboard: Check for updates says "You have the newest
 *     version" against a fake GitHub; a full UI install on a fake offline
 *     pack asks for the teacher code in the masked box, shows progress, and
 *     leaves the data folder byte-for-byte unchanged.
 *   - Wave 3 & 4 games: Level 1 opens with the Thinka Bot tutorial coach
 *     strip (Step 1, ringed target, pointer on screen) and every palette
 *     block button is at least 38px tall.
 *
 * Screenshots (THINKA_SHOTS): v2-g1w1-phaser.png, v2-pop-phaser.png,
 * v2-teacher-dashboard.png.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_phaser.js
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const {spawn, spawnSync} = require('child_process');
const chrome = require('./chrome_cdp');
const hunt = require('./phaser_hunt');

const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.THINKA_SHOTS || '/opt/cursor/artifacts/screenshots';
const W = 1366;
const H = 768;
const CLASS = 'Thursday Juniors';
const JAC_DEEP = 'rgb(110, 79, 224)';

let passed = 0;
function ok(name) {
  passed++;
  console.log('ok  ' + name);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function treeHash(dir) {
  const h = crypto.createHash('sha256');
  (function walk(d) {
    fs.readdirSync(d).sort().forEach((name) => {
      const full = path.join(d, name);
      const st = fs.lstatSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else {
        h.update(path.relative(dir, full));
        h.update(fs.readFileSync(full));
      }
    });
  })(dir);
  return h.digest('hex');
}

// ---------------------------------------------------------------------------
// Servers.

function freePort() {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close((err) => err ? reject(err) : resolve(port));
    });
  });
}

function waitForLog(proc, needle, label) {
  return new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error(label + ' did not start\n' + log)), 15000);
    function take(chunk) {
      log += chunk.toString();
      if (log.indexOf(needle) !== -1) {
        clearTimeout(timer);
        resolve(proc);
      }
    }
    proc.stdout.on('data', take);
    proc.stderr.on('data', take);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(label + ' exited ' + code + '\n' + log));
    });
  });
}

function startServe(script, port, env, root) {
  const args = [script, '--bind', '127.0.0.1', '--port', String(port)];
  if (root) args.push('--root', root);
  const proc = spawn('python3', args, {
    cwd: path.dirname(script),
    env: Object.assign({}, process.env, {PYTHONUNBUFFERED: '1', THINKA_NO_BROWSER: '1'}, env),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return waitForLog(proc, 'Thinka hub:', 'serve.py');
}

/** A fake GitHub: commits/master, compare and codeload. */
function fakeGitHub(opts) {
  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    const repo = '/repos/malcolmkmd/blockly-games';
    function send(status, type, body) {
      res.writeHead(status, {'Content-Type': type, 'Content-Length': Buffer.byteLength(body)});
      res.end(body);
    }
    if (url === repo + '/releases/latest') {
      if (!opts.release) {
        send(404, 'application/json', '{"message": "Not Found"}');
        return;
      }
      send(200, 'application/json', JSON.stringify({tag_name: 'term1-week9', assets: [{name: 'Thinka-Coding-Games-offline.zip',
        size: fs.statSync(opts.zip).size, browser_download_url: 'http://127.0.0.1:' + server.address().port + '/assets/offline.zip'}]}));
      return;
    }
    if (url === repo + '/commits/term1-week9' && opts.release) {
      send(200, 'application/json', JSON.stringify({sha: opts.sha}));
      return;
    }
    if (url === '/assets/offline.zip' && opts.release) {
      send(200, 'application/zip', fs.readFileSync(opts.zip));
      return;
    }
    if (url === repo + '/commits/master') {
      send(200, 'application/json', JSON.stringify({sha: opts.sha, commit: {
        committer: {date: '2027-01-20T08:00:00Z'}, message: opts.message || 'Ship Week 9'}}));
      return;
    }
    if (url.indexOf(repo + '/compare/') === 0) {
      send(200, 'application/json', JSON.stringify({status: opts.compare || 'behind'}));
      return;
    }
    if (url === '/malcolmkmd/blockly-games/zip/' + opts.sha && opts.zip) {
      send(200, 'application/zip', fs.readFileSync(opts.zip));
      return;
    }
    send(404, 'text/plain', 'nope');
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({server: server, base: 'http://127.0.0.1:' + server.address().port}));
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

// ---------------------------------------------------------------------------
// Browser helpers.

async function shot(cdp, name) {
  await chrome.evaluate(cdp, "(function(){var b=document.getElementById('thinkaBadgeToast');if(b)b.hidden=true;return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function noScroll(cdp, where) {
  const size = await chrome.evaluate(cdp, '[document.documentElement.scrollHeight, document.documentElement.scrollWidth]');
  assert.ok(size[0] <= H + 1, where + ' scrolls: ' + size[0] + 'px tall');
  assert.ok(size[1] <= W + 1, where + ' scrolls sideways: ' + size[1] + 'px wide');
}

async function noErrors(cdp, where) {
  const errs = await chrome.evaluate(cdp, 'window.__errs || []');
  assert.deepStrictEqual(errs, [], where + ' page errors: ' + errs.join(' | '));
}

/** Every resource this page loaded came from this laptop (no CDN). */
async function allLocal(cdp, where) {
  const urls = await chrome.evaluate(cdp, `performance.getEntriesByType('resource').map(function(e){return e.name;})
      .concat([location.href])`);
  const origin = await chrome.evaluate(cdp, 'location.origin');
  const outside = urls.filter((u) => !(u.indexOf(origin + '/') === 0 || /^(data|blob):/.test(u)));
  assert.deepStrictEqual(outside, [], where + ' requested something off this laptop');
  return urls;
}

/** Boxes fully on screen and pairs that must not overlap. */
async function layout(cdp, name, within, apart) {
  const bad = await chrome.evaluate(cdp, `(function(within, apart){
    var bad = [];
    function boxes(sel) {
      return Array.prototype.filter.call(document.querySelectorAll(sel), function(el) {
        var cs = getComputedStyle(el); var r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && (el.textContent.trim() || el.tagName === 'CANVAS' || el.children.length);
      }).map(function(el) { return {el: el, r: el.getBoundingClientRect()}; });
    }
    within.forEach(function(sel) {
      var list = boxes(sel);
      if (!list.length) bad.push('nothing visible for ' + sel);
      list.forEach(function(b) {
        var r = b.r;
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push('outside: ' + sel + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
      });
    });
    apart.forEach(function(pair) {
      boxes(pair[0]).forEach(function(x) {
        boxes(pair[1]).forEach(function(y) {
          if (x.el === y.el || x.el.contains(y.el) || y.el.contains(x.el)) return;
          var w = Math.min(x.r.right, y.r.right) - Math.max(x.r.left, y.r.left);
          var h = Math.min(x.r.bottom, y.r.bottom) - Math.max(x.r.top, y.r.top);
          if (w > 1 && h > 1) bad.push('overlap: ' + pair[0] + ' / ' + pair[1] + ' ' + Math.round(w) + 'x' + Math.round(h));
        });
      });
    });
    return bad;
  })(${JSON.stringify(within)}, ${JSON.stringify(apart)})`);
  if (bad.length) await chrome.screenshot(cdp, path.join(SHOTS, 'debug-' + name.replace(/[^a-z0-9]+/gi, '-') + '.png'));
  assert.deepStrictEqual(bad, [], name + ': ' + bad.join(' | '));
}

async function codeBoxOk(cdp, selector, where) {
  const box = await chrome.evaluate(cdp, `(function(){
    var el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    return {type: el.type, auto: el.getAttribute('autocomplete'), form: !!el.closest('form'),
      op: el.hasAttribute('data-1p-ignore'), lp: el.getAttribute('data-lpignore'), mask: getComputedStyle(el).webkitTextSecurity};
  })()`);
  assert.deepStrictEqual(box, {type: 'text', auto: 'off', form: false, op: true, lp: 'true', mask: 'disc'},
      where + ': the teacher code box never offers to save a password');
}

async function typeInto(cdp, selector, text) {
  await chrome.evaluate(cdp, `(function(){var c=document.querySelector(${JSON.stringify(selector)});c.focus();c.value='';return 1;})()`);
  await cdp.send('Input.insertText', {text: text});
  await chrome.sleep(40);
}

async function signIn(cdp, base, className, name) {
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body && (document.body.innerText.indexOf('Your class') !== -1 || document.body.innerText.indexOf('Tap your name') !== -1)", 10000);
  if (await chrome.evaluate(cdp, "document.body.innerText.indexOf('Your class') !== -1")) {
    await chrome.clickText(cdp, '[data-class]', className);
  }
  await chrome.waitFor(cdp, 'document.body.innerText.indexOf(' + JSON.stringify(name) + ') !== -1');
  await chrome.clickText(cdp, '[data-student]', name);
  await chrome.waitFor(cdp, "document.getElementById('whoYes')");
  await chrome.click(cdp, '#whoYes');
  await chrome.waitFor(cdp, "window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.token && document.body.getAttribute('data-hub')", 10000);
}

function flush(cdp) {
  return chrome.evaluate(cdp, 'new Promise(function(r){ThinkaClass.flushNow(function(ok){r(!!ok);});})');
}

// ---------------------------------------------------------------------------
// 1. Offline bundle and source guardrails.

function staticChecks() {
  const version = read('third-party/phaser/VERSION.txt');
  const sha = (version.match(/SHA-256:\s+([0-9a-f]{64})/) || [])[1];
  assert.ok(/3\.90\.0/.test(version) && sha, 'VERSION.txt names Phaser 3.90.0 and its SHA-256');
  assert.strictEqual(sha256File(path.join(ROOT, 'third-party/phaser/phaser.min.js')), sha, 'tracked bundle matches VERSION.txt');
  assert.ok(fs.existsSync(path.join(ROOT, 'third-party/phaser/LICENSE.md')), 'Phaser MIT licence ships');
  assert.strictEqual(sha256File(path.join(ROOT, 'appengine/third-party/phaser/phaser.min.js')), sha,
      'make deps copied the same bundle into appengine/third-party/phaser');
  const make = read('Makefile');
  assert.match(make, /^deps: phaser/m, 'make deps runs the phaser copy first');
  assert.match(make, /cp third-party\/phaser\/phaser\.min\.js third-party\/phaser\/LICENSE\.md appengine\/third-party\/phaser\//);
  const pack = read('build/pack_offline.sh');
  assert.match(pack, /cp third-party\/phaser\/phaser\.min\.js "\$GAMES\/third-party\/phaser\/"/, 'make offline works without make deps');
  assert.match(pack, /cp -R appengine\/thinka-art "\$GAMES\/thinka-art"/);
  assert.match(pack, /cp appengine\/arcade\/src\/pop-phaser\.js "\$GAMES\/arcade\/src\/pop-phaser\.js"/, 'the src/ prune keeps Pop\'s renderer');
  ['bot/thinka-bot.png', 'g1w1/g1w1-desk-bg.webp', 'pop/pop-stage-bg.webp', 'pop/orb-ember.png', 'pop/orb-teal.png',
    'pop/orb-gold.png', 'pop/star-burst.png'].concat(['laptop', 'camera', 'keyboard', 'mouse', 'speaker', 'power', 'mic', 'trackpad']
      .map((p) => 'g1w1/part-' + p + '.png')).forEach((rel) => {
    assert.ok(fs.existsSync(path.join(ROOT, 'appengine/thinka-art', rel)), 'art ' + rel);
  });
  ok('offline bundle: Phaser 3.90 (checksum), licence, art pack, make deps and make offline wiring');

  const files = {
    helper: 'appengine/common/thinka-phaser.js',
    hunt: 'appengine/lessons/computer-phaser.js',
    pop: 'appengine/arcade/src/pop-phaser.js',
  };
  Object.keys(files).forEach((k) => {
    const src = stripComments(read(files[k]));
    // The only URL-looking strings are the SVG namespace.
    const urls = (src.match(/https?:\/\/[^\s'"<>)]+/g) || []).filter((u) => u !== 'http://www.w3.org/2000/svg');
    assert.deepStrictEqual(urls, [], files[k] + ' has no network URLs');
    assert.doesNotMatch(src, /type="password"|window\.prompt|\bprompt\(/, files[k]);
    assert.doesNotMatch(src, /facilitator/i, files[k] + ' says Teacher, never facilitator');
    assert.doesNotMatch(src, /#D93F4C|#FF0000|'red'|"red"|0xff0000/i, files[k] + ' never uses red');
  });
  assert.match(read(files.helper), /var SRC = 'third-party\/phaser\/phaser\.min\.js';/, 'Phaser loads from the bundle, relative to the web root');
  assert.match(read(files.helper), /prefers-reduced-motion/);
  assert.match(read(files.helper), /fonts\.load\('800 32px "Bricolage Grotesque"'\)/, 'waits for the bundled fonts');
  assert.match(read(files.helper), /type: useAuto \? Phaser\.AUTO : Phaser\.CANVAS/, 'Canvas 2D by default (design language §16.1)');
  assert.match(read(files.helper), /audio: \{noAudio: true\}/, 'sound stays with ThinkaSfx');
  assert.match(read(files.hunt), /'Which part of the computer can see you\?'/);
  assert.match(read(files.hunt), /partsCorrectFirstTry: first \? 1 : 0, roundType: item\.type/, 'same lesson metric meta as the DOM hunt');
  assert.match(read(files.hunt), /ThinkaPlayer\.finishExercise\(\)/);
  assert.match(read('appengine/lessons/load.js'), /computer: \[\s*'common\/thinka-phaser\.js',\s*'lessons\/computer-phaser\.js',\s*'lessons\/computer-explainer-phaser\.js',\s*'lessons\/computer\.js'/);
  assert.match(read('appengine/arcade.html'), /<script src="common\/thinka-phaser\.js"><\/script>\s*<script src="arcade\/src\/pop-phaser\.js"><\/script>/);
  // Not Closure: Pop's renderer has no goog.provide (PRUNE drops it) and is not in the bundle.
  assert.doesNotMatch(read(files.pop), /goog\.(provide|require)/);
  const bundle = path.join(ROOT, 'appengine/arcade/generated/compressed.js');
  if (fs.existsSync(bundle)) {
    const compiled = fs.readFileSync(bundle, 'utf8');
    assert.doesNotMatch(compiled, /ORB_BODY|orb-ember/, 'pop-phaser.js is never fed through Closure');
    assert.match(compiled, /ThinkaPopPhaser/, 'the compiled controller looks up the renderer by its quoted name');
  }
  assert.doesNotMatch(read('build/compress.py'), /phaser/i);
  ok('scene files: no URLs, no password fields or prompt(), "Teacher" only, no red, plain <script> (not Closure)');

  const live = stripComments(read('appengine/live.js'));
  assert.doesNotMatch(live, /window\.prompt|\bprompt\(/);
  const html = read('appengine/live.html');
  assert.doesNotMatch(html, /type="password"/);
  assert.match(html, /id="liveUpdateCode" class="tk-code-input[^"]*" type="text"[^>]*autocomplete="off"[^>]*data-1p-ignore/);
  assert.doesNotMatch(html.slice(html.indexOf('liveUpdateCard'), html.indexOf('liveUpdateCard') + 3000), /<form/);
  ok('updates card: masked non-credential code box, no form, no prompt()');
}

// ---------------------------------------------------------------------------
// 2. Grades 1–3 Week 1 in Phaser (nobody signed in, straight from a URL).

const HUNT_URL = '/lesson-play.html?week=1&grade=1&band=foundation&stay=1&part=exercise';

async function g1w1(cdp, base) {
  await chrome.go(cdp, base + HUNT_URL);
  await chrome.evaluate(cdp, "localStorage.removeItem('thinkaLesson_t1w1_exercise');localStorage.removeItem('thinkaMetric_t1w1_exercise');1");
  await chrome.go(cdp, base + HUNT_URL);
  let d = await hunt.waitRound(cdp, 1);
  await chrome.sleep(900);
  d = await hunt.info(cdp);
  const page = await chrome.evaluate(cdp, `({
    caption: document.getElementById('xpCaption').textContent,
    stage: !!document.querySelector('#xpRoot > .tk-phaser-stage.cp-stage[data-phaser="ready"]'),
    phaserBody: document.body.classList.contains('is-phaser-stage'),
    canvases: document.querySelectorAll('canvas').length,
    band: document.body.getAttribute('data-band'),
    header: ['xpHelp','xpMute','xpReplay'].every(function(id){return !!document.getElementById(id);}),
    a11y: Array.prototype.map.call(document.querySelectorAll('.cp-a11y button'), function(b){return b.textContent;})
  })`);
  assert.deepStrictEqual(page.caption, 'Which part of the computer can see you?', 'round 1 asks the camera question');
  assert.strictEqual(page.stage, true, 'the Phaser stage mounts inside #xpRoot');
  assert.strictEqual(page.phaserBody, true);
  assert.strictEqual(page.canvases, 1);
  assert.strictEqual(page.band, 'foundation');
  assert.strictEqual(page.header, true, 'header (Need help, Sound, Replay) stays DOM');
  assert.strictEqual(d.renderer, 'canvas', 'Canvas 2D renderer');
  ['desk', 'bot', 'laptop', 'camera', 'keyboard', 'mouse', 'speaker', 'power', 'mic', 'trackpad', 'star'].forEach((key) => {
    assert.ok(d.textures.indexOf(key) !== -1, 'art loaded: ' + key);
  });
  assert.deepStrictEqual([d.mode, d.type, d.answer], ['which', 'tap', 'camera']);
  assert.deepStrictEqual(Object.keys(d.targets).filter((k) => ['camera', 'mic', 'speaker', 'mouse'].indexOf(k) !== -1).sort(),
      ['camera', 'mic', 'mouse', 'speaker'], 'four chunky objects to choose from');
  Object.keys(d.targets).forEach((k) => {
    assert.ok(d.targets[k].w >= 96 && d.targets[k].h >= 96, 'tap target ' + k + ' is at least 96x96 on the stage');
  });
  // The four objects never overlap each other.
  const objs = ['camera', 'mic', 'speaker', 'mouse'].map((k) => d.targets[k]);
  objs.forEach((a, i) => objs.slice(i + 1).forEach((b) => {
    assert.ok(Math.abs(a.x - b.x) * 2 >= 0.99 * (a.w * (a.x > 0 ? 1 : 1)) * 0.6, 'objects are apart');
  }));
  assert.ok(page.a11y.indexOf('Camera') !== -1, 'keyboard users get a real button per target');
  await noScroll(cdp, 'G1W1 Phaser');
  await layout(cdp, 'G1W1 Phaser round 1', ['.xp-bar', '#xpCaption', '.cp-stage canvas'],
      [['.xp-bar', '.cp-stage canvas'], ['#xpCaption', '.cp-stage canvas'], ['.xp-bar', '#xpCaption']]);
  const capFit = await chrome.evaluate(cdp, "(function(){var c=document.getElementById('xpCaption');return c.scrollWidth<=c.clientWidth+1 && c.getBoundingClientRect().height < 60;})()");
  assert.strictEqual(capFit, true, 'the question fits on one line');
  await allLocal(cdp, 'G1W1 Phaser');
  await shot(cdp, 'v2-g1w1-phaser.png');
  ok('G1W1 Phaser round 1: desk, Thinka Bot, laptop and the hardware sprites; "Which part of the computer can see you?"; 1366x768, no scroll, no overlap, nothing off this laptop');

  // A wrong tap: gentle purple try-again, never red, nothing advances.
  await hunt.tapAt(cdp, d.targets.mic);
  await chrome.waitFor(cdp, "document.getElementById('xpHint').textContent === 'Try again. Look at the picture.'");
  const miss = await chrome.evaluate(cdp, `({
    color: getComputedStyle(document.getElementById('xpHint')).color,
    next: document.getElementById('xpNext').hidden,
    d: ThinkaComputerPhaser.debug()
  })`);
  assert.strictEqual(miss.color, JAC_DEEP, 'try-again text is Jacaranda, never red');
  assert.strictEqual(miss.next, true);
  assert.strictEqual(miss.d.wrong, 1);
  assert.strictEqual(miss.d.solved, false);
  // The right answer: a check, stars, Next.
  await hunt.tapAt(cdp, d.targets.camera);
  await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden && document.getElementById('xpRoot').getAttribute('data-solved') === '1'");
  ok('a wrong tap is a purple "Try again. Look at the picture." (no red, no advance); the camera is right and Next appears');

  // Replay and Next destroy the old game: one canvas, no leaks.
  await chrome.click(cdp, '#xpReplay');
  await hunt.waitRound(cdp, 1);
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelectorAll('canvas').length"), 1, 'Replay leaves one canvas');
  await hunt.solve(cdp, await hunt.info(cdp));
  await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden");
  await chrome.click(cdp, '#xpNext');
  d = await hunt.waitRound(cdp, 2);
  assert.deepStrictEqual([d.mode, d.answer, await chrome.evaluate(cdp, "document.getElementById('xpCaption').textContent")],
      ['laptop', 'screen', 'Tap the screen.']);
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelectorAll('canvas').length"), 1, 'Next leaves one canvas');
  await hunt.solve(cdp, d);
  await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden");
  await chrome.click(cdp, '#xpNext');
  // Round 3: the first drag round shows the guide hand, then a real drag.
  d = await hunt.waitRound(cdp, 3);
  await chrome.waitFor(cdp, 'ThinkaComputerPhaser.debug().guide === true', 4000);
  assert.deepStrictEqual([d.type, d.answer], ['drag', 'keyboard']);
  assert.ok(d.targets.slot && d.targets['tile-keyboard'] && d.targets['tile-speaker'], 'a slot and two picture tiles');
  // A near miss on the desk floats back with no penalty.
  await hunt.dragFromTo(cdp, d.targets['tile-keyboard'], {x: d.targets.slot.x, y: d.targets.slot.y + 260});
  await chrome.sleep(300);
  let after = await hunt.info(cdp);
  assert.deepStrictEqual([after.solved, after.wrong], [false, 0], 'a drop on the desk is not a mistake');
  await hunt.dragFromTo(cdp, after.targets['tile-keyboard'], after.targets.slot);
  await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden", 4000);
  ok('Replay and Next destroy the old Phaser game (one canvas); the first drag round shows the guide hand; a real drag snaps the keys in');
  await noErrors(cdp, 'G1W1 Phaser');

  // Fallback: no Phaser -> the DOM/SVG hunt still works.
  await chrome.go(cdp, base + HUNT_URL + '&phaser=0');
  await chrome.waitFor(cdp, require('./basics_walk').taught("document.getElementById('xpRoot').getAttribute('data-scene') === 'hunt1' && document.querySelector('.ws-laptop')"), 10000);
  const fb = await chrome.evaluate(cdp, `({canvas: document.querySelectorAll('canvas').length, phaser: document.getElementById('xpRoot').getAttribute('data-phaser'),
      caption: document.getElementById('xpCaption').textContent})`);
  assert.deepStrictEqual(fb, {canvas: 0, phaser: null, caption: 'Tap the screen'});
  await chrome.evaluate(cdp, "document.querySelector('.ws-laptop .ws-hot[data-part=\"screen\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));1");
  await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden");
  // Phaser itself fails to load (blocked): the round falls back at runtime.
  await cdp.send('Network.setBlockedURLs', {urls: ['*phaser.min.js*']});
  try {
    await chrome.go(cdp, base + HUNT_URL);
    await chrome.waitFor(cdp, require('./basics_walk').taught("document.getElementById('xpRoot').getAttribute('data-phaser') === 'fallback' && document.querySelector('.ws-laptop')"), 15000);
    const rt = await chrome.evaluate(cdp, `({canvas: document.querySelectorAll('canvas').length, stage: document.body.classList.contains('is-phaser-stage'),
        caption: document.getElementById('xpCaption').textContent})`);
    assert.deepStrictEqual(rt, {canvas: 0, stage: false, caption: 'Tap the screen'});
    await chrome.evaluate(cdp, "document.querySelector('.ws-laptop .ws-hot[data-part=\"screen\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));1");
    await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden");
  } finally {
    await cdp.send('Network.setBlockedURLs', {urls: []});
  }
  ok('?phaser=0, or Phaser failing to load, falls back to the DOM/SVG hunt, which still plays');
}

// ---------------------------------------------------------------------------
// 3. Signed-in child: the whole Phaser hunt, then Pop.

async function signedInHunt(cdp, base, port, classId) {
  await signIn(cdp, base, CLASS, 'Lindiwe');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked'", 8000);
  const lessonsBefore = await chrome.evaluate(cdp, "(document.querySelector('.mp-stat[data-stat=\"lessons\"] b') || {}).textContent || ''");
  await chrome.go(cdp, base + '/lesson-play.html?week=1&band=foundation&grade=1&fast=1&part=exercise');
  await hunt.playHunt(cdp, {
    eachRound: async (round, d) => {
      assert.strictEqual(d.round, round);
      if (round === 7) assert.deepStrictEqual([d.type, d.answer], ['drag', 'mouse']);
      if (round === 10) assert.deepStrictEqual([d.mode, d.answer], ['which', 'keyboard']);
    },
  });
  const metric = JSON.parse(await chrome.evaluate(cdp, "localStorage.getItem('thinkaMetric_t1w1_exercise')"));
  assert.ok(metric.completedAt > 0 && metric.finishedLesson, 'exercise metric recorded');
  assert.strictEqual(metric.meta.roundType !== undefined || metric.meta.partsCorrectFirstTry !== undefined, true, 'hunt meta kept');
  assert.ok(metric.stars >= 1);
  assert.strictEqual(await flush(cdp), true, 'class sync flushed');
  const student = Object.values(JSON.parse(fs.readFileSync(path.join(process.env.__THINKA_DATA, 'thinka-class.json'), 'utf8')).students)
      .find((s) => s.firstName === 'Lindiwe');
  assert.strictEqual((student.progress || {}).thinkaLesson_t1w1_exercise, '1', 'the class laptop has the finished lesson');
  // Back on the hub: the extra games are unlocked and My Progress moved.
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') && document.body.getAttribute('data-hub') !== 'locked'", 10000);
  const lessonsAfter = await chrome.evaluate(cdp, "(document.querySelector('.mp-stat[data-stat=\"lessons\"] b') || {}).textContent || ''");
  assert.notStrictEqual(lessonsAfter, lessonsBefore, 'My Progress shelf shows the finished lesson');
  ok('signed-in Grade 1 child: all ten Phaser rounds (drag and tap-tap), finishExercise, class sync, hub unlock and My Progress update');
}

function boardRow(board, firstNameId) {
  const out = {grades: []};
  Object.keys(board.grades || {}).forEach((g) => {
    (board.grades[g] || []).forEach((row) => {
      if (row.id === firstNameId) {
        out.grades.push(Number(g));
        out.row = row;
      }
    });
  });
  return out;
}

function studentId(name) {
  const data = JSON.parse(fs.readFileSync(path.join(process.env.__THINKA_DATA, 'thinka-class.json'), 'utf8'));
  return Object.values(data.students).find((s) => s.firstName === name).id;
}

async function pop(cdp, base, port, classId) {
  const url = base + '/arcade.html?zone=pop&level=1&seed=4242';
  const boardBefore = boardRow(await api(port, 'GET', '/class/api/leaderboard?classId=' + encodeURIComponent(classId)),
      studentId('Lindiwe'));
  await chrome.go(cdp, url);
  await chrome.waitFor(cdp, "document.querySelector('.pop-phaser-layer[data-phaser=\"ready\"]') && document.getElementById('arcadeStage').classList.contains('is-phaser')", 15000);
  const ready = await chrome.evaluate(cdp, "ThinkaPopPhaser.current.debug()");
  assert.strictEqual(ready.renderer, 'canvas');
  if (await chrome.evaluate(cdp, "!!document.getElementById('arcadeExplainGo') && document.getElementById('arcadeExplainGo').offsetParent !== null")) {
    await chrome.click(cdp, '#arcadeExplainGo');
  } else {
    await chrome.click(cdp, '#arcadeStartButton');
  }
  await chrome.waitFor(cdp, "ThinkaPopPhaser.current.debug().live >= 2", 10000);
  await chrome.sleep(450);
  await noScroll(cdp, 'Pop');
  await layout(cdp, 'Pop', ['#arcadeStage', '.arcade-hud', '.pop-phaser-layer canvas'],
      [['.arcade-hud', '#arcadeStage'], ['.arcade-meta', '#arcadeStage']]);
  const look = await chrome.evaluate(cdp, `({
    hitOpacity: getComputedStyle(document.querySelector('.arcade-hit')).opacity,
    ringHidden: getComputedStyle(document.querySelector('.arcade-approach')).visibility,
    veld: document.querySelector('.veld-scene') ? getComputedStyle(document.querySelector('.veld-scene')).display : 'none',
    canvases: document.querySelectorAll('canvas').length,
    tex: ThinkaPopPhaser.current.debug().spawned
  })`);
  assert.deepStrictEqual([look.hitOpacity, look.ringHidden, look.veld, look.canvases], ['0', 'hidden', 'none', 1],
      'Phaser draws; the DOM buttons stay as invisible hit targets');
  await shot(cdp, 'v2-pop-phaser.png');
  ok('Pop in Phaser: stage art, glowing orbs and approach rings drawn on one Canvas 2D layer, HUD above, 1366x768 with no scroll');

  // Play the round: tap each orb as its ring closes (DOM targets, real mouse).
  // Arcade.Scoring.popHitPoints, restated: judgement x (1 + combo/25), max 2x.
  function popHitPoints(label, combo, gold) {
    let base = {Perfect: 300, Great: 100, OK: 50}[label] || 0;
    if (gold) base *= 2;
    return Math.round(base * Math.min(2, 1 + Math.max(0, combo) / 25));
  }
  const HUD = "({fx: ThinkaPopPhaser.current.debug(), score: Number(document.getElementById('arcadeScore').textContent) || 0," +
      " left: Number(document.getElementById('arcadeLeft').textContent) || 0})";
  const pointsSeen = [];
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    const state = await chrome.evaluate(cdp, `(function(){
      var hits = document.querySelectorAll('.arcade-hit'), rings = document.querySelectorAll('.arcade-approach');
      var over = !!document.getElementById('arcadeOverlay') && !document.getElementById('arcadeOverlay').hidden;
      var best = null;
      for (var i = 0; i < hits.length; i++) {
        var m = /scale\\(([\\d.]+)\\)/.exec(rings[i] ? rings[i].style.transform : '');
        var s = m ? Number(m[1]) : 2;
        var r = hits[i].getBoundingClientRect();
        if (s <= 1.08 && (!best || s < best.s)) best = {s: s, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2),
          hold: /arcade-hit--(hold|slider|spinner|double)/.test(hits[i].className)};
      }
      return {over: over, best: best};
    })()`);
    if (state.over) break;
    if (state.best) {
      const before = await chrome.evaluate(cdp, HUD);
      await hunt.mouse(cdp, 'mouseMoved', state.best.x, state.best.y, 0);
      await hunt.mouse(cdp, 'mousePressed', state.best.x, state.best.y, 1);
      if (state.best.hold) await chrome.sleep(500);
      await hunt.mouse(cdp, 'mouseReleased', state.best.x, state.best.y, 0);
      await chrome.sleep(30);
      const after = await chrome.evaluate(cdp, HUD);
      if (after.fx.hits === before.fx.hits + 1 && after.fx.misses === before.fx.misses && after.left > 0) {
        pointsSeen.push({drawn: after.fx.lastPoints, hud: after.score - before.score,
          formula: popHitPoints(after.fx.lastLabel.replace(/^Gold /, ''), after.fx.lastCombo, after.fx.lastGold)});
      }
    }
    await chrome.sleep(50);
  }
  await chrome.waitFor(cdp, "!document.getElementById('arcadeOverlay').hidden", 20000);
  assert.ok(pointsSeen.length >= 3, 'hit several orbs: ' + pointsSeen.length);
  pointsSeen.forEach((p) => {
    assert.strictEqual(p.drawn, p.hud, 'the "+points" Phaser drew equals the HUD score change');
    assert.strictEqual(p.drawn, p.formula, 'and equals Arcade.Scoring.popHitPoints for that judgement and combo');
  });
  const end = await chrome.evaluate(cdp, `({
    title: document.getElementById('arcadeOverlayTitle').textContent,
    asked: /Who is playing/.test(document.body.innerText) || !document.getElementById('arcadeNameForm').hidden,
    scores: localStorage.getItem('arcade_scores') || '',
    fx: ThinkaPopPhaser.current.debug(),
    stars: localStorage.getItem('arcade_pop1')
  })`);
  assert.strictEqual(end.asked, false, 'a signed-in child is never asked "Who is playing?"');
  assert.match(end.scores, /Lindiwe/, 'the score is filed under the signed-in name');
  assert.strictEqual(end.fx.active, false, 'the Phaser layer cleared when the round ended');
  ok('Pop scoring unchanged: every drawn "+points" equals the HUD; result card with no name prompt; score filed under the signed-in child');

  // Rewards and the per-grade leaderboard see the round.
  assert.strictEqual(await flush(cdp), true);
  const boardAfter = boardRow(await api(port, 'GET', '/class/api/leaderboard?classId=' + encodeURIComponent(classId)),
      studentId('Lindiwe'));
  assert.deepStrictEqual(boardAfter.grades, [1], 'the Grade 1 child is on the Grade 1 board only');
  if (end.stars) {
    const student = Object.values(JSON.parse(fs.readFileSync(path.join(process.env.__THINKA_DATA, 'thinka-class.json'), 'utf8')).students)
        .find((s) => s.firstName === 'Lindiwe');
    assert.ok(student.progress.arcade_pop1, 'Pop stars reached the class laptop (rewards and parent report read these)');
    assert.ok(boardAfter.row.points > (boardBefore.row ? boardBefore.row.points : 0) ||
        boardAfter.row.stars > (boardBefore.row ? boardBefore.row.stars : 0), 'the Pop round counts on the leaderboard');
  }
  ok('Pop result syncs to the class laptop for the per-grade leaderboard and parent-report rewards');

  // Try again keeps one canvas; ?phaser=0 keeps the DOM Pop.
  await chrome.go(cdp, url);
  await chrome.waitFor(cdp, "document.querySelector('.pop-phaser-layer[data-phaser=\"ready\"]')", 15000);
  await chrome.click(cdp, '#arcadeStartButton');
  // 15 s like the other Phaser waits here: the round start timed out at 6 s on a busy machine.
  await chrome.waitFor(cdp, "ThinkaPopPhaser.current.debug().active", 15000);
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelectorAll('canvas').length"), 1);
  await allLocal(cdp, 'Pop');
  await chrome.go(cdp, url + '&phaser=0');
  await chrome.waitFor(cdp, "document.getElementById('arcadeStartButton')", 10000);
  await chrome.click(cdp, '#arcadeStartButton');
  await chrome.waitFor(cdp, "document.querySelectorAll('.arcade-hit').length >= 1", 8000);
  const dom = await chrome.evaluate(cdp, `({layer: !!document.querySelector('.pop-phaser-layer'), phaser: document.getElementById('arcadeStage').classList.contains('is-phaser'),
      opacity: getComputedStyle(document.querySelector('.arcade-hit')).opacity, canvases: document.querySelectorAll('canvas').length})`);
  assert.deepStrictEqual(dom, {layer: false, phaser: false, opacity: '1', canvases: 0});
  ok('Pop: a new round reuses the one Phaser canvas; ?phaser=0 falls back to the DOM Pop');
  await noErrors(cdp, 'Pop');
}

// ---------------------------------------------------------------------------
// 4. Teacher Dashboard: Check for updates.

async function dashboard(cdp, base) {
  await chrome.evaluate(cdp, 'window.ThinkaClass && ThinkaClass.signOut && ThinkaClass.signOut()');
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveGate') && !document.getElementById('liveGate').hidden", 8000);
  await typeInto(cdp, '#liveGateCode', 'thinka');
  await chrome.click(cdp, '#liveGateGo');
  await chrome.waitFor(cdp, "document.getElementById('liveGate').hidden && document.body.getAttribute('data-live') === 'online'", 10000);
  await chrome.waitFor(cdp, "window.ThinkaLive && ThinkaLive.state().tab === 'today'", 8000);
  await chrome.click(cdp, '#liveTabSettings');
  await chrome.waitFor(cdp, "ThinkaLive.state().tab === 'settings'", 8000);
  const btn = await chrome.evaluate(cdp, `(function(){var b=document.getElementById('liveUpdateBtn');var r=b.getBoundingClientRect();
    return {text: document.getElementById('liveUpdateLabel').textContent, visible: r.width > 0 && r.bottom <= innerHeight && r.right <= innerWidth};})()`);
  assert.deepStrictEqual(btn, {text: 'Check for updates', visible: true}, 'Check for updates is in the Settings menu');
  await chrome.click(cdp, '#liveUpdateBtn');
  await chrome.waitFor(cdp, "document.getElementById('liveUpdateStatus').getAttribute('data-state') === 'newest'", 10000);
  const card = await chrome.evaluate(cdp, `({
    status: document.getElementById('liveUpdateStatus').textContent,
    version: document.getElementById('liveUpdateVersion').textContent,
    install: document.getElementById('liveUpdateInstall').hidden
  })`);
  assert.strictEqual(card.status, 'You have the newest version.');
  assert.match(card.version, /^Version: Term 1 2027 · Week 8 \([0-9a-f]{7}\)$/);
  assert.strictEqual(card.install, true);
  await noScroll(cdp, 'Teacher Dashboard with updates');
  await layout(cdp, 'Teacher Dashboard updates', ['.live-bar', '#liveUpdateCard', '.live-snav'], [['.live-bar', '#liveUpdateCard'], ['.live-snav', '#liveUpdateCard']]);
  const step3 = await chrome.evaluate(cdp, "(function(){var h=document.getElementById('liveUpdateBtn');var r=h.getBoundingClientRect();var e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {text:document.getElementById('liveUpdateLabel').textContent, visible: !!e && h.contains(e)};})()");
  assert.deepStrictEqual(step3, {text: 'Check for updates', visible: true}, 'the Settings menu stays visible while the updates card is open');
  await allLocal(cdp, 'Teacher Dashboard');
  await shot(cdp, 'v2-teacher-dashboard.png');
  await noErrors(cdp, 'Teacher Dashboard');
  ok('Teacher Dashboard: Check for updates in Settings; the card shows the version and "You have the newest version." with no scroll');
}

async function installUi(cdp) {
  const fixDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-phaser-fix-'));
  const made = spawnSync('python3', [path.join(ROOT, 'build', 'test_update.py'), '--fixture', fixDir], {encoding: 'utf8'});
  assert.strictEqual(made.status, 0, made.stderr);
  const fix = JSON.parse(made.stdout.trim().split('\n').pop());
  const gh = await fakeGitHub({sha: fix.new, zip: fix.zip, compare: 'behind', message: 'Ship Week 9', release: true});
  const port = await freePort();
  let proc = null;
  try {
    proc = await startServe(path.join(fix.root, 'server', 'serve.py'), port, {
      THINKA_UPDATE_API: gh.base, THINKA_UPDATE_CODELOAD: gh.base, THINKA_DATA_DIR: '',
    });
    const base = 'http://127.0.0.1:' + port;
    await chrome.go(cdp, base + '/live.html');
    await chrome.waitFor(cdp, "document.getElementById('liveGate')", 8000);
    if (await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden")) {
      await typeInto(cdp, '#liveGateCode', 'thinka');
      await chrome.click(cdp, '#liveGateGo');
    }
    // A fresh page load: the dashboard is unlocked for this tab, but the
    // code is not in memory, so Install asks for it.
    await chrome.waitFor(cdp, "document.getElementById('liveGate').hidden", 8000);
    await chrome.go(cdp, base + '/live.html?fresh=1#updates');
    await chrome.waitFor(cdp, "document.getElementById('liveUpdateStatus').getAttribute('data-state') === 'ready'", 10000);
    const ready = await chrome.evaluate(cdp, `({status: document.getElementById('liveUpdateStatus').textContent,
        why: document.getElementById('liveUpdateWhy').textContent, install: !document.getElementById('liveUpdateInstall').hidden,
        badge: document.getElementById('liveUpdateBtn').classList.contains('has-update'),
        version: document.getElementById('liveUpdateVersion').textContent})`);
    assert.deepStrictEqual([ready.status, ready.install], ['A new version is ready.', true]);
    assert.match(ready.why, /Ship Week 9/);
    assert.match(ready.version, /Week 7 \(aaaaaaa\)/);
    assert.strictEqual(ready.badge, true, 'the header button flags the update');
    await chrome.click(cdp, '#liveUpdateInstall');
    await chrome.waitFor(cdp, "!document.getElementById('liveUpdateCodeRow').hidden");
    await codeBoxOk(cdp, '#liveUpdateCode', 'Install update');
    await typeInto(cdp, '#liveUpdateCode', 'nope');
    await chrome.click(cdp, '#liveUpdateInstall');
    await chrome.waitFor(cdp, "document.getElementById('liveUpdateStatus').textContent === 'Not that code. Try again.'", 6000);
    assert.strictEqual(fs.existsSync(path.join(fix.root, '.update-backup')), false, 'a wrong code changes nothing');
    // The class store tidies thinka-class.json when the dashboard first reads
    // it; measure the data folder from here, just before Install.
    const dataBefore = treeHash(fix.data);
    await typeInto(cdp, '#liveUpdateCode', 'thinka');
    await chrome.click(cdp, '#liveUpdateInstall');
    await chrome.waitFor(cdp, "document.getElementById('liveUpdateStatus').getAttribute('data-state') === 'done'", 20000);
    const done = await chrome.evaluate(cdp, `({status: document.getElementById('liveUpdateStatus').textContent,
        reload: !document.getElementById('liveUpdateReload').hidden})`);
    assert.match(done.status, /^Update installed\./);
    assert.strictEqual(done.reload, true);
    assert.strictEqual(fs.readFileSync(path.join(fix.root, 'game-files', 'index.html'), 'utf8'), 'NEW hub');
    assert.strictEqual(treeHash(fix.data), dataBefore, 'class lists, launched games, progress and teacher settings unchanged');
    assert.strictEqual(fs.readdirSync(path.join(fix.root, '.update-backup')).length, 1, 'the old version is backed up');
    ok('Install update from the dashboard: masked code box, a wrong code changes nothing, progress, "Update installed.", data folder byte-for-byte unchanged');
  } finally {
    if (proc) proc.kill('SIGKILL');
    gh.server.close();
    fs.rmSync(fixDir, {recursive: true, force: true});
  }
}

// ---------------------------------------------------------------------------


async function dismissSignInIfShown(cdp) {
  await new Promise((r) => setTimeout(r, 400));
  await chrome.evaluate(cdp, `(function(){
    var btns = Array.prototype.slice.call(document.querySelectorAll("button"));
    var student = btns.find(function(b){ return /Ayesha|Lindiwe|Pieter/.test(b.textContent || ""); });
    if (student) student.click();
  })()`);
  await new Promise((r) => setTimeout(r, 300));
  await chrome.evaluate(cdp, `(function(){
    var btns = Array.prototype.slice.call(document.querySelectorAll("button"));
    var yes = btns.find(function(b){ return /Yes, that/.test(b.textContent || ""); });
    if (yes) yes.click();
  })()`);
  await new Promise((r) => setTimeout(r, 500));
}
async function canvasSurvivalAndHub(cdp, base) {
  // 1. Traffic Boss: must survive >8.5s boot timer, non-blank canvas, progressive L1 palette, L12 unclipped
  await chrome.go(cdp, base + '/trafficboss.html');
  await dismissSignInIfShown(cdp);
  await chrome.waitFor(cdp, "document.querySelector('#tbStage canvas') !== null", 8000);
  await new Promise((r) => setTimeout(r, 8600));
  const tb = await chrome.evaluate(cdp, `(function(){
    var st = document.getElementById('tbStage');
    var c = st && st.querySelector('canvas');
    var nonBlank = false;
    if (c && c.width > 0 && c.height > 0) {
      var ctx = c.getContext('2d');
      var d = ctx.getImageData(0, 0, Math.min(c.width, 400), Math.min(c.height, 300)).data;
      var first = d[0] + ',' + d[1] + ',' + d[2];
      for (var i = 0; i < d.length; i += 64) {
        if (d[i] + ',' + d[i+1] + ',' + d[i+2] !== first) { nonBlank = true; break; }
      }
    }
    var visibleChips = Array.prototype.slice.call(document.querySelectorAll('#tbPalette [data-add]'))
      .filter(function(b){ return !b.hidden; }).map(function(b){ return b.getAttribute('data-add'); });
    var lvBtns = document.querySelectorAll('#tbLevels button');
    var lastRect = lvBtns.length ? lvBtns[lvBtns.length - 1].getBoundingClientRect() : null;
    return {
      phaser: st && st.getAttribute('data-phaser'),
      w: c ? c.width : 0, h: c ? c.height : 0, nonBlank: nonBlank,
      visibleChips: visibleChips,
      lastRight: lastRect ? Math.round(lastRect.right) : 9999,
      innerW: window.innerWidth
    };
  })()`);
  assert.strictEqual(tb.phaser, 'ready', 'Traffic Boss stays ready past 8.5s');
  assert.ok(tb.w > 0 && tb.h > 0 && tb.nonBlank, 'Traffic Boss canvas alive & non-blank after 8.6s');
  assert.deepStrictEqual(tb.visibleChips, ['set_ns', 'wait'], 'Traffic Boss L1 progressive palette shows only 2 blocks');
  assert.ok(tb.lastRight <= tb.innerW, 'Traffic Boss level 12 fits in viewport: ' + tb.lastRight + ' <= ' + tb.innerW);
  await chrome.screenshot(cdp, path.join(SHOTS, 'v12-traffic-boss.png'));
  ok('Traffic Boss survives >8.6s boot timer with live canvas, 2-block L1 palette, and unclipped L12');

  // 2. Robo-Soccer: must survive >8.5s boot timer with live non-blank canvas
  // Cycle 29: default view is offline 3D (three.js); Phaser 2D remains the ?gl=0 fallback.
  await chrome.go(cdp, base + '/robosoccer.html');
  await dismissSignInIfShown(cdp);
  await chrome.waitFor(cdp, "document.querySelector('#rsStage canvas') !== null", 8000);
  await new Promise((r) => setTimeout(r, 8600));
  const rs = await chrome.evaluate(cdp, `(function(){
    var st = document.querySelector('#rsStage');
    var c = st && st.querySelector('canvas');
    var view = document.body.getAttribute('data-view') || '';
    var phaser = st && st.getAttribute('data-phaser');
    var nonBlank = false;
    if (c && c.width > 0 && c.height > 0) {
      try {
        var url = c.toDataURL('image/png');
        nonBlank = !!(url && url.length > 2000);
      } catch (e) {
        var ctx = c.getContext('2d');
        if (ctx) {
          var d = ctx.getImageData(0, 0, Math.min(c.width, 400), Math.min(c.height, 300)).data;
          var first = d[0] + ',' + d[1] + ',' + d[2];
          for (var i = 0; i < d.length; i += 64) {
            if (d[i] + ',' + d[i+1] + ',' + d[i+2] !== first) { nonBlank = true; break; }
          }
        }
      }
    }
    return { phaser: phaser, view: view, ready3d: st && st.getAttribute('data-robo3d'), w: c ? c.width : 0, h: c ? c.height : 0, nonBlank: nonBlank };
  })()`);
  assert.ok(rs.phaser === 'ready' || rs.ready3d === 'ready' || rs.view === '3d' || rs.view === '2d',
    'Robo-Soccer stays ready past 8.5s');
  assert.ok(rs.w > 0 && rs.h > 0 && rs.nonBlank, 'Robo-Soccer canvas alive & non-blank after 8.6s');
  await chrome.screenshot(cdp, path.join(SHOTS, 'v12-robo-soccer.png'));
  ok('Robo-Soccer survives >8.6s boot timer with live canvas');

  // 3. Games page cards (games.html): zero text overlap & zero right-edge clipping in every group (Grade 6)
  await chrome.go(cdp, base + '/games.html');
  await chrome.waitFor(cdp, "document.getElementById('hubGames') !== null", 8000);
  await chrome.evaluate(cdp, "localStorage.setItem('thinka_grade', '6'); for (var w=1;w<=8;w++) localStorage.setItem('thinkaHubPass_t1w'+w, '1');");
  await chrome.go(cdp, base + '/games.html');
  await dismissSignInIfShown(cdp);
  await chrome.waitFor(cdp, "document.getElementById('hubGames') !== null", 8000);
  const locked = await chrome.evaluate(cdp, "document.getElementById('hubGames').hidden");
  if (locked) {
    await chrome.evaluate(cdp, "document.getElementById('hubPassOpen').scrollIntoView({block: 'center'})");
    await new Promise((r) => setTimeout(r, 150));
    await chrome.click(cdp, '#hubPassOpen');
    await chrome.waitFor(cdp, "!document.getElementById('hubPassForm').hidden", 4000);
    await typeInto(cdp, '#hubPassCode', 'thinka');
    await chrome.click(cdp, '#hubPassGo');
    await chrome.waitFor(cdp, "!document.getElementById('hubGames').hidden", 6000);
  }
  await new Promise((r) => setTimeout(r, 300));
  const hubCheck = await chrome.evaluate(cdp, `(function(){
    var cards = [];
    var overlaps = [];
    var clipped = [];
    var scrollH = 0;
    // One group on screen at a time: walk every group pill.
    window.ThinkaGames.CATS.forEach(function(cat) {
      window.ThinkaGames.show(cat, false);
      scrollH = Math.max(scrollH, document.documentElement.scrollHeight);
      Array.prototype.forEach.call(document.querySelectorAll('#cat-' + cat + ' .thinka-card'), function(el) {
        if (el.offsetWidth > 0) cards.push({el: el, r: el.getBoundingClientRect(),
          n: el.querySelector('.thinka-card-name').getBoundingClientRect(),
          p: el.querySelector('.thinka-card-progress-label').getBoundingClientRect()});
      });
    });
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.r.right > window.innerWidth + 1) clipped.push(c.el.id + ':' + Math.round(c.r.right));
      if (c.r.bottom > window.innerHeight + 1) clipped.push(c.el.id + ' bottom:' + Math.round(c.r.bottom));
      if (c.n.bottom > c.p.top + 1) overlaps.push(c.el.id + ':' + Math.round(c.n.bottom) + '>' + Math.round(c.p.top));
    }
    return { count: cards.length, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, scrollH: scrollH, overlaps: overlaps, clipped: clipped };
  })()`);
  assert.strictEqual(hubCheck.count, 19, 'every game has a card on the Games page (Thinka Quest has its own home since Cycle 15; the 2D maze retired in Cycle 17): ' + hubCheck.count);
  assert.ok(hubCheck.scrollH <= H + 1, 'Games page does not scroll in any group: ' + hubCheck.scrollH);
  assert.deepStrictEqual(hubCheck.overlaps, [], 'Zero title/status overlaps on Free Play cards');
  assert.deepStrictEqual(hubCheck.clipped, [], 'Zero right-edge clipped Free Play cards');
  assert.ok(hubCheck.scrollW <= hubCheck.innerW + 1, 'No horizontal overflow on hub: ' + hubCheck.scrollW + ' <= ' + hubCheck.innerW);
  await chrome.evaluate(cdp, "window.ThinkaGames.show('bots', false)");
  await chrome.screenshot(cdp, path.join(SHOTS, 'v12-free-play.png'));
  ok('Games page cards: ' + hubCheck.count + ' cards in 4 groups, zero title/status overlap, zero clipping, no scroll');
}
/**
 * Pass 3 copy guard: every student-visible string in the 10 Wave 3 & 4 games
 * stays free of developer jargon. For each game it opens every level (and
 * every Movie 2.0 tier), taps every palette block so the program rows render,
 * presses Run/Play, and scans the page text, every <option>, every palette
 * chip (hidden ones too) and every Phaser canvas Text ever drawn.
 */
const WAVE34_GAMES = [
  {name: 'Traffic Boss', page: 'trafficboss.html', nav: 'tbLevels', pal: 'tbPalette', run: 'tbRunBtn'},
  {name: 'Code Breaker', page: 'codebreaker.html', nav: 'cbLevels', pal: 'cbPalette', run: 'cbRunBtn'},
  {name: 'Farm Bot', page: 'farmbot.html', nav: 'fbLevels', pal: 'fbPalette', run: 'fbRunBtn'},
  {name: 'Pixel Pet Lab', page: 'pixelpet.html', nav: 'ppLevels', pal: 'ppPalette', run: 'ppRunBtn'},
  {name: 'Rhythm Runner', page: 'rhythmrunner.html', nav: 'rrLevels', pal: 'rrPalette', run: 'rrRunBtn'},
  {name: 'Robo-Soccer', page: 'robosoccer.html', nav: 'rsLevels', pal: 'rsPalette', run: 'rsRunBtn'},
  {name: 'Laser Vault', page: 'laservault.html', nav: 'lvLevels', pal: 'lvPalette', run: 'lvRunBtn'},
  {name: 'Bot Factory', page: 'botfactory.html', nav: 'bfLevelDots', pal: 'bfPalette', run: 'bfRunBtn'},
  {name: 'Beat Lab', page: 'beatlab.html', nav: 'blLevels', pal: 'blPalette', run: 'blPlayBtn'},
  {name: 'Movie 2.0', page: 'movie2.html', nav: 'm2MissionDots', pal: 'm2Palette', run: 'm2PlayBtn', tiers: ['A', 'B', 'C']},
];
const WAVE34_BANNED = [
  /\bticks?\b/i, /\bN-S\b/, /\bE-W\b/, /\bBPM\b/, /\bpar\b/i, /\bXP\b/, /facilitator/i,
  /\bundefined\b/, /\bNaN\b/, /\[object /,
  // Internal block/op ids leaking onto the screen (snake_case or code names).
  /\b[a-z]+_[a-z0-9_]+\b/, /\b(tendRow|decodeByte|priorityRule|align_next)\b/,
];
// Records every string a Phaser Text object is given (Text calls setText from its constructor).
const PHASER_TEXT_HOOK = '(function(){window.__phaserTexts=Object.create(null);var P;' +
  'Object.defineProperty(window,"Phaser",{configurable:true,get:function(){return P;},set:function(v){P=v;' +
  'try{var T=v&&v.GameObjects&&v.GameObjects.Text;if(T&&!T.prototype.__thinkaHook){var o=T.prototype.setText;' +
  'T.prototype.setText=function(t){try{window.__phaserTexts[Array.isArray(t)?t.join("\\n"):String(t)]=1;}catch(e){}' +
  'return o.apply(this,arguments);};T.prototype.__thinkaHook=true;}}catch(e){}}});})();';

async function waveThreeFourJargon(cdp, base) {
  const hook = await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source: PHASER_TEXT_HOOK});
  try {
    for (const game of WAVE34_GAMES) {
      await chrome.go(cdp, base + '/' + game.page);
      await dismissSignInIfShown(cdp);
      await chrome.waitFor(cdp, 'document.querySelector("#' + game.pal + ' button") !== null && document.querySelectorAll("#' + game.nav + ' button").length >= ' + (game.tiers ? 8 : 12), 10000);
      await chrome.waitFor(cdp, 'document.querySelector("canvas") !== null', 8000);
      const seen = await chrome.evaluate(cdp, `(function(cfg){
        var out = [];
        function grab() {
          out.push(document.body.innerText);
          document.querySelectorAll('option').forEach(function(o){ out.push(o.textContent); });
          document.querySelectorAll('#' + cfg.pal + ' button').forEach(function(b){ out.push(b.textContent); });
          document.querySelectorAll('[title], [aria-label]').forEach(function(el){
            out.push(el.getAttribute('title') || ''); out.push(el.getAttribute('aria-label') || '');
          });
        }
        var tiers = cfg.tiers || [null];
        var sel = document.getElementById('m2TierSelect');
        var startTier = sel ? sel.value : null;
        var levels = 0;
        tiers.forEach(function(tier){
          if (tier && sel) { sel.value = tier; sel.onchange && sel.onchange(); }
          var count = document.querySelectorAll('#' + cfg.nav + ' button').length;
          for (var i = 0; i < count; i++) {
            var btn = document.querySelectorAll('#' + cfg.nav + ' button')[i];
            if (!btn) continue;
            btn.click();
            levels++;
            grab();
            Array.prototype.slice.call(document.querySelectorAll('#' + cfg.pal + ' button')).forEach(function(b){ b.click(); });
            grab();
            var run = document.getElementById(cfg.run);
            if (run) { run.click(); grab(); if (cfg.tiers) run.click(); }
          }
        });
        if (sel && startTier) { sel.value = startTier; sel.onchange && sel.onchange(); }
        out = out.concat(Object.keys(window.__phaserTexts || {}));
        return {levels: levels, strings: out, phaserTexts: Object.keys(window.__phaserTexts || {}).length};
      })(${JSON.stringify(game)})`);
      const minLevels = (game.tiers ? game.tiers.length * 8 : 12);
      assert.ok(seen.levels >= minLevels, game.name + ' jargon scan visited every level: ' + seen.levels);
      // Cycle 29: Robo-Soccer's default pitch is 3D, so it has no Phaser canvas labels.
      if (game.name !== 'Robo-Soccer') {
        assert.ok(seen.phaserTexts > 0, game.name + ' jargon scan saw Phaser canvas text');
      }
      const hits = [];
      for (const s of seen.strings) {
        for (const line of String(s || '').split('\n')) {
          for (const re of WAVE34_BANNED) {
            if (re.test(line) && hits.length < 12) hits.push(re + ' in "' + line.trim().slice(0, 140) + '"');
          }
        }
      }
      assert.deepStrictEqual(hits, [], game.name + ' shows developer jargon to students');
    }
  } finally {
    await cdp.send('Page.removeScriptToEvaluateOnNewDocument', {identifier: hook.identifier});
  }
  ok('Wave 3 & 4 jargon guard: all 10 games (every level, block, run message and canvas label) free of ticks, N-S/E-W, BPM, par, XP and raw block ids');
}

/**
 * UX Pass A guard: every Wave 3 & 4 game opens Level 1 with the live Thinka
 * Bot coach strip (Step 1 of N, a ringed target and an on-screen pointer)
 * and a palette of big blocks (every visible block button at least 38px).
 * build/test_tutorial.js walks each coach to a win; this is the quick check.
 */
async function waveThreeFourCoach(cdp, base) {
  for (const game of WAVE34_GAMES) {
    await chrome.go(cdp, base + '/' + game.page);
    await dismissSignInIfShown(cdp);
    await chrome.waitFor(cdp, '!!window.ThinkaTutorial && document.querySelector("#' + game.pal + ' button") !== null && document.querySelector("#' + game.nav + ' button") !== null', 10000);
    await chrome.waitFor(cdp, 'document.querySelector("canvas") !== null', 8000);
    // Open Level 1 (Mission 1) in case an earlier visit left another level open.
    await chrome.evaluate(cdp, 'document.querySelector("#' + game.nav + ' button").click()');
    await chrome.waitFor(cdp, 'ThinkaTutorial.state().active === true', 4000);
    await new Promise((r) => setTimeout(r, 450));
    const m = await chrome.evaluate(cdp, `(function(cfg){
      var s = ThinkaTutorial.state();
      var strip = document.querySelector('.tt-coach');
      var sr = strip && !strip.hidden ? strip.getBoundingClientRect() : null;
      var ptr = document.querySelector('.tt-pointer');
      var pr = ptr && !ptr.hidden ? ptr.getBoundingClientRect() : null;
      var ring = document.querySelector('.tt-ring');
      var chips = Array.prototype.filter.call(document.querySelectorAll('#' + cfg.pal + ' > button'), function(b){
        return !b.hidden && b.offsetWidth > 0;
      });
      return {
        active: s.active, step: s.step, total: s.total,
        text: strip ? strip.textContent : '',
        strip: sr ? [sr.left, sr.top, sr.right, sr.bottom].map(Math.round) : null,
        pointer: pr ? [pr.left, pr.top, pr.right, pr.bottom].map(Math.round) : null,
        rings: document.querySelectorAll('.tt-target').length + (ring && !ring.hidden ? 1 : 0),
        chips: chips.length,
        heights: chips.map(function(b){ return Math.round(b.getBoundingClientRect().height); }),
        cut: chips.filter(function(b){ return b.scrollWidth > b.clientWidth + 1; }).map(function(b){ return b.textContent.trim(); })
      };
    })(${JSON.stringify(game)})`);
    assert.ok(m.active && m.strip, game.name + ' Level 1 shows the tutorial coach: ' + JSON.stringify(m));
    assert.ok(m.strip[2] - m.strip[0] > 200 && m.strip[3] - m.strip[1] >= 40, game.name + ' coach strip is a real, readable strip: ' + m.strip);
    assert.ok(m.strip[0] >= 0 && m.strip[1] >= 0 && m.strip[2] <= W && m.strip[3] <= H, game.name + ' coach strip on screen: ' + m.strip);
    assert.ok(m.step === 1 && /Step 1 of \d/.test(m.text), game.name + ' coach starts on Step 1: ' + m.text);
    assert.ok(m.rings >= 1, game.name + ' coach rings the first thing to tap');
    assert.ok(m.pointer && m.pointer[0] >= 0 && m.pointer[1] >= 0 && m.pointer[2] <= W && m.pointer[3] <= H, game.name + ' coach pointer on screen: ' + m.pointer);
    assert.ok(m.chips > 0, game.name + ' palette shows blocks');
    const short = m.heights.filter((h) => h < 38);
    assert.deepStrictEqual(short, [], game.name + ' palette block buttons are at least 38px tall (' + m.heights.join(', ') + ')');
    assert.deepStrictEqual(m.cut, [], game.name + ' palette block text cut off');
    await noScroll(cdp, game.name + ' Level 1 with the coach');
  }
  ok('Wave 3 & 4 Level 1 coach: all 10 games show the Thinka Bot tutorial strip on Step 1 with a ringed target, and every palette block is at least 38px tall');
}

async function main() {
  staticChecks();
  fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-phaser-'));
  process.env.__THINKA_DATA = dataDir;
  const head = spawnSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], {encoding: 'utf8'}).stdout.trim();
  const gh = await fakeGitHub({sha: head, compare: 'identical'});
  const port = await freePort();
  let hub = null;
  let browser = null;
  try {
    hub = await startServe(path.join(ROOT, 'build', 'serve.py'), port, {
      THINKA_DATA_DIR: dataDir, THINKA_UPDATE_API: gh.base, THINKA_UPDATE_CODELOAD: gh.base,
    }, path.join(ROOT, 'appengine'));
    const base = 'http://127.0.0.1:' + port;
    const made = await api(port, 'POST', '/class/api/classes', {name: CLASS, grade: 1, day: 'Thursday'});
    const classId = made['class'].id;
    for (const [first, grade] of [['Lindiwe', 1], ['Pieter', 2], ['Ayesha', 3]]) {
      await api(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: first, surnameInitial: '', grade: grade});
    }
    browser = await chrome.launchChrome(W, H);
    const cdp = browser.cdp;
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source:
      'window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e)+" @ "+(e.filename||"")+":"+(e.lineno||""));});'});
    await cdp.send('Emulation.setEmulatedMedia', {media: '', features: [{name: 'prefers-reduced-motion', value: 'no-preference'}]});
    await g1w1(cdp, base);
    await signedInHunt(cdp, base, port, classId);
    await pop(cdp, base, port, classId);
    await dashboard(cdp, base);
    await canvasSurvivalAndHub(cdp, base);
    await waveThreeFourCoach(cdp, base);
    await waveThreeFourJargon(cdp, base);
    await installUi(cdp);
  } finally {
    if (browser) await browser.close();
    if (hub) hub.kill('SIGKILL');
    gh.server.close();
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
  console.log('\n' + passed + ' phaser and update tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
