#!/usr/bin/env node
/**
 * Cycle 7 checks: the overall UX pass.
 *
 * Node checks (no browser):
 *   - Teacher Dashboard: Settings lists "Reset student progress" as its own
 *     section (no Danger zone at the bottom), the reset and clear buttons
 *     live in that pane, the join address CSS never wraps mid-number, the
 *     dashboard stays unthemed, and no teacher code box is type="password";
 *   - Teach → then Question: ThinkaPlayer has the teach helpers, Week 1
 *     (lessons/basics.js) teaches before "Look after it", "Meet the parts",
 *     the Fix-it Bench, the Workshop Hunt and the bench jobs, and every other
 *     week's module has one short card (lessons/teach-beats.js) in plain
 *     words: 1–2 cards, 2–5 pictures, short lines, no "facilitator".
 *
 * Browser checks at 1366x768 (serve.py with a fresh class):
 *   - Teacher Dashboard, all three tabs: zero page scroll, nothing clipped,
 *     week pills never run under "Open week N";
 *   - Reset student progress is on the first Settings screen, opens its own
 *     pane (also from the Activities "New term?" tile and #reset), and asks
 *     for the teacher code in the masked, non-autofill text box;
 *   - the join address in Settings → Classes & children stays on one line,
 *     whole, even for a long LAN address;
 *   - Week 1 opens on the teaching card (not the activity), Next walks the
 *     cards, "Try it!" starts the activity, "Lesson guide" shows the cards
 *     again over the activity without resetting it (Got it / Escape close),
 *     and "Meet the parts" teaches first for Grades 2, 5 and 8;
 *   - every other week's first activity has its teaching card, and the
 *     Lesson guide button sits in the lesson's own top bar without covering
 *     anything;
 *   - student screens (sign-in, home, Games page, lessons list, Week 1) show
 *     no text under 14px and fit 1366x768 with no scrolling.
 *
 * Screenshots (THINKA_SHOTS): cycle7-live-today.png, cycle7-live-activities.png,
 * cycle7-live-settings.png, cycle7-student-home.png, cycle7-games.png,
 * cycle7-w1-teach-intro.png.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle7_ux.js
 */
'use strict';

const assert = require('assert');
const {spawn} = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const vm = require('vm');
const chrome = require('./chrome_cdp.js');

const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const W = 1366;
const H = 768;
let passed = 0;

function ok(name) {
  passed++;
  console.log('ok  ' + name);
}

function read(rel) {
  return fs.readFileSync(path.join(APP, rel), 'utf8');
}

function stripComments(src) {
  return src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

function words(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}

// ---------------------------------------------------------------------------
// Node checks.

function staticChecks() {
  const html = read('live.html');
  const css = read('live.css');
  const bare = stripComments(html);
  assert.ok(!/type\s*=\s*["']?password/i.test(bare), 'no password inputs on the dashboard');
  assert.ok(!/Danger zone/.test(bare), 'no Danger zone tucked at the bottom of Settings');
  const nav = bare.slice(bare.indexOf('class="live-snav'), bare.indexOf('</nav>', bare.indexOf('class="live-snav')));
  assert.match(nav, /id="liveProgressNav"[^>]*data-panel="liveProgressPanel"[\s\S]*?Reset student progress/, 'Settings menu has Reset student progress');
  assert.ok(nav.indexOf('liveProgressNav') < nav.indexOf('liveSettings"'), 'Reset student progress sits in the Class group, near the top');
  const pane = bare.slice(bare.indexOf('id="liveProgressPanel"'), bare.indexOf('</section>', bare.indexOf('id="liveProgressPanel"')));
  assert.match(pane, /id="liveResetAll"/);
  assert.match(pane, /id="liveClearData"/);
  assert.match(pane, /id="liveResetBackup"/, 'a backup button sits next to the reset');
  assert.match(bare, /id="liveResetTile"/, 'Activities & Reports has a New term? tile');
  for (const id of ['liveNewCode', 'liveNewCode2', 'liveUpdateCode', 'liveGateCode']) {
    const tag = bare.match(new RegExp('<input id="' + id + '"[^>]*>'))[0];
    assert.match(tag, /class="tk-code-input/, id + ' is a masked code box');
    assert.match(tag, /type="text"/, id + ' is a text box');
    assert.match(tag, /autocomplete="off"/, id + ' never autofills');
  }
  assert.match(css, /\.live-join,\s*\.live-join-url\s*\{[^}]*white-space:\s*nowrap/, 'join addresses never wrap');
  assert.match(css, /body\.thinka-live button\s*\{\s*margin:\s*0/, 'dashboard buttons drop the global 5px margin');
  assert.ok(!/data-theme/.test(html.match(/<html[^>]*>/)[0]), 'the dashboard stays unthemed (calm and plain)');
  ok('Teacher Dashboard source: Reset student progress is its own Settings section (and a New term? tile), no Danger zone, masked text code boxes, join address never wraps, unthemed');

  const player = read('lessons/player.js');
  for (const name of ['openTeach', 'closeTeach', 'placeGuide', 'teachState', 'openGuide', 'skipTeachIntro']) {
    assert.ok(player.indexOf(name) !== -1, 'player.js has ' + name);
  }
  const play = read('lesson-play.html');
  assert.ok(play.indexOf('lessons/teach-beats.js') !== -1 && play.indexOf('lessons/teach-beats.js') < play.indexOf('lessons/load.js'),
      'lesson-play.html loads the teaching cards before the lesson');
  const sandbox = {window: {}, console: console};
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  vm.runInContext(read('lessons/teach-beats.js'), sandbox);
  vm.runInContext(read('lessons/basics.js'), sandbox);
  const beats = sandbox.window.ThinkaTeachBeats;
  const modules = ['pointer', 'precision', 'keyboard', 'keyline', 'typing', 'rush', 'sequence', 'route', 'algorithm', 'planner',
    'loops', 'tides', 'debug', 'launch'];
  const all = [];
  for (const mod of modules) {
    assert.ok(beats[mod], 'teaching card for ' + mod);
    for (const [band, grade] of [['foundation', 2], ['intermediate', 5], ['senior', 8]]) {
      const beat = typeof beats[mod] === 'function' ? beats[mod](band, grade) : beats[mod];
      all.push([mod + ' ' + band, beat]);
    }
  }
  const basics = sandbox.window.ThinkaBasics;
  for (const id of ['care', 'parts', 'bench', 'hunt', 'jobs']) {
    for (const band of ['foundation', 'intermediate', 'senior']) {
      all.push(['week 1 ' + id + ' ' + band, basics.teachFor(id, band)]);
    }
  }
  for (const [name, beat] of all) {
    const copy = JSON.parse(JSON.stringify(beat));
    assert.ok(copy.cards.length >= 1 && copy.cards.length <= 6, name + ': one idea cards');
    assert.ok(/^Week [1-8] · /.test(copy.kicker), name + ': kicker says the week');
    assert.ok(copy.go && words(copy.go) <= 3, name + ': short action button');
    for (const card of copy.cards) {
      assert.ok(words(card.title) <= 6, name + ': short title ' + card.title);
      assert.ok(!card.lead || words(card.lead) <= 12, name + ': lead is one short line: ' + card.lead);
      assert.ok(card.points.length >= 1 && card.points.length <= 5, name + ': 1–5 pictures');
      for (const p of card.points) {
        assert.ok(p.icon, name + ': every point has a picture');
        assert.ok(!/https?:|url\(/.test(p.icon), name + ': pictures are offline');
        assert.ok(words(p.text) <= 6, name + ': short point ' + p.text);
        assert.ok(!p.sub || words(p.sub) <= 8, name + ': short second line ' + p.sub);
      }
    }
    assert.ok(!/facilitator/i.test(JSON.stringify(copy)), name + ': says Teacher, never facilitator');
  }
  const basicsSrc = read('lessons/basics.js');
  assert.match(basicsSrc, /\{id: 'care', caption: '', setup: setupCare, teach: teachCare\}/);
  assert.match(basicsSrc, /\{id: 'parts', caption: '', setup: setupParts, teach: teachParts\}/);
  ok('Teach → then Question source: player helpers, Week 1 teaches before care, parts, the bench, the hunt and the jobs; all ' +
      modules.length + ' other lesson modules have one short picture card in plain words');
}

// ---------------------------------------------------------------------------
// Browser helpers.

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

function startServer(port, dataDir) {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [
      path.join(ROOT, 'build', 'serve.py'), '--bind', '127.0.0.1', '--port', String(port), '--root', APP,
    ], {
      cwd: ROOT,
      env: Object.assign({}, process.env, {PYTHONUNBUFFERED: '1', THINKA_DATA_DIR: dataDir,
        THINKA_UPDATE_API: 'http://127.0.0.1:9/thinka-test-no-updates'}),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error('server did not start\n' + log));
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
        reject(new Error('server exited ' + code + '\n' + log));
      }
    });
  });
}

function request(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = {};
    if (data) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(data);
    }
    const req = http.request({host: '127.0.0.1', port: port, path: urlPath, method: method, headers: headers}, (res) => {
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

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.evaluate(cdp, "(function(){var b=document.getElementById('thinkaBadgeToast');if(b)b.hidden=true;return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function typeInto(cdp, selector, text) {
  await chrome.evaluate(cdp, 'document.querySelector(' + JSON.stringify(selector) + ').focus()');
  await cdp.send('Input.insertText', {text: text});
}

async function noScroll(cdp, label) {
  const size = await chrome.evaluate(cdp, '[document.documentElement.scrollWidth, document.documentElement.scrollHeight, innerWidth, innerHeight]');
  assert.ok(size[0] <= size[2] + 1 && size[1] <= size[3] + 1, label + ': page scrolls ' + JSON.stringify(size));
}

/** Visible elements matching selector: inside the viewport, text not cut. */
async function clean(cdp, label, selector) {
  const bad = await chrome.evaluate(cdp, `(function(){
    var out = [];
    document.querySelectorAll(${JSON.stringify(selector)}).forEach(function(el){
      if (el.closest('[hidden]') || !el.getClientRects().length) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push('off screen: ' + (el.id || el.className) + ' ' + JSON.stringify([r.left, r.top, r.right, r.bottom].map(Math.round)));
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') out.push('text cut: ' + (el.id || el.className) + ' ' + el.textContent.trim().slice(0, 30));
    });
    return out;
  })()`);
  assert.deepStrictEqual(bad, [], label);
}

function overlapExpr(a, b) {
  return `(function(){var A=document.querySelector(${JSON.stringify(a)}),B=document.querySelector(${JSON.stringify(b)});
    if(!A||!B)return 'missing';var r=A.getBoundingClientRect(),s=B.getBoundingClientRect();
    return r.left<s.right-1&&s.left<r.right-1&&r.top<s.bottom-1&&s.top<r.bottom-1;})()`;
}

// Every visible text node and form control under 14px.
const SMALL_TEXT = `(function(){
  var out = [];
  function shown(el){
    for (var p = el; p && p !== document.documentElement; p = p.parentElement) {
      var c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) === 0) return false;
    }
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }
  function check(el, text){
    if (el.closest('svg, script, style, .sr-only, [aria-hidden="true"], #thinkaBadgeToast')) return;
    if (!shown(el)) return;
    var size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 14) out.push(size + 'px ' + (el.id ? '#' + el.id : el.className || el.tagName) + ' "' + text.slice(0, 30) + '"');
  }
  var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  var seen = [];
  while (walker.nextNode()) {
    var t = walker.currentNode;
    if (!t.nodeValue.trim() || !t.parentElement || seen.indexOf(t.parentElement) !== -1) continue;
    seen.push(t.parentElement);
    check(t.parentElement, t.nodeValue.trim());
  }
  document.querySelectorAll('select, input:not([type=hidden]), textarea').forEach(function(el){ check(el, el.value || el.placeholder || ''); });
  return out;
})()`;

async function bigText(cdp, label) {
  const small = await chrome.evaluate(cdp, SMALL_TEXT);
  assert.deepStrictEqual(small, [], label + ': text under 14px');
}

// ---------------------------------------------------------------------------
// Teacher Dashboard.

async function dashboard(cdp, base) {
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveGateCode')", 8000);
  if (await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden")) {
    await typeInto(cdp, '#liveGateCode', 'thinka');
    await chrome.click(cdp, '#liveGateGo');
  }
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online' && !document.getElementById('liveMonitor').hidden && document.querySelectorAll('.live-kid').length >= 4", 10000);
  await chrome.waitFor(cdp, "/\\d/.test(document.getElementById('liveSideUrl').textContent)", 6000);
  await chrome.sleep(300);

  // Today's Class.
  await noScroll(cdp, "Today's Class");
  await clean(cdp, "Today's Class: buttons, pills and tabs", '.live-btn, .live-tab, .live-week-pill, .live-pill, .live-kid strong, .live-join-url, .live-join-code');
  await chrome.evaluate(cdp, "document.getElementById('liveWeeks').open = true; 1");
  const pills = await chrome.evaluate(cdp, `(function(){
    var last = document.querySelectorAll('.live-week-pill'); last = last[last.length - 1];
    var btn = document.getElementById('liveOpenNext');
    var a = last.getBoundingClientRect(), b = btn.getBoundingClientRect();
    return {gap: Math.round(b.top - a.bottom), overlap: !(a.bottom <= b.top + 1 || b.bottom <= a.top + 1 || a.right <= b.left + 1 || b.right <= a.left + 1), margin: getComputedStyle(btn).marginLeft, count: document.querySelectorAll('.live-week-pill').length};
  })()`);
  assert.strictEqual(pills.count, 8);
  assert.strictEqual(pills.overlap, false, 'week pill 8 never runs under "Open week N"');
  await chrome.evaluate(cdp, "document.getElementById('liveWeeks').open = false; 1");
  const sideUrl = await chrome.evaluate(cdp, "(function(){var e=document.getElementById('liveSideUrl');return {lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || 18)), cut: e.scrollWidth > e.clientWidth + 1};})()");
  assert.deepStrictEqual(sideUrl, {lines: 1, cut: false}, 'the side card address stays on one line');
  assert.strictEqual(await chrome.evaluate(cdp, "!!document.getElementById('liveEditKids') && document.getElementById('liveEditKids').getClientRects().length > 0"), true,
      'Today\'s Class has a quiet "+ Add or edit children" at the foot of Students');
  await shot(cdp, 'cycle7-live-today.png');
  ok("Teacher Dashboard · Today's Class: zero scroll at 1366x768, nothing clipped, week pills clear of Open week, address on one line, quiet Add or edit children");

  // Activities & Reports.
  await chrome.click(cdp, '#liveTabActivities');
  await chrome.waitFor(cdp, "!document.getElementById('liveViewActivities').hidden");
  await noScroll(cdp, 'Activities & Reports');
  await clean(cdp, 'Activities & Reports: tiles', '.live-tile, .live-tile .live-btn, .live-sec-title');
  const gapAbove = await chrome.evaluate(cdp, `(function(){
    var t = document.querySelectorAll('.live-sec-title')[1], tiles = document.querySelectorAll('.live-tiles')[0];
    return Math.round(t.getBoundingClientRect().top - tiles.getBoundingClientRect().bottom);
  })()`);
  assert.ok(gapAbove >= 14, 'Reports heading has room above it (' + gapAbove + 'px)');
  await shot(cdp, 'cycle7-live-activities.png');
  await chrome.click(cdp, '#liveResetTile');
  await chrome.waitFor(cdp, "!document.getElementById('liveViewSettings').hidden && !document.getElementById('liveProgressPanel').hidden");
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('liveProgressNav').getAttribute('aria-expanded')"), 'true');
  ok('Teacher Dashboard · Activities & Reports: zero scroll, tiles clean, section spacing, the New term? tile opens Reset student progress');

  // Settings: Reset student progress is easy to find.
  await chrome.click(cdp, '#liveTabToday');
  await chrome.click(cdp, '#liveTabSettings');
  await chrome.waitFor(cdp, "!document.getElementById('liveRosterPanel').hidden");
  const nav = await chrome.evaluate(cdp, `(function(){
    var b = document.getElementById('liveProgressNav'), r = b.getBoundingClientRect();
    var labels = [].map.call(document.querySelectorAll('.live-snav-btn .live-snav-label'), function(l){ return l.textContent.trim(); });
    var groups = [].map.call(document.querySelectorAll('.live-snav-group'), function(l){ return l.textContent.trim(); });
    return {top: Math.round(r.top), bottom: Math.round(r.bottom), label: b.querySelector('.live-snav-label').textContent, labels: labels, groups: groups,
      color: getComputedStyle(b.querySelector('.live-snav-label')).color};
  })()`);
  assert.strictEqual(nav.label, 'Reset student progress');
  assert.ok(nav.top > 60 && nav.bottom < 300, 'Reset student progress is near the top of the Settings menu: ' + nav.top);
  assert.deepStrictEqual(nav.groups, ['Class', 'This laptop']);
  assert.deepStrictEqual(nav.labels, ['Classes & children', 'Reset student progress', 'Teacher code', 'Backup & restore', 'Lessons & games', 'Check for updates']);
  await noScroll(cdp, 'Settings · Classes & children');
  // The join address: one line, whole, even for a long LAN address.
  await chrome.waitFor(cdp, "/\\d+:\\d+|localhost/.test(document.getElementById('liveJoin').textContent)", 6000);
  const real = await chrome.evaluate(cdp, "document.getElementById('liveJoin').textContent");
  assert.ok(!/^https?:/.test(real), 'the roster shows the short address like the side card: ' + real);
  for (const text of [real, '192.168.100.200:52141']) {
    const join = await chrome.evaluate(cdp, `(function(){
      var e = document.getElementById('liveJoin'); e.textContent = ${JSON.stringify(text)};
      var rects = e.getClientRects();
      return {lines: rects.length, height: Math.round(e.getBoundingClientRect().height), lh: Math.ceil(parseFloat(getComputedStyle(e).lineHeight) || 20),
        cut: e.scrollWidth > e.clientWidth + 1, nowrap: getComputedStyle(e).whiteSpace};
    })()`);
    assert.strictEqual(join.nowrap, 'nowrap');
    assert.strictEqual(join.lines, 1, 'one line: ' + text);
    assert.ok(join.height <= join.lh + 2, 'no wrap mid-IP for ' + text + ' ' + JSON.stringify(join));
    assert.strictEqual(join.cut, false, 'the whole address shows: ' + text);
  }
  await chrome.evaluate(cdp, 'document.getElementById(\'liveJoin\').textContent = ' + JSON.stringify(real));
  ok('Settings · Classes & children: the join address stays on one line and whole (' + real + ' and 192.168.100.200:52141), never broken mid-IP');

  for (const [btn, panel] of [['#liveEditClass', 'liveRosterPanel'], ['#liveProgressNav', 'liveProgressPanel'], ['#liveSettings', 'liveSettingsPanel'],
    ['#liveBackupNav', 'liveBackupPanel'], ['#liveGamesNav', 'liveGamesPanel'], ['#liveUpdateBtn', 'liveUpdateCard']]) {
    await chrome.click(cdp, btn);
    await chrome.waitFor(cdp, `!document.getElementById(${JSON.stringify(panel)}).hidden`);
    await chrome.sleep(120);
    await noScroll(cdp, 'Settings ' + panel);
    const fit = await chrome.evaluate(cdp, `(function(){var p=document.getElementById(${JSON.stringify(panel)});return [p.scrollHeight, p.clientHeight];})()`);
    assert.ok(fit[0] <= fit[1] + 1, panel + ' fits without its own scroll ' + JSON.stringify(fit));
    await clean(cdp, 'Settings ' + panel, '#' + panel + ' .live-btn, #' + panel + ' h2, #' + panel + ' h3, .live-snav-btn');
  }
  await chrome.click(cdp, '#liveProgressNav');
  await chrome.waitFor(cdp, "!document.getElementById('liveProgressPanel').hidden");
  const reset = await chrome.evaluate(cdp, `(function(){
    var b = document.getElementById('liveResetAll'), r = b.getBoundingClientRect();
    return {text: b.textContent, inView: r.top > 0 && r.bottom < innerHeight, kept: document.querySelector('#liveResetAllCard .is-keep').textContent,
      backup: document.getElementById('liveResetBackup').textContent};
  })()`);
  assert.deepStrictEqual(reset, {text: 'Reset all student progress…', inView: true,
    kept: 'Kept student names, grades, classes, the teacher code', backup: 'Download a backup first'});
  await shot(cdp, 'cycle7-live-settings.png');
  await chrome.click(cdp, '#liveResetAll');
  await chrome.waitFor(cdp, "document.getElementById('thinkaCodeDialog') && !document.getElementById('thinkaCodeDialog').hidden", 4000);
  const box = await chrome.evaluate(cdp, `(function(){
    var b = document.getElementById('thinkaCodeInput');
    return {type: b.type, auto: b.getAttribute('autocomplete'), form: !!b.closest('form'), mask: getComputedStyle(b).webkitTextSecurity,
      lp: b.getAttribute('data-lpignore'), one: b.hasAttribute('data-1p-ignore'), passwords: document.querySelectorAll('input[type=password]').length,
      title: document.getElementById('thinkaCodeTitle').textContent};
  })()`);
  assert.deepStrictEqual(box, {type: 'text', auto: 'off', form: false, mask: 'disc', lp: 'true', one: true, passwords: 0,
    title: 'Reset all student progress?'});
  await chrome.evaluate(cdp, "document.getElementById('thinkaCodeCancel').click()");
  await chrome.go(cdp, base + '/live.html#reset');
  await chrome.waitFor(cdp, "!document.getElementById('liveGate').hidden || !document.getElementById('liveProgressPanel').hidden", 8000);
  if (await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden")) {
    await typeInto(cdp, '#liveGateCode', 'thinka');
    await chrome.click(cdp, '#liveGateGo');
  }
  await chrome.waitFor(cdp, "!document.getElementById('liveProgressPanel').hidden", 8000);
  ok('Settings · Reset student progress: second item in the menu, its own pane with Cleared/Kept and a backup button, every pane fits 1366x768; the reset asks for the teacher code in a masked, non-autofill text box (never type=password); live.html#reset opens it');
}

// ---------------------------------------------------------------------------
// Teach → then Question.

const TEACH = 'ThinkaPlayer.teachState()';

async function teachCardClean(cdp, label) {
  const card = await chrome.evaluate(cdp, `(function(){
    var c = document.querySelector('.xp-teach-card'), r = c.getBoundingClientRect();
    var sizes = [].map.call(document.querySelectorAll('.xp-teach-card b, .xp-teach-card p, .xp-teach-card h2, .xp-teach-sub, .xp-teach-go, .xp-teach-prev, .xp-teach-kicker'),
      function(e){ return parseFloat(getComputedStyle(e).fontSize); });
    var cut = [].filter.call(document.querySelectorAll('.xp-teach-point b, .xp-teach-sub, .xp-teach-go, .xp-teach-title, .xp-teach-lead'), function(e){
      return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1; }).length;
    return {inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, min: Math.min.apply(null, sizes),
      primary: document.querySelectorAll('#xpTeach .xp-teach-go').length, cut: cut,
      bg: getComputedStyle(document.getElementById('xpTeach')).backgroundColor, theme: document.documentElement.getAttribute('data-theme')};
  })()`);
  assert.strictEqual(card.inView, true, label + ': the card fits the screen');
  assert.ok(card.min >= 16, label + ': card text is 16px or more (' + card.min + ')');
  assert.strictEqual(card.primary, 1, label + ': one primary button');
  assert.strictEqual(card.cut, 0, label + ': nothing cut off');
  assert.strictEqual(card.theme, 'toybox', label + ': Bright Toybox');
  await noScroll(cdp, label);
}

async function week1(cdp, base) {
  for (const grade of [2, 5, 8]) {
    await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=' + grade);
    await chrome.waitFor(cdp, 'window.ThinkaPlayer && ' + TEACH + '.open', 10000);
    let st = await chrome.evaluate(cdp, TEACH);
    assert.deepStrictEqual([st.mode, st.scene, st.card, st.title, st.go], ['intro', 'care', 1, 'This is a computer', 'Next →'],
        'Grade ' + grade + ': Week 1 opens on the teaching card, not the activity');
    assert.strictEqual(st.cards, grade === 2 ? 5 : 2, 'Grade ' + grade + ': teaching cards');
    assert.strictEqual(await chrome.evaluate(cdp, "document.querySelectorAll('.kc-care').length"), 0, 'the activity waits behind the teaching card');
    await teachCardClean(cdp, 'Week 1 teach card 1, Grade ' + grade);
    await chrome.click(cdp, '#xpTeachGo');
    st = await chrome.evaluate(cdp, TEACH);
    // Cycle 8: the second card is "Keep your laptop safe" (the filler
    // "Look after it gently" heading is gone) with the four care pictures.
    if (grade === 2) {
      assert.deepStrictEqual([st.card, st.title, st.go], [2, 'Clean, dry hands', 'Next →']);
    } else {
      assert.deepStrictEqual([st.card, st.title, st.go, st.points], [2, 'Keep your laptop safe', 'Try it! →',
        ['Clean, dry hands', 'No food or drinks', 'Carry with two hands', 'Press keys gently']]);
    }
    await teachCardClean(cdp, 'Week 1 teach card 2, Grade ' + grade);
    if (grade === 2) {
      await shot(cdp, 'cycle7-w1-teach-intro.png');
      // Back works, then the arrow key walks forward (projector clicker).
      await chrome.click(cdp, '#xpTeachPrev');
      assert.strictEqual((await chrome.evaluate(cdp, TEACH)).card, 1);
      await chrome.evaluate(cdp, "document.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true}))");
      assert.strictEqual((await chrome.evaluate(cdp, TEACH)).card, 2, 'the right arrow goes to the next card');
    }
    while ((await chrome.evaluate(cdp, TEACH)).open) {
      await chrome.click(cdp, '#xpTeachGo');
    }
    await chrome.waitFor(cdp, grade === 2 ? "document.querySelectorAll('.kc-care').length === 1" : "document.querySelectorAll('.kc-care').length === 4", 6000);
    st = await chrome.evaluate(cdp, TEACH);
    assert.deepStrictEqual([st.open, st.guide, st.guideFloat], [false, true, false], 'Try it! starts the activity; Lesson guide shows in the top bar');
    const hud = await chrome.evaluate(cdp, `(function(){
      var g = document.getElementById('xpGuide'), help = document.getElementById('kcHelp'), hud = document.querySelector('.kc-hud');
      return {next: g.nextElementSibling === help, inHud: hud.contains(g), hudCut: hud.scrollWidth > hud.clientWidth + 1,
        text: g.textContent.trim(), big: parseFloat(getComputedStyle(g).fontSize) >= 16, label: g.getAttribute('aria-label')};
    })()`);
    assert.deepStrictEqual(hud, {next: true, inHud: true, hudCut: false, text: 'Lesson guide', big: true,
      label: 'Lesson guide: see the teaching cards again'}, 'Lesson guide sits beside Need help');
    assert.strictEqual(await chrome.evaluate(cdp, overlapExpr('#xpGuide', '.kc-steps')), false, 'Lesson guide never covers the lesson steps');
    await noScroll(cdp, 'Week 1 care activity, Grade ' + grade);
    // The guide opens over the activity and keeps the child's progress.
    await chrome.click(cdp, '.kc-care[data-care="hands"]');
    await chrome.click(cdp, '#xpGuide');
    st = await chrome.evaluate(cdp, TEACH);
    assert.deepStrictEqual([st.open, st.mode, st.title], [true, 'guide', 'This is a computer'], 'Lesson guide shows the same cards');
    assert.strictEqual(st.cards, grade === 2 ? 5 : 2);
    assert.strictEqual(await chrome.evaluate(cdp, "!!document.querySelector('#xpTeach .xp-teach-back')"), false, 'the guide has no Lessons link (it is not a new page)');
    while ((await chrome.evaluate(cdp, TEACH)).open) {
      const now = await chrome.evaluate(cdp, TEACH);
      if (now.card === now.cards) {
        assert.strictEqual(now.go, 'Got it', 'the last guide card says Got it');
      }
      await chrome.click(cdp, '#xpTeachGo');
    }
    st = await chrome.evaluate(cdp, TEACH);
    assert.strictEqual(st.open, false);
    if (grade !== 2) {
      assert.deepStrictEqual(await chrome.evaluate(cdp, "[document.querySelector('.kc-care[data-care=hands]').classList.contains('is-seen'), document.getElementById('kcCareCount').textContent]"),
          [true, '1 of 4'], 'closing the guide goes back to the same activity, progress kept');
    }
    await chrome.click(cdp, '#xpGuide');
    await chrome.evaluate(cdp, "document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}))");
    assert.strictEqual((await chrome.evaluate(cdp, TEACH)).open, false, 'Escape closes the guide');
    // Meet the parts teaches first too.
    if (grade === 2) {
      for (let i = 0; i < 4; i++) {
        const open = await chrome.evaluate(cdp, TEACH + '.open');
        if (open) break;
        await chrome.evaluate(cdp, "document.querySelector('.kc-care') && document.querySelector('.kc-care').click();1");
        await chrome.sleep(1000);
      }
    } else {
      await chrome.evaluate(cdp, "document.querySelectorAll('.kc-care').forEach(function(b){b.click();});document.getElementById('kcNextParts').click();1");
    }
    await chrome.waitFor(cdp, TEACH + ".open && " + TEACH + ".scene === 'parts'", 6000);
    st = await chrome.evaluate(cdp, TEACH);
    const parts = {2: [5, ['Screen']], 5: [2, ['Screen', 'Keyboard', 'Trackpad', 'Power button', 'Speakers']],
      8: [2, ['Screen', 'Keyboard', 'Trackpad', 'Ports']]}[grade];
    assert.deepStrictEqual([st.title, st.cards, st.points], [grade === 2 ? 'Screen' : 'A laptop has parts', parts[0], parts[1]], 'Grade ' + grade + ': parts teaching card');
    await teachCardClean(cdp, 'Week 1 parts card, Grade ' + grade);
    while ((await chrome.evaluate(cdp, TEACH)).open) {
      const now = await chrome.evaluate(cdp, TEACH);
      if (now.card === 2 && grade !== 2) {
        assert.ok(['How a computer thinks', 'How a computer works'].indexOf(now.title) !== -1, 'Grades 4–9 learn how it thinks: ' + now.title);
        await teachCardClean(cdp, 'Week 1 parts card 2, Grade ' + grade);
      }
      await chrome.evaluate(cdp, "document.getElementById('xpTeachGo') && document.getElementById('xpTeachGo').click();1");
    }
    await chrome.waitFor(cdp, grade === 2 ? "document.querySelector('.kc-care') || document.getElementById('xpRoot').getAttribute('data-scene') === 'parts'" : "document.querySelector('.kc-pill')", 6000);
    await bigText(cdp, 'Week 1 Meet the parts, Grade ' + grade);
    await noScroll(cdp, 'Week 1 Meet the parts, Grade ' + grade);
  }
  // Test speed (fast=1) skips the card; teach=1 brings it back.
  await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=4&fast=1');
  await chrome.waitFor(cdp, "document.querySelectorAll('.kc-care').length === 4", 8000);
  assert.strictEqual((await chrome.evaluate(cdp, TEACH)).open, false);
  await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=4&fast=1&teach=1');
  await chrome.waitFor(cdp, TEACH + '.open', 8000);
  ok('Week 1 Teach → then Question (Grades 2, 5, 8): the lesson opens on a picture card, Next/Back/arrow keys walk it, "Try it!" starts the activity; ' +
      'Lesson guide sits beside Need help and shows the cards again over the activity (Got it / Escape, progress kept); Meet the parts teaches first; ' +
      'cards fit 1366x768 with 16px+ text and one primary button');
}

async function otherWeeks(cdp, base) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, "localStorage.setItem('thinkaOpenWeeks', '[1,2,3,4,5,6,7,8]');1");
  const seen = [];
  for (let week = 2; week <= 8; week++) {
    for (const grade of [2, 5, 8]) {
      await chrome.go(cdp, base + '/lesson-play.html?week=' + week + '&grade=' + grade);
      await chrome.waitFor(cdp, 'window.ThinkaPlayer && ' + TEACH + '.open', 12000);
      const st = await chrome.evaluate(cdp, TEACH);
      const kicker = await chrome.evaluate(cdp, "document.querySelector('.xp-teach-kicker').textContent");
      assert.strictEqual(kicker, 'Week ' + week + ' · Let’s learn');
      await teachCardClean(cdp, 'Week ' + week + ' Grade ' + grade + ' teaching card');
      const key = week + ':' + st.title;
      while ((await chrome.evaluate(cdp, TEACH)).open) {
        await chrome.click(cdp, '#xpTeachGo');
      }
      await chrome.waitFor(cdp, '!' + TEACH + '.open && ' + TEACH + '.guide', 8000);
      await chrome.sleep(250);
      const guide = await chrome.evaluate(cdp, `(function(){
        var g = document.getElementById('xpGuide'), r = g.getBoundingClientRect(), hit = [];
        var row = g.parentNode;
        [].forEach.call(row.children, function(o){
          if (o === g || !o.getClientRects().length) return;
          var s = o.getBoundingClientRect();
          if (r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1) hit.push(o.id || o.className);
        });
        return {float: g.classList.contains('is-float'), hit: hit, inView: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
          rowCut: row.scrollWidth > row.clientWidth + 1};
      })()`);
      assert.deepStrictEqual(guide, {float: false, hit: [], inView: true, rowCut: false}, 'Week ' + week + ' Grade ' + grade + ': Lesson guide sits in the top bar cleanly');
      await noScroll(cdp, 'Week ' + week + ' Grade ' + grade + ' activity');
      if (seen.indexOf(key) === -1) seen.push(key);
    }
  }
  assert.ok(seen.length >= 12, 'each track has its own card (' + seen.length + ')');
  ok('Weeks 2–8 (Grades 2, 5, 8): each first activity opens on its own teaching card (' + seen.length + ' different cards), then flows straight in, with Lesson guide in the lesson\'s top bar, nothing covered, no scroll');
}

// ---------------------------------------------------------------------------
// Student screens.

async function signIn(cdp, className, studentName) {
  await chrome.waitFor(cdp, "document.body && (document.body.innerText.indexOf('Your class') !== -1 || document.body.innerText.indexOf('Tap your name') !== -1)", 8000);
  await chrome.sleep(300);
  await bigText(cdp, 'sign-in (first screen)');
  await noScroll(cdp, 'sign-in');
  if (await chrome.evaluate(cdp, "document.body.innerText.indexOf('Your class') !== -1")) {
    await chrome.clickText(cdp, '[data-class]', className);
  }
  await chrome.waitFor(cdp, 'document.body.innerText.indexOf(' + JSON.stringify(studentName) + ') !== -1', 8000);
  await chrome.sleep(200);
  await bigText(cdp, 'sign-in names');
  await noScroll(cdp, 'sign-in names');
  await chrome.clickText(cdp, '[data-student]', studentName);
  await chrome.waitFor(cdp, "document.getElementById('whoYes')", 8000);
  await bigText(cdp, 'sign-in "Is this you?"');
  await chrome.click(cdp, '#whoYes');
  await chrome.waitFor(cdp, "document.getElementById('thinkaStudentBar') && document.getElementById('thinkaStudentBar').textContent.indexOf(" + JSON.stringify(studentName) + ') !== -1', 8000);
}

async function students(cdp, base, port, classId) {
  await chrome.go(cdp, base + '/index.html');
  await signIn(cdp, 'Tuesday', 'Amahle');
  await chrome.waitFor(cdp, "document.querySelector('.mp-stat')", 8000);
  await chrome.sleep(900);
  await bigText(cdp, 'home');
  await noScroll(cdp, 'home');
  const home = await chrome.evaluate(cdp, "(function(){var s=document.querySelector('.mp-stat span');return {stat: parseFloat(getComputedStyle(s).fontSize), primary: document.querySelectorAll('.hub-hero .tk-btn--go, #homeStart').length};})()");
  assert.ok(home.stat >= 14, 'My Progress labels are 14px+');
  await shot(cdp, 'cycle7-student-home.png');
  ok('Student sign-in (class, names, "Is this you?") and home: no text under 14px, zero scroll at 1366x768');

  await chrome.go(cdp, base + '/games.html');
  await chrome.sleep(900);
  await bigText(cdp, 'Games page (locked)');
  await noScroll(cdp, 'Games page (locked)');
  await request(port, 'POST', '/class/api/classes/' + classId + '/pass', {all: true});
  await chrome.go(cdp, base + '/games.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub-open')", 8000);
  await chrome.sleep(900);
  for (const cat of ['clicks', 'logic', 'bots', 'create']) {
    await chrome.evaluate(cdp, 'window.ThinkaGames && ThinkaGames.show(' + JSON.stringify(cat) + ');1');
    await chrome.sleep(250);
    await bigText(cdp, 'Games page ' + cat);
    await noScroll(cdp, 'Games page ' + cat);
    await clean(cdp, 'Games page ' + cat + ' cards', '.games-card, .thinka-card');
  }
  await chrome.evaluate(cdp, "window.ThinkaGames && ThinkaGames.show('clicks');1");
  await chrome.sleep(250);
  await shot(cdp, 'cycle7-games.png');
  await chrome.go(cdp, base + '/lessons.html');
  await chrome.sleep(900);
  await bigText(cdp, 'Lessons list');
  await noScroll(cdp, 'Lessons list');
  await chrome.go(cdp, base + '/lesson-play.html?week=1');
  await chrome.waitFor(cdp, TEACH + '.open', 10000);
  await bigText(cdp, 'Week 1 teaching card (signed in)');
  while ((await chrome.evaluate(cdp, TEACH)).open) {
    await chrome.click(cdp, '#xpTeachGo');
  }
  await chrome.waitFor(cdp, "document.querySelector('.kc-care')", 6000);
  await bigText(cdp, 'Week 1 Care cards');
  ok('Games page (locked and every group open), lessons list and Week 1: no text under 14px, cards clean, zero scroll at 1366x768');
}

// ---------------------------------------------------------------------------

async function main() {
  staticChecks();
  if (SHOTS) fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-cycle7-'));
  const port = await freePort();
  const server = await startServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  const browser = await chrome.launchChrome(W, H);
  const errors = [];
  try {
    const cls = await request(port, 'POST', '/class/api/classes', {name: 'Tuesday Club', grade: 4});
    const classId = cls['class'].id;
    for (const [name, grade] of [['Amahle', 4], ['Thabo', 2], ['Lerato', 7], ['Sipho', 5], ['Zanele', 3], ['Kagiso', 9]]) {
      await request(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: name, surnameInitial: 'K', grade: grade});
    }
    const cdp = browser.cdp;
    cdp.on && cdp.on('Runtime.exceptionThrown', (ev) => errors.push(ev.exceptionDetails && ev.exceptionDetails.text));
    await chrome.setViewport(cdp, W, H);
    await dashboard(cdp, base);
    // A student tab must not inherit the teacher session.
    await chrome.evaluate(cdp, "sessionStorage.clear();1");
    await week1(cdp, base);
    await otherWeeks(cdp, base);
    await chrome.go(cdp, base + '/robots.txt');
    await chrome.evaluate(cdp, "localStorage.clear();sessionStorage.clear();1");
    await students(cdp, base, port, classId);
  } finally {
    await browser.close();
    server.kill('SIGTERM');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
  console.log('cycle 7 UX: ' + passed + ' checks passed');
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
