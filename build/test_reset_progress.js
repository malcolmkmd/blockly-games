#!/usr/bin/env node
/**
 * Teacher "Reset all student progress".
 *
 *   - wrong teacher code resets nothing (server checks the code);
 *   - the right teacher code clears every student's saved progress (stars,
 *     scores, lessons, unlocks, rewards, launched carts, showcase) and keeps
 *     classes, student names, grades, sign-ins and the teacher code;
 *   - a signed-in student laptop that still holds old progress clears it on
 *     its next sync instead of uploading it again, and can save new progress
 *     afterwards;
 *   - an unsigned laptop clears its own saved progress on its next page load;
 *   - the dashboard button has its own Settings section, "Reset student
 *     progress", behind the masked, non-autofill teacher code dialog (never
 *     type="password");
 *   - on a single laptop without a class hub the button clears this browser.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_reset_progress.js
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
const SHOTS = process.env.THINKA_SHOTS || '';
let passed = 0;

function test(name) {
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

function startServer(port, dataDir) {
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

function startStatic(port) {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
      cwd: path.join(ROOT, 'appengine'),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const started = Date.now();
    (function poll() {
      http.get({host: '127.0.0.1', port: port, path: '/live.html'}, (res) => {
        res.resume();
        resolve(proc);
      }).on('error', () => {
        if (Date.now() - started > 10000) {
          reject(new Error('static server did not start'));
          return;
        }
        setTimeout(poll, 150);
      });
    })();
  });
}

function request(port, method, urlPath, body, headers) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const h = Object.assign({}, headers || {});
    if (data) {
      h['Content-Type'] = 'application/json';
      h['Content-Length'] = Buffer.byteLength(data);
    }
    const req = http.request({host: '127.0.0.1', port: port, path: urlPath, method: method, headers: h}, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        let parsed = raw;
        try { parsed = JSON.parse(raw); } catch (err) { parsed = raw; }
        resolve({status: res.statusCode, body: parsed});
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function roster(dataDir) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, 'thinka-class.json'), 'utf8'));
}

function studentNamed(dataDir, name) {
  return Object.values(roster(dataDir).students).find((s) => s.firstName === name);
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, {recursive: true});
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function typeInto(cdp, selector, text) {
  await chrome.evaluate(cdp, 'document.querySelector(' + JSON.stringify(selector) + ').focus()');
  await cdp.send('Input.insertText', {text: text});
}

async function openDashboardSettings(cdp, base) {
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveGateCode')", 8000);
  const gated = await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden");
  if (gated) {
    await typeInto(cdp, '#liveGateCode', 'thinka');
    await chrome.click(cdp, '#liveGateGo');
  }
  await chrome.waitFor(cdp, "document.getElementById('liveProgressNav') && document.body.getAttribute('data-live')", 8000);
  await chrome.click(cdp, '#liveTabSettings');
  await chrome.click(cdp, '#liveProgressNav');
  await chrome.waitFor(cdp, "!document.getElementById('liveProgressPanel').hidden && document.getElementById('liveResetAll')", 8000);
}

async function confirmReset(cdp, code) {
  await chrome.click(cdp, '#liveResetAll');
  await chrome.waitFor(cdp, "document.getElementById('thinkaCodeDialog') && !document.getElementById('thinkaCodeDialog').hidden", 4000);
  const box = await chrome.evaluate(cdp, "(function(){\n" +
    "var b = document.getElementById('thinkaCodeInput');\n" +
    "if (!b) return null;\n" +
    "return {type: b.type, auto: b.getAttribute('autocomplete'), form: !!b.closest('form'),\n" +
    "  mask: getComputedStyle(b).webkitTextSecurity, lp: b.getAttribute('data-lpignore'),\n" +
    "  one: b.getAttribute('data-1p-ignore'), title: document.getElementById('thinkaCodeTitle').textContent,\n" +
    "  copy: document.querySelector('#thinkaCodeDialog .tk-code-card p').textContent,\n" +
    "  action: document.getElementById('thinkaCodeOk').textContent,\n" +
    "  passwords: document.querySelectorAll('input[type=password]').length};\n" +
    "})()");
  if (code !== null) {
    await typeInto(cdp, '#thinkaCodeInput', code);
  }
  return box;
}

async function signIn(cdp, className, studentName) {
  await chrome.waitFor(cdp, "document.body && (document.body.innerText.indexOf('Your class') !== -1 || document.body.innerText.indexOf('Tap your name') !== -1)", 8000);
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

function flush(cdp) {
  return chrome.evaluate(cdp, 'new Promise(function(resolve){ThinkaClass.flushNow(function(ok){resolve(!!ok);});})');
}

const LOCAL = "(function(){\n" +
  "var out = {};\n" +
  "for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); out[k] = localStorage.getItem(k); }\n" +
  "return out;\n" +
  "})()";

async function main() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-reset-'));
  const port = await freePort();
  const server = await startServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  const student = await chrome.launchChrome(1366, 768);
  const teacher = await chrome.launchChrome(1366, 768);
  let staticProc = null;
  let lone = null;
  try {
    const cls = await request(port, 'POST', '/class/api/classes', {name: 'Tuesday', grade: 4});
    const classId = cls.body['class'].id;
    const other = await request(port, 'POST', '/class/api/classes', {name: 'Friday', grade: 1});
    const otherId = other.body['class'].id;
    await request(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: 'Amahle', surnameInitial: 'K'});
    await request(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: 'Thabo', surnameInitial: 'M'});
    await request(port, 'POST', '/class/api/classes/' + otherId + '/students', {firstName: 'Lerato', surnameInitial: 'N'});
    const ids = {};
    Object.values(roster(dataDir).students).forEach((s) => { ids[s.firstName] = s.id; });

    const scdp = student.cdp;
    await chrome.setViewport(scdp, 1366, 768);
    await chrome.go(scdp, base + '/index.html');
    await signIn(scdp, 'Tuesday', 'Amahle');
    await chrome.evaluate(scdp, "(function(){\n" +
      "localStorage.setItem('maze_g1_sequence1', 'level-a');\n" +
      "localStorage.setItem('thinkaLesson_t1w1_explainer', '1');\n" +
      "localStorage.setItem('thinkaRewards', '{\"points\":40}');\n" +
      "return 1;\n" +
      "})()");
    assert.strictEqual(await flush(scdp), true);

    const thabo = await request(port, 'POST', '/class/api/signin', {classId: classId, studentId: ids.Thabo, deviceId: 'laptop-t'});
    await request(port, 'PUT', '/class/api/progress', {token: thabo.body.token, changes: {
      farmbot1: '3', thinkaCart_t1: JSON.stringify({launchedAt: 5, title: 'Thabo game'}), thinkaRewards: '{"points":9}'}});
    const lerato = await request(port, 'POST', '/class/api/signin', {classId: otherId, studentId: ids.Lerato, deviceId: 'laptop-l'});
    await request(port, 'PUT', '/class/api/progress', {token: lerato.body.token, changes: {bird1: '2', bird1_teacherUnlock: '1'}});
    const seeded = roster(dataDir);
    seeded.students[ids.Lerato].showcase = {t1: {cart: {title: 'Old'}}};
    seeded.classes[classId].unlocks = {lesson: 'all'};
    seeded.patterns = seeded.patterns || {};
    seeded.patterns[classId] = [{id: 'p1'}];
    fs.writeFileSync(path.join(dataDir, 'thinka-class.json'), JSON.stringify(seeded, null, 1));
    assert.strictEqual(studentNamed(dataDir, 'Amahle').progress.maze_g1_sequence1, 'level-a');
    const before = roster(dataDir);
    const teacherFile = path.join(dataDir, 'teacher-settings.json');
    const teacherBefore = fs.existsSync(teacherFile) ? fs.readFileSync(teacherFile, 'utf8') : null;
    test('three children in two classes have saved progress');

    const wrong = await request(port, 'POST', '/class/api/progress/reset', {}, {'X-Thinka-Teacher-Code': 'nope'});
    assert.strictEqual(wrong.status, 403);
    const missing = await request(port, 'POST', '/class/api/progress/reset', {});
    assert.strictEqual(missing.status, 403);
    assert.deepStrictEqual(roster(dataDir).students, before.students);
    test('wrong or missing teacher code on the reset endpoint resets nothing');

    const tcdp = teacher.cdp;
    await chrome.setViewport(tcdp, 1366, 768);
    await openDashboardSettings(tcdp, base);
    const card = await chrome.evaluate(tcdp, "(function(){\n" +
      "var c = document.getElementById('liveResetAllCard');\n" +
      "var clear = document.getElementById('liveClearData');\n" +
      "return {sameSection: !!(c && clear && c.parentNode === clear.closest('.live-settings-card').parentNode),\n" +
      "  heading: c.querySelector('h3').textContent, text: c.textContent.replace(/\\s+/g, ' '),\n" +
      "  nav: document.querySelector('#liveProgressNav .live-snav-label').textContent,\n" +
      "  button: document.getElementById('liveResetAll').textContent};\n" +
      "})()");
    assert.strictEqual(card.sameSection, true, 'reset card sits next to Clear data in Reset student progress');
    assert.strictEqual(card.nav, 'Reset student progress', 'Settings names the section plainly');
    assert.strictEqual(card.heading, 'Reset all student progress');
    assert.ok(/Cleared saved games, stars, scores, lessons/.test(card.text) && /Kept student names, grades, classes, the teacher code/.test(card.text), card.text);
    await chrome.evaluate(tcdp, "document.getElementById('liveResetAllCard').scrollIntoView({block: 'center'})");
    await shot(tcdp, 'reset-progress-settings.png');

    const box = await confirmReset(tcdp, 'wrong-code');
    assert.ok(box, 'dialog asks for the teacher code');
    assert.deepStrictEqual({type: box.type, auto: box.auto, form: box.form, mask: box.mask, passwords: box.passwords},
        {type: 'text', auto: 'off', form: false, mask: 'disc', passwords: 0},
        'masked text box, never a password field: ' + JSON.stringify(box));
    assert.strictEqual(box.lp, 'true');
    assert.notStrictEqual(box.one, null);
    assert.ok(/student names, classes and the teacher code stay/i.test(box.copy), box.copy);
    await shot(tcdp, 'reset-progress-dialog.png');
    await chrome.click(tcdp, '#thinkaCodeOk');
    await chrome.sleep(300);
    const msg = await chrome.evaluate(tcdp, "(document.getElementById('thinkaCodeMsg') || {}).textContent || ''");
    assert.ok(/Not that code/.test(msg), 'wrong code is refused in the dialog: ' + msg);
    assert.deepStrictEqual(roster(dataDir).students, before.students);
    test('dashboard reset asks for the teacher code in a masked, non-autofill text box; a wrong code resets nothing');
    await chrome.evaluate(tcdp, "document.getElementById('thinkaCodeCancel').click()");

    await confirmReset(tcdp, 'thinka');
    await chrome.click(tcdp, '#thinkaCodeOk');
    await chrome.waitFor(tcdp, "/Done\\. All student progress is reset/.test(document.getElementById('liveResetAllNote').textContent)", 8000);
    await chrome.evaluate(tcdp, "document.getElementById('liveResetAllCard').scrollIntoView({block: 'center'})");
    await shot(tcdp, 'reset-progress-done.png');
    const after = roster(dataDir);
    for (const s of Object.values(after.students)) {
      assert.deepStrictEqual(s.progress || {}, {}, s.firstName + ' progress cleared');
      assert.ok(!s.showcase, s.firstName + ' showcase cleared');
    }
    assert.strictEqual(Object.keys(after.classes).length, 2, 'classes kept');
    assert.deepStrictEqual(Object.values(after.students).map((s) => s.firstName + '|' + s.grade).sort(),
        Object.values(before.students).map((s) => s.firstName + '|' + s.grade).sort(), 'names and grades kept');
    assert.deepStrictEqual(Object.keys(after.tokens).sort(), Object.keys(before.tokens).sort(), 'sign-ins kept');
    assert.ok(!after.classes[classId].unlocks, 'class unlocks cleared');
    assert.deepStrictEqual(after.patterns, {}, 'patterns cleared');
    assert.ok(after.progressResetAt > 0, 'progressResetAt stored');
    const teacherAfter = fs.existsSync(teacherFile) ? fs.readFileSync(teacherFile, 'utf8') : null;
    assert.strictEqual(teacherAfter, teacherBefore, 'teacher code file unchanged');
    test('right teacher code resets every student in every class and keeps classes, names, grades, sign-ins and the teacher code');

    const stale = await chrome.evaluate(scdp, LOCAL);
    assert.strictEqual(stale.maze_g1_sequence1, 'level-a', 'student laptop still has old progress before it syncs');
    const amahleToken = JSON.parse(stale.thinkaStudentSession).token;
    const stalePut = await request(port, 'PUT', '/class/api/progress', {token: amahleToken, changes: {maze_g1_sequence1: 'level-a'}});
    assert.strictEqual(stalePut.status, 200);
    assert.strictEqual(stalePut.body.stale, true, 'server refuses saves from before the reset');
    assert.deepStrictEqual(studentNamed(dataDir, 'Amahle').progress, {});
    test('server refuses a stale save from a laptop that has not loaded since the reset');

    await chrome.go(scdp, base + '/index.html');
    await chrome.waitFor(scdp, "document.readyState === 'complete'", 8000);
    await chrome.sleep(800);
    const fresh = await chrome.evaluate(scdp, LOCAL);
    assert.ok(!fresh.maze_g1_sequence1, 'old maze progress cleared locally');
    assert.ok(!fresh.thinkaLesson_t1w1_explainer, 'old lesson progress cleared locally');
    assert.ok(!fresh.thinkaRewards || !(JSON.parse(fresh.thinkaRewards).points > 0), 'old rewards cleared locally: ' + fresh.thinkaRewards);
    assert.ok(fresh.thinkaStudentSession, 'child stays signed in');
    assert.strictEqual(String(fresh.thinkaProgressResetAt), String(after.progressResetAt), 'laptop remembers the reset');
    await flush(scdp);
    await chrome.sleep(500);
    const back = Object.assign({}, studentNamed(dataDir, 'Amahle').progress);
    if (back.thinkaRewards) {
      assert.ok(!(JSON.parse(back.thinkaRewards).points > 0), 'only an empty rewards snapshot may be saved again');
      delete back.thinkaRewards;
    }
    assert.deepStrictEqual(back, {}, 'old progress not uploaded again');
    test('signed-in student laptop clears its old progress on sync instead of uploading it again');

    await chrome.evaluate(scdp, "localStorage.setItem('maze_g1_sequence1', 'fresh-start')");
    assert.strictEqual(await flush(scdp), true);
    await chrome.sleep(300);
    assert.strictEqual(studentNamed(dataDir, 'Amahle').progress.maze_g1_sequence1, 'fresh-start');
    await chrome.go(scdp, base + '/index.html');
    await chrome.sleep(800);
    assert.strictEqual(await chrome.evaluate(scdp, "localStorage.getItem('maze_g1_sequence1')"), 'fresh-start');
    test('after the reset the child can save new progress and it survives a reload');

    const reset2 = await request(port, 'POST', '/class/api/progress/reset', {}, {'X-Thinka-Teacher-Code': 'thinka'});
    assert.strictEqual(reset2.status, 200);
    assert.ok(reset2.body.progressResetAt > after.progressResetAt, 'marker increases');
    const unsigned = await chrome.launchChrome(1366, 768);
    try {
      const ucdp = unsigned.cdp;
      await chrome.go(ucdp, base + '/live.html');
      await chrome.evaluate(ucdp, "localStorage.setItem('puzzle1', '3'); localStorage.setItem('thinkaProgressResetAt', '1'); 1");
      await chrome.go(ucdp, base + '/games.html');
      await chrome.sleep(600);
      const u = await chrome.evaluate(ucdp, LOCAL);
      assert.ok(!u.puzzle1, 'unsigned laptop cleared');
      assert.strictEqual(String(u.thinkaProgressResetAt), String(reset2.body.progressResetAt));
      test('unsigned laptop clears its own saved progress on its next page load after a reset');
    } finally {
      await unsigned.close();
    }

    const sport = await freePort();
    staticProc = await startStatic(sport);
    lone = await chrome.launchChrome(1366, 768);
    const lcdp = lone.cdp;
    await chrome.setViewport(lcdp, 1366, 768);
    await chrome.go(lcdp, 'http://127.0.0.1:' + sport + '/live.html');
    await chrome.evaluate(lcdp, "localStorage.setItem('maze_g1_sequence1', 'solo'); localStorage.setItem('thinkaRewards', '{}'); 1");
    await openDashboardSettings(lcdp, 'http://127.0.0.1:' + sport);
    await confirmReset(lcdp, 'thinka');
    await chrome.click(lcdp, '#thinkaCodeOk');
    await chrome.waitFor(lcdp, "/Done\\. Student progress on this laptop is cleared/.test(document.getElementById('liveResetAllNote').textContent)", 8000);
    const l = await chrome.evaluate(lcdp, LOCAL);
    assert.ok(!l.maze_g1_sequence1 && !l.thinkaRewards, 'local progress cleared without a hub');
    test('without a class hub the button clears student progress in this browser');
  } finally {
    await student.close();
    await teacher.close();
    if (lone) await lone.close();
    server.kill('SIGTERM');
    if (staticProc) staticProc.kill('SIGTERM');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
  console.log('reset progress: ' + passed + ' checks passed');
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
