#!/usr/bin/env node
/**
 * Signal & Paper token guardrails.
 * Run: node build/test_design_tokens.js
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

test('tokens file holds the Signal and Paper palette', () => {
  const css = read('appengine/common/thinka-tokens.css');
  assert.match(css, /--paper-0:\s*#FBF6EC/);
  assert.match(css, /--ink:\s*#241C35/);
  assert.match(css, /--ember:\s*#FF5A1F/);
  assert.match(css, /--jac:\s*#8B6CF6/);
  assert.match(css, /--fyn:\s*#1FA463/);
  assert.match(css, /Bricolage Grotesque/);
  assert.match(css, /Andika/);
  assert.match(css, /JetBrains Mono/);
  assert.doesNotMatch(css, /fonts\.googleapis/);
});

test('bundled Signal and Paper fonts ship with the tokens', () => {
  const dir = path.join(ROOT, 'appengine', 'common', 'fonts');
  ['bricolage-800.woff2', 'andika-400.woff2', 'andika-700.woff2',
    'jetbrains-400.woff2', 'jetbrains-700.woff2'].forEach((name) => {
    assert.strictEqual(fs.existsSync(path.join(dir, name)), true, name);
  });
  let total = 0;
  ['bricolage-800.woff2', 'andika-400.woff2', 'andika-700.woff2',
    'jetbrains-400.woff2', 'jetbrains-700.woff2'].forEach((name) => {
    total += fs.statSync(path.join(dir, name)).size;
  });
  assert.ok(total <= 200 * 1024, 'fonts over 200 KB: ' + total);
});

test('theme aliases point at the new tokens', () => {
  const css = read('appengine/common/thinka-theme.css');
  assert.match(css, /@import url\("thinka-tokens.css"\)/);
  assert.match(css, /--thinka-page:\s*var\(--paper-0\)/);
  assert.match(css, /--thinka-orange:\s*var\(--ember\)/);
  assert.doesNotMatch(css, /#030A03/);
});

test('Thinka Bot exposes the ten poses', () => {
  const js = read('appengine/common/thinka-bot.js');
  ['idle', 'asleep', 'wave', 'point', 'think', 'hint', 'bump',
    'encourage', 'cheer', 'proud'].forEach((pose) => {
    assert.match(js, new RegExp(pose + ': 1'));
  });
});

console.log('\n' + passed + ' tests passed');
