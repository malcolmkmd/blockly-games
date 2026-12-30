/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest (the 3D world, formerly "Thinka Bot's 3D Maze"): levels and
 * the rules (no drawing here).                     @thinka-quest-levels
 *
 * The same file runs in the page (window.Maze3DLevels) and in Node. The
 * level checker (build/quest_check.js, `make test-quest`, also run by
 * `make test-levels`) finds every level here by itself and proves each one
 * can be completed through exactly this code: its solver plays act(), the
 * one rule for what a block does, and the reference solution must win
 * through simulate(). How to add a level: docs/plans/thinka-quest-levels.md.
 *
 * Levels are written as text, one file per section (quest/<id>.txt), and
 * packed into maze3d/quest-data.js by build/pack_quest.js. Every level
 * names its theme (its section, e.g. 'karoo'), its mapType ('grid3d': this
 * grid world; 'platform2d' is declared for later and refused by the
 * checker until it is built) and its challenge ('build' from an empty
 * program, or 'debug': fix the starter), plus grades, lessons (t1w5 ...)
 * and concepts. The checker refuses types it has no check for.
 *
 * Map: one string per row, row 0 is the far side of the board.
 *   '.'  water (a gap: Thinka Bot can Jump over one square of it)
 *   '#'  grass with a tree or bush (in the way; too tall to jump)
 *   '0'…'4'  a path tile; the digit is its height in half steps
 * Directions: 0 north (away from you), 1 east, 2 south, 3 west.
 * A walk or a jump can go up or down one half step. A jump goes over the
 * square in front and lands two squares ahead.
 *
 * Things on the map (Cycle 16, for the 2D Maze Worlds ports): a key
 * (lv.keys) is picked up by walking onto it and opens every door
 * (lv.doors: a door square is in the way until Thinka Bot has the key);
 * warp pads come in pairs (lv.warps: [[a, b], ...]): stepping onto one
 * pops Thinka Bot out on the other, still facing the same way.
 *
 * Programs (Cycle 16): action blocks, and blocks that hold blocks:
 *   {type: 'repeat', count, body}      Repeat N times
 *   {type: 'until', body}              Repeat until the flag (checked
 *                                      before each pass, like the 2D maze)
 *   {type: 'if', side, body}           If there is a path left / ahead / right
 *   {type: 'ifelse', side, body, other}   ... else do `other`
 * A path is a square Move forward could walk onto right now. How deep
 * blocks may sit inside each other: maxDepth(lv).
 */
(function(root) {
  'use strict';

  var N = 0, E = 1, S = 2, W = 3;
  var DX = [0, 1, 0, -1];
  var DY = [-1, 0, 1, 0];

  var BLOCKS = {
    forward: {label: 'Move forward', icon: '↑', cat: 'move'},
    left: {label: 'Turn left', icon: '↺', cat: 'turn'},
    right: {label: 'Turn right', icon: '↻', cat: 'turn'},
    jump: {label: 'Jump', icon: '⤴', cat: 'action'},
    pickup: {label: 'Pick up', icon: '★', cat: 'action'},
    press: {label: 'Press button', icon: '◉', cat: 'action'},
    repeat: {label: 'Repeat', icon: '🔁', cat: 'loop'},
    until: {label: 'Repeat until', icon: '🏁', cat: 'loop'},
    'if': {label: 'If path', icon: '👀', cat: 'logic'},
    ifelse: {label: 'If path', icon: '🔀', cat: 'logic', elseLabel: 'else'},
    wait: {label: 'Wait', icon: '⏱', cat: 'action'},
    freeze: {label: 'Freeze', icon: '❄', cat: 'action'},
    pop: {label: 'Pop', icon: '○', cat: 'action'}
  };
  /** Blocks that hold other blocks. */
  var CONTAINERS = {repeat: true, until: true, 'if': true, ifelse: true};
  /** The ways an If block can look (the child taps one). */
  var SIDES = ['left', 'ahead', 'right'];

  // The levels are text files, one per section (quest/<id>.txt), packed at
  // build time into maze3d/quest-data.js (`make quest-levels`), which the
  // page loads before this file. Order: world-map section order, then the
  // order in each file. Each level keeps its number (progress key
  // maze3d<id>) and a stable name (`key`, opened with ?id=<key>).
  var DATA = root.ThinkaQuestData ||
      (typeof require === 'function' ? require('./quest-data.js') : {sections: [], levels: []});
  var Foes = root.ThinkaQuestFoes ||
      (typeof require === 'function' ? require('./foes.js') : null);
  var SECTIONS = DATA.sections;
  var LEVELS = DATA.levels;
  var BY_KEY = {};
  var BY_ID = {};
  LEVELS.forEach(function(lv) { BY_KEY[lv.key] = lv; BY_ID[lv.id] = lv; });

  /** The section a level belongs to (its theme), or null. */
  function sectionOf(lv) {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === (lv && lv.theme)) return SECTIONS[i];
    return null;
  }

  /** The levels of one section, in order. */
  function sectionLevels(id) {
    return LEVELS.filter(function(lv) { return lv.theme === id; });
  }

  /** Levels shown to a child in grade g (every level when g is 0 or unknown). */
  function forGrade(list, g) {
    g = Number(g) || 0;
    if (!g) return list.slice();
    return list.filter(function(lv) { return !lv.grades || !lv.grades.length || lv.grades.indexOf(g) !== -1; });
  }

  /**
   * Worlds Grades 1-3 play (Cycle 18): Term 1 trails plus the side-view
   * Cloud Hop. Later concept worlds stay hidden for them, not padlocked.
   */
  var YOUNG_WORLDS = {karoo: 1, fynbos: 1, tidepool: 1, depot: 1, cloudhop: 1};

  function youngGrade(g) {
    g = Number(g) || 0;
    return g >= 1 && g <= 3;
  }

  /**
   * Worlds a child in grade g can see. A Teacher in preview, or a page with
   * no grade, sees every world that has levels. A world with no levels for
   * that grade is left off the map (not shown as Soon or a padlock).
   */
  function worldsForGrade(g, teacher) {
    g = Number(g) || 0;
    return SECTIONS.filter(function(s) {
      if (!s || s.status === 'planned' || !s.levels || !s.levels.length) return false;
      if (teacher || !g) return true;
      if (youngGrade(g) && !YOUNG_WORLDS[s.id]) return false;
      return forGrade(sectionLevels(s.id), g).length > 0;
    });
  }

  function sectionVisible(id, g, teacher) {
    var list = worldsForGrade(g, teacher);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return true;
    return false;
  }

  /** Compact words for the Teacher Dashboard: which worlds each band sees. */
  function worldsByBand() {
    function names(g) {
      return worldsForGrade(g, false).map(function(s) { return s.name; });
    }
    return [
      {band: '1-3', label: 'Grades 1–3', worlds: names(1)},
      {band: '4-6', label: 'Grades 4–6', worlds: names(4)},
      {band: '7-9', label: 'Grades 7–9', worlds: names(7)}
    ];
  }

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function countBlocks(list) {
    var n = 0;
    (list || []).forEach(function(b) {
      if (!b) return;
      n += 1;
      if (b.body) n += countBlocks(b.body);
      if (b.other) n += countBlocks(b.other);
    });
    return n;
  }

  function cellKey(x, y) { return x + ',' + y; }

  function hasAt(list, x, y) {
    for (var i = 0; i < (list || []).length; i++) {
      if (list[i][0] === x && list[i][1] === y) return true;
    }
    return false;
  }

  /** What is at (x, y) right now: {kind: 'water'|'tree'|'path', h, rock}. */
  function cellAt(lv, world, x, y) {
    var row = lv.map[y];
    var ch = row == null ? undefined : row.charAt(x);
    if (!ch || x < 0) return {kind: 'water', h: 0};
    if (ch === '.') {
      if (world.bridgeUp && hasAt(lv.bridge, x, y)) return {kind: 'path', h: 0, bridge: true};
      return {kind: 'water', h: 0};
    }
    if (ch === '#') return {kind: 'tree', h: 2};
    var h = Number(ch);
    var c = {kind: 'path', h: h, rock: hasAt(lv.rocks, x, y)};
    if (lv.doors && hasAt(lv.doors, x, y)) c.door = true;
    return c;
  }

  /** The other pad of the warp pair at (x, y), or null. */
  function warpTo(lv, x, y) {
    var list = lv.warps || [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i][0], b = list[i][1];
      if (a[0] === x && a[1] === y) return {x: b[0], y: b[1], pair: i};
      if (b[0] === x && b[1] === y) return {x: a[0], y: a[1], pair: i};
    }
    return null;
  }

  /**
   * The child's limits, shared by the page (game.js) and the level checker
   * (build/quest_check.js): the most blocks in a program, the numbers a
   * Repeat block can show (− / + buttons), and a safety cap on steps.
   */
  var LIMITS = {maxBlocks: 24, repeatMin: 2, repeatMax: 9, repeatDefault: 3, maxSteps: 240, maxRepeat: 12, maxDepth: 3};

  /**
   * How deep blocks may sit inside each other on this level (1 = a block
   * inside a Repeat, never a Repeat inside a Repeat). Conditions need 2
   * (an If inside a Repeat until); `nest: yes` levels (loops inside loops)
   * get 3. The page and the level checker both use this.
   */
  function maxDepth(lv) {
    if (lv && lv.nest) return LIMITS.maxDepth;
    var p = (lv && lv.palette) || [];
    return (p.indexOf('until') !== -1 || p.indexOf('if') !== -1 || p.indexOf('ifelse') !== -1) ? 2 : 1;
  }
  var MAX_STEPS = LIMITS.maxSteps;
  var MAX_REPEAT = LIMITS.maxRepeat;

  /** Thinka Bot and the world at the start of a level. */
  function startState(lv) {
    var st = {x: lv.start[0], y: lv.start[1], dir: lv.start[2], h: 0, bridgeUp: false, stars: {}, key: false};
    (lv.stars || []).forEach(function(s) { st.stars[cellKey(s[0], s[1])] = true; });
    st.h = cellAt(lv, st, st.x, st.y).h;
    if (Foes) Foes.attach(st, lv);
    return st;
  }

  function copyWorld(st) {
    var next = {x: st.x, y: st.y, h: st.h, dir: st.dir, bridgeUp: st.bridgeUp, stars: st.stars, key: !!st.key,
      ability: !!st.ability, bubbles: st.bubbles, popReady: !!st.popReady, orbs: st.orbs,
      foes: Foes ? Foes.cloneFoes(st.foes) : st.foes};
    return next;
  }

  function stateKey(st) {
    return st.x + ',' + st.y + ',' + st.dir + ',' + (st.bridgeUp ? 1 : 0) + (st.key ? 'k' : '') + ',' +
      Object.keys(st.stars).sort().join('|') + '/' + (Foes ? Foes.stateKey(st) : '');
  }

  /**
   * THE rule for one action block (forward, left, right, jump, pickup,
   * press): the only place the game decides what a block does. Pure: it
   * never changes `st`. Returns {ok: true, st: next, ev} or
   * {ok: false, reason, tip, ev} (ev is the event the 3D view animates).
   * Thinka Bot's world state: {x, y, h, dir, bridgeUp, stars: {"x,y": true}}.
   */
  function act(lv, st, type, b) {
    var from = {x: st.x, y: st.y, h: st.h, dir: st.dir};
    var nx, ny, c;
    function no(reason, tip, ev) { ev.block = b; return {ok: false, reason: reason, tip: tip, ev: ev}; }
    if (Foes && lv.foes && lv.foes.length) {
      st = copyWorld(st);
      var pre = Foes.beforeAct(st);
      if (!pre.ok) return no(pre.reason, pre.tip, {type: 'bump', from: from, to: from, foes: Foes.snapFoes(st)});
    }
    function go(patch, ev) {
      var next = copyWorld(st);
      for (var k in patch) next[k] = patch[k];
      // Landing on a square: a key is picked up, a warp pad sends Thinka Bot on.
      if (ev.type === 'move' || ev.type === 'jump') {
        if (!next.key && lv.keys && hasAt(lv.keys, next.x, next.y)) { next.key = true; ev.key = [next.x, next.y]; }
        var w = warpTo(lv, next.x, next.y);
        if (w) {
          ev.warp = {from: [next.x, next.y], to: [w.x, w.y], pair: w.pair, h: next.h};
          next.x = w.x; next.y = w.y; next.h = cellAt(lv, next, w.x, w.y).h;
          if (!next.key && lv.keys && hasAt(lv.keys, next.x, next.y)) { next.key = true; ev.key = [next.x, next.y]; }
        }
      }
      if (Foes && (lv.foes || lv.bubbles || lv.orbs)) {
        var after = Foes.afterAct(lv, next);
        if (after.bubble) ev.bubble = after.bubble;
        if (after.orb) ev.orb = after.orb;
        ev.foes = Foes.snapFoes(next);
        if (!after.ok) {
          ev.block = b; ev.from = from; ev.to = {x: next.x, y: next.y, h: next.h, dir: next.dir};
          ev.type = 'bump';
          return {ok: false, reason: after.reason, tip: after.tip, ev: ev};
        }
      } else if (Foes) {
        ev.foes = Foes.snapFoes(next);
      }
      ev.block = b; ev.from = from; ev.to = {x: next.x, y: next.y, h: next.h, dir: next.dir};
      return {ok: true, st: next, ev: ev};
    }
    if (type === 'forward') {
      nx = st.x + DX[st.dir]; ny = st.y + DY[st.dir];
      c = cellAt(lv, st, nx, ny);
      if (c.kind === 'water') {
        return no('Oops! Water ahead. Thinka Bot stopped at the edge.', 'Use Jump to hop over one square of water.',
            {type: 'teeter', from: from, to: from});
      }
      if (c.kind === 'tree') {
        return no('A bush is in the way.', 'Turn first, then move along the path.',
            {type: 'bump', from: from, to: from, toward: [nx, ny]});
      }
      if (c.rock) {
        return no('A rock is in the way.', 'Jump over the rock.', {type: 'bump', from: from, to: from, toward: [nx, ny]});
      }
      if (c.door && !st.key) {
        return no('The door is locked.', 'Get the key first.', {type: 'bump', from: from, to: from, toward: [nx, ny], door: true});
      }
      if (Math.abs(c.h - st.h) > 1) {
        return no('That step is too big to walk.', 'Find the small steps, or jump up.',
            {type: 'bump', from: from, to: from, toward: [nx, ny]});
      }
      return go({x: nx, y: ny, h: c.h}, {type: 'move'});
    }
    if (type === 'left' || type === 'right') {
      return go({dir: (st.dir + (type === 'left' ? 3 : 1)) % 4}, {type: 'turn', side: type});
    }
    if (type === 'jump') {
      var mx = st.x + DX[st.dir], my = st.y + DY[st.dir];
      var mid = cellAt(lv, st, mx, my);
      if (mid.kind === 'tree' || (mid.kind === 'path' && mid.h > st.h + 2)) {
        return no('That is too tall to jump over.', 'Jump over water or a rock.',
            {type: 'bump', from: from, to: from, toward: [mx, my]});
      }
      nx = st.x + 2 * DX[st.dir]; ny = st.y + 2 * DY[st.dir];
      c = cellAt(lv, st, nx, ny);
      if (c.kind === 'water') {
        return no('That jump lands in the water. Splash!', 'Jump when only one square of water is in front.',
            {type: 'splash', from: from, to: {x: nx, y: ny, h: -0.6, dir: st.dir}});
      }
      if (c.kind === 'tree' || c.rock || (c.door && !st.key) || Math.abs(c.h - st.h) > 1) {
        return no('Thinka Bot cannot land there.', 'Jump onto a free path square at about the same height.',
            {type: 'bump', from: from, to: from, toward: [mx, my]});
      }
      return go({x: nx, y: ny, h: c.h}, {type: 'jump', over: [mx, my]});
    }
    if (type === 'pickup') {
      var k = cellKey(st.x, st.y);
      if (!st.stars[k]) return no('There is no star here.', 'Stand on a star, then Pick up.', {type: 'shrug', from: from, to: from});
      var left = {};
      for (var s in st.stars) if (s !== k) left[s] = true;
      return go({stars: left}, {type: 'pickup', star: [st.x, st.y]});
    }
    if (type === 'press') {
      if (!lv.switchAt || lv.switchAt[0] !== st.x || lv.switchAt[1] !== st.y) {
        return no('There is no button here.', 'Stand on the round button, then press it.', {type: 'shrug', from: from, to: from});
      }
      return go({bridgeUp: true}, {type: 'press', bridge: st.bridgeUp ? [] : clone(lv.bridge || [])});
    }
    if (type === 'wait') {
      return go({}, {type: 'wait'});
    }
    if (type === 'freeze') {
      var next = copyWorld(st);
      var iced = Foes ? Foes.freezeAhead(next, DX[st.dir], DY[st.dir]) : {ok: false, reason: 'Thinka Bot does not know that block.', tip: ''};
      if (!iced.ok) return no(iced.reason, iced.tip, {type: 'shrug', from: from, to: from});
      return go({foes: next.foes, ability: next.ability, bubbles: next.bubbles, popReady: next.popReady, orbs: next.orbs},
        {type: 'freeze', foe: iced.foe, at: iced.at});
    }
    if (type === 'pop') {
      var popped = copyWorld(st);
      var burst = Foes ? Foes.popAhead(popped, DX[st.dir], DY[st.dir]) : {ok: false, reason: 'Thinka Bot does not know that block.', tip: ''};
      if (!burst.ok) return no(burst.reason, burst.tip, {type: 'shrug', from: from, to: from});
      return go({foes: popped.foes, ability: popped.ability, bubbles: popped.bubbles, popReady: popped.popReady, orbs: popped.orbs},
        {type: 'pop', foe: burst.foe, at: burst.at});
    }
    return no('Thinka Bot does not know that block.', '', {type: 'shrug', from: from, to: from});
  }

  /**
   * Is there a path on that side (left, ahead or right)? A path is a square
   * Move forward could walk onto after facing that way: a free path tile
   * (or raised bridge) no more than one half step up or down, with no rock
   * and no locked door.
   */
  function pathOn(lv, st, side) {
    var d = side === 'left' ? (st.dir + 3) % 4 : (side === 'right' ? (st.dir + 1) % 4 : st.dir);
    var c = cellAt(lv, st, st.x + DX[d], st.y + DY[d]);
    return c.kind === 'path' && !c.rock && !(c.door && !st.key) && Math.abs(c.h - st.h) <= 1;
  }

  function atFlag(lv, st) { return st.x === lv.goal[0] && st.y === lv.goal[1]; }

  /** Is this the end of the level: on the flag with every star picked up? */
  function isWin(lv, st) {
    return st.x === lv.goal[0] && st.y === lv.goal[1] && Object.keys(st.stars).length === 0;
  }

  /** The count a Repeat block really runs (the page shows 2–9). */
  function repeatTimes(b) {
    return Math.max(1, Math.min(MAX_REPEAT, Math.round(Number(b.count) || 1)));
  }

  /**
   * Run blocks from a state. The one runner behind simulate() (the page)
   * and runFrom() (the level checker's solver). Returns
   *   {st, fail: null | {reason, tip, block}, steps}
   * and pushes events when `events` is a list.
   */
  function runCore(lv, st0, list, events, steps0) {
    var st = st0;
    var fail = null;
    var steps = steps0 || 0;

    function snapOf(s) { return {x: s.x, y: s.y, h: s.h, dir: s.dir}; }
    function stop(reason, tip, b) { fail = {reason: reason, tip: tip, block: b}; }

    function step(b) {
      if (fail) return;
      if (++steps > MAX_STEPS) { stop('That is a lot of steps! Try a smaller plan.', '', b); return; }
      var t = b.type;
      if (t === 'repeat') {
        var n = repeatTimes(b);
        for (var i = 0; i < n && !fail; i++) runList(b.body || []);
        return;
      }
      if (t === 'until') {
        if (!(b.body || []).length) { stop('Put some blocks inside Repeat until.', 'Tap “+ Inside” first.', b); return; }
        while (!fail && !atFlag(lv, st)) {
          if (steps > MAX_STEPS) { stop('Thinka Bot kept going and never reached the flag.', 'Watch where it goes round and round.', b); return; }
          steps++;
          runList(b.body);
        }
        return;
      }
      if (t === 'if' || t === 'ifelse') {
        if (SIDES.indexOf(b.side) === -1) { stop('Pick a way for the If block.', 'Tap an arrow on the If block.', b); return; }
        var yes = pathOn(lv, st, b.side);
        if (events) events.push({type: 'sense', side: b.side, yes: yes, block: b, from: snapOf(st), to: snapOf(st)});
        if (yes) runList(b.body || []);
        else if (t === 'ifelse') runList(b.other || []);
        return;
      }
      var r = act(lv, st, t, b);
      if (events) events.push(r.ev);
      if (!r.ok) { stop(r.reason, r.tip, b); return; }
      st = r.st;
    }

    function runList(list) {
      for (var i = 0; i < list.length && !fail; i++) step(list[i]);
    }

    runList(list || []);
    return {st: st, fail: fail, steps: steps};
  }

  /** For the level checker: run blocks from a state, no events. {ok, st, steps, reason}. */
  function runFrom(lv, st, list, steps0) {
    var r = runCore(lv, st, list, null, steps0);
    return {ok: !r.fail, st: r.st, steps: r.steps, reason: r.fail ? r.fail.reason : ''};
  }

  /**
   * Run a program through a level. Returns
   *   {pass, reason, tip, events, blocks, failBlock, end, starsLeft}
   * events: [{type, block, from, to, ...}] in the order they happen, for the
   * 3D view to animate. type: move | turn | jump | pickup | press | bump |
   * teeter | splash (a jump into water) | shrug | sense (an If looked;
   * {side, yes}) | done. A move or jump may carry key: [x, y] (picked up)
   * and warp: {from, to} (a warp pad sent Thinka Bot on).
   */
  function simulate(lv, program) {
    var st = startState(lv);
    var events = [];
    function snap() { return {x: st.x, y: st.y, h: st.h, dir: st.dir}; }

    var list = program || [];
    var blocks = countBlocks(list);
    if (!blocks) {
      return {pass: false, reason: 'Add some blocks, then press Run.', tip: '', events: [], blocks: 0,
        failBlock: null, end: snap(), starsLeft: Object.keys(st.stars).length, empty: true};
    }
    var run = runCore(lv, st, list, events, 0);
    st = run.st;
    var fail = run.fail;
    var left = Object.keys(st.stars).length;
    var atGoal = atFlag(lv, st);
    var res = {pass: false, reason: '', tip: '', events: events, blocks: blocks, failBlock: null,
      end: snap(), starsLeft: left, bridgeUp: st.bridgeUp, key: !!st.key};
    if (fail) {
      res.reason = fail.reason; res.tip = fail.tip; res.failBlock = fail.block;
      return res;
    }
    var last = events.length ? events[events.length - 1].block : null;
    if (!atGoal) {
      var went = false;
      for (var e = 0; e < events.length; e++) {
        var t = events[e].to;
        if (t && t.x === lv.goal[0] && t.y === lv.goal[1]) went = true;
      }
      res.reason = went ? 'Thinka Bot walked past the flag.' : 'Thinka Bot stopped before the flag.';
      res.tip = went ? 'Take a block away, or make a Repeat number smaller.' : 'Add a block to finish the path.';
      res.failBlock = last;
      return res;
    }
    if (left > 0) {
      res.reason = left === 1 ? '1 star is still waiting.' : left + ' stars are still waiting.';
      res.tip = 'Stand on each star and Pick up.';
      res.failBlock = last;
      return res;
    }
    res.pass = true;
    events.push({type: 'done', block: null, from: snap(), to: snap()});
    return res;
  }

  /** Every block in a program, depth first, with how deep it sits (1 = top). */
  function eachBlock(list, fn, depth) {
    depth = depth || 1;
    (list || []).forEach(function(b) {
      if (!b) return;
      fn(b, depth);
      if (b.body) eachBlock(b.body, fn, depth + 1);
      if (b.other) eachBlock(b.other, fn, depth + 1);
    });
  }

  /** How deep the deepest block sits (0 for an empty program). */
  function depthOf(list) {
    var d = 0;
    eachBlock(list, function(b, k) { if (k > d) d = k; });
    return d;
  }

  /** Board facts the views and the test need. */
  function describe(lv) {
    var rows = lv.map.length;
    var cols = 0;
    lv.map.forEach(function(r) { cols = Math.max(cols, r.length); });
    return {cols: cols, rows: rows};
  }

  var api = {
    N: N, E: E, S: S, W: W, DX: DX, DY: DY,
    BLOCKS: BLOCKS,
    CONTAINERS: CONTAINERS,
    SIDES: SIDES,
    LEVELS: LEVELS,
    SECTIONS: SECTIONS,
    byKey: function(k) { return BY_KEY[k] || null; },
    byId: function(n) { return BY_ID[Number(n)] || null; },
    sectionOf: sectionOf,
    sectionLevels: sectionLevels,
    forGrade: forGrade,
    YOUNG_WORLDS: YOUNG_WORLDS,
    youngGrade: youngGrade,
    worldsForGrade: worldsForGrade,
    sectionVisible: sectionVisible,
    worldsByBand: worldsByBand,
    clone: clone,
    countBlocks: countBlocks,
    cellAt: function(lv, x, y, bridgeUp) { return cellAt(lv, {bridgeUp: !!bridgeUp}, x, y); },
    LIMITS: LIMITS,
    maxDepth: maxDepth,
    startState: startState,
    act: act,
    stateKey: stateKey,
    pathOn: pathOn,
    warpTo: warpTo,
    isWin: isWin,
    atFlag: atFlag,
    repeatTimes: repeatTimes,
    runFrom: runFrom,
    simulate: simulate,
    eachBlock: eachBlock,
    depthOf: depthOf,
    describe: describe
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Maze3DLevels = api;
})(typeof window !== 'undefined' ? window : globalThis);
