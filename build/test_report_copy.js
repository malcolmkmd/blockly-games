#!/usr/bin/env node
/**
 * Parent report copy stays plain, warm, and short.
 * Run: node build/test_report_copy.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'appengine/common/report-copy.js'), 'utf8');
const context = {window: {}};
vm.runInNewContext(source, context);
const copy = context.window.ThinkaReportCopy;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

function banned(text) {
  const hits = [];
  if (/\b[A-Z]{2,}\b/.test(text)) hits.push('acronym');
  if (/\b(e\.g\.|etc\.|i\.e\.|Gr |Mr|Mrs|no\.)\b/.test(text) || text.indexOf('&') !== -1) {
    hits.push('abbreviation');
  }
  if (/after-school/i.test(text)) hits.push('after-school');
  return hits;
}

test('four areas use the parent-facing names', () => {
  assert.strictEqual(copy.AREAS.map((area) => area.title).join('|'),
      'Computer basics|Typing|Thinking like a coder|Fixing problems');
});

test('header says extra-curricular', () => {
  assert.match(copy.header, /Extra-curricular/);
  assert.doesNotMatch(copy.header, /after-school/i);
});

test('every sentence is short, warm, and plain', () => {
  const lines = [copy.header, copy.NOT_YET, copy.bonusSentence('Amahle', 4)];
  copy.AREAS.forEach((area) => {
    [1, 2, 3].forEach((stars) => {
      lines.push(copy.sentence(area.id, stars, 'Amahle'));
    });
    lines.push(copy.sentence(area.id, 0, 'Amahle'));
  });
  lines.push(copy.projectSentence('Amahle', {machine: {kind: 'cabinet'}}));
  lines.push(copy.projectSentence('Amahle', {}));
  lines.push(copy.catSentence('Amahle', {systems: 3}));
  lines.push(copy.catSentence('Amahle', {}));
  lines.forEach((line) => {
    assert.strictEqual(banned(line).join(','), '', line);
    assert.ok(line.split(/\s+/).length <= 30, line);
  });
});

test('report page and hub button exist', () => {
  const page = fs.readFileSync(path.join(ROOT, 'appengine/report.html'), 'utf8');
  const live = fs.readFileSync(path.join(ROOT, 'appengine/live.html'), 'utf8');
  assert.match(page, /Print all/);
  assert.match(page, /report-copy\.js/);
  // Term reports open from Activities & Reports on the Teacher Dashboard.
  assert.match(live, /id="liveReports" href="report\.html"[^>]*>Open reports</);
  assert.match(live, /<h3>Term reports<\/h3>/);
  assert.doesNotMatch(page, /after-school/i);
});

console.log('\n' + passed + ' tests passed');
