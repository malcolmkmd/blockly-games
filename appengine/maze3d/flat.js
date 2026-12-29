/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Bot's 3D Maze: the "simple view" for laptops without WebGL.
 * A 2.5D canvas drawing of the same levels with the same API as
 * Maze3DWorld (setLevel, reset, play, debug), so the game never shows a
 * blank screen: every level can still be played and won.
 */
(function(root) {
  'use strict';

  function clamp01(k) { return k < 0 ? 0 : (k > 1 ? 1 : k); }
  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

  function create(host, opts) {
    opts = opts || {};
    var canvas = document.createElement('canvas');
    canvas.className = 'm3-canvas m3-canvas--flat';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    var g = canvas.getContext('2d');
    if (!g) return null;
    var level = null, cols = 1, rows = 1;
    var state = {x: 0, y: 0, h: 0, dir: 0};
    var pose = {x: 0, y: 0, h: 0, dir: 0, lift: 0, squash: 0, lean: 0, happy: false, hidden: false};
    var taken = {}, bridgeUp = false, pressed = false;
    var anim = null, queue = [], cb = null, frames = 0, running = false, raf = 0, last = 0, t = 0;
    var speed = opts.fast ? 4 : 1;
    var hold = {type: null, held: false};
    var confetti = [];
    var dpr = Math.min(root.devicePixelRatio || 1, 1.5);
    var L = {tw: 60, td: 40, hp: 14, ox: 0, oy: 0};

    function resize() {
      var w = host.clientWidth || 800, h = host.clientHeight || 600;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      if (!level) return;
      var tw = Math.min((w * 0.84) / cols, (h * 0.8) / (rows * 0.66 + 0.9));
      L.tw = tw; L.td = tw * 0.66; L.hp = tw * 0.16;
      L.ox = (w - cols * tw) / 2;
      L.oy = (h - rows * L.td) / 2 + tw * 0.25;
    }

    function cell(x, y) {
      var row = level.map[y];
      var ch = row == null ? '' : row.charAt(x);
      if (!ch || ch === '.') {
        var br = bridgeUp && (level.bridge || []).some(function(c) { return c[0] === x && c[1] === y; });
        return br ? {kind: 'bridge', h: 0} : {kind: 'water', h: 0};
      }
      if (ch === '#') return {kind: 'tree', h: 2};
      return {kind: 'path', h: Number(ch) || 0};
    }

    function sx(x) { return L.ox + (x + 0.5) * L.tw; }
    function sy(y, h) { return L.oy + (y + 0.5) * L.td - (h || 0) * L.hp; }

    function roundRect(x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    }

    function drawTile(x, y, c) {
      var w = L.tw * 0.92, d = L.td * 0.92;
      var cx = sx(x), top = sy(y, c.h + 1) - d / 2;
      var depth = (c.h + 1) * L.hp + L.hp;
      var cap = c.kind === 'tree' ? '#8FD86E' : (c.kind === 'bridge' ? '#E7A967' : '#FFE6A6');
      var side = c.kind === 'tree' ? '#C08A56' : (c.kind === 'bridge' ? '#B97A45' : '#F2B85F');
      g.fillStyle = side;
      roundRect(cx - w / 2, top + d * 0.4, w, d * 0.6 + depth, 10);
      g.fill();
      g.fillStyle = cap;
      roundRect(cx - w / 2, top, w, d, 10);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      roundRect(cx - w * 0.33, top + d * 0.17, w * 0.66, d * 0.66, 8);
      g.fill();
      if (c.kind === 'tree') {
        var ty = top + d / 2;
        g.fillStyle = '#A86A3E';
        g.fillRect(cx - 3, ty - L.tw * 0.3, 6, L.tw * 0.3);
        g.fillStyle = '#2DBE8C';
        g.beginPath();
        g.arc(cx + Math.sin(t * 1.3 + x) * 1.5, ty - L.tw * 0.42, L.tw * 0.22, 0, Math.PI * 2);
        g.fill();
      }
    }

    function drawStar(x, y, h, s) {
      var cx = sx(x), cy = sy(y, h + 1) - L.tw * 0.3 + Math.sin(t * 2.2 + x) * 3;
      g.save();
      g.translate(cx, cy);
      g.scale(s, s);
      g.beginPath();
      for (var i = 0; i < 10; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 0.09 : 0.2) * L.tw;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = '#FFC83D';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#E2A21A';
      g.stroke();
      g.restore();
    }

    function drawBot() {
      if (pose.hidden) return;
      var cx = sx(pose.x), base = sy(pose.y, pose.h + 1) - pose.lift * L.tw;
      var s = L.tw / 70;
      g.save();
      g.translate(cx, base);
      g.fillStyle = 'rgba(122,74,32,0.18)';
      g.beginPath();
      g.ellipse(0, 4 + pose.lift * L.tw, 20 * s, 7 * s, 0, 0, Math.PI * 2);
      g.fill();
      // Direction arrow on the floor.
      g.fillStyle = 'rgba(29,183,166,0.85)';
      g.beginPath();
      var ax = DX[pose.dir] * 26 * s, ay = DY[pose.dir] * 16 * s + 4;
      g.arc(ax, ay + pose.lift * L.tw, 5 * s, 0, Math.PI * 2);
      g.fill();
      g.rotate(pose.lean);
      g.scale(1 + pose.squash * 0.5, 1 - pose.squash);
      g.fillStyle = '#C5467E';
      g.fillRect(-12 * s, -6 * s, 9 * s, 6 * s);
      g.fillRect(3 * s, -6 * s, 9 * s, 6 * s);
      g.fillStyle = '#FF6F5C';
      roundRect(-14 * s, -30 * s, 28 * s, 26 * s, 10 * s);
      g.fill();
      g.fillStyle = '#FFF6E6';
      roundRect(-20 * s, -58 * s, 40 * s, 30 * s, 12 * s);
      g.fill();
      g.strokeStyle = '#E8C79C';
      g.lineWidth = 2;
      g.stroke();
      if (pose.dir !== 0) {
        g.fillStyle = '#1D4A53';
        roundRect(-14 * s + DX[pose.dir] * 4 * s, -53 * s, 28 * s, 19 * s, 7 * s);
        g.fill();
        g.fillStyle = '#8AF3E3';
        var ex = DX[pose.dir] * 4 * s;
        if (pose.happy) {
          g.strokeStyle = '#8AF3E3';
          g.lineWidth = 2.5;
          g.beginPath(); g.arc(ex - 6 * s, -42 * s, 3 * s, Math.PI, 0); g.stroke();
          g.beginPath(); g.arc(ex + 6 * s, -42 * s, 3 * s, Math.PI, 0); g.stroke();
        } else {
          g.fillRect(ex - 8 * s, -47 * s, 4 * s, 6 * s);
          g.fillRect(ex + 4 * s, -47 * s, 4 * s, 6 * s);
        }
      }
      g.strokeStyle = '#4B2C60';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -58 * s); g.lineTo(0, -66 * s); g.stroke();
      g.fillStyle = '#FFC83D';
      g.beginPath(); g.arc(0, -68 * s, 4 * s, 0, Math.PI * 2); g.fill();
      g.restore();
    }

    function draw() {
      var w = canvas.width / dpr, h = canvas.height / dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#79D3DD';
      g.fillRect(0, h * 0.18, w, h);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (var i = 0; i < 14; i++) {
        var wxp = (i * 97 + t * 12) % w, wyp = h * 0.25 + ((i * 53) % (h * 0.7));
        g.fillRect(wxp, wyp, 22, 3);
      }
      if (!level) return;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var c = cell(x, y);
          if (c.kind !== 'water') drawTile(x, y, c);
        }
        (level.rocks || []).forEach(function(r) {
          if (r[1] !== y) return;
          var hh = cell(r[0], r[1]).h;
          g.fillStyle = '#B7A6CB';
          g.beginPath();
          g.ellipse(sx(r[0]), sy(r[1], hh + 1) - L.tw * 0.08, L.tw * 0.22, L.tw * 0.15, 0, 0, Math.PI * 2);
          g.fill();
        });
        if (level.switchAt && level.switchAt[1] === y) {
          g.fillStyle = '#C5467E';
          g.beginPath();
          g.ellipse(sx(level.switchAt[0]), sy(y, 1) - (pressed ? 0 : 3), L.tw * 0.18, L.tw * 0.1, 0, 0, Math.PI * 2);
          g.fill();
        }
        if (level.goal[1] === y) {
          var gx = sx(level.goal[0]) + L.tw * 0.2, gy = sy(y, cell(level.goal[0], y).h + 1);
          g.strokeStyle = '#4B2C60'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx, gy - L.tw * 0.7); g.stroke();
          g.fillStyle = '#FF6F5C';
          g.beginPath(); g.moveTo(gx, gy - L.tw * 0.7); g.lineTo(gx + L.tw * 0.3 + Math.sin(t * 5) * 2, gy - L.tw * 0.6); g.lineTo(gx, gy - L.tw * 0.5); g.fill();
        }
        (level.stars || []).forEach(function(st) {
          if (st[1] !== y || taken[st[0] + ',' + st[1]] === 1) return;
          var k = taken[st[0] + ',' + st[1]] || 0;
          drawStar(st[0], st[1], cell(st[0], st[1]).h, 1 - k);
        });
        if (Math.round(pose.y) === y) drawBot();
      }
      confetti.forEach(function(p) {
        g.fillStyle = p.c;
        g.fillRect(p.x, p.y, 7, 5);
      });
    }

    function durFor(ev) {
      return ({move: 0.46, turn: 0.32, jump: 0.7, bump: 0.62, teeter: 1.0, splash: 1.1, shrug: 0.6,
        pickup: 0.62, press: 0.95, done: 1.6}[ev.type] || 0.4) / speed;
    }

    function applyClip(a) {
      var ev = a.ev, k = clamp01(a.t / a.dur), f = ev.from, to = ev.to;
      pose.x = f.x; pose.y = f.y; pose.h = f.h; pose.dir = f.dir; pose.lift = 0; pose.squash = 0; pose.lean = 0;
      if (ev.type === 'move') {
        var e = ease(k);
        pose.x = lerp(f.x, to.x, e); pose.y = lerp(f.y, to.y, e); pose.h = lerp(f.h, to.h, e);
        pose.lift = Math.abs(Math.sin(k * Math.PI * 2)) * 0.06;
      } else if (ev.type === 'turn') {
        pose.dir = k < 0.5 ? f.dir : to.dir;
        pose.lift = Math.sin(k * Math.PI) * 0.05;
      } else if (ev.type === 'jump' || ev.type === 'splash') {
        var air = clamp01((k - 0.15) / 0.7);
        pose.x = lerp(f.x, to.x, air); pose.y = lerp(f.y, to.y, air);
        pose.h = lerp(f.h, ev.type === 'splash' ? -2 : to.h, air);
        pose.lift = Math.sin(air * Math.PI) * 0.6;
        pose.squash = k < 0.15 ? 0.2 * (k / 0.15) : (k > 0.85 ? 0.2 * Math.sin((k - 0.85) / 0.15 * Math.PI) : -0.08);
        if (ev.type === 'splash' && k > 0.95) { pose.x = f.x; pose.y = f.y; pose.h = f.h; pose.lift = 0; }
        if (hold.type === ev.type && !hold.held && k >= 0.48) { hold.held = true; a.frozen = true; }
      } else if (ev.type === 'bump') {
        var out = k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7;
        pose.x = f.x + DX[f.dir] * 0.22 * out; pose.y = f.y + DY[f.dir] * 0.22 * out;
        pose.lean = k > 0.3 ? Math.sin(k * 40) * 0.12 * (1 - k) : 0;
      } else if (ev.type === 'teeter') {
        pose.x = f.x + DX[f.dir] * 0.18 * Math.sin(k * Math.PI);
        pose.y = f.y + DY[f.dir] * 0.18 * Math.sin(k * Math.PI);
        pose.lean = Math.sin(k * 30) * 0.12 * Math.sin(k * Math.PI);
      } else if (ev.type === 'shrug') {
        pose.lean = Math.sin(k * Math.PI * 2) * 0.1;
      } else if (ev.type === 'pickup') {
        pose.squash = Math.sin(clamp01(k / 0.4) * Math.PI) * 0.12;
        taken[ev.star[0] + ',' + ev.star[1]] = k >= 0.85 ? 1 : clamp01((k - 0.25) / 0.6) * 0.9;
      } else if (ev.type === 'press') {
        pose.lift = Math.sin(clamp01(k / 0.35) * Math.PI) * 0.15;
        if (k > 0.35) { pressed = true; if (ev.bridge && ev.bridge.length) bridgeUp = true; }
      } else if (ev.type === 'done') {
        pose.happy = true;
        pose.lift = Math.sin(clamp01(k / 0.35) * Math.PI) * 0.3 + Math.sin(clamp01((k - 0.4) / 0.45) * Math.PI) * 0.4;
        pose.dir = [0, 1, 2, 3][(f.dir + Math.floor(clamp01((k - 0.4) / 0.45) * 4)) % 4];
        if (!a.fx) {
          a.fx = true;
          for (var i = 0; i < 50; i++) {
            confetti.push({x: sx(f.x), y: sy(f.y, f.h + 1) - L.tw * 0.8, vx: (Math.random() - 0.5) * 300,
              vy: -150 - Math.random() * 220, life: 1.4, c: ['#FF6F5C', '#1DB7A6', '#FFC83D', '#C5467E'][i % 4]});
          }
        }
      }
    }

    function finishClip(a) {
      var ev = a.ev;
      var keep = ev.type === 'splash' || ev.type === 'bump' || ev.type === 'teeter' || ev.type === 'shrug';
      var s = keep ? ev.from : ev.to;
      state = {x: s.x, y: s.y, h: s.h, dir: s.dir};
      pose.x = s.x; pose.y = s.y; pose.h = s.h; pose.dir = s.dir; pose.lift = 0; pose.squash = 0; pose.lean = 0;
    }

    function nextClip() {
      if (!queue.length) {
        anim = null;
        var c = cb; cb = null;
        if (c && c.onDone) { try { c.onDone(); } catch (e) { if (root.console) console.error(e); } }
        return;
      }
      var ev = queue.shift();
      anim = {ev: ev, t: 0, dur: durFor(ev)};
      if (cb && cb.onStep) { try { cb.onStep(ev); } catch (e) { if (root.console) console.error(e); } }
    }

    function frame(now) {
      raf = 0;
      if (!running) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      t += dt;
      if (anim) {
        if (!anim.frozen) anim.t += dt;
        applyClip(anim);
        if (!anim.frozen && anim.t >= anim.dur) { finishClip(anim); nextClip(); }
      } else {
        pose.squash = Math.sin(t * 2.3) * 0.015;
      }
      confetti = confetti.filter(function(p) {
        p.life -= dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        return p.life > 0;
      });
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
      anim = null; queue = []; cb = null; hold.held = false;
      if (!level) return;
      taken = {}; bridgeUp = false; pressed = false; confetti = [];
      state = {x: level.start[0], y: level.start[1], dir: level.start[2], h: cell(level.start[0], level.start[1]).h};
      pose = {x: state.x, y: state.y, h: state.h, dir: state.dir, lift: 0, squash: 0, lean: 0, happy: false, hidden: false};
    }

    return {
      mode: 'flat',
      setLevel: function(lv) {
        level = lv;
        var d = root.Maze3DLevels.describe(lv);
        cols = d.cols; rows = d.rows;
        resize();
        reset();
      },
      reset: reset,
      play: function(events, c) { reset(); queue = (events || []).slice(); cb = c || {}; nextClip(); },
      busy: function() { return !!anim; },
      hold: function(type) { hold.type = type || null; hold.held = false; },
      release: function() { hold.type = null; hold.held = false; if (anim) anim.frozen = false; },
      setFast: function(on) { speed = on ? 4 : 1; },
      sample: function() {
        draw();
        var seen = {};
        for (var i = 0; i < 9; i++) {
          for (var j = 0; j < 9; j++) {
            var d = g.getImageData(Math.floor(canvas.width * (i + 0.5) / 9), Math.floor(canvas.height * (j + 0.5) / 9), 1, 1).data;
            seen[(d[0] >> 4) + ',' + (d[1] >> 4) + ',' + (d[2] >> 4) + ',' + (d[3] >> 6)] = 1;
          }
        }
        return Object.keys(seen).length;
      },
      debug: function() {
        return {mode: 'flat', frames: frames, running: running, anim: anim ? anim.ev.type : null,
          progress: anim ? Math.min(1, anim.t / anim.dur) : 0, held: hold.held,
          cell: {x: state.x, y: state.y, dir: state.dir, h: state.h}, bridgeUp: bridgeUp,
          stars: (level && level.stars ? level.stars.filter(function(s) { return taken[s[0] + ',' + s[1]] !== 1; }).length : 0)};
      },
      destroy: function() {
        stop();
        document.removeEventListener('visibilitychange', onVis);
        root.removeEventListener('resize', resize);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  root.Maze3DFlat = {create: create};
})(window);
