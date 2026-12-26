/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * ThinkaCartPlayer: plays a Term 1 cart (thinkaCart_t1) on one 240×136
 * canvas. Week 8 uses it for the child's own playtest and the Snap
 * button; Play-Swap (playswap.html) uses it to play a classmate's cart.
 *
 * Arcade Crew carts (Grades 4–6) are data: the W5 Level 1 tiles, the W6
 * rules (win, rival behaviour, points, combo, power-up, timer), the W7
 * spawn rhythm, twist and walk frames, the W2/W3 sprites in the W2
 * palette, the W4 sound pack, and the W8 polish. They play on the 12×8
 * grid of 16px tiles in the middle of the screen, framed in the palette's
 * ink colour (gr4-9-term1-plan.md §10.2). No child code runs.
 *
 * Studio Crew carts (Grades 7–9) are code: cart.code.src (TIC() at 30
 * frames a second with their twist()) runs inside ThinkaSandbox
 * (JS-Interpreter), never on the page, so a classmate's code can't reach
 * storage or the network.
 *
 * Both start on a title card drawn from the cart (title, tagline, the
 * W4 opening screen and the W8 title colour), so two carts never open
 * the same way. snapshot() makes the showcase picture with the size
 * ladder: PNG, then WebP 0.8 / 0.6, then half size, always ≤ 12 KB.
 */
(function(root) {
  var W = 240;
  var H = 136;
  var COLS = 12;
  var ROWS = 8;
  var TILE = 16;
  var OX = 24;
  var OY = 4;
  var TICKS = 8;
  var MAX_SNAP = 12 * 1024;

  var THEME_LABEL = {
    'karoo-dusk': 'Karoo Dusk', 'fynbos-neon': 'Fynbos Neon', 'tidepool-coral': 'Tidepool Coral',
    'rooftop-rain': 'Rooftop Rain', 'space-veld': 'Space Veld', custom: 'their own colours'
  };
  var DEFAULT_COLOURS = ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];

  function bank(name) {
    return root[name] || null;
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

  function hexOk(c) {
    return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);
  }

  function decode(text, w, h) {
    var out = [];
    var s = String(text || '');
    for (var i = 0; i < w * h; i++) {
      out.push(i < s.length ? (parseInt(s.charAt(i), 36) || 0) : 0);
    }
    return out;
  }

  /** Sprite slot → {w, h, frames: [grid, grid2], from}, with the theme's preset when a week was missed. */
  function spriteOf(cart, slot, theme) {
    var s = cart && cart.sprites && cart.sprites[slot];
    if (s && s.frames && s.frames.length) {
      var w = Math.max(4, Math.min(24, Number(s.w) || 16));
      var h = Math.max(4, Math.min(24, Number(s.h) || w));
      var f1 = decode(s.frames[0], w, h);
      var f2 = s.frames[1] ? decode(s.frames[1], w, h) : null;
      if (!f2 && bank('TidesBank') && TidesBank.frame2) {
        f2 = TidesBank.frame2(f1, w, h, (cart.rules && cart.rules.anim && cart.rules.anim.style) || 'step');
      }
      return {w: w, h: h, frames: [f1, f2 || f1], from: s.from || 'own'};
    }
    var KB = bank('KeylineBank');
    if (slot === 'hero' && bank('PrecisionBank') && PrecisionBank.starter) {
      var g = PrecisionBank.starter('runner', 16);
      return {w: 16, h: 16, frames: [g, g], from: 'preset:runner'};
    }
    if (KB && KB.castFor && (slot === 'enemy' || slot === 'collectible')) {
      var cast = KB.castFor(theme);
      var id = slot === 'enemy' ? cast.rivals[0] : cast.items[0];
      var size = slot === 'enemy' ? 16 : 8;
      var grid = KB.castSprite(id, size);
      if (grid) {
        return {w: size, h: size, frames: [grid, grid], from: 'preset:' + id};
      }
    }
    return null;
  }

  function starterTiles() {
    var RB = bank('RouteBank');
    return RB ? RB.starterTiles('trailhead') :
        '#############S...#....*##.#.^#.##..##.#...*#..r##.###.##.#.##*..^......#####.###~.G#############';
  }

  /** Everything the player needs from a cart, cleaned, with presets for any missing week. */
  function facts(cart) {
    var c = cart || {};
    var theme = c.theme || 'karoo-dusk';
    var colours = c.palette && Array.isArray(c.palette.colours) && c.palette.colours.filter(hexOk).length === 4 ?
        c.palette.colours.slice() : DEFAULT_COLOURS.slice();
    var grade = Number(c.grade) || 0;
    var tiles = c.level && typeof c.level.tiles === 'string' && c.level.tiles.length === COLS * ROWS ? c.level.tiles : starterTiles();
    var PB = bank('PlannerBank');
    var TB = bank('TidesBank');
    var rules = PB && PB.cleanRules ? PB.cleanRules(c.rules || {}) :
        {win: 'collect-all', enemy: 'patrol', points: 10, combo: null, powerUp: 'shield-1', timerSec: 20};
    var tide = TB && TB.cleanTide ? TB.cleanTide(c.rules || {}) :
        {spawn: {everySec: 3, burst: 0}, twist: {kind: 'speed-ramp', everySec: 20, step: 1.1}, anim: {frames: 2, fps: 4, style: 'step'}};
    var polish = c.polish || {};
    var opening = c.opening || {};
    var code = c.code && typeof c.code.src === 'string' && /function\s+TIC\s*\(/.test(c.code.src) ? c.code.src : '';
    return {
      grade: grade,
      studio: grade >= 7 || (!grade && !!code),
      title: String(c.title || 'My game').slice(0, 28),
      tagline: String(c.tagline || '').slice(0, 48),
      story: String(c.story || '').slice(0, 240),
      theme: theme,
      themeLabel: THEME_LABEL[theme] || THEME_LABEL['karoo-dusk'],
      colours: colours,
      sprites: {hero: spriteOf(c, 'hero', theme), enemy: spriteOf(c, 'enemy', theme), collectible: spriteOf(c, 'collectible', theme)},
      tiles: tiles,
      ownLevel: !!(c.level && c.level.tiles),
      rules: rules,
      tide: tide,
      soundPack: c.soundPack || {pack: 'synth', swap: {}},
      opening: {bg: Number(opening.bg) === 1 ? 1 : 0,
        titleColour: [1, 2, 3].indexOf(Number(polish.titleColour)) !== -1 ? Number(polish.titleColour) :
            ([1, 2, 3].indexOf(Number(opening.titleColour)) !== -1 ? Number(opening.titleColour) : 3),
        prompt: String(opening.prompt || 'Press any key').slice(0, 24)},
      winMsg: String(polish.winMsg || (rules.win === 'survive' ? 'You made it!' : 'You win!')).slice(0, 24),
      tweak: polish.tweak || null,
      code: code,
      maxEntities: Math.max(4, Math.min(48, Number(c.machine && c.machine.maxEntities) || 24)),
      cast: c.cast || null
    };
  }

  // ---------------------------------------------------------------------
  // Arcade Crew engine (pure: Node tests drive it with step()).

  function cellAt(tiles, x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) {
      return '#';
    }
    return tiles.charAt(y * COLS + x);
  }

  function walkable(tiles, x, y) {
    var ch = cellAt(tiles, x, y);
    return ch !== '#';
  }

  function solid(tiles, x, y) {
    var ch = cellAt(tiles, x, y);
    return ch === '#' || ch === '^' || ch === '~';
  }

  function bfsStep(from, to, tiles) {
    var key = function(x, y) { return x + ',' + y; };
    var prev = {};
    var q = [{x: from.x, y: from.y}];
    prev[key(from.x, from.y)] = null;
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (q.length) {
      var p = q.shift();
      if (p.x === to.x && p.y === to.y) {
        var cur = p;
        var back = prev[key(cur.x, cur.y)];
        while (back && !(back.x === from.x && back.y === from.y)) {
          cur = back;
          back = prev[key(cur.x, cur.y)];
        }
        return back ? cur : null;
      }
      for (var d = 0; d < 4; d++) {
        var nx = p.x + dirs[d][0];
        var ny = p.y + dirs[d][1];
        if (!solid(tiles, nx, ny) && prev[key(nx, ny)] === undefined) {
          prev[key(nx, ny)] = p;
          q.push({x: nx, y: ny});
        }
      }
    }
    return null;
  }

  /**
   * A fresh Arcade game. opts: {seed, tweak}. The tweak is the W8 balance
   * choice: {kind: 'rival-slower'|'more-time'|'extra-life'}.
   */
  function arcadeGame(cart, opts) {
    var f = cart && cart.colours ? cart : facts(cart);
    var o = opts || {};
    var tiles = f.tiles.split('');
    var start = null;
    var goal = null;
    var rival = null;
    var items = [];
    var open = [];
    for (var i = 0; i < tiles.length; i++) {
      var p = {x: i % COLS, y: Math.floor(i / COLS)};
      var ch = tiles[i];
      if (ch === 'S') {
        start = p;
      } else if (ch === 'G') {
        goal = p;
      } else if (ch === 'r') {
        rival = p;
      } else if (ch === '*') {
        items.push(p);
      }
      if (ch !== '#' && ch !== '^' && ch !== '~') {
        open.push(p);
      }
    }
    start = start || open[0] || {x: 1, y: 1};
    var clean = tiles.map(function(ch2) { return ch2 === 'r' ? '.' : ch2; }).join('');
    if (!rival) {
      var far = -1;
      open.forEach(function(q) {
        var d = Math.abs(q.x - start.x) + Math.abs(q.y - start.y);
        if (d > far && !(goal && q.x === goal.x && q.y === goal.y)) {
          far = d;
          rival = q;
        }
      });
    }
    var tweak = (o.tweak || f.tweak || {}).kind || '';
    var rand = rng(o.seed || 41);
    var spawnAt = open.filter(function(q) {
      return q.x >= 6 && Math.abs(q.x - start.x) + Math.abs(q.y - start.y) > 3;
    });
    if (!spawnAt.length) {
      spawnAt = open.slice();
    }
    for (var k = spawnAt.length - 1; k > 0; k--) {
      var j = Math.floor(rand() * (k + 1));
      var tmp = spawnAt[k];
      spawnAt[k] = spawnAt[j];
      spawnAt[j] = tmp;
    }
    var g = {
      f: f,
      tiles: clean,
      start: start,
      goal: goal,
      items: items,
      got: {},
      hero: {x: start.x, y: start.y, face: 1},
      rival: rival ? {x: rival.x, y: rival.y, dx: solid(clean, rival.x + 1, rival.y) ? -1 : 1, dy: 1} : null,
      crabs: [],
      spawnAt: spawnAt,
      nextSpawn: 0,
      wave: 0,
      t: 0,
      score: 0,
      streak: 0,
      lastPick: -99,
      lives: tweak === 'extra-life' ? 4 : 3,
      shield: f.rules.powerUp === 'shield-1' ? 1 : 0,
      power: false,
      frozen: 0,
      doubled: 0,
      safe: 0,
      timerSec: f.rules.timerSec + (tweak === 'more-time' ? 10 : 0),
      rivalEvery: tweak === 'rival-slower' ? 4 : 3,
      cap: Math.max(2, Math.min(10, Math.floor(f.maxEntities / 3))),
      over: '',
      events: [],
      log: []
    };
    return g;
  }

  function hurt(g, why) {
    if (g.safe > 0) {
      return;
    }
    if (g.shield > 0) {
      g.shield--;
      g.events.push('shield');
      g.safe = 6;
      return;
    }
    g.lives--;
    g.streak = 0;
    g.events.push('hit');
    g.log.push({t: g.t, what: why});
    g.hero.x = g.start.x;
    g.hero.y = g.start.y;
    g.safe = 8;
    if (g.lives <= 0) {
      g.over = 'lose';
      g.events.push('lose');
    }
  }

  function pickUp(g) {
    var key = g.hero.x + ',' + g.hero.y;
    var r = g.f.rules;
    g.items.forEach(function(it) {
      if (it.x + ',' + it.y !== key || g.got[key]) {
        return;
      }
      g.got[key] = 1;
      g.streak = g.t - g.lastPick <= 5 * TICKS ? g.streak + 1 : 1;
      g.lastPick = g.t;
      if (!g.power) {
        g.power = true;
        if (r.powerUp === 'sidekick-freeze-3s') {
          g.frozen = 3 * TICKS;
          g.events.push('freeze');
        } else if (r.powerUp === 'star-double-5s') {
          g.doubled = 5 * TICKS;
          g.events.push('double');
        }
      }
      var pts = r.points;
      if (r.combo && g.streak >= r.combo.after) {
        pts *= r.combo.x;
      }
      var tw = g.f.tide.twist;
      if (tw.kind === 'collectible-combo' && g.streak >= tw.after) {
        pts *= tw.x;
        g.events.push('combo');
      }
      if (g.doubled > 0) {
        pts *= 2;
      }
      g.score += pts;
      g.events.push('coin');
    });
  }

  function itemsLeft(g) {
    return g.items.filter(function(it) { return !g.got[it.x + ',' + it.y]; }).length;
  }

  function checkWin(g) {
    var r = g.f.rules;
    if (g.over) {
      return;
    }
    if (r.win === 'collect-all' && g.items.length && itemsLeft(g) === 0) {
      g.over = 'win';
    } else if (r.win === 'reach-goal' && g.goal && g.hero.x === g.goal.x && g.hero.y === g.goal.y) {
      g.over = 'win';
    } else if (r.win === 'survive' && g.t >= g.timerSec * TICKS) {
      g.over = 'win';
    } else if (r.win === 'collect-all' && !g.items.length && g.goal && g.hero.x === g.goal.x && g.hero.y === g.goal.y) {
      g.over = 'win';
    }
    if (g.over === 'win') {
      g.events.push('win');
    }
  }

  var DIRS = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};

  /** One tick (1/8 s). move: 'up'|'down'|'left'|'right'|null. */
  function arcadeStep(g, move) {
    g.events = [];
    if (g.over) {
      return g;
    }
    g.t++;
    if (move && DIRS[move]) {
      var nx = g.hero.x + DIRS[move][0];
      var ny = g.hero.y + DIRS[move][1];
      if (move === 'left' || move === 'right') {
        g.hero.face = move === 'left' ? -1 : 1;
      }
      if (walkable(g.tiles, nx, ny)) {
        g.hero.x = nx;
        g.hero.y = ny;
        g.events.push('step');
        var ch = cellAt(g.tiles, nx, ny);
        if (ch === '^' || ch === '~') {
          hurt(g, 'hazard');
        }
      } else {
        g.events.push('bump');
      }
      pickUp(g);
    }
    var tide = g.f.tide;
    var sec = g.t / TICKS;
    var speed = tide.twist.kind === 'speed-ramp' ? Math.pow(tide.twist.step, Math.floor(sec / tide.twist.everySec)) : 1;
    // The rival: patrol its row, chase the hero, or bounce.
    var e = g.rival;
    if (e && g.frozen <= 0 && g.t % g.rivalEvery === 0) {
      var en = g.f.rules.enemy;
      if (en === 'chase') {
        var nxt = bfsStep(e, g.hero, g.tiles);
        if (nxt) {
          e.x = nxt.x;
          e.y = nxt.y;
        }
      } else if (en === 'bounce') {
        if (solid(g.tiles, e.x + e.dx, e.y)) {
          e.dx = -e.dx;
        }
        if (solid(g.tiles, e.x, e.y + e.dy)) {
          e.dy = -e.dy;
        }
        if (!solid(g.tiles, e.x + e.dx, e.y + e.dy)) {
          e.x += e.dx;
          e.y += e.dy;
        } else if (!solid(g.tiles, e.x + e.dx, e.y)) {
          e.x += e.dx;
        } else if (!solid(g.tiles, e.x, e.y + e.dy)) {
          e.y += e.dy;
        }
      } else {
        if (solid(g.tiles, e.x + e.dx, e.y)) {
          e.dx = -e.dx;
        }
        if (!solid(g.tiles, e.x + e.dx, e.y)) {
          e.x += e.dx;
        }
      }
    }
    // Spawns on the W7 rhythm, with the twist.
    if (g.t % (tide.spawn.everySec * TICKS) === 0) {
      var count = tide.twist.kind === 'wave-pattern' ? tide.twist.rows[g.wave % tide.twist.rows.length] : (tide.spawn.burst || 1);
      g.wave++;
      for (var c = 0; c < count; c++) {
        if (g.crabs.length >= g.cap) {
          g.crabs.shift();
        }
        var sp = g.spawnAt[g.nextSpawn % g.spawnAt.length];
        g.nextSpawn++;
        if (sp && !(sp.x === g.hero.x && sp.y === g.hero.y)) {
          g.crabs.push({x: sp.x, y: sp.y, dx: -1, acc: 0, id: g.nextSpawn});
        }
      }
      g.events.push('spawn');
    }
    g.crabs.forEach(function(cr) {
      cr.acc += 0.25 * speed;
      while (cr.acc >= 1) {
        cr.acc -= 1;
        if (solid(g.tiles, cr.x + cr.dx, cr.y)) {
          cr.dx = -cr.dx;
        }
        if (!solid(g.tiles, cr.x + cr.dx, cr.y)) {
          cr.x += cr.dx;
        }
      }
    });
    if (g.frozen > 0) {
      g.frozen--;
    }
    if (g.doubled > 0) {
      g.doubled--;
    }
    if (g.safe > 0) {
      g.safe--;
    }
    if (e && e.x === g.hero.x && e.y === g.hero.y && g.frozen <= 0) {
      hurt(g, 'rival');
    }
    if (!g.over && g.crabs.some(function(cr) { return cr.x === g.hero.x && cr.y === g.hero.y; })) {
      hurt(g, 'spawn');
    }
    checkWin(g);
    return g;
  }

  // ---------------------------------------------------------------------
  // Drawing (canvas 240×136, pixel art in the cart's 4 colours).

  function drawSprite(gx, s, frame, x, y, size, colours, flip) {
    if (!s) {
      gx.fillStyle = colours[3];
      gx.fillRect(x + 2, y + 2, size - 4, size - 4);
      return;
    }
    var grid = s.frames[frame % 2] || s.frames[0];
    var scale = size / Math.max(s.w, s.h);
    var offX = Math.round((size - s.w * scale) / 2);
    var offY = Math.round((size - s.h * scale) / 2);
    for (var yy = 0; yy < s.h; yy++) {
      for (var xx = 0; xx < s.w; xx++) {
        var v = grid[yy * s.w + (flip ? s.w - 1 - xx : xx)];
        if (v) {
          gx.fillStyle = colours[(v - 1) % 4];
          gx.fillRect(Math.floor(x + offX + xx * scale), Math.floor(y + offY + yy * scale), Math.ceil(scale), Math.ceil(scale));
        }
      }
    }
  }

  function text(gx, str, x, y, colour, size, align) {
    gx.fillStyle = colour;
    gx.font = 'bold ' + (size || 8) + 'px ui-monospace, Menlo, Consolas, monospace';
    gx.textBaseline = 'top';
    gx.textAlign = align || 'left';
    gx.fillText(String(str), x, y);
    gx.textAlign = 'left';
  }

  function paintTile(gx, ch, x, y, c, t) {
    var px = OX + x * TILE;
    var py = OY + y * TILE;
    if (ch === '#') {
      gx.fillStyle = c[0];
      gx.fillRect(px, py, TILE, TILE);
      gx.fillStyle = c[2];
      gx.globalAlpha = 0.45;
      gx.fillRect(px + 2, py + 3, 5, 2);
      gx.fillRect(px + 9, py + 9, 5, 2);
      gx.fillRect(px + 4, py + 12, 3, 1);
      gx.globalAlpha = 1;
      return;
    }
    gx.fillStyle = c[1];
    gx.fillRect(px, py, TILE, TILE);
    gx.fillStyle = c[2];
    gx.globalAlpha = 0.18;
    gx.fillRect(px + 7, py + 7, 2, 2);
    gx.globalAlpha = 1;
    if (ch === '^' || ch === '~') {
      gx.fillStyle = ch === '^' ? c[3] : c[2];
      for (var s = 0; s < 3; s++) {
        var bx = px + 2 + s * 4;
        gx.beginPath();
        gx.moveTo(bx, py + 13);
        gx.lineTo(bx + 2, py + 4 + (s % 2) * 2);
        gx.lineTo(bx + 4, py + 13);
        gx.fill();
      }
    } else if (ch === 'G') {
      gx.fillStyle = c[0];
      gx.fillRect(px + 4, py + 2, 2, 12);
      gx.fillStyle = (t >> 2) % 2 ? c[3] : c[2];
      gx.fillRect(px + 6, py + 2, 7, 5);
      gx.fillStyle = c[0];
      gx.fillRect(px + 3, py + 13, 8, 2);
    }
  }

  function paintArcade(canvas, g, opts) {
    var o = opts || {};
    var gx = canvas.getContext('2d');
    var f = g.f;
    var c = f.colours;
    gx.imageSmoothingEnabled = false;
    gx.fillStyle = c[0];
    gx.fillRect(0, 0, W, H);
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        paintTile(gx, g.tiles.charAt(y * COLS + x), x, y, c, g.t);
      }
    }
    var frame = f.tide.anim.frames === 2 ? Math.floor(g.t / Math.max(1, Math.round(TICKS / f.tide.anim.fps))) % 2 : 0;
    g.items.forEach(function(it) {
      if (!g.got[it.x + ',' + it.y]) {
        var bob = (g.t >> 2) % 2;
        drawSprite(gx, f.sprites.collectible, 0, OX + it.x * TILE + 3, OY + it.y * TILE + 3 - bob, 10, c);
      }
    });
    g.crabs.forEach(function(cr) {
      drawSprite(gx, f.sprites.enemy, frame, OX + cr.x * TILE + 3, OY + cr.y * TILE + 4, 11, c, cr.dx < 0);
    });
    if (g.rival) {
      if (g.frozen > 0) {
        gx.globalAlpha = 0.5;
      }
      drawSprite(gx, f.sprites.enemy, frame, OX + g.rival.x * TILE, OY + g.rival.y * TILE, TILE, c, g.rival.dx < 0);
      gx.globalAlpha = 1;
    }
    if (!(g.safe > 0 && g.t % 2)) {
      drawSprite(gx, f.sprites.hero, frame, OX + g.hero.x * TILE, OY + g.hero.y * TILE, TILE, c, g.hero.face < 0);
    }
    // HUD in the frame margins: score left, lives and timer right.
    gx.fillStyle = c[0];
    gx.fillRect(0, 0, OX, H);
    gx.fillRect(W - OX, 0, OX, H);
    text(gx, 'SC', 3, 6, c[2], 7);
    text(gx, String(g.score), 12, 16, c[3], 7, 'center');
    for (var l = 0; l < g.lives; l++) {
      gx.fillStyle = c[3];
      gx.fillRect(W - 17, 8 + l * 9, 3, 6);
      gx.fillRect(W - 12, 8 + l * 9, 3, 6);
      gx.fillRect(W - 17, 10 + l * 9, 8, 4);
    }
    if (g.shield > 0) {
      gx.strokeStyle = c[2];
      gx.strokeRect(W - 19.5, H - 20.5, 11, 11);
    }
    if (f.rules.win === 'survive') {
      var left = Math.max(0, Math.ceil(g.timerSec - g.t / TICKS));
      text(gx, String(left), W - 12, H - 36, c[1], 8, 'center');
    } else if (f.rules.win === 'collect-all') {
      text(gx, String(itemsLeft(g)), 12, H - 36, c[1], 8, 'center');
    }
    if (g.over && !o.noEnd) {
      gx.fillStyle = c[0];
      gx.globalAlpha = 0.82;
      gx.fillRect(OX, 44, COLS * TILE, 44);
      gx.globalAlpha = 1;
      text(gx, g.over === 'win' ? f.winMsg : 'Try again!', W / 2, 54, c[3], 12, 'center');
      text(gx, 'Score ' + g.score, W / 2, 72, c[1], 8, 'center');
    }
  }

  /** The title card from the cart: W4 opening + W8 title colour. */
  function paintTitle(canvas, f, t) {
    var gx = canvas.getContext('2d');
    var c = f.colours;
    gx.imageSmoothingEnabled = false;
    var bg = f.opening.bg === 1 ? c[1] : c[0];
    var ink = f.opening.bg === 1 ? c[0] : c[1];
    gx.fillStyle = bg;
    gx.fillRect(0, 0, W, H);
    gx.fillStyle = c[2];
    for (var i = 0; i < 14; i++) {
      gx.globalAlpha = 0.25;
      gx.fillRect((i * 37 + (t || 0)) % W, (i * 23) % 70 + 6, 2, 2);
    }
    gx.globalAlpha = 1;
    gx.fillStyle = c[2];
    gx.fillRect(0, 104, W, 32);
    gx.fillStyle = c[0];
    gx.fillRect(0, 104, W, 2);
    var size = f.title.length > 16 ? 12 : 16;
    text(gx, f.title, W / 2 + 1, 26 + 1, ink, size, 'center');
    text(gx, f.title, W / 2, 26, c[f.opening.titleColour], size, 'center');
    if (f.tagline) {
      text(gx, f.tagline.slice(0, 40), W / 2, 50, ink, 7, 'center');
    }
    drawSprite(gx, f.sprites.hero, ((t || 0) >> 3) % 2, 70, 82, 22, c);
    drawSprite(gx, f.sprites.enemy, ((t || 0) >> 3) % 2, 148, 82, 22, c, true);
    drawSprite(gx, f.sprites.collectible, 0, 113, 90, 12, c);
    if (((t || 0) >> 4) % 2 === 0) {
      text(gx, f.opening.prompt, W / 2, 112, c[0], 8, 'center');
    }
  }

  var SPR_SIZE = {0: 16, 1: 16, 2: 8};

  function paintConsole(canvas, f, draws) {
    var gx = canvas.getContext('2d');
    var c = f.colours;
    var map = {0: f.sprites.hero, 1: f.sprites.enemy, 2: f.sprites.collectible};
    gx.imageSmoothingEnabled = false;
    gx.fillStyle = c[0];
    gx.fillRect(0, 0, W, H);
    (draws || []).forEach(function(d) {
      if (d.k === 'cls') {
        gx.fillStyle = c[(Number(d.c) || 0) % 4];
        gx.fillRect(0, 0, W, H);
      } else if (d.k === 'spr') {
        drawSprite(gx, map[d.id], Number(d.f) || 0, Math.round(d.x), Math.round(d.y), SPR_SIZE[d.id] || 8, c);
      } else if (d.k === 'rect') {
        gx.fillStyle = c[(Number(d.c) || 0) % 4];
        gx.fillRect(d.x, d.y, d.w, d.h);
      } else if (d.k === 'circ') {
        gx.fillStyle = c[(Number(d.c) || 0) % 4];
        gx.beginPath();
        gx.arc(d.x, d.y, Math.max(0, Math.min(200, d.r)), 0, Math.PI * 2);
        gx.fill();
      } else if (d.k === 'print') {
        text(gx, String(d.text).slice(0, 40), d.x, d.y, c[(Number(d.c) === 0 ? 1 : Number(d.c) || 1) % 4], 8);
      }
    });
  }

  // ---------------------------------------------------------------------
  // Studio Crew: the console inside the sandbox.

  function consoleMachine(f, opts) {
    var o = opts || {};
    var SB = bank('ThinkaSandbox');
    var TB = bank('TidesBank');
    var draws = [];
    var hits = 0;
    var pressed = -1;
    var rand = rng(o.seed || 7);
    var api = {
      cls: function(c) { draws = [{k: 'cls', c: Number(c) || 0}]; },
      spr: function(id, x, y, fr) {
        if (draws.length < 400) {
          draws.push({k: 'spr', id: Number(id) || 0, x: Number(x) || 0, y: Number(y) || 0, f: Number(fr) || 0});
        }
      },
      rect: function(x, y, w, h, c) {
        if (draws.length < 400) {
          draws.push({k: 'rect', x: Number(x) || 0, y: Number(y) || 0, w: Number(w) || 0, h: Number(h) || 0, c: Number(c) || 0});
        }
      },
      circ: function(x, y, r, c) {
        if (draws.length < 400) {
          draws.push({k: 'circ', x: Number(x) || 0, y: Number(y) || 0, r: Number(r) || 0, c: Number(c) || 0});
        }
      },
      print: function(t, x, y, c) {
        if (draws.length < 400) {
          draws.push({k: 'print', text: String(t).slice(0, 40), x: Number(x) || 0, y: Number(y) || 0, c: Number(c) || 0});
        }
      },
      btn: function(i) { return pressed === Number(i); },
      hit: function(a, b) {
        if (!a || !b) {
          return false;
        }
        var yes = Math.abs(Number(a.x) - Number(b.x)) < 10 && Math.abs(Number(a.y) - Number(b.y)) < 10;
        if (yes) {
          hits++;
        }
        return yes;
      },
      sfx: function() { return null; },
      rnd: function(n) { return Math.floor(rand() * (Number(n) || 1)); }
    };
    var consts = Object.assign({}, TB ? TB.CONST : {HERO: 0, CRAB: 1, STAR: 2, SEA: 0, SAND: 1, INK: 2, POP: 3, W: 240, H: 136},
        {MAX: TB && TB.maxFor ? TB.maxFor({maxEntities: f.maxEntities}) : f.maxEntities});
    var m = SB ? SB.boot(f.code, {api: api, consts: consts}) : {ok: false, why: 'The safe runner is missing.'};
    return {
      ok: m.ok,
      why: m.why,
      line: m.line,
      machine: m,
      tick: function(btnIndex) {
        if (!m.ok) {
          return {ok: false, why: m.why, line: m.line};
        }
        pressed = btnIndex;
        hits = 0;
        var res = m.frame();
        var score = Number(m.get('score')) || 0;
        return {ok: res.ok, why: res.why, line: res.line, draws: draws.slice(), hits: hits, score: score};
      }
    };
  }

  // ---------------------------------------------------------------------
  // Sound: the W4 pack, through Web Audio. Honours Mute class.

  var audio = null;

  function classMuted() {
    var t = root.ThinkaClass && ThinkaClass.today;
    return !!(t && (t.muted || t.mute || t.soundOff));
  }

  function playSound(soundPack, name) {
    var RB = bank('RushBank');
    var Ctor = root.AudioContext || root.webkitAudioContext;
    if (!RB || !RB.resolveSound || !Ctor || classMuted()) {
      return false;
    }
    var res;
    try {
      res = RB.resolveSound(soundPack, name);
    } catch (err) {
      return false;
    }
    var s = res && res.sound;
    if (!s) {
      return false;
    }
    try {
      audio = audio || new Ctor();
      if (audio.state === 'suspended' && audio.resume) {
        audio.resume();
      }
      var t = audio.currentTime;
      (s.partials || [1]).forEach(function(mult, pi) {
        var tt = t;
        s.notes.forEach(function(n) {
          var osc = audio.createOscillator();
          var gain = audio.createGain();
          osc.type = s.wave || 'square';
          osc.frequency.setValueAtTime(n[0] * mult, tt);
          if (s.sweep) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(30, s.sweep[1] * mult), tt + n[1]);
          }
          var peak = (s.gain || 0.15) * (pi ? 0.3 : 1) * 0.6;
          gain.gain.setValueAtTime(peak, tt);
          gain.gain.exponentialRampToValueAtTime(0.0001, tt + n[1] + (s.decay || 0.05));
          osc.connect(gain);
          gain.connect(audio.destination);
          osc.start(tt);
          osc.stop(tt + n[1] + (s.decay || 0.05) + 0.02);
          tt += n[1];
        });
      });
      return true;
    } catch (err2) {
      return false;
    }
  }

  // ---------------------------------------------------------------------
  // The live player.

  /**
   * Mount a cart on a canvas. opts: {fast, seed, muted, keysOn (element
   * that receives arrow keys; default the canvas), onEvent(name, state),
   * onCrash(why, line), skipTitle}. Returns a controller.
   */
  function mount(canvas, cart, opts) {
    var o = opts || {};
    var f = facts(cart);
    var api = {facts: f, mode: 'title', events: [], plays: 0, crashed: ''};
    var timer = 0;
    var t = 0;
    var held = null;
    var heldAt = 0;
    var queued = null;
    var game = null;
    var cons = null;
    var lastScore = 0;
    var keyEl = o.keysOn || canvas;
    var KEYMAP = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right'};
    var BTN = {up: 0, down: 1, left: 2, right: 3};
    canvas.width = W;
    canvas.height = H;

    function emit(name) {
      api.events.push(name);
      if (api.events.length > 40) {
        api.events.shift();
      }
      if (!o.muted) {
        var snd = {coin: 'coin', combo: 'coin', hit: 'hit', win: 'win', lose: 'hit', start: 'jump'}[name];
        if (snd) {
          playSound(f.soundPack, snd);
        }
      }
      if (o.onEvent) {
        o.onEvent(name, api.state());
      }
    }

    function begin() {
      api.mode = 'play';
      api.plays++;
      t = 0;
      if (f.studio && f.code) {
        cons = consoleMachine(f, {seed: o.seed});
        if (!cons.ok) {
          api.mode = 'crash';
          api.crashed = cons.why;
          if (o.onCrash) {
            o.onCrash(cons.why, cons.line);
          }
        }
        lastScore = 0;
      } else {
        game = arcadeGame(f, {seed: o.seed});
      }
      emit('start');
    }

    function frame() {
      if (!document.body.contains(canvas)) {
        stop();
        return;
      }
      t++;
      if (api.mode === 'title') {
        paintTitle(canvas, f, t);
        return;
      }
      if (api.mode === 'crash') {
        return;
      }
      if (f.studio && cons) {
        var res = cons.tick(held ? BTN[held] : -1);
        if (!res.ok) {
          api.mode = 'crash';
          api.crashed = res.why;
          if (o.onCrash) {
            o.onCrash(res.why, res.line);
          }
          return;
        }
        paintConsole(canvas, f, res.draws);
        if (res.score > lastScore) {
          emit('coin');
        }
        if (res.hits && res.score === lastScore) {
          if (t - (api.lastHitAt || -99) > 12) {
            emit('hit');
          }
          api.lastHitAt = t;
        }
        lastScore = res.score;
        api.score = res.score;
        return;
      }
      if (!game) {
        return;
      }
      // 30 fps drawing, 8 ticks a second of game.
      if (t % 4 === 0 || queued) {
        var mv = queued;
        queued = null;
        if (!mv && held && Date.now() - heldAt > 170) {
          mv = held;
          heldAt = Date.now() - 40;
        }
        if (t % 4 === 0 || mv) {
          arcadeStep(game, mv);
          game.events.forEach(emit);
        }
      }
      paintArcade(canvas, game);
      api.score = game.score;
      if (game.over && !api.endAt) {
        api.endAt = t;
      }
    }

    function press(dir) {
      if (api.mode === 'title') {
        begin();
        return;
      }
      if (api.mode !== 'play') {
        return;
      }
      if (game && game.over) {
        api.endAt = 0;
        begin();
        return;
      }
      if (f.studio) {
        held = dir;
        heldAt = Date.now();
        return;
      }
      queued = dir;
    }

    function onKey(ev) {
      var dir = KEYMAP[ev.key];
      if (!dir && (ev.key === ' ' || ev.key === 'Enter') && api.mode === 'title') {
        begin();
        ev.preventDefault();
        return;
      }
      if (!dir) {
        return;
      }
      ev.preventDefault();
      if (held !== dir) {
        held = dir;
        heldAt = Date.now();
        press(dir);
      }
    }

    function onKeyUp(ev) {
      var dir = KEYMAP[ev.key];
      if (dir && held === dir) {
        held = null;
      }
    }

    keyEl.addEventListener('keydown', onKey);
    keyEl.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', function() {
      canvas.focus();
      if (api.mode === 'title') {
        begin();
      }
    });

    function stop() {
      root.clearInterval(timer);
      timer = 0;
    }

    api.start = function() {
      stop();
      if (o.skipTitle) {
        begin();
      }
      frame();
      timer = root.setInterval(frame, o.fast ? 50 : 33);
      return api;
    };
    api.stop = stop;
    api.press = press;
    api.release = function() {
      held = null;
    };
    api.hold = function(dir) {
      held = dir;
      heldAt = Date.now() - 200;
      press(dir);
    };
    api.restart = function() {
      api.endAt = 0;
      begin();
    };
    api.state = function() {
      if (game) {
        return {mode: api.mode, t: game.t, score: game.score, lives: game.lives, over: game.over,
          hero: {x: game.hero.x, y: game.hero.y}, crabs: game.crabs.length, left: itemsLeft(game)};
      }
      return {mode: api.mode, t: t, score: api.score || 0, crashed: api.crashed};
    };
    api.game = function() {
      return game;
    };
    api.snap = function() {
      return snapshot(canvas);
    };
    return api;
  }

  // ---------------------------------------------------------------------
  // Snapshot: PNG, then WebP 0.8 / 0.6, then half size. ≤ 12 KB.

  function snapshot(canvas, limit) {
    var max = limit || MAX_SNAP;
    var tries = [];
    function attempt(src, w, h, type, q) {
      var url = '';
      try {
        url = q ? src.toDataURL(type, q) : src.toDataURL(type);
      } catch (err) {
        url = '';
      }
      if (type === 'image/webp' && url.indexOf('data:image/webp') !== 0) {
        url = '';
      }
      tries.push({type: type, q: q || 0, w: w, bytes: url.length});
      if (url && url.length <= max) {
        return {img: url, w: w, h: h, bytes: url.length, type: type, tries: tries};
      }
      return null;
    }
    var got = attempt(canvas, W, H, 'image/png') || attempt(canvas, W, H, 'image/webp', 0.8) ||
        attempt(canvas, W, H, 'image/webp', 0.6);
    if (got) {
      return got;
    }
    var half = canvas.ownerDocument.createElement('canvas');
    half.width = W / 2;
    half.height = H / 2;
    var hx = half.getContext('2d');
    hx.imageSmoothingEnabled = false;
    hx.drawImage(canvas, 0, 0, W / 2, H / 2);
    got = attempt(half, W / 2, H / 2, 'image/png') || attempt(half, W / 2, H / 2, 'image/webp', 0.7) ||
        attempt(half, W / 2, H / 2, 'image/webp', 0.4) || attempt(half, W / 2, H / 2, 'image/jpeg', 0.5);
    return got || {img: '', w: 0, h: 0, bytes: 0, type: '', tries: tries};
  }

  root.ThinkaCartPlayer = {
    W: W,
    H: H,
    COLS: COLS,
    ROWS: ROWS,
    TICKS: TICKS,
    MAX_SNAP: MAX_SNAP,
    THEME_LABEL: THEME_LABEL,
    facts: facts,
    arcadeGame: arcadeGame,
    arcadeStep: arcadeStep,
    itemsLeft: itemsLeft,
    consoleMachine: consoleMachine,
    paintArcade: paintArcade,
    paintTitle: paintTitle,
    paintConsole: paintConsole,
    drawSprite: drawSprite,
    mount: mount,
    snapshot: snapshot,
    playSound: playSound
  };
})(typeof window !== 'undefined' ? window : globalThis);
