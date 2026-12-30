#!/usr/bin/env node
/**
 * Guardrails for the Thinka visual system.
 * Run: node build/test_thinka_theme.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function walkCss(dir, acc) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      if (name === 'third-party' || name === 'generated') {
        continue;
      }
      walkCss(full, acc);
    } else if (name.endsWith('.css') || name.endsWith('.html')) {
      acc.push(full);
    }
  }
  return acc;
}

test('thinka theme tokens exist', () => {
  const css = read('appengine/common/thinka-theme.css');
  assert.match(css, /thinka-tokens\.css/);
  assert.match(css, /--thinka-orange:\s*var\(--ember\)/);
  assert.match(css, /--thinka-page:\s*var\(--paper-0\)/);
  assert.match(css, /Thinka Fredoka/);
  assert.match(css, /fonts\/fredoka-700\.woff2/);
  assert.doesNotMatch(css, /fonts\.googleapis/);
  const tokens = read('appengine/common/thinka-tokens.css');
  assert.match(tokens, /--ember:\s*#FF5A1F/i);
  assert.match(tokens, /--paper-0:\s*#FBF6EC/i);
  assert.match(tokens, /--ink:\s*#241C35/i);
});

test('common.css imports tokens and drops Google red', () => {
  const css = read('appengine/common/common.css');
  assert.match(css, /@import url\("thinka-theme\.css"\)/);
  assert.match(css, /button\.primary/);
  assert.match(css, /var\(--ember\)/);
  assert.doesNotMatch(css, /#dd4b39/i);
  assert.doesNotMatch(css, /#4d90fe/i);
});

test('bundled fonts ship next to the theme', () => {
  const dir = path.join(ROOT, 'appengine', 'common', 'fonts');
  for (const name of ['fredoka-600.woff2', 'fredoka-700.woff2',
                     'nunito-400.woff2', 'nunito-700.woff2',
                     'bricolage-800.woff2', 'andika-400.woff2',
                     'andika-700.woff2', 'jetbrains-400.woff2',
                     'jetbrains-700.woff2']) {
    assert.strictEqual(fs.existsSync(path.join(dir, name)), true, name);
  }
});

test('repo-root index redirects into the static hub', () => {
  const root = read('index.html');
  assert.match(root, /appengine\/index\.html/);
  assert.match(root, /location\.replace\('appengine\/index\.html'\)/);
  assert.match(root, /#FBF6EC/);
  assert.doesNotMatch(root, /id="path"/);
});

test('hub markup is a static game menu with featured play path', () => {
  const html = read('appengine/index/src/html.js');
  assert.match(html, /thinka-card/);
  assert.match(html, /Games\.keys/);
  assert.match(html, /thinka-featured/);
  assert.match(html, /thinkaPlayNow/);
  assert.match(html, /index\/art\/arcade\.svg/);
  assert.match(html, /thinka-stars/);
  assert.doesNotMatch(html, /title\.svg/);
  const index = read('appengine/index.html');
  // Game cards live on the Games page (games.html); Home links to it once.
  const games = read('appengine/games.html');
  assert.match(index, /Thinka Games/);
  assert.match(games, /thinka-card--keys/);
  assert.doesNotMatch(games, /thinka-card--maze|maze\.html/);  // 2D maze retired (Cycle 17)
  assert.match(index, /id="homeGames" href="games\.html"/);
  assert.match(index, /thinkaFeatured|thinkaToday|Start Today/);
  assert.match(index, /index\/hub\.js/);
  assert.doesNotMatch(index, /boot\.js/);
  assert.doesNotMatch(index, /compressed\.js/);
  assert.doesNotMatch(index, /id="path"/);
});

test('hub HTML is standalone and never loads compressed.js', () => {
  const boot = read('appengine/common/boot.js');
  assert.match(boot, /appName === 'index'/);
  assert.match(boot, /index\/hub\.js/);
  const hub = read('appengine/index/hub.js');
  assert.match(hub, /progress-' \+ app/);
  assert.match(hub, /detectLanguage/);
  assert.match(hub, /decorateFeatured|paintToday|Start Today/);
  assert.doesNotMatch(hub, /gauge-/);
});

test('hub ships local illustrated art for every game', () => {
  const dir = path.join(ROOT, 'appengine', 'index', 'art');
  for (const name of ['arcade.svg', 'keys.svg', 'puzzle.svg',
                     'bird.svg', 'turtle.svg', 'movie.svg', 'music.svg',
                     'pond-tutor.svg', 'pond-duck.svg']) {
    const full = path.join(dir, name);
    assert.strictEqual(fs.existsSync(full), true, name);
    const svg = fs.readFileSync(full, 'utf8');
    assert.match(svg, /<svg/);
    assert.doesNotMatch(svg, /fonts\.googleapis/);
  }
});

test('runtime CSS/HTML do not require a CDN', () => {
  const files = walkCss(path.join(ROOT, 'appengine'), []);
  const hits = [];
  const forbidden = [
    /fonts\.googleapis/,
    /fonts\.gstatic/,
    /ajax\.googleapis/,
    /#dd4b39/i,
  ];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const re of forbidden) {
      if (re.test(text)) {
        hits.push(path.relative(ROOT, file) + ' matches ' + re);
      }
    }
  }
  assert.deepStrictEqual(hits, []);
});

test('congratulations JS snippet stays on light paper', () => {
  const css = read('appengine/common/common.css');
  const block = css.match(/#containerCode \{[^}]+\}/);
  assert.ok(block, '#containerCode rule missing');
  assert.match(block[0], /background-color:\s*var\(--thinka-paper\)/);
  assert.match(block[0], /color:\s*var\(--thinka-ink\)/);
  assert.doesNotMatch(block[0], /--thinka-page/);
  assert.match(css, /#containerCode \.kwd \{/);
});

test('teacher unlock dialog ids are unchanged', () => {
  const src = read('appengine/src/html.js');
  assert.match(src, /id="dialogTeacherUnlock"/);
  assert.match(src, /id="teacherUnlockPassword"/);
  assert.match(src, /id="teacherUnlockOk"/);
  assert.match(src, /class="primary" id="teacherUnlockOk"/);
  assert.match(src, /class="thinka-header"/);
});

console.log('\n' + passed + ' tests passed');
