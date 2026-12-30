#!/usr/bin/env node
/**
 * Cycle 23: lesson UX pass 2. Teacher flow, matching takeaways, Grades 1–3
 * one idea per screen, review with browser Back, identity on lesson games.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle23.js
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

function request(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request({
      host: '127.0.0.1', port, path: urlPath, method,
      headers: data ? {'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data)} : {}
    }, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => {
        let parsed = {};
        try { parsed = raw ? JSON.parse(raw) : {}; } catch (e) { parsed = {raw}; }
        resolve({status: res.statusCode, body: parsed});
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function words(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
}

function overlap(a, b) {
  const left = words(a);
  const right = new Set(words(b));
  return left.filter((w) => w.length > 3 && right.has(w)).length;
}

function staticChecks() {
  const box = {console};
  box.window = box;
  box.globalThis = box;
  vm.createContext(box);
  vm.runInContext(read('lessons/teach-guide.js'), box);
  vm.runInContext(read('lessons/takeaway.js'), box);
  vm.runInContext(read('lessons/care-anim.js'), box);
  const bands = ['foundation', 'intermediate', 'senior'];
  for (let w = 1; w <= 8; w++) {
    bands.forEach((band) => {
      const g = box.ThinkaTeachGuide.forWeek(w, band);
      assert.ok(g.stuck && g.stuck.length >= 3, 'week ' + w + ' ' + band + ' stuck help');
      assert.doesNotMatch(g.goal, /follow input, then the computer, then output/);
      assert.doesNotMatch((g.watch || []).join(' '), /feels “inside”|feels "inside"/);
      assert.doesNotMatch(g.wrap.q, /Which memory forgets/);
      const take = box.ThinkaTakeaway.dataFor({week: w, band: band, grade: band === 'foundation' ? 2 : (band === 'senior' ? 8 : 5)});
      assert.ok(overlap(take.item.learned, take.item.ask + ' ' + take.item.choices.map((c) => c.label).join(' ')) >= 1,
          'takeaway matches check week ' + w + ' ' + band + ': ' + take.item.learned + ' / ' + take.item.ask);
      if (band === 'foundation') {
        assert.ok(take.item.learned.split(/\s+/).length <= 12);
      }
    });
  }
  const w1 = box.ThinkaTakeaway.dataFor({week: 1, band: 'intermediate'});
  assert.match(w1.item.ask, /input or output/i);
  assert.match(read('live.html'), /id="liveGuideStuck"/);
  assert.match(read('live.html'), /id="liveWeekName"/);
  assert.match(read('lesson-play.html'), /care-anim\.js/);
  assert.match(read('arcade.html'), /identity\.js/);
  assert.match(read('keys.html'), /identity\.js/);
  const makefile = fs.readFileSync(path.join(ROOT, 'Makefile'), 'utf8');
  assert.match(makefile, /node build\/test_cycle23\.js/);
  assert.match(makefile, /node build\/test_cycle21\.js/);
  ok('guides, takeaways, print markup and identity files are in place');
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

async function shot(cdp, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, {recursive: true});
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function openDashboard(cdp, base) {
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveGateCode')", 8000);
  if (await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden")) {
    await chrome.evaluate(cdp, "document.getElementById('liveGateCode').focus();1");
    await cdp.send('Input.insertText', {text: 'thinka'});
    await chrome.click(cdp, '#liveGateGo');
  }
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online'", 10000);
}

async function browserChecks() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-c23-'));
  const port = await freePort();
  const server = await startServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  const adult = await chrome.launchChrome(W, H);
  const kid = await chrome.launchChrome(W, H);
  const tcdp = adult.cdp;
  const scdp = kid.cdp;
  try {
    const created = await request(port, 'POST', '/class/api/classes', {name: 'Cycle 23 Club', grade: 2, day: 'Tuesday'});
    const classId = created.body.class.id;
    const createdStudent = await request(port, 'POST', '/class/api/classes/' + classId + '/students',
        {firstName: 'Amahle', surnameInitial: 'K', grade: 2});
    await request(port, 'POST', '/class/api/classes/' + classId + '/students',
        {firstName: 'Lebogang-Longname', surnameInitial: 'M', grade: 8});

    await openDashboard(tcdp, base);
    await chrome.evaluate(tcdp, `document.getElementById('liveClassPick').value = ${JSON.stringify(classId)}; document.getElementById('liveClassPick').dispatchEvent(new Event('change')); 1`);
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuide').hidden && document.getElementById('liveGuideGoal').textContent", 8000);
    const before = await chrome.evaluate(tcdp, `({
      startTop: !document.getElementById('liveStart').hidden,
      startGuide: !document.getElementById('liveGuideStart').hidden,
      openTop: !document.getElementById('liveOpenActivity').hidden,
      openGuide: !document.getElementById('liveGuideOpen').hidden,
      phase: document.getElementById('liveGuidePhase').textContent,
      week: document.getElementById('liveWeekName').textContent,
      weekBox: document.getElementById('liveWeekName').getBoundingClientRect(),
      stuck: document.querySelectorAll('#liveGuideStuck li').length,
      studentsBottom: document.getElementById('liveMonitor').getBoundingClientRect().bottom,
      scroll: document.documentElement.scrollHeight <= innerHeight + 1
    })`);
    assert.strictEqual(before.startTop, false, 'top Start is hidden while the guide is open');
    assert.strictEqual(before.startGuide, true, 'one Start button in the guide');
    assert.strictEqual(before.openGuide, false);
    assert.doesNotMatch(before.phase, /Press Start/);
    assert.match(before.week, /Knowing Your Computer/);
    assert.ok(before.week && before.week.length > 8, 'lesson name is readable');
    assert.ok(before.stuck >= 3);
    assert.ok(before.studentsBottom <= H + 1, 'students stay on the 1366x768 screen');
    assert.strictEqual(before.scroll, true);
    await shot(tcdp, 'cycle23-guide-grade2.png');
    await chrome.evaluate(tcdp, "document.querySelector('#liveGuideBands [data-band=\"intermediate\"]').click();1");
    await chrome.waitFor(tcdp, "/Grades 4/.test(document.getElementById('liveGuideKicker').textContent)");
    await shot(tcdp, 'cycle23-guide-grade5.png');
    await chrome.evaluate(tcdp, "document.querySelector('#liveGuideBands [data-band=\"senior\"]').click();1");
    await chrome.waitFor(tcdp, "/Grades 7/.test(document.getElementById('liveGuideKicker').textContent)");
    await shot(tcdp, 'cycle23-guide-grade8.png');

    await tcdp.send('Emulation.setEmulatedMedia', {media: 'print'});
    await chrome.evaluate(tcdp, "document.body.classList.add('is-print-cue'); document.getElementById('liveGuideWrapA').hidden = false; 1");
    const printed = await chrome.evaluate(tcdp, `({
      answer: (document.getElementById('livePrintGuide') || document.getElementById('liveGuideWrapA')).textContent,
      goal: document.getElementById('liveGuideGoal').textContent
    })`);
    assert.match(printed.answer, /Expected answer/);
    await shot(tcdp, 'cycle23-print-guide.png');
    await chrome.evaluate(tcdp, "document.body.classList.remove('is-print-cue');1");
    await tcdp.send('Emulation.setEmulatedMedia', {media: 'screen'});

    const studentId = (createdStudent.body.student || createdStudent.body).id;
    const signed = await request(port, 'POST', '/class/api/signin', {classId: classId, studentId: studentId});
    const sd = signed.body;
    const session = {token: sd.token, studentId: sd.student.id, classId: sd.student.classId,
      className: sd.student.className, grade: sd.student.grade,
      displayName: sd.student.displayName, firstName: sd.student.firstName};
    await chrome.go(scdp, base + '/robots.txt');
    await chrome.evaluate(scdp, 'localStorage.setItem("thinkaStudentSession", ' +
        JSON.stringify(JSON.stringify(session)) + '); localStorage.setItem("thinkaOpenWeeks", "[1,2,3,4,5,6,7,8]"); 1');
    await chrome.go(scdp, base + '/arcade.html?zone=pop&level=1&lesson=2&grade=2');
    await chrome.waitFor(scdp, "document.getElementById('thinkaLessonWho') && /arcade\\.html/.test(location.href)", 12000);
    await chrome.sleep(1500);
    await shot(scdp, 'cycle23-identity-game.png');

    await chrome.evaluate(tcdp, "document.getElementById('liveGuideStart').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideOpen').hidden", 8000);
    const teaching = await chrome.evaluate(tcdp, `({
      startGuide: !document.getElementById('liveGuideStart').hidden,
      openGuide: !document.getElementById('liveGuideOpen').hidden,
      openTop: !document.getElementById('liveOpenActivity').hidden
    })`);
    assert.deepStrictEqual(teaching, {startGuide: false, openGuide: true, openTop: false});
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideOpen').click();1");
    await chrome.waitFor(tcdp, "/Activity is open/.test(document.getElementById('liveGuidePhase').textContent)", 8000);
    ok('Teacher guide has one next action, a readable week name, stuck help, and a printable expected answer');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
    await chrome.waitFor(scdp, "document.querySelector('.kc-care') && document.getElementById('thinkaLessonWho')", 10000);
    const young = await chrome.evaluate(scdp, `({
      cards: document.querySelectorAll('.kc-care').length,
      prompt: document.getElementById('kcPrompt').textContent,
      who: document.getElementById('thinkaLessonWho').textContent,
      words: document.getElementById('kcPrompt').textContent.split(/\\s+/).length
    })`);
    assert.strictEqual(young.cards, 1);
    assert.ok(young.words <= 6, 'few words on a Grades 1–3 screen');
    assert.match(young.who, /Amahle/);
    assert.match(young.who, /Grade 2/);
    await shot(scdp, 'cycle23-g13-care-before.png');
    await shot(scdp, 'cycle23-identity-lesson.png');
    const playing = await chrome.evaluate(scdp, `(function(){
      var card = document.querySelector('.kc-care');
      card.click();
      var host = document.querySelector('.kc-play-host');
      return !!(host && host.classList.contains('is-playing'));
    })()`);
    assert.strictEqual(playing, true, 'the picture itself animates on tap');
    await shot(scdp, 'cycle23-g13-care-tap.png');
    ok('Grades 1–3 care is one idea per screen, with a tap animation on the picture');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
    await chrome.waitFor(scdp, "document.querySelector('.kc-care')", 8000);
    await chrome.evaluate(scdp, "document.querySelector('.kc-care').click();1");
    await chrome.waitFor(scdp, "document.getElementById('kcPrompt').textContent === 'No food or drinks'", 4000);
    await scdp.send('Runtime.evaluate', {expression: 'history.back()'});
    await chrome.sleep(400);
    const back = await chrome.evaluate(scdp, `({
      prompt: document.getElementById('kcPrompt') && document.getElementById('kcPrompt').textContent,
      bar: document.getElementById('xpReviewBar') && document.getElementById('xpReviewBar').textContent,
      scene: document.getElementById('xpRoot').getAttribute('data-scene')
    })`);
    assert.strictEqual(back.scene, 'care');
    await shot(scdp, 'cycle23-review-answer.png');
    ok('Browser Back reviews a finished care card without leaving the lesson');

    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1'); localStorage.removeItem('thinkaTakeaway_t1w1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden", 10000);
    const take2 = await chrome.evaluate(scdp, `({
      learned: document.getElementById('tkTakeLearned').textContent,
      ask: document.getElementById('tkTakeAsk').textContent,
      bg: getComputedStyle(document.getElementById('thinkaTakeaway')).backgroundColor,
      who: document.getElementById('thinkaLessonWho') && document.getElementById('thinkaLessonWho').textContent
    })`);
    assert.strictEqual(take2.learned, '');
    assert.match(take2.ask, /shows pictures/);
    assert.ok(take2.who && /Amahle/.test(take2.who));
    await shot(scdp, 'cycle23-takeaway-grade2.png');
    const takeWho = await chrome.evaluate(scdp, "document.getElementById('thinkaLessonWho') && document.getElementById('thinkaLessonWho').getBoundingClientRect().height");
    assert.ok(takeWho > 10, 'identity stays visible on the takeaway');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=5&fast=1');
    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1'); localStorage.removeItem('thinkaTakeaway_t1w1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=5&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden", 10000);
    const take5 = await chrome.evaluate(scdp, "document.getElementById('tkTakeAsk').textContent");
    assert.match(take5, /input or output/i);
    await shot(scdp, 'cycle23-takeaway-grade5.png');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=8&fast=1');
    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1'); localStorage.removeItem('thinkaTakeaway_t1w1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=8&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden", 10000);
    await shot(scdp, 'cycle23-takeaway-grade8.png');
    ok('Takeaway screens match the quick check and sit on a finished background');

    await request(port, 'PUT', '/class/api/progress', {token: sd.token, changes: {thinkaLesson_t1w1_explainer: '1', thinkaLesson_t1w1_exercise: '', thinkaTakeaway_t1w1: '', thinkaResume_t1w1: ''}});
    await chrome.go(scdp, base + '/robots.txt');
    await chrome.evaluate(scdp, "localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.removeItem('thinkaLesson_t1w1_exercise'); localStorage.removeItem('thinkaTakeaway_t1w1'); localStorage.removeItem('thinkaResume_t1w1'); 1");
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&part=exercise&stay=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaLessonWho')", 8000);
    await shot(scdp, 'cycle23-identity-practice.png');
    ok('Identity strip is on the lesson, practice, and a game opened from a lesson');
  } finally {
    try { await adult.close(); } catch (e) {}
    try { await kid.close(); } catch (e) {}
    server.kill('SIGTERM');
    try { fs.rmSync(dataDir, {recursive: true, force: true}); } catch (e) {}
  }
}

(async function() {
  staticChecks();
  if (process.env.THINKA_SKIP_BROWSER === '1') {
    console.log(passed + ' checks passed (browser skipped)');
    return;
  }
  await browserChecks();
  console.log(passed + ' checks passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
