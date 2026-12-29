#!/usr/bin/env node
/**
 * Thinka Quest porting coverage (maze3d-replace-2d). Run by `make test`.
 *
 * Lists every 2D maze level that has no Thinka Quest counterpart yet (that
 * is allowed while the port is in phases) and FAILS when:
 *   - a Quest level's `ports:` names a 2D level that does not exist;
 *   - one 2D level is ported by two Quest levels;
 *   - the porting table in docs/plans/maze3d-term1-plan.md is stale, so a
 *     level marked "ported" there has no Quest level (or the other way);
 *   - a 2D unit this phase promised (quest_ports.DONE) still has a level
 *     with no Quest counterpart;
 *   - a port is not one for one: the Quest level must start facing the same
 *     way, walk the same number of squares as the 2D level's shortest route,
 *     and a fix-it level must start from the same buggy program.
 *
 *   node build/test_quest_ports.js
 */
'use strict';

const path = require('path');
const P = require('./quest_ports.js');

/** Shortest route length (squares walked) in a 2D maze map, start to finish. */
function shortest2d(map) {
  let start = null, finish = null;
  map.forEach((row, y) => row.forEach((v, x) => {
    if (v === 2) start = [x, y];
    if (v === 3) finish = [x, y];
  }));
  if (!start || !finish) return -1;
  const seen = new Set([start.join()]);
  let frontier = [start], d = 0;
  while (frontier.length) {
    const next = [];
    for (const [x, y] of frontier) {
      if (x === finish[0] && y === finish[1]) return d;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!(map[ny] && map[ny][nx]) || seen.has(nx + ',' + ny)) continue;
        seen.add(nx + ',' + ny);
        next.push([nx, ny]);
      }
    }
    frontier = next;
    d++;
  }
  return -1;
}

function flat(list) {
  const out = [];
  (list || []).forEach((b) => {
    if (b.type === 'repeat') for (let i = 0; i < b.count; i++) out.push.apply(out, flat(b.body));
    else out.push(b.type);
  });
  return out;
}

/**
 * The coverage check, on given Quest data (so the test can prove it fails
 * when a ported level goes missing). Returns {errors, pending, ported, total}.
 */
function coverage(data, opts) {
  opts = opts || {};
  const inv = opts.inventory || P.inventory();
  const errors = [];
  const byRef = new Map(inv.levels.map((l) => [l.ref, l]));
  const ports = new Map();
  for (const lv of data.levels) {
    for (const ref of lv.ports || []) {
      const item = byRef.get(ref);
      if (!item) { errors.push(lv.key + ' ports "' + ref + '", which is not a 2D level'); continue; }
      if (ports.has(ref)) errors.push(ref + ' is ported twice (' + ports.get(ref).key + ' and ' + lv.key + ')');
      ports.set(ref, lv);
      // One for one: same facing, same walk, same bug.
      if (item.source === '2D Maze') {
        const d = item.data;
        const dir = d.startDirection != null ? d.startDirection : 1;
        if (lv.start && lv.start[2] !== dir) errors.push(lv.key + ' starts facing ' + lv.start[2] + ' but ' + ref + ' faces ' + dir);
        const walk = flat(lv.solution).filter((t) => t === 'forward').length;
        const want = shortest2d(d.map);
        if (walk !== want) errors.push(lv.key + ' walks ' + walk + ' squares but ' + ref + "'s shortest route is " + want);
        if (d.startXml) {
          const starter = P.shortProgram(P.programFromXml(d.startXml));
          const mine = P.shortProgram(lv.starter || []);
          if (lv.challenge !== 'debug') errors.push(lv.key + ' ports a fix-it level but is not a debug challenge');
          else if (starter !== mine) errors.push(lv.key + ' starts from "' + mine + '" but ' + ref + ' starts from "' + starter + '"');
        } else if (lv.challenge === 'debug') {
          errors.push(lv.key + ' is a fix-it level but ' + ref + ' is not');
        }
      }
    }
  }
  for (const unit of P.DONE) {
    for (const l of inv.levels) {
      if (l.ref.indexOf(unit + '/') === 0 && !ports.has(l.ref)) {
        errors.push(l.ref + ' has no Thinka Quest counterpart, but unit ' + unit + ' is marked done (quest_ports.DONE)');
      }
    }
  }
  if (!opts.skipDoc && !P.docFresh()) {
    errors.push('the porting table in docs/plans/maze3d-term1-plan.md is stale (a level marked ported there may be missing): run node build/quest_ports.js --write-doc');
  }
  const pending = inv.levels.filter((l) => !ports.has(l.ref));
  return {errors: errors, pending: pending, ported: ports.size, total: inv.levels.length};
}

module.exports = {coverage, shortest2d};

if (require.main === module) {
  const res = coverage(P.questData());
  console.log('\nThinka Quest porting coverage (docs/plans/maze3d-term1-plan.md)');
  console.log('  2D levels: ' + res.total + ' · ported one for one: ' + res.ported + ' · still to port: ' + res.pending.length);
  const bySection = {};
  res.pending.forEach((l) => { (bySection[l.section] = bySection[l.section] || []).push(l.ref); });
  Object.keys(bySection).forEach((s) => {
    console.log('  pending → ' + s + ' (' + bySection[s].length + '): ' + bySection[s].join(' '));
  });
  if (res.errors.length) {
    console.log('\nPorting coverage FAILED:');
    res.errors.forEach((e) => console.log('  ✗ ' + e));
    process.exit(1);
  }
  console.log('  ✓ every port points at a real 2D level, one Quest level each, one for one (facing, walk, starting bug)');
  console.log('  ✓ every unit marked done is fully ported: ' + P.DONE.join(', '));
  console.log('  ✓ the porting table in the plan matches the level data');
  console.log('test_quest_ports passed');
}
