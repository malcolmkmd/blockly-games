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
 *   - a port is not one for one: the Quest level must have the same board
 *     (path squares, flag, stars, key, door and warp pads, counted from the
 *     start; Maze Worlds' optional stars may be left out), start facing the
 *     same way, walk the same number of squares as the 2D level's shortest
 *     route (visiting every gem when the 2D level needed them all; a plan
 *     with Repeat until or If may walk further), and a fix-it level must
 *     start from the same buggy program.
 *
 *   node build/test_quest_ports.js
 */
'use strict';

const path = require('path');
const P = require('./quest_ports.js');

/**
 * Shortest route length (squares walked) in a 2D maze map, start to finish.
 * With gems (square 4) that must all be collected, the route visits every
 * gem first (the 2D maze picked gems up by walking over them).
 */
function shortest2d(map, gemsToo) {
  let start = null, finish = null;
  const gems = [];
  map.forEach((row, y) => row.forEach((v, x) => {
    if (v === 2) start = [x, y];
    if (v === 3) finish = [x, y];
    if (v === 4 && gemsToo) gems.push(x + ',' + y);
  }));
  if (!start || !finish) return -1;
  const all = (1 << gems.length) - 1;
  const key = (x, y, m) => x + ',' + y + ',' + m;
  const seen = new Set([key(start[0], start[1], 0)]);
  let frontier = [[start[0], start[1], 0]], d = 0;
  while (frontier.length) {
    const next = [];
    for (const [x, y, m] of frontier) {
      if (x === finish[0] && y === finish[1] && m === all) return d;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!(map[ny] && map[ny][nx])) continue;
        const g = gems.indexOf(nx + ',' + ny);
        const nm = g === -1 ? m : (m | (1 << g));
        if (seen.has(key(nx, ny, nm))) continue;
        seen.add(key(nx, ny, nm));
        next.push([nx, ny, nm]);
      }
    }
    frontier = next;
    d++;
  }
  return -1;
}

/** Every block type in a program (inside Repeats, Repeat until and Ifs too). */
function flat(list) {
  const out = [];
  (list || []).forEach((b) => {
    out.push(b.type);
    out.push.apply(out, flat(b.body));
    out.push.apply(out, flat(b.other));
  });
  return out;
}

/** Squares Thinka Bot walks when the stored solution runs (warps not counted twice). */
function walked(lv) {
  const M = require(path.join(__dirname, '..', 'appengine', 'maze3d', 'levels.js'));
  const res = M.simulate(lv, M.clone(lv.solution || []));
  return res.events.filter((e) => e.type === 'move').length;
}

/**
 * One for one on the board: the Quest level's path squares, flag, stars,
 * key, door and warp pads sit exactly where the 2D level has them, counted
 * from the start square. Maze Worlds stars were optional, so a port may
 * leave them out (never add one). Returns a list of differences.
 */
function layoutDiff(lv, item) {
  const g = item.data.map || item.data.grid;
  let s2 = null;
  g.forEach((row, y) => row.forEach((v, x) => { if (v === 2) s2 = [x, y]; }));
  const want = {path: [], goal: [], stars: [], keys: [], doors: [], pads: []};
  g.forEach((row, y) => row.forEach((v, x) => {
    if (!v) return;
    const c = (x - s2[0]) + ',' + (y - s2[1]);
    want.path.push(c);
    if (v === 3) want.goal.push(c);
    if (v === 4) want.stars.push(c);
    if (v === 5) want.keys.push(c);
    if (v === 6) want.doors.push(c);
    if (v === 7 || v === 8) want.pads.push(c);
  }));
  const rel = (c) => (c[0] - lv.start[0]) + ',' + (c[1] - lv.start[1]);
  const have = {path: [], goal: [rel(lv.goal)], stars: (lv.stars || []).map(rel), keys: (lv.keys || []).map(rel),
    doors: (lv.doors || []).map(rel), pads: [].concat.apply([], (lv.warps || []).map((p) => p.map(rel)))};
  lv.map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (/[0-9]/.test(row.charAt(x)) || (lv.bridge || []).some((b) => b[0] === x && b[1] === y)) have.path.push(rel([x, y]));
    }
  });
  const out = [];
  const same = (a, b) => a.slice().sort().join(' ') === b.slice().sort().join(' ');
  for (const k of ['path', 'goal', 'keys', 'doors', 'pads']) {
    if (!same(want[k], have[k])) out.push(k + ' squares differ');
  }
  const optional = item.source === 'Maze Worlds';
  if (optional ? have.stars.some((c) => want.stars.indexOf(c) === -1) : !same(want.stars, have.stars)) out.push('stars differ');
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
      // One for one: the same board (path, flag, stars, key, door, pads), facing, walk and bug.
      const d = item.data;
      const dir = d.startDirection != null ? d.startDirection : (d.startDir != null ? d.startDir : 1);
      if (lv.start && lv.start[2] !== dir) errors.push(lv.key + ' starts facing ' + lv.start[2] + ' but ' + ref + ' faces ' + dir);
      if (lv.map && lv.start) layoutDiff(lv, item).forEach((why) => errors.push(lv.key + ': ' + why + ' from ' + ref));
      if (item.source === '2D Maze') {
        // A plan that looks around (Repeat until, If) may walk further than the shortest route.
        const general = flat(lv.solution).some((t) => t === 'until' || t === 'if' || t === 'ifelse');
        const walk = walked(lv);
        const want = shortest2d(d.map, !!d.requireAllCollectibles);
        if (general ? walk < want : walk !== want) {
          errors.push(lv.key + ' walks ' + walk + ' squares but ' + ref + "'s shortest route is " + want);
        }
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
      if (P.inUnit(l.ref, unit) && !ports.has(l.ref)) {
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

module.exports = {coverage, shortest2d, layoutDiff};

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
  console.log('  ✓ every port points at a real 2D level, one Quest level each, one for one (board, facing, walk, starting bug)');
  console.log('  ✓ every unit marked done is fully ported: ' + P.DONE.join(', '));
  console.log('  ✓ the porting table in the plan matches the level data');
  console.log('test_quest_ports passed');
}
