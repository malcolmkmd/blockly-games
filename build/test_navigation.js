#!/usr/bin/env node
/**
 * Navigation audit: every user-facing page, in headless Chromium at 1366x768,
 * served as plain static files from appengine/ (no class server, the same as
 * the offline pack).
 *
 * For each page:
 *   - the document answers HTTP 200 and throws no uncaught page errors;
 *   - every visible <a href> is relative (no leading "/", no http(s)://,
 *     no file://) and resolves to a file that exists (HTTP 200);
 *   - no child-facing trap links: "Classic" / "Classics", ?phaser=0,
 *     ?classic=1, blockly.games, gallery.html, facilitator.html;
 *   - a link that says "Lessons" goes to lessons.html, never index.html;
 *   - game pages show a visible "← Games" link to games.html (the Games
 *     page), and clicking it lands there; other child pages (Lessons, About,
 *     Leaderboard, Bonus, Play-Swap, the Games page) show "← Home" to
 *     index.html, and clicking it lands on index.html;
 *   - a link that says "Games" goes to games.html;
 *   - teacher subpages (report, projector, leaderboard?from=live) link back
 *     to live.html;
 *   - no navigation link is clipped at 1366x768 (cut text, off-screen, or
 *     hidden by an overflow:hidden parent).
 *
 * Also a static source audit for the same traps, so a regression shows up
 * even on a screen the crawl does not reach.
 *
 * Run: CHROME=<headless shell> node build/test_navigation.js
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
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  \u2713 ' + msg);
}

// ---------------------------------------------------------------------------
// Static server (appengine/ only, 404 for anything else, like the pack).

function fileFor(urlPath) {
  let clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  if (clean === '/' || clean === '') clean = '/index.html';
  const full = path.join(ROOT, clean.replace(/^\/+/, ''));
  if (!full.startsWith(ROOT)) return null;
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return null;
  return full;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const full = fileFor(req.url || '/');
      if (!full) {
        res.writeHead(404, {'Content-Type': 'text/plain'});
        res.end('Not found');
        return;
      }
      res.writeHead(200, {'Content-Type': MIME[path.extname(full)] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({server, port: server.address().port});
    });
  });
}

function status(port, urlPath) {
  return new Promise((resolve) => {
    const req = http.get({host: '127.0.0.1', port, path: urlPath}, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error', () => resolve(0));
  });
}

// ---------------------------------------------------------------------------
// CDP events: uncaught exceptions, document status, and dialogs.

function watch(cdp) {
  const state = {errors: [], docStatus: {}, dialogs: 0};
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails || {};
      const text = (d.exception && d.exception.description) || d.text || 'error';
      state.errors.push(String(text).split('\n')[0] + (d.url ? ' @ ' + d.url.replace(/^.*\//, '') + ':' + d.lineNumber : ''));
    } else if (msg.method === 'Network.responseReceived' && msg.params.type === 'Document') {
      state.docStatus[msg.params.response.url] = msg.params.response.status;
    } else if (msg.method === 'Page.javascriptDialogOpening') {
      state.dialogs++;
      cdp.send('Page.handleJavaScriptDialog', {accept: true}).catch(() => {});
    }
  });
  return state;
}

// ---------------------------------------------------------------------------
// In-page inventory of visible links and buttons.

const INVENTORY = `(function() {
  var vw = innerWidth, vh = innerHeight;
  function visible(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' || Number(cs.opacity) === 0) return false;
    }
    return true;
  }
  function clipped(el) {
    var r = el.getBoundingClientRect();
    var why = [];
    var cs = getComputedStyle(el);
    if (cs.display !== 'inline' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) {
      why.push('text cut ' + el.scrollWidth + 'x' + el.scrollHeight + ' > ' + el.clientWidth + 'x' + el.clientHeight);
    }
    if (r.left < -1 || r.right > vw + 1) why.push('off-screen x ' + Math.round(r.left) + '..' + Math.round(r.right));
    for (var p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      var ps = getComputedStyle(p);
      var hx = ps.overflowX === 'hidden' || ps.overflowX === 'clip';
      var hy = ps.overflowY === 'hidden' || ps.overflowY === 'clip';
      if (!hx && !hy) continue;
      var q = p.getBoundingClientRect();
      if (hx && (r.left < q.left - 1 || r.right > q.right + 1)) why.push('cut by ' + p.tagName.toLowerCase() + (p.id ? '#' + p.id : '') + ' (x)');
      if (hy && (r.top < q.top - 1 || r.bottom > q.bottom + 1)) why.push('cut by ' + p.tagName.toLowerCase() + (p.id ? '#' + p.id : '') + ' (y)');
      if (why.length) break;
    }
    return why.join('; ');
  }
  var links = Array.prototype.filter.call(document.querySelectorAll('a[href]'), visible).map(function(a) {
    var raw = a.getAttribute('href');
    return {raw: raw, abs: a.href, text: (a.innerText || a.textContent || '').replace(/\\s+/g, ' ').trim(),
      id: a.id, target: a.getAttribute('target') || '', clip: clipped(a)};
  });
  var buttons = Array.prototype.filter.call(document.querySelectorAll('button, [role="button"]'), visible).map(function(b) {
    return (b.innerText || b.textContent || '').replace(/\\s+/g, ' ').trim();
  });
  return {path: location.pathname, search: location.search, links: links, buttons: buttons,
    sw: document.documentElement.scrollWidth};
})()`;

const TRAP_HREF = /(?:[?&](?:phaser=0|classic=1)\b)|blockly\.games|gallery\.html|facilitator\.html/i;
const TRAP_TEXT = /\bclassics?\b/i;

function stripArrow(text) {
  return text.replace(/^[←<\s]+/, '').trim();
}

// ---------------------------------------------------------------------------
// The pages. `ready` is a JS expression that is true once the page painted
// its navigation; `home` says the page is a game/child page that must show a
// visible Home link; `teacher` says it must link back to live.html.

const LESSON_PAGES = [];
for (let week = 1; week <= 8; week++) {
  // Weeks 2-8 only open once the Teacher opens them (common/lesson_gate.js).
  const setupKind = week === 1 ? 'locked' : 'weeksOpen';
  LESSON_PAGES.push({name: 'Lesson Play W' + week + ' explainer (Grade 2)',
    url: '/lesson-play.html?week=' + week + '&band=foundation&grade=2&fast=1', setup: setupKind,
    ready: "document.querySelector('.xp-back') && document.getElementById('xpRoot').children.length > 0",
    lessons: true});
  LESSON_PAGES.push({name: 'Lesson Play W' + week + ' exercise (Grade 7)',
    url: '/lesson-play.html?week=' + week + '&band=senior&grade=7&part=exercise&fast=1', setup: setupKind,
    ready: "document.getElementById('xpRoot') && document.getElementById('xpRoot').children.length > 0 && !!document.querySelector('a[href^=\"lessons.html\"]')",
    lessons: true});
}

const HOME_SEL = "Array.prototype.some.call(document.querySelectorAll('a[href]'), function(a){ return /^\\s*←\\s*Home\\s*$/.test(a.textContent) && a.getBoundingClientRect().width > 0; })";
const GAMES_SEL = "Array.prototype.some.call(document.querySelectorAll('a[href]'), function(a){ return /^\\s*←\\s*Games\\s*$/.test(a.textContent) && a.getBoundingClientRect().width > 0; })";

const PAGES = [
  {name: 'Student Hub (locked)', url: '/index.html', setup: 'locked',
    ready: "document.body.getAttribute('data-hub') === 'locked' && document.querySelector('.mp-board')"},
  {name: 'Student Hub (unlocked)', url: '/index.html', setup: 'unlocked',
    ready: "document.body.getAttribute('data-hub') && document.body.getAttribute('data-hub') !== 'locked' && document.getElementById('homeGames').getAttribute('data-locked') === 'no'"},
  {name: 'Games page (locked)', url: '/games.html', setup: 'locked', home: true,
    ready: "document.body.getAttribute('data-hub') === 'locked' && !document.getElementById('hubLock').hidden"},
  {name: 'Games page (unlocked)', url: '/games.html', setup: 'unlocked', home: true,
    ready: "document.body.getAttribute('data-hub') && document.body.getAttribute('data-hub') !== 'locked' && document.getElementById('card-laservault').getAttribute('data-state')"},
  {name: 'Lessons', url: '/lessons.html', ready: "document.querySelector('.lesson-back')", home: true},
  ...LESSON_PAGES,
  {name: 'Leaderboard', url: '/leaderboard.html', ready: "document.getElementById('boardBack')", home: true},
  {name: 'Leaderboard ?from=live', url: '/leaderboard.html?from=live', teacher: true,
    ready: "document.getElementById('boardBack').getAttribute('href') === 'live.html'"},
  {name: 'Bonus', url: '/bonus.html?week=2&band=foundation', home: true, ready: "document.getElementById('bonusPop')"},
  {name: 'Play-Swap', url: '/playswap.html', home: true, ready: "document.querySelector('.ps-back')"},
  {name: 'About', url: '/about.html', home: true, ready: "document.getElementById('aboutHome')"},
  {name: 'Arcade hub', url: '/arcade.html', games: true, ready: "document.getElementById('arcadeHomeLink')"},
  {name: 'Arcade active zone (Pop)', url: '/arcade.html?zone=pop&level=1', games: true, ready: GAMES_SEL},
  {name: 'Arcade zone (Drag)', url: '/arcade.html?zone=drag&level=1', games: true, ready: GAMES_SEL},
  {name: 'Keys (Meteor Type)', url: '/keys.html', games: true, ready: GAMES_SEL},
  {name: 'Keys (typing lessons)', url: '/keys.html?mode=lessons&level=1', games: true, ready: GAMES_SEL},
  {name: 'Reboot', url: '/reboot.html', games: true, ready: GAMES_SEL},
  {name: 'Race', url: '/race.html', games: true, ready: "document.querySelector('.race-home')"},
  {name: 'Puzzle', url: '/puzzle.html', games: true, ready: GAMES_SEL, game: true},
  // Cycle 17: the 2D maze is retired (maze.html redirects to Thinka Quest);
  // the Maze Maker lives in Thinka Quest and goes back to its map.
  {name: 'Thinka Quest map', url: '/quest.html', home: true, ready: "document.querySelector('.qm-stop')"},
  {name: 'Maze Maker (Thinka Quest)', url: '/quest-maker.html', map: true, ready: "document.querySelector('.mk-cell')"},
  {name: 'Sky Drone (Bird)', url: '/bird.html?level=1', games: true, ready: GAMES_SEL, game: true},
  {name: 'Art Bot (Turtle)', url: '/turtle.html?level=1', games: true, ready: GAMES_SEL, game: true},
  {name: 'Bot Arena Tutor (Pond Tutor)', url: '/pond-tutor.html?level=1', games: true, ready: GAMES_SEL, game: true},
  {name: 'Bot Arena (Pond Duck)', url: '/pond-duck.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Movie 2.0', url: '/movie2.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Beat Lab', url: '/beatlab.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Bot Factory', url: '/botfactory.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Robo-Soccer', url: '/robosoccer.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Laser Vault', url: '/laservault.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Pixel Pet Lab', url: '/pixelpet.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Farm Bot', url: '/farmbot.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Rhythm Runner', url: '/rhythmrunner.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Traffic Boss', url: '/trafficboss.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Code Breaker', url: '/codebreaker.html', games: true, ready: GAMES_SEL, game: true},
  {name: 'Teacher Dashboard (gate)', url: '/live.html', setup: 'teacherOut', home: true,
    ready: "!document.getElementById('liveGate').hidden"},
  {name: 'Teacher Dashboard (open)', url: '/live.html', setup: 'teacherIn',
    ready: "document.getElementById('liveGate').hidden && document.getElementById('liveProjector')"},
  {name: 'Projector', url: '/projector.html', teacher: true, ready: "document.querySelector('.proj-bar')"},
  {name: 'Parent reports', url: '/report.html', teacher: true, ready: "document.getElementById('reportBack')"},
  {name: 'Parent reports ?class=', url: '/report.html?class=demo', teacher: true, ready: "document.getElementById('reportBack')"},
];

const SHIMS = [
  {name: 'class.html shim', url: '/class.html', lands: '/live.html', hash: '#roster'},
  {name: 'teacher.html shim', url: '/teacher.html', lands: '/live.html', hash: '#settings'},
  {name: 'facilitator.html shim', url: '/facilitator.html', lands: '/live.html', hash: '#cue'},
];

// ---------------------------------------------------------------------------

async function setup(cdp, base, kind) {
  if (!kind) return;
  // Any page on the origin gives us its localStorage / sessionStorage.
  await chrome.go(cdp, base + '/robots.txt');
  const js = {
    locked: "localStorage.clear(); sessionStorage.clear();",
    weeksOpen: "localStorage.clear(); sessionStorage.clear(); localStorage.setItem('thinkaOpenWeeks','[1,2,3,4,5,6,7,8]');",
    unlocked: "localStorage.clear(); sessionStorage.clear(); localStorage.setItem('thinkaLesson_t1w1_explainer','1'); localStorage.setItem('thinkaLesson_t1w1_exercise','1');",
    teacherOut: "sessionStorage.clear();",
    teacherIn: "sessionStorage.clear();",
  }[kind];
  await chrome.evaluate(cdp, js + '1');
}

async function teacherLogin(cdp) {
  await chrome.waitFor(cdp, "!document.getElementById('liveGate').hidden && document.getElementById('liveGateCode')", 8000);
  await chrome.evaluate(cdp, "(function(){var i=document.getElementById('liveGateCode');i.value='thinka';i.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('liveGateGo').click();return 1;})()");
}

async function auditPage(cdp, port, base, events, page) {
  await setup(cdp, base, page.setup);
  events.errors.length = 0;
  events.docStatus = {};
  await chrome.go(cdp, base + page.url);
  if (page.setup === 'teacherIn') await teacherLogin(cdp);
  try {
    await chrome.waitFor(cdp, '(function(){try{return !!(' + page.ready + ');}catch(e){return false;}})()', 15000);
  } catch (err) {
    const dump = await chrome.evaluate(cdp, 'location.href + " :: " + document.body.innerText.slice(0, 300)');
    throw new Error(page.name + ': page never got ready (' + page.ready + ')\n  ' + dump);
  }
  await chrome.sleep(500);
  const inv = await chrome.evaluate(cdp, INVENTORY);
  const problems = [];

  const docUrl = base + page.url;
  const docCode = events.docStatus[docUrl];
  if (docCode !== undefined && docCode !== 200) problems.push('document HTTP ' + docCode);
  if (events.errors.length) problems.push('page errors: ' + events.errors.join(' | '));
  if (inv.sw > W + 1) problems.push('page scrolls sideways: ' + inv.sw);

  for (const link of inv.links) {
    const where = '"' + link.text.slice(0, 40) + '" -> ' + link.raw;
    if (/^(mailto:|tel:|javascript:)/i.test(link.raw)) {
      problems.push('non-page link ' + where);
      continue;
    }
    if (/^#/.test(link.raw)) continue;
    if (/^\//.test(link.raw)) problems.push('root-relative link ' + where);
    if (/^[a-z][a-z0-9+.-]*:/i.test(link.raw)) problems.push('absolute / external link ' + where);
    if (TRAP_HREF.test(link.raw)) problems.push('trap link ' + where);
    if (TRAP_TEXT.test(link.text)) problems.push('"Classic" link ' + where);
    if (link.abs.indexOf(base + '/') === 0) {
      const target = link.abs.slice(base.length);
      const code = await status(port, target);
      if (code !== 200) problems.push('broken link (HTTP ' + code + ') ' + where);
    } else {
      problems.push('link leaves the app ' + where);
    }
    const label = stripArrow(link.text);
    if (/^(all |back to )?lessons$/i.test(label)) {
      const file = link.abs.split('?')[0].split('#')[0];
      if (!/\/lessons\.html$/.test(file)) problems.push('"Lessons" link does not go to lessons.html: ' + where);
    }
    if (/lesson/i.test(link.text) && /\/index\.html$/.test(link.abs.split('?')[0])) {
      problems.push('lesson-labelled link goes to index.html: ' + where);
    }
    if (/^home$|^back to home$/i.test(label) && !/\/index\.html$/.test(link.abs.split('?')[0].split('#')[0])) {
      problems.push('"Home" link does not go to index.html: ' + where);
    }
    if (/^games( →)?$/i.test(label) && !/\/games\.html$/.test(link.abs.split('?')[0].split('#')[0])) {
      problems.push('"Games" link does not go to games.html: ' + where);
    }
    if (link.clip) problems.push('clipped nav link ' + where + ' (' + link.clip + ')');
  }
  for (const text of inv.buttons) {
    if (TRAP_TEXT.test(text)) problems.push('"Classic" button "' + text.slice(0, 40) + '"');
  }

  let homeLink = null;
  const back = page.games ? {label: 'Games', file: 'games'} : (page.map ? {label: 'Map', file: 'quest'} :
      (page.home ? {label: 'Home', file: 'index'} : null));
  if (back) {
    homeLink = inv.links.find((l) => new RegExp('^←\\s*' + back.label + '$').test(l.text) &&
        new RegExp('/' + back.file + '\\.html$').test(l.abs.split('?')[0]));
    if (!homeLink) problems.push('no visible "← ' + back.label + '" link to ' + back.file + '.html');
  }
  if (page.lessons) {
    const back = inv.links.find((l) => /^←\s*Lessons$/.test(l.text));
    if (!back) problems.push('no visible "← Lessons" link');
    else if (!/\/lessons\.html$/.test(back.abs.split('?')[0])) problems.push('"← Lessons" goes to ' + back.raw);
  }
  if (page.teacher) {
    const back = inv.links.find((l) => /\/live\.html$/.test(l.abs.split('?')[0].split('#')[0]));
    if (!back) problems.push('no visible link back to live.html');
    const named = inv.links.find((l) => /Teacher Dashboard/.test(l.text) && /\/live\.html$/.test(l.abs.split('?')[0]));
    if (page.url.indexOf('projector') === -1 && !named) problems.push('no "← Teacher Dashboard" link');
  }

  assert.deepStrictEqual(problems, [], page.name + ' (' + page.url + '):\n    ' + problems.join('\n    '));

  // Click the back link for real and make sure we land on the right page.
  if (homeLink) {
    events.errors.length = 0;
    await chrome.evaluate(cdp, `(function(){
      var a = Array.prototype.find.call(document.querySelectorAll('a[href]'), function(x){
        return /^\\s*←\\s*${back.label}\\s*$/.test(x.textContent) && x.getBoundingClientRect().width > 0;
      });
      a.click();
      return 1;
    })()`);
    await chrome.waitFor(cdp, `/\\/${back.file}\\.html$/.test(location.pathname) && document.readyState === 'complete'`, 10000)
        .catch(async () => {
          const at = await chrome.evaluate(cdp, 'location.href');
          throw new Error(page.name + ': clicking "← ' + back.label + '" landed on ' + at);
        });
  }
  return inv;
}

// ---------------------------------------------------------------------------
// Static source audit.

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'third-party' || name === 'generated' || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(html|js)$/.test(name)) out.push(full);
  }
  return out;
}

function staticAudit() {
  const files = walk(ROOT, []);
  const hits = {trap: [], lessons: [], hrefAppend: [], external: []};
  for (const file of files) {
    const rel = path.relative(REPO, file);
    const src = fs.readFileSync(file, 'utf8');
    src.split('\n').forEach((line, i) => {
      const at = rel + ':' + (i + 1);
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      // A clickable anchor into a legacy fallback.
      if (/<a\b[^>]*href=\\?["'][^"']*(phaser=0|classic=1)/.test(line) ||
          /<a\b[^>]*>\s*Classics?\s*<\/a>/i.test(line)) hits.trap.push(at);
      // "Lessons" label on a link that goes to the hub.
      if (/href=\\?["']index\.html\\?["'][^>]*>[^<]*lessons/i.test(line)) hits.lessons.push(at);
      // a.href += ... reads back an absolute URL.
      if (/\.href\s*\+=/.test(line)) hits.hrefAppend.push(at);
      // External links on child pages: offline there is no internet.
      if (/<a\b[^>]*href=\\?["']https?:/i.test(line) && !/third-party/.test(rel)) hits.external.push(at);
    });
  }
  assert.deepStrictEqual(hits.trap, [], 'clickable Classic / ?phaser=0 / ?classic=1 links: ' + hits.trap.join(', '));
  assert.deepStrictEqual(hits.lessons, [], '"Lessons" links pointing at index.html: ' + hits.lessons.join(', '));
  assert.deepStrictEqual(hits.hrefAppend, [], '`.href +=` makes absolute URLs: ' + hits.hrefAppend.join(', '));
  assert.deepStrictEqual(hits.external, [], 'external https:// links (broken offline): ' + hits.external.join(', '));
  ok('source audit: no Classic / ?phaser=0 / ?classic=1 anchors, no "Lessons"→index.html, no `.href +=`, no external links (' + files.length + ' files)');

  // The redirect to the explainer leaves teacher pages and browse pages alone.
  const sync = fs.readFileSync(path.join(ROOT, 'common/class_sync.js'), 'utf8');
  const m = /var EXPLAINER_STAY = (\/.*\/);/.exec(sync);
  assert.ok(m, 'class_sync.js has EXPLAINER_STAY');
  const stay = eval(m[1]); // eslint-disable-line no-eval
  for (const p of ['lesson-play', 'live', 'class', 'report', 'projector', 'teacher', 'facilitator', 'playswap', 'leaderboard', 'lessons']) {
    assert.ok(stay.test('/' + p + '.html'), p + '.html is never pulled into the explainer');
  }
  for (const p of ['index', 'maze3d', 'arcade', 'keys']) {
    assert.ok(!stay.test('/' + p + '.html'), p + '.html still follows the class into the explainer');
  }
  ok('class_sync explainer redirect skips report, projector, teacher, facilitator, playswap, leaderboard and lessons pages');
}

// ---------------------------------------------------------------------------

async function hubChecks(cdp, base) {
  // Locked hub: truthful copy, Teacher button, All lessons straight from Home.
  await setup(cdp, base, 'locked');
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'locked' && document.querySelector('.mp-board')", 10000);
  const hub = await chrome.evaluate(cdp, `({
    board: document.getElementById('myProgressBoard').textContent,
    boardHref: document.getElementById('myProgressBoard').getAttribute('href'),
    all: document.getElementById('todayAllLessons').getAttribute('href'),
    allShown: document.getElementById('todayAllLessons').getBoundingClientRect().width > 0,
    hiddenCard: !!document.getElementById('card-lessons'),
    teacher: document.getElementById('teacherGate').textContent.trim(),
    teacherHref: document.getElementById('teacherGate').getAttribute('href'),
    games: document.getElementById('homeGames').getAttribute('href'),
    gamesText: document.getElementById('homeGames').textContent.replace(/\\s+/g, ' ').trim(),
    gameCards: document.querySelectorAll('.thinka-card, [id^="card-"]:not(#card-lessons)').length,
    passwords: document.querySelectorAll('input[type=password]').length,
    facilitator: /facilitator/i.test(document.body.innerText)
  })`);
  assert.doesNotMatch(hub.board, /sign in/i, 'the leaderboard link never promises a sign-in');
  assert.match(hub.board, /leaderboard|board/i);
  assert.strictEqual(hub.boardHref, 'leaderboard.html');
  assert.match(hub.all, /^lessons\.html/);
  assert.strictEqual(hub.allShown, true, '"All lessons" is visible on the Today card');
  assert.strictEqual(hub.hiddenCard, true, '#card-lessons is still there for older scripts');
  assert.strictEqual(hub.teacher, 'Teacher');
  assert.strictEqual(hub.teacherHref, 'live.html');
  assert.match(hub.games, /^games\.html/, 'Home has one link to the Games page');
  assert.match(hub.gamesText, /Games →/);
  assert.strictEqual(hub.gameCards, 0, 'no game cards are stacked under the lesson on Home');
  assert.strictEqual(hub.passwords, 0, 'no password fields (no autofill prompts)');
  assert.strictEqual(hub.facilitator, false);
  await chrome.evaluate(cdp, "document.getElementById('todayAllLessons').click();1");
  await chrome.waitFor(cdp, "/\\/lessons\\.html$/.test(location.pathname) && document.readyState === 'complete'", 8000);
  ok('Hub: "View grade leaderboard" goes to leaderboard.html, "All lessons" lands on lessons.html, one "Games →" link and no game cards, Teacher stays "Teacher"');

  // Games page: Bot Arena School and Bot Arena are two cards, one action each.
  await setup(cdp, base, 'unlocked');
  await chrome.go(cdp, base + '/games.html?cat=bots');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') === 'open' && !document.getElementById('cat-bots').hidden", 10000);
  const arena = await chrome.evaluate(cdp, `({
    tutor: document.querySelector('#card-pond-tutor .thinka-card-name').textContent,
    tutorHref: document.getElementById('card-pond-tutor').getAttribute('href'),
    duck: document.querySelector('#card-pond-duck .thinka-card-name').textContent,
    duckHref: document.getElementById('card-pond-duck').getAttribute('href')
  })`);
  assert.strictEqual(arena.tutor, 'Bot Arena School');
  assert.match(arena.tutorHref, /^pond-tutor\.html/);
  assert.strictEqual(arena.duck, 'Bot Arena');
  assert.match(arena.duckHref, /^pond-duck\.html/);
  ok('Games page: Bot Arena School (pond-tutor.html) and Bot Arena (pond-duck.html) are separate cards');

  // Bonus links stay relative after the page appends its query.
  await chrome.go(cdp, base + '/bonus.html?week=2&band=foundation');
  const bonus = await chrome.evaluate(cdp, "['bonusPop','bonusDrag','bonusCombo'].map(function(id){return document.getElementById(id).getAttribute('href');})");
  bonus.forEach((href) => assert.match(href, /^arcade\.html\?zone=\w+&level=6&bonus=1&lesson=2&band=foundation$/, href));
  ok('Bonus: Harder Pop / jar drag / Combo hrefs stay relative (arcade.html?…), never http://127.0.0.1');

  // Level pills keep ?lang=.
  for (const [url, sel] of [['/bird.html?level=1&lang=en', '[data-dr-level="2"]'], ['/turtle.html?level=1&lang=en', '[data-ab-level="2"]'],
    ['/pond-tutor.html?level=1&lang=en', '[data-ba-level="2"]']]) {
    await chrome.go(cdp, base + url);
    await chrome.waitFor(cdp, `!!document.querySelector('${sel}')`, 15000);
    const href = await chrome.evaluate(cdp, `document.querySelector('${sel}').getAttribute('href')`);
    assert.strictEqual(href, '?level=2&lang=en', url + ' level pill keeps lang');
  }
  ok('Sky Drone, Art Bot and Bot Arena level pills keep ?lang=');

  // The 2D maze's ?phaser=0 fallback went with it (Cycle 17): old links redirect.
  await chrome.go(cdp, base + '/maze.html?phaser=0&stage=1&unit=turns&level=3');
  await chrome.waitFor(cdp, "/maze3d\\.html$/.test(location.pathname) && /id=karoo-two-bends/.test(location.search)", 15000);
  ok('an old maze.html?phaser=0 link opens its Thinka Quest level; no button anywhere leads to a legacy game');
}

async function main() {
  console.log('Navigation audit (1366x768, static files):');
  staticAudit();
  const {server, port} = await startServer();
  const base = 'http://127.0.0.1:' + port;
  const browser = await chrome.launchChrome(W, H);
  const cdp = browser.cdp;
  const events = watch(cdp);
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await chrome.setViewport(cdp, W, H);
    // Only one tab: links with target=_blank are checked, never followed.
    for (const page of PAGES) {
      const inv = await auditPage(cdp, port, base, events, page);
      ok(page.name + ': ' + inv.links.length + ' visible links, all relative and live' +
          (page.home ? ', "← Home" lands on the hub' : '') +
          (page.games ? ', "← Games" lands on the Games page' : '') +
          (page.lessons ? ', "← Lessons" goes to lessons.html' : '') +
          (page.teacher ? ', links back to the Teacher Dashboard' : ''));
    }
    for (const shim of SHIMS) {
      events.errors.length = 0;
      await chrome.go(cdp, base + shim.url);
      await chrome.waitFor(cdp, `location.pathname === '${shim.lands}' && location.hash === '${shim.hash}'`, 8000);
      assert.deepStrictEqual(events.errors, [], shim.name + ' errors');
      ok(shim.name + ' sends teachers to ' + shim.lands.slice(1) + shim.hash);
    }
    await hubChecks(cdp, base);
    console.log('PASS: navigation (' + passed + ' checks)');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('FAIL:', err && err.stack ? err.stack : err);
  process.exit(1);
});
