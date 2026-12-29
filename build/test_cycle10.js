#!/usr/bin/env node
/**
 * Cycle 10 checks: actionable empty states on the Teacher Dashboard,
 * Continue lesson on the Lessons card, no more Depot Bonus jobs, and every
 * Movie 2.0 drop-down option really applies.
 *
 * Node checks (no browser):
 *   - Lessons page source: Start lesson / Continue lesson / Keep going, the
 *     progress bar, a pageshow (bfcache) repaint and a progress signature;
 *     the player saves both parts' step counts and steps through browser
 *     history;
 *   - Depot Bonus: no stub files, no script tags, no Bonus shelf;
 *   - Movie 2.0: every background, actor and colour option in every block
 *     drop-down exists in the art the renderer draws.
 *
 * Browser checks at 1366x768 (serve.py with a fresh class):
 *   1. Lessons card: a signed-in Grade 4 child sees Start lesson; after
 *      starting Week 1 and moving to Step 3, browser Back steps back inside
 *      the lesson (review, answers kept) and then out to Lessons, where the
 *      card says Continue lesson with "Step 3 of 7 · Quick check" and a
 *      7-segment bar; a bfcache-style pageshow repaints a newer step;
 *      Continue lesson resumes at the exact step; a Practise step links with
 *      part=exercise; an unsigned (local) laptop behaves the same; Grades
 *      1–3 see the step name without a counter; no page scroll.
 *   2. Teacher Dashboard: with classes and none picked, Today's Class shows
 *      the classes as cards (name, children, week) that open the class, and
 *      an Add class card with an inline form; with no classes, the same
 *      space is an inline Create class form that really creates the class;
 *      an empty class shows an inline Add children form that really adds a
 *      child; an empty filter offers Show all; Activities and Settings offer
 *      the classes in place; Start with no class points at the cards;
 *      nothing scrolls, nothing is cut off.
 *   3. Movie 2.0: every option of every drop-down (backgrounds incl.
 *      Mountains, actors, colours, moves) on every level is pickable and
 *      changes the scene; old saved movies still load.
 *
 * Screenshots (THINKA_SHOTS): cycle10-today-classes.png,
 * cycle10-today-noclass.png, cycle10-today-emptyclass.png,
 * cycle10-activities-pick.png, cycle10-lessons-continue.png,
 * cycle10-lessons-practise.png, cycle10-movie2-mountains.png.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle10.js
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
const APP = path.join(ROOT, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const ONLY = process.env.CYCLE10_ONLY || '';
const W = 1366;
const H = 768;
const SCENE = "(document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene'))";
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

// ---------------------------------------------------------------------------
// Node checks.

function staticChecks() {
  const lessons = read('lessons/lessons.js');
  assert.match(lessons, /'Continue lesson'/);
  assert.match(lessons, /'Start lesson'/);
  assert.match(lessons, /thinkaResume_t1w/);
  assert.match(lessons, /addEventListener\('pageshow'/, 'Lessons repaints when Back restores it from the bfcache');
  assert.match(lessons, /progressSig/, 'the 1.5 s check notices new saved progress (class sync, other tabs)');
  const player = read('lessons/player.js');
  assert.match(player, /steps: \{\s*explainer:/, 'the resume record keeps both parts\' step counts');
  assert.match(player, /addEventListener\('popstate'/, 'browser Back steps inside the lesson');
  assert.match(player, /history\.pushState/);
  ok('Lessons source: Start lesson → Continue lesson from thinkaResume_t1wN, a pageshow (bfcache) repaint, a progress signature; the player keeps both parts\' step counts and steps through browser history');

  assert.ok(!fs.existsSync(path.join(APP, 'reboot/bonus-jobs.js')), 'bonus-jobs.js is gone');
  assert.ok(!fs.existsSync(path.join(APP, 'common/reboot_bonus.js')), 'reboot_bonus.js is gone');
  for (const page of ['lesson-play.html', 'bonus.html', 'arcade.html', 'reboot.html']) {
    assert.doesNotMatch(read(page), /reboot_bonus|bonus-jobs/, page);
  }
  assert.doesNotMatch(read('reboot/main.js'), /bonus-shelf|Bonus shelf|bootBonus/);
  assert.ok(fs.existsSync(path.join(APP, 'reboot.html')), 'the standalone Repair Shop game stays');
  ok('Depot Bonus jobs dropped for good: no stub files, no script tags, no Bonus shelf; the Repair Shop game stays');

  const live = read('live.js');
  const html = read('live.html');
  for (const id of ['liveClassCards', 'liveEmptyState', 'liveKidsAdd', 'liveActPick', 'liveSetPick']) {
    assert.match(html + live, new RegExp(id), 'dashboard has ' + id);
  }
  assert.doesNotMatch(live + html, /from the top bar/, 'no empty state sends the teacher to the top bar');
  assert.doesNotMatch(live, /Open Settings → Classes/, 'no empty state sends the teacher to Settings');
  assert.ok(!/type\s*=\s*["']?password/i.test(stripComments(html + live)), 'no password inputs');
  ok('Teacher Dashboard source: class cards, inline Create class and Add children, class pickers in Activities and Settings; no "from the top bar" or "Open Settings →" empty states; no password inputs');

  const m2 = read('movie2-phaser.js');
  for (const w of ['rain', 'snow', 'wind', 'stars']) {
    assert.match(m2, new RegExp("st\\.weather === '" + w + "'"), 'the stage draws ' + w);
  }
  const M2 = require(path.join(APP, 'movie2-phaser.js'));
  const actorIds = (m2.match(/var CHARACTERS = \[([\s\S]*?)\];/) || ['', ''])[1].match(/id: '([a-z]+)'/g).map((x) => x.slice(5, -1));
  for (const id of actorIds) {
    if (id === 'soccer') continue;
    const drawn = id === 'star' || id === 'sun' ? /a\.id === 'star' \|\| a\.id === 'sun'/ : new RegExp("a\\.id === '" + id + "'");
    assert.match(m2, drawn, 'the stage has a picture for ' + id);
  }
  assert.ok(actorIds.indexOf('mountains') !== -1);
  assert.doesNotMatch(m2, /The first Layer block is for Thinka Bot/, 'Mission 1 no longer rejects Mountains in the first Layer block');
  assert.deepStrictEqual(M2.verifyAllMissions().filter((r) => !r.pass), [], 'all 28 missions still solvable');
  ok('Movie 2.0 source: every weather (wind too) and every character (Tree too) has its own picture, Mission 1 no longer rejects Mountains in the first Layer block, all 28 missions solvable');

  const makefile = fs.readFileSync(path.join(ROOT, 'Makefile'), 'utf8');
  assert.match(makefile, /node build\/test_cycle10\.js/, 'make test runs this file');
  ok('make test runs build/test_cycle10.js');
}

// ---------------------------------------------------------------------------
// Server and browser helpers.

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
    const head = {};
    if (data) {
      head['Content-Type'] = 'application/json';
      head['Content-Length'] = Buffer.byteLength(data);
    }
    const req = http.request({host: '127.0.0.1', port: port, path: urlPath, method: method, headers: head}, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        let parsed;
        try { parsed = JSON.parse(raw); } catch (err) { parsed = raw; }
        resolve({status: res.statusCode, body: parsed});
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.evaluate(cdp, "(function(){var b=document.getElementById('thinkaBadgeToast');if(b){b.hidden=true;b.style.display='none';}return 1;})()");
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

async function inView(cdp, label, selector) {
  const bad = await chrome.evaluate(cdp, `(function(){
    var out = [];
    document.querySelectorAll(${JSON.stringify(selector)}).forEach(function(el){
      if (el.closest('[hidden]') || !el.getClientRects().length) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
        out.push((el.id || el.className) + ' ' + JSON.stringify([r.left, r.top, r.right, r.bottom].map(Math.round)));
    });
    return out;
  })()`);
  assert.deepStrictEqual(bad, [], label);
}

/** No text cut off: every matching element's text fits its box. */
async function textFits(cdp, label, selector) {
  const cut = await chrome.evaluate(cdp, `(function(){
    var out = [];
    document.querySelectorAll(${JSON.stringify(selector)}).forEach(function(el){
      if (el.closest('[hidden]') || !el.getClientRects().length) return;
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) out.push((el.id || el.className) + ': ' + el.textContent.trim().slice(0, 40));
    });
    return out;
  })()`);
  assert.deepStrictEqual(cut, [], label);
}

async function signIn(cdp, className, studentName) {
  await chrome.waitFor(cdp, "document.body && (document.body.innerText.indexOf('Your class') !== -1 || document.body.innerText.indexOf('Tap your name') !== -1)", 10000);
  const onClass = await chrome.evaluate(cdp, "document.body.innerText.indexOf('Your class') !== -1");
  if (onClass) {
    await chrome.clickText(cdp, '[data-class]', className);
  }
  await chrome.waitFor(cdp, "document.body.innerText.indexOf(" + JSON.stringify(studentName) + ") !== -1", 8000);
  await chrome.clickText(cdp, '[data-student]', studentName);
  await chrome.waitFor(cdp, "document.getElementById('whoYes')", 8000);
  await chrome.click(cdp, '#whoYes');
  await chrome.waitFor(cdp, "document.getElementById('thinkaStudentBar') && document.getElementById('thinkaStudentBar').textContent.indexOf(" + JSON.stringify(studentName) + ") !== -1", 8000);
}

async function realClick(cdp, selector) {
  const c = await chrome.evaluate(cdp, `(function(){var el=document.querySelector(${JSON.stringify(selector)});
    if(!el) return null; el.scrollIntoView({block:'nearest'}); var r=el.getBoundingClientRect();
    return {x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2)};})()`);
  assert.ok(c, 'clickable ' + selector);
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: c.x, y: c.y, button: 'none'});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: c.x, y: c.y, button: 'left', buttons: 1, clickCount: 1});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: c.x, y: c.y, button: 'left', buttons: 0, clickCount: 1});
}

const CARD = `(function(){
  var c = document.getElementById('week1'), go = document.getElementById('startExplainer');
  var p = document.getElementById('lessonProgress');
  return {week: c && c.getAttribute('data-week'), state: c && c.getAttribute('data-progress'),
    go: go && go.textContent, href: go && go.getAttribute('href'),
    words: p ? document.getElementById('lessonProgressWords').textContent : '',
    part: p ? (p.querySelector('.lesson-progress-part') || {}).textContent || '' : '',
    segs: p ? Array.prototype.map.call(p.querySelectorAll('.lesson-bar-track i'), function(i){return i.className.replace('is-','');}).join(',') : ''};
})()`;

// ---------------------------------------------------------------------------
// 1. Lessons card: Continue lesson.

async function lessonsCard(cdp, base) {
  const ev = (x) => chrome.evaluate(cdp, x);
  await chrome.go(cdp, base + '/index.html');
  await signIn(cdp, 'Tuesday Club', 'Thabo');
  await chrome.go(cdp, base + '/lessons.html');
  await chrome.waitFor(cdp, "document.getElementById('startExplainer')", 8000);
  let card = await ev(CARD);
  assert.deepStrictEqual([card.week, card.state, card.go, card.words], ['1', 'new', 'Start lesson', ''], 'fresh: Start lesson ' + JSON.stringify(card));
  assert.doesNotMatch(card.href, /resume=1/);

  // Start like a child: the real link, then move on to Step 3.
  await realClick(cdp, '#startExplainer');
  await chrome.waitFor(cdp, "/lesson-play\\.html/.test(location.pathname) && window.ThinkaPlayer && ThinkaPlayer.stepState() && " + SCENE + " === 'care'", 12000);
  await ev("ThinkaPlayer.closeTeach && ThinkaPlayer.closeTeach();ThinkaPlayer.next();1");
  await chrome.waitFor(cdp, SCENE + " === 'parts'", 6000);
  await ev("ThinkaPlayer.closeTeach && ThinkaPlayer.closeTeach();ThinkaPlayer.next();1");
  await chrome.waitFor(cdp, SCENE + " === 'check'", 6000);
  const at = await ev("ThinkaPlayer.stepState()");
  assert.deepStrictEqual([at.index, at.total], [3, 7]);
  const len = await ev('history.length');

  // Browser Back steps back inside the lesson first (review), then out.
  await ev('history.back();1');
  await chrome.waitFor(cdp, SCENE + " === 'parts'", 6000);
  const review = await ev("ThinkaPlayer.stepState()");
  assert.strictEqual(review.index, 2);
  assert.strictEqual(review.reached, 3, 'Back keeps how far the child got');
  await ev('history.forward();1');
  await chrome.waitFor(cdp, SCENE + " === 'check'", 6000);
  await ev('history.back();1');
  await chrome.waitFor(cdp, SCENE + " === 'parts'", 6000);
  await ev('history.back();1');
  await chrome.waitFor(cdp, SCENE + " === 'care'", 6000);
  assert.strictEqual(await ev('history.length'), len, 'no extra history entries from stepping back');
  ok('browser Back inside a lesson steps back one screen at a time (review keeps "reached" at Step 3), Forward steps forward again, nothing breaks');

  await ev('history.back();1');
  await chrome.waitFor(cdp, "/lessons\\.html/.test(location.pathname) && document.getElementById('week1') && document.getElementById('week1').getAttribute('data-progress') === 'going'", 10000);
  card = await ev(CARD);
  assert.deepStrictEqual(card, {week: '1', state: 'going', go: 'Continue lesson',
    href: 'lesson-play.html?week=1&band=intermediate&resume=1', words: 'Step 3 of 7 · Quick check', part: 'Learn',
    segs: 'done,done,now,todo,todo,todo,todo,gap,todo,todo'});
  const meta = await ev(`({grade: (document.getElementById('bandLocked') || {}).textContent, learn: document.getElementById('statusExplainer').textContent,
    label: document.getElementById('startExplainer').getAttribute('aria-label')})`);
  assert.strictEqual(meta.grade, 'My grade: Grade 4');
  assert.strictEqual(meta.label, 'Continue lesson: Step 3 of 7 · Quick check');
  await noScroll(cdp, 'Lessons, Continue');
  await inView(cdp, 'Lessons card on screen', '#week1, #startExplainer, #lessonProgress');
  await textFits(cdp, 'Lessons card text fits', '#lessonProgressWords, #startExplainer');
  await shot(cdp, 'cycle10-lessons-continue.png');
  ok('back on Lessons (browser Back): the card says Continue lesson with "Learn · Step 3 of 7 · Quick check", one bar for Learn (7 steps: 2 done, 1 now) and Practise (2 steps) and the locked grade; the link resumes; no scroll');

  // A bfcache restore shows the page as it was; pageshow repaints it.
  await ev(`(function(){var r=JSON.parse(localStorage.getItem('thinkaResume_t1w1'));r.index=4;r.scene='keypress';r.label='Follow a key';
    localStorage.setItem('thinkaResume_t1w1', JSON.stringify(r));
    window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));return 1;})()`);
  card = await ev(CARD);
  assert.strictEqual(card.words, 'Step 5 of 7 · Follow a key', 'pageshow from the bfcache repaints the step');
  await ev(`(function(){var r=JSON.parse(localStorage.getItem('thinkaResume_t1w1'));r.index=2;r.scene='check';r.label='Quick check';
    localStorage.setItem('thinkaResume_t1w1', JSON.stringify(r));return 1;})()`);
  await chrome.waitFor(cdp, "document.getElementById('lessonProgressWords').textContent === 'Step 3 of 7 · Quick check'", 4000);
  ok('a page brought back from the back/forward cache repaints on pageshow, and new saved progress (class sync, another tab) repaints within 1.5 s');

  // Continue lesson resumes at the exact step.
  await realClick(cdp, '#startExplainer');
  await chrome.waitFor(cdp, "/lesson-play\\.html/.test(location.pathname) && window.ThinkaPlayer && ThinkaPlayer.stepState() && " + SCENE + " === 'check'", 12000);
  assert.strictEqual((await ev("ThinkaPlayer.stepState()")).index, 3);
  ok('Continue lesson opens Week 1 at the exact step (Step 3 · Quick check), not the start');

  // Practise part: Learn done, Practise Step 2.
  await chrome.go(cdp, base + '/lessons.html');
  await chrome.waitFor(cdp, "document.getElementById('week1')", 8000);
  await ev(`(function(){localStorage.setItem('thinkaLesson_t1w1_explainer','1');
    localStorage.setItem('thinkaResume_t1w1', JSON.stringify({v:1, week:1, part:'exercise', index:1, scene:'hunt-2', label:'Find the parts',
      total:4, steps:{explainer:7, exercise:4}, band:'intermediate', grade:4, answers:{}}));return 1;})()`);
  await chrome.waitFor(cdp, "document.getElementById('lessonProgressWords') && /Find the parts/.test(document.getElementById('lessonProgressWords').textContent)", 4000);
  card = await ev(CARD);
  assert.deepStrictEqual([card.go, card.part, card.words, card.href], ['Continue lesson', 'Practise', 'Step 2 of 4 · Find the parts',
    'lesson-play.html?week=1&band=intermediate&part=exercise&resume=1']);
  assert.strictEqual(card.segs, 'done,done,done,done,done,done,done,gap,done,now,todo,todo');
  assert.strictEqual(await ev("document.getElementById('statusExplainer').textContent"), 'Learn ✓');
  await shot(cdp, 'cycle10-lessons-practise.png');
  // Learn finished, Practise not started yet: still Continue.
  await ev("localStorage.removeItem('thinkaResume_t1w1');1");
  await chrome.waitFor(cdp, "document.getElementById('lessonProgressWords') && document.getElementById('lessonProgressWords').textContent === 'Learn done · Practise next'", 4000);
  assert.strictEqual((await ev(CARD)).go, 'Continue lesson');
  await ev("localStorage.setItem('thinkaLesson_t1w1_exercise','1');1");
  await chrome.waitFor(cdp, "document.getElementById('week1').getAttribute('data-progress') === 'done'", 4000);
  assert.strictEqual((await ev(CARD)).go, 'Keep going');
  ok('Practise: "Practise · Step 2 of 4 · Find the parts" with Learn shown done on the bar, the link opens Practise at that step; Learn done with no Practise step yet still says Continue lesson; a finished lesson says Keep going');
}

/** Unsigned laptop (local mode) and Grades 1–3 wording. */
async function lessonsLocal(cdp, base) {
  const ev = (x) => chrome.evaluate(cdp, x);
  await chrome.go(cdp, base + '/robots.txt');
  await ev(`(function(){localStorage.clear();localStorage.setItem('thinkaLessonBand','foundation');
    localStorage.setItem('thinkaResume_t1w1', JSON.stringify({v:1, week:1, part:'explainer', index:1, scene:'parts', label:'Meet the parts',
      total:6, steps:{explainer:6, exercise:0}, band:'foundation', grade:2, answers:{}}));return 1;})()`);
  await chrome.go(cdp, base + '/lessons.html?week=1');
  await chrome.waitFor(cdp, "document.getElementById('week1')", 8000);
  const band = await ev("ThinkaLessons.resolveBand().band");
  if (band !== 'foundation') {
    await ev("ThinkaLessons.rememberBand('foundation');ThinkaLessonsPage.render('foundation');1");
  }
  const card = await ev(CARD);
  assert.deepStrictEqual([card.state, card.go, card.words, card.part], ['going', 'Continue lesson', 'Meet the parts', ''],
      'Grades 1–3: the step name, no counter ' + JSON.stringify(card));
  assert.match(card.href, /band=foundation&resume=1$/);
  await noScroll(cdp, 'Lessons, Grades 1–3');
  // A saved step from another grade track does not count (it would start fresh).
  await ev("ThinkaLessonsPage.render('senior');1");
  assert.strictEqual((await ev(CARD)).go, 'Start lesson', 'another grade track starts fresh, so the card says Start lesson');
  ok('unsigned laptop: the Lessons card reads the same saved step (Continue lesson, resume link); Grades 1–3 see just "Meet the parts" with the bar, no counter; another grade track says Start lesson');
}

// ---------------------------------------------------------------------------
// 2. Teacher Dashboard: actions in place.

async function openDashboard(cdp, base) {
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveGateCode')", 8000);
  if (await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden")) {
    await typeInto(cdp, '#liveGateCode', 'thinka');
    await chrome.click(cdp, '#liveGateGo');
  }
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online'", 10000);
}

const CARDS = `Array.prototype.map.call(document.querySelectorAll('#liveClassCards .live-class-card'), function(c){
  return c.hasAttribute('data-add-class') ? 'ADD:' + c.textContent.trim() :
    [c.querySelector('.live-class-name').textContent, c.querySelector('.live-class-meta').textContent, c.querySelector('.live-class-week').textContent].join(' | ');})`;

async function dashboard(cdp) {
  const ev = (x) => chrome.evaluate(cdp, x);
  // A fresh laptop: no classes at all.
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-cycle10-dash-'));
  const port = await freePort();
  const server = await startServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  try {
    await openDashboard(cdp, base);
    await chrome.waitFor(cdp, "document.getElementById('liveEmptyState').getAttribute('data-empty') === 'none'", 8000);
    const none = await ev(`({title: document.getElementById('liveEmptyTitle').textContent, text: document.getElementById('liveEmptyText').textContent,
      form: !document.getElementById('liveNewForm').hidden, cancel: !document.getElementById('liveNewCancel').hidden,
      cards: !document.getElementById('liveClassCards').hidden, day: document.getElementById('liveNewDay').value,
      cue: document.querySelectorAll('#cueList li').length, boxH: Math.round(document.getElementById('liveEmptyState').getBoundingClientRect().height)})`);
    assert.deepStrictEqual(none, {title: 'Create your first class', text: 'Type the class name and pick its day. You add the children next.',
      form: true, cancel: false, cards: false, day: 'Tuesday', cue: 3, boxH: none.boxH});
    assert.ok(none.boxH < 200, 'the empty state is a compact card, not a page of white (' + none.boxH + 'px)');
    await noScroll(cdp, 'dashboard, no classes');
    await inView(cdp, 'dashboard, no classes: all on screen', '.live-bar .live-btn, .live-tab, #liveEmptyState, #liveNewName, #liveNewCreate');
    await shot(cdp, 'cycle10-today-noclass.png');
    // Start with no class points at the form right here.
    await realClick(cdp, '#liveStart');
    const guided = await ev(`({alert: document.getElementById('liveStepAlert').textContent, focus: document.activeElement.id,
      lit: document.getElementById('liveEmptyState').classList.contains('is-attention')})`);
    assert.deepStrictEqual(guided, {alert: 'Create a class first. Type its name below.', focus: 'liveNewName', lit: true});
    // An empty name is a gentle purple note, never red.
    await realClick(cdp, '#liveNewCreate');
    const msg = await ev(`(function(){var m=document.getElementById('liveNewMsg');return {text: m.textContent, err: m.classList.contains('is-err'), colour: getComputedStyle(m).color};})()`);
    assert.strictEqual(msg.text, 'Type a class name first.');
    assert.ok(msg.err && msg.colour !== 'rgb(255, 0, 0)', 'purple note ' + JSON.stringify(msg));
    await typeInto(cdp, '#liveNewName', 'Tuesday Club');
    await realClick(cdp, '#liveNewCreate');
    await chrome.waitFor(cdp, "!document.getElementById('liveMonitor').hidden && document.getElementById('liveKidsAdd') && !document.getElementById('liveKidsAdd').hidden", 8000);
    let rows = (await request(port, 'GET', '/class/api/classes')).body.classes;
    assert.deepStrictEqual(rows.map((r) => [r.name, r.day]), [['Tuesday Club', 'Tuesday']], 'the class is really created');
    ok('no classes: Today\'s Class is a compact "Create your first class" form (name, day, Create class), Start points at it, an empty name is a purple note, and Create class really makes the class and opens it');

    // Empty class: Add children right here.
    await chrome.waitFor(cdp, "document.activeElement && document.activeElement.id === 'liveQuickFirst'", 4000);
    const empty = await ev(`({title: document.getElementById('liveQuickTitle').textContent, pills: !document.getElementById('livePills').hidden,
      pass: !document.getElementById('livePassAll').hidden, foot: getComputedStyle(document.querySelector('.live-students-foot')).display,
      h: Math.round(document.getElementById('liveMonitor').getBoundingClientRect().height),
      old: /Open Settings/.test(document.getElementById('liveLanes').textContent)})`);
    assert.deepStrictEqual(empty, {title: 'Add the children in Tuesday Club', pills: false, pass: false, foot: 'none', h: empty.h, old: false});
    assert.ok(empty.h < 260, 'the empty Students card shrinks to the form (' + empty.h + 'px)');
    await noScroll(cdp, 'empty class');
    await shot(cdp, 'cycle10-today-emptyclass.png');
    await typeInto(cdp, '#liveQuickFirst', 'Amahle');
    await typeInto(cdp, '#liveQuickInitial', 'K');
    await ev("(function(){var s=document.getElementById('liveQuickGrade');s.value='5';return 1;})()");
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13});
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13});
    await chrome.waitFor(cdp, "document.querySelectorAll('.live-kid').length === 1", 8000);
    const more = await ev(`({title: document.getElementById('liveQuickTitle').textContent, done: !document.getElementById('liveQuickDone').hidden,
      note: document.getElementById('liveQuickNote').textContent, first: document.getElementById('liveQuickFirst').value})`);
    assert.deepStrictEqual(more, {title: 'Add more children to Tuesday Club', done: true,
      note: 'Added Amahle. Add the next child, or press Done adding.', first: ''});
    rows = (await request(port, 'GET', '/class/api/classes/' + rows[0].id + '/students')).body.students;
    assert.deepStrictEqual(rows.map((r) => [r.firstName, Number(r.grade)]), [['Amahle', 5]]);
    await realClick(cdp, '#liveQuickDone');
    await chrome.waitFor(cdp, "document.getElementById('liveKidsAdd').hidden && !document.getElementById('livePills').hidden");
    ok('empty class: the Students card is a short inline "Add the children in Tuesday Club" form (focus in First name, no empty pills); Enter adds the child for real, the form stays for the next child until Done adding');

    // An empty filter offers Show all.
    await ev("document.querySelector('.live-pill[data-filter=\"done\"]').click();1");
    await chrome.waitFor(cdp, "document.getElementById('liveShowAll')");
    assert.strictEqual(await ev("document.getElementById('liveShowAll').textContent"), 'Show all students');
    await ev("document.getElementById('liveShowAll').click();1");
    await chrome.waitFor(cdp, "document.querySelectorAll('.live-kid').length === 1 && document.querySelector('.live-pill.is-active').getAttribute('data-filter') === 'all'");
    ok('an empty status filter says so and offers "Show all students" in place');

    // Two classes, none picked: the classes as cards.
    await request(port, 'POST', '/class/api/classes', {name: 'Thursday Juniors', grade: 2, day: 'Thursday'});
    await ev("sessionStorage.removeItem('thinkaLiveClass');location.reload();1");
    await chrome.sleep(300);
    await openDashboard(cdp, base);
    await chrome.waitFor(cdp, "document.getElementById('liveEmptyState').getAttribute('data-empty') === 'pick' && document.querySelectorAll('#liveClassCards .live-class-card').length === 3", 8000);
    const cards = await ev(CARDS);
    assert.deepStrictEqual(cards, ['Thursday Juniors | No children yet | Week 1 · Thursday', 'Tuesday Club | Grade 5 · 1 child | Week 1 · Tuesday', 'ADD:+Add class']);
    const pick = await ev(`({title: document.getElementById('liveEmptyTitle').textContent, text: document.getElementById('liveEmptyText').textContent,
      form: !document.getElementById('liveNewForm').hidden, h: Math.round(document.getElementById('liveEmptyState').getBoundingClientRect().height),
      cue: document.querySelectorAll('#cueList li').length, cueH: Math.round(document.getElementById('cuePanel').getBoundingClientRect().height)})`);
    assert.deepStrictEqual([pick.title, pick.text, pick.form, pick.cue], ["Pick today's class", 'Tap a class to open it.', false, 3]);
    assert.ok(pick.h < 220, 'class cards box is compact (' + pick.h + 'px)');
    assert.ok(pick.cueH < 420, 'the cue card is as tall as its cues (' + pick.cueH + 'px)');
    await noScroll(cdp, 'class cards');
    await inView(cdp, 'class cards on screen', '.live-bar .live-btn, .live-tab, .live-class-card, #liveEmptyState');
    await textFits(cdp, 'class card text fits', '.live-class-name, .live-class-meta, .live-class-week');
    await shot(cdp, 'cycle10-today-classes.png');
    await realClick(cdp, '#liveStart');
    const lit = await ev(`({alert: document.getElementById('liveStepAlert').textContent, focus: document.activeElement.getAttribute('data-class-id'),
      lit: document.getElementById('liveEmptyState').classList.contains('is-attention')})`);
    assert.strictEqual(lit.alert, 'Pick a class first. Then press Start.');
    assert.ok(lit.focus && lit.lit, 'Start lights up the class cards and focuses the first ' + JSON.stringify(lit));
    // Add class opens the form in place; Cancel closes it.
    await realClick(cdp, '#liveClassCards [data-add-class]');
    await chrome.waitFor(cdp, "!document.getElementById('liveNewForm').hidden && document.activeElement.id === 'liveNewName' && !document.getElementById('liveNewCancel').hidden");
    await noScroll(cdp, 'Add class form');
    await realClick(cdp, '#liveNewCancel');
    await chrome.waitFor(cdp, "document.getElementById('liveNewForm').hidden");
    // A class card opens the class.
    await realClick(cdp, '#liveClassCards .live-class-card:nth-child(2)');
    await chrome.waitFor(cdp, "!document.getElementById('liveMonitor').hidden && document.getElementById('liveEmptyState').hidden && document.getElementById('liveClassPick').selectedOptions[0].textContent === 'Tuesday Club' && document.querySelectorAll('.live-kid').length === 1", 8000);
    assert.strictEqual(await ev("sessionStorage.getItem('thinkaLiveClass')") !== '', true);
    ok('two classes, none open: Today\'s Class shows each class as a card (name, children and grade, week and day) plus Add class (opens the form in place, Cancel closes it); Start lights the cards up; a card opens the class; compact, no scroll, nothing cut off; the cue card is no taller than its cues');

    // Activities: pick a class in place.
    await ev("sessionStorage.removeItem('thinkaLiveClass');location.reload();1");
    await chrome.sleep(300);
    await openDashboard(cdp, base);
    await realClick(cdp, '#liveTabActivities');
    await chrome.waitFor(cdp, "!document.getElementById('liveActPick').hidden && document.querySelectorAll('#liveActPickList .live-class-chip').length === 3", 8000);
    const chips = await ev("Array.prototype.map.call(document.querySelectorAll('#liveActPickList .live-class-chip'), function(c){return c.textContent.trim();})");
    assert.deepStrictEqual(chips, ['Thursday JuniorsNo children yet', 'Tuesday ClubGrade 5 · 1 child', '+Add class']);
    await noScroll(cdp, 'Activities pick');
    await shot(cdp, 'cycle10-activities-pick.png');
    await realClick(cdp, '#liveTabActivities');
    await realClick(cdp, '#liveOpenRace, #liveDash');
    assert.ok(await ev("document.getElementById('liveActPick').classList.contains('is-attention')"), 'a class-only button lights up the class strip');
    await realClick(cdp, '#liveActPickList .live-class-chip:nth-child(2)');
    await chrome.waitFor(cdp, "document.getElementById('liveActPick').hidden && document.getElementById('liveDash').getAttribute('aria-disabled') === 'false'", 8000);
    ok('Activities with no class open: a strip of class chips (and Add class) sits above the tiles; a class-only button lights it up; a chip opens the class and the tiles come alive');

    // Settings → Classes & children: Which class?
    await ev("sessionStorage.removeItem('thinkaLiveClass');location.reload();1");
    await chrome.sleep(300);
    await openDashboard(cdp, base);
    await realClick(cdp, '#liveTabSettings');
    await realClick(cdp, '#liveEditClass');
    await chrome.waitFor(cdp, "!document.getElementById('liveRosterPanel').hidden && !document.getElementById('liveSetPick').hidden && document.getElementById('liveRosterBody').hidden && document.querySelectorAll('#liveSetPickList .live-class-card').length === 3", 8000);
    await noScroll(cdp, 'Settings pick');
    await shot(cdp, 'cycle10-settings-pick.png');
    await realClick(cdp, '#liveSetPickList .live-class-card:nth-child(1)');
    await chrome.waitFor(cdp, "document.getElementById('liveSetPick').hidden && !document.getElementById('liveRosterBody').hidden && /Thursday Juniors/.test(document.getElementById('liveRosterSummary').textContent)", 8000);
    ok('Settings → Classes & children with no class open asks "Which class?" with the class cards in place; a card opens that class\'s roster');

    // With a class open the top bar fits (Join link & QR showing).
    await realClick(cdp, '#liveTabToday');
    await inView(cdp, 'top bar fits with a class open', '.live-bar .live-btn, .live-bar .live-tab, .live-bar select');
    const spill = await ev(`(function(){var n=document.getElementById('liveWeeksNote').getBoundingClientRect(), c=document.getElementById('liveWeeks').getBoundingClientRect();
      return Math.round(n.right - c.right);})()`);
    assert.ok(spill <= 0, 'weeks note stays inside its card (' + spill + 'px over)');
    ok('with a class open the top bar fits 1366px (Lock dashboard no longer cut off) and the open-weeks note shortens instead of spilling out of its card');
  } finally {
    server.kill('SIGTERM');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
}

// ---------------------------------------------------------------------------
// 3. Movie 2.0: every drop-down option is pickable and changes the scene.

/** A small picture of the stage, to tell scenes apart. */
const PIXELS = `(function(){var c=document.querySelector('#movie2PhaserStage canvas');var t=document.createElement('canvas');t.width=96;t.height=54;
  var x=t.getContext('2d');x.drawImage(c,0,0,96,54);var d=x.getImageData(0,0,96,54).data;var h=0;
  for(var i=0;i<d.length;i+=4){h=(h*31+d[i]*7+d[i+1]*3+d[i+2])>>>0;}return h;})()`;

/** The scene over the whole movie (what the stage draws), minus bookkeeping. */
const SCENE_SIG = `JSON.stringify(ThinkaMovie2.sampleProgram(ThinkaMovie2.getProgram()).map(function(x){var s=JSON.parse(JSON.stringify(x.s));delete s.usedBlocks;return s;}))`;

async function m2Open(cdp, base, tier) {
  await chrome.go(cdp, base + '/movie2.html?tier=' + tier + '&autoadvance=0');
  await chrome.waitFor(cdp, "!!window.ThinkaMovie2 && ThinkaMovie2.getState().ready && document.querySelectorAll('#m2Palette [data-add]').length > 0", 15000);
  const top = await chrome.evaluate(cdp, "(function(){var r=document.getElementById('m2Palette').getBoundingClientRect();var e=document.elementFromPoint(r.left+20,r.top+20);return !!(e&&e.closest('#m2Palette'));})()");
  assert.ok(top, 'Movie 2.0 is on screen (no sign-in screen on top)');
}

async function pixelsAt(cdp, t) {
  await chrome.evaluate(cdp, 'ThinkaMovie2.showTime(' + t + ');1');
  await chrome.sleep(120);
  return chrome.evaluate(cdp, PIXELS);
}

async function movie2(cdp, base) {
  const ev = (x) => chrome.evaluate(cdp, x);
  // A signed-in child, so the class sign-in screen is not on top.
  await chrome.go(cdp, base + '/index.html');
  await signIn(cdp, 'Tuesday Club', 'Thabo');
  const tested = {};
  let options = 0;
  for (const tier of ['A', 'B', 'C']) {
    await m2Open(cdp, base, tier);
    // Mission 2 has no Level 1 coach, so nothing nudges the choices.
    await ev('ThinkaMovie2.selectMission(1, false);1');
    const types = await ev("Array.prototype.map.call(document.querySelectorAll('#m2Palette [data-add]'), function(b){return b.getAttribute('data-add');})");
    for (const type of types) {
      await ev("document.getElementById('m2ClearBtn').click();document.querySelector('#m2Palette [data-add=\"" + type + "\"]').click();1");
      const count = await ev("document.querySelector('#m2Program .m2-step:last-child').querySelectorAll('select').length");
      for (let k = 0; k < count; k++) {
        const opts = await ev(`Array.prototype.map.call(document.querySelector('#m2Program .m2-step:last-child').querySelectorAll('select')[${k}].options, function(o){return o.value;})`);
        const sigs = new Map();
        for (const v of opts) {
          const got = await ev(`(function(){var s=document.querySelector('#m2Program .m2-step:last-child').querySelectorAll('select')[${k}];
            s.value=${JSON.stringify(v)};s.dispatchEvent(new Event('change',{bubbles:true}));
            var p=ThinkaMovie2.getProgram(), st=p[p.length-1], fields={};
            Object.keys(st).forEach(function(f){if(f!=='type')fields[f]=String(st[f]);});
            return {shown: s.value, fields: fields, sig: ${SCENE_SIG}};})()`);
          assert.strictEqual(got.shown, v, tier + ' ' + type + ' select ' + k + ': ' + v + ' stays picked');
          assert.ok(Object.values(got.fields).indexOf(v) !== -1, tier + ' ' + type + ' select ' + k + ': ' + v + ' is saved in the block ' + JSON.stringify(got.fields));
          assert.ok(!sigs.has(got.sig), tier + ' ' + type + ' select ' + k + ': ' + v + ' changes the scene (same as ' + sigs.get(got.sig) + ')');
          sigs.set(got.sig, v);
          options++;
        }
        tested[tier + ':' + type + ':' + k] = opts.length;
      }
      if (type === 'repeat') {
        // Repeat's count matters for every action, not just Hop.
        for (const action of ['hop', 'bounce', 'spin', 'wiggle']) {
          const sigs = new Set();
          for (const n of ['2', '3', '4', '5']) {
            sigs.add(await ev(`(function(){var r=document.querySelector('#m2Program .m2-step:last-child').querySelectorAll('select');
              r[2].value='${action}';r[2].dispatchEvent(new Event('change',{bubbles:true}));
              r[1].value='${n}';r[1].dispatchEvent(new Event('change',{bubbles:true}));return ${SCENE_SIG};})()`));
          }
          assert.strictEqual(sigs.size, 4, tier + ' Repeat ' + action + ': twice … five times each look different');
        }
      }
    }
  }
  assert.ok(options > 300, 'every option was tried (' + options + ')');
  // The tier drop-down (top right) and the grade link pick the right studio.
  for (const [pick, badge] of [['A', 'Tier A · Flipbook Studio'], ['C', 'Tier C · Motion Lab'], ['B', 'Tier B · Cartoon Director']]) {
    const got = await ev(`(function(){var s=document.getElementById('m2TierSelect');s.value='${pick}';s.dispatchEvent(new Event('change',{bubbles:true}));
      return [ThinkaMovie2.getState().tier, document.getElementById('m2TierBadge').textContent, document.querySelectorAll('#m2Palette [data-add]').length];})()`);
    assert.deepStrictEqual(got.slice(0, 2), [pick, badge]);
    assert.ok(got[2] >= 10, pick + ' palette');
  }
  for (const [grade, tier] of [['2', 'A'], ['5', 'B'], ['8', 'C']]) {
    await ev("localStorage.removeItem('thinkaMovie2TierOverride');1");
    await chrome.go(cdp, base + '/movie2.html?grade=' + grade + '&autoadvance=0');
    await chrome.waitFor(cdp, '!!window.ThinkaMovie2 && ThinkaMovie2.getState().ready', 15000);
    assert.strictEqual(await ev('ThinkaMovie2.getState().tier'), tier, '?grade=' + grade + ' opens Tier ' + tier);
  }
  ok('Movie 2.0: every option in every block drop-down on all three tiers (' + Object.keys(tested).length + ' drop-downs, ' + options + ' options) stays picked, is saved in the block and changes the scene; Repeat\'s count now matters for bounce, spin and wiggle too; the tier drop-down switches studio and ?grade= opens the right tier');

  // Seen on the stage: backdrops, actors (Mountains too), weather, poses.
  await m2Open(cdp, base, 'B');
  await ev('ThinkaMovie2.selectMission(1, false);document.getElementById("m2ClearBtn").click();1');
  const looks = async (type, k, values, t) => {
    await ev("document.getElementById('m2ClearBtn').click();document.querySelector('#m2Palette [data-add=\"" + type + "\"]').click();1");
    const seen = new Map();
    for (const v of values) {
      await ev(`(function(){var s=document.querySelector('#m2Program .m2-step:last-child').querySelectorAll('select')[${k}];
        s.value=${JSON.stringify(v)};s.dispatchEvent(new Event('change',{bubbles:true}));return 1;})()`);
      const px = await pixelsAt(cdp, t);
      assert.ok(!seen.has(px), type + ': ' + v + ' looks different on the stage from ' + seen.get(px));
      seen.set(px, v);
    }
  };
  const backdrops = await ev("Array.prototype.map.call((function(){document.getElementById('m2ClearBtn').click();document.querySelector('#m2Palette [data-add=\"backdrop\"]').click();return document.querySelector('#m2Program .m2-step:last-child select').options;})(), function(o){return o.value;})");
  await looks('backdrop', 0, backdrops, 0);
  const actors = await ev("Array.prototype.map.call((function(){document.getElementById('m2ClearBtn').click();document.querySelector('#m2Palette [data-add=\"add\"]').click();return document.querySelector('#m2Program .m2-step:last-child select').options;})(), function(o){return o.value;})");
  assert.ok(actors.indexOf('mountains') !== -1, 'Mountains is in the Add Character list');
  await looks('add', 0, actors, 0);
  await looks('weather', 0, ['rain', 'snow', 'wind', 'stars'], 1.3);
  await looks('pose', 1, ['idle', 'walk', 'jump'], 2.2);
  ok('on the stage itself: every backdrop (' + backdrops.length + '), every character (' + actors.length + ', Mountains included), every weather (wind now blows) and every pose (walk now waddles) draws a different picture');

  // Mission 1 (Tier B): Mountains can be picked in either Layer block.
  await m2Open(cdp, base, 'B');
  await ev("document.getElementById('m2ClearBtn').click();1");
  await ev("document.querySelector('#m2Palette [data-add=\"layer\"]').click();1");
  await chrome.waitFor(cdp, "ThinkaTutorial.state().active && ThinkaTutorial.state().step === 2", 6000);
  // Mountains straight into the first Layer block, like a child would.
  await ev(`(function(){var s=document.querySelector('#m2Program .m2-step').querySelectorAll('select')[0];s.value='mountains';s.dispatchEvent(new Event('change',{bubbles:true}));return 1;})()`);
  await chrome.sleep(700);
  let coach = await ev('ThinkaTutorial.state()');
  assert.strictEqual(coach.detour, false, 'picking Mountains in the first Layer block is not "wrong" ' + JSON.stringify(coach));
  assert.strictEqual(coach.say, 'Now Thinka Bot. Tap “📚 Layer” again.');
  assert.strictEqual(await ev("document.querySelector('#m2Program .m2-step select').value"), 'mountains', 'Mountains stays picked');
  await ev("document.querySelector('#m2Palette [data-add=\"layer\"]').click();1");
  await chrome.sleep(700);
  coach = await ev('ThinkaTutorial.state()');
  assert.deepStrictEqual([coach.detour, coach.say, coach.want], [false, 'Pick “back” so the mountains go behind Thinka Bot.', 'back']);
  const target = await ev("(function(){var t=document.querySelector('.tt-target');var r=document.querySelectorAll('#m2Program .m2-step')[0].querySelectorAll('select')[1];return t===r;})()");
  assert.ok(target, 'the coach points at the Mountains block\'s layer drop-down');
  await ev(`(function(){var s=document.querySelector('#m2Program .m2-step').querySelectorAll('select')[1];s.value='back';s.dispatchEvent(new Event('change',{bubbles:true}));return 1;})()`);
  await chrome.sleep(700);
  coach = await ev('ThinkaTutorial.state()');
  assert.strictEqual(coach.kind, 'run', 'all set: the coach says press Play ' + JSON.stringify(coach));
  const res = await ev('(function(){var r=ThinkaMovie2.playAndCheck();return !!r.pass;})()');
  assert.strictEqual(res, true, 'Mountains back, Thinka Bot front passes Mission 1');
  await ev('ThinkaTutorial.cancelAutoAdvance && ThinkaTutorial.cancelAutoAdvance();ThinkaMovie2.showTime(1);1');
  await chrome.sleep(300);
  await ev("(function(){var w=document.getElementById('ttWin')||document.querySelector('.tt-win');if(w)w.hidden=true;return 1;})()");
  await shot(cdp, 'cycle10-movie2-mountains.png');
  // The usual order still works, and the coach still guides it.
  await ev("document.getElementById('m2ClearBtn').click();ThinkaMovie2.selectMission(0, false);1");
  await ev("document.querySelector('#m2Palette [data-add=\"layer\"]').click();document.querySelector('#m2Palette [data-add=\"layer\"]').click();1");
  await chrome.sleep(600);
  coach = await ev('ThinkaTutorial.state()');
  assert.deepStrictEqual([coach.say, coach.want], ['In the new Layer block, pick Mountains.', 'mountains']);
  assert.ok(await ev("document.querySelector('.tt-target') === document.querySelectorAll('#m2Program .m2-step')[1].querySelector('select')"),
      'the coach points at the new block\'s character drop-down');
  // Both blocks Thinka Bot then Mountains in the first: the other block is Bot's.
  await ev(`(function(){var s=document.querySelector('#m2Program .m2-step').querySelectorAll('select')[0];s.value='mountains';s.dispatchEvent(new Event('change',{bubbles:true}));return 1;})()`);
  await chrome.sleep(600);
  coach = await ev('ThinkaTutorial.state()');
  assert.strictEqual(coach.detour, false);
  assert.strictEqual(coach.want, 'back');
  ok('Mission 1 (Tier B): Mountains can be picked in the first Layer block (no "the first Layer block is for Thinka Bot" detour), the coach follows the child\'s order and points at the right drop-down, and Mountains back + Thinka Bot front passes; the usual order is still guided');

  // A drop-down inside a block never lets the row start a drag.
  const drag = await ev(`(function(){var row=document.querySelector('#m2Program .m2-step'), s=row.querySelector('select');
    s.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));var during=row.getAttribute('draggable');
    s.dispatchEvent(new Event('change',{bubbles:true}));return [during,row.getAttribute('draggable')];})()`);
  assert.deepStrictEqual(drag, ['false', 'true'], 'a row is not draggable while its drop-down is in use, and drags again after');
  ok('using a drop-down inside a block switches the row\'s drag off until the choice is made (Safari and older Chrome let a draggable row swallow the press)');

  // Saved movies still work: old saves stay, and a new save is added.
  const old = {id: 'm2_old', tier: 'B', savedAt: '2026-12-01T10:00:00.000Z',
    program: [{type: 'backdrop', backdrop: 'fynbos'}, {type: 'add', actor: 'mountains', spot: 'middle'}, {type: 'repeat', actor: 'bot', count: 3, action: 'spin'},
      {type: 'weather', weather: 'wind'}, {type: 'pose', actor: 'bot', pose: 'walk'}]};
  await ev('localStorage.setItem("thinkaMovies_v2", ' + JSON.stringify(JSON.stringify([old])) + ');1');
  const saved = await ev(`(function(){var s=ThinkaMovie2.sampleProgram(${JSON.stringify(old.program)});
    ThinkaMovie2.saveMovie(false);var list=JSON.parse(localStorage.getItem('thinkaMovies_v2'));
    return {n: list.length, kept: list[1] && list[1].id, backdrop: s[3].s.backdrop, weather: s[3].s.weather, mountains: !!s[3].s.actors.mountains};})()`);
  assert.deepStrictEqual(saved, {n: 2, kept: 'm2_old', backdrop: 'fynbos', weather: 'wind', mountains: true});
  ok('saved movies keep working: an older save stays in My Movies, still plays (Fynbos, Mountains, windy, walking Bot), and Save Movie adds the new one');
}

// ---------------------------------------------------------------------------
// Main.

async function main() {
  if (!ONLY) staticChecks();
  if (SHOTS) fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-cycle10-'));
  const port = await freePort();
  const server = await startServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  const kid = await chrome.launchChrome(W, H);
  let other = null;
  try {
    const cls = await request(port, 'POST', '/class/api/classes', {name: 'Tuesday Club', grade: 4, day: 'Tuesday'});
    const classId = cls.body['class'].id;
    await request(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: 'Thabo', surnameInitial: 'K', grade: 4});
    if (!ONLY || ONLY === 'lessons') {
      await lessonsCard(kid.cdp, base);
      other = await chrome.launchChrome(W, H);
      await lessonsLocal(other.cdp, base);
      await other.close();
      other = null;
    }
    if (!ONLY || ONLY === 'dashboard') {
      other = await chrome.launchChrome(W, H);
      await dashboard(other.cdp);
      await other.close();
      other = null;
    }
    if (!ONLY || ONLY === 'movie2') {
      other = await chrome.launchChrome(W, H);
      await movie2(other.cdp, base);
      await other.close();
      other = null;
    }
  } finally {
    await kid.close();
    if (other) await other.close();
    server.kill('SIGTERM');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
  console.log('cycle 10: ' + passed + ' checks passed');
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
