#!/usr/bin/env node
/**
 * Teacher-controlled lessons and Week 1 "education then games", in headless
 * Chromium at 1366x768.
 *
 *   1. Default student view: lessons.html and index.html show Week 1 only.
 *      No Week 2–8 cards, no locked teasers, padlocks or "coming soon".
 *   2. A student who types lesson-play.html?week=2 or ?week=5 lands back on
 *      lessons.html, and the locked lesson never draws.
 *   3. The Teacher Dashboard's "Weeks open" control opens Week 2 and
 *      Week 3 (and closes Week 3 again), on a single laptop (localStorage)
 *      and on the class hub (build/serve.py → class_api.py → class_sync.js),
 *      while Weeks 4–8 stay hidden.
 *   4. Teacher view (teacher code in a masked text box, never
 *      type="password") previews any week, with a "Teacher preview" badge on
 *      the card and in the lesson.
 *   5. Week 1 opens on Knowing Your Computer for Grades 1–3, 4–6 and 7–9:
 *      Look after it → Meet the parts → Quick check (jacaranda retry, fynbos
 *      success) → straight into the Fix-it Bench, with a review button there.
 *   6. lessons.html: one primary "Start lesson" per open week; no "Start
 *      practice" / "Finished early?" shortcut past the explainer.
 *   7. No page scroll and no "facilitator" on the affected screens.
 *
 * Run: CHROME=<headless shell> node build/test_lesson_gating.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const {spawn} = require('child_process');
const chrome = require('./chrome_cdp');

const ROOT = path.join(__dirname, '..');
const W = 1366;
const H = 768;
const SHOTS = process.env.THINKA_SHOTS || path.join(os.tmpdir(), 'thinka-shots');
const ALL = '[1,2,3,4,5,6,7,8]';

let passed = 0;
function ok(msg) {
  passed++;
  console.log('ok  ' + msg);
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

function waitUp(port, urlPath) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    (function poll() {
      http.get({host: '127.0.0.1', port, path: urlPath}, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          resolve();
        } else if (Date.now() - start > 10000) {
          reject(new Error('server answered ' + res.statusCode));
        } else {
          setTimeout(poll, 60);
        }
      }).on('error', () => {
        if (Date.now() - start > 10000) {
          reject(new Error('server did not start'));
        } else {
          setTimeout(poll, 60);
        }
      });
    })();
  });
}

function api(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request({
      host: '127.0.0.1', port, path: urlPath, method,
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

function startStatic(port) {
  const proc = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: path.join(ROOT, 'appengine'), stdio: 'ignore',
  });
  return waitUp(port, '/lessons.html').then(() => proc);
}

function startHub(port, dataDir) {
  const proc = spawn('python3', [path.join(ROOT, 'build', 'serve.py'), '--bind', '127.0.0.1', '--port', String(port),
    '--root', path.join(ROOT, 'appengine')], {
    cwd: ROOT,
    env: Object.assign({}, process.env, {
      PYTHONUNBUFFERED: '1', THINKA_DATA_DIR: dataDir, THINKA_UPDATE_API: 'http://127.0.0.1:9/none',
      THINKA_UPDATE_CODELOAD: 'http://127.0.0.1:9/none',
    }),
    stdio: 'ignore',
  });
  return waitUp(port, '/class/api/ping').then(() => proc);
}

// ---------------------------------------------------------------------------
// In-page helpers.

const ERRORS = 'window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e)+" @ "+(e.filename||"").replace(/^.*\\//,"")+":"+(e.lineno||""));});' +
  // Leak watch: did any lesson content ever draw in #xpRoot on a page that
  // should have gone back to lessons.html?
  'if(/lesson-play\\.html$/.test(location.pathname)){document.addEventListener("DOMContentLoaded",function(){' +
  'var r=document.getElementById("xpRoot");if(!r)return;new MutationObserver(function(){if(r.children.length){try{sessionStorage.setItem("__leak",location.search);}catch(e){}}})' +
  '.observe(r,{childList:true});});}';

async function noScroll(cdp, label) {
  const dims = await chrome.evaluate(cdp, '({h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth})');
  assert.ok(dims.h <= H + 1 && dims.w <= W + 1, label + ' scrolls: ' + JSON.stringify(dims));
}

async function noFacilitator(cdp, label) {
  const text = await chrome.evaluate(cdp, 'document.body.innerText');
  assert.doesNotMatch(text, /facilitator/i, label + ' says "facilitator"');
}

async function noErrors(cdp, label) {
  const errs = await chrome.evaluate(cdp, 'window.__errs || []');
  assert.deepStrictEqual(errs, [], label + ' threw: ' + errs.join(' | '));
}

async function noPasswordBoxes(cdp, label) {
  const n = await chrome.evaluate(cdp, 'document.querySelectorAll(\'input[type="password"]\').length');
  assert.strictEqual(n, 0, label + ' has a password box');
}

async function seed(cdp, base, js) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, '(function(){' + js + '})();1');
}

const SCENE = "document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene')";

async function shot(cdp, name) {
  fs.mkdirSync(SHOTS, {recursive: true});
  await chrome.evaluate(cdp, "(function(){var b=document.getElementById('thinkaBadgeToast');if(b)b.hidden=true;return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

/** The weeks a student can see on lessons.html, from the cards on screen. */
function visibleWeeks(cdp) {
  return chrome.evaluate(cdp, `Array.prototype.map.call(document.querySelectorAll('.lesson-card[data-week]'), function(c){
    return Number(c.getAttribute('data-week'));}).sort(function(a,b){return a-b;})`);
}

async function lessonsShows(cdp, weeks, label) {
  await chrome.waitFor(cdp, "document.body.getAttribute('data-visible-weeks') === " + JSON.stringify(weeks.join(',')), 12000);
  assert.deepStrictEqual(await visibleWeeks(cdp), weeks, label);
  const text = await chrome.evaluate(cdp, 'document.body.innerText');
  for (let week = 2; week <= 8; week++) {
    if (weeks.indexOf(week) === -1) {
      assert.doesNotMatch(text, new RegExp('Week ' + week + '\\b'), label + ': Week ' + week + ' must not appear at all');
    }
  }
  assert.doesNotMatch(text, /coming soon|locked/i, label + ': no locked or "coming soon" cards');
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelectorAll('.is-soon, .lesson-lock, [data-locked]').length"), 0,
      label + ': no locked teaser cards');
}

/** Exactly one primary Start lesson per open week, straight to its explainer. */
async function oneStartPerCard(cdp, label) {
  const cards = await chrome.evaluate(cdp, `Array.prototype.map.call(document.querySelectorAll('.lesson-card[data-week]'), function(c){
    var links = Array.prototype.map.call(c.querySelectorAll('a, button'), function(el){
      var r = el.getBoundingClientRect();
      return {text: el.textContent.trim(), href: el.getAttribute('href') || '', cls: el.className, shown: r.width > 0 && r.height > 0};
    }).filter(function(l){ return l.shown; });
    return {week: Number(c.getAttribute('data-week')), links: links};
  })`);
  assert.ok(cards.length >= 1, label + ': at least one card');
  cards.forEach((card) => {
    const plays = card.links.filter((l) => /lesson-play\.html/.test(l.href) || /arcade|maze|bonus|part=exercise/.test(l.href));
    assert.strictEqual(plays.length, 1, label + ' Week ' + card.week + ': one way into the lesson, got ' + JSON.stringify(plays));
    assert.strictEqual(plays[0].text, 'Start lesson', label + ' Week ' + card.week);
    assert.match(plays[0].cls, /lesson-go/);
    assert.strictEqual(plays[0].href, 'lesson-play.html?week=' + card.week + '&band=' + plays[0].href.split('band=')[1]);
    assert.doesNotMatch(plays[0].href, /part=exercise/);
    card.links.forEach((l) => {
      assert.doesNotMatch(l.text, /Start practice|Finished early|^Practise$|Keep going|Next mazes/, label + ' Week ' + card.week + ' shortcut: ' + l.text);
    });
  });
}

// ---------------------------------------------------------------------------
// 1, 2, 6, 7: default student view on a single laptop.

async function defaultStudent(cdp, base) {
  await seed(cdp, base, 'localStorage.clear(); sessionStorage.clear();');
  await chrome.go(cdp, base + '/lessons.html');
  await lessonsShows(cdp, [1], 'default lessons.html');
  await oneStartPerCard(cdp, 'default lessons.html');
  await noScroll(cdp, 'lessons.html');
  await noFacilitator(cdp, 'lessons.html');
  await noErrors(cdp, 'lessons.html');
  await shot(cdp, 'gating-lessons-default.png');

  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.getElementById('featuredName') && document.getElementById('thinkaPlayNow')");
  const hub = await chrome.evaluate(cdp, `({name: document.getElementById('featuredName').textContent,
    href: document.getElementById('thinkaPlayNow').getAttribute('href'), text: document.body.innerText})`);
  assert.strictEqual(hub.name, 'Week 1 · Knowing Your Computer');
  assert.match(hub.href, /^lesson-play\.html\?week=1&/);
  assert.doesNotMatch(hub.text, /Week [2-8]\b/, 'the hub shows no later week');
  await noScroll(cdp, 'index.html');
  await noFacilitator(cdp, 'index.html');
  await noErrors(cdp, 'index.html');
  ok('default student view: lessons.html and index.html show Week 1 only (no Week 2–8 cards, teasers, padlocks or "coming soon"); one Start lesson; no scroll');

  for (const url of ['/lesson-play.html?week=2', '/lesson-play.html?week=5', '/lesson-play.html?week=2&band=intermediate',
    '/lesson-play.html?week=8&band=senior&part=exercise']) {
    await seed(cdp, base, 'sessionStorage.clear();');
    await chrome.go(cdp, base + url);
    await chrome.waitFor(cdp, "/lessons\\.html$/.test(location.pathname) && document.body.getAttribute('data-visible-weeks') === '1'", 10000);
    const after = await chrome.evaluate(cdp, `({path: location.pathname, leak: sessionStorage.getItem('__leak'),
      week1: !!document.querySelector('.lesson-card[data-week="1"]')})`);
    assert.deepStrictEqual(after, {path: '/lessons.html', leak: null, week1: true}, url + ' goes back to lessons.html without drawing the lesson');
    await noErrors(cdp, url);
  }
  ok('direct URLs to closed weeks (?week=2, ?week=5, ?week=2&band=…, ?week=8&part=exercise) land on lessons.html before any lesson content draws');
}

// ---------------------------------------------------------------------------
// 3a. Teacher Dashboard on a single laptop (no Start Class): localStorage.

async function teacherGate(cdp) {
  await chrome.waitFor(cdp, "!document.getElementById('liveGate').hidden && document.getElementById('liveGateCode')", 8000);
  const box = await chrome.evaluate(cdp, "({type: document.getElementById('liveGateCode').getAttribute('type'), ac: document.getElementById('liveGateCode').getAttribute('autocomplete')})");
  assert.deepStrictEqual(box, {type: 'text', ac: 'off'}, 'the teacher code box is a masked text box with autocomplete off');
  await chrome.evaluate(cdp, "(function(){var i=document.getElementById('liveGateCode');i.value='thinka';i.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('liveGateGo').click();return 1;})()");
  await chrome.waitFor(cdp, "document.getElementById('liveGate').hidden && document.querySelectorAll('.live-week-pill').length === 8", 8000);
}

async function pills(cdp) {
  return chrome.evaluate(cdp, `Array.prototype.map.call(document.querySelectorAll('.live-week-pill'), function(p){
    return p.getAttribute('aria-pressed') === 'true' ? 1 : 0;}).join('')`);
}

async function clickPill(cdp, week) {
  await chrome.evaluate(cdp, "document.querySelector('.live-week-pill[data-week=\"" + week + "\"]').click();1");
}

async function standaloneDashboard(cdp, base) {
  await seed(cdp, base, 'localStorage.clear(); sessionStorage.clear();');
  await chrome.go(cdp, base + '/live.html');
  await teacherGate(cdp);
  assert.strictEqual(await pills(cdp), '10000000', 'Week 1 open by default');
  const strip = await chrome.evaluate(cdp, `({title: document.getElementById('liveWeeksTitle').textContent,
    w1: document.querySelector('.live-week-pill[data-week="1"]').getAttribute('aria-disabled')})`);
  assert.deepStrictEqual(strip, {title: 'Weeks open', w1: 'true'});
  await noScroll(cdp, 'live.html (single laptop)');
  await noPasswordBoxes(cdp, 'live.html');
  await clickPill(cdp, 2);
  await clickPill(cdp, 3);
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaOpenWeeks') === '[1,2,3]'");
  assert.strictEqual(await pills(cdp), '11100000');
  assert.match(await chrome.evaluate(cdp, "document.getElementById('liveWeeksNote').textContent"), /Weeks 1, 2, 3/);
  await shot(cdp, 'gating-live-single-laptop.png');
  await clickPill(cdp, 1);
  assert.strictEqual(await pills(cdp), '11100000', 'Week 1 cannot be closed');
  await noErrors(cdp, 'live.html (single laptop)');

  // A student on this laptop (the Teacher locked the dashboard).
  await seed(cdp, base, 'sessionStorage.clear();');
  await chrome.go(cdp, base + '/lessons.html');
  await lessonsShows(cdp, [1, 2, 3], 'after opening Weeks 2 and 3');
  await oneStartPerCard(cdp, 'Weeks 1–3 open');
  await noScroll(cdp, 'lessons.html with three weeks');
  await shot(cdp, 'gating-lessons-weeks-1-3.png');
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.getElementById('featuredName').textContent === 'Week 3 · Keyboard'", 6000);
  await chrome.go(cdp, base + '/lesson-play.html?week=2&band=foundation&fast=1&stay=1');
  await chrome.waitFor(cdp, "document.getElementById('xpRoot') && document.getElementById('xpRoot').children.length > 0", 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "location.pathname + '|' + !!document.getElementById('xpPreview')"), '/lesson-play.html|false',
      'an open week plays for a student, with no preview badge');
  await chrome.go(cdp, base + '/lesson-play.html?week=4&band=foundation');
  await chrome.waitFor(cdp, "/lessons\\.html$/.test(location.pathname)", 8000);
  ok('single laptop: the dashboard pills open Weeks 2 and 3 (saved in localStorage); students see Weeks 1–3 on lessons.html, Week 3 on the hub, Week 2 plays, Week 4 still goes back');

  await chrome.go(cdp, base + '/live.html');
  await teacherGate(cdp);
  await clickPill(cdp, 3);
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaOpenWeeks') === '[1,2]'");
  await seed(cdp, base, 'sessionStorage.clear();');
  await chrome.go(cdp, base + '/lessons.html');
  await lessonsShows(cdp, [1, 2], 'after closing Week 3');
  ok('single laptop: closing Week 3 on the dashboard hides it from students again');
}

// ---------------------------------------------------------------------------
// 4. Teacher view and Teacher preview.

async function teacherPreview(cdp, base) {
  await seed(cdp, base, "localStorage.clear(); sessionStorage.clear(); localStorage.setItem('thinkaOpenWeeks', '[1,2]');");
  await chrome.go(cdp, base + '/lessons.html');
  await lessonsShows(cdp, [1, 2], 'before Teacher view');
  await chrome.click(cdp, '#lessonTeacherBtn');
  await chrome.waitFor(cdp, "document.getElementById('thinkaCodeInput')");
  const box = await chrome.evaluate(cdp, `(function(){var b=document.getElementById('thinkaCodeInput');
    return {type: b.getAttribute('type'), ac: b.getAttribute('autocomplete'), lp: b.getAttribute('data-lpignore'), form: !!b.closest('form')};})()`);
  assert.deepStrictEqual(box, {type: 'text', ac: 'off', lp: 'true', form: false}, 'masked text box, no autofill, no form');
  await noPasswordBoxes(cdp, 'lessons.html Teacher view dialog');
  await chrome.evaluate(cdp, "(function(){var b=document.getElementById('thinkaCodeInput');b.value='nope';document.getElementById('thinkaCodeOk').click();return 1;})()");
  assert.strictEqual(await chrome.evaluate(cdp, "document.getElementById('thinkaCodeMsg').textContent"), 'Not that code. Try again.');
  await chrome.evaluate(cdp, "(function(){var b=document.getElementById('thinkaCodeInput');b.value='thinka';document.getElementById('thinkaCodeOk').click();return 1;})()");
  await chrome.waitFor(cdp, "document.body.getAttribute('data-visible-weeks') === '1,2,3,4,5,6,7,8'");
  const view = await chrome.evaluate(cdp, `({
    bar: document.getElementById('lessonTeacherText').textContent,
    w5: document.querySelector('.lesson-card[data-week="5"] .lesson-flag').textContent,
    w2: document.querySelector('.lesson-card[data-week="2"] .lesson-flag').textContent,
    w1: document.querySelector('.lesson-card[data-week="1"] .lesson-flag').textContent,
    previews: document.querySelectorAll('.lesson-card.is-preview').length
  })`);
  assert.deepStrictEqual(view, {bar: 'Students see Weeks 1, 2. Cards marked Teacher preview are hidden from students.',
    w5: 'Teacher preview', w2: 'Open to students', w1: 'Open to students', previews: 6});
  await noScroll(cdp, 'lessons.html Teacher view (all eight weeks)');
  await shot(cdp, 'gating-lessons-teacher-view.png');
  // One-click open right on the card (single laptop), then close it again.
  await chrome.evaluate(cdp, "document.querySelector('[data-toggle-week=\"4\"]').click();1");
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaOpenWeeks') === '[1,2,4]'");
  await chrome.evaluate(cdp, "document.querySelector('[data-toggle-week=\"4\"]').click();1");
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaOpenWeeks') === '[1,2]'");
  ok('Teacher view: the teacher code (masked text box, never type="password") shows all eight weeks, "Open to students" vs "Teacher preview" on each card, one-click open/close, no scroll');

  const href = await chrome.evaluate(cdp, "document.querySelector('.lesson-card[data-week=\"5\"] a.lesson-go').getAttribute('href')");
  await chrome.go(cdp, base + '/' + href + '&fast=1&stay=1');
  await chrome.waitFor(cdp, "document.getElementById('xpPreview') && document.getElementById('xpRoot').children.length > 0", 12000);
  const badge = await chrome.evaluate(cdp, `(function(){var b=document.getElementById('xpPreview');var r=b.getBoundingClientRect();
    return {path: location.pathname, text: b.textContent, shown: r.width > 0 && r.height > 0 && r.bottom <= innerHeight && r.top >= 0};})()`);
  assert.deepStrictEqual(badge, {path: '/lesson-play.html', text: 'Teacher previewStudents cannot see Week 5 yet', shown: true});
  await noPasswordBoxes(cdp, 'lesson-play.html Teacher preview');
  await noErrors(cdp, 'lesson-play.html Teacher preview');
  await shot(cdp, 'gating-teacher-preview-week5.png');
  await chrome.go(cdp, base + '/lesson-play.html?week=2&band=foundation&fast=1&stay=1');
  await chrome.waitFor(cdp, "document.getElementById('xpRoot').children.length > 0", 10000);
  assert.strictEqual(await chrome.evaluate(cdp, "!!document.getElementById('xpPreview')"), false, 'no badge on a week students can see');
  ok('Teacher preview: Week 5 (closed to students) plays with a "Teacher preview" badge in the lesson; open weeks show no badge');

  await chrome.go(cdp, base + '/lessons.html');
  await chrome.click(cdp, '#lessonTeacherBtn');
  await lessonsShows(cdp, [1, 2], 'after leaving Teacher view');
  await chrome.go(cdp, base + '/lesson-play.html?week=5');
  await chrome.waitFor(cdp, "/lessons\\.html$/.test(location.pathname)", 8000);
  ok('leaving Teacher view puts this tab back to the student view: Week 5 goes back to lessons.html');
}

// ---------------------------------------------------------------------------
// 5, 7. Week 1 education first, for all three grade bands.

const BANDS = [
  {grade: 2, band: 'foundation', parts: 5, flow: 0, label: 'Grades 1–3', practise: 'hunt1'},
  {grade: 5, band: 'intermediate', parts: 5, flow: 4, label: 'Grades 4–6', practise: 'tickets'},
  {grade: 8, band: 'senior', parts: 4, flow: 5, label: 'Grades 7–9', practise: 'tickets'},
];

async function weekOne(cdp, base, spec) {
  const ev = (x) => chrome.evaluate(cdp, x);
  await seed(cdp, base, 'localStorage.clear(); sessionStorage.clear();');
  // From the lessons card, like a child: Start lesson always begins at the start.
  await chrome.go(cdp, base + '/lessons.html');
  await lessonsShows(cdp, [1], spec.label + ' lessons');
  await chrome.evaluate(cdp, "document.querySelector('.band-pick[data-band=\"" + spec.band + "\"]').click();1");
  const start = await ev("document.querySelector('.lesson-card[data-week=\"1\"] a.lesson-go').getAttribute('href')");
  assert.strictEqual(start, 'lesson-play.html?week=1&band=' + spec.band);
  await chrome.go(cdp, base + '/' + start + '&grade=' + spec.grade + '&fast=1&stay=1');

  // Step 1: welcome and gentle care.
  await chrome.waitFor(cdp, SCENE + " === 'care' && document.querySelector('.kc-care')", 12000);
  // Cycle 8: one focused beat. The big question sits right above four Bright
  // Toybox WebP pictures ("This is a computer" is its own Teach card).
  const young = spec.band === 'foundation';
  const first = await ev(`({bench: !!document.querySelector('.bn-app'), title: document.querySelector('.kc-title').textContent,
    prompt: document.getElementById('kcPrompt').textContent, care: Array.prototype.map.call(document.querySelectorAll(${JSON.stringify(young ? '.kc-care .kc-care-tap' : '.kc-care b')}), function(b){return b.textContent;}),
    art: document.querySelectorAll('.kc-care img[src^="lessons/art/w1/"], .kc-care svg').length,
    next: document.getElementById('kcNextParts') ? document.getElementById('kcNextParts').textContent : '',
    disabled: document.getElementById('kcNextParts') ? document.getElementById('kcNextParts').disabled : false,
    now: document.querySelector('.kc-steps .xp-step.is-now').textContent})`);
  if (young) {
    assert.deepStrictEqual(first, {bench: false, title: 'Knowing Your Computer', prompt: 'Clean, dry hands',
      care: ['Tap'], art: 1, next: '', disabled: false, now: '1Care cards'}, spec.label + ' opens on one care idea');
  } else {
    assert.deepStrictEqual(first, {bench: false, title: 'Knowing Your Computer', prompt: 'Tap each picture!',
      care: ['Clean, dry hands', 'No food or drinks', 'Carry with two hands', 'Press keys gently'], art: 4,
      next: 'Next: Meet the parts →', disabled: true, now: '1Care cards'}, spec.label + ' opens on Knowing Your Computer, not the bench');
  }
  await noScroll(cdp, spec.label + ' step 1');
  await noFacilitator(cdp, spec.label + ' step 1');
  await shot(cdp, 'gating-w1-' + spec.grade + '-1-care.png');
  if (young) {
    for (let i = 0; i < 4; i++) {
      await ev("document.querySelector('.kc-care').click();1");
      await chrome.sleep(220);
    }
  } else {
    await ev("document.querySelectorAll('.kc-care').forEach(function(b){b.click();});1");
    await chrome.waitFor(cdp, "!document.getElementById('kcNextParts').disabled");
    assert.strictEqual(await ev("document.getElementById('kcCareCount').textContent"), '4 of 4');
    await ev("document.getElementById('kcNextParts').click();1");
  }

  // Step 2: tap to discover the parts.
  if (young) {
    await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelector('.kc-care')", 8000);
    await noScroll(cdp, spec.label + ' step 2');
    await shot(cdp, 'gating-w1-' + spec.grade + '-2-parts.png');
    for (let i = 0; i < 5; i++) {
      await ev("document.querySelector('.kc-care').click();1");
      await chrome.sleep(220);
    }
    await chrome.waitFor(cdp, SCENE + " === 'check'", 8000);
  } else {
  await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelector('.kc-laptop')", 8000);
  const hot = await ev("document.querySelectorAll('.kc-laptop .kc-hot:not(.kc-hot--twin)').length");
  const pillsN = await ev("document.querySelectorAll('.kc-pill').length");
  assert.strictEqual(hot, spec.parts, spec.label + ' laptop hotspots');
  assert.strictEqual(pillsN, spec.parts, spec.label + ' part pills');
  // Tap three parts on the laptop picture itself (real mouse clicks).
  const ids = await ev("Array.prototype.map.call(document.querySelectorAll('.kc-pill'), function(p){return p.getAttribute('data-part');})");
  for (const id of ids.slice(0, 3)) {
    const c = await ev(`(function(){var g=document.querySelector('.kc-laptop .kc-hot[data-part="${id}"] .kc-hit');var r=g.getBoundingClientRect();
      return {x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, 14))};})()`);
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await cdp.send('Input.dispatchMouseEvent', {type, x: c.x, y: c.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1});
    }
    await chrome.sleep(60);
  }
  const three = await ev(`({count: document.getElementById('kcCount').textContent, side: document.getElementById('kcFound').textContent,
    info: document.querySelector('.kc-info-name').textContent, job: document.querySelector('.kc-info-job').textContent,
    ready: document.getElementById('kcReady').disabled, found: document.querySelectorAll('.kc-pill.is-found').length,
    cheer: document.getElementById('kcSub').textContent})`);
  assert.strictEqual(three.count, '3 / ' + spec.parts + ' explored');
  assert.strictEqual(three.side, '3 / ' + spec.parts + ' explored');
  assert.strictEqual(three.found, 3);
  assert.strictEqual(three.ready, true, 'Ready waits until every part is explored');
  assert.match(three.cheer, /^You found the /);
  assert.ok(three.info && three.job, 'the info card names the part and its job');
  await noScroll(cdp, spec.label + ' step 2');
  await shot(cdp, 'gating-w1-' + spec.grade + '-2-parts.png');
  await ev("document.querySelectorAll('.kc-pill').forEach(function(p){p.click();});1");
  await chrome.waitFor(cdp, "!document.getElementById('kcReady').disabled");
  if (spec.flow) {
    assert.strictEqual(await ev("document.getElementById('kcReady').textContent"), 'Next: How it thinks →');
    await ev("document.getElementById('kcReady').click();1");
    await chrome.waitFor(cdp, "document.querySelectorAll('.kc-flow-card').length === " + spec.flow);
    const flow = await ev("Array.prototype.map.call(document.querySelectorAll('.kc-flow-card b'), function(b){return b.textContent;})");
    if (spec.band === 'intermediate') {
      assert.deepStrictEqual(flow.slice().sort(), ['Brain (processor)', 'Input', 'Memory', 'Output'], 'Grades 4–6: input → brain and memory → output');
    } else {
      assert.deepStrictEqual(flow.slice().sort(), ['Input', 'Output', 'Processing (CPU)', 'RAM (short-term memory)', 'Storage (SSD)'],
          'Grades 7–9: input → processing (CPU) → output, RAM and storage');
    }
    await noScroll(cdp, spec.label + ' step 2 flow');
    await ev("document.querySelectorAll('.kc-flow-card').forEach(function(p){p.click();});1");
    await chrome.waitFor(cdp, "!document.getElementById('kcReady').disabled && document.querySelector('.kc-flow.is-flowing')");
    await shot(cdp, 'gating-w1-' + spec.grade + '-2-flow.png');
  }
  assert.strictEqual(await ev("document.getElementById('kcReady').textContent"), 'Ready for a quick check →');
  await ev("document.getElementById('kcReady').click();1");
  }

  // Step 3: quick check. Wrong is jacaranda (never red), right is fynbos.
  await chrome.waitFor(cdp, SCENE + " === 'check' && document.querySelector('.kc-option')", 8000);
  const checks = await ev("ThinkaBasics.checksFor('" + spec.band + "')");
  assert.ok(checks.length >= 2 && checks.length <= 3);
  assert.strictEqual(await ev("document.getElementById('kcPrompt').textContent"),
      spec.grade <= 3 ? 'Which part moves the arrow?' : 'Tap the part that moves the little arrow on the screen!');
  const wrongId = checks[0].options.filter((id) => id !== checks[0].answer)[0];
  await ev("document.querySelector('.kc-option[data-answer=\"" + wrongId + "\"]').click();1");
  const wrong = await ev(`(function(){var b=document.querySelector('.kc-option.is-wrong');var r=document.getElementById('kcRetry');
    return {border: getComputedStyle(b).borderTopColor, retryBorder: getComputedStyle(r).borderTopColor, retryText: getComputedStyle(r).color,
      words: r.textContent, sub: getComputedStyle(document.getElementById('kcSub')).color, right: !!document.querySelector('.kc-option.is-right')};})()`);
  assert.strictEqual(wrong.border, 'rgb(139, 108, 246)', 'a wrong tap is jacaranda #8B6CF6');
  assert.strictEqual(wrong.retryBorder, 'rgb(139, 108, 246)', 'the retry hint is jacaranda');
  assert.match(wrong.words, /Try again!$/);
  assert.strictEqual(wrong.right, false);
  [wrong.border, wrong.retryText, wrong.sub].forEach((colour) => {
    const [r, g, b] = colour.match(/\d+/g).map(Number);
    assert.ok(!(r > 180 && g < 110 && b < 110), 'never red: ' + colour);
  });
  await noScroll(cdp, spec.label + ' step 3');
  await shot(cdp, 'gating-w1-' + spec.grade + '-3-check-retry.png');
  for (let i = 0; i < checks.length; i++) {
    await chrome.waitFor(cdp, "document.getElementById('kcCheck').getAttribute('data-question') === '" + (i + 1) +
        "' && !document.querySelector('.kc-option.is-right')", 6000);
    await ev("document.querySelector('.kc-option[data-answer=\"" + checks[i].answer + "\"]').click();1");
    const right = await ev(`({border: getComputedStyle(document.querySelector('.kc-option.is-right')).borderTopColor,
      retry: getComputedStyle(document.getElementById('kcRetry')).borderTopColor})`);
    assert.deepStrictEqual(right, {border: 'rgb(31, 164, 99)', retry: 'rgb(31, 164, 99)'}, 'a right tap is fynbos #1FA463');
  }
  await chrome.waitFor(cdp, "!document.getElementById('kcDone').hidden", 6000);
  assert.strictEqual(await ev("document.getElementById('kcDoneText').textContent"),
      'Now you know your computer — let\'s help Thinka Bot fix one on the Fix-it Bench!');
  await noScroll(cdp, spec.label + ' celebration');
  await shot(cdp, 'gating-w1-' + spec.grade + '-4-done.png');
  await ev("(function(){var b=document.getElementById('kcGoBench'); if (b) b.click(); return 1;})()");

  // Straight into the Fix-it Bench (Grades 1–3: Thinka Bot's Fix-it Shop),
  // with a quiet way back to the parts.
  const firstBench = spec.grade <= 3 ? 'shop-milo' : 'open';
  await chrome.waitFor(cdp, SCENE + " === '" + firstBench + "' && document.querySelector(" +
      JSON.stringify(spec.grade <= 3 ? '.bs-app .bs-part' : '.bn-app [data-screw]') + ")", 10000);
  const bench = await ev(`({title: document.querySelector('.bn-title').textContent, prompt: document.getElementById('bnPrompt').textContent,
    basics: document.body.classList.contains('is-basics'), review: document.getElementById('bnReview').textContent})`);
  assert.deepStrictEqual(bench, spec.grade <= 3 ?
    {title: 'Fix-it Shop', prompt: 'Which part shows pictures?', basics: false, review: 'Computer parts'} :
    {title: 'Fix-it Bench', prompt: 'Drag the ' + (spec.grade >= 7 ? 4 : 2) + ' screws into the tray to open the laptop!',
      basics: false, review: 'Computer parts'});
  await noScroll(cdp, spec.label + ' Fix-it Bench');
  await noFacilitator(cdp, spec.label + ' Fix-it Bench');
  const hudFits = await ev("(function(){var h=document.querySelector('.bn-hud');return h.scrollWidth <= h.clientWidth + 1 && document.getElementById('bnHelp').getBoundingClientRect().right <= innerWidth;})()");
  assert.strictEqual(hudFits, true, 'the review button keeps the bench HUD on one line');
  await shot(cdp, 'gating-w1-' + spec.grade + '-5-bench.png');
  await ev("document.getElementById('bnReview').click();1");
  await chrome.waitFor(cdp, "document.getElementById('kcReview') && document.querySelectorAll('#kcReview .kc-pill').length === " + spec.parts);
  await ev("document.querySelector('#kcReview .kc-pill').click();1");
  assert.match(await ev("document.getElementById('kcFoundR').textContent"), /^1 \/ \d explored$/);
  await noScroll(cdp, spec.label + ' parts review');
  await ev("document.getElementById('kcReviewClose').click();1");
  await chrome.waitFor(cdp, "!document.getElementById('kcReview') && " + SCENE + " === '" + firstBench + "'");
  await noErrors(cdp, spec.label + ' Week 1');
  // Exercise afterwards: Grades 1–3 the Workshop Hunt, Grades 4–9 bench jobs.
  const practise = await ev("ThinkaModules.basics.exercise('" + spec.band + "', " + spec.grade + ")[0].id");
  assert.strictEqual(practise, spec.practise);
  ok(spec.label + ' Week 1: Knowing Your Computer first (Care cards → ' + spec.parts + ' parts' +
      (spec.flow ? ' → ' + spec.flow + ' input/processing/output cards' : '') +
      ' → quick check with a jacaranda retry and fynbos success → "Awesome!") then straight into the ' +
      (spec.grade <= 3 ? 'Fix-it Shop' : 'Fix-it Bench') + ', with a Computer parts review; no scroll');
}

async function weekOneAlways(cdp, base) {
  // The explainer is the only way in from the lessons card; replaying from
  // the card (explainer not finished yet) always opens on Look after it.
  await seed(cdp, base, 'localStorage.clear(); sessionStorage.clear();');
  await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=5&fast=1&stay=1');
  await chrome.waitFor(cdp, SCENE + " === 'care'", 10000);
  await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=5&fast=1&stay=1');
  await chrome.waitFor(cdp, SCENE + " === 'care'", 10000);
  ok('Week 1 always opens on Knowing Your Computer (never straight into the bench) until the explainer is finished');
}

// ---------------------------------------------------------------------------
// 3b. Class hub: the dashboard saves to the class, students follow by sync.

async function signIn(cdp, className, studentName) {
  await chrome.waitFor(cdp, "document.body && (document.body.innerText.indexOf('Your class') !== -1 || document.body.innerText.indexOf('Tap your name') !== -1)", 10000);
  const onClass = await chrome.evaluate(cdp, "document.body.innerText.indexOf('Your class') !== -1");
  if (onClass) {
    await chrome.clickText(cdp, '[data-class]', className);
  }
  await chrome.waitFor(cdp, "document.body.innerText.indexOf(" + JSON.stringify(studentName) + ") !== -1");
  await chrome.clickText(cdp, '[data-student]', studentName);
  await chrome.waitFor(cdp, "document.getElementById('whoYes')");
  await chrome.click(cdp, '#whoYes');
  await chrome.waitFor(cdp, "document.getElementById('thinkaDone')", 10000);
}

async function classHub(teacher, student, port) {
  const base = 'http://127.0.0.1:' + port;
  const made = await api(port, 'POST', '/class/api/classes', {name: 'Gating Grade 4', grade: 4, day: 'Monday'});
  assert.ok(made.ok, JSON.stringify(made));
  const classId = made['class'].id;
  assert.deepStrictEqual(made['class'].openWeeks, [1], 'a new class opens Week 1 only');
  await api(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: 'Ayanda', surnameInitial: 'B', grade: 4});

  // The student signs in on their own laptop: Week 1 only.
  await seed(student, base, 'localStorage.clear(); sessionStorage.clear();');
  await chrome.go(student, base + '/lessons.html');
  await signIn(student, 'Gating Grade 4', 'Ayanda');
  await chrome.go(student, base + '/lessons.html');
  await lessonsShows(student, [1], 'class hub student, before the Teacher opens anything');
  assert.strictEqual(await chrome.evaluate(student, "document.getElementById('lessonTeacherBtn').hidden"), true,
      'a signed-in child gets no Teacher view button');
  await noScroll(student, 'class hub lessons.html');

  // The Teacher opens Weeks 2 and 3 on the dashboard.
  await seed(teacher, base, 'localStorage.clear(); sessionStorage.clear();');
  await chrome.go(teacher, base + '/live.html');
  await teacherGate(teacher);
  await chrome.waitFor(teacher, "ThinkaLive.state().classId === " + JSON.stringify(classId), 8000);
  await chrome.waitFor(teacher, "/Gating Grade 4/.test(document.getElementById('liveWeeksNote').textContent)", 8000);
  await clickPill(teacher, 2);
  await chrome.waitFor(teacher, "/^Saved\\./.test(document.getElementById('liveWeeksNote').textContent)", 8000);
  await clickPill(teacher, 3);
  await chrome.waitFor(teacher, "/Weeks 1, 2, 3/.test(document.getElementById('liveWeeksNote').textContent) && /^Saved\\./.test(document.getElementById('liveWeeksNote').textContent)", 8000);
  assert.deepStrictEqual((await api(port, 'GET', '/class/api/classes/' + classId + '/weeks')).openWeeks, [1, 2, 3], 'saved on the class');
  assert.strictEqual(await pills(teacher), '11100000');
  await noScroll(teacher, 'live.html (class hub)');
  await noErrors(teacher, 'live.html (class hub)');
  await shot(teacher, 'gating-live-class-hub.png');

  // The student's open page follows within a today poll, no reload.
  await lessonsShows(student, [1, 2, 3], 'class hub student after Weeks 2 and 3 open');
  await oneStartPerCard(student, 'class hub student');
  assert.strictEqual(await chrome.evaluate(student, "localStorage.getItem('thinkaOpenWeeks')"), '[1,2,3]', 'class_sync copies the list to this laptop');
  const queued = await chrome.evaluate(student, "localStorage.getItem('thinkaSyncQueue') || ''");
  assert.doesNotMatch(queued, /thinkaOpenWeeks/, 'the open weeks are a class setting, never queued as child progress');
  await chrome.go(student, base + '/index.html');
  await chrome.waitFor(student, "document.getElementById('featuredName').textContent === 'Week 2 · Mouse and Trackpad' && /Week 3 · Keyboard/.test(document.getElementById('todayThen').textContent)", 10000);
  await chrome.go(student, base + '/lesson-play.html?week=4');
  await chrome.waitFor(student, "/lessons\\.html$/.test(location.pathname)", 8000);
  await chrome.go(student, base + '/lesson-play.html?week=3&fast=1&stay=1');
  await chrome.waitFor(student, "document.getElementById('xpRoot') && document.getElementById('xpRoot').children.length > 0", 12000);
  assert.strictEqual(await chrome.evaluate(student, 'location.pathname'), '/lesson-play.html');
  ok('class hub: Week 2 and Week 3 opened on the dashboard save to the class (class_api); the signed-in student\'s lessons.html updates by sync (class_sync), the hub features Week 3, Week 3 plays and Week 4 still goes back');

  // The Teacher closes Week 3: the student loses it on the next poll.
  await chrome.go(student, base + '/lessons.html');
  await lessonsShows(student, [1, 2, 3], 'before closing Week 3');
  await clickPill(teacher, 3);
  await chrome.waitFor(teacher, "/Weeks 1, 2 in a few/.test(document.getElementById('liveWeeksNote').textContent)", 8000);
  assert.deepStrictEqual((await api(port, 'GET', '/class/api/classes/' + classId + '/weeks')).openWeeks, [1, 2]);
  await lessonsShows(student, [1, 2], 'class hub student after Week 3 closes');
  await chrome.go(student, base + '/lesson-play.html?week=3');
  await chrome.waitFor(student, "/lessons\\.html$/.test(location.pathname)", 8000);
  ok('class hub: closing Week 3 on the dashboard hides it from the student again (Weeks 4–8 never showed)');

  // Starting a week's lesson opens it to the class.
  await api(port, 'POST', '/class/api/classes/' + classId + '/today', {term: 1, week: 4, part: 'hook', paused: false});
  assert.deepStrictEqual((await api(port, 'GET', '/class/api/classes/' + classId + '/weeks')).openWeeks, [1, 2, 4]);
  await chrome.go(teacher, base + '/live.html');
  await chrome.waitFor(teacher, "document.querySelectorAll('.live-week-pill').length === 8 && document.body.getAttribute('data-open-weeks') === '1,2,4'", 10000);
  ok('class hub: Start Today\'s Lesson for Week 4 opens Week 4 to the class too');
}

async function offlineDashboardFits(cdp, base) {
  await seed(cdp, base, 'localStorage.clear(); sessionStorage.clear();');
  await chrome.go(cdp, base + '/live.html');
  await teacherGate(cdp);
  await noScroll(cdp, 'live.html offline');
  await chrome.evaluate(cdp, "document.getElementById('liveWeeks').open = true; 1");
  const fits = await chrome.evaluate(cdp, `(function(){var s=document.getElementById('liveWeeks').getBoundingClientRect();
    var last=document.getElementById('liveOpenNext').getBoundingClientRect();return s.bottom <= innerHeight && last.right <= innerWidth && last.bottom <= innerHeight;})()`);
  assert.strictEqual(fits, true);
}

// ---------------------------------------------------------------------------

async function main() {
  const staticPort = await freePort();
  const hubPort = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-gating-'));
  let stat = null;
  let hub = null;
  let one = null;
  let two = null;
  try {
    stat = await startStatic(staticPort);
    hub = await startHub(hubPort, dataDir);
    one = await chrome.launchChrome(W, H);
    two = await chrome.launchChrome(W, H);
    for (const b of [one, two]) {
      await chrome.setViewport(b.cdp, W, H);
      await b.cdp.send('Page.addScriptToEvaluateOnNewDocument', {source: ERRORS});
    }
    const cdp = one.cdp;
    const base = 'http://127.0.0.1:' + staticPort;
    await defaultStudent(cdp, base);
    await standaloneDashboard(cdp, base);
    await offlineDashboardFits(cdp, base);
    await teacherPreview(cdp, base);
    for (const spec of BANDS) {
      await weekOne(cdp, base, spec);
    }
    await weekOneAlways(cdp, base);
    await classHub(one.cdp, two.cdp, hubPort);
    console.log('\n' + passed + ' lesson gating checks passed');
  } finally {
    if (one) await one.close();
    if (two) await two.close();
    if (stat) stat.kill('SIGKILL');
    if (hub) hub.kill('SIGKILL');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
