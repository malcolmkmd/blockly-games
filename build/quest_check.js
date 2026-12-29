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
  'theme', 'mapType', 'challenge', 'lesson']);
const ACTIONS = ['forward', 'left', 'right', 'jump', 'pickup', 'press'];

function isCell(c) { return Array.isArray(c) && c.length >= 2 && Number.isInteger(c[0]) && Number.isInteger(c[1]); }
function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }
function cellText(c) { return '(' + c[0] + ', ' + c[1] + ')'; }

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
    if (!Array.isArray(prog)) return [what + ' is not a list of blocks'];
    (function scan(list, inside) {
      for (const b of list) {
        if (!b || typeof b.type !== 'string') { errs.push(what + ' has a block with no type'); continue; }
        if (lv.palette.indexOf(b.type) === -1) errs.push(what + ' uses "' + b.type + '", which is not in the palette');
        if (b.type === 'repeat') {
          if (inside) errs.push(what + ' puts a Repeat inside a Repeat (the page cannot build that)');
          if (!Number.isInteger(b.count) || b.count < L.repeatMin || b.count > L.repeatMax) {
            errs.push(what + ' has Repeat ' + b.count + ' (the page allows ' + L.repeatMin + '-' + L.repeatMax + ')');
          }
          if (!Array.isArray(b.body) || !b.body.length) errs.push(what + ' has an empty Repeat');
          else scan(b.body, true);
        } else if (b.body) errs.push(what + ' gives a "' + b.type + '" block a body');
      }
    })(prog, false);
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
    const key = (s) => s.x + ',' + s.y + ',' + s.dir + ',' + (s.bridgeUp ? 1 : 0) + ',' + Object.keys(s.stars).sort().join('|');
    const start = R.startState(lv);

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
    if (hasRepeat && (!best || best.length > 1)) {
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

  /** Debugging levels: every program one block away from the starter. */
  oneBlockFixes(lv, ctx) {
    const R = ctx.rules, L = R.LIMITS, acts = lv.palette.filter((k) => ACTIONS.indexOf(k) !== -1);
    const fixes = [];
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const starter = clone(lv.starter);
    const tryProg = (what) => { if (R.simulate(lv, clone(starter)).pass) fixes.push(what); };
    (function visit(list, pathTxt) {
      list.forEach((b, i) => {
        const where = pathTxt + (i + 1);
        if (b.type === 'repeat') {
          for (let n = L.repeatMin; n <= L.repeatMax; n++) {
            if (n === b.count) continue;
            const old = b.count; b.count = n; tryProg('block ' + where + ': Repeat ' + n); b.count = old;
          }
          visit(b.body || [], where + '.');
        } else {
          for (const a of acts) {
            if (a === b.type) continue;
            const old = b.type; b.type = a; tryProg('block ' + where + ': ' + a); b.type = old;
          }
        }
      });
    })(starter, '');
    return fixes;
  },
};

const MAP_TYPES = {grid3d: grid3d};

// ---------------------------------------------------------------------------
// Challenge types

function uses(list, type) {
  return (list || []).some((b) => b.type === type || (b.body && uses(b.body, type)));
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
  const show = (p) => p.map((b) => b.type === 'repeat' ? 'Repeat ' + b.count + ' [' + b.body.map((c) => c.type).join(' ') + ']' : b.type).join(', ');
  if (found.best && found.bestBlocks <= lv.par) {
    out.method = 'search';
    out.notes.push('solver found ' + (/^(8|11|18)$/.test(String(found.bestBlocks)) ? 'an ' : 'a ') + found.bestBlocks + '-block win by itself' +
        (uses(found.best, 'repeat') ? ' with a Repeat' : '') + ' (target ' + lv.par + ')');
    if (uses(found.best, 'repeat') && found.plain) out.notes.push('without a Repeat it takes ' + found.plainBlocks);
    if (found.complete && found.bestBlocks < lv.par) {
      out.errors.push('the target is too easy: ' + found.bestBlocks + ' blocks win (' + show(found.best) + '), but the target says ' + lv.par);
    }
    if (found.complete && uses(lv.solution, 'repeat') && found.plainBlocks <= lv.par) {
      out.errors.push('the Repeat is not needed: ' + found.plainBlocks + ' plain blocks meet the target (' + show(found.plain) + ')');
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
    const flat = (p) => JSON.stringify(p);
    if (lv.solution.length !== lv.starter.length) out.errors.push('the reference fix changes the number of blocks');
    else {
      const diff = lv.starter.filter((b, i) => flat(b) !== flat(lv.solution[i])).length;
      if (diff !== bugs) out.errors.push('the reference fix changes ' + diff + ' blocks; the level says ' + bugs);
    }
  }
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
  const map = MAP_TYPES[lv.mapType];
  const ch = CHALLENGES[lv.challenge];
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
function crossChecks(all, issues) {
  const ids = new Map();
  for (const {lv, file} of all) {
    if (ids.has(lv.id)) issues.push({where: file, code: 'duplicate-id', why: 'two levels use id ' + lv.id + ' (' + ids.get(lv.id) + ' and ' + file + '); progress keys maze3d<id> would clash'});
    else ids.set(lv.id, file);
  }
  const sorted = Array.from(ids.keys()).sort((a, b) => a - b);
  sorted.forEach((id, i) => {
    if (id !== i + 1) issues.push({where: 'ids', code: 'id-gap', why: 'level ids must run 1..' + sorted.length + ' with no gaps (found ' + id + ' at place ' + (i + 1) + ')'});
  });
  const hub = fs.readFileSync(path.join(APP, 'index', 'hub.js'), 'utf8');
  const m = /app === 'maze3d'\) \{\s*return \[\{name: 'maze3d', levels: (\d+)\}\]/.exec(hub);
  if (!m) issues.push({where: 'index/hub.js', code: 'link', why: 'the Games page does not count Thinka Quest levels'});
  else if (Number(m[1]) !== all.length) {
    issues.push({where: 'index/hub.js', code: 'link', why: 'the Games page counts ' + m[1] + ' Thinka Quest levels, but there are ' + all.length});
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
      return String(lv.id) === want || (lv.theme + '/' + lv.id) === want;
    }
    if (opts.theme) return lv.theme === opts.theme;
    return true;
  });
  if ((opts.level != null || opts.theme) && !pick.length) {
    issues.push({where: 'filter', code: 'no-match', why: 'no Thinka Quest level matches ' + (opts.level != null ? 'level ' + opts.level : 'theme ' + opts.theme)});
  }
  const results = pick.map(({lv, file, rules}) => checkLevel(lv, {rules: rules, file: file, chips: chips, opts: opts}));
  return {issues: issues, results: results, total: all.length};
}

// ---------------------------------------------------------------------------
// Self-test: broken levels must be caught, a fine one must pass.

function selfTest() {
  const R = require(path.join(APP, 'maze3d', 'levels.js'));
  const chips = pageChips();
  const F = {type: 'forward'}, L = {type: 'left'}, Rt = {type: 'right'}, J = {type: 'jump'};
  const base = () => ({id: 1, title: 'Test', theme: 'test', mapType: 'grid3d', challenge: 'build', mission: ['🏁', 'Go'],
    map: ['000'], start: [0, 0, 1], goal: [2, 0], palette: ['forward'], par: 2, solution: [F, F]});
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
    {name: 'an unknown map type (2D platformer without a checker) is caught', lv: Object.assign(base(), {mapType: 'platform2d'}), want: /unknown map type "platform2d"/},
    {name: 'an unknown challenge type is caught', lv: Object.assign(base(), {challenge: 'race'}), want: /unknown challenge type "race"/},
    {name: 'a level with no map type is caught', lv: Object.assign(base(), {mapType: undefined}), want: /needs a mapType/},
    {name: 'a debugging starter that already wins is caught',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, starter: [F, F], solution: [F, F]}), want: /already wins/},
    {name: 'a debugging level with no one-block fix is caught',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, map: ['0000'], goal: [3, 0], par: 3, starter: [L, L, L], solution: [F, F, F],
        palette: ['forward', 'left']}), want: /no one-block change|changes 3 blocks/},
    {name: 'a fine debugging level passes',
      lv: Object.assign(base(), {challenge: 'debug', debug: true, palette: ['forward', 'left', 'right'], starter: [F, L], solution: [F, F]}), want: null},
    {name: 'a Repeat count the page cannot show is caught',
      lv: Object.assign(base(), {map: ['00000000000000'], goal: [13, 0], par: 2, palette: ['forward', 'repeat'], solution: [{type: 'repeat', count: 13, body: [F]}]}),
      want: /Repeat 13/},
  ];
  const fails = [];
  for (const c of cases) {
    const r = checkLevel(c.lv, {rules: R, file: 'self-test', chips: chips, opts: {}});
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
  crossChecks([{lv: {id: 1}, file: 'a'}, {lv: {id: 1}, file: 'b'}], dup);
  if (!dup.some((i) => i.code === 'duplicate-id')) fails.push('a duplicate level id is not caught');
  return {cases: cases.length + 4, fails: fails};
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

module.exports = {MAP_TYPES, CHALLENGES, discover, checkLevel, checkAll, selfTest, MARKER};

if (require.main === module) main();
