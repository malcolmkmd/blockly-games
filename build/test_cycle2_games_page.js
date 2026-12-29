#!/usr/bin/env node
/**
 * Cycle 2 child-friendly checks: a dedicated, grouped Games page and one
 * clear button per student screen.
 *
 * Source checks (no browser):
 *   - appengine/games.html: four groups (Clicks & Keys, Logic & Puzzles,
 *     Bots & Loops, Create & Code), 20 game cards (Thinka Quest moved to its own home in Cycle 15), each card a single link
 *     with exactly one CTA (no nested links or buttons), the old card ids
 *     (card-, stars-, progress-, progress-label-) kept, local files only;
 *   - Home (index.html) and Lessons (lessons.html) list no games: one link
 *     each to games.html;
 *   - the offline packer copies games.html and games/ (no src/ folder);
 *   - no student Skip / "Not now" / "Maybe later" buttons; Arcade, Keys and
 *     Reboot result cards have no competing second button; the shared win
 *     card hides Replay (Cycle 4: the final card's one button is "What's next →").
 *
 * Browser checks at 1366x768 on a static server (offline, every request
 * stays on the local server):
 *   - Games page locked: "Lesson first" card, "Go to this week's lesson",
 *     Teacher pass with a masked, non-form, autocomplete-off code box; a
 *     wrong code stays locked (purple, never red); the teacher code opens it
 *     for the week (thinkaHubPass_t1w1), and it stays open on reload;
 *     Teacher view and a finished lesson open it too;
 *   - Games page open: group pills switch one group at a time, every group
 *     fits with zero scroll, cards show progress (bar, "N of M levels",
 *     stars) and one Start / Continue / Play again action that matches it;
 *   - Home shows the lesson and one "Games →" link (locked / open state),
 *     no game cards; Lessons has one Games link; a game's "← Games" lands
 *     on the Games page;
 *   - Maze explainer: one Next button (no Skip, no Back); win card: one
 *     "Next level →" button.
 * With THINKA_SHOTS set, saves cycle2-games-page.png, cycle2-home-lessons.png,
 * cycle2-games-category.png, cycle2-games-locked.png, cycle2-single-cta.png
 * and cycle2-maze-explainer.png.
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle2_games_page.js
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
const GROUPS = {
  clicks: ['arcade', 'keys', 'puzzle', 'reboot', 'race'],
  logic: ['maze', 'laservault', 'codebreaker', 'trafficboss', 'pixelpet'],
  bots: ['bird', 'farmbot', 'botfactory', 'robosoccer', 'pond-tutor', 'pond-duck'],
  create: ['turtle', 'movie', 'music', 'rhythmrunner'],
};

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  \u2713 ' + msg);
}

function read(rel) {
  return fs.readFileSync(path.join(REPO, rel), 'utf8');
}

function stripComments(src) {
  return src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
}

// ---------------------------------------------------------------------------

function sourceChecks() {
  console.log('Source checks:');
  const games = read('appengine/games.html');
  // 1. Groups and cards.
  for (const [cat, apps] of Object.entries(GROUPS)) {
    assert.ok(new RegExp('id="pill-' + cat + '"').test(games), 'pill for ' + cat);
    const start = games.indexOf('id="cat-' + cat + '"');
    assert.ok(start !== -1, 'panel for ' + cat);
    const end = games.indexOf('</section>', start);
    const panel = games.slice(start, end);
    for (const app of apps) {
      for (const id of ['card-', 'stars-', 'progress-', 'progress-label-', 'cta-']) {
        assert.ok(panel.indexOf('id="' + id + app + '"') !== -1, cat + ' has #' + id + app);
      }
    }
    assert.strictEqual((panel.match(/class="thinka-card gm-card/g) || []).length, apps.length, cat + ' card count');
  }
  const cards = games.match(/<a class="thinka-card gm-card[\s\S]*?<\/a>/g) || [];
  assert.strictEqual(cards.length, 20, 'twenty game cards (Thinka Quest has its own home since Cycle 15)');
  for (const card of cards) {
    const inner = card.replace(/^<a\b[^>]*>/, '').replace(/<\/a>$/, '');
    assert.ok(!/<a\b|<button\b/.test(inner), 'a card holds no second link or button: ' + card.slice(0, 80));
    assert.strictEqual((inner.match(/class="gm-cta"/g) || []).length, 1, 'one CTA per card');
  }
  for (const label of ['Clicks &amp; Keys', 'Logic &amp; Puzzles', 'Bots &amp; Loops', 'Create &amp; Code']) {
    assert.ok(games.indexOf(label) !== -1, label);
  }
  const external = stripComments(games).match(/(?:src|href)="(?:https?:)?\/\/[^"]+"/g) || [];
  assert.deepStrictEqual(external, [], 'games.html loads local files only');
  assert.ok(/index\/hub\.js/.test(games) && /games\/games\.js/.test(games), 'games.html shares hub.js and adds games.js');
  assert.ok(!/type="password"|<form\b/.test(stripComments(games)), 'no password field and no form on the Games page');
  ok('games.html: 4 groups, 20 cards, one CTA each, old card ids kept, local files only, no form / password field');

  // 2. Home and Lessons no longer stack games.
  const index = read('appengine/index.html');
  assert.ok(!/class="thinka-card|id="hubGames"|id="thinkaPractice"|id="thinkaGames"|Practice games|Free play/.test(index),
      'index.html has no game shelves');
  assert.strictEqual((index.match(/href="games\.html"/g) || []).length, 1, 'index.html has one Games link');
  const lessons = read('appengine/lessons.html');
  assert.ok(!/thinka-card/.test(lessons), 'lessons.html lists no games');
  assert.strictEqual((lessons.match(/href="games\.html"/g) || []).length, 1, 'lessons.html has one Games link');
  ok('Home and Lessons list no games, just one link each to games.html');

  // 3. Build and offline pack.
  const make = read('Makefile');
  assert.ok(/^\tnode build\/test_cycle2_games_page\.js$/m.test(make), 'make test runs this file');
  const pack = read('build/pack_offline.sh');
  assert.ok(/cp -R appengine\/\. "\$GAMES\/"/.test(pack), 'pack copies appengine/');
  assert.ok(!fs.existsSync(path.join(ROOT, 'games', 'src')), 'games/ has no src/ (the packer drops src folders)');
  ok('make test runs this check; the offline pack copies games.html and games/');

  // 4. No Skip / Not now, and no competing second button on result cards.
  const student = fs.readdirSync(ROOT).filter((f) => /\.html$/.test(f) &&
      !/^(live|report|projector|teacher|facilitator|class)\.html$/.test(f)).map((f) => 'appengine/' + f)
      .concat(fs.readdirSync(ROOT).filter((f) => /-phaser\.js$/.test(f)).map((f) => 'appengine/' + f))
      .concat(['appengine/maze/src/explain.js', 'appengine/maze/src/html.js', 'appengine/arcade/src/main.js',
        'appengine/arcade/src/html.js', 'appengine/keys/src/main.js', 'appengine/keys/src/html.js',
        'appengine/reboot/main.js', 'appengine/common/thinka-tutorial.js', 'appengine/common/thinka_bonus.js',
        'appengine/lessons/player.js', 'appengine/games/games.js', 'appengine/index/hub.js']);
  const skip = [];
  for (const rel of student) {
    const src = stripComments(read(rel));
    const re = />\s*Skip\b[^<]*<|['"`]Skip( (it|this|tour|intro))?['"`]\s*[,)}\]]?\s*(?!\])|\bid=\\?["']\w*Skip\w*["']|['"`](Not now|Maybe later|No thanks)['"`]/g;
    let m;
    while ((m = re.exec(src))) {
      // Quiz answer lists (e.g. ['Plan', 'Guess', 'Skip']) are content, not buttons.
      const around = src.slice(Math.max(0, m.index - 40), m.index + 20);
      if (/\[[^\]]*'Skip'\s*\]/.test(around)) continue;
      skip.push(rel + ': ' + m[0].trim());
    }
  }
  assert.deepStrictEqual(skip, [], 'Skip / Not now / Maybe later buttons on student screens');
  for (const rel of ['appengine/arcade/src/main.js', 'appengine/keys/src/main.js']) {
    const extra = (read(rel).match(/secondary:\s*'[^']+'/g) || []);
    assert.deepStrictEqual(extra, [], rel + ': result cards have one button');
  }
  assert.ok(!/jobAgain/.test(read('appengine/reboot/main.js')), 'Reboot job card has one button');
  const tut = read('appengine/common/thinka-tutorial.js');
  // Cycle 4: the final card's one button is "What's next →", so Replay never shows.
  assert.ok(/c\.__replay\.hidden = true;/.test(tut), 'win card: Replay never competes with the one button');
  ok('no Skip / Not now / Maybe later on student screens (' + student.length + ' files); Arcade, Keys, Reboot and the win card show one button');
}

// ---------------------------------------------------------------------------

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

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');if(t)t.style.display='none';})()");
  await chrome.sleep(150);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

/** Fresh storage, then seed it (robots.txt is text/plain on this origin). */
async function seed(cdp, base, js) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear();' + (js || '') + ';1');
}

async function openGames(cdp, base, query, ready) {
  await chrome.go(cdp, base + '/games.html' + (query || ''));
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') && document.body.getAttribute('data-cat')" +
      (ready ? ' && (' + ready + ')' : ''), 10000);
  await chrome.sleep(300);
}

function pageState(cdp) {
  return chrome.evaluate(cdp, `(function(){
    function shown(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; }
    var de = document.documentElement;
    return {
      hub: document.body.getAttribute('data-hub'),
      open: document.body.getAttribute('data-hub-open'),
      cat: document.body.getAttribute('data-cat'),
      lock: shown(document.getElementById('hubLock')),
      games: shown(document.getElementById('hubGames')),
      pills: shown(document.getElementById('gamesPills')),
      chip: (document.getElementById('hubOpenChip') || {}).textContent || '',
      sh: de.scrollHeight, sw: de.scrollWidth,
      skip: Array.prototype.filter.call(document.querySelectorAll('button, a, [role="button"]'), function(b) {
        return shown(b) && /^\\s*(skip|not now|maybe later|no thanks)\\b/i.test(b.textContent);
      }).length,
      errs: window.__errs || []
    };
  })()`);
}

/** Every visible card in the open group: its one action, labels and fit. */
function cardAudit(cdp) {
  return chrome.evaluate(cdp, `(function(){
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('.gm-card'), function(card) {
      var r = card.getBoundingClientRect();
      if (r.width < 1) return;
      var actions = Array.prototype.filter.call(card.querySelectorAll('a, button, [role="button"], .gm-cta'), function(el) {
        return el.getBoundingClientRect().width > 0;
      });
      var cta = card.querySelector('.gm-cta');
      var name = card.querySelector('.thinka-card-name');
      var label = card.querySelector('.thinka-card-progress-label');
      var blurb = card.querySelector('.gm-blurb');
      var stars = card.querySelector('.thinka-stars');
      function px(el) { return parseFloat(getComputedStyle(el).fontSize); }
      function cut(el) { return el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis' ? el.id || el.className : ''; }
      out.push({
        id: card.id, app: card.getAttribute('data-app'), state: card.getAttribute('data-state'),
        done: Number(card.getAttribute('data-done')), total: Number(card.getAttribute('data-total')),
        actions: actions.length, cta: cta.textContent, label: label.textContent, name: name.textContent,
        fonts: [px(name), px(blurb), px(label), px(cta)],
        starsShown: stars.getBoundingClientRect().width > 0, starsLit: stars.querySelectorAll('i.is-lit').length,
        bar: parseFloat(card.querySelector('.thinka-card-progress-bar').style.width) || 0,
        box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
        ctaBox: (function(){ var c = cta.getBoundingClientRect(); return [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)]; })(),
        nameBox: (function(){ var c = name.getBoundingClientRect(); return [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)]; })(),
        cut: [cut(cta), cut(blurb)].filter(Boolean)
      });
    });
    return out;
  })()`);
}

function assertCards(cards, tag) {
  for (const c of cards) {
    assert.strictEqual(c.actions, 1, tag + ' ' + c.id + ': exactly one visible action (the CTA) ' + JSON.stringify(c));
    assert.ok(/^(Start|Continue|Play again)$/.test(c.cta), tag + ' ' + c.id + ': CTA says Start / Continue / Play again: ' + c.cta);
    const want = c.state === 'done' ? 'Play again' : (c.state === 'going' ? 'Continue' : 'Start');
    assert.strictEqual(c.cta, want, tag + ' ' + c.id + ': CTA matches progress (' + c.state + ')');
    assert.ok(c.fonts.every((f) => f >= 14), tag + ' ' + c.id + ': text 14px+ ' + c.fonts);
    assert.ok(c.box[0] >= 0 && c.box[2] <= W && c.box[1] >= 0 && c.box[3] <= H, tag + ' ' + c.id + ': card on screen ' + c.box);
    assert.ok(c.ctaBox[0] >= c.box[0] && c.ctaBox[2] <= c.box[2] && c.ctaBox[3] <= c.box[3], tag + ' ' + c.id + ': CTA inside its card');
    assert.ok(c.nameBox[2] <= c.ctaBox[0] + 1 || c.nameBox[3] <= c.ctaBox[1] + 1, tag + ' ' + c.id + ': name and CTA do not overlap');
    assert.deepStrictEqual(c.cut, [], tag + ' ' + c.id + ': no cut-off text');
    if (c.state === 'fresh') {
      assert.strictEqual(c.label, 'Not tried yet', tag + ' ' + c.id);
    }
  }
}

async function codeBoxOk(cdp, selector) {
  const box = await chrome.evaluate(cdp, `(function(){
    var el = document.querySelector(${JSON.stringify(selector)});
    return {type: el.type, auto: el.getAttribute('autocomplete'), form: !!el.closest('form'), op: el.hasAttribute('data-1p-ignore'),
      lp: el.getAttribute('data-lpignore'), mask: getComputedStyle(el).webkitTextSecurity,
      passwords: document.querySelectorAll('input[type=password]').length};
  })()`);
  assert.deepStrictEqual(box, {type: 'text', auto: 'off', form: false, op: true, lp: 'true', mask: 'disc', passwords: 0},
      'the Teacher pass code box never offers to save a password');
}

async function typeInto(cdp, selector, text) {
  await chrome.evaluate(cdp, `(function(){var c=document.querySelector(${JSON.stringify(selector)});c.focus();c.value='';return 1;})()`);
  await cdp.send('Input.insertText', {text: text});
  await chrome.sleep(60);
}

// ---------------------------------------------------------------------------

async function lockChecks(cdp, base) {
  // Locked: lesson first.
  await seed(cdp, base, '');
  await openGames(cdp, base, '', "document.body.getAttribute('data-hub') === 'locked'");
  let s = await pageState(cdp);
  assert.strictEqual(s.hub, 'locked');
  assert.ok(s.lock && !s.games && !s.pills, 'locked: lock card only, no game cards, no pills ' + JSON.stringify(s));
  assert.ok(s.sh <= H + 1 && s.sw <= W + 1, 'locked Games page fits 1366x768: ' + s.sw + 'x' + s.sh);
  assert.strictEqual(s.skip, 0);
  const lock = await chrome.evaluate(cdp, `({
    title: document.getElementById('hubLockTitle').textContent,
    sub: document.getElementById('hubLockSub').textContent,
    go: document.getElementById('gamesLessonGo').getAttribute('href'),
    goText: document.getElementById('gamesLessonGo').textContent,
    bot: !!document.querySelector('#gamesLockBot svg.tb'),
    facilitator: /facilitator/i.test(document.body.innerText)
  })`);
  assert.strictEqual(lock.title, 'Lesson first');
  assert.strictEqual(lock.sub, 'Then the games open.');
  assert.match(lock.go, /^lesson-play\.html\?week=1&band=foundation/, 'the one way forward is this week\'s lesson');
  assert.strictEqual(lock.bot, true, 'Thinka Bot points at the lesson button');
  assert.strictEqual(lock.facilitator, false, 'students only ever see "Teacher"');
  await shot(cdp, 'cycle2-games-locked.png');
  ok('locked Games page: "Lesson first — Then the games open.", one "' + lock.goText + '" button, Teacher pass, no pills, zero scroll');

  // Teacher pass: wrong code stays locked, the teacher code opens it.
  await chrome.click(cdp, '#hubPassOpen');
  await chrome.waitFor(cdp, "!document.getElementById('hubPassForm').hidden", 4000);
  await codeBoxOk(cdp, '#hubPassCode');
  await typeInto(cdp, '#hubPassCode', 'nope');
  await chrome.click(cdp, '#hubPassGo');
  await chrome.sleep(200);
  const wrong = await chrome.evaluate(cdp, "({msg: document.getElementById('hubPassMsg').textContent, color: getComputedStyle(document.getElementById('hubPassMsg')).color, hub: document.body.getAttribute('data-hub')})");
  assert.match(wrong.msg, /Try again/);
  assert.strictEqual(wrong.hub, 'locked', 'a wrong code keeps the games locked');
  const m = wrong.color.match(/\d+/g).map(Number);
  assert.ok(!(m[0] > 180 && m[1] < 90 && m[2] < 90), 'the retry message is never red: ' + wrong.color);
  const s0 = await pageState(cdp);
  assert.ok(s0.sh <= H + 1, 'the open code box still fits: ' + s0.sh);
  await typeInto(cdp, '#hubPassCode', 'thinka');
  await chrome.click(cdp, '#hubPassGo');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open'", 4000);
  s = await pageState(cdp);
  assert.strictEqual(s.open, 'code');
  assert.ok(!s.lock && s.games && s.pills, 'open: cards and pills show ' + JSON.stringify(s));
  assert.match(s.chip, /Teacher pass · games open/);
  assert.strictEqual(await chrome.evaluate(cdp, "localStorage.getItem('thinkaHubPass_t1w1')"), '1', 'the pass is saved for this week');
  await openGames(cdp, base, '', "document.body.getAttribute('data-hub') === 'open'");
  assert.strictEqual((await pageState(cdp)).open, 'code', 'still open after a reload');
  ok('Teacher pass on the Games page: masked text box (no form, no autofill); wrong code stays locked (not red); "thinka" opens it for the week');

  // Teacher view and a finished lesson open it too, exactly like the hub.
  await seed(cdp, base, "sessionStorage.setItem('thinkaTeacherHub','1')");
  await openGames(cdp, base, '', "document.body.getAttribute('data-hub') === 'open'");
  s = await pageState(cdp);
  assert.strictEqual(s.open, 'teacher');
  assert.match(s.chip, /Teacher view · all games open/);
  await seed(cdp, base, "localStorage.setItem('thinkaLesson_t1w1_explainer','1');localStorage.setItem('thinkaLesson_t1w1_exercise','1')");
  await openGames(cdp, base, '', "document.body.getAttribute('data-hub') === 'open'");
  s = await pageState(cdp);
  assert.strictEqual(s.open, 'lesson');
  assert.match(s.chip, /Lesson done · games open/);
  // Week 2 open but not done: locked again, Week 1's pass does not carry.
  await seed(cdp, base, "localStorage.setItem('thinkaOpenWeeks','[1,2]');localStorage.setItem('thinkaHubPass_t1w1','1')");
  await openGames(cdp, base, '', "document.body.getAttribute('data-hub') === 'locked'");
  assert.match(await chrome.evaluate(cdp, "document.getElementById('gamesLessonGo').getAttribute('href')"), /week=2/, 'the lesson button follows the open week');
  ok('Teacher view ("Teacher view · all games open") and a finished lesson ("Lesson done") open the Games page; a new week locks it again');
}

const PROGRESS = [
  "localStorage.setItem('thinkaLesson_t1w1_explainer','1')",
  "localStorage.setItem('thinkaLesson_t1w1_exercise','1')",
  "for(var i=1;i<=4;i++)localStorage.setItem('arcade_pop'+i,'1')",
  "for(var j=1;j<=8;j++)localStorage.setItem('keys_lessons'+j,'1')",
  "localStorage.setItem('puzzle1','1')",
  "for(var k=1;k<=12;k++)localStorage.setItem('laservault'+k,'1')",
  "for(var n=1;n<=5;n++)localStorage.setItem('codebreaker'+n,'1')",
  "for(var q=1;q<=6;q++)localStorage.setItem('maze_g1_sequence'+q,'1')",
  "for(var b=1;b<=3;b++)localStorage.setItem('farmbot'+b,'1')",
].join(';');

async function gamesChecks(cdp, base) {
  await seed(cdp, base, PROGRESS);
  await openGames(cdp, base, '', "document.body.getAttribute('data-hub') === 'open'");
  // First in-progress group opens first (Clicks & Keys: Arcade).
  let s = await pageState(cdp);
  assert.strictEqual(s.cat, 'clicks', 'the first group with a game in progress opens first');
  const pills = await chrome.evaluate(cdp, `Array.prototype.map.call(document.querySelectorAll('.gm-pill'), function(p){
    return {cat: p.getAttribute('data-cat'), text: p.textContent.replace(/\\s+/g, ' ').trim(), px: parseFloat(getComputedStyle(p).fontSize), h: p.getBoundingClientRect().height};
  })`);
  assert.deepStrictEqual(pills.map((p) => p.cat), ['clicks', 'logic', 'bots', 'create']);
  assert.ok(pills.every((p) => p.px >= 14 && p.h >= 44), 'pills are big and readable ' + JSON.stringify(pills));
  let total = 0;
  for (const cat of Object.keys(GROUPS)) {
    await chrome.click(cdp, '#pill-' + cat);
    await chrome.sleep(150);
    s = await pageState(cdp);
    assert.strictEqual(s.cat, cat);
    assert.ok(s.sh <= H + 1 && s.sw <= W + 1, cat + ': fits 1366x768 with zero scroll (' + s.sw + 'x' + s.sh + ')');
    assert.strictEqual(s.skip, 0);
    const cards = await cardAudit(cdp);
    assert.deepStrictEqual(cards.map((c) => c.app), GROUPS[cat], cat + ': one group on screen at a time');
    assertCards(cards, cat);
    total += cards.length;
  }
  assert.strictEqual(total, 20);
  ok('four group pills switch one group at a time (5 + 5 + 6 + 4 = 20 cards); each fits 1366x768 with zero scroll');

  // Progress markers and the one CTA follow the child's progress.
  await chrome.click(cdp, '#pill-clicks');
  let cards = await cardAudit(cdp);
  const by = (app) => cards.find((c) => c.app === app);
  assert.deepStrictEqual([by('arcade').state, by('arcade').cta, by('arcade').label], ['going', 'Continue', '4 of 30 levels']);
  assert.ok(by('arcade').bar > 0 && by('arcade').starsShown && by('arcade').starsLit >= 1, 'Arcade shows a bar and lit stars');
  assert.deepStrictEqual([by('keys').cta, by('keys').label], ['Continue', '8 of 19 levels']);
  assert.deepStrictEqual([by('puzzle').state, by('puzzle').cta, by('puzzle').label], ['done', 'Play again', 'Done']);
  assert.deepStrictEqual([by('reboot').state, by('reboot').cta, by('reboot').starsShown], ['fresh', 'Start', false]);
  await shot(cdp, 'cycle2-games-page.png');
  await openGames(cdp, base, '?cat=logic', "!document.getElementById('cat-logic').hidden");
  cards = await cardAudit(cdp);
  assert.deepStrictEqual([by('laservault').cta, by('laservault').label], ['Play again', 'All 12 levels done']);
  assert.deepStrictEqual([by('codebreaker').cta, by('codebreaker').label], ['Continue', '5 of 12 levels']);
  assert.strictEqual(by('maze').cta, 'Continue');
  assert.strictEqual(by('trafficboss').cta, 'Start');
  await shot(cdp, 'cycle2-games-category.png');
  ok('cards show progress (bar, "4 of 30 levels", stars) and one action: Start / Continue / Play again; ?cat=logic opens Logic & Puzzles');

  // Picking a group is remembered in this tab; a card opens its game.
  await chrome.click(cdp, '#pill-create');
  await chrome.go(cdp, base + '/games.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-cat')", 8000);
  assert.strictEqual(await chrome.evaluate(cdp, "document.body.getAttribute('data-cat')"), 'create', 'the last group picked opens again');
  const href = await chrome.evaluate(cdp, "document.getElementById('card-music').getAttribute('href')");
  assert.match(href, /^beatlab\.html\?lang=/);
  await chrome.evaluate(cdp, "document.getElementById('card-music').click();1");
  await chrome.waitFor(cdp, "/\\/beatlab\\.html$/.test(location.pathname) && document.readyState === 'complete'", 10000);
  await chrome.waitFor(cdp, "Array.prototype.some.call(document.querySelectorAll('a[href]'), function(a){ return /^\\s*←\\s*Games\\s*$/.test(a.textContent) && a.getBoundingClientRect().width > 0; })", 15000);
  await chrome.evaluate(cdp, "Array.prototype.find.call(document.querySelectorAll('a[href]'), function(a){ return /^\\s*←\\s*Games\\s*$/.test(a.textContent); }).click();1");
  await chrome.waitFor(cdp, "/\\/games\\.html$/.test(location.pathname) && document.readyState === 'complete'", 10000);
  ok('the last group picked opens again; a card opens its game (Beat Lab) and "← Games" comes back to the Games page');
}

async function homeChecks(cdp, base) {
  // Locked home: the lesson, My Progress, one Games link with a lock.
  await seed(cdp, base, '');
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked' && document.querySelector('.mp-stat')", 10000);
  let home = await chrome.evaluate(cdp, `(function(){
    var links = Array.prototype.filter.call(document.querySelectorAll('a[href]'), function(a){ return /^games\\.html/.test(a.getAttribute('href')) && a.getBoundingClientRect().width > 0; });
    var g = document.getElementById('homeGames');
    return {links: links.length, cards: document.querySelectorAll('.thinka-card, #hubGames, #thinkaPractice, #thinkaGames, #hubLock').length,
      locked: g.getAttribute('data-locked'), state: document.getElementById('homeGamesState').textContent,
      lockIcon: document.querySelector('.home-games-lock').getBoundingClientRect().width > 0,
      go: document.querySelector('.home-games-go').textContent, sh: document.documentElement.scrollHeight,
      start: document.getElementById('thinkaPlayNow').textContent};
  })()`);
  assert.deepStrictEqual([home.links, home.cards, home.locked, home.lockIcon], [1, 0, 'yes', true], 'locked home ' + JSON.stringify(home));
  assert.strictEqual(home.state, "Open after this week's lesson");
  assert.ok(home.sh <= H + 1, 'home fits: ' + home.sh);
  // Open home.
  await seed(cdp, base, "localStorage.setItem('thinkaLesson_t1w1_explainer','1');localStorage.setItem('thinkaLesson_t1w1_exercise','1')");
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open' && document.querySelector('.mp-stat')", 10000);
  await chrome.sleep(400);
  home = await chrome.evaluate(cdp, `({locked: document.getElementById('homeGames').getAttribute('data-locked'),
    state: document.getElementById('homeGamesState').textContent, sh: document.documentElement.scrollHeight,
    lockIcon: document.querySelector('.home-games-lock').getBoundingClientRect().width > 0,
    skip: Array.prototype.some.call(document.querySelectorAll('button, a'), function(b){ return /^\\s*skip\\b/i.test(b.textContent) && b.getBoundingClientRect().width > 0; })})`);
  assert.deepStrictEqual([home.locked, home.state, home.lockIcon, home.skip], ['no', '20 games in 4 groups', false, false]);
  assert.ok(home.sh <= H + 1, 'home fits: ' + home.sh);
  await shot(cdp, 'cycle2-home-lessons.png');
  await chrome.click(cdp, '#homeGames');
  await chrome.waitFor(cdp, "(function(){try{return /\\/games\\.html$/.test(location.pathname) && document.body.getAttribute('data-hub') === 'open';}catch(e){return false;}})()", 10000);
  ok('Home: this week\'s lesson first, no game cards, one "Games →" link (locked: "Open after this week\'s lesson"); it opens the Games page');

  // Lessons: one Games link, no game list.
  await chrome.go(cdp, base + '/lessons.html');
  await chrome.waitFor(cdp, "document.querySelector('.lesson-back') && document.getElementById('lessonReady').children.length > 0", 10000);
  const les = await chrome.evaluate(cdp, `({links: Array.prototype.filter.call(document.querySelectorAll('a[href]'), function(a){ return /^games\\.html/.test(a.getAttribute('href')) && a.getBoundingClientRect().width > 0; }).map(function(a){ return a.textContent.trim(); }),
    cards: document.querySelectorAll('.thinka-card').length, sw: document.documentElement.scrollWidth})`);
  assert.deepStrictEqual(les.links, ['Games →']);
  assert.strictEqual(les.cards, 0);
  assert.ok(les.sw <= W + 1);
  ok('Lessons: one "Games →" link, no game cards');
}

async function singleCtaChecks(cdp, base) {
  // Maze explainer (classic Maze): one Next button, no Skip, no Back.
  await seed(cdp, base, '');
  await chrome.go(cdp, base + '/maze.html?phaser=0&stage=1&unit=sequence&level=1');
  await chrome.waitFor(cdp, "document.getElementById('dialogExplain') && !document.getElementById('dialogExplain').classList.contains('dialogHiddenContent') && document.getElementById('explainNext').getBoundingClientRect().width > 0", 15000);
  await chrome.sleep(400);
  const ex = await chrome.evaluate(cdp, `(function(){
    var d = document.getElementById('dialogExplain');
    var btns = Array.prototype.filter.call(d.querySelectorAll('button'), function(b){ return b.getBoundingClientRect().width > 0 && !b.classList.contains('mazeExplainDot'); });
    var dots = Array.prototype.map.call(d.querySelectorAll('.mazeExplainDot'), function(b){ var r = b.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); });
    return {skip: !!document.getElementById('explainSkip'), back: !!document.getElementById('explainBack'),
      buttons: btns.map(function(b){ return b.textContent; }), dots: dots, sh: document.documentElement.scrollHeight};
  })()`);
  assert.deepStrictEqual([ex.skip, ex.back], [false, false], 'no Skip and no Back on the Maze explainer');
  assert.deepStrictEqual(ex.buttons, ['Next'], 'one button on the explainer: ' + JSON.stringify(ex));
  assert.ok(ex.dots.length >= 2 && ex.dots.every((d) => d === '14x14'), 'page dots stay small dots, not big buttons: ' + ex.dots);
  await shot(cdp, 'cycle2-maze-explainer.png');
  // Escape still closes it (counts as seen) so nobody is trapped.
  await chrome.evaluate(cdp, "document.body.dispatchEvent(new KeyboardEvent('keydown', {keyCode: 27, bubbles: true}));1");
  await chrome.waitFor(cdp, "document.getElementById('dialogExplain').classList.contains('dialogHiddenContent') || getComputedStyle(document.getElementById('dialog')).visibility === 'hidden'", 4000);
  ok('Maze explainer: one "Next" button (no Skip, no Back), small page dots; Escape still closes it');

  // Win card: one "Next level →" button.
  await chrome.go(cdp, base + '/farmbot.html?autoadvance=0');
  await chrome.waitFor(cdp, '!!window.ThinkaTutorial && !!window.ThinkaFarmBot && !!document.getElementById("fbRunBtn")', 20000);
  await chrome.sleep(900);
  await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(1)');
  await chrome.sleep(400);
  await chrome.evaluate(cdp, "ThinkaFarmBot.loadSolution(); document.getElementById('fbRunBtn').click()");
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  await chrome.sleep(1000);
  const win = await chrome.evaluate(cdp, `(function(){
    var c = document.querySelector('.tt-win');
    var btns = Array.prototype.filter.call(c.querySelectorAll('button'), function(b){ return b.getBoundingClientRect().width > 0; });
    var shell = document.getElementById('fbNextBtn');
    return {buttons: btns.map(function(b){ return b.textContent; }), sh: document.documentElement.scrollHeight,
      shellNext: shell.hidden || getComputedStyle(shell).visibility === 'hidden' || shell.getBoundingClientRect().width === 0,
      skip: Array.prototype.some.call(document.querySelectorAll('button, a'), function(b){ return /^\\s*skip\\b/i.test(b.textContent) && b.getBoundingClientRect().width > 0; })};
  })()`);
  assert.deepStrictEqual(win.buttons, ['Next level →'], 'win card has one button: ' + JSON.stringify(win));
  assert.strictEqual(win.skip, false);
  assert.strictEqual(win.shellNext, true, 'the panel\'s own "Next Level" steps aside while the card is the one Next button');
  assert.ok(win.sh <= H + 1);
  await shot(cdp, 'cycle2-single-cta.png');
  // Closing the card (Reset) brings the panel's Next button back: no trap.
  await chrome.evaluate(cdp, 'ThinkaTutorial.cancelAutoAdvance();1');
  await chrome.sleep(200);
  assert.strictEqual(await chrome.evaluate(cdp, "getComputedStyle(document.getElementById('fbNextBtn')).visibility"), 'visible',
      'the panel Next button is back once the card closes');
  ok('win card: one "Next level →" button (no Replay; the panel\'s duplicate Next steps aside), no Skip, zero scroll');
}

async function main() {
  console.log('Cycle 2: dedicated Games page, groups, one clear button per screen');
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
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {source:
      'window.__errs=[];window.addEventListener("error",function(e){window.__errs.push(String(e.message||e)+" @ "+(e.filename||"")+":"+(e.lineno||""));});'});
    console.log('Browser checks (1366x768):');
    await lockChecks(cdp, base);
    await gamesChecks(cdp, base);
    await homeChecks(cdp, base);
    await singleCtaChecks(cdp, base);
    assert.deepStrictEqual(offsite, [], 'every request stays on the local server (offline)');
    ok('offline: every request stayed on the local server (no CDN, no internet)');
    console.log('PASS: cycle 2 games page (' + passed + ' checks)');
  } finally {
    await proc.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('FAIL:', err && err.stack ? err.stack : err);
  process.exit(1);
});
