#!/usr/bin/env node
/**
 * Cycle 3 checks: the Bright Toybox theme and the upgraded student art.
 *
 * Source checks (no browser):
 *   - theme mechanism: common/thinka-themes.css defines html[data-theme="toybox"]
 *     with the Direction 1 tokens and is imported by the token file; every
 *     student page sets data-theme="toybox"; the Teacher Dashboard (live.html)
 *     and teacher tools do not;
 *   - upgraded art: Thinka Bot SVG is the toy art (data-art="toybox",
 *     cream head + coral body); Games page cards use the illustrated
 *     games/art/*.svg banners and every banner is a local SVG;
 *   - offline: no external URLs or web fonts in the theme CSS, student pages
 *     or banners.
 *
 * Browser checks at 1366x768 (static server, every request stays local):
 *   - toybox tokens are live on Home, Games, Lessons and a game (buttercream
 *     canvas, coral/teal button tokens), Teacher Dashboard keeps Signal & Paper;
 *   - the toy Thinka Bot renders in the coach strip, the failure nudge and the
 *     win card;
 *   - nudges / mistake feedback never use red;
 *   - zero scroll on Home, Games (two categories), Lessons, lesson player,
 *     Maze Worlds, Puzzle and Farm Bot.
 *
 * Run: CHROME=… node build/test_cycle3_toybox.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const chrome = require('./chrome_cdp');

const REPO = path.join(__dirname, '..');
const ROOT = path.join(REPO, 'appengine');
const W = 1366;
const H = 768;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain'
};
const STUDENT_PAGES = ['index.html', 'games.html', 'lessons.html', 'lesson-play.html', 'maze.html',
  'puzzle.html', 'farmbot.html', 'bird.html', 'turtle.html', 'arcade.html', 'keys.html', 'reboot.html',
  'beatlab.html', 'codebreaker.html', 'laservault.html', 'trafficboss.html', 'botfactory.html',
  'pixelpet.html', 'rhythmrunner.html', 'robosoccer.html', 'movie2.html', 'pond-tutor.html', 'pond-duck.html'];
const TEACHER_PAGES = ['live.html'];

let passed = 0;
function ok(msg) { passed++; console.log('ok  ' + msg); }
function read(rel) { return fs.readFileSync(path.join(REPO, rel), 'utf8'); }

function externalRefs(text) {
  const hits = [];
  const re = /(https?:)?\/\/[^\s"')]+/g;
  let m;
  while ((m = re.exec(text))) {
    const u = m[0];
    if (/^https?:\/\//.test(u) && !/^https?:\/\/(www\.)?w3\.org\//.test(u)) hits.push(u);
  }
  if (/@import\s+url\(\s*["']?https?:/i.test(text) || /fonts\.googleapis/.test(text)) hits.push('web font');
  return hits;
}

function sourceChecks() {
  console.log('Source checks:');
  const themes = read('appengine/common/thinka-themes.css');
  assert.match(themes, /html\[data-theme="toybox"\]\s*\{/, 'toybox theme block');
  for (const tok of ['--toy-cream: #FFF8E8', '--toy-coral: #FF6F5C', '--toy-teal: #1DB7A6', '--toy-sun: #FFC83D',
    '--toy-plum: #4B2C60', '--toy-card: #FFFDF8', '--canvas:', '--go-fill:', '--play-fill:', '--oops: var(--toy-violet)']) {
    assert.ok(themes.indexOf(tok) !== -1, 'toybox token missing: ' + tok);
  }
  assert.match(read('appengine/common/thinka-tokens.css'), /@import url\("thinka-themes\.css"\)/, 'tokens import themes');
  ok('thinka-themes.css defines the Bright Toybox tokens under html[data-theme="toybox"] and is loaded by the token file');

  for (const p of STUDENT_PAGES) {
    assert.match(read('appengine/' + p), /<html[^>]*\sdata-theme="toybox"/, p + ' sets data-theme="toybox"');
  }
  for (const p of TEACHER_PAGES) {
    assert.doesNotMatch(read('appengine/' + p), /data-theme=/, p + ' (Teacher Dashboard) stays unthemed');
  }
  assert.strictEqual(read('appengine/live.html'), require('child_process').execSync('git show HEAD:appengine/live.html', {cwd: REPO}).toString(), 'live.html unchanged');
  ok('all ' + STUDENT_PAGES.length + ' student pages default to data-theme="toybox"; Teacher Dashboard live.html is unchanged and unthemed');

  const bot = read('appengine/common/thinka-bot.js');
  assert.match(bot, /data-art="toybox"/, 'Thinka Bot uses the toy art');
  assert.match(bot, /--bot-body, #FF6F5C/, 'Thinka Bot body is toy coral');
  assert.match(bot, /--bot-head, #FFF6E6/, 'Thinka Bot head is toy cream');
  for (const pose of ['idle', 'asleep', 'wave', 'point', 'think', 'hint', 'bump', 'encourage', 'cheer', 'proud']) {
    assert.ok(bot.indexOf(pose) !== -1, 'pose ' + pose);
  }
  ok('Thinka Bot is the cream-and-coral toy art (data-art="toybox") with all ten poses');

  const games = read('appengine/games.html');
  const banners = fs.readdirSync(path.join(ROOT, 'games', 'art')).filter((f) => f.endsWith('.svg'));
  const cards = (games.match(/class="thinka-card gm-card/g) || []).length;
  const used = (games.match(/src="games\/art\/[a-z0-9-]+\.svg"/g) || []).length;
  assert.strictEqual(cards, 20, '20 game cards');
  assert.ok(used >= 20, 'every card has a banner (' + used + ')');
  for (const f of banners) {
    const svg = read('appengine/games/art/' + f);
    assert.match(svg, /^<svg[\s>]/, f + ' is SVG');
    assert.deepStrictEqual(externalRefs(svg), [], f + ' has no external refs');
  }
  for (const m of games.match(/src="games\/art\/[a-z0-9-]+\.svg"/g)) {
    const f = m.slice(5, -1);
    assert.ok(fs.existsSync(path.join(ROOT, f)), 'banner exists: ' + f);
  }
  ok('Games page: ' + cards + ' cards use ' + banners.length + ' local illustrated toybox banners');

  const files = ['appengine/common/thinka-themes.css', 'appengine/common/thinka-tokens.css', 'appengine/common/thinka-bot.js']
    .concat(STUDENT_PAGES.map((p) => 'appengine/' + p));
  for (const f of files) assert.deepStrictEqual(externalRefs(read(f)), [], f + ' external refs');
  ok('offline: no external URLs or web fonts in theme CSS, Thinka Bot or student pages');
}

function startStaticServer() {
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

async function seed(cdp, base, js) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear();' + (js || '') + ';1');
}

const THEME_JS = `(function(){
  var cs = getComputedStyle(document.documentElement);
  var d = document.documentElement, b = document.body;
  return {theme: d.getAttribute('data-theme'), coral: cs.getPropertyValue('--toy-coral').trim(),
    teal: cs.getPropertyValue('--toy-teal').trim(), cream: cs.getPropertyValue('--toy-cream').trim(),
    oops: cs.getPropertyValue('--oops').trim(), bg: getComputedStyle(b).backgroundImage + ' ' + getComputedStyle(b).backgroundColor,
    sw: Math.max(d.scrollWidth, b.scrollWidth), sh: Math.max(d.scrollHeight, b.scrollHeight)};
})()`;

function isRed(c) {
  const m = String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
  return !!(m && !(m[4] !== undefined && Number(m[4]) === 0) && Number(m[1]) > 180 && Number(m[2]) < 90 && Number(m[3]) < 90);
}

async function browserChecks(cdp, base) {
  console.log('Browser checks (1366x768):');
  const unlocked = "localStorage.setItem('thinkaLesson_t1w1_explainer','1');localStorage.setItem('thinkaLesson_t1w1_exercise','1')";
  const pages = [
    ['Home', '/index.html', ''],
    ['Games', '/games.html', unlocked],
    ['Lessons', '/lessons.html', ''],
    ['Lesson player', '/lesson-play.html?week=1&module=computer&band=foundation&fast=1&stay=1', ''],
    ['Maze Worlds', '/maze.html?level=1', ''],
    ['Puzzle Warm-Up', '/puzzle.html', ''],
    ['Farm Bot', '/farmbot.html', ''],
  ];
  for (const [name, url, js] of pages) {
    await seed(cdp, base, js);
    await chrome.go(cdp, base + url);
    await chrome.sleep(2200);
    const t = await chrome.evaluate(cdp, THEME_JS);
    assert.strictEqual(t.theme, 'toybox', name + ' theme ' + JSON.stringify(t));
    assert.strictEqual(t.coral.toUpperCase(), '#FF6F5C', name + ' coral token ' + t.coral);
    assert.strictEqual(t.teal.toUpperCase(), '#1DB7A6', name + ' teal token ' + t.teal);
    assert.strictEqual(t.cream.toUpperCase(), '#FFF8E8', name + ' cream token ' + t.cream);
    assert.ok(t.sw <= W && t.sh <= H, name + ' zero scroll at 1366x768: ' + t.sw + 'x' + t.sh);
  }
  ok('Home, Games, Lessons, lesson player, Maze Worlds, Puzzle and Farm Bot run the toybox tokens with zero scroll');

  // Games page: second category also fits.
  await seed(cdp, base, unlocked);
  await chrome.go(cdp, base + '/games.html');
  await chrome.sleep(1500);
  await chrome.evaluate(cdp, "(function(){var p=document.getElementById('pill-logic'); if(p) p.click(); return 1;})()");
  await chrome.sleep(600);
  let t = await chrome.evaluate(cdp, THEME_JS);
  const cat = await chrome.evaluate(cdp, "document.body.getAttribute('data-cat')");
  assert.ok(t.sw <= W && t.sh <= H, 'Games second category zero scroll: ' + t.sw + 'x' + t.sh);
  const art = await chrome.evaluate(cdp, `(function(){var imgs=[].slice.call(document.querySelectorAll('#cat-logic img.gm-art'));
    return imgs.map(function(i){return {src:i.getAttribute('src'), ok:i.complete && i.naturalWidth>0};});})()`);
  assert.ok(art.length >= 5 && art.every((a) => a.ok && /^games\/art\//.test(a.src)), 'Logic banners load ' + JSON.stringify(art));
  ok('Games page second category (' + cat + '): illustrated banners load, zero scroll');

  // Teacher Dashboard keeps Signal & Paper.
  await chrome.go(cdp, base + '/live.html');
  await chrome.sleep(1200);
  t = await chrome.evaluate(cdp, THEME_JS);
  assert.strictEqual(t.theme, null, 'live.html has no data-theme');
  assert.strictEqual(t.coral, '', 'live.html has no toybox tokens');
  ok('Teacher Dashboard (live.html) keeps the simple Signal & Paper look');

  // Thinka Bot toy art in coach strip, nudge and win card.
  const botSel = (sel) => `(function(){var h=document.querySelector('${sel}'); var s=h && h.querySelector('svg');
    return s ? {art:s.getAttribute('data-art'), cls:s.getAttribute('class'), html:s.outerHTML.length} : null;})()`;
  await seed(cdp, base, '');
  await chrome.go(cdp, base + '/farmbot.html?autoadvance=0');
  await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!window.ThinkaFarmBot && !!document.getElementById("fbRunBtn")', 20000);
  await chrome.sleep(1200);
  let b = await chrome.evaluate(cdp, botSel('.tt-coach:not([hidden]) .tt-coach-bot'));
  assert.ok(b && b.art === 'toybox', 'coach strip toy bot ' + JSON.stringify(b));
  ok('coach strip shows the toy Thinka Bot (' + b.cls + ')');

  await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(1)');
  await chrome.sleep(500);
  await chrome.evaluate(cdp, 'document.querySelector(\'#fbPalette [data-add="drive"]\').click()');
  await chrome.sleep(200);
  await chrome.evaluate(cdp, "document.getElementById('fbRunBtn').click()");
  await chrome.waitFor(cdp, '!!document.querySelector(".tt-nudge") && !document.querySelector(".tt-nudge").hidden', 15000);
  await chrome.sleep(500);
  b = await chrome.evaluate(cdp, botSel('.tt-nudge .tt-nudge-bot'));
  assert.ok(b && b.art === 'toybox', 'nudge toy bot ' + JSON.stringify(b));
  const cols = await chrome.evaluate(cdp, `(function(){var out=[];
    ['.tt-nudge', '.tt-coach.is-detour', '.fb-feedback.retry'].forEach(function(sel){
      [].slice.call(document.querySelectorAll(sel)).forEach(function(n){
        [n].concat([].slice.call(n.querySelectorAll('*'))).forEach(function(e){var cs=getComputedStyle(e);
          out.push(cs.color, cs.backgroundColor, cs.borderTopColor, cs.borderBottomColor);});});});
    return out;})()`);
  assert.deepStrictEqual(cols.filter(isRed), [], 'nudge / mistake feedback never red');
  ok('failure nudge shows the toy Thinka Bot; nudge and mistake feedback use no red (' + cols.length + ' colours checked)');

  await chrome.go(cdp, base + '/farmbot.html?autoadvance=0');
  await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!window.ThinkaFarmBot && !!document.getElementById("fbRunBtn")', 20000);
  await chrome.sleep(900);
  await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(1)');
  await chrome.sleep(400);
  await chrome.evaluate(cdp, "ThinkaFarmBot.loadSolution(); document.getElementById('fbRunBtn').click()");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  await chrome.sleep(1000);
  b = await chrome.evaluate(cdp, botSel('.tt-win:not([hidden]) .tt-win-bot'));
  assert.ok(b && b.art === 'toybox', 'win card toy bot ' + JSON.stringify(b));
  t = await chrome.evaluate(cdp, THEME_JS);
  assert.ok(t.sw <= W && t.sh <= H, 'win card zero scroll');
  ok('win card shows the toy Thinka Bot (' + b.cls + '), zero scroll');
}

async function main() {
  console.log('Cycle 3: Bright Toybox theme and upgraded student art');
  sourceChecks();
  const {server, base} = await startStaticServer();
  const proc = await chrome.launchChrome(W, H);
  const cdp = proc.cdp;
  const offsite = [];
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request.url;
      if (!/^(data:|blob:|about:)/.test(url) && url.indexOf(base + '/') !== 0) offsite.push(url);
    }
  });
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await chrome.setViewport(cdp, W, H);
    await browserChecks(cdp, base);
    assert.deepStrictEqual(offsite, [], 'every request stays on the local server (offline)');
    ok('offline: every browser request stayed on the local server');
    console.log('PASS: cycle 3 Bright Toybox (' + passed + ' checks)');
  } finally {
    await proc.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

