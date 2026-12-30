#!/usr/bin/env node
/**
 * Cycle 21: Term 1 teacher guides sit in the centre of Today's Class, and
 * every Term 1 lesson ends with an "I learned…" takeaway plus a quick check.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle21.js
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

function staticChecks() {
  const box = {console};
  box.window = box;
  box.globalThis = box;
  vm.createContext(box);
  vm.runInContext(read('lessons/teach-guide.js'), box);
  vm.runInContext(read('lessons/takeaway.js'), box);
  const bands = ['foundation', 'intermediate', 'senior'];
  for (let w = 1; w <= 8; w++) {
    bands.forEach((band) => {
      const g = box.ThinkaTeachGuide.forWeek(w, band);
      assert.ok(g.goal && g.goal.length > 12, 'week ' + w + ' ' + band + ' goal');
      assert.ok(g.teach.length >= 3, 'week ' + w + ' teach');
      assert.ok(g.say.length >= 3, 'week ' + w + ' say');
      assert.ok(g.watch.length >= 3, 'week ' + w + ' watch');
      assert.ok(g.wrap && g.wrap.q && g.wrap.a, 'week ' + w + ' wrap');
      assert.ok(g.flow.length === 4, 'week ' + w + ' flow');
      g.say.forEach((line) => assert.match(line, /“|”|"/, 'spoken line'));
      const take = box.ThinkaTakeaway.dataFor({week: w, band: band, grade: band === 'foundation' ? 2 : (band === 'senior' ? 8 : 5)});
      assert.ok(/^I learned/.test(take.item.learned), 'takeaway week ' + w);
      assert.strictEqual(take.item.choices.length, 3);
      assert.strictEqual(take.item.choices.filter((c) => c.ok).length, 1);
      assert.ok(take.item.ask && take.item.choices.every((c) => c.label), 'question matches choices');
      if (band === 'foundation') {
        take.item.choices.forEach((c) => assert.ok(c.pic, 'Grades 1–3 choices are pictures'));
        assert.ok(take.item.learned.split(/\s+/).length <= 12, 'short Grades 1–3 takeaway');
      }
    });
  }
  const html = read('live.html');
  assert.match(html, /id="liveGuideGoal"/);
  assert.match(html, /id="liveGuideSay"/);
  assert.match(html, /id="liveGuideWatch"/);
  assert.match(html, /id="liveGuideWrapQ"/);
  assert.match(html, /id="liveGuideAnswerBtn"/);
  assert.doesNotMatch(html, /<h2 id="cueTitle">Cue card<\/h2>/);
  assert.match(read('lesson-play.html'), /lessons\/takeaway\.js/);
  assert.match(read('lesson-play.html'), /lessons\/identity\.js/);
  const makefile = fs.readFileSync(path.join(ROOT, 'Makefile'), 'utf8');
  assert.match(makefile, /node build\/test_cycle21\.js/);
  ok('Term 1 guides and takeaways exist for every week and grade band; dashboard and lesson pages load them');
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
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-c21-'));
  const port = await freePort();
  const server = await startServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  const adult = await chrome.launchChrome(W, H);
  const kid = await chrome.launchChrome(W, H);
  const tcdp = adult.cdp;
  const scdp = kid.cdp;
  try {
    const created = await request(port, 'POST', '/class/api/classes', {name: 'Cycle 21 Club', grade: 2, day: 'Tuesday'});
    assert.ok(created.body && created.body.class && created.body.class.id, 'class created ' + JSON.stringify(created.body));
    const classId = created.body.class.id;
    const createdStudent = await request(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: 'Amahle', surnameInitial: 'K', grade: 2});
    await request(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: 'Lebo', surnameInitial: 'M', grade: 6});

    await openDashboard(tcdp, base);
    await chrome.evaluate(tcdp, `document.getElementById('liveClassPick').value = ${JSON.stringify(classId)}; document.getElementById('liveClassPick').dispatchEvent(new Event('change')); 1`);
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuide').hidden && document.getElementById('liveGuideGoal').textContent", 8000);
    const before = await chrome.evaluate(tcdp, `({
      goal: document.getElementById('liveGuideGoal').textContent,
      say: document.querySelectorAll('#liveGuideSay li').length,
      teach: document.querySelectorAll('#liveGuidePoints li').length,
      watch: document.querySelectorAll('#liveGuideWatch li').length,
      wrap: document.getElementById('liveGuideWrapQ').textContent,
      start: !document.getElementById('liveGuideStart').hidden,
      students: !document.getElementById('liveMonitor').hidden,
      cueHidden: document.getElementById('cuePanel').hidden,
      scroll: document.documentElement.scrollHeight <= innerHeight + 1
    })`);
    assert.ok(before.goal, 'guide goal is on screen before Start');
    assert.ok(before.say >= 3 && before.teach >= 3 && before.watch >= 3 && before.wrap);
    assert.strictEqual(before.start, true);
    assert.strictEqual(before.students, true, 'student progress sits beside the guide');
    assert.strictEqual(before.cueHidden, true, 'the side Cue card is gone');
    assert.strictEqual(before.scroll, true, 'Today\'s Class fits 1366x768');
    await shot(tcdp, 'cycle21-guide-grade2.png');

    await chrome.evaluate(tcdp, "document.querySelector('#liveGuideBands [data-band=\"intermediate\"]').click();1");
    await chrome.waitFor(tcdp, "/Grades 4/.test(document.getElementById('liveGuideKicker').textContent)");
    await shot(tcdp, 'cycle21-guide-grade6.png');

    await chrome.evaluate(tcdp, "document.getElementById('liveGuideStart').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideOpen').hidden && /Eyes up/.test(document.getElementById('liveGuidePhase').textContent)", 8000);
    await shot(tcdp, 'cycle21-start-lesson.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveFullGuideBtn').click();1");
    const answer = await chrome.evaluate(tcdp, "/Expected answer/.test(document.getElementById('liveFullStages').textContent)");
    assert.strictEqual(answer, true);
    await chrome.evaluate(tcdp, "document.getElementById('liveFullGuideBtn').click();1");
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideOpen').click();1");
    await chrome.waitFor(tcdp, "/Activity is open/.test(document.getElementById('liveGuidePhase').textContent)", 8000);
    const after = await chrome.evaluate(tcdp, "!document.getElementById('liveGuide').hidden && !document.getElementById('liveMonitor').hidden");
    assert.strictEqual(after, true, 'guide stays centre after Open Activity, with students alongside');
    ok('Teacher guide is the centre of Today\'s Class before, during and after Start Today\'s Lesson');

    const studentId = (createdStudent.body.student || createdStudent.body).id;
    const signed = await request(port, 'POST', '/class/api/signin', {classId: classId, studentId: studentId});
    assert.ok(signed.body && signed.body.token, 'Grade 2 student signed in');
    const sd = signed.body;
    const session = {token: sd.token, studentId: sd.student.id, classId: sd.student.classId,
      className: sd.student.className, grade: sd.student.grade,
      displayName: sd.student.displayName, firstName: sd.student.firstName};
    await chrome.go(scdp, base + '/robots.txt');
    await chrome.evaluate(scdp, 'localStorage.setItem("thinkaStudentSession", ' +
        JSON.stringify(JSON.stringify(session)) + ');1');

    function inspectIdentity() {
      var e = document.getElementById('thinkaLessonWho');
      if (!e) return null;
      var header = e.parentElement;
      var parts = ['.xp-who-av', '.xp-who-name', '.xp-who-meta'];
      var visible = parts.every(function(sel) {
        var part = e.querySelector(sel);
        if (!part) return false;
        var r = part.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0 || r.left < 0 || r.right > innerWidth) return false;
        var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!hit && e.contains(hit);
      });
      var steps = Array.from(header.querySelectorAll('.xp-step, .xp-step-nav')).filter(function(s) {
        return s.getClientRects().length > 0;
      });
      var covered = steps.some(function(s) {
        var r = s.getBoundingClientRect();
        var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !hit || !s.contains(hit);
      });
      return {text: header.innerText, visible: visible, covered: covered,
        parent: header.className, count: steps.length};
    }

    async function checkLessonIdentity(headerClass, label) {
      await chrome.waitFor(scdp, "(function(){var e=document.getElementById('thinkaLessonWho');" +
          "return !!e && e.getClientRects().length > 0 && e.parentElement.matches(" +
          JSON.stringify(headerClass) + ");})()", 8000);
      await chrome.sleep(500);
      const seen = await chrome.evaluate(scdp, '(' + inspectIdentity.toString() + ')()');
      assert.ok(seen.visible, label + ': identity is visible and not covered');
      assert.ok(seen.count > 0 && !seen.covered, label + ': steps are visible and not covered');
      assert.match(seen.text, /Amahle K/);
      assert.match(seen.text, /Grade 2/);
      assert.match(seen.text, /Knowing Your Computer/);
      assert.match(seen.text, /Step 1 of \d+/);
    }

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaLessonWho')", 8000);
    await checkLessonIdentity('.kc-hud', 'Week 1 lesson');
    await chrome.go(scdp, base + '/robots.txt');
    await chrome.evaluate(scdp, "localStorage.setItem('thinkaLesson_t1w1_explainer','1'); 1");
    await request(port, 'PUT', '/class/api/progress', {token: sd.token, changes: {thinkaLesson_t1w1_explainer: '1'}});
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1');
    await checkLessonIdentity('.xp-bar', 'Week 1 practice');
    ok('Signed-in child identity is visible during the Week 1 lesson and practice');
    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1'); localStorage.removeItem('thinkaTakeaway_t1w1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden && document.getElementById('tkTakeAsk')", 10000);
    const take2 = await chrome.evaluate(scdp, `({
      learned: document.getElementById('tkTakeLearned').hidden ? '' : document.getElementById('tkTakeLearned').textContent,
      ask: document.getElementById('tkTakeAsk').textContent,
      pics: document.querySelectorAll('.tk-take-pic').length,
      pressed: document.querySelectorAll('.tk-take-choice[aria-pressed="true"]').length,
      who: document.getElementById('thinkaLessonWho') && document.getElementById('thinkaLessonWho').textContent
    })`);
    assert.strictEqual(take2.learned, '', 'the answer stays hidden until the check');
    assert.match(take2.ask, /shows pictures/);
    assert.ok(take2.pics >= 3, 'Grade 2 check is picture-based');
    assert.strictEqual(take2.pressed, 0, 'no answer is preselected');
    assert.ok(take2.who && /Grade 2/.test(take2.who) && /Week 1/.test(take2.who), 'identity strip ' + take2.who);
    await shot(scdp, 'cycle21-takeaway-grade2.png');
    await chrome.evaluate(scdp, "document.querySelector('.tk-take-choice[data-answer=\"keys\"]').click();1");
    await chrome.waitFor(scdp, "document.getElementById('tkTakeHint').textContent.length > 3");
    await chrome.evaluate(scdp, "document.querySelector('.tk-take-choice[data-answer=\"screen\"]').click();1");
    await chrome.waitFor(scdp, "!document.getElementById('tkTakeLearned').hidden && /^I learned/.test(document.getElementById('tkTakeLearned').textContent)", 4000);
    await chrome.waitFor(scdp, "localStorage.getItem('thinkaTakeaway_t1w1') === '1'", 4000);
    ok('Grade 2 lesson ends with I learned and a picture quick check');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=6&fast=1');
    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1'); localStorage.removeItem('thinkaTakeaway_t1w1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=6&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden", 10000);
    const take6 = await chrome.evaluate(scdp, `({
      learnedHidden: document.getElementById('tkTakeLearned').hidden,
      ask: document.getElementById('tkTakeAsk').textContent,
      pics: document.querySelectorAll('.tk-take-pic').length,
      who: document.getElementById('thinkaLessonWho') && document.getElementById('thinkaLessonWho').textContent
    })`);
    assert.strictEqual(take6.learnedHidden, true);
    assert.match(take6.ask, /input or output/i);
    assert.strictEqual(take6.pics, 0, 'Grade 6 check uses words, not the Grades 1–3 pictures');
    await shot(scdp, 'cycle21-takeaway-grade6.png');
    await chrome.evaluate(scdp, "document.querySelector('.tk-take-choice[data-answer=\"in\"]').click();1");
    await chrome.waitFor(scdp, "!document.getElementById('tkTakeLearned').hidden && /^I learned/.test(document.getElementById('tkTakeLearned').textContent)", 4000);
    await chrome.waitFor(scdp, "localStorage.getItem('thinkaTakeaway_t1w1') === '1'", 4000);
    ok('Grade 6 lesson ends with I learned and a quick check');
  } finally {
    await adult.close();
    await kid.close();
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
