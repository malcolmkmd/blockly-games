/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 6 Fynbos Garden · Algorithms for Grades 4–9, module `planner`.
 *
 * The crew is decided by grade alone: Grades 4, 5 and 6 are the Arcade
 * Crew (Studio Blocks); Grades 7, 8 and 9 are the Studio Crew (Signal
 * Console). Grades 1–3 never load this module (they keep algorithm.js).
 *
 * Arcade Crew: Explore (be the comparators of a sorting network, then pick
 * the one rule card that works in both gardens) flows straight into three
 * Fynbos Garden bot puzzles where one plan must work in every test garden
 * (Gr 4 one `if`, Gr 5 `if/else` and move n, Gr 6 `else if` and `and` with
 * Peek at the code), then the creative choice point: your game's rules
 * (win condition, rival behaviour, scoring and a power-up) with a live
 * mini-simulation of your own W5 level. Saved as cart v0.2.
 *
 * Studio Crew: Explore (linear search, then binary search on the Seed
 * Bank). Gr 7 then solves three Signal Relays with jumps (filter zeros,
 * max of two, countdown: JUMP, JUMPZ, JUMPN) and writes the rival as
 * chase(e, hero) in the Signal Console. Gr 8–9 answer three Seed Bank
 * requests inside Signal OS as the CAT Desk (Gr 8 AND, types and a sort;
 * Gr 9 OR, ranges, contains and Count; thinkaBest_query), design new
 * fields and the primary key (thinkaCat_t1.database), then write score()
 * (Gr 8 points per item, Gr 9 a multiplier and the power-up). The preview
 * replays the child's own W5 level with the code on screen. Cart v0.2.
 *
 * No stops, no Next button, no voice-over. Choices never count as wrong.
 * Mistakes are purple and cheap. Only browser-capturable keys are used.
 */
(function(root) {
  var run = null;
  var B = function() { return root.PlannerBank; };
  var S = function() { return root.ThinkaSolver; };
  var ART = function() { return root.ThinkaPlannerArt; };
  var RART = function() { return root.ThinkaRouteArt; };
  var RB = function() { return root.RouteBank; };

  // ---------------------------------------------------------------------
  // Shared helpers.

  function gradeOf(ctx) {
    var g = Number(ctx && ctx.grade) ||
        Number(root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || 5;
    return Math.max(4, Math.min(9, g));
  }

  /** The Grade 6 / Grade 7 split: blocks up to Grade 6, text from Grade 7. */
  function studio(grade) {
    return Number(grade) >= 7;
  }

  function crew(grade) {
    return studio(grade) ? 'Studio Crew' : 'Arcade Crew';
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function starsOf(wrong, hints) {
    if (root.ThinkaMetrics) {
      return ThinkaMetrics.explainerStars(wrong, hints);
    }
    if (wrong <= 1 && hints <= 1) {
      return 3;
    }
    return wrong <= 4 ? 2 : 1;
  }

  function nowSec() {
    return Math.floor(Date.now() / 1000);
  }

  function sfx(name) {
    if (root.ThinkaSfx && ThinkaSfx.play) {
      ThinkaSfx.play(name);
    }
  }

  function wait(ctx, ms) {
    return ctx && ctx.fast ? 30 : ms;
  }

  function readJson(key) {
    try {
      return JSON.parse(root.localStorage.getItem(key) || '{}') || {};
    } catch (err) {
      return {};
    }
  }

  function writeJson(key, value) {
    if (root.ThinkaMetrics && ThinkaMetrics.write) {
      ThinkaMetrics.write(key, value);
      return;
    }
    try {
      root.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {}
  }

  function cart() {
    return root.ThinkaCart ? ThinkaCart.read() : {};
  }

  function ensureRun(ctx, overtime) {
    var grade = gradeOf(ctx);
    if (run && run.overtime && !overtime && run.grade === grade) {
      return run;
    }
    var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
    var attempt = overtime ? 2 + (Number(readJson('thinkaBonus_t1w6').rounds) || 0) : 1;
    var seed = (!overtime && ctx && ctx.seed) || B().hashSeed(student + ':t1w6:' + attempt);
    if (run && run.seed === seed && run.grade === grade && run.overtime === !!overtime) {
      return run;
    }
    var bank = grade >= 8 ? B().seedBank(grade, seed) : null;
    run = {
      grade: grade,
      seed: seed,
      overtime: !!overtime,
      started: Date.now(),
      score: 0,
      wrong: 0,
      hints: 0,
      runs: 0,
      gardens: studio(grade) ? [] : B().gardens(grade, seed),
      relays: grade === 7 ? B().jumpRelays(grade, seed) : [],
      bank: bank,
      results: [],
      design: null,
      cat: {wrong: 0, hints: 0},
      rules: null
    };
    return run;
  }

  function live(scene, index, total) {
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({week: 6, part: 'exercise', scene: scene, sceneIndex: index,
        sceneTotal: total, status: 'working'});
    }
  }

  function palette() {
    var c = cart();
    return c && c.palette ? c.palette.colours.slice() : ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
  }

  function themeId() {
    var c = cart();
    return (c && c.theme) || 'karoo-dusk';
  }

  /** The W2 hero and W3 rival and collectible, as pixel grids. */
  function castSprites() {
    var c = cart();
    var sp = (c && c.sprites) || {};
    var out = {};
    ['hero', 'enemy', 'collectible'].forEach(function(slot) {
      var s = sp[slot];
      if (s && s.frames && s.frames[0] && root.ThinkaCart) {
        out[slot] = {w: s.w, h: s.h, grid: ThinkaCart.decodeSprite(s.frames[0], s.w, s.h)};
      }
    });
    if (!out.hero && root.PrecisionBank && PrecisionBank.starter) {
      out.hero = {w: 16, h: 16, grid: PrecisionBank.starter('runner', 16)};
    }
    if (!out.enemy && root.KeylineBank && KeylineBank.castSprite) {
      var cast = KeylineBank.castFor(themeId());
      out.enemy = {w: 16, h: 16, grid: KeylineBank.castSprite(cast.rivals[0], 16)};
      out.collectible = out.collectible || {w: 8, h: 8, grid: KeylineBank.castSprite(cast.items[0], 8)};
    }
    return out;
  }

  /** The child's W5 Level 1 tiles, or a starter if they missed Week 5. */
  function levelTiles() {
    var c = cart();
    if (c.level && c.level.tiles && c.level.tiles.length === 96) {
      return {tiles: c.level.tiles, own: true};
    }
    return {tiles: RB() ? RB().starterTiles('trailhead') : '', own: false};
  }

  function flowNames(grade) {
    if (studio(grade)) {
      return grade >= 8 ? ['Request 1', 'Request 2', 'Request 3', 'Design', 'Rules'] : ['Relay 1', 'Relay 2', 'Relay 3', 'Rules'];
    }
    return ['Garden 1', 'Garden 2', 'Garden 3', 'Rules'];
  }

  function exploreNames(grade) {
    return studio(grade) ? ['Look one by one', 'Halve the shelf'] : ['Sort the seeds', 'One rule, two gardens'];
  }

  // ---------------------------------------------------------------------
  // Shell: HUD 48 · stage (left rail · centre · right rail) · status 40.

  function hud(opts) {
    var grade = run.grade;
    var pips = (opts.pips || []).map(function(state, i) {
      return '<i class="pr-pip' + (state === 'done' ? ' is-done' : (state === 'now' ? ' is-now' : '')) +
        '" title="' + esc((opts.pipNames || [])[i] || '') + '"></i>';
    }).join('');
    var stats = (opts.stats || []).map(function(s) {
      return '<div class="pr-stat"><small>' + esc(s.label) + '</small><b id="' + s.id + '">' + esc(s.value) + '</b></div>';
    }).join('');
    return '<header class="kl-hud rt-hud pl-hud">' +
      '<a class="pr-back" href="lessons.html">← Lessons</a>' +
      '<span class="pr-title">Week 6 · ' + esc(opts.title) + '</span>' +
      '<span class="pr-chip" id="plCrew">Gr ' + grade + ' · ' + crew(grade) + '</span>' +
      (opts.cat ? '<span class="pr-chip pr-chip--cat">' + ART().icon('db', 'rt-chipico') + 'CAT Desk · Seed Bank</span>' : '') +
      (run.overtime ? '<span class="pr-chip pr-chip--rush">Keep going</span>' : '') +
      '<div class="pr-pips">' + pips + '</div>' + stats +
      '<button type="button" class="pr-back pr-help" id="plHelp" aria-pressed="false">Need help</button>' +
      '</header>';
  }

  function shell(ctx, opts, left, centre, right, status) {
    document.body.classList.add('is-keyline');
    document.body.classList.add('is-planner');
    document.body.setAttribute('data-band', studio(run.grade) ? 'senior' : 'intermediate');
    ctx.root.innerHTML = '<div class="kl-app rt-app pl-app' + (studio(run.grade) ? ' is-studio' : ' is-arcade') +
      (opts.cls ? ' ' + opts.cls : '') + '" data-planner="1" data-crew="' + (studio(run.grade) ? 'studio' : 'arcade') + '">' +
      '<div class="kl-sky">' + ART().fynbos(studio(run.grade) ? 'night' : 'day') + '</div>' +
      hud(opts) +
      '<div class="kl-stage">' +
        '<aside class="kl-rail kl-left">' + left + '</aside>' +
        '<main class="kl-centre">' + centre + '</main>' +
        '<aside class="kl-rail kl-right">' + right + '</aside>' +
      '</div>' +
      '<div class="kl-status"><span>' + status + '</span></div></div>';
    var help = document.getElementById('plHelp');
    var xpHelp = document.getElementById('xpHelp');
    if (help && xpHelp) {
      help.setAttribute('aria-pressed', xpHelp.getAttribute('aria-pressed') || 'false');
      help.addEventListener('click', function() {
        xpHelp.click();
        help.setAttribute('aria-pressed', xpHelp.getAttribute('aria-pressed') || 'false');
      });
    }
    return ctx.root.querySelector('.kl-app');
  }

  function botBlock(text) {
    return '<div class="pr-botrow"><div class="pr-bot" id="plBotHost"></div>' +
      '<p class="pr-quip" id="plQuip">' + esc(text) + '</p></div>';
  }

  function mountBot(p) {
    var host = document.getElementById('plBotHost');
    if (host && root.ThinkaBot) {
      ThinkaBot.mount(host, {id: 'plBotSvg', pose: p || 'idle'});
    }
  }

  function pose(name) {
    var el = document.getElementById('plBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, name);
    }
  }

  function quip(text) {
    var el = document.getElementById('plQuip');
    if (el) {
      el.textContent = text;
    }
  }

  function paintScore(ctx) {
    var el = document.getElementById('plScore');
    if (el) {
      el.textContent = String(run.score);
    }
    if (ctx && ctx.score) {
      ctx.score(run.score);
    }
  }

  /** Purple, cheap mistakes. counts=false for a slip that isn't a wrong attempt. */
  function oops(ctx, text, counts) {
    if (counts !== false) {
      ctx.recordAttempt(false);
      run.wrong++;
      run.score = Math.max(0, run.score - 30);
    }
    paintScore(ctx);
    pose('bump');
    sfx('bonk');
    var el = document.getElementById('plOops');
    if (el) {
      el.textContent = text;
      el.className = 'pr-oops is-on';
    }
    root.setTimeout(function() {
      pose('encourage');
    }, wait(ctx, 600));
  }

  function clearOops() {
    var el = document.getElementById('plOops');
    if (el) {
      el.textContent = '';
      el.className = 'pr-oops';
    }
  }

  function stamp(host, text) {
    var el = document.createElement('div');
    el.className = 'pr-stamp';
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1FA463" stroke="#241C35" stroke-width="2"/>' +
      '<path d="M7 12.5l3.2 3L17 9" fill="none" stroke="#FBF6EC" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<b>' + esc(text) + '</b>';
    (host || document.body).appendChild(el);
    sfx('snap');
    return el;
  }

  function pipsAt(index, total) {
    var out = [];
    for (var i = 0; i < total; i++) {
      out.push(i < index ? 'done' : (i === index ? 'now' : ''));
    }
    return out;
  }

  function stats() {
    return [{label: 'Score', id: 'plScore', value: run.score}];
  }

  function meters(items) {
    return '<div class="kl-meters rt-meters">' + items.map(function(m) {
      return '<div class="kl-meter' + (m.cls ? ' ' + m.cls : '') + '"><small>' + esc(m.label) + '</small><b id="' + m.id + '">' +
        esc(m.value) + '</b></div>';
    }).join('') + '</div>';
  }

  function exploreRail(active, kicker, title, lines, botText) {
    var names = exploreNames(run.grade);
    return '<div class="pr-card kl-moves-card pl-explore">' +
      '<p class="pr-kicker">' + esc(kicker) + '</p><h2 class="pr-h">' + esc(title) + '</h2>' +
      '<ol class="kl-moves">' + names.map(function(m, i) {
        return '<li class="kl-move' + (i < active ? ' is-done' : (i === active ? ' is-now' : '')) + '">' +
          '<span class="kl-num">' + (i + 1) + '</span><span>' + esc(m) + '<small>' + esc(lines[i]) + '</small></span>' +
          (i < active ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('') + '</ol>' +
      '<p class="pr-small">Then straight into the ' + (run.grade >= 8 ? 'Seed Bank requests.' : (run.grade === 7 ? 'Signal Relays.' : 'Fynbos Garden puzzles.')) + '</p>' +
      botBlock(botText) + '</div>';
  }

  /** Keys while the scene is up; never inside a text field. */
  function onKeys(ctx, map) {
    function handler(event) {
      var t = event.target;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT')) {
        return;
      }
      var fn = map[event.key];
      if (fn && fn(event) !== false) {
        event.preventDefault();
      }
    }
    document.addEventListener('keydown', handler);
    ctx.onCleanup(function() {
      document.removeEventListener('keydown', handler);
    });
  }

  // ---------------------------------------------------------------------
  // Studio Blocks for the garden bot.

  var SHORT = {
    'dry-water': 'if dry: water',
    'wet-water': 'if wet: water',
    'dry-water-else-pick': 'if dry: water · else: pick',
    'dry-pick-else-water': 'if dry: pick · else: water',
    'dry-water-elif-ripe-pick': 'if dry: water · else if ripe: pick',
    'dry-and-nobee-water': 'if dry and no bee: water',
    'dry-or-nobee-water': 'if dry or no bee: water'
  };

  function kindOf(b) {
    return b.op === 'move' ? 'move' : (b.op === 'left' || b.op === 'right' ? 'turn' : (b.op === 'if' ? 'if' : b.op));
  }

  function blockText(b) {
    return b.op === 'if' ? (SHORT[b.rule] || 'if') : B().blockLabel(b);
  }

  function blockHtml(b, i, opts) {
    var o = opts || {};
    return '<li class="rt-block pl-block pl-block--' + kindOf(b) + (o.selected ? ' is-sel' : '') + '" data-i="' + i + '" data-op="' + b.op + '">' +
      '<span class="rt-bnum">' + (i + 1) + '</span>' + ART().icon(b.op === 'if' ? 'if' : (b.op === 'move' ? 'move' : b.op), 'rt-ico') +
      '<span class="rt-blabel">' + esc(blockText(b)) + '</span>' +
      (o.fixed ? '' : '<button type="button" class="rt-bx" data-del="' + i + '" aria-label="Remove block ' + (i + 1) + '">×</button>') + '</li>';
  }

  function paletteHtml(puzzle, n) {
    var tb = puzzle.toolbox;
    var out = '<div class="rt-palette pl-palette" id="plPalette">';
    out += '<button type="button" class="rt-chip pl-block--move" data-add="move" data-critical>' + ART().icon('move', 'rt-ico') + 'move</button>';
    out += '<button type="button" class="rt-chip pl-block--turn" data-add="left" data-critical>' + ART().icon('left', 'rt-ico') + 'turn left</button>';
    if (tb.moveN) {
      out += '<span class="rt-chip pl-block--move rt-chip--n"><button type="button" class="rt-nbtn" id="plNDown" aria-label="fewer steps">−</button>' +
        '<button type="button" class="rt-nmain" data-add="moveN" data-critical>' + ART().icon('move', 'rt-ico') + 'move <b id="plN">' + n + '</b></button>' +
        '<button type="button" class="rt-nbtn" id="plNUp" aria-label="more steps">+</button></span>';
    }
    out += '<button type="button" class="rt-chip pl-block--turn" data-add="right" data-critical>' + ART().icon('right', 'rt-ico') + 'turn right</button>' +
      '<button type="button" class="rt-chip pl-block--water" data-add="water" data-critical>' + ART().icon('water', 'rt-ico') + 'water</button>';
    if (tb.blocks.indexOf('pick') !== -1) {
      out += '<button type="button" class="rt-chip pl-block--pick" data-add="pick" data-critical>' + ART().icon('pick', 'rt-ico') + 'pick seeds</button>';
    }
    puzzle.rules.forEach(function(id) {
      out += '<button type="button" class="rt-chip pl-block--if pl-chip--rule" data-add="if:' + id + '" data-critical>' + ART().icon('if', 'rt-ico') +
        '<span>' + esc(SHORT[id]) + '</span></button>';
    });
    return out + '</div>';
  }

  function cellCentre(p) {
    return {x: p.x * ART().CELL + 20, y: p.y * ART().CELL + 20};
  }

  function placeBot(prefix, p, dir) {
    var d = document.getElementById(prefix + 'Bot');
    if (d) {
      var c = cellCentre(p);
      d.setAttribute('transform', 'translate(' + c.x + ' ' + c.y + ') rotate(' + ((dir - 1) * 90) + ')');
    }
  }

  function setTrace(prefix, points) {
    var s = points.map(function(p) {
      var c = cellCentre(p);
      return c.x + ',' + c.y;
    }).join(' ');
    [prefix + 'Trace', prefix + 'TraceHi'].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) {
        el.setAttribute('points', s);
      }
    });
  }

  /**
   * Animate one garden: the signal lights each block as it runs; beds
   * change as the bot waters or picks. done(result).
   */
  function animateGarden(ctx, puzzle, gi, program, opts, done) {
    var o = opts || {};
    var prefix = o.prefix || 'pl';
    var wrap = document.getElementById(o.wrap || 'plBoard');
    var listEl = o.list || null;
    var res = B().runGarden(puzzle, gi, program);
    var states = {};
    var pts = [{x: puzzle.level.start.x, y: puzzle.level.start.y}];
    var i = 0;
    var timer = 0;
    function paintBoard(fail) {
      wrap.innerHTML = ART().board(puzzle, {garden: gi, states: states, idPrefix: prefix, fail: fail, lit: o.lit}) +
        (o.extra ? o.extra() : '');
      if (o.afterPaint) {
        o.afterPaint();
      }
    }
    paintBoard('');
    placeBot(prefix, puzzle.level.start, puzzle.level.start.dir);
    function mark(block) {
      if (listEl) {
        listEl.querySelectorAll('.rt-block').forEach(function(li) {
          li.classList.toggle('is-run', li.getAttribute('data-i') === String(block));
        });
      }
    }
    function tick() {
      if (i >= res.trace.length) {
        if (listEl) {
          listEl.querySelectorAll('.rt-block').forEach(function(li) { li.classList.remove('is-run'); });
        }
        if (res.ok) {
          var tank = wrap.querySelector('.pl-tank');
          if (tank) {
            tank.classList.add('is-lit');
          }
        } else if (res.failAt === -1 && res.reason !== 'short') {
          var left = puzzle.beds.filter(function(b) {
            var k = b.x + ',' + b.y;
            return !res.done[k] && B().bedStates(puzzle, gi)[k] !== 'wet' && B().bedStates(puzzle, gi)[k] !== 'bee';
          })[0];
          if (left) {
            paintBoard(left.x + ',' + left.y);
            placeBot(prefix, res.at, res.at.dir);
            setTrace(prefix, pts);
          }
        }
        root.setTimeout(function() { done(res); }, wait(ctx, 160));
        return;
      }
      var t = res.trace[i++];
      mark(t.block);
      if (t.bump) {
        sfx('bonk');
        wrap.querySelector('.pl-board').classList.add('is-bump');
        var li = listEl && listEl.querySelector('.rt-block[data-i="' + t.block + '"]');
        if (li) {
          li.classList.add('is-stop');
        }
        root.setTimeout(function() { done(res); }, wait(ctx, 420));
        return;
      }
      if (t.act) {
        if (!t.fail) {
          states[t.bed] = t.act === 'water' ? 'watered' : 'picked';
        }
        paintBoard(t.fail ? (t.bed || (t.x + ',' + t.y)) : '');
        placeBot(prefix, t, t.dir);
        setTrace(prefix, pts);
        var fx = document.getElementById(prefix + 'Fx');
        if (fx) {
          fx.innerHTML = ART().splash(t.x, t.y, t.act);
        }
        sfx(t.fail ? 'bonk' : 'snap');
        if (t.fail) {
          var lf = listEl && listEl.querySelector('.rt-block[data-i="' + t.block + '"]');
          if (lf) {
            lf.classList.add('is-stop');
          }
          root.setTimeout(function() { done(res); }, wait(ctx, 480));
          return;
        }
      } else if (t.decide) {
        var dfx = document.getElementById(prefix + 'Fx');
        if (dfx) {
          var c = cellCentre(t);
          dfx.innerHTML = '<g class="pl-decide"><rect x="' + (c.x - 30) + '" y="' + (c.y - 44) + '" width="60" height="20" rx="8" fill="#0E8A7D" stroke="#241C35" stroke-width="2"/>' +
            '<text x="' + c.x + '" y="' + (c.y - 30) + '" text-anchor="middle" font-size="11" font-weight="800" fill="#FBF6EC" font-family="var(--f-display, sans-serif)">' +
            esc(t.state === 'bee' ? 'dry + bee' : (t.state || '?')) + '</text></g>';
        }
        sfx('tap');
        if (t.took === 'nothing') {
          timer = root.setTimeout(tick, wait(ctx, 260));
          return;
        }
      } else {
        placeBot(prefix, t, t.dir);
        var last = pts[pts.length - 1];
        if (last.x !== t.x || last.y !== t.y) {
          pts.push({x: t.x, y: t.y});
          setTrace(prefix, pts);
          sfx('tap');
        }
      }
      timer = root.setTimeout(tick, wait(ctx, o.speed || 200));
    }
    ctx.onCleanup(function() {
      root.clearTimeout(timer);
    });
    timer = root.setTimeout(tick, wait(ctx, 120));
    return res;
  }

  function gardenName(gi) {
    return 'Garden ' + String.fromCharCode(65 + gi);
  }

  function bedWords(puzzle, gi) {
    var g = puzzle.gardens[gi] || [];
    var keys = ['?', '!', '%'].filter(function(k) {
      return puzzle.beds.some(function(b) { return b.key === k; });
    });
    if (!keys.length) {
      return 'every bed dry';
    }
    return keys.map(function(k, i) {
      var st = g[i] || 'dry';
      return (keys.length > 1 ? 'ABC'.charAt(i) + ' ' : 'bed ') + (st === 'bee' ? 'dry + bee' : st);
    }).join(' · ');
  }

  // ---------------------------------------------------------------------
  // Arcade explore 1: be the comparators of a sorting network (never wrong).

  function setupSort(ctx) {
    var r = ensureRun(ctx);
    var start = B().networkPackets(r.seed);
    var values = start.slice();
    var k = 0;
    var done = [];
    var busy = false;
    var lines = ['At each check, the taller packet goes down.', 'Pick the rule that works in both gardens.'];
    var centre = '<div class="pr-card rt-boardcard pl-netcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Explore</span><b>Sorting machine · seed packets by height</b><span class="rt-readout" id="plReadout">Check 1 of 5</span></div>' +
      '<div class="rt-boardwrap pl-netwrap" id="plNet"></div></div>';
    var right = '<div class="pr-card pl-compcard">' +
      '<p class="pr-kicker">You are the checker</p>' +
      '<div class="pl-vs" id="plVs"></div>' +
      '<p class="pr-task" data-critical>Is the top packet taller? Then swap.</p>' +
      '<div class="pl-swaprow"><button type="button" class="pr-go pl-swap" id="plSwap" data-critical>Swap</button>' +
      '<button type="button" class="pr-back pl-keep" id="plKeep" data-critical>Keep</button></div>' +
      '<p class="pr-small">One rule, five times: <code>if top &gt; bottom → swap</code>. That rule is an algorithm: a step-by-step plan.</p>' +
      '<p class="pr-oops" id="plOops" role="status"></p></div>';
    shell(ctx, {title: 'Sorting machine', pips: pipsAt(0, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(0, 'Explore · Fynbos Garden', 'Sort the seed packets', lines, 'Shortest packet on top. Same rule at every check.'),
        centre, right, 'At each lit check: swap if the top packet is taller, keep if not · mistakes are purple and free');
    mountBot('point');

    function paint(out) {
      document.getElementById('plNet').innerHTML = ART().sortNet(values, out ? -1 : k, done, {out: out});
      var c = B().NETWORK[k] || [0, 1];
      document.getElementById('plVs').innerHTML = out ? '<b>Sorted</b>' :
        '<span class="pl-pk">' + values[c[0]] + '<small>cm · top</small></span><i>vs</i><span class="pl-pk">' + values[c[1]] + '<small>cm · bottom</small></span>';
      document.getElementById('plReadout').textContent = out ? 'Sorted in 3 rounds · one by one takes ' + B().oneByOne(4) + ' checks' :
          'Comparator ' + (k + 1) + ' of 5 · wires ' + (c[0] + 1) + ' and ' + (c[1] + 1);
    }
    paint();

    function decide(swap) {
      if (busy || k >= B().NETWORK.length) {
        return;
      }
      var c = B().NETWORK[k];
      var should = values[c[0]] > values[c[1]];
      if (swap !== should) {
        oops(ctx, should ? values[c[0]] + ' is taller than ' + values[c[1]] + ': swap them.' : values[c[0]] + ' is already shorter: keep them.', false);
        return;
      }
      clearOops();
      values = B().networkStep(values, k);
      done.push(k);
      k++;
      sfx(swap ? 'whoosh' : 'tap');
      r.score += 10;
      paintScore(ctx);
      if (k < B().NETWORK.length) {
        paint();
        return;
      }
      busy = true;
      paint(values.slice());
      pose('cheer');
      quip('Sorted. Now watch it sort a new bag all by itself.');
      // The same network, no help: a fresh shuffle sorts itself.
      var fresh = [75, 52, 34, 18];
      var res = B().runNetwork(fresh);
      var step = 0;
      function auto() {
        if (step >= res.steps.length) {
          document.getElementById('plNet').innerHTML = ART().sortNet(res.out, -1, [0, 1, 2, 3, 4], {out: res.out});
          document.getElementById('plReadout').textContent = 'Any order in, sorted out: 5 checks, 3 rounds';
          stamp(ctx.root.querySelector('.pl-netcard'), 'Sorted · 3 rounds');
          r.score += 40;
          paintScore(ctx);
          ctx.advance();
          return;
        }
        var s = res.steps[step];
        document.getElementById('plNet').innerHTML = ART().sortNet(s.after, s.k, res.steps.slice(0, step).map(function(x) { return x.k; }));
        step++;
        root.setTimeout(auto, wait(ctx, 380));
      }
      root.setTimeout(auto, wait(ctx, 700));
    }
    document.getElementById('plSwap').addEventListener('click', function() { decide(true); });
    document.getElementById('plKeep').addEventListener('click', function() { decide(false); });
  }

  // Arcade explore 2: one plan, two gardens. Which rule card works in both?

  function setupRule(ctx) {
    var r = ensureRun(ctx);
    var e = B().EXPLORE_RULE;
    var puzzle = B().exploreRulePuzzle();
    var busy = false;
    var lines = ['At each check, the taller packet goes down.', 'Pick the rule that works in both gardens.'];
    var centre = '<div class="pr-card rt-boardcard pl-twocard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Explore</span><b>One plan · two gardens</b><span class="rt-readout" id="plReadout">Same blocks run in both gardens.</span></div>' +
      '<div class="pl-twin">' + [0, 1].map(function(gi) {
        return '<div class="pl-twinbox"><p class="pl-twinhead"><b>' + gardenName(gi) + '</b><span>' + (gi ? 'the bed is wet' : 'the bed is dry') +
          '</span><em id="plTwin' + gi + '"></em></p><div class="pl-twinwrap" id="plTwinWrap' + gi + '">' +
          ART().board(puzzle, {garden: gi, idPrefix: 'plG' + gi}) + '</div></div>';
      }).join('') + '</div>' +
      '<ol class="pl-mini-prog" id="plMiniProg"></ol></div>';
    var right = '<div class="pr-card pl-cards">' +
      '<p class="pr-kicker">Rule cards</p>' +
      '<p class="pr-task" data-critical>Which card fills the gap so both gardens work?</p>' +
      '<div class="pl-rulecards">' + e.cards.map(function(c) {
        return '<button type="button" class="pl-rulecard' + (c.rule ? ' is-if' : '') + '" data-card="' + c.id + '" data-critical>' +
          ART().icon(c.rule ? 'if' : 'water', 'rt-ico') + '<span>' + esc(c.label) + '</span></button>';
      }).join('') + '</div>' +
      '<p class="pr-small">Water a wet protea and it drowns. Skip a dry one and it wilts.</p>' +
      '<p class="pr-oops" id="plOops" role="status"></p></div>';
    shell(ctx, {title: 'First rule', pips: pipsAt(1, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(1, 'Explore · Fynbos Garden', 'One rule, two gardens', lines, 'A plain plan fits one garden. A rule fits both.'),
        centre, right, 'Tap a rule card · it runs in Garden A and Garden B at once · the garden puzzles start straight after');
    mountBot('think');

    function paintProg(card) {
      var prog = card ? B().exploreRuleProgram(card) : [{op: 'move', n: 1}, {op: 'move', n: 1}, null, {op: 'move', n: 1}, {op: 'move', n: 1}];
      document.getElementById('plMiniProg').innerHTML = prog.map(function(b, i) {
        if (!b) {
          return '<li class="rt-block rt-block--gap"><span class="rt-bnum">' + (i + 1) + '</span><span class="rt-blabel">?</span></li>';
        }
        return blockHtml(b, i, {fixed: true});
      }).join('');
      return prog;
    }
    paintProg(null);

    ctx.root.querySelectorAll('[data-card]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (busy) {
          return;
        }
        busy = true;
        clearOops();
        var card = e.cards.filter(function(c) { return c.id === btn.getAttribute('data-card'); })[0];
        var prog = paintProg(card);
        var results = [];
        [0, 1].forEach(function(gi) {
          animateGarden(ctx, puzzle, gi, prog, {prefix: 'plG' + gi, wrap: 'plTwinWrap' + gi, list: gi === 0 ? document.getElementById('plMiniProg') : null,
            speed: 260}, function(res) {
            results[gi] = res;
            var em = document.getElementById('plTwin' + gi);
            em.textContent = res.ok ? '✓ works' : '↺ ' + (res.reason === 'soggy' ? 'too wet' : 'wilted');
            em.className = res.ok ? 'is-ok' : 'is-no';
            if (results.length === 2 && results[0] && results[1]) {
              finish(card, results);
            }
          });
        });
      });
    });

    function finish(card, results) {
      if (results[0].ok && results[1].ok) {
        r.score += 60;
        paintScore(ctx);
        pose('cheer');
        quip('if dry → water. One rule, every garden.');
        document.getElementById('plReadout').textContent = 'Both gardens tended by one plan.';
        stamp(ctx.root.querySelector('.pl-twocard'), 'Works in both');
        root.setTimeout(function() { ctx.finish(); }, wait(ctx, 600));
        return;
      }
      var bad = results[0].ok ? 1 : 0;
      oops(ctx, card.id === 'plain' ? 'Plain water drowns the wet bed in Garden B. Water only if it is dry.' :
          'if wet → water drowns Garden B and leaves Garden A thirsty. Flip the test.', false);
      document.getElementById('plReadout').textContent = gardenName(bad) + ' went wrong. Try another card.';
      root.setTimeout(function() {
        [0, 1].forEach(function(gi) {
          document.getElementById('plTwinWrap' + gi).innerHTML = ART().board(puzzle, {garden: gi, idPrefix: 'plG' + gi});
          document.getElementById('plTwin' + gi).textContent = '';
        });
        paintProg(null);
        busy = false;
      }, wait(ctx, 900));
    }
  }

  // ---------------------------------------------------------------------
  // Fynbos Garden bot puzzles (Grades 4–6).

  var TWIST_LABEL = {
    water: 'New: water the beds', turns: 'New: more turns', 'if': 'New: an if decision', 'move-n': 'New: move with a number',
    'if-else': 'New: if / else', 'two-decisions': 'New: two decisions', 'else-if': 'New: else if', and: 'New: and',
    'two-rules': 'New: two rules', 'if+turns': 'Overtime: if + bends', 'if-else+turns': 'Overtime: if/else + bends',
    'and+else-if': 'Overtime: and + else if'
  };

  function legendHtml(puzzle) {
    var A = ART();
    var C = A.CELL;
    var sv = function(inner) {
      return '<svg viewBox="0 0 ' + C + ' ' + C + '" aria-hidden="true">' + inner + '</svg>';
    };
    var seen = {};
    puzzle.gardens.forEach(function(g) {
      g.forEach(function(st) { seen[st] = 1; });
    });
    if (puzzle.beds.some(function(b) { return b.key === '*'; })) {
      seen.dry = 1;
    }
    var items = [['Garden bot (you)', sv('<g transform="translate(20 20)">' + A.bot() + '</g>')], ['Rain tank: goal', sv(A.tankArt(0, 0))]];
    ['dry', 'wet', 'ripe', 'bee'].forEach(function(st) {
      if (seen[st]) {
        items.push([B().BED_LABEL[st], sv(A.bedArt(0, 0, st, '*'))]);
      }
    });
    return '<ul class="rt-legend pl-legend">' + items.map(function(it) {
      return '<li>' + it[1] + '<span>' + esc(it[0]) + '</span></li>';
    }).join('') + '</ul>';
  }

  function setupGarden(ctx, index, overtime) {
    var r = ensureRun(ctx, overtime);
    var puzzle = overtime ? B().overtimeGarden(r.grade, r.seed) : r.gardens[index];
    var level = puzzle.level;
    var flow = flowNames(r.grade);
    live('Garden ' + (index + 1), index + 1, flow.length);
    var spec = B().GARDEN_GRADES[r.grade];
    var st = {program: [], sel: -1, n: 2, runs: 0, busy: false, done: false, peek: false, started: Date.now(), hint: -1, view: 0};
    var many = puzzle.gardens.length > 1;
    var left = '<div class="pr-card rt-task pl-task">' +
      '<p class="pr-kicker">Fynbos Garden · ' + (overtime ? 'overtime' : 'puzzle ' + (index + 1) + ' of 3') + '</p>' +
      '<h2 class="pr-h">' + esc(puzzle.name) + '</h2>' +
      '<p class="pr-task" data-critical>' + esc(puzzle.task) + '</p>' +
      '<span class="rt-twist">' + esc(TWIST_LABEL[puzzle.introduces] || 'New twist') + '</span>' +
      meters([{label: 'Par', id: 'plPar', value: puzzle.par + ' blocks'}, {label: 'Cap', id: 'plCap', value: puzzle.cap},
        {label: many ? 'Gardens' : 'Grid', id: 'plGrid', value: many ? puzzle.gardens.length + ' to pass' : level.w + '×' + level.h},
        {label: 'Runs', id: 'plRuns', value: '0'}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="plHint" data-critical>First wrong block · hint</button>' +
      '<p class="pr-oops" id="plOops" role="status"></p>' +
      legendHtml(puzzle) +
      botBlock(index === 0 ? 'Two routes work. The shorter one scores.' : (many ? 'One plan. Every garden.' : 'Par is a target, not a rule.')) + '</div>';
    var tabs = '<div class="pl-tabs" id="plTabs">' + puzzle.gardens.map(function(g, gi) {
      return '<button type="button" class="pl-tab' + (gi === 0 ? ' is-on' : '') + '" data-garden="' + gi + '"><b>' + (many ? gardenName(gi) : 'The garden') +
        '</b><span>' + esc(bedWords(puzzle, gi)) + '</span><em></em></button>';
    }).join('') + '</div>';
    var centre = '<div class="pr-card rt-boardcard pl-boardcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag pl-tag">' + esc(puzzle.name) + '</span><b>Gr ' + r.grade + ' · ' + level.w + '×' + level.h + '</b>' +
        '<span class="rt-readout" id="plReadout">' + (many ? 'Build one plan, then Run it in every garden.' : 'Build the plan, then Run.') + '</span>' +
        (spec.peek ? '<button type="button" class="pr-back rt-peekbtn" id="plPeek" aria-pressed="false" data-critical>Peek at the code</button>' : '') + '</div>' +
      tabs +
      '<div class="rt-boardwrap pl-boardwrap" id="plBoardWrap"><div class="pl-boardhost" id="plBoard">' + ART().board(puzzle, {garden: 0}) + '</div>' +
        (spec.peek ? '<pre class="rt-peek pl-peek" id="plPeekCode" hidden></pre>' : '') + '</div></div>';
    var right = '<div class="pr-card rt-blocks pl-blocks">' +
      '<p class="pr-kicker">Studio Blocks</p>' +
      paletteHtml(puzzle, st.n) +
      '<div class="rt-progwrap"><ol class="rt-program pl-program" id="plProgram"></ol><p class="rt-empty" id="plEmpty">Tap blocks to build the bot\'s plan.</p></div>' +
      '<div class="rt-count"><span>Blocks <b id="plCount">0</b> / ' + puzzle.cap + '</span><button type="button" class="pr-back rt-clear" id="plClear">Clear</button></div>' +
      '<button type="button" class="pr-go rt-run" id="plRun" data-critical>' + ART().icon('run', 'rt-ico') + (many ? 'Run in every garden' : 'Run') + '</button></div>';
    shell(ctx, {title: overtime ? 'Keep going' : 'Fynbos Garden', pips: pipsAt(overtime ? 0 : index, overtime ? 1 : flow.length),
      pipNames: overtime ? ['Overtime'] : flow, stats: stats()}, left, centre, right,
    'Tap blocks to add them · tap a block, then add after it · × removes · Enter runs · tap a garden tab to look at it');
    mountBot(index === 0 ? 'point' : 'think');
    var list = document.getElementById('plProgram');

    function showGarden(gi) {
      st.view = gi;
      document.getElementById('plBoard').innerHTML = ART().board(puzzle, {garden: gi});
      ctx.root.querySelectorAll('[data-garden]').forEach(function(t) {
        t.classList.toggle('is-on', Number(t.getAttribute('data-garden')) === gi);
      });
    }

    /**
     * Rows the two-column plan needs: an if block takes a whole row, and one
     * that lands in the right-hand column leaves a half-row gap first.
     */
    function rowsFor(program) {
      var rows = 0;
      var col = 0;
      program.forEach(function(b) {
        if (b.op === 'if') {
          rows += col === 1 ? 1 : 0;
          rows++;
          col = 0;
        } else if (col === 0) {
          rows++;
          col = 1;
        } else {
          col = 0;
        }
      });
      return rows;
    }

    /** Keep the whole plan visible: shrink the block height only when it would not fit. */
    function fitProgram() {
      var wrap = list.parentElement;
      var rows = rowsFor(st.program);
      var gap = 4;
      var room = wrap.clientHeight - 16;
      var h = rows ? Math.floor((room - (rows - 1) * gap) / rows) : 26;
      h = Math.max(18, Math.min(26, h));
      list.style.setProperty('--pl-bh', h + 'px');
      list.classList.toggle('is-tight', h < 24);
    }

    function paint() {
      list.innerHTML = st.program.map(function(b, i) {
        return blockHtml(b, i, {selected: i === st.sel});
      }).join('');
      list.classList.add('is-two');
      fitProgram();
      document.getElementById('plEmpty').hidden = st.program.length > 0;
      document.getElementById('plCount').textContent = String(st.program.length);
      var full = st.program.length >= puzzle.cap;
      ctx.root.querySelectorAll('[data-add]').forEach(function(b) {
        b.disabled = full;
      });
      ctx.root.querySelector('.rt-count').classList.toggle('is-full', full);
      var nEl = document.getElementById('plN');
      if (nEl) {
        nEl.textContent = String(st.n);
      }
      var peek = document.getElementById('plPeekCode');
      if (peek) {
        var code = B().peekCode(st.program);
        peek.textContent = '// Read-only: your blocks as JavaScript\n' + (code.length ? code.join('\n') : '// (no blocks yet)');
      }
      if (st.hint >= 0) {
        var li = list.querySelector('.rt-block[data-i="' + st.hint + '"]');
        if (li) {
          li.classList.add('is-hint');
        }
      }
    }

    function add(kind) {
      if (st.busy || st.done || st.program.length >= puzzle.cap) {
        return;
      }
      var b;
      if (kind.indexOf('if:') === 0) {
        b = {op: 'if', rule: kind.slice(3)};
      } else if (kind === 'moveN') {
        b = {op: 'move', n: st.n};
      } else if (kind === 'move') {
        b = {op: 'move', n: 1};
      } else {
        b = {op: kind};
      }
      var at = st.sel >= 0 ? st.sel + 1 : st.program.length;
      st.program.splice(at, 0, b);
      st.sel = st.sel >= 0 ? at : -1;
      st.hint = -1;
      sfx('tap');
      clearOops();
      paint();
    }

    ctx.root.querySelectorAll('[data-add]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        add(btn.getAttribute('data-add'));
      });
    });
    var nUp = document.getElementById('plNUp');
    if (nUp) {
      nUp.addEventListener('click', function() {
        st.n = Math.min(9, st.n + 1);
        paint();
      });
      document.getElementById('plNDown').addEventListener('click', function() {
        st.n = Math.max(2, st.n - 1);
        paint();
      });
    }
    ctx.root.querySelectorAll('[data-garden]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (!st.busy) {
          showGarden(Number(btn.getAttribute('data-garden')));
        }
      });
    });
    list.addEventListener('click', function(ev) {
      if (st.busy || st.done) {
        return;
      }
      var del = ev.target.closest && ev.target.closest('[data-del]');
      if (del) {
        st.program.splice(Number(del.getAttribute('data-del')), 1);
        st.sel = -1;
        st.hint = -1;
        paint();
        return;
      }
      var li = ev.target.closest && ev.target.closest('.rt-block');
      if (li) {
        var i = Number(li.getAttribute('data-i'));
        st.sel = st.sel === i ? -1 : i;
        paint();
      }
    });
    document.getElementById('plClear').addEventListener('click', function() {
      if (st.busy || st.done) {
        return;
      }
      st.program = [];
      st.sel = -1;
      st.hint = -1;
      paint();
    });
    var peekBtn = document.getElementById('plPeek');
    if (peekBtn) {
      peekBtn.addEventListener('click', function() {
        st.peek = !st.peek;
        peekBtn.setAttribute('aria-pressed', st.peek ? 'true' : 'false');
        document.getElementById('plPeekCode').hidden = !st.peek;
        if (st.peek) {
          quip('An if block is an if statement: the same decision in JavaScript.');
        }
      });
    }
    document.getElementById('plHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      var h = B().gardenHint(puzzle, st.program);
      r.hints++;
      ctx.useHint();
      st.hint = h.index >= 0 && h.index < st.program.length ? h.index : -1;
      paint();
      if (h.garden >= 0) {
        showGarden(h.garden);
      }
      quip(h.index < 0 ? 'Every garden passes. Run it.' : (h.index < st.program.length ?
          'Block ' + (h.index + 1) + (h.garden > 0 ? ' goes wrong in ' + gardenName(h.garden) : ' goes wrong') + '. Try ' + blockText(h.want) + '.' :
          'So far so good. Next: ' + blockText(h.want) + '.'));
      pose('point');
    });

    function resetTabs() {
      ctx.root.querySelectorAll('[data-garden] em').forEach(function(em) {
        em.textContent = '';
        em.className = '';
      });
    }

    function runIt() {
      if (st.busy || st.done) {
        return;
      }
      if (!st.program.length) {
        oops(ctx, 'Add some blocks first.', false);
        return;
      }
      st.busy = true;
      st.runs++;
      r.runs++;
      document.getElementById('plRuns').textContent = String(st.runs);
      list.querySelectorAll('.is-stop').forEach(function(li) { li.classList.remove('is-stop'); });
      clearOops();
      resetTabs();
      var gi = 0;
      function next() {
        showGarden(gi);
        document.getElementById('plReadout').textContent = many ? 'Running in ' + gardenName(gi) + '…' : 'Running…';
        animateGarden(ctx, puzzle, gi, st.program, {list: list}, function(res) {
          var em = ctx.root.querySelector('[data-garden="' + gi + '"] em');
          if (em) {
            em.textContent = res.ok ? '✓' : '↺';
            em.className = res.ok ? 'is-ok' : 'is-no';
          }
          if (res.ok && gi < puzzle.gardens.length - 1) {
            gi++;
            root.setTimeout(next, wait(ctx, 260));
            return;
          }
          if (res.ok) {
            win();
            return;
          }
          fail(res, gi);
        });
      }
      next();
    }

    function win() {
      st.done = true;
      var blocks = st.program.length;
      var score = B().gardenScore(puzzle.par, blocks, st.runs);
      r.score += score;
      paintScore(ctx);
      ctx.recordAttempt(true);
      var result = {id: puzzle.id, introduces: puzzle.introduces, par: puzzle.par, cap: puzzle.cap, blocks: blocks, runs: st.runs,
        gardens: puzzle.gardens.length, decisions: puzzle.decisions, variant: puzzle.variant, mirror: puzzle.mirror, score: score,
        sec: Math.round((Date.now() - st.started) / 1000), used: B().blocksUsed(st.program)};
      if (!overtime) {
        r.results[index] = result;
      }
      saveGardenBest(result);
      pose('cheer');
      var under = blocks <= puzzle.par;
      quip(under ? 'At par. The shortest plan.' : 'It works. Par is ' + puzzle.par + ' if you want a shorter plan.');
      document.getElementById('plReadout').textContent = (many ? 'Every garden tended' : 'Garden tended') + ' in ' + blocks + ' blocks' + (under ? ' · par!' : '.');
      stamp(ctx.root.querySelector('.pl-boardcard'), under ? 'Par · ' + blocks + ' blocks' : 'Tended · ' + blocks + ' blocks');
      if (overtime) {
        if (root.ThinkaBonus && ThinkaBonus.recordRound) {
          ThinkaBonus.recordRound('t1w6', true);
        }
        root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
        return;
      }
      ctx.advance();
    }

    function fail(res, gi) {
      document.getElementById('plReadout').textContent = (many ? gardenName(gi) + ': ' : '') +
          (res.failAt >= 0 ? 'the signal stopped at block ' + (res.failAt + 1) + '.' : res.text);
      oops(ctx, (many ? gardenName(gi) + ': ' : '') + res.text);
      root.setTimeout(function() {
        st.busy = false;
      }, wait(ctx, 700));
    }

    document.getElementById('plRun').addEventListener('click', runIt);
    onKeys(ctx, {
      Enter: function() { runIt(); },
      Delete: function() {
        if (st.busy || st.done || !st.program.length) {
          return;
        }
        st.program.splice(st.sel >= 0 ? st.sel : st.program.length - 1, 1);
        st.sel = -1;
        paint();
      },
      Escape: function() {
        st.sel = -1;
        paint();
      }
    });
    paint();
  }

  function saveGardenBest(result) {
    var best = readJson('thinkaBest_planner');
    var prev = best[result.id] || {};
    best[result.id] = {blocks: prev.blocks ? Math.min(prev.blocks, result.blocks) : result.blocks, par: result.par,
      score: Math.max(Number(prev.score) || 0, result.score), at: nowSec()};
    writeJson('thinkaBest_planner', best);
  }

  // ---------------------------------------------------------------------
  // Signal Relays with jumps (Grade 7). The W5 station, run once from the
  // top: a JUMP back to a label is what makes it repeat.

  var OP_HELP = {
    IN: 'next packet → hands',
    OUT: 'hands → outbox',
    COPYTO: 'hands → pad n',
    COPYFROM: 'pad n → hands',
    ADD: 'hands + pad n',
    SUB: 'hands − pad n',
    JUMP: 'go to label a',
    JUMPZ: 'go to a if hands = 0',
    JUMPN: 'go to a if hands < 0'
  };

  /** Animate a jump relay's trace on the W5 station; the gutter follows the line. */
  function playJump(ctx, puzzle, parsed, done, opts) {
    var o = opts || {};
    var res = B().runJump(parsed, puzzle.inbox, puzzle.pads);
    var trace = res.trace;
    var i = 0;
    var timer = 0;
    var host = document.getElementById('plStation');
    function paint(t) {
      var at = 'in';
      if (t) {
        at = t.op === 'IN' ? 'in' : (t.op === 'OUT' ? 'out' : (t.slot !== undefined ? t.slot : 1));
      }
      host.innerHTML = RART().relayStation({inbox: t ? puzzle.inbox.slice(puzzle.inbox.length - t.inbox) : puzzle.inbox,
        outbox: t ? t.outbox : [], pads: t ? t.pads : puzzle.pads, hand: t ? t.hand : null, at: at,
        flash: t && t.slot !== undefined ? t.slot : -1, error: t && t.error ? t.error : '', wrongOut: o.wrongOut});
      if (o.gutter) {
        o.gutter(t);
      }
    }
    function tick() {
      if (i >= trace.length) {
        done(res);
        return;
      }
      var t = trace[i++];
      paint(t);
      sfx(t.op === 'OUT' ? 'snap' : (t.jumped ? 'whoosh' : 'tap'));
      if (t.error) {
        root.setTimeout(function() { done(res); }, wait(ctx, 500));
        return;
      }
      timer = root.setTimeout(tick, wait(ctx, o.speed || 150));
    }
    ctx.onCleanup(function() {
      root.clearTimeout(timer);
    });
    paint(null);
    timer = root.setTimeout(tick, wait(ctx, 200));
    return res;
  }

  function setupRelay(ctx, index, overtime) {
    var r = ensureRun(ctx, overtime);
    var puzzle = overtime ? B().overtimeJump(r.grade, r.seed) : r.relays[index];
    var flow = flowNames(r.grade);
    live('Relay ' + (index + 1), index + 1, flow.length);
    var st = {runs: 0, busy: false, done: false, started: Date.now()};
    var slots = puzzle.ops.some(function(op) { return B().JUMP_SLOT[op]; });
    var left = '<div class="pr-card rt-task pl-relaytask">' +
      '<p class="pr-kicker">Signal Relays · ' + (overtime ? 'overtime' : 'relay ' + (index + 1) + ' of 3') + '</p>' +
      '<h2 class="pr-h">' + esc(puzzle.name) + '</h2>' +
      '<p class="pr-task" data-critical>' + esc(puzzle.task) + '</p>' +
      '<span class="rt-twist">' + esc({jumpz: 'New: JUMPZ', jumpn: 'New: JUMPN', 'loop-back': 'New: a loop inside the loop',
        'jumpz+add': 'Overtime: a total and a stop sign'}[puzzle.introduces] || 'New twist') + '</span>' +
      meters([{label: 'Line target', id: 'plSizePar', value: puzzle.sizePar}, {label: 'Step target', id: 'plSpeedPar', value: puzzle.speedPar},
        {label: 'Line limit', id: 'plCap', value: puzzle.cap}, {label: 'Runs', id: 'plRuns', value: '0'}]) +
      '<ul class="rt-ops pl-ops">' + puzzle.ops.map(function(op) {
        return '<li><b>' + op + (B().JUMP_SLOT[op] ? ' n' : (B().JUMP_TARGET[op] ? ' a' : '')) + '</b>' + esc(OP_HELP[op]) + '</li>';
      }).join('') + '</ul>' +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="plHint" data-critical>First wrong line · hint</button>' +
      '<p class="pr-oops" id="plOops" role="status"></p>' +
      botBlock(index === 0 ? 'This week the station runs your program once. JUMP back to repeat.' : 'Labels end with a colon. JUMP goes there.') + '</div>';
    var centre = '<div class="pr-card rt-stationcard pl-stationcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">' + esc(puzzle.name) + '</span><b>' + puzzle.inbox.length + ' packets in · ' +
        puzzle.expected.length + ' out</b><span class="rt-readout" id="plReadout">Write the program, then Run.</span></div>' +
      '<div class="rt-stationwrap" id="plStation">' + RART().relayStation({inbox: puzzle.inbox, outbox: [], pads: puzzle.pads, hand: null, at: 'in'}) + '</div>' +
      '<div class="rt-want"><span>Wanted outbox</span>' + puzzle.expected.map(function(v) { return '<i>' + v + '</i>'; }).join('') + '</div></div>';
    var right = '<div class="pr-card rt-console-card pl-relayconsole">' +
      '<p class="pr-kicker">Signal Console · relay.sig</p>' +
      '<div class="rt-editor"><ol class="rt-gutter" id="plGutter"></ol>' +
        '<textarea id="plCode" class="rt-textarea" spellcheck="false" autocomplete="off" autocapitalize="off" data-critical aria-label="Relay program">' +
        esc(puzzle.starter) + '</textarea></div>' +
      '<div class="rt-opbar">' + puzzle.ops.map(function(op) {
        return '<button type="button" class="rt-opbtn' + (B().JUMP_TARGET[op] ? ' pl-opjump' : '') + '" data-op="' + op + '">' + op + '</button>';
      }).join('') + '<button type="button" class="rt-opbtn pl-oplabel" data-op="label">label:</button></div>' +
      '<div class="rt-opbar pl-pickrow">' + (slots ? '<span class="rt-padpick">pad ' + [0, 1, 2].map(function(p) {
        return '<button type="button" class="rt-padbtn' + (p === 0 ? ' is-on' : '') + '" data-pad="' + p + '">' + p + '</button>';
      }).join('') + '</span>' : '') + '<span class="rt-padpick">label ' + B().JUMP_LABELS.map(function(l, k) {
        return '<button type="button" class="rt-padbtn pl-labbtn' + (k === 0 ? ' is-on' : '') + '" data-lab="' + l + '">' + l + '</button>';
      }).join('') + '</span></div>' +
      '<div class="rt-count"><span>Lines <b id="plCount">0</b> / ' + puzzle.cap + '</span><span id="plErr" class="rt-err"></span></div>' +
      '<button type="button" class="pr-go rt-run" id="plRun" data-critical>' + ART().icon('run', 'rt-ico') + 'Run the relay</button></div>';
    shell(ctx, {title: overtime ? 'Keep going' : 'Signal Relays', pips: pipsAt(overtime ? 0 : index, overtime ? 1 : flow.length),
      pipNames: overtime ? ['Overtime'] : flow, stats: stats()}, left, centre, right,
    'One instruction per line · a label is a word and a colon (top:) · JUMP top goes back there · labels don\'t count as lines');
    mountBot(index === 0 ? 'wave' : 'think');
    var code = document.getElementById('plCode');
    var gutter = document.getElementById('plGutter');
    var pad = 0;
    var lab = B().JUMP_LABELS[0];
    var hintLine = -1;

    function parsed() {
      return B().parseJump(code.value, puzzle.ops);
    }

    function paintGutter(t, errLine) {
      var lines = code.value.split('\n');
      gutter.innerHTML = lines.map(function(line, i) {
        var cls = '';
        if (t && t.line === i) {
          cls = t.error ? ' is-stop' : ' is-run';
        }
        if (errLine === i) {
          cls = ' is-stop';
        }
        if (hintLine === i) {
          cls += ' is-hint';
        }
        return '<li class="' + cls + '">' + (i + 1) + '</li>';
      }).join('');
      gutter.scrollTop = code.scrollTop;
    }

    function refresh() {
      var p = parsed();
      document.getElementById('plCount').textContent = String(p.program.length);
      ctx.root.querySelector('.rt-count').classList.toggle('is-full', p.program.length > puzzle.cap);
      document.getElementById('plErr').textContent = p.errors.length ? 'Line ' + (p.errors[0].line + 1) + ': ' + p.errors[0].text : '';
      paintGutter(null, p.errors.length ? p.errors[0].line : -1);
    }

    code.addEventListener('input', function() {
      hintLine = -1;
      refresh();
    });
    code.addEventListener('scroll', function() {
      gutter.scrollTop = code.scrollTop;
    });
    ctx.root.querySelectorAll('[data-op]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (st.busy || st.done) {
          return;
        }
        var op = btn.getAttribute('data-op');
        var text = op === 'label' ? lab + ':' : op + (B().JUMP_SLOT[op] ? ' ' + pad : (B().JUMP_TARGET[op] ? ' ' + lab : ''));
        // Insert at the caret's line (after it), so a JUMP can land inside the loop.
        var v = code.value;
        var at = code.selectionStart === code.selectionEnd && code.selectionStart > 0 ? code.selectionStart : v.length;
        var lineEnd = v.indexOf('\n', at);
        if (document.activeElement !== code || lineEnd === -1) {
          v = v.replace(/\s+$/, '');
          code.value = (v ? v + '\n' : '') + text + '\n';
          at = code.value.length;
        } else {
          var before = v.slice(0, lineEnd);
          var blank = /(^|\n)[ \t]*$/.test(before);
          code.value = before + (blank ? '' : '\n') + text + v.slice(lineEnd);
          at = before.length + (blank ? 0 : 1) + text.length;
        }
        code.focus();
        code.setSelectionRange(at, at);
        sfx('tap');
        refresh();
      });
    });
    ctx.root.querySelectorAll('[data-pad]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        pad = Number(btn.getAttribute('data-pad'));
        ctx.root.querySelectorAll('[data-pad]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
      });
    });
    ctx.root.querySelectorAll('[data-lab]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        lab = btn.getAttribute('data-lab');
        ctx.root.querySelectorAll('[data-lab]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
      });
    });
    document.getElementById('plHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      var h = B().jumpHint(puzzle, parsed());
      r.hints++;
      ctx.useHint();
      hintLine = h.line;
      paintGutter(null, -1);
      quip(h.index < 0 ? 'Every line matches a clean solution. Run it.' : (h.line >= 0 ? 'Line ' + (h.line + 1) + ': try ' + h.want + '.' :
          'So far so good. Next: ' + h.want + '.'));
      pose('point');
    });

    function runIt() {
      if (st.busy || st.done) {
        return;
      }
      var p = parsed();
      clearOops();
      if (p.errors.length) {
        oops(ctx, 'Line ' + (p.errors[0].line + 1) + ': ' + p.errors[0].text, false);
        return;
      }
      if (!p.program.length) {
        oops(ctx, 'Write the program first: one instruction per line.', false);
        return;
      }
      if (p.program.length > puzzle.cap) {
        oops(ctx, p.program.length + ' lines is over the limit of ' + puzzle.cap + '. Remove a line.', false);
        return;
      }
      st.busy = true;
      st.runs++;
      r.runs++;
      document.getElementById('plRuns').textContent = String(st.runs);
      document.getElementById('plReadout').textContent = 'Running…';
      code.readOnly = true;
      var check = B().jumpCheck(puzzle, p, r.seed);
      playJump(ctx, puzzle, p, function(res) {
        code.readOnly = false;
        if (check.ok) {
          st.done = true;
          var score = B().jumpScore(puzzle, check.size, check.steps);
          r.score += score;
          paintScore(ctx);
          ctx.recordAttempt(true);
          var result = {id: puzzle.id, introduces: puzzle.introduces, size: check.size, steps: check.steps, sizePar: puzzle.sizePar,
            speedPar: puzzle.speedPar, cap: puzzle.cap, runs: st.runs, score: score, sec: Math.round((Date.now() - st.started) / 1000)};
          if (!overtime) {
            r.results[index] = result;
          }
          saveRelayBest(puzzle, result);
          var atPar = check.size <= puzzle.sizePar;
          pose('cheer');
          quip(atPar ? 'Line target met. Lean relay.' : 'Delivered. The line target is ' + puzzle.sizePar + '.');
          document.getElementById('plReadout').textContent = 'Outbox matches · size ' + check.size + ' · ' + check.steps + ' steps.';
          stamp(ctx.root.querySelector('.pl-stationcard'), 'Size ' + check.size + ' · speed ' + check.steps);
          if (overtime) {
            if (root.ThinkaBonus && ThinkaBonus.recordRound) {
              ThinkaBonus.recordRound('t1w6', true);
            }
            root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
            return;
          }
          ctx.advance();
          return;
        }
        var why = check.error || res.error || 'The outbox doesn\'t match.';
        document.getElementById('plReadout').textContent = why;
        oops(ctx, why);
        st.busy = false;
      }, {gutter: function(t) { paintGutter(t, -1); }, wrongOut: check.firstWrong});
    }
    document.getElementById('plRun').addEventListener('click', runIt);
    refresh();
  }

  function saveRelayBest(puzzle, result) {
    var key = 'thinkaBest_relay_' + puzzle.id;
    var best = readJson(key);
    writeJson(key, {
      size: best.size ? Math.min(best.size, result.size) : result.size,
      steps: best.steps ? Math.min(best.steps, result.steps) : result.steps,
      sizePar: puzzle.sizePar,
      speedPar: puzzle.speedPar,
      grade: run.grade,
      week: 6,
      at: nowSec()
    });
  }

  // ---------------------------------------------------------------------
  // Studio explore 1: linear search on an unsorted shelf (never wrong).

  function setupLinear(ctx) {
    var r = ensureRun(ctx);
    var shelf = B().searchShelf(r.seed);
    var looks = 0;
    var open = {};
    var found = false;
    var lines = ['Find one seed on an unsorted shelf.', 'Halve a sorted shelf each look.'];
    var centre = '<div class="pr-card rt-boardcard pl-shelfcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Explore</span><b>Seed Bank · unsorted shelf · 16 drawers</b><span class="rt-readout" id="plReadout">Looks: 0</span></div>' +
      '<div class="pl-drawers pl-drawers--4" id="plDrawers">' + shelf.linear.map(function(rec, i) {
        return '<button type="button" class="pl-drawer" data-drawer="' + i + '" data-critical><span class="pl-dnum">#' + rec.id + '</span><b>?</b></button>';
      }).join('') + '</div></div>';
    var right = '<div class="pr-card pl-searchside">' +
      '<p class="pr-kicker">Customer card</p>' +
      '<div class="pl-request"><span class="pl-req-ico">' + ART().icon('search', 'rt-ico') + '</span><p>One <b>' + esc(shelf.target) + '</b> packet, please.</p></div>' +
      '<p class="pr-task" data-critical>Open drawers until you find it.</p>' +
      meters([{label: 'Looks', id: 'plLooks', value: '0'}, {label: 'Worst case', id: 'plWorst', value: '16'}]) +
      '<p class="pr-small">No order means no clues: every drawer might be the one. That is <b>linear search</b>.</p></div>';
    shell(ctx, {title: 'Linear search', pips: pipsAt(0, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(0, 'Explore · Seed Bank', 'Search the shelf', lines, 'Unsorted shelf. Start anywhere.'),
        centre, right, 'Tap a drawer to look inside · count your looks · the binary search comes next');
    mountBot('think');
    ctx.root.querySelectorAll('[data-drawer]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var i = Number(btn.getAttribute('data-drawer'));
        if (found || open[i]) {
          return;
        }
        open[i] = 1;
        looks++;
        var rec = shelf.linear[i];
        btn.classList.add('is-open');
        btn.querySelector('b').textContent = rec.species;
        document.getElementById('plLooks').textContent = String(looks);
        document.getElementById('plReadout').textContent = 'Looks: ' + looks;
        sfx('tap');
        if (rec.species === shelf.target) {
          found = true;
          btn.classList.add('is-found');
          r.score += 50;
          paintScore(ctx);
          pose('cheer');
          quip(looks + ' looks this time. Unlucky days, it takes all 16.');
          stamp(ctx.root.querySelector('.pl-shelfcard'), 'Found in ' + looks + ' looks');
          ctx.advance();
        }
      });
    });
  }

  // Studio explore 2: binary search on a sorted shelf (Higher/Lower).

  function setupBinary(ctx) {
    var r = ensureRun(ctx);
    var shelf = B().searchShelf(r.seed);
    var target = -1;
    shelf.sorted.forEach(function(d, i) {
      if (d.height_cm === shelf.find) {
        target = i;
      }
    });
    var lo = 0;
    var hi = shelf.sorted.length - 1;
    var looks = 0;
    var found = false;
    var lines = ['Find one seed on an unsorted shelf.', 'Halve a sorted shelf each look.'];
    var centre = '<div class="pr-card rt-boardcard pl-shelfcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Explore</span><b>Sorted by height_cm · 32 drawers</b><span class="rt-readout" id="plReadout">Still possible: 32</span></div>' +
      '<div class="pl-drawers pl-drawers--16" id="plDrawers">' + shelf.sorted.map(function(d, i) {
        return '<button type="button" class="pl-drawer pl-drawer--slim" data-drawer="' + i + '" data-critical><span class="pl-dnum">' + (i + 1) + '</span><b>?</b></button>';
      }).join('') + '</div>' +
      '<div class="pl-ruler"><span>shortest</span><i></i><span>tallest</span></div></div>';
    var right = '<div class="pr-card pl-searchside">' +
      '<p class="pr-kicker">Customer card</p>' +
      '<div class="pl-request"><span class="pl-req-ico">' + ART().icon('sort', 'rt-ico') + '</span><p>The packet that is exactly <b>' + shelf.find + ' cm</b>.</p></div>' +
      '<p class="pr-task" data-critical>Open the middle drawer, then halve.</p>' +
      meters([{label: 'Looks', id: 'plLooks', value: '0'}, {label: 'Worst case', id: 'plWorst', value: String(shelf.worstBinary)}]) +
      '<p class="pr-small">Each look tells you <b>taller</b> or <b>shorter</b>, so half the shelf is gone. 32 → 16 → 8 → 4 → 2 → 1.</p>' +
      '<p class="pr-oops" id="plOops" role="status"></p></div>';
    shell(ctx, {title: 'Binary search', pips: pipsAt(1, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(1, 'Explore · Seed Bank', 'Halve the shelf', lines, 'Sorted data lets you skip half of it.'),
        centre, right, 'Tap a drawer: it says taller or shorter · the greyed half is ruled out · the ' +
        (r.grade >= 8 ? 'Seed Bank requests' : 'Signal Relays') + ' start straight after');
    mountBot('point');

    function paint() {
      ctx.root.querySelectorAll('[data-drawer]').forEach(function(btn) {
        var i = Number(btn.getAttribute('data-drawer'));
        btn.classList.toggle('is-out', i < lo || i > hi);
      });
      document.getElementById('plReadout').textContent = found ? 'Found it' : 'Still possible: ' + (hi - lo + 1);
    }

    ctx.root.querySelectorAll('[data-drawer]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var i = Number(btn.getAttribute('data-drawer'));
        if (found || i < lo || i > hi) {
          return;
        }
        looks++;
        btn.querySelector('b').textContent = shelf.sorted[i].height_cm;
        btn.classList.add('is-open');
        var nx = B().narrow(lo, hi, i, target);
        document.getElementById('plLooks').textContent = String(looks);
        sfx('tap');
        if (nx.found) {
          found = true;
          btn.classList.add('is-found');
          paint();
          r.score += 60;
          paintScore(ctx);
          pose('cheer');
          quip(looks <= shelf.worstBinary ? looks + ' looks. Linear could need 32.' : 'Found. Middle first gets it in ' + shelf.worstBinary + ' looks or fewer.');
          stamp(ctx.root.querySelector('.pl-shelfcard'), 'Binary search · ' + looks + ' looks');
          root.setTimeout(function() { ctx.finish(); }, wait(ctx, 700));
          return;
        }
        var mid = Math.floor((lo + hi) / 2);
        if (Math.abs(i - mid) > 2 && hi - lo > 4) {
          oops(ctx, 'That works, but the middle drawer (' + (mid + 1) + ') rules out the most.', false);
        } else {
          clearOops();
        }
        lo = nx.lo;
        hi = nx.hi;
        quip(nx.hint === 'taller' ? shelf.sorted[i].height_cm + ' cm is too short: look further along.' : shelf.sorted[i].height_cm + ' cm is too tall: look further back.');
        paint();
      });
    });
    paint();
  }

  // ---------------------------------------------------------------------
  // Seed Bank (Grades 7–9). Gr 8–9 run it inside Signal OS as the CAT Desk.

  var PAGE = 10;

  function sqlOf(q) {
    var where = (q.where || []).filter(function(c) { return c.field; }).map(function(c) {
      var f = B().fieldOf(c.field);
      var v = String(c.value || '');
      var quote = function(x) {
        return f && (f.type === 'Number' || f.type === 'AutoNumber' || f.type === 'Yes/No') ? x : "'" + x + "'";
      };
      if (c.op === 'one of') {
        return c.field + ' IN (' + v.split(/\s*,\s*/).map(quote).join(', ') + ')';
      }
      if (c.op === 'between') {
        var p = B().splitRange(f, v);
        return c.field + ' BETWEEN ' + quote(p[0] || '') + ' AND ' + quote(p[1] || '');
      }
      if (c.op === 'contains') {
        return c.field + " LIKE '%" + v + "%'";
      }
      return c.field + ' ' + c.op + ' ' + quote(v);
    });
    return 'SELECT ' + (q.count ? 'COUNT(*)' : '*') + ' FROM seeds' + (where.length ? ' WHERE ' + where.join(' ' + (q.join || 'AND') + ' ') : '') +
      (q.sort && q.sort.field ? ' ORDER BY ' + q.sort.field + ' ' + (q.sort.dir === 'desc' ? 'DESC' : 'ASC') : '') + ';';
  }

  function cellText(rec, f) {
    var v = rec[f.id];
    if (f.type === 'Yes/No') {
      return v ? 'Yes' : 'No';
    }
    return String(v);
  }

  function typeBadge(t) {
    return {'Text': 'Aa', 'Number': '#', 'Yes/No': 'Y/N', 'Date': 'Date', 'AutoNumber': 'Key'}[t] || t;
  }

  function tableHtml(rows, page, opts) {
    var o = opts || {};
    var F = B().FIELDS;
    var slice = rows.slice(page * PAGE, page * PAGE + PAGE);
    var head = '<tr>' + F.map(function(f) {
      return '<th class="pl-col-' + f.id + '"><span>' + (f.key ? ART().icon('key', 'pl-keyico') : '') + esc(f.label) + '</span><i>' + typeBadge(f.type) + '</i></th>';
    }).join('') + '</tr>';
    var body = slice.map(function(rec) {
      var cls = (o.extra || []).indexOf(rec.id) !== -1 ? ' class="is-odd"' : '';
      return '<tr data-rec="' + rec.id + '"' + cls + '>' + F.map(function(f) {
        return '<td class="pl-col-' + f.id + (f.type === 'Number' || f.type === 'AutoNumber' ? ' is-num' : '') + '">' + esc(cellText(rec, f)) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    var empty = PAGE - slice.length;
    for (var i = 0; i < empty; i++) {
      body += '<tr class="is-blank">' + F.map(function() { return '<td></td>'; }).join('') + '</tr>';
    }
    return '<table class="pl-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>';
  }

  function designHtml(spec, answers) {
    var F = B().FIELDS;
    var rows = F.map(function(f) {
      return '<tr><td>' + (f.key ? ART().icon('key', 'pl-keyico') : '') + '<code>' + esc(f.label) + '</code></td><td><b>' + esc(f.type) + '</b></td><td>' +
        esc(f.note || {Text: 'Words', Number: 'Can be compared and summed', 'Yes/No': 'Only two values', Date: 'A calendar day'}[f.type] || '') + '</td></tr>';
    });
    (spec ? spec.cards : []).filter(function(c) { return c.kind === 'type'; }).forEach(function(c) {
      var a = answers && answers[c.id];
      rows.push('<tr class="pl-newfield' + (a ? ' is-set' : '') + '" data-newfield="' + c.id + '"><td><code>' + esc(c.field) + '</code></td><td><b>' +
        (a ? esc(a) : '?') + '</b></td><td>New field · e.g. ' + esc(c.example) + '</td></tr>');
    });
    return '<table class="pl-table pl-design"><thead><tr><th>Field name</th><th>Data type</th><th>Description</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>';
  }

  function blankCond() {
    return {field: '', op: '=', value: ''};
  }

  function setupQuery(ctx, index, overtime) {
    var r = ensureRun(ctx, overtime);
    var bank = r.bank;
    var spec = bank.spec;
    var request = overtime ? B().overtimeRequest(r.grade, bank.records, r.seed) : bank.requests[index];
    var flow = flowNames(r.grade);
    live('Request ' + (index + 1), index + 1, flow.length);
    var q = {where: [blankCond()], join: 'AND', sort: null, count: false};
    var st = {edits: 0, sends: 0, runs: 0, page: 0, rows: bank.records.slice(), ran: false, extra: [], done: false, started: Date.now(),
      wrong: 0, hints: 0};
    var tasks = flow.slice(0, 4);
    var left = '<div class="pr-card pl-qtasks">' +
      '<p class="pr-kicker">CAT Desk · Databases</p><h2 class="pr-h">Seed Bank</h2>' +
      '<ol class="rt-tasklist pl-tasklist">' + tasks.map(function(t, i) {
        var now = overtime ? false : i === index;
        return '<li class="' + (!overtime && i < index ? 'is-done' : (now ? 'is-now' : '')) + '"><span class="kl-num">' + (i + 1) + '</span>' + esc(t) +
          (!overtime && i < index ? '<em>✓</em>' : '') + '</li>';
      }).join('') + '</ol>' +
      '<div class="pl-request pl-request--card"><span class="pl-req-ico">' + ART().icon('send', 'rt-ico') + '</span><p data-critical id="plReq">' + esc(request.text) + '</p></div>' +
      '<span class="rt-twist">' + esc((overtime ? 'Overtime: ' : 'New: ') + request.adds) + '</span>' +
      meters([{label: 'Edit target', id: 'plEditPar', value: request.par}, {label: 'Edits', id: 'plEdits', value: '0'}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="plHint" data-critical>Odd record out · hint</button>' +
      '<p class="pr-oops" id="plOops" role="status"></p>' +
      botBlock(index === 0 ? 'Fields have types. Match the value to the type.' :
          (request.count ? 'How many? Turn on Count.' : (request.query.join === 'OR' ? 'Either one will do: that is OR.' : 'Run to look. Send when it matches.'))) + '</div>';
    var tableCard = '<div class="pl-dbwin" id="plDb">' +
      '<div class="pl-dbtabs"><span class="is-on">Datasheet</span><span>seeds · ' + bank.records.length + ' records · ' + B().FIELDS.length + ' fields</span></div>' +
      '<div class="pl-tablewrap" id="plTable"></div>' +
      '<div class="pl-dbbar"><button type="button" class="pr-back pl-pg" id="plPrev" aria-label="Previous page">◀</button><span id="plPage"></span>' +
      '<button type="button" class="pr-back pl-pg" id="plNext" aria-label="Next page">▶</button><span class="pl-result" id="plResult">All records</span></div>' +
      '<p class="pl-sql" id="plSql"></p></div>';
    var centre = '<div class="kl-desk rt-desk pl-desk" id="plDesk" data-critical></div>';
    var right = '<div class="pr-card pl-builder">' +
      '<p class="pr-kicker">' + ART().icon('filter', 'pl-kico') + 'Query builder</p>' +
      '<div class="pl-where" id="plWhere"></div>' +
      '<div class="pl-qrow pl-sortrow"><span class="pl-qlabel">Sort by</span><select id="plSortField" aria-label="Sort by field"><option value="">(none)</option>' +
        B().FIELDS.map(function(f) { return '<option value="' + f.id + '">' + f.label + '</option>'; }).join('') + '</select>' +
        '<select id="plSortDir" aria-label="Sort direction"><option value="asc">Ascending</option><option value="desc">Descending</option></select></div>' +
      (spec.count ? '<label class="pl-qrow pl-countrow"><input type="checkbox" id="plCount"> <span>Count the records</span></label>' : '') +
      '<div class="pl-qbtns"><button type="button" class="pr-back pl-runq" id="plRunQ" data-critical>' + ART().icon('run', 'rt-ico') + 'Run query</button>' +
      '<button type="button" class="pr-go pl-send" id="plSend" data-critical>' + ART().icon('send', 'rt-ico') + 'Send to customer</button></div></div>';
    shell(ctx, {title: 'Seed Bank', cat: true, pips: pipsAt(overtime ? 0 : index, overtime ? 1 : flow.length),
      pipNames: overtime ? ['Overtime'] : flow, stats: stats()}, left, centre, right,
    'Build the query on the right · Run shows the matches · Send checks them · a type mix-up is explained in purple');
    mountBot(index === 0 ? 'wave' : 'think');
    var desk = ThinkaOS.desktop(document.getElementById('plDesk'), {wallpaper: ART().fynbos('night'), clock: '11:40'});
    var aw = desk.area ? desk.area.clientWidth : 760;
    var ah = desk.area ? desk.area.clientHeight : 500;
    var win = desk.open({id: 'seedbank', title: 'Seed Bank · seeds (table)', icon: 'Spreadsheet', x: 6, y: 6,
      w: (aw || 760) - 12, h: (ah || 500) - 12, closable: false});
    win.body.innerHTML = tableCard;

    function condHtml(c, i) {
      var f = B().fieldOf(c.field);
      // Any op on any field, so a type mix-up (height_cm contains "tall") is explained in purple.
      var allOps = ['=', '<>', '<', '>', '<=', '>='].concat(r.grade >= 9 ? ['contains', 'one of', 'between'] : []);
      var sugg = f ? B().distinct(bank.records, f.id).slice(0, 12).map(function(v) {
        return '<option value="' + esc(f.type === 'Yes/No' ? (v ? 'Yes' : 'No') : v) + '"></option>';
      }).join('') : '';
      return '<div class="pl-cond" data-cond="' + i + '">' +
        (i > 0 ? '<span class="pl-join">' + (spec.join ? '<button type="button" class="pl-joinbtn" id="plJoin" data-critical>' + q.join + '</button>' : 'AND') + '</span>' : '') +
        '<div class="pl-qrow"><select data-cf="' + i + '" aria-label="Field"><option value="">field…</option>' +
          B().FIELDS.filter(function(x) { return !x.key; }).map(function(x) {
            return '<option value="' + x.id + '"' + (x.id === c.field ? ' selected' : '') + '>' + x.label + '</option>';
          }).join('') + '</select>' +
        '<select data-co="' + i + '" aria-label="Test">' + allOps.map(function(op) {
          return '<option value="' + esc(op) + '"' + (op === c.op ? ' selected' : '') + '>' + esc(op) + '</option>';
        }).join('') + '</select>' +
        (i > 0 ? '<button type="button" class="rt-bx pl-delcond" data-dc="' + i + '" aria-label="Remove condition">×</button>' : '') + '</div>' +
        '<input type="text" class="pl-val" data-cv="' + i + '" list="plSug' + i + '" autocomplete="off" spellcheck="false" placeholder="' +
          esc(f ? (f.type === 'Number' ? 'a number, e.g. 60' : (f.type === 'Yes/No' ? 'Yes or No' : (f.type === 'Date' ? '2026-01-01' : 'a value'))) : 'value') +
          '" value="' + esc(c.value) + '" aria-label="Value" data-critical>' +
        '<datalist id="plSug' + i + '">' + sugg + '</datalist></div>';
    }

    function paintWhere() {
      var host = document.getElementById('plWhere');
      host.innerHTML = '<span class="pl-qlabel">Where</span>' + q.where.map(condHtml).join('') +
        (q.where.length < spec.maxConds ? '<button type="button" class="pr-back pl-addcond" id="plAddCond" data-critical>+ condition</button>' : '');
      bindWhere();
    }

    function edit() {
      st.edits++;
      document.getElementById('plEdits').textContent = String(st.edits);
      paintSql();
    }

    function bindWhere() {
      ctx.root.querySelectorAll('[data-cf]').forEach(function(sel) {
        sel.addEventListener('change', function() {
          var i = Number(sel.getAttribute('data-cf'));
          q.where[i].field = sel.value;
          edit();
          paintWhere();
        });
      });
      ctx.root.querySelectorAll('[data-co]').forEach(function(sel) {
        sel.addEventListener('change', function() {
          q.where[Number(sel.getAttribute('data-co'))].op = sel.value;
          edit();
        });
      });
      ctx.root.querySelectorAll('[data-cv]').forEach(function(inp) {
        inp.addEventListener('change', function() {
          q.where[Number(inp.getAttribute('data-cv'))].value = inp.value;
          edit();
        });
        inp.addEventListener('input', function() {
          q.where[Number(inp.getAttribute('data-cv'))].value = inp.value;
          paintSql();
        });
        inp.addEventListener('keydown', function(ev) {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            q.where[Number(inp.getAttribute('data-cv'))].value = inp.value;
            runQ();
          }
        });
      });
      ctx.root.querySelectorAll('[data-dc]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          q.where.splice(Number(btn.getAttribute('data-dc')), 1);
          edit();
          paintWhere();
        });
      });
      var add = document.getElementById('plAddCond');
      if (add) {
        add.addEventListener('click', function() {
          q.where.push(blankCond());
          paintWhere();
        });
      }
      var jb = document.getElementById('plJoin');
      if (jb) {
        jb.addEventListener('click', function() {
          q.join = q.join === 'AND' ? 'OR' : 'AND';
          edit();
          paintWhere();
        });
      }
    }

    function paintSql() {
      document.getElementById('plSql').textContent = sqlOf(q);
    }

    function paintTable() {
      var pages = Math.max(1, Math.ceil(st.rows.length / PAGE));
      st.page = Math.max(0, Math.min(st.page, pages - 1));
      document.getElementById('plTable').innerHTML = tableHtml(st.rows, st.page, {extra: st.extra});
      document.getElementById('plPage').textContent = 'Page ' + (st.page + 1) + ' / ' + pages;
      document.getElementById('plPrev').disabled = st.page === 0;
      document.getElementById('plNext').disabled = st.page >= pages - 1;
    }

    function current() {
      var qq = {where: q.where.filter(function(c) { return c.field; }).map(function(c) { return {field: c.field, op: c.op, value: c.value}; }),
        join: q.join, sort: q.sort && q.sort.field ? {field: q.sort.field, dir: q.sort.dir} : null, count: !!q.count};
      return qq;
    }

    function runQ() {
      if (st.done) {
        return;
      }
      clearOops();
      var res = B().runQuery(bank.records, current());
      st.runs++;
      if (!res.ok) {
        oops(ctx, 'Condition ' + (res.errors[0].index + 1) + ': ' + res.errors[0].why, false);
        markCond(res.errors[0].index);
        return;
      }
      st.ran = true;
      st.rows = res.rows;
      st.page = 0;
      st.extra = [];
      paintTable();
      var msg = q.count ? 'COUNT = ' + res.count : res.count + ' record' + (res.count === 1 ? '' : 's') + ' match';
      document.getElementById('plResult').textContent = msg;
      sfx('tap');
      quip(res.count === 0 ? 'No matches. Loosen a condition.' : (q.count ? 'Counted. Send the number?' : 'Check them, then Send.'));
    }

    function markCond(i) {
      var el = ctx.root.querySelector('[data-cond="' + i + '"]');
      if (el) {
        el.classList.add('is-wrong');
      }
    }

    function send() {
      if (st.done) {
        return;
      }
      clearOops();
      var qq = current();
      var res = B().checkAnswer(request, bank.records, qq);
      st.sends++;
      if (res.type) {
        oops(ctx, res.why, false);
        return;
      }
      var ran = B().runQuery(bank.records, qq);
      st.rows = ran.rows;
      st.extra = res.extra || [];
      paintTable();
      if (!res.ok) {
        st.wrong++;
        r.cat.wrong++;
        oops(ctx, res.why);
        return;
      }
      st.done = true;
      var score = B().queryScore(request.par, st.edits, st.sends);
      r.score += score;
      paintScore(ctx);
      ctx.recordAttempt(true);
      var result = {id: request.id, par: request.par, edits: st.edits, sends: st.sends, runs: st.runs, count: ran.count, score: score,
        criteria: qq.where.length, join: qq.join, sorted: !!qq.sort, counted: !!qq.count, sec: Math.round((Date.now() - st.started) / 1000)};
      if (!overtime) {
        r.results[index] = result;
      }
      saveQueryBest(result);
      pose('cheer');
      quip(st.edits <= request.par ? 'Sent within the edit target. Clean query.' : 'Sent. The edit target was ' + request.par + '.');
      stamp(ctx.root.querySelector('.pl-desk'), request.count ? 'Sent · ' + ran.count : 'Sent · ' + ran.count + ' records');
      if (overtime) {
        if (root.ThinkaBonus && ThinkaBonus.recordRound) {
          ThinkaBonus.recordRound('t1w6', true);
        }
        root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
        return;
      }
      ctx.advance();
    }

    document.getElementById('plSortField').addEventListener('change', function(ev) {
      q.sort = ev.target.value ? {field: ev.target.value, dir: document.getElementById('plSortDir').value} : null;
      edit();
    });
    document.getElementById('plSortDir').addEventListener('change', function(ev) {
      if (q.sort) {
        q.sort.dir = ev.target.value;
      }
      edit();
    });
    var cnt = document.getElementById('plCount');
    if (cnt) {
      cnt.addEventListener('change', function() {
        q.count = cnt.checked;
        edit();
      });
    }
    document.getElementById('plPrev').addEventListener('click', function() {
      st.page--;
      paintTable();
    });
    document.getElementById('plNext').addEventListener('click', function() {
      st.page++;
      paintTable();
    });
    document.getElementById('plRunQ').addEventListener('click', runQ);
    document.getElementById('plSend').addEventListener('click', send);
    document.getElementById('plHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      st.hints++;
      r.hints++;
      r.cat.hints++;
      ctx.useHint();
      var res = B().checkAnswer(request, bank.records, current());
      if (res.ok) {
        quip('That matches. Send it.');
      } else if (res.extra && res.extra.length) {
        var ran = B().runQuery(bank.records, current());
        st.rows = ran.rows;
        st.extra = [res.extra[0]];
        var at = ran.rows.map(function(x) { return x.id; }).indexOf(res.extra[0]);
        st.page = Math.floor(Math.max(0, at) / PAGE);
        paintTable();
        quip('Record #' + res.extra[0] + ' should not be there. Which condition lets it in?');
      } else if (res.missing && res.missing.length) {
        quip('Record #' + res.missing[0] + ' is missing. A condition is too strict.');
      } else {
        quip(res.why || 'Read the request again, one part at a time.');
      }
      pose('point');
    });
    onKeys(ctx, {
      Enter: function() { runQ(); }
    });
    paintWhere();
    paintTable();
    paintSql();
  }

  function saveQueryBest(result) {
    var best = readJson('thinkaBest_query');
    var prev = best[result.id] || {};
    best[result.id] = {edits: prev.edits ? Math.min(prev.edits, result.edits) : result.edits, par: result.par,
      score: Math.max(Number(prev.score) || 0, result.score), grade: run.grade, at: nowSec()};
    writeJson('thinkaBest_query', best);
  }

  // CAT Desk · Seed Bank design view (Grades 8–9): field types and the primary key.

  function setupDesign(ctx) {
    var r = ensureRun(ctx);
    var bank = r.bank;
    var flow = flowNames(r.grade);
    var at = flow.indexOf('Design');
    live('Design', at + 1, flow.length);
    var spec = B().designSpec(r.grade, bank.records);
    var d = r.design = {index: 0, answers: {}, wrong: 0, started: Date.now(), spec: spec};
    var left = '<div class="pr-card pl-qtasks">' +
      '<p class="pr-kicker">CAT Desk · Databases</p><h2 class="pr-h">Design view</h2>' +
      '<ol class="rt-tasklist pl-tasklist" id="plDesignList"></ol>' +
      '<p class="pr-small">Every field has a data type. The primary key picks out exactly one record.</p>' +
      '<p class="pr-oops" id="plOops" role="status"></p>' +
      botBlock('Types decide what a field can do: sort, compare, count.') + '</div>';
    var right = '<div class="pr-card pl-designside" id="plDesignSide"></div>';
    shell(ctx, {title: 'Seed Bank', cat: true, pips: pipsAt(at, flow.length), pipNames: flow, stats: stats()},
        left, '<div class="kl-desk rt-desk pl-desk" id="plDesk" data-critical></div>', right,
        'Pick a data type for each new field · choose the primary key · purple means try again');
    mountBot('point');
    var desk = ThinkaOS.desktop(document.getElementById('plDesk'), {wallpaper: ART().fynbos('night'), clock: '11:46'});
    var aw = desk.area ? desk.area.clientWidth : 760;
    var ah = desk.area ? desk.area.clientHeight : 500;
    var win = desk.open({id: 'design', title: 'Seed Bank · seeds (design)', icon: 'Spreadsheet', x: 6, y: 6,
      w: (aw || 760) - 12, h: (ah || 500) - 12, closable: false});
    win.body.innerHTML = '<div class="pl-dbwin"><div class="pl-dbtabs"><span>Datasheet</span><span class="is-on">Design</span><span>seeds · ' +
      bank.records.length + ' records</span></div><div class="pl-tablewrap" id="plDesignTable"></div></div>';

    function cur() {
      return spec.cards[d.index] || null;
    }

    function paint() {
      document.getElementById('plDesignTable').innerHTML = designHtml(spec, d.answers);
      document.getElementById('plDesignList').innerHTML = spec.cards.map(function(c, i) {
        return '<li class="' + (i < d.index ? 'is-done' : (i === d.index ? 'is-now' : '')) + '"><span class="kl-num">' + (i + 1) + '</span>' +
          esc(c.kind === 'type' ? c.field + ': type' : (c.kind === 'key' ? 'Primary key' : 'Count check')) + (i < d.index ? '<em>✓</em>' : '') + '</li>';
      }).join('');
      var c = cur();
      var host = document.getElementById('plDesignSide');
      if (!c) {
        host.innerHTML = '<p class="pr-kicker">Design</p><h3 class="pl-h3">Every field typed</h3>';
        return;
      }
      var html = '<p class="pr-kicker">' + esc(c.kind === 'type' ? 'New field' : (c.kind === 'key' ? 'Primary key' : 'Count check')) + '</p>';
      if (c.kind === 'type') {
        html += '<p class="pl-fieldcard"><code>' + esc(c.field) + '</code><span>example: ' + esc(c.example) + '</span></p>' +
          '<p class="pr-task" data-critical>Which data type?</p><div class="pl-picks">' + spec.types.map(function(t) {
            return '<button type="button" class="pl-pick" data-type="' + esc(t) + '" data-critical><i>' + typeBadge(t) + '</i>' + esc(t) + '</button>';
          }).join('') + '</div>';
      } else if (c.kind === 'key') {
        html += '<p class="pr-task" data-critical>Which field should be the primary key?</p><div class="pl-picks">' + c.choices.map(function(t) {
          return '<button type="button" class="pl-pick" data-type="' + esc(t) + '" data-critical>' + ART().icon('key', 'rt-ico') + '<code>' + esc(t) + '</code></button>';
        }).join('') + '</div>';
      } else {
        var opts = [c.answer, c.answer + 4, bank.records.length].sort(function(a, b) { return a - b; });
        html += '<p class="pr-task" data-critical>How many records have in_stock = Yes?</p>' +
          '<p class="pr-small"><code>SELECT COUNT(*) FROM seeds WHERE in_stock = Yes;</code></p><div class="pl-picks">' + opts.map(function(t) {
            return '<button type="button" class="pl-pick" data-type="' + t + '" data-critical><b>' + t + '</b></button>';
          }).join('') + '</div>';
      }
      host.innerHTML = html;
      host.querySelectorAll('[data-type]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          answer(btn.getAttribute('data-type'));
        });
      });
    }

    function answer(v) {
      var c = cur();
      var res = B().designCheck(c, v);
      if (!res.ok) {
        d.wrong++;
        r.cat.wrong++;
        oops(ctx, res.why);
        return;
      }
      clearOops();
      d.answers[c.id] = v;
      d.index++;
      r.score += 40;
      paintScore(ctx);
      sfx('snap');
      pose('proud');
      quip(c.why);
      if (!cur()) {
        d.result = {cards: spec.cards.length, wrong: d.wrong, ids: spec.cards.map(function(x) { return x.id; })};
        paint();
        stamp(ctx.root.querySelector('.pl-desk'), 'Design · ' + spec.cards.length + ' cards');
        ctx.advance();
        return;
      }
      paint();
    }
    paint();
  }

  // ---------------------------------------------------------------------
  // Creative choice point: the game's rules (never wrong). Both crews.

  function choiceGroups(rules) {
    var group = function(title, key, list, icons) {
      return '<div class="pl-group"><p class="pl-gtitle">' + esc(title) + '</p><div class="pl-choices">' + list.map(function(c) {
        return '<button type="button" class="pl-choice' + (rules[key] === c.id ? ' is-on' : '') + '" data-rule="' + key + ':' + c.id + '" title="' + esc(c.note) + '" data-critical>' +
          ART().icon(icons[c.id], 'pl-cico') + '<span>' + esc(c.label) + '</span></button>';
      }).join('') + '</div></div>';
    };
    return group('Win when', 'win', B().WIN, {'collect-all': 'collect', survive: 'timer', 'reach-goal': 'flag'}) +
      group('Rival', 'enemy', B().ENEMY, {patrol: 'patrol', chase: 'chase', bounce: 'bounce'}) +
      group('Power-up', 'powerUp', B().POWER, {'sidekick-freeze-3s': 'freeze', 'star-double-5s': 'double', 'shield-1': 'shield'}) +
      '<div class="pl-group pl-scoring"><p class="pl-gtitle">Scoring</p><div class="pl-scorerow">' +
        '<span class="pl-pts">Points <button type="button" class="pl-stepbtn" id="plPtsDown" aria-label="fewer points">−</button><b id="plPts">' + rules.points + '</b>' +
        '<button type="button" class="pl-stepbtn" id="plPtsUp" aria-label="more points">+</button></span>' +
        '<button type="button" class="pl-combo' + (rules.combo ? ' is-on' : '') + '" id="plCombo" aria-pressed="' + (rules.combo ? 'true' : 'false') + '" data-critical>×2 after 3 in a row</button>' +
      '</div></div>';
  }

  /** Render one simulation frame onto the child's own map. */
  function frameSvg(base, frame, colours, sprites, hz) {
    var t = base.replace(/[S*r]/g, '.').split('');
    frame.items.forEach(function(it) {
      t[it.y * 12 + it.x] = '*';
    });
    if (frame.enemy) {
      t[frame.enemy.y * 12 + frame.enemy.x] = 'r';
    }
    t[frame.hero.y * 12 + frame.hero.x] = 'S';
    return RART().themedMap(t.join(''), {palette: colours, sprites: sprites, hazards: hz, goal: hz.goal});
  }

  /**
   * The live mini-simulation: the child's W5 level played with these
   * rules. Returns {replay(rules, scoreFn, enemyMake), stop()}.
   */
  function preview(ctx, hostId, hudId) {
    var lv = levelTiles();
    var theme = themeId();
    var colours = palette();
    var sprites = castSprites();
    var hz = (RB().THEME_HAZARDS[theme] || RB().THEME_HAZARDS['karoo-dusk']);
    var timer = 0;
    var api = {last: null};
    function stop() {
      root.clearTimeout(timer);
    }
    api.replay = function(rules, scoreFn, enemyMake) {
      stop();
      var sim = B().simulate(lv.tiles, rules, {scoreFn: scoreFn, enemyMake: enemyMake});
      api.last = sim;
      var i = 0;
      var host = document.getElementById(hostId);
      var hudEl = document.getElementById(hudId);
      function step() {
        if (!host || !document.body.contains(host)) {
          return;
        }
        var f = sim.frames[Math.min(i, sim.frames.length - 1)];
        host.innerHTML = frameSvg(lv.tiles, f, colours, sprites, hz) +
          (f.frozen ? '<span class="pl-fx pl-fx--freeze">Rival frozen</span>' : '') +
          (f.doubled ? '<span class="pl-fx pl-fx--double">Points ×2</span>' : '') +
          (f.events.indexOf('hit') !== -1 ? '<span class="pl-fx pl-fx--hit">Ouch</span>' : '') +
          (f.events.indexOf('shield') !== -1 ? '<span class="pl-fx pl-fx--shield">Shield!</span>' : '');
        if (hudEl) {
          hudEl.innerHTML = '<span><small>Score</small><b>' + f.score + '</b></span><span><small>Lives</small><b>' + '♥♥♥'.slice(0, Math.max(0, f.lives)) +
            '<i>' + '♥♥♥'.slice(0, 3 - Math.max(0, f.lives)) + '</i></b></span>' +
            (f.timer !== null ? '<span><small>Timer</small><b>' + f.timer + ' s</b></span>' : '<span><small>Left</small><b>' + f.items.length + '</b></span>') +
            '<span class="pl-verdict ' + (i >= sim.frames.length - 1 ? (sim.result.won ? 'is-won' : (sim.result.lost ? 'is-lost' : '')) : '') + '">' +
            (i >= sim.frames.length - 1 ? esc(sim.result.won ? 'Win · ' + sim.result.why : sim.result.why) : 'Playing…') + '</span>';
        }
        i++;
        if (i < sim.frames.length) {
          timer = root.setTimeout(step, wait(ctx, 200));
        } else {
          timer = root.setTimeout(function() {
            i = 0;
            step();
          }, ctx && ctx.fast ? 60000 : 2600);
        }
      }
      step();
      return sim;
    };
    api.stop = stop;
    ctx.onCleanup(stop);
    return api;
  }

  function bindChoices(ctx, rules, onChange) {
    ctx.root.querySelectorAll('[data-rule]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var p = btn.getAttribute('data-rule').split(':');
        rules[p[0]] = p[1];
        ctx.root.querySelectorAll('[data-rule^="' + p[0] + ':"]').forEach(function(b) {
          b.classList.toggle('is-on', b === btn);
        });
        sfx('tap');
        onChange(p[0]);
      });
    });
    var pts = B().POINTS;
    function setPts(dir) {
      var i = pts.indexOf(rules.points);
      rules.points = pts[Math.max(0, Math.min(pts.length - 1, (i === -1 ? 1 : i) + dir))];
      document.getElementById('plPts').textContent = String(rules.points);
      sfx('tap');
      onChange('points');
    }
    document.getElementById('plPtsUp').addEventListener('click', function() { setPts(1); });
    document.getElementById('plPtsDown').addEventListener('click', function() { setPts(-1); });
    var combo = document.getElementById('plCombo');
    combo.addEventListener('click', function() {
      rules.combo = rules.combo ? null : {after: 3, x: 2};
      combo.classList.toggle('is-on', !!rules.combo);
      combo.setAttribute('aria-pressed', rules.combo ? 'true' : 'false');
      sfx('tap');
      onChange('combo');
    });
  }

  /**
   * The rules to start from: the child's saved rules, else the defaults.
   * Gr 7 starts on chase (the rule they write as chase(e, hero)); Gr 8
   * starts without the streak bonus (score() with points per item).
   */
  function startRules(grade) {
    var c = cart();
    var saved = c.rules && c.rules.setAt ? c.rules : null;
    if (saved) {
      return B().cleanRules(saved);
    }
    var rules = B().cleanRules(B().DEFAULT_RULES);
    if (grade === 7) {
      rules.enemy = 'chase';
    }
    if (grade === 8) {
      rules.combo = null;
    }
    return rules;
  }

  function setupRules(ctx) {
    var r = ensureRun(ctx);
    if (studio(r.grade)) {
      setupRulesStudio(ctx);
      return;
    }
    var flow = flowNames(r.grade);
    live('Rules', flow.length, flow.length);
    var rules = startRules(r.grade);
    var touched = {};
    var c0 = cart();
    var lv = levelTiles();
    var left = '<div class="pr-card pl-rulecardrail">' +
      '<p class="pr-kicker">Your game · Rules · your choice</p><h2 class="pr-h">Choose your rules</h2>' +
      choiceGroups(rules) + '</div>';
    var centre = '<div class="pr-card pl-previewcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag pl-tag">Preview</span><b>' + esc(c0.title || 'My game') + ' · Level 1</b>' +
        '<span class="rt-readout">' + (lv.own ? 'Your Week 5 level' : 'A starter level (no Level 1 yet)') + '</span>' +
        '<button type="button" class="pr-back" id="plReplay" data-critical>Replay</button></div>' +
      '<div class="pl-simhud" id="plSimHud"></div>' +
      '<div class="pl-simwrap" id="plSim"></div></div>';
    var right = '<div class="pr-card rt-blocks pl-ruleblocks">' +
      '<p class="pr-kicker">Studio Blocks · your rules</p>' +
      '<ol class="pl-rblocks" id="plRuleBlocks"></ol>' +
      '<p class="pl-balance" id="plBalance"></p>' +
      '<p class="pr-small">Pick a card and its block drops in. Change it any time from Work on my cart.</p>' +
      '<button type="button" class="pr-go" id="plSaveRules" data-critical>Save rules · v0.2</button></div>';
    shell(ctx, {title: 'Rules', pips: pipsAt(flow.length - 1, flow.length), pipNames: flow, stats: stats()}, left, centre, right,
        'Pick a win, a rival and a power-up · set the points · the preview plays your own level with your rules');
    var sim = preview(ctx, 'plSim', 'plSimHud');

    function paint() {
      document.getElementById('plRuleBlocks').innerHTML = B().ruleBlocks(rules).map(function(b) {
        return '<li class="pl-rblock pl-rblock--' + b.kind + '">' + esc(b.text) + '</li>';
      }).join('');
      var res = sim.replay(rules);
      var bal = B().balanceCheck(c0.balance, rules, res.items);
      document.getElementById('plBalance').textContent = bal ? 'Week 4 Ledger target ' + bal.target + ': ' + (bal.ok ? 'reachable (up to ' + bal.max + ')' :
          'out of reach (max ' + bal.max + '). Raise the points?') : 'Up to ' + maxScore(res.items) + ' points on this level.';
    }

    function maxScore(items) {
      var m = 0;
      for (var i = 1; i <= items; i++) {
        m += B().scoreOf(rules, i, false);
      }
      return m;
    }

    bindChoices(ctx, rules, function(key) {
      touched[key] = 1;
      quip({win: 'The win rule decides when the game ends.', enemy: 'Your rival now follows that rule on every move.',
        powerUp: 'One power-up, first pickup only.', points: 'Points per collectible.', combo: 'Streaks pay double.'}[key] || 'Watch the preview.');
      paint();
    });
    document.getElementById('plReplay').addEventListener('click', function() { paint(); });
    document.getElementById('plSaveRules').addEventListener('click', function() {
      var own = !!(touched.points || touched.combo || touched.powerUp);
      saveRules(ctx, B().cartRules(rules, own ? 'own' : 'preset'), ctx.root.querySelector('.pl-previewcard'));
    });
    paint();
  }

  /**
   * Rules in code (Grades 7–9). The child writes the rule they chose:
   * Gr 7 the rival function (chase(e, hero), patrol or bounce), Gr 8–9
   * score(). The other function is shown read-only. The preview replays
   * their own W5 level with exactly the code on screen.
   */
  function setupRulesStudio(ctx) {
    var r = ensureRun(ctx);
    var flow = flowNames(r.grade);
    live('Rules', flow.length, flow.length);
    var rules = startRules(r.grade);
    var c0 = cart();
    var writesEnemy = r.grade === 7;
    var savedCode = c0.rules && c0.rules.code ? c0.rules.code : null;
    var saved = savedCode && (writesEnemy ? savedCode.enemy : savedCode.score);
    // A saved rival function only fits if the rival behaviour is unchanged.
    if (writesEnemy && saved && !new RegExp('function\\s+' + B().enemyName(rules) + '\\s*\\(').test(saved)) {
      saved = '';
    }
    var starter = function() {
      return writesEnemy ? B().enemySource(rules, {starter: rules.enemy === 'chase'}) : B().scoreSource(rules, r.grade);
    };
    var src = saved || starter();
    var edited = !!saved;
    var compiled = null;
    var fnName = function() {
      return writesEnemy ? B().enemyName(rules) + '(e, hero)' : 'score()';
    };
    var left = '<div class="pr-card pl-rulecardrail">' +
      '<p class="pr-kicker">Your game · Rules · your choice</p><h2 class="pr-h">Rules in code</h2>' +
      choiceGroups(rules) + '</div>';
    var centre = '<div class="pr-card pl-console" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Signal Console</span><b>' + esc(c0.title || 'My game') + ' · rules.js</b>' +
        '<span class="rt-readout" id="plReadout"></span></div>' +
      '<pre class="pl-code pl-code--rules" id="plRulesCode"></pre>' +
      (writesEnemy ? '' : '<pre class="pl-code pl-code--enemy" id="plEnemyCode"></pre>') +
      '<div class="rt-editor pl-editor"><ol class="rt-gutter" id="plGutter"></ol>' +
        '<textarea id="plSrc" class="rt-textarea pl-textarea" spellcheck="false" autocomplete="off" autocapitalize="off" data-critical aria-label="' +
        (writesEnemy ? 'rival function' : 'score function') + '">' + esc(src) + '</textarea></div>' +
      '<div class="pl-cases" id="plCases"></div></div>';
    var right = '<div class="pr-card pl-simcard">' +
      '<p class="pr-kicker">Live preview · 240×136</p>' +
      '<div class="pl-screen"><div class="pl-simhud" id="plSimHud"></div><div class="pl-simwrap" id="plSim"></div></div>' +
      '<p class="pr-small">' + (writesEnemy ? 'Your Week 5 level, played with your rival function. Change a line and watch it move.' :
        'Your Week 5 level, your rival rule, your score(). Edit a number and watch.') + '</p>' +
      '<p class="pr-oops" id="plOops" role="status"></p>' +
      '<div class="rt-saverow"><button type="button" class="pr-back" id="plReplay" data-critical>Replay</button>' +
      '<button type="button" class="pr-go" id="plSaveRules" data-critical>Save · v0.2</button></div></div>';
    shell(ctx, {title: 'Rules', pips: pipsAt(flow.length - 1, flow.length), pipNames: flow, stats: stats()}, left, centre, right,
        (writesEnemy ? 'Pick the rival · write its function: it returns "left", "right", "up", "down" or "stay" · ' :
          'Pick the rival rule and power-up · edit score() · ') + 'the preview replays with your code · Save when it reads');
    var sim = preview(ctx, 'plSim', 'plSimHud');
    var ta = document.getElementById('plSrc');
    var gutter = document.getElementById('plGutter');

    function rulesCode() {
      var rr = B().cleanRules(rules);
      var lines = ['const RULES = {', '  win: "' + rr.win + '",' + (rr.win === 'survive' ? ' timer: ' + rr.timerSec + ',' : ''),
        '  enemy: "' + rr.enemy + '",', '  powerUp: "' + rr.powerUp + '"' + (writesEnemy ? ',' : '')];
      if (writesEnemy) {
        lines.push('  points: ' + rr.points + ',', '  combo: ' + (rr.combo ? '"×' + rr.combo.x + ' after ' + rr.combo.after + '"' : 'null'));
      }
      return lines.concat(['};']).join('\n');
    }

    function compile() {
      return writesEnemy ? B().compileEnemy(ta.value, rules) : B().compileScore(ta.value, rules);
    }

    function caseHtml(c) {
      if (writesEnemy) {
        return '<span class="pl-case' + (c.ok || rules.enemy !== 'chase' ? '' : ' is-off') + '">' + esc(B().enemyName(rules)) + '(e ' + c.e.x + ',' + c.e.y +
          ' · hero ' + c.hero.x + ',' + c.hero.y + ') <b>→ ' + esc(typeof c.got === 'string' ? '"' + c.got + '"' : String(c.got)) + '</b></span>';
      }
      return '<span class="pl-case">score(' + c.item + ', ' + c.combo + ', ' + c.doubled + ') <b>→ ' + c.got + '</b></span>';
    }

    function paintGutter(errLine) {
      var n = ta.value.split('\n').length;
      var out = '';
      for (var i = 0; i < n; i++) {
        out += '<li class="' + (i === errLine ? 'is-stop' : '') + '">' + (i + 1) + '</li>';
      }
      gutter.innerHTML = out;
      gutter.scrollTop = ta.scrollTop;
    }

    function paint(rerun) {
      document.getElementById('plRulesCode').textContent = rulesCode();
      var enemyPre = document.getElementById('plEnemyCode');
      if (enemyPre) {
        enemyPre.textContent = B().enemySource(rules);
      }
      document.getElementById('plReadout').textContent = fnName() + (writesEnemy ? ' runs every time the rival moves' : ' runs on every pickup');
      compiled = compile();
      paintGutter(compiled.ok ? -1 : (compiled.line === undefined ? -1 : compiled.line));
      var cases = compiled.cases || [];
      document.getElementById('plCases').innerHTML = cases.map(caseHtml).join('') +
        (compiled.ok ? '' : '<span class="pl-case is-no">' + esc(compiled.why) + '</span>');
      document.getElementById('plSaveRules').disabled = !compiled.ok;
      if (compiled.ok) {
        clearOops();
      }
      if (rerun !== false) {
        // The rival always runs from code here: the child's own (Gr 7) or the one shown (Gr 8–9).
        var enemyMake = writesEnemy ? (compiled.ok ? compiled.make : null) : B().compileEnemy(B().enemySource(rules), rules).make;
        sim.replay(rules, !writesEnemy && compiled.ok ? compiled.fn : null, enemyMake);
      }
    }

    bindChoices(ctx, rules, function(key) {
      var rewrite = writesEnemy ? key === 'enemy' : (key === 'points' || key === 'combo' || key === 'powerUp');
      if (rewrite && (!edited || writesEnemy)) {
        // A new rival behaviour needs its own function; score() follows the numbers until hand-edited.
        ta.value = starter();
        edited = false;
      }
      quip(writesEnemy ? ({enemy: rules.enemy === 'chase' ? 'chase() is half-written. Add up and down.' : 'Read ' + B().enemyName(rules) +
        '(): it returns one move each turn.', win: 'RULES.win decides when the game ends.'}[key] || 'RULES changed. Watch the preview.') :
        ({enemy: 'The rival function changed: read it.', win: 'RULES.win decides when the game ends.', powerUp: 'One power-up, first pickup only.'}[key] ||
          'score() was rewritten from your numbers.'));
      paint();
    });
    var pending = 0;
    ta.addEventListener('input', function() {
      edited = true;
      root.clearTimeout(pending);
      paintGutter(-1);
      pending = root.setTimeout(function() {
        paint();
        if (!compiled.ok) {
          oops(ctx, compiled.why, false);
        }
      }, wait(ctx, 350));
    });
    ta.addEventListener('scroll', function() {
      gutter.scrollTop = ta.scrollTop;
    });
    ctx.onCleanup(function() {
      root.clearTimeout(pending);
    });
    document.getElementById('plReplay').addEventListener('click', function() { paint(); });
    document.getElementById('plSaveRules').addEventListener('click', function() {
      paint(false);
      if (!compiled.ok) {
        oops(ctx, compiled.why, false);
        return;
      }
      var code = writesEnemy ? {score: B().scoreSource(rules, 9), enemy: ta.value} : {score: ta.value, enemy: B().enemySource(rules)};
      var custom = ta.value.replace(/\s+/g, '') !== starter().replace(/\s+/g, '') || (writesEnemy && rules.enemy === 'chase');
      saveRules(ctx, B().cartRules(rules, custom ? 'own' : 'preset', code), ctx.root.querySelector('.pl-console'));
    });
    paint();
  }

  function saveRules(ctx, record, host) {
    var r = run;
    var btn = document.getElementById('plSaveRules');
    if (btn.disabled) {
      return;
    }
    btn.disabled = true;
    var ok = root.ThinkaCart ? ThinkaCart.patch('rules', record) : true;
    if (!ok) {
      btn.disabled = false;
      oops(ctx, 'Your game file is full (40 KB). Trim your code a little.', false);
      return;
    }
    // The saved preview plays exactly the saved code (Studio Crew) or the blocks (Arcade Crew).
    var simOpts = {};
    if (record.code) {
      var cs = B().compileScore(record.code.score, record);
      var ce = B().compileEnemy(record.code.enemy, record);
      simOpts = {scoreFn: cs.ok ? cs.fn : null, enemyMake: ce.ok ? ce.make : null};
    }
    var sim = B().simulate(levelTiles().tiles, record, simOpts);
    r.rules = {win: record.win, enemy: record.enemy, points: record.points, combo: !!record.combo, powerUp: record.powerUp,
      from: record.from, code: !!record.code, preview: {won: sim.result.won, score: sim.result.score}};
    r.score += 150;
    paintScore(ctx);
    pose('proud');
    quip('Rules saved. Your game is now version 0.2.');
    stamp(host, 'Rules saved · v0.2');
    root.setTimeout(function() { finishLesson(ctx); }, wait(ctx, 700));
  }

  // ---------------------------------------------------------------------
  // Finish: one exercise metric over the required set, cart v0.2.

  function finishLesson(ctx) {
    var r = ensureRun(ctx);
    if (root.ThinkaCart) {
      ThinkaCart.version('v0.2', 6);
    }
    var elapsed = Math.max(1, Math.round((Date.now() - r.started) / 1000));
    var stars = starsOf(r.wrong, r.hints);
    var base = {
      wrongAttempts: r.wrong,
      hintsUsed: r.hints,
      stars: stars,
      timeSec: elapsed,
      track: 'g4-9',
      grade: r.grade,
      seed: r.seed,
      attempts: r.runs + r.results.reduce(function(n, x) { return n + (x && x.sends ? x.sends : 0); }, 0) +
        (r.design ? r.design.index + r.design.wrong : 0)
    };
    var meta = {score: r.score, cartVersion: 'v0.2', crew: studio(r.grade) ? 'studio' : 'arcade', rules: r.rules};
    var payload;
    if (!studio(r.grade)) {
      var gs = B().GARDEN_GRADES[r.grade];
      payload = Object.assign(base, {game: 'garden', level: 'fynbos', meta: Object.assign(meta, {
        puzzles: r.results.filter(Boolean),
        grid: gs.w + 'x' + gs.h,
        slack: gs.slack,
        peek: !!gs.peek
      })});
    } else if (r.grade === 7) {
      payload = Object.assign(base, {game: 'relay', level: 'jumps', meta: Object.assign(meta, {
        relays: r.results.filter(Boolean),
        slack: B().JUMP_GRADES[7].slack
      })});
    } else {
      // CAT Desk · Databases (§6 W6): stars per strand in thinkaCat_t1.
      var catStars = starsOf(r.cat.wrong, r.cat.hints);
      var catd = readJson('thinkaCat_t1');
      catd.database = Math.max(Number(catd.database) || 0, catStars);
      writeJson('thinkaCat_t1', catd);
      payload = Object.assign(base, {game: 'seedbank', level: 'signal', meta: Object.assign(meta, {
        queries: r.results.filter(Boolean),
        records: r.bank.records.length,
        design: r.design && r.design.result ? r.design.result : null,
        cat: {strand: 'database', stars: catStars, wrong: r.cat.wrong, hints: r.cat.hints}
      })});
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise(payload);
    }
  }

  // ---------------------------------------------------------------------
  // Overtime ("Keep going"): a tier-4 garden or an extra request.

  function offerMore(r) {
    if (root.ThinkaBonus && ThinkaBonus.offerKeepGoing) {
      ThinkaBonus.offerKeepGoing({week: 6, lessonId: 't1w6', band: studio(r.grade) ? 'senior' : 'intermediate',
        grade: r.grade});
    }
  }

  function setupOvertime(ctx) {
    run = null;
    var r = ensureRun(ctx, true);
    if (r.grade >= 8) {
      setupQuery(ctx, 3, true);
      return;
    }
    if (r.grade === 7) {
      setupRelay(ctx, 3, true);
      return;
    }
    setupGarden(ctx, 3, true);
  }

  // ---------------------------------------------------------------------

  function scenes(band, grade) {
    void band;
    var g = Math.max(4, Math.min(9, Number(grade) || 5));
    var list = studio(g) ? [
      {id: 'linear', caption: '', setup: setupLinear},
      {id: 'binary', caption: '', setup: setupBinary}
    ] : [
      {id: 'sortnet', caption: '', setup: setupSort},
      {id: 'rule', caption: '', setup: setupRule}
    ];
    return list.map(function(s) {
      s.grade = g;
      return s;
    });
  }

  function exercise(band, grade) {
    void band;
    var g = Math.max(4, Math.min(9, Number(grade) || 5));
    if (g === 7) {
      return [
        {id: 'relay1', caption: '', setup: function(ctx) { setupRelay(ctx, 0, false); }},
        {id: 'relay2', caption: '', setup: function(ctx) { setupRelay(ctx, 1, false); }},
        {id: 'relay3', caption: '', setup: function(ctx) { setupRelay(ctx, 2, false); }},
        {id: 'rules', caption: '', setup: setupRules}
      ];
    }
    if (studio(g)) {
      var list = [
        {id: 'query1', caption: '', setup: function(ctx) { setupQuery(ctx, 0, false); }},
        {id: 'query2', caption: '', setup: function(ctx) { setupQuery(ctx, 1, false); }},
        {id: 'query3', caption: '', setup: function(ctx) { setupQuery(ctx, 2, false); }}
      ];
      list.push({id: 'design', caption: '', setup: setupDesign});
      list.push({id: 'rules', caption: '', setup: setupRules});
      return list;
    }
    return [
      {id: 'garden1', caption: '', setup: function(ctx) { setupGarden(ctx, 0, false); }},
      {id: 'garden2', caption: '', setup: function(ctx) { setupGarden(ctx, 1, false); }},
      {id: 'garden3', caption: '', setup: function(ctx) { setupGarden(ctx, 2, false); }},
      {id: 'rules', caption: '', setup: setupRules}
    ];
  }

  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function phaserPlannerScene(g) {
    return [{
      id: 'phaser-planner',
      caption: '',
      setup: function(ctx) {
        var grade = Number(ctx.grade) || g || 5;
        root.ThinkaW56Phaser && root.ThinkaW56Phaser.mount(ctx.root, {
          grade: grade,
          week: 6,
          fast: !!ctx.fast,
          onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
          onComplete: function(stats) {
            try {
              root.localStorage.setItem('thinkaLesson_t1w6_explainer', '1');
              root.localStorage.setItem('thinkaLesson_t1w6_exercise', '1');
            } catch (e) {}
            if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
              root.ThinkaClass.reportProgress('t1w6', 'exercise', stats.stars || 3);
            }
            if (ctx.finish) ctx.finish();
            else if (ctx.done) ctx.done();
          }
        });
        ctx.onCleanup(function() { if (root.ThinkaW56Phaser) root.ThinkaW56Phaser.destroy(); });
      }
    }];
  }

  var origPlScenes = scenes;
  scenes = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW56Phaser && root.ThinkaW56Phaser.canUse()) {
      return phaserPlannerScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origPlScenes(band, grade);
  };
  var origPlEx = exercise;
  exercise = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW56Phaser && root.ThinkaW56Phaser.canUse()) {
      return phaserPlannerScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origPlEx(band, grade);
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.planner = {
    id: 'planner',
    scenes: scenes,
    exercise: exercise,
    overtime: setupOvertime,
    wipe: true
  };
  root.ThinkaPlanner = {
    ensureRun: ensureRun,
    setupOvertime: setupOvertime,
    studio: studio,
    crew: crew,
    sqlOf: sqlOf,
    /** Test and teacher replay hook: the run in progress. */
    peek: function() {
      return run;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
