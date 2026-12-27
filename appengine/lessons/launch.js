/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 8 Fix-it Depot → Signal Tower · Debugging + Term 1 checkpoint for
 * Grades 4–9, module `launch`. docs/plans/gr4-9-term1-plan.md §4 W8,
 * §4.10–4.11, §6 Safe Launch, §10.
 *
 * The crew is decided by grade alone: Grades 4–6 are the Arcade Crew
 * (Studio Blocks), Grades 7–9 the Studio Crew (Signal Console). Grades 1–3
 * never load this module (they keep debug.js and its showcase piece).
 *
 * Explore · the Gremlin: a copy of the child's own cart (their W5 Level 1,
 * W6 rules, W7 spawn rhythm, W2–W3 sprites and palette, W7 console code)
 * with one seeded bug. Run it: the tests stop purple at the first wrong
 * behaviour, and the trace on their own map (or step mode on their own
 * code) shows where. Fix it, run, done. Explore slips are free.
 *
 * Exercise:
 *  1. Tower Run: eight lamps, one per week, from that week's generator at
 *     the child's grade, timed with splits and a personal best
 *     (thinkaBest_tower, thinkaTower_t1). Gr 8–9: lamp 8 is the CAT Desk
 *     Safe Launch in Signal OS (inbox triage, launch checklist, passphrase
 *     meter; thinkaCat_t1.safety).
 *  2. Fix it: the child's own cart with the grade's bugs (§4.11 W8), then
 *     the bug log line (Gr 8–9: thinkaCat_t1.solution).
 *  3. Polish, playtest, Snap and Launch v1.0: title colour, win message,
 *     one balance tweak, played live on their own cart through
 *     ThinkaCartPlayer (Studio Crew code runs in ThinkaSandbox). Snap
 *     stores a ≤ 12 KB picture in thinkaCart_t1.snapshot (the cart stays
 *     ≤ 40 KB); Launch takes one by itself if Snap was never pressed.
 *
 * No stops, no Next button, no voice-over. Choices never count as wrong.
 * Mistakes are purple and cheap. Only browser-capturable keys are used.
 */
(function(root) {
  var run = null;
  var B = function() { return root.LaunchBank; };
  var ART = function() { return root.ThinkaLaunchArt; };
  var RART = function() { return root.ThinkaRouteArt; };
  var RB = function() { return root.RouteBank; };
  var TB = function() { return root.TidesBank; };
  var CP = function() { return root.ThinkaCartPlayer; };

  // ---------------------------------------------------------------------
  // Shared helpers.

  function gradeOf(ctx) {
    var g = Number(ctx && ctx.grade) ||
        Number(root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || 5;
    return Math.max(4, Math.min(9, g));
  }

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

  function firstName() {
    var s = root.ThinkaClass && ThinkaClass.session;
    return (s && (s.firstName || s.name)) || 'Me';
  }

  function ensureRun(ctx, overtime) {
    var grade = gradeOf(ctx);
    if (run && run.grade === grade && run.overtime === !!overtime && !overtime) {
      return run;
    }
    var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
    var attempt = overtime ? 2 + (Number(readJson('thinkaBonus_t1w8').rounds) || 0) : 1;
    var seed = (!overtime && ctx && ctx.seed) || B().hashSeed(student + ':t1w8:' + attempt);
    if (run && run.seed === seed && run.grade === grade && run.overtime === !!overtime) {
      return run;
    }
    var c0 = cart();
    c0.grade = c0.grade || grade;
    run = {
      grade: grade,
      seed: seed,
      overtime: !!overtime,
      started: Date.now(),
      score: 0,
      wrong: 0,
      hints: 0,
      runs: 0,
      cart: c0,
      lamps: B().tower(grade, seed, c0),
      tower: {index: 0, lit: 0, splits: [], started: 0, sec: 0, wrong: 0, hints: 0, scores: []},
      safe: null,
      cat: {wrong: 0, hints: 0},
      gremlin: null,
      fix: null,
      bugLog: [],
      polish: B().cleanPolish(c0.polish),
      snapshot: null,
      plays: 0,
      launched: false
    };
    return run;
  }

  function live(scene, index, total) {
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({week: 8, part: 'exercise', scene: scene, sceneIndex: index,
        sceneTotal: total, status: 'working'});
    }
  }

  function palette() {
    var c = run ? run.cart : cart();
    return c && c.palette && c.palette.colours && c.palette.colours.length === 4 ? c.palette.colours.slice() :
        ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
  }

  function themeId() {
    var c = run ? run.cart : cart();
    return (c && c.theme) || 'karoo-dusk';
  }

  /** The W2 hero and W3 rival and collectible as pixel grids, with presets for a missed week. */
  function castSprites() {
    var c = run ? run.cart : cart();
    var sp = (c && c.sprites) || {};
    var out = {};
    ['hero', 'enemy', 'collectible'].forEach(function(slot) {
      var s = sp[slot];
      if (s && s.frames && s.frames[0] && root.ThinkaCart) {
        out[slot] = {w: s.w, h: s.h, grid: ThinkaCart.decodeSprite(s.frames[0], s.w, s.h), from: s.from || 'own'};
      }
    });
    if (!out.hero && root.PrecisionBank && PrecisionBank.starter) {
      out.hero = {w: 16, h: 16, grid: PrecisionBank.starter('runner', 16), from: 'preset:runner'};
    }
    if (root.KeylineBank && KeylineBank.castSprite) {
      var cast = KeylineBank.castFor(themeId());
      if (!out.enemy) {
        out.enemy = {w: 16, h: 16, grid: KeylineBank.castSprite(cast.rivals[0], 16), from: 'preset:' + cast.rivals[0]};
      }
      if (!out.collectible) {
        out.collectible = {w: 8, h: 8, grid: KeylineBank.castSprite(cast.items[0], 8), from: 'preset:' + cast.items[0]};
      }
    }
    return out;
  }

  function flowNames(grade) {
    return grade >= 8 ? ['Tower', 'Safe Launch', 'Fix it', 'Launch'] : ['Tower', 'Fix it', 'Launch'];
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
    return '<header class="kl-hud rt-hud td-hud ln-hud">' +
      '<a class="pr-back" href="lessons.html">← Lessons</a>' +
      '<span class="pr-title">Week 8 · ' + esc(opts.title) + '</span>' +
      '<span class="pr-chip" id="lnCrew">Gr ' + grade + ' · ' + crew(grade) + '</span>' +
      (opts.cat ? '<span class="pr-chip pr-chip--cat">' + ART().icon('shield', 'rt-chipico') + 'CAT Desk · Safe Launch</span>' : '') +
      (run.overtime ? '<span class="pr-chip pr-chip--rush">Keep going</span>' : '') +
      '<div class="pr-pips">' + pips + '</div>' + stats +
      '<button type="button" class="pr-back pr-help" id="lnHelp" aria-pressed="false">Need help</button>' +
      '</header>';
  }

  function shell(ctx, opts, left, centre, right, status) {
    document.body.classList.add('is-keyline');
    document.body.classList.add('is-tides');
    document.body.classList.add('is-launch');
    document.body.setAttribute('data-band', studio(run.grade) ? 'senior' : 'intermediate');
    ctx.root.innerHTML = '<div class="kl-app rt-app td-app ln-app' + (studio(run.grade) ? ' is-studio' : ' is-arcade') +
      (opts.cls ? ' ' + opts.cls : '') + '" data-launch="1" data-crew="' + (studio(run.grade) ? 'studio' : 'arcade') + '">' +
      '<div class="kl-sky">' + ART().depot(studio(run.grade) ? 'night' : 'day', run.tower.lit) + '</div>' +
      hud(opts) +
      '<div class="kl-stage">' +
        '<aside class="kl-rail kl-left">' + left + '</aside>' +
        '<main class="kl-centre">' + centre + '</main>' +
        '<aside class="kl-rail kl-right">' + right + '</aside>' +
      '</div>' +
      '<div class="kl-status"><span>' + status + '</span></div></div>';
    var help = document.getElementById('lnHelp');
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
    return '<div class="pr-botrow"><div class="pr-bot" id="lnBotHost"></div>' +
      '<p class="pr-quip" id="lnQuip">' + esc(text) + '</p></div>';
  }

  function mountBot(p) {
    var host = document.getElementById('lnBotHost');
    if (host && root.ThinkaBot) {
      ThinkaBot.mount(host, {id: 'lnBotSvg', pose: p || 'idle'});
    }
  }

  function pose(name) {
    var el = document.getElementById('lnBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, name);
    }
  }

  function quip(text) {
    var el = document.getElementById('lnQuip');
    if (el) {
      el.textContent = text;
    }
  }

  function paintScore(ctx) {
    var el = document.getElementById('lnScore');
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
    var el = document.getElementById('lnOops');
    if (el) {
      el.textContent = text;
      el.className = 'pr-oops is-on';
    }
    root.setTimeout(function() {
      pose('encourage');
    }, wait(ctx, 600));
  }

  function clearOops() {
    var el = document.getElementById('lnOops');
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
    // The stamp is a moment, not a cover: it clears before the next thing to read.
    root.setTimeout(function() {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }, 1400);
    return el;
  }

  function pipsAt(index, total) {
    var out = [];
    for (var i = 0; i < total; i++) {
      out.push(i < index ? 'done' : (i === index ? 'now' : ''));
    }
    return out;
  }

  function stats(extra) {
    return [{label: 'Score', id: 'lnScore', value: run.score}].concat(extra || []);
  }

  function meters(items) {
    return '<div class="kl-meters rt-meters">' + items.map(function(m) {
      return '<div class="kl-meter' + (m.cls ? ' ' + m.cls : '') + '"><small>' + esc(m.label) + '</small><b id="' + m.id + '">' +
        esc(m.value) + '</b></div>';
    }).join('') + '</div>';
  }

  /** Keys while the scene is up; never inside a text field. */
  function onKeys(ctx, map) {
    function handler(event) {
      var t = event.target;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'CANVAS')) {
        return;
      }
      var fn = map[event.key];
      if (fn && fn(event) !== false) {
        event.preventDefault();
      }
    }
    document.addEventListener('keydown', handler);
    var off = function() {
      document.removeEventListener('keydown', handler);
    };
    ctx.onCleanup(off);
    return off;
  }

  /** Enter inside one field submits it (the only key a field listens for). */
  function onEnter(input, fn) {
    input.addEventListener('keyup', function(event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        fn();
      }
    });
  }

  function towerRail(now, opts) {
    var o = opts || {};
    var best = readJson('thinkaBest_tower');
    return '<div class="pr-card ln-towercard">' +
      '<p class="pr-kicker">Signal Tower · Term 1</p>' +
      '<div class="ln-towerwrap" id="lnTower">' + ART().tower(run.tower.lit, now, {night: studio(run.grade)}) + '</div>' +
      meters([{label: 'Lamps', id: 'lnLit', value: run.tower.lit + ' / 8'},
        {label: 'Best run', id: 'lnBest', value: best.sec ? best.sec + ' s' : '—'}]) +
      (o.extra || '') + '</div>';
  }

  function paintTower(now) {
    var el = document.getElementById('lnTower');
    if (el) {
      el.innerHTML = ART().tower(run.tower.lit, now, {night: studio(run.grade)});
    }
    var lit = document.getElementById('lnLit');
    if (lit) {
      lit.textContent = run.tower.lit + ' / 8';
    }
  }

  /** The W2–W7 choices this cart carries (shown beside the Gremlin and Fix it). */
  function cartSummary() {
    var c = run.cart || {};
    var cols = palette();
    var sp = castSprites();
    var rules = c.rules || {};
    var tide = TB() && TB().cleanTide ? TB().cleanTide(rules) : {spawn: {everySec: 3, burst: 0}, twist: {kind: 'speed-ramp'}};
    var win = {'collect-all': 'collect all', survive: 'survive the timer', 'reach-goal': 'reach the goal'}[rules.win] || 'collect all';
    var enemy = {patrol: 'patrols', chase: 'chases', bounce: 'bounces'}[rules.enemy] || 'patrols';
    var twist = {'speed-ramp': 'speed ramp', 'wave-pattern': 'waves', 'collectible-combo': 'combo'}[tide.twist.kind] || 'speed ramp';
    var pack = (c.soundPack && c.soundPack.pack) || 'synth';
    var cast = ['hero', 'enemy', 'collectible'].map(function(slot) {
      var s = sp[slot];
      return s && s.grid ? '<span class="ln-castcell" title="' + slot + (String(s.from).indexOf('own') === 0 ? ' · drawn by you' : '') + '">' +
        ART().spriteSvg(s.grid, s.w, s.h, cols, 30) + '</span>' : '';
    }).join('');
    return '<div class="ln-cartsum"><p class="pr-kicker">Your game · Week 2–7 choices</p>' +
      '<div class="ln-castrow">' + cast + '<span class="ln-pal">' + cols.map(function(col) { return '<i style="background:' + col + '"></i>'; }).join('') + '</span></div>' +
      '<ul class="ln-facts"><li><b>Rules</b> ' + esc(win) + ' · rival ' + esc(enemy) + ' · ' + (Number(rules.points) || 10) + ' pts</li>' +
      '<li><b>Rhythm</b> spawn every ' + tide.spawn.everySec + ' s · ' + esc(twist) + '</li>' +
      '<li><b>Sound</b> ' + esc(pack) + ' pack · <b>Level</b> ' + (c.level && c.level.tiles ? 'your own' : 'starter') + '</li></ul></div>';
  }

  // ---------------------------------------------------------------------
  // The child's own Level 1 with a trace on it (Arcade Crew).

  var CELL = 40;

  function hazards() {
    var t = themeId();
    return RB() ? (RB().THEME_HAZARDS[t] || RB().THEME_HAZARDS['karoo-dusk']) : {a: 'thorns', b: 'rockfall'};
  }

  function mapSvg(tiles, trace) {
    var hz = hazards();
    var svg = RART().themedMap(tiles, {palette: palette(), sprites: castSprites(), hazards: hz, goal: hz.goal});
    var extra = '';
    if (trace && trace.points && trace.points.length) {
      var pts = trace.points.map(function(p) { return (p.x * CELL + 20) + ',' + (p.y * CELL + 20); }).join(' ');
      var colour = trace.who === 'rival' ? '#FF6FA3' : '#FF5A1F';
      extra += '<polyline class="ln-trace" points="' + pts + '" fill="none" stroke="' + colour + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>';
      var last = trace.points[trace.points.length - 1];
      extra += '<circle cx="' + (last.x * CELL + 20) + '" cy="' + (last.y * CELL + 20) + '" r="7" fill="' + colour + '" stroke="#241C35" stroke-width="2"/>';
    }
    if (trace && trace.stop) {
      extra += '<rect class="ln-stopcell" x="' + (trace.stop.x * CELL + 3) + '" y="' + (trace.stop.y * CELL + 3) + '" width="34" height="34" rx="7" fill="#8B6CF6" fill-opacity=".45" stroke="#6E4FE0" stroke-width="3" stroke-dasharray="5 3"/>';
    }
    if (trace && trace.miss) {
      extra += '<circle cx="' + (trace.miss.x * CELL + 20) + '" cy="' + (trace.miss.y * CELL + 20) + '" r="15" fill="none" stroke="#6E4FE0" stroke-width="3" stroke-dasharray="4 4"/>';
    }
    return svg.replace(/<\/svg>\s*$/, extra + '</svg>');
  }

  // ---------------------------------------------------------------------
  // Studio Blocks: the cart's program rows, editable (Arcade Crew).

  var DIR_NEXT = {up: 'right', right: 'down', down: 'left', left: 'up'};
  var CMP_NEXT = {'=': '<', '<': '>', '>': '='};

  function rowHtml(b, i, meta, st) {
    var kind = B().blockKind(b);
    var text = B().blockText(b, meta);
    var cls = 'ln-row rt-block is-' + kind + (st.sel === i ? ' is-sel' : '') + (st.stop === i ? ' is-stop' : '') + (st.hint === i ? ' is-hint' : '');
    var tools = '';
    if (b.op === 'walk') {
      tools += '<button type="button" class="ln-tool" data-dir="' + i + '" aria-label="change direction" data-critical>' + B().ARROW[b.dir] + '</button>';
    }
    if (b.op === 'walk' || b.op === 'patrol' || b.op === 'spawn') {
      tools += '<button type="button" class="ln-tool" data-ndown="' + i + '" aria-label="one less" data-critical>−</button>' +
        '<b class="ln-n">' + b.n + '</b>' +
        '<button type="button" class="ln-tool" data-nup="' + i + '" aria-label="one more" data-critical>+</button>';
    }
    if (b.op === 'win') {
      tools += '<button type="button" class="ln-tool ln-tool--cmp" data-cmp="' + i + '" aria-label="change the comparison" data-critical>' + esc(b.cmp) + '</button>';
    }
    if (i > 0) {
      tools += '<button type="button" class="ln-tool" data-up="' + i + '" aria-label="move up"' + (i <= 1 ? ' disabled' : '') + '>▲</button>' +
        '<button type="button" class="ln-tool" data-down="' + i + '" aria-label="move down">▼</button>';
    }
    if (b.op === 'walk' || (b.op === 'touch' && b.what === 'rival')) {
      tools += '<button type="button" class="ln-tool ln-tool--x" data-del="' + i + '" aria-label="remove block">×</button>';
    }
    return '<li class="' + cls + '" data-row="' + i + '"><span class="ln-rowtext">' + esc(text) + '</span><span class="ln-tools">' + tools + '</span></li>';
  }

  /**
   * The Gremlin / Fix it on the Arcade Crew cart. opts: {phase, counts (a
   * failed run is a wrong attempt), onPass(st)}.
   */
  function arcadeDesk(ctx, prog, opts) {
    var o = opts || {};
    var meta = prog.meta;
    var st = {rows: JSON.parse(JSON.stringify(prog.rows)), sel: -1, stop: -1, hint: -1, runs: 0, done: false, res: null, started: Date.now()};
    var nm = meta.names;

    function paintRows() {
      var host = document.getElementById('lnProgram');
      host.innerHTML = st.rows.map(function(b, i) { return rowHtml(b, i, meta, st); }).join('');
      host.querySelectorAll('[data-row]').forEach(function(li) {
        li.addEventListener('click', function(ev) {
          if (ev.target.closest('button')) {
            return;
          }
          st.sel = Number(li.getAttribute('data-row'));
          paintRows();
        });
      });
      function bind(attr, fn) {
        host.querySelectorAll('[' + attr + ']').forEach(function(btn) {
          btn.addEventListener('click', function() {
            if (st.done) {
              return;
            }
            var i = Number(btn.getAttribute(attr));
            st.sel = i;
            fn(i);
            st.stop = -1;
            sfx('tap');
            paintRows();
            paintCount();
          });
        });
      }
      bind('data-dir', function(i) { st.rows = B().editRows(st.rows, {op: 'dir', row: i, dir: DIR_NEXT[st.rows[i].dir]}); });
      bind('data-nup', function(i) { st.rows = B().editRows(st.rows, {op: 'n', row: i, n: st.rows[i].n + 1}); });
      bind('data-ndown', function(i) { st.rows = B().editRows(st.rows, {op: 'n', row: i, n: st.rows[i].n - 1}); });
      bind('data-cmp', function(i) { st.rows = B().editRows(st.rows, {op: 'cmp', row: i, cmp: CMP_NEXT[st.rows[i].cmp]}); });
      bind('data-up', function(i) { st.rows = B().editRows(st.rows, {op: 'up', row: i}); st.sel = i - 1; });
      bind('data-down', function(i) { st.rows = B().editRows(st.rows, {op: 'down', row: i}); st.sel = Math.min(st.rows.length - 1, i + 1); });
      bind('data-del', function(i) { st.rows = B().editRows(st.rows, {op: 'delete', row: i}); st.sel = Math.min(i, st.rows.length - 1); });
    }

    function paintCount() {
      var el = document.getElementById('lnBlocks');
      if (el) {
        el.textContent = String(st.rows.length);
      }
    }

    function paintTests(res) {
      var host = document.getElementById('lnTests');
      var tests = res ? res.tests : B().runArcade(prog.rows, meta).tests.map(function(t) { return {label: t.label, ok: null}; });
      var stopped = false;
      host.innerHTML = tests.map(function(t) {
        var state = 'is-wait';
        if (res && !stopped) {
          state = t.ok ? 'is-ok' : 'is-stop';
          if (!t.ok) {
            stopped = true;
          }
        }
        return '<li class="ln-test ' + state + '"><i></i><span>' + esc(t.label) + '</span></li>';
      }).join('');
    }

    function paintMap(trace) {
      document.getElementById('lnMap').innerHTML = mapSvg(meta.tiles, trace);
    }

    function insert(block) {
      if (st.done) {
        return;
      }
      var at = st.sel >= 0 ? st.sel + 1 : st.rows.length;
      st.rows = B().editRows(st.rows, {op: 'insert', row: at, block: block});
      st.sel = Math.min(at, st.rows.length - 1);
      st.stop = -1;
      sfx('tap');
      paintRows();
      paintCount();
    }

    document.getElementById('lnAddWalk').addEventListener('click', function() {
      insert({op: 'walk', dir: 'right', n: 1});
    });
    document.getElementById('lnAddRule').addEventListener('click', function() {
      if (st.rows.some(function(b) { return b.op === 'touch' && b.what === 'rival'; })) {
        oops(ctx, 'That touch rule is already in the program.', false);
        return;
      }
      insert({op: 'touch', what: 'rival', act: 'back'});
    });

    function runIt() {
      if (st.done) {
        return;
      }
      clearOops();
      var res = B().runArcade(st.rows, meta);
      st.res = res;
      st.runs++;
      run.runs++;
      document.getElementById('lnRuns').textContent = String(st.runs);
      paintTests(res);
      st.hint = -1;
      if (!res.ok) {
        st.stop = res.fail.row;
        paintRows();
        paintMap(res.fail.trace || (res.tests[0] && res.tests[0].trace));
        document.getElementById('lnReadout').textContent = 'Stopped at: ' + res.fail.label;
        oops(ctx, res.fail.why, o.counts);
        return;
      }
      st.done = true;
      st.stop = -1;
      paintRows();
      paintMap(res.tests[0].trace);
      ctx.recordAttempt(true);
      document.getElementById('lnReadout').textContent = 'Every test passes · ' + res.tests.length + ' of ' + res.tests.length;
      pose('cheer');
      sfx('star');
      if (o.onPass) {
        o.onPass(st);
      }
    }

    document.getElementById('lnRun').addEventListener('click', runIt);
    document.getElementById('lnHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      var h = B().arcadeHint(st.rows, meta);
      if (!h) {
        quip('Everything looks right. Press Run.');
        return;
      }
      if (o.counts !== false) {
        run.hints++;
        ctx.useHint();
      }
      st.hint = h.row;
      paintRows();
      pose('point');
      quip('Look at block ' + h.row + ': ' + h.text);
    });
    onKeys(ctx, {Enter: function() { runIt(); }});
    paintRows();
    paintCount();
    paintTests(null);
    paintMap(null);
    quip('The Gremlin hid ' + (prog.bugs.length === 1 ? 'a bug' : prog.bugs.length + ' bugs') + ' in ' + nm.title + '. Run it and watch where it stops.');
    return st;
  }

  function arcadeLayout(ctx, opts, prog) {
    var r = run;
    var c = r.cart;
    var left = '<div class="pr-card ln-testcard">' +
      '<p class="pr-kicker">' + esc(opts.kicker) + '</p>' +
      '<div class="ln-gremhead">' + ART().gremlin(46) + '<h2 class="pr-h">' + esc(c.title || 'My game') + '</h2></div>' +
      '<p class="pr-task" data-critical>' + esc(opts.task) + '</p>' +
      '<ol class="ln-tests" id="lnTests"></ol>' +
      meters([{label: 'Runs', id: 'lnRuns', value: '0'}, {label: 'Blocks', id: 'lnBlocks', value: String(prog.rows.length)}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="lnHint" data-critical>Where does it stop? · hint</button>' +
      '<p class="pr-oops" id="lnOops" role="status"></p>' +
      botBlock('') + '</div>';
    var centre = '<div class="pr-card ln-progcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Studio Blocks</span><b>' + esc(c.title || 'My game') + ' · game</b>' +
        '<span class="rt-readout" id="lnReadout">Run the tests: they stop at the first wrong thing.</span></div>' +
      '<div class="ln-progwrap"><ol class="ln-program" id="lnProgram"></ol></div>' +
      '<div class="ln-spares"><span class="pr-kicker">Spare blocks</span>' +
        '<button type="button" class="ln-spare is-move" id="lnAddWalk" data-critical>+ hero walks</button>' +
        '<button type="button" class="ln-spare is-rule" id="lnAddRule" data-critical>+ if touching the ' + esc(prog.meta.names.rival) + '</button>' +
      '</div></div>';
    var right = '<div class="pr-card ln-mapcard">' +
      '<p class="pr-kicker">' + (prog.meta.ownLevel ? 'Your Week 5 Level 1' : 'Starter level (Week 5 missed)') + '</p>' +
      '<div class="ln-mapwrap" id="lnMap"></div>' +
      '<p class="pr-small">Orange: where it went. Purple: where it stopped.</p>' + cartSummary() +
      '<button type="button" class="pr-go" id="lnRun" data-critical>' + ART().icon('run', 'rt-ico') + 'Run the tests</button>' +
      '</div>';
    return {left: left, centre: centre, right: right};
  }

  // ---------------------------------------------------------------------
  // The Signal Console desk (Studio Crew): the child's own code, live.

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

  function scrollToLine(ta, line) {
    if (line >= 0) {
      ta.scrollTop = Math.max(0, line * 24 - ta.clientHeight / 2);
    }
  }

  /** Facts for the cart player with this code swapped in. */
  function factsWith(src) {
    var c = JSON.parse(JSON.stringify(run.cart));
    c.grade = run.grade;
    c.code = {kind: 'js', src: src};
    return CP().facts(c);
  }

  /** A live 240×136 console running src inside ThinkaSandbox with the scripted joypad. */
  function liveConsole(ctx, canvas, onFrame) {
    var timer = 0;
    var api = {frame: 0, ok: false, why: ''};
    var cons = null;
    var f = null;
    function stop() {
      root.clearInterval(timer);
      timer = 0;
    }
    api.stop = stop;
    api.restart = function(src) {
      stop();
      f = factsWith(src);
      cons = CP().consoleMachine(f, {seed: 7});
      api.frame = 0;
      api.ok = cons.ok;
      api.why = cons.why;
      if (!cons.ok) {
        return {ok: false, why: cons.why, line: cons.line};
      }
      function step() {
        if (!document.body.contains(canvas)) {
          stop();
          return;
        }
        var res = cons.tick(TB().padAt(api.frame));
        if (!res.ok) {
          stop();
          api.ok = false;
          api.why = res.why;
          if (onFrame) {
            onFrame(api.frame, res);
          }
          return;
        }
        CP().paintConsole(canvas, f, res.draws);
        api.frame++;
        if (onFrame) {
          onFrame(api.frame, res);
        }
        if (api.frame >= 300) {
          api.restart(src);
        }
      }
      step();
      timer = root.setInterval(step, ctx && ctx.fast ? 120 : 33);
      return {ok: true};
    };
    /** Step mode: the lines one TIC() runs at a frame, in order (from inside the sandbox). */
    api.trace = function(src, atFrame) {
      var ff = factsWith(src);
      var c2 = CP().consoleMachine(ff, {seed: 7});
      if (!c2.ok) {
        return {ok: false, why: c2.why, line: c2.line, lines: []};
      }
      for (var i = 0; i < Math.max(0, atFrame || 0); i++) {
        var r2 = c2.tick(TB().padAt(i));
        if (!r2.ok) {
          return {ok: false, why: r2.why, line: r2.line, lines: [r2.line]};
        }
      }
      return c2.machine.trace('TIC', []);
    };
    ctx.onCleanup(stop);
    return api;
  }

  /**
   * The Gremlin / Fix it on the Studio Crew cart. prog: seedStudio().
   * opts: {counts, onPass(st)}.
   */
  function studioDesk(ctx, prog, opts) {
    var o = opts || {};
    var st = {runs: 0, done: false, stopLine: -1, hintLine: -1, runLine: -1, frame: 0, busy: false, started: Date.now()};
    var ta = document.getElementById('lnSrc');
    var gutter = document.getElementById('lnSrcGutter');
    var paintGutter = bindGutter(ta, gutter, function() {
      var m = {};
      if (st.hintLine >= 0) {
        m[st.hintLine] = 'is-hint';
      }
      if (st.runLine >= 0) {
        m[st.runLine] = 'is-run';
      }
      if (st.stopLine >= 0) {
        m[st.stopLine] = 'is-stop';
      }
      return m;
    });
    var con = liveConsole(ctx, document.getElementById('lnCanvas'), function(frame, res) {
      document.getElementById('lnFrame').textContent = 'TIC #' + frame;
      document.getElementById('lnState').textContent = res.ok ? 'score ' + res.score : 'crashed';
      if (!res.ok) {
        document.getElementById('lnReadout').textContent = res.why;
      }
    });

    function refresh() {
      var res = con.restart(ta.value);
      document.getElementById('lnReadout').textContent = res.ok ? 'Running live in the safe console' : res.why;
      paintGutter();
    }
    var pending = 0;
    ta.addEventListener('input', function() {
      st.hintLine = -1;
      st.stopLine = -1;
      root.clearTimeout(pending);
      pending = root.setTimeout(refresh, wait(ctx, 380));
      paintGutter();
    });
    ctx.onCleanup(function() {
      root.clearTimeout(pending);
    });

    function unfixed() {
      var lines = ta.value.split('\n');
      return prog.bugs.filter(function(b) { return lines[b.line] !== b.before; });
    }

    function runIt() {
      if (st.done || st.busy) {
        return;
      }
      clearOops();
      var res = B().checkStudio(ta.value, prog.ref, run.cart, prog.seed);
      st.runs++;
      run.runs++;
      document.getElementById('lnRuns').textContent = String(st.runs);
      if (!res.ok) {
        st.frame = res.frame || 0;
        st.stopLine = res.line >= 0 ? res.line : -1;
        scrollToLine(ta, st.stopLine);
        paintGutter();
        document.getElementById('lnReadout').textContent = res.crash ? 'Crash at frame ' + (st.frame + 1) : 'Wrong at frame ' + (st.frame + 1);
        oops(ctx, res.why + (res.crash ? '' : ' Step through that frame.'), o.counts);
        return;
      }
      st.done = true;
      st.stopLine = -1;
      ta.readOnly = true;
      paintGutter();
      ctx.recordAttempt(true);
      document.getElementById('lnReadout').textContent = B().CHECK_FRAMES + ' frames match your working game.';
      pose('cheer');
      sfx('star');
      if (o.onPass) {
        o.onPass(st);
      }
    }

    function stepIt() {
      if (st.busy) {
        return;
      }
      var tr = con.trace(ta.value, st.frame);
      var lines = (tr.lines || []).filter(function(l) { return l >= 0; });
      if (!lines.length) {
        st.stopLine = tr.line >= 0 ? tr.line : -1;
        paintGutter();
        quip(tr.why || 'Nothing ran.');
        return;
      }
      st.busy = true;
      var i = 0;
      var stepMs = ctx && ctx.fast ? 4 : 70;
      function next() {
        if (!document.body.contains(ta)) {
          return;
        }
        if (i >= lines.length) {
          st.busy = false;
          st.runLine = -1;
          if (!tr.ok) {
            st.stopLine = tr.line;
            scrollToLine(ta, tr.line);
            quip('Step mode: TIC() stops at line ' + (tr.line + 1) + '. ' + tr.why);
          } else {
            quip('Step mode ran frame ' + (st.frame + 1) + ': ' + lines.length + ' lines. Which one does the wrong thing?');
          }
          paintGutter();
          return;
        }
        st.runLine = lines[i];
        paintGutter();
        i++;
        root.setTimeout(next, stepMs);
      }
      document.getElementById('lnReadout').textContent = 'Step mode · frame ' + (st.frame + 1);
      next();
    }

    document.getElementById('lnRun').addEventListener('click', runIt);
    document.getElementById('lnStep').addEventListener('click', stepIt);
    document.getElementById('lnHint').addEventListener('click', function() {
      if (st.done) {
        return;
      }
      var left = unfixed();
      if (!left.length) {
        quip('The bugs look fixed. Run the checks.');
        return;
      }
      if (o.counts !== false) {
        run.hints++;
        ctx.useHint();
      }
      st.hintLine = left[0].line;
      scrollToLine(ta, st.hintLine);
      paintGutter();
      pose('point');
      quip('Line ' + (left[0].line + 1) + ': look for ' + left[0].label + '.');
    });
    refresh();
    return st;
  }

  function studioLayout(ctx, opts, prog) {
    var c = run.cart;
    var left = '<div class="pr-card ln-testcard">' +
      '<p class="pr-kicker">' + esc(opts.kicker) + '</p>' +
      '<div class="ln-gremhead">' + ART().gremlin(42) + '<h2 class="pr-h">' + esc(c.title || 'My game') + '</h2></div>' +
      '<p class="pr-task" data-critical>' + esc(opts.task) + '</p>' +
      '<ul class="ln-bugtags">' + prog.bugs.map(function(b, i) {
        return '<li><span>' + ART().icon('bug', 'ln-ico') + '</span>Bug ' + (i + 1) + (opts.reveal ? ': ' + esc(b.label) : '') + '</li>';
      }).join('') + '</ul>' +
      meters([{label: 'Runs', id: 'lnRuns', value: '0'}, {label: 'Frames', id: 'lnFr', value: String(B().CHECK_FRAMES)}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="lnHint" data-critical>Show the buggy line · hint</button>' +
      '<p class="pr-oops" id="lnOops" role="status"></p>' +
      botBlock(prog.own ? 'This is your own Week 7 code. The Gremlin changed ' + (prog.bugs.length === 1 ? 'one thing.' : prog.bugs.length + ' things.') :
        'This is your Week 7 game, written from your choices.') + '</div>';
    var centre = '<div class="pr-card td-console td-ccard ln-codecard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">Signal Console</span><b>' + esc((c.title || 'my game').toLowerCase().replace(/[^a-z0-9]+/g, '-')) + '.js</b>' +
        '<span class="rt-readout" id="lnReadout">Run checks compares ' + B().CHECK_FRAMES + ' frames with your working game.</span></div>' +
      editorHtml('lnSrc', prog.src, 'your game code') +
      '<div class="td-apibar">' + ['cls(c)', 'spr(id, x, y)', 'btn(i)', 'hit(a, b)', 'rnd(n)'].map(function(a) { return '<code>' + esc(a) + '</code>'; }).join('') +
        '<code class="is-const">btn(3) = right</code></div></div>';
    var right = '<div class="pr-card td-simcard ln-simcard">' +
      '<p class="pr-kicker">Live · safe console · 240×136</p>' +
      '<div class="td-screen"><canvas id="lnCanvas" width="240" height="136" tabindex="0" aria-label="Signal Console screen"></canvas>' +
        '<div class="td-screenbar"><b id="lnFrame">TIC #0</b><span id="lnState"></span></div></div>' +
      '<p class="pr-small">Step mode runs one TIC() line by line: orange is running, purple is where it stopped.</p>' + cartSummary() +
      '<div class="rt-saverow ln-saverow"><button type="button" class="pr-back" id="lnStep" data-critical>' + ART().icon('step', 'rt-ico') + 'Step</button>' +
      '<button type="button" class="pr-go" id="lnRun" data-critical>' + ART().icon('run', 'rt-ico') + 'Run checks</button></div></div>';
    return {left: left, centre: centre, right: right};
  }

  // ---------------------------------------------------------------------
  // Explore · the Gremlin (one bug in their own cart; slips are free).

  function setupGremlin(ctx) {
    var r = ensureRun(ctx);
    if (!r.gremlin) {
      r.gremlin = studio(r.grade) ? B().seedStudio(r.cart, r.grade, r.seed, 'explore') : B().seedArcade(r.cart, r.grade, r.seed, 'explore');
    }
    var prog = r.gremlin;
    var opts = {kicker: 'Explore · the Gremlin', task: studio(r.grade) ? 'One bug in your own code. Run, step, fix one line.' :
      'A copy of your game with one bug. Run, find the purple stop, fix it.'};
    var lay = studio(r.grade) ? studioLayout(ctx, opts, prog) : arcadeLayout(ctx, opts, prog);
    shell(ctx, {title: 'The Gremlin', pips: [], stats: stats()}, lay.left, lay.centre, lay.right,
        studio(r.grade) ? 'Run checks · Step shows the lines one frame runs · fix the line · purple means look again' :
          'Run the tests · the purple stop shows the wrong block · tap arrows, − and + to fix · Enter runs');
    mountBot('wave');
    var pass = function() {
      stamp(ctx.root.querySelector(studio(r.grade) ? '.ln-codecard' : '.ln-progcard'), 'Gremlin caught · test after every fix');
      quip('Bugs are normal. Test, fix one thing, test again.');
      root.setTimeout(function() { ctx.finish(); }, wait(ctx, 900));
    };
    if (studio(r.grade)) {
      studioDesk(ctx, prog, {counts: false, onPass: pass});
    } else {
      arcadeDesk(ctx, prog, {counts: false, onPass: pass});
    }
  }

  // ---------------------------------------------------------------------
  // Tower Run: eight lamps, timed with splits.

  function lampBoard(rows, opts) {
    var o = opts || {};
    var level = root.ThinkaSolver.fromRows(rows, {moves: 'abs', requireAll: true, id: 'lamp'});
    var svg = RART().board(level, {preview: o.preview});
    var extra = '';
    if (o.points && o.points.length) {
      extra += '<polyline points="' + o.points.map(function(p) { return (p.x * CELL + 20) + ',' + (p.y * CELL + 20); }).join(' ') +
        '" fill="none" stroke="#FF5A1F" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    if (o.stop) {
      extra += '<rect x="' + (o.stop.x * CELL + 3) + '" y="' + (o.stop.y * CELL + 3) + '" width="34" height="34" rx="7" fill="#8B6CF6" fill-opacity=".45" stroke="#6E4FE0" stroke-width="3" stroke-dasharray="5 3"/>';
    }
    return svg.replace(/<\/svg>\s*$/, extra + '</svg>');
  }

  function arrowsHtml(moves, cls) {
    return '<span class="ln-arrows' + (cls ? ' ' + cls : '') + '">' + moves.map(function(m) { return '<i>' + B().ARROW[m] + '</i>'; }).join('') + '</span>';
  }

  /** Render one lamp's challenge. Calls answer(value) when the child commits. */
  function lampHtml(lamp) {
    var k = lamp.kind;
    if (k === 'choice') {
      return (lamp.code ? '<pre class="ln-code">' + esc(lamp.code) + '</pre>' : '') +
        '<div class="td-choices is-long ln-choices">' + lamp.opts.map(function(opt, i) {
          return '<button type="button" class="td-choice ln-choice' + (/[({;=]/.test(opt) ? ' is-mono' : '') + '" data-ans="' + i + '" data-critical>' + esc(opt) + '</button>';
        }).join('') + '</div>';
    }
    if (k === 'query') {
      return '<table class="ln-records"><tr><th>name</th><th>type</th><th>height_cm</th></tr>' + lamp.records.map(function(rec) {
        return '<tr><td>' + esc(rec.name) + '</td><td>' + esc(rec.type) + '</td><td class="is-num">' + rec.height + '</td></tr>';
      }).join('') + '</table><div class="ln-numrow">' + [0, 1, 2, 3, 4, 5, 6].map(function(nn) {
        return '<button type="button" class="td-choice ln-num" data-ans="' + nn + '" data-critical>' + nn + '</button>';
      }).join('') + '</div>';
    }
    if (k === 'pixels') {
      var cells = '';
      var tgt = '';
      for (var i = 0; i < lamp.size * lamp.size; i++) {
        cells += '<button type="button" class="ln-px" data-px="' + i + '" aria-label="square ' + (i + 1) + '"></button>';
        tgt += '<i class="' + (lamp.target[i] ? 'is-on' : '') + '"></i>';
      }
      return '<div class="ln-pixels"><div class="ln-pxtarget" style="--n:' + lamp.size + '"><small>Blueprint</small><div>' + tgt + '</div></div>' +
        '<div class="ln-pxgrid" style="--n:' + lamp.size + '" id="lnPx" data-critical>' + cells + '</div></div>' +
        '<button type="button" class="pr-go ln-check" id="lnCheck" data-critical>Check</button>';
    }
    if (k === 'type' || k === 'edit' || k === 'ledger') {
      var target = k === 'ledger' ? '' : '<p class="ln-target"><small>Target</small><code>' + esc(lamp.target) + '</code></p>';
      var sheet = k === 'ledger' ? '<table class="ln-sheet"><tr><th></th><th>A</th><th>B</th></tr>' + ['Coins', 'Gems', 'Stars'].map(function(lab, i) {
        return '<tr><th>' + (i + 2) + '</th><td>' + lab + '</td><td class="is-num">' + lamp.values[i] + '</td></tr>';
      }).join('') + '<tr><th>5</th><td>' + (lamp.answers[0].indexOf('AVERAGE') !== -1 ? 'Average' : 'Total') + '</td><td class="is-sel">?</td></tr></table>' : '';
      return target + sheet + '<input type="text" class="ln-input' + (k !== 'type' || run.grade >= 7 ? ' is-mono' : '') + '" id="lnType" autocomplete="off" spellcheck="false" value="' +
        esc(k === 'edit' ? lamp.from : '') + '" placeholder="' + (k === 'ledger' ? '=' : 'Type here') + '" data-critical>' +
        '<button type="button" class="pr-go ln-check" id="lnCheck" data-critical>Check · Enter</button>';
    }
    if (k === 'trail') {
      return '<div class="ln-lampboard" id="lnBoard">' + lampBoard(lamp.rows) + '</div>' +
        '<div class="ln-trailbar"><span class="ln-prog" id="lnMoves"></span><b id="lnCap">0 / ' + lamp.cap + '</b></div>' +
        '<div class="ln-arrowpad">' + ['up', 'left', 'down', 'right'].map(function(d) {
          return '<button type="button" class="ln-arrowbtn" data-move="' + d + '" aria-label="' + d + '" data-critical>' + B().ARROW[d] + '</button>';
        }).join('') + '<button type="button" class="pr-back" id="lnUndo" data-critical>Undo</button>' +
        '<button type="button" class="pr-go ln-check" id="lnCheck" data-critical>Run</button></div>';
    }
    if (k === 'parsons') {
      return '<div class="ln-parsons"><ol class="ln-placed" id="lnPlaced"></ol><div class="ln-pool" id="lnPool">' + lamp.order.map(function(li) {
        return '<button type="button" class="ln-line" data-line="' + li + '" data-critical>' + esc(lamp.lines[li]) + '</button>';
      }).join('') + '</div></div><button type="button" class="pr-back" id="lnReset" data-critical>Start again</button>';
    }
    if (k === 'plans') {
      return '<div class="ln-lampboard is-short" id="lnBoard">' + lampBoard(lamp.rows) + '</div><div class="ln-plans">' + lamp.plans.map(function(p, i) {
        return '<button type="button" class="ln-plan" data-ans="' + esc(p.id) + '" data-critical><small>Plan ' + 'ABC'.charAt(i) + ' · ' + p.moves.length + ' steps</small>' +
          arrowsHtml(p.moves, lamp.compact ? 'is-compact' : '') + '</button>';
      }).join('') + '</div>';
    }
    if (k === 'fold') {
      return '<div class="ln-strip">' + arrowsHtml(lamp.strip) + '</div><div class="ln-numrow">' + lamp.opts.map(function(nn) {
        return '<button type="button" class="td-choice ln-num" data-ans="' + nn + '" data-critical>repeat ' + nn + '</button>';
      }).join('') + '</div>';
    }
    if (k === 'bugline') {
      return '<ol class="ln-buglines">' + lamp.lines.map(function(l, i) {
        return '<li><button type="button" class="ln-bugline" data-ans="' + i + '" data-critical><span>' + (i + 1) + '</span><code>' + esc(l) + '</code></button></li>';
      }).join('') + '</ol>';
    }
    if (k === 'bugsteps') {
      var moves = B().expand(lamp.steps);
      var res = B().walkAbs(lamp.rows, moves);
      return '<div class="ln-lampboard is-short" id="lnBoard">' + lampBoard(lamp.rows, {points: res.points, stop: res.bump}) + '</div>' +
        '<div class="ln-steps">' + lamp.steps.map(function(s, i) {
          return '<button type="button" class="ln-step rt-block is-move" data-ans="' + i + '" data-critical>' + B().ARROW[s.dir] + ' × ' + s.n + '</button>';
        }).join('') + '</div>';
    }
    return '<p class="pr-small">Unknown lamp.</p>';
  }

  function setupTower(ctx, overtime) {
    var r = overtime ? ensureRun(ctx, true) : ensureRun(ctx);
    var flow = flowNames(r.grade);
    var t = r.tower;
    // Gr 8–9: lamp 8 is Safe Launch, its own scene (overtime runs lamps 1–7 again).
    var max = r.grade >= 8 ? 7 : 8;
    if (!t.started) {
      t.started = Date.now();
    }
    live('Tower', 1, flow.length);
    var timer = 0;

    function lampSec() {
      return Math.round((Date.now() - (t.lampStart || Date.now())) / 1000);
    }

    function totalSec() {
      return Math.round((Date.now() - t.started) / 1000);
    }

    function render() {
      if (t.unbind) {
        t.unbind();
        t.unbind = null;
      }
      var lamp = r.lamps[t.index];
      t.lampStart = Date.now();
      t.firstTry = true;
      var left = '<div class="pr-card ln-lampcard">' +
        '<p class="pr-kicker">Lamp ' + (t.index + 1) + ' of 8 · W' + lamp.week + ' · ' + esc(lamp.world) + '</p>' +
        '<h2 class="pr-h ln-lamph" style="--lamp:' + lamp.colour + '">' + ART().icon('lamp', 'ln-ico') + esc(lamp.world) + '</h2>' +
        '<p class="pr-task" data-critical>' + esc(lamp.task) + '</p>' +
        meters([{label: 'This lamp', id: 'lnLampSec', value: '0 s'}, {label: 'Total', id: 'lnTime', value: totalSec() + ' s'}]) +
        '<ol class="ln-splits" id="lnSplits">' + t.splits.map(function(s, i) {
          return '<li style="--lamp:' + r.lamps[i].colour + '"><i></i>W' + (i + 1) + '<b>' + s + ' s</b></li>';
        }).join('') + '</ol>' +
        '<button type="button" class="pr-hintbtn kl-hintbtn" id="lnHint" data-critical>Lamp hint</button>' +
        '<p class="pr-oops" id="lnOops" role="status"></p>' +
        botBlock(t.index === 0 ? 'Eight lamps, one per week. Your own grade. Go!' : 'Lamp ' + t.index + ' lit. Keep the signal going.') + '</div>';
      var centre = '<div class="pr-card ln-challenge" data-kind="' + lamp.kind + '" style="--lamp:' + lamp.colour + '">' +
        '<div class="rt-boardhead"><span class="rt-tag ln-weektag">Week ' + lamp.week + '</span><b>' + esc(lampTitle(lamp)) + '</b>' +
          '<span class="rt-readout" id="lnReadout">' + (t.index ? 'Time so far: ' + t.splits.reduce(function(a, b) { return a + b; }, 0) + ' s' : 'The clock is running.') + '</span></div>' +
        '<div class="ln-lampbody" id="lnLamp">' + lampHtml(lamp) + '</div></div>';
      var right = towerRail(t.index);
      shell(ctx, {title: overtime ? 'Tower Run · again' : 'Tower Run', pips: overtime ? [] : pipsAt(0, flow.length), pipNames: flow,
        stats: stats([{label: 'Time', id: 'lnClock', value: totalSec() + ' s'}])}, left, centre, right,
          'One lamp per week · tap or type the answer · a wrong try is purple and costs a little time · hints narrow it down');
      mountBot(t.index === 0 ? 'wave' : 'think');
      bindLamp(lamp);
    }

    function lampTitle(lamp) {
      return {choice: 'Pick one', query: 'Count the records', pixels: 'Pixel blueprint', type: 'Type it', edit: 'Edit the line', ledger: 'Market Ledger',
        trail: 'Program the route', parsons: 'Put the lines in order', plans: 'Shortest plan', fold: 'Fold the loop', bugline: 'Find the bug',
        bugsteps: 'Find the buggy step'}[lamp.kind] || 'Challenge';
    }

    function commit(lamp, answer) {
      var res = B().lampCheck(lamp, answer);
      if (!res.ok) {
        t.firstTry = false;
        t.wrong++;
        oops(ctx, res.why);
        if (lamp.kind === 'trail' && res.res) {
          document.getElementById('lnBoard').innerHTML = lampBoard(lamp.rows, {points: res.res.points, stop: res.res.bump});
        }
        return false;
      }
      var sec = lampSec();
      t.splits.push(sec);
      var sc = B().lampScore(lamp, t.firstTry, sec);
      t.scores.push(sc);
      r.score += sc;
      paintScore(ctx);
      ctx.recordAttempt(true, {partsCorrectFirstTry: t.firstTry ? 1 : 0});
      t.lit = Math.max(t.lit, t.index + 1);
      paintTower(-1);
      pose('cheer');
      sfx('star');
      quip('Lamp ' + (t.index + 1) + ' lit · ' + sec + ' s');
      stamp(ctx.root.querySelector('.ln-challenge'), 'Lamp ' + (t.index + 1) + ' · ' + sec + ' s');
      t.index++;
      root.setTimeout(function() {
        if (!document.body.contains(ctx.root) || run !== r) {
          return;
        }
        if (t.index >= max) {
          finishTower(ctx, overtime);
          return;
        }
        render();
      }, wait(ctx, 650));
      return true;
    }

    function bindLamp(lamp) {
      var host = document.getElementById('lnLamp');
      var k = lamp.kind;
      document.getElementById('lnHint').addEventListener('click', function() {
        r.hints++;
        t.hints++;
        ctx.useHint();
        pose('point');
        quip(lamp.hint);
        if (k === 'trail') {
          // The first two steps of a route that works.
          document.getElementById('lnBoard').innerHTML = lampBoard(lamp.rows, {points: B().walkAbs(lamp.rows, lamp.route.slice(0, 2)).points});
        }
      });
      if (k === 'choice' || k === 'query' || k === 'fold' || k === 'bugline' || k === 'bugsteps' || k === 'plans') {
        host.querySelectorAll('[data-ans]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var v = btn.getAttribute('data-ans');
            var ans = k === 'choice' ? lamp.opts[Number(v)] : (k === 'plans' ? v : Number(v));
            if (k === 'query') {
              ans = String(v);
            }
            if (!commit(lamp, ans)) {
              btn.classList.add('is-no');
            }
          });
        });
        return;
      }
      if (k === 'pixels') {
        var cells = [];
        host.querySelectorAll('[data-px]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var i = Number(btn.getAttribute('data-px'));
            cells[i] = cells[i] ? 0 : 1;
            btn.classList.toggle('is-on', !!cells[i]);
            sfx('tap');
          });
        });
        document.getElementById('lnCheck').addEventListener('click', function() {
          commit(lamp, cells);
        });
        return;
      }
      if (k === 'type' || k === 'edit' || k === 'ledger') {
        var input = document.getElementById('lnType');
        var go = function() { commit(lamp, input.value); };
        document.getElementById('lnCheck').addEventListener('click', go);
        onEnter(input, go);
        root.setTimeout(function() {
          if (document.body.contains(input)) {
            input.focus();
            if (k === 'edit') {
              input.setSelectionRange(input.value.length, input.value.length);
            }
          }
        }, 30);
        return;
      }
      if (k === 'trail') {
        var moves = [];
        var paint = function() {
          document.getElementById('lnMoves').innerHTML = arrowsHtml(moves);
          document.getElementById('lnCap').textContent = moves.length + ' / ' + lamp.cap;
          host.querySelectorAll('[data-move]').forEach(function(b) { b.disabled = moves.length >= lamp.cap; });
        };
        host.querySelectorAll('[data-move]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            if (moves.length < lamp.cap) {
              moves.push(btn.getAttribute('data-move'));
              sfx('tap');
              paint();
            }
          });
        });
        document.getElementById('lnUndo').addEventListener('click', function() {
          moves.pop();
          paint();
        });
        document.getElementById('lnCheck').addEventListener('click', function() {
          var res = B().walkAbs(lamp.rows, moves);
          document.getElementById('lnBoard').innerHTML = lampBoard(lamp.rows, {points: res.points, stop: res.bump});
          commit(lamp, moves.slice());
        });
        t.unbind = onKeys(ctx, {
          ArrowUp: function() { host.querySelector('[data-move="up"]').click(); },
          ArrowDown: function() { host.querySelector('[data-move="down"]').click(); },
          ArrowLeft: function() { host.querySelector('[data-move="left"]').click(); },
          ArrowRight: function() { host.querySelector('[data-move="right"]').click(); },
          Enter: function() { document.getElementById('lnCheck').click(); }
        });
        paint();
        return;
      }
      if (k === 'parsons') {
        var placed = [];
        var paintP = function() {
          document.getElementById('lnPlaced').innerHTML = placed.map(function(li) {
            return '<li><code>' + esc(lamp.lines[li]) + '</code></li>';
          }).join('');
          host.querySelectorAll('[data-line]').forEach(function(b) {
            b.hidden = placed.indexOf(Number(b.getAttribute('data-line'))) !== -1;
          });
        };
        host.querySelectorAll('[data-line]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            placed.push(Number(btn.getAttribute('data-line')));
            sfx('tap');
            paintP();
            if (placed.length === lamp.lines.length && !commit(lamp, placed.slice())) {
              placed = [];
              paintP();
            }
          });
        });
        document.getElementById('lnReset').addEventListener('click', function() {
          placed = [];
          paintP();
        });
        paintP();
      }
    }

    function tickClock() {
      var a = document.getElementById('lnClock');
      var b = document.getElementById('lnTime');
      var c = document.getElementById('lnLampSec');
      if (a) {
        a.textContent = totalSec() + ' s';
      }
      if (b) {
        b.textContent = totalSec() + ' s';
      }
      if (c) {
        c.textContent = lampSec() + ' s';
      }
    }
    timer = root.setInterval(tickClock, 500);
    ctx.onCleanup(function() {
      root.clearInterval(timer);
    });
    render();
  }

  /** Save the run: splits, personal best, lamps. Gr 8–9 go on to lamp 8 (Safe Launch). */
  function saveTower(r) {
    var t = r.tower;
    t.sec = Math.round((Date.now() - t.started) / 1000);
    var best = readJson('thinkaBest_tower');
    var rec = {sec: t.sec, splits: t.splits.slice(), score: r.score, grade: r.grade, at: nowSec(), lamps: t.lit};
    var better = !best.sec || t.sec < best.sec;
    writeJson('thinkaBest_tower', better ? Object.assign(rec, {runs: (Number(best.runs) || 0) + 1, prev: best.sec || 0}) :
        Object.assign(best, {runs: (Number(best.runs) || 0) + 1, last: rec}));
    var lamps = [];
    for (var i = 0; i < 8; i++) {
      lamps.push(i < t.lit);
    }
    var tower = readJson('thinkaTower_t1');
    var prev = tower.lamps || [];
    writeJson('thinkaTower_t1', {lamps: lamps.map(function(on, i) { return on || !!prev[i]; }), at: nowSec(), grade: r.grade, sec: t.sec,
      track: 'g4-9'});
    return better;
  }

  function finishTower(ctx, overtime) {
    var r = run;
    if (r.grade >= 8 && !overtime) {
      ctx.advance();
      return;
    }
    var better = saveTower(r);
    quip(better ? 'New personal best: ' + r.tower.sec + ' s.' : 'Tower lit in ' + r.tower.sec + ' s.');
    if (overtime) {
      if (root.ThinkaBonus && ThinkaBonus.recordRound) {
        ThinkaBonus.recordRound('t1w8', true);
      }
      root.setTimeout(function() { offerMore(r); }, wait(ctx, 700));
      return;
    }
    ctx.advance();
  }

  // ---------------------------------------------------------------------
  // CAT Desk · Safe Launch (Gr 8–9, lamp 8), inside Signal OS.

  function setupSafe(ctx) {
    var r = ensureRun(ctx);
    var flow = flowNames(r.grade);
    live('Safe Launch', 2, flow.length);
    var title = r.cart.title || 'My game';
    if (!r.safe) {
      r.safe = {stage: 'inbox', mails: B().inbox(r.grade, r.seed, title), at: 0, verdicts: {}, clueFor: '', wrong: 0, hints: 0,
        check: B().checklist(r.cart, r.grade, r.seed, firstName()), keep: {}, credits: {}, footprint: '', pass: false, started: Date.now()};
    }
    var s = r.safe;
    var stages = [['inbox', 'Inbox triage'], ['check', 'Launch checklist'], ['pass', 'Passphrase']];
    var left = '<div class="pr-card ln-safecard">' +
      '<p class="pr-kicker">CAT Desk · Staying safe online</p><h2 class="pr-h">Safe Launch</h2>' +
      '<ol class="kl-moves ln-safesteps" id="lnSafeSteps"></ol>' +
      meters([{label: 'Mails', id: 'lnMails', value: '0 / ' + s.mails.length}, {label: 'Checks', id: 'lnChecks', value: '—'}]) +
      '<button type="button" class="pr-hintbtn kl-hintbtn" id="lnHint" data-critical>What gives it away? · hint</button>' +
      '<p class="pr-oops" id="lnOops" role="status"></p>' +
      botBlock('Before ' + title + ' goes to the class Arcade: check the inbox, the credits and your passphrase.') + '</div>';
    var right = towerRail(7);
    shell(ctx, {title: 'Safe Launch', cat: true, pips: pipsAt(1, flow.length), pipNames: flow,
      stats: stats([{label: 'Time', id: 'lnClock', value: Math.round((Date.now() - r.tower.started) / 1000) + ' s'}])}, left,
    '<div class="kl-desk rt-desk td-desk ln-desk" id="lnDesk" data-critical></div>', right,
    'Phish (a trick message) or safe? Name the clue · remove personal details · credit the art you used · a long passphrase · purple means look again');
    mountBot('wave');
    var clock = root.setInterval(function() {
      var el = document.getElementById('lnClock');
      if (el) {
        el.textContent = Math.round((Date.now() - r.tower.started) / 1000) + ' s';
      }
    }, 500);
    ctx.onCleanup(function() { root.clearInterval(clock); });
    var desk = ThinkaOS.desktop(document.getElementById('lnDesk'), {wallpaper: ART().depot('night', 7), clock: '12:05'});
    var aw = desk.area ? desk.area.clientWidth : 760;
    var ah = desk.area ? desk.area.clientHeight : 500;
    var win = desk.open({id: 'safe', title: 'Signal Mail · ' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '@class.hub', icon: 'File', x: 6, y: 6,
      w: (aw || 760) - 12, h: (ah || 500) - 12, closable: false});
    win.body.innerHTML = '<div class="ln-oswin" id="lnOs"></div>';

    function paintSteps() {
      var at = stages.map(function(x) { return x[0]; }).indexOf(s.stage);
      document.getElementById('lnSafeSteps').innerHTML = stages.map(function(x, i) {
        return '<li class="kl-move' + (i < at ? ' is-done' : (i === at ? ' is-now' : '')) + '"><span class="kl-num">' + (i + 1) + '</span><span>' + x[1] + '</span>' +
          (i < at ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('');
      document.getElementById('lnMails').textContent = Object.keys(s.verdicts).length + ' / ' + s.mails.length;
    }

    function slip(text) {
      s.wrong++;
      r.cat.wrong++;
      r.tower.wrong++;
      r.tower.firstTry = false;
      oops(ctx, text);
    }

    function paintInbox() {
      var mail = s.mails[s.at];
      var host = document.getElementById('lnOs');
      host.innerHTML = '<div class="ln-mail"><ul class="ln-maillist">' + s.mails.map(function(m, i) {
        var v = s.verdicts[m.id];
        return '<li class="' + (i === s.at ? 'is-on' : '') + (v ? ' is-' + v : '') + '">' + ART().envelope(v === 'phish' ? '#8B6CF6' : (v === 'legit' ? '#1FA463' : '')) +
          '<span><b>' + esc(m.from) + '</b><small>' + esc(m.subject) + '</small></span>' + (v ? '<em>' + (v === 'phish' ? 'Phish' : 'Safe') + '</em>' : '') + '</li>';
      }).join('') + '</ul>' +
      (mail ? '<article class="ln-mailview"><header><p><small>From</small><b>' + esc(mail.from) + '</b> <code id="lnAddr">&lt;' + esc(mail.addr) + '&gt;</code></p>' +
        '<h3>' + esc(mail.subject) + '</h3></header><p class="ln-mailbody">' + esc(mail.body) + '</p>' +
        (s.clueFor === mail.id ? '<div class="ln-clues"><p class="pr-kicker">Phish. What gives it away?</p><div class="ln-cluerow">' + B().CLUES.map(function(cl) {
          return '<button type="button" class="td-choice ln-clue" data-clue="' + cl.id + '" data-critical>' + esc(cl.label) + '</button>';
        }).join('') + '</div></div>' :
          '<div class="ln-verdicts"><button type="button" class="ln-verdict is-phish" data-verdict="phish" data-critical>' + ART().icon('hook', 'rt-ico') + 'Phish: report it</button>' +
          '<button type="button" class="ln-verdict is-legit" data-verdict="legit" data-critical>' + ART().icon('shield', 'rt-ico') + 'Safe: keep it</button></div>') +
        '</article>' : '') + '</div>';
      host.querySelectorAll('[data-verdict]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var v = btn.getAttribute('data-verdict');
          if (v !== mail.kind) {
            btn.classList.add('is-no');
            slip(B().inboxCheck(mail, v, '').why);
            return;
          }
          clearOops();
          if (v === 'phish') {
            s.clueFor = mail.id;
            quip('Right: that one is a phish. Now name the clue.');
            paintInbox();
            return;
          }
          s.verdicts[mail.id] = 'legit';
          nextMail('Safe: ' + mail.from + ' is from your class hub.');
        });
      });
      host.querySelectorAll('[data-clue]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var chk = B().inboxCheck(mail, 'phish', btn.getAttribute('data-clue'));
          if (!chk.ok) {
            btn.classList.add('is-no');
            slip(chk.why);
            return;
          }
          clearOops();
          s.verdicts[mail.id] = 'phish';
          s.clueFor = '';
          nextMail('Reported. Clue: ' + B().CLUES.filter(function(c) { return c.id === btn.getAttribute('data-clue'); })[0].label.toLowerCase() + '.');
        });
      });
      paintSteps();
    }

    function nextMail(text) {
      r.score += 30;
      paintScore(ctx);
      sfx('snap');
      pose('proud');
      quip(text);
      s.at++;
      if (s.at >= s.mails.length) {
        s.stage = 'check';
        stamp(document.getElementById('lnDesk'), 'Inbox triaged');
        root.setTimeout(paintCheck, wait(ctx, 500));
      }
      paintInbox();
    }

    function paintCheck() {
      if (s.stage !== 'check') {
        return;
      }
      var ck = s.check;
      var host = document.getElementById('lnOs');
      host.innerHTML = '<div class="ln-checklist"><section><h3>' + ART().icon('eye', 'rt-ico') + 'Your credits screen says…</h3><p class="pr-small">Keep what is safe to share. Remove anything that tells a stranger who or where you are.</p>' +
        '<ul class="ln-notes">' + ck.notes.map(function(nn) {
          var k = s.keep[nn.id];
          return '<li><span>' + esc(nn.text) + '</span><button type="button" class="ln-toggle' + (k === 'keep' ? ' is-on' : '') + '" data-keep="' + nn.id + '" data-critical>Keep</button>' +
            '<button type="button" class="ln-toggle is-remove' + (k === 'remove' ? ' is-on' : '') + '" data-remove="' + nn.id + '" data-critical>Remove</button></li>';
        }).join('') + '</ul></section>' +
        '<section><h3>' + ART().icon('log', 'rt-ico') + 'Credit what you remixed</h3>' + (ck.credits.length ? '<ul class="ln-credits">' + ck.credits.map(function(cr) {
          return '<li><label><input type="checkbox" data-credit="' + cr.slot + '"' + (s.credits[cr.slot] ? ' checked' : '') + '> ' + esc(cr.text) + '</label></li>';
        }).join('') + '</ul>' : '<p class="pr-small">You drew every character yourself: nothing to credit. Nice.</p>') + '</section>' +
        (ck.footprint ? '<section><h3>' + ART().icon('clock', 'rt-ico') + 'Digital footprint</h3><p class="pr-small">A screenshot of your game is shared with the class. What stays?</p><div class="ln-cluerow">' +
          [['copies', 'Copies can stay, even if I delete mine'], ['gone', 'Deleting it removes every copy']].map(function(x) {
            return '<button type="button" class="td-choice ln-foot' + (s.footprint === x[0] ? ' is-on' : '') + '" data-foot="' + x[0] + '" data-critical>' + esc(x[1]) + '</button>';
          }).join('') + '</div></section>' : '') +
        '<button type="button" class="pr-go ln-checkbtn" id="lnCheckList" data-critical>' + ART().icon('tick', 'rt-ico') + 'Check the launch list</button></div>';
      host.querySelectorAll('[data-keep]').forEach(function(b) {
        b.addEventListener('click', function() { s.keep[b.getAttribute('data-keep')] = 'keep'; sfx('tap'); paintCheck(); });
      });
      host.querySelectorAll('[data-remove]').forEach(function(b) {
        b.addEventListener('click', function() { s.keep[b.getAttribute('data-remove')] = 'remove'; sfx('tap'); paintCheck(); });
      });
      host.querySelectorAll('[data-credit]').forEach(function(b) {
        b.addEventListener('change', function() { s.credits[b.getAttribute('data-credit')] = b.checked; });
      });
      host.querySelectorAll('[data-foot]').forEach(function(b) {
        b.addEventListener('click', function() { s.footprint = b.getAttribute('data-foot'); sfx('tap'); paintCheck(); });
      });
      document.getElementById('lnCheckList').addEventListener('click', function() {
        var missing = ck.notes.filter(function(nn) { return !s.keep[nn.id]; });
        if (missing.length) {
          oops(ctx, 'Decide Keep or Remove for every line first.', false);
          return;
        }
        var wrongNote = ck.notes.filter(function(nn) { return (s.keep[nn.id] === 'remove') !== nn.personal; })[0];
        if (wrongNote) {
          slip(wrongNote.personal ? '"' + wrongNote.text + '" tells a stranger who or where you are. Remove it.' : '"' + wrongNote.text + '" is safe to share. Keep it.');
          return;
        }
        var noCredit = ck.credits.filter(function(cr) { return !s.credits[cr.slot]; })[0];
        if (noCredit) {
          slip('You used art you did not draw: credit the ' + noCredit.slot + ' picture.');
          return;
        }
        if (ck.footprint && s.footprint !== 'copies') {
          slip(s.footprint ? 'Look again: once shared, copies can stay online.' : 'Answer the footprint question.');
          return;
        }
        clearOops();
        r.score += 60;
        paintScore(ctx);
        document.getElementById('lnChecks').textContent = 'OK';
        stamp(document.getElementById('lnDesk'), 'Launch list checked');
        s.stage = 'pass';
        paintSteps();
        root.setTimeout(paintPass, wait(ctx, 500));
      });
      paintSteps();
    }

    function paintPass() {
      var host = document.getElementById('lnOs');
      host.innerHTML = '<div class="ln-pass"><h3>' + ART().icon('key', 'rt-ico') + 'A passphrase for your pretend Studio account</h3>' +
        '<p class="pr-small">Three or more words, 15 characters or more, no name, no game title. It is never saved: only the check is.</p>' +
        '<input type="text" class="ln-input" id="lnPass" autocomplete="off" spellcheck="false" placeholder="for example: purple kettle river dance" data-critical>' +
        '<div class="ln-meter" id="lnMeter"><i></i><i></i><i></i><i></i></div><ul class="ln-tips" id="lnTips"></ul>' +
        '<button type="button" class="pr-go ln-checkbtn" id="lnPassGo" data-critical disabled>' + ART().icon('shield', 'rt-ico') + 'Lock it in</button></div>';
      var input = document.getElementById('lnPass');
      var avoid = [firstName(), title];
      function meter() {
        var p = B().passphrase(input.value, avoid);
        document.querySelectorAll('#lnMeter i').forEach(function(i, k) { i.className = k < p.score ? 'is-on s' + p.score : ''; });
        document.getElementById('lnTips').innerHTML = input.value ? p.tips.map(function(tip) { return '<li>' + esc(tip) + '</li>'; }).join('') : '';
        document.getElementById('lnPassGo').disabled = !p.ok;
        return p;
      }
      input.addEventListener('input', meter);
      var go = function() {
        var p = meter();
        if (!p.ok) {
          return;
        }
        input.value = '';
        s.pass = true;
        finishSafe();
      };
      document.getElementById('lnPassGo').addEventListener('click', go);
      onEnter(input, go);
      root.setTimeout(function() { if (document.body.contains(input)) { input.focus(); } }, 30);
    }

    function finishSafe() {
      var t = r.tower;
      t.splits.push(Math.round((Date.now() - s.started) / 1000));
      var sc = 120 + Math.max(0, 60 - s.wrong * 15);
      t.scores.push(sc);
      r.score += sc;
      paintScore(ctx);
      t.lit = 8;
      paintTower(-1);
      ctx.recordAttempt(true);
      saveTower(r);
      var catStars = starsOf(r.cat.wrong, r.cat.hints);
      var catd = readJson('thinkaCat_t1');
      catd.safety = Math.max(Number(catd.safety) || 0, catStars);
      writeJson('thinkaCat_t1', catd);
      pose('cheer');
      sfx('badge');
      quip('Lamp 8 lit. The Signal Tower is shining: ' + t.sec + ' s.');
      stamp(document.getElementById('lnDesk'), 'Safe Launch · lamp 8');
      ctx.advance();
    }

    document.getElementById('lnHint').addEventListener('click', function() {
      r.hints++;
      r.cat.hints++;
      r.tower.hints++;
      ctx.useHint();
      pose('point');
      if (s.stage === 'inbox') {
        var mail = s.mails[s.at];
        var addr = document.getElementById('lnAddr');
        if (addr) {
          addr.classList.add('is-hint');
        }
        quip(mail && mail.kind === 'phish' ? 'Read the address after the @. Does it match who it says it is?' : 'Real class mail comes from @class.hub.');
      } else if (s.stage === 'check') {
        quip('Phone numbers, addresses, school names and birthdays are personal. Credit art you did not draw.');
      } else {
        quip('Four random words with spaces make a long, strong passphrase.');
      }
    });
    if (s.stage === 'inbox') {
      paintInbox();
    } else if (s.stage === 'check') {
      paintCheck();
    } else {
      paintPass();
    }
    paintSteps();
  }

  // ---------------------------------------------------------------------
  // Fix it: the grade's bugs in their own cart, then the bug log.

  function setupFix(ctx) {
    var r = ensureRun(ctx);
    var flow = flowNames(r.grade);
    var at = flow.indexOf('Fix it');
    live('Fix it', at + 1, flow.length);
    if (!r.fix) {
      r.fix = studio(r.grade) ? B().seedStudio(r.cart, r.grade, r.seed + 1, 'fixit') : B().seedArcade(r.cart, r.grade, r.seed + 1, 'fixit');
    }
    var prog = r.fix;
    var n = prog.bugs.length;
    var opts = {kicker: 'Fix it · your own game', reveal: r.grade >= 9,
      task: studio(r.grade) ? (n > 1 ? n + ' bugs that hide each other. Fix, run, fix again.' : 'One bug. Find it with Run and Step, fix it.') :
        (n > 1 ? n + ' bugs. Test after every fix: one change, then run.' : 'One bug. Run, find the purple stop, fix it.')};
    var lay = studio(r.grade) ? studioLayout(ctx, opts, prog) : arcadeLayout(ctx, opts, prog);
    shell(ctx, {title: 'Fix it', pips: pipsAt(at, flow.length), pipNames: flow, stats: stats()}, lay.left, lay.centre, lay.right,
        studio(r.grade) ? 'Run checks · Step · fix one line, then run again · a failed run is a wrong try' :
          'Run the tests · fix one block, then run again · a failed run is a wrong try · Enter runs');
    mountBot('think');
    var pass = function(st) {
      stamp(ctx.root.querySelector(studio(r.grade) ? '.ln-codecard' : '.ln-progcard'), n > 1 ? n + ' bugs fixed' : 'Bug fixed');
      r.fixResult = {runs: st.runs, bugs: prog.bugs.map(function(b) { return b.kind; }), sec: Math.round((Date.now() - st.started) / 1000)};
      if (studio(r.grade) && !prog.own && root.ThinkaCart) {
        ThinkaCart.patch('code', {kind: 'js', src: prog.ref, week: 8});
        r.cart = cart();
      }
      root.setTimeout(function() { bugLog(ctx, prog); }, wait(ctx, 600));
    };
    if (studio(r.grade)) {
      studioDesk(ctx, prog, {counts: true, onPass: pass});
    } else {
      arcadeDesk(ctx, prog, {counts: true, onPass: pass});
    }
  }

  /** The bug log line (one per bug for Gr 9). Never marked; it just needs a real sentence. */
  function bugLog(ctx, prog) {
    var r = run;
    var card = ctx.root.querySelector('.kl-right .pr-card');
    var want = r.grade >= 9 ? prog.bugs.length : 1;
    var lines = prog.bugs.slice(0, want).map(function(b) { return B().bugLogLine(b, studio(r.grade)); });
    var prefill = r.grade <= 6;
    card.className = 'pr-card ln-logcard';
    card.innerHTML = '<p class="pr-kicker">' + ART().icon('log', 'rt-ico') + 'Bug log · ' + esc(r.cart.title || 'my game') + '</p>' +
      '<h3 class="pl-h3">' + (want > 1 ? 'Log both bugs' : 'Log the bug') + '</h3>' +
      '<p class="pr-small">What went wrong, and what you changed. One line each.</p>' +
      lines.map(function(l, i) {
        return '<label class="ln-loglabel">Bug ' + (i + 1) + '<textarea class="ln-log" id="lnLog' + i + '" rows="3" maxlength="120" spellcheck="true" data-critical>' + (prefill ? esc(l) : '') + '</textarea></label>' +
          (prefill ? '' : '<button type="button" class="ln-suggest" data-suggest="' + i + '">Suggest a line</button>');
      }).join('') +
      '<button type="button" class="pr-go" id="lnLogGo" data-critical>' + ART().icon('log', 'rt-ico') + 'Save the log</button>';
    card.querySelectorAll('[data-suggest]').forEach(function(b) {
      b.addEventListener('click', function() {
        var i = Number(b.getAttribute('data-suggest'));
        document.getElementById('lnLog' + i).value = lines[i];
      });
    });
    quip('Every game maker keeps a bug log: a list of what broke and how it was fixed.');
    document.getElementById('lnLogGo').addEventListener('click', function() {
      var out = [];
      for (var i = 0; i < lines.length; i++) {
        var v = B().cleanLog(document.getElementById('lnLog' + i).value);
        if (!B().logOk(v)) {
          oops(ctx, 'Write at least four words: what went wrong and what you changed.', false);
          return;
        }
        out.push(v);
      }
      r.bugLog = out.map(function(text, i) {
        return {week: 8, found: text, kind: prog.bugs[i] ? prog.bugs[i].kind : '', fixed: true};
      });
      r.score += 80;
      paintScore(ctx);
      stamp(card, 'Bug log saved');
      if (r.grade >= 8) {
        var catd = readJson('thinkaCat_t1');
        catd.solution = Math.max(Number(catd.solution) || 0, starsOf(Math.max(0, (r.fixResult.runs || 1) - 1), 0));
        writeJson('thinkaCat_t1', catd);
      }
      ctx.advance();
    });
  }

  // ---------------------------------------------------------------------
  // Polish, playtest, Snap and Launch v1.0 (never wrong).

  function polishedCart() {
    var c = JSON.parse(JSON.stringify(cart()));
    c.grade = c.grade || run.grade;
    c.polish = run.polish;
    return c;
  }

  function setupLaunch(ctx) {
    var r = ensureRun(ctx);
    var flow = flowNames(r.grade);
    live('Launch', flow.length, flow.length);
    var cols = palette();
    var p = r.polish;
    var player = null;
    var left = '<div class="pr-card ln-polishcard">' +
      '<p class="pr-kicker">' + ART().icon('polish', 'rt-ico') + 'Polish · v1.0</p><h2 class="pr-h">' + esc(r.cart.title || 'My game') + '</h2>' +
      '<p class="pl-gtitle">Title colour</p><div class="ln-swatches" id="lnTitleCol">' + [1, 2, 3].map(function(i) {
        return '<button type="button" class="ln-swatch' + (p.titleColour === i ? ' is-on' : '') + '" data-tc="' + i + '" style="--sw:' + cols[i] + '" aria-label="title colour ' + i + '" data-critical></button>';
      }).join('') + '</div>' +
      '<p class="pl-gtitle">Win message</p><div class="ln-msgs" id="lnMsgs">' + B().WIN_MESSAGES.map(function(m) {
        return '<button type="button" class="ln-msg' + (p.winMsg === m ? ' is-on' : '') + '" data-msg="' + esc(m) + '" data-critical>' + esc(m) + '</button>';
      }).join('') + '</div>' +
      '<input type="text" class="ln-input ln-msginput" id="lnMsgIn" maxlength="24" value="' + esc(p.winMsg) + '" aria-label="your own win message" data-critical>' +
      '<p class="pl-gtitle">One balance tweak</p><div class="ln-tweaks" id="lnTweaks">' + B().TWEAKS.map(function(tw) {
        return '<button type="button" class="ln-tweak' + (p.tweak && p.tweak.kind === tw.id ? ' is-on' : '') + '" data-tweak="' + tw.id + '" data-critical><b>' + esc(tw.label) + '</b><small>' +
          esc(tw.note) + '</small></button>';
      }).join('') + '</div>' +
      '<p class="pr-oops" id="lnOops" role="status"></p></div>';
    var centre = '<div class="pr-card ln-playcard" data-critical>' +
      '<div class="rt-boardhead"><span class="rt-tag">' + (studio(r.grade) ? 'Signal Console' : 'Studio Arcade') + '</span><b>Playtest ' + esc(r.cart.title || 'my game') + '</b>' +
        '<span class="rt-readout" id="lnReadout">Click the screen, then play with the arrow keys.</span></div>' +
      '<div class="ln-screenwrap"><div class="ln-screen"><canvas id="lnGame" width="240" height="136" tabindex="0" aria-label="Your game"></canvas></div></div>' +
      '<div class="ln-playbar"><span class="ln-playstate" id="lnPlayState">Title screen</span>' +
        '<button type="button" class="pr-back" id="lnRestart" data-critical>Restart</button>' +
        '<button type="button" class="pr-go ln-snapbtn" id="lnSnap" data-critical>' + ART().icon('snap', 'rt-ico') + 'Snap</button></div></div>';
    var right = '<div class="pr-card ln-launchcard">' +
      '<p class="pr-kicker">Showcase picture</p>' +
      '<div class="ln-snapframe" id="lnSnapFrame"><p class="pr-small">Play, then press Snap at the moment you want your family to see.</p></div>' +
      meters([{label: 'Picture', id: 'lnSnapKb', value: '—'}, {label: 'Cart', id: 'lnCartKb', value: kb(ThinkaCart.byteSize(cart()))}]) +
      botBlock('Make it yours, play it, snap it, launch it.') +
      '<button type="button" class="pr-go ln-launchbtn" id="lnLaunch" data-critical>' + ART().icon('launch', 'rt-ico') + 'Launch v1.0</button></div>';
    shell(ctx, {title: 'Polish & launch', pips: pipsAt(flow.length - 1, flow.length), pipNames: flow, stats: stats()}, left, centre, right,
        'Pick the polish · play your own game · Snap the moment for your family · Launch v1.0 sends it to the class Arcade');
    mountBot('wave');

    function kb(bytes) {
      return (Math.round(bytes / 102.4) / 10) + ' KB';
    }

    function mount() {
      if (player) {
        player.stop();
      }
      var canvas = document.getElementById('lnGame');
      player = CP().mount(canvas, polishedCart(), {seed: r.seed, fast: false, muted: !!(ctx.fast),
        onEvent: function(name, state) {
          var el = document.getElementById('lnPlayState');
          if (el) {
            el.textContent = state.mode === 'play' ? 'Score ' + state.score + (state.lives !== undefined ? ' · lives ' + state.lives : '') +
              (state.over ? ' · ' + state.over : '') : 'Title screen';
          }
          if (name === 'start') {
            r.plays++;
          }
        },
        onCrash: function(why) {
          document.getElementById('lnReadout').textContent = why;
        }});
      player.start();
      ctx.onCleanup(function() { if (player) { player.stop(); } });
    }

    function paintSnap() {
      var host = document.getElementById('lnSnapFrame');
      if (!r.snapshot) {
        return;
      }
      host.innerHTML = '<img id="lnSnapImg" src="' + r.snapshot.img + '" alt="Your snapshot" width="240" height="136">' +
        '<p class="pr-small">' + esc(r.snapshot.type.replace('image/', '').toUpperCase()) + ' · ' + kb(r.snapshot.bytes) + ' · Snap again to change it.</p>';
      document.getElementById('lnSnapKb').textContent = kb(r.snapshot.bytes);
    }

    function snap() {
      var canvas = document.getElementById('lnGame');
      var got = CP().snapshot(canvas);
      if (!got.img) {
        oops(ctx, 'The picture did not take. Try Snap again.', false);
        return null;
      }
      r.snapshot = got;
      r.snapAt = player ? player.state() : null;
      paintSnap();
      sfx('snap');
      pose('proud');
      quip('Snapped. That is the picture on your showcase page.');
      return got;
    }

    document.getElementById('lnTitleCol').addEventListener('click', function(ev) {
      var b = ev.target.closest('[data-tc]');
      if (!b) {
        return;
      }
      p.titleColour = Number(b.getAttribute('data-tc'));
      document.querySelectorAll('[data-tc]').forEach(function(x) { x.classList.toggle('is-on', x === b); });
      sfx('tap');
      mount();
    });
    document.getElementById('lnMsgs').addEventListener('click', function(ev) {
      var b = ev.target.closest('[data-msg]');
      if (!b) {
        return;
      }
      p.winMsg = b.getAttribute('data-msg');
      document.getElementById('lnMsgIn').value = p.winMsg;
      document.querySelectorAll('[data-msg]').forEach(function(x) { x.classList.toggle('is-on', x === b); });
      sfx('tap');
      mount();
    });
    document.getElementById('lnMsgIn').addEventListener('change', function(ev) {
      p.winMsg = B().cleanPolish({winMsg: ev.target.value}).winMsg;
      ev.target.value = p.winMsg;
      document.querySelectorAll('[data-msg]').forEach(function(x) { x.classList.toggle('is-on', x.getAttribute('data-msg') === p.winMsg); });
      mount();
    });
    document.getElementById('lnTweaks').addEventListener('click', function(ev) {
      var b = ev.target.closest('[data-tweak]');
      if (!b) {
        return;
      }
      var id = b.getAttribute('data-tweak');
      p.tweak = p.tweak && p.tweak.kind === id ? null : {kind: id};
      document.querySelectorAll('[data-tweak]').forEach(function(x) { x.classList.toggle('is-on', !!p.tweak && x.getAttribute('data-tweak') === p.tweak.kind); });
      sfx('tap');
      mount();
    });
    document.getElementById('lnRestart').addEventListener('click', function() {
      if (player) {
        player.restart();
      }
      document.getElementById('lnGame').focus();
    });
    document.getElementById('lnSnap').addEventListener('click', snap);
    document.getElementById('lnLaunch').addEventListener('click', function() {
      var btn = document.getElementById('lnLaunch');
      if (btn.disabled) {
        return;
      }
      btn.disabled = true;
      var go = function() {
        launch(ctx, btn, snap);
      };
      if (r.snapshot) {
        go();
        return;
      }
      // Never pressed Snap: play for 3 seconds, then take one.
      quip('No snap yet: playing for 3 seconds, then taking one.');
      if (player && player.state().mode === 'title') {
        player.press('right');
      }
      root.setTimeout(function() {
        snap();
        go();
      }, ctx.fast ? 300 : 3000);
    });
    mount();
  }

  function launch(ctx, btn, snap) {
    var r = run;
    var ok = !!root.ThinkaCart;
    if (ok) {
      ok = !!ThinkaCart.patch('polish', B().cleanPolish(r.polish));
      if (ok && r.snapshot) {
        ok = !!ThinkaCart.setSnapshot(r.snapshot.img, r.snapshot.w, r.snapshot.h, 8);
        if (!ok) {
          // Over budget: a smaller picture (half size) always fits.
          var small = CP().snapshot(document.getElementById('lnGame'), 6 * 1024);
          if (small.img) {
            r.snapshot = small;
            ok = !!ThinkaCart.setSnapshot(small.img, small.w, small.h, 8);
          }
        }
      }
      if (ok) {
        var c = cart();
        var bugs = (c.bugs || []).filter(function(b) { return Number(b.week) !== 8; }).concat(r.bugLog);
        ok = !!ThinkaCart.patch('bugs', bugs);
      }
      if (ok) {
        ok = !!ThinkaCart.patch('launchedAt', nowSec());
      }
    }
    if (!ok) {
      btn.disabled = false;
      oops(ctx, 'Your game file is full (40 KB). Snap again for a smaller picture.', false);
      return;
    }
    ThinkaCart.version('v1.0', 8);
    r.launched = true;
    r.score += 200;
    paintScore(ctx);
    document.getElementById('lnCartKb').textContent = (Math.round(ThinkaCart.byteSize(cart()) / 102.4) / 10) + ' KB';
    pose('cheer');
    sfx('badge');
    quip('Launched! ' + (r.cart.title || 'Your game') + ' v1.0 is in the class Arcade.');
    stamp(ctx.root.querySelector('.ln-playcard'), 'Launched v1.0');
    root.setTimeout(function() { finishLesson(ctx); }, wait(ctx, 900));
  }

  // ---------------------------------------------------------------------
  // Finish: one exercise metric over the required set, cart v1.0.

  function finishLesson(ctx) {
    var r = ensureRun(ctx);
    var elapsed = Math.max(1, Math.round((Date.now() - r.started) / 1000));
    var stars = starsOf(r.wrong, r.hints);
    var c = cart();
    var payload = {
      wrongAttempts: r.wrong,
      hintsUsed: r.hints,
      stars: stars,
      timeSec: elapsed,
      track: 'g4-9',
      grade: r.grade,
      seed: r.seed,
      attempts: r.runs + r.tower.splits.length + r.tower.wrong,
      game: 'launch',
      level: 'tower',
      meta: {
        score: r.score,
        cartVersion: 'v1.0',
        crew: studio(r.grade) ? 'studio' : 'arcade',
        tower: {sec: r.tower.sec, splits: r.tower.splits, lamps: r.tower.lit, kinds: r.lamps.map(function(l) { return l.kind; }), wrong: r.tower.wrong,
          hints: r.tower.hints},
        gremlin: r.gremlin ? r.gremlin.bugs.map(function(b) { return b.kind; }) : [],
        fix: r.fixResult || null,
        bugLog: r.bugLog.map(function(b) { return b.found; }),
        polish: B().cleanPolish(r.polish),
        snapshot: r.snapshot ? {bytes: r.snapshot.bytes, type: r.snapshot.type, w: r.snapshot.w} : null,
        plays: r.plays,
        launchedAt: c.launchedAt || 0,
        cartBytes: root.ThinkaCart ? ThinkaCart.byteSize(c) : 0
      }
    };
    if (r.grade >= 8) {
      payload.meta.cat = {strand: 'safety', stars: starsOf(r.cat.wrong, r.cat.hints), wrong: r.cat.wrong, hints: r.cat.hints,
        mails: r.safe ? r.safe.mails.length : 0};
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise(payload);
    }
  }

  // ---------------------------------------------------------------------
  // Overtime ("Keep going"): another Tower Run against the personal best.

  function offerMore(r) {
    if (root.ThinkaBonus && ThinkaBonus.offerKeepGoing) {
      ThinkaBonus.offerKeepGoing({week: 8, lessonId: 't1w8', band: studio(r.grade) ? 'senior' : 'intermediate', grade: r.grade});
    }
  }

  function setupOvertime(ctx) {
    run = null;
    ensureRun(ctx, true);
    setupTower(ctx, true);
  }

  // ---------------------------------------------------------------------

  function scenes(band, grade) {
    void band;
    var g = Math.max(4, Math.min(9, Number(grade) || 5));
    return [{id: 'gremlin', caption: '', setup: setupGremlin, grade: g}];
  }

  function exercise(band, grade) {
    void band;
    var g = Math.max(4, Math.min(9, Number(grade) || 5));
    var list = [{id: 'tower', caption: '', setup: function(ctx) { setupTower(ctx, false); }}];
    if (g >= 8) {
      list.push({id: 'safe', caption: '', setup: setupSafe});
    }
    list.push({id: 'fixit', caption: '', setup: setupFix});
    list.push({id: 'launch', caption: '', setup: setupLaunch});
    return list;
  }

  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function phaserLaunchScene(g, kind) {
    return [{
      id: kind === 'launch' ? 'phaser-launch' : 'phaser-debug',
      caption: '',
      setup: function(ctx) {
        var grade = Number(ctx.grade) || g || 5;
        root.ThinkaW8Phaser && root.ThinkaW8Phaser.mount(ctx.root, {
          grade: grade,
          kind: kind,
          fast: !!ctx.fast,
          onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
          onComplete: function(stats) {
            try {
              root.localStorage.setItem('thinkaLesson_t1w8_explainer', '1');
              root.localStorage.setItem('thinkaLesson_t1w8_exercise', '1');
            } catch (e) {}
            if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
              root.ThinkaClass.reportProgress('t1w8', 'exercise', stats.stars || 3);
            }
            if (ctx.finish) ctx.finish();
            else if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) ThinkaPlayer.finishExercise();
          }
        });
        ctx.onCleanup(function() { if (root.ThinkaW8Phaser) root.ThinkaW8Phaser.destroy(); });
      }
    }];
  }

  var origLnScenes = scenes;
  scenes = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW8Phaser && root.ThinkaW8Phaser.canUse()) {
      return phaserLaunchScene(grade || (band === 'senior' ? 8 : 5), 'debug');
    }
    return origLnScenes(band, grade);
  };
  var origLnEx = exercise;
  exercise = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW8Phaser && root.ThinkaW8Phaser.canUse()) {
      return phaserLaunchScene(grade || (band === 'senior' ? 8 : 5), 'launch');
    }
    return origLnEx(band, grade);
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.launch = {
    id: 'launch',
    scenes: scenes,
    exercise: exercise,
    overtime: setupOvertime,
    wipe: true
  };
  root.ThinkaLaunch = {
    ensureRun: ensureRun,
    setupOvertime: setupOvertime,
    studio: studio,
    crew: crew,
    flowNames: flowNames,
    /** Test and teacher replay hook: the run in progress. */
    peek: function() {
      return run;
    },
    reset: function() {
      run = null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
