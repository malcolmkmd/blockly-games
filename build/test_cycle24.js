#!/usr/bin/env node
/**
 * Cycle 24: Teacher lesson run sheet, review, fewer repeated prompts,
 * takeaway check before the answer, identity in game headers, badges.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle24.js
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
const basics = require('./basics_walk.js');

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
      ['teach', 'activity', 'practice', 'wrap'].forEach((id) => {
        const s = g.stages[id];
        assert.ok(s && s.say.length >= 1 && s.say.length <= 2, 'week ' + w + ' ' + band + ' ' + id + ' say');
        assert.ok(s.show && s.children && s.correct, 'week ' + w + ' ' + band + ' ' + id + ' stage');
        s.say.forEach((line) => assert.match(line, /“|”|"/, 'spoken line'));
      });
      const take = box.ThinkaTakeaway.dataFor({week: w, band: band, grade: band === 'foundation' ? 2 : (band === 'senior' ? 8 : 5)});
      assert.ok(take.item.ask && take.item.learned);
    });
  }
  assert.match(read('live.html'), /id="liveStageSay"/);
  assert.match(read('live.html'), /Start practice/);
  assert.match(read('live.html'), /Ask the wrap-up question/);
  assert.match(read('live.html'), /Reveal answer/);
  assert.match(read('live.html'), /End lesson/);
  assert.match(read('live.html'), /Full guide/);
  assert.match(read('keys.html'), /identity\.js/);
  const makefile = fs.readFileSync(path.join(ROOT, 'Makefile'), 'utf8');
  assert.match(makefile, /node build\/test_cycle24\.js/);
  assert.match(makefile, /node build\/test_cycle23\.js/);
  ok('run-sheet guides, takeaways and Makefile entry are in place');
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

async function pickClass(cdp, classId) {
  await chrome.evaluate(cdp, `document.getElementById('liveClassPick').value = ${JSON.stringify(classId)}; document.getElementById('liveClassPick').dispatchEvent(new Event('change')); 1`);
  await chrome.waitFor(cdp, "!document.getElementById('liveGuide').hidden && document.getElementById('liveStageSay').children.length", 8000);
}

async function browserChecks() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-c24-'));
  const port = await freePort();
  const server = await startServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  const adult = await chrome.launchChrome(W, H);
  const kid = await chrome.launchChrome(W, H);
  const tcdp = adult.cdp;
  const scdp = kid.cdp;
  try {
    const created = await request(port, 'POST', '/class/api/classes', {name: 'Cycle 24 Club', grade: 2, day: 'Tuesday'});
    const classId = created.body.class.id;
    const createdStudent = await request(port, 'POST', '/class/api/classes/' + classId + '/students',
        {firstName: 'Amahle', surnameInitial: 'K', grade: 2});
    await request(port, 'POST', '/class/api/classes/' + classId + '/students',
        {firstName: 'Lebo', surnameInitial: 'M', grade: 2});
    await request(port, 'POST', '/class/api/classes/' + classId + '/students',
        {firstName: 'Sipho', surnameInitial: 'N', grade: 8});
    const grade6 = await request(port, 'POST', '/class/api/classes/' + classId + '/students',
        {firstName: 'Naledi', surnameInitial: 'P', grade: 6});

    await openDashboard(tcdp, base);
    await pickClass(tcdp, classId);
    const before = await chrome.evaluate(tcdp, `({
      start: !document.getElementById('liveGuideStart').hidden,
      say: document.getElementById('liveStageSay').innerText,
      nextHidden: document.getElementById('liveNext').hidden,
      scroll: document.documentElement.scrollHeight <= innerHeight + 1,
      stage: document.querySelector('.live-stagebar .is-now') && document.querySelector('.live-stagebar .is-now').textContent
    })`);
    assert.strictEqual(before.start, true);
    assert.match(before.say, /look after our laptops/);
    assert.strictEqual(before.nextHidden, true);
    assert.strictEqual(before.scroll, true);
    assert.match(before.stage, /Teach/);
    await shot(tcdp, 'cycle24-g13-before.png');

    await chrome.evaluate(tcdp, "document.getElementById('liveGuideStart').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideOpen').hidden", 8000);
    await shot(tcdp, 'cycle24-g13-teach.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideOpen').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuidePractice').hidden", 8000);
    const studentIdEarly = (createdStudent.body.student || createdStudent.body).id;
    const signedEarly = await request(port, 'POST', '/class/api/signin', {classId: classId, studentId: studentIdEarly});
    const sdEarly = signedEarly.body;
    const sessionEarly = {token: sdEarly.token, studentId: sdEarly.student.id, classId: sdEarly.student.classId,
      className: sdEarly.student.className, grade: sdEarly.student.grade,
      displayName: sdEarly.student.displayName, firstName: sdEarly.student.firstName};
    await chrome.go(scdp, base + '/robots.txt');
    await chrome.evaluate(scdp, 'localStorage.setItem("thinkaStudentSession", ' +
        JSON.stringify(JSON.stringify(sessionEarly)) + '); localStorage.setItem("thinkaOpenWeeks", "[1,2,3,4,5,6,7,8]"); 1');
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaLessonWho')", 10000);
    await chrome.waitFor(tcdp, "/Joined [1-9]/.test(document.getElementById('liveLiveCounts').innerText)", 12000);
    await shot(tcdp, 'cycle24-g13-activity.png');
    await chrome.evaluate(scdp, "document.getElementById('xpHelp') && document.getElementById('xpHelp').click();1");
    await chrome.waitFor(tcdp, "/Need help [1-9]/.test(document.getElementById('liveLiveCounts').innerText)", 12000);
    await shot(tcdp, 'cycle24-g13-help.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveGuidePractice').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideWrapAsk').hidden", 8000);
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideWrapAsk').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideAnswerBtn').hidden", 8000);
    const wrap = await chrome.evaluate(tcdp, `({
      q: document.getElementById('liveGuideWrapQ').textContent,
      say: document.getElementById('liveStageSay').innerText,
      sayHidden: document.getElementById('liveSayBlock').hidden,
      reveal: !document.getElementById('liveGuideAnswerBtn').hidden,
      next: document.getElementById('liveNext').hidden,
      phase: document.getElementById('liveGuidePhase').textContent,
      answerShown: /The screen/.test(document.getElementById('liveStageCorrect').textContent) &&
        !document.getElementById('liveStageCorrect').parentNode.hidden
    })`);
    assert.match(wrap.q, /shows the pictures/);
    assert.match(wrap.say, /Which part shows the pictures/);
    assert.strictEqual(wrap.sayHidden, false);
    assert.strictEqual(wrap.reveal, true);
    assert.strictEqual(wrap.next, true);
    assert.strictEqual(wrap.answerShown, false);
    assert.match(wrap.phase, /wrap-up question/);
    await shot(tcdp, 'cycle24-g13-wrap.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideAnswerBtn').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideEnd').hidden && /Expected answer/.test(document.getElementById('liveGuideWrapA').textContent)", 4000);
    const revealFit = await chrome.evaluate(tcdp, `(function(){
      var help = document.getElementById('liveHelp');
      var last = help && help.querySelector('li:last-child');
      var foot = document.querySelector('.live-guide-foot');
      return {
        helpOpen: !!(help && help.open),
        lastVisible: !!(last && last.getBoundingClientRect().bottom <= foot.getBoundingClientRect().top + 1),
        scroll: document.documentElement.scrollHeight <= innerHeight + 1
      };
    })()`);
    assert.strictEqual(revealFit.helpOpen, true);
    assert.strictEqual(revealFit.lastVisible, true, 'wrap-up Help stays fully visible');
    assert.strictEqual(revealFit.scroll, true);
    await shot(tcdp, 'cycle24-g13-reveal.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveFullGuideBtn').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveFullGuide').hidden", 4000);
    await shot(tcdp, 'cycle24-g13-full.png');
    await chrome.evaluate(tcdp, "document.body.classList.add('is-print-cue'); document.getElementById('livePrintGuide').hidden = false; 1");
    await tcdp.send('Emulation.setEmulatedMedia', {media: 'print'});
    const printed = await chrome.evaluate(tcdp, `({
      text: document.getElementById('livePrintGuide').textContent,
      shown: getComputedStyle(document.getElementById('livePrintGuide')).display
    })`);
    assert.match(printed.text, /Expected answer: The screen/);
    assert.notStrictEqual(printed.shown, 'none');
    await chrome.evaluate(tcdp, "window.scrollTo(0,0); document.getElementById('livePrintGuide').scrollIntoView(); 1");
    await shot(tcdp, 'cycle24-print-guide.png');
    await chrome.evaluate(tcdp, `(function(){
      var nodes = document.getElementById('livePrintGuide').querySelectorAll('p, h2');
      for (var i = 0; i < nodes.length; i++) {
        if (/Expected answer/.test(nodes[i].textContent)) { nodes[i].scrollIntoView(); break; }
      }
      return 1;
    })()`);
    await shot(tcdp, 'cycle24-print-answer.png');
    await chrome.evaluate(tcdp, "document.body.classList.remove('is-print-cue');1");
    await tcdp.send('Emulation.setEmulatedMedia', {media: 'screen'});
    await chrome.evaluate(tcdp, "document.getElementById('liveFullGuideBtn').click();1");
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideEnd').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveEndSummary').hidden", 8000);
    await shot(tcdp, 'cycle24-g13-end.png');
    ok('Teacher run sheet walks Teach, Activity, Practice and Wrap-up with one next action');

    await chrome.evaluate(tcdp, "document.querySelector('#liveGuideBands [data-band=\"senior\"]').click();1");
    await chrome.waitFor(tcdp, "/Grades 7/.test(document.getElementById('liveGuideKicker').textContent)", 4000);
    await shot(tcdp, 'cycle24-g79-before.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideStart').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideOpen').hidden", 8000);
    await chrome.evaluate(tcdp, "document.querySelector('#liveGuideBands [data-band=\"senior\"]').click();1");
    await chrome.waitFor(tcdp, "/Grades 7/.test(document.getElementById('liveGuideKicker').textContent)", 4000);
    await shot(tcdp, 'cycle24-g79-teach.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideOpen').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuidePractice').hidden", 8000);
    await shot(tcdp, 'cycle24-g79-activity.png');
    await chrome.waitFor(tcdp, "/Need help [1-9]/.test(document.getElementById('liveLiveCounts').innerText)", 12000);
    await shot(tcdp, 'cycle24-g79-help.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveGuidePractice').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideWrapAsk').hidden", 8000);
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideWrapAsk').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideAnswerBtn').hidden", 8000);
    await shot(tcdp, 'cycle24-g79-wrap.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideAnswerBtn').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveGuideEnd').hidden", 4000);
    await shot(tcdp, 'cycle24-g79-reveal.png');
    await chrome.evaluate(tcdp, "document.getElementById('liveFullGuideBtn').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveFullGuide').hidden", 4000);
    await shot(tcdp, 'cycle24-g79-full.png');
    await chrome.evaluate(tcdp, "document.body.classList.add('is-print-cue'); document.getElementById('livePrintGuide').hidden = false; 1");
    await tcdp.send('Emulation.setEmulatedMedia', {media: 'print'});
    await chrome.evaluate(tcdp, "window.scrollTo(0,0); 1");
    await shot(tcdp, 'cycle24-g79-print.png');
    await chrome.evaluate(tcdp, "document.body.classList.remove('is-print-cue');1");
    await tcdp.send('Emulation.setEmulatedMedia', {media: 'screen'});
    await chrome.evaluate(tcdp, "document.getElementById('liveFullGuideBtn').click();1");
    await chrome.evaluate(tcdp, "document.getElementById('liveGuideEnd').click();1");
    await chrome.waitFor(tcdp, "!document.getElementById('liveEndSummary').hidden", 8000);
    await shot(tcdp, 'cycle24-g79-end.png');

    const studentId = (createdStudent.body.student || createdStudent.body).id;
    const signed = await request(port, 'POST', '/class/api/signin', {classId: classId, studentId: studentId});
    const sd = signed.body;
    const session = {token: sd.token, studentId: sd.student.id, classId: sd.student.classId,
      className: sd.student.className, grade: sd.student.grade,
      displayName: sd.student.displayName, firstName: sd.student.firstName};
    await chrome.go(scdp, base + '/robots.txt');
    await chrome.evaluate(scdp, 'localStorage.setItem("thinkaStudentSession", ' +
        JSON.stringify(JSON.stringify(session)) + '); localStorage.setItem("thinkaOpenWeeks", "[1,2,3,4,5,6,7,8]"); 1');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
    await chrome.waitFor(scdp, "document.querySelector('.kc-care') && document.getElementById('thinkaLessonWho')", 10000);
    const who = await chrome.evaluate(scdp, `({
      text: document.getElementById('thinkaLessonWho').innerText,
      nameClip: document.querySelector('.xp-who-lesson').scrollWidth > document.querySelector('.xp-who-lesson').clientWidth + 1,
      metaClip: document.querySelector('.xp-who-meta').scrollWidth > document.querySelector('.xp-who-meta').clientWidth + 1
    })`);
    assert.match(who.text, /Knowing Your Computer/);
    assert.match(who.text, /Grade 2/);
    assert.match(who.text, /Step 1 of/);
    assert.strictEqual(who.nameClip, false, 'lesson name is fully readable');
    assert.strictEqual(who.metaClip, false, 'grade, week and step are fully readable');
    await shot(scdp, 'cycle24-g13-care.png');
    await chrome.evaluate(scdp, "document.querySelector('.kc-care').click();1");
    await chrome.waitFor(scdp, "document.getElementById('kcPrompt').textContent === 'No food or drinks'", 4000);
    await scdp.send('Runtime.evaluate', {expression: 'history.back()'});
    await chrome.sleep(400);
    const careReview = await chrome.evaluate(scdp, `({
      say: document.querySelector('.kc-care-say') && document.querySelector('.kc-care-say').textContent,
      bar: document.getElementById('xpReviewBar') && document.getElementById('xpReviewBar').innerText,
      go: document.getElementById('xpReviewBack') && document.getElementById('xpReviewBack').textContent
    })`);
    assert.ok(careReview.say && careReview.say.length > 4, 'care review shows the explanation');
    assert.match(careReview.go, /Back to where I was/);
    await shot(scdp, 'cycle24-g13-care-review.png');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
    await chrome.evaluate(scdp, `(function(){
      var session = localStorage.getItem('thinkaStudentSession');
      var open = localStorage.getItem('thinkaOpenWeeks');
      localStorage.clear();
      if (session) localStorage.setItem('thinkaStudentSession', session);
      if (open) localStorage.setItem('thinkaOpenWeeks', open);
      return 1;
    })()`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
    await basics.pass(chrome, scdp, {until: 'care'});
    await chrome.waitFor(scdp, "document.querySelector('.kc-care--one[data-part=\"screen\"], .kc-care--one')", 8000);
    await chrome.evaluate(scdp, "document.querySelector('.kc-care--one').click();1");
    await chrome.sleep(400);
    await scdp.send('Runtime.evaluate', {expression: 'history.back()'});
    await chrome.waitFor(scdp, "document.querySelector('.kc-care--one.is-fit') && /Looking back/.test(document.body.innerText)", 6000);
    const partReview = await chrome.evaluate(scdp, `({
      say: document.querySelector('.kc-care-say') && document.querySelector('.kc-care-say').textContent,
      fit: !!(document.querySelector('.kc-care--one.is-fit')),
      title: document.getElementById('kcPrompt') && document.getElementById('kcPrompt').textContent
    })`);
    assert.match(partReview.say, /Shows pictures/);
    assert.strictEqual(partReview.fit, true);
    await shot(scdp, 'cycle24-g13-parts-review.png');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1&part=exercise&stay=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaLessonWho')", 8000);
    await chrome.sleep(800);
    await shot(scdp, 'cycle24-g13-practice.png');
    await shot(scdp, 'cycle24-identity-practice.png');

    await chrome.go(scdp, base + '/arcade.html?zone=pop&level=1&lesson=2&grade=2');
    await chrome.waitFor(scdp, "document.getElementById('thinkaLessonWho')", 12000);
    await chrome.sleep(800);
    const arcadeWho = await chrome.evaluate(scdp, `({
      parent: document.getElementById('thinkaLessonWho').parentElement.className,
      playing: document.getElementById('arcadePlayer') && getComputedStyle(document.getElementById('arcadePlayer')).display
    })`);
    assert.match(arcadeWho.parent, /veld-top|thinka-header|xp-who-host/);
    await shot(scdp, 'cycle24-identity-firefly.png');

    await chrome.go(scdp, base + '/keys.html?lesson=3&grade=2');
    await chrome.sleep(800);
    await chrome.evaluate(scdp, `(function(){
      var btn = document.querySelector('.who-name');
      if (btn) btn.click();
      return 1;
    })()`);
    await chrome.sleep(400);
    await chrome.evaluate(scdp, `(function(){
      var yes = Array.from(document.querySelectorAll('button')).find(function(el){ return /Yes/.test(el.textContent); });
      if (yes) yes.click();
      return 1;
    })()`);
    await chrome.waitFor(scdp, "document.querySelector('header') && document.getElementById('thinkaLessonWho') && document.getElementById('thinkaLessonWho').parentElement.tagName === 'HEADER'", 15000);
    await chrome.waitFor(scdp, "document.getElementById('thinkaDone') && document.getElementById('thinkaDone').offsetParent", 8000);
    const keysWho = await chrome.evaluate(scdp, `({
      parent: document.getElementById('thinkaLessonWho').parentElement.tagName,
      bar: !!document.getElementById('thinkaLessonWhoBar')
    })`);
    assert.strictEqual(keysWho.parent, 'HEADER', 'Meteor Type identity sits in the game header');
    assert.strictEqual(keysWho.bar, false, 'Meteor Type identity sits in the game header');
    const keysDone = await chrome.evaluate(scdp, `({
      done: !!(document.getElementById('thinkaDone') && document.getElementById('thinkaDone').offsetParent),
      meta: document.querySelector('#thinkaLessonWho .xp-who-meta') && document.querySelector('#thinkaLessonWho .xp-who-meta').textContent
    })`);
    assert.strictEqual(keysDone.done, true, 'Meteor Type keeps I\'m done');
    await shot(scdp, 'cycle24-identity-meteor.png');

    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1'); localStorage.removeItem('thinkaTakeaway_t1w1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=2&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('thinkaTakeaway') && !document.getElementById('thinkaTakeaway').hidden", 10000);
    const takeAsk = await chrome.evaluate(scdp, `({
      learnedHidden: document.getElementById('tkTakeLearned').hidden,
      ask: document.getElementById('tkTakeAsk').textContent
    })`);
    assert.strictEqual(takeAsk.learnedHidden, true);
    await shot(scdp, 'cycle24-takeaway-grade2.png');
    await chrome.evaluate(scdp, "document.querySelector('.tk-take-choice[data-answer=\"screen\"]').click();1");
    await chrome.waitFor(scdp, "!document.getElementById('tkTakeLearned').hidden", 4000);

    const g6id = (grade6.body.student || grade6.body).id;
    const signed6 = await request(port, 'POST', '/class/api/signin', {classId: classId, studentId: g6id});
    const s6 = signed6.body;
    await chrome.go(scdp, base + '/robots.txt');
    await chrome.evaluate(scdp, 'localStorage.setItem("thinkaStudentSession", ' + JSON.stringify(JSON.stringify({
      token: s6.token, studentId: s6.student.id, classId: s6.student.classId, className: s6.student.className,
      grade: s6.student.grade, displayName: s6.student.displayName, firstName: s6.student.firstName
    })) + '); 1');
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=6&fast=1');
    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1'); localStorage.removeItem('thinkaTakeaway_t1w1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=6&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('tkTakeAsk')", 10000);
    const takeDone = await chrome.evaluate(scdp, "document.querySelectorAll('.who-done, #thinkaDone').length");
    assert.strictEqual(takeDone, 1, 'one I\'m done control');
    await shot(scdp, 'cycle24-takeaway-grade6.png');

    const g8id = (await request(port, 'GET', '/class/api/classes/' + classId + '/report')).body.students
        .filter(function(s) { return s.grade === 8; })[0].id;
    const signed8 = await request(port, 'POST', '/class/api/signin', {classId: classId, studentId: g8id});
    const s8 = signed8.body;
    await chrome.go(scdp, base + '/robots.txt');
    await chrome.evaluate(scdp, 'localStorage.setItem("thinkaStudentSession", ' + JSON.stringify(JSON.stringify({
      token: s8.token, studentId: s8.student.id, classId: s8.student.classId, className: s8.student.className,
      grade: s8.student.grade, displayName: s8.student.displayName, firstName: s8.student.firstName
    })) + '); 1');
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=8&fast=1');
    await chrome.evaluate(scdp, `localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1'); localStorage.removeItem('thinkaTakeaway_t1w1'); 1`);
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=8&fast=1');
    await chrome.waitFor(scdp, "document.getElementById('tkTakeAsk')", 10000);
    await shot(scdp, 'cycle24-takeaway-grade8.png');

    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=5&fast=1&stay=1');
    await chrome.evaluate(scdp, 'localStorage.clear();1');
    await chrome.evaluate(scdp, 'localStorage.setItem("thinkaStudentSession", ' + JSON.stringify(JSON.stringify({
      token: s6.token, studentId: s6.student.id, classId: s6.student.classId, className: s6.student.className,
      grade: 5, displayName: s6.student.displayName, firstName: s6.student.firstName
    })) + '); 1');
    await chrome.go(scdp, base + '/lesson-play.html?week=1&grade=5&fast=1&stay=1');
    await basics.pass(chrome, scdp);
    await chrome.waitFor(scdp, "document.querySelector('.bn-mission') && document.querySelector('[data-screw]')", 8000);
    await chrome.evaluate(scdp, `(function(){
      function tap(sel) {
        var el = document.querySelector(sel);
        if (!el) return;
        el.dispatchEvent(new MouseEvent('click', {bubbles: true}));
      }
      tap('[data-screw="0"]');
      tap('.bn-tray');
      tap('[data-screw="1"]');
      tap('.bn-tray');
      return 1;
    })()`);
    await chrome.waitFor(scdp, "document.getElementById('bnKeyAny')", 6000);
    await scdp.send('Runtime.evaluate', {expression: 'history.back()'});
    await chrome.waitFor(scdp, "document.querySelector('.bn-review-card')", 6000);
    const benchReview = await chrome.evaluate(scdp, "document.querySelector('.bn-review-card').innerText");
    assert.match(benchReview, /You did/);
    assert.match(benchReview, /Why it worked/);
    await shot(scdp, 'cycle24-bench-review.png');

    const signedBoard = await request(port, 'POST', '/class/api/signin', {classId: classId, studentId: studentId});
    await request(port, 'PUT', '/class/api/progress', {
      token: signedBoard.body.token,
      changes: {
        thinkaMetric_t1w1_exercise: '{"stars":3,"attempts":2,"completedAt":20}',
        thinkaBonus_t1w1: '{"rounds":5,"xp":15}',
        thinkaRewards: JSON.stringify({points: 80, badges: [
          'first-lamp', 'computer-care', 'steady-mouse', 'typing-speed', 'trail-maker',
          'loop-maker', 'bug-fixer', 'perfect-week', 'brave-try'
        ], seen: []})
      }
    });
    await chrome.evaluate(tcdp, "document.getElementById('liveTabToday').click();1");
    await chrome.waitFor(tcdp, "document.querySelector('.live-badge-all') && /medal/.test(document.querySelector('.live-badge-all').textContent)", 12000);
    await shot(tcdp, 'cycle24-board-medals.png');

    await chrome.go(scdp, base + '/index.html');
    await chrome.evaluate(scdp, `localStorage.setItem('thinkaRewards', JSON.stringify({points:40, badges:[
      'first-lamp','computer-care','steady-mouse','typing-speed','trail-maker','loop-maker','bug-fixer',
      'perfect-week','brave-try','five-bonus','ten-bonus','signal-tower','bench-tech','shipped',
      'surprise-karoo-par','surprise-karoo-clean','surprise-fynbos-gems','surprise-fynbos-spot',
      'surprise-depot-par','surprise-cloudhop-par','surprise-tidepool-loop','surprise-firefly-loop'
    ], seen:[]}));
    localStorage.setItem('thinkaSurprise', JSON.stringify({found:{
      'surprise-karoo-par':1,'surprise-karoo-clean':1,'surprise-fynbos-gems':1,'surprise-fynbos-spot':1,
      'surprise-depot-par':1,'surprise-cloudhop-par':1,'surprise-tidepool-loop':1,'surprise-firefly-loop':1
    }})); 1`);
    await chrome.go(scdp, base + '/index.html');
    await chrome.waitFor(scdp, "document.querySelector('.mp-badge')", 10000);
    const badges = await chrome.evaluate(scdp, `(function(){
      var nodes = Array.prototype.slice.call(document.querySelectorAll('.mp-badge'));
      var tops = {};
      nodes.forEach(function(el) { tops[Math.round(el.getBoundingClientRect().top)] = (tops[Math.round(el.getBoundingClientRect().top)] || 0) + 1; });
      var rows = Object.keys(tops).map(function(k) { return tops[k]; });
      var clipped = nodes.some(function(el) {
        var box = el.getBoundingClientRect();
        var host = document.querySelector('.my-progress').getBoundingClientRect();
        return box.bottom > host.bottom + 1 || box.right > host.right + 1;
      });
      return {
        n: nodes.length,
        next: !!document.getElementById('mpBadgeNext'),
        rows: rows,
        clipped: clipped
      };
    })()`);
    assert.ok(badges.n >= 18, 'badge collection shows a full page');
    assert.strictEqual(badges.n % 6, 0, 'badge page is complete rows');
    assert.ok(badges.rows.every(function(n) { return n === 6; }), 'each badge row is complete');
    assert.strictEqual(badges.clipped, false, 'no badge is clipped');
    assert.strictEqual(badges.next, true, 'more badges are one tap away');
    await shot(scdp, 'cycle24-badges.png');
    ok('Lesson review, practice, identity and takeaway checks are in place');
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
