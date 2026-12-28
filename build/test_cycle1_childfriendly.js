#!/usr/bin/env node
/**
 * Cycle 1 child-friendly checks (Thinka Bot, gentle copy, readable labels,
 * no spoiler hints).
 *
 * Source checks (no browser):
 *   - every page that loads common/thinka-tutorial.js also loads
 *     common/thinka-bot.js (before it) and common/thinka-bot.css, and the
 *     offline ZIP packer keeps both files;
 *   - no child-visible "crash", "wrong", "error" or "fail" in the student
 *     games' strings, game pages or Blockly game messages;
 *   - shared coach / nudge / win labels are 14px or more;
 *   - Farm Bot Level 8 does not print the full answer, and no Level 2+ hint
 *     in the six Wave 3-4 games spells out a block-by-block solution (each
 *     level now has 3 hints, Cycle 5: build/test_cycle5_hints.js).
 *
 * Browser checks at 1366x768 (Farm Bot, Puzzle Warm-Up, Maze Worlds):
 *   - the coach strip shows the real Thinka Bot SVG pointing (tb--point),
 *     not the emoji, and falls back to the emoji when thinka-bot.js is missing;
 *   - a missed run (Farm Bot) and a mismatched piece (Puzzle: "Not quite!")
 *     show the jacaranda nudge with Thinka Bot encouraging (tb--encourage),
 *     gentle words and no red;
 *   - a win shows the card with Thinka Bot cheering (tb--cheer / tb--proud);
 *   - Farm Bot Level 8's Hint opens Thinka Bot's hint bubble with a guiding
 *     question, not the answer;
 *   - zero page scroll throughout.
 * With THINKA_SHOTS set, saves cycle1-coach-bot.png, cycle1-nudge-bot.png,
 * cycle1-win-bot.png, cycle1-farmbot-l8-hint.png and cycle1-labels.png.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle1_childfriendly.js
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
const W = 1366;
const H = 768;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain'
};
const HARSH = /\bcrash(?:es|ed|ing)?\b|\bwrong\b|\berror\b|\bfail(?:ed|s|ure)?\b/i;

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}

function read(rel) {
  return fs.readFileSync(path.join(REPO, rel), 'utf8');
}

/** Quoted string literals with a space in them (child copy, not keys). */
function copyStrings(src) {
  src = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
  const out = [];
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  let m;
  while ((m = re.exec(src))) {
    const s = m[1] || m[2] || m[3] || '';
    if (!/\s/.test(s) && !/[!?]$/.test(s)) continue;     // keys like 'mount-failed'
    if (/^[.#][\w\s.,>:#()-]*$/.test(s)) continue;        // CSS selectors
    out.push(s);
  }
  return out;
}

function sourceChecks() {
  console.log('Source checks:');
  // 1. Thinka Bot files on every tutorial page, and in the offline ZIP.
  const pages = fs.readdirSync(ROOT).filter((f) => /\.html$/.test(f))
      .filter((f) => /common\/thinka-tutorial\.js/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  assert.ok(pages.length >= 15, 'found the tutorial pages: ' + pages.join(', '));
  for (const f of pages) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const bot = html.indexOf('common/thinka-bot.js');
    const tut = html.indexOf('common/thinka-tutorial.js');
    assert.ok(bot !== -1 && bot < tut, f + ' loads thinka-bot.js before thinka-tutorial.js');
    assert.ok(/common\/thinka-bot\.css/.test(html), f + ' links thinka-bot.css');
  }
  assert.ok(/@import url\("thinka-bot\.css"\)/.test(read('appengine/common/common.css')), 'common.css still imports thinka-bot.css');
  const pack = read('build/pack_offline.sh');
  assert.ok(/cp -R appengine\/\. "\$GAMES\/"/.test(pack) && !/thinka-bot/.test(pack), 'pack_offline.sh copies appengine/ and keeps thinka-bot.{js,css}');
  ok(pages.length + ' tutorial pages load thinka-bot.js + thinka-bot.css; the offline packer keeps them');

  // 2. Gentle copy: no harsh words in child-visible strings.
  const sources = fs.readdirSync(ROOT).filter((f) => /-phaser\.js$/.test(f)).map((f) => 'appengine/' + f)
      .concat(['appengine/arcade/src/levels.js', 'appengine/arcade/src/main.js',
        'appengine/common/thinka-tutorial.js', 'appengine/common/thinka-blocks.js']);
  const hits = [];
  for (const rel of sources) {
    for (const s of copyStrings(read(rel))) {
      if (HARSH.test(s)) hits.push(rel + ': ' + s.slice(0, 120));
    }
  }
  assert.deepStrictEqual(hits, [], 'harsh words in student game copy');
  const gamePages = ['maze', 'turtle', 'bird', 'puzzle', 'pond-tutor', 'trafficboss', 'codebreaker', 'farmbot',
    'botfactory', 'laservault', 'pixelpet', 'rhythmrunner', 'robosoccer', 'beatlab', 'movie2', 'arcade'];
  for (const n of gamePages) {
    const text = read('appengine/' + n + '.html').replace(/<style[\s\S]*?<\/style>/g, '')
        .replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]*>/g, ' ');
    assert.ok(!HARSH.test(text), n + '.html has no harsh words: ' + (text.match(HARSH) || [''])[0]);
  }
  const msgs = JSON.parse(read('messages.json'));
  for (const key of ['Puzzle.error1', 'Puzzle.error2', 'Puzzle.tryAgain', 'Maze.explainDebug2', 'Pond.helpText5']) {
    assert.ok(msgs[key] && !HARSH.test(msgs[key].msg), key + ' is gentle: ' + (msgs[key] && msgs[key].msg));
  }
  const tb = require('../appengine/trafficboss-phaser.js').LEVELS;
  assert.ok(!/crash/i.test(tb[5].title + tb[5].goal), 'Traffic Boss L6 title/goal are gentle');
  const cb = require('../appengine/codebreaker-phaser.js').LEVELS;
  assert.ok(!/wrong/i.test(cb[3].title + cb[3].goal), 'Code Breaker L4 title/goal are gentle');
  const bf = require('../appengine/botfactory-phaser.js').LEVELS;
  assert.ok(!/wrong/i.test(bf[7].title + bf[7].goal), 'Bot Factory L8 title/goal are gentle');
  ok('no "Crash!" / "wrong" / "error" / "fail" in student game copy, pages or Blockly messages (' + sources.length + ' sources)');

  // 3. Readable labels in the shared coach / nudge / win / block styles.
  for (const rel of ['appengine/common/thinka-tutorial.css', 'appengine/common/thinka-blocks.css']) {
    const css = read(rel);
    const small = [];
    css.replace(/([^{}]+)\{([^}]*)\}/g, (all, sel, body) => {
      const m = body.match(/font-size:\s*([\d.]+)px/);
      if (m && Number(m[1]) < 14) small.push(sel.trim() + ' ' + m[1] + 'px');
      return all;
    });
    // Left small on purpose: the decorative ▶ play pill and ⋮⋮ drag grip, and
    // the "New block!" card's mini picture (13px words, 12px block chips),
    // which keeps the card inside its 44-68px cap (build/test_tutorial.js).
    const allowed = small.filter((s) => !/tt-run--go::before|\.tb-grip|\.tt-mech-diagram|\.tt-dg-block/.test(s));
    assert.deepStrictEqual(allowed, [], rel + ' labels under 14px');
  }
  assert.ok(!/fontSize = '1[0-3]px'/.test(read('appengine/farmbot-phaser.js')), 'Farm Bot inline hint is 14px+');
  ok('shared coach, nudge, win card and block labels are 14px or more (▶, grip and the mini block picture excepted)');

  // 4. No spoiler hints.
  const fb = require('../appengine/farmbot-phaser.js').LEVELS;
  const hintSay = (h) => (typeof h === 'string' ? h : (h && h.say) || '');
  for (const h of fb[7].hints) {
    const t = hintSay(h);
    assert.ok(!/Repeat \d times/i.test(t) && !/\[/.test(t) && !(/Move forward/.test(t) && /Plant seed/.test(t)),
        'Farm Bot L8 hint gives the full answer: ' + t);
  }
  const l8 = hintSay(fb[7].hints[0]);
  assert.ok(/\?/.test(l8), 'Farm Bot L8 hint asks the child a question: ' + l8);
  for (const g of ['farmbot', 'trafficboss', 'botfactory', 'codebreaker', 'pixelpet', 'rhythmrunner']) {
    require('../appengine/' + g + '-phaser.js').LEVELS.forEach((lv, i) => {
      if (i === 0) return;   // Level 1: the coach walks every step anyway.
      assert.strictEqual((lv.hints || []).length, 3, g + ' L' + (i + 1) + ' has 3 hints');
      for (const h of lv.hints.map(hintSay)) {
        const quoted = (h.match(/["“][^"”]+["”]/g) || []).length;
        const arrows = (h.match(/→/g) || []).length;
        assert.ok(quoted < 2 && arrows < 2 && !/\[/.test(h), g + ' L' + (i + 1) + ' hint spells out the blocks: ' + h);
      }
    });
  }
  ok('Farm Bot L8 hint is a guiding question; no Level 2+ hint in 6 games lists the block-by-block answer');
}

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

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');if(t)t.style.display='none';})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

/** The bot inside a slot: pose, size, emoji fallback and page scroll. */
function botInfo(cdp, sel) {
  return chrome.evaluate(cdp, `(function(){
    var host = document.querySelector(${JSON.stringify(sel)});
    var svg = host ? host.querySelector('svg.tb') : null;
    var r = svg ? svg.getBoundingClientRect() : null;
    var de = document.documentElement;
    return {host: !!host, svg: !!svg, pose: svg ? (svg.getAttribute('class') || '') : '',
      text: host ? host.textContent : '', w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0,
      top: r ? Math.round(r.top) : 0, bottom: r ? Math.round(r.bottom) : 0, left: r ? Math.round(r.left) : 0,
      right: r ? Math.round(r.right) : 0, sw: de.scrollWidth, sh: de.scrollHeight};
  })()`);
}

function assertBot(b, tag, poses, minH, maxH) {
  assert.ok(b.host && b.svg, tag + ': real Thinka Bot SVG ' + JSON.stringify(b));
  assert.ok(poses.some((p) => b.pose.indexOf('tb--' + p) !== -1), tag + ': pose ' + poses.join('/') + ' ' + JSON.stringify(b));
  assert.ok(b.text.indexOf('\uD83E\uDD16') === -1, tag + ': no 🤖 emoji left');
  assert.ok(b.h >= minH && b.h <= maxH, tag + ': bot is ' + b.h + 'px tall (' + minH + '-' + maxH + ')');
  assert.ok(b.top >= 0 && b.bottom <= H && b.left >= 0 && b.right <= W, tag + ': bot on screen ' + JSON.stringify(b));
  assert.ok(b.sw <= W && b.sh <= H, tag + ': zero page scroll ' + b.sw + 'x' + b.sh);
}

async function gotoFarm(cdp, base, q) {
  await chrome.go(cdp, base + '/farmbot.html' + (q || ''));
  await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!window.ThinkaFarmBot && !!document.getElementById("fbRunBtn")', 20000);
  await chrome.sleep(900);
}

async function browserChecks(cdp, base) {
  console.log('Browser checks (1366x768):');
  // Coach strip: Thinka Bot points the way on Level 1.
  await gotoFarm(cdp, base);
  await chrome.waitFor(cdp, '!!document.querySelector(".tt-coach:not([hidden])")', 8000);
  let b = await botInfo(cdp, '.tt-coach:not([hidden]) .tt-coach-bot');
  assertBot(b, 'Farm Bot coach strip', ['point'], 34, 56);
  const strip = await chrome.evaluate(cdp, `(function(){var s=document.querySelector('.tt-coach:not([hidden])');var r=s.getBoundingClientRect();
    var say=s.querySelector('.tt-coach-say');return {h:Math.round(r.height),top:Math.round(r.top),bottom:Math.round(r.bottom),
    kicker:parseFloat(getComputedStyle(s.querySelector('.tt-coach-kicker')).fontSize),say:say.textContent};})()`);
  assert.ok(strip.h <= 72, 'coach strip stays light (' + strip.h + 'px)');
  assert.ok(b.top >= strip.top - 1 && b.bottom <= strip.bottom + 1, 'Thinka Bot sits inside the strip ' + JSON.stringify([b, strip]));
  assert.ok(strip.kicker >= 14, 'coach kicker is ' + strip.kicker + 'px');
  assert.ok(strip.say && strip.say.length <= 90, 'coach line stays short: ' + strip.say);
  await shot(cdp, 'cycle1-coach-bot.png');
  // A wrong block: the detour turns the bot thoughtful, never sad.
  await chrome.evaluate(cdp, 'document.querySelector(\'#fbPalette [data-add="plant"]\').click()');
  await chrome.sleep(700);
  b = await botInfo(cdp, '.tt-coach:not([hidden]) .tt-coach-bot');
  assert.ok(/tb--think/.test(b.pose), 'detour: Thinka Bot thinks ' + JSON.stringify(b));
  ok('coach strip: real Thinka Bot (point, ' + b.h + 'px) in a ' + strip.h + 'px strip; thinks on a detour; no emoji, no scroll');

  // Failure nudge on Level 2: Thinka Bot encourages, gentle words, no red.
  await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(1)');
  await chrome.sleep(500);
  await chrome.evaluate(cdp, 'document.querySelector(\'#fbPalette [data-add="drive"]\').click()');
  await chrome.sleep(200);
  await chrome.evaluate(cdp, "document.getElementById('fbRunBtn').click()");
  await chrome.waitFor(cdp, '!!ThinkaTutorial.runState().nudge && !document.querySelector(".tt-nudge").hidden', 15000);
  await chrome.sleep(400);
  b = await botInfo(cdp, '.tt-nudge .tt-nudge-bot');
  assertBot(b, 'Farm Bot failure nudge', ['encourage', 'think'], 30, 50);
  const nudge = await chrome.evaluate(cdp, `(function(){var n=document.querySelector('.tt-nudge');var cols=[];
    [n].concat([].slice.call(n.querySelectorAll('*'))).forEach(function(e){var cs=getComputedStyle(e);cols.push(cs.color,cs.backgroundColor,cs.borderTopColor);});
    return {text:n.textContent,title:parseFloat(getComputedStyle(n.querySelector('.tt-nudge-title')).fontSize),
      tip:parseFloat(getComputedStyle(n.querySelector('.tt-nudge-tip')).fontSize),cols:cols};})()`);
  assert.ok(!HARSH.test(nudge.text), 'nudge words are gentle: ' + nudge.text);
  assert.ok(nudge.title >= 14 && nudge.tip >= 14, 'nudge text is 14px+ ' + JSON.stringify([nudge.title, nudge.tip]));
  const red = nudge.cols.filter((c) => {
    const m = String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
    return m && !(m[4] !== undefined && Number(m[4]) === 0) && Number(m[1]) > 180 && Number(m[2]) < 90 && Number(m[3]) < 90;
  });
  assert.deepStrictEqual(red, [], 'nudge never red');
  ok('Farm Bot failure nudge: Thinka Bot encourages (' + b.pose.replace('tb ', '') + '), "' + nudge.text.slice(0, 50) + '…", no red');

  // Puzzle: a piece in the wrong slot says "Not quite!" with Thinka Bot.
  await chrome.go(cdp, base + '/puzzle.html');
  await chrome.waitFor(cdp, '!!(window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready)', 20000);
  await chrome.sleep(600);
  await chrome.evaluate(cdp, 'ThinkaPuzzlePhaser.current.triggerWrong()');
  await chrome.sleep(500);
  b = await botInfo(cdp, '.tt-nudge:not([hidden]) .tt-nudge-bot');
  assertBot(b, 'Puzzle failure nudge', ['encourage', 'think'], 30, 50);
  const pz = await chrome.evaluate(cdp, "document.querySelector('.tt-nudge .tt-nudge-title').textContent");
  assert.ok(/^Not quite! /.test(pz) && !HARSH.test(pz), 'Puzzle nudge is gentle: ' + pz);
  await shot(cdp, 'cycle1-nudge-bot.png');
  ok('Puzzle failure nudge: "' + pz.slice(0, 52) + '…" with Thinka Bot encouraging');

  // Win card: Thinka Bot cheers (no countdown so the card stays put).
  await gotoFarm(cdp, base, '?autoadvance=0');
  await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(1)');
  await chrome.sleep(400);
  await chrome.evaluate(cdp, "ThinkaFarmBot.loadSolution(); document.getElementById('fbRunBtn').click()");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  await chrome.sleep(1000);
  b = await botInfo(cdp, '.tt-win:not([hidden]) .tt-win-bot');
  assertBot(b, 'Farm Bot win card', ['cheer', 'proud'], 44, 72);
  const win = await chrome.evaluate(cdp, `(function(){var c=document.querySelector('.tt-win');var r=c.getBoundingClientRect();
    return {h:Math.round(r.height),top:Math.round(r.top),bottom:Math.round(r.bottom),cheer:c.querySelector('.tt-win-cheer').textContent,
      text:parseFloat(getComputedStyle(c.querySelector('.tt-win-text')).fontSize)};})()`);
  assert.ok(b.top >= win.top - 10 && b.bottom <= win.bottom + 2, 'Thinka Bot sits on the win card ' + JSON.stringify([b, win]));
  assert.ok(win.h <= 90 && win.bottom <= H && win.text >= 14, 'win card stays compact and readable ' + JSON.stringify(win));
  await shot(cdp, 'cycle1-win-bot.png');
  ok('win card: Thinka Bot cheers (' + b.pose.replace('tb ', '') + ', ' + b.h + 'px) beside "' + win.cheer + '"');

  // Farm Bot Level 8 Hint: a guiding question, not the answer.
  await gotoFarm(cdp, base);
  await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(7)');
  await chrome.sleep(600);
  await chrome.evaluate(cdp, "document.getElementById('fbHintBtn').click()");
  await chrome.sleep(300);
  const hint = await chrome.evaluate(cdp, `(function(){var f=document.querySelector('.tt-hb-text');var de=document.documentElement;
    return {text:f?f.textContent:'',label:ThinkaTutorial.hintState().label,cut:f?f.scrollHeight>f.clientHeight+1:true,sh:de.scrollHeight,sw:de.scrollWidth};})()`);
  assert.ok(hint.label === 'Hint 1 of 3' && /\?/.test(hint.text), 'L8 shows the hint: ' + JSON.stringify(hint));
  assert.ok(!/Repeat \d times/i.test(hint.text) && !/\[/.test(hint.text), 'L8 hint is not the answer: ' + hint.text);
  assert.ok(!hint.cut && hint.sh <= H && hint.sw <= W, 'L8 hint fits with zero scroll ' + JSON.stringify(hint));
  await shot(cdp, 'cycle1-farmbot-l8-hint.png');
  ok('Farm Bot L8 Hint: "' + hint.text.trim().slice(0, 70) + '…"');

  // Emoji fallback when thinka-bot.js is missing.
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs', {urls: ['*thinka-bot.js*']});
  await gotoFarm(cdp, base);
  await chrome.waitFor(cdp, '!!document.querySelector(".tt-coach:not([hidden])")', 8000);
  const fb = await chrome.evaluate(cdp, `(function(){var h=document.querySelector('.tt-coach-bot');
    return {tb:!!window.ThinkaBot,svg:!!h.querySelector('svg'),text:h.textContent};})()`);
  await cdp.send('Network.setBlockedURLs', {urls: []});
  assert.ok(!fb.tb && !fb.svg && fb.text === '\uD83E\uDD16', 'without thinka-bot.js the coach keeps the emoji ' + JSON.stringify(fb));
  ok('without thinka-bot.js the coach falls back to the 🤖 emoji');

  // Readable labels on a Blockly-side game (Maze Worlds header + status card).
  await chrome.go(cdp, base + '/maze.html');
  await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!document.querySelector("#mwLevelBar button")', 20000);
  await chrome.sleep(1500);
  const lab = await chrome.evaluate(cdp, `(function(){
    function fs(sel){var e=document.querySelector(sel);return e?parseFloat(getComputedStyle(e).fontSize):0;}
    var de=document.documentElement, hdr=document.querySelector('#mazeWorldsShell header');
    var over=[].slice.call(hdr.querySelectorAll('button,a,strong')).filter(function(e){return e.scrollWidth>e.clientWidth+1;}).length;
    var bot=document.querySelector('.tt-coach-bot svg.tb');
    return {pill:fs('#mwLevelBar button'),world:fs('#mwWorldBar button'),chips:fs('#mwGoalChips'),prompt:fs('#mwPrompt'),
      kicker:fs('.tt-coach-kicker'),over:over,hdrH:Math.round(hdr.getBoundingClientRect().height),bot:!!bot,sw:de.scrollWidth,sh:de.scrollHeight};})()`);
  assert.ok(lab.pill >= 14 && lab.world >= 14 && lab.chips >= 14 && lab.prompt >= 14 && lab.kicker >= 14, 'Maze labels 14px+ ' + JSON.stringify(lab));
  assert.ok(lab.over === 0 && lab.hdrH <= 56 && lab.sw <= W && lab.sh <= H, 'Maze header fits, zero scroll ' + JSON.stringify(lab));
  assert.ok(lab.bot, 'Maze coach shows the real Thinka Bot');
  await shot(cdp, 'cycle1-labels.png');
  ok('Maze Worlds labels 14px+ (levels, worlds, goal chips, prompt, coach) in a ' + lab.hdrH + 'px header, zero scroll');

  const errs = await chrome.evaluate(cdp, 'window.__errs || []');
  assert.deepStrictEqual(errs, [], 'page errors: ' + errs.join(' | '));
}

async function main() {
  console.log('Cycle 1 child-friendly: Thinka Bot, gentle copy, readable labels, no spoiler hints');
  sourceChecks();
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
    await browserChecks(cdp, base);
    console.log('PASS: cycle 1 child-friendly (' + passed + ' checks)');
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
