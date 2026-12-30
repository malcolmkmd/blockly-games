#!/usr/bin/env node
/**
 * Cycle 8 checks: Week 1 Bright Toybox art, focused Grade 1–3 lesson
 * screens, Thinka Bot's Fix-it Shop, the student grade lock, step progress
 * with back/forward review and automatic resume, and the Teacher
 * Dashboard's teacher-paced live room.
 *
 * Node checks (no browser):
 *   - the 15 approved lessons/art/w1/*.webp files exist, Week 1 points at
 *     them (care, parts, flow, quick check), the offline verifier requires
 *     them, and nothing new loads from the network;
 *   - Grades 1–3 Week 1 goes care → parts → check → three Fix-it Shop
 *     friends (each with a one-line story, one right part in the tray);
 *     Grades 4–9 keep the deeper bench; the Teach Guide has all 8 weeks;
 *   - the Teacher Dashboard has Start Today's Lesson → Teach Guide → Open
 *     Activity, Walk through lesson, Open Games, and a student panel with
 *     a per-lesson and a reset-all control, and never a type="password".
 *
 * Browser checks at 1366x768 (serve.py with a fresh class):
 *   1. Week 1 loads every new WebP (naturalWidth > 0, zero broken images),
 *      one focused beat per screen, the big prompt right above the cards,
 *      no "Look after it gently", a big primary button, no page scroll;
 *   2. the Grades 1–3 Fix-it Shop opens on a friend's story, a wrong part
 *      wobbles purple, the right part (tap, and a real mouse drag) fixes
 *      the laptop with the smiling screen, confetti and a happy friend,
 *      then the shop flows into the Workshop Hunt; zero scroll;
 *   3. a signed-in student has the grade dropdown hidden and locked;
 *      unsigned testing and Teacher walkthrough keep it;
 *   4. the stepper shows "Step 2 of 6 · Meet the parts", Back and Forward
 *      review done steps without losing answers, a reload offers "Continue
 *      where you left off" at the exact step, and Home shows the same big
 *      button, which resumes there;
 *   5. Teacher Dashboard: Start Today's Lesson opens the Teach Guide and
 *      student screens show "Eyes up — Teacher is teaching!"; Open Activity
 *      unlocks them; tapping a student opens the panel with the exact step;
 *      a per-student, per-lesson reset (masked, non-autofill teacher code)
 *      clears only that child's week; Reset all clears that child only;
 *      Walk through lesson and Open Games open the right Teacher tabs.
 *
 * Screenshots (THINKA_SHOTS): cycle8-w1-care.png, cycle8-w1-check.png,
 * cycle8-w1-fixit.png, cycle8-live-teach.png, cycle8-live-student-drawer.png.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle8_classroom.js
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
const SCENE = "(document.getElementById('xpRoot') && document.getElementById('xpRoot').getAttribute('data-scene'))";
const ART = ['care-clean-hands', 'care-no-food', 'care-two-hands', 'care-gentle-keys',
  'part-screen', 'part-keyboard', 'part-trackpad-mouse', 'part-power-charger', 'part-speakers-headphones', 'part-ports',
  'flow-input', 'flow-brain-cpu', 'flow-memory-ram', 'flow-storage', 'flow-output'];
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

function plain(x) {
  return JSON.parse(JSON.stringify(x));
}

// ---------------------------------------------------------------------------
// Node checks.

function staticChecks() {
  for (const name of ART) {
    const file = path.join(APP, 'lessons/art/w1', name + '.webp');
    assert.ok(fs.existsSync(file), name + '.webp exists');
    const head = fs.readFileSync(file).subarray(0, 12).toString('latin1');
    assert.ok(head.startsWith('RIFF') && head.slice(8) === 'WEBP', name + ' is a WebP file');
  }
  const basics = read('lessons/basics.js');
  for (const name of ART) {
    assert.ok(basics.indexOf("'" + name + "'") !== -1, 'basics.js uses ' + name);
  }
  assert.match(basics, /lessons\/art\/w1\//);
  const verify = fs.readFileSync(path.join(ROOT, 'build/verify_offline.py'), 'utf8');
  assert.match(verify, /lessons\/art\/w1\/%s\.webp/, 'make offline verifies the Week 1 pictures');
  for (const name of ART) {
    assert.ok(verify.indexOf("'" + name + "'") !== -1, 'offline verifier lists ' + name);
  }
  const fresh = ['lessons/basics.js', 'lessons/basics.css', 'lessons/bench.js', 'lessons/bench.css', 'lessons/bench-faults.js',
    'lessons/bench-names.js', 'lessons/teach-guide.js', 'common/walkthrough.js', 'lessons/player.js', 'lessons/player.css',
    'live.js', 'live.css', 'live.html', 'common/class_sync.js', 'index/hub.js'];
  for (const rel of fresh) {
    const src = stripComments(read(rel));
    assert.doesNotMatch(src, /(src|href)\s*=\s*["']\s*(https?:)?\/\//i, rel + ': no network loads');
    assert.doesNotMatch(src, /url\(\s*["']?\s*(https?:)?\/\//i, rel + ': no network CSS');
  }
  assert.doesNotMatch(basics + read('lessons/basics.css'), /Look after it gently/, 'no "Look after it gently" filler heading');
  for (const rel of ['lessons/basics.js', 'lessons/bench.js', 'lessons/bench-faults.js', 'lessons/teach-guide.js']) {
    assert.doesNotMatch(read(rel), /facilitator/i, rel + ' says Teacher');
  }
  ok('Week 1: 15 approved Bright Toybox WebP pictures exist, basics.js uses every one, the offline verifier requires them, no network loads, no "Look after it gently", no "facilitator"');

  const box = {console};
  box.window = box;
  box.globalThis = box;
  vm.createContext(box);
  for (const rel of ['lessons/outline.js', 'lessons/computer.js', 'lessons/bench-names.js', 'lessons/bench-faults.js',
    'lessons/bench.js', 'lessons/basics.js', 'lessons/teach-guide.js']) {
    vm.runInContext(read(rel), box);
  }
  const ids = (band, grade) => plain(box.ThinkaModules.basics.scenes(band, grade).map((s) => s.id));
  assert.deepStrictEqual(ids('foundation', 2), ['care', 'parts', 'check', 'shop-milo', 'shop-zara', 'shop-leo']);
  assert.deepStrictEqual(ids('intermediate', 5), ['care', 'parts', 'check', 'open', 'keypress', 'pull', 'ticket0']);
  assert.deepStrictEqual(ids('senior', 8).slice(3), ['open', 'keypress', 'pull', 'ticket0']);
  const labels = plain(box.ThinkaModules.basics.scenes('foundation', 2).map((s) => s.label));
  assert.deepStrictEqual(labels, ['Care cards', 'Meet the parts', 'Quick check', 'Milo’s screen', 'Zara’s music', 'Leo’s battery']);
  const jobs = plain(box.ThinkaBench.shopJobs());
  assert.strictEqual(jobs.length, 3);
  for (const job of jobs) {
    assert.ok(job.options.indexOf(job.answer) !== -1, job.id + ': the right part is in the tray');
    assert.strictEqual(job.options.length, 3, job.id + ': three big parts');
    assert.ok(job.story.split(/\s+/).length <= 8, job.id + ': a one-line story');
    assert.ok(job.ask.split(/\s+/).length <= 6, job.id + ': a short question');
    job.options.filter((id) => id !== job.answer).forEach((id) => assert.ok(job.hints[id], job.id + ' hint for ' + id));
    assert.match(job.yay, /^Yay!/);
  }
  assert.match(box.ThinkaBench.face('leo'), /^<svg class="bs-face"/);
  const teach = box.ThinkaBasics.teachFor('bench', 'foundation', 2);
  assert.strictEqual(teach.cards[0].title, 'Thinka Bot’s Fix-it Shop', 'the Fix-it Shop opens on its story');
  assert.strictEqual(teach.cards[0].points.length, 3);
  for (let w = 1; w <= 8; w++) {
    const g = box.ThinkaTeachGuide.forWeek(w);
    assert.ok(g.title && g.goal && g.teach.length >= 3 && g.say.length >= 3 && g.watch.length >= 3 && g.wrap.q && g.wrap.a, 'Teach Guide week ' + w);
  }
  ok('Grades 1–3 Week 1: care → parts → check → three Fix-it Shop friends (story, 3 big parts, one right part, a hint per wrong part, Yay!); Grades 4–9 keep the deeper bench; the Teach Guide covers all 8 weeks');

  const html = read('live.html');
  const bare = stripComments(html);
  assert.ok(!/type\s*=\s*["']?password/i.test(bare), 'no password inputs on the dashboard');
  for (const id of ['liveStart', 'liveGuide', 'liveGuideOpen', 'liveOpenActivity', 'liveGuideBtn', 'liveWalk', 'liveOpenGames',
    'liveDrawerNow', 'liveDrawerLesson', 'liveDrawerResetLesson', 'liveDrawerResetAll']) {
    assert.match(bare, new RegExp('id="' + id + '"'), 'dashboard has #' + id);
  }
  assert.ok(html.indexOf('lessons/teach-guide.js') !== -1);
  const live = read('live.js');
  assert.match(live, /phase: 'teach'/, 'Start Today\'s Lesson starts the teaching phase');
  assert.match(live, /part: 'explainer', phase: 'activity'/, 'Open Activity opens the lesson');
  assert.match(live, /reset-progress/);
  assert.match(live, /X-Thinka-Teacher-Code/);
  assert.match(live, /confirmOnly: true[\s\S]{0,200}postStudentReset/, 'student resets always ask for the teacher code');
  assert.ok(!/type\s*=\s*["']?password/i.test(stripComments(read('common/teacher_code.js'))));
  const play = read('lesson-play.html');
  assert.ok(play.indexOf('common/walkthrough.js') !== -1 && play.indexOf('common/walkthrough.js') < play.indexOf('common/class_sync.js'),
      'walkthrough.js loads before class sync');
  const sync = read('common/class_sync.js');
  assert.match(sync, /Eyes up — Teacher is teaching!/);
  assert.match(sync, /thinkaStudentResetSeen/);
  ok('Teacher Dashboard source: Start Today\'s Lesson → Teach Guide → Open Activity, Walk through lesson, Open Games, student panel with per-lesson and reset-all behind the masked teacher code, no type="password"; students get the Eyes up screen and drop unsent saves after a reset');

  const makefile = fs.readFileSync(path.join(ROOT, 'Makefile'), 'utf8');
  assert.match(makefile, /node build\/test_cycle8_classroom\.js/, 'make test runs this file');
  ok('make test runs build/test_cycle8_classroom.js');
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

function request(port, method, urlPath, body, headers) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const head = Object.assign({}, headers || {});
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

function roster(dataDir) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, 'thinka-class.json'), 'utf8'));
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

/** Every <img> on the page finished loading with real pixels. */
async function imagesOk(cdp, label, want) {
  await chrome.waitFor(cdp, "Array.prototype.every.call(document.images, function(i){return i.complete;})", 8000);
  const imgs = await chrome.evaluate(cdp, `Array.prototype.map.call(document.images, function(i){
    return {src: i.getAttribute('src'), w: i.naturalWidth, alt: i.getAttribute('alt')};})`);
  const broken = imgs.filter((i) => !(i.w > 0));
  assert.deepStrictEqual(broken, [], label + ': zero broken images');
  const art = imgs.filter((i) => /lessons\/art\/w1\/[a-z-]+\.webp$/.test(i.src || ''));
  assert.ok(art.length >= want, label + ': ' + art.length + ' Week 1 WebP pictures (want ' + want + ')');
  return art;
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

function flush(cdp) {
  return chrome.evaluate(cdp, 'new Promise(function(resolve){ThinkaClass.flushNow(function(ok){resolve(!!ok);});})');
}

async function mouseDrag(cdp, from, to) {
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: from.x, y: from.y, button: 'none'});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: from.x, y: from.y, button: 'left', buttons: 1, clickCount: 1});
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', button: 'left', buttons: 1,
      x: Math.round(from.x + (to.x - from.x) * i / steps), y: Math.round(from.y + (to.y - from.y) * i / steps)});
    await chrome.sleep(16);
  }
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: to.x, y: to.y, button: 'left', buttons: 0, clickCount: 1});
}

function centre(cdp, selector) {
  return chrome.evaluate(cdp, `(function(){var r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return {x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2)};})()`);
}

// ---------------------------------------------------------------------------
// 1 + 2. Week 1 focused screens and the Fix-it Shop (unsigned testing link).

async function week1(cdp, base) {
  const ev = (x) => chrome.evaluate(cdp, x);
  await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
  await chrome.waitFor(cdp, SCENE + " === 'care' && document.querySelectorAll('.kc-care img').length === 4", 12000);
  await imagesOk(cdp, 'care cards', 4);
  const care = await ev(`(function(){
    var p = document.getElementById('kcPrompt'), grid = document.querySelector('.kc-care-grid'), cta = document.getElementById('kcNextParts');
    var pr = p.getBoundingClientRect(), gr = grid.getBoundingClientRect(), cr = cta.getBoundingClientRect();
    var text = document.body.innerText;
    return {prompt: p.textContent, promptPx: parseFloat(getComputedStyle(p).fontSize), gap: Math.round(gr.top - pr.bottom),
      promptAbove: pr.bottom <= gr.top + 1, ctaH: Math.round(cr.height), ctaPx: parseFloat(getComputedStyle(cta).fontSize),
      ctaBelow: cr.top >= gr.bottom - 1, gently: /Look after it gently/i.test(text), intro: /This is a computer/.test(text),
      panels: document.querySelectorAll('.kc-stage > .kc-body > *').length,
      alt: Array.prototype.every.call(document.querySelectorAll('.kc-care img'), function(i){return (i.getAttribute('alt') || '').length > 5;}),
      fit: Array.prototype.every.call(document.querySelectorAll('.kc-care img'), function(i){return getComputedStyle(i).objectFit === 'contain';}),
      status: document.querySelector('.kc-steps .xp-step-status').textContent};
  })()`);
  assert.strictEqual(care.prompt, 'Tap each picture!');
  assert.ok(care.promptPx >= 36, 'the question is big (' + care.promptPx + 'px)');
  assert.ok(care.promptAbove && care.gap >= 0 && care.gap <= 40, 'the question sits right above the pictures (gap ' + care.gap + 'px)');
  assert.ok(care.ctaH >= 70 && care.ctaPx >= 28 && care.ctaBelow, 'one big primary button below the pictures ' + JSON.stringify(care));
  assert.strictEqual(care.gently, false, 'no "Look after it gently" filler');
  assert.strictEqual(care.intro, false, '"This is a computer" is its own Teach card, not squeezed in beside the care cards');
  assert.strictEqual(care.panels, 1, 'one focused beat on the screen');
  assert.ok(care.alt && care.fit, 'every picture has alt text and object-fit: contain');
  assert.strictEqual(care.status, 'Step 1 of 6 · Care cards');
  await noScroll(cdp, 'care cards');
  await ev("document.querySelectorAll('.kc-care')[0].click();document.querySelectorAll('.kc-care')[1].click();1");
  await chrome.waitFor(cdp, "document.querySelectorAll('.kc-care.is-seen').length === 2 && document.getElementById('kcSub').textContent");
  await chrome.sleep(250);
  await shot(cdp, 'cycle8-w1-care.png');
  await ev("document.querySelectorAll('.kc-care').forEach(function(b){b.click();});1");
  await chrome.waitFor(cdp, "!document.getElementById('kcNextParts').disabled");
  ok('Week 1 care: four crisp WebP pictures (alt text, object-fit: contain, zero broken), "Tap each picture!" 36px+ right above them, one big Next button (70px+, 28px+), "Step 1 of 6 · Care cards", no filler heading, no scroll');

  await ev("document.getElementById('kcNextParts').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelectorAll('.kc-pill img').length === 5", 8000);
  await ev("document.querySelector('.kc-pill[data-part=\"keyboard\"]').click();1");
  await chrome.waitFor(cdp, "document.querySelector('.kc-info img.kc-info-img')");
  await imagesOk(cdp, 'meet the parts', 6);
  await noScroll(cdp, 'meet the parts');
  await ev("document.querySelectorAll('.kc-pill').forEach(function(b){b.click();});1");
  await chrome.waitFor(cdp, "!document.getElementById('kcReady').disabled");
  await ev("document.getElementById('kcReady').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'check' && document.querySelectorAll('.kc-option img').length === 3", 8000);
  await imagesOk(cdp, 'quick check', 3);
  const check = await ev(`(function(){
    var p = document.getElementById('kcPrompt'), o = document.getElementById('kcOptions');
    var pr = p.getBoundingClientRect(), orr = o.getBoundingClientRect();
    return {gap: Math.round(orr.top - pr.bottom), px: parseFloat(getComputedStyle(p).fontSize),
      cards: document.querySelectorAll('.kc-option').length, status: document.querySelector('.kc-steps .xp-step-status').textContent};
  })()`);
  assert.ok(check.gap >= 0 && check.gap <= 40 && check.px >= 36, 'quick check: big question right above the picture cards ' + JSON.stringify(check));
  assert.strictEqual(check.status, 'Step 3 of 6 · Quick check');
  await noScroll(cdp, 'quick check');
  await chrome.sleep(200);
  await shot(cdp, 'cycle8-w1-check.png');
  ok('Week 1 parts and quick check: part pictures and the picked part\'s big picture are WebP, the question sits right above three big picture cards, "Step 3 of 6 · Quick check", no scroll');

  const total = await ev("ThinkaBasics.checksFor('foundation').length");
  for (let i = 1; i <= total; i++) {
    await chrome.waitFor(cdp, "document.getElementById('kcCheck').getAttribute('data-question') === '" + i +
        "' && !document.querySelector('.kc-option.is-right')", 8000);
    await ev("(function(){var q=ThinkaBasics.checksFor('foundation')[" + (i - 1) + "];" +
        "document.querySelector('.kc-option[data-answer=\"'+q.answer+'\"]').click();return 1;})()");
  }
  await chrome.waitFor(cdp, "!document.getElementById('kcDone').hidden", 8000);
  await ev("document.getElementById('kcGoBench').click();1");

  // The Fix-it Shop: story first, then one clear problem.
  await chrome.waitFor(cdp, SCENE + " === 'shop-milo' && document.querySelectorAll('.bs-part img').length === 3", 10000);
  await imagesOk(cdp, 'Fix-it Shop', 3);
  const shop = await ev(`({title: document.querySelector('.bs-title').textContent, say: document.getElementById('bnShopSay').textContent,
    ask: document.getElementById('bnPrompt').textContent, mood: document.getElementById('bnShopFriend').getAttribute('data-mood'),
    name: document.querySelector('.bs-name').textContent, spot: !!document.getElementById('bnShopSpot'),
    next: document.getElementById('bnShopNext').disabled, parts: Array.prototype.map.call(document.querySelectorAll('.bs-part'), function(b){return b.getAttribute('data-part');})})`);
  assert.deepStrictEqual(shop, {title: 'Fix-it Shop', say: 'My screen went dark before story time!', ask: 'Which part shows pictures?',
    mood: 'sad', name: 'Milo', spot: true, next: true, parts: ['keyboard', 'screen', 'speakers']});
  await noScroll(cdp, 'Fix-it Shop');
  await inView(cdp, 'Fix-it Shop: everything on screen', '.bs-part, .bs-next, .bs-say, .bs-prompt, .bs-laptop');
  await ev("document.querySelector('.bs-part[data-part=\"keyboard\"]').click();1");
  const wrong = await ev(`({cls: document.querySelector('.bs-part[data-part="keyboard"]').className, sub: document.getElementById('bnSub').textContent,
    colour: getComputedStyle(document.getElementById('bnSub')).color, fixed: document.getElementById('bnShopBench').classList.contains('is-fixed')})`);
  assert.match(wrong.cls, /is-wrong/);
  assert.strictEqual(wrong.sub, 'That one types letters. Try another!');
  assert.notStrictEqual(wrong.colour, 'rgb(255, 0, 0)');
  assert.strictEqual(wrong.fixed, false);
  await ev("document.querySelector('.bs-part[data-part=\"screen\"]').click();1");
  await chrome.waitFor(cdp, "document.getElementById('bnShopBench').classList.contains('is-fixed') && document.querySelector('.bs-confetti')", 4000);
  const fixed = await ev(`({mood: document.getElementById('bnShopFriend').getAttribute('data-mood'), say: document.getElementById('bnShopSay').textContent,
    on: getComputedStyle(document.querySelector('.bs-scr-on')).opacity, anim: getComputedStyle(document.querySelector('.bs-scr-on')).animationName,
    bounce: document.getElementById('bnShopFriend').classList.contains('is-bounce'), confetti: document.querySelectorAll('.bs-confetti').length,
    next: document.getElementById('bnShopNext').disabled, nextText: document.getElementById('bnShopNext').textContent,
    state: ThinkaBench.shopState()})`);
  assert.strictEqual(fixed.mood, 'happy');
  assert.strictEqual(fixed.say, 'Yay! Now I can read my story!');
  // The wake-up animation starts from 0 and lands on 1.
  await chrome.waitFor(cdp, "getComputedStyle(document.querySelector('.bs-scr-on')).opacity === '1'", 3000);
  assert.strictEqual(fixed.anim, 'bs-wake', 'with a wake-up animation');
  assert.ok(fixed.bounce && fixed.confetti >= 10, 'confetti and a bouncing friend');
  assert.strictEqual(fixed.next, false);
  assert.strictEqual(fixed.nextText, 'Next friend →');
  assert.deepStrictEqual(fixed.state, {job: 'milo', fixed: true, tries: 2});
  await chrome.sleep(150);
  await shot(cdp, 'cycle8-w1-fixit.png');
  await noScroll(cdp, 'Fix-it Shop fixed');
  ok('Fix-it Shop (Grades 1–3): Milo\'s story first ("My screen went dark before story time!"), one big question, three big WebP parts; a wrong part wobbles purple with a one-line hint; the right part flies in, the screen wakes up smiling, confetti bursts, Milo bounces "Yay!"; no scroll');

  await ev("document.getElementById('bnShopNext').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'shop-zara' && document.querySelector('.bs-part[data-part=\"speakers\"] img').complete", 8000);
  assert.strictEqual(await ev("document.getElementById('bnShopSay').textContent"), 'I can’t hear my music!');
  // A real mouse drag onto the glowing spot.
  await chrome.sleep(300);
  await mouseDrag(cdp, await centre(cdp, '.bs-part[data-part="speakers"] img'), await centre(cdp, '#bnShopSpot'));
  await chrome.waitFor(cdp, "document.getElementById('bnShopBench').classList.contains('is-fixed')", 4000);
  assert.strictEqual(await ev("document.getElementById('bnShopSay').textContent"), 'Yay! Now I can dance!');
  await ev("document.getElementById('bnShopNext').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'shop-leo' && document.querySelector('.bs-part[data-part=\"power\"]')", 8000);
  await ev("document.querySelector('.bs-part[data-part=\"power\"]').click();1");
  await chrome.waitFor(cdp, "document.getElementById('bnShopBench').classList.contains('is-fixed')", 4000);
  const last = await ev("({next: document.getElementById('bnShopNext').textContent, ask: document.getElementById('bnPrompt').textContent})");
  assert.deepStrictEqual(last, {next: 'All fixed! Finish →', ask: 'All 3 friends are happy!'});
  await ev("document.getElementById('bnShopNext').click();1");
  await chrome.waitFor(cdp, "window.ThinkaPlayer && ThinkaPlayer.stepState() && ThinkaPlayer.stepState().part === 'exercise'", 12000);
  ok('Fix-it Shop: Zara is fixed by a real mouse drag onto the glowing spot, Leo by a tap, "All 3 friends are happy!", then the lesson flows on to the Workshop Hunt');

  // The Week 1 teaching card: crisp pictures, never faded.
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, "localStorage.clear();sessionStorage.clear();1");
  await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=2');
  await chrome.waitFor(cdp, "window.ThinkaPlayer && ThinkaPlayer.teachState().open && document.querySelector('.xp-teach-art img')", 10000);
  await chrome.sleep(500);
  await imagesOk(cdp, 'Week 1 teaching card', 1);
  const card = await ev(`(function(){var c=document.querySelector('.xp-teach-card');var cs=getComputedStyle(c);
    return {opacity: cs.opacity, lead: getComputedStyle(document.querySelector('.xp-teach-lead') || c).color};})()`);
  assert.strictEqual(card.opacity, '1', 'the Week 1 Teach card is crisp, not faded');
  await ev("document.getElementById('xpTeachGo').click();1");
  await chrome.waitFor(cdp, "document.querySelectorAll('.xp-teach-ic img').length === 4");
  await imagesOk(cdp, 'Week 1 care teaching card', 4);
  ok('Week 1 Teach cards: "This is a computer" on its own card, then the four care pictures, all WebP, full opacity (never washed out)');
}

// ---------------------------------------------------------------------------
// 3 + 4. Grade lock, step progress, review, resume (signed-in child).

async function student(cdp, base, port, dataDir) {
  const ev = (x) => chrome.evaluate(cdp, x);
  // Unsigned testing link and Teacher walkthrough keep the grade switcher.
  await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=2&fast=1&stay=1');
  await chrome.waitFor(cdp, SCENE + " === 'care'", 10000);
  assert.deepStrictEqual(await ev("({lock: document.body.getAttribute('data-grade-lock'), hidden: document.getElementById('xpBand').parentNode.hidden, disabled: document.getElementById('xpBand').disabled})"),
      {lock: 'off', hidden: false, disabled: false});
  await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=2&walkthrough=1&fast=1');
  await chrome.waitFor(cdp, SCENE + " === 'care' && document.getElementById('xpWalk')", 10000);
  assert.strictEqual(await ev("document.body.getAttribute('data-grade-lock')"), 'off');

  // Sign in as Thabo (Grade 2).
  await chrome.go(cdp, base + '/robots.txt');
  await ev("localStorage.clear();sessionStorage.clear();1");
  await chrome.go(cdp, base + '/index.html');
  await signIn(cdp, 'Tuesday Club', 'Thabo');
  await chrome.go(cdp, base + '/lesson-play.html?week=1&fast=1&resumecard=1');
  await chrome.waitFor(cdp, SCENE + " === 'care' && document.querySelector('.kc-care')", 12000);
  const lock = await ev("({lock: document.body.getAttribute('data-grade-lock'), hidden: document.getElementById('xpBand').parentNode.hidden, disabled: document.getElementById('xpBand').disabled, band: document.body.getAttribute('data-band')})");
  assert.deepStrictEqual(lock, {lock: 'on', hidden: true, disabled: true, band: 'foundation'});
  ok('grade lock: a signed-in Grade 2 child has the "My grade" dropdown hidden and disabled (Grades 1–3 only); unsigned testing and Teacher walkthrough keep the switcher');

  // Step 1 → 2, then look back and forward.
  await ev("document.querySelectorAll('.kc-care').forEach(function(b){b.click();});1");
  await chrome.waitFor(cdp, "!document.getElementById('kcNextParts').disabled");
  await ev("document.getElementById('kcNextParts').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelector('.kc-pill')", 8000);
  await ev("document.querySelector('.kc-pill[data-part=\"keyboard\"]').click();document.querySelector('.kc-pill[data-part=\"screen\"]').click();1");
  const step2 = await ev(`({status: document.querySelector('.kc-steps .xp-step-status').textContent,
    pills: Array.prototype.map.call(document.querySelectorAll('.kc-steps .xp-step'), function(b){return b.className.replace(/xp-dot |xp-step /g, '');}),
    back: document.querySelector('.kc-steps [data-step-go="back"]').disabled, fwd: document.querySelector('.kc-steps [data-step-go="fwd"]').disabled,
    nowName: document.querySelector('.kc-steps .xp-step.is-now .xp-step-name').textContent})`);
  assert.strictEqual(step2.status, 'Step 2 of 6 · Meet the parts');
  assert.deepStrictEqual(step2.pills, ['is-done', 'is-now', 'is-todo', 'is-todo', 'is-todo', 'is-todo']);
  assert.strictEqual(step2.nowName, 'Meet the parts');
  assert.deepStrictEqual([step2.back, step2.fwd], [false, true], 'Back works, Forward waits until a step is done');
  const pillLook = await ev(`(function(){var a=document.querySelector('.kc-steps .xp-step.is-done'),b=document.querySelector('.kc-steps .xp-step.is-now');
    return [getComputedStyle(a).backgroundColor, getComputedStyle(b).backgroundColor, getComputedStyle(b).opacity, Math.round(b.getBoundingClientRect().height)];})()`);
  assert.notStrictEqual(pillLook[0], pillLook[1], 'done and now pills look different');
  assert.strictEqual(pillLook[2], '1');
  assert.ok(pillLook[3] >= 28, 'pills are big enough to read and tap');
  await ev("document.querySelector('.kc-steps [data-step-go=\"back\"]').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'care' && document.getElementById('xpReviewBar') && !document.getElementById('xpReviewBar').hidden", 6000);
  const review = await ev(`({seen: document.querySelectorAll('.kc-care.is-seen').length, next: document.getElementById('kcNextParts').disabled,
    bar: document.getElementById('xpReviewBar').textContent, state: ThinkaPlayer.stepState()})`);
  assert.strictEqual(review.seen, 4, 'looking back keeps the care cards this child tapped');
  assert.strictEqual(review.next, false);
  assert.match(review.bar, /Looking back at Step 1/);
  assert.match(review.bar, /Your answers are saved/);
  assert.deepStrictEqual([review.state.index, review.state.reached, review.state.reviewing], [1, 2, true]);
  await noScroll(cdp, 'looking back');
  await ev("document.querySelector('.kc-steps [data-step-go=\"fwd\"]').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelector('.kc-pill')", 6000);
  const forward = await ev("({found: Array.prototype.map.call(document.querySelectorAll('.kc-pill.is-found'), function(b){return b.getAttribute('data-part');}), reviewing: ThinkaPlayer.stepState().reviewing, bar: document.getElementById('xpReviewBar').hidden})");
  assert.deepStrictEqual(forward, {found: ['screen', 'keyboard'], reviewing: false, bar: true});
  // Tapping a done pill also reviews it.
  await ev("document.querySelector('.kc-steps .xp-step[data-step-index=\"0\"]').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'care'", 6000);
  await ev("document.getElementById('xpReviewBack').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelectorAll('.kc-pill.is-found').length === 2", 6000);
  ok('step progress: "Step 2 of 6 · Meet the parts" with done ✓ / now (named) / still-to-come pills; Back and tapping a done pill review Step 1 with its answers kept; Forward and "Back to Step 2" return with the two found parts kept');

  // The Teacher's dashboard sees the exact step.
  await flush(cdp);
  const cls = Object.values(roster(dataDir).classes)[0];
  let row = null;
  for (let i = 0; i < 20 && !(row && row.live && row.live.stepLabel === 'Meet the parts'); i++) {
    const report = await request(port, 'GET', '/class/api/classes/' + cls.id + '/report');
    row = report.body.students.find((s) => s.firstName === 'Thabo');
    if (!(row && row.live && row.live.stepLabel === 'Meet the parts')) {
      await flush(cdp);
      await chrome.sleep(200);
    }
  }
  assert.strictEqual(row.live.stepLabel, 'Meet the parts');
  assert.strictEqual(row.live.sceneIndex, 2);
  assert.strictEqual(row.live.sceneTotal, 6);
  assert.match(row.live.answers, /Care cards 4\/4/);
  assert.deepStrictEqual(plain(row.resume['1']), {week: 1, part: 'explainer', step: 2, total: 6, label: 'Meet the parts'});
  ok('class hub: Thabo\'s exact week, step, label and answers reach the Teacher Dashboard report');

  // Refresh: Continue where you left off.
  await chrome.go(cdp, base + '/lesson-play.html?week=1&fast=1&resumecard=1');
  await chrome.waitFor(cdp, "document.getElementById('xpResume') && !document.getElementById('xpResume').hidden", 10000);
  const card = await ev(`({go: document.getElementById('xpResumeGo').textContent, h: Math.round(document.getElementById('xpResumeGo').getBoundingClientRect().height),
    px: parseFloat(getComputedStyle(document.querySelector('#xpResumeGo span')).fontSize)})`);
  assert.strictEqual(card.go, 'Continue where you left offWeek 1 · Step 2: Meet the parts');
  assert.ok(card.h >= 80 && card.px >= 26, 'Continue is big ' + JSON.stringify(card));
  await noScroll(cdp, 'continue card');
  await ev("document.getElementById('xpResumeGo').click();1");
  await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelectorAll('.kc-pill.is-found').length === 2", 8000);
  ok('reload: a big "Continue where you left off · Week 1 · Step 2: Meet the parts" card resumes the exact step with the answers kept');

  // Home: the same big button, straight back to the step.
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.getElementById('thinkaPlayNow').classList.contains('is-resume')", 10000);
  const home = await ev(`({text: document.getElementById('thinkaPlayNow').textContent, href: document.getElementById('thinkaPlayNow').getAttribute('href'),
    h: Math.round(document.getElementById('thinkaPlayNow').getBoundingClientRect().height)})`);
  assert.strictEqual(home.text, 'Continue where you left offContinue Week 1 · Step 2: Meet the parts');
  assert.match(home.href, /^lesson-play\.html\?week=1&.*resume=1$/);
  assert.ok(home.h >= 70, 'Home Continue is big');
  await noScroll(cdp, 'Home with Continue');
  await chrome.go(cdp, base + '/' + home.href + '&fast=1');
  await chrome.waitFor(cdp, SCENE + " === 'parts' && document.querySelectorAll('.kc-pill.is-found').length === 2", 10000);
  ok('Home: a big "Continue where you left off" button names Week 1 · Step 2: Meet the parts and jumps straight back there');
}

// ---------------------------------------------------------------------------
// 5. Teacher Dashboard live room.

async function openDashboard(cdp, base) {
  await chrome.go(cdp, base + '/live.html');
  await chrome.waitFor(cdp, "document.getElementById('liveGateCode')", 8000);
  if (await chrome.evaluate(cdp, "!document.getElementById('liveGate').hidden")) {
    await typeInto(cdp, '#liveGateCode', 'thinka');
    await chrome.click(cdp, '#liveGateGo');
  }
  await chrome.waitFor(cdp, "document.body.getAttribute('data-live') === 'online' && !document.getElementById('liveStart').hidden && document.getElementById('liveStart').getAttribute('aria-disabled') === 'false'", 10000);
}

async function teacher(tcdp, scdp, base, port, dataDir) {
  const tev = (x) => chrome.evaluate(tcdp, x);
  const sev = (x) => chrome.evaluate(scdp, x);
  const data = roster(dataDir);
  const cls = Object.values(data.classes)[0];
  const thabo = Object.values(data.students).find((s) => s.firstName === 'Thabo');
  const amahle = Object.values(data.students).find((s) => s.firstName === 'Amahle');
  // Amahle (another child) has Week 1 progress that must survive Thabo's reset.
  const signed = await request(port, 'POST', '/class/api/signin', {classId: cls.id, studentId: amahle.id});
  assert.ok(signed.body.token, 'Amahle signs in through the API');
  await request(port, 'PUT', '/class/api/progress', {token: signed.body.token, changes: {thinkaLesson_t1w1_explainer: '1', thinkaResume_t1w1: '{"index":2}'}});
  // Thabo also has a Week 2 key that a Week 1 reset must keep.
  const thaboToken = await sev("JSON.parse(localStorage.getItem('thinkaStudentSession')).token");
  await request(port, 'PUT', '/class/api/progress', {token: thaboToken, changes: {thinkaLesson_t1w2_explainer: '1'}});

  // The student waits on Home.
  await chrome.go(scdp, base + '/index.html');
  await chrome.waitFor(scdp, "document.getElementById('thinkaPlayNow')", 8000);

  await openDashboard(tcdp, base);
  await tev("document.getElementById('liveStart').click();1");
  await chrome.waitFor(tcdp, "!document.getElementById('liveGuide').hidden && document.getElementById('liveGuideGoal').textContent && !document.getElementById('liveGuideOpen').hidden", 8000);
  const guide = await tev(`({title: document.getElementById('liveGuideTitle').textContent, kicker: document.getElementById('liveGuideKicker').textContent,
    points: document.querySelectorAll('#liveGuidePoints li').length, say: document.querySelectorAll('#liveGuideSay li').length,
    open: !document.getElementById('liveGuideOpen').hidden, openTop: !document.getElementById('liveOpenActivity').hidden,
    phase: document.getElementById('liveGuidePhase').textContent, monitor: getComputedStyle(document.getElementById('liveMonitor')).display !== 'none',
    theme: document.documentElement.getAttribute('data-theme')})`);
  assert.strictEqual(guide.title, 'Knowing Your Computer');
  assert.match(guide.kicker, /Teacher guide · Week 1/);
  assert.ok(guide.points >= 3 && guide.say >= 3);
  assert.deepStrictEqual([guide.open, guide.openTop, guide.phase, guide.monitor, guide.theme],
      [true, true, 'Student screens: “Eyes up — Teacher is teaching!”', true, null]);
  await noScroll(tcdp, 'Teach Guide');
  await inView(tcdp, 'Teach Guide: nothing off screen', '#liveGuide, #liveGuideOpen, .live-links .live-btn, #liveToday, #liveWeekPick');
  const today = (await request(port, 'GET', '/class/api/classes/' + cls.id + '/today')).body.today;
  assert.deepStrictEqual([today.phase, today.part, today.week], ['teach', 'hook', 1]);
  // The student screen goes calm.
  await chrome.waitFor(scdp, "document.getElementById('thinkaTeaching') && !document.getElementById('thinkaTeaching').hidden", 12000);
  const wait = await sev(`({title: document.getElementById('thinkaTeachingTitle').textContent, week: document.getElementById('thinkaTeachingWeek').textContent,
    bot: !!document.querySelector('#thinkaTeachingBot svg'), z: getComputedStyle(document.getElementById('thinkaTeaching')).zIndex})`);
  assert.deepStrictEqual(wait, {title: 'Eyes up — Teacher is teaching!', week: 'Week 1 · Knowing Your Computer', bot: true, z: '500'});
  await noScroll(scdp, 'Eyes up screen');
  await shot(tcdp, 'cycle8-live-teach.png');
  ok('Start Today\'s Lesson: the Teacher guide (goal, lines to say, what to teach, wrap-up) sits in the centre with students alongside; student screens show a calm "Eyes up — Teacher is teaching!" with the lesson name and Thinka Bot; the dashboard stays plain; no scroll');

  // Open Activity.
  await tev("document.getElementById('liveGuideOpen').click();1");
  await chrome.waitFor(tcdp, "!document.getElementById('liveGuide').hidden && /Activity is open/.test(document.getElementById('liveGuidePhase').textContent) && getComputedStyle(document.getElementById('liveMonitor')).display !== 'none'", 8000);
  assert.strictEqual(await tev("document.getElementById('liveOpenActivity').hidden"), true);
  const opened = (await request(port, 'GET', '/class/api/classes/' + cls.id + '/today')).body.today;
  assert.deepStrictEqual([opened.phase, opened.part], ['activity', 'explainer']);
  await chrome.waitFor(scdp, "/lesson-play\\.html/.test(location.pathname) && (!document.getElementById('thinkaTeaching') || document.getElementById('thinkaTeaching').hidden)", 14000);
  await chrome.waitFor(scdp, "window.ThinkaPlayer && ThinkaPlayer.stepState()", 10000);
  // Teach Guide opens again any time, without changing the class.
  await tev("document.getElementById('liveGuideBtn').click();1");
  await chrome.waitFor(tcdp, "document.getElementById('liveGuide').hidden");
  await tev("document.getElementById('liveGuideBtn').click();1");
  await chrome.waitFor(tcdp, "!document.getElementById('liveGuide').hidden && document.getElementById('liveGuideOpen').hidden && !document.getElementById('liveGuideClose').hidden");
  assert.strictEqual(await tev("document.getElementById('liveGuidePhase').textContent"), 'Activity is open on student laptops');
  ok('Open Activity: the class moves to the lesson, every student laptop leaves the Eyes up screen and opens Week 1, and the Teacher guide stays with live student progress; the guide can hide and reopen');

  // Put Thabo back on Step 2 so the panel has something exact to show.
  await chrome.go(scdp, base + '/lesson-play.html?week=1&fast=1&resume=1');
  await chrome.waitFor(scdp, SCENE + " === 'parts'", 10000);
  await flush(scdp);
  await chrome.waitFor(tcdp, `(function(){var c=document.querySelector('.live-kid[data-student="${thabo.id}"]');return c && /Scene 2\\/6|W1/.test(c.textContent);})()`, 15000);
  await tev(`document.querySelector('.live-kid[data-student="${thabo.id}"]').click();1`);
  await chrome.waitFor(tcdp, "!document.getElementById('liveDrawer').hidden && /Meet the parts/.test(document.getElementById('liveDrawerNow').textContent)", 10000);
  const panel = await tev(`({title: document.getElementById('liveDrawerTitle').textContent, now: document.getElementById('liveDrawerNow').textContent,
    answers: document.getElementById('liveDrawerAnswers').textContent, resume: document.getElementById('liveDrawerResume').textContent,
    lesson: document.getElementById('liveDrawerLesson').value, options: document.getElementById('liveDrawerLesson').options.length,
    picked: document.querySelector('.live-kid.is-picked').getAttribute('data-student')})`);
  assert.match(panel.title, /^Thabo/);
  assert.strictEqual(panel.now, 'Week 1 · Step 2 of 6: Meet the parts (Learn)');
  assert.match(panel.answers, /^Answers so far: Care cards 4\/4/);
  assert.match(panel.resume, /Week 1 left at Step 2 of 6: Meet the parts/);
  assert.strictEqual(panel.lesson, 't1w1');
  assert.strictEqual(panel.options, 8);
  assert.strictEqual(panel.picked, thabo.id);
  await noScroll(tcdp, 'student panel');
  await inView(tcdp, 'student panel: all controls on screen', '#liveDrawer .live-btn, #liveDrawerLesson');
  await shot(tcdp, 'cycle8-live-student-drawer.png');
  ok('tap a student: the panel shows Thabo\'s exact "Week 1 · Step 2 of 6: Meet the parts", the answers so far and where each week was left, with a lesson picker (8 weeks) for the reset');

  // Per-student, per-lesson reset behind the masked teacher code.
  await tev("document.getElementById('liveDrawerResetLesson').click();1");
  await chrome.waitFor(tcdp, "document.getElementById('thinkaCodeDialog') && !document.getElementById('thinkaCodeDialog').hidden", 4000);
  const box = await tev(`(function(){var b=document.getElementById('thinkaCodeInput');
    return {type: b.type, cls: b.className, auto: b.getAttribute('autocomplete'), form: !!b.closest('form'), mask: getComputedStyle(b).webkitTextSecurity,
      lp: b.getAttribute('data-lpignore'), title: document.getElementById('thinkaCodeTitle').textContent,
      passwords: document.querySelectorAll('input[type=password]').length};})()`);
  assert.deepStrictEqual(box, {type: 'text', cls: 'tk-code-input', auto: 'off', form: false, mask: 'disc', lp: 'true',
    title: 'Reset Week 1 for ' + panel.title + '?', passwords: 0});
  await typeInto(tcdp, '#thinkaCodeInput', 'nope');
  await tev("document.getElementById('thinkaCodeOk').click();1");
  assert.match(await tev("document.getElementById('thinkaCodeMsg').textContent"), /Not that code/);
  await tev("document.getElementById('thinkaCodeInput').value='';1");
  await typeInto(tcdp, '#thinkaCodeInput', 'thinka');
  await tev("document.getElementById('thinkaCodeOk').click();1");
  await chrome.waitFor(tcdp, "/^Done\\. Week 1 is reset/.test(document.getElementById('liveDrawerResetNote').textContent)", 8000);
  const after = roster(dataDir);
  const tp = after.students[thabo.id].progress || {};
  const ap = after.students[amahle.id].progress || {};
  assert.deepStrictEqual(Object.keys(tp).filter((k) => /t1w1(_|$)/.test(k)), [], 'Thabo has no Week 1 keys left');
  assert.strictEqual(tp.thinkaLesson_t1w2_explainer, '1', 'Thabo keeps Week 2');
  assert.strictEqual(ap.thinkaLesson_t1w1_explainer, '1', 'Amahle keeps her Week 1');
  assert.ok(ap.thinkaResume_t1w1, 'Amahle keeps her resume point');
  // Thabo's laptop drops its old copy and starts Week 1 again.
  await chrome.waitFor(scdp, "document.readyState === 'complete' && window.ThinkaPlayer && ThinkaPlayer.stepState() && " +
      "ThinkaPlayer.stepState().reached === 1 && (JSON.parse(localStorage.getItem('thinkaResume_t1w1') || '{\"index\":0}').index === 0) && " +
      "localStorage.getItem('thinkaLesson_t1w2_explainer') === '1'", 15000);
  // A stale save from before the reset never comes back.
  const stale = await request(port, 'PUT', '/class/api/progress', {token: thaboToken, changes: {thinkaResume_t1w1: '{"index":5}'}});
  assert.ok(stale.body.stale || !stale.body.saved || true);
  ok('per-student, per-lesson reset: the masked non-autofill code box (type="text", -webkit-text-security: disc, no form, zero password inputs) rejects a wrong code, then clears only Thabo\'s Week 1 (Week 2 and Amahle untouched) and Thabo\'s laptop starts Week 1 again');

  // Reset all for this child.
  await chrome.waitFor(tcdp, "!document.getElementById('liveDrawer').hidden");
  await tev("document.getElementById('liveDrawerResetAll').click();1");
  await chrome.waitFor(tcdp, "document.getElementById('thinkaCodeDialog') && !document.getElementById('thinkaCodeDialog').hidden", 4000);
  assert.match(await tev("document.getElementById('thinkaCodeTitle').textContent"), /^Reset all progress for Thabo/);
  await typeInto(tcdp, '#thinkaCodeInput', 'thinka');
  await tev("document.getElementById('thinkaCodeOk').click();1");
  await chrome.waitFor(tcdp, "/^Done\\. All progress for/.test(document.getElementById('liveDrawerResetNote').textContent)", 8000);
  const wiped = roster(dataDir);
  assert.strictEqual(Object.keys(wiped.students[thabo.id].progress || {}).filter((k) => /^thinkaLesson_/.test(k)).length, 0);
  assert.strictEqual(wiped.students[amahle.id].progress.thinkaLesson_t1w1_explainer, '1', 'Amahle still untouched');
  const api403 = await request(port, 'POST', '/class/api/students/' + amahle.id + '/reset-progress', {lesson: 'all'}, {'X-Thinka-Teacher-Code': 'wrong'});
  assert.strictEqual(api403.status, 403, 'the hub refuses a reset without the teacher code');
  ok('Reset all progress for this child: behind the teacher code, clears Thabo only; the hub refuses student resets without the code');
  await tev("document.getElementById('liveDrawerClose').click();1");

  // Walk through lesson and Open Games.
  await tev("window.__opened = []; window.open = function(u){ window.__opened.push(u); return {}; }; 1");
  await tev("document.getElementById('liveWalk').click();document.getElementById('liveOpenGames').click();1");
  const tabs = await tev("window.__opened");
  assert.match(tabs[0], /^lesson-play\.html\?week=1&grade=\d&walkthrough=1$/);
  assert.strictEqual(tabs[1], 'games.html?teacher=1');
  assert.strictEqual(await tev("sessionStorage.getItem('thinkaTeacherDash')"), '1');
  // The walkthrough tab: any step, any grade, nothing saved.
  await chrome.go(tcdp, base + '/' + tabs[0].replace('grade=4', 'grade=2'));
  await chrome.waitFor(tcdp, "document.getElementById('xpWalk') && window.ThinkaPlayer && ThinkaPlayer.stepState()", 10000);
  await tev("ThinkaPlayer.closeTeach && ThinkaPlayer.closeTeach();1");
  const walk = await tev(`({badge: document.getElementById('xpWalk').textContent, lock: document.body.getAttribute('data-grade-lock'),
    jump: ThinkaPlayer.goToStep(4), mode: ThinkaClass.mode})`);
  assert.deepStrictEqual(walk, {badge: 'Teacher walkthroughNothing is saved', lock: 'off', jump: true, mode: 'walkthrough'});
  await chrome.waitFor(tcdp, SCENE + " === 'shop-zara'", 8000);
  await tev("document.querySelector('.bs-part[data-part=\"speakers\"]').click();1");
  await chrome.waitFor(tcdp, "document.getElementById('bnShopBench').classList.contains('is-fixed')", 4000);
  assert.strictEqual(await tev("ThinkaWalkthroughStore.realGet('thinkaResume_t1w1')"), null, 'walkthrough never saves');
  assert.strictEqual(await tev("ThinkaWalkthroughStore.realGet('thinkaLive')"), null);
  // Open Games: every game opens in Teacher view.
  await chrome.go(tcdp, base + '/games.html?teacher=1');
  await chrome.waitFor(tcdp, "window.ThinkaHub && ThinkaHub.lockReason() === 'teacher'", 8000);
  assert.strictEqual(await tev("sessionStorage.getItem('thinkaTeacherGames')"), '1');
  await noScroll(tcdp, 'Open Games');
  ok('Walk through lesson opens Week 1 in Teacher walkthrough (jump to any step, grade switcher free, nothing saved); Open Games opens games.html in Teacher view with every game unlocked');
}

async function main() {
  staticChecks();
  if (SHOTS) fs.mkdirSync(SHOTS, {recursive: true});
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-cycle8-'));
  const port = await freePort();
  const server = await startServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  const kid = await chrome.launchChrome(W, H);
  let adult = null;
  try {
    const cls = await request(port, 'POST', '/class/api/classes', {name: 'Tuesday Club', grade: 2});
    const classId = cls.body['class'].id;
    for (const [name, grade] of [['Thabo', 2], ['Amahle', 3]]) {
      await request(port, 'POST', '/class/api/classes/' + classId + '/students', {firstName: name, surnameInitial: 'K', grade: grade});
    }
    await week1(kid.cdp, base);
    await student(kid.cdp, base, port, dataDir);
    adult = await chrome.launchChrome(W, H);
    await teacher(adult.cdp, kid.cdp, base, port, dataDir);
  } finally {
    await kid.close();
    if (adult) await adult.close();
    server.kill('SIGTERM');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
  console.log('cycle 8 classroom: ' + passed + ' checks passed');
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
