/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 7 Tidepool Coast · Loops for Grades 4–9, module `tides`.
 *
 * The crew is decided by grade alone: Grades 4, 5 and 6 are the Arcade
 * Crew (Studio Blocks); Grades 7, 8 and 9 are the Studio Crew (Signal
 * Console). Grades 1–3 never load this module (they keep loops.js).
 *
 * Arcade Crew: Explore (spot where the pattern starts again and fold
 * twelve blocks into repeat 3; then match the lighthouse jobs to repeat,
 * forever and every 2 s) flows straight into three Tidepool Coast loop
 * puzzles with par and a block cap the loop is needed for (Gr 4 repeat n;
 * Gr 5 + move n, crab waves and forever; Gr 6 nested loops and a two-frame
 * walk with Peek at the code), then the creative choice point: the spawn
 * rhythm, the walk frames and the bonus twist, previewed live on the
 * child's own W5 level. Saved as cart v0.3.
 *
 * Studio Crew: Explore (TIC() made visible at 30 frames a second, then a
 * for loop that draws ten crabs from an array) flows into Signal Console
 * loop exercises inside TIC() (Gr 7 draw, move and the collision loop; Gr 8
 * timed spawns capped by the W1 machine and a collect loop; Gr 9 a spawn
 * wave and removing safely while looping; thinkaBest_tides). Gr 8–9 then
 * run the CAT Desk Survey Loop in Signal OS (question → collect → process
 * → present → decide; thinkaCat_t1.info). The choice point is the same
 * spawn rhythm and twist, written as constants (Gr 9: twist() as its own
 * function) and played in a live 240×136 console. Saved as cart v0.3.
 *
 * No stops, no Next button, no voice-over. Choices never count as wrong.
 * Mistakes are purple and cheap. Only browser-capturable keys are used.
 */
(function(root) {
  var run = null;
  var B = function() { return root.TidesBank; };
  var ART = function() { return root.ThinkaTidesArt; };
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

  function machine() {
    var c = cart();
    return (c && c.machine) || null;
  }

  function ensureRun(ctx, overtime) {
    var grade = gradeOf(ctx);
    if (run && run.overtime && !overtime && run.grade === grade) {
      return run;
    }
    var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
    var attempt = overtime ? 2 + (Number(readJson('thinkaBonus_t1w7').rounds) || 0) : 1;
    var seed = (!overtime && ctx && ctx.seed) || B().hashSeed(student + ':t1w7:' + attempt);
    if (run && run.seed === seed && run.grade === grade && run.overtime === !!overtime) {
      return run;
    }
    var c0 = cart();
    run = {
      grade: grade,
      seed: seed,
      overtime: !!overtime,
      started: Date.now(),
      score: 0,
      wrong: 0,
      hints: 0,
      runs: 0,
      tides: studio(grade) ? [] : B().tides(grade, seed),
      consoles: studio(grade) ? B().consoles(grade, seed, machine()) : [],
      survey: grade >= 8 ? B().surveyCards(grade, seed, c0.title) : null,
      surveyResult: null,
      results: [],
      cat: {wrong: 0, hints: 0},
      tide: null
    };
    return run;
  }

  function live(scene, index, total) {
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({week: 7, part: 'exercise', scene: scene, sceneIndex: index,
        sceneTotal: total, status: 'working'});
    }
  }

  function palette() {
    var c = cart();
    return c && c.palette ? c.palette.colours.slice() : ['#241C35', '#D5F6F1', '#14B8A6', '#FF5A1F'];
  }

  function themeId() {
    var c = cart();
    return (c && c.theme) || 'karoo-dusk';
  }

  /** The W2 hero and W3 rival and collectible with their frames, as pixel grids. */
  function castSprites() {
    var c = cart();
    var sp = (c && c.sprites) || {};
    var out = {};
    ['hero', 'enemy', 'collectible'].forEach(function(slot) {
      var s = sp[slot];
      if (s && s.frames && s.frames[0] && root.ThinkaCart) {
        out[slot] = {w: s.w, h: s.h, grid: ThinkaCart.decodeSprite(s.frames[0], s.w, s.h), from: s.from || 'own',
          grid2: s.frames[1] ? ThinkaCart.decodeSprite(s.frames[1], s.w, s.h) : null};
      }
    });
    if (!out.hero && root.PrecisionBank && PrecisionBank.starter) {
      out.hero = {w: 16, h: 16, grid: PrecisionBank.starter('runner', 16), from: 'preset:runner', grid2: null};
    }
    if (root.KeylineBank && KeylineBank.castSprite) {
      var cast = KeylineBank.castFor(themeId());
      if (!out.enemy) {
        out.enemy = {w: 16, h: 16, grid: KeylineBank.castSprite(cast.rivals[0], 16), from: 'preset:' + cast.rivals[0], grid2: null};
      }
      if (!out.collectible) {
        out.collectible = {w: 8, h: 8, grid: KeylineBank.castSprite(cast.items[0], 8), from: 'preset:' + cast.items[0], grid2: null};
      }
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
      if (grade >= 8) {
        return ['Loop 1', 'Loop 2', 'Survey', 'Tally', 'Twist'];
      }
      return ['Loop 1', 'Loop 2', 'Loop 3', 'Twist'];
    }
    return ['Tide 1', 'Tide 2', 'Tide 3', 'Twist'];
  }

  function exploreNames(grade) {
    return studio(grade) ? ['The game loop', 'Loop an array'] : ['Spot the chunk', 'Count or forever?'];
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
    return '<header class="kl-hud rt-hud td-hud">' +
      '<a class="pr-back" href="lessons.html">← Lessons</a>' +
      '<span class="pr-title">Week 7 · ' + esc(opts.title) + '</span>' +
      '<span class="pr-chip" id="tdCrew">Gr ' + grade + ' · ' + crew(grade) + '</span>' +
      (opts.cat ? '<span class="pr-chip pr-chip--cat">' + ART().icon('survey', 'rt-chipico') + 'CAT Desk · Survey Loop</span>' : '') +
      (run.overtime ? '<span class="pr-chip pr-chip--rush">Keep going</span>' : '') +
      '<div class="pr-pips">' + pips + '</div>' + stats +
      '<button type="button" class="pr-back pr-help" id="tdHelp" aria-pressed="false">Need help</button>' +
      '</header>';
  }

  function shell(ctx, opts, left, centre, right, status) {
    document.body.classList.add('is-keyline');
    document.body.classList.add('is-tides');
    document.body.setAttribute('data-band', studio(run.grade) ? 'senior' : 'intermediate');
    ctx.root.innerHTML = '<div class="kl-app rt-app td-app' + (studio(run.grade) ? ' is-studio' : ' is-arcade') +
      (opts.cls ? ' ' + opts.cls : '') + '" data-tides="1" data-crew="' + (studio(run.grade) ? 'studio' : 'arcade') + '">' +
      '<div class="kl-sky">' + ART().coast(studio(run.grade) ? 'night' : 'day') + '</div>' +
      hud(opts) +
      '<div class="kl-stage">' +
        '<aside class="kl-rail kl-left">' + left + '</aside>' +
        '<main class="kl-centre">' + centre + '</main>' +
        '<aside class="kl-rail kl-right">' + right + '</aside>' +
      '</div>' +
      '<div class="kl-status"><span>' + status + '</span></div></div>';
    var help = document.getElementById('tdHelp');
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
    return '<div class="pr-botrow"><div class="pr-bot" id="tdBotHost"></div>' +
      '<p class="pr-quip" id="tdQuip">' + esc(text) + '</p></div>';
  }

  function mountBot(p) {
    var host = document.getElementById('tdBotHost');
    if (host && root.ThinkaBot) {
      ThinkaBot.mount(host, {id: 'tdBotSvg', pose: p || 'idle'});
    }
  }

  function pose(name) {
    var el = document.getElementById('tdBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, name);
    }
  }

  function quip(text) {
    var el = document.getElementById('tdQuip');
    if (el) {
      el.textContent = text;
    }
  }

  function paintScore(ctx) {
    var el = document.getElementById('tdScore');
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
    var el = document.getElementById('tdOops');
    if (el) {
      el.textContent = text;
      el.className = 'pr-oops is-on';
    }
    root.setTimeout(function() {
      pose('encourage');
    }, wait(ctx, 600));
  }

  function clearOops() {
    var el = document.getElementById('tdOops');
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
    return [{label: 'Score', id: 'tdScore', value: run.score}];
  }

  function meters(items) {
    return '<div class="kl-meters rt-meters">' + items.map(function(m) {
      return '<div class="kl-meter' + (m.cls ? ' ' + m.cls : '') + '"><small>' + esc(m.label) + '</small><b id="' + m.id + '">' +
        esc(m.value) + '</b></div>';
    }).join('') + '</div>';
  }

  function exploreRail(active, kicker, title, lines, botText) {
    var names = exploreNames(run.grade);
    return '<div class="pr-card kl-moves-card td-explore">' +
      '<p class="pr-kicker">' + esc(kicker) + '</p><h2 class="pr-h">' + esc(title) + '</h2>' +
      '<ol class="kl-moves">' + names.map(function(m, i) {
        return '<li class="kl-move' + (i < active ? ' is-done' : (i === active ? ' is-now' : '')) + '">' +
          '<span class="kl-num">' + (i + 1) + '</span><span>' + esc(m) + '<small>' + esc(lines[i]) + '</small></span>' +
          (i < active ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('') + '</ol>' +
      '<p class="pr-small">Then straight into the ' + (studio(run.grade) ? 'Signal Console loops.' : 'Tidepool Coast puzzles.') + '</p>' +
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
  // Studio Blocks with loops: a program tree, a caret, nested rows.

  function kindOf(b) {
    if (b.op === 'move') {
      return 'move';
    }
    if (b.op === 'left' || b.op === 'right') {
      return 'turn';
    }
    return b.op;
  }

  /** Find a block list by its container path ('' is the top level). */
  function listAt(program, path) {
    if (path === '') {
      return program;
    }
    var b = blockAt(program, path);
    return b && b.body ? b.body : program;
  }

  function blockAt(program, path) {
    var parts = String(path).split('.');
    var list = program;
    var b = null;
    for (var i = 0; i < parts.length; i++) {
      b = list[Number(parts[i])];
      if (!b) {
        return null;
      }
      list = b.body || [];
    }
    return b;
  }

  function parentPath(path) {
    var i = String(path).lastIndexOf('.');
    return i === -1 ? '' : path.slice(0, i);
  }

  function lastIndex(path) {
    var i = String(path).lastIndexOf('.');
    return Number(i === -1 ? path : path.slice(i + 1));
  }

  function depthOfPath(path) {
    return path === '' ? 0 : String(path).split('.').length;
  }

  /**
   * Rows for the program box: blocks, loop end caps, and the caret where
   * the next block goes. caret: {list: container path, index}.
   */
  function programRows(program, caret, opts) {
    var o = opts || {};
    var rows = [];
    var num = 0;
    function caretRow(depth) {
      rows.push('<li class="td-caret" style="--d:' + depth + '" aria-label="next block goes here"><span>next block here</span></li>');
    }
    function walk(list, prefix, depth) {
      list.forEach(function(b, i) {
        var p = prefix === '' ? String(i) : prefix + '.' + i;
        if (!o.fixed && caret && caret.list === prefix && caret.index === i) {
          caretRow(depth);
        }
        num++;
        var cls = 'rt-block td-block td-block--' + kindOf(b) + (o.hint === p ? ' is-hint' : '');
        if (b.body) {
          var label = b.op === 'forever' ? 'forever' : 'repeat';
          rows.push('<li class="' + cls + ' td-loophead" style="--d:' + depth + '" data-path="' + p + '" data-head="1">' +
            '<span class="rt-bnum">' + num + '</span>' + ART().icon(b.op === 'forever' ? 'forever' : 'repeat', 'rt-ico') +
            '<span class="rt-blabel">' + label + '</span>' +
            (b.op === 'repeat' ? '<span class="td-times">' + (o.fixed ? '' : '<button type="button" class="td-tbtn" data-tdown="' + p + '" aria-label="fewer times">−</button>') +
              '<b>' + b.times + '</b>' + (o.fixed ? '' : '<button type="button" class="td-tbtn" data-tup="' + p + '" aria-label="more times">+</button>') + (o.fixed ? '<i>times</i>' : '') + '</span>' : '') +
            (o.fixed ? '' : '<button type="button" class="rt-bx" data-del="' + p + '" aria-label="Remove block ' + num + '">×</button>') + '</li>');
          walk(b.body, p, depth + 1);
          if (!o.fixed && caret && caret.list === p && caret.index >= b.body.length) {
            caretRow(depth + 1);
          }
          rows.push('<li class="td-cap td-cap--' + b.op + '" style="--d:' + depth + '" data-cap="' + p + '"><span>' +
            (b.op === 'forever' ? 'until the rock pool' : 'end repeat') + '</span></li>');
        } else {
          rows.push('<li class="' + cls + '" style="--d:' + depth + '" data-path="' + p + '">' +
            '<span class="rt-bnum">' + num + '</span>' + ART().icon(b.op === 'move' ? 'move' : b.op, 'rt-ico') +
            '<span class="rt-blabel">' + esc(B().blockLabel(b)) + '</span>' +
            (o.fixed ? '' : '<button type="button" class="rt-bx" data-del="' + p + '" aria-label="Remove block ' + num + '">×</button>') + '</li>');
        }
      });
    }
    walk(program, '', 0);
    if (!o.fixed && caret && caret.list === '' && caret.index >= program.length && program.length) {
      caretRow(0);
    }
    return rows;
  }

  function paletteHtml(puzzle, n, times) {
    var tb = puzzle.toolbox;
    var out = '<div class="rt-palette td-palette" id="tdPalette">';
    out += '<button type="button" class="rt-chip td-block--move" data-add="move" data-critical>' + ART().icon('move', 'rt-ico') + 'move</button>';
    out += '<button type="button" class="rt-chip td-block--turn" data-add="left" data-critical>' + ART().icon('left', 'rt-ico') + 'turn left</button>';
    if (tb.moveN) {
      out += '<span class="rt-chip td-block--move rt-chip--n"><button type="button" class="rt-nbtn" id="tdNDown" aria-label="fewer steps">−</button>' +
        '<button type="button" class="rt-nmain" data-add="moveN" data-critical>' + ART().icon('move', 'rt-ico') + 'move <b id="tdN">' + n + '</b></button>' +
        '<button type="button" class="rt-nbtn" id="tdNUp" aria-label="more steps">+</button></span>';
    }
    out += '<button type="button" class="rt-chip td-block--turn" data-add="right" data-critical>' + ART().icon('right', 'rt-ico') + 'turn right</button>';
    if (tb.frame) {
      out += '<button type="button" class="rt-chip td-block--frame" data-add="frame" data-critical>' + ART().icon('frame', 'rt-ico') + 'next frame</button>';
    }
    if (tb.repeat) {
      out += '<span class="rt-chip td-block--repeat rt-chip--n td-chip--loop"><button type="button" class="rt-nbtn" id="tdRDown" aria-label="fewer repeats">−</button>' +
        '<button type="button" class="rt-nmain" data-add="repeat" data-critical>' + ART().icon('repeat', 'rt-ico') + 'repeat <b id="tdR">' + times + '</b></button>' +
        '<button type="button" class="rt-nbtn" id="tdRUp" aria-label="more repeats">+</button></span>';
    }
    if (tb.forever) {
      out += '<button type="button" class="rt-chip td-block--forever td-chip--loop" data-add="forever" data-critical>' + ART().icon('forever', 'rt-ico') +
        'forever <small>until the pool</small></button>';
    }
    return out + '</div>';
  }

  function cellCentre(p) {
    return {x: p.x * ART().CELL + 20, y: p.y * ART().CELL + 20};
  }

  function placeBot(prefix, p, dir, frame) {
    var d = document.getElementById(prefix + 'Bot');
    if (d) {
      var c = cellCentre(p);
      d.setAttribute('transform', 'translate(' + c.x + ' ' + c.y + ') rotate(' + ((dir - 1) * 90) + ')');
      if (frame !== undefined) {
        d.innerHTML = ART().bot({frame: frame});
      }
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
   * Animate a tide run: the signal lights each block row as it runs, sea
   * stars sparkle when picked, the bot's frame flips. done(result).
   */
  function animateTide(ctx, puzzle, program, opts, done) {
    var o = opts || {};
    var prefix = o.prefix || 'td';
    var wrap = document.getElementById(o.wrap || 'tdBoard');
    var listEl = o.list || null;
    var res = B().runTide(puzzle, program);
    var got = {};
    var pts = [{x: puzzle.level.start.x, y: puzzle.level.start.y}];
    var i = 0;
    var timer = 0;
    var frame = 0;
    function paintBoard(fail) {
      wrap.innerHTML = ART().board(puzzle, {got: got, idPrefix: prefix, fail: fail, frame: frame, chunk: o.chunk});
    }
    paintBoard('');
    function mark(path) {
      if (listEl) {
        listEl.querySelectorAll('.rt-block').forEach(function(li) {
          var p = li.getAttribute('data-path');
          li.classList.toggle('is-run', p === path);
          li.classList.toggle('is-loop', !!p && li.hasAttribute('data-head') && (path + '.').indexOf(p + '.') === 0 && p !== path);
        });
      }
    }
    function tick() {
      if (i >= res.trace.length) {
        if (listEl) {
          listEl.querySelectorAll('.rt-block').forEach(function(li) { li.classList.remove('is-run', 'is-loop'); });
        }
        if (res.ok) {
          var pool = wrap.querySelector('.td-pool');
          if (pool) {
            pool.classList.add('is-lit');
          }
        }
        root.setTimeout(function() { done(res); }, wait(ctx, 160));
        return;
      }
      var t = res.trace[i++];
      mark(t.block);
      if (t.bump || t.slide || t.stop) {
        sfx('bonk');
        var b = wrap.querySelector('.td-board');
        if (b) {
          b.classList.add('is-bump');
        }
        var li = listEl && listEl.querySelector('.rt-block[data-path="' + t.block + '"]');
        if (li) {
          li.classList.add('is-stop');
        }
        root.setTimeout(function() { done(res); }, wait(ctx, 420));
        return;
      }
      if (t.flip) {
        frame = t.frame;
        placeBot(prefix, t, t.dir, frame);
        sfx('tap');
      } else if (t.got) {
        got[t.x + ',' + t.y] = 1;
        pts.push({x: t.x, y: t.y});
        paintBoard('');
        placeBot(prefix, t, t.dir, frame);
        setTrace(prefix, pts);
        var fx = document.getElementById(prefix + 'Fx');
        if (fx) {
          fx.innerHTML = ART().sparkle(t.x, t.y);
        }
        sfx('snap');
      } else {
        placeBot(prefix, t, t.dir);
        var last = pts[pts.length - 1];
        if (last.x !== t.x || last.y !== t.y) {
          pts.push({x: t.x, y: t.y});
          setTrace(prefix, pts);
          sfx('tap');
        }
      }
      timer = root.setTimeout(tick, wait(ctx, o.speed || 170));
    }
    ctx.onCleanup(function() {
      root.clearTimeout(timer);
    });
    timer = root.setTimeout(tick, wait(ctx, 120));
    return res;
  }

  // ---------------------------------------------------------------------
  // Arcade explore 1: spot where the pattern starts again, fold it (never wrong).

  function setupChunk(ctx) {
    var r = ensureRun(ctx);
    var p = B().exploreChunk();
    var E = B().EXPLORE_CHUNK;
    var stage = 0;
    var busy = false;
    var lines = ['Find where the pattern starts again.', 'Repeat 3, forever or every 2 s?'];
    var centre = '<div class="pr-card rt-boardcard td-chunkcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag td-tag">Explore</span><b>Rock steps · 12 blocks, one pattern</b>' +
        '<span class="rt-readout" id="tdReadout">Tap where the pattern starts again.</span></div>' +
      '<div class="td-chunkwrap"><div class="td-chunkboard" id="tdBoard">' + ART().board(p) + '</div>' +
      '<ol class="td-strip" id="tdStrip"></ol></div></div>';
    var right = '<div class="pr-card td-foldcard">' +
      '<p class="pr-kicker">Fold it</p>' +
      '<div class="td-foldbox" id="tdFold"></div>' +
      '<p class="pr-task" data-critical id="tdAsk">Tap the block where the pattern starts again.</p>' +
      '<div class="td-picks" id="tdPicks"></div>' +
      '<p class="pr-small">Same blocks, same order, again and again: that chunk is what goes inside the loop.</p>' +
      '<p class="pr-oops" id="tdOops" role="status"></p></div>';
    shell(ctx, {title: 'Spot the chunk', pips: pipsAt(0, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(0, 'Explore · Tidepool Coast', 'Fold the repeats', lines, 'Twelve blocks. Or is it one chunk three times?'),
        centre, right, 'Tap the block that starts the pattern again · then pick how many times · it folds into repeat');
    mountBot('point');

    function paintStrip(sel) {
      document.getElementById('tdStrip').innerHTML = p.unrolled.map(function(b, i) {
        var chunk = Math.floor(i / E.chunk);
        return '<li><button type="button" class="rt-block td-block td-block--' + kindOf(b) + (sel && chunk === 0 ? ' is-chunk' : '') +
          (sel && chunk > 0 ? ' is-ghost' : '') + '" data-tap="' + i + '" data-critical><span class="rt-bnum">' + (i + 1) + '</span>' +
          ART().icon(b.op === 'move' ? 'move' : b.op, 'rt-ico') + '<span class="rt-blabel">' + esc(b.op === 'move' ? 'move' : b.op) + '</span></button></li>';
      }).join('');
      ctx.root.querySelectorAll('[data-tap]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          tap(Number(btn.getAttribute('data-tap')));
        });
      });
    }
    function paintFold(folded) {
      var host = document.getElementById('tdFold');
      if (!folded) {
        host.innerHTML = '<div class="td-foldcount"><b>12</b><span>blocks</span></div>';
        return;
      }
      host.innerHTML = '<ol class="rt-program td-program td-program--mini">' + programRows(p.program, null, {fixed: true}).join('') + '</ol>' +
        '<div class="td-foldcount is-folded"><b>5</b><span>blocks</span></div>';
    }
    paintStrip(false);
    paintFold(false);

    function tap(i) {
      if (busy || stage !== 0) {
        return;
      }
      var res = B().chunkTap(i);
      if (!res.ok) {
        oops(ctx, res.why, false);
        return;
      }
      clearOops();
      stage = 1;
      r.score += 30;
      paintScore(ctx);
      sfx('snap');
      paintStrip(true);
      document.getElementById('tdBoard').innerHTML = ART().board(p, {chunk: p.chunkCells});
      document.getElementById('tdReadout').textContent = 'Chunk: move · turn left · move · turn right';
      document.getElementById('tdAsk').textContent = 'How many times does the chunk repeat?';
      quip('The pattern starts again at block 5. So how many chunks?');
      pose('think');
      document.getElementById('tdPicks').innerHTML = E.picks.map(function(v) {
        return '<button type="button" class="td-pick" data-times="' + v + '" data-critical><b>' + v + '</b><span>times</span></button>';
      }).join('');
      ctx.root.querySelectorAll('[data-times]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          count(Number(btn.getAttribute('data-times')));
        });
      });
    }

    function count(v) {
      if (busy || stage !== 1) {
        return;
      }
      if (v !== E.times) {
        oops(ctx, v < E.times ? v + ' chunks stop short of the rock pool. Count the lit chunks on the strip.' :
            v + ' chunks walk past the pool into the rocks. Count again.', false);
        return;
      }
      clearOops();
      stage = 2;
      busy = true;
      paintFold(true);
      document.getElementById('tdPicks').innerHTML = '';
      document.getElementById('tdAsk').textContent = '12 blocks became 5. Watch it run.';
      document.getElementById('tdReadout').textContent = 'repeat 3 { move · turn left · move · turn right }';
      sfx('whoosh');
      animateTide(ctx, p, p.program, {list: document.getElementById('tdFold'), speed: 150, chunk: p.chunkCells}, function(res) {
        if (res.ok) {
          r.score += 50;
          paintScore(ctx);
          pose('cheer');
          quip('Same walk. Five blocks instead of twelve.');
          stamp(ctx.root.querySelector('.td-chunkcard'), 'Folded · 12 → 5');
          ctx.advance();
        }
      });
    }
  }

  // Arcade explore 2: repeat 3, forever or every 2 s? The lighthouse jobs.

  function setupBeam(ctx) {
    var r = ensureRun(ctx);
    var cards = B().BEAM_CARDS;
    var st = {sweep: false, horn: 0, crabs: 0, done: {}};
    var timers = [];
    var lines = ['Find where the pattern starts again.', 'Repeat 3, forever or every 2 s?'];
    var centre = '<div class="pr-card rt-boardcard td-beamcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag td-tag">Explore</span><b>The lighthouse keeper\'s loops</b>' +
        '<span class="rt-readout" id="tdReadout">Three jobs. Three kinds of loop.</span></div>' +
      '<div class="td-beamwrap" id="tdScene">' + ART().beamScene(st) + '</div></div>';
    var right = '<div class="pr-card td-jobs">' +
      '<p class="pr-kicker">Which loop for each job?</p>' +
      cards.map(function(c) {
        return '<div class="td-job" data-job="' + c.id + '"><p>' + esc(c.text) + '</p><div class="td-jobloops">' + B().BEAM_LOOPS.map(function(l) {
          return '<button type="button" class="td-loopchip td-loopchip--' + l.id + '" data-card="' + c.id + '" data-loop="' + l.id + '" data-critical>' +
            ART().icon(l.id === 'every' ? 'every' : l.id, 'rt-ico') + '<span>' + esc(l.label) + '</span></button>';
        }).join('') + '</div></div>';
      }).join('') +
      '<p class="pr-oops" id="tdOops" role="status"></p></div>';
    shell(ctx, {title: 'Count or forever?', pips: pipsAt(1, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(1, 'Explore · Tidepool Coast', 'Count, forever, or a timer', lines, 'Some loops count. Some never stop. Some wait.'),
        centre, right, 'Tap a loop for each job · it plays on the headland · the tide puzzles start straight after');
    mountBot('think');
    ctx.onCleanup(function() {
      timers.forEach(function(t) { root.clearTimeout(t); root.clearInterval(t); });
    });
    function paint() {
      document.getElementById('tdScene').innerHTML = ART().beamScene(st);
    }
    ctx.root.querySelectorAll('[data-loop]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var card = btn.getAttribute('data-card');
        if (st.done[card]) {
          return;
        }
        var res = B().beamCheck(card, btn.getAttribute('data-loop'));
        if (!res.ok) {
          oops(ctx, res.why, false);
          return;
        }
        clearOops();
        st.done[card] = 1;
        btn.classList.add('is-on');
        ctx.root.querySelector('[data-job="' + card + '"]').classList.add('is-done');
        r.score += 25;
        paintScore(ctx);
        quip(res.why);
        sfx('snap');
        if (card === 'sweep') {
          st.sweep = true;
          paint();
        } else if (card === 'horn') {
          var blast = function() {
            st.horn++;
            paint();
            sfx('tap');
            if (st.horn < 3) {
              timers.push(root.setTimeout(blast, wait(ctx, 380)));
            }
          };
          blast();
        } else {
          st.crabs = 1;
          paint();
          var spawn = root.setInterval(function() {
            if (st.crabs < 3) {
              st.crabs++;
              paint();
            }
          }, wait(ctx, 600));
          timers.push(spawn);
        }
        if (Object.keys(st.done).length === cards.length) {
          pose('cheer');
          document.getElementById('tdReadout').textContent = 'repeat counts · forever never stops · every waits for a clock';
          root.setTimeout(function() {
            stamp(ctx.root.querySelector('.td-beamcard'), 'Three loops');
            r.score += 40;
            paintScore(ctx);
            root.setTimeout(function() { ctx.finish(); }, wait(ctx, 600));
          }, wait(ctx, 900));
        }
      });
    });
  }

  // ---------------------------------------------------------------------
  // Tidepool Coast loop puzzles (Grades 4–6).

  var TWIST_LABEL = {
    repeat: 'New: repeat', count: 'New: work out the count', patrol: 'New: a patrol loop', 'repeat-move-n': 'New: move n inside a repeat',
    forever: 'New: forever', nested: 'New: a loop inside a loop', 'nested-count': 'New: two counts', animate: 'New: two-frame walk',
    'repeat+both-turns': 'Overtime: lanes with both turns', 'forever+lanes': 'Overtime: forever lanes', 'animate+nested': 'Overtime: walk + nested'
  };

  function legendHtml(puzzle) {
    var A = ART();
    var sv = function(inner) {
      return '<svg viewBox="0 0 40 40" aria-hidden="true">' + inner + '</svg>';
    };
    var items = [['Tide bot (you)', sv('<g transform="translate(20 20)">' + A.bot() + '</g>')], ['Rock pool: goal', sv(A.poolArt(0, 0))],
      ['Sea star: collect', sv(A.seaStar(20, 21, 0.95, {}))]];
    if (puzzle.level.cells.indexOf(5) !== -1) {
      items.push(['Crab burrow', sv(A.crab(20, 22, 0.75))]);
    }
    return '<ul class="rt-legend td-legend">' + items.map(function(it) {
      return '<li>' + it[1] + '<span>' + esc(it[0]) + '</span></li>';
    }).join('') + '</ul>';
  }

  function setupTide(ctx, index, overtime) {
    var r = ensureRun(ctx, overtime);
    var puzzle = overtime ? B().overtimeTide(r.grade, r.seed) : r.tides[index];
    var level = puzzle.level;
    var flow = flowNames(r.grade);
    live('Tide ' + (index + 1), index + 1, flow.length);
    var spec = B().TIDE_GRADES[r.grade];
    var st = {program: [], caret: {list: '', index: 0}, n: 2, times: 2, runs: 0, busy: false, done: false, peek: false, started: Date.now(), hint: ''};
    var left = '<div class="pr-card rt-task td-task">' +
      '<p class="pr-kicker">Tidepool Coast · ' + (overtime ? 'overtime' : 'puzzle ' + (index + 1) + ' of 3') + '</p>' +
      '<h2 class="pr-h">' + esc(puzzle.name) + '</h2>' +
      '<p class="pr-task" data-critical>' + esc(puzzle.task) + '</p>' +
      '<span class="rt-twist">' + esc(TWIST_LABEL[puzzle.introduces] || 'New twist') + '</span>' +
      meters([{label: 'Par', id: 'tdPar', value: puzzle.par + ' blocks'}, {label: 'Cap', id: 'tdCap', value: puzzle.cap},
        {label: 'No-loop plan', id: 'tdFree', value: puzzle.loopFree + ' blocks', cls: 'td-meter--free'}, {label: 'Runs', id: 'tdRuns', value: '0'}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="tdHint" data-critical>Repeating chunk · hint</button>' +
      '<p class="pr-oops" id="tdOops" role="status"></p>' +
      legendHtml(puzzle) +
      botBlock(index === 0 ? 'Without a loop it takes ' + puzzle.loopFree + ' blocks. The block limit is ' + puzzle.cap + '.' :
          (puzzle.animate ? 'Step, flip. Step, flip. That is a walk cycle.' : (puzzle.introduces === 'forever' ? 'Forever has no number. It just keeps going.' :
            'Find the chunk. Count it.'))) + '</div>';
    var centre = '<div class="pr-card rt-boardcard td-boardcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag td-tag">' + esc(puzzle.name) + '</span><b>Gr ' + r.grade + ' · ' + level.w + '×' + level.h + ' · ' + puzzle.stars + ' sea stars</b>' +
        '<span class="rt-readout" id="tdReadout">Build the plan, then Run.</span>' +
        (spec.peek ? '<button type="button" class="pr-back rt-peekbtn" id="tdPeek" aria-pressed="false" data-critical>Peek at the code</button>' : '') + '</div>' +
      '<div class="rt-boardwrap td-boardwrap" id="tdBoardWrap"><div class="td-boardhost" id="tdBoard">' + ART().board(puzzle) + '</div>' +
        (spec.peek ? '<pre class="rt-peek td-peek" id="tdPeekCode" hidden></pre>' : '') + '</div></div>';
    var right = '<div class="pr-card rt-blocks td-blocks">' +
      '<p class="pr-kicker">Studio Blocks · loops are purple</p>' +
      paletteHtml(puzzle, st.n, st.times) +
      '<div class="rt-progwrap td-progwrap" id="tdProgWrap"><ol class="rt-program td-program" id="tdProgram"></ol>' +
        '<p class="rt-empty" id="tdEmpty">Tap blocks to build the plan. A loop\'s blocks go inside it.</p></div>' +
      '<div class="rt-count"><span>Blocks <b id="tdCount">0</b> / ' + puzzle.cap + '</span><button type="button" class="pr-back rt-clear" id="tdClear">Clear</button></div>' +
      '<button type="button" class="pr-go rt-run" id="tdRun" data-critical>' + ART().icon('run', 'rt-ico') + 'Run</button></div>';
    shell(ctx, {title: overtime ? 'Keep going' : 'Tidepool Coast', pips: pipsAt(overtime ? 0 : index, overtime ? 1 : flow.length),
      pipNames: overtime ? ['Overtime'] : flow, stats: stats()}, left, centre, right,
    'Tap blocks to add them where the dashed line is · tap a block to add after it · tap a loop to add inside · × removes · Enter runs');
    mountBot(index === 0 ? 'point' : 'think');
    var list = document.getElementById('tdProgram');

    function count() {
      return B().countBlocks(st.program);
    }

    /** Keep the whole plan visible: rows shrink (28 → 17 px) only when they would not fit. */
    function fitProgram(rows) {
      var wrap = list.parentElement;
      var gap = 3;
      var room = wrap.clientHeight - 12;
      var h = rows ? Math.floor((room - (rows - 1) * gap) / rows) : 28;
      h = Math.max(17, Math.min(28, h));
      list.style.setProperty('--td-bh', h + 'px');
      list.classList.toggle('is-tight', h < 24);
    }

    function paint() {
      var rows = programRows(st.program, st.done ? null : st.caret, {hint: st.hint});
      list.innerHTML = rows.join('');
      fitProgram(rows.length);
      document.getElementById('tdEmpty').hidden = st.program.length > 0;
      document.getElementById('tdCount').textContent = String(count());
      var full = count() >= puzzle.cap;
      ctx.root.querySelectorAll('[data-add]').forEach(function(b) {
        b.disabled = full;
      });
      ctx.root.querySelector('.rt-count').classList.toggle('is-full', full);
      var nEl = document.getElementById('tdN');
      if (nEl) {
        nEl.textContent = String(st.n);
      }
      var rEl = document.getElementById('tdR');
      if (rEl) {
        rEl.textContent = String(st.times);
      }
      var peek = document.getElementById('tdPeekCode');
      if (peek) {
        var code = B().peekCode(st.program);
        peek.textContent = '// Read-only: your blocks as JavaScript\n' + (code.length ? code.join('\n') : '// (no blocks yet)');
      }
    }

    function add(kind) {
      if (st.busy || st.done || count() >= puzzle.cap) {
        return;
      }
      var b;
      if (kind === 'moveN') {
        b = {op: 'move', n: st.n};
      } else if (kind === 'move') {
        b = {op: 'move', n: 1};
      } else if (kind === 'repeat') {
        b = {op: 'repeat', times: st.times, body: []};
      } else if (kind === 'forever') {
        b = {op: 'forever', body: []};
      } else {
        b = {op: kind};
      }
      if (b.body && depthOfPath(st.caret.list) >= spec.depth) {
        oops(ctx, B().FAIL_TEXT.nested, false);
        return;
      }
      var target = listAt(st.program, st.caret.list);
      var at = Math.min(st.caret.index, target.length);
      target.splice(at, 0, b);
      var path = st.caret.list === '' ? String(at) : st.caret.list + '.' + at;
      st.caret = b.body ? {list: path, index: 0} : {list: st.caret.list, index: at + 1};
      st.hint = '';
      sfx('tap');
      clearOops();
      paint();
    }

    ctx.root.querySelectorAll('[data-add]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        add(btn.getAttribute('data-add'));
      });
    });
    [['tdNUp', 'n', 1, 9], ['tdNDown', 'n', -1, 2], ['tdRUp', 'times', 1, 12], ['tdRDown', 'times', -1, 2]].forEach(function(x) {
      var el = document.getElementById(x[0]);
      if (el) {
        el.addEventListener('click', function() {
          st[x[1]] = x[2] > 0 ? Math.min(x[3], st[x[1]] + 1) : Math.max(x[3], st[x[1]] - 1);
          paint();
        });
      }
    });
    list.addEventListener('click', function(ev) {
      if (st.busy || st.done) {
        return;
      }
      var t = ev.target.closest ? ev.target : null;
      var up = t && t.closest('[data-tup]');
      var down = t && t.closest('[data-tdown]');
      if (up || down) {
        var lb = blockAt(st.program, (up || down).getAttribute(up ? 'data-tup' : 'data-tdown'));
        lb.times = up ? Math.min(12, lb.times + 1) : Math.max(2, lb.times - 1);
        st.hint = '';
        sfx('tap');
        paint();
        return;
      }
      var del = t && t.closest('[data-del]');
      if (del) {
        var p = del.getAttribute('data-del');
        listAt(st.program, parentPath(p)).splice(lastIndex(p), 1);
        st.caret = {list: '', index: st.program.length};
        st.hint = '';
        paint();
        return;
      }
      var cap = t && t.closest('[data-cap]');
      if (cap) {
        var cp = cap.getAttribute('data-cap');
        st.caret = {list: parentPath(cp), index: lastIndex(cp) + 1};
        paint();
        return;
      }
      var li = t && t.closest('.rt-block');
      if (li) {
        var bp = li.getAttribute('data-path');
        var blk = blockAt(st.program, bp);
        st.caret = blk && blk.body ? {list: bp, index: blk.body.length} : {list: parentPath(bp), index: lastIndex(bp) + 1};
        paint();
        return;
      }
      st.caret = {list: '', index: st.program.length};
      paint();
    });
    document.getElementById('tdClear').addEventListener('click', function() {
      if (st.busy || st.done) {
        return;
      }
      st.program = [];
      st.caret = {list: '', index: 0};
      st.hint = '';
      paint();
    });
    var peekBtn = document.getElementById('tdPeek');
    if (peekBtn) {
      peekBtn.addEventListener('click', function() {
        st.peek = !st.peek;
        peekBtn.setAttribute('aria-pressed', st.peek ? 'true' : 'false');
        document.getElementById('tdPeekCode').hidden = !st.peek;
        if (st.peek) {
          quip('A repeat block is a for loop. Nested blocks, nested loops.');
        }
      });
    }
    document.getElementById('tdHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      var h = B().tideHint(puzzle, st.program);
      r.hints++;
      ctx.useHint();
      st.hint = h.path || '';
      document.getElementById('tdBoard').innerHTML = ART().board(puzzle, {chunk: puzzle.chunkCells});
      paint();
      quip(h.ok ? 'That plan reaches the pool. Run it.' : 'The repeating chunk: ' + h.chunk.join(' · ') + '.' +
          (h.want ? ' Block ' + (h.index + 1) + ' could be ' + B().blockLabel(h.want) + (h.wantDepth ? ', inside the loop.' : '.') : ''));
      pose('point');
    });

    function runIt() {
      if (st.busy || st.done) {
        return;
      }
      if (!st.program.length) {
        oops(ctx, 'Add some blocks first.', false);
        return;
      }
      var empty = B().flatten(st.program).filter(function(x) { return x.block.body && !x.block.body.length; })[0];
      if (empty) {
        oops(ctx, 'Loop ' + (Number(empty.path.split('.')[0]) + 1) + ' is empty. Tap it, then add the chunk inside.', false);
        return;
      }
      st.busy = true;
      st.runs++;
      r.runs++;
      document.getElementById('tdRuns').textContent = String(st.runs);
      clearOops();
      document.getElementById('tdReadout').textContent = 'Running…';
      animateTide(ctx, puzzle, st.program, {list: list}, function(res) {
        if (res.ok) {
          win();
          return;
        }
        fail(res);
      });
    }

    function win() {
      st.done = true;
      var blocks = count();
      var score = B().tideScore(puzzle.par, blocks, st.runs);
      r.score += score;
      paintScore(ctx);
      ctx.recordAttempt(true);
      var result = {id: puzzle.id, introduces: puzzle.introduces, par: puzzle.par, cap: puzzle.cap, blocks: blocks, runs: st.runs,
        loopFree: puzzle.loopFree, depth: B().depthOf(st.program), variant: puzzle.variant, mirror: puzzle.mirror, score: score,
        sec: Math.round((Date.now() - st.started) / 1000), used: B().blocksUsed(st.program)};
      if (!overtime) {
        r.results[index] = result;
      }
      saveBest(result.id, {blocks: blocks, par: puzzle.par, score: score});
      paint();
      pose('cheer');
      var under = blocks <= puzzle.par;
      quip(under ? 'At par. ' + puzzle.loopFree + ' blocks folded into ' + blocks + '.' : 'In the pool. Par is ' + puzzle.par + ' if you want it tighter.');
      document.getElementById('tdReadout').textContent = 'Every sea star, then the pool, in ' + blocks + ' blocks' + (under ? ' · par!' : '.');
      stamp(ctx.root.querySelector('.td-boardcard'), under ? 'Par · ' + blocks + ' blocks' : 'In the pool · ' + blocks + ' blocks');
      if (overtime) {
        if (root.ThinkaBonus && ThinkaBonus.recordRound) {
          ThinkaBonus.recordRound('t1w7', true);
        }
        root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
        return;
      }
      ctx.advance();
    }

    function fail(res) {
      document.getElementById('tdReadout').textContent = res.failAt ? 'The signal stopped at block ' + flatNum(res.failAt) + '.' : res.text;
      oops(ctx, res.text);
      root.setTimeout(function() {
        st.busy = false;
      }, wait(ctx, 700));
    }

    function flatNum(path) {
      var flat = B().flatten(st.program);
      for (var i = 0; i < flat.length; i++) {
        if (flat[i].path === path) {
          return i + 1;
        }
      }
      return '?';
    }

    document.getElementById('tdRun').addEventListener('click', runIt);
    onKeys(ctx, {
      Enter: function() { runIt(); },
      Delete: function() {
        if (st.busy || st.done || !st.program.length) {
          return;
        }
        var target = listAt(st.program, st.caret.list);
        if (st.caret.index > 0 && target.length) {
          target.splice(st.caret.index - 1, 1);
          st.caret.index--;
        } else {
          st.program.pop();
          st.caret = {list: '', index: st.program.length};
        }
        paint();
      },
      Escape: function() {
        st.caret = {list: '', index: st.program.length};
        paint();
      }
    });
    paint();
  }

  function saveBest(id, rec) {
    var best = readJson('thinkaBest_tides');
    var prev = best[id] || {};
    var out = {score: Math.max(Number(prev.score) || 0, rec.score), grade: run.grade, at: nowSec()};
    if (rec.blocks !== undefined) {
      out.blocks = prev.blocks ? Math.min(prev.blocks, rec.blocks) : rec.blocks;
      out.par = rec.par;
    }
    if (rec.lines !== undefined) {
      out.lines = prev.lines ? Math.min(prev.lines, rec.lines) : rec.lines;
      out.cap = rec.cap;
      out.runs = prev.runs ? Math.min(prev.runs, rec.runs) : rec.runs;
    }
    best[id] = out;
    writeJson('thinkaBest_tides', best);
  }

  // ---------------------------------------------------------------------
  // Signal Console: a 240×136 canvas that draws the cart's own sprites.

  var SPR_SIZE = {0: 16, 1: 16, 2: 8};

  function consoleSprites() {
    var cast = castSprites();
    var tide = run && run.tide;
    var pick = function(s) {
      if (!s) {
        return null;
      }
      var g2 = s.grid2 || B().frame2(s.grid, s.w, s.h, (tide && tide.anim && tide.anim.style) || 'step');
      return {w: s.w, h: s.h, frames: [s.grid, g2]};
    };
    return {0: pick(cast.hero), 1: pick(cast.enemy), 2: pick(cast.collectible)};
  }

  /** Paint one recorded frame. opts: {sprites, colours, hitboxes}. */
  function paintCanvas(canvas, frame, opts) {
    var o = opts || {};
    var g = canvas.getContext('2d');
    var c = o.colours || palette();
    var sprites = o.sprites || {};
    g.imageSmoothingEnabled = false;
    g.fillStyle = c[0];
    g.fillRect(0, 0, 240, 136);
    (frame ? frame.draws : []).forEach(function(d) {
      if (d.k === 'cls') {
        g.fillStyle = c[(Number(d.c) || 0) % 4];
        g.fillRect(0, 0, 240, 136);
        g.globalAlpha = 0.14;
        g.strokeStyle = c[2];
        g.lineWidth = 1;
        for (var wy = 18; wy < 136; wy += 24) {
          g.beginPath();
          for (var wx = 0; wx <= 240; wx += 12) {
            g.lineTo(wx, wy + ((wx / 12) % 2 ? 2 : -2));
          }
          g.stroke();
        }
        g.globalAlpha = 1;
      } else if (d.k === 'spr') {
        var s = sprites[d.id];
        var size = SPR_SIZE[d.id] || 8;
        if (s) {
          var grid = s.frames[(Number(d.f) || 0) % 2] || s.frames[0];
          var scale = size / s.w;
          for (var y = 0; y < s.h; y++) {
            for (var x = 0; x < s.w; x++) {
              var v = grid[y * s.w + x];
              if (v) {
                g.fillStyle = c[(v - 1) % 4];
                g.fillRect(Math.round(d.x + x * scale), Math.round(d.y + y * scale), Math.ceil(scale), Math.ceil(scale));
              }
            }
          }
        } else {
          g.fillStyle = c[3];
          g.fillRect(d.x, d.y, size, size);
        }
        if (o.hitboxes) {
          g.strokeStyle = d.id === 0 ? '#FFC233' : (d.id === 1 ? '#FF6FA3' : '#14B8A6');
          g.lineWidth = 1;
          g.strokeRect(Math.round(d.x) + 0.5, Math.round(d.y) + 0.5, size - 1, size - 1);
        }
      } else if (d.k === 'rect') {
        g.fillStyle = c[(Number(d.c) || 0) % 4];
        g.fillRect(d.x, d.y, d.w, d.h);
      } else if (d.k === 'circ') {
        g.fillStyle = c[(Number(d.c) || 0) % 4];
        g.beginPath();
        g.arc(d.x, d.y, Math.max(0, d.r), 0, Math.PI * 2);
        g.fill();
      } else if (d.k === 'print') {
        g.fillStyle = c[(Number(d.c) === 0 ? 1 : Number(d.c) || 1) % 4];
        g.font = 'bold 8px ui-monospace, Menlo, Consolas, monospace';
        g.textBaseline = 'top';
        g.fillText(d.text, d.x, d.y);
      }
    });
    if (o.hitboxes && frame) {
      frame.hits.forEach(function(h) {
        g.strokeStyle = '#FF5A1F';
        g.lineWidth = 2;
        g.strokeRect(Math.min(h[0], h[2]) - 2, Math.min(h[1], h[3]) - 2, Math.abs(h[0] - h[2]) + 20, Math.abs(h[1] - h[3]) + 20);
      });
    }
    if (o.mark) {
      g.fillStyle = 'rgba(139, 108, 246, .35)';
      g.fillRect(0, 0, 240, 136);
    }
  }

  /**
   * A live console: compiles src and runs TIC() 30 times a second on the
   * canvas, driven by the scripted joypad (or arrow keys once the screen
   * is clicked). Returns {restart(src), stop(), replay(frames, to), last}.
   */
  function liveConsole(ctx, canvas, hudFn, opts) {
    var o = opts || {};
    var timer = 0;
    var api = {frame: 0, src: '', ok: false};
    var sprites = consoleSprites();
    var colours = palette();
    var manual = -1;
    var useKeys = false;
    var keyMap = {ArrowUp: 0, ArrowDown: 1, ArrowLeft: 2, ArrowRight: 3};
    canvas.addEventListener('keydown', function(ev) {
      if (keyMap[ev.key] !== undefined) {
        useKeys = true;
        manual = keyMap[ev.key];
        ev.preventDefault();
      }
    });
    canvas.addEventListener('keyup', function(ev) {
      if (keyMap[ev.key] !== undefined && manual === keyMap[ev.key]) {
        manual = -1;
      }
    });
    function stop() {
      root.clearInterval(timer);
      timer = 0;
    }
    api.stop = stop;
    api.hitboxes = !!o.hitboxes;
    api.restart = function(src) {
      stop();
      api.src = src;
      var comp = B().compileConsole(src, {consts: o.consts});
      if (!comp.ok) {
        api.ok = false;
        return comp;
      }
      var draws = [];
      var hits = [];
      var pressed = -1;
      var loops = 0;
      var fake = {
        cls: function(c) { draws = [{k: 'cls', c: c}]; },
        spr: function(id, x, y, f) { draws.push({k: 'spr', id: id, x: Number(x), y: Number(y), f: Number(f) || 0}); },
        rect: function(x, y, w, h, c) { draws.push({k: 'rect', x: x, y: y, w: w, h: h, c: c}); },
        circ: function(x, y, rr, c) { draws.push({k: 'circ', x: x, y: y, r: rr, c: c}); },
        print: function(text, x, y, c) { draws.push({k: 'print', text: String(text), x: x, y: y, c: c}); },
        btn: function(i) { return pressed === Number(i); },
        hit: function(a, b) {
          if (!a || !b) {
            return false;
          }
          var yes = Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 10;
          if (yes) {
            hits.push([Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y)]);
          }
          return yes;
        },
        sfx: function() {},
        rnd: (function() {
          var rr = B().rng(o.seed || 7);
          return function(n) { return Math.floor(rr() * (Number(n) || 1)); };
        })()
      };
      var game;
      try {
        game = comp.boot(fake, function() {
          if (++loops > 5000) {
            throw new Error('LOOP_LIMIT');
          }
        });
      } catch (err) {
        api.ok = false;
        return {ok: false, why: String(err.message || err)};
      }
      api.ok = true;
      api.frame = 0;
      api.game = game;
      function step() {
        if (!document.body.contains(canvas)) {
          stop();
          return;
        }
        loops = 0;
        hits = [];
        pressed = useKeys ? manual : B().padAt(api.frame);
        try {
          game.TIC();
        } catch (err2) {
          stop();
          api.ok = false;
          if (o.onCrash) {
            o.onCrash(String(err2.message || err2) === 'LOOP_LIMIT' ? 'A loop ran 5000 times in one frame.' : 'Crash: ' + String(err2.message || err2));
          }
          return;
        }
        api.frame++;
        var fr = {draws: draws.slice(), hits: hits.slice()};
        paintCanvas(canvas, fr, {sprites: sprites, colours: colours, hitboxes: api.hitboxes});
        if (hudFn) {
          hudFn(api.frame, game);
        }
        if (o.frames && api.frame >= o.frames) {
          api.frame = 0;
          api.restart(api.src);
        }
      }
      step();
      timer = root.setInterval(step, ctx && ctx.fast ? 120 : 33);
      return {ok: true};
    };
    /** Show a recorded run (from TidesBank.consoleCheck) up to a frame, then hold. */
    api.replay = function(frames, to, mark) {
      stop();
      var f = Math.min(frames.length - 1, Math.max(0, to));
      if (frames[f]) {
        paintCanvas(canvas, frames[f], {sprites: sprites, colours: colours, hitboxes: true, mark: mark});
      }
    };
    ctx.onCleanup(stop);
    return api;
  }

  function editorHtml(id, src, label) {
    return '<div class="rt-editor td-editor"><ol class="rt-gutter" id="' + id + 'Gutter"></ol>' +
      '<textarea id="' + id + '" class="rt-textarea td-textarea" spellcheck="false" autocomplete="off" autocapitalize="off" data-critical aria-label="' +
      esc(label) + '">' + esc(src) + '</textarea></div>';
  }

  function bindGutter(ta, gutter, marks) {
    function paint() {
      var n = ta.value.split('\n').length;
      var m = marks() || {};
      var out = '';
      for (var i = 0; i < n; i++) {
        out += '<li class="' + (m[i] || '') + '">' + (i + 1) + '</li>';
      }
      gutter.innerHTML = out;
      gutter.scrollTop = ta.scrollTop;
    }
    ta.addEventListener('scroll', function() {
      gutter.scrollTop = ta.scrollTop;
    });
    return paint;
  }

  // Studio explore 1: the game loop made visible (never wrong).

  function setupTic(ctx) {
    var r = ensureRun(ctx);
    var E = B().TIC_EXPLORE;
    var done = false;
    var lines = ['TIC() runs 30 times a second.', 'A for loop visits every crab.'];
    var centre = '<div class="pr-card td-console td-ticcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Signal Console</span><b>game.js · the game loop</b>' +
        '<span class="rt-readout" id="tdReadout">TIC() is called again and again.</span></div>' +
      '<div class="td-ticrow"><pre class="td-code td-code--big" id="tdTicCode">' + esc(E.src) + '</pre>' +
      '<div class="td-screen td-screen--big"><canvas id="tdCanvas" width="240" height="136" tabindex="0" aria-label="Signal Console screen"></canvas>' +
        '<div class="td-screenbar"><span class="td-ringdot" id="tdRing"></span><b id="tdFrame">TIC #0</b><span id="tdX">x = 0</span><span>30 a second</span></div></div></div>' +
      '<div class="td-timeline" id="tdTimeline"></div></div>';
    var right = '<div class="pr-card td-askcard">' +
      '<p class="pr-kicker">One second of game</p>' +
      '<p class="pr-task" data-critical>TIC() ran 30 times. How far did x move?</p>' +
      '<div class="td-picks">' + E.picks.map(function(v) {
        return '<button type="button" class="td-pick" data-px="' + v + '" data-critical><b>' + v + '</b><span>pixels</span></button>';
      }).join('') + '</div>' +
      '<p class="pr-small">Every frame: clear the screen, update, draw. The loop <b>is</b> the game.</p>' +
      '<p class="pr-oops" id="tdOops" role="status"></p></div>';
    shell(ctx, {title: 'The game loop', pips: pipsAt(0, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(0, 'Explore · Signal Console', 'Watch the game loop', lines, 'Thirty TIC()s a second. Every one moves x by 2.'),
        centre, right, 'Watch the frame counter · pick how far x moved in one second · mistakes are purple and free');
    mountBot('point');
    var canvas = document.getElementById('tdCanvas');
    var ring = document.getElementById('tdRing');
    var timeline = document.getElementById('tdTimeline');
    timeline.innerHTML = Array.apply(null, new Array(30)).map(function(x, i) {
      return '<i data-tick="' + i + '"></i>';
    }).join('');
    var con = liveConsole(ctx, canvas, function(frame, game) {
      var g = game.get();
      document.getElementById('tdFrame').textContent = 'TIC #' + frame;
      document.getElementById('tdX').textContent = 'x = ' + Math.round(g.x || 0);
      ring.classList.toggle('is-pulse', frame % 2 === 0);
      var k = (frame - 1) % 30;
      timeline.querySelectorAll('i').forEach(function(t, i) {
        t.classList.toggle('is-on', i <= k);
      });
    }, {frames: 30});
    con.restart(E.src);
    ctx.root.querySelectorAll('[data-px]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (done) {
          return;
        }
        var res = B().ticCheck(btn.getAttribute('data-px'));
        if (!res.ok) {
          oops(ctx, res.why, false);
          return;
        }
        done = true;
        clearOops();
        btn.classList.add('is-on');
        r.score += 50;
        paintScore(ctx);
        pose('cheer');
        quip(res.why);
        stamp(ctx.root.querySelector('.td-ticcard'), '30 × 2 = 60');
        ctx.advance();
      });
    });
  }

  // Studio explore 2: a for loop over an array of crabs.

  function setupArray(ctx) {
    var r = ensureRun(ctx);
    var A = B().ARRAY_EXPLORE;
    var done = false;
    var lines = ['TIC() runs 30 times a second.', 'A for loop visits every crab.'];
    var centre = '<div class="pr-card td-console td-arraycard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Signal Console</span><b>crabs.js · 10 crabs in an array (a list)</b>' +
        '<span class="rt-readout" id="tdReadout">Pick the loop condition.</span></div>' +
      '<div class="td-ticrow"><pre class="td-code td-code--big" id="tdArrCode"></pre>' +
      '<div class="td-screen td-screen--big"><canvas id="tdCanvas" width="240" height="136" aria-label="Signal Console screen"></canvas>' +
        '<div class="td-screenbar"><span class="td-ringdot is-pulse"></span><b id="tdDrawn">0 drawn</b><span>crabs.length = 10</span></div></div></div></div>';
    var right = '<div class="pr-card td-askcard">' +
      '<p class="pr-kicker">for (let i = 0; ▢; i++)</p>' +
      '<p class="pr-task" data-critical>Which condition draws all 10 crabs?</p>' +
      '<div class="td-condpicks">' + A.picks.map(function(p) {
        return '<button type="button" class="td-cond" data-cond="' + p.id + '" data-critical><code>' + esc(p.code) + '</code></button>';
      }).join('') + '</div>' +
      '<p class="pr-small">Arrays count from 0: crabs[0] to crabs[9].</p>' +
      '<p class="pr-oops" id="tdOops" role="status"></p></div>';
    shell(ctx, {title: 'Loop an array', pips: pipsAt(1, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(1, 'Explore · Signal Console', 'One loop, ten crabs', lines, 'Ten crabs, one spr() line. The loop does the rest.'),
        centre, right, 'Tap a condition · the console runs it · the Signal Console loops start straight after');
    mountBot('think');
    var canvas = document.getElementById('tdCanvas');
    var sprites = consoleSprites();
    function show(cond) {
      document.getElementById('tdArrCode').innerHTML = esc(B().arrayExploreSrc(cond || '▢')).replace('▢', '<mark>▢</mark>');
    }
    show('');
    paintCanvas(canvas, {draws: [{k: 'cls', c: 0}], hits: []}, {sprites: sprites});
    ctx.root.querySelectorAll('[data-cond]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (done) {
          return;
        }
        var pick = A.picks.filter(function(p) { return p.id === btn.getAttribute('data-cond'); })[0];
        show(pick.code);
        var res = B().arrayCheck(pick.id);
        var frames = res.run.frames;
        if (frames.length) {
          paintCanvas(canvas, frames[frames.length - 1], {sprites: sprites, mark: !res.ok});
        } else {
          paintCanvas(canvas, {draws: [{k: 'cls', c: 0}], hits: []}, {sprites: sprites, mark: true});
        }
        document.getElementById('tdDrawn').textContent = res.crash ? 'crash at i = 10' : res.drawn + ' drawn';
        if (!res.ok) {
          oops(ctx, res.why, false);
          return;
        }
        done = true;
        clearOops();
        btn.classList.add('is-on');
        r.score += 60;
        paintScore(ctx);
        pose('cheer');
        quip(res.why);
        stamp(ctx.root.querySelector('.td-arraycard'), 'All 10 crabs');
        root.setTimeout(function() { ctx.finish(); }, wait(ctx, 700));
      });
    });
  }

  // ---------------------------------------------------------------------
  // Signal Console loop exercises (Grades 7–9).

  function setupConsole(ctx, index, overtime) {
    var r = ensureRun(ctx, overtime);
    var ex = overtime ? B().overtimeConsole(r.grade, r.seed, machine()) : r.consoles[index];
    var flow = flowNames(r.grade);
    live('Loop ' + (index + 1), index + 1, flow.length);
    var st = {runs: 0, busy: false, done: false, started: Date.now(), hintLine: -1, errLine: -1};
    var total = overtime ? 1 : r.consoles.length;
    var left = '<div class="pr-card rt-task td-ctask">' +
      '<p class="pr-kicker">Signal Console · ' + (overtime ? 'overtime' : 'loop ' + (index + 1) + ' of ' + total) + '</p>' +
      '<h2 class="pr-h">' + esc(ex.name) + '</h2>' +
      '<p class="pr-task" data-critical>' + esc(ex.task) + '</p>' +
      '<span class="rt-twist">' + esc({'array-loop': 'New: loop over an array', 'update-loop': 'New: move every crab', collision: 'New: the collision loop',
        spawn: 'New: crabs on a timer, with a limit', 'spawn-wave': 'New: a loop inside the spawn', 'remove-safely': 'New: remove while looping',
        'collision+collect': 'Overtime: two collision loops', 'spawn+collision': 'Overtime: spawn + collide', 'wave+remove': 'Overtime: waves + remove'}[ex.introduces] || 'New twist') + '</span>' +
      meters([{label: 'Lines', id: 'tdLines', value: '0 / ' + ex.cap}, {label: 'No-loop', id: 'tdFree', value: ex.loopFree === Infinity ? '∞' : ex.loopFree + ' lines'},
        {label: r.grade >= 8 ? 'MAX (W1)' : 'Entities', id: 'tdEnt', value: r.grade >= 8 ? String(ex.max) : String(ex.entities)},
        {label: 'Runs', id: 'tdRuns', value: '0'}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="tdHint" data-critical>Show the loop line · hint</button>' +
      '<p class="pr-oops" id="tdOops" role="status"></p>' +
      botBlock(index === 0 ? 'Checks compare ' + ex.frames + ' frames with a working answer. A crash counts as a wrong run.' : 'Read TIC() top to bottom: update, then draw.') + '</div>';
    var centre = '<div class="pr-card td-console td-ccard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Signal Console</span><b>' + esc(ex.id) + '.js · TIC() 30 times a second</b>' +
        '<span class="rt-readout" id="tdReadout">Edit the code. The screen runs it live.</span></div>' +
      editorHtml('tdSrc', ex.starter, 'console program') +
      '<div class="td-apibar">' + ['cls(c)', 'spr(id, x, y)', 'print(text, x, y, c)', 'btn(i)', 'hit(a, b)', 'rnd(n)'].map(function(a) {
        return '<code>' + esc(a) + '</code>';
      }).join('') + (r.grade >= 8 ? '<code class="is-const">MAX = ' + ex.max + '</code>' : '') + (ex.consts.SPAWN ? '<code class="is-const">SPAWN = ' + ex.consts.SPAWN + '</code>' : '') +
        (ex.consts.WAVE ? '<code class="is-const">WAVE = ' + ex.consts.WAVE + '</code>' : '') + '</div></div>';
    var right = '<div class="pr-card td-simcard">' +
      '<p class="pr-kicker">Live · 240×136</p>' +
      '<div class="td-screen"><canvas id="tdCanvas" width="240" height="136" tabindex="0" aria-label="Signal Console screen"></canvas>' +
        '<div class="td-screenbar"><span class="td-ringdot" id="tdRing"></span><b id="tdFrame">TIC #0</b><span id="tdState"></span></div></div>' +
      '<label class="td-toggle"><input type="checkbox" id="tdBoxes"> <span>' + ART().icon('hitbox', 'td-tico') + 'Collision view: hitboxes</span></label>' +
      '<div class="td-watch" id="tdWatch"></div>' +
      '<p class="pr-small">Click the screen to steer with the arrow keys. The checks press the keys for you.</p>' +
      '<div class="rt-saverow"><button type="button" class="pr-back" id="tdReplay" data-critical>Replay</button>' +
      '<button type="button" class="pr-go" id="tdRun" data-critical>' + ART().icon('run', 'rt-ico') + 'Run checks</button></div></div>';
    shell(ctx, {title: overtime ? 'Keep going' : 'Console loops', pips: pipsAt(overtime ? 0 : index, overtime ? 1 : flow.length),
      pipNames: overtime ? ['Overtime'] : flow, stats: stats()}, left, centre, right,
    'Write the loop inside TIC() · the screen replays as you type · Run checks compares ' + ex.frames + ' frames · a crash is one wrong run');
    mountBot(index === 0 ? 'wave' : 'think');
    var ta = document.getElementById('tdSrc');
    var gutter = document.getElementById('tdSrcGutter');
    var paintGutter = bindGutter(ta, gutter, function() {
      var m = {};
      if (st.hintLine >= 0) {
        m[st.hintLine] = 'is-hint';
      }
      if (st.errLine >= 0) {
        m[st.errLine] = 'is-stop';
      }
      return m;
    });
    var ring = document.getElementById('tdRing');
    var con = liveConsole(ctx, document.getElementById('tdCanvas'), function(frame, game) {
      document.getElementById('tdFrame').textContent = 'TIC #' + frame;
      ring.classList.toggle('is-pulse', frame % 2 === 0);
      var g = game.get();
      var bits = [];
      if (g.crabs) {
        bits.push('crabs ' + g.crabs.length);
      }
      if (g.stars) {
        bits.push('stars ' + g.stars.length);
      }
      if (g.lives !== undefined) {
        bits.push('lives ' + g.lives);
      }
      if (g.score !== undefined) {
        bits.push('score ' + g.score);
      }
      document.getElementById('tdState').textContent = bits.join(' · ');
      paintWatch(g, frame);
    }, {consts: ex.consts, seed: ex.seed, onCrash: function(why) {
      document.getElementById('tdReadout').textContent = why;
    }});
    document.getElementById('tdBoxes').addEventListener('change', function(ev) {
      con.hitboxes = ev.target.checked;
    });

    function paintWatch(g, frame) {
      var tiles = [['t (frame)', frame]];
      if (g.crabs) {
        tiles.push(['crabs.length', g.crabs.length, r.grade >= 8 && g.crabs.length >= ex.max]);
      }
      if (g.stars) {
        tiles.push(['stars', g.stars.length]);
      }
      if (g.lives !== undefined) {
        tiles.push(['lives', g.lives]);
      }
      if (g.score !== undefined) {
        tiles.push(['score', g.score]);
      }
      document.getElementById('tdWatch').innerHTML = tiles.slice(0, 4).map(function(x) {
        return '<span class="' + (x[2] ? 'is-max' : '') + '"><small>' + esc(x[0]) + '</small><b>' + esc(x[1]) + '</b></span>';
      }).join('');
    }

    function refresh(restart) {
      var lines = B().lineCount(ta.value);
      document.getElementById('tdLines').textContent = lines + ' / ' + ex.cap;
      ctx.root.querySelector('.td-ctask .kl-meter').classList.toggle('is-over', lines > ex.cap);
      if (restart !== false) {
        var res = con.restart(ta.value);
        st.errLine = res.ok ? -1 : (res.line === undefined ? -1 : res.line);
        document.getElementById('tdReadout').textContent = res.ok ? 'Running live · ' + lines + ' lines' : res.why;
      }
      paintGutter();
    }
    var pending = 0;
    ta.addEventListener('input', function() {
      st.hintLine = -1;
      root.clearTimeout(pending);
      pending = root.setTimeout(function() { refresh(); }, wait(ctx, 380));
      paintGutter();
    });
    ctx.onCleanup(function() {
      root.clearTimeout(pending);
    });
    document.getElementById('tdReplay').addEventListener('click', function() { refresh(); });
    document.getElementById('tdHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      r.hints++;
      ctx.useHint();
      st.hintLine = ex.hintLine;
      paintGutter();
      quip('Line ' + (ex.hintLine + 1) + ': ' + ex.hintText);
      pose('point');
    });

    function runIt() {
      if (st.busy || st.done) {
        return;
      }
      clearOops();
      var res = B().consoleCheck(ex, ta.value);
      if (res.over || res.compile) {
        st.errLine = res.line === undefined ? -1 : res.line;
        paintGutter();
        oops(ctx, res.why, false);
        return;
      }
      st.runs++;
      r.runs++;
      document.getElementById('tdRuns').textContent = String(st.runs);
      if (!res.ok) {
        st.errLine = res.crash && res.line >= 0 ? res.line : -1;
        paintGutter();
        if (res.run && res.run.frames && res.run.frames.length) {
          con.replay(res.run.frames, res.frame === undefined ? res.run.frames.length - 1 : res.frame, true);
        }
        document.getElementById('tdReadout').textContent = res.crash ? res.why : 'Check failed at frame ' + ((res.frame || 0) + 1) + '.';
        oops(ctx, res.why);
        return;
      }
      st.done = true;
      var score = B().consoleScore(ex, st.runs, res.lines);
      r.score += score;
      paintScore(ctx);
      ctx.recordAttempt(true);
      var result = {id: ex.id, introduces: ex.introduces, lines: res.lines, cap: ex.cap, refLines: ex.refLines, runs: st.runs, frames: ex.frames,
        max: ex.max, score: score, sec: Math.round((Date.now() - st.started) / 1000)};
      if (!overtime) {
        r.results[index] = result;
      }
      saveBest(ex.id, {lines: res.lines, cap: ex.cap, runs: st.runs, score: score});
      ta.readOnly = true;
      refresh();
      pose('cheer');
      quip(res.lines <= ex.refLines ? 'Every frame matches. Tight loop.' : 'Every frame matches the working answer.');
      document.getElementById('tdReadout').textContent = ex.frames + ' frames match · ' + res.lines + ' lines.';
      stamp(ctx.root.querySelector('.td-ccard'), ex.frames + ' frames · ' + res.lines + ' lines');
      if (overtime) {
        if (root.ThinkaBonus && ThinkaBonus.recordRound) {
          ThinkaBonus.recordRound('t1w7', true);
        }
        root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
        return;
      }
      ctx.advance();
    }
    document.getElementById('tdRun').addEventListener('click', runIt);
    refresh();
  }

  // ---------------------------------------------------------------------
  // CAT Desk · Survey Loop (Grades 8–9), inside Signal OS.

  function surveyRail(stage, kicker, title, botText) {
    return '<div class="pr-card td-cyclecard">' +
      '<p class="pr-kicker">' + esc(kicker) + '</p><h2 class="pr-h">' + esc(title) + '</h2>' +
      '<div class="td-cyclewrap" id="tdCycle">' + ART().cycle(stage) + '</div>' +
      meters([{label: 'Responses', id: 'tdResp', value: '—'}, {label: 'Cards', id: 'tdCards', value: '0'}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="tdHint" data-critical>What to look for · hint</button>' +
      '<p class="pr-oops" id="tdOops" role="status"></p>' +
      botBlock(botText) + '</div>';
  }

  function sheetHtml(data, opts) {
    var o = opts || {};
    var cleaned = o.cleaned || {};
    var head = '<tr><th class="td-col-n">#</th><th>Grade</th><th>Finished?</th><th>Crab speed</th><th>Best twist</th></tr>';
    var row = function(r, ri) {
      var cell = function(field) {
        var d = data.dirty.filter(function(x) { return x.row === ri && x.field === field; })[0];
        var raw = d && !cleaned[ri + ':' + field] ? d.raw : (field === 'twist' && d && cleaned[ri + ':' + field] ? '(missing)' : String(r[field]));
        var dirty = d && !cleaned[ri + ':' + field];
        return '<td class="' + (dirty ? 'is-dirty' : (d ? 'is-clean' : '')) + (field === 'speed' ? ' is-num' : '') + '"' +
          (o.tap ? ' data-cell="' + ri + ':' + field + '"' : '') + '>' + esc(raw === '' ? ' ' : raw) + '</td>';
      };
      return '<tr><td class="td-col-n">' + (ri + 2) + '</td><td class="is-num">' + r.grade + '</td>' + cell('finished') + cell('speed') + cell('twist') + '</tr>';
    };
    var half = Math.ceil(data.rows.length / 2);
    var a = data.rows.slice(0, half);
    var b = data.rows.slice(half);
    return '<div class="td-sheetcols"><table class="td-sheet">' + head + a.map(function(r, i) { return row(r, i); }).join('') + '</table>' +
      '<table class="td-sheet">' + head + b.map(function(r, i) { return row(r, i + half); }).join('') + '</table></div>';
  }

  function formHtml(cards, answers, title, now) {
    var qs = cards.filter(function(c) { return c.stage === 'Question'; });
    return '<div class="td-form"><div class="td-formhead">' + ART().icon('survey', 'td-fico') + '<b>' + esc(title || 'My game') + ' · playtest survey</b><span>draft</span></div>' +
      '<ol class="td-qlist">' + qs.map(function(c) {
        var a = answers[c.id];
        var verdict = a ? (c.id.indexOf('t-') === 0 ? 'Answer: ' + c.choices.filter(function(x) { return x.id === a; })[0].label :
          ({fair: 'Fair · keep', leading: 'Leading · rewrite', double: 'Two in one · split', vague: 'Vague · sharpen'}[a])) : '';
        return '<li class="' + (a ? (a === 'fair' || c.id.indexOf('t-') === 0 ? 'is-keep' : 'is-fix') : (now === c.id ? 'is-now' : '')) + '"><p>' + esc(c.quote) + '</p>' +
          (verdict ? '<em>' + esc(verdict) + '</em>' : '<em class="is-wait">…</em>') + '</li>';
      }).join('') + '</ol></div>';
  }

  function setupSurvey(ctx, part) {
    var r = ensureRun(ctx);
    var sv = r.survey;
    var data = sv.data;
    var flow = flowNames(r.grade);
    var at = flow.indexOf(part === 'tally' ? 'Tally' : 'Survey');
    live(part === 'tally' ? 'Tally' : 'Survey', at + 1, flow.length);
    var cards = sv.cards.filter(function(c) {
      return part === 'tally' ? (c.stage === 'Process' || c.stage === 'Present' || c.stage === 'Decide') : (c.stage === 'Question' || c.stage === 'Collect');
    });
    r.surveyResult = r.surveyResult || {answers: {}, wrong: 0, cards: 0, decision: null, spawn: 0, cleaned: 0};
    var res = r.surveyResult;
    var s = {index: 0, cleaned: {}, view: part === 'tally' ? 'sheet' : 'form', collected: part === 'tally' ? data.n : 0};
    var c0 = cart();
    var left = surveyRail(cards[0].stage, 'CAT Desk · Information management', part === 'tally' ? 'Process, present, decide' : 'Question, then collect',
        part === 'tally' ? 'Clean first. Then count. Then the chart.' : 'Good questions get answers you can use.');
    var right = '<div class="pr-card td-surveyside" id="tdSide"></div>';
    shell(ctx, {title: 'Survey Loop', cat: true, pips: pipsAt(at, flow.length), pipNames: flow, stats: stats()},
        left, '<div class="kl-desk rt-desk td-desk" id="tdDesk" data-critical></div>', right,
        part === 'tally' ? 'Tap the messy cells · pick the formula · pick the chart · pick the decision the data supports · purple means look again' :
          'Judge each draft question · choose answer types · ' + (r.grade >= 9 ? 'choose who to ask · ' : '') + 'then collect the playtest answers');
    mountBot(part === 'tally' ? 'think' : 'wave');
    var desk = ThinkaOS.desktop(document.getElementById('tdDesk'), {wallpaper: ART().coast('night'), clock: part === 'tally' ? '11:52' : '11:47'});
    var aw = desk.area ? desk.area.clientWidth : 760;
    var ah = desk.area ? desk.area.clientHeight : 500;
    var win = desk.open({id: 'survey', title: 'Survey Loop · ' + (part === 'tally' ? 'responses.sheet' : 'playtest.form'), icon: 'Spreadsheet', x: 6, y: 6,
      w: (aw || 760) - 12, h: (ah || 500) - 12, closable: false});
    win.body.innerHTML = '<div class="td-oswin"><div class="pl-dbtabs td-tabs" id="tdTabs"></div><div class="td-viewwrap" id="tdView"></div>' +
      '<p class="pl-sql td-formula" id="tdFormula"></p></div>';
    document.getElementById('tdResp').textContent = part === 'tally' ? String(data.n) : '0';

    function cur() {
      return cards[s.index] || null;
    }

    function paintView() {
      var tabs = [['form', 'Form'], ['sheet', 'Sheet'], ['chart', 'Chart']];
      document.getElementById('tdTabs').innerHTML = tabs.map(function(t) {
        return '<span class="' + (s.view === t[0] ? 'is-on' : '') + '">' + t[1] + '</span>';
      }).join('') + '<span>' + data.n + ' playtesters · Grades 4–9</span>';
      var view = document.getElementById('tdView');
      var c = cur();
      if (s.view === 'form') {
        view.innerHTML = formHtml(sv.cards, res.answers, c0.title, c ? c.id : '') +
          (s.collected ? '<div class="td-collect"><b>' + s.collected + '</b><span>responses in</span><i style="width:' + Math.round(s.collected / data.n * 100) + '%"></i></div>' : '');
      } else if (s.view === 'sheet') {
        view.innerHTML = sheetHtml(data, {cleaned: s.cleaned, tap: c && c.kind === 'clean'});
        view.querySelectorAll('[data-cell]').forEach(function(td) {
          td.addEventListener('click', function() {
            var p = td.getAttribute('data-cell').split(':');
            tapCell(Number(p[0]), p[1]);
          });
        });
      } else {
        var bars = B().chartBars(data, 0);
        var mis = res.answers.misleading;
        view.innerHTML = '<div class="td-chartview"><div class="td-bigchart"><p>Crab speed · how many players chose each rating</p>' +
          ART().chart('bar', bars, {w: 420, h: 220, values: true, highlight: data.tooFast ? 4 : 0}) + '</div>' +
          '<div class="td-chartnote"><b>Average ' + data.average + ' / 5</b><span>' + data.finished + ' of ' + data.n + ' finished Level 1</span>' +
          (mis ? '<span class="td-honest">Axis from 0: honest bars</span>' : '') +
          (res.decision ? '<span class="td-decision">Decision: ' + esc(res.decision) + '</span>' : '') + '</div></div>';
      }
      var fx = document.getElementById('tdFormula');
      fx.textContent = s.view === 'sheet' ? (res.answers.countif ? '=COUNTIF(C2:C' + (data.n + 1) + ',"Yes") → ' + data.finished +
        (res.answers.average ? '   ·   =AVERAGE(D2:D' + (data.n + 1) + ') → ' + data.average : '') : 'A formula filled down a column is a loop over every row.') :
        (s.view === 'form' ? 'question → collect → process → present → decide' : 'Present: the chart that fits the data, honestly drawn.');
    }

    function paintSide() {
      var c = cur();
      var host = document.getElementById('tdSide');
      document.getElementById('tdCards').textContent = s.index + ' / ' + cards.length;
      document.getElementById('tdCycle').innerHTML = ART().cycle(c ? c.stage : (part === 'tally' ? 'Decide' : 'Collect'));
      if (!c) {
        host.innerHTML = '<p class="pr-kicker">Survey Loop</p><h3 class="pl-h3">Done</h3>';
        return;
      }
      var html = '<p class="pr-kicker">' + esc(c.stage) + ' · card ' + (s.index + 1) + ' of ' + cards.length + '</p>';
      if (c.quote) {
        html += '<p class="td-quote">' + esc(c.quote) + '</p>';
      }
      html += '<p class="pr-task" data-critical>' + esc(c.prompt) + '</p>';
      if (c.kind === 'collect') {
        html += '<button type="button" class="pr-go td-collectbtn" id="tdCollect" data-critical>' + ART().icon('survey', 'rt-ico') + 'Collect the answers</button>';
      } else if (c.kind === 'clean') {
        var left2 = data.dirty.length - Object.keys(s.cleaned).length;
        html += '<div class="td-cleancount"><b id="tdLeft">' + left2 + '</b><span>messy answers left</span></div>' +
          '<p class="pr-small">Look for answers that aren\'t exactly Yes or No, a rating outside 1–5, or a blank.</p>';
      } else if (c.kind === 'chart') {
        var bars = B().chartBars(data, 0);
        html += '<div class="td-chartpicks">' + c.choices.map(function(ch) {
          var kind = ch.id === 'axis0' ? 'bar' : ch.id;
          return '<button type="button" class="td-chartpick" data-pick="' + ch.id + '" data-critical>' + ART().chart(kind, bars, {w: 120, h: 78}) +
            '<span>' + esc(ch.label) + '</span></button>';
        }).join('') + '</div>';
      } else {
        html += '<div class="td-choices' + (c.choices.length > 3 ? ' is-four' : '') + (c.id === 'decide' || c.id === 'sample' || c.id === 'countif' ? ' is-long' : '') + '">' +
          c.choices.map(function(ch) {
            return '<button type="button" class="td-choice" data-pick="' + esc(ch.id) + '" data-critical>' + esc(ch.label) + '</button>';
          }).join('') + '</div>';
      }
      host.innerHTML = html;
      host.querySelectorAll('[data-pick]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          pick(btn.getAttribute('data-pick'));
        });
      });
      var cb = document.getElementById('tdCollect');
      if (cb) {
        cb.addEventListener('click', collect);
      }
    }

    function nextCard(why) {
      clearOops();
      var c = cur();
      res.cards++;
      s.index++;
      r.score += 30;
      paintScore(ctx);
      sfx('snap');
      pose('proud');
      quip(why);
      var n = cur();
      if (n && n.stage === 'Present') {
        s.view = 'chart';
      } else if (n && (n.kind === 'clean' || n.stage === 'Process')) {
        s.view = 'sheet';
      }
      if (c && c.id === 'chart') {
        s.view = 'chart';
      }
      paintView();
      paintSide();
      if (!n) {
        if (part === 'tally') {
          stamp(ctx.root.querySelector('.td-desk'), 'Decision · ' + (res.spawn ? 'crab every ' + res.spawn + ' s' : 'made'));
        } else {
          stamp(ctx.root.querySelector('.td-desk'), data.n + ' responses in');
        }
        ctx.advance();
      }
    }

    function pick(v) {
      var c = cur();
      if (!c) {
        return;
      }
      var chk = B().surveyCheck(c, v);
      if (!chk.ok) {
        res.wrong++;
        r.cat.wrong++;
        oops(ctx, chk.why);
        var btn = ctx.root.querySelector('[data-pick="' + v + '"]');
        if (btn) {
          btn.classList.add('is-no');
        }
        return;
      }
      res.answers[c.id] = v;
      if (c.id === 'decide') {
        res.decision = c.choices.filter(function(x) { return x.id === v; })[0].label;
        res.spawn = c.spawn;
      }
      nextCard(chk.why);
    }

    function collect() {
      var btn = document.getElementById('tdCollect');
      btn.disabled = true;
      s.view = 'form';
      var step = function() {
        s.collected = Math.min(data.n, s.collected + Math.ceil(data.n / 6));
        document.getElementById('tdResp').textContent = String(s.collected);
        paintView();
        if (s.collected < data.n) {
          root.setTimeout(step, wait(ctx, 140));
          return;
        }
        sfx('whoosh');
        nextCard(cur().why);
      };
      step();
    }

    function tapCell(ri, field) {
      var c = cur();
      if (!c || c.kind !== 'clean' || s.cleaned[ri + ':' + field]) {
        return;
      }
      var t = B().cleanTap(data, ri, field);
      if (!t.ok) {
        oops(ctx, t.why, false);
        return;
      }
      s.cleaned[ri + ':' + field] = 1;
      res.cleaned++;
      clearOops();
      sfx('tap');
      quip(t.why);
      paintView();
      var left2 = data.dirty.length - Object.keys(s.cleaned).length;
      var lel = document.getElementById('tdLeft');
      if (lel) {
        lel.textContent = String(left2);
      }
      if (left2 === 0) {
        nextCard(c.why);
      }
    }

    document.getElementById('tdHint').addEventListener('click', function() {
      var c = cur();
      if (!c) {
        return;
      }
      r.hints++;
      r.cat.hints++;
      ctx.useHint();
      pose('point');
      if (c.kind === 'clean') {
        var d = data.dirty.filter(function(x) { return !s.cleaned[x.row + ':' + x.field]; })[0];
        if (d) {
          var td = ctx.root.querySelector('[data-cell="' + d.row + ':' + d.field + '"]');
          if (td) {
            td.classList.add('is-hint');
          }
          quip('Row ' + (d.row + 2) + ': ' + (d.raw === '' ? 'a blank answer.' : '"' + d.raw + '" is not a clean answer.'));
        }
        return;
      }
      quip({Question: 'Does it push an answer? Ask two things? Say nothing clear?', Collect: 'Who will play it? Ask a mix of them.',
        Process: 'Count matches with COUNTIF. AVERAGE adds and divides.', Present: 'Categories side by side: bars. Check where the axis starts.',
        Decide: 'Pick what the numbers actually say.'}[c.stage] || 'Read the card again.');
    });
    paintView();
    paintSide();
  }

  // ---------------------------------------------------------------------
  // Creative choice point: spawn rhythm, animation frames, bonus twist (never wrong).

  function startTide(grade) {
    var c = cart();
    var saved = c.rules && c.rules.spawn && c.rules.twist ? {spawn: c.rules.spawn, twist: c.rules.twist, anim: c.rules.anim} : null;
    if (saved) {
      return B().cleanTide(saved);
    }
    var t = B().cleanTide(B().DEFAULT_TIDE);
    if (grade === 6) {
      t.twist = B().cleanTwist({kind: 'wave-pattern'});
    }
    if (run && run.surveyResult && run.surveyResult.spawn) {
      t.spawn.everySec = run.surveyResult.spawn;
    }
    return t;
  }

  function twistGroups(tide, opts) {
    var o = opts || {};
    var t = tide.twist;
    var icons = {'speed-ramp': 'speed', 'wave-pattern': 'wave', 'collectible-combo': 'combo'};
    var nums = '';
    if (t.kind === 'speed-ramp') {
      nums = '<span class="pl-pts">every <button type="button" class="pl-stepbtn" data-step="ramp:-1" aria-label="sooner">−</button><b id="tdTw1">' + t.everySec + ' s</b>' +
        '<button type="button" class="pl-stepbtn" data-step="ramp:1" aria-label="later">+</button></span>' +
        '<span class="pl-pts">× <button type="button" class="pl-stepbtn" data-step="rampx:-1" aria-label="gentler">−</button><b id="tdTw2">' + t.step + '</b>' +
        '<button type="button" class="pl-stepbtn" data-step="rampx:1" aria-label="steeper">+</button></span>';
    } else if (t.kind === 'wave-pattern') {
      nums = B().WAVE_ROWS.map(function(w, i) {
        return '<button type="button" class="pl-combo' + (w.join() === t.rows.join() ? ' is-on' : '') + '" data-rows="' + i + '">' + w.join(' · ') + '</button>';
      }).join('');
    } else {
      nums = '<span class="pl-pts">after <button type="button" class="pl-stepbtn" data-step="after:-1" aria-label="fewer">−</button><b id="tdTw1">' + t.after + '</b>' +
        '<button type="button" class="pl-stepbtn" data-step="after:1" aria-label="more">+</button></span>' +
        '<span class="pl-pts">× <button type="button" class="pl-stepbtn" data-step="cx:-1" aria-label="less">−</button><b id="tdTw2">' + t.x + '</b>' +
        '<button type="button" class="pl-stepbtn" data-step="cx:1" aria-label="more">+</button></span>';
    }
    return '<div class="pl-group"><p class="pl-gtitle">Spawn rhythm · how often crabs appear</p><div class="td-spawnrow">' +
        '<span class="pl-pts">every <button type="button" class="pl-stepbtn" id="tdSpDown" aria-label="spawn sooner" data-critical>−</button><b id="tdSp">' + tide.spawn.everySec + ' s</b>' +
        '<button type="button" class="pl-stepbtn" id="tdSpUp" aria-label="spawn later" data-critical>+</button></span>' +
        '<button type="button" class="pl-combo' + (tide.spawn.burst ? ' is-on' : '') + '" id="tdBurst" aria-pressed="' + (tide.spawn.burst ? 'true' : 'false') + '">' +
          ART().icon('burst', 'td-tico') + 'bursts of 3</button></div>' +
        '<div class="td-rhythm" id="tdRhythm"></div></div>' +
      '<div class="pl-group"><p class="pl-gtitle">Bonus twist</p><div class="pl-choices">' + B().TWISTS.map(function(c) {
        return '<button type="button" class="pl-choice' + (t.kind === c.id ? ' is-on' : '') + '" data-twist="' + c.id + '" title="' + esc(c.note) + '" data-critical>' +
          ART().icon(icons[c.id], 'pl-cico') + '<span>' + esc(c.label) + '</span></button>';
      }).join('') + '</div><div class="pl-scorerow td-twistnums">' + nums + '</div></div>' +
      (o.survey ? '<p class="td-surveytip">' + ART().icon('survey', 'td-tico') + esc(o.survey) + '</p>' : '');
  }

  function rhythmHtml(sim) {
    var secs = 30;
    var many = sim.spawns.length > 10;
    return '<div class="td-rhythmbar' + (many ? ' is-many' : '') + '">' + sim.spawns.map(function(sp) {
      return '<i style="left:calc(8px + (100% - 16px) * ' + (sp.sec / secs).toFixed(3) + ')" class="' + (sp.count > 1 ? 'is-big' : '') + '" title="' + sp.count + ' at ' + sp.sec + ' s">' +
        (sp.count > 1 && !many ? sp.count : '') + '</i>';
    }).join('') + '</div><div class="td-rhythmscale"><span>0 s</span><span>15 s</span><span>30 s</span></div>';
  }

  /** Bind the twist cards; onChange(key) after every change. */
  function bindTwist(ctx, tide, onChange) {
    function rebuild() {
      var host = ctx.root.querySelector('.td-twistnums');
      var tmp = document.createElement('div');
      tmp.innerHTML = twistGroups(tide);
      host.innerHTML = tmp.querySelector('.td-twistnums').innerHTML;
      bindNums();
    }
    function cycleIn(list, v, dir) {
      var i = list.indexOf(v);
      return list[Math.max(0, Math.min(list.length - 1, (i === -1 ? 0 : i) + dir))];
    }
    function bindNums() {
      ctx.root.querySelectorAll('[data-step]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var p = btn.getAttribute('data-step').split(':');
          var dir = Number(p[1]);
          var t = tide.twist;
          if (p[0] === 'ramp') {
            t.everySec = cycleIn(B().RAMP_EVERY, t.everySec, dir);
          } else if (p[0] === 'rampx') {
            t.step = cycleIn(B().RAMP_STEP, t.step, dir);
          } else if (p[0] === 'after') {
            t.after = Math.max(2, Math.min(5, t.after + dir));
          } else {
            t.x = Math.max(2, Math.min(3, t.x + dir));
          }
          sfx('tap');
          rebuild();
          onChange('numbers');
        });
      });
      ctx.root.querySelectorAll('[data-rows]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          tide.twist.rows = B().WAVE_ROWS[Number(btn.getAttribute('data-rows'))].slice();
          sfx('tap');
          rebuild();
          onChange('numbers');
        });
      });
    }
    ctx.root.querySelectorAll('[data-twist]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        tide.twist = B().cleanTwist({kind: btn.getAttribute('data-twist')});
        ctx.root.querySelectorAll('[data-twist]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        sfx('tap');
        rebuild();
        onChange('twist');
      });
    });
    function setSpawn(dir) {
      tide.spawn.everySec = Math.max(1, Math.min(5, tide.spawn.everySec + dir));
      document.getElementById('tdSp').textContent = tide.spawn.everySec + ' s';
      sfx('tap');
      onChange('spawn');
    }
    document.getElementById('tdSpUp').addEventListener('click', function() { setSpawn(1); });
    document.getElementById('tdSpDown').addEventListener('click', function() { setSpawn(-1); });
    var burst = document.getElementById('tdBurst');
    burst.addEventListener('click', function() {
      tide.spawn.burst = tide.spawn.burst ? 0 : 3;
      burst.classList.toggle('is-on', !!tide.spawn.burst);
      burst.setAttribute('aria-pressed', tide.spawn.burst ? 'true' : 'false');
      sfx('tap');
      onChange('burst');
    });
    bindNums();
    return {rebuild: rebuild};
  }

  /** The live preview on the child's own W5 level: crabs on the rhythm, the walk in two frames. */
  function tidePreview(ctx, hostId, hudId, getSprites) {
    var lv = levelTiles();
    var theme = themeId();
    var colours = palette();
    var hz = (RB().THEME_HAZARDS[theme] || RB().THEME_HAZARDS['karoo-dusk']);
    var timer = 0;
    var api = {last: null};
    function stop() {
      root.clearTimeout(timer);
    }
    api.replay = function(tide) {
      stop();
      var sim = B().simulate(lv.tiles, tide, {cap: 10});
      api.last = sim;
      var i = 0;
      var host = document.getElementById(hostId);
      var hudEl = document.getElementById(hudId);
      function step() {
        if (!host || !document.body.contains(host)) {
          return;
        }
        var f = sim.frames[Math.min(i, sim.frames.length - 1)];
        var t = lv.tiles.replace(/[S*r]/g, '.').split('');
        f.items.forEach(function(it) {
          t[it.y * 12 + it.x] = '*';
        });
        f.crabs.forEach(function(c) {
          t[c.y * 12 + c.x] = 'r';
        });
        t[f.hero.y * 12 + f.hero.x] = 'S';
        var sp = getSprites();
        var frame = f.frame;
        var use = {
          hero: sp.hero ? {w: sp.hero.w, h: sp.hero.h, grid: frame && sp.hero.grid2 ? sp.hero.grid2 : sp.hero.grid} : null,
          enemy: sp.enemy ? {w: sp.enemy.w, h: sp.enemy.h, grid: frame && sp.enemy.grid2 ? sp.enemy.grid2 : sp.enemy.grid} : null,
          collectible: sp.collectible || null
        };
        host.innerHTML = RART().themedMap(t.join(''), {palette: colours, sprites: use, hazards: hz, goal: hz.goal}) +
          (f.events.indexOf('spawn') !== -1 ? '<span class="pl-fx td-fx--spawn">Spawn!</span>' : '') +
          (f.events.indexOf('combo') !== -1 ? '<span class="pl-fx pl-fx--double">Combo ×' + tide.twist.x + '</span>' : '') +
          (f.events.indexOf('hit') !== -1 ? '<span class="pl-fx pl-fx--hit">Ouch</span>' : '');
        if (hudEl) {
          hudEl.innerHTML = '<span><small>Time</small><b>' + Math.floor(f.sec) + ' s</b></span><span><small>Crabs</small><b>' + f.crabs.length + '</b></span>' +
            '<span><small>Speed</small><b>×' + f.speed + '</b></span><span><small>Score</small><b>' + f.score + '</b></span>' +
            '<span class="pl-verdict">' + (i >= sim.frames.length - 1 ? 'Loop again…' : 'Playing · frame ' + (frame + 1)) + '</span>';
        }
        i++;
        if (i < sim.frames.length) {
          timer = root.setTimeout(step, wait(ctx, 250));
        } else {
          timer = root.setTimeout(function() {
            i = 0;
            step();
          }, ctx && ctx.fast ? 60000 : 1200);
        }
      }
      step();
      return sim;
    };
    api.stop = stop;
    ctx.onCleanup(stop);
    return api;
  }

  function setupTwist(ctx) {
    var r = ensureRun(ctx);
    if (studio(r.grade)) {
      setupTwistStudio(ctx);
      return;
    }
    var flow = flowNames(r.grade);
    live('Twist', flow.length, flow.length);
    var tide = startTide(r.grade);
    r.tide = tide;
    var touched = {};
    var c0 = cart();
    var lv = levelTiles();
    var cast = castSprites();
    var frames = {
      hero: {w: cast.hero.w, h: cast.hero.h, f1: cast.hero.grid.slice(), f2: (cast.hero.grid2 || B().frame2(cast.hero.grid, cast.hero.w, cast.hero.h, tide.anim.style)).slice(),
        from: cast.hero.from, edited: !!cast.hero.grid2},
      enemy: {w: cast.enemy.w, h: cast.enemy.h, f1: cast.enemy.grid.slice(), f2: (cast.enemy.grid2 || B().frame2(cast.enemy.grid, cast.enemy.w, cast.enemy.h, tide.anim.style)).slice(),
        from: cast.enemy.from, edited: !!cast.enemy.grid2}
    };
    var slot = 'hero';
    var colours = palette();
    var left = '<div class="pr-card pl-rulecardrail td-twistrail">' +
      '<p class="pr-kicker">Your game · Game loop · your choice</p><h2 class="pr-h">Spawns, frames, twist</h2>' +
      twistGroups(tide) + '</div>';
    var centre = '<div class="pr-card pl-previewcard td-previewcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag td-tag">Preview</span><b>' + esc(c0.title || 'My game') + ' · Level 1</b>' +
        '<span class="rt-readout">' + (lv.own ? 'Your Week 5 level' : 'A starter level (no Level 1 yet)') + '</span>' +
        '<button type="button" class="pr-back" id="tdReplay" data-critical>Replay</button></div>' +
      '<div class="pl-simhud" id="tdSimHud"></div>' +
      '<div class="pl-simwrap" id="tdSim"></div>' +
      '<ol class="td-loopblocks" id="tdLoopBlocks"></ol></div>';
    var right = '<div class="pr-card td-framecard">' +
      '<p class="pr-kicker">Animation · two frames</p>' +
      '<div class="td-slots"><button type="button" class="td-slot is-on" data-slot="hero" data-critical>Hero</button>' +
        '<button type="button" class="td-slot" data-slot="enemy" data-critical>Rival</button>' +
        '<label class="td-toggle td-toggle--anim"><input type="checkbox" id="tdAnim"' + (tide.anim.frames === 2 ? ' checked' : '') + '> <span>2-frame walk</span></label></div>' +
      '<div class="td-frames"><div class="td-framebox"><small>Frame 1</small><div id="tdF1"></div></div>' +
        '<div class="td-framebox is-edit"><small>Frame 2 · tap a pixel</small><div id="tdF2" data-critical></div></div></div>' +
      '<div class="td-styles">' + [['step', 'Step'], ['bob', 'Bob'], ['wave', 'Lean']].map(function(s) {
        return '<button type="button" class="pl-combo' + (tide.anim.style === s[0] ? ' is-on' : '') + '" data-style="' + s[0] + '">' + s[1] + '</button>';
      }).join('') + '<span class="pl-pts">speed <button type="button" class="pl-stepbtn" id="tdFpsDown" aria-label="slower">−</button><b id="tdFps">' + tide.anim.fps + '</b>' +
        '<button type="button" class="pl-stepbtn" id="tdFpsUp" aria-label="faster">+</button></span></div>' +
      '<div class="td-swatches" id="tdSwatches"></div>' +
      '<div class="td-walk"><div class="td-walkstage" id="tdWalk"></div><p><b>Walk cycle</b><span id="tdWalkNote">frame 1 → frame 2, forever</span></p></div>' +
      '<button type="button" class="pr-go" id="tdSave" data-critical>Save game loop · v0.3</button></div>';
    shell(ctx, {title: 'Twist', pips: pipsAt(flow.length - 1, flow.length), pipNames: flow, stats: stats()}, left, centre, right,
        'Set the spawn rhythm · pick a twist and its numbers · tweak frame 2 · the preview plays your own level, forever');
    var sim = tidePreview(ctx, 'tdSim', 'tdSimHud', function() {
      var anim = tide.anim.frames === 2;
      return {hero: {w: frames.hero.w, h: frames.hero.h, grid: frames.hero.f1, grid2: anim ? frames.hero.f2 : null},
        enemy: {w: frames.enemy.w, h: frames.enemy.h, grid: frames.enemy.f1, grid2: anim ? frames.enemy.f2 : null},
        collectible: cast.collectible};
    });
    var ink = 1;

    function pixels(grid, w, h, edit) {
      var size = 8;
      var out = '<svg class="td-pix" viewBox="0 0 ' + (w * size) + ' ' + (h * size) + '" shape-rendering="crispEdges"' + (edit ? ' data-edit="1"' : '') + '>';
      for (var y = 0; y < h; y++) {
        for (var x = 0; x < w; x++) {
          var v = grid[y * w + x];
          out += '<rect x="' + x * size + '" y="' + y * size + '" width="' + size + '" height="' + size + '" fill="' + (v ? colours[(v - 1) % 4] : ((x + y) % 2 ? '#F2EADB' : '#FBF6EC')) +
            '"' + (edit ? ' data-px="' + (y * w + x) + '"' : '') + '/>';
        }
      }
      return out + '</svg>';
    }

    function paintFrames() {
      var f = frames[slot];
      document.getElementById('tdF1').innerHTML = pixels(f.f1, f.w, f.h, false);
      document.getElementById('tdF2').innerHTML = pixels(f.f2, f.w, f.h, true);
      document.getElementById('tdSwatches').innerHTML = '<span>Paint</span>' + [0, 1, 2, 3, 4].map(function(v) {
        return '<button type="button" class="td-swatch' + (v === ink ? ' is-on' : '') + '" data-ink="' + v + '" style="background:' +
          (v ? colours[v - 1] : 'repeating-linear-gradient(45deg,#FBF6EC 0 4px,#E6DBC6 4px 8px)') + '" aria-label="' + (v ? 'colour ' + v : 'see-through') + '"></button>';
      }).join('');
      ctx.root.querySelectorAll('[data-ink]').forEach(function(b) {
        b.addEventListener('click', function() {
          ink = Number(b.getAttribute('data-ink'));
          paintFrames();
        });
      });
    }

    document.getElementById('tdF2').addEventListener('click', function(ev) {
      var px = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-px');
      if (px === null || px === undefined) {
        return;
      }
      var f = frames[slot];
      f.f2[Number(px)] = f.f2[Number(px)] === ink ? 0 : ink;
      f.edited = true;
      touched.frames = 1;
      paintFrames();
      walk();
      sfx('tap');
    });

    var walkF = 0;
    var walkTimer = 0;
    function walk() {
      root.clearTimeout(walkTimer);
      var host = document.getElementById('tdWalk');
      if (!host || !document.body.contains(host)) {
        return;
      }
      var anim = tide.anim.frames === 2;
      walkF = anim ? 1 - walkF : 0;
      host.innerHTML = ['hero', 'enemy'].map(function(k) {
        var f = frames[k];
        return ART().spriteSvg(walkF ? f.f2 : f.f1, f.w, f.h, colours, 56, 'td-walksprite' + (walkF ? ' is-f2' : ''));
      }).join('');
      document.getElementById('tdWalkNote').textContent = anim ? 'frame ' + (walkF + 1) + ' of 2 · ' + tide.anim.fps + ' a second' : 'one frame: no walk cycle';
      walkTimer = root.setTimeout(walk, ctx && ctx.fast ? 60000 : Math.round(1000 / tide.anim.fps));
    }
    ctx.onCleanup(function() {
      root.clearTimeout(walkTimer);
    });

    function paint() {
      walk();
      document.getElementById('tdLoopBlocks').innerHTML = B().loopBlocks(tide, c0.rules && c0.rules.enemy).map(function(b) {
        return '<li class="pl-rblock td-lblock--' + b.kind + '">' + esc(b.text) + '</li>';
      }).join('');
      var s = sim.replay(tide);
      document.getElementById('tdRhythm').innerHTML = rhythmHtml(s);
    }

    bindTwist(ctx, tide, function(key) {
      touched[key] = 1;
      quip({spawn: 'Every ' + tide.spawn.everySec + ' s: that is a loop with a clock.', burst: tide.spawn.burst ? 'Three at once: a loop inside the spawn.' : 'One crab per spawn.',
        twist: B().TWISTS.filter(function(x) { return x.id === tide.twist.kind; })[0].note, numbers: 'Watch the preview change.'}[key] || 'Watch the preview.');
      paint();
    });
    ctx.root.querySelectorAll('[data-slot]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        slot = btn.getAttribute('data-slot');
        ctx.root.querySelectorAll('[data-slot]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        paintFrames();
      });
    });
    ctx.root.querySelectorAll('[data-style]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        tide.anim.style = btn.getAttribute('data-style');
        ['hero', 'enemy'].forEach(function(k) {
          frames[k].f2 = B().frame2(frames[k].f1, frames[k].w, frames[k].h, tide.anim.style);
        });
        ctx.root.querySelectorAll('[data-style]').forEach(function(b) { b.classList.toggle('is-on', b === btn); });
        touched.frames = 1;
        sfx('tap');
        paintFrames();
        paint();
      });
    });
    document.getElementById('tdAnim').addEventListener('change', function(ev) {
      tide.anim.frames = ev.target.checked ? 2 : 1;
      touched.frames = 1;
      quip(ev.target.checked ? 'Frame 1, frame 2, forever: a walk cycle.' : 'One frame: the characters glide.');
      paint();
    });
    [['tdFpsUp', 1], ['tdFpsDown', -1]].forEach(function(x) {
      document.getElementById(x[0]).addEventListener('click', function() {
        var list = [2, 4, 6];
        tide.anim.fps = list[Math.max(0, Math.min(2, list.indexOf(tide.anim.fps) + x[1]))];
        document.getElementById('tdFps').textContent = String(tide.anim.fps);
        paint();
      });
    });
    document.getElementById('tdReplay').addEventListener('click', function() { paint(); });
    document.getElementById('tdSave').addEventListener('click', function() {
      var own = !!(touched.frames || touched.numbers || touched.spawn || touched.burst);
      saveTide(ctx, B().cartTide(tide, own ? 'own' : 'preset'), ctx.root.querySelector('.td-previewcard'), frames);
    });
    paintFrames();
    paint();
  }

  /**
   * The twist in code (Grades 7–9). The cards write the constants block;
   * Gr 9 writes twist() itself. The right rail plays the game live.
   */
  function setupTwistStudio(ctx) {
    var r = ensureRun(ctx);
    var flow = flowNames(r.grade);
    live('Twist', flow.length, flow.length);
    var tide = startTide(r.grade);
    r.tide = tide;
    var c0 = cart();
    var MAX = B().maxFor(machine());
    var writes = r.grade >= 9;
    var savedSrc = c0.code && c0.code.kind === 'js' && c0.code.week === 7 && c0.code.src ? c0.code.src : '';
    var src = savedSrc && B().withConsts(savedSrc, tide) ? savedSrc : B().gameSource(tide, {title: c0.title, starter: writes});
    var survey = r.surveyResult && r.surveyResult.spawn ? 'Your Survey Loop said: a crab every ' + r.surveyResult.spawn + ' s.' : '';
    var compiled = null;
    var left = '<div class="pr-card pl-rulecardrail td-twistrail">' +
      '<p class="pr-kicker">Your game · Game loop · your choice</p><h2 class="pr-h">Spawns and twist in code</h2>' +
      twistGroups(tide, {survey: survey}) + '</div>';
    var centre = '<div class="pr-card td-console td-gamecard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Signal Console</span><b>' + esc(c0.title || 'My game') + ' · game.js</b>' +
        '<span class="rt-readout" id="tdReadout"></span></div>' +
      editorHtml('tdSrc', src, 'game program') +
      '<div class="pl-cases td-cases" id="tdCases"></div></div>';
    var right = '<div class="pr-card td-simcard">' +
      '<p class="pr-kicker">Live · 240×136 · MAX ' + MAX + '</p>' +
      '<div class="td-screen"><canvas id="tdCanvas" width="240" height="136" tabindex="0" aria-label="Signal Console screen"></canvas>' +
        '<div class="td-screenbar"><span class="td-ringdot" id="tdRing"></span><b id="tdFrame">TIC #0</b><span id="tdState"></span></div></div>' +
      '<label class="td-toggle"><input type="checkbox" id="tdBoxes"> <span>' + ART().icon('hitbox', 'td-tico') + 'Collision view: hitboxes</span></label>' +
      '<p class="td-rhythmtitle">Spawns · first 30 s</p><div class="td-rhythm" id="tdRhythm2"></div>' +
      '<p class="pr-small">' + (writes ? 'Write twist() for the twist you picked. The cases below the code must pass.' :
        'The cards rewrite the constants. Change a number in the code and the cards follow.') + '</p>' +
      '<p class="pr-oops" id="tdOops" role="status"></p>' +
      '<div class="rt-saverow"><button type="button" class="pr-back" id="tdReplay" data-critical>Replay</button>' +
      '<button type="button" class="pr-go" id="tdSave" data-critical>Save · v0.3</button></div></div>';
    shell(ctx, {title: 'Twist', pips: pipsAt(flow.length - 1, flow.length), pipNames: flow, stats: stats()}, left, centre, right,
        'Pick the spawn rhythm and twist · ' + (writes ? 'write twist() · ' : '') + 'the game runs live as you type · Save when it reads right');
    var ta = document.getElementById('tdSrc');
    var gutter = document.getElementById('tdSrcGutter');
    var errLine = -1;
    var paintGutter = bindGutter(ta, gutter, function() {
      var m = {};
      if (errLine >= 0) {
        m[errLine] = 'is-stop';
      }
      return m;
    });
    var ring = document.getElementById('tdRing');
    var con = liveConsole(ctx, document.getElementById('tdCanvas'), function(frame, game) {
      document.getElementById('tdFrame').textContent = 'TIC #' + frame;
      ring.classList.toggle('is-pulse', frame % 2 === 0);
      var g = game.get();
      document.getElementById('tdState').textContent = 'crabs ' + (g.crabs ? g.crabs.length : 0) + '/' + MAX + ' · score ' + (g.score || 0);
    }, {consts: {MAX: MAX}, frames: 900});
    document.getElementById('tdBoxes').addEventListener('change', function(ev) {
      con.hitboxes = ev.target.checked;
    });

    function check() {
      compiled = B().checkGame(ta.value, {MAX: MAX});
      errLine = compiled.ok ? -1 : (compiled.line === undefined ? -1 : compiled.line);
      document.getElementById('tdCases').innerHTML = compiled.cases.map(function(c) {
        return '<span class="pl-case' + (c.ok ? '' : ' is-off') + '">twist(' + c.arg + ') <b>→ ' + esc(String(c.got)) + '</b>' + (c.ok ? '' : ' (want ' + c.want + ')') + '</span>';
      }).join('') + (compiled.ok ? '' : '<span class="pl-case is-no">' + esc(compiled.why) + '</span>');
      document.getElementById('tdSave').disabled = !compiled.ok;
      document.getElementById('tdReadout').textContent = compiled.ok ? 'twist() passes · TIC() runs 30 times a second' : 'Fix the line in purple';
      paintGutter();
      return compiled;
    }

    function restart() {
      var rh = B().simulate(levelTiles().tiles, tide, {cap: MAX});
      document.getElementById('tdRhythm').innerHTML = rhythmHtml(rh);
      document.getElementById('tdRhythm2').innerHTML = rhythmHtml(rh);
      var res = con.restart(ta.value);
      if (!res.ok) {
        document.getElementById('tdReadout').textContent = res.why;
      }
    }

    function syncCards() {
      var t = B().readConsts(ta.value, tide);
      tide.spawn = t.spawn;
      tide.twist = t.twist;
      document.getElementById('tdSp').textContent = tide.spawn.everySec + ' s';
      document.getElementById('tdBurst').classList.toggle('is-on', !!tide.spawn.burst);
      ctx.root.querySelectorAll('[data-twist]').forEach(function(b) { b.classList.toggle('is-on', b.getAttribute('data-twist') === tide.twist.kind); });
      if (twistUi) {
        twistUi.rebuild();
      }
    }

    var twistUi = bindTwist(ctx, tide, function(key) {
      var next = B().withConsts(ta.value, tide);
      if (key === 'twist' || !next) {
        // A new twist needs its own twist(): start from the file again (Gr 9 writes it).
        ta.value = B().gameSource(tide, {title: c0.title, starter: writes});
      } else {
        ta.value = next;
      }
      quip(key === 'twist' ? (writes ? 'New twist: write its twist() function.' : 'twist() was rewritten for ' + tide.twist.kind + '.') :
          'The constants changed. Read them at the top.');
      check();
      restart();
    });
    var pending = 0;
    ta.addEventListener('input', function() {
      root.clearTimeout(pending);
      pending = root.setTimeout(function() {
        syncCards();
        if (!check().ok) {
          oops(ctx, compiled.why, false);
        } else {
          clearOops();
        }
        restart();
      }, wait(ctx, 380));
    });
    ctx.onCleanup(function() {
      root.clearTimeout(pending);
    });
    document.getElementById('tdReplay').addEventListener('click', restart);
    document.getElementById('tdSave').addEventListener('click', function() {
      if (!check().ok) {
        oops(ctx, compiled.why, false);
        return;
      }
      syncCards();
      var starter = B().gameSource(tide, {title: c0.title, starter: writes});
      var custom = ta.value.replace(/\s+/g, '') !== starter.replace(/\s+/g, '') || writes;
      saveTide(ctx, B().cartTide(tide, custom ? 'own' : 'preset', true), ctx.root.querySelector('.td-gamecard'), null, ta.value);
    });
    check();
    restart();
    if (survey) {
      quip(survey + ' The cards start there.');
    }
  }

  function saveTide(ctx, record, host, frames, code) {
    var r = run;
    var btn = document.getElementById('tdSave');
    if (btn.disabled) {
      return;
    }
    btn.disabled = true;
    var ok = true;
    if (root.ThinkaCart) {
      var c = ThinkaCart.read();
      var rules = Object.assign({}, c.rules || {}, {spawn: record.spawn, twist: record.twist, anim: record.anim, loop: record.loop, tideFrom: record.from,
        tideAt: record.setAt});
      ok = !!ThinkaCart.patch('rules', rules);
      if (ok && frames) {
        ['hero', 'enemy'].forEach(function(slot) {
          var f = frames[slot];
          var list = [ThinkaCart.encodeSprite(f.f1, f.w, f.h)];
          if (record.anim.frames === 2) {
            list.push(ThinkaCart.encodeSprite(f.f2, f.w, f.h));
          }
          ok = ok && !!ThinkaCart.setSprite(slot, {w: f.w, h: f.h, frames: list, from: f.from || 'own'});
        });
      }
      if (ok && code) {
        ok = !!ThinkaCart.patch('code', {kind: 'js', src: code, week: 7});
      }
    }
    if (!ok) {
      btn.disabled = false;
      oops(ctx, 'Your game file is full (40 KB). Trim your code a little.', false);
      return;
    }
    var sim = B().simulate(levelTiles().tiles, record, {cap: 10});
    r.tide = {spawn: record.spawn, twist: record.twist, anim: record.anim, from: record.from, code: !!code,
      preview: {spawned: sim.result.spawned, score: sim.result.score}};
    r.score += 150;
    paintScore(ctx);
    pose('proud');
    quip('Game loop saved. Your game is now version 0.3.');
    stamp(host, 'Game loop saved · v0.3');
    root.setTimeout(function() { finishLesson(ctx); }, wait(ctx, 700));
  }

  // ---------------------------------------------------------------------
  // Finish: one exercise metric over the required set, cart v0.3.

  function finishLesson(ctx) {
    var r = ensureRun(ctx);
    if (root.ThinkaCart) {
      ThinkaCart.version('v0.3', 7);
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
      attempts: r.runs + (r.surveyResult ? r.surveyResult.cards + r.surveyResult.wrong : 0)
    };
    var meta = {score: r.score, cartVersion: 'v0.3', crew: studio(r.grade) ? 'studio' : 'arcade', tide: r.tide};
    var payload;
    if (!studio(r.grade)) {
      var gs = B().TIDE_GRADES[r.grade];
      payload = Object.assign(base, {game: 'tides', level: 'coast', meta: Object.assign(meta, {
        puzzles: r.results.filter(Boolean),
        grid: gs.w + 'x' + gs.h,
        slack: gs.slack,
        peek: !!gs.peek
      })});
    } else if (r.grade === 7) {
      payload = Object.assign(base, {game: 'console', level: 'loops', meta: Object.assign(meta, {
        consoles: r.results.filter(Boolean),
        slack: B().CONSOLE_GRADES[7].slack
      })});
    } else {
      // CAT Desk · Information management (§6 W7): stars per strand in thinkaCat_t1.
      var catStars = starsOf(r.cat.wrong, r.cat.hints);
      var catd = readJson('thinkaCat_t1');
      catd.info = Math.max(Number(catd.info) || 0, catStars);
      writeJson('thinkaCat_t1', catd);
      var sr = r.surveyResult || {};
      payload = Object.assign(base, {game: 'survey', level: 'signal', meta: Object.assign(meta, {
        consoles: r.results.filter(Boolean),
        max: B().maxFor(machine()),
        survey: {cards: sr.cards || 0, wrong: sr.wrong || 0, cleaned: sr.cleaned || 0, responses: r.survey.data.n, decision: sr.decision || '',
          spawn: sr.spawn || 0, answers: sr.answers || {}},
        cat: {strand: 'info', stars: catStars, wrong: r.cat.wrong, hints: r.cat.hints}
      })});
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise(payload);
    }
  }

  // ---------------------------------------------------------------------
  // Overtime ("Keep going"): a tier-4 tide puzzle or an extra console loop.

  function offerMore(r) {
    if (root.ThinkaBonus && ThinkaBonus.offerKeepGoing) {
      ThinkaBonus.offerKeepGoing({week: 7, lessonId: 't1w7', band: studio(r.grade) ? 'senior' : 'intermediate',
        grade: r.grade});
    }
  }

  function setupOvertime(ctx) {
    run = null;
    var r = ensureRun(ctx, true);
    if (studio(r.grade)) {
      setupConsole(ctx, 3, true);
      return;
    }
    setupTide(ctx, 3, true);
  }

  // ---------------------------------------------------------------------

  function scenes(band, grade) {
    void band;
    var g = Math.max(4, Math.min(9, Number(grade) || 5));
    var list = studio(g) ? [
      {id: 'tic', caption: '', setup: setupTic},
      {id: 'array', caption: '', setup: setupArray}
    ] : [
      {id: 'chunk', caption: '', setup: setupChunk},
      {id: 'beam', caption: '', setup: setupBeam}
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
        {id: 'loop1', caption: '', setup: function(ctx) { setupConsole(ctx, 0, false); }},
        {id: 'loop2', caption: '', setup: function(ctx) { setupConsole(ctx, 1, false); }},
        {id: 'loop3', caption: '', setup: function(ctx) { setupConsole(ctx, 2, false); }},
        {id: 'twist', caption: '', setup: setupTwist}
      ];
    }
    if (studio(g)) {
      return [
        {id: 'loop1', caption: '', setup: function(ctx) { setupConsole(ctx, 0, false); }},
        {id: 'loop2', caption: '', setup: function(ctx) { setupConsole(ctx, 1, false); }},
        {id: 'survey', caption: '', setup: function(ctx) { setupSurvey(ctx, 'survey'); }},
        {id: 'tally', caption: '', setup: function(ctx) { setupSurvey(ctx, 'tally'); }},
        {id: 'twist', caption: '', setup: setupTwist}
      ];
    }
    return [
      {id: 'tide1', caption: '', setup: function(ctx) { setupTide(ctx, 0, false); }},
      {id: 'tide2', caption: '', setup: function(ctx) { setupTide(ctx, 1, false); }},
      {id: 'tide3', caption: '', setup: function(ctx) { setupTide(ctx, 2, false); }},
      {id: 'twist', caption: '', setup: setupTwist}
    ];
  }

  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function phaserTidesScene(g) {
    return [{
      id: 'phaser-tides',
      caption: '',
      setup: function(ctx) {
        var grade = Number(ctx.grade) || g || 5;
        root.ThinkaW7Phaser && root.ThinkaW7Phaser.mount(ctx.root, {
          grade: grade,
          fast: !!ctx.fast,
          onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
          onComplete: function(stats) {
            try {
              root.localStorage.setItem('thinkaLesson_t1w7_explainer', '1');
              root.localStorage.setItem('thinkaLesson_t1w7_exercise', '1');
            } catch (e) {}
            if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
              root.ThinkaClass.reportProgress('t1w7', 'exercise', stats.stars || 3);
            }
            if (ctx.finish) ctx.finish();
            else if (ctx.done) ctx.done();
          }
        });
        ctx.onCleanup(function() { if (root.ThinkaW7Phaser) root.ThinkaW7Phaser.destroy(); });
      }
    }];
  }

  var origTdScenes = scenes;
  scenes = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW7Phaser && root.ThinkaW7Phaser.canUse()) {
      return phaserTidesScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origTdScenes(band, grade);
  };
  var origTdEx = exercise;
  exercise = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW7Phaser && root.ThinkaW7Phaser.canUse()) {
      return phaserTidesScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origTdEx(band, grade);
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.tides = {
    id: 'tides',
    scenes: scenes,
    exercise: exercise,
    overtime: setupOvertime,
    wipe: true
  };
  root.ThinkaTides = {
    ensureRun: ensureRun,
    setupOvertime: setupOvertime,
    studio: studio,
    crew: crew,
    flowNames: flowNames,
    programRows: programRows,
    /** Test and teacher replay hook: the run in progress. */
    peek: function() {
      return run;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
