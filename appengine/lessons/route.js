/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 5 Karoo Trails · Sequencing for Grades 4–9, module `route`.
 *
 * The crew is decided by grade alone: Grades 4, 5 and 6 are the Arcade
 * Crew (Studio Blocks); Grades 7, 8 and 9 are the Studio Crew (Signal
 * Console). Grades 1–3 never load this module (they keep sequence.js).
 *
 * Arcade Crew: Explore (fill the missing block so the drone reaches the
 * windpump; swap two blocks back into order) flows straight into three
 * Karoo Trails with par and a block cap (one new twist each, §4.11), then
 * the creative choice point: paint your own Level 1 on the 12×8 map in
 * your W2 palette with your W3 cast, checked live by ThinkaSolver, plus
 * the intro sequence. Saved as cart v0.1.
 *
 * Studio Crew: Explore (a Parsons problem: init before update before
 * draw; then predict a relay's outbox) flows into three Signal Relay
 * puzzles (IN/OUT/COPYTO/COPYFROM/ADD/SUB, size and speed par,
 * thinkaBest_relay_<id>). Grades 8–9 then do the CAT Desk · Network Lab in
 * Signal OS (thinkaCat_t1.networks). Then the same Level 1 map and intro,
 * in the Signal Console's map editor. Saved as cart v0.1.
 *
 * No stops, no Next button, no voice-over. Choices never count as wrong.
 * Mistakes are purple and cheap. Only browser-capturable keys are used.
 */
(function(root) {
  var run = null;
  var B = function() { return root.RouteBank; };
  var S = function() { return root.ThinkaSolver; };
  var ART = function() { return root.ThinkaRouteArt; };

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
    var attempt = overtime ? 2 + (Number(readJson('thinkaBonus_t1w5').rounds) || 0) : 1;
    var seed = (!overtime && ctx && ctx.seed) || B().hashSeed(student + ':t1w5:' + attempt);
    if (run && run.seed === seed && run.grade === grade && run.overtime === !!overtime) {
      return run;
    }
    run = {
      grade: grade,
      seed: seed,
      overtime: !!overtime,
      started: Date.now(),
      score: 0,
      wrong: 0,
      hints: 0,
      runs: 0,
      trails: studio(grade) ? [] : B().trails(grade, seed),
      relays: studio(grade) ? B().relays(grade, seed) : [],
      results: [],
      netlab: null,
      map: null
    };
    return run;
  }

  function live(scene, index, total) {
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({week: 5, part: 'exercise', scene: scene, sceneIndex: index,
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

  function flowNames(grade) {
    if (studio(grade)) {
      return grade >= 8 ? ['Relay 1', 'Relay 2', 'Relay 3', 'Network Lab', 'Level 1'] : ['Relay 1', 'Relay 2', 'Relay 3', 'Level 1'];
    }
    return ['Trail 1', 'Trail 2', 'Trail 3', 'Level 1'];
  }

  function exploreNames(grade) {
    return studio(grade) ? ['Order the lines', 'Predict the relay'] : ['Fill the gap', 'Fix the order'];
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
    return '<header class="kl-hud rt-hud">' +
      '<a class="pr-back" href="lessons.html">← Lessons</a>' +
      '<span class="pr-title">Week 5 · ' + esc(opts.title) + '</span>' +
      '<span class="pr-chip" id="rtCrew">Gr ' + grade + ' · ' + crew(grade) + '</span>' +
      (opts.cat ? '<span class="pr-chip pr-chip--cat">' + ART().icon('net', 'rt-chipico') + 'CAT Desk · Network Lab</span>' : '') +
      (run.overtime ? '<span class="pr-chip pr-chip--rush">Keep going</span>' : '') +
      '<div class="pr-pips">' + pips + '</div>' + stats +
      '<button type="button" class="pr-back pr-help" id="rtHelp" aria-pressed="false">Need help</button>' +
      '</header>';
  }

  function shell(ctx, opts, left, centre, right, status) {
    document.body.classList.add('is-keyline');
    document.body.classList.add('is-route');
    document.body.setAttribute('data-band', studio(run.grade) ? 'senior' : 'intermediate');
    ctx.root.innerHTML = '<div class="kl-app rt-app' + (studio(run.grade) ? ' is-studio' : ' is-arcade') +
      (opts.cls ? ' ' + opts.cls : '') + '" data-route="1" data-crew="' + (studio(run.grade) ? 'studio' : 'arcade') + '">' +
      '<div class="kl-sky">' + ART().karoo(studio(run.grade) ? 'night' : 'day') + '</div>' +
      hud(opts) +
      '<div class="kl-stage">' +
        '<aside class="kl-rail kl-left">' + left + '</aside>' +
        '<main class="kl-centre">' + centre + '</main>' +
        '<aside class="kl-rail kl-right">' + right + '</aside>' +
      '</div>' +
      '<div class="kl-status"><span>' + status + '</span></div></div>';
    var help = document.getElementById('rtHelp');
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
    return '<div class="pr-botrow"><div class="pr-bot" id="rtBot"></div>' +
      '<p class="pr-quip" id="rtQuip">' + esc(text) + '</p></div>';
  }

  function mountBot(p) {
    var host = document.getElementById('rtBot');
    if (host && root.ThinkaBot) {
      ThinkaBot.mount(host, {id: 'rtBotSvg', pose: p || 'idle'});
    }
  }

  function pose(name) {
    var el = document.getElementById('rtBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, name);
    }
  }

  function quip(text) {
    var el = document.getElementById('rtQuip');
    if (el) {
      el.textContent = text;
    }
  }

  function paintScore(ctx) {
    var el = document.getElementById('rtScore');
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
    var el = document.getElementById('rtOops');
    if (el) {
      el.textContent = text;
      el.className = 'pr-oops is-on';
    }
    root.setTimeout(function() {
      pose('encourage');
    }, wait(ctx, 600));
  }

  function clearOops() {
    var el = document.getElementById('rtOops');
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
    return [{label: 'Score', id: 'rtScore', value: run.score}];
  }

  function meters(items) {
    return '<div class="kl-meters rt-meters">' + items.map(function(m) {
      return '<div class="kl-meter' + (m.cls ? ' ' + m.cls : '') + '"><small>' + esc(m.label) + '</small><b id="' + m.id + '">' +
        esc(m.value) + '</b></div>';
    }).join('') + '</div>';
  }

  function exploreRail(active, kicker, title, lines, botText) {
    var names = exploreNames(run.grade);
    return '<div class="pr-card kl-moves-card rt-explore">' +
      '<p class="pr-kicker">' + esc(kicker) + '</p><h2 class="pr-h">' + esc(title) + '</h2>' +
      '<ol class="kl-moves">' + names.map(function(m, i) {
        return '<li class="kl-move' + (i < active ? ' is-done' : (i === active ? ' is-now' : '')) + '">' +
          '<span class="kl-num">' + (i + 1) + '</span><span>' + esc(m) + '<small>' + esc(lines[i]) + '</small></span>' +
          (i < active ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('') + '</ol>' +
      '<p class="pr-small">Then straight into the ' + (studio(run.grade) ? 'Signal Relays.' : 'Karoo Trails.') + '</p>' +
      botBlock(botText) + '</div>';
  }

  /** Keys while the scene is up; never inside a text field unless asked. */
  function onKeys(ctx, map) {
    function handler(event) {
      var t = event.target;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) {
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
  // Studio Blocks: the block chips, the program list and the drone runner.

  function blockHtml(b, i, opts) {
    var o = opts || {};
    var kind = b.op === 'move' ? 'move' : (b.op === 'say' ? 'say' : 'turn');
    var label = B().blockLabel(b);
    return '<li class="rt-block rt-block--' + kind + (o.selected ? ' is-sel' : '') + '" data-i="' + i + '" data-op="' + b.op + '">' +
      '<span class="rt-bnum">' + (i + 1) + '</span>' + ART().icon(b.op === 'move' ? 'move' : b.op) +
      '<span class="rt-blabel">' + esc(label) + '</span>' +
      (o.fixed ? '' : '<button type="button" class="rt-bx" data-del="' + i + '" aria-label="Remove block ' + (i + 1) + '">×</button>') + '</li>';
  }

  function paletteHtml(tb, n) {
    var out = '<div class="rt-palette" id="rtPalette">';
    out += '<button type="button" class="rt-chip rt-block--move" data-add="move" data-critical>' + ART().icon('move') + 'move</button>';
    if (tb.moveN) {
      out += '<span class="rt-chip rt-block--move rt-chip--n"><button type="button" class="rt-nbtn" id="rtNDown" aria-label="fewer steps">−</button>' +
        '<button type="button" class="rt-nmain" data-add="moveN" data-critical>' + ART().icon('move') + 'move <b id="rtN">' + n + '</b></button>' +
        '<button type="button" class="rt-nbtn" id="rtNUp" aria-label="more steps">+</button></span>';
    }
    out += '<button type="button" class="rt-chip rt-block--turn" data-add="left" data-critical>' + ART().icon('left') + 'turn left</button>' +
      '<button type="button" class="rt-chip rt-block--turn" data-add="right" data-critical>' + ART().icon('right') + 'turn right</button>';
    if (tb.say) {
      out += '<button type="button" class="rt-chip rt-block--say" data-add="say" data-critical>' + ART().icon('say') + 'say "Water!"</button>';
    }
    return out + '</div>';
  }

  function cellCentre(p) {
    return {x: p.x * ART().CELL + 20, y: p.y * ART().CELL + 20};
  }

  function placeDrone(p, dir) {
    var d = document.getElementById('rtDrone');
    if (d) {
      var c = cellCentre(p);
      d.setAttribute('transform', 'translate(' + c.x + ' ' + c.y + ') rotate(' + ((dir - 1) * 90) + ')');
    }
  }

  function setTrace(points) {
    var s = points.map(function(p) {
      var c = cellCentre(p);
      return c.x + ',' + c.y;
    }).join(' ');
    ['rtTrace', 'rtTraceHi'].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) {
        el.setAttribute('points', s);
      }
    });
  }

  function sayAt(level, p, text) {
    var g = document.getElementById('rtSay');
    if (!g) {
      return;
    }
    g.innerHTML = ART().sayBubble(p.x, p.y, text, level.w, level.h);
    g.removeAttribute('hidden');
  }

  /**
   * Animate a run: the signal highlights each block as it runs.
   * done(result) after the last step (or the bump).
   */
  function animateRun(ctx, level, program, listEl, done) {
    var res = S().run(level, program);
    var trace = res.trace;
    var pts = [{x: level.start.x, y: level.start.y}];
    var i = 0;
    var step = wait(ctx, 240);
    var timer = 0;
    var got = 0;
    var board = ctx.root.querySelector('.rt-board');
    var say = document.getElementById('rtSay');
    if (say) {
      say.setAttribute('hidden', '');
    }
    placeDrone(level.start, level.start.dir);
    setTrace(pts);
    if (board) {
      board.querySelectorAll('.rt-drop').forEach(function(d) { d.classList.remove('is-got'); });
      board.classList.remove('is-bump', 'is-hazard');
    }
    function mark(blockPath) {
      if (!listEl) {
        return;
      }
      var top = String(blockPath).split('.')[0];
      listEl.querySelectorAll('.rt-block').forEach(function(li) {
        li.classList.toggle('is-run', li.getAttribute('data-i') === top);
      });
    }
    function tick() {
      if (i >= trace.length) {
        if (listEl) {
          listEl.querySelectorAll('.rt-block').forEach(function(li) { li.classList.remove('is-run'); });
        }
        if (res.ok && board) {
          var goal = board.querySelector('.rt-goal');
          if (goal) {
            goal.classList.add('is-lit');
          }
        }
        done(res);
        return;
      }
      var t = trace[i++];
      mark(t.block);
      if (t.bump) {
        sfx('bonk');
        if (board) {
          board.classList.add('is-bump');
        }
        var li = listEl && listEl.querySelector('.rt-block[data-i="' + String(t.block).split('.')[0] + '"]');
        if (li) {
          li.classList.add('is-stop');
        }
        root.setTimeout(function() { done(res); }, wait(ctx, 420));
        return;
      }
      if (t.hazard) {
        placeDrone(t, t.dir);
        if (board) {
          board.classList.add('is-hazard');
        }
        var hl = listEl && listEl.querySelector('.rt-block[data-i="' + String(t.block).split('.')[0] + '"]');
        if (hl) {
          hl.classList.add('is-stop');
        }
        sfx('bonk');
        root.setTimeout(function() { done(res); }, wait(ctx, 420));
        return;
      }
      if (t.say !== undefined) {
        sayAt(level, t, t.say || 'Water!');
        sfx('tap');
      } else {
        placeDrone(t, t.dir);
        var last = pts[pts.length - 1];
        if (last.x !== t.x || last.y !== t.y) {
          pts.push({x: t.x, y: t.y});
          setTrace(pts);
          sfx('tap');
        }
        if (t.got && board) {
          var drops = board.querySelectorAll('.rt-drop');
          drops.forEach(function(d) {
            if (d.getAttribute('data-item') === t.x + ',' + t.y) {
              d.classList.add('is-got');
            }
          });
          got++;
          sfx('snap');
        }
      }
      timer = root.setTimeout(tick, step);
    }
    ctx.onCleanup(function() {
      root.clearTimeout(timer);
    });
    timer = root.setTimeout(tick, wait(ctx, 120));
    return res;
  }

  /** First block that leaves every shortest route (the hint). */
  function firstWrongBlock(level, program) {
    var Sv = S();
    var lv = level;
    var trailCost = function(prog) {
      // Cost to finish from the state after prog, in single actions.
      var res = Sv.run(lv, prog);
      if (res.reason === 'bump' || res.reason === 'hazard' || res.reason === 'gate') {
        return {fail: true};
      }
      if (!res.reason || res.reason === 'say') {
        return {fail: false, cost: 0};
      }
      var copy = Object.assign({}, lv, {start: {x: res.at.x, y: res.at.y, dir: res.at.dir}});
      // Items already picked stay picked: drop them from the copy.
      var picked = res.trace.filter(function(t) { return t.got; }).map(function(t) { return t.x + ',' + t.y; });
      copy.items = lv.items.filter(function(it) { return picked.indexOf(it.x + ',' + it.y) === -1; });
      copy.ordered = lv.ordered;
      copy.requireAll = copy.items.length > 0;
      var s = Sv.solve(copy);
      return {fail: !s.ok, cost: s.ok ? s.actions.length : 999};
    };
    var base = trailCost([]);
    for (var i = 0; i < program.length; i++) {
      var b = program[i];
      if (b.op === 'say') {
        continue;
      }
      var after = trailCost(program.slice(0, i + 1));
      var used = b.op === 'move' ? Math.max(1, b.n || 1) : 1;
      if (after.fail || after.cost + used !== base.cost) {
        return i;
      }
      base = after;
    }
    return program.length;
  }

  // ---------------------------------------------------------------------
  // Arcade explore 1: fill the gap (never wrong).

  function setupGap(ctx) {
    var r = ensureRun(ctx);
    var e = B().EXPLORE_ARCADE.gap;
    var level = B().exploreLevel('gap');
    var program = e.program.slice();
    var busy = false;
    var lines = ['One block is missing. Fill it.', 'Two blocks swapped. Fix the order.'];
    var centre = '<div class="pr-card rt-boardcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Explore</span><b>Water for the windpump</b><span class="rt-readout" id="rtReadout">The drone waits for its program.</span></div>' +
      '<div class="rt-boardwrap" id="rtBoard">' + ART().board(level) + '</div></div>';
    var right = '<div class="pr-card rt-blocks">' +
      '<p class="pr-kicker">Studio Blocks · the drone\'s program</p>' +
      '<ol class="rt-program rt-program--one" id="rtProgram"></ol>' +
      '<p class="pr-task" data-critical>Which block fills the gap?</p>' +
      '<div class="rt-palette">' + e.choices.map(function(c) {
        return '<button type="button" class="rt-chip rt-block--' + (c === 'move' ? 'move' : 'turn') + '" data-fill="' + c + '" data-critical>' +
          ART().icon(c) + (c === 'move' ? 'move' : 'turn ' + c) + '</button>';
      }).join('') + '</div>' +
      '<p class="pr-small">The signal lights each block as it runs. Order matters.</p>' +
      '<p class="pr-oops" id="rtOops" role="status"></p></div>';
    shell(ctx, {title: 'Studio Blocks', pips: pipsAt(0, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(0, 'Explore · Karoo Trails', 'Drone delivery', lines, 'The windpump is thirsty. One block is missing.'),
        centre, right, 'Tap a block to fill the gap · the drone runs straight away · a bump is purple and free');
    mountBot('point');
    var list = document.getElementById('rtProgram');

    function paint() {
      list.innerHTML = program.map(function(b, i) {
        if (!b) {
          return '<li class="rt-block rt-block--gap" data-i="' + i + '"><span class="rt-bnum">' + (i + 1) + '</span><span class="rt-blabel">?</span></li>';
        }
        return blockHtml(b, i, {fixed: true});
      }).join('');
    }
    paint();

    ctx.root.querySelectorAll('[data-fill]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (busy) {
          return;
        }
        busy = true;
        var c = btn.getAttribute('data-fill');
        program[2] = c === 'move' ? {op: 'move', n: 1} : {op: c};
        paint();
        clearOops();
        document.getElementById('rtReadout').textContent = 'Running…';
        animateRun(ctx, level, program, list, function(res) {
          if (res.ok) {
            r.score += 60;
            paintScore(ctx);
            pose('cheer');
            quip('Water delivered. Every block ran in order.');
            document.getElementById('rtReadout').textContent = 'Delivered: move, move, turn left, move, say.';
            stamp(ctx.root.querySelector('.rt-boardcard'), 'Delivered');
            ctx.advance();
            return;
          }
          oops(ctx, c === 'right' ? 'Turned the wrong way: the windpump is to the left.' : 'Bump. The trail bends here: it needs a turn.', false);
          document.getElementById('rtReadout').textContent = 'The signal stopped at block ' + (res.failAt === -1 ? 5 : Number(String(res.failAt).split('.')[0]) + 1) + '.';
          root.setTimeout(function() {
            program[2] = null;
            paint();
            placeDrone(level.start, level.start.dir);
            setTrace([level.start]);
            busy = false;
          }, wait(ctx, 700));
        });
      });
    });
  }

  // Arcade explore 2: two blocks are swapped. Tap both to swap them back.

  function setupSwap(ctx) {
    var r = ensureRun(ctx);
    var e = B().EXPLORE_ARCADE.swap;
    var level = B().exploreLevel('swap');
    var program = e.program.slice();
    var sel = -1;
    var busy = false;
    var lines = ['One block is missing. Fill it.', 'Two blocks swapped. Fix the order.'];
    var centre = '<div class="pr-card rt-boardcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Explore</span><b>Same blocks, wrong order</b><span class="rt-readout" id="rtReadout">Press Run to see where it goes wrong.</span></div>' +
      '<div class="rt-boardwrap" id="rtBoard">' + ART().board(level) + '</div></div>';
    var right = '<div class="pr-card rt-blocks">' +
      '<p class="pr-kicker">Studio Blocks · swap two blocks</p>' +
      '<ol class="rt-program rt-program--one" id="rtProgram"></ol>' +
      '<p class="pr-task" data-critical>Tap two blocks to swap them.</p>' +
      '<button type="button" class="pr-go rt-run" id="rtRun" data-critical>' + ART().icon('run') + 'Run</button>' +
      '<p class="pr-oops" id="rtOops" role="status"></p></div>';
    shell(ctx, {title: 'Studio Blocks', pips: pipsAt(1, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(1, 'Explore · Karoo Trails', 'Order matters', lines, 'Same blocks. One turn came too early.'),
        centre, right, 'Run to see the bump · tap two blocks to swap them · the trails start straight after');
    mountBot('think');
    var list = document.getElementById('rtProgram');

    function paint() {
      list.innerHTML = program.map(function(b, i) {
        return blockHtml(b, i, {fixed: true, selected: i === sel});
      }).join('');
    }
    paint();

    function go(auto) {
      if (busy) {
        return;
      }
      busy = true;
      clearOops();
      animateRun(ctx, level, program, list, function(res) {
        if (res.ok) {
          r.score += 60;
          paintScore(ctx);
          pose('cheer');
          quip('Same blocks, right order. That is sequencing: steps in the right order.');
          stamp(ctx.root.querySelector('.rt-boardcard'), 'In order');
          root.setTimeout(function() { ctx.finish(); }, wait(ctx, 500));
          return;
        }
        var at = Number(String(res.failAt).split('.')[0]) + 1;
        var turn = at - 1;
        while (turn > 0 && program[turn - 1].op === 'move') {
          turn--;
        }
        document.getElementById('rtReadout').textContent = 'Bump at block ' + at + '. The turn at block ' + turn + ' came too early.';
        if (!auto) {
          oops(ctx, 'The turn at block ' + turn + ' runs too early. Swap it with the move after it.', false);
        }
        root.setTimeout(function() {
          placeDrone(level.start, level.start.dir);
          setTrace([level.start]);
          list.querySelectorAll('.is-stop').forEach(function(li) { li.classList.remove('is-stop'); });
          busy = false;
        }, wait(ctx, 600));
      });
    }

    list.addEventListener('click', function(ev) {
      var li = ev.target.closest && ev.target.closest('.rt-block');
      if (!li || busy) {
        return;
      }
      var i = Number(li.getAttribute('data-i'));
      if (sel === -1) {
        sel = i;
        paint();
        sfx('tap');
        return;
      }
      if (sel !== i) {
        var t = program[sel];
        program[sel] = program[i];
        program[i] = t;
      }
      sel = -1;
      paint();
      go(true);
    });
    document.getElementById('rtRun').addEventListener('click', function() { go(false); });
  }

  // ---------------------------------------------------------------------
  // Karoo Trails (Grades 4–6).

  var TWIST_LABEL = {
    turn: 'New: a turn', turns: 'New: more turns', hazard: 'New: thorns to avoid', 'move-n': 'New: move with a number',
    collectible: 'New: a water drop to collect', say: 'New: say at the windpump', ordered: 'New: drops in order',
    'turns+hazard': 'Overtime: turns + thorns', 'collectible+hazard': 'Overtime: drop + thorns', 'switch+ordered': 'Overtime: switch + order'
  };

  function setupTrail(ctx, index, overtime) {
    var r = ensureRun(ctx, overtime);
    var trail = overtime ? B().overtimeTrail(r.grade, r.seed) : r.trails[index];
    var level = trail.level;
    var tb = trail.toolbox;
    var flow = flowNames(r.grade);
    live('Trail ' + (index + 1), index + 1, flow.length);
    var st = {program: [], sel: -1, n: 2, runs: 0, busy: false, done: false, peek: false, started: Date.now(), hint: -1};
    var spec = B().TRAIL_GRADES[r.grade];
    var left = '<div class="pr-card rt-task">' +
      '<p class="pr-kicker">Karoo Trails · ' + (overtime ? 'overtime' : 'trail ' + (index + 1) + ' of 3') + '</p>' +
      '<h2 class="pr-h">' + esc(trail.name) + '</h2>' +
      '<p class="pr-task" data-critical>' + esc(trail.task) + '</p>' +
      '<span class="rt-twist">' + esc(TWIST_LABEL[trail.introduces] || 'New twist') + '</span>' +
      meters([{label: 'Par', id: 'rtPar', value: trail.par + ' blocks'}, {label: 'Cap', id: 'rtCap', value: trail.cap},
        {label: 'Grid', id: 'rtGrid', value: level.w + '×' + level.h}, {label: 'Runs', id: 'rtRuns', value: '0'}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="rtHint" data-critical>First wrong block · hint</button>' +
      '<p class="pr-oops" id="rtOops" role="status"></p>' +
      legendHtml(level) +
      botBlock(index === 0 ? 'Plan it with your finger first.' : (trail.introduces === 'ordered' ? 'Drop 1 comes first, even if 2 is closer.' :
          'Par is a target, not a rule.')) + '</div>';
    var centre = '<div class="pr-card rt-boardcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">' + esc(trail.name) + '</span><b>Gr ' + r.grade + ' · ' + level.w + '×' + level.h + '</b>' +
        '<span class="rt-readout" id="rtReadout">Build the program, then Run.</span>' +
        (spec.peek ? '<button type="button" class="pr-back rt-peekbtn" id="rtPeek" aria-pressed="false" data-critical>Peek at the code</button>' : '') + '</div>' +
      '<div class="rt-boardwrap" id="rtBoard">' + ART().board(level) +
        (spec.peek ? '<pre class="rt-peek" id="rtPeekCode" hidden></pre>' : '') + '</div></div>';
    var right = '<div class="pr-card rt-blocks">' +
      '<p class="pr-kicker">Studio Blocks</p>' +
      paletteHtml(tb, st.n) +
      '<div class="rt-progwrap"><ol class="rt-program" id="rtProgram"></ol><p class="rt-empty" id="rtEmpty">Tap blocks to build the drone\'s program.</p></div>' +
      '<div class="rt-count"><span>Blocks <b id="rtCount">0</b> / ' + trail.cap + '</span><button type="button" class="pr-back rt-clear" id="rtClear">Clear</button></div>' +
      '<button type="button" class="pr-go rt-run" id="rtRun" data-critical>' + ART().icon('run') + 'Run</button></div>';
    shell(ctx, {title: overtime ? 'Keep going' : 'Karoo Trails', pips: pipsAt(overtime ? 0 : index, overtime ? 1 : flow.length),
      pipNames: overtime ? ['Overtime'] : flow, stats: stats()}, left, centre, right,
    'Tap blocks to add them · tap a block to select it, then add after it · × removes · Enter runs');
    mountBot(index === 0 ? 'point' : 'think');
    var list = document.getElementById('rtProgram');

    function paint() {
      list.innerHTML = st.program.map(function(b, i) {
        return blockHtml(b, i, {selected: i === st.sel});
      }).join('');
      list.classList.toggle('is-two', trail.cap > 5);
      document.getElementById('rtEmpty').hidden = st.program.length > 0;
      document.getElementById('rtCount').textContent = String(st.program.length);
      var full = st.program.length >= trail.cap;
      ctx.root.querySelectorAll('[data-add]').forEach(function(b) {
        b.disabled = full;
      });
      ctx.root.querySelector('.rt-count').classList.toggle('is-full', full);
      var nEl = document.getElementById('rtN');
      if (nEl) {
        nEl.textContent = String(st.n);
      }
      var peek = document.getElementById('rtPeekCode');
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
      if (st.busy || st.done || st.program.length >= trail.cap) {
        return;
      }
      var b = kind === 'moveN' ? {op: 'move', n: st.n} : (kind === 'move' ? {op: 'move', n: 1} :
          (kind === 'say' ? {op: 'say', text: 'Water!'} : {op: kind}));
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
    var nUp = document.getElementById('rtNUp');
    if (nUp) {
      nUp.addEventListener('click', function() {
        st.n = Math.min(9, st.n + 1);
        paint();
      });
      document.getElementById('rtNDown').addEventListener('click', function() {
        st.n = Math.max(2, st.n - 1);
        paint();
      });
    }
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
    document.getElementById('rtClear').addEventListener('click', function() {
      if (st.busy || st.done) {
        return;
      }
      st.program = [];
      st.sel = -1;
      st.hint = -1;
      paint();
    });
    var peekBtn = document.getElementById('rtPeek');
    if (peekBtn) {
      peekBtn.addEventListener('click', function() {
        st.peek = !st.peek;
        peekBtn.setAttribute('aria-pressed', st.peek ? 'true' : 'false');
        document.getElementById('rtPeekCode').hidden = !st.peek;
        if (st.peek) {
          quip('Every block is one line of JavaScript.');
        }
      });
    }
    document.getElementById('rtHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      var i = firstWrongBlock(level, st.program);
      r.hints++;
      ctx.useHint();
      st.hint = i < st.program.length ? i : -1;
      paint();
      var want = S().programFor(trail.route, tb);
      quip(i < st.program.length ? 'Block ' + (i + 1) + ' leaves the shortest trail. Try ' + B().blockLabel(want[i] || want[want.length - 1]) + '.' :
          'So far so good. Next: ' + B().blockLabel(want[Math.min(i, want.length - 1)]) + '.');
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
      st.busy = true;
      st.runs++;
      r.runs++;
      document.getElementById('rtRuns').textContent = String(st.runs);
      document.getElementById('rtReadout').textContent = 'Running…';
      list.querySelectorAll('.is-stop').forEach(function(li) { li.classList.remove('is-stop'); });
      clearOops();
      animateRun(ctx, level, st.program, list, function(res) {
        if (res.ok) {
          st.done = true;
          var blocks = st.program.length;
          var score = B().trailScore(trail.par, blocks, st.runs);
          r.score += score;
          paintScore(ctx);
          ctx.recordAttempt(true);
          var result = {id: trail.id, introduces: trail.introduces, par: trail.par, cap: trail.cap, blocks: blocks, runs: st.runs,
            variant: trail.variant, mirror: trail.mirror, score: score, steps: trail.steps,
            sec: Math.round((Date.now() - st.started) / 1000), used: B().blocksUsed(st.program)};
          if (!overtime) {
            r.results[index] = result;
          }
          saveTrailBest(result);
          pose('cheer');
          var under = blocks <= trail.par;
          quip(under ? 'At par. Tidy program.' : 'Made it. Par is ' + trail.par + ' if you want to tighten it.');
          document.getElementById('rtReadout').textContent = 'Windpump reached in ' + blocks + ' blocks' + (under ? ' · par!' : '.');
          stamp(ctx.root.querySelector('.rt-boardcard'), under ? 'Par · ' + blocks + ' blocks' : 'Made it · ' + blocks + ' blocks');
          if (overtime) {
            if (root.ThinkaBonus && ThinkaBonus.recordRound) {
              ThinkaBonus.recordRound('t1w5', true);
            }
            root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
            return;
          }
          ctx.advance();
          return;
        }
        document.getElementById('rtReadout').textContent = res.reason === 'short' ? 'The drone stopped short of the windpump.' :
            'The signal stopped at block ' + (Number(String(res.failAt).split('.')[0]) + 1) + '.';
        oops(ctx, B().trailOops(res, trail));
        root.setTimeout(function() {
          placeDrone(level.start, level.start.dir);
          setTrace([level.start]);
          var board = ctx.root.querySelector('.rt-board');
          if (board) {
            board.classList.remove('is-bump', 'is-hazard');
            board.querySelectorAll('.rt-drop').forEach(function(d) { d.classList.remove('is-got'); });
          }
          var say = document.getElementById('rtSay');
          if (say) {
            say.setAttribute('hidden', '');
          }
          st.busy = false;
        }, wait(ctx, 900));
      });
    }
    document.getElementById('rtRun').addEventListener('click', runIt);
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

  function legendHtml(level) {
    var A = ART();
    var C = A.CELL;
    var sv = function(inner) {
      return '<svg viewBox="0 0 ' + C + ' ' + C + '" aria-hidden="true">' + inner + '</svg>';
    };
    var items = [
      ['The drone (you)', sv('<g transform="translate(20 20)">' + A.drone() + '</g>')],
      ['Windpump: goal', sv(A.windpump(17, 36, 0.38, {}))]
    ];
    if (level.cells.indexOf(5) !== -1) {
      items.push(['Thorns: never', sv(A.hazardArt('thorns', 0, 0))]);
    }
    if (level.items.length) {
      items.push([level.ordered ? 'Drops: 1, then 2' : 'Drop: collect it', sv('<path d="M20 7 C24 15 30 20 30 24 A10 10 0 0 1 10 24 C10 20 16 15 20 7Z" fill="#3FA9F5" stroke="#241C35" stroke-width="2.2"/>')]);
    }
    if (Object.keys(level.keys || {}).length) {
      items.push(['Switch opens gate', sv('<rect x="8" y="22" width="24" height="10" rx="3" fill="#FFC233" stroke="#241C35" stroke-width="2"/><path d="M20 24 L29 10" stroke="#241C35" stroke-width="3" stroke-linecap="round"/>')]);
    }
    items.push(['Scrub: blocked', sv(A.koppie(20, 28, 0.9))]);
    return '<ul class="rt-legend">' + items.map(function(it) {
      return '<li>' + it[1] + '<span>' + esc(it[0]) + '</span></li>';
    }).join('') + '</ul>';
  }

  function saveTrailBest(result) {
    var best = readJson('thinkaBest_trail');
    var key = result.id;
    var prev = best[key] || {};
    best[key] = {blocks: prev.blocks ? Math.min(prev.blocks, result.blocks) : result.blocks, par: result.par,
      score: Math.max(Number(prev.score) || 0, result.score), at: nowSec()};
    writeJson('thinkaBest_trail', best);
  }

  // ---------------------------------------------------------------------
  // Studio explore 1: a Parsons problem (never wrong).

  function setupParsons(ctx) {
    var r = ensureRun(ctx);
    var P = B().PARSONS;
    var tray = B().parsonsShuffle(r.seed);
    var placed = [];
    var busy = false;
    var lines = ['init, update, draw. In order.', 'What comes out of the relay?'];
    function lineOf(id) {
      return P.filter(function(l) { return l.id === id; })[0];
    }
    var centre = '<div class="pr-card rt-parsons" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Line order</span><b>cart.js · TIC() runs 30 times a second</b><span class="rt-readout" id="rtReadout">Tap the lines in the order they should run.</span></div>' +
      '<div class="rt-parsgrid">' +
        '<div class="rt-pars-col"><p class="rt-colhead">Shuffled lines</p><ol class="rt-lines" id="rtTray"></ol></div>' +
        '<div class="rt-pars-col"><p class="rt-colhead">Your program</p><ol class="rt-lines rt-lines--prog" id="rtProg"></ol></div>' +
      '</div>' +
      '<div class="rt-console" id="rtConsole"><div class="rt-console-screen" id="rtScreen"><span>Signal Console · 240×136</span></div></div></div>';
    var right = '<div class="pr-card rt-parsside">' +
      '<p class="pr-kicker">The game loop</p>' +
      '<ol class="rt-partlist"><li><b class="rt-part rt-part--init">init</b>set things up once</li>' +
        '<li><b class="rt-part rt-part--update">update</b>change the numbers</li>' +
        '<li><b class="rt-part rt-part--draw">draw</b>clear, then paint the screen</li></ol>' +
      '<p class="pr-task" data-critical>Order the seven lines, then Run.</p>' +
      '<button type="button" class="pr-go rt-run" id="rtRun" data-critical>' + ART().icon('run') + 'Run</button>' +
      '<p class="pr-small">A line that runs too early stops the signal. It never counts as wrong here.</p>' +
      '<p class="pr-oops" id="rtOops" role="status"></p></div>';
    shell(ctx, {title: 'Line order', pips: pipsAt(0, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(0, 'Explore · Signal Console', 'Code runs in order', lines, 'Computers follow your order exactly. Even the silly bits.'),
        centre, right, 'Tap a shuffled line to add it · tap a placed line to send it back · Run checks the order');
    mountBot('think');
    var trayEl = document.getElementById('rtTray');
    var progEl = document.getElementById('rtProg');

    function lineHtml(id, i, where) {
      var l = lineOf(id);
      return '<li class="rt-line rt-line--' + l.part + '" data-line="' + id + '" data-where="' + where + '">' +
        '<span class="rt-ln">' + (where === 'prog' ? (i + 1) : '') + '</span><code>' + esc(l.text) + '</code></li>';
    }

    function paint() {
      trayEl.innerHTML = tray.map(function(id, i) { return lineHtml(id, i, 'tray'); }).join('');
      progEl.innerHTML = placed.map(function(id, i) { return lineHtml(id, i, 'prog'); }).join('') +
        (placed.length < P.length ? '<li class="rt-line rt-line--slot"><span class="rt-ln">' + (placed.length + 1) + '</span><code>…</code></li>' : '');
    }
    paint();

    ctx.root.querySelector('.rt-parsgrid').addEventListener('click', function(ev) {
      var li = ev.target.closest && ev.target.closest('[data-line]');
      if (!li || busy) {
        return;
      }
      var id = li.getAttribute('data-line');
      if (li.getAttribute('data-where') === 'tray') {
        tray.splice(tray.indexOf(id), 1);
        placed.push(id);
      } else {
        placed.splice(placed.indexOf(id), 1);
        tray.push(id);
      }
      sfx('tap');
      clearOops();
      paint();
      if (!tray.length) {
        go();
      }
    });

    function go() {
      if (busy) {
        return;
      }
      if (tray.length) {
        oops(ctx, 'Place all seven lines first.', false);
        return;
      }
      busy = true;
      var res = B().parsonsRun(placed);
      var i = 0;
      var stop = res.ok ? placed.length : res.stopAt;
      function tick() {
        progEl.querySelectorAll('.rt-line').forEach(function(li, k) {
          li.classList.toggle('is-run', k === i);
        });
        if (i === stop) {
          if (res.ok) {
            var screen = document.getElementById('rtScreen');
            screen.innerHTML = '<i class="rt-hero"></i><span>x = 20, 21, 22…</span>';
            screen.classList.add('is-on');
            r.score += 80;
            paintScore(ctx);
            pose('cheer');
            quip('init, update, draw. The hero glides.');
            document.getElementById('rtReadout').textContent = 'It runs: the hero moves one pixel a frame.';
            stamp(ctx.root.querySelector('.rt-parsons'), 'init → update → draw');
            ctx.advance();
            return;
          }
          var li = progEl.querySelectorAll('.rt-line')[stop];
          if (li) {
            li.classList.remove('is-run');
            li.classList.add('is-stop');
          }
          document.getElementById('rtReadout').textContent = 'The signal stopped at line ' + (stop + 1) + '.';
          oops(ctx, 'Line ' + (stop + 1) + ': ' + res.why, false);
          busy = false;
          return;
        }
        i++;
        root.setTimeout(tick, wait(ctx, 200));
      }
      tick();
    }
    document.getElementById('rtRun').addEventListener('click', go);
  }

  // Studio explore 2: predict the outbox, then watch the relay run.

  function setupTrace(ctx) {
    var r = ensureRun(ctx);
    var T = B().TRACE;
    var program = B().parseRelay(T.program).program;
    var picked = false;
    var lines = ['init, update, draw. In order.', 'What comes out of the relay?'];
    var centre = '<div class="pr-card rt-stationcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Relay</span><b>The Karoo relay station</b><span class="rt-readout" id="rtReadout">Read the program. Predict the outbox.</span></div>' +
      '<div class="rt-stationwrap" id="rtStation">' + ART().relayStation({inbox: T.inbox, outbox: [], pads: [null, null, null], hand: null, at: 'in'}) + '</div></div>';
    var right = '<div class="pr-card rt-console-card">' +
      '<p class="pr-kicker">relay.sig · runs once per packet</p>' +
      codeView(program, -1) +
      '<p class="pr-task" data-critical>What lands in the outbox?</p>' +
      '<div class="rt-choices">' + T.choices.map(function(c, i) {
        return '<button type="button" class="rt-choice" data-choice="' + i + '" data-critical>' + c.map(function(v) {
          return '<i>' + v + '</i>';
        }).join('') + '</button>';
      }).join('') + '</div>' +
      '<p class="pr-oops" id="rtOops" role="status"></p></div>';
    shell(ctx, {title: 'Signal Relays', pips: pipsAt(1, 2), pipNames: exploreNames(r.grade), stats: stats()},
        exploreRail(1, 'Explore · Signal Console', 'The relay worker', lines, 'IN takes a packet. OUT sends what you hold.'),
        centre, right, 'Pick an outbox · then watch each line run · the relay puzzles start straight after');
    mountBot('point');
    ctx.root.querySelectorAll('[data-choice]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (picked) {
          return;
        }
        picked = true;
        var i = Number(btn.getAttribute('data-choice'));
        btn.classList.add('is-picked');
        playRelay(ctx, program, T.inbox, function(res) {
          var good = i === T.answer;
          ctx.root.querySelector('[data-choice="' + T.answer + '"]').classList.add('is-right');
          r.score += good ? 80 : 40;
          paintScore(ctx);
          pose(good ? 'cheer' : 'think');
          quip(good ? 'Yes: COPYTO keeps a copy, ADD doubles it.' : 'Surprise: it doubles. ADD 0 adds the copy on pad 0.');
          document.getElementById('rtReadout').textContent = 'Outbox: ' + res.outbox.join(', ') + '. Each packet, doubled.';
          stamp(ctx.root.querySelector('.rt-stationcard'), 'Out: ' + res.outbox.join(' · '));
          root.setTimeout(function() { ctx.finish(); }, wait(ctx, 800));
        });
      });
    });
  }

  function codeView(program, at, opts) {
    var o = opts || {};
    return '<ol class="rt-code" id="' + (o.id || 'rtCodeView') + '">' + program.map(function(ins, i) {
      return '<li class="' + (i === at ? 'is-run' : '') + '"><span class="rt-ln">' + (i + 1) + '</span><code><b>' + ins.op + '</b>' +
        (ins.slot !== undefined ? ' <i>' + ins.slot + '</i>' : '') + '</code></li>';
    }).join('') + '</ol>';
  }

  /** Animate the relay station through a program's trace. */
  function playRelay(ctx, program, inbox, done, opts) {
    var o = opts || {};
    var res = B().runRelay(program, inbox);
    var trace = res.trace;
    var i = 0;
    var timer = 0;
    var queue = inbox.slice();
    var host = document.getElementById('rtStation');
    function paint(t) {
      var at = 'in';
      if (t) {
        at = t.op === 'IN' ? 'in' : (t.op === 'OUT' ? 'out' : t.slot);
        queue = inbox.slice(inbox.length - t.inbox);
      }
      host.innerHTML = ART().relayStation({inbox: queue, outbox: t ? t.outbox : [], pads: t ? t.pads : [null, null, null],
        hand: t ? t.hand : null, at: at, flash: t && t.slot !== undefined ? t.slot : -1, error: t && t.error ? t.error : '',
        wrongOut: o.wrongOut});
      var view = document.getElementById(o.viewId || 'rtCodeView');
      if (view) {
        view.querySelectorAll('li').forEach(function(li, k) {
          li.classList.toggle('is-run', !!t && k === t.pc);
          li.classList.toggle('is-stop', !!t && !!t.error && k === t.pc);
        });
      }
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
      sfx(t.op === 'OUT' ? 'snap' : 'tap');
      if (t.error) {
        root.setTimeout(function() { done(res); }, wait(ctx, 500));
        return;
      }
      timer = root.setTimeout(tick, wait(ctx, o.speed || 320));
    }
    ctx.onCleanup(function() {
      root.clearTimeout(timer);
    });
    paint(null);
    timer = root.setTimeout(tick, wait(ctx, 200));
    return {
      stop: function() {
        root.clearTimeout(timer);
      }
    };
  }

  // ---------------------------------------------------------------------
  // Signal Relays (Grades 7–9).

  var OP_HELP = {
    IN: 'next packet into your hands',
    OUT: 'hands → outbox',
    COPYTO: 'copy hands onto pad n',
    COPYFROM: 'copy pad n into hands',
    ADD: 'hands + pad n',
    SUB: 'hands − pad n'
  };

  function setupRelay(ctx, index, overtime) {
    var r = ensureRun(ctx, overtime);
    var puzzle = overtime ? B().relayFor(r.grade, B().RELAY_GRADES[r.grade].overtime, r.seed + 999, 3) : r.relays[index];
    var flow = flowNames(r.grade);
    live('Relay ' + (index + 1), index + 1, flow.length);
    var st = {runs: 0, busy: false, done: false, started: Date.now(), player: null};
    var example = puzzle.inbox.slice(0, puzzle.group);
    var exampleOut = B().expected(B().RELAYS[puzzle.id], example);
    var left = '<div class="pr-card rt-task">' +
      '<p class="pr-kicker">Signal Relays · ' + (overtime ? 'overtime' : 'relay ' + (index + 1) + ' of 3') + '</p>' +
      '<h2 class="pr-h">' + esc(puzzle.name) + '</h2>' +
      '<p class="pr-task" data-critical>' + esc(puzzle.task) + '</p>' +
      '<p class="rt-example"><span>in</span>' + example.map(function(v) { return '<i>' + v + '</i>'; }).join('') +
        '<span>→ out</span>' + exampleOut.map(function(v) { return '<i class="is-out">' + v + '</i>'; }).join('') + '</p>' +
      meters([{label: 'Line target', id: 'rtSizePar', value: puzzle.sizePar}, {label: 'Step target', id: 'rtSpeedPar', value: puzzle.speedPar},
        {label: 'Line limit', id: 'rtCap', value: puzzle.cap}, {label: 'Runs', id: 'rtRuns', value: '0'}]) +
      '<ul class="rt-ops">' + puzzle.ops.map(function(op) {
        return '<li><b>' + op + (B().NEEDS_SLOT[op] ? ' n' : '') + '</b>' + esc(OP_HELP[op]) + '</li>';
      }).join('') + '</ul>' +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="rtHint" data-critical>First wrong line · hint</button>' +
      '<p class="pr-oops" id="rtOops" role="status"></p>' +
      botBlock(index === 0 ? 'The station repeats your program until the inbox is empty.' : 'Pads keep a copy. Hands hold one packet.') + '</div>';
    var centre = '<div class="pr-card rt-stationcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">' + esc(puzzle.name) + '</span><b>' + puzzle.inbox.length + ' packets · groups of ' + puzzle.group + '</b>' +
        '<span class="rt-readout" id="rtReadout">Write the program, then Run.</span></div>' +
      '<div class="rt-stationwrap" id="rtStation">' + ART().relayStation({inbox: puzzle.inbox, outbox: [], pads: [null, null, null], hand: null, at: 'in'}) + '</div>' +
      '<div class="rt-want"><span>Wanted outbox</span>' + puzzle.expected.map(function(v) { return '<i>' + v + '</i>'; }).join('') + '</div></div>';
    var right = '<div class="pr-card rt-console-card">' +
      '<p class="pr-kicker">Signal Console · relay.sig</p>' +
      '<div class="rt-editor"><ol class="rt-gutter" id="rtGutter"></ol>' +
        '<textarea id="rtCode" class="rt-textarea" spellcheck="false" autocomplete="off" autocapitalize="characters" data-critical aria-label="Relay program" placeholder="// one instruction per line"></textarea></div>' +
      '<div class="rt-opbar">' + puzzle.ops.map(function(op) {
        return '<button type="button" class="rt-opbtn" data-op="' + op + '">' + op + '</button>';
      }).join('') + (puzzle.ops.some(function(op) { return B().NEEDS_SLOT[op]; }) ? '<span class="rt-padpick">pad ' + [0, 1, 2].map(function(p) {
        return '<button type="button" class="rt-padbtn' + (p === 0 ? ' is-on' : '') + '" data-pad="' + p + '">' + p + '</button>';
      }).join('') + '</span>' : '') + '</div>' +
      '<div class="rt-count"><span>Lines <b id="rtCount">0</b> / ' + puzzle.cap + '</span><span id="rtErr" class="rt-err"></span></div>' +
      '<button type="button" class="pr-go rt-run" id="rtRun" data-critical>' + ART().icon('run') + 'Run the relay</button></div>';
    shell(ctx, {title: overtime ? 'Keep going' : 'Signal Relays', pips: pipsAt(overtime ? 0 : index, overtime ? 1 : flow.length),
      pipNames: overtime ? ['Overtime'] : flow, stats: stats()}, left, centre, right,
    'Type one instruction per line, or tap them in · pads are 0, 1 and 2 · Run plays every packet');
    mountBot(index === 0 ? 'wave' : 'think');
    var code = document.getElementById('rtCode');
    var gutter = document.getElementById('rtGutter');
    var pad = 0;
    var hintLine = -1;

    function parsed() {
      return B().parseRelay(code.value);
    }

    function paintGutter(t, errLine) {
      var lines = code.value.split('\n');
      var map = [];
      var k = 0;
      lines.forEach(function(line, i) {
        map[i] = line.replace(/\/\/.*$/, '').trim() ? k++ : -1;
      });
      gutter.innerHTML = lines.map(function(line, i) {
        var cls = '';
        if (t && map[i] === t.pc) {
          cls = t.error ? ' is-stop' : ' is-run';
        }
        if (errLine === i) {
          cls = ' is-stop';
        }
        if (hintLine >= 0 && map[i] === hintLine) {
          cls += ' is-hint';
        }
        return '<li class="' + cls + '">' + (i + 1) + '</li>';
      }).join('');
      gutter.scrollTop = code.scrollTop;
    }

    function refresh() {
      var p = parsed();
      document.getElementById('rtCount').textContent = String(p.program.length);
      ctx.root.querySelector('.rt-count').classList.toggle('is-full', p.program.length > puzzle.cap);
      var err = document.getElementById('rtErr');
      err.textContent = p.errors.length ? 'Line ' + (p.errors[0].line + 1) + ': ' + p.errors[0].text : '';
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
        var text = op + (B().NEEDS_SLOT[op] ? ' ' + pad : '');
        var v = code.value.replace(/\s+$/, '');
        code.value = (v ? v + '\n' : '') + text + '\n';
        code.focus();
        code.setSelectionRange(code.value.length, code.value.length);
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
    document.getElementById('rtHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      var p = parsed();
      var h = B().relayHint(puzzle, p.program);
      r.hints++;
      ctx.useHint();
      hintLine = h.line;
      paintGutter(null, -1);
      quip(h.line < 0 ? 'Every line looks right. Run it.' : 'Line ' + (h.line + 1) + ': try ' + h.want + '.');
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
      document.getElementById('rtRuns').textContent = String(st.runs);
      document.getElementById('rtReadout').textContent = 'Running…';
      code.readOnly = true;
      var check = B().relayCheck(puzzle, p.program, r.seed);
      st.player = playRelay(ctx, p.program, puzzle.inbox, function(res) {
        code.readOnly = false;
        if (check.ok) {
          st.done = true;
          var score = B().relayScore(puzzle, check.size, check.steps);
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
          document.getElementById('rtReadout').textContent = 'Outbox matches · size ' + check.size + ' · ' + check.steps + ' steps.';
          stamp(ctx.root.querySelector('.rt-stationcard'), 'Size ' + check.size + ' · speed ' + check.steps);
          if (overtime) {
            if (root.ThinkaBonus && ThinkaBonus.recordRound) {
              ThinkaBonus.recordRound('t1w5', true);
            }
            root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
            return;
          }
          ctx.advance();
          return;
        }
        document.getElementById('rtReadout').textContent = check.error || res.error || 'The outbox doesn\'t match.';
        oops(ctx, check.error || res.error || 'The outbox doesn\'t match.');
        st.busy = false;
      }, {gutter: function(t) { paintGutter(t, -1); }, speed: 170, wrongOut: check.firstWrong});
    }
    document.getElementById('rtRun').addEventListener('click', runIt);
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
      at: nowSec()
    });
  }

  // ---------------------------------------------------------------------
  // CAT Desk · Network Lab (Grades 8–9), inside Signal OS.

  function classInfo(done) {
    var s = root.ThinkaClass && ThinkaClass.session;
    if (!s || !s.classId || !root.fetch) {
      done({classmates: 0});
      return;
    }
    root.fetch('class/api/classes/' + encodeURIComponent(s.classId) + '/students').then(function(res) {
      return res.json();
    }).then(function(data) {
      var rows = (data && data.students) || [];
      done({classmates: rows.filter(function(x) { return x.signedIn; }).length, total: rows.length});
    }).catch(function() {
      done({classmates: 0});
    });
  }

  function pingHub(done) {
    var t0 = Date.now();
    if (!root.fetch || String(root.location && root.location.protocol) === 'file:') {
      done({ok: false, ms: 0});
      return;
    }
    root.fetch('class/api/ping?t=' + t0, {cache: 'no-store'}).then(function(res) {
      return res.json();
    }).then(function(data) {
      done({ok: !!(data && data.ok), ms: Math.max(1, Date.now() - t0)});
    }).catch(function() {
      done({ok: false, ms: 0});
    });
  }

  function setupNetlab(ctx) {
    var r = ensureRun(ctx);
    var flow = flowNames(r.grade);
    var at = flow.indexOf('Network Lab');
    live('Network Lab', at + 1, flow.length);
    var spec = B().netlabSpec(r.grade, r.seed, {});
    var nl = r.netlab = {spec: spec, index: 0, wrong: 0, hints: 0, done: {}, pinged: null, started: Date.now(), answers: {},
      order: [], sort: {}, labels: {}, fixed: false};
    var mapSpec = {clients: 5, me: 4, hubIp: spec.hubIp, lab: spec.lab, broken: true, fixed: false};
    var left = '<div class="pr-card rt-nltasks">' +
      '<p class="pr-kicker">CAT Desk · Network technologies</p><h2 class="pr-h">Network Lab</h2>' +
      '<ol class="rt-tasklist" id="rtTaskList"></ol>' +
      '<p class="pr-task rt-taskline" id="rtTaskLine" data-critical></p>' +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="rtHint" data-critical>Explain this device · hint</button>' +
      '<p class="pr-oops" id="rtOops" role="status"></p>' +
      botBlock('This is the real class network. You are the orange laptop.') + '</div>';
    var right = '<div class="pr-card rt-nlside" id="rtNlSide"></div>';
    shell(ctx, {title: 'Network Lab', cat: true, pips: pipsAt(at, flow.length), pipNames: flow, stats: stats()},
        left, '<div class="kl-desk rt-desk" id="rtDesk" data-critical></div>', right,
        'Ping the hub to watch a real packet · answer each card on the right · purple means try again');
    mountBot('point');
    var desk = ThinkaOS.desktop(document.getElementById('rtDesk'), {wallpaper: ART().karoo('night'), clock: '10:20'});
    var areaW = desk.area ? desk.area.clientWidth : 760;
    var areaH = desk.area ? desk.area.clientHeight : 500;
    var win = desk.open({id: 'netlab', title: 'Network Lab · class LAN', icon: 'Code', x: 6, y: 6,
      w: (areaW || 760) - 12, h: (areaH || 500) - 12, closable: false});
    win.body.innerHTML = '<div class="rt-netwrap"><div class="rt-netmap" id="rtNetMap"></div>' +
      '<div class="rt-netbar"><span id="rtNetInfo">Hub ' + esc(spec.hubIp) + ' · mask ' + '255.255.255.0' + '</span>' +
      '<span class="rt-rtt" id="rtRtt">Round trip: –</span></div></div>';

    function paintMap() {
      document.getElementById('rtNetMap').innerHTML = ART().netMap(mapSpec);
    }
    paintMap();
    classInfo(function(info) {
      if (info.classmates > 0) {
        mapSpec.clients = Math.max(2, Math.min(8, info.classmates + 2));
        mapSpec.me = mapSpec.clients - 1;
        spec.classmates = info.classmates;
        paintMap();
        document.getElementById('rtNetInfo').textContent = 'Hub ' + spec.hubIp + ' · ' + info.classmates + ' signed in now';
      }
    });

    function cur() {
      return spec.tasks[nl.index] || null;
    }

    function animatePacket(hops, back, cb) {
      var dot = document.getElementById('rtPacket');
      if (!dot) {
        cb();
        return;
      }
      var path = hops.concat(back ? hops.slice(0, -1).reverse() : []);
      var i = 0;
      dot.setAttribute('opacity', '1');
      function step() {
        if (i >= path.length) {
          dot.setAttribute('opacity', '0');
          cb();
          return;
        }
        var p = path[i++];
        dot.setAttribute('cx', p.x);
        dot.setAttribute('cy', p.y);
        var node = document.querySelector('.rt-net [data-node="' + (p.id === 'laptop' ? 'me' : p.id) + '"]');
        if (node) {
          node.classList.add('is-hop');
          root.setTimeout(function() { node.classList.remove('is-hop'); }, wait(ctx, 300));
        }
        root.setTimeout(step, wait(ctx, 260));
      }
      step();
    }

    function paintTasks() {
      document.getElementById('rtTaskList').innerHTML = spec.tasks.map(function(t, i) {
        return '<li class="' + (nl.done[t.id] ? 'is-done' : (i === nl.index ? 'is-now' : '')) + '"><span class="kl-num">' + (i + 1) + '</span>' +
          esc(t.title) + (nl.done[t.id] ? '<em>✓</em>' : '') + '</li>';
      }).join('');
      var t = cur();
      document.getElementById('rtTaskLine').textContent = t ? t.prompt : 'All done. Saving your Network Lab.';
    }

    function side() {
      var t = cur();
      var host = document.getElementById('rtNlSide');
      if (!t) {
        host.innerHTML = '<p class="pr-kicker">Network Lab</p><h3 class="rt-h3">Every card answered</h3>';
        return;
      }
      var html = '<p class="pr-kicker">' + esc(t.title) + '</p>';
      if (t.kind === 'order') {
        html += '<button type="button" class="pr-go rt-ping" id="rtPing" data-critical>' + ART().icon('ping') + 'Ping the hub</button>' +
          '<p class="pr-small">Then tap the hops a save passes, in order:</p>' +
          '<ol class="rt-hopslots">' + ['Your laptop'].concat(nl.order.map(function(id) {
            return B().HOPS.filter(function(h) { return h.id === id; })[0].label;
          })).map(function(label, i) {
            return '<li class="' + (i === 0 ? 'is-fixed' : 'is-set') + '">' + esc(label) + '</li>';
          }).join('') + (nl.order.length < 3 ? '<li class="is-empty">…</li>' : '') + '</ol>' +
          '<div class="rt-hopchips">' + t.items.filter(function(id) { return nl.order.indexOf(id) === -1; }).map(function(id) {
            var h = B().HOPS.filter(function(x) { return x.id === id; })[0];
            return '<button type="button" class="rt-hop" data-hop="' + id + '" data-critical' + (nl.pinged ? '' : ' disabled') + '>' + esc(h.label) + '<small>' + esc(h.note) + '</small></button>';
          }).join('') + '</div>';
      } else if (t.kind === 'sort') {
        html += '<ul class="rt-sortlist">' + t.cards.map(function(c) {
          var v = nl.sort[c.id];
          return '<li class="' + (nl.answers[c.id] === 'wrong' ? 'is-wrong' : '') + '"><span>' + esc(c.text) + '</span>' +
            '<span class="rt-seg"><button type="button" class="' + (v === 'lan' ? 'is-on' : '') + '" data-sort="' + c.id + ':lan" data-critical>LAN</button>' +
            '<button type="button" class="' + (v === 'wan' ? 'is-on' : '') + '" data-sort="' + c.id + ':wan" data-critical>WAN</button></span></li>';
        }).join('') + '</ul>' +
          '<button type="button" class="pr-go" id="rtCheckSort" data-critical' + (Object.keys(nl.sort).length < t.cards.length ? ' disabled' : '') + '>Check</button>';
      } else if (t.kind === 'pick') {
        if (t.id === 'ip') {
          html += '<p class="rt-ipcard"><span>Hub</span><code>' + esc(t.hubIp) + '</code><span>Mask</span><code>' + esc(t.mask) + '</code></p>';
        } else {
          html += '<p class="rt-ipcard"><span>' + esc(t.lab) + '</span><code>' + esc(t.labIp) + '</code><span>Hub</span><code>' + esc(spec.hubIp) + '</code></p>';
        }
        html += '<div class="rt-picks">' + t.choices.map(function(c) {
          var key = c.ip || c.id;
          return '<button type="button" class="rt-pick' + (nl.answers[key] === 'wrong' ? ' is-wrong' : '') + '" data-pick="' + esc(key) + '" data-critical>' +
            (c.ip ? '<code>' + esc(c.ip) + '</code>' : esc(c.label)) + '</button>';
        }).join('') + '</div>';
      } else if (t.kind === 'label') {
        html += '<p class="rt-url"><code>' + esc(t.url) + '</code></p><ul class="rt-urlparts">' + t.parts.map(function(p, i) {
          var v = nl.labels[i];
          return '<li><code>' + esc(p.text) + '</code><span class="rt-seg">' + t.labels.map(function(l) {
            return '<button type="button" class="' + (v === l ? 'is-on' : '') + '" data-label="' + i + ':' + l + '" data-critical>' + l + '</button>';
          }).join('') + '</span></li>';
        }).join('') + '</ul>' +
          '<button type="button" class="pr-go" id="rtCheckUrl" data-critical' + (Object.keys(nl.labels).length < t.parts.length ? ' disabled' : '') + '>Check</button>';
      }
      html += '<dl class="rt-gloss">' + [['Router', 'router'], ['Switch', 'switch'], ['Access point', 'ap']].map(function(d) {
        return '<dt>' + d[0] + '</dt><dd>' + esc(B().DEVICES[d[1]]) + '</dd>';
      }).join('') + '</dl>';
      host.innerHTML = html;
      bindSide(t);
    }

    function complete(t) {
      nl.done[t.id] = true;
      nl.index++;
      r.score += 60;
      paintScore(ctx);
      clearOops();
      sfx('snap');
      pose('proud');
      if (!cur()) {
        finishNet();
        return;
      }
      quip(['Three hops on the LAN. No internet needed.', 'The LAN stays in the building. The WAN is everything else.',
        'Same first three numbers: same network.', 'One wrong address. One fix.'][nl.index - 1] || 'Next card.');
      paintTasks();
      side();
    }

    function wrong(text) {
      nl.wrong++;
      oops(ctx, text);
    }

    function bindSide(t) {
      var ping = document.getElementById('rtPing');
      if (ping) {
        ping.addEventListener('click', function() {
          ping.disabled = true;
          pingHub(function(res) {
            nl.pinged = res;
            animatePacket(ART().netHops(mapSpec), true, function() {
              document.getElementById('rtRtt').textContent = res.ok ? 'Round trip: ' + res.ms + ' ms (real, to the hub)' : 'Round trip: offline (no hub on this laptop)';
              quip(res.ok ? 'There and back in ' + res.ms + ' ms. Now name the hops.' : 'No hub answered, but the hops are the same.');
              side();
            });
          });
        });
      }
      ctx.root.querySelectorAll('[data-hop]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          nl.order.push(btn.getAttribute('data-hop'));
          sfx('tap');
          if (nl.order.length === t.answer.length) {
            var res = B().netlabCheck(t, nl.order);
            if (res.ok) {
              complete(t);
              return;
            }
            nl.order = [];
            wrong(res.why);
          }
          side();
        });
      });
      ctx.root.querySelectorAll('[data-sort]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var p = btn.getAttribute('data-sort').split(':');
          nl.sort[p[0]] = p[1];
          delete nl.answers[p[0]];
          side();
        });
      });
      var cs = document.getElementById('rtCheckSort');
      if (cs) {
        cs.addEventListener('click', function() {
          var res = B().netlabCheck(t, nl.sort);
          if (res.ok) {
            complete(t);
            return;
          }
          res.wrong.forEach(function(id) {
            nl.answers[id] = 'wrong';
            delete nl.sort[id];
          });
          wrong(res.why);
          side();
        });
      }
      ctx.root.querySelectorAll('[data-pick]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var key = btn.getAttribute('data-pick');
          var res = B().netlabCheck(t, key);
          if (res.ok) {
            if (t.id === 'fix') {
              mapSpec.fixed = true;
              paintMap();
              nl.fixed = true;
              var hops = ART().netHops(Object.assign({}, mapSpec, {me: 0}));
              animatePacket(hops, false, function() { complete(t); });
              return;
            }
            complete(t);
            return;
          }
          nl.answers[key] = 'wrong';
          wrong(res.why);
          side();
        });
      });
      ctx.root.querySelectorAll('[data-label]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var p = btn.getAttribute('data-label').split(':');
          nl.labels[p[0]] = p[1];
          side();
        });
      });
      var cu = document.getElementById('rtCheckUrl');
      if (cu) {
        cu.addEventListener('click', function() {
          var res = B().netlabCheck(t, t.parts.map(function(p, i) { return nl.labels[i]; }));
          if (res.ok) {
            complete(t);
            return;
          }
          nl.labels = {};
          wrong(res.why);
          side();
        });
      }
    }

    document.getElementById('rtHint').addEventListener('click', function() {
      var t = cur();
      if (!t) {
        return;
      }
      nl.hints++;
      r.hints++;
      ctx.useHint();
      var dev = {trace: 'ap', lanwan: 'router', ip: 'hub', fix: 'switch', url: 'hub'}[t.id];
      quip(B().DEVICES[dev] || 'Look at the map.');
      pose('point');
    });

    function finishNet() {
      var stars = starsOf(nl.wrong, nl.hints);
      var catd = readJson('thinkaCat_t1');
      catd.networks = Math.max(Number(catd.networks) || 0, stars);
      writeJson('thinkaCat_t1', catd);
      var elapsed = Math.max(1, Math.round((Date.now() - nl.started) / 1000));
      var best = readJson('thinkaBest_netlab');
      writeJson('thinkaBest_netlab', {tasks: spec.tasks.length, wrong: best.at ? Math.min(Number(best.wrong) || 0, nl.wrong) : nl.wrong,
        fastestSec: best.fastestSec ? Math.min(best.fastestSec, elapsed) : elapsed, rttMs: nl.pinged && nl.pinged.ok ? nl.pinged.ms : 0,
        grade: r.grade, at: nowSec()});
      nl.result = {tasks: spec.tasks.length, wrong: nl.wrong, hints: nl.hints, stars: stars, rttMs: nl.pinged && nl.pinged.ok ? nl.pinged.ms : 0,
        classmates: spec.classmates || 0, ids: spec.tasks.map(function(t) { return t.id; })};
      paintTasks();
      side();
      stamp(ctx.root.querySelector('.rt-desk'), 'Network Lab · ' + spec.tasks.length + ' cards');
      ctx.advance();
    }

    paintTasks();
    side();
  }

  // ---------------------------------------------------------------------
  // Creative choice point: the child's own Level 1 (never wrong).

  var TOOLS = [
    {id: 'trail', ch: '.', label: 'Trail', icon: 'trail'},
    {id: 'wall', ch: '#', label: 'Scrub', icon: 'wall'},
    {id: 'hazA', ch: '^', label: '', icon: ''},
    {id: 'hazB', ch: '~', label: '', icon: ''},
    {id: 'item', ch: '*', label: 'Collectible', icon: 'item'},
    {id: 'rival', ch: 'r', label: 'Rival', icon: 'rival'},
    {id: 'start', ch: 'S', label: 'Hero start', icon: 'start'},
    {id: 'goal', ch: 'G', label: 'Goal', icon: 'goal'}
  ];

  function setupMap(ctx) {
    var r = ensureRun(ctx);
    var senior = studio(r.grade);
    var flow = flowNames(r.grade);
    live('Level 1', flow.length, flow.length);
    var theme = themeId();
    var colours = palette();
    var hz = B().THEME_HAZARDS[theme] || B().THEME_HAZARDS['karoo-dusk'];
    var sprites = castSprites();
    var c0 = cart();
    var saved = c0.level && c0.level.tiles && c0.level.tiles.length === 96 ? c0.level : null;
    var m = r.map = {tiles: saved ? saved.tiles : B().starterTiles('trailhead'), from: saved ? (saved.from || 'own') : 'starter:trailhead',
      tool: 'trail', check: null, intro: (c0.intro && c0.intro.steps) ? c0.intro.steps.slice() : B().INTRO_PRESET.slice(),
      edits: 0, saved: false, introSel: -1, painting: false, tried: {}};
    var hazLabel = B().HAZARD_LABEL;
    var tools = TOOLS.map(function(t) {
      if (t.id === 'hazA' || t.id === 'hazB') {
        var kind = t.id === 'hazA' ? hz.a : hz.b;
        return Object.assign({}, t, {label: hazLabel[kind], kind: kind});
      }
      if (t.id === 'goal') {
        return Object.assign({}, t, {label: B().GOAL_LABEL[hz.goal] || 'Goal'});
      }
      return t;
    });
    var starters = [{id: 'blank', name: 'Blank'}].concat(B().STARTERS.map(function(s) {
      return {id: s.id, name: B().starterName(s.id, theme)};
    }));
    var left = '<div class="pr-card rt-tools">' +
      '<p class="pr-kicker">Your game · Level 1 · your choice</p><h2 class="pr-h">Paint your Level 1</h2>' +
      '<p class="rt-sub">Start from a layout</p>' +
      '<div class="rt-starters">' + starters.map(function(s) {
        return '<button type="button" class="rt-starter" data-starter="' + s.id + '" data-critical>' + esc(s.name) + '</button>';
      }).join('') + '</div>' +
      '<p class="rt-sub">Paint with</p>' +
      '<div class="rt-toolgrid">' + tools.map(function(t) {
        var ico = t.kind ? '<svg class="rt-ico" viewBox="0 0 40 40" aria-hidden="true">' + ART().hazardArt(t.kind, 0, 0, {}) + '</svg>' : ART().icon(t.icon);
        return '<button type="button" class="rt-tool" data-tool="' + t.id + '" data-critical>' + ico + '<span>' + esc(t.label) + '</span></button>';
      }).join('') + '</div>' +
      '<p class="pr-small">Click or drag on the map. Hazards can\'t be crossed. Every collectible must be reachable.</p>' +
      botBlock(senior ? 'Same tiles your console reads: LEVEL1.' : 'Your world, your hero, your trail.') + '</div>';
    var mapSvg = '<div class="rt-mapwrap" id="rtMapWrap"><div id="rtMapArt"></div><div class="rt-hit" id="rtHit"></div></div>';
    var centre = senior ?
      '<div class="pr-card rt-mapcard rt-bezel" data-critical>' +
        '<div class="rt-boardhead"><span class="rt-tag">Signal Console · map editor</span><b id="rtMapTitle">' + esc(c0.title || 'My game') + ' · LEVEL1</b>' +
        '<span class="rt-readout" id="rtReadout">12×8 tiles · ' + esc((root.ThinkaCart && ThinkaCart.THEMES[theme] || {label: 'Custom'}).label) + '</span></div>' +
        mapSvg + '<pre class="rt-levelcode" id="rtLevelCode"></pre></div>' :
      '<div class="pr-card rt-mapcard" data-critical>' +
        '<div class="rt-boardhead"><span class="rt-tag">Level 1</span><b id="rtMapTitle">' + esc(c0.title || 'My game') + '</b>' +
        '<span class="rt-readout" id="rtReadout">12×8 · ' + esc((root.ThinkaCart && ThinkaCart.THEMES[theme] || {label: 'Custom'}).label) + ' palette</span></div>' +
        mapSvg + '</div>';
    var right = '<div class="pr-card rt-solver">' +
      '<p class="pr-kicker">Thinka checker · can it be finished?</p>' +
      '<div class="rt-verdict" id="rtVerdict" data-critical></div>' +
      meters([{label: 'Par', id: 'rtMapPar', value: '–'}, {label: 'Turns', id: 'rtMapTurns', value: '–'},
        {label: 'Collect', id: 'rtMapItems', value: '0'}, {label: 'Hazards', id: 'rtMapHaz', value: '0'}]) +
      '<p class="rt-sub">Intro steps · ' + (senior ? 'code' : 'blocks') + '</p>' +
      '<div class="rt-introwrap">' + (senior ? '<p class="rt-codeline">function intro() {</p>' : '') +
      '<ol class="rt-intro" id="rtIntro"></ol>' + (senior ? '<p class="rt-codeline">}</p>' : '') + '</div>' +
      '<div class="rt-introchips" id="rtIntroChips">' + B().INTRO_STEPS.map(function(s) {
        return '<button type="button" class="rt-ichip" data-intro="' + s.id + '">' + esc(s.label) + '</button>';
      }).join('') + '</div>' +
      '<div class="rt-saverow"><button type="button" class="pr-back" id="rtPlayIntro" data-critical>Play intro</button>' +
      '<button type="button" class="pr-go" id="rtSaveMap" data-critical>Save Level 1</button></div></div>';
    shell(ctx, {title: 'Level 1', pips: pipsAt(flow.length - 1, flow.length), pipNames: flow, stats: stats()}, left, centre, right,
        'Pick a tool, then click or drag on the map · the checker tests it as you paint · save when it can be finished');
    mountBot('wave');
    var hit = document.getElementById('rtHit');
    var cells = '';
    for (var y = 0; y < 8; y++) {
      for (var x = 0; x < 12; x++) {
        cells += '<i data-x="' + x + '" data-y="' + y + '"></i>';
      }
    }
    hit.innerHTML = cells;

    function fitHit() {
      var svg = ctx.root.querySelector('.rt-map');
      var wrap = document.getElementById('rtMapWrap');
      if (!svg || !wrap) {
        return;
      }
      var a = svg.getBoundingClientRect();
      var b = wrap.getBoundingClientRect();
      hit.style.left = (a.left - b.left) + 'px';
      hit.style.top = (a.top - b.top) + 'px';
      hit.style.width = a.width + 'px';
      hit.style.height = a.height + 'px';
    }
    root.addEventListener('resize', fitHit);
    ctx.onCleanup(function() {
      root.removeEventListener('resize', fitHit);
    });

    function toolCh() {
      return tools.filter(function(t) { return t.id === m.tool; })[0].ch;
    }

    function paint() {
      m.check = B().mapCheck(m.tiles);
      var c = m.check;
      document.getElementById('rtMapArt').innerHTML = ART().themedMap(m.tiles, {palette: colours, sprites: sprites, hazards: hz,
        goal: hz.goal, preview: c.ok ? c.path : null, blocked: c.ok ? [] : c.blocked});
      fitHit();
      var v = document.getElementById('rtVerdict');
      v.className = 'rt-verdict ' + (c.ok ? 'is-ok' : 'is-no');
      v.innerHTML = c.ok ?
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1FA463" stroke="#241C35" stroke-width="2"/><path d="M7 12.5l3.2 3L17 9" fill="none" stroke="#FBF6EC" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '<span><b>Can be finished</b><small>Shortest route: ' + c.par + ' steps. That is your par.</small></span>' :
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ECE6FF" stroke="#6E4FE0" stroke-width="2"/><path d="M8 9a4 4 0 1 1 4 4v2M12 18v.5" fill="none" stroke="#6E4FE0" stroke-width="2.4" stroke-linecap="round"/></svg>' +
          '<span><b>No way through yet</b><small>' + esc(c.reason) + (c.blocked.length ? ' The shaded tiles are in the way.' : '') + '</small></span>';
      document.getElementById('rtMapPar').textContent = c.ok ? c.par + ' steps' : '–';
      document.getElementById('rtMapTurns').textContent = c.ok ? String(c.turns) : '–';
      document.getElementById('rtMapItems').textContent = String(c.counts.items);
      document.getElementById('rtMapHaz').textContent = String(c.counts.hazards);
      document.getElementById('rtSaveMap').disabled = !c.ok || m.saved;
      ctx.root.querySelectorAll('[data-tool]').forEach(function(b) {
        b.classList.toggle('is-on', b.getAttribute('data-tool') === m.tool);
      });
      ctx.root.querySelectorAll('[data-starter]').forEach(function(b) {
        b.classList.toggle('is-on', m.from === 'starter:' + b.getAttribute('data-starter') || (m.from === 'blank' && b.getAttribute('data-starter') === 'blank'));
      });
      var lc = document.getElementById('rtLevelCode');
      if (lc) {
        var code = B().levelCode(m.tiles);
        lc.textContent = code[0] + ' ' + code[1].trim() + ' ' + code[2].trim() + ' … ];  // par ' + (c.ok ? c.par : '?');
      }
      paintIntro();
    }

    function paintIntro() {
      var steps = B().INTRO_STEPS;
      document.getElementById('rtIntro').innerHTML = m.intro.map(function(id, i) {
        var s = steps.filter(function(x) { return x.id === id; })[0];
        return '<li class="rt-istep' + (i === m.introSel ? ' is-sel' : '') + '" data-istep="' + i + '"><span class="rt-bnum">' + (i + 1) + '</span>' +
          esc(senior ? s.code : s.label) + '<button type="button" class="rt-bx" data-idel="' + i + '" aria-label="Remove step">×</button></li>';
      }).join('') + (m.intro.length < 5 ? '<li class="rt-istep is-empty">' + (m.intro.length + 1) + ' · add a step</li>' : '');
    }

    function paintAt(x, y) {
      var next = B().paint(m.tiles, x, y, toolCh());
      if (next !== m.tiles) {
        m.tiles = next;
        m.edits++;
        if (m.from.indexOf('own') === -1) {
          m.from = 'own:' + m.from;
        }
        m.saved = false;
        paint();
      }
    }

    function cellFrom(ev) {
      var el = document.elementFromPoint(ev.clientX, ev.clientY);
      if (!el || !el.hasAttribute || !el.hasAttribute('data-x') || !hit.contains(el)) {
        return null;
      }
      return {x: Number(el.getAttribute('data-x')), y: Number(el.getAttribute('data-y'))};
    }

    hit.addEventListener('pointerdown', function(ev) {
      var p = cellFrom(ev);
      if (!p) {
        return;
      }
      ev.preventDefault();
      m.painting = toolCh() !== 'S' && toolCh() !== 'G';
      paintAt(p.x, p.y);
      sfx('tap');
    });
    hit.addEventListener('pointermove', function(ev) {
      if (!m.painting || !(ev.buttons & 1)) {
        return;
      }
      var p = cellFrom(ev);
      if (p) {
        paintAt(p.x, p.y);
      }
    });
    var stopPaint = function() {
      m.painting = false;
    };
    document.addEventListener('pointerup', stopPaint);
    ctx.onCleanup(function() {
      document.removeEventListener('pointerup', stopPaint);
    });
    ctx.root.querySelectorAll('[data-tool]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        m.tool = btn.getAttribute('data-tool');
        m.tried[m.tool] = true;
        sfx('tap');
        paint();
      });
    });
    ctx.root.querySelectorAll('[data-starter]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = btn.getAttribute('data-starter');
        m.tiles = id === 'blank' ? B().blankTiles() : B().starterTiles(id);
        m.from = id === 'blank' ? 'blank' : 'starter:' + id;
        m.saved = false;
        sfx('whoosh');
        quip(id === 'blank' ? 'A blank map. Paint a trail from the hero to the goal.' : 'A starter. Now make it yours.');
        paint();
      });
    });
    document.getElementById('rtIntroChips').addEventListener('click', function(ev) {
      var b = ev.target.closest && ev.target.closest('[data-intro]');
      if (!b) {
        return;
      }
      var id = b.getAttribute('data-intro');
      if (m.introSel >= 0) {
        m.intro[m.introSel] = id;
        m.introSel = -1;
      } else if (m.intro.length < 5) {
        m.intro.push(id);
      } else {
        m.intro[m.intro.length - 1] = id;
      }
      m.saved = false;
      sfx('tap');
      paint();
    });
    document.getElementById('rtIntro').addEventListener('click', function(ev) {
      var del = ev.target.closest && ev.target.closest('[data-idel]');
      if (del) {
        if (m.intro.length > 1) {
          m.intro.splice(Number(del.getAttribute('data-idel')), 1);
        }
        m.introSel = -1;
        paint();
        return;
      }
      var li = ev.target.closest && ev.target.closest('[data-istep]');
      if (li) {
        var i = Number(li.getAttribute('data-istep'));
        m.introSel = m.introSel === i ? -1 : i;
        paintIntro();
      }
    });
    document.getElementById('rtPlayIntro').addEventListener('click', function() {
      playIntro();
    });

    function playIntro() {
      var fx = document.getElementById('rtMapFx');
      if (!fx) {
        return;
      }
      var c = m.check;
      var steps = m.intro.slice();
      var i = 0;
      var title = (cart().title || 'My game');
      function next() {
        if (i >= steps.length) {
          fx.innerHTML = '';
          return;
        }
        var id = steps[i++];
        var html = '';
        if (id === 'title') {
          html = '<rect x="90" y="120" width="300" height="70" rx="12" fill="' + colours[0] + '" stroke="#241C35" stroke-width="3"/>' +
            '<text x="240" y="165" text-anchor="middle" font-size="28" font-weight="900" fill="' + colours[3] + '">' + esc(title) + '</text>';
        } else if (id === 'tagline') {
          html = '<rect x="70" y="250" width="340" height="40" rx="10" fill="#FBF6EC" stroke="#241C35" stroke-width="2.5"/>' +
            '<text x="240" y="276" text-anchor="middle" font-size="16" font-weight="800" fill="#241C35">' + esc(cart().tagline || 'Reach the goal!') + '</text>';
        } else if (id === 'walk' && c.ok) {
          var pts = c.path.slice(0, 4).map(function(p) { return (p.x * 40 + 20) + ',' + (p.y * 40 + 20); }).join(' ');
          html = '<polyline points="' + pts + '" fill="none" stroke="#FF5A1F" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
        } else if (id === 'goal') {
          var gi = m.tiles.indexOf('G');
          html = '<circle cx="' + ((gi % 12) * 40 + 20) + '" cy="' + (Math.floor(gi / 12) * 40 + 20) + '" r="26" fill="none" stroke="#FFC233" stroke-width="5" class="rt-flash"/>';
        } else if (id === 'rival') {
          var ri = m.tiles.indexOf('r');
          html = ri >= 0 ? '<circle cx="' + ((ri % 12) * 40 + 20) + '" cy="' + (Math.floor(ri / 12) * 40 + 20) + '" r="24" fill="none" stroke="#FF6FA3" stroke-width="5" class="rt-flash"/>' : '';
        } else if (id === 'count') {
          html = '<text x="240" y="190" text-anchor="middle" font-size="90" font-weight="900" fill="#FBF6EC" stroke="#241C35" stroke-width="4">3·2·1</text>';
        } else if (id === 'go') {
          html = '<text x="240" y="190" text-anchor="middle" font-size="90" font-weight="900" fill="#FF5A1F" stroke="#241C35" stroke-width="4">GO!</text>';
        }
        fx.innerHTML = html;
        sfx('tap');
        document.getElementById('rtIntro').querySelectorAll('.rt-istep').forEach(function(li, k) {
          li.classList.toggle('is-run', k === i - 1);
        });
        root.setTimeout(next, wait(ctx, 650));
      }
      next();
    }

    document.getElementById('rtSaveMap').addEventListener('click', function() {
      var c = B().mapCheck(m.tiles);
      if (!c.ok || m.saved) {
        return;
      }
      m.saved = true;
      var level = B().cartLevel(m.tiles, theme, m.from, c);
      var intro = {steps: m.intro.slice(), code: senior ? B().introCode(m.intro).join('\n') : '', from: m.intro.join(',') === B().INTRO_PRESET.join(',') ? 'preset' : 'own'};
      var okLevel = root.ThinkaCart ? ThinkaCart.patch('level', level) : true;
      if (root.ThinkaCart && okLevel) {
        ThinkaCart.patch('intro', intro);
      }
      m.result = {par: level.par, turns: level.turns, collectibles: level.collectibles, rivals: level.rivals, hazards: level.hazards,
        from: m.from, edits: m.edits, intro: intro.steps, tools: Object.keys(m.tried)};
      r.score += 150;
      paintScore(ctx);
      pose('proud');
      quip('Level 1 saved. Your game is now version 0.1.');
      document.getElementById('rtSaveMap').disabled = true;
      stamp(ctx.root.querySelector('.rt-mapcard'), 'Level 1 saved · par ' + level.par);
      root.setTimeout(function() { finishLesson(ctx); }, wait(ctx, 700));
    });

    paint();
  }

  // ---------------------------------------------------------------------
  // Finish: one exercise metric over the required set, cart v0.1.

  function finishLesson(ctx) {
    var r = ensureRun(ctx);
    if (root.ThinkaCart) {
      ThinkaCart.version('v0.1', 5);
    }
    var elapsed = Math.max(1, Math.round((Date.now() - r.started) / 1000));
    var stars = starsOf(r.wrong, r.hints);
    var level = r.map && r.map.result ? r.map.result : null;
    var base = {
      wrongAttempts: r.wrong,
      hintsUsed: r.hints,
      stars: stars,
      timeSec: elapsed,
      track: 'g4-9',
      grade: r.grade,
      seed: r.seed,
      attempts: r.runs + (r.netlab ? Object.keys(r.netlab.done).length + r.netlab.wrong : 0)
    };
    var meta = {score: r.score, cartVersion: 'v0.1', crew: studio(r.grade) ? 'studio' : 'arcade', level: level};
    var payload;
    if (!studio(r.grade)) {
      payload = Object.assign(base, {game: 'trails', level: 'karoo', meta: Object.assign(meta, {
        trails: r.results.filter(Boolean),
        grid: B().TRAIL_GRADES[r.grade].w + 'x' + B().TRAIL_GRADES[r.grade].h,
        slack: B().TRAIL_GRADES[r.grade].slack,
        peek: !!B().TRAIL_GRADES[r.grade].peek
      })});
    } else {
      payload = Object.assign(base, {game: 'relay', level: 'signal', meta: Object.assign(meta, {
        relays: r.results.filter(Boolean),
        slack: B().RELAY_GRADES[r.grade].slack,
        netlab: r.netlab && r.netlab.result ? r.netlab.result : null
      })});
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise(payload);
    }
  }

  // ---------------------------------------------------------------------
  // Overtime ("Keep going"): a tier-4 trail or an extra relay.

  function offerMore(r) {
    if (root.ThinkaBonus && ThinkaBonus.offerKeepGoing) {
      ThinkaBonus.offerKeepGoing({week: 5, lessonId: 't1w5', band: studio(r.grade) ? 'senior' : 'intermediate',
        grade: r.grade});
    }
  }

  function setupOvertime(ctx) {
    run = null;
    var r = ensureRun(ctx, true);
    if (studio(r.grade)) {
      setupRelay(ctx, 3, true);
      return;
    }
    setupTrail(ctx, 3, true);
  }

  // ---------------------------------------------------------------------

  function scenes(band, grade) {
    void band;
    var g = Math.max(4, Math.min(9, Number(grade) || 5));
    var list = studio(g) ? [
      {id: 'parsons', caption: '', setup: setupParsons},
      {id: 'trace', caption: '', setup: setupTrace}
    ] : [
      {id: 'gap', caption: '', setup: setupGap},
      {id: 'swap', caption: '', setup: setupSwap}
    ];
    return list.map(function(s) {
      s.grade = g;
      return s;
    });
  }

  function exercise(band, grade) {
    void band;
    var g = Math.max(4, Math.min(9, Number(grade) || 5));
    if (studio(g)) {
      var list = [
        {id: 'relay1', caption: '', setup: function(ctx) { setupRelay(ctx, 0, false); }},
        {id: 'relay2', caption: '', setup: function(ctx) { setupRelay(ctx, 1, false); }},
        {id: 'relay3', caption: '', setup: function(ctx) { setupRelay(ctx, 2, false); }}
      ];
      if (g >= 8) {
        list.push({id: 'netlab', caption: '', setup: setupNetlab});
      }
      list.push({id: 'map', caption: '', setup: setupMap});
      return list;
    }
    return [
      {id: 'trail1', caption: '', setup: function(ctx) { setupTrail(ctx, 0, false); }},
      {id: 'trail2', caption: '', setup: function(ctx) { setupTrail(ctx, 1, false); }},
      {id: 'trail3', caption: '', setup: function(ctx) { setupTrail(ctx, 2, false); }},
      {id: 'map', caption: '', setup: setupMap}
    ];
  }

  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function phaserRouteScene(g) {
    return [{
      id: 'phaser-route',
      caption: '',
      setup: function(ctx) {
        var grade = Number(ctx.grade) || g || 5;
        root.ThinkaW56Phaser && root.ThinkaW56Phaser.mount(ctx.root, {
          grade: grade,
          week: 5,
          fast: !!ctx.fast,
          onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
          onComplete: function(stats) {
            try {
              root.localStorage.setItem('thinkaLesson_t1w5_explainer', '1');
              root.localStorage.setItem('thinkaLesson_t1w5_exercise', '1');
            } catch (e) {}
            if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
              root.ThinkaClass.reportProgress('t1w5', 'exercise', stats.stars || 3);
            }
            if (ctx.finish) ctx.finish();
            else if (ctx.done) ctx.done();
          }
        });
        ctx.onCleanup(function() { if (root.ThinkaW56Phaser) root.ThinkaW56Phaser.destroy(); });
      }
    }];
  }

  var origRtScenes = scenes;
  scenes = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW56Phaser && root.ThinkaW56Phaser.canUse()) {
      return phaserRouteScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origRtScenes(band, grade);
  };
  var origRtEx = exercise;
  exercise = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW56Phaser && root.ThinkaW56Phaser.canUse()) {
      return phaserRouteScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origRtEx(band, grade);
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.route = {
    id: 'route',
    scenes: scenes,
    exercise: exercise,
    overtime: setupOvertime,
    wipe: true
  };
  root.ThinkaRoute = {
    ensureRun: ensureRun,
    setupOvertime: setupOvertime,
    studio: studio,
    crew: crew,
    firstWrongBlock: firstWrongBlock,
    /** Test and teacher replay hook: the run in progress. */
    peek: function() {
      return run;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
