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
    repeat: {label: 'Repeat', icon: '🔁', cat: 'loop'}
  };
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
    return {x: lv.start[0], y: lv.start[1], dir: lv.start[2], h: 0, stars: stars, bridgeUp: false, key: false};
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
      return {ok: false, st: {x: st.x, y: y, dir: st.dir, h: 0, stars: st.stars, bridgeUp: false, key: false}, fell: fell};
    }
    return {ok: true, st: {x: st.x, y: y, dir: st.dir, h: 0, stars: st.stars, bridgeUp: false, key: false}, fell: fell};
  }

  function snap(st) { return {x: st.x, y: st.y, h: 0, dir: st.dir}; }

  function no(reason, tip, event) {
    return {ok: false, reason: reason, tip: tip, event: event};
  }

  function go(st, event) {
    return {ok: true, st: st, event: event};
  }

  /**
   * One block. Returns {ok, st, event, reason, tip}.
   */
  function act(lv, st, type) {
    var from = snap(st);
    var dx = st.dir === LEFT ? -1 : 1;
    if (type === 'left' || type === 'right') {
      // Side view: Turn left faces left, Turn right faces right. One tap
      // turns Thinka Bot around, with no compass to learn.
      var nextDir = type === 'left' ? LEFT : RIGHT;
      return go({x: st.x, y: st.y, dir: nextDir, h: 0, stars: st.stars, bridgeUp: false, key: false},
        {type: 'turn', side: type, from: from, to: {x: st.x, y: st.y, h: 0, dir: nextDir}});
    }
    if (type === 'forward') {
      var nx = st.x + dx, ny = st.y;
      if (!air(lv, nx, ny) || solid(lv, nx, ny)) {
        return no('Thinka Bot bumped a wall.', 'Turn around, or jump onto the next step.',
          {type: 'bump', from: from, to: from, toward: [nx, ny]});
      }
      var walked = fall(lv, {x: nx, y: ny, dir: st.dir, stars: st.stars});
      if (!walked.ok) {
        return no('Thinka Bot fell off the path.', 'Stay on the platforms.',
          {type: 'splash', from: from, to: snap(walked.st)});
      }
      return go(walked.st, {type: walked.fell ? 'fall' : 'move', from: from, to: snap(walked.st)});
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
      var jumped = fall(lv, {x: landX, y: landY, dir: st.dir, stars: st.stars});
      if (!jumped.ok) {
        return no('That jump misses the platform.', 'Jump onto a platform, not past it.',
          {type: 'splash', from: from, to: snap(jumped.st)});
      }
      return go(jumped.st, {type: 'jump', from: from, to: snap(jumped.st)});
    }
    if (type === 'pickup') {
      var k = st.x + ',' + st.y;
      if (!st.stars[k]) return no('There is no star here.', 'Stand on a star, then Pick up.', {type: 'shrug', from: from, to: from});
      var left = {};
      for (var s in st.stars) if (s !== k) left[s] = true;
      return go({x: st.x, y: st.y, dir: st.dir, h: 0, stars: left, bridgeUp: false, key: false},
        {type: 'pickup', star: [st.x, st.y], from: from, to: from});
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
    var taken = {};
    var pose = {x: 0, y: 0, dir: RIGHT, lift: 0, happy: false};
    var anim = null, queue = [], cb = null, frames = 0, running = false, raf = 0, last = 0, t = 0;
    var speed = opts.fast ? 4 : 1;
    var dpr = Math.min(root.devicePixelRatio || 1, 1.5);
    var L = {tw: 48, ox: 0, oy: 0};

    function resize() {
      var w = host.clientWidth || 800, h = host.clientHeight || 600;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      if (!level) return;
      var tw = Math.max(28, Math.min(64, Math.floor((w - 36) / cols), Math.floor((h - 36) / rows)));
      L.tw = tw;
      L.ox = Math.round((w - cols * tw) / 2);
      L.oy = Math.round((h - rows * tw) / 2);
    }

    function drawBot(x, y, dir, lift, happy) {
      var tw = L.tw;
      var px = L.ox + (x + 0.5) * tw;
      var py = L.oy + (y + 0.82) * tw - (lift || 0) * tw;
      g.save();
      g.translate(px, py);
      g.scale(dir === LEFT ? -1 : 1, 1);
      g.fillStyle = '#FFF6E6';
      g.strokeStyle = '#3E2549';
      g.lineWidth = Math.max(2, tw * 0.06);
      g.beginPath();
      g.ellipse(0, -tw * 0.22, tw * 0.26, tw * 0.28, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();
      g.beginPath();
      g.ellipse(0, -tw * 0.52, tw * 0.22, tw * 0.2, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();
      g.fillStyle = '#1D4A53';
      g.beginPath();
      g.ellipse(0, -tw * 0.52, tw * 0.14, tw * 0.11, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#8AF3E3';
      g.beginPath(); g.arc(-tw * 0.05, -tw * 0.52, tw * 0.03, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(tw * 0.05, -tw * 0.52, tw * 0.03, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FFC83D';
      g.beginPath(); g.arc(0, -tw * 0.76, tw * 0.055, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FF8A7A';
      g.fillRect(-tw * 0.16, -tw * 0.08, tw * 0.1, tw * 0.1);
      g.fillRect(tw * 0.06, -tw * 0.08, tw * 0.1, tw * 0.1);
      if (happy) {
        g.strokeStyle = '#FF6F5C';
        g.beginPath(); g.arc(0, -tw * 0.22, tw * 0.08, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      }
      g.restore();
    }

    function draw() {
      if (!level) return;
      var w = canvas.width / dpr, h = canvas.height / dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#9FDBF5');
      sky.addColorStop(0.55, '#D8F3C8');
      sky.addColorStop(1, '#F7E3A8');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.ellipse(w * 0.18, h * 0.16, 46, 18, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(w * 0.72, h * 0.12, 58, 20, 0, 0, Math.PI * 2); g.fill();
      var tw = L.tw;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var ch = level.map[y].charAt(x);
          var px = L.ox + x * tw, py = L.oy + y * tw;
          if (ch === '#') {
            g.fillStyle = '#C9844A';
            g.fillRect(px, py + tw * 0.28, tw, tw * 0.72);
            g.fillStyle = '#7ACB72';
            g.fillRect(px, py + tw * 0.18, tw, tw * 0.22);
            g.strokeStyle = '#3E2549';
            g.lineWidth = 2;
            g.strokeRect(px + 1, py + tw * 0.18, tw - 2, tw * 0.8);
          }
        }
      }
      (level.stars || []).forEach(function(s) {
        if (taken[s[0] + ',' + s[1]]) return;
        var cx = L.ox + (s[0] + 0.5) * tw, cy = L.oy + (s[1] + 0.45) * tw;
        g.fillStyle = '#FFC83D';
        g.beginPath();
        for (var i = 0; i < 5; i++) {
          var a = -Math.PI / 2 + i * 2 * Math.PI / 5;
          var b = a + Math.PI / 5;
          g.lineTo(cx + Math.cos(a) * tw * 0.22, cy + Math.sin(a) * tw * 0.22);
          g.lineTo(cx + Math.cos(b) * tw * 0.1, cy + Math.sin(b) * tw * 0.1);
        }
        g.closePath(); g.fill();
      });
      if (level.goal) {
        var fx = L.ox + (level.goal[0] + 0.5) * tw, fy = L.oy + (level.goal[1] + 0.2) * tw;
        g.strokeStyle = '#3E2549'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy + tw * 0.7); g.stroke();
        g.fillStyle = '#FF6F5C';
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + tw * 0.38, fy + tw * 0.14); g.lineTo(fx, fy + tw * 0.28); g.closePath(); g.fill();
      }
      drawBot(pose.x, pose.y, pose.dir, pose.lift, pose.happy);
    }

    function finishClip() {
      if (!anim) return;
      state = {x: anim.ev.to.x, y: anim.ev.to.y, dir: anim.ev.to.dir};
      pose = {x: state.x, y: state.y, dir: state.dir, lift: 0, happy: anim.ev.type === 'done'};
      if (anim.ev.type === 'pickup' && anim.ev.star) taken[anim.ev.star[0] + ',' + anim.ev.star[1]] = 1;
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
      anim = {ev: ev, t: 0, dur: (ev.type === 'turn' ? 0.18 : 0.28) / speed};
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
        pose.lift = anim.ev.type === 'jump' ? Math.sin(k * Math.PI) * 0.45 : 0;
        pose.happy = false;
        if (anim.t >= anim.dur) { finishClip(); nextClip(); }
      } else {
        pose.lift = Math.sin(t * 2.2) * 0.03;
      }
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
      anim = null; queue = []; cb = null; taken = {};
      if (!level) return;
      state = {x: level.start[0], y: level.start[1], dir: level.start[2]};
      pose = {x: state.x, y: state.y, dir: state.dir, lift: 0, happy: false};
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
