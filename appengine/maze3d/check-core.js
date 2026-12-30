/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest level checks shared by the level checker (build/quest_check.js,
 * make test-quest) and the Maze Maker (maze3d/maker.js, Cycle 17), so a
 * child's level passes exactly the same rules before it can be shared:
 *
 *   validate(lv, rules, {chips})  data checks: a list of reasons (empty = fine)
 *   search(lv, rules, {budget, structured})
 *                                 the solver: the shortest plain program and
 *                                 the cheapest program with Repeats up to the
 *                                 target (lv.par), every move through the
 *                                 game's own act(); `structured` is the
 *                                 checker's search for Repeat until / If
 *                                 levels (the Maze Maker does not offer them)
 *
 * `rules` is maze3d/levels.js (Maze3DLevels). Moved here from
 * build/quest_check.js in Cycle 17; the checker's self-test still covers it.
 */
(function(root) {
  'use strict';

  const GRID3D_FIELDS = new Set(['id', 'title', 'concept', 'story', 'mission', 'map', 'start', 'goal', 'palette', 'par',
    'solution', 'hints', 'stars', 'rocks', 'switchAt', 'bridge', 'home', 'newBlock', 'debug', 'starter', 'bugs',
    'theme', 'mapType', 'challenge', 'lesson', 'key', 'grades', 'lessons', 'concepts', 'ports', 'keys', 'doors', 'warps', 'nest',
    'foes', 'bubbles', 'orbs']);
  const ACTIONS = ['forward', 'left', 'right', 'jump', 'pickup', 'press', 'wait', 'freeze', 'pop'];
  const PAGE = 'maze3d.html';

  function isCell(c) { return Array.isArray(c) && c.length >= 2 && Number.isInteger(c[0]) && Number.isInteger(c[1]); }
  function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }
  function cellText(c) { return '(' + c[0] + ', ' + c[1] + ')'; }

  const api = {
    GRID3D_FIELDS: GRID3D_FIELDS,
    ACTIONS: ACTIONS,
    isCell: isCell,
    same: same,
    cellText: cellText,

    /** Data checks. Returns a list of reasons (empty = fine). */
    validate: function(lv, R, opts) {
      const chips = opts && opts.chips;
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
      (lv.bubbles || []).forEach((c) => claim(c, 'bubble'));
      (lv.orbs || []).forEach((c) => claim(c, 'pop orb'));
      (lv.foes || []).forEach((f, i) => {
        if (!f || !Array.isArray(f.path) || f.path.length < 2) errs.push('foe ' + (i + 1) + ' needs a path of at least two squares');
        else f.path.forEach((c) => {
          if (!isPath(c)) errs.push('foe path square ' + cellText(c) + ' is not on a path');
        });
      });
      if ((lv.foes || []).length && (lv.palette || []).indexOf('wait') === -1 && (lv.palette || []).indexOf('freeze') === -1 &&
          (lv.palette || []).indexOf('pop') === -1 &&
          (lv.palette || []).indexOf('left') === -1 && (lv.palette || []).indexOf('right') === -1 &&
          (lv.palette || []).indexOf('forward') === -1) {
        errs.push('a level with foes needs Wait, Freeze, Pop, a turn, or a walk so the child can pass');
      }
      if ((lv.bubbles || []).length && (lv.palette || []).indexOf('freeze') === -1) {
        errs.push('a bubble pickup needs the Freeze block');
      }
      if ((lv.orbs || []).length && (lv.palette || []).indexOf('pop') === -1) {
        errs.push('a pop orb needs the Pop block');
      }
      // Palette: known blocks, no repeats, a chip on the page for each.
      if (!Array.isArray(lv.palette) || !lv.palette.length) errs.push('palette must list the blocks the child gets');
      else {
        const set = new Set();
        for (const k of lv.palette) {
          if (!R.BLOCKS || !R.BLOCKS[k]) errs.push('palette block "' + k + '" is not a known block');
          else if (chips && !chips.has(k)) errs.push('palette block "' + k + '" has no chip on ' + PAGE);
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

    /**
     * The solver. Programs are what the page can build: a list of action
     * blocks and Repeat blocks (count repeatMin-repeatMax) holding action
     * blocks. Cost = blocks used. Every move goes through the game's act().
     *   plain: shortest program with no Repeat (breadth-first, up to maxBlocks)
     *   best:  shortest program with Repeats, searched up to the target (par)
     */
    search: function(lv, R, opts) {
      const L = R.LIMITS;
      const budget = (opts && opts.budget) || 400000;
      const acts = lv.palette.filter((k) => ACTIONS.indexOf(k) !== -1);
      const hasRepeat = lv.palette.indexOf('repeat') !== -1;
      let work = 0;
      const key = (s) => (R.stateKey ? R.stateKey(s) : s.x + ',' + s.y + ',' + s.dir + ',' + (s.bridgeUp ? 1 : 0) + (s.key ? 'k' : '') + ',' + Object.keys(s.stars).sort().join('|'));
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
        const got = opts && opts.structured ? opts.structured(lv, best ? best.length - 1 : lv.par, budget) :
            {found: null, complete: false, work: 0};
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
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ThinkaQuestCheck = api;
})(typeof window !== 'undefined' ? window : null);
