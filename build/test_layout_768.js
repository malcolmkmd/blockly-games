#!/usr/bin/env node
/**
 * Grades 4–9 bench layout at 1366×768, plus a drag that lands.
 * Run: node build/test_layout_768.js
 */
'use strict';

const assert = require('assert');
const http = require('http');
const path = require('path');
const {spawn} = require('child_process');
const cdp = require('./chrome_cdp');
const basics = require('./basics_walk');

const ROOT = path.join(__dirname, '..');

function freePort() {
  return new Promise((resolve, reject) => {
    const server = http.createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close((err) => err ? reject(err) : resolve(port));
    });
  });
}

async function waitUp(port) {
  const start = Date.now();
  while (Date.now() - start < 8000) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get('http://127.0.0.1:' + port + '/lesson-play.html', (res) => {
          res.resume();
          if (res.statusCode === 200) resolve();
          else reject(new Error('status ' + res.statusCode));
        });
        req.on('error', reject);
      });
      return;
    } catch (err) {
      await cdp.sleep(40);
    }
  }
  throw new Error('lesson page did not start');
}

async function main() {
  const port = await freePort();
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: path.join(ROOT, 'appengine'),
    stdio: 'ignore',
  });
  let chrome = null;
  try {
    await waitUp(port);
    chrome = await cdp.launchChrome(1366, 768);
    const browser = chrome.cdp;
    await cdp.setViewport(browser, 1366, 768);
    await cdp.go(browser, 'http://127.0.0.1:' + port + '/lesson-play.html?week=1&grade=5&fast=1&stay=1');
    // Week 1 opens on Knowing Your Computer, with no page scroll either.
    await cdp.waitFor(browser, `document.querySelector('.kc-app') && document.querySelector('.kc-care')`);
    const edu = await cdp.evaluate(browser, `({h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth})`);
    assert.deepStrictEqual(edu, {h: 768, w: 1366}, 'Knowing Your Computer fits 1366x768');
    await basics.pass(cdp, browser);
    await cdp.waitFor(browser, `document.querySelector('.bn-app') && document.querySelector('[data-screw]')`);
    const layout = await cdp.evaluate(browser, `(function(){
      var nodes = document.querySelectorAll('[data-critical]');
      var bad = [];
      for (var i = 0; i < nodes.length; i++) {
        var box = nodes[i].getBoundingClientRect();
        if (box.bottom > 769 || box.right > 1367 || box.width < 2) bad.push(nodes[i].className);
      }
      return {bad: bad, next: document.getElementById('xpNext') && !document.getElementById('xpNext').hidden};
    })()`);
    assert.deepStrictEqual(layout.bad, []);
    assert.strictEqual(layout.next, false);

    const landed = await cdp.evaluate(browser, `(function(){
      var screw = document.querySelector('[data-screw]');
      var tray = document.querySelector('.bn-tray');
      var a = screw.getBoundingClientRect();
      var b = tray.getBoundingClientRect();
      screw.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, clientX: a.left + 8, clientY: a.top + 8, pointerId: 1}));
      screw.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, clientX: b.left + 20, clientY: b.top + 20, pointerId: 1}));
      screw.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, clientX: b.left + 20, clientY: b.top + 20, pointerId: 1}));
      return tray.querySelectorAll('.bn-screw, circle').length + (screw.getAttribute('data-gone') === '1' ? 1 : 0);
    })()`);
    assert.ok(landed >= 1, 'drag should land on the tray');
    console.log('layout 768 passed');
  } finally {
    if (chrome) await chrome.close();
    server.kill('SIGKILL');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
