/**
 * Drive the Grades 1–3 Week 1 Phaser hunt (lessons/computer-phaser.js) in
 * headless Chromium with real mouse events on the canvas. Positions come
 * from ThinkaComputerPhaser.debug(), which maps the scene's targets to page
 * pixels. Shared by test_phaser.js, test_lessons_play.js and test_ux_flow.js.
 */
'use strict';

const chrome = require('./chrome_cdp');

async function mouse(cdp, type, x, y, buttons) {
  await cdp.send('Input.dispatchMouseEvent', {type: type, x: x, y: y, button: 'left', buttons: buttons, clickCount: 1});
}

async function tapAt(cdp, p) {
  await mouse(cdp, 'mouseMoved', p.x, p.y, 0);
  await mouse(cdp, 'mousePressed', p.x, p.y, 1);
  await chrome.sleep(30);
  await mouse(cdp, 'mouseReleased', p.x, p.y, 0);
  await chrome.sleep(80);
}

async function dragFromTo(cdp, a, b, onMid) {
  await mouse(cdp, 'mouseMoved', a.x, a.y, 0);
  await mouse(cdp, 'mousePressed', a.x, a.y, 1);
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    await mouse(cdp, 'mouseMoved', Math.round(a.x + (b.x - a.x) * i / steps),
        Math.round(a.y + (b.y - a.y) * i / steps), 1);
    await chrome.sleep(20);
  }
  if (onMid) await onMid();
  await mouse(cdp, 'mouseReleased', b.x, b.y, 0);
  await chrome.sleep(120);
}

function info(cdp) {
  return chrome.evaluate(cdp, 'window.ThinkaComputerPhaser ? ThinkaComputerPhaser.debug() : null');
}

/**
 * Wait until round n is mounted and drawn, then return debug(). Round 1
 * opens on the Workshop Hunt teaching card (Teach → then Question) unless
 * fast=1; press its button the way a child does.
 */
async function waitRound(cdp, n, timeout) {
  await chrome.waitFor(cdp, `(function(){
    if (window.ThinkaPlayer && ThinkaPlayer.teachState && ThinkaPlayer.teachState().open) {
      document.getElementById('xpTeachGo').click();
      return false;
    }
    var d = window.ThinkaComputerPhaser && ThinkaComputerPhaser.debug();
    var root = document.getElementById('xpRoot');
    return !!(d && d.ready && d.round === ${n} && root && root.getAttribute('data-scene') === 'hunt${n}');
  })()`, timeout || 15000);
  return info(cdp);
}

/** Solve the round on screen. how: 'drag' or 'tap' (drag rounds only). */
async function solve(cdp, d, how) {
  const t = d.targets;
  if (d.type === 'drag') {
    const tile = t['tile-' + d.answer];
    if (how === 'tap') {
      await tapAt(cdp, tile);
      await tapAt(cdp, t.slot);
    } else {
      await dragFromTo(cdp, tile, t.slot);
    }
    return;
  }
  await tapAt(cdp, t[d.answer]);
}

/** Play all ten rounds (alternating drag and tap-tap on drag rounds). */
async function playHunt(cdp, opts) {
  opts = opts || {};
  for (let round = 1; round <= 10; round++) {
    const d = await waitRound(cdp, round);
    await solve(cdp, d, round % 2 ? 'drag' : 'tap');
    if (opts.eachRound) await opts.eachRound(round, d);
    if (round < 10) {
      await chrome.waitFor(cdp, "!document.getElementById('xpNext').hidden", 8000);
      await chrome.click(cdp, '#xpNext');
    }
  }
  await chrome.waitFor(cdp, "localStorage.getItem('thinkaLesson_t1w1_exercise') === '1'", 10000);
}

module.exports = {mouse, tapAt, dragFromTo, info, waitRound, solve, playHunt};
