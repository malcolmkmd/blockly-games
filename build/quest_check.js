#!/usr/bin/env node
/**
 * Thinka Quest level checker (`make test-quest`, also run by `make test-levels`).
 *
 * Proves that every Thinka Quest level can be completed, with no browser,
 * using exactly the rules the game runs. How to add and check a level:
 * docs/plans/thinka-quest-levels.md.
 *
 *   node build/quest_check.js                  every level + the self-test
 *   node build/quest_check.js --level 3        one level (by id, or theme/id)
 *   node build/quest_check.js --theme garden   one theme
 *   node build/quest_check.js --self-test      only the self-test
 *   node build/quest_check.js --json           machine-readable report
 *
 * 1. Discovery. Every file under appengine/maze3d/ or appengine/quest/ that
 *    carries the marker "@thinka-quest-levels" is level data: it is loaded
 *    and all of its LEVELS are checked, so a new level needs no test edits.
 *    A file there that holds level maps without the marker, or a marked
 *    file the game page does not load, fails.
 * 2. Data. Grid shape, known tiles, start / goal / stars / rocks / button /
 *    bridge on valid squares, unique ids, known fields, a known palette with
 *    a block chip on the page for each block, target (par) within limits,
 *    links into the game (Games page level count, any maze3d.html?level=N
 *    link) pointing at real levels.
 * 3. Completable. The map type's solver searches for a program by itself,
 *    using only the blocks the child is given, the Repeat numbers the page
 *    allows and the block limit, through the same act() rule the game uses
 *    (appengine/maze3d/levels.js). The reference solution, where present,
 *    must win through the game's own simulate(), use only the palette, and
 *    meet the target. Empty programs and debugging starters must not win.
 *    If a full search is too big, the reference solution is the proof and
 *    the report says so; with neither, the level fails.
 * 4. Pluggable. MAP_TYPES (grid3d today; a 2D platformer adds its own) and
 *    CHALLENGES (build, debug) are tables; a level naming a type that has no
 *    entry fails with a message saying where to add one.
 * 5. Self-test. Deliberately broken levels (impossible, bad tiles, unknown
 *    type, a debugging starter that already wins, a target that is too
 *    easy, ...) must each be caught; a fine level must pass.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO = path.join(__dirname, '..');
const APP = path.join(REPO, 'appengine');
const LEVEL_DIRS = ['maze3d', 'quest'];
const MARKER = '@thinka-quest-levels';
const PAGE = 'maze3d.html';

// ---------------------------------------------------------------------------
// Discovery

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (/\.js$/.test(name)) out.push(full);
  }
  return out;
}

/** Every Quest level file, its levels and its rules. Problems go to `issues`. */
function discover(issues, root) {
  root = root || APP;
  const sources = [];
  const page = fs.readFileSync(path.join(root, PAGE), 'utf8');
  const files = [];
  LEVEL_DIRS.forEach((d) => walk(path.join(root, d), files));
  for (const full of files) {
    const rel = path.relative(root, full).split(path.sep).join('/');
    const text = fs.readFileSync(full, 'utf8');
    const marked = text.indexOf(MARKER) !== -1;
    // A level map is a `map: [` followed by quoted rows.
    const looksLikeLevels = /\bmap:\s*\[\s*['"]/.test(text);
    if (!marked) {
      if (looksLikeLevels) {
        issues.push({where: rel, code: 'undiscoverable', why: rel + ' holds level maps but has no "' + MARKER + '" marker, so they would never be checked'});
      }
      continue;
    }
    if (page.indexOf('src="' + rel) === -1) {
      issues.push({where: rel, code: 'not-loaded', why: rel + ' is Quest level data, but ' + PAGE + ' does not load it (children could never play these levels)'});
    }
    let mod;
    try {
      delete require.cache[require.resolve(full)];
      mod = require(full);
    } catch (err) {
      issues.push({where: rel, code: 'load', why: rel + ' does not load: ' + err.message});
      continue;
    }
    if (!mod || !Array.isArray(mod.LEVELS)) {
      issues.push({where: rel, code: 'load', why: rel + ' has the marker but exports no LEVELS array'});
      continue;
    }
    sources.push({file: rel, rules: mod, levels: mod.LEVELS});
  }
  if (!sources.length) issues.push({where: 'discovery', code: 'none', why: 'no Thinka Quest level files found'});
  return sources;
}

// ---------------------------------------------------------------------------
// Map type: grid3d (Thinka Quest's 3D grid world, appengine/maze3d/levels.js)

const GRID3D_FIELDS = new Set(['id', 'title', 'concept', 'story', 'mission', 'map', 'start', 'goal', 'palette', 'par',
  'solution', 'hints', 'stars', 'rocks', 'switchAt', 'bridge', 'home', 'newBlock', 'debug', 'starter', 'bugs',
  'theme', 'mapType', 'challenge', 'lesson', 'key', 'grades', 'lessons', 'concepts', 'ports', 'keys', 'doors', 'warps', 'nest']);
const ACTIONS = ['forward', 'left', 'right', 'jump', 'pickup', 'press'];

function isCell(c) { return Array.isArray(c) && c.length >= 2 && Number.isInteger(c[0]) && Number.isInteger(c[1]); }
function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }
function cellText(c) { return '(' + c[0] + ', ' + c[1] + ')'; }

/**
 * The structured search (Cycle 16): programs with Repeat until, If, If /
 * else and loops inside loops, as the page builds them. A program is a list
 * of top-level blocks; each block (an action, or a block holding blocks)
 * takes Thinka Bot from one state to the next through the game's own
 * runner (rules.runFrom), so the search walks states in cost buckets
 * (cost = blocks used) like the Repeat search. Blocks that hold blocks are
 * grown from smaller ones, up to the room left under the target and the
 * level's depth. Stops at `budget` work and then says it is incomplete.
 */
function structuredSearch(lv, ctx, limit, budget) {
  const R = ctx.rules, L = R.LIMITS;
  const acts = lv.palette.filter((k) => ACTIONS.indexOf(k) !== -1);
  const boxes = lv.palette.filter((k) => (R.CONTAINERS || {})[k]);
  const deep = R.maxDepth(lv);
  // A loop inside a loop never needs to run more times than the board is long.
  const maxCount = Math.min(L.repeatMax, Math.max(lv.map.length, lv.map[0].length));
  let work = 0, complete = true;
  const key = (s) => s.x + ',' + s.y + ',' + s.dir + ',' + (s.bridgeUp ? 1 : 0) + (s.key ? 'k' : '') + ',' + Object.keys(s.stars).sort().join('|');
  // Every block list of exactly `size` blocks at `depth` (1 = top), memoised.
  const memoSeq = new Map(), memoOne = new Map();
  function seqs(size, depth) {
    const k = size + '/' + depth;
    if (memoSeq.has(k)) return memoSeq.get(k);
    const out = [];
    if (size > 0) {
      for (let first = 1; first <= size; first++) {
        for (const b of ones(first, depth)) {
          if (first === size) out.push([b]);
          else {
            for (const rest of seqs(size - first, depth)) {
              const nx = rest[0];
              // Skip lists that undo themselves (left then right).
              if ((b.type === 'left' && nx.type === 'right') || (b.type === 'right' && nx.type === 'left')) continue;
              // Three turns the same way are one turn the other way.
              if (b.type === nx.type && (b.type === 'left' || b.type === 'right') && rest[1] && rest[1].type === b.type) continue;
              out.push([b].concat(rest));
            }
          }
          if (out.length > 400000) { complete = false; break; }
        }
      }
    }
    memoSeq.set(k, out);
    return out;
  }
  // Every single block of exactly `size` blocks (itself plus what it holds).
  function ones(size, depth) {
    const k = size + '/' + depth;
    if (memoOne.has(k)) return memoOne.get(k);
    const out = [];
    if (size === 1) acts.forEach((a) => out.push({type: a}));
    else if (depth < deep + 1) {
      for (const t of boxes) {
        if (depth > deep) continue;
        if (t === 'ifelse') {
          for (let a = 1; a < size - 1; a++) {
            for (const body of seqs(a, depth + 1)) {
              for (const other of seqs(size - 1 - a, depth + 1)) {
                for (const side of R.SIDES) out.push({type: t, side: side, body: body, other: other});
              }
            }
          }
        } else {
          for (const body of seqs(size - 1, depth + 1)) {
            // Never the shortest: a loop holding only one loop (2[3[F]] is 6[F]), or only turns.
            if ((t === 'repeat' || t === 'until') && body.length === 1 && body[0].type === 'repeat') continue;
            if (t === 'repeat' && body.every((x) => x.type === 'left' || x.type === 'right')) continue;
            // A top-level Repeat tries its counts when it runs; one inside a block lists them.
            if (t === 'repeat' && depth === 1) out.push({type: t, count: 0, body: body});
            else if (t === 'repeat') for (let n = L.repeatMin; n <= maxCount; n++) out.push({type: t, count: n, body: body});
            else if (t === 'until') out.push({type: t, body: body});
            else for (const side of R.SIDES) out.push({type: t, side: side, body: body});
          }
        }
      }
    }
    memoOne.set(k, out);
    return out;
  }
  const start = R.startState(lv);
  const bestCost = new Map([[key(start), 0]]);
  const buckets = [[{s: start, prog: [], steps: 0}]];
  let found = null, foundCost = Infinity;
  // Total cost T = 1, 2, ...: every state reached for c < T, followed by
  // every block of exactly T - c blocks. Smaller programs always come first,
  // and the buckets below T are final when T is tried.
  for (let T = 1; T <= limit && T < foundCost && complete; T++) {
    for (let c = 0; c < T && complete; c++) {
      const size = T - c;
      if (size > L.maxBlocks) continue;
      for (const node of buckets[c] || []) {
        if (bestCost.get(key(node.s)) < c) continue;
        const push = (st, prog, steps) => {
          if (steps > L.maxSteps) return;
          if (R.isWin(lv, st)) { if (T < foundCost) { found = prog; foundCost = T; } return; }
          const k = key(st);
          if (bestCost.has(k) && bestCost.get(k) <= T) return;
          bestCost.set(k, T);
          (buckets[T] = buckets[T] || []).push({s: st, prog: prog, steps: steps});
        };
        for (const b of ones(size, 1)) {
          if (work > budget) { complete = false; break; }
          if (b.type === 'repeat') {
            // Run the body again and again: Repeat 2, 3, ... (pass 1 first).
            let s = node.s, steps = node.steps;
            for (let n = 1; n <= L.repeatMax; n++) {
              work++;
              const r = R.runFrom(lv, s, b.body, steps);
              if (!r.ok) break;
              s = r.st; steps = r.steps;
              if (n >= L.repeatMin) push(s, node.prog.concat([Object.assign({}, b, {count: n})]), steps);
            }
          } else {
            work++;
            const r = R.runFrom(lv, node.s, [b], node.steps);
            if (r.ok) push(r.st, node.prog.concat([b]), r.steps);
          }
        }
        if (!complete || found) break;
      }
      if (found && foundCost <= T) break;
    }
  }
  return {found: found ? JSON.parse(JSON.stringify(found)) : null, complete: complete, work: work};
}

const grid3d = {
  label: 'Thinka Quest 3D grid',

  /** Data checks. Returns a list of reasons (empty = fine). */
  validate(lv, ctx) {
    const R = ctx.rules;
    const errs = [];
    for (const k of Object.keys(lv)) if (!GRID3D_FIELDS.has(k)) errs.push('unknown field "' + k + '" (typo?)');
    if (!Array.isArray(lv.map) || !lv.map.length || !lv.map.every((r) => typeof r === 'string' && r.length)) {
      errs.push('map must be a list of text rows');
      return errs;
    }
    const cols = lv.map[0].length, rows = lv.map.length;
    if (!lv.map.every((r) => r.length === cols)) errs.push('map rows are not all ' + cols + ' squares wide');
    lv.map.forEach((r, y) => {
      for (let x = 0; x < r.length; x++) {
        if ('.#01234'.indexOf(r.charAt(x)) === -1) errs.push('unknown tile "' + r.charAt(x) + '" at ' + cellText([x, y]) + ' (known: . # 0-4)');
      }
    });
    const tile = (c) => (isCell(c) && c[1] >= 0 && c[1] < rows && c[0] >= 0 && c[0] < cols) ? lv.map[c[1]].charAt(c[0]) : '';
    const isPath = (c) => /[0-4]/.test(tile(c));
    const onBridge = (c) => (lv.bridge || []).some((b) => same(b, c));
    const rock = (c) => (lv.rocks || []).some((r) => same(r, c));
    if (!Array.isArray(lv.start) || lv.start.length !== 3 || !isCell(lv.start)) errs.push('start must be [x, y, direction]');
    else {
      if (![0, 1, 2, 3].includes(lv.start[2])) errs.push('start direction must be 0-3 (north, east, south, west)');
      if (!isPath(lv.start)) errs.push('start ' + cellText(lv.start) + ' is not on a path square');
      if (rock(lv.start)) errs.push('start is on a rock');
    }
    if (!isCell(lv.goal) || lv.goal.length !== 2) errs.push('goal must be [x, y]');
    else {
      if (!isPath(lv.goal) && !(tile(lv.goal) === '.' && onBridge(lv.goal))) errs.push('goal ' + cellText(lv.goal) + ' is not on a path or bridge square');
      if (rock(lv.goal)) errs.push('goal is on a rock');
    }
    const seen = new Set();
    for (const s of lv.stars || []) {
      if (!isCell(s)) { errs.push('a star is not [x, y]'); continue; }
      if (seen.has(s.join())) errs.push('two stars on ' + cellText(s));
      seen.add(s.join());
      if (!isPath(s) && !(tile(s) === '.' && onBridge(s))) errs.push('star ' + cellText(s) + ' is not on a path or bridge square');
      if (rock(s)) errs.push('star ' + cellText(s) + ' is on a rock');
    }
    for (const r of lv.rocks || []) {
      if (!isCell(r) || !isPath(r)) errs.push('rock ' + (isCell(r) ? cellText(r) : '?') + ' is not on a path square');
    }
    if (lv.switchAt) {
      if (!isPath(lv.switchAt)) errs.push('button ' + cellText(lv.switchAt) + ' is not on a path square');
      if (rock(lv.switchAt)) errs.push('button is under a rock');
      if (!(lv.bridge || []).length) errs.push('button has no bridge to lift');
      if ((lv.palette || []).indexOf('press') === -1) errs.push('level has a button but no Press button block');
    }
    for (const b of lv.bridge || []) {
      if (!isCell(b) || tile(b) !== '.') errs.push('bridge square ' + (isCell(b) ? cellText(b) : '?') + ' is not over water');
    }
    if ((lv.bridge || []).length && !lv.switchAt) errs.push('bridge has no button');
    // Keys, doors and warp pads (Cycle 16): on free path squares, one key for the doors, pads in pairs.
    const taken = new Map();
    const claim = (c, what) => {
      if (!isCell(c)) { errs.push('a ' + what + ' is not [x, y]'); return; }
      if (!isPath(c)) errs.push(what + ' ' + cellText(c) + ' is not on a path square');
      if (rock(c)) errs.push(what + ' ' + cellText(c) + ' is under a rock');
      if (taken.has(c.join())) errs.push(what + ' ' + cellText(c) + ' sits on the ' + taken.get(c.join()));
      taken.set(c.join(), what);
    };
    if (isCell(lv.start)) taken.set(lv.start[0] + ',' + lv.start[1], 'start');
    (lv.keys || []).forEach((c) => claim(c, 'key'));
    (lv.doors || []).forEach((c) => {
      claim(c, 'door');
      if (isCell(lv.goal) && same(c, lv.goal)) errs.push('a door is on the flag');
      if ((lv.stars || []).some((st) => same(st, c))) errs.push('a door is on a star');
    });
    if ((lv.keys || []).length > 1) errs.push('one key per level (it opens every door)');
    if ((lv.keys || []).length && !(lv.doors || []).length) errs.push('the key has no door to open');
    if ((lv.doors || []).length && !(lv.keys || []).length) errs.push('the door has no key, so it can never open');
    (lv.warps || []).forEach((pair, i) => {
      if (!Array.isArray(pair) || pair.length !== 2) { errs.push('warp pads come in pairs (pair ' + (i + 1) + ')'); return; }
      pair.forEach((c) => {
        claim(c, 'warp pad');
        if (isCell(lv.goal) && isCell(c) && same(c, lv.goal)) errs.push('a warp pad is on the flag');
      });
    });
    if (lv.nest != null && lv.nest !== true) errs.push('nest must be true (loops inside loops) or left out');
    // Palette: known blocks, no repeats, a chip on the page for each.
    if (!Array.isArray(lv.palette) || !lv.palette.length) errs.push('palette must list the blocks the child gets');
    else {
      const set = new Set();
      for (const k of lv.palette) {
        if (!R.BLOCKS || !R.BLOCKS[k]) errs.push('palette block "' + k + '" is not a known block');
        else if (ctx.chips && !ctx.chips.has(k)) errs.push('palette block "' + k + '" has no chip on ' + PAGE);
        if (set.has(k)) errs.push('palette lists "' + k + '" twice');
        set.add(k);
      }
      if (lv.newBlock && lv.palette.indexOf(lv.newBlock) === -1) errs.push('newBlock "' + lv.newBlock + '" is not in the palette');
      for (const h of lv.hints || []) {
        if (h && h.glow && lv.palette.indexOf(h.glow) === -1) errs.push('a hint glows "' + h.glow + '", which is not in the palette');
      }
    }
    const max = R.LIMITS.maxBlocks;
    if (!Number.isInteger(lv.par) || lv.par < 1 || lv.par > max) errs.push('target (par) must be a whole number from 1 to ' + max);
    return errs;
  },

  /** Problems with a stored program's shape (blocks the child could not build). */
  programErrors(lv, prog, ctx, what) {
    const R = ctx.rules, L = R.LIMITS, errs = [];
    const deep = R.maxDepth ? R.maxDepth(lv) : 1;
    const NAMES = {repeat: 'Repeat', until: 'Repeat until', if: 'If', ifelse: 'If / else'};
    if (!Array.isArray(prog)) return [what + ' is not a list of blocks'];
    (function scan(list, depth) {
      for (const b of list) {
        if (!b || typeof b.type !== 'string') { errs.push(what + ' has a block with no type'); continue; }
        if (lv.palette.indexOf(b.type) === -1) errs.push(what + ' uses "' + b.type + '", which is not in the palette');
        const box = R.CONTAINERS ? R.CONTAINERS[b.type] : b.type === 'repeat';
        if (box) {
          if (depth > deep) {
            errs.push(what + ' puts a ' + NAMES[b.type] + ' inside another block' + (deep === 1 ? '' : ' ' + deep + ' deep') +
              ' (this level allows ' + (deep === 1 ? 'no blocks inside blocks inside loops' : deep + ' levels') + ')');
          }
          if (b.type === 'repeat' && (!Number.isInteger(b.count) || b.count < L.repeatMin || b.count > L.repeatMax)) {
            errs.push(what + ' has Repeat ' + b.count + ' (the page allows ' + L.repeatMin + '-' + L.repeatMax + ')');
          }
          if ((b.type === 'if' || b.type === 'ifelse') && (R.SIDES || []).indexOf(b.side) === -1) {
            errs.push(what + ' has an If with no way picked (left, ahead or right)');
          }
          if (!Array.isArray(b.body) || !b.body.length) errs.push(what + ' has an empty ' + NAMES[b.type]);
          else scan(b.body, depth + 1);
          if (b.type === 'ifelse') {
            if (!Array.isArray(b.other) || !b.other.length) errs.push(what + ' has an If / else with nothing in "else"');
            else scan(b.other, depth + 1);
          } else if (b.other) errs.push(what + ' gives a "' + b.type + '" block an else part');
        } else if (b.body || b.other) errs.push(what + ' gives a "' + b.type + '" block a body');
      }
    })(prog, 1);
    if (R.countBlocks(prog) > L.maxBlocks) errs.push(what + ' has more than ' + L.maxBlocks + ' blocks');
    return errs;
  },

  /** Already on the flag with nothing to pick up? (Then a lone turn wins.) */
  wonAtStart(lv, ctx) {
    return ctx.rules.isWin(lv, ctx.rules.startState(lv));
  },

  /** Through the game's own simulate(). */
  run(lv, prog, ctx) {
    return ctx.rules.simulate(lv, JSON.parse(JSON.stringify(prog || [])));
  },

  /**
   * The solver. Programs are what the page can build: a list of action
   * blocks and Repeat blocks (count repeatMin-repeatMax) holding action
   * blocks. Cost = blocks used. Every move goes through the game's act().
   *   plain: shortest program with no Repeat (breadth-first, up to maxBlocks)
   *   best:  shortest program with Repeats, searched up to the target (par)
   */
  search(lv, ctx, opts) {
    const R = ctx.rules, L = R.LIMITS;
    const budget = (opts && opts.budget) || 400000;
    const acts = lv.palette.filter((k) => ACTIONS.indexOf(k) !== -1);
    const hasRepeat = lv.palette.indexOf('repeat') !== -1;
    let work = 0;
    const key = (s) => s.x + ',' + s.y + ',' + s.dir + ',' + (s.bridgeUp ? 1 : 0) + (s.key ? 'k' : '') + ',' + Object.keys(s.stars).sort().join('|');
    const start = R.startState(lv);
    const deep = R.maxDepth ? R.maxDepth(lv) : 1;
    const structured = deep > 1 || lv.palette.some((k) => k === 'until' || k === 'if' || k === 'ifelse');

    // 1. Plain breadth-first search (no Repeat), up to the block limit.
    let plain = null;
    {
      const prev = new Map([[key(start), null]]);
      let frontier = [start];
      if (!R.isWin(lv, start)) {
        for (let depth = 1; depth <= L.maxBlocks && frontier.length && !plain; depth++) {
          const next = [];
          for (const s of frontier) {
            for (const a of acts) {
              work++;
              const r = R.act(lv, s, a);
              if (!r.ok) continue;
              const k = key(r.st);
              if (prev.has(k)) continue;
              prev.set(k, {from: key(s), a: a});
              if (R.isWin(lv, r.st)) {
                const prog = [];
                for (let at = k; prev.get(at); at = prev.get(at).from) prog.unshift({type: prev.get(at).a});
                plain = prog;
                break;
              }
              next.push(r.st);
            }
            if (plain) break;
          }
          frontier = next;
        }
      }
    }

    // 2. With Repeats: cheapest program up to the target, by cost buckets.
    let best = plain && plain.length <= lv.par ? plain : null;
    let complete = true;
    if (structured && (!best || best.length > 1)) {
      // Conditions, Repeat until or loops inside loops: the structured search.
      const got = structuredSearch(lv, ctx, best ? best.length - 1 : lv.par, budget);
      complete = got.complete;
      work += got.work;
      if (got.found && (!best || R.countBlocks(got.found) < R.countBlocks(best))) best = got.found;
    } else if (hasRepeat && (!best || best.length > 1)) {
      const limit = best ? best.length - 1 : lv.par;  // look for anything cheaper than plain
      const bestCost = new Map([[key(start), 0]]);
      const buckets = [[{s: start, prog: [], steps: 0}]];
      let found = null, foundCost = Infinity;
      // Stop once nothing cheaper than the best win can still turn up.
      for (let cost = 0; cost <= limit && cost + 1 < foundCost; cost++) {
        for (const node of buckets[cost] || []) {
          if (bestCost.get(key(node.s)) < cost) continue;
          const push = (st, prog, c, steps) => {
            if (c > limit || c >= foundCost || steps > L.maxSteps) return;
            if (R.isWin(lv, st)) { found = prog; foundCost = c; return; }
            const k = key(st);
            if (bestCost.has(k) && bestCost.get(k) <= c) return;
            bestCost.set(k, c);
            (buckets[c] = buckets[c] || []).push({s: st, prog: prog, steps: steps});
          };
          for (const a of acts) {
            work++;
            const r = R.act(lv, node.s, a);
            if (r.ok) push(r.st, node.prog.concat([{type: a}]), cost + 1, node.steps + 1);
          }
          // Repeat(n, body): bodies grown one block at a time; a body whose
          // first pass fails can never be fixed by adding blocks after it.
          const room = limit - cost - 1;
          const grow = (s0, body) => {
            if (work > budget) { complete = false; return; }
            for (const a of acts) {
              // Skip bodies that undo themselves (left then right, and so on).
              const last = body[body.length - 1];
              if ((last === 'left' && a === 'right') || (last === 'right' && a === 'left')) continue;
              work++;
              const r = R.act(lv, s0, a);
              if (!r.ok) continue;
              const nb = body.concat([a]);
              // Run the whole body again and again: Repeat 2, 3, ...
              let s = r.st, ok = true;
              for (let n = 2; n <= L.repeatMax && ok; n++) {
                for (const t of nb) {
                  work++;
                  const q = R.act(lv, s, t);
                  if (!q.ok) { ok = false; break; }
                  s = q.st;
                }
                if (ok) {
                  push(s, node.prog.concat([{type: 'repeat', count: n, body: nb.map((t) => ({type: t}))}]),
                      cost + 1 + nb.length, node.steps + 1 + n * nb.length);
                }
              }
              if (nb.length < room) grow(r.st, nb);
            }
          };
          if (room >= 1) grow(node.s, []);
          if (work > budget) { complete = false; break; }
        }
        if (!complete) break;
      }
      if (found && (!best || R.countBlocks(found) < R.countBlocks(best))) best = found;
    }
    return {plain: plain, plainBlocks: plain ? plain.length : Infinity, best: best,
      bestBlocks: best ? R.countBlocks(best) : Infinity, complete: complete, work: work};
  },

  /**
   * Debugging levels: every program one block away from the starter. One
   * block away = change one block, take one away, or add one anywhere
   * (the page lets a child do each of these).
   */
  oneBlockFixes(lv, ctx) {
    const R = ctx.rules, L = R.LIMITS, acts = lv.palette.filter((k) => ACTIONS.indexOf(k) !== -1);
    const fixes = [];
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const starter = clone(lv.starter);
    const tryProg = (what) => { if (R.simulate(lv, clone(starter)).pass) fixes.push(what); };
    const kids = (b) => [b.body, b.other].filter(Array.isArray);
    // Change one block: another action, another Repeat number, another way for an If.
    (function visit(list, pathTxt) {
      list.forEach((b, i) => {
        const where = pathTxt + (i + 1);
        if (b.type === 'repeat') {
          for (let n = L.repeatMin; n <= L.repeatMax; n++) {
            if (n === b.count) continue;
            const old = b.count; b.count = n; tryProg('block ' + where + ': Repeat ' + n); b.count = old;
          }
        } else if (b.type === 'if' || b.type === 'ifelse') {
          for (const side of R.SIDES || []) {
            if (side === b.side) continue;
            const old = b.side; b.side = side; tryProg('block ' + where + ': If path ' + side); b.side = old;
          }
        } else if (!(R.CONTAINERS || {})[b.type]) {
          for (const a of acts) {
            if (a === b.type) continue;
            const old = b.type; b.type = a; tryProg('block ' + where + ': ' + a); b.type = old;
          }
        }
        kids(b).forEach((k, j) => visit(k, where + (j ? 'e.' : '.')));
      });
    })(starter, '');
    // Take one block away, or add one, at every place (top level and inside every block).
    (function visit(list, pathTxt) {
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        list.splice(i, 1);
        if (R.countBlocks(starter)) tryProg('take away block ' + pathTxt + (i + 1));
        list.splice(i, 0, b);
        kids(b).forEach((k, j) => visit(k, pathTxt + (i + 1) + (j ? 'e.' : '.')));
      }
      for (let i = 0; i <= list.length; i++) {
        for (const a of acts) {
          list.splice(i, 0, {type: a});
          if (R.countBlocks(starter) <= L.maxBlocks) tryProg('add ' + a + ' at ' + pathTxt + (i + 1));
          list.splice(i, 1);
        }
      }
    })(starter, '');
    return fixes;
  },
};

/**
 * Map types. platform2d (a side-view 2D platformer sharing the Quest shell,
 * blocks, world map and progress) is declared so levels can name it, but it
 * is not built yet: no game, no rules, no solver. Its levels are refused
 * until maze3d-more-levels builds it and gives it validate / run / search
 * here (never ship an unverified level).
 */
const MAP_TYPES = {
  grid3d: grid3d,
  platform2d: {label: '2D platformer (side view)', planned: true, builtIn: 'maze3d-more-levels'},
};

// ---------------------------------------------------------------------------
// Challenge types

function uses(list, type) {
  return (list || []).some((b) => b.type === type || (b.body && uses(b.body, type)) || (b.other && uses(b.other, type)));
}

/** A straight walk: only Move forward blocks (inside Repeats too). */
function straightWalk(lv) {
  let only = true, any = false;
  (function scan(list) {
    (list || []).forEach((b) => {
      if (b.type === 'forward') any = true;
      else if (b.type === 'repeat') scan(b.body);
      else only = false;
    });
  })(lv.solution);
  return only && any;
}

/**
 * Similar problems never come several in a row (Grades 1-3 decision, 30 Dec
 * 2026): in every section, for Grades 1-3 and for Grades 4-9, at most
 * MAX_STRAIGHT straight walks follow each other in the order a child plays.
 */
const MAX_STRAIGHT = 2;
function runChecks(all, issues) {
  const bySection = new Map();
  for (const {lv} of all) {
    if (!bySection.has(lv.theme)) bySection.set(lv.theme, []);
    bySection.get(lv.theme).push(lv);
  }
  for (const [sec, list] of bySection) {
    for (const band of [[1, 2, 3], [4, 5, 6, 7, 8, 9]]) {
      for (const g of band) {
        const mine = list.filter((lv) => !lv.grades || lv.grades.indexOf(g) !== -1);
        let run = [];
        let worst = [];
        for (const lv of mine) {
          if (straightWalk(lv)) run.push(lv.key);
          else run = [];
          if (run.length > worst.length) worst = run.slice();
        }
        if (worst.length > MAX_STRAIGHT) {
          issues.push({where: 'quest/' + sec + '.txt', code: 'straight-run', why: 'Grade ' + g + ' gets ' + worst.length +
            ' straight walks in a row (' + worst.join(', ') + '); mix them with other levels (at most ' + MAX_STRAIGHT + ' in a row)'});
          break;
        }
      }
    }
  }
}

/** The child builds a program from an empty box. */
function checkBuild(lv, ctx, map, out) {
  const R = ctx.rules;
  // Empty programs never win, and the level is not won before a move.
  if (map.run(lv, [], ctx).pass) out.errors.push('an empty program wins');
  if (map.wonAtStart && map.wonAtStart(lv, ctx)) out.errors.push('the level is won before any move (Thinka Bot starts on the flag with nothing to do)');
  // The reference solution, if there is one.
  let refOk = false;
  if (lv.solution != null) {
    const shape = map.programErrors(lv, lv.solution, ctx, 'the reference solution');
    out.errors.push.apply(out.errors, shape);
    const res = map.run(lv, lv.solution, ctx);
    const blocks = R.countBlocks(lv.solution);
    if (!res.pass) out.errors.push('the reference solution does not win: ' + res.reason);
    else if (blocks > lv.par) out.errors.push('the reference solution uses ' + blocks + ' blocks, over the target of ' + lv.par);
    else if (!shape.length) refOk = true;
    if (refOk) out.notes.push('reference solution wins in ' + blocks + ' blocks');
  }
  // The independent search.
  const found = map.search(lv, ctx, ctx.opts);
  out.search = {plain: found.plainBlocks, best: found.bestBlocks, complete: found.complete, work: found.work};
  const show = (p) => p.map((b) => b.type === 'repeat' ? 'Repeat ' + b.count + ' [' + show(b.body) + ']' :
    b.type === 'until' ? 'Repeat until [' + show(b.body) + ']' :
    b.type === 'if' ? 'If ' + b.side + ' [' + show(b.body) + ']' :
    b.type === 'ifelse' ? 'If ' + b.side + ' [' + show(b.body) + '] else [' + show(b.other) + ']' : b.type).join(', ');
  if (found.best && found.bestBlocks <= lv.par) {
    out.method = 'search';
    out.notes.push('solver found ' + (/^(8|11|18)$/.test(String(found.bestBlocks)) ? 'an ' : 'a ') + found.bestBlocks + '-block win by itself' +
        (uses(found.best, 'repeat') ? ' with a Repeat' : '') + ' (target ' + lv.par + ')');
    if (uses(found.best, 'repeat') && found.plain) out.notes.push('without a Repeat it takes ' + found.plainBlocks);
    if (found.complete && found.bestBlocks < lv.par) {
      out.errors.push('the target is too easy: ' + found.bestBlocks + ' blocks win (' + show(found.best) + '), but the target says ' + lv.par);
    }
    const BOX = {repeat: 'Repeat', until: 'Repeat until', if: 'If', ifelse: 'If / else'};
    const used = Object.keys(BOX).filter((t) => uses(lv.solution, t));
    if (found.complete && used.length && found.plainBlocks <= lv.par) {
      out.errors.push('the ' + BOX[used[0]] + ' is not needed: ' + found.plainBlocks + ' plain blocks meet the target (' + show(found.plain) + ')');
    }
  } else if (found.complete) {
    if (found.plain) {
      out.errors.push('no program within the target of ' + lv.par + ' blocks wins; the best the solver found is ' +
          found.plainBlocks + ' blocks (' + show(found.plain) + ')');
    } else {
      out.errors.push('unsolvable: no program from this palette reaches the goal' + ((lv.stars || []).length ? ' with every star' : '') +
          ' (no plain program up to ' + R.LIMITS.maxBlocks + ' blocks' + (lv.palette.indexOf('repeat') !== -1 ? ', none with Repeat within the target' : '') + ')');
    }
    if (refOk) out.errors.push('checker disagreement: the reference solution wins but the full search found nothing (fix the solver)');
  } else if (refOk) {
    out.method = 'reference';
    out.notes.push('full search too big (' + found.work + ' steps tried); proved by the reference solution through the game rules');
  } else {
    out.errors.push('no way to verify: the search was too big and there is no winning reference solution');
  }
  if (found.plain && !found.best) out.notes.push('plain moves win in ' + found.plainBlocks);
}

/**
 * Fewest changes from one program to another, the way a child edits on the
 * page: change one block (another action, another Repeat number, another
 * way for an If), take one block away or add one, inside blocks too. A
 * block that holds blocks counts each block inside it when it is added or
 * taken away.
 */
function blocksIn(b) {
  let n = 1;
  (b.body || []).forEach((c) => { n += blocksIn(c); });
  (b.other || []).forEach((c) => { n += blocksIn(c); });
  return n;
}
function blockDistance(a, b) {
  if (a.type !== b.type) return (a.body || b.body) ? blocksIn(a) + blocksIn(b) : 1;
  let d = 0;
  if (a.count !== b.count) d++;
  if (a.side !== b.side) d++;
  if (a.body || b.body) d += editDistance(a.body || [], b.body || []);
  if (a.other || b.other) d += editDistance(a.other || [], b.other || []);
  return d;
}
function editDistance(a, b) {
  const d = [];
  for (let i = 0; i <= a.length; i++) {
    d[i] = [];
    for (let j = 0; j <= b.length; j++) {
      if (!i && !j) d[i][j] = 0;
      else if (!i) d[i][j] = d[i][j - 1] + blocksIn(b[j - 1]);
      else if (!j) d[i][j] = d[i - 1][j] + blocksIn(a[i - 1]);
      else d[i][j] = Math.min(d[i - 1][j] + blocksIn(a[i - 1]), d[i][j - 1] + blocksIn(b[j - 1]), d[i - 1][j - 1] + blockDistance(a[i - 1], b[j - 1]));
    }
  }
  return d[a.length][b.length];
}

/** The child gets a buggy program and changes it. */
function checkDebug(lv, ctx, map, out) {
  if (!lv.debug) out.errors.push('debug challenge levels need debug: true (the page marks them)');
  if (!Array.isArray(lv.starter) || !lv.starter.length) {
    out.errors.push('a debugging level needs a starter program');
    return;
  }
  out.errors.push.apply(out.errors, map.programErrors(lv, lv.starter, ctx, 'the starter'));
  const res = map.run(lv, lv.starter, ctx);
  if (res.pass) out.errors.push('the debugging starter already wins');
  else if (!res.failBlock) out.errors.push('the debugging starter does not stop on a block (nothing to mark)');
  const fixes = map.oneBlockFixes(lv, ctx);
  const bugs = lv.bugs || 1;
  if (bugs === 1) {
    if (!fixes.length) out.errors.push('no one-block change of the starter wins');
    else out.notes.push('solver found ' + fixes.length + ' one-block fix' + (fixes.length === 1 ? '' : 'es') + ' (' + fixes.slice(0, 2).join('; ') + ')');
  }
  if (lv.solution != null && Array.isArray(lv.solution)) {
    // Changes = blocks changed, taken away or added, inside blocks too.
    const diff = editDistance(lv.starter, lv.solution);
    if (diff !== bugs) out.errors.push('the reference fix makes ' + diff + ' change' + (diff === 1 ? '' : 's') + '; the level says ' + bugs +
        (bugs === 1 ? '' : ' (bugs: ' + bugs + ')'));
  }
  if (bugs > 1 && fixes.length) out.errors.push('the level says ' + bugs + ' bugs, but one change already wins (' + fixes[0] + ')');
  checkBuild(lv, ctx, map, out);
}

const CHALLENGES = {build: {label: 'build a program', check: checkBuild}, debug: {label: 'fix a buggy program', check: checkDebug}};

// ---------------------------------------------------------------------------
// Checking

function pageChips() {
  const html = fs.readFileSync(path.join(APP, PAGE), 'utf8');
  return new Set((html.match(/data-add="([a-z_]+)"/g) || []).map((m) => m.slice(10, -1)));
}

/** Check one level: {key, id, title, theme, type, ok, method, errors, notes}. */
function checkLevel(lv, ctx) {
  const out = {id: lv && lv.id, title: lv && lv.title, theme: lv && lv.theme, file: ctx.file,
    type: (lv && lv.mapType) + '/' + (lv && lv.challenge), errors: [], notes: [], method: ''};
  out.key = (out.theme || '?') + '/' + out.id;
  if (!lv || typeof lv !== 'object') { out.errors.push('not a level object'); return out; }
  if (!Number.isInteger(lv.id) || lv.id < 1) out.errors.push('id must be a whole number from 1');
  if (typeof lv.title !== 'string' || !lv.title.trim()) out.errors.push('needs a title');
  if (typeof lv.theme !== 'string' || !/^[a-z0-9-]+$/.test(lv.theme)) out.errors.push('needs a theme (a lower-case name like "garden")');
  if (!Array.isArray(lv.mission) || lv.mission.length !== 2 || !lv.mission.every((t) => typeof t === 'string' && t)) {
    out.errors.push('needs a mission: [icon, one short line]');
  }
  // Quest data tags (packed from quest/*.txt): a stable name, grades, lessons, concepts.
  if (typeof lv.key !== 'string' || !/^[a-z][a-z0-9-]*$/.test(lv.key)) out.errors.push('needs a stable name (key) like "karoo-two-steps"');
  else if (lv.theme && lv.key.indexOf(lv.theme + '-') !== 0) out.errors.push('its name "' + lv.key + '" must start with its section "' + lv.theme + '-"');
  if (!Array.isArray(lv.grades) || !lv.grades.length || !lv.grades.every((g) => Number.isInteger(g) && g >= 1 && g <= 9)) {
    out.errors.push('needs grades from 1 to 9 (which children see it)');
  }
  if (!Array.isArray(lv.lessons) || !lv.lessons.every((w) => /^t[1-4]w([1-9]|1[0-2])$/.test(w))) {
    out.errors.push('lessons must be lesson weeks like t1w5 (Term 1, Week 5)');
  }
  if (!Array.isArray(lv.concepts) || !lv.concepts.length || !lv.concepts.every((c) => /^[a-z-]+$/.test(c))) {
    out.errors.push('needs concepts: one or more lower-case words, like "sequencing turns"');
  }
  if (ctx.sections) {
    const sec = ctx.sections.find((x) => x.id === lv.theme);
    if (!sec) out.errors.push('its section "' + lv.theme + '" is not in quest/sections.txt');
    else if (sec.status === 'planned') out.errors.push('its section "' + lv.theme + '" is still "planned" (coming soon), so children cannot reach it');
  }
  const map = MAP_TYPES[lv.mapType];
  const ch = CHALLENGES[lv.challenge];
  if (map && map.planned) {
    out.errors.push('map type "' + lv.mapType + '" (' + map.label + ') is declared but not built yet: there is no game or checker ' +
        'for it, so its levels cannot ship (it is built in ' + map.builtIn + ')');
    return out;
  }
  if (!map) {
    out.errors.push(lv.mapType ? 'unknown map type "' + lv.mapType + '": no checker for it (add one to MAP_TYPES in build/quest_check.js)'
      : 'needs a mapType (known: ' + Object.keys(MAP_TYPES).join(', ') + ')');
  }
  if (!ch) {
    out.errors.push(lv.challenge ? 'unknown challenge type "' + lv.challenge + '": no checker for it (add one to CHALLENGES in build/quest_check.js)'
      : 'needs a challenge (known: ' + Object.keys(CHALLENGES).join(', ') + ')');
  }
  if (!map || !ch) return out;
  const bad = map.validate(lv, ctx);
  if (bad.length) { out.errors.push.apply(out.errors, bad); return out; }
  if (lv.debug && lv.challenge !== 'debug') out.errors.push('debug: true needs challenge "debug"');
  try {
    ch.check(lv, ctx, map, out);
  } catch (err) {
    out.errors.push('checker crashed: ' + (err.stack || err).toString().split('\n').slice(0, 2).join(' '));
  }
  return out;
}

/** Checks across levels: unique ids, Games page count, links into the game. */
function crossChecks(all, issues, opts) {
  const ids = new Map();
  for (const {lv, file} of all) {
    if (ids.has(lv.id)) issues.push({where: file, code: 'duplicate-id', why: 'two levels use id ' + lv.id + ' (' + ids.get(lv.id) + ' and ' + file + '); progress keys maze3d<id> would clash'});
    else ids.set(lv.id, file);
  }
  const sorted = Array.from(ids.keys()).sort((a, b) => a - b);
  sorted.forEach((id, i) => {
    if (id !== i + 1) issues.push({where: 'ids', code: 'id-gap', why: 'level ids must run 1..' + sorted.length + ' with no gaps (found ' + id + ' at place ' + (i + 1) + ')'});
  });
  const keys = new Map();
  for (const {lv, file} of all) {
    if (!lv.key) continue;
    if (keys.has(lv.key)) issues.push({where: file, code: 'duplicate-key', why: 'two levels are called "' + lv.key + '" (levels ' + keys.get(lv.key) + ' and ' + lv.id + '); ?id= links would clash'});
    else keys.set(lv.key, lv.id);
  }
  runChecks(all, issues);
  if (opts && opts.skipLinks) return;
  // The packed data (quest/*.txt -> maze3d/quest-data.js) must be fresh and loaded first.
  const fresh = require('./pack_quest.js').fresh();
  if (fresh.errors.length) fresh.errors.forEach((e) => issues.push({where: 'quest/', code: 'format', why: e}));
  else if (!fresh.ok) issues.push({where: 'maze3d/quest-data.js', code: 'stale-pack', why: 'maze3d/quest-data.js does not match quest/*.txt: run make quest-levels'});
  for (const page of [PAGE, 'quest.html']) {
    const html = fs.existsSync(path.join(APP, page)) ? fs.readFileSync(path.join(APP, page), 'utf8') : '';
    const a = html.indexOf('src="maze3d/quest-data.js'), b = html.indexOf('src="maze3d/levels.js');
    if (a === -1 || b === -1 || a > b) issues.push({where: page, code: 'not-loaded', why: page + ' must load maze3d/quest-data.js and then maze3d/levels.js'});
  }
  // Every link into a level (lessons, Games page, Teacher pages) must hit a real level.
  const files = [];
  walk(APP, files);
  fs.readdirSync(APP).filter((n) => /\.html$/.test(n)).forEach((n) => files.push(path.join(APP, n)));
  for (const full of files) {
    if (/third-party|generated/.test(full)) continue;
    const text = fs.readFileSync(full, 'utf8');
    const re = /maze3d\.html\?[^"'\s<>]*?\blevel=(\d+)/g;
    let hit;
    while ((hit = re.exec(text))) {
      if (!ids.has(Number(hit[1]))) {
        issues.push({where: path.relative(APP, full), code: 'link', why: 'links to Thinka Quest level ' + hit[1] + ', which does not exist'});
      }
    }
    const reKey = /maze3d\.html\?[^"'\s<>]*?\bid=([a-z][a-z0-9-]*)/g;
    while ((hit = reKey.exec(text))) {
      if (!keys.has(hit[1])) {
        issues.push({where: path.relative(APP, full), code: 'link', why: 'links to Thinka Quest level "' + hit[1] + '", which does not exist'});
      }
    }
  }
}

function checkAll(opts) {
  opts = opts || {};
  const issues = [];
  const sources = discover(issues);
  const chips = pageChips();
  const all = [];
  for (const src of sources) src.levels.forEach((lv) => all.push({lv: lv, file: src.file, rules: src.rules}));
  crossChecks(all, issues);
  const pick = all.filter(({lv}) => {
    if (opts.level != null) {
      const want = String(opts.level);
      return String(lv.id) === want || (lv.theme + '/' + lv.id) === want || lv.key === want;
    }
    if (opts.theme) return lv.theme === opts.theme;
    return true;
  });
  if ((opts.level != null || opts.theme) && !pick.length) {
    issues.push({where: 'filter', code: 'no-match', why: 'no Thinka Quest level matches ' + (opts.level != null ? 'level ' + opts.level : 'theme ' + opts.theme)});
  }
  const results = pick.map(({lv, file, rules}) => checkLevel(lv, {rules: rules, file: file, chips: chips, opts: opts, sections: rules.SECTIONS}));
  return {issues: issues, results: results, total: all.length};
}

// ---------------------------------------------------------------------------
// Self-test: broken levels must be caught, a fine one must pass.

function selfTest() {
  const R = require(path.join(APP, 'maze3d', 'levels.js'));
  const chips = pageChips();
  const F = {type: 'forward'}, L = {type: 'left'}, Rt = {type: 'right'}, J = {type: 'jump'};
  const base = () => ({id: 1, key: 'test-a', title: 'Test', theme: 'test', mapType: 'grid3d', challenge: 'build', mission: ['🏁', 'Go'],
    grades: [1, 2, 3], lessons: ['t1w5'], concepts: ['sequencing'],
    map: ['000'], start: [0, 0, 1], goal: [2, 0], palette: ['forward'], par: 2, solution: [F, F]});
  const SECTIONS = [{id: 'test', status: 'built'}, {id: 'later', status: 'planned'}];
  const cases = [
    {name: 'a fine level passes', lv: base(), want: null},
    {name: 'a fine level with no stored solution is proved by the solver alone', lv: Object.assign(base(), {solution: undefined}), want: null, method: 'search'},
    {name: 'an impossible level (the flag is cut off by water) is caught', lv: Object.assign(base(), {map: ['00..0'], goal: [4, 0], par: 3, solution: [F, F, F]}),
      want: /unsolvable|does not win/},
    {name: 'an impossible level with no solution is caught', lv: Object.assign(base(), {map: ['0#0'], solution: undefined}), want: /unsolvable/},
    {name: 'a star nobody can reach is caught', lv: Object.assign(base(), {map: ['000', '.#.', '0..'], stars: [[0, 2]], palette: ['forward', 'pickup'], solution: undefined}),
      want: /unsolvable/},
    {name: 'a reference solution that does not win is caught', lv: Object.assign(base(), {solution: [F]}), want: /does not win/},
    {name: 'a solution using a block not in the palette is caught', lv: Object.assign(base(), {map: ['0.0'], par: 1, solution: [J]}), want: /not in the palette/},
    {name: 'a level won before any move is caught', lv: Object.assign(base(), {goal: [0, 0], palette: ['forward', 'left'], solution: [L]}), want: /won before any move|empty program wins/},
    {name: 'a target that is too easy is caught', lv: Object.assign(base(), {par: 4, palette: ['forward', 'left', 'right'], solution: [F, L, Rt, F]}), want: /too easy/},
    {name: 'a target nobody can meet is caught', lv: Object.assign(base(), {map: ['0000'], goal: [3, 0], par: 2, solution: undefined}), want: /no program within the target/},
    {name: 'a loop level that does not need its loop is caught',
      lv: Object.assign(base(), {par: 2, palette: ['forward', 'repeat'], solution: [{type: 'repeat', count: 2, body: [F]}]}),
      want: /Repeat is not needed/},
    {name: 'an unknown tile is caught', lv: Object.assign(base(), {map: ['0x0']}), want: /unknown tile/},
    {name: 'ragged rows are caught', lv: Object.assign(base(), {map: ['000', '0']}), want: /not all 3 squares wide/},
    {name: 'a start on water is caught', lv: Object.assign(base(), {map: ['.00']}), want: /start .* not on a path/},
    {name: 'a star on a tree is caught', lv: Object.assign(base(), {map: ['00#'], stars: [[2, 0]]}), want: /star .* not on a path/},
    {name: 'an unknown block in the palette is caught', lv: Object.assign(base(), {palette: ['forward', 'fly']}), want: /not a known block/},
    {name: 'a mistyped field is caught', lv: Object.assign(base(), {star: [[1, 0]]}), want: /unknown field "star"/},
    {name: 'an unknown map type is caught', lv: Object.assign(base(), {mapType: 'hovercraft'}), want: /unknown map type "hovercraft"/},
    {name: 'a 2D platformer level is refused until the platformer is built',
      lv: Object.assign(base(), {mapType: 'platform2d', map: ['.....', '>..F.', '=====']}), want: /"platform2d" .* declared but not built yet/},
    {name: 'a level with no grades is caught', lv: Object.assign(base(), {grades: []}), want: /needs grades/},
    {name: 'a grade outside 1-9 is caught', lv: Object.assign(base(), {grades: [0, 12]}), want: /needs grades/},
    {name: 'a lesson tag that is not a lesson week is caught', lv: Object.assign(base(), {lessons: ['week5']}), want: /lessons must be lesson weeks/},
    {name: 'a level with no concepts is caught', lv: Object.assign(base(), {concepts: []}), want: /needs concepts/},
    {name: 'a level with no stable name is caught', lv: Object.assign(base(), {key: undefined}), want: /needs a stable name/},
    {name: 'a name that does not start with its section is caught', lv: Object.assign(base(), {key: 'karoo-a'}), want: /must start with its section/},
    {name: 'a level in an unknown section is caught', lv: Object.assign(base(), {theme: 'nowhere', key: 'nowhere-a'}), want: /not in quest\/sections\.txt/, sections: true},
    {name: 'a level in a coming-soon section is caught', lv: Object.assign(base(), {theme: 'later', key: 'later-a'}), want: /still "planned"/, sections: true},
    {name: 'an unknown challenge type is caught', lv: Object.assign(base(), {challenge: 'race'}), want: /unknown challenge type "race"/},
    {name: 'a level with no map type is caught', lv: Object.assign(base(), {mapType: undefined}), want: /needs a mapType/},
    {name: 'a debugging starter that already wins is caught',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, starter: [F, F], solution: [F, F]}), want: /already wins/},
    {name: 'a debugging level with no one-block fix is caught',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, map: ['0000'], goal: [3, 0], par: 3, starter: [L, L, L], solution: [F, F, F],
        palette: ['forward', 'left']}), want: /no one-block change|changes 3 blocks/},
    {name: 'a debugging level fixed by adding one block passes',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, starter: [F], solution: [F, F]}), want: null},
    {name: 'a debugging level fixed by taking one block away passes',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, map: ['00.'], goal: [1, 0], par: 1, starter: [F, F], solution: [F]}), want: null},
    {name: 'a debugging level whose reference fix makes a different number of changes is caught',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, map: ['0000'], goal: [3, 0], par: 3, starter: [F], solution: [F, F, F]}),
      want: /makes 2 changes; the level says 1/},
    {name: 'a two-bug level that one change already fixes is caught',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, bugs: 2, starter: [F], solution: [F, F]}), want: /says 2 bugs, but one change already wins|makes 1 change/},
    {name: 'a fine debugging level passes',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, palette: ['forward', 'left', 'right'], starter: [F, L], solution: [F, F]}), want: null},
    // Cycle 16 mechanics: Repeat until, If path, If / else, loops inside loops, keys and doors, warp pads.
    {name: 'a Repeat until level is proved by the solver alone',
      lv: Object.assign(base(), {map: ['000000'], goal: [5, 0], palette: ['forward', 'until'], par: 2, solution: undefined}), want: null, method: 'search'},
    {name: 'a Repeat until that never reaches the flag is caught',
      lv: Object.assign(base(), {map: ['0000', '0..0'], goal: [3, 1], palette: ['forward', 'left', 'until'], par: 2, solution: [{type: 'until', body: [L]}]}),
      want: /does not win/},
    {name: 'an If with no way picked is caught',
      lv: Object.assign(base(), {map: ['000'], palette: ['forward', 'until', 'if'], par: 3, solution: [{type: 'until', body: [F, {type: 'if', body: [L]}]}]}),
      want: /no way picked|does not win/},
    {name: 'an If path level (turn only where the path turns) is proved by the solver alone',
      lv: Object.assign(base(), {map: ['000', '#.0', '#.0'], start: [0, 0, 1], goal: [2, 2], palette: ['forward', 'left', 'right', 'until', 'if'], par: 4, solution: undefined}),
      want: null, method: 'search'},
    {name: 'an If / else level is proved by the solver alone',
      lv: Object.assign(base(), {map: ['000', '##0', '000'], start: [0, 0, 1], goal: [0, 2], palette: ['forward', 'left', 'right', 'until', 'ifelse'], par: 4,
        solution: undefined}), want: null, method: 'search'},
    {name: 'an If level that does not need its If is caught',
      lv: Object.assign(base(), {map: ['000'], palette: ['forward', 'until', 'if'], par: 3, solution: [F, F]}), want: /too easy/},
    {name: 'a loop inside a loop on a level that does not allow it is caught',
      lv: Object.assign(base(), {map: ['00000'], goal: [4, 0], par: 3, palette: ['forward', 'repeat'],
        solution: [{type: 'repeat', count: 2, body: [{type: 'repeat', count: 2, body: [F]}]}]}), want: /inside another block/},
    {name: 'a loops-inside-loops level is proved by the solver alone',
      lv: Object.assign(base(), {map: ['000', '#.0', '000'], start: [0, 0, 1], goal: [0, 2], nest: true, palette: ['forward', 'right', 'repeat'], par: 4,
        solution: undefined}), want: null, method: 'search'},
    {name: 'a door with no key is caught', lv: Object.assign(base(), {map: ['0000'], goal: [3, 0], par: 3, doors: [[2, 0]], solution: [F, F, F]}),
      want: /door has no key/},
    {name: 'a key behind its own door (the flag can never be reached) is caught',
      lv: Object.assign(base(), {map: ['00000'], goal: [4, 0], par: 4, doors: [[1, 0]], keys: [[3, 0]], solution: undefined}), want: /unsolvable/},
    {name: 'a key-and-door level is proved by the solver alone',
      lv: Object.assign(base(), {map: ['000', '0..'], start: [0, 0, 1], goal: [2, 0], par: 8, palette: ['forward', 'left', 'right'], doors: [[1, 0]], keys: [[0, 1]],
        solution: undefined}), want: null, method: 'search'},
    {name: 'a lone warp pad is caught', lv: Object.assign(base(), {warps: [[[1, 0]]]}), want: /warp pads come in pairs/},
    {name: 'a warp pad level is proved by the solver alone (the wall is crossed only by warping)',
      lv: Object.assign(base(), {map: ['00#00'], goal: [4, 0], par: 2, warps: [[[1, 0], [3, 0]]], solution: undefined}), want: null, method: 'search'},
    {name: 'a Repeat count the page cannot show is caught',
      lv: Object.assign(base(), {map: ['00000000000000'], goal: [13, 0], par: 2, palette: ['forward', 'repeat'], solution: [{type: 'repeat', count: 13, body: [F]}]}),
      want: /Repeat 13/},
  ];
  const fails = [];
  for (const c of cases) {
    const r = checkLevel(c.lv, {rules: R, file: 'self-test', chips: chips, opts: {}, sections: c.sections ? SECTIONS : null});
    const text = r.errors.join(' | ');
    if (c.want === null && r.errors.length) fails.push(c.name + ': expected a pass, got: ' + text);
    else if (c.want && !c.want.test(text)) fails.push(c.name + ': expected /' + c.want.source + '/, got: ' + (text || 'a pass'));
    else if (c.method && r.method !== c.method) fails.push(c.name + ': expected proof by ' + c.method + ', got ' + r.method);
  }
  // Discovery (in a scratch copy of the folder layout, never in appengine/):
  // a level file without the marker, or one the page does not load, is caught.
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'quest-selftest-'));
  try {
    fs.mkdirSync(path.join(tmp, 'quest'));
    fs.writeFileSync(path.join(tmp, PAGE), '<script src="quest/loaded.js"></script>');
    const probe = path.join(tmp, 'quest', 'extra.js');
    fs.writeFileSync(probe, "module.exports = {LEVELS: [{id: 99, map: ['000']}]};\n");
    let issues = [];
    discover(issues, tmp);
    if (!issues.some((i) => i.code === 'undiscoverable')) fails.push('a level file without the marker is not caught');
    fs.writeFileSync(probe, '// ' + MARKER + '\nmodule.exports = Object.assign({}, require(' + JSON.stringify(path.join(APP, 'maze3d', 'levels.js')) + '), {LEVELS: []});\n');
    issues = [];
    discover(issues, tmp);
    if (!issues.some((i) => i.code === 'not-loaded')) fails.push('a marked level file the page does not load is not caught');
    fs.renameSync(probe, path.join(tmp, 'quest', 'loaded.js'));
    issues = [];
    const found = discover(issues, tmp);
    if (issues.length || found.length !== 1) fails.push('a marked level file the page loads is not found: ' + JSON.stringify(issues));
  } finally {
    fs.rmSync(tmp, {recursive: true, force: true});
  }
  // Cross checks: a duplicate id is caught.
  const dup = [];
  crossChecks([{lv: {id: 1}, file: 'a'}, {lv: {id: 1}, file: 'b'}], dup, {skipLinks: true});
  if (!dup.some((i) => i.code === 'duplicate-id')) fails.push('a duplicate level id is not caught');
  const dupKey = [];
  crossChecks([{lv: {id: 1, key: 'test-a'}, file: 'a'}, {lv: {id: 2, key: 'test-a'}, file: 'b'}], dupKey, {skipLinks: true});
  if (!dupKey.some((i) => i.code === 'duplicate-key')) fails.push('a duplicate level name is not caught');
  // Similar problems never come several in a row: three straight walks for Grade 1 are caught.
  const walk = (k, g) => ({lv: {id: k, key: 'test-' + k, theme: 'test', grades: g, solution: [F, F]}, file: 'a'});
  const turn = (k) => ({lv: {id: k, key: 'test-' + k, theme: 'test', grades: [1, 2, 3], solution: [F, L, F]}, file: 'a'});
  const runs = [];
  runChecks([walk(1, [1, 2, 3]), walk(2, [1, 2, 3]), walk(3, [1, 2, 3]), turn(4)], runs);
  if (!runs.some((i) => i.code === 'straight-run')) fails.push('three straight walks in a row for Grades 1-3 are not caught');
  const mixed = [];
  runChecks([walk(1, [1, 2, 3]), walk(2, [1, 2, 3]), turn(3), walk(4, [1, 2, 3]), walk(5, [4, 5])], mixed);
  if (mixed.length) fails.push('mixed straight walks are wrongly caught: ' + JSON.stringify(mixed));
  // The text format: a typo in a level file is caught by the packer, with its line.
  const P = require('./pack_quest.js');
  const qdir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'quest-pack-'));
  try {
    fs.writeFileSync(path.join(qdir, 'sections.txt'), 'section test\n  name: Test\n  concept: Testing\n  status: started\n');
    fs.writeFileSync(path.join(qdir, 'test.txt'), 'level 1 test-a\n  title: A\n  grades: 1\n  lessons: t1w5\n  concepts: x\n' +
        '  mission: 🏁 Go\n  blocks: forward\n  par: 2\n  solution: F F\n  map:\n    000 | >?F\n');
    const bad = P.pack(qdir);
    if (!bad.errors.some((e) => /test\.txt:11: unknown thing "\?"/.test(e))) fails.push('a typo in a level text file is not caught with its line: ' + JSON.stringify(bad.errors));
    fs.writeFileSync(path.join(qdir, 'test.txt'), fs.readFileSync(path.join(qdir, 'test.txt'), 'utf8').replace('>?F', '>.F'));
    // Cycle 16 syntax: Repeat until, If / else, key, door, warp pads.
    const extra = [];
    const prog = P.parseProgram('U[?A[F | L]] 2[3[F] R]', (e) => extra.push(e));
    if (extra.length || prog[0].type !== 'until' || prog[0].body[0].type !== 'ifelse' || prog[0].body[0].side !== 'ahead' ||
        prog[0].body[0].other[0].type !== 'left' || prog[1].body[0].type !== 'repeat') {
      fails.push('the program syntax U[ ?A[ ... | ... ] ] and loops inside loops does not pack: ' + JSON.stringify(prog) + ' ' + extra.join('; '));
    }
    fs.writeFileSync(path.join(qdir, 'test.txt'), 'level 1 test-a\n  title: A\n  grades: 1\n  lessons: t1w5\n  concepts: x\n' +
        '  mission: 🏁 Go\n  blocks: forward\n  par: 2\n  solution: F F\n  map:\n    00000 | >1K1D\n    00000 | ....F\n');
    const things = P.pack(qdir);
    const tl = things.levels[0] || {};
    if (things.errors.length || JSON.stringify(tl.warps) !== '[[[1,0],[3,0]]]' || JSON.stringify(tl.keys) !== '[[2,0]]' || JSON.stringify(tl.doors) !== '[[4,0]]') {
      fails.push('keys, doors and warp pads do not pack: ' + JSON.stringify(things.errors) + ' ' + JSON.stringify(tl));
    }
    fs.writeFileSync(path.join(qdir, 'test.txt'), 'level 1 test-a\n  title: A\n  grades: 1\n  lessons: t1w5\n  concepts: x\n' +
        '  mission: 🏁 Go\n  blocks: forward\n  par: 2\n  solution: F F\n  map:\n    000 | >1F\n');
    if (!P.pack(qdir).errors.some((e) => /warp pads come in pairs/.test(e))) fails.push('a lone warp pad in a text file is not caught');
    fs.writeFileSync(path.join(qdir, 'test.txt'), 'level 1 test-a\n  title: A\n  grades: 1\n  lessons: t1w5\n  concepts: x\n' +
        '  mission: 🏁 Go\n  blocks: forward\n  par: 2\n  solution: F F\n  map:\n    000 | >.F\n');
    const good = P.pack(qdir);
    if (good.errors.length || good.levels.length !== 1 || JSON.stringify(good.levels[0].start) !== '[0,0,1]') {
      fails.push('a fine level text file does not pack: ' + JSON.stringify(good.errors));
    } else {
      const r = checkLevel(good.levels[0], {rules: R, file: 'self-test', chips: chips, opts: {}});
      if (r.errors.length) fails.push('a packed fine level does not pass: ' + r.errors.join(' | '));
    }
  } finally {
    fs.rmSync(qdir, {recursive: true, force: true});
  }
  return {cases: cases.length + 11, fails: fails};
}

// ---------------------------------------------------------------------------
// CLI

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--level') o.level = argv[++i];
    else if (a.indexOf('--level=') === 0) o.level = a.slice(8);
    else if (a === '--theme') o.theme = argv[++i];
    else if (a.indexOf('--theme=') === 0) o.theme = a.slice(8);
    else if (a === '--self-test') o.selfOnly = true;
    else if (a === '--json') o.json = true;
    else if (a === '--budget') o.budget = Number(argv[++i]);
  }
  if (o.level === '') delete o.level;
  if (o.theme === '') delete o.theme;
  return o;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const t0 = Date.now();
  const self = selfTest();
  let failed = self.fails.length > 0;
  if (opts.selfOnly) {
    console.log('Thinka Quest checker self-test: ' + (self.cases - self.fails.length) + '/' + self.cases + ' broken-level cases caught');
    self.fails.forEach((f) => console.log('  ✗ ' + f));
    process.exit(failed ? 1 : 0);
  }
  const rep = checkAll(opts);
  const bad = rep.results.filter((r) => r.errors.length);
  failed = failed || bad.length > 0 || rep.issues.length > 0;
  if (opts.json) {
    console.log(JSON.stringify({ok: !failed, selfTest: self, issues: rep.issues, results: rep.results}, null, 2));
    process.exit(failed ? 1 : 0);
  }
  console.log('\nmake test-quest · Thinka Quest level checker (game rules: appengine/maze3d/levels.js)\n');
  console.log('Self-test: ' + (self.cases - self.fails.length) + '/' + self.cases + ' deliberately broken levels caught' +
      (self.fails.length ? '' : ' (an impossible level, bad tiles, unknown types, a winning debug starter, ...)'));
  self.fails.forEach((f) => console.log('  ✗ self-test: ' + f));
  const scope = opts.level != null ? 'level ' + opts.level : (opts.theme ? 'theme ' + opts.theme : 'every level');
  console.log('Checking ' + scope + ' (' + rep.results.length + ' of ' + rep.total + ' levels)\n');
  for (const r of rep.results) {
    const head = (r.errors.length ? '  ✗ ' : '  ✓ ') + 'Level ' + r.id + ' · ' + r.title + '  [' + r.theme + ', ' + r.type + ']';
    console.log(head);
    if (r.errors.length) r.errors.forEach((e) => console.log('      ✗ ' + e));
    else {
      const proof = r.method === 'reference' ? 'proved by the reference solution (full search too big)' : 'proved by the solver';
      console.log('      ' + proof + ': ' + r.notes.join('; '));
    }
  }
  if (rep.issues.length) {
    console.log('\nProblems outside single levels:');
    rep.issues.forEach((i) => console.log('  ✗ [' + i.code + '] ' + i.where + ': ' + i.why));
  }
  const byRef = rep.results.filter((r) => r.method === 'reference').length;
  console.log('\n' + rep.results.length + (rep.results.length === 1 ? ' level' : ' levels') + ' checked in ' + (Date.now() - t0) + ' ms · ' + bad.length + ' failing · ' +
      (rep.results.length - bad.length - byRef) + ' proved by search · ' + byRef + ' proved by reference solution');
  if (failed) {
    console.log('test-quest FAILED');
    process.exit(1);
  }
  console.log('test-quest passed');
}

module.exports = {MAP_TYPES, CHALLENGES, discover, checkLevel, checkAll, selfTest, runChecks, straightWalk, MAX_STRAIGHT, MARKER};

if (require.main === module) main();
