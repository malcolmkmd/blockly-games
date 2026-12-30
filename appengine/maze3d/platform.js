/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest side-view 2D platformer (Cycle 18).     @thinka-quest-platform
 *
 * Same Thinka Bot, same blocks, same progress keys as the 3D worlds. Turn
 * by turn puzzle play: no beat timing (that is Rhythm Runner). Light canvas
 * drawing, no WebGL, so school laptops can play it.
 *
 * Map rows, row 0 is the sky:
 *   '#' solid platform    '.' air
 *   '>' '<' Thinka Bot facing right / left
 *   'F' flag    '*' star
 * Thinka Bot stands in an air cell whose cell below is solid. After every
 * walk or jump it falls until it stands again. Falling off the bottom fails.
 *
 * The page (game.js) and the level checker (build/quest_check.js) both use
 * this file: act() is the one rule, simulate() runs a program.
 */
(function(root) {
  'use strict';

  var LEFT = 3, RIGHT = 1;
  var DX = [0, 1, 0, -1];

  var BLOCKS = {
    forward: {label: 'Move forward', icon: '↑', cat: 'move'},
    left: {label: 'Turn left', icon: '↺', cat: 'turn'},
    right: {label: 'Turn right', icon: '↻', cat: 'turn'},
    jump: {label: 'Jump', icon: '⤴', cat: 'action'},
    pickup: {label: 'Pick up', icon: '★', cat: 'action'},
    repeat: {label: 'Repeat', icon: '🔁', cat: 'loop'},
    wait: {label: 'Wait', icon: '⏱', cat: 'action'},
    freeze: {label: 'Freeze', icon: '❄', cat: 'action'},
    pop: {label: 'Pop', icon: '○', cat: 'action'}
  };
  var Foes = root.ThinkaQuestFoes ||
      (typeof require === 'function' ? require('./foes.js') : null);
  var CONTAINERS = {repeat: true};
  var LIMITS = {maxBlocks: 24, repeatMin: 2, repeatMax: 9, repeatDefault: 3, maxSteps: 240, maxRepeat: 12, maxDepth: 3};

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

  function maxDepth() { return 1; }

  function rowsOf(lv) { return lv.map || []; }
  function colsOf(lv) { return (lv.map && lv.map[0] && lv.map[0].length) || 0; }

  function tile(lv, x, y) {
    var rows = rowsOf(lv);
    if (y < 0 || y >= rows.length || x < 0 || x >= colsOf(lv)) return '';
    return rows[y].charAt(x);
  }

  function solid(lv, x, y) { return tile(lv, x, y) === '#'; }

  function air(lv, x, y) {
    var t = tile(lv, x, y);
    return t !== '' && t !== '#';
  }

  function standing(lv, x, y) {
    return air(lv, x, y) && solid(lv, x, y + 1);
  }

  function startState(lv) {
    var stars = {};
    (lv.stars || []).forEach(function(s) { stars[s[0] + ',' + s[1]] = true; });
    var st = {x: lv.start[0], y: lv.start[1], dir: lv.start[2], h: 0, stars: stars, bridgeUp: false, key: false};
    if (Foes) Foes.attach(st, lv);
    return st;
  }

  function copyWorld(st) {
    return {x: st.x, y: st.y, dir: st.dir, h: 0, stars: st.stars, bridgeUp: false, key: false,
      ability: !!st.ability, bubbles: st.bubbles, popReady: !!st.popReady, orbs: st.orbs,
      foes: Foes ? Foes.cloneFoes(st.foes) : st.foes};
  }

  function stateKey(st) {
    return st.x + ',' + st.y + ',' + st.dir + ',' + Object.keys(st.stars).sort().join('|') + '/' +
      (Foes ? Foes.stateKey(st) : '');
  }

  function isWin(lv, st) {
    return st.x === lv.goal[0] && st.y === lv.goal[1] && Object.keys(st.stars).length === 0;
  }

  function fall(lv, st) {
    var y = st.y;
    var fell = 0;
    while (!solid(lv, st.x, y + 1)) {
      if (y + 1 >= rowsOf(lv).length || solid(lv, st.x, y + 1) || !air(lv, st.x, y + 1)) break;
      y++;
      fell++;
    }
    if (!standing(lv, st.x, y)) {
      var dropped = copyWorld(st);
      dropped.y = y;
      return {ok: false, st: dropped, fell: fell};
    }
    var landed = copyWorld(st);
    landed.y = y;
    return {ok: true, st: landed, fell: fell};
  }

  function snap(st) { return {x: st.x, y: st.y, h: 0, dir: st.dir}; }

  function no(reason, tip, event) {
    return {ok: false, reason: reason, tip: tip, event: event};
  }

  function go(lv, st, event) {
    if (Foes && (lv.foes || lv.bubbles || lv.orbs)) {
      var after = Foes.afterAct(lv, st);
      if (after.bubble) event.bubble = after.bubble;
      if (after.orb) event.orb = after.orb;
      event.foes = Foes.snapFoes(st);
      if (!after.ok) {
        event.type = 'bump';
        return {ok: false, reason: after.reason, tip: after.tip, event: event, st: st};
      }
    } else if (Foes) {
      event.foes = Foes.snapFoes(st);
    }
    return {ok: true, st: st, event: event};
  }

  /**
   * One block. Returns {ok, st, event, reason, tip}.
   */
  function act(lv, st, type) {
    var from = snap(st);
    var dx = st.dir === LEFT ? -1 : 1;
    if (Foes && lv.foes && lv.foes.length) {
      st = copyWorld(st);
      var pre = Foes.beforeAct(st);
      if (!pre.ok) return no(pre.reason, pre.tip, {type: 'bump', from: from, to: from, foes: Foes.snapFoes(st)});
    }
    if (type === 'left' || type === 'right') {
      // Side view: Turn left faces left, Turn right faces right. One tap
      // turns Thinka Bot around, with no compass to learn.
      var nextDir = type === 'left' ? LEFT : RIGHT;
      var turned = copyWorld(st);
      turned.dir = nextDir;
      return go(lv, turned, {type: 'turn', side: type, from: from, to: {x: st.x, y: st.y, h: 0, dir: nextDir}});
    }
    if (type === 'forward') {
      var nx = st.x + dx, ny = st.y;
      if (!air(lv, nx, ny) || solid(lv, nx, ny)) {
        return no('Thinka Bot bumped a wall.', 'Turn around, or jump onto the next step.',
          {type: 'bump', from: from, to: from, toward: [nx, ny]});
      }
      var walked = fall(lv, Object.assign(copyWorld(st), {x: nx, y: ny, dir: st.dir}));
      if (!walked.ok) {
        return no('Thinka Bot fell off the path.', 'Stay on the platforms.',
          {type: 'splash', from: from, to: snap(walked.st)});
      }
      return go(lv, walked.st, {type: walked.fell ? 'fall' : 'move', from: from, to: snap(walked.st)});
    }
    if (type === 'jump') {
      var jx = st.x + dx, jy = st.y - 1;
      // A raised step is drawn as '#'; Thinka Bot lands in the air cell on top of it.
      if (solid(lv, jx, jy) && air(lv, jx, jy - 1)) jy = jy - 1;
      if (jy < 0 || !air(lv, jx, jy) || solid(lv, jx, jy)) {
        return no('Thinka Bot cannot jump there.', 'Jump onto a free step, or over one gap.',
          {type: 'bump', from: from, to: from, toward: [jx, jy]});
      }
      var landX = jx, landY = jy;
      var farX = jx + dx;
      if (air(lv, farX, jy) && !solid(lv, farX, jy)) {
        landX = farX;
        landY = jy;
      } else if (solid(lv, farX, jy) && air(lv, farX, jy - 1)) {
        landX = farX;
        landY = jy - 1;
      }
      var jumped = fall(lv, Object.assign(copyWorld(st), {x: landX, y: landY, dir: st.dir}));
      if (!jumped.ok) {
        return no('That jump misses the platform.', 'Jump onto a platform, not past it.',
          {type: 'splash', from: from, to: snap(jumped.st)});
      }
      return go(lv, jumped.st, {type: 'jump', from: from, to: snap(jumped.st)});
    }
    if (type === 'pickup') {
      var k = st.x + ',' + st.y;
      if (!st.stars[k]) return no('There is no star here.', 'Stand on a star, then Pick up.', {type: 'shrug', from: from, to: from});
      var left = {};
      for (var s in st.stars) if (s !== k) left[s] = true;
      var picked = copyWorld(st);
      picked.stars = left;
      return go(lv, picked, {type: 'pickup', star: [st.x, st.y], from: from, to: from});
    }
    if (type === 'wait') {
      return go(lv, copyWorld(st), {type: 'wait', from: from, to: from});
    }
    if (type === 'freeze') {
      var icedSt = copyWorld(st);
      var iced = Foes ? Foes.freezeAhead(icedSt, dx, 0) : {ok: false, reason: 'Thinka Bot does not know that block.', tip: ''};
      if (!iced.ok) return no(iced.reason, iced.tip, {type: 'shrug', from: from, to: from});
      return go(lv, icedSt, {type: 'freeze', foe: iced.foe, at: iced.at, from: from, to: from});
    }
    if (type === 'pop') {
      var popSt = copyWorld(st);
      var burst = Foes ? Foes.popAhead(popSt, dx, 0) : {ok: false, reason: 'Thinka Bot does not know that block.', tip: ''};
      if (!burst.ok) return no(burst.reason, burst.tip, {type: 'shrug', from: from, to: from});
      return go(lv, popSt, {type: 'pop', foe: burst.foe, at: burst.at, from: from, to: from});
    }
    return no('Thinka Bot does not know that block.', '', {type: 'shrug', from: from, to: from});
  }

  function runFrom(lv, st0, list, steps0) {
    var st = st0;
    var steps = steps0 || 0;
    var fail = null;
    function step(b) {
      if (fail) return;
      if (++steps > LIMITS.maxSteps) { fail = {reason: 'That is a lot of steps! Try a smaller plan.', tip: '', block: b}; return; }
      if (b.type === 'repeat') {
        var n = Math.max(1, Math.min(LIMITS.repeatMax, Math.round(Number(b.count) || 1)));
        for (var i = 0; i < n && !fail; i++) (b.body || []).forEach(step);
        return;
      }
      var r = act(lv, st, b.type);
      if (!r.ok) { fail = {reason: r.reason, tip: r.tip, block: b}; return; }
      st = r.st;
    }
    (list || []).forEach(step);
    return {ok: !fail, st: st, steps: steps, reason: fail ? fail.reason : '', fail: fail};
  }

  function simulate(lv, program) {
    var st = startState(lv);
    var events = [];
    var list = program || [];
    var blocks = countBlocks(list);
    if (!blocks) {
      return {pass: false, reason: 'Add some blocks, then press Run.', tip: '', events: [], blocks: 0,
        failBlock: null, end: snap(st), starsLeft: Object.keys(st.stars).length, empty: true};
    }
    var fail = null;
    var steps = 0;
    function step(b) {
      if (fail) return;
      if (++steps > LIMITS.maxSteps) { fail = {reason: 'That is a lot of steps! Try a smaller plan.', tip: '', block: b}; return; }
      if (b.type === 'repeat') {
        var n = Math.max(1, Math.min(LIMITS.repeatMax, Math.round(Number(b.count) || 1)));
        for (var i = 0; i < n && !fail; i++) (b.body || []).forEach(step);
        return;
      }
      var r = act(lv, st, b.type);
      r.event.block = b;
      events.push(r.event);
      if (!r.ok) { fail = {reason: r.reason, tip: r.tip, block: b}; return; }
      st = r.st;
    }
    list.forEach(step);
    var left = Object.keys(st.stars).length;
    var res = {pass: false, reason: '', tip: '', events: events, blocks: blocks, failBlock: null,
      end: snap(st), starsLeft: left};
    if (fail) {
      res.reason = fail.reason; res.tip = fail.tip; res.failBlock = fail.block;
      return res;
    }
    if (st.x !== lv.goal[0] || st.y !== lv.goal[1]) {
      res.reason = 'Thinka Bot stopped before the flag.';
      res.tip = 'Add a block to finish the path.';
      res.failBlock = events.length ? events[events.length - 1].block : null;
      return res;
    }
    if (left > 0) {
      res.reason = left === 1 ? '1 star is still waiting.' : left + ' stars are still waiting.';
      res.tip = 'Stand on each star and Pick up.';
      res.failBlock = events.length ? events[events.length - 1].block : null;
      return res;
    }
    res.pass = true;
    events.push({type: 'done', block: null, from: snap(st), to: snap(st)});
    return res;
  }

  function describe(lv) {
    return {cols: colsOf(lv), rows: rowsOf(lv).length};
  }

  /** Canvas view with the same API as the 3D world (setLevel, reset, play). */
  function create(host, opts) {
    opts = opts || {};
    var canvas = document.createElement('canvas');
    canvas.className = 'm3-canvas m3-canvas--platform';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    var g = canvas.getContext('2d');
    if (!g) return null;
    var level = null, cols = 1, rows = 1;
    var state = {x: 0, y: 0, dir: RIGHT};
    var taken = {}, bubbles = {}, orbs = {};
    var foes = [];
    var bursts = [];
    var pose = {x: 0, y: 0, dir: RIGHT, lift: 0, happy: false, act: 'idle', k: 0, oops: false};
    var camX = 0;
    var anim = null, queue = [], cb = null, frames = 0, running = false, raf = 0, last = 0, t = 0;
    var speed = opts.fast ? 4 : 1;
    var dpr = Math.min(root.devicePixelRatio || 1, 1.5);
    var L = {tw: 56, ox: 0, oy: 0};

    function resize() {
      var w = host.clientWidth || 800, h = host.clientHeight || 600;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      if (!level) return;
      var tw = Math.max(42, Math.min(78, Math.floor((h - 48) / Math.max(rows, 4))));
      L.tw = tw;
      L.oy = Math.round((h - rows * tw) / 2 + tw * 0.15);
      followCam(true);
    }

    function followCam(snapNow) {
      var w = canvas.width / dpr;
      var tw = L.tw;
      var world = cols * tw;
      var target = pose.x * tw - w * 0.38;
      var max = Math.max(0, world - w + tw);
      if (world <= w - 24) target = -(w - world) / 2;
      else target = Math.max(-tw * 0.4, Math.min(max, target));
      camX = snapNow ? target : camX + (target - camX) * 0.14;
      L.ox = Math.round(-camX);
    }

    function puff(x, y, tw, frozen, kind) {
      g.save();
      g.translate(x, y + Math.sin(t * 3) * tw * 0.03);
      var fill = frozen ? '#C9F3FF' : (kind === 'crab' ? '#FF8A7A' : (kind === 'glow' ? '#FFE86B' : '#F4E4C8'));
      g.fillStyle = 'rgba(62,37,73,0.14)';
      g.beginPath(); g.ellipse(0, tw * 0.2, tw * 0.22, tw * 0.06, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = fill;
      g.strokeStyle = '#3E2549';
      g.lineWidth = Math.max(2, tw * 0.05);
      g.beginPath();
      g.ellipse(0, 0, tw * 0.3, tw * 0.24, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();
      if (kind === 'crab') {
        g.fillStyle = '#FF8A7A';
        g.beginPath(); g.ellipse(-tw * 0.32, tw * 0.02, tw * 0.1, tw * 0.07, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.ellipse(tw * 0.32, tw * 0.02, tw * 0.1, tw * 0.07, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      g.fillStyle = '#FFFFFF';
      g.beginPath(); g.arc(-tw * 0.09, -tw * 0.05, tw * 0.055, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(tw * 0.09, -tw * 0.05, tw * 0.055, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3E2549';
      g.beginPath(); g.arc(-tw * 0.08, -tw * 0.04, tw * 0.03, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(tw * 0.1, -tw * 0.04, tw * 0.03, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#FF8A7A';
      g.beginPath(); g.arc(0, tw * 0.05, tw * 0.08, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      if (frozen) {
        g.strokeStyle = 'rgba(90, 180, 220, 0.95)';
        g.lineWidth = Math.max(2, tw * 0.04);
        g.beginPath(); g.ellipse(0, 0, tw * 0.36, tw * 0.3, 0, 0, Math.PI * 2); g.stroke();
      }
      g.restore();
    }

    function drawBot(x, y, dir, lift, happy, act, k, oops) {
      var tw = L.tw;
      var px = L.ox + (x + 0.5) * tw;
      var py = L.oy + (y + 0.92) * tw - (lift || 0) * tw;
      var run = act === 'move' || act === 'fall' ? Math.sin((k || 0) * Math.PI * 4) : 0;
      var jump = act === 'jump';
      var land = act === 'land' ? Math.sin((k || 0) * Math.PI) : 0;
      g.save();
      g.translate(px, py);
      g.scale(dir === LEFT ? -1 : 1, 1);
      g.fillStyle = 'rgba(62,37,73,0.16)';
      g.beginPath(); g.ellipse(0, tw * 0.04, tw * 0.28, tw * 0.07, 0, 0, Math.PI * 2); g.fill();
      var squash = land * 0.12 + (jump ? -0.06 : 0);
      g.scale(1 + squash, 1 - squash);
      g.fillStyle = '#FF8A7A';
      g.beginPath(); g.ellipse(-tw * 0.12, -tw * 0.02 + run * tw * 0.04, tw * 0.09, tw * 0.06, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(tw * 0.12, -tw * 0.02 - run * tw * 0.04, tw * 0.09, tw * 0.06, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FF6F5C';
      g.strokeStyle = '#3E2549';
      g.lineWidth = Math.max(2, tw * 0.045);
      g.beginPath();
      g.moveTo(-tw * 0.22, -tw * 0.12);
      g.quadraticCurveTo(-tw * 0.26, -tw * 0.42, 0, -tw * 0.46);
      g.quadraticCurveTo(tw * 0.26, -tw * 0.42, tw * 0.22, -tw * 0.12);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#1DB7A6';
      g.beginPath(); g.ellipse(tw * 0.2, -tw * 0.28, tw * 0.07, tw * 0.1, 0.4, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#FFF6E6';
      g.beginPath(); g.ellipse(0, -tw * 0.62, tw * 0.28, tw * 0.24, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#FF8A7A';
      g.beginPath(); g.ellipse(-tw * 0.26, -tw * 0.6, tw * 0.07, tw * 0.08, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1D4A53';
      g.beginPath(); g.ellipse(tw * 0.04, -tw * 0.62, tw * 0.16, tw * 0.12, 0, 0, Math.PI * 2); g.fill();
      var blink = (Math.sin(t * 0.7) > 0.96) ? 0.012 : 0.035;
      g.fillStyle = '#8AF3E3';
      g.beginPath(); g.arc(tw * 0.0, -tw * 0.62, tw * blink, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(tw * 0.1, -tw * 0.62, tw * blink, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255, 160, 170, 0.7)';
      g.beginPath(); g.ellipse(-tw * 0.12, -tw * 0.54, tw * 0.05, tw * 0.03, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3E2549';
      g.beginPath(); g.moveTo(0, -tw * 0.84); g.lineTo(0, -tw * 0.96); g.stroke();
      g.fillStyle = '#FFC83D';
      g.beginPath(); g.arc(0, -tw * 1.0, tw * 0.055, 0, Math.PI * 2); g.fill(); g.stroke();
      if (happy) {
        g.fillStyle = '#FF6F5C';
        g.beginPath(); g.arc(tw * 0.18, -tw * 0.78, tw * 0.04, 0, Math.PI * 2); g.fill();
      }
      if (oops) {
        g.strokeStyle = '#3E2549';
        g.beginPath(); g.arc(tw * 0.05, -tw * 0.5, tw * 0.06, 1.1 * Math.PI, 1.9 * Math.PI); g.stroke();
      }
      g.restore();
    }

    function hill(w, h, y, color, shift, amp) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h);
      for (var x = 0; x <= w + 40; x += 28) {
        g.lineTo(x, y + Math.sin((x + shift) * 0.012) * (amp || 18) + Math.sin((x + shift) * 0.03) * 6);
      }
      g.lineTo(w, h); g.closePath(); g.fill();
    }

    function cloudBlob(cx, cy, s) {
      g.beginPath(); g.ellipse(cx, cy, 46 * s, 16 * s, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx + 28 * s, cy + 4 * s, 30 * s, 12 * s, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx - 22 * s, cy + 5 * s, 24 * s, 11 * s, 0, 0, Math.PI * 2); g.fill();
    }

    function draw() {
      if (!level) return;
      var w = canvas.width / dpr, h = canvas.height / dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#5BB4EA');
      sky.addColorStop(0.38, '#9FDBF6');
      sky.addColorStop(0.72, '#D8F3C8');
      sky.addColorStop(1, '#F8E7B0');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255, 224, 138, 0.35)';
      g.beginPath(); g.arc(w * 0.86, h * 0.16, 52, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FFE08A';
      g.beginPath(); g.arc(w * 0.86, h * 0.16, 34, 0, Math.PI * 2); g.fill();
      hill(w, h, h * 0.52, '#8FCBD8', camX * 0.08, 22);
      hill(w, h, h * 0.62, '#B7E3C4', camX * 0.16, 18);
      hill(w, h, h * 0.74, '#7FBF78', camX * 0.34, 14);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (var fc = 0; fc < 4; fc++) {
        var fx0 = ((fc * 280 - camX * 0.12) % (w + 200) + w + 200) % (w + 200) - 50;
        cloudBlob(fx0, 36 + (fc % 2) * 22, 0.7);
      }
      g.fillStyle = 'rgba(255,255,255,0.92)';
      for (var c = 0; c < 6; c++) {
        var cx = ((c * 220 - camX * 0.28) % (w + 160) + w + 160) % (w + 160) - 40;
        var cy = 58 + (c % 3) * 26 + Math.sin(t * 0.6 + c) * 3;
        cloudBlob(cx, cy, 1);
      }
      var tw = L.tw;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var ch = level.map[y].charAt(x);
          var px = L.ox + x * tw, py = L.oy + y * tw;
          if (ch === '#') {
            g.fillStyle = 'rgba(62,37,73,0.12)';
            g.fillRect(px + 6, py + tw * 0.92, tw - 8, tw * 0.1);
            g.fillStyle = '#B56A38';
            g.beginPath();
            g.moveTo(px + 3, py + tw * 0.38);
            g.lineTo(px + tw - 3, py + tw * 0.38);
            g.lineTo(px + tw - 1, py + tw);
            g.lineTo(px + 1, py + tw);
            g.closePath(); g.fill();
            g.fillStyle = '#C9844A';
            g.fillRect(px + 8, py + tw * 0.5, tw * 0.18, tw * 0.28);
            g.fillStyle = '#6FBF68';
            g.beginPath();
            g.moveTo(px, py + tw * 0.44);
            g.quadraticCurveTo(px + tw * 0.5, py + tw * 0.08, px + tw, py + tw * 0.44);
            g.lineTo(px + tw, py + tw * 0.54);
            g.lineTo(px, py + tw * 0.54);
            g.closePath(); g.fill();
            g.fillStyle = '#A6E584';
            g.fillRect(px + 5, py + tw * 0.36, tw - 10, tw * 0.09);
            g.fillStyle = '#5EAE58';
            g.beginPath(); g.ellipse(px + tw * 0.22, py + tw * 0.34, tw * 0.08, tw * 0.05, 0, 0, Math.PI * 2); g.fill();
            g.beginPath(); g.ellipse(px + tw * 0.7, py + tw * 0.33, tw * 0.07, tw * 0.045, 0, 0, Math.PI * 2); g.fill();
          }
        }
      }
      (level.stars || []).forEach(function(s) {
        if (taken[s[0] + ',' + s[1]]) return;
        var sx = L.ox + (s[0] + 0.5) * tw, sy = L.oy + (s[1] + 0.45) * tw + Math.sin(t * 3) * 3;
        g.fillStyle = '#FFC83D';
        g.strokeStyle = '#3E2549'; g.lineWidth = 2;
        g.beginPath();
        for (var i = 0; i < 5; i++) {
          var a = -Math.PI / 2 + i * 2 * Math.PI / 5;
          var b = a + Math.PI / 5;
          g.lineTo(sx + Math.cos(a) * tw * 0.22, sy + Math.sin(a) * tw * 0.22);
          g.lineTo(sx + Math.cos(b) * tw * 0.1, sy + Math.sin(b) * tw * 0.1);
        }
        g.closePath(); g.fill(); g.stroke();
      });
      (level.bubbles || []).forEach(function(b) {
        if (bubbles[b[0] + ',' + b[1]]) return;
        var bx = L.ox + (b[0] + 0.5) * tw, by = L.oy + (b[1] + 0.4) * tw + Math.sin(t * 2.4) * 4;
        g.fillStyle = 'rgba(140, 220, 255, 0.85)';
        g.strokeStyle = '#3E2549'; g.lineWidth = 2;
        g.beginPath(); g.arc(bx, by, tw * 0.18, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#FFFFFF';
        g.beginPath(); g.arc(bx - tw * 0.05, by - tw * 0.05, tw * 0.05, 0, Math.PI * 2); g.fill();
      });
      (level.orbs || []).forEach(function(b) {
        if (orbs[b[0] + ',' + b[1]]) return;
        var ox = L.ox + (b[0] + 0.5) * tw, oy = L.oy + (b[1] + 0.4) * tw + Math.sin(t * 2.8) * 4;
        g.fillStyle = 'rgba(255, 138, 212, 0.92)';
        g.strokeStyle = '#3E2549'; g.lineWidth = 2;
        g.beginPath(); g.arc(ox, oy, tw * 0.18, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#FFFFFF';
        g.beginPath(); g.arc(ox - tw * 0.05, oy - tw * 0.05, tw * 0.05, 0, Math.PI * 2); g.fill();
      });
      (foes || []).forEach(function(f) {
        if (f.gone) return;
        puff(L.ox + (f.x + 0.5) * tw, L.oy + (f.y + 0.62) * tw, tw, f.frozen, f.kind);
      });
      bursts.forEach(function(p) {
        g.globalAlpha = Math.max(0, p.life);
        g.fillStyle = p.c;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
      });
      if (level.goal) {
        var fx = L.ox + (level.goal[0] + 0.5) * tw, fy = L.oy + (level.goal[1] + 0.18) * tw;
        g.strokeStyle = '#3E2549'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy + tw * 0.78); g.stroke();
        g.fillStyle = '#FF6F5C';
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + tw * 0.4 + Math.sin(t * 5) * 2, fy + tw * 0.14); g.lineTo(fx, fy + tw * 0.28); g.closePath(); g.fill();
      }
      drawBot(pose.x, pose.y, pose.dir, pose.lift, pose.happy, pose.act, pose.k, pose.oops);
    }

    function finishClip() {
      if (!anim) return;
      state = {x: anim.ev.to.x, y: anim.ev.to.y, dir: anim.ev.to.dir};
      pose = {x: state.x, y: state.y, dir: state.dir, lift: 0, happy: anim.ev.type === 'done',
        act: anim.ev.type === 'jump' ? 'land' : 'idle', k: 1, oops: anim.ev.type === 'bump' || anim.ev.type === 'splash'};
      if (anim.ev.type === 'pickup' && anim.ev.star) taken[anim.ev.star[0] + ',' + anim.ev.star[1]] = 1;
      if (anim.ev.bubble) bubbles[anim.ev.bubble[0] + ',' + anim.ev.bubble[1]] = 1;
      if (anim.ev.orb) orbs[anim.ev.orb[0] + ',' + anim.ev.orb[1]] = 1;
      if (anim.ev.foes) foes = anim.ev.foes;
      if (anim.ev.type === 'pop' && anim.ev.at) {
        var tw = L.tw;
        var bx = L.ox + (anim.ev.at[0] + 0.5) * tw, by = L.oy + (anim.ev.at[1] + 0.5) * tw;
        var cols = ['#FF8AD4', '#8AD8FF', '#FFE08A', '#FFFFFF', '#C9F3FF'];
        for (var i = 0; i < 16; i++) {
          bursts.push({x: bx, y: by, r: 3 + (i % 4), c: cols[i % cols.length],
            vx: Math.cos(i) * 40, vy: -30 - (i % 5) * 8, life: 1});
        }
      }
      if (cb && cb.onStep) cb.onStep(anim.ev);
      anim = null;
    }

    function nextClip() {
      if (!queue.length) {
        var done = cb; cb = null;
        if (done && done.onDone) done.onDone();
        return;
      }
      var ev = queue.shift();
      var dur = ev.type === 'turn' ? 0.22 : (ev.type === 'jump' ? 0.42 : (ev.type === 'done' ? 0.7 : (ev.type === 'pop' ? 0.5 : 0.32)));
      anim = {ev: ev, t: 0, dur: dur / speed};
    }

    function frame(now) {
      if (!running) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      t += dt;
      if (anim) {
        anim.t += dt;
        var k = Math.min(1, anim.t / anim.dur);
        var a = anim.ev.from || snap(state), b = anim.ev.to || a;
        pose.x = a.x + (b.x - a.x) * k;
        pose.y = a.y + (b.y - a.y) * k;
        pose.dir = b.dir;
        pose.lift = anim.ev.type === 'jump' ? Math.sin(k * Math.PI) * 0.55 : 0;
        pose.happy = anim.ev.type === 'done' || anim.ev.type === 'freeze' || anim.ev.type === 'pop';
        pose.act = anim.ev.type;
        pose.k = k;
        pose.oops = anim.ev.type === 'bump' || anim.ev.type === 'splash';
        if (anim.t >= anim.dur) { finishClip(); nextClip(); }
      } else {
        pose.lift = Math.sin(t * 2.2) * 0.03;
        pose.act = pose.happy ? 'done' : 'idle';
      }
      bursts.forEach(function(p) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 50 * dt; p.life -= dt * 1.4;
      });
      bursts = bursts.filter(function(p) { return p.life > 0; });
      followCam(false);
      draw();
      frames++;
      raf = root.requestAnimationFrame(frame);
    }

    function start() { if (running) return; running = true; last = 0; raf = root.requestAnimationFrame(frame); }
    function stop() { running = false; if (raf) root.cancelAnimationFrame(raf); raf = 0; }
    function onVis() { if (document.hidden) stop(); else start(); }
    document.addEventListener('visibilitychange', onVis);
    root.addEventListener('resize', resize);
    if (!document.hidden) start();

    function reset() {
      anim = null; queue = []; cb = null; taken = {}; bubbles = {}; orbs = {}; bursts = [];
      if (!level) return;
      state = {x: level.start[0], y: level.start[1], dir: level.start[2]};
      pose = {x: state.x, y: state.y, dir: state.dir, lift: 0, happy: false, act: 'idle', k: 0, oops: false};
      foes = Foes ? Foes.startFoes(level) : [];
      followCam(true);
    }

    resize();
    return {
      mode: 'platform',
      setLevel: function(lv) {
        level = lv;
        cols = colsOf(lv); rows = rowsOf(lv).length;
        resize();
        reset();
      },
      reset: reset,
      play: function(events, c) { reset(); queue = (events || []).slice(); cb = c || {}; nextClip(); },
      busy: function() { return !!anim; },
      hold: function() {},
      release: function() {},
      setFast: function(on) { speed = on ? 4 : 1; },
      debug: function() {
        return {mode: 'platform', frames: frames, running: running, anim: anim ? anim.ev.type : null,
          look: level ? level.theme : null, cell: {x: state.x, y: state.y, dir: state.dir, h: 0},
          stars: (level && level.stars ? level.stars.filter(function(s) { return !taken[s[0] + ',' + s[1]]; }).length : 0)};
      },
      destroy: function() {
        stop();
        document.removeEventListener('visibilitychange', onVis);
        root.removeEventListener('resize', resize);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  var api = {
    BLOCKS: BLOCKS,
    CONTAINERS: CONTAINERS,
    LIMITS: LIMITS,
    LEVELS: [],
    SECTIONS: [],
    clone: clone,
    countBlocks: countBlocks,
    maxDepth: maxDepth,
    startState: startState,
    act: act,
    stateKey: stateKey,
    isWin: isWin,
    runFrom: runFrom,
    simulate: simulate,
    describe: describe,
    standing: standing,
    create: create
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ThinkaQuestPlatform = api;
})(typeof window !== 'undefined' ? window : globalThis);
