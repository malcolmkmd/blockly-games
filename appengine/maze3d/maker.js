/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest Maze Maker: the rules for a child-made level (Cycle 17,
 * carried over from Maze Worlds' Maze Maker and Play-Swap mazes).
 *
 * A made maze is plain data: {id, title, author, rows, start, goal, stars}.
 * rows are Quest map rows ('#' bush, '.' water, '0' path), start is
 * [x, y, facing], goal [x, y], stars [[x, y], ...].
 *
 *   toLevel(made)  the Quest level it plays as (same fields as quest/*.txt)
 *   check(made)    {ok, why, reasons, level}: the same checker rules as every
 *                  Quest level (maze3d/check-core.js: the data checks and the
 *                  solver, through the game's own act()), plus: Thinka Bot
 *                  and the flag are on the board, the flag is not where Thinka
 *                  Bot starts, and the solver finds a win inside the block
 *                  limit. Only a level that passes can be shared, and the game
 *                  checks it again before anyone plays it.
 *   list() / find(id) / share(made) / saveDraft / draft()
 *                  mazes on this laptop (localStorage thinkaQuestMade), the
 *                  class's shared mazes (cached from /class/api/mazes), and
 *                  old Maze Worlds Play-Swap mazes (thinka_playswap_mazes),
 *                  converted to Quest boards.
 *
 * Offline: everything is local; the class hub only passes shared mazes
 * between laptops in the same class.
 */
(function(root) {
  'use strict';

  var M = root && root.Maze3DLevels ? root.Maze3DLevels : (typeof require === 'function' ? require('./levels.js') : null);
  var C = root && root.ThinkaQuestCheck ? root.ThinkaQuestCheck : (typeof require === 'function' ? require('./check-core.js') : null);

  var COLS = 7;
  var ROWS = 5;
  var MADE_KEY = 'thinkaQuestMade';
  var DRAFT_KEY = 'thinkaQuestMakerDraft';
  var FRIENDS_KEY = 'thinkaQuestFriends';
  var OLD_KEY = 'thinka_playswap_mazes';
  var MAX_MADE = 12;

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function store() { try { return root && root.localStorage; } catch (e) { return null; } }
  function readJson(key, fallback, where) {
    try {
      var s = where || store();
      var raw = s && s.getItem(key);
      var v = raw ? JSON.parse(raw) : fallback;
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJson(key, value, where) {
    try { (where || store()).setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  /** A fresh board: a short trail from Thinka Bot to the flag, ready to change. */
  function blank() {
    return {
      id: 'draft', title: '', author: '',
      rows: ['#######', '#00000#', '#0###0#', '#00000#', '#######'],
      start: [1, 3, 1], goal: [5, 1], stars: []
    };
  }

  function cellIn(made, c) {
    return Array.isArray(c) && c[0] >= 0 && c[1] >= 0 && c[1] < made.rows.length && c[0] < made.rows[0].length;
  }

  function cleanTitle(t) {
    return String(t == null ? '' : t).replace(/[<>"&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  }

  /** The blocks a made maze offers: walk and turn, Repeat, and Jump / Pick up when the board needs them. */
  function paletteFor(made) {
    var p = ['forward', 'left', 'right'];
    if (made.rows.join('').indexOf('.') !== -1) p.push('jump');
    if ((made.stars || []).length) p.push('pickup');
    p.push('repeat');
    return p;
  }

  /** The Quest level a made maze plays as. par/solution come from check(). */
  function toLevel(made, found) {
    var stars = (made.stars || []).length;
    var who = cleanTitle(made.author);
    var lv = {
      id: 0,
      key: 'made-' + String(made.id || 'draft').replace(/[^a-z0-9-]/gi, '').toLowerCase().slice(0, 40),
      title: cleanTitle(made.title) || 'My maze',
      theme: 'fynbos',
      mapType: 'grid3d',
      challenge: 'build',
      concept: 'Made by a friend',
      grades: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      lessons: [],
      concepts: ['made'],
      mission: ['🏁', stars ? 'Get the stars, then the flag' : 'Get Thinka Bot to the flag'],
      story: who ? who + ' made this maze.' : 'A maze made in the Maze Maker.',
      palette: paletteFor(made),
      par: found ? found.par : 1,
      solution: found ? found.solution : [{type: 'forward'}],
      hints: ['Where is the flag?', 'Walk one square at a time. Turn at the corners.',
        {say: 'Start with this block.', glow: found && found.solution[0] ? found.solution[0].type : 'forward'}],
      map: made.rows.slice(),
      start: made.start ? made.start.slice() : null,
      goal: made.goal ? made.goal.slice() : null
    };
    if (stars) lv.stars = clone(made.stars);
    if (made.keys && made.keys.length) lv.keys = clone(made.keys);
    if (made.doors && made.doors.length) lv.doors = clone(made.doors);
    if (made.warps && made.warps.length) lv.warps = clone(made.warps);
    return lv;
  }

  /**
   * The checker rules. why is one short line for the child; reasons are the
   * checker's own words (for tests and the Teacher).
   */
  function check(made) {
    var out = {ok: false, why: '', reasons: [], level: null};
    if (!made || !Array.isArray(made.rows) || !made.rows.length) {
      out.why = 'Draw a path first.';
      out.reasons.push('no board');
      return out;
    }
    if (!made.start || !cellIn(made, made.start)) { out.why = 'Put Thinka Bot on the board.'; out.reasons.push('no start'); return out; }
    if (!made.goal || !cellIn(made, made.goal)) { out.why = 'Put the flag on the board.'; out.reasons.push('no flag'); return out; }
    if (made.start[0] === made.goal[0] && made.start[1] === made.goal[1]) {
      out.why = 'Move the flag away from Thinka Bot.';
      out.reasons.push('Thinka Bot starts on the flag');
      return out;
    }
    var lv = toLevel(made, null);
    var errs = C.validate(lv, M, {});
    if (errs.length) {
      out.reasons = errs;
      out.why = /start .* is not on a path/.test(errs.join(' ')) ? 'Put Thinka Bot on a path square.' :
          (/goal .* is not on a path/.test(errs.join(' ')) ? 'Put the flag on a path square.' :
          (/star .* is not on a path/.test(errs.join(' ')) ? 'Stars go on path squares.' : 'Something on the board is not right yet.'));
      return out;
    }
    if (M.isWin(lv, M.startState(lv))) { out.why = 'Move the flag away from Thinka Bot.'; out.reasons.push('wins at the start'); return out; }
    // The solver: the shortest plain plan, then anything cheaper with Repeats.
    lv.par = M.LIMITS.maxBlocks;
    var res = C.search(lv, M, {budget: 300000});
    if (!res.plain && !res.best) {
      out.why = 'Thinka Bot cannot reach the flag yet.';
      out.reasons.push('no program of ' + M.LIMITS.maxBlocks + ' blocks or fewer wins');
      return out;
    }
    var best = res.best || res.plain;
    var found = {par: M.countBlocks(best), solution: clone(best)};
    lv = toLevel(made, found);
    // The stored answer must win through the game's own simulate(), like every level.
    var sim = M.simulate(lv, clone(lv.solution));
    if (!sim.pass) { out.why = 'Thinka Bot cannot reach the flag yet.'; out.reasons.push('the found plan does not win: ' + sim.reason); return out; }
    if (M.simulate(lv, []).pass) { out.why = 'Move the flag away from Thinka Bot.'; out.reasons.push('an empty program wins'); return out; }
    out.ok = true;
    out.level = lv;
    out.blocks = found.par;
    out.why = 'Thinka Bot can do it! Best: ' + found.par + ' blocks.';
    return out;
  }

  // ---------- old Maze Worlds mazes (Play-Swap, thinka_playswap_mazes) ----------
  // Maze Worlds tiles: 0 wall, 1 open, 2 start, 3 goal, 4 star, 5 key, 6 door, 7/8 warp pads.
  function fromWorlds(old) {
    if (!old || !Array.isArray(old.grid) || !old.grid.length) return null;
    // Crop to the squares the maze uses, plus a one-square border of bushes.
    var minX = 99, minY = 99, maxX = -1, maxY = -1;
    old.grid.forEach(function(row, y) {
      row.forEach(function(v, x) {
        if (Number(v)) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
      });
    });
    if (maxX < 0) return null;
    minX = Math.max(0, minX - 1); minY = Math.max(0, minY - 1);
    maxX = Math.min(old.grid[0].length - 1, maxX + 1); maxY = Math.min(old.grid.length - 1, maxY + 1);
    var g = old.grid.slice(minY, maxY + 1).map(function(row) { return row.slice(minX, maxX + 1); });
    var rows = [], made = {id: 'old-' + String(old.id || '').replace(/[^a-z0-9-]/gi, '').toLowerCase().slice(0, 36),
      title: cleanTitle(old.title) || 'Old maze', author: cleanTitle(old.author), rows: rows, start: null, goal: null,
      stars: [], keys: [], doors: [], warps: [], old: true};
    var pads = {7: [], 8: []};
    for (var y = 0; y < g.length; y++) {
      var r = '';
      for (var x = 0; x < g[y].length; x++) {
        var v = Number(g[y][x]) || 0;
        r += v === 0 ? '#' : '0';
        if (v === 2) made.start = [x, y, 1];
        if (v === 3) made.goal = [x, y];
        if (v === 4) made.stars.push([x, y]);
        if (v === 5) made.keys.push([x, y]);
        if (v === 6) made.doors.push([x, y]);
        if (v === 7 || v === 8) pads[v].push([x, y]);
      }
      rows.push(r);
    }
    [7, 8].forEach(function(k) { if (pads[k].length === 2) made.warps.push(pads[k]); });
    return made;
  }

  // ---------- the store ----------
  function mine() { var v = readJson(MADE_KEY, []); return Array.isArray(v) ? v : []; }
  function friends() {
    var s = null;
    try { s = root && root.sessionStorage; } catch (e) { s = null; }
    var v = readJson(FRIENDS_KEY, [], s);
    return Array.isArray(v) ? v : [];
  }
  function oldOnes() {
    var v = readJson(OLD_KEY, []);
    return (Array.isArray(v) ? v : []).map(fromWorlds).filter(Boolean);
  }

  /** Every maze to play: the class's, this laptop's, then old Maze Worlds ones (no repeats). */
  function list() {
    var seen = {}, out = [];
    friends().concat(mine(), oldOnes()).forEach(function(m) {
      if (!m || !m.id || seen[m.id]) return;
      seen[m.id] = true;
      out.push(m);
    });
    return out;
  }

  function find(id) {
    if (id === 'draft') return draft();
    var all = list();
    // An old maze.html?custom=<id> link names the Maze Worlds id (stored here as old-<id>).
    var old = 'old-' + String(id || '').replace(/[^a-z0-9-]/gi, '').toLowerCase().slice(0, 36);
    for (var i = 0; i < all.length; i++) if (all[i].id === id || all[i].id === old) return all[i];
    return null;
  }

  function draft() { var d = readJson(DRAFT_KEY, null); return d && Array.isArray(d.rows) ? d : blank(); }
  function saveDraft(made) { var d = clone(made); d.id = 'draft'; return writeJson(DRAFT_KEY, d); }

  /** Keep only the board fields (what is shared). */
  function plain(made) {
    var out = {id: made.id, title: cleanTitle(made.title) || 'My maze', author: cleanTitle(made.author),
      rows: made.rows.slice(), start: made.start.slice(), goal: made.goal.slice(), stars: clone(made.stars || []), at: Date.now()};
    ['keys', 'doors', 'warps'].forEach(function(k) { if (made[k] && made[k].length) out[k] = clone(made[k]); });
    return out;
  }

  /**
   * Share a maze: only one that passes check(). Saved on this laptop, and
   * sent to the class hub when the child is signed in (done(ok) after).
   */
  function share(made, done) {
    var res = check(made);
    if (!res.ok) { if (done) done(false, res); return res; }
    var session = root && root.ThinkaClass && root.ThinkaClass.session;
    var rec = plain(made);
    rec.id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    rec.author = rec.author || (session && (session.displayName || session.firstName)) || '';
    var list0 = mine().filter(function(m) { return m.title !== rec.title || m.author !== rec.author; });
    list0.unshift(rec);
    writeJson(MADE_KEY, list0.slice(0, MAX_MADE));
    res.shared = rec;
    if (session && session.token && typeof XMLHttpRequest !== 'undefined') {
      try {
        var xhr = new XMLHttpRequest();
        xhr.open('POST', '/class/api/mazes', true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.onreadystatechange = function() { if (xhr.readyState === 4 && done) done(true, res, xhr.status === 200); };
        xhr.send(JSON.stringify({token: session.token, maze: rec}));
        return res;
      } catch (e) {}
    }
    if (done) done(true, res, false);
    return res;
  }

  /** The class's shared mazes (signed in): cached for this visit so the game can open them. */
  function loadFriends(done) {
    var session = root && root.ThinkaClass && root.ThinkaClass.session;
    if (!session || !session.token || typeof XMLHttpRequest === 'undefined') { if (done) done(friends()); return; }
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/class/api/mazes?token=' + encodeURIComponent(session.token), true);
    xhr.onreadystatechange = function() {
      if (xhr.readyState !== 4) return;
      var rows = null;
      try { rows = JSON.parse(xhr.responseText).mazes; } catch (e) { rows = null; }
      if (Array.isArray(rows)) {
        try { root.sessionStorage.setItem(FRIENDS_KEY, JSON.stringify(rows)); } catch (e) {}
      }
      if (done) done(friends());
    };
    xhr.onerror = function() { if (done) done(friends()); };
    xhr.send(null);
  }

  var api = {
    COLS: COLS, ROWS: ROWS, MADE_KEY: MADE_KEY, DRAFT_KEY: DRAFT_KEY, OLD_KEY: OLD_KEY,
    blank: blank, toLevel: toLevel, check: check, paletteFor: paletteFor, fromWorlds: fromWorlds,
    list: list, find: find, mine: mine, draft: draft, saveDraft: saveDraft, share: share, loadFriends: loadFriends,
    cleanTitle: cleanTitle
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ThinkaQuestMaker = api;
})(typeof window !== 'undefined' ? window : null);
