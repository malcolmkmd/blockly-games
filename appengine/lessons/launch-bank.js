/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * LaunchBank: data and rules for Week 8 (Fix-it Depot → Signal Tower,
 * module `launch`, Grades 4–9). docs/plans/gr4-9-term1-plan.md §4 W8,
 * §4.11, §6 Safe Launch, §10.
 *
 *  · The Gremlin. arcadeProgram(cart) turns the child's own cart (W5
 *    Level 1, W6 rules, W7 spawn rhythm) into Studio Blocks: the hero's
 *    intro walk, the rival's patrol, the spawn loop, the touch rules and
 *    the win rule. runArcade() runs the cart's tests in order and stops
 *    at the first wrong behaviour. Bugs are seeded per grade: a swapped
 *    step or a missing block (Gr 4), + a loop count off by one (Gr 5),
 *    + a wrong comparison or a missing collision (Gr 6).
 *    Studio Crew: studioSource(cart) is the child's own W7 console game;
 *    seeded bugs are x -= 1 for +=, a misspelled variable (Gr 7), + an
 *    off-by-one for loop and a wrong comparison (Gr 8), two bugs that
 *    interact with an error line to read (Gr 9). checkStudio() runs the
 *    edit against the child's own working code frame by frame.
 *  · The Signal Tower. tower(grade, seed) gives eight lamps, one per week,
 *    at the child's grade (Gr 8–9: lamp 8 is Safe Launch).
 *  · Safe Launch (CAT Desk, Gr 8–9): the inbox, the launch checklist and
 *    the passphrase meter (the passphrase is never stored).
 *  · Polish: the title colour, win message and one balance tweak.
 */
(function(root) {
  var S = function() { return root.ThinkaSolver; };
  var RB = function() { return root.RouteBank; };
  var TB = function() { return root.TidesBank; };
  var KB = function() { return root.KeylineBank; };

  function hashSeed(text) {
    var h = 2166136261;
    var s = String(text);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 1;
  }

  function rng(seed) {
    var s = (Number(seed) >>> 0) || 1;
    return function() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(rand, list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function pick(rand, list) {
    return list[Math.floor(rand() * list.length)];
  }

  function clampGrade(g) {
    return Math.max(4, Math.min(9, Number(g) || 5));
  }

  function studio(g) {
    return Number(g) >= 7;
  }

  function clone(x) {
    return JSON.parse(JSON.stringify(x));
  }

  var W = 12;
  var H = 8;
  var DIRS = {up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0]};
  var ARROW = {up: '↑', right: '→', down: '↓', left: '←'};
  var DIR_IDS = ['up', 'right', 'down', 'left'];

  // ---------------------------------------------------------------------
  // Names from the cart (W3 cast), for messages a child reads.

  function label(id, fallback) {
    if (!id) {
      return fallback;
    }
    var k = KB();
    var l = k && k.castLabel ? k.castLabel(id) : id;
    return String(l || fallback).toLowerCase();
  }

  function names(cart) {
    var c = cart || {};
    var cast = c.cast || {};
    var theme = c.theme || 'karoo-dusk';
    var preset = KB() && KB().castFor ? KB().castFor(theme) : {rivals: ['jackal'], items: ['drop']};
    var hz = RB() ? (RB().THEME_HAZARDS[theme] || RB().THEME_HAZARDS['karoo-dusk']) : {a: 'thorns'};
    return {
      rival: label(cast.rival, label(preset.rivals[0], 'rival')),
      item: label(cast.collectible, label(preset.items[0], 'collectible')),
      hazard: String((RB() && RB().HAZARD_LABEL[hz.a]) || 'thorns').toLowerCase(),
      title: String(c.title || 'your game')
    };
  }

  function plural(word) {
    if (/(s|sh|ch|x)$/.test(word)) {
      return word + 'es';
    }
    if (/[^aeiou]y$/.test(word)) {
      return word.slice(0, -1) + 'ies';
    }
    return word + 's';
  }

  // ---------------------------------------------------------------------
  // The Arcade Crew cart as Studio Blocks.

  function cartTiles(cart) {
    var t = cart && cart.level && cart.level.tiles;
    if (typeof t === 'string' && t.length === W * H && RB() && RB().mapCheck(t).ok) {
      return {tiles: t, own: true};
    }
    return {tiles: RB() ? RB().starterTiles('trailhead') : '', own: false};
  }

  function cellOf(tiles, x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H) {
      return '#';
    }
    return tiles.charAt(y * W + x);
  }

  function solidAt(tiles, x, y) {
    var ch = cellOf(tiles, x, y);
    return ch === '#' || ch === '^' || ch === '~';
  }

  function runsOf(route) {
    var out = [];
    (route || []).forEach(function(a) {
      var last = out[out.length - 1];
      if (last && last.dir === a) {
        last.n++;
      } else {
        out.push({dir: a, n: 1});
      }
    });
    return out;
  }

  /** The hero's intro walk: the W5 route up to the first collectible (3–6 blocks). */
  function introWalk(tiles) {
    var mc = RB().mapCheck(tiles);
    var path = mc.path || [];
    var route = mc.route || [];
    var stop = route.length;
    var seen = 0;
    for (var i = 1; i < path.length; i++) {
      if (cellOf(tiles, path[i].x, path[i].y) === '*') {
        seen++;
        if (runsOf(route.slice(0, i)).length >= 3 || seen >= 2) {
          stop = i;
          break;
        }
      }
    }
    var runs = runsOf(route.slice(0, stop));
    while (runs.length > 6) {
      runs.pop();
    }
    var end = path[0] ? {x: path[0].x, y: path[0].y} : {x: 1, y: 1};
    runs.forEach(function(r) {
      end.x += DIRS[r.dir][0] * r.n;
      end.y += DIRS[r.dir][1] * r.n;
    });
    var ch = cellOf(tiles, end.x, end.y);
    return {runs: runs, start: path[0] || {x: 1, y: 1}, end: end, endKind: ch === '*' ? 'item' : (ch === 'G' ? 'goal' : 'spot')};
  }

  /** The rival's patrol corridor: the longest straight run from its tile. */
  function patrolOf(tiles) {
    var rival = null;
    for (var i = 0; i < tiles.length; i++) {
      if (tiles.charAt(i) === 'r') {
        rival = {x: i % W, y: Math.floor(i / W)};
      }
    }
    if (!rival) {
      return null;
    }
    var best = null;
    DIR_IDS.forEach(function(d) {
      var n = 0;
      while (!solidAt(tiles, rival.x + DIRS[d][0] * (n + 1), rival.y + DIRS[d][1] * (n + 1)) && n < 11) {
        n++;
      }
      if (!best || n > best.n) {
        best = {dir: d, n: n};
      }
    });
    return best && best.n >= 2 ? {x: rival.x, y: rival.y, dir: best.dir, n: best.n} : null;
  }

  function tideOf(cart) {
    return TB() && TB().cleanTide ? TB().cleanTide((cart && cart.rules) || {}) :
        {spawn: {everySec: 3, burst: 0}, twist: {kind: 'speed-ramp', everySec: 20, step: 1.1}};
  }

  function rulesOf(cart) {
    var r = (cart && cart.rules) || {};
    var win = ['collect-all', 'survive', 'reach-goal'].indexOf(r.win) !== -1 ? r.win : 'collect-all';
    return {win: win, enemy: ['patrol', 'chase', 'bounce'].indexOf(r.enemy) !== -1 ? r.enemy : 'patrol',
      points: Math.max(1, Math.min(100, Number(r.points) || 10)), timerSec: Math.max(10, Math.min(60, Number(r.timerSec) || 20))};
  }

  function waveSize(tide) {
    if (tide.twist.kind === 'wave-pattern') {
      return tide.twist.rows[0];
    }
    return tide.spawn.burst || 1;
  }

  var WIN_WHAT = {'collect-all': 'items', survive: 'time', 'reach-goal': 'goal'};

  /**
   * The cart's program and the spec its tests check. meta never changes
   * while the child edits; rows are what the child edits.
   */
  function arcadeProgram(cart) {
    var lv = cartTiles(cart);
    var tiles = lv.tiles;
    var walk = introWalk(tiles);
    var patrol = patrolOf(tiles);
    var rules = rulesOf(cart);
    var tide = tideOf(cart);
    var nm = names(cart);
    var rows = [{op: 'start'}];
    walk.runs.forEach(function(r) {
      rows.push({op: 'walk', dir: r.dir, n: r.n});
    });
    if (rules.enemy === 'patrol' && patrol) {
      rows.push({op: 'patrol', dir: patrol.dir, n: patrol.n});
    } else {
      rows.push({op: 'rival', kind: rules.enemy});
    }
    rows.push({op: 'spawn', every: tide.spawn.everySec, n: waveSize(tide)});
    rows.push({op: 'touch', what: 'item', act: 'score', pts: rules.points});
    rows.push({op: 'touch', what: 'rival', act: 'back'});
    rows.push({op: 'touch', what: 'hazard', act: 'back'});
    rows.push({op: 'win', what: WIN_WHAT[rules.win], cmp: '=', n: 0});
    var items = (tiles.match(/\*/g) || []).length;
    return {
      rows: rows,
      meta: {tiles: tiles, ownLevel: lv.own, start: {x: walk.start.x, y: walk.start.y}, end: walk.end, endKind: walk.endKind,
        walkRuns: walk.runs.length, patrol: rules.enemy === 'patrol' ? patrol : null, rules: rules, tide: tide, spawnN: waveSize(tide),
        names: nm, items: items, theme: (cart && cart.theme) || 'karoo-dusk'}
    };
  }

  function blockText(b, meta) {
    var nm = meta.names;
    if (b.op === 'start') {
      return 'when the game starts';
    }
    if (b.op === 'walk') {
      return 'hero walks ' + b.dir + ' ' + b.n;
    }
    if (b.op === 'patrol') {
      return 'repeat ' + b.n + ': ' + nm.rival + ' steps ' + b.dir + ', then back';
    }
    if (b.op === 'rival') {
      return nm.rival + (b.kind === 'chase' ? ' chases the hero' : ' bounces off walls');
    }
    if (b.op === 'spawn') {
      return 'every ' + b.every + ' s: repeat ' + b.n + ': spawn a ' + nm.rival;
    }
    if (b.op === 'touch' && b.what === 'item') {
      return 'if touching a ' + nm.item + ': score + ' + b.pts;
    }
    if (b.op === 'touch' && b.what === 'rival') {
      return 'if touching the ' + nm.rival + ': back to start';
    }
    if (b.op === 'touch' && b.what === 'hazard') {
      return 'if touching ' + nm.hazard + ': back to start';
    }
    if (b.op === 'win') {
      var lhs = b.what === 'items' ? plural(nm.item) + ' left' : (b.what === 'time' ? 'time left' : 'steps to the goal');
      return 'if ' + lhs + ' ' + (b.cmp === '=' ? '=' : b.cmp) + ' ' + b.n + ': you win';
    }
    return b.op;
  }

  function blockKind(b) {
    if (b.op === 'walk') {
      return 'move';
    }
    if (b.op === 'patrol' || b.op === 'spawn') {
      return 'loop';
    }
    if (b.op === 'touch') {
      return 'rule';
    }
    if (b.op === 'win') {
      return 'win';
    }
    if (b.op === 'rival') {
      return 'loop';
    }
    return 'event';
  }

  function compare(a, cmp, b) {
    if (cmp === '<') {
      return a < b;
    }
    if (cmp === '>') {
      return a > b;
    }
    return a === b;
  }

  /**
   * Run the cart's tests in order. Returns {ok, tests: [{id, label, ok,
   * row, why, trace}], fail (the first failing test or null)}.
   * trace: {points: [{x,y}], stop: {x,y}|null, who: 'hero'|'rival'}.
   */
  function runArcade(rows, meta) {
    var tests = [];
    var nm = meta.names;
    var tiles = meta.tiles;
    function add(id, labelText, ok, row, why, trace) {
      tests.push({id: id, label: labelText, ok: ok, row: row, why: why || '', trace: trace || null});
    }
    // 1. The intro walk reaches its spot without bumping.
    var at = {x: meta.start.x, y: meta.start.y};
    var pts = [{x: at.x, y: at.y}];
    var bad = null;
    var lastWalk = -1;
    var walkIndex = 0;
    rows.forEach(function(b, i) {
      if (b.op !== 'walk' || bad) {
        return;
      }
      walkIndex++;
      lastWalk = i;
      for (var k = 0; k < b.n; k++) {
        var nx = at.x + DIRS[b.dir][0];
        var ny = at.y + DIRS[b.dir][1];
        var ch = cellOf(tiles, nx, ny);
        if (ch === '#') {
          bad = {row: i, why: 'Walk block ' + walkIndex + ' sends the hero into a rock.', stop: {x: nx, y: ny}};
          return;
        }
        if (ch === '^' || ch === '~') {
          bad = {row: i, why: 'Walk block ' + walkIndex + ' walks the hero into the ' + nm.hazard + '.', stop: {x: nx, y: ny}};
          return;
        }
        at = {x: nx, y: ny};
        pts.push({x: nx, y: ny});
      }
    });
    var target = meta.endKind === 'item' ? 'the ' + nm.item : (meta.endKind === 'goal' ? 'the goal' : 'the marked spot');
    if (bad) {
      add('walk', 'Intro walk reaches ' + target, false, bad.row, bad.why, {points: pts, stop: bad.stop, who: 'hero'});
    } else if (at.x !== meta.end.x || at.y !== meta.end.y) {
      add('walk', 'Intro walk reaches ' + target, false, Math.max(1, lastWalk), 'The hero stopped before ' + target + '. A walk block is missing or too short.',
        {points: pts, stop: at, who: 'hero', miss: meta.end});
    } else {
      add('walk', 'Intro walk reaches ' + target, true, Math.max(1, lastWalk), '', {points: pts, stop: null, who: 'hero'});
    }
    // 2. The patrol loop walks the whole corridor and turns at the end.
    if (meta.patrol) {
      var pi = -1;
      rows.forEach(function(b, i) {
        if (b.op === 'patrol') {
          pi = i;
        }
      });
      var p = meta.patrol;
      if (pi === -1) {
        add('patrol', 'The ' + nm.rival + ' patrols its path', false, rows.length - 1, 'The ' + nm.rival + ' never moves. Its patrol block is missing.');
      } else {
        var pb = rows[pi];
        var rp = [{x: p.x, y: p.y}];
        var pr = {x: p.x, y: p.y};
        var pbad = null;
        for (var s = 0; s < pb.n; s++) {
          var px = pr.x + DIRS[p.dir][0];
          var py = pr.y + DIRS[p.dir][1];
          if (solidAt(tiles, px, py)) {
            pbad = {why: 'Repeat ' + pb.n + ' walks the ' + nm.rival + ' into the rock on step ' + (s + 1) + '. Count the free tiles.', stop: {x: px, y: py}};
            break;
          }
          pr = {x: px, y: py};
          rp.push(pr);
        }
        if (pbad) {
          add('patrol', 'The ' + nm.rival + ' patrols its path', false, pi, pbad.why, {points: rp, stop: pbad.stop, who: 'rival'});
        } else if (!solidAt(tiles, pr.x + DIRS[p.dir][0], pr.y + DIRS[p.dir][1])) {
          add('patrol', 'The ' + nm.rival + ' patrols its path', false, pi,
              'The ' + nm.rival + ' turns back ' + (p.n - pb.n) + ' tile' + (p.n - pb.n === 1 ? '' : 's') + ' before the end of its path.',
              {points: rp, stop: pr, who: 'rival', miss: {x: p.x + DIRS[p.dir][0] * p.n, y: p.y + DIRS[p.dir][1] * p.n}});
        } else {
          add('patrol', 'The ' + nm.rival + ' patrols its path', true, pi, '', {points: rp, stop: null, who: 'rival'});
        }
      }
    }
    // 3. The spawn loop makes the wave size the rhythm card says.
    var si = -1;
    rows.forEach(function(b, i) {
      if (b.op === 'spawn') {
        si = i;
      }
    });
    var spawnLabel = 'First wave: ' + meta.spawnN + ' ' + (meta.spawnN === 1 ? nm.rival : plural(nm.rival));
    if (si === -1) {
      add('spawn', spawnLabel, false, rows.length - 1, 'Nothing ever spawns. The spawn block is missing.');
    } else if (rows[si].n !== meta.spawnN) {
      add('spawn', spawnLabel, false, si, 'The first wave had ' + rows[si].n + ' ' + (rows[si].n === 1 ? nm.rival : plural(nm.rival)) +
          '. Your rhythm card says ' + meta.spawnN + '.');
    } else {
      add('spawn', spawnLabel, true, si, '');
    }
    // 4–6. The touch rules (collisions).
    function rowOf(what) {
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].op === 'touch' && rows[i].what === what) {
          return i;
        }
      }
      return -1;
    }
    var ii = rowOf('item');
    if (ii === -1 || rows[ii].pts !== meta.rules.points) {
      add('item', 'Picking up a ' + nm.item + ' scores ' + meta.rules.points, false, ii === -1 ? rows.length - 1 : ii,
          ii === -1 ? 'Picking up a ' + nm.item + ' scored nothing. A touch rule is missing.' :
              'A ' + nm.item + ' scored ' + rows[ii].pts + '. Your rules card says ' + meta.rules.points + '.');
    } else {
      add('item', 'Picking up a ' + nm.item + ' scores ' + meta.rules.points, true, ii, '');
    }
    var ri = rowOf('rival');
    var gap = si !== -1 ? si + 1 : rows.length - 1;
    if (ri === -1) {
      add('rival', 'The ' + nm.rival + ' sends the hero back', false, Math.min(rows.length - 1, Math.max(1, ii === -1 ? gap : ii + 1)),
          'The ' + nm.rival + ' touched the hero and nothing happened. A collision rule is missing.');
    } else {
      add('rival', 'The ' + nm.rival + ' sends the hero back', true, ri, '');
    }
    var hi = rowOf('hazard');
    var sends = /s$/.test(nm.hazard) ? 'send' : 'sends';
    if (hi === -1) {
      add('hazard', 'The ' + nm.hazard + ' ' + sends + ' the hero back', false, rows.length - 1, 'The hero walked straight through the ' + nm.hazard + '. A collision rule is missing.');
    } else {
      add('hazard', 'The ' + nm.hazard + ' ' + sends + ' the hero back', true, hi, '');
    }
    // 7. The win rule: not yet with some left, yes at zero.
    var wi = -1;
    rows.forEach(function(b, i) {
      if (b.op === 'win') {
        wi = i;
      }
    });
    var wlabel = meta.rules.win === 'survive' ? 'You win when the time runs out' :
        (meta.rules.win === 'reach-goal' ? 'You win on the goal' : 'You win when every ' + nm.item + ' is gone');
    if (wi === -1) {
      add('win', wlabel, false, rows.length - 1, 'Nobody can win. The win rule is missing.');
    } else {
      var wb = rows[wi];
      var some = wb.what === 'time' ? 5 : (wb.what === 'goal' ? 3 : 2);
      var early = compare(some, wb.cmp, wb.n);
      var atZero = compare(0, wb.cmp, wb.n);
      if (early) {
        var whyEarly = wb.what === 'items' ? 'You won with ' + some + ' ' + plural(nm.item) + ' still left.' :
            (wb.what === 'time' ? 'You won with ' + some + ' seconds still on the clock.' : 'You won while ' + some + ' steps from the goal.');
        add('win', wlabel, false, wi, whyEarly + ' Check the comparison.');
      } else if (!atZero) {
        add('win', wlabel, false, wi, 'You can never win: at 0 the rule still says no. Check the comparison.');
      } else {
        add('win', wlabel, true, wi, '');
      }
    }
    var fail = null;
    for (var t = 0; t < tests.length; t++) {
      if (!tests[t].ok) {
        fail = tests[t];
        break;
      }
    }
    return {ok: !fail, tests: tests, fail: fail};
  }

  // Bugs for the Arcade Crew.
  var ARCADE_BUG_LABEL = {
    swap: 'two walk steps swapped', missing: 'a walk block missing', offbyone: 'a loop count off by one',
    compare: 'a wrong comparison', collision: 'a missing collision'
  };

  function applyArcadeBug(prog, kind, rand) {
    var rows = prog.rows;
    var walks = [];
    rows.forEach(function(b, i) {
      if (b.op === 'walk') {
        walks.push(i);
      }
    });
    if (kind === 'swap') {
      var opts = [];
      for (var k = 0; k < walks.length - 1; k++) {
        var a = walks[k];
        var b = walks[k + 1];
        if (rows[a].dir === rows[b].dir) {
          continue;
        }
        var test = clone(rows);
        var tmp = test[a];
        test[a] = test[b];
        test[b] = tmp;
        if (!runArcade(test, prog.meta).tests[0].ok) {
          opts.push(k);
        }
      }
      if (!opts.length) {
        return null;
      }
      var k2 = opts[Math.floor(rand() * opts.length)];
      var x = walks[k2];
      var y = walks[k2 + 1];
      var t2 = rows[x];
      rows[x] = rows[y];
      rows[y] = t2;
      return {kind: 'swap', row: x, rows: [x, y]};
    }
    if (kind === 'missing') {
      if (walks.length < 2) {
        return null;
      }
      var cand = walks.slice(1);
      var at = cand[Math.floor(rand() * cand.length)];
      var gone = rows.splice(at, 1)[0];
      return {kind: 'missing', row: at, block: gone};
    }
    if (kind === 'offbyone') {
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].op === 'patrol') {
          rows[i].n += 1;
          return {kind: 'offbyone', row: i, was: rows[i].n - 1};
        }
      }
      for (var j = 0; j < rows.length; j++) {
        if (rows[j].op === 'spawn') {
          rows[j].n += 1;
          return {kind: 'offbyone', row: j, was: rows[j].n - 1};
        }
      }
      return null;
    }
    if (kind === 'compare') {
      for (var w = 0; w < rows.length; w++) {
        if (rows[w].op === 'win') {
          rows[w].cmp = '>';
          return {kind: 'compare', row: w, was: '='};
        }
      }
      return null;
    }
    if (kind === 'collision') {
      for (var c = 0; c < rows.length; c++) {
        if (rows[c].op === 'touch' && rows[c].what === 'rival') {
          var lost = rows.splice(c, 1)[0];
          return {kind: 'collision', row: c, block: lost};
        }
      }
      return null;
    }
    return null;
  }

  /** Which bugs, by grade (§4.11 W8). phase: 'explore' (one bug) or 'fixit'. */
  function arcadePlan(grade, phase, rand) {
    var g = clampGrade(grade);
    if (phase === 'explore') {
      return [['swap', 'missing']];
    }
    if (g === 4) {
      return [['missing', 'swap']];
    }
    if (g === 5) {
      return [['missing', 'swap'], ['offbyone']];
    }
    return [['offbyone'], rand() < 0.5 ? ['compare', 'collision'] : ['collision', 'compare']];
  }

  /** A bugged copy of the cart's program. {rows, meta, original, bugs: [{kind, row, label}]}. */
  function seedArcade(cart, grade, seed, phase) {
    var rand = rng(seed);
    var base = arcadeProgram(cart);
    var prog = {rows: clone(base.rows), meta: base.meta};
    var bugs = [];
    arcadePlan(grade, phase, rand).forEach(function(choices) {
      for (var i = 0; i < choices.length; i++) {
        var got = applyArcadeBug(prog, choices[i], rand);
        if (got) {
          got.label = ARCADE_BUG_LABEL[got.kind];
          bugs.push(got);
          return;
        }
      }
    });
    // Rows shift when a block is removed: re-find each bug's row by running.
    return {rows: prog.rows, meta: prog.meta, original: base.rows, bugs: bugs};
  }

  // Edits a child makes on a block program (never wrong in themselves).
  function editRows(rows, edit) {
    var out = clone(rows);
    var i = edit.row;
    var b = out[i];
    if (edit.op === 'dir' && b && b.op === 'walk' && DIRS[edit.dir]) {
      b.dir = edit.dir;
    } else if (edit.op === 'n' && b && (b.op === 'walk' || b.op === 'patrol' || b.op === 'spawn')) {
      b.n = Math.max(1, Math.min(b.op === 'walk' ? 11 : 9, Number(edit.n) || 1));
    } else if (edit.op === 'cmp' && b && b.op === 'win' && ['=', '<', '>'].indexOf(edit.cmp) !== -1) {
      b.cmp = edit.cmp;
    } else if (edit.op === 'up' && i > 1 && b) {
      out[i] = out[i - 1];
      out[i - 1] = b;
    } else if (edit.op === 'down' && i > 0 && i < out.length - 1 && b) {
      out[i] = out[i + 1];
      out[i + 1] = b;
    } else if (edit.op === 'delete' && i > 0 && b) {
      out.splice(i, 1);
    } else if (edit.op === 'insert' && edit.block) {
      out.splice(Math.max(1, Math.min(out.length, i)), 0, clone(edit.block));
    }
    return out;
  }

  function arcadeHint(rows, meta, bugs) {
    var res = runArcade(rows, meta);
    if (res.ok) {
      return null;
    }
    return {row: res.fail.row, text: res.fail.why};
  }

  // ---------------------------------------------------------------------
  // The Studio Crew cart: the child's own console code.

  var CHECK_FRAMES = 600;

  function machineMax(cart) {
    var m = cart && cart.machine;
    return TB() && TB().maxFor ? TB().maxFor(m) : 24;
  }

  function runs(src, cart, seed, frames) {
    return TB().runConsole(src, {frames: frames || CHECK_FRAMES, seed: seed || 7, consts: {MAX: machineMax(cart)}});
  }

  /** The child's own working code, or the W7 game written from their choices. */
  function studioSource(cart) {
    var c = cart || {};
    var own = c.code && typeof c.code.src === 'string' ? c.code.src : '';
    if (own && /function\s+TIC\s*\(/.test(own)) {
      var test = runs(own, c, 7, 90);
      if (test.ok) {
        return {src: own, own: true};
      }
    }
    var tide = tideOf(c);
    return {src: TB().gameSource(tide, {title: c.title || 'My game'}), own: false};
  }

  var STUDIO_BUGS = {
    minus: {label: 'x -= 1 where it should be +=', re: /(hero\.x\s*)\+=(\s*\d+\s*;)/, to: '$1-=$2'},
    typo: {label: 'a misspelled variable', re: /(\n[ \t]+)score(\s*\+=)/, to: '$1scroe$2'},
    offbyone: {label: 'an off-by-one for loop', re: /(for\s*\(\s*let\s+i\s*=\s*0\s*;\s*i\s*)<(\s*(?:crabs|stars)\.length\s*;)/, to: '$1<=$2'},
    compare: {label: 'a wrong comparison', re: /(crabs\.length\s*)<(\s*MAX)/, to: '$1>$2'},
    compare2: {label: 'a wrong comparison', re: /(crabs\[i\]\.x\s*)<(\s*-\s*16)/, to: '$1>$2'}
  };

  function lineOf(src, index) {
    return String(src).slice(0, index).split('\n').length - 1;
  }

  function sprList(frame, id) {
    return frame.draws.filter(function(d) { return d.k === 'spr' && d.id === id; }).map(function(d) {
      return Math.round(d.x) + ',' + Math.round(d.y);
    }).sort().join(' ');
  }

  var PAD_NAME = ['up', 'down', 'left', 'right'];

  /**
   * The edit against the child's own working code (ref), frame by frame.
   * {ok, why, line, frame, crash}.
   */
  function checkStudio(src, ref, cart, seed) {
    var a = runs(src, cart, seed);
    if (!a.ok && (a.compile || !a.frames.length)) {
      return {ok: false, why: a.error, line: a.line, frame: 0, crash: true};
    }
    var b = runs(ref, cart, seed);
    var n = Math.min(a.frames.length, b.frames.length);
    for (var f = 0; f < n; f++) {
      var fa = a.frames[f];
      var fb = b.frames[f];
      var ha = sprList(fa, 0);
      var hb = sprList(fb, 0);
      if (ha !== hb) {
        var pad = fb.pad;
        return {ok: false, frame: f, line: -1,
          why: 'Frame ' + (f + 1) + ': ' + (pad >= 0 ? PAD_NAME[pad] + ' was held, but the hero went the wrong way.' : 'the hero is in the wrong place.')};
      }
      var ca = fa.draws.filter(function(d) { return d.k === 'spr' && d.id === 1; }).length;
      var cb = fb.draws.filter(function(d) { return d.k === 'spr' && d.id === 1; }).length;
      if (ca !== cb) {
        return {ok: false, frame: f, line: -1, why: 'Frame ' + (f + 1) + ': ' + ca + ' crabs on screen. Your working game has ' + cb + '.'};
      }
      if (sprList(fa, 1) !== sprList(fb, 1) || sprList(fa, 2) !== sprList(fb, 2)) {
        return {ok: false, frame: f, line: -1, why: 'Frame ' + (f + 1) + ': things on screen are in the wrong places.'};
      }
      var sa = fa.state && fa.state.score;
      var sb = fb.state && fb.state.score;
      if (sa !== sb) {
        return {ok: false, frame: f, line: -1, why: 'Frame ' + (f + 1) + ': the score is ' + sa + '. It should be ' + sb + '.'};
      }
    }
    if (!a.ok) {
      return {ok: false, why: a.error, line: a.line, frame: a.at || a.frames.length, crash: true};
    }
    return {ok: true, why: '', line: -1, frame: n};
  }

  function studioPlan(grade, phase) {
    var g = clampGrade(grade);
    if (phase === 'explore') {
      return [['minus', 'compare2']];
    }
    if (g === 7) {
      return [['typo', 'minus']];
    }
    if (g === 8) {
      return [['offbyone'], ['compare', 'compare2']];
    }
    return [['offbyone'], ['typo', 'compare']];
  }

  /** Bugs seeded into the child's own code. {src, ref, own, bugs: [{kind, line, label, before, after}], seed}. */
  function seedStudio(cart, grade, seed, phase) {
    var base = studioSource(cart);
    var src = base.src;
    var bugs = [];
    var checkSeed = 7 + (Number(seed) % 5) * 2;
    studioPlan(grade, phase).forEach(function(choices) {
      for (var i = 0; i < choices.length; i++) {
        var spec = STUDIO_BUGS[choices[i]];
        var m = spec.re.exec(src);
        if (!m) {
          continue;
        }
        var bugged = src.replace(spec.re, spec.to);
        // Each bug must show on its own (not hidden behind an earlier bug's
        // crash), so every bug the child is told about has to be fixed.
        var alone = base.src.replace(spec.re, spec.to);
        if (alone === base.src || checkStudio(alone, base.src, cart, checkSeed).ok || checkStudio(bugged, base.src, cart, checkSeed).ok) {
          continue;
        }
        var line = lineOf(src, m.index + (m[1] && m[1].charAt(0) === '\n' ? 1 : 0));
        var lines = bugged.split('\n');
        bugs.push({kind: choices[i], label: spec.label, line: line, before: src.split('\n')[line], after: lines[line]});
        src = bugged;
        return;
      }
    });
    return {src: src, ref: base.src, own: base.own, bugs: bugs, seed: checkSeed};
  }

  // ---------------------------------------------------------------------
  // The Signal Tower: eight lamps, one per week, at the child's grade.

  var LAMP_WEEKS = [
    {week: 1, world: 'The Workshop', colour: '#FF5A1F'},
    {week: 2, world: 'Firefly Veld', colour: '#8B6CF6'},
    {week: 3, world: 'Market Lane', colour: '#14B8A6'},
    {week: 4, world: 'Evening Rush', colour: '#FF6FA3'},
    {week: 5, world: 'Karoo Trails', colour: '#C9772B'},
    {week: 6, world: 'Fynbos Garden', colour: '#1FA463'},
    {week: 7, world: 'Tidepool Coast', colour: '#3FA9F5'},
    {week: 8, world: 'Fix-it Depot', colour: '#FFC233'}
  ];

  var BENCH = {
    4: [
      {q: 'No picture, but the fan hums.', a: 'Screen', opts: ['Screen', 'Keyboard', 'Speaker', 'Battery']},
      {q: 'Letters don\'t appear when you type.', a: 'Keyboard', opts: ['Keyboard', 'Screen', 'Speaker', 'Battery']},
      {q: 'The pointer won\'t move.', a: 'Trackpad', opts: ['Trackpad', 'Speaker', 'Screen', 'Battery']},
      {q: 'The game makes no sound at all.', a: 'Speaker', opts: ['Speaker', 'Keyboard', 'Trackpad', 'Battery']},
      {q: 'It switches off when unplugged.', a: 'Battery', opts: ['Battery', 'Screen', 'Keyboard', 'Speaker']}
    ],
    5: [
      {q: 'Unsaved work vanished after a restart.', a: 'Memory', opts: ['Memory', 'Storage', 'Screen', 'Speaker']},
      {q: '"Disk full": the drawing won\'t save.', a: 'Storage', opts: ['Storage', 'Memory', 'Keyboard', 'Battery']},
      {q: 'Twenty tabs open and it crawls.', a: 'Memory', opts: ['Memory', 'Storage', 'Speaker', 'Trackpad']},
      {q: 'Last week\'s game file is still there.', a: 'Storage', opts: ['Storage', 'Memory', 'Screen', 'Battery']}
    ],
    6: [
      {q: 'The app froze, but the pointer still moves.', a: 'Software', opts: ['Software', 'Hardware']},
      {q: 'The E key is cracked in half.', a: 'Hardware', opts: ['Hardware', 'Software']},
      {q: 'A game update made it crash at start.', a: 'Software', opts: ['Software', 'Hardware']},
      {q: 'The screen has a dark line after a drop.', a: 'Hardware', opts: ['Hardware', 'Software']}
    ],
    7: [
      {q: 'Forty browser tabs, and every click waits.', a: 'RAM', opts: ['RAM', 'CPU', 'Storage', 'Speaker']},
      {q: 'Exporting a video takes the CPU to 100%.', a: 'CPU', opts: ['CPU', 'RAM', 'Storage', 'Screen']},
      {q: 'The game install says there is no space.', a: 'Storage', opts: ['Storage', 'RAM', 'CPU', 'Screen']}
    ],
    9: [
      {q: 'The class hub opens, but websites don\'t.', a: 'The internet link (WAN)', opts: ['The internet link (WAN)', 'The Wi-Fi card', 'The screen']},
      {q: 'Nothing opens: not the hub, not websites.', a: 'The Wi-Fi card', opts: ['The Wi-Fi card', 'The internet link (WAN)', 'The keyboard']},
      {q: 'Saves to the hub fail; the hub laptop is asleep.', a: 'The server', opts: ['The server', 'The client', 'The keyboard']}
    ]
  };

  function benchLamp(g, rand) {
    if (g === 8) {
      var mb = pick(rand, [3, 4, 5, 6]);
      var count = pick(rand, [150, 200, 250, 300]);
      var stick = pick(rand, [1, 2]);
      var total = mb * count;
      var fits = total <= stick * 1024;
      return {kind: 'choice', task: count + ' photos of ' + mb + ' MB each. Do they fit on a ' + stick + ' GB stick?',
        opts: ['Yes, they fit', 'No, too big'], answer: fits ? 'Yes, they fit' : 'No, too big',
        hint: count + ' × ' + mb + ' = ' + total + ' MB, and 1 GB = 1 024 MB.'};
    }
    var pool = BENCH[g] || BENCH[4];
    var item = pick(rand, pool);
    return {kind: 'choice', task: item.q + ' Which part?', opts: shuffle(rand, item.opts), answer: item.a,
      hint: g === 6 ? 'Can you touch the broken thing? Then it is hardware.' : (g === 5 ? 'Memory forgets when power goes. Storage keeps.' : 'Which part does that job?')};
  }

  var SHORTCUTS = [
    {job: 'Undo the last change', a: 'Ctrl + Z', opts: ['Ctrl + Z', 'Ctrl + U', 'Ctrl + D']},
    {job: 'Select everything', a: 'Ctrl + A', opts: ['Ctrl + A', 'Ctrl + E', 'Ctrl + S']},
    {job: 'Find a word', a: 'Ctrl + F', opts: ['Ctrl + F', 'Ctrl + W', 'Ctrl + G']},
    {job: 'Save the file', a: 'Ctrl + S', opts: ['Ctrl + S', 'Ctrl + V', 'Ctrl + P']}
  ];

  function blueprintLamp(g, rand, cart) {
    if (studio(g)) {
      if (g === 7) {
        var sc = pick(rand, SHORTCUTS);
        return {kind: 'choice', task: sc.job + ': which shortcut?', opts: shuffle(rand, sc.opts), answer: sc.a, hint: 'Think of the word: Z is the undo zigzag, S saves.'};
      }
      var slug = (KB() && KB().slug ? KB().slug((cart && cart.title) || 'my game') : 'my-game') || 'my-game';
      if (g === 8) {
        var good = '/Studio/' + slug + '/sprites/hero.png';
        return {kind: 'choice', task: 'Where does the hero picture (sprite) belong?', opts: shuffle(rand, [good, '/Studio/hero.png', '/Desktop/' + slug + '/hero.png']),
          answer: good, hint: 'Project folder, then the sprites folder.'};
      }
      var right = slug + '-v1.js';
      return {kind: 'choice', task: 'Rule: lowercase, dashes, version last. Which name?', opts: shuffle(rand, [right, slug.replace(/-/g, '_').toUpperCase() + '_V1.js', 'v1 ' + slug + '.js']),
        answer: right, hint: 'No capitals, no spaces, v1 at the end.'};
    }
    var size = g === 4 ? 4 : (g === 5 ? 5 : 6);
    var cells = [];
    var half = Math.ceil(size / 2);
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < half; x++) {
        cells[y * size + x] = rand() < 0.42 ? 1 : 0;
      }
      for (var x2 = half; x2 < size; x2++) {
        cells[y * size + x2] = cells[y * size + (size - 1 - x2)];
      }
    }
    var on = cells.filter(Boolean).length;
    if (on < size) {
      for (var k = 0; k < size; k++) {
        cells[k * size + k] = 1;
        cells[k * size + (size - 1 - k)] = 1;
      }
    }
    return {kind: 'pixels', task: 'Copy the blueprint: tap the squares to match.', size: size, target: cells, hint: 'It is a mirror: the right half copies the left.'};
  }

  var STALL = {
    4: ['flask', 'salad', 'glass', 'falls', 'shall', 'dash'],
    5: ['R12.50', 'R8.25', 'R30.00', 'R4.75'],
    6: ['Grab the gem!', 'Two more, please.', 'Run, then jump.', 'Is it open?']
  };

  var GOLF = {
    7: [{from: 'let speed = 2;', to: 'let speed = 3;'}, {from: 'let lives = 5;', to: 'let lives = 3;'}],
    8: [{from: 'spr(HERO, x, y);', to: 'spr(HERO, x, y, f);'}, {from: 'cls(SEA);', to: 'cls(SAND);'}],
    9: [{from: 'if (t % 30 === 0) {', to: 'if (t % SPAWN_EVERY === 0) {'}, {from: 'score += 10;', to: 'score += 10 * twist(streak);'}]
  };

  function keyboardLamp(g, rand) {
    if (studio(g)) {
      var h = pick(rand, GOLF[g]);
      return {kind: 'edit', task: 'Edit the line so it matches the target.', from: h.from, target: h.to, hint: 'Change only what differs. Home and End jump.'};
    }
    var w = pick(rand, STALL[g] || STALL[4]);
    return {kind: 'type', task: 'A customer asks for this. Type it exactly.', target: w, hint: g === 5 ? 'Capital R, then the dot.' : 'Type it letter by letter.'};
  }

  function typingLamp(g, rand, cart) {
    var title = String((cart && cart.title) || 'My game').replace(/[^A-Za-z0-9 !'.,-]/g, '').slice(0, 24) || 'My game';
    if (g === 7) {
      return {kind: 'type', task: 'Type the line exactly: symbols count.', target: 'spr(HERO, hero.x, hero.y);', floor: 100, hint: 'Brackets, commas, then the semicolon.'};
    }
    if (g >= 8) {
      var vals = [pick(rand, [12, 15, 20]), pick(rand, [8, 9, 11]), pick(rand, [5, 7, 30])];
      var gr9 = g === 9;
      return {kind: 'ledger', task: gr9 ? 'Type a formula for the average of B2 to B4.' : 'Type a formula for the total of B2 to B4.', values: vals,
        answers: gr9 ? ['=AVERAGE(B2:B4)', '=(B2+B3+B4)/3'] : ['=SUM(B2:B4)', '=B2+B3+B4'],
        hint: gr9 ? 'AVERAGE, then the range in brackets.' : 'SUM, then the range in brackets.'};
    }
    var floor = g === 4 ? 85 : (g === 5 ? 87 : 89);
    return {kind: 'type', task: 'Typing burst: type your game\'s title.', target: title, floor: floor, hint: 'Accuracy beats speed. Look at each letter.'};
  }

  /** A small grid level with S and G (and an item / hazard by grade), solver-checked. */
  function miniLevel(g, rand, cfg) {
    var w = cfg.w;
    var h = cfg.h;
    for (var attempt = 0; attempt < 200; attempt++) {
      var rows = [];
      for (var y = 0; y < h; y++) {
        var line = '';
        for (var x = 0; x < w; x++) {
          line += rand() < cfg.walls ? '#' : '.';
        }
        rows.push(line);
      }
      var cells = rows.join('').split('');
      var free = [];
      cells.forEach(function(ch, i) {
        if (ch === '.') {
          free.push(i);
        }
      });
      if (free.length < 6) {
        continue;
      }
      free = shuffle(rand, free);
      var sIdx = free.filter(function(i) { return i % w <= 1; })[0];
      var gIdx = free.filter(function(i) { return i % w >= w - 2; })[0];
      if (sIdx === undefined || gIdx === undefined) {
        continue;
      }
      cells[sIdx] = 'S';
      cells[gIdx] = 'G';
      var rest = free.filter(function(i) { return i !== sIdx && i !== gIdx; });
      for (var it = 0; it < (cfg.items || 0); it++) {
        cells[rest.shift()] = '*';
      }
      for (var hz = 0; hz < (cfg.hazards || 0); hz++) {
        cells[rest.shift()] = '^';
      }
      var out = [];
      for (var r = 0; r < h; r++) {
        out.push(cells.slice(r * w, r * w + w).join(''));
      }
      var level = S().fromRows(out, {moves: 'abs', requireAll: true, id: cfg.id || 'lamp'});
      var res = S().check(level);
      if (!res.ok || res.steps < cfg.minSteps || res.steps > cfg.maxSteps || runsOf(res.route).length < (cfg.minRuns || 2)) {
        continue;
      }
      return {rows: out, level: level, route: res.route, path: res.path, par: res.steps, turns: res.turns};
    }
    return null;
  }

  var TRAIL_LAMP = {
    4: {w: 6, h: 4, walls: 0.22, items: 0, hazards: 0, minSteps: 5, maxSteps: 9, slack: 4, introduces: 'route'},
    5: {w: 7, h: 5, walls: 0.22, items: 1, hazards: 0, minSteps: 7, maxSteps: 12, slack: 3, introduces: 'route'},
    6: {w: 8, h: 5, walls: 0.2, items: 1, hazards: 1, minSteps: 8, maxSteps: 14, slack: 2, introduces: 'route'}
  };

  var PARSONS = {
    7: ['let hero = {x: 20, y: 60};', 'function TIC() {', '  if (btn(3)) hero.x += 1;', '}'],
    8: ['let crabs = [];', 'function TIC() {', '  for (let i = 0; i < crabs.length; i++) {', '    spr(CRAB, crabs[i].x, crabs[i].y);', '  }', '}'],
    9: ['let stars = [];', 'function TIC() {', '  for (let i = stars.length - 1; i >= 0; i--) {', '    if (hit(hero, stars[i])) stars.splice(i, 1);', '  }', '}']
  };

  function trailLamp(g, rand, seed) {
    if (studio(g)) {
      var lines = PARSONS[g];
      var order = shuffle(rand, lines.map(function(_, i) { return i; }));
      if (order.join() === lines.map(function(_, i) { return i; }).join()) {
        order.reverse();
      }
      return {kind: 'parsons', task: 'Tap the lines in the order the program needs.', lines: lines, order: order, hint: 'Variables first, then the game loop opens and closes.'};
    }
    var cfg = TRAIL_LAMP[g];
    var lv = miniLevel(g, rand, Object.assign({id: 'tower-trail-g' + g + '-' + seed, minRuns: 3}, cfg));
    return {kind: 'trail', task: 'Program the route: reach the goal' + (cfg.items ? ', grab the item first.' : '.'), rows: lv.rows,
      par: lv.par, cap: lv.par + cfg.slack, route: lv.route, introduces: cfg.introduces, hint: 'Plan it with your finger first: count the squares.'};
  }

  function walkAbs(rows, moves) {
    var h = rows.length;
    var w = rows[0].length;
    var start = null;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        if (rows[y].charAt(x) === 'S') {
          start = {x: x, y: y};
        }
      }
    }
    var at = {x: start.x, y: start.y};
    var pts = [{x: at.x, y: at.y}];
    var got = {};
    for (var i = 0; i < moves.length; i++) {
      var d = DIRS[moves[i]];
      var nx = at.x + d[0];
      var ny = at.y + d[1];
      var ch = nx < 0 || ny < 0 || nx >= w || ny >= h ? '#' : rows[ny].charAt(nx);
      if (ch === '#' || ch === '^') {
        return {ok: false, at: at, step: i, bump: {x: nx, y: ny}, points: pts, why: ch === '^' ? 'hazard' : 'bump'};
      }
      at = {x: nx, y: ny};
      pts.push(at);
      if (ch === '*') {
        got[nx + ',' + ny] = 1;
      }
    }
    var need = rows.join('').split('*').length - 1;
    var onGoal = rows[at.y].charAt(at.x) === 'G';
    return {ok: onGoal && Object.keys(got).length === need, at: at, points: pts, why: onGoal ? (Object.keys(got).length < need ? 'items' : '') : 'short'};
  }

  function expand(runsList) {
    var out = [];
    runsList.forEach(function(r) {
      for (var i = 0; i < r.n; i++) {
        out.push(r.dir);
      }
    });
    return out;
  }

  function planLamp(g, rand, seed) {
    if (g === 7) {
      var a = pick(rand, [2, 3, 4, 5]);
      var b = pick(rand, [3, 6, 7]);
      return {kind: 'choice', task: 'INBOX ' + a + ', ' + b + ' · program: INBOX, ADD, OUTBOX. What comes out?',
        opts: shuffle(rand, [String(a + b), String(a * b), String(Math.abs(b - a))]), answer: String(a + b), hint: 'ADD puts the two numbers together.'};
    }
    if (g >= 8) {
      var types = ['bulb', 'shrub', 'bulb', 'tree', 'bulb', 'shrub'];
      var recs = shuffle(rand, types).map(function(t, i) {
        return {name: ['Aloe', 'Protea', 'Erica', 'Iris', 'Lily', 'Restio'][i], type: t, height: 10 + Math.floor(rand() * 60)};
      });
      var orQ = g === 9;
      var count = recs.filter(function(r) {
        return orQ ? (r.type === 'bulb' || r.height > 50) : (r.type === 'bulb' && r.height > 30);
      }).length;
      return {kind: 'query', task: orQ ? 'How many records match: type = bulb OR height > 50?' : 'How many records match: type = bulb AND height > 30?',
        records: recs, answer: String(count), hint: orQ ? 'OR: either part is enough.' : 'AND: both parts must be true.'};
    }
    var cfg = {w: 7, h: 4, walls: 0.15, items: 0, hazards: 0, minSteps: 5, maxSteps: 9, minRuns: 2, id: 'tower-plan-g' + g + '-' + seed};
    var lv = miniLevel(g, rand, cfg);
    // A longer plan that also works: the same route with a there-and-back detour.
    var best = lv.route.slice();
    var detour = null;
    for (var i = 0; i < best.length && !detour; i++) {
      var p = lv.path[i];
      DIR_IDS.forEach(function(d) {
        if (detour) {
          return;
        }
        var back = DIR_IDS[(DIR_IDS.indexOf(d) + 2) % 4];
        var nx = p.x + DIRS[d][0];
        var ny = p.y + DIRS[d][1];
        if (nx >= 0 && ny >= 0 && nx < cfg.w && ny < cfg.h && lv.rows[ny].charAt(nx) !== '#' && lv.rows[ny].charAt(nx) !== '^') {
          detour = best.slice(0, i).concat([d, back], best.slice(i));
        }
      });
    }
    var plans = [{id: 'short', moves: best}, {id: 'long', moves: detour}];
    if (g >= 5) {
      // A plan that is shorter still but does not work.
      var broken = best.slice(0, Math.max(2, best.length - 2));
      plans.push({id: 'broken', moves: broken});
    }
    return {kind: 'plans', task: g >= 5 ? 'Tap the shortest plan that still reaches the goal.' : 'Both plans work. Tap the shorter one.',
      rows: lv.rows, plans: shuffle(rand, plans), answer: 'short', compact: g === 6, introduces: 'shorter-plan',
      hint: g >= 5 ? 'Shortest is no good if it stops early.' : 'Count the arrows.'};
  }

  function loopLamp(g, rand) {
    if (studio(g)) {
      var want = pick(rand, [4, 5, 6, 7]);
      var right = 'for (let i = 0; i < ' + want + '; i++) {';
      return {kind: 'choice', task: 'Draw exactly ' + want + ' crabs. Which loop?', code: 'spr(CRAB, i * 20, 60);',
        opts: shuffle(rand, [right, 'for (let i = 0; i <= ' + want + '; i++) {', 'for (let i = 1; i < ' + want + '; i++) {']), answer: right,
        hint: 'Start at 0 and stop before ' + want + ': that is ' + want + ' turns.'};
    }
    if (g === 6) {
      var inner = pick(rand, [2, 3]);
      var outer = pick(rand, [2, 3]);
      var strip = [];
      for (var o = 0; o < outer; o++) {
        for (var k = 0; k < inner; k++) {
          strip.push('right');
        }
        strip.push('down');
      }
      return {kind: 'fold', task: 'Fold it: repeat ? times [ repeat ' + inner + ' → , ↓ ].', strip: strip, opts: [outer - 1, outer, outer + 1].filter(function(x) { return x > 0; }),
        answer: outer, nested: inner, hint: 'Find where the pattern starts again, then count.'};
    }
    var chunk = shuffle(rand, [['right', 'down'], ['right', 'up'], ['down', 'right'], ['right', 'right', 'down']])[0];
    var times = pick(rand, g === 4 ? [3, 4] : [3, 4, 5]);
    var strip2 = [];
    for (var t = 0; t < times; t++) {
      strip2 = strip2.concat(chunk);
    }
    return {kind: 'fold', task: 'Fold it: repeat ? times [ ' + chunk.map(function(d) { return ARROW[d]; }).join(' ') + ' ].', strip: strip2,
      opts: [times - 1, times, times + 1], answer: times, chunk: chunk, hint: 'Find where the pattern starts again, then count.'};
  }

  function bugLamp(g, rand, seed) {
    if (studio(g)) {
      var lines = ['function TIC() {', '  if (btn(2)) hero.x -= 1;', '  if (btn(3)) hero.x -= 1;', '  spr(HERO, hero.x, hero.y);', '}'];
      return {kind: 'bugline', task: 'Right is held but the hero goes left. Tap the buggy line.', lines: lines, answer: 2, hint: 'btn(3) is right. Right means x gets bigger.'};
    }
    var cfg = {w: 7, h: 4, walls: 0.2, items: 0, hazards: 0, minSteps: 5, maxSteps: 9, minRuns: 3, id: 'tower-bug-g' + g + '-' + seed};
    for (var attempt = 0; attempt < 40; attempt++) {
      var lv = miniLevel(g, rand, cfg);
      var rs = runsOf(lv.route);
      var order = shuffle(rand, rs.map(function(_, i) { return i; }));
      for (var oi = 0; oi < order.length; oi++) {
        var i = order[oi];
        var dirs = shuffle(rand, DIR_IDS.filter(function(d) { return d !== rs[i].dir; }));
        for (var di = 0; di < dirs.length; di++) {
          var test = clone(rs);
          test[i].dir = dirs[di];
          var res = walkAbs(lv.rows, expand(test));
          var stepsBefore = expand(rs.slice(0, i)).length;
          if (!res.ok && res.bump && res.step >= stepsBefore && res.step < stepsBefore + test[i].n) {
            return {kind: 'bugsteps', task: 'The signal stops purple. Tap the step with the bug.', rows: lv.rows, steps: test, answer: i, fixed: rs,
              introduces: 'debug', hint: 'Follow the trace: the step where it stops is the bug.'};
          }
        }
      }
    }
    return null;
  }

  /**
   * Eight lamps at the child's grade. Gr 8–9: lamp 8 is Safe Launch (its
   * own scene), so tower() returns 7 lamps plus {kind: 'safe'}.
   */
  function tower(grade, seed, cart) {
    var g = clampGrade(grade);
    var rand = rng(seed);
    var lamps = [benchLamp(g, rand), blueprintLamp(g, rand, cart), keyboardLamp(g, rand), typingLamp(g, rand, cart), trailLamp(g, rand, seed),
      planLamp(g, rand, seed), loopLamp(g, rand), g >= 8 ? {kind: 'safe', task: 'Safe Launch: the CAT Desk inbox and launch checklist.'} : bugLamp(g, rand, seed)];
    return lamps.map(function(l, i) {
      return Object.assign({index: i, id: 'lamp' + (i + 1)}, LAMP_WEEKS[i], l);
    });
  }

  function norm(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  function accuracy(typed, target) {
    var a = String(typed || '');
    var b = String(target || '');
    if (!b.length) {
      return 100;
    }
    var prev = [];
    for (var j = 0; j <= b.length; j++) {
      prev.push(j);
    }
    for (var i = 1; i <= a.length; i++) {
      var cur = [i];
      for (var k = 1; k <= b.length; k++) {
        cur.push(Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1)));
      }
      prev = cur;
    }
    return Math.max(0, Math.round((1 - prev[b.length] / b.length) * 100));
  }

  /** Check one lamp. answer depends on kind. {ok, why}. */
  function lampCheck(lamp, answer) {
    var k = lamp.kind;
    if (k === 'choice' || k === 'query') {
      return String(answer) === String(lamp.answer) ? {ok: true} : {ok: false, why: 'Not that one. ' + lamp.hint};
    }
    if (k === 'pixels') {
      var cells = answer || [];
      var wrong = 0;
      for (var i = 0; i < lamp.target.length; i++) {
        if (!!cells[i] !== !!lamp.target[i]) {
          wrong++;
        }
      }
      return wrong ? {ok: false, why: wrong + ' square' + (wrong === 1 ? '' : 's') + ' still differ.'} : {ok: true};
    }
    if (k === 'type') {
      var acc = accuracy(norm(answer), lamp.target);
      var floor = lamp.floor || 100;
      if (acc >= floor && (floor < 100 || norm(answer) === lamp.target)) {
        return {ok: true, accuracy: acc};
      }
      return {ok: false, accuracy: acc, why: (floor < 100 ? acc + '% accurate. Aim for ' + floor + '%.' : 'Not quite: check each character.')};
    }
    if (k === 'edit') {
      return norm(answer) === norm(lamp.target) ? {ok: true} : {ok: false, why: 'Compare it with the target, character by character.'};
    }
    if (k === 'ledger') {
      var f = String(answer || '').replace(/\s+/g, '').toUpperCase();
      return lamp.answers.some(function(a) { return a.replace(/\s+/g, '') === f; }) ? {ok: true} :
          {ok: false, why: (f.charAt(0) !== '=' ? 'Formulas start with =. ' : '') + lamp.hint};
    }
    if (k === 'trail') {
      var moves = answer || [];
      if (moves.length > lamp.cap) {
        return {ok: false, why: 'Over the cap of ' + lamp.cap + ' arrows.'};
      }
      var res = walkAbs(lamp.rows, moves);
      return res.ok ? {ok: true, steps: moves.length} : {ok: false, res: res,
        why: res.why === 'bump' ? 'Arrow ' + (res.step + 1) + ' walks into a rock.' : (res.why === 'hazard' ? 'Arrow ' + (res.step + 1) + ' walks into the thorns.' :
            (res.why === 'items' ? 'Grab the item on the way.' : 'It stops before the goal.'))};
    }
    if (k === 'parsons') {
      var want = lamp.lines.map(function(_, i) { return i; }).join();
      return (answer || []).join() === want ? {ok: true} : {ok: false, why: 'That order would not run. ' + lamp.hint};
    }
    if (k === 'plans') {
      return answer === lamp.answer ? {ok: true} : {ok: false, why: answer === 'broken' ? 'That plan stops before the goal.' : 'That one works, but it is longer.'};
    }
    if (k === 'fold') {
      return Number(answer) === lamp.answer ? {ok: true} : {ok: false, why: Number(answer) < lamp.answer ? 'That stops short.' : 'That runs past the end.'};
    }
    if (k === 'bugline' || k === 'bugsteps') {
      return Number(answer) === lamp.answer ? {ok: true} : {ok: false, why: lamp.hint};
    }
    return {ok: false, why: ''};
  }

  function lampScore(lamp, firstTry, sec) {
    return (firstTry ? 120 : 60) + Math.max(0, 60 - Math.round(sec || 0) * 2);
  }

  // ---------------------------------------------------------------------
  // CAT Desk · Safe Launch (Gr 8–9).

  var CLUES = [
    {id: 'sender', label: 'Odd sender'},
    {id: 'link', label: 'Fake link'},
    {id: 'urgency', label: 'Rushes you'},
    {id: 'asks', label: 'Asks for private info'},
    {id: 'spelling', label: 'Spelling slips'}
  ];

  var INBOX = [
    {id: 'locked', from: 'Studio Support', addr: 'support@studio-acc0unt.help', subject: 'Your Studio account is LOCKED',
      body: 'Click within 1 hour or your game is deleted: studio-acc0unt.help/unlock', kind: 'phish', clues: ['sender', 'urgency', 'link']},
    {id: 'prize', from: 'Thinka Prizes', addr: 'prize@thinka-winner.top', subject: 'You won a free laptop!!',
      body: 'Reply with your home address and password to claim it today.', kind: 'phish', clues: ['asks', 'sender', 'urgency']},
    {id: 'verify', from: 'Signal Console Team', addr: 'team@signal-console.co', subject: 'Verify you password',
      body: 'Your cart will be removed. Verify you password here: bit.ly/sc-verify', kind: 'phish', clues: ['spelling', 'link', 'urgency', 'asks']},
    {id: 'coins', from: 'Game Store', addr: 'gift@free-g1ftcards.net', subject: 'Free 500 coins for your game',
      body: 'Type your parent\'s card number to unlock the coins.', kind: 'phish', clues: ['asks', 'sender']},
    {id: 'playtest', from: 'Lerato (your class)', addr: 'lerato@class.hub', subject: 'Playtest note for {title}',
      body: 'I reached the goal in 40 seconds! The rival is fast. Maybe one more life?', kind: 'legit', clues: []},
    {id: 'swap', from: 'Your teacher', addr: 'teacher@class.hub', subject: 'Playtest time after the Tower',
      body: 'Bring one bug report and one kind word for each game you play.', kind: 'legit', clues: []},
    {id: 'survey', from: 'Class hub', addr: 'hub@class.hub', subject: 'Your playtest survey has 6 answers',
      body: 'Open your Ledger to see what classmates said about {title}.', kind: 'legit', clues: []}
  ];

  function inbox(grade, seed, title) {
    var rand = rng(seed + 31);
    var phish = shuffle(rand, INBOX.filter(function(m) { return m.kind === 'phish'; })).slice(0, 2);
    var legit = shuffle(rand, INBOX.filter(function(m) { return m.kind === 'legit'; })).slice(0, 2);
    return shuffle(rand, phish.concat(legit)).map(function(m) {
      var out = clone(m);
      out.subject = out.subject.replace('{title}', title || 'your game');
      out.body = out.body.replace('{title}', title || 'your game');
      return out;
    });
  }

  function inboxCheck(mail, verdict, clue) {
    if (verdict !== mail.kind) {
      return {ok: false, why: mail.kind === 'phish' ? 'Look again: check the sender and the link.' : 'This one is from your class hub. It is safe.'};
    }
    if (mail.kind === 'phish' && mail.clues.indexOf(clue) === -1) {
      return {ok: false, clue: true, why: 'It is a phish, but that is not its clue. Read it again.'};
    }
    return {ok: true};
  }

  var PERSONAL = [
    {id: 'name', text: 'Made by {first}', personal: false},
    {id: 'phone', text: 'Call me on 082 555 0101', personal: true},
    {id: 'street', text: 'I live at 14 Protea Road', personal: true},
    {id: 'school', text: 'Rosebank Primary, Grade {grade}', personal: true},
    {id: 'thanks', text: 'Thanks for playing {title}!', personal: false},
    {id: 'birthday', text: 'My birthday is 3 May 2013', personal: true}
  ];

  function checklist(cart, grade, seed, first) {
    var rand = rng(seed + 97);
    var c = cart || {};
    var notes = shuffle(rand, PERSONAL).slice(0, 4);
    if (!notes.some(function(n) { return n.personal; })) {
      notes[0] = PERSONAL[1];
    }
    if (!notes.some(function(n) { return !n.personal; })) {
      notes[3] = PERSONAL[4];
    }
    var credits = [];
    ['hero', 'enemy', 'collectible'].forEach(function(slot) {
      var sp = c.sprites && c.sprites[slot];
      var from = sp && sp.from ? String(sp.from) : 'preset';
      if (from.indexOf('preset') === 0) {
        credits.push({slot: slot, from: from, text: (slot === 'enemy' ? 'Rival' : (slot === 'hero' ? 'Hero' : 'Collectible')) + ' picture: Thinka Studio cast'});
      }
    });
    return {
      notes: notes.map(function(n) {
        return {id: n.id, personal: n.personal, text: n.text.replace('{first}', first || 'Me').replace('{grade}', String(grade)).replace('{title}', c.title || 'my game')};
      }),
      credits: credits,
      footprint: Number(grade) >= 9
    };
  }

  /** Passphrase strength. Never stored; only the verdict is. */
  function passphrase(text, avoid) {
    var t = String(text || '');
    var words = t.trim().split(/[\s\-_.]+/).filter(function(w) { return w.length >= 3; });
    var lower = t.toLowerCase();
    var tips = [];
    if (t.length < 15) {
      tips.push('Longer: 15 characters or more.');
    }
    if (words.length < 3) {
      tips.push('Use at least three words.');
    }
    if (/password|123456|qwerty|letmein/.test(lower)) {
      tips.push('No famous passwords.');
    }
    (avoid || []).forEach(function(a) {
      var x = String(a || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (x.length >= 3 && lower.replace(/[^a-z0-9]/g, '').indexOf(x) !== -1) {
        tips.push('Leave out your name and game title.');
      }
    });
    var score = Math.min(4, Math.floor(t.length / 6) + Math.min(2, Math.max(0, words.length - 1)));
    if (tips.length) {
      score = Math.min(score, 2);
    }
    return {ok: !tips.length, score: score, tips: tips.filter(function(x, i, a) { return a.indexOf(x) === i; })};
  }

  // ---------------------------------------------------------------------
  // Polish (§3.4 W8) and the bug log.

  var WIN_MESSAGES = ['You win!', 'Level clear!', 'Home safe!', 'Legend!'];
  var TWEAKS = [
    {id: 'rival-slower', label: 'Rival a bit slower', note: 'Playtesters got caught too fast.'},
    {id: 'more-time', label: '10 more seconds', note: 'The timer felt tight.'},
    {id: 'extra-life', label: 'One extra life', note: 'Younger players need a second chance.'}
  ];

  function cleanPolish(p) {
    var o = p || {};
    var msg = String(o.winMsg || WIN_MESSAGES[0]).replace(/[^A-Za-z0-9 !'?.,-]/g, '').slice(0, 24).trim() || WIN_MESSAGES[0];
    return {titleColour: [1, 2, 3].indexOf(Number(o.titleColour)) !== -1 ? Number(o.titleColour) : 3, winMsg: msg,
      tweak: TWEAKS.some(function(t) { return t.id === (o.tweak && o.tweak.kind); }) ? {kind: o.tweak.kind} : null};
  }

  function bugLogLine(bug, studioCrew) {
    if (studioCrew) {
      var lineNo = (bug.line >= 0 ? bug.line + 1 : '?');
      if (bug.kind === 'minus') {
        return 'Line ' + lineNo + ': right moved the hero left. Changed -= to +=.';
      }
      if (bug.kind === 'typo') {
        return 'Line ' + lineNo + ': crash, scroe is not defined. Fixed the spelling to score.';
      }
      if (bug.kind === 'offbyone') {
        return 'Line ' + lineNo + ': the loop ran one past the end. Changed <= to <.';
      }
      return 'Line ' + lineNo + ': the comparison was the wrong way round. Flipped it.';
    }
    if (bug.kind === 'swap') {
      return 'The hero walked into a rock. I swapped two walk steps back.';
    }
    if (bug.kind === 'missing') {
      return 'The hero stopped short. I added the missing walk block.';
    }
    if (bug.kind === 'offbyone') {
      return 'A loop ran one time too many. I fixed the repeat count.';
    }
    if (bug.kind === 'compare') {
      return 'You could win too early. I fixed the comparison to =.';
    }
    return 'The rival did nothing when it touched me. I added the collision rule.';
  }

  function cleanLog(text) {
    return String(text || '').replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  }

  function logOk(text) {
    return cleanLog(text).split(' ').filter(function(w) { return w.length > 1; }).length >= 4;
  }

  root.LaunchBank = {
    W: W,
    H: H,
    DIRS: DIRS,
    ARROW: ARROW,
    DIR_IDS: DIR_IDS,
    LAMP_WEEKS: LAMP_WEEKS,
    BENCH: BENCH,
    TRAIL_LAMP: TRAIL_LAMP,
    PARSONS: PARSONS,
    STUDIO_BUGS: STUDIO_BUGS,
    ARCADE_BUG_LABEL: ARCADE_BUG_LABEL,
    CLUES: CLUES,
    INBOX: INBOX,
    PERSONAL: PERSONAL,
    WIN_MESSAGES: WIN_MESSAGES,
    TWEAKS: TWEAKS,
    CHECK_FRAMES: CHECK_FRAMES,
    hashSeed: hashSeed,
    rng: rng,
    shuffle: shuffle,
    clampGrade: clampGrade,
    studio: studio,
    names: names,
    plural: plural,
    runsOf: runsOf,
    expand: expand,
    cartTiles: cartTiles,
    introWalk: introWalk,
    patrolOf: patrolOf,
    arcadeProgram: arcadeProgram,
    blockText: blockText,
    blockKind: blockKind,
    runArcade: runArcade,
    applyArcadeBug: applyArcadeBug,
    arcadePlan: arcadePlan,
    seedArcade: seedArcade,
    editRows: editRows,
    arcadeHint: arcadeHint,
    studioSource: studioSource,
    seedStudio: seedStudio,
    checkStudio: checkStudio,
    studioPlan: studioPlan,
    tower: tower,
    miniLevel: miniLevel,
    walkAbs: walkAbs,
    lampCheck: lampCheck,
    lampScore: lampScore,
    accuracy: accuracy,
    inbox: inbox,
    inboxCheck: inboxCheck,
    checklist: checklist,
    passphrase: passphrase,
    cleanPolish: cleanPolish,
    bugLogLine: bugLogLine,
    cleanLog: cleanLog,
    logOk: logOk
  };
})(typeof window !== 'undefined' ? window : globalThis);
