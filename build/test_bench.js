#!/usr/bin/env node
/**
 * Fix-it Bench (Week 1, Grades 4–9): generator, stars, machine budget, and
 * the redesign in a real browser at 1366×768:
 *   - every step has ONE short, concrete action in the mission bar;
 *   - the thing to touch glows, a hand shows the first move;
 *   - broken parts spark, smoke, overheat or flicker and calm down when
 *     fixed (traces light up, the screen boots "Fixed!", Thinka Bot cheers);
 *   - mistakes are purple, never red; nothing clips, overlaps or scrolls.
 * Run: CHROME=… THINKA_SHOTS=… node build/test_bench.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
const {spawn} = require('child_process');

const ROOT = path.join(__dirname, '..');
const sandbox = {console: console};
vm.createContext(sandbox);
['appengine/lessons/bench-names.js', 'appengine/lessons/bench-faults.js',
  'appengine/common/thinka_cart.js', 'appengine/common/thinka_metrics.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

test('the same seed draws the same six tickets', () => {
  const a = sandbox.BenchFaults.shift(5, 42);
  const b = sandbox.BenchFaults.shift(5, 42);
  assert.strictEqual(a.map((row) => row.id).join(','), b.map((row) => row.id).join(','));
  assert.strictEqual(a.length, 6);
});

test('grade banks use the planned ticket kinds', () => {
  assert.strictEqual(sandbox.BenchFaults.kindsFor(4).join(','),
      'chain,chain,chain,chain,chain,chain');
  assert.ok(sandbox.BenchFaults.kindsFor(5).indexOf('space') !== -1);
  assert.ok(sandbox.BenchFaults.kindsFor(8).indexOf('files') !== -1);
  assert.ok(sandbox.BenchFaults.kindsFor(9).indexOf('net') !== -1);
});

test('a chain ticket can be narrowed inside the probe budget', () => {
  sandbox.BenchFaults.shift(5, 7).forEach((ticket) => {
    if (ticket.kind !== 'chain') return;
    const bad = Object.keys(ticket.probes).filter((id) => ticket.probes[id] === 'stops');
    assert.ok(bad.length >= 1);
    assert.ok(ticket.budget >= 2);
    assert.ok(ticket.fixes.some((fix) => (ticket.answers || [ticket.answer]).indexOf(fix.id) !== -1));
    const text = JSON.stringify(ticket);
    assert.doesNotMatch(ticket.prompt, new RegExp(ticket.answer.replace('-', ' '), 'i'));
    assert.ok(text.indexOf('is-want') === -1);
  });
});

test('space tickets use 1024-byte units and keep traps', () => {
  const ticket = sandbox.BenchFaults.shift(8, 9).filter((row) => row.kind === 'space' && row.files)[0];
  assert.ok(ticket);
  assert.strictEqual(sandbox.BenchFaults.KB, 1024);
  assert.ok(ticket.files.some((file) => file.trap === 'only-copy'));
  const safe = ticket.files.filter((file) => !file.trap).map((file) => file.id);
  const result = sandbox.BenchFaults.spaceSolved(ticket, safe);
  assert.strictEqual(result.ok, true);
  const trap = sandbox.BenchFaults.spaceSolved(ticket, ['pat']);
  assert.strictEqual(trap.ok, false);
});

test('machine budget cannot be marked done when over', () => {
  const src = fs.readFileSync(path.join(ROOT, 'appengine/lessons/bench.js'), 'utf8');
  assert.match(src, /disabled/);
  assert.match(src, /R6 500/);
  assert.match(src, /T\$2 000/);
  assert.match(src, /machineChassis/);
  assert.match(src, /bn-budget/);
});

test('the redesign: a mission bar, glowing targets, a hint hand, animated faults, purple mistakes', () => {
  const art = fs.readFileSync(path.join(ROOT, 'appengine/lessons/art/bench-art.js'), 'utf8');
  const bench = fs.readFileSync(path.join(ROOT, 'appengine/lessons/bench.js'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'appengine/lessons/bench.css'), 'utf8');
  assert.match(bench, /bn-mission/);
  assert.match(bench, /Drag the ' \+ count \+ ' screws into the tray to open the laptop!/);
  assert.match(bench, /Press any key and watch the signal run to the screen!/);
  assert.match(bench, /Now press Ctrl \+ S to save your work!/);
  assert.match(bench, /Drag the memory stick into the glowing slot!/);
  assert.match(bench, /Tap the overheating fan to cool the laptop!/);
  assert.match(bench, /Drag the best fix onto the laptop!/);
  ['spark', 'smoke', 'heat', 'flicker'].forEach((kind) => assert.match(css, new RegExp('data-fault="' + kind + '"')));
  assert.match(art, /bn-fx-spark/);
  assert.match(art, /bn-socket/);
  assert.match(css, /\.bn-target/);
  assert.match(css, /bn-guide-move/);
  assert.match(css, /\.bn-laptop\.is-live \.bn-trace/);
  // Never red for a child's mistake: no Brick and no red in the bench styles.
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(rules, /#D93F4C|--brick|\bred\b/i);
  assert.match(css, /\.bn-sub--oops \{ color: var\(--jac-deep\)/);
  // Every fault in every grade bank maps to a part on that grade's laptop.
  [4, 5, 6, 7, 8, 9].forEach((grade) => {
    sandbox.BenchFaults.shift(grade, 11).concat([sandbox.BenchFaults.ticket0(grade, sandbox.ThinkaBenchNames, 11)]).forEach((t) => {
      if (t.kind !== 'chain') return;
      const ids = t.nodes.map((n) => n.id);
      const bad = ids.filter((id) => t.probes[id] === 'stops');
      assert.ok(bad.length >= 1, grade + ' ' + t.id + ' has a broken part to show');
    });
  });
});

test('bench art draws real parts and the overtime path uses fresh tickets', () => {
  const art = fs.readFileSync(path.join(ROOT, 'appengine/lessons/art/bench-art.js'), 'utf8');
  const bench = fs.readFileSync(path.join(ROOT, 'appengine/lessons/bench.js'), 'utf8');
  assert.match(art, /keyboard/);
  assert.match(art, /ssd/);
  assert.match(art, /chassis/);
  assert.match(art, /bn-cutaway/);
  assert.match(art, /bn-fan/);
  assert.match(art, /bytesLadder/);
  assert.match(art, /diskDonut/);
  assert.doesNotMatch(art, /bn-part-grid/);
  assert.match(bench, /setupOvertime/);
  assert.match(bench, /BenchFaults\.next/);
  assert.match(bench, /bn-bot/);
});

test('cart key syncs and stays under the save cap', () => {
  const store = {data: {}};
  sandbox.localStorage = {
    getItem(key) { return store.data[key] || null; },
    setItem(key, value) { store.data[key] = String(value); }
  };
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'appengine/common/thinka_cart.js'), 'utf8'), sandbox);
  sandbox.ThinkaCart.patch('machine', {kind: 'cabinet', cost: 1200, budget: 2000});
  const raw = store.data.thinkaCart_t1;
  assert.ok(raw);
  assert.ok(raw.length < 200000);
  assert.strictEqual(JSON.parse(raw).machine.kind, 'cabinet');
});

test('stars still use the mastery rule', () => {
  assert.strictEqual(sandbox.ThinkaMetrics.explainerStars(1, 1), 3);
  assert.strictEqual(sandbox.ThinkaMetrics.explainerStars(4, 2), 2);
  assert.strictEqual(sandbox.ThinkaMetrics.explainerStars(5, 0), 1);
});


// ---------------------------------------------------------------------------
// The redesign in a real browser at 1366×768.

const chrome = require('./chrome_cdp');
const basics = require('./basics_walk');
const SHOTS = process.env.THINKA_SHOTS || '/opt/cursor/artifacts/screenshots';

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

async function waitUp(port) {
  const start = Date.now();
  while (Date.now() - start < 8000) {
    try {
      await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:' + port + '/lesson-play.html', (res) => {
          res.resume();
          res.statusCode === 200 ? resolve() : reject(new Error(String(res.statusCode)));
        }).on('error', reject);
      });
      return;
    } catch (err) {
      await chrome.sleep(40);
    }
  }
  throw new Error('static server did not start');
}

async function browserChecks() {
  const port = await freePort();
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: path.join(ROOT, 'appengine'), stdio: 'ignore',
  });
  let browser = null;
  try {
    await waitUp(port);
    fs.mkdirSync(SHOTS, {recursive: true});
    browser = await chrome.launchChrome(1366, 768);
    const cdp = browser.cdp;
    await chrome.setViewport(cdp, 1366, 768);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source:
      'window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e));});'});
    await cdp.send('Emulation.setEmulatedMedia', {media: '', features: [{name: 'prefers-reduced-motion', value: 'no-preference'}]});
    const base = 'http://127.0.0.1:' + port;
    const ev = (x) => chrome.evaluate(cdp, x);
    const mouse = (type, x, y, buttons) => cdp.send('Input.dispatchMouseEvent', {type, x, y, button: 'left', buttons, clickCount: 1});
    async function centre(selector) {
      const c = await ev(`(function(){var el=document.querySelector(${JSON.stringify(selector)});if(!el)return null;var r=el.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);
      if (!c) throw new Error('missing ' + selector);
      return c;
    }
    async function drag(fromSel, toSel) {
      const a = await centre(fromSel);
      const b = await centre(toSel);
      await mouse('mouseMoved', a.x, a.y, 0);
      await mouse('mousePressed', a.x, a.y, 1);
      for (let i = 1; i <= 12; i++) {
        await mouse('mouseMoved', Math.round(a.x + (b.x - a.x) * i / 12), Math.round(a.y + (b.y - a.y) * i / 12), 1);
        await chrome.sleep(16);
      }
      await mouse('mouseReleased', b.x, b.y, 0);
      await chrome.sleep(80);
    }
    async function tapEl(selector) {
      const c = await centre(selector);
      await mouse('mouseMoved', c.x, c.y, 0);
      await mouse('mousePressed', c.x, c.y, 1);
      await mouse('mouseReleased', c.x, c.y, 0);
      await chrome.sleep(60);
    }
    const prompt = () => ev("document.getElementById('bnPrompt').textContent");
    async function layout(name) {
      const bad = await ev(`(function(){
        var bad = [];
        if (document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1) bad.push('page scrolls');
        document.querySelectorAll('[data-critical]').forEach(function(n){
          var b = n.getBoundingClientRect();
          if (b.width < 2 || getComputedStyle(n).display === 'none') return;
          if (b.top < -1 || b.left < -1 || b.bottom > innerHeight + 1 || b.right > innerWidth + 1) bad.push('clipped ' + (n.id || n.getAttribute('class')));
        });
        var cards = Array.prototype.filter.call(document.querySelectorAll('.bn-mission, .bn-stage > .bn-card, .bn-stage > section, .bn-stage > aside'), function(n){ return n.getBoundingClientRect().width > 0; });
        for (var i = 0; i < cards.length; i++) for (var j = i + 1; j < cards.length; j++) {
          var a = cards[i].getBoundingClientRect(), c = cards[j].getBoundingClientRect();
          var w = Math.min(a.right, c.right) - Math.max(a.left, c.left), h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
          if (w > 1 && h > 1) bad.push('overlap ' + cards[i].className + ' / ' + cards[j].className);
        }
        var p = document.getElementById('bnPrompt');
        if (p && (p.scrollWidth > p.clientWidth + 1)) bad.push('prompt cut');
        return bad;
      })()`);
      assert.deepStrictEqual(bad, [], name + ': ' + bad.join(' | '));
      const text = await prompt();
      assert.ok(text && text.split(/\s+/).length <= 14, name + ': one short action: ' + text);
    }

    // ---- Explainer, Grade 5. Week 1 opens on Knowing Your Computer
    // (lessons/basics.js); a child walks it, then reaches the bench.
    await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=5&stay=1');
    await ev('localStorage.clear();1');
    await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=5&stay=1');
    await basics.pass(chrome, cdp);
    await chrome.waitFor(cdp, "document.querySelector('.bn-mission') && document.querySelector('[data-screw]') && document.getElementById('bnGuide')", 8000);
    assert.strictEqual(await prompt(), 'Drag the 2 screws into the tray to open the laptop!');
    const open = await ev(`({glow: document.querySelectorAll('.bn-screw.bn-target').length, tray: document.querySelector('.bn-tray').classList.contains('bn-target'),
      hand: getComputedStyle(document.querySelector('.bn-guide-hand')).animationName, ring: getComputedStyle(document.querySelector('.bn-screw .bn-screw-ring')).animationName,
      step: document.getElementById('bnStep').textContent})`);
    assert.deepStrictEqual(open, {glow: 2, tray: true, hand: 'bn-guide-move', ring: 'bn-march', step: 'Step 1 of 4'});
    await layout('open the laptop');
    await drag('.bn-screw[data-screw="0"]', '.bn-tray');
    const one = await ev(`({count: document.getElementById('bnTrayCount').textContent, guide: !!document.getElementById('bnGuide'),
      sub: document.getElementById('bnSub').textContent, gone: document.querySelector('[data-screw="0"]').getAttribute('data-gone')})`);
    assert.deepStrictEqual(one, {count: '1 of 2 screws', guide: false, sub: 'Great! 1 screw to go.', gone: '1'}, 'a real drag lands, counts and hides the hand');
    await tapEl('.bn-screw[data-screw="1"]');
    await tapEl('.bn-tray');
    await chrome.waitFor(cdp, "document.getElementById('bnKeyAny')", 6000);
    ok('open the laptop: one clear action, glowing screws and tray, a moving hand, and a real drag that counts 1 of 2');

    assert.strictEqual(await prompt(), 'Press any key and watch the signal run to the screen!');
    await layout('keypress');
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'k', text: 'k', code: 'KeyK', windowsVirtualKeyCode: 75});
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75});
    await chrome.waitFor(cdp, "document.getElementById('bnKeyCtrl')");
    const key = await ev(`({typed: document.querySelector('.bn-typed').textContent, pulse: document.querySelector('.bn-laptop').classList.contains('is-pulsing'),
      prompt: document.getElementById('bnPrompt').textContent})`);
    assert.deepStrictEqual(key, {typed: 'K', pulse: true, prompt: 'Now press Ctrl + S to save your work!'});
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', key: 's', code: 'KeyS', windowsVirtualKeyCode: 83, modifiers: 2});
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', key: 's', code: 'KeyS', windowsVirtualKeyCode: 83, modifiers: 2});
    await chrome.waitFor(cdp, "document.getElementById('bnChip')", 6000);
    ok('keypress: the typed letter appears on the screen as the signal runs; Ctrl + S saves to storage');

    assert.strictEqual(await prompt(), 'Drag the memory stick into the glowing slot!');
    await layout('seat the memory');
    assert.strictEqual(await ev("document.querySelector('[data-node=memory]').classList.contains('is-empty') && getComputedStyle(document.querySelector('[data-node=memory] .bn-socket')).display"), 'inline');
    await drag('#bnChip', '[data-node="memory"] .bn-hit');
    await chrome.waitFor(cdp, "document.getElementById('bnPrompt').textContent === 'Tap the overheating fan to cool the laptop!'", 4000);
    const hot = await ev(`({fan: getComputedStyle(document.querySelector('[data-node=processor] .bn-fan')).animationName,
      heat: getComputedStyle(document.querySelector('[data-node=processor] .bn-fx-heat')).opacity,
      seated: document.querySelector('[data-node=memory]').classList.contains('is-healed')})`);
    assert.deepStrictEqual(hot, {fan: 'bn-fan-wobble', heat: '1', seated: true}, 'the fan wobbles and heat waves rise');
    await tapEl('[data-node="keyboard"] .bn-hit');
    const wrong = await ev(`({sub: document.getElementById('bnSub').textContent, colour: getComputedStyle(document.getElementById('bnSub')).color})`);
    assert.strictEqual(wrong.sub, 'That part is cool. Tap the wobbling fan!');
    assert.strictEqual(wrong.colour, 'rgb(110, 79, 224)', 'a mistake is purple (Jacaranda), never red');
    await tapEl('[data-node="processor"] .bn-hit');
    await chrome.waitFor(cdp, "document.querySelector('.bn-ticket')", 6000);
    ok('seat the memory: a real drag snaps it into the glowing slot; the hot fan wobbles until tapped; a wrong tap is purple');

    // Ticket 0: guided, with the animated fault.
    await chrome.waitFor(cdp, "document.getElementById('bnGuide')", 3000);
    await chrome.sleep(700);
    assert.strictEqual(await prompt(), 'Tap the flickering screen to test it!');
    const fault = await ev(`({kind: document.querySelector('.bn-part.is-fault').getAttribute('data-fault'),
      glow: document.querySelector('.bn-part.is-fault').classList.contains('bn-target'),
      noise: getComputedStyle(document.querySelector('.bn-part.is-fault .bn-noise')).animationName,
      step: document.getElementById('bnStep').textContent})`);
    assert.deepStrictEqual(fault, {kind: 'flicker', glow: true, noise: 'bn-flicker', step: 'Step 4 of 4'});
    await layout('first job');
    await chrome.evaluate(cdp, "(function(){var b=document.getElementById('thinkaBadgeToast');if(b)b.hidden=true;return 1;})()");
    await chrome.screenshot(cdp, path.join(SHOTS, 'v2-fixit-bench.png'));
    await tapEl('.bn-part.is-fault .bn-hit');
    await chrome.waitFor(cdp, "document.getElementById('bnPrompt').textContent === 'Drag the best fix onto the laptop!'");
    assert.ok(await ev("document.querySelectorAll('.bn-fix.bn-target').length") >= 3, 'the fixes glow');
    const ids = await ev(`(function(){var t=ThinkaBench.ensureShift({grade:5}).ticket0;var all=[].map.call(document.querySelectorAll('.bn-fix'),function(b){return b.getAttribute('data-fix')});
      return {right: all.filter(function(id){return t.answers.indexOf(id)!==-1})[0], wrong: all.filter(function(id){return t.answers.indexOf(id)===-1})[0]};})()`);
    await drag('.bn-fix[data-fix="' + ids.wrong + '"]', '.bn-laptop');
    const tried = await ev(`({tried: document.querySelector('.bn-fix[data-fix="${ids.wrong}"]').classList.contains('is-tried'),
      sub: document.getElementById('bnSub').textContent, border: getComputedStyle(document.querySelector('.bn-fix[data-fix="${ids.wrong}"]')).borderTopColor})`);
    assert.deepStrictEqual(tried, {tried: true, sub: 'That fix did not help. Try another one!', border: 'rgb(139, 108, 246)'});
    await drag('.bn-fix[data-fix="' + ids.right + '"]', '.bn-laptop');
    await chrome.waitFor(cdp, "document.querySelector('.bn-laptop').classList.contains('is-fixed')", 3000);
    await chrome.waitFor(cdp, "(document.getElementById('bnBotSvg') || {getAttribute: function(){return '';}}).getAttribute('data-pose') === 'cheer'", 2000);
    const fixed = await ev(`({prompt: document.getElementById('bnPrompt').textContent, live: getComputedStyle(document.querySelector('.bn-laptop .bn-trace')).animationName,
      boot: getComputedStyle(document.querySelector('.bn-laptop .bn-boot')).opacity, faults: document.querySelectorAll('.bn-part.is-fault').length,
      healed: document.querySelectorAll('.bn-part.is-healed').length, bot: (document.getElementById('bnBotSvg') || {getAttribute: function(){return '';}}).getAttribute('data-pose')})`);
    assert.strictEqual(fixed.prompt, 'Fixed! The laptop works again.');
    assert.strictEqual(fixed.live, 'bn-flow', 'the power traces light up');
    assert.strictEqual(fixed.boot, '1', 'the screen boots "Fixed!"');
    assert.strictEqual(fixed.faults, 0, 'the fault calms down');
    assert.ok(fixed.healed >= 1);
    assert.strictEqual(fixed.bot, 'cheer', 'Thinka Bot cheers');
    await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w1_explainer') === '1'", 6000);
    ok('first job: the screen flickers and glows, a hand points; a wrong fix goes purple ("tried"); the right fix lights the traces, boots "Fixed!" and Thinka Bot cheers');

    // ---- Exercise: every ticket kind for Grades 4, 5, 8 and 9, then the machine.
    for (const grade of [4, 5, 8, 9]) {
      await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=' + grade + '&fast=1&stay=1&part=exercise');
      await ev('localStorage.clear();1');
      await chrome.go(cdp, base + '/lesson-play.html?week=1&grade=' + grade + '&fast=1&stay=1&part=exercise');
      await chrome.waitFor(cdp, "document.querySelector('.bn-app .bn-ticket')", 8000);
      const kinds = [];
      for (let k = 0; k < 6; k++) {
        await chrome.waitFor(cdp, `ThinkaBench.ensureShift({grade:${grade}}).index === ${k} && document.getElementById('bnStep').textContent === 'Job ${k + 1} of 6'`, 6000);
        const t = await ev(`(function(){var t=ThinkaBench.ensureShift({grade:${grade}}).tickets[${k}];return {kind:t.kind,mode:t.mode||''};})()`);
        kinds.push(t.kind + (t.mode ? ':' + t.mode : ''));
        await layout('Grade ' + grade + ' job ' + (k + 1) + ' (' + t.kind + ')');
        if (t.kind === 'chain' || t.kind === 'spec') {
          assert.match(await prompt(), /^Tap the (sparking|smoking|overheating|flickering) [A-Za-z]+ to test it!$/);
          await tapEl('.bn-part.is-fault .bn-hit');
          await chrome.waitFor(cdp, "document.getElementById('bnPrompt').textContent === 'Drag the best fix onto the laptop!'");
          const right = await ev(`(function(){var t=ThinkaBench.ensureShift({grade:${grade}}).tickets[${k}];return [].map.call(document.querySelectorAll('.bn-fix'),function(b){return b.getAttribute('data-fix')}).filter(function(id){return (t.answers||[t.answer]).indexOf(id)!==-1})[0];})()`);
          await drag('.bn-fix[data-fix="' + right + '"]', '.bn-laptop');
        } else {
          await ev(`(function(){var t=ThinkaBench.ensureShift({grade:${grade}}).tickets[${k}];
            if(t.mode==='fit'){document.querySelector('[data-fit='+(BenchFaults.fitAnswer(t)?'yes':'no')+']').click();}
            else if(t.kind==='space'){t.files.filter(function(f){return !f.trap}).forEach(function(f){document.querySelector('[data-file="'+f.id+'"]').click()});document.querySelector('.bn-bin').click();}
            else if(t.kind==='files'){document.querySelectorAll('.bn-fix[data-file]').forEach(function(c){c._kitDrag.dropOn(document.querySelector('.bn-folder[data-folder="'+c.getAttribute('data-folder')+'"]'))});}
            else if(t.kind==='net'){[].some.call(document.querySelectorAll('[data-step]'),function(b){b.click();return b.getAttribute('data-step')===t.broken;});}
            return 1;})()`);
        }
      }
      await chrome.waitFor(cdp, "document.getElementById('bnDone')", 6000);
      await layout('Grade ' + grade + ' machine');
      assert.strictEqual(await prompt(), 'Pick one part for each slot, then tap Save machine!');
      // Over budget: Save stays off and the prompt says what to do.
      await ev(`(function(){document.querySelectorAll('.bn-opt').forEach(function(){});var keys={};document.querySelectorAll('.bn-opt').forEach(function(b){keys[b.getAttribute('data-key')]=b.getAttribute('data-id')});
        Object.keys(keys).forEach(function(k){var all=document.querySelectorAll('.bn-opt[data-key="'+k+'"]');all[all.length-1].click();});return 1;})()`);
      const over = await ev("({done: document.getElementById('bnDone').disabled, prompt: document.getElementById('bnPrompt').textContent})");
      assert.deepStrictEqual(over, {done: true, prompt: 'Too expensive! Swap a part for a cheaper one.'});
      await ev(`(function(){var keys={};document.querySelectorAll('.bn-opt').forEach(function(b){keys[b.getAttribute('data-key')]=1});
        Object.keys(keys).forEach(function(k){document.querySelector('.bn-opt[data-key="'+k+'"]').click();});return 1;})()`);
      await tapEl('#bnDone');
      await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w1_exercise') === '1'", 6000);
      assert.deepStrictEqual(await ev('window.__errs'), [], 'Grade ' + grade + ' page errors');
      ok('Grade ' + grade + ' exercise: ' + kinds.join(', ') + ' and the machine, each with one clear action, nothing clipped, overlapping or scrolling');
    }
  } finally {
    if (browser) await browser.close();
    server.kill('SIGKILL');
  }
}

function ok(name) {
  passed++;
  console.log('ok  ' + name);
}

browserChecks().then(() => {
  console.log('\n' + passed + ' tests passed');
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
