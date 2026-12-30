/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest and the retired 2D maze (Cycle 17, maze3d-replace-2d phase 3).
 *
 * The 2D maze (maze.html: the Blockly maze stages and Maze Worlds) is
 * retired. Every one of its 89 levels is a Thinka Quest level that names
 * its original in `ports:` (2d:<stage>/<unit>/<n> or worlds:<n>). This file:
 *
 *   target(search)   where an old maze.html link goes now (maze.html uses it,
 *                    so old bookmarks and Teacher links never break):
 *                      ?stage=S&unit=U&level=N  -> maze3d.html?id=<its port>
 *                      ?stage=S (no unit)        -> the stage's first unit
 *                      ?level=N / ?mwlevel=N      -> Maze Worlds level N's port
 *                      ?world=safari|lab|space    -> that world's first level
 *                      ?maker=1                   -> quest-maker.html
 *                      ?custom=<id>               -> maze3d.html?custom=<id>
 *                      anything else              -> quest.html (the world map)
 *                    &lesson=N is kept, so a lesson link still returns to its lesson.
 *   migrate(store)   copies 2D progress onto the ported Quest levels: a 2D
 *                    level done (maze_g<S>_<U><N>, or a Maze Worlds star
 *                    in thinka_maze_worlds_stars) marks its Quest level done
 *                    (maze3d<id>), and its stars go into thinkaBestStars_maze3d.
 *                    Safe and idempotent: it never lowers stars, never
 *                    removes anything, and writes only what changes (through
 *                    setItem, so a signed-in child's class copy syncs too).
 *                    Pages that show Quest progress run it on load (Home,
 *                    the world map, the game, the Games page).
 *
 * Needs Maze3DLevels (maze3d/quest-data.js + maze3d/levels.js) on the page,
 * or require() in Node.
 */
(function(root) {
  'use strict';

  /** The 2D units that had levels, in curriculum order (build/maze2d/levels.js). */
  var STAGE_UNITS = {
    1: ['sequence', 'turns', 'debug'],
    2: ['sequence-long', 'repeat', 'debug-loops'],
    3: ['repeat-collect', 'nested-loops', 'optimise'],
    4: ['until', 'if-path'],
    5: ['if-else'],
    8: ['wall-follow']
  };
  /** Maze Worlds' three worlds and the first level of each. */
  var WORLD_FIRST = {safari: 1, lab: 4, space: 7};
  var WORLDS_MAX = 15;
  var STARS_KEY = 'thinkaBestStars_maze3d';
  var WORLDS_STARS = 'thinka_maze_worlds_stars';

  function rules() {
    if (root && root.Maze3DLevels) return root.Maze3DLevels;
    if (typeof require === 'function') {
      try { return require('../maze3d/levels.js'); } catch (e) { return null; }
    }
    return null;
  }

  /** ref ('2d:1/turns/3', 'worlds:7') -> Quest level. */
  var index = null;
  function portIndex() {
    if (index) return index;
    var M = rules();
    index = {};
    if (!M) return index;
    M.LEVELS.forEach(function(lv) {
      (lv.ports || []).forEach(function(ref) { index[ref] = lv; });
    });
    return index;
  }

  function levelFor(ref) { return portIndex()[ref] || null; }

  function params(search) {
    var out = {};
    String(search || '').replace(/^\?/, '').split('&').forEach(function(pair) {
      if (!pair) return;
      var at = pair.indexOf('=');
      var k = at === -1 ? pair : pair.slice(0, at);
      var v = at === -1 ? '' : pair.slice(at + 1);
      try { out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { out[k] = v; }
    });
    return out;
  }

  function whole(v) {
    var n = Number(v);
    return isFinite(n) && n >= 1 ? Math.floor(n) : 0;
  }

  /** The Quest level an old 2D maze query opens (null = the world map). */
  function levelForQuery(p) {
    var stage = whole(p.stage);
    if (stage) {
      var units = STAGE_UNITS[stage];
      if (!units) return null;
      var unit = units.indexOf(p.unit) !== -1 ? p.unit : units[0];
      var n = whole(p.level) || 1;
      return levelFor('2d:' + stage + '/' + unit + '/' + n) || levelFor('2d:' + stage + '/' + unit + '/1');
    }
    var lvl = whole(p.mwlevel) || whole(p.level);
    if (lvl && p.phaser === '0') return levelFor('2d:1/sequence/' + lvl) || levelFor('2d:1/sequence/1');
    if (lvl) return levelFor('worlds:' + Math.min(lvl, WORLDS_MAX));
    if (WORLD_FIRST[p.world]) return levelFor('worlds:' + WORLD_FIRST[p.world]);
    return null;
  }

  /** Where an old maze.html?… link goes now. */
  function target(search) {
    var p = params(search);
    var week = whole(p.lesson);
    var tail = week && week <= 52 ? '&lesson=' + week : '';
    if (p.maker === '1') return 'quest-maker.html';
    if (p.custom) return 'maze3d.html?custom=' + encodeURIComponent(String(p.custom).slice(0, 80));
    var lv = levelForQuery(p);
    if (!lv) return 'quest.html' + (week ? '?lesson=' + week : '');
    return 'maze3d.html?id=' + lv.key + tail;
  }

  // ---------- progress ----------

  function getter(store) {
    return function(k) {
      try { return store ? store.getItem(k) : null; } catch (e) { return null; }
    };
  }

  function parseJson(raw) {
    if (!raw) return {};
    try {
      var v = JSON.parse(raw);
      return v && typeof v === 'object' ? v : {};
    } catch (e) { return {}; }
  }

  /** {done, stars} for one 2D original, read from saved progress. */
  function legacyOf(ref, get, worlds) {
    var m = /^2d:(\d+)\/([a-z-]+)\/(\d+)$/.exec(ref);
    if (m) {
      var name = 'maze_g' + m[1] + '_' + m[2] + m[3];
      var stars = Math.min(3, Math.floor(Number(get(name + '_stars')) || 0));
      return {done: !!get(name) || stars > 0, stars: Math.max(0, stars)};
    }
    m = /^worlds:(\d+)$/.exec(ref);
    if (m) {
      var s = Math.min(3, Math.floor(Number(worlds[m[1]]) || 0));
      return {done: s > 0, stars: Math.max(0, s)};
    }
    return {done: false, stars: 0};
  }

  /** The saved keys a Quest level's 2D original wrote (for the class hub's sums). */
  function legacyKeys(lv) {
    var out = [];
    (lv.ports || []).forEach(function(ref) {
      var m = /^2d:(\d+)\/([a-z-]+)\/(\d+)$/.exec(ref);
      if (m) out.push('maze_g' + m[1] + '_' + m[2] + m[3]);
      m = /^worlds:(\d+)$/.exec(ref);
      if (m) out.push('worlds:' + m[1]);
    });
    return out;
  }

  /**
   * Copy 2D progress onto the Quest levels. Returns {levels, stars} = how
   * many Quest levels it marked done and how many star records it raised
   * (both 0 when there is nothing new: safe to run on every page load).
   */
  function migrate(store) {
    store = store || (root && root.localStorage);
    var M = rules();
    var out = {levels: 0, stars: 0};
    if (!store || !M) return out;
    var get = getter(store);
    var worlds = parseJson(get(WORLDS_STARS));
    var best = parseJson(get(STARS_KEY));
    var bestChanged = false;
    M.LEVELS.forEach(function(lv) {
      var got = {done: false, stars: 0};
      (lv.ports || []).forEach(function(ref) {
        var r = legacyOf(ref, get, worlds);
        if (r.done) got.done = true;
        if (r.stars > got.stars) got.stars = r.stars;
      });
      if (!got.done) return;
      if (get('maze3d' + lv.id) !== '1') {
        try { store.setItem('maze3d' + lv.id, '1'); out.levels++; } catch (e) {}
      }
      // A finished 2D level is worth at least one star; never lower a star.
      var stars = Math.max(1, got.stars);
      if ((Number(best[lv.id]) || 0) < stars) {
        best[lv.id] = stars;
        bestChanged = true;
        out.stars++;
      }
    });
    if (bestChanged) {
      try { store.setItem(STARS_KEY, JSON.stringify(best)); } catch (e) {}
    }
    return out;
  }

  var api = {
    STAGE_UNITS: STAGE_UNITS,
    WORLD_FIRST: WORLD_FIRST,
    STARS_KEY: STARS_KEY,
    params: params,
    target: target,
    levelFor: levelFor,
    levelForQuery: function(search) { return levelForQuery(params(search)); },
    legacyKeys: legacyKeys,
    migrate: migrate,
    /** Run once on a page that shows Quest progress (after levels.js). */
    run: function() {
      try { return migrate(); } catch (e) { return {levels: 0, stars: 0}; }
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ThinkaQuestLegacy = api;
})(typeof window !== 'undefined' ? window : null);
