#!/usr/bin/env node
/**
 * Cycle 11: block words stay readable while dragging, and tutorials happen
 * on the game screen instead of in the left panel.
 *
 * Part 1, drag labels (Malcolm: "I dont like how the text on the codeblocks
 * disappears when im dragging another block on top"):
 *   - every Thinka block game (the 10 list games + the 3D Maze): a real
 *     HTML5 drag (CDP drag interception) of a program block over another
 *     block, and of a palette block over the program. Mid-drag every
 *     program block's words are on screen, not covered by another element,
 *     and at least 60% opaque (all ancestors counted); the insertion preview
 *     is a tinted ghost that shows the dragged block's own words; one grip
 *     per row; the drop really lands;
 *   - classic Blockly games (Sky Drone, Art Bot, Bot Arena): a real mouse
 *     drag of a flyout block under a workspace block. The insertion marker
 *     shows its words in ink (not a blank dark shape), and the block under
 *     it keeps its words.
 *
 * Part 2, direct, don't explain (Malcolm 29 Dec: "Too much reading yo";
 * "we are using the left panel to add all these instructions kids wont
 * read"): see directChecks() below.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle11.js
 *      CYCLE11_ONLY=drag|direct runs one part.
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp');

const REPO = path.join(__dirname, '..');
const ROOT = path.join(REPO, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const ONLY = process.env.CYCLE11_ONLY || '';
const W = 1366;
const H = 768;
const GL_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain',
  '.cur': 'image/x-icon'
};

// The 10 list games (shared appengine/common/thinka-blocks.js) + the 3D Maze.
// level: JS opening a level with several palette blocks.
const LIST_GAMES = [
  {name: 'Traffic Boss', page: 'trafficboss.html', ready: 'window.ThinkaTrafficBoss', pal: 'tbPalette', prog: 'tbWorkspace', level: 'ThinkaTrafficBoss.selectLevel(2)'},
  {name: 'Code Breaker', page: 'codebreaker.html', ready: 'window.ThinkaCodeBreaker', pal: 'cbPalette', prog: 'cbWorkspace', level: 'ThinkaCodeBreaker.selectLevel(2)'},
  {name: 'Farm Bot', page: 'farmbot.html', ready: 'window.ThinkaFarmBot', pal: 'fbPalette', prog: 'fbWorkspace', level: 'ThinkaFarmBot.selectLevel(2)'},
  {name: 'Pixel Pet Lab', page: 'pixelpet.html', ready: 'window.ThinkaPixelPet', pal: 'ppPalette', prog: 'ppWorkspace', level: 'ThinkaPixelPet.selectLevel(2)'},
  {name: 'Rhythm Runner', page: 'rhythmrunner.html', ready: 'window.ThinkaRhythmRunner', pal: 'rrPalette', prog: 'rrWorkspace', level: 'ThinkaRhythmRunner.selectLevel(8)'},
  {name: 'Robo-Soccer', page: 'robosoccer.html', ready: 'window.ThinkaRoboSoccer', pal: 'rsPalette', prog: 'rsProgram', level: 'ThinkaRoboSoccer.selectLevel(2)'},
  {name: 'Laser Vault', page: 'laservault.html', ready: 'window.ThinkaLaserVault', pal: 'lvPalette', prog: 'lvProgram', level: 'ThinkaLaserVault.selectLevel(2)', shot: true},
  {name: 'Bot Factory', page: 'botfactory.html', ready: 'window.ThinkaBotFactory', pal: 'bfPalette', prog: 'bfProgram', level: 'ThinkaBotFactory.loadLevel(2, false)'},
  {name: 'Beat Lab', page: 'beatlab.html', ready: 'window.ThinkaBeatLab', pal: 'blPalette', prog: 'blProgram', level: 'ThinkaBeatLab.selectLevel(2)'},
  {name: 'Movie 2.0', page: 'movie2.html', ready: 'window.ThinkaMovie2', pal: 'm2Palette', prog: 'm2Program', level: 'ThinkaMovie2.selectMission(2, false)'},
  {name: '3D Maze', page: 'maze3d.html?level=4&gl=0', ready: 'window.ThinkaMaze3D', pal: 'm3Palette', prog: 'm3Program', level: '1'},
];

const BLOCKLY_GAMES = [
  {name: 'Sky Drone Rescue', page: 'bird.html?level=1', shot: true},
  {name: 'Art Bot', page: 'turtle.html?level=1', category: 'Turtle'},
  {name: 'Bot Arena Tutor', page: 'pond-tutor.html?level=1', category: 'Pond'},
];

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : decodeURIComponent(clean.replace(/^\/+/, ''));
      const full = path.join(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404, {'Content-Type': 'text/plain'});
        res.end('Not found');
        return;
      }
      res.writeHead(200, {'Content-Type': MIME[path.extname(full)] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({server, base: 'http://127.0.0.1:' + server.address().port}));
  });
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');if(t)t.style.display='none';})()");
  await chrome.sleep(150);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function seed(cdp, base) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear(); 1');
}

async function centre(cdp, sel, dy) {
  const r = await chrome.evaluate(cdp, `(function(){ var e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null;
    e.scrollIntoView({block: 'nearest'}); var r = e.getBoundingClientRect(); return {x: r.left + Math.min(40, r.width / 3), y: r.top + r.height / 2 + ${dy || 0}}; })()`);
  assert.ok(r, 'element ' + sel);
  return r;
}

/** A real HTML5 drag: press, move (Chrome hands us the drag), drag over, then drop. */
async function realDrag(cdp, from, to, mid) {
  let data = null;
  const listen = (ev) => { const m = JSON.parse(ev.data); if (m.method === 'Input.dragIntercepted') data = m.params.data; };
  cdp.ws.addEventListener('message', listen);
  await cdp.send('Input.setInterceptDrags', {enabled: true});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: from.x, y: from.y, button: 'left', buttons: 1, clickCount: 1});
  for (let i = 1; i <= 6; i++) {
    await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: from.x + (to.x - from.x) * i / 6, y: from.y + (to.y - from.y) * i / 6, button: 'left', buttons: 1});
  }
  await chrome.sleep(150);
  assert.ok(data, 'Chrome started a real drag');
  await cdp.send('Input.dispatchDragEvent', {type: 'dragEnter', x: to.x, y: to.y, data: data});
  for (let k = 0; k < 4; k++) {
    await cdp.send('Input.dispatchDragEvent', {type: 'dragOver', x: to.x + k, y: to.y + k, data: data});
    await chrome.sleep(50);
  }
  const during = mid ? await mid() : null;
  await cdp.send('Input.dispatchDragEvent', {type: 'drop', x: to.x + 3, y: to.y + 3, data: data});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: to.x, y: to.y, button: 'left', buttons: 0, clickCount: 1});
  await cdp.send('Input.setInterceptDrags', {enabled: false});
  cdp.ws.removeEventListener('message', listen);
  await chrome.sleep(300);
  return during;
}

/**
 * Mid-drag: every program block's words are readable. For each row, the
 * first word on it must be on screen, at least 60% opaque counting every
 * ancestor, and the element at that point must be the row itself (nothing
 * drawn over the label).
 */
const READABLE = (prog) => `(function(){
  var prog = document.getElementById(${JSON.stringify(prog)});
  var pr = prog.getBoundingClientRect();
  var rows = Array.prototype.filter.call(prog.querySelectorAll('.tb-block'), function(r){ return r.offsetWidth > 0; });
  var bad = [];
  function opacity(e){ var o = 1; for (var p = e; p && p.nodeType === 1; p = p.parentElement) o *= parseFloat(getComputedStyle(p).opacity); return o; }
  rows.forEach(function(row){
    var w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT), t = null;
    while (w.nextNode()) {
      var n = w.currentNode, pe = n.parentElement;
      if (!/[A-Za-z]{2}/.test(n.nodeValue)) continue;
      if (pe.closest('.tb-grip, .tt-step-num, button, select, option, .tb-nested') && pe.closest('.tb-nested') !== row.querySelector('.tb-nested')) continue;
      if (pe.closest('button, select, option, .tb-grip')) continue;
      if (pe.closest('.tb-block') !== row) continue;
      t = n; break;
    }
    if (!t) return;
    var range = document.createRange(); range.selectNodeContents(t);
    var r = range.getBoundingClientRect();
    if (!r.width || r.bottom < pr.top + 2 || r.top > pr.bottom - 2) return;   // scrolled out of view
    var x = r.left + Math.min(8, r.width / 2), y = r.top + r.height / 2;
    var hit = document.elementFromPoint(x, y);
    var cs = getComputedStyle(t.parentElement);
    var o = opacity(t.parentElement);
    var covered = !hit || !(hit === t.parentElement || row.contains(hit) || hit.contains(t.parentElement));
    if (o < 0.6 || cs.visibility !== 'visible' || covered) {
      bad.push(t.nodeValue.trim().slice(0, 24) + ' o=' + o.toFixed(2) + (covered ? ' covered by .' + String(hit && hit.className).split(' ')[0] : ''));
    }
  });
  var grips = Array.prototype.map.call(prog.querySelectorAll(':scope > .tb-block'), function(r){ return r.querySelectorAll('.tb-grip').length; });
  var slot = document.querySelector('.tb-drop-slot');
  var label = slot ? slot.querySelector('.tb-drop-label') : null;
  var ls = label ? label.getBoundingClientRect() : null;
  return {rows: rows.length, bad: bad, grips: grips, lifted: !!document.querySelector('.tb-is-dragging'),
    slot: !!slot && !!slot.parentNode, slotText: label ? label.textContent : '',
    slotFont: label ? parseFloat(getComputedStyle(label).fontSize) : 0,
    slotShown: !!(ls && ls.width > 20 && ls.height > 10 && label.scrollWidth <= label.clientWidth + 1 || (ls && label.textContent.length > 26)),
    slotCovered: (function(){ if (!ls || !ls.width) return true;
      // The preview ignores the pointer (drops go through it); hit-test it as if it did not.
      slot.style.setProperty('pointer-events', 'auto', 'important');
      var h = document.elementFromPoint(ls.left + 6, ls.top + ls.height / 2);
      slot.style.removeProperty('pointer-events');
      return (h === label || slot.contains(h)) ? false : (h ? (h.id || String(h.className)) : 'off screen') + ' @' + Math.round(ls.top) + '-' + Math.round(ls.bottom) + ' prog ' + Math.round(pr.top) + '-' + Math.round(pr.bottom); })()};
})()`;

async function programWords(cdp, prog) {
  return chrome.evaluate(cdp, `Array.prototype.map.call(document.querySelectorAll('#${prog} > .tb-block'), function(r){ return ThinkaBlocks.words(r); })`);
}

async function listGameDrag(cdp, base, g) {
  await chrome.go(cdp, base + '/' + g.page + (g.page.indexOf('?') >= 0 ? '&' : '?') + 'fast=1');
  await chrome.waitFor(cdp, '!!(' + g.ready + ') && !!window.ThinkaBlocks', 15000);
  await chrome.sleep(600);
  await chrome.evaluate(cdp, g.level + '; 1');
  await chrome.sleep(500);
  // Three blocks in the program, tapped in from the palette like a child would.
  await chrome.evaluate(cdp, `(function(){
    var prog = document.getElementById('${g.prog}');
    var chips = Array.prototype.filter.call(document.querySelectorAll('#${g.pal} > button'), function(b){ return !b.hidden && b.offsetWidth > 0 && !b.disabled; });
    // Rows are dressed as .tb-block a moment later (MutationObserver), so count taps.
    [0, 1, 0].forEach(function(i){ chips[i % chips.length].click(); });
    return chips.length;
  })()`);
  await chrome.sleep(400);
  if (window_cancel_cards) await chrome.evaluate(cdp, 'ThinkaTutorial.cancelAutoAdvance && ThinkaTutorial.cancelAutoAdvance(); ThinkaTutorial.dismissMechanic && ThinkaTutorial.dismissMechanic(); 1');
  const before = await programWords(cdp, g.prog);
  assert.ok(before.length >= 3, g.name + ': three blocks in the program (' + before.length + ')');
  const resting = await chrome.evaluate(cdp, READABLE(g.prog));
  assert.deepStrictEqual(resting.bad, [], g.name + ': block words readable at rest');

  // 1. A program block dragged over the third block.
  const dragged = before[0];
  let d = await realDrag(cdp, await centre(cdp, '#' + g.prog + ' > .tb-block:nth-of-type(1) .tb-grip, #' + g.prog + ' > .tb-block:nth-of-type(1)'),
      await centre(cdp, '#' + g.prog + ' > .tb-block:nth-of-type(3)', 6), async () => {
        const st = await chrome.evaluate(cdp, READABLE(g.prog));
        if (g.shot) await shot(cdp, 'cycle11-drag-' + g.page.replace(/\.html.*$/, '') + '.png');
        return st;
      });
  assert.ok(d.lifted && d.slot, g.name + ': mid-drag the block is lifted and a preview shows ' + JSON.stringify(d));
  assert.deepStrictEqual(d.bad, [], g.name + ': mid-drag every block keeps its words readable');
  assert.strictEqual(d.slotText, dragged, g.name + ': the preview shows the dragged block\'s words');
  assert.ok(d.slotFont >= 14 && d.slotShown && !d.slotCovered, g.name + ': the preview words are big and in view ' + JSON.stringify(d));
  assert.ok(d.grips.every((n) => n === 1), g.name + ': one grip per row while dragging ' + JSON.stringify(d.grips));
  const after = await programWords(cdp, g.prog);
  assert.notDeepStrictEqual(after, before, g.name + ': the drop moved the block');
  assert.strictEqual(after.length, before.length);

  // 2. A palette block dragged over the program.
  const chipSel = '#' + g.pal + ' > button:not([hidden]):not([disabled])';
  const chipWords = await chrome.evaluate(cdp, `ThinkaBlocks.words(document.querySelector(${JSON.stringify(chipSel)}))`);
  d = await realDrag(cdp, await centre(cdp, chipSel), await centre(cdp, '#' + g.prog + ' > .tb-block:nth-of-type(2)', -4),
      () => chrome.evaluate(cdp, READABLE(g.prog)));
  assert.ok(d.slot, g.name + ': palette drag shows a preview');
  assert.deepStrictEqual(d.bad, [], g.name + ': palette drag keeps every block readable');
  assert.strictEqual(d.slotText, chipWords, g.name + ': palette preview shows the new block\'s words');
  const added = await programWords(cdp, g.prog);
  assert.strictEqual(added.length, after.length + 1, g.name + ': the palette block was added');
  ok(g.name + ': real drags keep every label readable; preview ghost shows "' + dragged + '"; drops land');
}
let window_cancel_cards = true;

async function blocklyDrag(cdp, base, g) {
  await chrome.go(cdp, base + '/' + g.page);
  await chrome.waitFor(cdp, '!!window.ThinkaBlocklyBridge && ThinkaBlocklyBridge.program().length > 0', 15000);
  await chrome.sleep(900);
  if (g.category) {
    await chrome.evaluate(cdp, `(function(){ var rows = document.querySelectorAll('.blocklyTreeRow'); for (var i = 0; i < rows.length; i++) { if (rows[i].textContent.trim() === ${JSON.stringify(g.category)}) { rows[i].dispatchEvent(new MouseEvent('mousedown', {bubbles: true})); rows[i].click(); return 1; } } return 0; })()`);
    await chrome.sleep(500);
  }
  const prog = (await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.program()')).flat();
  // A workspace block that also sits in the open flyout.
  let top = null, r = null, fr = null;
  for (const b of prog) {
    fr = await chrome.evaluate(cdp, `ThinkaBlocklyBridge.flyoutBlockRect(${JSON.stringify(b.type)})`);
    r = await chrome.evaluate(cdp, `ThinkaBlocklyBridge.blockRect(${JSON.stringify(b.id)})`);
    if (fr && r && !b.shadow) { top = b; break; }
  }
  assert.ok(r && fr, g.name + ': workspace block and its flyout copy are on screen');
  const m = (type, x, y, buttons) => cdp.send('Input.dispatchMouseEvent', {type, x, y, button: 'left', buttons, clickCount: 1});
  const gx = fr.left + 10, gy = fr.top + 10;
  // Grab the flyout copy and hold it under the workspace block, a little to
  // the right so the preview's words show beside the carried block.
  const tx = r.left + 40, ty = r.top + r.height + 10;
  await m('mouseMoved', gx, gy, 0);
  await m('mousePressed', gx, gy, 1);
  for (let k = 1; k <= 16; k++) {
    await m('mouseMoved', gx + (tx - gx) * k / 16, gy + (ty - gy) * k / 16, 1);
    await chrome.sleep(18);
  }
  await chrome.sleep(350);
  const st = await chrome.evaluate(cdp, `(function(){
    var im = document.querySelector('.blocklyInsertionMarker');
    var txt = im ? [].filter.call(im.querySelectorAll('text'), function(t){ return getComputedStyle(t).display !== 'none' && getComputedStyle(t.parentNode).display !== 'none' && t.getBBox().width > 4; }) : [];
    var path = im ? im.querySelector(':scope > .blocklyPath') : null;
    var ps = path ? getComputedStyle(path) : null;
    var ink = txt.length ? getComputedStyle(txt[0]).fill : '';
    var host = ThinkaBlocklyBridge.blockSvg(${JSON.stringify(top.id)});
    var htxt = host ? [].filter.call(host.querySelectorAll(':scope > text, :scope > g > text'), function(t){ return getComputedStyle(t).display !== 'none'; }).map(function(t){ return t.textContent; }) : [];
    return {marker: !!im, words: txt.map(function(t){ return t.textContent; }), ink: ink,
      fillOpacity: ps ? parseFloat(ps.fillOpacity) : 1, dashed: ps ? ps.strokeDasharray : '', host: htxt};
  })()`);
  if (g.shot) await shot(cdp, 'cycle11-drag-blockly-' + g.page.replace(/\.html.*$/, '') + '.png');
  await m('mouseReleased', tx, ty, 0);
  await chrome.sleep(300);
  assert.ok(st.marker, g.name + ': Blockly shows an insertion preview ' + JSON.stringify(st));
  assert.ok(st.words.some((w) => /[a-z]{3}/i.test(w)), g.name + ': the preview shows its words, not a blank shape ' + JSON.stringify(st));
  const rgb = (st.ink.match(/\d+/g) || [255, 255, 255]).slice(0, 3).map(Number);
  assert.ok(rgb[0] + rgb[1] + rgb[2] < 300, g.name + ': preview words are dark ink, readable on the pale ghost ' + st.ink);
  assert.ok(st.fillOpacity < 0.5 && st.dashed && st.dashed !== 'none', g.name + ': preview is a pale dashed ghost ' + JSON.stringify(st));
  assert.ok(st.host.length >= 1, g.name + ': the block under it keeps its words ' + JSON.stringify(st.host));
  const after = (await chrome.evaluate(cdp, 'ThinkaBlocklyBridge.program()')).flat().length;
  assert.ok(after > prog.length, g.name + ': the drop landed');
  ok(g.name + ': Blockly insertion preview is a pale ghost with words "' + st.words.join(' ') + '"; the hovered block keeps "' + st.host.join(' ') + '"');
}

function dragStatic() {
  const js = fs.readFileSync(path.join(ROOT, 'common/thinka-blocks.js'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'common/thinka-blocks.css'), 'utf8');
  const bcss = fs.readFileSync(path.join(ROOT, 'common/thinka-blockly.css'), 'utf8');
  assert.ok(/function markLifted/.test(js) && !/classList\.add\('tb-is-dragging'\);\s*\n\s*if \(ev\.dataTransfer\)/.test(js),
    'the lifted look is added after dragstart, so the carried picture stays bright');
  const lifted = css.match(/\.tb-block\.tb-is-dragging \{([^}]*)\}/);
  assert.ok(lifted && Number((lifted[1].match(/opacity:\s*([\d.]+)/) || [])[1]) >= 0.6, 'the block left behind stays at least 60% opaque');
  assert.ok(/\.blocklyInsertionMarker > g,[\s\S]{0,80}display: inline !important/.test(bcss), 'Blockly insertion preview shows its words');
  ok('static: lifted block stays readable, preview ghost shows words, Blockly insertion marker shows words');
}

/* ======================= Part 2: direct, don't explain ======================= */

// Every game whose Level 1 coach now runs on the game screen.
// panel: the left (or code) panel, which must hold only blocks, the program
// and the controls. hide: the old instruction boxes that must be gone.
const DIRECT_GAMES = [
  {key: 'laservault', name: 'Laser Vault', page: 'laservault.html', ready: 'window.ThinkaLaserVault', panel: '#lvPanel', hide: '.lv-goal', next: '#lvNextBtn', stage: '.lv-stage-wrap', shot: 'cycle11-laservault-tutorial.png'},
  {key: 'pixelpet', name: 'Pixel Pet Lab', page: 'pixelpet.html', ready: 'window.ThinkaPixelPet', panel: '#ppPanel', hide: '.pp-goal', next: '#ppNextBtn', stage: '.pp-stage-wrap', shot: 'cycle11-pixelpet-tutorial.png'},
  {key: 'trafficboss', name: 'Traffic Boss', page: 'trafficboss.html', ready: 'window.ThinkaTrafficBoss', panel: '#tbPanel', hide: '.tb-goal', next: '#tbNextBtn', stage: '.tb-stage-wrap'},
  {key: 'codebreaker', name: 'Code Breaker', page: 'codebreaker.html', ready: 'window.ThinkaCodeBreaker', panel: '#cbPanel', hide: '.cb-goal', next: '#cbNextBtn', stage: '.cb-stage-wrap'},
  {key: 'farmbot', name: 'Farm Bot', page: 'farmbot.html', ready: 'window.ThinkaFarmBot', panel: '#fbPanel', hide: '.fb-goal', next: '#fbNextBtn', stage: '.fb-stage-wrap'},
  {key: 'rhythmrunner', name: 'Rhythm Runner', page: 'rhythmrunner.html', ready: 'window.ThinkaRhythmRunner', panel: '#rrPanel', hide: '.rr-goal', next: '#rrNextBtn', stage: '.rr-stage-wrap'},
  {key: 'robosoccer', name: 'Robo-Soccer', page: 'robosoccer.html', ready: 'window.ThinkaRoboSoccer', panel: '#rsPanel', hide: '.rs-goal', next: '#rsNextBtn', stage: '.rs-stage-wrap'},
  {key: 'botfactory', name: 'Bot Factory', page: 'botfactory.html', ready: 'window.ThinkaBotFactory', panel: '#bfPanel', hide: '.bf-order', stage: '.bf-stage-wrap'},
  {key: 'beatlab', name: 'Beat Lab', page: 'beatlab.html', ready: 'window.ThinkaBeatLab', panel: '#blPanel', hide: '.bl-goal', stage: '.bl-stage-wrap'},
  {key: 'movie2', name: 'Movie 2.0', page: 'movie2.html', ready: 'window.ThinkaMovie2', panel: '#m2Panel', hide: '.m2-goal', stage: '.m2-stage-wrap'},
  {key: 'drone', name: 'Sky Drone Rescue', page: 'bird.html?level=1', ready: 'window.ThinkaBlocklyBridge && ThinkaTutorial.current', panel: '#drCodePanel', hide: '#drLevelCard, #drCodeHead', stage: '#dronePhaserStage', blockly: true, shot: 'cycle11-skydrone-tutorial.png'},
  {key: 'artbot', name: 'Art Bot', page: 'turtle.html?level=1', ready: 'window.ThinkaBlocklyBridge && ThinkaTutorial.current', panel: '#abCodePanel', hide: '#abMissionBar', stage: '#artBotPhaserStage', blockly: true},
  {key: 'botarena', name: 'Bot Arena Tutor', page: 'pond-tutor.html?level=1', ready: 'window.ThinkaBlocklyBridge && ThinkaTutorial.current', panel: '#baCodePanel', hide: '#baCodeHead', stage: '#botArenaPhaserStage', blockly: true},
  {key: 'puzzle', name: 'Puzzle Warm-Up', page: 'puzzle.html', ready: 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaTutorial.current', panel: null, stage: '#puzzlePhaserStage'},
];

/** What the child sees on Level 1, measured in the page. */
const DIRECT_STATE = (g) => `(function(){
  function vis(e){ if (!e) return false; var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    for (var p = e; p && p.nodeType === 1; p = p.parentElement) { var cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false; } return true; }
  var stage = document.querySelector(${JSON.stringify(g.stage)});
  var panel = ${g.panel ? 'document.querySelector(' + JSON.stringify(g.panel) + ')' : 'null'};
  var coach = document.querySelector('.tt-coach');
  var say = coach ? coach.querySelector('.tt-coach-say') : null;
  var kicker = coach ? coach.querySelector('.tt-coach-kicker') : null;
  var ptr = document.querySelector('.tt-pointer');
  var tgt = ThinkaTutorial.targetElement();
  var tr = null;
  if (tgt && tgt.getBoundingClientRect) tr = tgt.getBoundingClientRect(); else if (tgt && tgt.width) tr = tgt;
  var pr = ptr && vis(ptr) ? ptr.getBoundingClientRect() : null;
  var cr = coach && vis(coach) ? coach.getBoundingClientRect() : null;
  function overlap(a, b){ return !!(a && b && a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2); }
  // Words in the panel that are not on a block, a button or a control:
  // every run of text there must be a short label, never a sentence.
  var essays = [];
  if (panel) {
    var w = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      var n = w.currentNode, pe = n.parentElement, txt = n.nodeValue.replace(/\\s+/g, ' ').trim();
      if (!txt || !vis(pe) || parseFloat(getComputedStyle(pe).fontSize) < 1) continue;
      if (pe.closest('button, select, option, input, label, .tb-block, .tt-palette, pre, .blocklyText, svg, .tt-pointer, .tt-win, .tt-help, .tt-hint')) continue;
      var words = txt.split(' ').filter(function(x){ return /[A-Za-z]/.test(x); }).length;
      if (words > 4) essays.push(txt.slice(0, 60));
    }
  }
  var inPanel = function(sel){ if (!panel) return []; return [].filter.call(panel.querySelectorAll(sel), vis).map(function(e){ return e.className || e.id; }); };
  var hidden = ${JSON.stringify(g.hide || '')} ? [].filter.call(document.querySelectorAll(${JSON.stringify(g.hide || 'x-none')}), vis).map(function(e){ return e.id || e.className; }) : [];
  var empty = panel ? panel.querySelector('.tt-empty') : null;
  var next = ${g.next ? 'document.querySelector(' + JSON.stringify(g.next) + ')' : 'null'};
  return {
    active: !!ThinkaTutorial.state().active, direct: !!ThinkaTutorial.state().direct,
    onStage: !!(coach && stage && stage.contains(coach) && vis(coach)),
    inPanel: inPanel('.tt-coach, .tt-mission, .tt-mech, .tt-nudge, .tt-step-sub, .tt-mission-desc'),
    hidden: hidden, essays: essays,
    cue: say ? say.textContent.trim() : '', cueWords: say ? say.textContent.trim().split(/\\s+/).length : 0,
    cueFont: say ? parseFloat(getComputedStyle(say).fontSize) : 0,
    kicker: kicker && vis(kicker) ? kicker.textContent : '',
    pointer: pr ? ptr.textContent.replace(/\\s+/g, ' ').trim() : '',
    pointerNear: !!(pr && tr && Math.abs((pr.left + pr.right) / 2 - (tr.left + tr.width / 2)) < Math.max(160, tr.width) &&
        Math.min(Math.abs(pr.bottom - tr.top), Math.abs(pr.top - (tr.top + tr.height)), Math.abs(pr.left - (tr.left + tr.width)), Math.abs(pr.right - tr.left)) < 40),
    bubbleOnTarget: overlap(cr, tr && {left: tr.left, top: tr.top, right: tr.left + tr.width, bottom: tr.top + tr.height}),
    emptyWords: empty && vis(empty) ? parseFloat(getComputedStyle(empty).fontSize) : -1,
    nextShown: vis(next),
    scroll: document.scrollingElement.scrollHeight - innerHeight
  };
})()`;

async function openDirect(cdp, base, g, extra) {
  await chrome.go(cdp, base + '/' + g.page + (extra ? (g.page.indexOf('?') >= 0 ? '&' : '?') + extra : ''));
  await chrome.waitFor(cdp, '!!(' + g.ready + ')', 20000);
  await chrome.sleep(g.blockly ? 1500 : 1000);
}

async function directGame(cdp, base, g) {
  await seed(cdp, base);
  await openDirect(cdp, base, g, 'autoadvance=0');
  await chrome.waitFor(cdp, 'ThinkaTutorial.state().active', 8000);
  await chrome.sleep(500);
  const st = await chrome.evaluate(cdp, DIRECT_STATE(g));
  if (g.shot) await shot(cdp, g.shot);
  else await shot(cdp, 'cycle11-' + g.key + '-tutorial.png');
  assert.ok(st.active && st.direct && st.onStage, g.name + ': the Level 1 coach runs on the game screen ' + JSON.stringify(st));
  assert.deepStrictEqual(st.inPanel, [], g.name + ': no coach, goal, card, tip or helper subtitle in the panel');
  assert.deepStrictEqual(st.hidden, [], g.name + ': the old instruction box is gone');
  assert.deepStrictEqual(st.essays, [], g.name + ': no sentences of instructions left in the panel');
  assert.ok(st.cue && st.cueWords <= 8 && st.cueFont >= 18, g.name + ': a few big words on the bubble ' + JSON.stringify([st.cue, st.cueFont]));
  assert.strictEqual(st.kicker, '', g.name + ': no "Level 1 tutorial · Step 1 of 3" label');
  assert.ok(st.pointer && st.pointerNear, g.name + ': a hand points at the one thing to touch ' + JSON.stringify([st.pointer, st.pointerNear]));
  assert.ok(!st.bubbleOnTarget, g.name + ': the bubble does not cover the thing to touch');
  assert.ok(st.emptyWords <= 0, g.name + ': the empty program box shows a hand, not a sentence (' + st.emptyWords + 'px)');
  assert.ok(!st.nextShown, g.name + ': no Next button before the level is done');
  assert.ok(st.scroll <= 0, g.name + ': no page scroll at 1366x768 (' + st.scroll + ')');
  ok(g.name + ': Level 1 coach on the game screen says "' + st.cue + '"; hand "' + st.pointer + '" at the target; panel holds blocks, program and controls only');
}

/** Laser Vault: follow the coach like a child, see the preview, then win. */
async function laserFlow(cdp, base) {
  const g = DIRECT_GAMES[0];
  await seed(cdp, base);
  await openDirect(cdp, base, g, 'autoadvance=0');
  const look = await chrome.evaluate(cdp, `(function(){
    var l = document.querySelector('.tt-look'), gh = document.querySelector('.tt-ghost');
    var c = document.querySelector('#lvStage canvas').getBoundingClientRect();
    var r = l && !l.hidden ? l.getBoundingClientRect() : null;
    // Mirror 1 sits in column 4, row 1 of the 880 x 660 vault.
    var sx = c.width / 880, mx = c.left + (62 + 4.5 * 84) * sx, my = c.top + (88 + 1.5 * 84) * (c.height / 660);
    return {ring: !!r, onMirror: !!(r && mx > r.left && mx < r.right && my > r.top && my < r.bottom),
      ghost: !!(gh && !gh.hidden), ghostWords: gh ? ThinkaBlocks.words(gh.firstChild) : ''};
  })()`);
  assert.ok(look.ring && look.onMirror, 'Laser Vault: a ring pulses on mirror 1 in the vault ' + JSON.stringify(look));
  assert.ok(look.ghost && /Turn mirror 1 right/.test(look.ghostWords), 'Laser Vault: a see-through "Turn mirror 1 right" glides into the program ' + JSON.stringify(look));
  // The preview in the vault: a turned mirror and a beam down to the door
  // (yellow pixels in the column below mirror 1 that the real beam never lights).
  const lit = await chrome.evaluate(cdp, `new Promise(function(res){ var best = 0, n = 0; var t = setInterval(function(){
      var c = document.querySelector('#lvStage canvas'); var x = document.createElement('canvas'); x.width = 880; x.height = 660;
      var cx = x.getContext('2d'); cx.drawImage(c, 0, 0, 880, 660);
      var hits = 0; for (var y = 260; y < 560; y += 6) { var d = cx.getImageData(62 + 4.5 * 84 - 3, y, 6, 1).data;
        for (var i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] > 150 && d[i + 2] < 190) hits++; }
      best = Math.max(best, hits); if (++n > 30) { clearInterval(t); res(best); } }, 90); })`);
  assert.ok(lit > 10, 'Laser Vault: the preview shows the new beam bouncing down to the door (' + lit + ' lit pixels)');
  ok('Laser Vault: a ring on mirror 1, a gliding copy of the block, and a preview beam bounce down to the door');

  await chrome.evaluate(cdp, "document.querySelector('#lvPalette [data-add=\"rotate_m0_r\"]').click(); 1");
  await chrome.sleep(600);
  let st = await chrome.evaluate(cdp, DIRECT_STATE(g));
  assert.ok(/fire/i.test(st.cue) && /Tap/.test(st.pointer), 'Laser Vault step 2: "' + st.cue + '" with a hand on Fire laser');
  const demoOff = await chrome.evaluate(cdp, "!document.querySelector('.tt-look').hidden");
  assert.ok(demoOff, 'Laser Vault step 2: the ring moves to the vault door');
  await chrome.evaluate(cdp, "document.querySelector('#lvPalette [data-add=\"fire_beam\"]').click(); 1");
  await chrome.sleep(600);
  st = await chrome.evaluate(cdp, DIRECT_STATE(g));
  const run = await chrome.evaluate(cdp, "(function(){ var t = ThinkaTutorial.targetElement(); return {kind: ThinkaTutorial.state().kind, run: !!t && t.id === 'lvRunBtn'}; })()");
  assert.ok(run.kind === 'run' && run.run && st.pointerNear, 'Laser Vault: then the spotlight moves to Run ' + JSON.stringify([run, st.cue]));
  await shot(cdp, 'cycle11-laservault-run.png');
  await chrome.evaluate(cdp, "document.getElementById('lvRunBtn').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 25000);
  await chrome.sleep(500);
  const won = await chrome.evaluate(cdp, `(function(){ var b = [].filter.call(document.querySelectorAll('button'), function(b){ var r = b.getBoundingClientRect(); return r.width > 0 && /next/i.test(b.textContent) && getComputedStyle(b).visibility !== 'hidden'; });
    var c = document.querySelector('.tt-coach');
    return {buttons: b.map(function(x){ return x.textContent.trim(); }), done: document.body.classList.contains('tt-level-done'), bubble: !!(c && !c.hidden),
      extras: ['.tt-pointer', '.tt-ring', '.tt-look', '.tt-ghost'].filter(function(q){ var e = document.querySelector(q); return e && !e.hidden && e.getBoundingClientRect().width > 0; })}; })()`);
  assert.deepStrictEqual(won.buttons.length, 1, 'Laser Vault win: exactly one Next button ' + JSON.stringify(won));
  assert.ok(!won.bubble, 'Laser Vault win: the win card cheers alone (no second "You did it!" bubble)');
  assert.deepStrictEqual(won.extras, [], 'Laser Vault win: no leftover pointer, ring or ghost beside the win card');
  await shot(cdp, 'cycle11-laservault-win.png');
  await chrome.evaluate(cdp, 'ThinkaTutorial.cancelAutoAdvance(); 1');
  await chrome.sleep(300);
  st = await chrome.evaluate(cdp, DIRECT_STATE(g));
  assert.ok(st.nextShown, 'Laser Vault: once the vault is open, the panel\'s Next Vault button comes back');
  await chrome.evaluate(cdp, 'ThinkaLaserVault.selectLevel(1); 1');
  await chrome.sleep(500);
  st = await chrome.evaluate(cdp, DIRECT_STATE(g));
  assert.ok(!st.nextShown, 'Laser Vault Level 2: Next hides again until that vault is open');
  ok('Laser Vault: tap, tap, Run, one Next button on the win card; the panel Next shows only after the win');
}

/** Later levels: the panel stays clear and "?" holds the longer level text. */
async function laterLevels(cdp, base) {
  const picks = [
    {g: DIRECT_GAMES[0], open: 'ThinkaLaserVault.selectLevel(2)', words: /plate/i},
    {g: DIRECT_GAMES[1], open: 'ThinkaPixelPet.selectLevel(1)', words: /./},
    {g: DIRECT_GAMES[10], extra: 'level=3', words: /./},
  ];
  for (const p of picks) {
    await seed(cdp, base);
    const page = p.extra ? Object.assign({}, p.g, {page: p.g.page.replace(/level=\d+/, p.extra)}) : p.g;
    await openDirect(cdp, base, page, 'autoadvance=0');
    if (p.open) { await chrome.evaluate(cdp, p.open + '; 1'); await chrome.sleep(600); }
    await chrome.evaluate(cdp, 'ThinkaTutorial.dismissMechanic && ThinkaTutorial.dismissMechanic(); 1');
    await chrome.sleep(300);
    const st = await chrome.evaluate(cdp, DIRECT_STATE(p.g));
    assert.deepStrictEqual(st.inPanel, [], p.g.name + ' later level: no goal or tip boxes in the panel');
    assert.deepStrictEqual(st.essays, [], p.g.name + ' later level: no sentences in the panel');
    const mission = await chrome.evaluate(cdp, `(function(){ var m = document.querySelector('.tt-mission'); var s = document.querySelector(${JSON.stringify(p.g.stage)});
      return {onStage: !!(m && s && s.contains(m) && m.offsetWidth > 0), text: m ? m.textContent.trim() : ''}; })()`);
    assert.ok(mission.onStage && mission.text.split(/\s+/).length <= 10, p.g.name + ' later level: one short goal line on the game screen ' + JSON.stringify(mission));
    await chrome.click(cdp, '#ttHelpBtn');
    await chrome.sleep(300);
    const help = await chrome.evaluate(cdp, 'ThinkaTutorial.helpState()');
    assert.ok(help.open && help.detail && p.words.test(help.detail), p.g.name + ' later level: "?" holds the level text ' + JSON.stringify(help));
    if (p.g.key === 'laservault') await shot(cdp, 'cycle11-laservault-help.png');
    await chrome.evaluate(cdp, 'ThinkaTutorial.closeHelp(); 1');
    ok(p.g.name + ': later levels keep one goal line on the game screen; "?" shows "' + help.detail.slice(0, 40) + '…"');
  }
}

/** The 3D Maze keeps its panel, minus the story line and the empty-box sentence. */
async function maze3dText(cdp, base) {
  await seed(cdp, base);
  await chrome.go(cdp, base + '/maze3d.html?level=4&gl=0&autoadvance=0');
  await chrome.waitFor(cdp, '!!window.ThinkaMaze3D', 15000);
  await chrome.sleep(800);
  const st = await chrome.evaluate(cdp, `(function(){ var s = document.getElementById('m3Story'); var e = document.querySelector('#m3Program .tt-empty');
    return {story: getComputedStyle(s).display, emptyText: e ? e.textContent.trim() : '', label: e ? e.getAttribute('aria-label') : '',
      subs: [].filter.call(document.querySelectorAll('.tt-step-sub'), function(x){ return getComputedStyle(x).display !== 'none'; }).length,
      chip: parseFloat(getComputedStyle(document.querySelector('#m3Palette > button')).fontSize)}; })()`);
  assert.deepStrictEqual([st.story, st.emptyText, st.subs], ['none', '', 0], '3D Maze: no story line, helper subtitle or empty-box sentence ' + JSON.stringify(st));
  assert.ok(st.label && st.chip >= 15, '3D Maze: screen readers still hear the empty box; block text stays 15px+');
  await shot(cdp, 'cycle11-maze3d-panel.png');
  ok('3D Maze: the left panel lost its story line and empty-box sentence; block text ' + st.chip + 'px');
}

function directStatic() {
  const js = fs.readFileSync(path.join(ROOT, 'common/thinka-tutorial.js'), 'utf8');
  assert.ok(/this\.direct = this\.opts\.direct !== false/.test(js), 'direct mode is the default for the coach');
  for (const f of ['maze-phaser.js', 'maze3d/game.js']) {
    assert.ok(/direct: false/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), f + ' keeps its own strip (2D Maze is being replaced; 3D Maze not redesigned)');
  }
  assert.ok(!/TEAL|'Make the beam teal'|beam gold/.test(fs.readFileSync(path.join(ROOT, 'laservault-phaser.js'), 'utf8')), 'Laser Vault uses basic colour words');
  ok('static: direct mode is the default; 2D and 3D Maze keep their strip; Laser Vault says green/yellow, not teal/gold');
}

async function directChecks(cdp, base) {
  directStatic();
  for (const g of DIRECT_GAMES) await directGame(cdp, base, g);
  await laserFlow(cdp, base);
  await laterLevels(cdp, base);
  await maze3dText(cdp, base);
}

async function main() {
  console.log('Cycle 11: drag labels + direct tutorials');
  if (!ONLY || ONLY === 'drag') dragStatic();
  const {server, base} = await startServer();
  let browser = null;
  try {
    browser = await chrome.launchChrome(W, H, GL_FLAGS);
    const cdp = browser.cdp;
    const errors = [];
    cdp.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(String((msg.params.exceptionDetails.exception || {}).description || msg.params.exceptionDetails.text).slice(0, 300));
      }
    });
    await seed(cdp, base);
    if (!ONLY || ONLY === 'drag') {
      for (const g of LIST_GAMES) await listGameDrag(cdp, base, g);
      for (const g of BLOCKLY_GAMES) await blocklyDrag(cdp, base, g);
    }
    if (!ONLY || ONLY === 'direct') await directChecks(cdp, base);
    assert.deepStrictEqual(errors, [], 'no page errors');
    ok('no page errors');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log('Cycle 11 checks passed (' + passed + ').');
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err && err.stack || err);
    process.exit(1);
  });
}
