#!/usr/bin/env node
/**
 * Level 1 Tutorial Coach + chunky 1-2-3 code panel, all 10 Wave 3 & 4 games.
 *
 * For each game at 1366x768:
 *   - the page loads common/thinka-tutorial.{css,js} and nothing off this laptop;
 *   - Level 1 shows the coach strip ("Step 1 of N") with a ring on a real block;
 *   - following ONLY the coach (tap the ringed thing, pick/type what it says)
 *     wins Level 1, and the coach then says "You did it!";
 *   - a wrong block sends the coach to a plum "Tap ×" detour and back;
 *   - Reset/Clear takes the coach back to Step 1;
 *   - Level 2 hides the coach completely;
 *   - on every level (also with a full program) the page never scrolls, the
 *     green Run button stays fully on screen, and palette blocks and program
 *     rows are at least 38px tall.
 *
 * Pass B adds the five Blockly-side games (Maze Worlds, Sky Drone Rescue,
 * Art Bot Studio, Bot Arena Tutor, Puzzle Warm-Up). For each at 1366x768:
 *   - the page loads the tutorial files and nothing off this laptop;
 *   - Level 1 (Round 1) mounts the coach strip and no Blockly help pop-up
 *     covers it;
 *   - the Blockly workspace starts at scale 1.15 or more, no block, field or
 *     toolbox label is cut off, and the big green Run button is on screen;
 *   - following ONLY the coach (real mouse drags of blocks, taps on fields,
 *     typing into the field editor, then Run) passes Level 1 in the game;
 *   - resetting the blocks takes the coach back to Step 1;
 *   - Level 2 hides the coach, and every level fits with zero page scroll.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_tutorial.js [name filter]
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp');

const ROOT = path.join(__dirname, '..', 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const W = 1366;
const H = 768;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2'
};

// level(i): JS that opens level index i. reset: button that empties the Level 1 program.
// wrong: palette button that is NOT the first block Level 1 needs.
const GAMES = [
  {name: 'Traffic Boss', page: 'trafficboss.html', ready: 'window.ThinkaTrafficBoss', nav: 'tbLevels', pal: 'tbPalette', prog: 'tbWorkspace', run: 'tbRunBtn', reset: 'tbResetBtn', feedback: 'tbFeedback',
    level: 'ThinkaTrafficBoss.selectLevel(%d)', wrong: '[data-add="wait"]', rows: '#tbWorkspace > .tb-block'},
  {name: 'Code Breaker', page: 'codebreaker.html', ready: 'window.ThinkaCodeBreaker', nav: 'cbLevels', pal: 'cbPalette', prog: 'cbWorkspace', run: 'cbRunBtn', reset: 'cbResetBtn', feedback: 'cbFeedback',
    level: 'ThinkaCodeBreaker.selectLevel(%d)', wrong: '[data-add="decode_bin"]', rows: '#cbWorkspace > .cb-block'},
  {name: 'Farm Bot', page: 'farmbot.html', ready: 'window.ThinkaFarmBot', nav: 'fbLevels', pal: 'fbPalette', prog: 'fbWorkspace', run: 'fbRunBtn', reset: 'fbResetBtn', feedback: 'fbFeedback',
    level: 'ThinkaFarmBot.selectLevel(%d)', wrong: '[data-add="plant"]', rows: '#fbWorkspace > .fb-block'},
  {name: 'Pixel Pet Lab', page: 'pixelpet.html', ready: 'window.ThinkaPixelPet', nav: 'ppLevels', pal: 'ppPalette', prog: 'ppWorkspace', run: 'ppRunBtn', reset: 'ppResetBtn', feedback: 'ppFeedback',
    level: 'ThinkaPixelPet.selectLevel(%d)', wrong: '[data-add="wash"]', rows: '#ppWorkspace > .pp-block'},
  {name: 'Rhythm Runner', page: 'rhythmrunner.html', ready: 'window.ThinkaRhythmRunner', nav: 'rrLevels', pal: 'rrPalette', prog: 'rrWorkspace', run: 'rrRunBtn', reset: 'rrResetBtn', feedback: 'rrFeedback',
    level: 'ThinkaRhythmRunner.selectLevel(%d)', wrong: null, rows: '#rrWorkspace > .rr-block'},
  {name: 'Robo-Soccer', page: 'robosoccer.html', ready: 'window.ThinkaRoboSoccer', nav: 'rsLevels', pal: 'rsPalette', prog: 'rsProgram', run: 'rsRunBtn', reset: 'rsResetBtn', feedback: 'rsFeedback',
    level: 'ThinkaRoboSoccer.selectLevel(%d)', wrong: '[data-add="kick_ahead"]', rows: '#rsProgram > .rs-block'},
  {name: 'Laser Vault', page: 'laservault.html', ready: 'window.ThinkaLaserVault', nav: 'lvLevels', pal: 'lvPalette', prog: 'lvProgram', run: 'lvRunBtn', reset: 'lvResetBtn', feedback: 'lvFeedback',
    level: 'ThinkaLaserVault.selectLevel(%d)', wrong: '[data-add="rotate_m0_l"]', rows: '#lvProgram > .lv-block'},
  {name: 'Bot Factory', page: 'botfactory.html', ready: 'window.ThinkaBotFactory', nav: 'bfLevelDots', pal: 'bfPalette', prog: 'bfProgram', run: 'bfRunBtn', reset: 'bfClearBtn', feedback: 'bfFeedback',
    level: 'ThinkaBotFactory.loadLevel(%d, false)', wrong: '[data-add="bolt"]', rows: '#bfProgram > .bf-step'},
  {name: 'Beat Lab', page: 'beatlab.html', ready: 'window.ThinkaBeatLab', nav: 'blLevels', pal: 'blPalette', prog: 'blProgram', run: 'blPlayBtn', reset: 'blClearBtn', feedback: 'blFeedback',
    level: 'ThinkaBeatLab.selectLevel(%d)', wrong: null, rows: '#blProgram > .bl-block', canvas: true},
  {name: 'Movie 2.0', page: 'movie2.html', ready: 'window.ThinkaMovie2', nav: 'm2MissionDots', pal: 'm2Palette', prog: 'm2Program', run: 'm2PlayBtn', reset: 'm2ClearBtn', feedback: 'm2Feedback',
    level: 'ThinkaMovie2.selectMission(%d, false)', wrong: '[data-add="spin"]', rows: '#m2Program > .m2-step', tiers: ['A', 'B', 'C']},
];

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
      const full = path.join(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, {'Content-Type': MIME[path.extname(full)] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({server, base: 'http://127.0.0.1:' + server.address().port}));
  });
}

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function coach(cdp) {
  return chrome.evaluate(cdp, `(function(){
    var s = ThinkaTutorial.state();
    var strip = document.querySelector('.tt-coach');
    var ptr = document.querySelector('.tt-pointer');
    var pr = ptr && !ptr.hidden ? ptr.getBoundingClientRect() : null;
    return {active: s.active, step: s.step, total: s.total, kind: s.kind, detour: s.detour, say: s.say,
      action: s.action, want: s.want, won: s.won, drop: s.drop || null,
      strip: !!strip && !strip.hidden && strip.getBoundingClientRect().height > 0,
      text: strip ? strip.textContent : '',
      rings: document.querySelectorAll('.tt-target').length,
      ringOn: !!(document.querySelector('.tt-ring') && !document.querySelector('.tt-ring').hidden),
      pointer: pr ? [pr.left, pr.top, pr.right, pr.bottom].map(Math.round) : null};
  })()`);
}

/** Do what the coach asks, once. Returns the coach state it acted on. */
async function followOnce(cdp) {
  const c = await coach(cdp);
  const target = await chrome.evaluate(cdp, `(function(){
    var t = ThinkaTutorial.targetElement();
    if (!t) return null;
    if (t.nodeType === 1) {
      var r = t.getBoundingClientRect();
      return {el: true, tag: t.tagName, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height};
    }
    return {el: false, x: t.left + t.width / 2, y: t.top + t.height / 2, w: t.width, h: t.height};
  })()`);
  assert.ok(target, 'coach has a target at step ' + c.step + ' (' + c.say + ')');
  assert.ok(target.x >= 0 && target.y >= 0 && target.x <= W && target.y <= H, 'coach target is on screen: ' + JSON.stringify(target));
  if (c.action === 'choose' || c.action === 'type') {
    const blocklyInput = await chrome.evaluate(cdp, `(function(){
      var t = ThinkaTutorial.targetElement();
      t.focus(); t.value = ${JSON.stringify(String(c.want))};
      t.dispatchEvent(new Event('input', {bubbles: true}));
      t.dispatchEvent(new Event('change', {bubbles: true}));
      return t.classList.contains('blocklyHtmlInput');
    })()`);
    if (blocklyInput) {
      // "…then press Enter": closes the Blockly field editor like a child would.
      for (const type of ['keyDown', 'keyUp']) {
        await cdp.send('Input.dispatchKeyEvent', {type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13});
      }
    }
  } else if (c.action === 'drag') {
    // A real mouse drag: grab the ringed block near its top-left corner and
    // drop it so its top-left lands on the coach's drop point.
    assert.ok(c.drop && c.drop.x >= 0 && c.drop.y >= 0 && c.drop.x <= W && c.drop.y <= H, 'drag step has an on-screen drop point: ' + JSON.stringify(c.drop));
    const left = target.x - target.w / 2;
    const top = target.y - target.h / 2;
    const gx = left + Math.min(18, target.w / 3);
    const gy = top + Math.min(14, target.h / 2);
    const tx = c.drop.x + (gx - left);
    const ty = c.drop.y + (gy - top);
    const mouse = (type, x, y, buttons) => cdp.send('Input.dispatchMouseEvent', {type, x, y, button: 'left', buttons, clickCount: 1});
    await mouse('mouseMoved', gx, gy, 0);
    await mouse('mousePressed', gx, gy, 1);
    for (let k = 1; k <= 12; k++) {
      await mouse('mouseMoved', gx + (tx - gx) * k / 12, gy + (ty - gy) * k / 12, 1);
      await chrome.sleep(16);
    }
    await mouse('mouseReleased', tx, ty, 0);
    await chrome.sleep(300);
  } else {
    // A real mouse click at the ringed spot (works for DOM buttons and canvas pads).
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await cdp.send('Input.dispatchMouseEvent', {type, x: target.x, y: target.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1});
    }
  }
  await chrome.sleep(260);
  return c;
}

async function layoutCheck(cdp, game, where) {
  const m = await chrome.evaluate(cdp, `(function(cfg){
    var de = document.documentElement;
    var run = document.getElementById(cfg.run).getBoundingClientRect();
    var chips = Array.prototype.filter.call(document.querySelectorAll('#' + cfg.pal + ' > button'), function(b){ return !b.hidden && b.offsetWidth > 0; });
    var shortChips = chips.filter(function(b){ return b.getBoundingClientRect().height < 38; }).map(function(b){ return b.textContent.trim() + ':' + Math.round(b.getBoundingClientRect().height); });
    var cut = chips.filter(function(b){ return b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 2; }).map(function(b){ return b.textContent.trim(); });
    var rows = Array.prototype.filter.call(document.querySelectorAll(cfg.rows), function(r){ return r.offsetWidth > 0; });
    var shortRows = rows.filter(function(r){ return r.getBoundingClientRect().height < 38; }).map(function(r){ return r.textContent.trim().slice(0, 30) + ':' + Math.round(r.getBoundingClientRect().height); });
    var spill = rows.filter(function(r){
      var rr = r.getBoundingClientRect();
      return Array.prototype.some.call(r.children, function(ch){
        var cr = ch.getBoundingClientRect();
        return cr.width > 0 && (cr.bottom > rr.bottom + 2 || cr.right > rr.right + 2);
      });
    }).map(function(r){ return r.textContent.trim().slice(0, 30); });
    var prog = document.getElementById(cfg.prog).getBoundingClientRect();
    var strip = document.querySelector('.tt-coach');
    var sr = strip && !strip.hidden ? strip.getBoundingClientRect() : null;
    var labels = document.querySelectorAll('.tt-step-label').length;
    return {sh: de.scrollHeight, sw: de.scrollWidth, ch: de.clientHeight, cw: de.clientWidth,
      run: [run.left, run.top, run.right, run.bottom].map(Math.round), runH: Math.round(run.height),
      chips: chips.length, shortChips: shortChips, cut: cut, shortRows: shortRows, rows: rows.length, spill: spill,
      progH: Math.round(prog.height), strip: sr ? [sr.left, sr.top, sr.right, sr.bottom].map(Math.round) : null,
      labels: labels, runClass: document.getElementById(cfg.run).className};
  })(${JSON.stringify(game)})`);
  const tag = game.name + ' ' + where;
  assert.ok(m.sh <= m.ch + 1 && m.sw <= m.cw + 1, tag + ': page scrolls ' + m.sw + 'x' + m.sh);
  assert.ok(m.run[0] >= 0 && m.run[1] >= 0 && m.run[2] <= W && m.run[3] <= H, tag + ': Run button off screen ' + m.run);
  assert.ok(m.runH >= 40, tag + ': Run button is big (' + m.runH + 'px)');
  assert.ok(/\btt-run\b/.test(m.runClass), tag + ': Run button uses the big green style');
  assert.ok(m.chips > 0, tag + ': palette shows blocks');
  assert.deepStrictEqual(m.shortChips, [], tag + ': palette blocks under 38px');
  assert.deepStrictEqual(m.cut, [], tag + ': palette block text cut off');
  assert.deepStrictEqual(m.shortRows, [], tag + ': program rows under 38px');
  assert.deepStrictEqual(m.spill, [], tag + ': program row content spills out of its row');
  assert.ok(m.progH >= 60, tag + ': program area too small (' + m.progH + 'px)');
  assert.ok(m.labels >= 2, tag + ': 1-2-3 step labels shown');
  if (m.strip) assert.ok(m.strip[3] <= H && m.strip[2] <= W, tag + ': coach strip on screen');
  return m;
}

async function levelCount(cdp, game) {
  return chrome.evaluate(cdp, `document.querySelectorAll('#${game.nav} button:not(.free)').length`);
}

async function testGame(cdp, base, game, tier) {
  const label = game.name + (tier ? ' tier ' + tier : '');
  await chrome.go(cdp, base + '/' + game.page + (tier ? '?tier=' + tier : ''));
  await chrome.waitFor(cdp, '!!(' + game.ready + ') && !!window.ThinkaTutorial && !!document.querySelector("canvas")', 15000);
  await chrome.sleep(500);
  const urls = await chrome.evaluate(cdp, "performance.getEntriesByType('resource').map(function(e){return e.name;})");
  assert.ok(urls.some((u) => /common\/thinka-tutorial\.js/.test(u)) && urls.some((u) => /common\/thinka-tutorial\.css/.test(u)), label + ' loads the tutorial files');
  assert.deepStrictEqual(urls.filter((u) => !u.startsWith(base) && !/^(data|blob):/.test(u)), [], label + ' loads only local files');

  // Level 1 opens with the coach on Step 1.
  let c = await coach(cdp);
  assert.ok(c.active && c.strip, label + ' L1 shows the coach: ' + JSON.stringify(c));
  assert.strictEqual(c.step, 1, label + ' coach starts on Step 1');
  assert.ok(/Step 1 of \d/.test(c.text), label + ' coach shows step progress: ' + c.text);
  assert.ok(c.rings === 1 || c.ringOn, label + ' coach rings exactly one target');
  assert.ok(c.pointer && c.pointer[0] >= 0 && c.pointer[1] >= 0 && c.pointer[2] <= W && c.pointer[3] <= H, label + ' pointer badge on screen: ' + c.pointer);
  await layoutCheck(cdp, game, 'L1 start');
  await shot(cdp, 'tutorial-' + game.page.replace('.html', '') + (tier || '') + '-1-start.png');

  // A wrong block sends the coach on a plum detour; taking it away comes back.
  if (game.wrong && !tier) {
    await chrome.evaluate(cdp, `document.querySelector('#${game.pal} ${game.wrong}').click()`);
    await chrome.sleep(200);
    c = await coach(cdp);
    assert.ok(c.detour, label + ' wrong first block starts a detour: ' + JSON.stringify(c));
    assert.ok(/×/.test(c.say), label + ' detour says to tap ×: ' + c.say);
    await shot(cdp, 'tutorial-' + game.page.replace('.html', '') + '-detour.png');
    await followOnce(cdp);
    c = await coach(cdp);
    assert.ok(!c.detour && c.step === 1, label + ' coach is back on Step 1 after tapping ×: ' + JSON.stringify(c));
  }

  // Follow the coach until Level 1 is won.
  const seen = [];
  for (let i = 0; i < 16; i++) {
    c = await coach(cdp);
    if (c.kind === 'win') break;
    seen.push(c.step + ':' + c.kind + (c.detour ? '!' : ''));
    if (i === 1) await shot(cdp, 'tutorial-' + game.page.replace('.html', '') + (tier || '') + '-2-step.png');
    await followOnce(cdp);
  }
  c = await coach(cdp);
  assert.strictEqual(c.kind, 'win', label + ' following the coach wins Level 1 (steps ' + seen.join(' ') + ', now ' + JSON.stringify(c) + ')');
  assert.ok(!seen.some((s) => s.endsWith('!')), label + ' following the coach never needs a detour: ' + seen.join(' '));
  assert.ok(/You did it/.test(c.say), label + ' coach cheers: ' + c.say);
  const fb = await chrome.evaluate(cdp, `document.getElementById('${game.feedback}').className`);
  assert.ok(/pass/.test(fb), label + ' game feedback shows a pass: ' + fb);
  await layoutCheck(cdp, game, 'L1 won');
  await shot(cdp, 'tutorial-' + game.page.replace('.html', '') + (tier || '') + '-3-won.png');

  // Reset/Clear: coach goes back to Step 1.
  await chrome.evaluate(cdp, `document.getElementById('${game.reset}').click()`);
  await chrome.sleep(250);
  c = await coach(cdp);
  assert.ok(c.active && c.step === 1 && c.kind === 'step', label + ' Reset sends the coach back to Step 1: ' + JSON.stringify(c));

  // Level 2+: coach out of the way.
  await chrome.evaluate(cdp, game.level.replace('%d', '1'));
  await chrome.sleep(250);
  c = await coach(cdp);
  assert.ok(!c.active && !c.strip && c.rings === 0 && !c.ringOn && !c.pointer, label + ' Level 2 hides the coach: ' + JSON.stringify(c));

  // Every level fits 1366x768, also with a program full of blocks.
  const n = await levelCount(cdp, game);
  const count = tier ? Math.min(n, 8) : n;
  for (let i = 0; i < count; i++) {
    await chrome.evaluate(cdp, game.level.replace('%d', String(i)));
    await chrome.sleep(60);
    await layoutCheck(cdp, game, (tier ? 'mission ' : 'L') + (i + 1));
    await chrome.evaluate(cdp, `(function(){
      var chips = Array.prototype.filter.call(document.querySelectorAll('#${game.pal} > button'), function(b){ return !b.hidden; });
      for (var k = 0; k < 9; k++) chips[k % chips.length].click();
      return 1;
    })()`);
    await chrome.sleep(60);
    await layoutCheck(cdp, game, (tier ? 'mission ' : 'L') + (i + 1) + ' full program');
    if (i === count - 1) await shot(cdp, 'tutorial-' + game.page.replace('.html', '') + (tier || '') + '-4-last-full.png');
  }
  const errs = await chrome.evaluate(cdp, 'window.__errs || []');
  assert.deepStrictEqual(errs, [], label + ' page errors: ' + errs.join(' | '));
  ok(label + ': coach walks Level 1 (' + seen.length + ' taps) to a win, detours + resets re-sync, hidden on Level 2, ' + count + ' levels fit 1366x768');
}

/* ---------- Pass B: the five Blockly-side games ---------- */

// passed: JS true once the game itself counts Level 1 as done.
// levelUrl: page for level N (null = in-page levels via levelClick).
const BLOCKLY_GAMES = [
  {name: 'Maze Worlds', page: 'maze.html', blockly: true, run: 'mwRunBtn',
    ready: 'window.ThinkaMazePhaser && ThinkaMazePhaser.current && ThinkaMazePhaser.current.getState().ready',
    passed: 'ThinkaMazePhaser.current.getState().won === true',
    levelUrl: 'maze.html?level=%d', levels: 10, hide: {click: '[data-mw-level="2"]'}},
  {name: 'Sky Drone Rescue', page: 'bird.html', blockly: true, run: 'drRunBtn',
    ready: 'window.ThinkaDronePhaser && ThinkaDronePhaser.current && ThinkaDronePhaser.current.getState().ready',
    passed: 'ThinkaDronePhaser.current.getState().drone.won === true',
    levelUrl: 'bird.html?level=%d', levels: 10},
  {name: 'Art Bot Studio', page: 'turtle.html', blockly: true, run: 'abRunBtn',
    ready: 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready',
    passed: "/Mission done/.test(document.getElementById('abPrompt').textContent)",
    levelUrl: 'turtle.html?level=%d', levels: 10},
  {name: 'Bot Arena Tutor', page: 'pond-tutor.html', blockly: true, run: 'baStartBtn',
    ready: 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready',
    passed: 'ThinkaBotArenaPhaser.current.getState().practiceWon === true',
    levelUrl: 'pond-tutor.html?level=%d', levels: 10},
  {name: 'Puzzle Warm-Up', page: 'puzzle.html', blockly: false, run: null,
    ready: 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready',
    passed: "!!ThinkaPuzzlePhaser.current.getState().completedMap['sa-animals']",
    reset: 'ThinkaPuzzlePhaser.current.selectRound(0)',
    levelClick: '[data-puz-round="%d"]', levels: 5, hide: {click: '[data-puz-round="1"]'}},
];

/** Zero page scroll, big green Run, Blockly scale, and no cut-off labels. */
async function blocklyLayoutCheck(cdp, game, where) {
  const m = await chrome.evaluate(cdp, `(function(cfg){
    var de = document.documentElement;
    function box(el) { var r = el.getBoundingClientRect(); return r; }
    function inside(a, b, pad) {
      return a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
    }
    var out = {sh: de.scrollHeight, sw: de.scrollWidth, ch: de.clientHeight, cw: de.clientWidth,
      bodySh: document.body.scrollHeight, bodySw: document.body.scrollWidth};
    if (cfg.run) {
      var run = document.getElementById(cfg.run);
      var rr = run ? box(run) : null;
      out.run = rr ? [rr.left, rr.top, rr.right, rr.bottom].map(Math.round) : null;
      out.runH = rr ? Math.round(rr.height) : 0;
      out.runBg = run ? getComputedStyle(run).backgroundColor : '';
      out.runClass = run ? run.className : '';
    }
    var hasWs = !!document.querySelector('.blocklySvg .blocklyMainBackground');
    out.hasWs = hasWs;
    out.scale = window.ThinkaBlocklyBridge && ThinkaBlocklyBridge.scale ? ThinkaBlocklyBridge.scale() : 0;
    // Every block label (workspace and open flyout) inside its block, and
    // every editable field's text inside the field's own box.
    var cut = [];
    var labels = 0;
    document.querySelectorAll('.blocklyText').forEach(function(t) {
      var tr = box(t);
      if (tr.width < 1 || tr.height < 1) return;
      // The nearest block group that draws its own shape (shadow blocks
      // plugged into an input have their own shape, outside the parent's).
      var path = null;
      for (var g = t.parentNode; g && !path && g.tagName && g.tagName.toLowerCase() === 'g'; g = g.parentNode) {
        for (var i = 0; i < g.children.length; i++) {
          if (g.children[i].classList.contains('blocklyPath')) { path = g.children[i]; break; }
        }
      }
      if (!path || !t.closest('.blocklyBlockCanvas, .blocklyFlyout')) return;
      labels++;
      var label = (t.textContent || '').trim();
      if (!inside(tr, box(path), 1.5)) cut.push(label + ' (outside its block)');
      var field = t.parentNode;
      if (field && field.classList && field.classList.contains('blocklyEditableText')) {
        var fr = field.querySelector('rect');
        var frr = fr ? box(fr) : null;
        if (frr && (tr.left < frr.left - 1.5 || tr.right > frr.right + 1.5)) cut.push(label + ' (outside its field)');
      }
    });
    // Blocks in the open flyout fit inside the flyout card.
    document.querySelectorAll('svg.blocklyFlyout').forEach(function(fly) {
      var fr = box(fly);
      if (fr.width < 8 || getComputedStyle(fly).display === 'none') return;
      fly.querySelectorAll('.blocklyDraggable > .blocklyPath').forEach(function(p) {
        var pr = box(p);
        if (pr.width > 2 && pr.right > fr.right + 1) cut.push('flyout block wider than the flyout');
      });
    });
    // Toolbox category buttons: label inside the chip, chip easy to tap.
    var shortCats = [];
    document.querySelectorAll('.blocklyTreeRow').forEach(function(row) {
      var rr = box(row);
      if (rr.width < 2) return;
      var lab = row.querySelector('.blocklyTreeLabel');
      if (lab && !inside(box(lab), rr, 1)) cut.push((lab.textContent || '').trim() + ' (category label)');
      if (rr.height < 38) shortCats.push((row.textContent || '').trim() + ':' + Math.round(rr.height));
    });
    out.cut = cut;
    out.labels = labels;
    out.shortCats = shortCats;
    var strip = document.querySelector('.tt-coach');
    var sr = strip && !strip.hidden ? box(strip) : null;
    out.strip = sr ? [sr.left, sr.top, sr.right, sr.bottom].map(Math.round) : null;
    var dialogs = [];
    ['dialog', 'dialogShadow'].forEach(function(id) {
      var d = document.getElementById(id);
      if (!d) return;
      var cs = getComputedStyle(d);
      var r = box(d);
      if (cs.display !== 'none' && cs.visibility === 'visible' && r.width > 0 && r.height > 0) dialogs.push(id);
    });
    out.dialogs = dialogs;
    return out;
  })(${JSON.stringify(game)})`);
  const tag = game.name + ' ' + where;
  assert.ok(m.sh <= m.ch + 1 && m.sw <= m.cw + 1 && m.bodySh <= m.ch + 1 && m.bodySw <= m.cw + 1,
      tag + ': page scrolls ' + m.sw + 'x' + m.sh + ' (body ' + m.bodySw + 'x' + m.bodySh + ')');
  if (game.run) {
    assert.ok(m.run && m.run[0] >= 0 && m.run[1] >= 0 && m.run[2] <= W && m.run[3] <= H, tag + ': Run button off screen ' + m.run);
    assert.ok(m.runH >= 46, tag + ': Run button is big (' + m.runH + 'px)');
    assert.ok(/\btt-run\b/.test(m.runClass), tag + ': Run button uses the big green style');
    assert.strictEqual(m.runBg, 'rgb(31, 164, 99)', tag + ': Run button is green');
  }
  if (game.blockly && m.hasWs) {
    assert.ok(m.scale >= 1.15, tag + ': Blockly blocks are bigger (scale ' + m.scale + ')');
    assert.ok(m.labels > 0, tag + ': block labels found to check');
    assert.deepStrictEqual(m.cut, [], tag + ': block labels cut off');
    assert.deepStrictEqual(m.shortCats, [], tag + ': toolbox category buttons under 38px');
  }
  if (m.strip) assert.ok(m.strip[0] >= 0 && m.strip[1] >= 0 && m.strip[2] <= W && m.strip[3] <= H, tag + ': coach strip on screen ' + m.strip);
  return m;
}

async function gotoBlocklyGame(cdp, base, game, page) {
  await chrome.go(cdp, base + '/' + page);
  await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!(' + game.ready + ')', 20000);
  if (game.blockly) {
    await chrome.waitFor(cdp, '!!document.querySelector(".blocklySvg .blocklyMainBackground, #editor .ace_content")', 10000);
  }
  await chrome.sleep(700);
}

async function testBlocklyGame(cdp, base, game) {
  const label = game.name;
  const slug = game.page.replace('.html', '');
  await gotoBlocklyGame(cdp, base, game, game.page);
  const urls = await chrome.evaluate(cdp, "performance.getEntriesByType('resource').map(function(e){return e.name;})");
  assert.ok(urls.some((u) => /common\/thinka-tutorial\.js/.test(u)) && urls.some((u) => /common\/thinka-tutorial\.css/.test(u)), label + ' loads the tutorial files');
  assert.deepStrictEqual(urls.filter((u) => !u.startsWith(base) && !/^(data|blob):/.test(u)), [], label + ' loads only local files');

  // Level 1 opens with the coach on Step 1; classic help pop-ups stay away.
  await chrome.sleep(1800);
  let c = await coach(cdp);
  assert.ok(c.active && c.strip, label + ' L1 shows the coach: ' + JSON.stringify(c));
  assert.strictEqual(c.step, 1, label + ' coach starts on Step 1');
  assert.ok(/Step 1 of \d/.test(c.text), label + ' coach shows step progress: ' + c.text);
  assert.ok(c.rings === 1 || c.ringOn, label + ' coach rings exactly one target');
  assert.ok(c.pointer && c.pointer[0] >= 0 && c.pointer[1] >= 0 && c.pointer[2] <= W && c.pointer[3] <= H, label + ' pointer badge on screen: ' + c.pointer);
  let m = await blocklyLayoutCheck(cdp, game, 'L1 start');
  assert.deepStrictEqual(m.dialogs, [], label + ' no Blockly help pop-up covers the Level 1 coach');
  const startCode = game.blockly ? await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.getCode()') : null;
  await shot(cdp, 'tutorial-' + slug + '-1-start.png');

  // Follow the coach until Level 1 is won.
  const seen = [];
  for (let i = 0; i < 16; i++) {
    c = await coach(cdp);
    if (c.kind === 'win') break;
    seen.push(c.step + ':' + c.action + (c.detour ? '!' : ''));
    if (i === 1) await shot(cdp, 'tutorial-' + slug + '-2-step.png');
    await followOnce(cdp);
    if (c.kind === 'run') await chrome.sleep(2600);   // let the bot / drone / ring finish
    else await chrome.sleep(250);
  }
  c = await coach(cdp);
  assert.strictEqual(c.kind, 'win', label + ' following the coach wins Level 1 (steps ' + seen.join(' ') + ', now ' + JSON.stringify(c) + ')');
  assert.ok(!seen.some((s) => s.endsWith('!')), label + ' following the coach never needs a detour: ' + seen.join(' '));
  if (game.blockly) assert.ok(seen.some((s) => /:drag$|:type$/.test(s)), label + ' the coach had the child build or edit blocks: ' + seen.join(' '));
  if (game.run) assert.ok(seen.some((s) => /:run$/.test(s)), label + ' the coach ends on the Run button: ' + seen.join(' '));
  assert.ok(/You did it/.test(c.say), label + ' coach cheers: ' + c.say);
  assert.ok(await chrome.evaluate(cdp, '!!(' + game.passed + ')'), label + ' the game itself counts Level 1 as passed');
  m = await blocklyLayoutCheck(cdp, game, 'L1 won');
  await shot(cdp, 'tutorial-' + slug + '-3-won.png');

  // Taking the blocks back to the start (or replaying the round): Step 1 again.
  if (game.blockly) await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.setCode(' + JSON.stringify(startCode) + ')');
  else await chrome.evaluate(cdp, game.reset);
  await chrome.sleep(600);
  c = await coach(cdp);
  assert.ok(c.active && c.step === 1 && c.kind === 'step', label + ' starting over sends the coach back to Step 1: ' + JSON.stringify(c));

  // Level 2: the coach is out of the way.
  if (game.hide && game.hide.click) {
    await chrome.evaluate(cdp, 'document.querySelector(' + JSON.stringify(game.hide.click) + ').click()');
    await chrome.sleep(500);
  } else {
    await gotoBlocklyGame(cdp, base, game, game.levelUrl.replace('%d', '2'));
  }
  c = await coach(cdp);
  assert.ok(!c.active && !c.strip && c.rings === 0 && !c.ringOn && !c.pointer, label + ' Level 2 hides the coach: ' + JSON.stringify(c));
  assert.ok(!(await chrome.evaluate(cdp, "document.body.classList.contains('tt-coach-on')")), label + ' Level 2 leaves Blockly help alone');

  // Every level fits 1366x768 with big blocks and no cut-off labels.
  for (let lv = 1; lv <= game.levels; lv++) {
    if (game.levelUrl) {
      await gotoBlocklyGame(cdp, base, game, game.levelUrl.replace('%d', String(lv)));
    } else {
      await chrome.evaluate(cdp, 'document.querySelector(' + JSON.stringify(game.levelClick.replace('%d', String(lv - 1))) + ').click()');
      await chrome.sleep(400);
    }
    await blocklyLayoutCheck(cdp, game, 'L' + lv);
    c = await coach(cdp);
    assert.strictEqual(!!c.active, lv === 1, label + ' L' + lv + ': coach shows only on Level 1');
    // Open each toolbox category once so its flyout blocks are checked too.
    const cats = game.blockly ? await chrome.evaluate(cdp, "document.querySelectorAll('.blocklyTreeRow').length") : 0;
    for (let k = 0; k < cats; k++) {
      await chrome.evaluate(cdp, `(function(){ var r = document.querySelectorAll('.blocklyTreeRow')[${k}]; if (r) r.dispatchEvent(new MouseEvent('click', {bubbles: true})); return 1; })()`);
      await chrome.sleep(250);
      await blocklyLayoutCheck(cdp, game, 'L' + lv + ' category ' + (k + 1));
    }
    if (lv === game.levels) await shot(cdp, 'tutorial-' + slug + '-4-last.png');
  }
  const errs = await chrome.evaluate(cdp, 'window.__errs || []');
  assert.deepStrictEqual(errs, [], label + ' page errors: ' + errs.join(' | '));
  ok(label + ': coach walks Level 1 (' + seen.length + ' steps: ' + seen.join(' ') + ') to a pass, resets to Step 1, hidden on Level 2, ' + game.levels + ' levels fit 1366x768' +
      (game.blockly ? ' with scale ≥ 1.15 and no cut-off labels' : ''));
}

async function main() {
  console.log('Level 1 Tutorial Coach + 1-2-3 code panel (10 Wave 3 & 4 games):');
  const only = process.argv[2] ? new RegExp(process.argv[2], 'i') : null;
  const {server, base} = await startStaticServer();
  const proc = await chrome.launchChrome(W, H);
  const cdp = proc.cdp;
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await chrome.setViewport(cdp, W, H);
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source:
      'window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e)+" @ "+(e.filename||"")+":"+(e.lineno||""));});' +
      'try{localStorage.clear();}catch(e){}'});
    for (const game of GAMES) {
      if (only && !only.test(game.name) && !only.test(game.page)) continue;
      for (const tier of (game.tiers || [null])) await testGame(cdp, base, game, tier);
    }
    console.log('Level 1 Tutorial Coach + bigger blocks (5 Blockly games):');
    for (const game of BLOCKLY_GAMES) {
      if (only && !only.test(game.name) && !only.test(game.page)) continue;
      await testBlocklyGame(cdp, base, game);
    }
    console.log('PASS: tutorial coach (' + passed + ' checks)');
  } finally {
    if (proc.close) proc.close();
    else if (proc.kill) proc.kill();
    server.close();
  }
}

main().catch((err) => {
  console.error('FAIL:', err && err.stack ? err.stack : err);
  process.exit(1);
});
