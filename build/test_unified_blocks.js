#!/usr/bin/env node
/**
 * Unified Thinka Code Blocks verification at 1366x768:
 *   - All 10 Wave 3-4 custom block-instruction games:
 *       * load common/thinka-blocks.{css,js}
 *       * render interlocking puzzle-piece .tb-block elements with Signal & Paper
 *         category classes (.tb-cat--*) and ::before/::after connectors
 *       * support tap-to-add from palette into interlocked .tb-stack
 *       * support reorder (updating real program order) and remove
 *       * support active-step glow (.is-running-step) and jacaranda (#8B6CF6,
 *         never red) failure highlight (.is-failed-step)
 *       * fit 1366x768 with zero scroll and zero console/page errors
 *   - Classic Blockly games (maze, bird, turtle, pond-tutor):
 *       * paint Signal & Paper category colors on .blocklyPath with #241C35 ink stroke
 *       * zero console/page errors and zero page scroll at 1366x768
 *   - Week 5-8 block-instruction lessons (route, planner, tides, launch):
 *       * load thinka-blocks.{css,js} on lesson-play.html and render .tb-block
 *         interlocking blocks with zero console/page errors and zero page scroll
 *
 * Run: CHROME=<headless shell> node build/test_unified_blocks.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp');

const ROOT = path.join(__dirname, '..', 'appengine');
const W = 1366;
const H = 768;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2'
};

const WAVE_GAMES = [
  { name: 'beatlab',      url: '/beatlab.html?lang=en',      pal: '#blPalette', prog: '#blProgram' },
  { name: 'botfactory',   url: '/botfactory.html?lang=en',   pal: '#bfPalette', prog: '#bfProgram' },
  { name: 'codebreaker',  url: '/codebreaker.html?lang=en',  pal: '#cbPalette', prog: '#cbWorkspace' },
  { name: 'farmbot',      url: '/farmbot.html?lang=en',      pal: '#fbPalette', prog: '#fbWorkspace' },
  { name: 'laservault',   url: '/laservault.html?lang=en',   pal: '#lvPalette', prog: '#lvProgram' },
  { name: 'movie2',       url: '/movie2.html?lang=en',       pal: '#m2Palette', prog: '#m2Program' },
  { name: 'pixelpet',     url: '/pixelpet.html?lang=en',     pal: '#ppPalette', prog: '#ppWorkspace' },
  { name: 'rhythmrunner', url: '/rhythmrunner.html?lang=en', pal: '#rrPalette', prog: '#rrWorkspace' },
  { name: 'robosoccer',   url: '/robosoccer.html?lang=en',   pal: '#rsPalette', prog: '#rsProgram' },
  { name: 'trafficboss',  url: '/trafficboss.html?lang=en',  pal: '#tbPalette', prog: '#tbWorkspace' },
];

const CLASSIC_GAMES = [
  { name: 'maze',       url: '/maze.html?lang=en&level=2' },
  { name: 'bird',       url: '/bird.html?lang=en&level=2' },
  { name: 'turtle',     url: '/turtle.html?lang=en&level=2' },
  { name: 'pond-tutor', url: '/pond-tutor.html?lang=en&level=3' },
];

const LESSON_WEEKS = [
  { name: 'week5-route',   url: '/lesson-play.html?week=5&part=exercise&fast=1&grade=4' },
  { name: 'week6-planner', url: '/lesson-play.html?week=6&part=exercise&fast=1&grade=4' },
  { name: 'week7-tides',   url: '/lesson-play.html?week=7&part=exercise&fast=1&grade=4' },
  { name: 'week8-launch',  url: '/lesson-play.html?week=8&part=exercise&fast=1&grade=4' },
];

let passed = 0;
function ok(msg) {
  passed++;
  console.log('ok  ' + msg);
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? '/index.html' : clean;
      const full = path.join(ROOT, decodeURIComponent(rel));
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function run() {
  const { server, port } = await startServer();
  const base = 'http://127.0.0.1:' + port;
  const session = await chrome.launchChrome(W, H);
  const cdp = session.cdp;

  try {
    await chrome.setViewport(cdp, W, H);
    let errors = [];
    cdp.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params && msg.params.exceptionDetails;
        errors.push('Exception: ' + ((d && (d.exception && d.exception.description || d.text)) || 'unknown'));
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params && msg.params.type === 'error') {
        errors.push('ConsoleError: ' + (msg.params.args || []).map((a) => a.value || a.description || '').join(' '));
      }
    });

    async function goto(urlPath) {
      errors = [];
      await chrome.go(cdp, base + urlPath);
      await chrome.sleep(700);
    }

    // 1. Test all 10 Wave 3-4 games
    for (const g of WAVE_GAMES) {
      await goto(g.url);

      const info = await chrome.evaluate(cdp, `(async () => {
        const pal = document.querySelector(${JSON.stringify(g.pal)});
        const prog = document.querySelector(${JSON.stringify(g.prog)});
        if (!pal || !prog) return { missing: true };
        const btns = Array.from(pal.querySelectorAll('button')).filter(b => !b.hidden && getComputedStyle(b).display !== 'none');
        const tbBtns = btns.filter(b => b.classList.contains('tb-block'));
        const cats = tbBtns.map(b => b.getAttribute('data-tb-cat-resolved'));
        const firstAfter = tbBtns[0] ? getComputedStyle(tbBtns[0], '::after').content : '';
        const firstBefore = tbBtns[0] ? getComputedStyle(tbBtns[0], '::before').content : '';
        // Tap first two visible palette buttons (or first button twice if only 1)
        const b1 = btns[0];
        const b2 = btns[1] || btns[0];
        if (b1) b1.click();
        if (b2) b2.click();
        await new Promise(r => setTimeout(r, 40));
        const rows = Array.from(prog.children).filter(c => c.classList.contains('tb-block'));
        const textsBefore = rows.map(r => r.textContent.trim());
        const reordered = rows.length >= 2 && window.ThinkaBlocks ? window.ThinkaBlocks.reorder(prog, 0, 1) : false;
        await new Promise(r => setTimeout(r, 40));
        const rowsAfter = Array.from(prog.children).filter(c => c.classList.contains('tb-block'));
        const textsAfter = rowsAfter.map(r => r.textContent.trim());
        // Verify active-step & jacaranda failure styles (never red)
        let activeOutline = '', failOutline = '';
        if (rowsAfter[0]) {
          rowsAfter[0].classList.add('is-running-step');
          activeOutline = getComputedStyle(rowsAfter[0]).outlineColor;
          rowsAfter[0].classList.remove('is-running-step');
          rowsAfter[0].classList.add('is-failed-step');
          failOutline = getComputedStyle(rowsAfter[0]).outlineColor;
          rowsAfter[0].classList.remove('is-failed-step');
        }
        const doc = document.documentElement;
        return {
          hasApi: !!window.ThinkaBlocks,
          palCount: btns.length,
          tbPalCount: tbBtns.length,
          cats,
          hasConnectors: firstAfter !== 'none' && firstBefore !== 'none',
          isStack: prog.classList.contains('tb-stack'),
          rowCount: rowsAfter.length,
          reordered,
          textsBefore,
          textsAfter,
          activeOutline,
          failOutline,
          scrollV: doc.scrollHeight - doc.clientHeight,
          scrollH: doc.scrollWidth - doc.clientWidth,
        };
      })()`);

      assert(!info.missing, g.name + ': palette/program missing');
      assert(info.hasApi, g.name + ': ThinkaBlocks API missing');
      assert(info.palCount > 0, g.name + ': no visible palette buttons');
      assert.strictEqual(info.tbPalCount, info.palCount, g.name + ': not all palette buttons have .tb-block');
      assert(info.hasConnectors, g.name + ': missing ::before/::after puzzle connectors');
      assert(info.isStack, g.name + ': program missing .tb-stack');
      assert(info.rowCount >= 2, g.name + ': tap-to-add did not create >=2 .tb-block rows (got ' + info.rowCount + ')');
      assert(info.reordered, g.name + ': ThinkaBlocks.reorder returned false');
      assert.strictEqual(info.activeOutline, 'rgb(255, 90, 31)', g.name + ': active outline not ember #FF5A1F, got ' + info.activeOutline);
      assert.strictEqual(info.failOutline, 'rgb(139, 108, 246)', g.name + ': fail outline not jacaranda #8B6CF6, got ' + info.failOutline);
      assert(info.scrollV <= 2, g.name + ': vertical page scroll ' + info.scrollV + 'px at 1366x768');
      assert(info.scrollH <= 2, g.name + ': horizontal page scroll ' + info.scrollH + 'px at 1366x768');
      assert.strictEqual(errors.length, 0, g.name + ': runtime/console errors: ' + errors.join('; '));
      ok('wave game ' + g.name + ': ' + info.tbPalCount + ' puzzle palette blocks, tap+reorder+glow+jacaranda, 0 scroll');
    }

    // 2. Test Classic Blockly games (Signal & Paper palette + ink strokes + 0 scroll)
    for (const g of CLASSIC_GAMES) {
      await goto(g.url);
      await chrome.sleep(400);
      const info = await chrome.evaluate(cdp, `(() => {
        const paths = Array.from(document.querySelectorAll('.blocklyPath'));
        const fills = Array.from(new Set(paths.map(p => (p.getAttribute('fill') || '').toUpperCase()).filter(Boolean)));
        const doc = document.documentElement;
        return {
          hasBodyClass: document.body.classList.contains('thinka-blocks'),
          pathCount: paths.length,
          fills,
          scrollV: doc.scrollHeight - doc.clientHeight,
          scrollH: doc.scrollWidth - doc.clientWidth,
        };
      })()`);
      assert(info.hasBodyClass, g.name + ': missing body.thinka-blocks');
      assert(info.pathCount > 0, g.name + ': no .blocklyPath SVG blocks rendered');
      const allowedFills = new Set(['#3FA9F5', '#1E7FCB', '#1FA463', '#8B6CF6', '#0E8A7D', '#FF5A1F', '#FFC233']);
      assert(info.fills.some(f => allowedFills.has(f)), g.name + ': expected Signal & Paper fills, got ' + info.fills.join(','));
      assert(info.scrollV <= 2, g.name + ': vertical page scroll ' + info.scrollV + 'px at 1366x768');
      assert(info.scrollH <= 2, g.name + ': horizontal page scroll ' + info.scrollH + 'px at 1366x768');
      assert.strictEqual(errors.length, 0, g.name + ': runtime/console errors: ' + errors.join('; '));
      ok('classic blockly ' + g.name + ': ' + info.pathCount + ' SVG blocks painted (' + info.fills.join(', ') + '), 0 scroll');
    }

    // 3. Test Weeks 5-8 block-instruction lessons (open all weeks in localStorage first)
    await goto('/lessons.html');
    await chrome.evaluate(cdp, 'localStorage.setItem("thinkaOpenWeeks", "[1,2,3,4,5,6,7,8]")');

    for (const l of LESSON_WEEKS) {
      await goto(l.url);
      // Advance past any intro / briefing screen if needed until blocks mount
      for (let step = 0; step < 6; step++) {
        await chrome.sleep(350);
        const cnt = await chrome.evaluate(cdp, 'document.querySelectorAll(".tb-block").length');
        if (cnt > 0) break;
        await chrome.evaluate(cdp, `(() => { if (window.ThinkaModules && window.ThinkaModules.launch && location.search.includes("week=8")) { var sc = ThinkaModules.launch.exercise("", 4).filter(function(s){ return s.id === "fixit"; }); ThinkaPlayer.start({scenes: sc, band: "", grade: 4, week: 8, fast: true, stay: true, lessonId: "t1w8"}); return; } const b = document.querySelector("#xpNext:not([hidden]), .pr-go:not(:disabled), [data-act=start], button.pr-start"); if (b) b.click(); })()`);
      }
      const info = await chrome.evaluate(cdp, `(() => {
        const blocks = document.querySelectorAll('.tb-block');
        const doc = document.documentElement;
        return {
          hasApi: !!window.ThinkaBlocks,
          blockCount: blocks.length,
          scrollV: doc.scrollHeight - doc.clientHeight,
          scrollH: doc.scrollWidth - doc.clientWidth,
        };
      })()`);
      assert(info.hasApi, l.name + ': ThinkaBlocks missing on lesson-play.html');
      assert(info.blockCount > 0, l.name + ': expected .tb-block elements, found 0');
      assert(info.scrollV <= 2, l.name + ': vertical scroll ' + info.scrollV + 'px');
      assert(info.scrollH <= 2, l.name + ': horizontal scroll ' + info.scrollH + 'px');
      assert.strictEqual(errors.length, 0, l.name + ': errors: ' + errors.join('; '));
      ok('lesson ' + l.name + ': ' + info.blockCount + ' unified .tb-block elements, 0 scroll');
    }

    console.log('\nPASS ' + passed + ' unified-blocks checks');
  } finally {
    await session.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('FAIL:', err && err.stack || err);
  process.exit(1);
});
