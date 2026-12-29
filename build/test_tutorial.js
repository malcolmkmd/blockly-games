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
 * Pass 2 (guided flow, Rodocodo-style) adds, across Wave 3-4 and Classic:
 *   - auto-proceed: a win shows the card (stars, cheer, 2.8 s countdown bar,
 *     one "Next level" button; "What's next →" on the final card, Cycle 4) and opens the next level by itself (Traffic Boss,
 *     Maze Worlds, Sky Drone, Puzzle), keeping ?lang=; Replay / Reset / a level
 *     pill cancel it; ?autoadvance=0 shows the card with no timer; the final
 *     level celebrates without a countdown;
 *   - "New block!" / "New rule!" cards on later levels (Farm Bot, Code
 *     Breaker, Maze Worlds, Sky Drone, Art Bot, Bot Arena Tutor, Puzzle):
 *     44-68px, tiny picture, spotlight on the new block, "Show me", put away by
 *     adding a block or pressing Run, no jargon, zero page scroll;
 *   - live run: the running block gets .is-running-step (Blockly blocks glow
 *     sun/orange) and runState() says which; a miss shows a jacaranda nudge
 *     ("why" + "Try this:"), never red, with the child's blocks kept.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_tutorial.js [name filter]
 *   (filter "guided", "guided-auto", "guided-mech" or "guided-run" runs only Pass 2)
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
  // Cycle 12: Laser Vault has no Run button; each block works at once (live).
  {name: 'Laser Vault', page: 'laservault.html', ready: 'window.ThinkaLaserVault', nav: 'lvLevels', pal: 'lvPalette', prog: 'lvProgram', run: null, live: true, reset: 'lvResetBtn', feedback: 'lvFeedback',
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
    var runEl = cfg.run ? document.getElementById(cfg.run) : null;
    var run = runEl ? runEl.getBoundingClientRect() : {left: 0, top: 0, right: 0, bottom: 0, height: 99};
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
      labels: labels, runClass: runEl ? runEl.className : 'tt-run', runEl: !!runEl};
  })(${JSON.stringify(game)})`);
  const tag = game.name + ' ' + where;
  assert.ok(m.sh <= m.ch + 1 && m.sw <= m.cw + 1, tag + ': page scrolls ' + m.sw + 'x' + m.sh);
  if (game.run) {
    assert.ok(m.runEl, tag + ': has its Run button');
  } else {
    assert.ok(!m.runEl, tag + ': live game has no Run button');
  }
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
    // Live games win by themselves a beat after the last block: wait, no Run.
    if (game.live && !(await chrome.evaluate(cdp, '!!ThinkaTutorial.targetElement()'))) {
      await chrome.sleep(500);
      continue;
    }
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

/* ---------- Pass 2: Rodocodo guided flow (auto-proceed, New block!, live run) ---------- */

const JARGON = /\b(iterations?|syntax|booleans?|parameters?|algorithms?|variables?|execute[sd]?|executing|compiles?|compiled|compiling)\b/i;

function isRed(rgb) {
  const m = String(rgb || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
  if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return false;
  const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
  return r > 180 && g < 90 && b < 90;
}

/** Win card + countdown state, plus page scroll. */
async function winCard(cdp) {
  return chrome.evaluate(cdp, `(function(){
    var a = ThinkaTutorial.autoAdvanceState();
    var c = document.querySelector('.tt-win');
    var r = c && !c.hidden ? c.getBoundingClientRect() : null;
    var bar = c ? c.querySelector('.tt-win-bar') : null;
    var fill = c ? c.querySelector('.tt-win-fill') : null;
    var next = c ? c.querySelector('[data-tt-action="next"]') : null;
    var replay = c ? c.querySelector('[data-tt-action="replay"]') : null;
    var de = document.documentElement;
    a.card = r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null;
    a.bar = !!(bar && !bar.hidden && bar.getBoundingClientRect().width > 0);
    a.fill = fill ? parseFloat(fill.style.width) || 0 : 0;
    a.nextShown = !!(next && !next.hidden && next.getBoundingClientRect().width > 0);
    a.replayShown = !!(replay && !replay.hidden && replay.getBoundingClientRect().width > 0);
    a.stars = c ? c.querySelectorAll('.tt-win-star').length : 0;
    a.starsOn = c ? c.querySelectorAll('.tt-win-star.is-on').length : 0;
    a.text = c ? c.textContent : '';
    a.sh = de.scrollHeight; a.ch = de.clientHeight; a.sw = de.scrollWidth; a.cw = de.clientWidth;
    a.level = ThinkaTutorial.current ? ThinkaTutorial.current.levelNum() : null;
    return a;
  })()`);
}

function assertCountdownCard(c, tag) {
  assert.ok(c.open && c.card, tag + ': win card shows ' + JSON.stringify(c));
  assert.ok(c.active && c.bar && c.remainingMs > 0 && c.remainingMs <= 2800, tag + ': countdown bar is running ' + JSON.stringify(c));
  // Single-primary rule (Cycle 2): "Next level →" is the one button; Replay
  // only shows on the final card. Level pills / Reset still replay a level.
  assert.ok(c.nextShown && !c.replayShown, tag + ': card has one button, "Next level" (no competing Replay) ' + JSON.stringify(c));
  assert.ok(c.stars === 3 && c.starsOn >= 1, tag + ': card shows earned stars (' + c.starsOn + ' of ' + c.stars + ')');
  assert.ok(c.card[0] >= 0 && c.card[1] >= 0 && c.card[2] <= W && c.card[3] <= H, tag + ': card on screen ' + c.card);
  assert.ok(c.sh <= c.ch + 1 && c.sw <= c.cw + 1, tag + ': page does not scroll with the card (' + c.sw + 'x' + c.sh + ')');
  assert.ok(!JARGON.test(c.text), tag + ': card has no jargon: ' + c.text);
}

/** "New block!" card: visible, 44-68px, spotlight, no jargon, zero scroll. */
async function mechCard(cdp) {
  return chrome.evaluate(cdp, `(function(){
    var m = ThinkaTutorial.mechanicState();
    var card = document.querySelector('.tt-mech');
    var r = card && !card.hidden ? card.getBoundingClientRect() : null;
    var spots = Array.prototype.slice.call(document.querySelectorAll('.tt-spotlight'));
    var de = document.documentElement;
    var show = card ? card.querySelector('[data-tt-action="show-me"]') : null;
    var ico = card ? card.querySelectorAll('svg.tt-ico').length : 0;
    var badge = card ? card.querySelector('.tt-mech-badge') : null;
    return {m: m, rect: r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null, h: r ? Math.round(r.height) : 0,
      onStage: !!(card && card.closest('.tt-stagebar')), text: card ? card.textContent : '', icons: ico, badgeBg: badge ? getComputedStyle(badge).backgroundColor : '',
      spots: spots.length, svgSpot: spots.some(function(e) { return e.namespaceURI === 'http://www.w3.org/2000/svg'; }),
      spotOnScreen: spots.some(function(e) { var q = e.getBoundingClientRect(); return q.width > 0 && q.top >= 0 && q.bottom <= innerHeight + 1 && q.left >= 0 && q.right <= innerWidth + 1; }),
      showMe: !!(show && !show.hidden && show.getBoundingClientRect().width > 0),
      cut: card ? card.scrollWidth > card.clientWidth + 1 || card.scrollHeight > card.clientHeight + 1 : false,
      sh: de.scrollHeight, ch: innerHeight, sw: de.scrollWidth, cw: innerWidth};
  })()`);
}

function assertMechCard(c, tag, wantSpot) {
  assert.ok(c.m.visible && c.rect, tag + ': "New block!" card shows ' + JSON.stringify(c.m));
  assert.ok(/^New (block|blocks|rule)!$/.test(c.m.badge), tag + ': pill badge says New block!/New rule!: ' + c.m.badge);
  // Cycle 11: on the game screen (not the left panel) a card may wrap to a second diagram line.
  const maxH = c.onStage ? 100 : 68;
  assert.ok(c.h >= 44 && c.h <= maxH, tag + ': card is 44-' + maxH + 'px tall (' + c.h + ')');
  assert.ok(c.icons >= 1, tag + ': card has a tiny picture');
  assert.ok(!c.cut, tag + ': card text is not cut off');
  assert.ok(!JARGON.test(c.text), tag + ': card has no jargon: ' + c.text);
  assert.ok(c.sh <= c.ch && c.sw <= c.cw, tag + ': zero page scroll with the card (' + c.sw + 'x' + c.sh + ')');
  assert.ok(c.rect[0] >= 0 && c.rect[1] >= 0 && c.rect[2] <= W && c.rect[3] <= H, tag + ': card fully on screen ' + c.rect);
  if (wantSpot) {
    assert.ok(c.spots >= 1 && c.spotOnScreen, tag + ': orange spotlight on the new block (on screen) ' + c.spots);
    assert.ok(c.showMe, tag + ': card has a "Show me" button');
  }
}

async function tapShowMe(cdp, tag) {
  await chrome.evaluate(cdp, `document.querySelector('.tt-mech [data-tt-action="show-me"]').click()`);
  await chrome.sleep(350);
  const s = await chrome.evaluate(cdp, `(function(){
    var h = document.querySelector('.tt-hint-hand');
    var r = h && !h.hidden ? h.getBoundingClientRect() : null;
    return {hint: ThinkaTutorial.mechanicState().showingHint, hand: r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null,
      hintSpot: document.querySelectorAll('.tt-spotlight--hint').length};
  })()`);
  assert.ok(s.hint && s.hand && s.hintSpot >= 1, tag + ': "Show me" points a hand at the new block ' + JSON.stringify(s));
  assert.ok(s.hand[0] >= 0 && s.hand[1] >= 0 && s.hand[2] <= W && s.hand[3] <= H, tag + ': "Show me" hand on screen ' + s.hand);
}

/** The failure nudge: jacaranda, never red, with "why" and "try this". */
async function nudgeState(cdp) {
  return chrome.evaluate(cdp, `(function(){
    var n = document.querySelector('.tt-nudge');
    var shown = !!(n && !n.hidden && n.getBoundingClientRect().height > 0);
    var colours = [];
    if (shown) {
      [n].concat(Array.prototype.slice.call(n.querySelectorAll('*'))).forEach(function(e) {
        var cs = getComputedStyle(e);
        colours.push(cs.color, cs.backgroundColor, cs.borderTopColor, cs.borderLeftColor);
      });
    }
    document.querySelectorAll('.is-failed-step, .is-failed-step > .blocklyPath').forEach(function(e) {
      var cs = getComputedStyle(e);
      colours.push(cs.outlineColor, cs.stroke, cs.borderTopColor);
    });
    var r = shown ? n.getBoundingClientRect() : null;
    var de = document.documentElement;
    return {shown: shown, text: shown ? n.textContent : '', border: shown ? getComputedStyle(n).borderTopColor : '',
      bg: shown ? getComputedStyle(n).backgroundColor : '', colours: colours, run: ThinkaTutorial.runState(),
      failed: document.querySelectorAll('.is-failed-step').length,
      rect: r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null, sh: de.scrollHeight, ch: innerHeight};
  })()`);
}

function assertNudge(n, tag, wantWords) {
  assert.ok(n.shown && n.run.nudge, tag + ': failure nudge shows ' + JSON.stringify(n.run));
  assert.strictEqual(n.border, 'rgb(139, 108, 246)', tag + ': nudge is jacaranda #8B6CF6');
  assert.deepStrictEqual(n.colours.filter(isRed), [], tag + ': nudge never uses red');
  assert.ok(/Try this:/.test(n.text) && n.run.nudge.tip, tag + ': nudge says what to try next: ' + n.text);
  if (wantWords) assert.ok(wantWords.test(n.text), tag + ': nudge says why it missed: ' + n.text);
  assert.ok(!JARGON.test(n.text), tag + ': nudge has no jargon: ' + n.text);
  assert.ok(n.sh <= n.ch, tag + ': zero page scroll with the nudge (' + n.sh + ')');
  assert.ok(n.rect[2] <= W && n.rect[3] <= H, tag + ': nudge on screen ' + n.rect);
}

/** Sample the live run: the running block is highlighted and runState() says which. */
async function sampleRun(cdp, inside, ms) {
  let best = null;
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const s = await chrome.evaluate(cdp, `(function(){
      var r = ThinkaTutorial.runState();
      var els = Array.prototype.slice.call(document.querySelectorAll(${JSON.stringify(inside)} + ' .is-running-step'));
      var e = els[0];
      var path = e && e.querySelector(':scope > .blocklyPath');
      return {step: r.runningStep, n: els.length, svg: !!(e && e.namespaceURI === 'http://www.w3.org/2000/svg'),
        stroke: path ? getComputedStyle(path).stroke : (e ? getComputedStyle(e).outlineColor : '')};
    })()`);
    if (s.n > 0 && s.step >= 0) { best = s; break; }
    await chrome.sleep(60);
  }
  return best;
}

async function gotoGuided(cdp, base, page, ready) {
  await chrome.go(cdp, base + '/' + page);
  await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!(' + ready + ')', 20000);
  await chrome.sleep(900);
}

const MAZE_READY = 'window.ThinkaMazePhaser && ThinkaMazePhaser.current && ThinkaMazePhaser.current.getState().ready && !!document.querySelector(".blocklySvg .blocklyMainBackground")';
const DRONE_READY = 'window.ThinkaDronePhaser && ThinkaDronePhaser.current && ThinkaDronePhaser.current.getState().ready';
const TB_READY = 'window.ThinkaTrafficBoss && !!document.querySelector("canvas")';
const MAZE_L1_WIN = '<xml><block type="maze_moveForward" x="70" y="70"><next><block type="maze_moveForward"></block></next></block></xml>';
const MAZE_L10_WIN = '<xml><block type="maze_forever" x="40" y="40"><statement name="DO"><block type="maze_ifElse"><field name="DIR">isPathForward</field>' +
  '<statement name="DO"><block type="maze_moveForward"></block></statement><statement name="ELSE"><block type="maze_turn"><field name="DIR">turnRight</field></block></statement></block></statement></block></xml>';
const MAZE_L2_BUMP = '<xml><block type="maze_moveForward" x="70" y="70"><next><block type="maze_moveForward"></block></next></block></xml>';

async function mazeRun(cdp, xml) {
  await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.setCode(' + JSON.stringify(xml) + ')');
  await chrome.sleep(350);
  await chrome.evaluate(cdp, "document.getElementById('mwRunBtn').click()");
}

async function tbWin(cdp, levelIdx) {
  await chrome.evaluate(cdp, 'ThinkaTrafficBoss.selectLevel(' + levelIdx + ')');
  await chrome.sleep(200);
  await chrome.evaluate(cdp, 'ThinkaTrafficBoss.loadSolution()');
  await chrome.sleep(150);
  await chrome.evaluate(cdp, "document.getElementById('tbRunBtn').click()");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 15000);
  await chrome.sleep(200);
}

/** A: Rodocodo auto-proceed in a Wave 3-4 game (Traffic Boss) and a Classic game (Maze Worlds, Sky Drone). */
async function testAutoProceed(cdp, base) {
  // Traffic Boss: Level 1 win -> countdown -> Level 2 on its own.
  await gotoGuided(cdp, base, 'trafficboss.html', TB_READY);
  await tbWin(cdp, 0);
  let c = await winCard(cdp);
  assertCountdownCard(c, 'Traffic Boss L1');
  const f1 = c.fill;
  await chrome.sleep(500);
  c = await winCard(cdp);
  assert.ok(c.fill > f1 && c.remainingMs < 2800, 'Traffic Boss L1: countdown bar fills up (' + f1 + '% -> ' + c.fill + '%)');
  await shot(cdp, 'guided-trafficboss-win-countdown.png');
  await chrome.waitFor(cdp, 'ThinkaTrafficBoss.getState().levelIdx === 1', 5000);
  c = await winCard(cdp);
  assert.ok(!c.open && c.advanced, 'Traffic Boss: card closes after moving on ' + JSON.stringify(c));
  ok('Traffic Boss: Level 1 win shows stars + cheer + 2.8 s countdown, then opens Level 2 by itself');

  // Replay (an API handler; the button stays hidden since Cycle 4 so it never
  // competes with the one button) cancels the timer and stays.
  await tbWin(cdp, 0);
  await chrome.evaluate(cdp, `document.querySelector('.tt-win [data-tt-action="replay"]').click()`);
  await chrome.sleep(3300);
  c = await winCard(cdp);
  assert.ok(!c.open && c.cancelled && !c.advanced, 'Traffic Boss: Replay closes the card and cancels the timer ' + JSON.stringify(c));
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaTrafficBoss.getState().levelIdx'), 0, 'Traffic Boss: Replay stays on Level 1');
  // "Next level" goes at once.
  await tbWin(cdp, 0);
  await chrome.evaluate(cdp, `document.querySelector('.tt-win [data-tt-action="next"]').click()`);
  await chrome.sleep(250);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaTrafficBoss.getState().levelIdx'), 1, 'Traffic Boss: "Next level" opens Level 2 straight away');
  // A level pill tap cancels the countdown.
  await tbWin(cdp, 0);
  await chrome.evaluate(cdp, `document.querySelectorAll('#tbLevels button')[3].click()`);
  await chrome.sleep(3300);
  c = await winCard(cdp);
  assert.ok(!c.open && !c.advanced, 'Traffic Boss: tapping a level pill cancels the countdown ' + JSON.stringify(c));
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaTrafficBoss.getState().levelIdx'), 3, 'Traffic Boss: the tapped level opens, not the next one');
  // Final level: full celebration, no countdown, no auto-advance.
  const last = await chrome.evaluate(cdp, 'ThinkaTrafficBoss.LEVELS.length - 1');
  await tbWin(cdp, last);
  c = await winCard(cdp);
  assert.ok(c.open && c.isFinal && !c.active && !c.bar, 'Traffic Boss final level: celebration with no countdown ' + JSON.stringify(c));
  // Cycle 4: the final card's one button is "What's next →" (to the Games page), not "Play again".
  assert.ok(c.nextShown && !c.replayShown && /What's next →/.test(c.text) && c.whatsNextHref === 'games.html',
      'Traffic Boss final level: the one button is "What\'s next →" to games.html ' + JSON.stringify(c));
  assert.ok(c.starsOn >= 1, 'Traffic Boss final level: stars on the card');
  await shot(cdp, 'guided-trafficboss-final.png');
  await chrome.sleep(3300);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaTrafficBoss.getState().levelIdx'), last, 'Traffic Boss final level: stays put');
  // ?autoadvance=0: card, no timer.
  await gotoGuided(cdp, base, 'trafficboss.html?autoadvance=0', TB_READY);
  await tbWin(cdp, 0);
  c = await winCard(cdp);
  assert.ok(c.open && !c.active && !c.bar && c.nextShown, 'Traffic Boss ?autoadvance=0: card without a countdown ' + JSON.stringify(c));
  await chrome.sleep(3300);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaTrafficBoss.getState().levelIdx'), 0, 'Traffic Boss ?autoadvance=0: stays on Level 1');
  ok('Traffic Boss: Replay / level pill cancel the timer, Next level is instant, final level has no countdown, ?autoadvance=0 keeps the card without a timer');

  // Maze Worlds: Level 1 win -> countdown -> Level 2 (keeps ?lang=, new turn blocks).
  await gotoGuided(cdp, base, 'maze.html?level=1&lang=en', MAZE_READY);
  await mazeRun(cdp, MAZE_L1_WIN);
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 8000);
  c = await winCard(cdp);
  assertCountdownCard(c, 'Maze Worlds L1');
  assert.ok(/Level 1/.test(c.text), 'Maze Worlds L1: plain-English cheer names the level: ' + c.text);
  assert.ok(await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState().won === true'), 'Maze Worlds L1: the game counts the win');
  await shot(cdp, 'guided-maze-win-countdown.png');
  await chrome.waitFor(cdp, 'ThinkaMazePhaser.current.getState().level === 2', 5000);
  await chrome.sleep(500);
  const after = await chrome.evaluate(cdp, `({search: location.search, turn: !!ThinkaTutorial.blockly.flyoutSvg('maze_turn'), prog: JSON.stringify(ThinkaBlocklyBridge.program().map(function(s){return s.map(function(n){return n.type;});})), mech: ThinkaTutorial.mechanicState().visible})`);
  assert.ok(/level=2/.test(after.search) && /lang=en/.test(after.search), 'Maze Worlds: the next level keeps ?lang= (' + after.search + ')');
  assert.ok(after.turn && after.mech, 'Maze Worlds L2: the turn blocks arrive with their "New block!" card');
  assert.strictEqual(after.prog, '[["maze_moveForward"]]', 'Maze Worlds L2: starts from a fresh "move forward"');
  ok('Maze Worlds: Level 1 win shows the countdown card, then opens Level 2 by itself (keeps ?lang=, brings the new blocks)');

  // Replay, Reset and a pill tap cancel; ?autoadvance=0 shows the card without a timer.
  await gotoGuided(cdp, base, 'maze.html?level=1', MAZE_READY);
  await mazeRun(cdp, MAZE_L1_WIN);
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 8000);
  await chrome.evaluate(cdp, `document.querySelector('.tt-win [data-tt-action="replay"]').click()`);
  await chrome.sleep(3300);
  c = await winCard(cdp);
  assert.ok(!c.open && c.cancelled && !c.advanced, 'Maze Worlds: Replay cancels the countdown ' + JSON.stringify(c));
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState().level'), 1, 'Maze Worlds: Replay stays on Level 1');
  await mazeRun(cdp, MAZE_L1_WIN);
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 8000);
  await chrome.evaluate(cdp, "document.getElementById('mwResetBtn').click()");
  await chrome.sleep(3300);
  c = await winCard(cdp);
  assert.ok(!c.open && !c.advanced, 'Maze Worlds: Reset cancels the countdown ' + JSON.stringify(c));
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState().level'), 1, 'Maze Worlds: Reset stays on Level 1');
  await mazeRun(cdp, MAZE_L1_WIN);
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 8000);
  await chrome.evaluate(cdp, `document.querySelector('[data-mw-level="5"]').click()`);
  await chrome.sleep(3300);
  c = await winCard(cdp);
  assert.ok(!c.open && !c.advanced, 'Maze Worlds: a level pill tap cancels the countdown');
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState().level'), 5, 'Maze Worlds: the tapped level opens');

  await gotoGuided(cdp, base, 'maze.html?level=1&autoadvance=0', MAZE_READY);
  await mazeRun(cdp, MAZE_L1_WIN);
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 8000);
  c = await winCard(cdp);
  assert.ok(c.open && !c.active && !c.bar && c.nextShown, 'Maze Worlds ?autoadvance=0: card without a countdown ' + JSON.stringify(c));
  await chrome.sleep(3300);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState().level'), 1, 'Maze Worlds ?autoadvance=0: stays on Level 1');
  await chrome.evaluate(cdp, `document.querySelector('.tt-win [data-tt-action="next"]').click()`);
  await chrome.sleep(400);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState().level'), 2, 'Maze Worlds: "Next level" still works with ?autoadvance=0');

  // Final level (10): full celebration, no countdown, no auto-advance.
  await gotoGuided(cdp, base, 'maze.html?level=10', MAZE_READY);
  await mazeRun(cdp, MAZE_L10_WIN);
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 12000);
  c = await winCard(cdp);
  assert.ok(c.open && c.isFinal && !c.active && !c.bar, 'Maze Worlds L10: final celebration without a countdown ' + JSON.stringify(c));
  // Cycle 4: the main trail's last card has one button to the gold bonus levels.
  assert.ok(c.nextShown && !c.replayShown && /Bonus levels →/.test(c.text), 'Maze Worlds L10: one "Bonus levels →" button ' + JSON.stringify(c));
  assert.ok(c.starsOn >= 1 && c.sh <= c.ch, 'Maze Worlds L10: stars, zero scroll');
  await shot(cdp, 'guided-maze-final.png');
  await chrome.sleep(3300);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaMazePhaser.current.getState().level'), 10, 'Maze Worlds L10: does not move past the last level');
  ok('Maze Worlds: Replay / Reset / level pill cancel the timer, ?autoadvance=0 keeps the card without a timer, Level 10 celebrates with no auto-advance');

  // Sky Drone (a page per level): auto-advance loads ?level=2 and keeps ?lang=.
  await gotoGuided(cdp, base, 'bird.html?level=1&lang=en', DRONE_READY);
  await chrome.evaluate(cdp, `(function(){ var x = ThinkaBlocklyBridge.getCode().replace(/<field name="ANGLE">[^<]*</, '<field name="ANGLE">45<'); ThinkaBlocklyBridge.setCode(x); })()`);
  await chrome.sleep(300);
  await chrome.evaluate(cdp, "document.getElementById('drRunBtn').click()");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 8000);
  c = await winCard(cdp);
  assertCountdownCard(c, 'Sky Drone L1');
  await chrome.waitFor(cdp, "/level=2/.test(location.search) && !!window.ThinkaDronePhaser && !!ThinkaDronePhaser.current", 10000);
  const droneUrl = await chrome.evaluate(cdp, 'location.search');
  assert.ok(/lang=en/.test(droneUrl), 'Sky Drone: the next level keeps ?lang= (' + droneUrl + ')');
  ok('Sky Drone Rescue: Level 1 win counts down, then loads Level 2 (keeps ?lang=)');

  // Puzzle Warm-Up rounds: round 1 -> round 2 on its own; round 5 is final.
  await gotoGuided(cdp, base, 'puzzle.html', 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready');
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.completeRound()');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 5000);
  c = await winCard(cdp);
  assertCountdownCard(c, 'Puzzle round 1');
  await chrome.waitFor(cdp, 'ThinkaPuzzlePhaser.current.getState().roundIdx === 1', 5000);
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.selectRound(4)');
  await chrome.sleep(400);
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.completeRound()');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 5000);
  c = await winCard(cdp);
  assert.ok(c.isFinal && !c.active && !c.bar, 'Puzzle round 5: final card, no countdown ' + JSON.stringify(c));
  assert.ok(c.nextShown && !c.replayShown && /What's next →/.test(c.text), 'Puzzle round 5: one "What\'s next →" button ' + JSON.stringify(c));
  await chrome.sleep(3300);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.getState().roundIdx'), 4, 'Puzzle round 5: stays on the last round');
  ok('Puzzle Warm-Up: round 1 win counts down into round 2; round 5 celebrates with no auto-advance');
}

/** Real mouse drag of a flyout block into the middle of the workspace. */
async function dragFlyoutBlock(cdp, type, value) {
  const r = await chrome.evaluate(cdp, `(function(){
    var s = ThinkaTutorial.blockly.flyoutSvg(${JSON.stringify(type)}, ${JSON.stringify(value || null)});
    var p = s && s.querySelector(':scope > .blocklyPath');
    var q = p ? p.getBoundingClientRect() : null;
    var spot = ThinkaTutorial.blockly.emptySpot(0.55, 0.62);
    return q ? {x: q.left + 14, y: q.top + Math.min(14, q.height / 2), tx: spot.x, ty: spot.y} : null;
  })()`);
  assert.ok(r, 'flyout block ' + type + ' is showing');
  const mouse = (t, x, y, buttons) => cdp.send('Input.dispatchMouseEvent', {type: t, x, y, button: 'left', buttons, clickCount: 1});
  await mouse('mouseMoved', r.x, r.y, 0);
  await mouse('mousePressed', r.x, r.y, 1);
  for (let k = 1; k <= 12; k++) {
    await mouse('mouseMoved', r.x + (r.tx - r.x) * k / 12, r.y + (r.ty - r.y) * k / 12, 1);
    await chrome.sleep(16);
  }
  await mouse('mouseReleased', r.tx, r.ty, 0);
  await chrome.sleep(500);
}

/** B: "New block!" / "New rule!" micro-explainers on later levels. */
async function testMechanics(cdp, base) {
  // Farm Bot (Wave 3-4).
  await gotoGuided(cdp, base, 'farmbot.html', 'window.ThinkaFarmBot && !!document.querySelector("canvas")');
  for (const [idx, chip] of [[1, 'water'], [2, 'repeat'], [3, 'harvest']]) {
    await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(' + idx + ')');
    await chrome.sleep(500);
    const m = await mechCard(cdp);
    assertMechCard(m, 'Farm Bot L' + (idx + 1), true);
    if (idx === 1) {
      await shot(cdp, 'guided-farmbot-l2-mech.png');
      await tapShowMe(cdp, 'Farm Bot L2');
      await chrome.evaluate(cdp, `document.querySelector('#fbPalette [data-add="${chip}"]').click()`);
      await chrome.sleep(450);
      const s = await chrome.evaluate(cdp, '({m: ThinkaTutorial.mechanicState(), spots: document.querySelectorAll(".tt-spotlight").length})');
      assert.ok(!s.m.visible && s.m.dismissedBy === 'edit' && s.spots === 0, 'Farm Bot L2: adding the block puts the card and spotlight away ' + JSON.stringify(s));
    }
    if (idx === 2) {
      await chrome.evaluate(cdp, "document.getElementById('fbRunBtn').click()");
      await chrome.sleep(300);
      const s = await chrome.evaluate(cdp, 'ThinkaTutorial.mechanicState()');
      assert.ok(!s.visible && s.dismissedBy === 'run', 'Farm Bot L3: pressing Run puts the card away ' + JSON.stringify(s));
    }
  }
  // Code Breaker (Wave 3-4).
  await gotoGuided(cdp, base, 'codebreaker.html', 'window.ThinkaCodeBreaker && !!document.querySelector("canvas")');
  for (const idx of [3, 4, 6]) {
    await chrome.evaluate(cdp, 'ThinkaCodeBreaker.selectLevel(' + idx + ')');
    await chrome.sleep(500);
    assertMechCard(await mechCard(cdp), 'Code Breaker L' + (idx + 1), true);
  }
  ok('Farm Bot + Code Breaker: "New block!" cards (44-68px, picture, spotlight, Show me) on later levels; adding the block or Run puts them away');

  // Maze Worlds (Classic): turn, repeat until, pattern, if-path left/right, if-else, keys, warp pads.
  for (const lv of [2, 3, 4, 6, 7, 8, 9, 11, 12]) {
    await gotoGuided(cdp, base, 'maze.html?' + (lv > 10 ? 'mwlevel=' : 'level=') + lv, MAZE_READY);
    const m = await mechCard(cdp);
    const flyoutSpot = lv <= 10;
    assertMechCard(m, 'Maze Worlds L' + lv, flyoutSpot);
    if (flyoutSpot) assert.ok(m.svgSpot, 'Maze Worlds L' + lv + ': the spotlight is on the new block in the flyout');
    const strip = await coach(cdp);
    assert.ok(!strip.active && !strip.strip, 'Maze Worlds L' + lv + ': the Level 1 coach stays away');
    if (lv === 9) await shot(cdp, 'guided-maze-l9-mech.png');
  }
  await gotoGuided(cdp, base, 'maze.html?level=2', MAZE_READY);
  await tapShowMe(cdp, 'Maze Worlds L2');
  await dragFlyoutBlock(cdp, 'maze_turn', 'turnLeft');
  let s = await chrome.evaluate(cdp, '({m: ThinkaTutorial.mechanicState(), spots: document.querySelectorAll(".tt-spotlight").length, n: ThinkaBlocklyBridge.blockCount()})');
  assert.ok(s.n === 2 && !s.m.visible && s.m.dismissedBy === 'edit' && s.spots === 0, 'Maze Worlds L2: dragging the new block in puts the card away ' + JSON.stringify(s));
  await gotoGuided(cdp, base, 'maze.html?level=3', MAZE_READY);
  await chrome.evaluate(cdp, "document.getElementById('mwRunBtn').click()");
  await chrome.sleep(300);
  s = await chrome.evaluate(cdp, 'ThinkaTutorial.mechanicState()');
  assert.ok(!s.visible && s.dismissedBy === 'run', 'Maze Worlds L3: pressing Run puts the card away ' + JSON.stringify(s));
  ok('Maze Worlds: "New block!" / "New rule!" cards on levels 2, 3, 4, 6, 7, 8, 9, 11, 12 with a flyout spotlight; Show me, drag-in and Run all work');

  // Sky Drone (Classic): no-crate check, in-between angles, x / y checks, else if, and.
  for (const lv of [2, 3, 4, 5, 6, 8]) {
    await gotoGuided(cdp, base, 'bird.html?level=' + lv, DRONE_READY);
    assertMechCard(await mechCard(cdp), 'Sky Drone L' + lv, true);
  }
  await gotoGuided(cdp, base, 'bird.html?level=2', DRONE_READY);
  await shot(cdp, 'guided-drone-l2-mech.png');
  await tapShowMe(cdp, 'Sky Drone L2');
  await dragFlyoutBlock(cdp, 'bird_noWorm');
  s = await chrome.evaluate(cdp, 'ThinkaTutorial.mechanicState()');
  assert.ok(!s.visible && s.dismissedBy === 'edit', 'Sky Drone L2: dragging the new block in puts the card away ' + JSON.stringify(s));
  ok('Sky Drone Rescue: "New block!" / "New rule!" cards on levels 2, 3, 4, 5, 6, 8; Show me and drag-in work');

  // Art Bot, Bot Arena Tutor, Puzzle: a card on each level that brings something new.
  for (const lv of [2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    await gotoGuided(cdp, base, 'turtle.html?level=' + lv, 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready');
    assertMechCard(await mechCard(cdp), 'Art Bot L' + lv, lv < 10);
  }
  await gotoGuided(cdp, base, 'turtle.html?level=3', 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready');
  await tapShowMe(cdp, 'Art Bot L3');
  assert.ok(await chrome.evaluate(cdp, "!!ThinkaTutorial.blockly.flyoutSvg('turtle_colour_internal')"), 'Art Bot L3: "Show me" opens the Colour blocks');
  for (const lv of [2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    await gotoGuided(cdp, base, 'pond-tutor.html?level=' + lv, 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready');
    assertMechCard(await mechCard(cdp), 'Bot Arena Tutor L' + lv, lv % 2 === 1);
  }
  await gotoGuided(cdp, base, 'puzzle.html', 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready');
  await chrome.evaluate(cdp, 'document.querySelector(\'[data-puz-round="3"]\').click()');
  await chrome.sleep(600);
  assertMechCard(await mechCard(cdp), 'Puzzle round 4', true);
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.solveNext()');
  await chrome.sleep(450);
  s = await chrome.evaluate(cdp, 'ThinkaTutorial.mechanicState()');
  assert.ok(!s.visible && s.dismissedBy === 'edit', 'Puzzle round 4: the first move puts the card away ' + JSON.stringify(s));
  await chrome.evaluate(cdp, 'document.querySelector(\'[data-puz-round="4"]\').click()');
  await chrome.sleep(600);
  assertMechCard(await mechCard(cdp), 'Puzzle round 5', false);
  ok('Art Bot (levels 2-10), Bot Arena Tutor (levels 2-10) and Puzzle (rounds 4-5): "New block!" / "New rule!" cards fit 1366x768 with no jargon');
}

/** C: live active-block highlight + jacaranda failure nudges, blocks kept. */
async function testLiveRun(cdp, base) {
  // Traffic Boss (Wave 3-4): rows light up while the plan runs, then a nudge.
  await gotoGuided(cdp, base, 'trafficboss.html', TB_READY);
  await chrome.evaluate(cdp, 'ThinkaTrafficBoss.selectLevel(1)');
  await chrome.sleep(300);
  await chrome.evaluate(cdp, `document.querySelector('#tbPalette [data-add="set_ns"]').click()`);
  await chrome.sleep(200);
  const before = await chrome.evaluate(cdp, 'JSON.stringify(ThinkaTrafficBoss.getState().blocks)');
  await chrome.evaluate(cdp, "document.getElementById('tbRunBtn').click()");
  const live = await sampleRun(cdp, '#tbWorkspace', 2500);
  assert.ok(live && live.step >= 0, 'Traffic Boss: the running block is highlighted (.is-running-step + runState) ' + JSON.stringify(live));
  await chrome.waitFor(cdp, '!!ThinkaTutorial.runState().nudge', 6000);
  let n = await nudgeState(cdp);
  assertNudge(n, 'Traffic Boss L2');
  assert.strictEqual(await chrome.evaluate(cdp, 'JSON.stringify(ThinkaTrafficBoss.getState().blocks)'), before, 'Traffic Boss: the child\'s blocks stay after a miss');
  ok('Traffic Boss: live run highlight (runState().runningStep ' + live.step + '), then a jacaranda "why + try this" nudge; blocks kept');

  // Maze Worlds: Blockly blocks glow sun/orange as they run; bump -> nudge on the block.
  await gotoGuided(cdp, base, 'maze.html?level=2', MAZE_READY);
  await mazeRun(cdp, MAZE_L2_BUMP);
  const mlive = await sampleRun(cdp, '#mwBlocklySlot', 2500);
  assert.ok(mlive && mlive.svg && mlive.step >= 0, 'Maze Worlds: the running Blockly block is highlighted ' + JSON.stringify(mlive));
  assert.ok(/rgb\(255, 140, 40\)/.test(mlive.stroke), 'Maze Worlds: the running block glows sun/orange (' + mlive.stroke + ')');
  await chrome.waitFor(cdp, '!!ThinkaTutorial.runState().nudge', 6000);
  n = await nudgeState(cdp);
  assertNudge(n, 'Maze Worlds L2', /wall/i);
  assert.ok(n.failed === 1 && n.run.failedStep >= 0, 'Maze Worlds: the block where it bumped is marked in jacaranda ' + JSON.stringify(n.run));
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.blockCount()'), 2, 'Maze Worlds: the child\'s blocks stay after a miss');
  await shot(cdp, 'guided-maze-nudge.png');
  await chrome.evaluate(cdp, `ThinkaBlocklyBridge.setCode('<xml><block type="maze_moveForward" x="70" y="70"></block></xml>')`);
  await chrome.sleep(700);
  n = await nudgeState(cdp);
  assert.ok(!n.shown && !n.run.nudge && n.failed === 0, 'Maze Worlds: changing the blocks clears the nudge');
  // Stopped before the flag.
  await mazeRun(cdp, '<xml><block type="maze_moveForward" x="70" y="70"></block></xml>');
  await chrome.waitFor(cdp, '!!ThinkaTutorial.runState().nudge', 6000);
  assertNudge(await nudgeState(cdp), 'Maze Worlds L2 short', /stopped before the flag/i);
  ok('Maze Worlds: Blockly blocks glow while they run (runState + .is-running-step), bump / short runs give jacaranda nudges, blocks kept, edits clear the nudge');

  // Sky Drone: missed -> check the flight angle.
  await gotoGuided(cdp, base, 'bird.html?level=1&autoadvance=0', DRONE_READY);
  const dBefore = await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.getCode()');
  await chrome.evaluate(cdp, "document.getElementById('drRunBtn').click()");
  const dlive = await sampleRun(cdp, '#drBlocklySlot', 2500);
  assert.ok(dlive && dlive.svg, 'Sky Drone: the steering block is highlighted ' + JSON.stringify(dlive));
  await chrome.waitFor(cdp, '!!ThinkaTutorial.runState().nudge', 8000);
  assertNudge(await nudgeState(cdp), 'Sky Drone L1', /angle/i);
  assert.strictEqual(await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.getCode()'), dBefore, 'Sky Drone: the child\'s blocks stay after a miss');

  // Art Bot: wrong turn angle.
  await gotoGuided(cdp, base, 'turtle.html?level=2', 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready');
  await chrome.evaluate(cdp, `ThinkaBlocklyBridge.setCode('<xml><block type="turtle_repeat_internal" x="40" y="40"><field name="TIMES">5</field><statement name="DO"><block type="turtle_move_internal"><field name="DIR">moveForward</field><field name="VALUE">100</field><next><block type="turtle_turn_internal"><field name="DIR">turnRight</field><field name="VALUE">90</field></block></next></block></statement></block></xml>')`);
  await chrome.sleep(300);
  await chrome.evaluate(cdp, "document.getElementById('abRunBtn').click()");
  const alive = await sampleRun(cdp, '#abBlocklySlot', 2500);
  assert.ok(alive && alive.svg, 'Art Bot: the painting block is highlighted ' + JSON.stringify(alive));
  await chrome.waitFor(cdp, '!!ThinkaTutorial.runState().nudge', 8000);
  assertNudge(await nudgeState(cdp), 'Art Bot L2', /turn angle/i);

  // Bot Arena Tutor: the shot missed -> adjust the angle or range.
  await gotoGuided(cdp, base, 'pond-tutor.html?level=3', 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready');
  await chrome.evaluate(cdp, "document.getElementById('baStartBtn').click()");
  const blive = await sampleRun(cdp, '#baWorkspaceSlot', 3000);
  assert.ok(blive && blive.svg, 'Bot Arena Tutor: the cannon block is highlighted ' + JSON.stringify(blive));
  await chrome.waitFor(cdp, '!!ThinkaTutorial.runState().nudge', 15000);
  assertNudge(await nudgeState(cdp), 'Bot Arena Tutor L3', /shot|missed/i);

  // Puzzle: a piece in a different spot (gentle copy, Cycle 1).
  await gotoGuided(cdp, base, 'puzzle.html', 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready');
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.triggerWrong()');
  await chrome.sleep(300);
  assertNudge(await nudgeState(cdp), 'Puzzle round 1', /Not quite!.*different spot/i);
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.solveNext()');
  await chrome.sleep(700);
  assert.ok(!(await nudgeState(cdp)).shown, 'Puzzle: a right move clears the nudge');
  const errs = await chrome.evaluate(cdp, 'window.__errs || []');
  assert.deepStrictEqual(errs, [], 'guided flow page errors: ' + errs.join(' | '));
  ok('Sky Drone / Art Bot / Bot Arena Tutor / Puzzle: live highlight during the run and a concrete jacaranda nudge on a miss (angle, turn, shot, different spot), never red');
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
    if (!only || /guided/i.test(process.argv[2] || '')) {
      console.log('Guided flow (Pass 2): auto-proceed, "New block!" cards, live run + nudges:');
      const part = process.argv[2] || '';
      if (!/guided-(mech|run)/.test(part)) await testAutoProceed(cdp, base);
      if (!/guided-(auto|run)/.test(part)) await testMechanics(cdp, base);
      if (!/guided-(auto|mech)/.test(part)) await testLiveRun(cdp, base);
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
