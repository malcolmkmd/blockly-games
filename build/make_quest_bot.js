#!/usr/bin/env node
/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Builds the 3D Thinka Bot model for Thinka Quest (Cycle 14):
 * appengine/maze3d/bot-model.js (window.Maze3DBotModel), loaded by
 * maze3d.html with a plain <script> so it works offline and from file://.
 *
 *   node build/make_quest_bot.js            write the model file
 *   node build/make_quest_bot.js --check    fail if the file is out of date
 *   node build/make_quest_bot.js --glb FILE also write a .glb (for viewers)
 *   (make quest-bot runs the first one)
 *
 * How the model is made: every part is a smooth signed-distance sculpt
 * (soft unions, a screen recessed into the head with a rounded lip, mitten
 * hands with a thumb, slipper feet, a vent with slots on the back), meshed
 * with surface nets on a fine grid, simplified with quadric edge collapse
 * (Garland–Heckbert) to a light triangle budget, put back exactly on the
 * sculpted surface, given exact SDF normals, and shaded with baked ambient
 * occlusion from the whole bot. Positions, normals and shade are stored
 * quantised (16-bit positions and normals, 8-bit shade) as base64.
 *
 * Proportions follow the reference turnaround
 * (thinka-gr49-shots/ref/quest-bot-turnaround.jpg); one unit is one
 * reference pixel times K, so Thinka Bot stands about 0.82 units tall.
 * The output is deterministic: the same source always gives the same file.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const OUT = path.join(__dirname, '..', 'appengine', 'maze3d', 'bot-model.js');
const K = 0.00145;
function px(v) { return v * K; }

// ---------- small SDF toolkit (distances in model units) ----------
function len2(x, y) { return Math.sqrt(x * x + y * y); }
function len3(x, y, z) { return Math.sqrt(x * x + y * y + z * z); }
function smin(a, b, k) { var h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function smax(a, b, k) { return -smin(-a, -b, k); }
function sdEllipsoid(x, y, z, rx, ry, rz) {
  var k0 = len3(x / rx, y / ry, z / rz), k1 = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 === 0 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
function sdRoundBox(x, y, z, bx, by, bz, r) {
  var qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r, qz = Math.abs(z) - bz + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
}
function sdRoundRect2(x, y, bx, by, r) {
  var qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r;
  return len2(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
/** A rounded cylinder along `axis` ('x' or 'y'): radius ra, half length hh, edge radius rb. */
function sdRoundCyl(r, h, ra, hh, rb) {
  var dx = r - ra + rb, dy = Math.abs(h) - hh + rb;
  return Math.min(Math.max(dx, dy), 0) + len2(Math.max(dx, 0), Math.max(dy, 0)) - rb;
}
function sdCapsule(x, y, z, ax, ay, az, bx, by, bz, r) {
  var pax = x - ax, pay = y - ay, paz = z - az, bax = bx - ax, bay = by - ay, baz = bz - az;
  var h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  return len3(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}
/** Round cone between two points with radii r1 (at a) and r2 (at b) (Inigo Quilez). */
function sdRoundCone(x, y, z, ax, ay, az, bx, by, bz, r1, r2) {
  var bax = bx - ax, bay = by - ay, baz = bz - az;
  var l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  var pax = x - ax, pay = y - ay, paz = z - az;
  var yy = pax * bax + pay * bay + paz * baz, zz = yy - l2;
  var qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
  var x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2;
  var k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
}

// ---------- the parts (rest pose, model space: feet on y = 0, facing +z) ----------
var HEAD = {cy: px(635 - 259), w: px(150), h: px(119), dFront: px(96), dBack: px(114), nFront: 2.9, nSide: 2.6};
// The visor sits in a shallow seat in the cream head and bulges out like a dome.
var SCREEN = {cy: px(-2), w: px(116), h: px(81), r: px(60), depth: px(5.5), lip: px(6), fillet: px(3), bulge: px(30)};
var NECK_Y = px(635 - 370);       // the head pivot (bottom of the head, top of the body)
var HIP_Y = px(635 - 528);
var SHOULDER = {x: px(84), y: px(635 - 386), z: px(2)};
var LEG_X = px(56);

/** The head shell without the screen: a soft TV shape (rounder at the back). */
function headShell(x, y, z) {
  var a = HEAD.w, b = HEAD.h * (y > 0 ? 1.0 : 0.97);
  var n = HEAD.nFront;
  var q = Math.pow(Math.pow(Math.abs(x) / a, n) + Math.pow(Math.abs(y) / b, n), 1 / n);
  var c = z > 0 ? HEAD.dFront : HEAD.dBack, m = z > 0 ? HEAD.nSide : 2.2;
  var r = Math.pow(Math.pow(q, m) + Math.pow(Math.abs(z) / c, m), 1 / m);
  return (r - 1) * Math.min(a, b, c) * 0.92;
}
function screenRect(x, y) { return sdRoundRect2(x, y - SCREEN.cy, SCREEN.w, SCREEN.h, SCREEN.r); }
/** The head in head space (origin at the head's centre). */
function headSdf(x, y, z) {
  var shell = headShell(x, y, z);
  if (z < 0) return shell;
  // A shallow seat for the visor: a rounded lip outside, a small fillet inside.
  var cut = smax(screenRect(x, y), -(shell + SCREEN.depth), SCREEN.fillet);
  return smax(shell, -cut, SCREEN.lip);
}
function earSdf(x, y, z) {
  // A coral disc on each side (axis x), a little behind the middle.
  var ex = Math.abs(x) - (HEAD.w + px(1)), ey = y - px(-10), ez = z - px(-14);
  return sdRoundCyl(len2(ey, ez), ex, px(38), px(15), px(13));
}
function antennaSdf(x, y, z) {
  // Antenna space: origin on the top of the head.
  var stem = sdRoundCone(x, y, z, 0, -px(6), 0, 0, px(34), 0, px(11), px(5.5));
  var ball = len3(x, y - px(50), z) - px(20);
  var base = sdEllipsoid(x, y + px(2), z, px(19), px(8), px(19));
  return smin(smin(stem, ball, px(8)), base, px(10));
}
function ventSdf(x, y, z) {
  // Vent space: origin on the back of the head; the plate faces -z.
  var plate = sdRoundBox(x, y, z, px(36), px(25), px(9), px(10));
  var slots = 1e9;
  for (var i = -1; i <= 1; i++) slots = Math.min(slots, sdRoundBox(x, y - i * px(12.5), z + px(9), px(24), px(3.6), px(5), px(3.5)));
  return smax(plate, -slots, px(2));
}
function torsoSdf(x, y, z) {
  // A soft rounded box (Cycle 15: less egg-shaped): shoulders almost as broad
  // as the tummy, straighter sides, so the arms meet the body at the shoulders.
  var cy = px(178), b = px(90), t = Math.max(-1, Math.min(1, (y - cy) / b));
  var a = px(95) - px(4) * t, c = px(80) + px(3) * (1 - t * t), n = 3.0;
  var zz = z - px(4) - px(5) * Math.max(0, -t);   // the tummy sits a little forward
  var q = Math.pow(Math.pow(Math.abs(x) / a, n) + Math.pow(Math.abs(y - cy) / b, n), 1 / n);
  var r = Math.sqrt(q * q + (zz / c) * (zz / c));
  return (r - 1) * Math.min(a, b, c) * 0.95;
}
/** One leg with its slipper foot, in hip space (origin at the hip joint). */
function legSdf(x, y, z) {
  var leg = sdRoundCyl(len2(x, z - px(-3)), y - px(-46), px(38), px(46), px(16));
  var fy = y + HIP_Y;  // ground is at fy = 0
  var foot = sdEllipsoid(x, fy - px(24), z - px(12), px(50), px(28), px(60));
  foot = smax(foot, -fy, px(7));
  return smin(leg, foot, px(16));
}
/** One arm hanging straight down from the shoulder, in shoulder space. side: -1 left, +1 right. */
function armSdf(x, y, z, side) {
  var ix = -side * x;   // + toward the body
  var arm = sdRoundCone(ix, y, z, 0, -px(4), 0, px(-2), -px(96), px(3), px(29), px(21));
  var hand = sdEllipsoid(ix, y + px(126), z - px(4), px(31), px(34), px(27));
  // The mitten's thumb points forward and in, with a small notch.
  var thumb = sdCapsule(ix, y, z, px(12), -px(112), px(12), px(26), -px(124), px(26), px(11));
  return smin(smin(arm, hand, px(10)), thumb, px(3));
}

// Part placement in model space (rest pose), used to bake occlusion across parts.
var PLACE = {
  head: [0, NECK_Y + HEAD.h, 0],   // head centre
  antenna: [0, NECK_Y + 2 * HEAD.h - px(3), 0],
  vent: [0, NECK_Y + HEAD.h + px(-18), -HEAD.dBack + px(4)],
  legL: [-LEG_X, HIP_Y, 0], legR: [LEG_X, HIP_Y, 0],
  armL: [-SHOULDER.x, SHOULDER.y, SHOULDER.z], armR: [SHOULDER.x, SHOULDER.y, SHOULDER.z]
};
var ARM_OUT = 0.30;   // rest angle of the arms away from the body (radians)

function rotZ(x, y, a) { var c = Math.cos(a), s = Math.sin(a); return [c * x - s * y, s * x + c * y]; }
/** Whole Thinka Bot at rest (for occlusion): min of every part. */
function wholeSdf(x, y, z) {
  var d = torsoSdf(x, y, z);
  var hx = x - PLACE.head[0], hy = y - PLACE.head[1], hz = z - PLACE.head[2];
  d = Math.min(d, headSdf(hx, hy, hz), earSdf(hx, hy, hz));
  d = Math.min(d, antennaSdf(x - PLACE.antenna[0], y - PLACE.antenna[1], z - PLACE.antenna[2]));
  d = Math.min(d, legSdf(x - PLACE.legL[0], y - PLACE.legL[1], z), legSdf(x - PLACE.legR[0], y - PLACE.legR[1], z));
  [-1, 1].forEach(function(side) {
    var P = side < 0 ? PLACE.armL : PLACE.armR;
    var r = rotZ(x - P[0], y - P[1], -side * ARM_OUT);
    d = Math.min(d, armSdf(r[0], r[1], z - P[2], side));
  });
  return d;
}


// ---------- surface nets mesher (coarse blocks skipped when a band is set) ----------
/**
 * Meshes f(x, y, z) < 0 inside box [x0, y0, z0, x1, y1, z1] at cell size h.
 * Returns {pos: Float32Array, nrm: Float32Array, idx: Uint32Array}.
 */
function sculpt(f, box, h) {
  var B = 4;
  function dim(a, b) { return B * Math.ceil((b - a) / (h * B)) + 1; }
  var nx = dim(box[0], box[3]), ny = dim(box[1], box[4]), nz = dim(box[2], box[5]);
  var x0 = box[0], y0 = box[1], z0 = box[2];
  var vals = new Float32Array(nx * ny * nz);
  vals.fill(NaN);
  function val(i, j, k) {
    var id = i + nx * (j + ny * k), v = vals[id];
    if (v !== v) v = vals[id] = f(x0 + i * h, y0 + j * h, z0 + k * h);
    return v;
  }
  var cx = (nx - 1) / B, cy = (ny - 1) / B, cz = (nz - 1) / B, thr = Infinity;   // full grid: exact, and fast enough at build time
  var cnx = nx - 1, cny = ny - 1;
  var cellVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1));
  cellVert.fill(-1);
  var P = [], N = [], cells = [];
  var corner = new Float64Array(8);
  var EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  var eps = h * 0.35;
  function grad(x, y, z, out) {
    // Tetrahedral gradient: four samples.
    var a = f(x + eps, y - eps, z - eps), b = f(x - eps, y - eps, z + eps), c = f(x - eps, y + eps, z - eps), d = f(x + eps, y + eps, z + eps);
    out[0] = a - b - c + d; out[1] = -a - b + c + d; out[2] = -a + b - c + d;
    return out;
  }
  var g = [0, 0, 0];
  for (var ck = 0; ck < cz; ck++) for (var cj = 0; cj < cy; cj++) for (var ci = 0; ci < cx; ci++) {
    var lo = 1e9, hi = -1e9;
    for (var c8 = 0; c8 < 8; c8++) {
      var v8 = val((ci + (c8 & 1)) * B, (cj + ((c8 >> 1) & 1)) * B, (ck + ((c8 >> 2) & 1)) * B);
      lo = Math.min(lo, v8); hi = Math.max(hi, v8);
    }
    if (!(lo < thr && hi > -thr)) continue;
    for (var k = ck * B; k < ck * B + B; k++) for (var j = cj * B; j < cj * B + B; j++) for (var i = ci * B; i < ci * B + B; i++) {
      var neg = 0;
      for (var q = 0; q < 8; q++) {
        corner[q] = val(i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1));
        if (corner[q] < 0) neg++;
      }
      if (neg === 0 || neg === 8) continue;
      var sx = 0, sy = 0, sz = 0, n = 0;
      for (var e = 0; e < 12; e++) {
        var A = EDGES[e][0], Bq = EDGES[e][1], va = corner[A], vb = corner[Bq];
        if ((va < 0) === (vb < 0)) continue;
        var t = va / (va - vb);
        sx += (A & 1) + t * ((Bq & 1) - (A & 1));
        sy += ((A >> 1) & 1) + t * (((Bq >> 1) & 1) - ((A >> 1) & 1));
        sz += ((A >> 2) & 1) + t * (((Bq >> 2) & 1) - ((A >> 2) & 1));
        n++;
      }
      var px0 = x0 + (i + sx / n) * h, py0 = y0 + (j + sy / n) * h, pz0 = z0 + (k + sz / n) * h;
      // One Newton step onto the surface, kept inside the cell's reach.
      grad(px0, py0, pz0, g);
      var gl = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
      if (gl > 1e-20) {
        var fv = f(px0, py0, pz0), s = fv / gl * (4 * eps);
        var mx = s * g[0], my = s * g[1], mz = s * g[2];
        var ml = len3(mx, my, mz);
        if (ml > h * 0.6) { mx *= h * 0.6 / ml; my *= h * 0.6 / ml; mz *= h * 0.6 / ml; }
        px0 -= mx; py0 -= my; pz0 -= mz;
        grad(px0, py0, pz0, g);
        gl = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1;
      } else gl = 1;
      cellVert[i + cnx * (j + cny * k)] = P.length / 3;
      P.push(px0, py0, pz0);
      N.push(g[0] / gl, g[1] / gl, g[2] / gl);
      cells.push(i, j, k);
    }
  }
  // Quads: each sign-changing grid edge joins the four cells around it.
  var I = [];
  var AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (var c = 0; c < cells.length; c += 3) {
    var ii = cells[c], jj = cells[c + 1], kk = cells[c + 2];
    for (var a = 0; a < 3; a++) {
      var u = AX[(a + 1) % 3], v = AX[(a + 2) % 3], ea = AX[a];
      var Pi = ii + u[0] + v[0], Pj = jj + u[1] + v[1], Pk = kk + u[2] + v[2];
      if (Pi + ea[0] >= nx || Pj + ea[1] >= ny || Pk + ea[2] >= nz) continue;
      if (ii + u[0] + v[0] >= nx - 1 || jj + u[1] + v[1] >= ny - 1 || kk + u[2] + v[2] >= nz - 1) continue;
      var v0 = val(Pi, Pj, Pk), v1 = val(Pi + ea[0], Pj + ea[1], Pk + ea[2]);
      if ((v0 < 0) === (v1 < 0)) continue;
      var q0 = cellVert[ii + cnx * (jj + cny * kk)];
      var q1 = cellVert[(ii + u[0]) + cnx * ((jj + u[1]) + cny * (kk + u[2]))];
      var q2 = cellVert[(ii + u[0] + v[0]) + cnx * ((jj + u[1] + v[1]) + cny * (kk + u[2] + v[2]))];
      var q3 = cellVert[(ii + v[0]) + cnx * ((jj + v[1]) + cny * (kk + v[2]))];
      if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
      // u × v = ea, so q0 q1 q2 q3 winds counter-clockwise around +ea.
      var out = v0 < 0;   // inside at the start: the surface faces +ea
      // Split along the shorter diagonal.
      var d02 = len3(P[q0 * 3] - P[q2 * 3], P[q0 * 3 + 1] - P[q2 * 3 + 1], P[q0 * 3 + 2] - P[q2 * 3 + 2]);
      var d13 = len3(P[q1 * 3] - P[q3 * 3], P[q1 * 3 + 1] - P[q3 * 3 + 1], P[q1 * 3 + 2] - P[q3 * 3 + 2]);
      if (d02 <= d13) {
        if (out) I.push(q0, q1, q2, q0, q2, q3); else I.push(q0, q2, q1, q0, q3, q2);
      } else {
        if (out) I.push(q0, q1, q3, q1, q2, q3); else I.push(q0, q3, q1, q1, q3, q2);
      }
    }
  }
  return {pos: new Float32Array(P), nrm: new Float32Array(N), idx: new Uint32Array(I)};
}

/** Soft ambient occlusion from the whole bot (rest pose), as a 0..1 shade per vertex. */
function bakeAO(m, toWhole, extra) {
  var n = m.pos.length / 3, ao = new Float32Array(n), w = [0, 0, 0];
  var STEPS = [px(4), px(9), px(16), px(26)], WT = [1, 0.7, 0.45, 0.25];
  for (var i = 0; i < n; i++) {
    var x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2];
    var nx = m.nrm[i * 3], ny = m.nrm[i * 3 + 1], nz = m.nrm[i * 3 + 2];
    var occ = 0;
    for (var s = 0; s < STEPS.length; s++) {
      var hh = STEPS[s];
      toWhole(x + nx * hh, y + ny * hh, z + nz * hh, w);
      var d = wholeSdf(w[0], w[1], w[2]);
      if (extra) d = Math.min(d, extra(x + nx * hh, y + ny * hh, z + nz * hh));
      occ += Math.max(0, hh - d) / hh * WT[s];
    }
    ao[i] = Math.max(0.35, 1 - occ * 0.42);
  }
  return ao;
}


/** The glass of the screen: a rounded rectangle laid on the recess floor, slightly domed. */
function screenGlass() {
  var RINGS = 12, SEG = 96, grow = px(2.5);
  var W = SCREEN.w + grow, H = SCREEN.h + grow, R = SCREEN.r + grow;
  // Perimeter of the rounded rectangle, evenly spaced.
  var outline = [];
  var straightW = 2 * (W - R), straightH = 2 * (H - R), arc = Math.PI * R / 2;
  var per = 2 * straightW + 2 * straightH + 4 * arc;
  for (var s = 0; s < SEG; s++) {
    var d = s / SEG * per, x, y;
    var segs = [
      [straightW, function(t) { return [-W + R + t, -H]; }],
      [arc, function(t) { var a = -Math.PI / 2 + t / R; return [W - R + Math.cos(a) * R, -H + R + Math.sin(a) * R]; }],
      [straightH, function(t) { return [W, -H + R + t]; }],
      [arc, function(t) { var a = t / R; return [W - R + Math.cos(a) * R, H - R + Math.sin(a) * R]; }],
      [straightW, function(t) { return [W - R - t, H]; }],
      [arc, function(t) { var a = Math.PI / 2 + t / R; return [-W + R + Math.cos(a) * R, H - R + Math.sin(a) * R]; }],
      [straightH, function(t) { return [-W, H - R - t]; }],
      [arc, function(t) { var a = Math.PI + t / R; return [-W + R + Math.cos(a) * R, -H + R + Math.sin(a) * R]; }]
    ];
    for (var q = 0; q < segs.length; q++) {
      if (d <= segs[q][0] || q === segs.length - 1) { var p = segs[q][1](Math.min(d, segs[q][0])); x = p[0]; y = p[1]; break; }
      d -= segs[q][0];
    }
    outline.push([x, y]);
  }
  function floorZ(x, y, s) {
    // The seat floor (where the head shell is one seat-depth inside), then
    // a dome that rises steeply at the edge and is gently round on top.
    var lo = 0, hi = HEAD.dFront * 1.2, target = -SCREEN.depth;
    for (var it = 0; it < 30; it++) {
      var mid = (lo + hi) / 2;
      if (headShell(x, y + SCREEN.cy, mid) < target) lo = mid; else hi = mid;
    }
    return lo + SCREEN.bulge * Math.max(0, 1 - Math.pow(s, 4));
  }
  var pos = [], uv = [], idx = [];
  pos.push(0, SCREEN.cy, floorZ(0, 0, 0));
  uv.push(0.5, 0.5);
  for (var r = 1; r <= RINGS; r++) {
    var k = r / RINGS;
    var kk = 1 - Math.pow(1 - k, 1.6);   // denser near the edge
    for (var s2 = 0; s2 < SEG; s2++) {
      var ox = outline[s2][0] * kk, oy = outline[s2][1] * kk;
      pos.push(ox, oy + SCREEN.cy, floorZ(ox, oy, kk));
      uv.push(0.5 + ox / (2 * SCREEN.w), 0.5 + oy / (2 * SCREEN.h));
    }
  }
  for (var s3 = 0; s3 < SEG; s3++) idx.push(0, 1 + s3, 1 + (s3 + 1) % SEG);
  for (var r2 = 1; r2 < RINGS; r2++) {
    var a0 = 1 + (r2 - 1) * SEG, a1 = 1 + r2 * SEG;
    for (var s4 = 0; s4 < SEG; s4++) {
      var n1 = (s4 + 1) % SEG;
      idx.push(a0 + s4, a1 + s4, a1 + n1, a0 + s4, a1 + n1, a0 + n1);
    }
  }
  return {pos: new Float64Array(pos), idx: new Uint32Array(idx), uv: uv};
}

// ---------------------------------------------------------------------------
// Quadric edge-collapse simplification (Garland & Heckbert 1997).

function simplify(mesh, targetTris, keep, turnDeg) {
  const P = Array.from(mesh.pos);
  const NR = mesh.nrm;
  const nv = P.length / 3;
  // No edge may join points whose surface normals differ by more than this:
  // curved places (the screen lip, the vent slots) keep their small triangles.
  const MAX_TURN = Math.cos((turnDeg || 20) * Math.PI / 180);
  function nd(a, b) { return NR[a * 3] * NR[b * 3] + NR[a * 3 + 1] * NR[b * 3 + 1] + NR[a * 3 + 2] * NR[b * 3 + 2]; }
  const F = Array.from(mesh.idx);
  const nf = F.length / 3;
  const faceAlive = new Uint8Array(nf).fill(1);
  const vertAlive = new Uint8Array(nv).fill(1);
  const ver = new Int32Array(nv);
  const vf = Array.from({length: nv}, () => []);
  for (let f = 0; f < nf; f++) for (let j = 0; j < 3; j++) vf[F[f * 3 + j]].push(f);
  const Q = new Float64Array(nv * 10);
  function addPlaneQ(q, o, a, b, c, d, w) {
    q[o] += w * a * a; q[o + 1] += w * a * b; q[o + 2] += w * a * c; q[o + 3] += w * a * d;
    q[o + 4] += w * b * b; q[o + 5] += w * b * c; q[o + 6] += w * b * d;
    q[o + 7] += w * c * c; q[o + 8] += w * c * d; q[o + 9] += w * d * d;
  }
  function faceNormal(f, out) {
    const a = F[f * 3], b = F[f * 3 + 1], c = F[f * 3 + 2];
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx;
    return out;
  }
  const tn = [0, 0, 0];
  for (let f = 0; f < nf; f++) {
    faceNormal(f, tn);
    const l = Math.hypot(tn[0], tn[1], tn[2]);
    if (l < 1e-18) continue;
    const a = tn[0] / l, b = tn[1] / l, c = tn[2] / l, v0 = F[f * 3];
    const d = -(a * P[v0 * 3] + b * P[v0 * 3 + 1] + c * P[v0 * 3 + 2]);
    for (let j = 0; j < 3; j++) addPlaneQ(Q, F[f * 3 + j] * 10, a, b, c, d, l * 0.5);
  }
  // A little pull toward each vertex's own spot keeps flat areas from sliding.
  const REG = 1e-6;
  for (let v = 0; v < nv; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    addPlaneQ(Q, v * 10, 1, 0, 0, -x, REG); addPlaneQ(Q, v * 10, 0, 1, 0, -y, REG); addPlaneQ(Q, v * 10, 0, 0, 1, -z, REG);
  }
  function qerr(q, x, y, z) {
    return q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y +
      q[7] * z * z + 2 * q[8] * z + q[9];
  }
  const qs = new Float64Array(10);
  function best(a, b) {
    for (let i = 0; i < 10; i++) qs[i] = Q[a * 10 + i] + Q[b * 10 + i];
    // Solve the 3×3 system for the optimal point.
    const m00 = qs[0], m01 = qs[1], m02 = qs[2], m11 = qs[4], m12 = qs[5], m22 = qs[7];
    const r0 = -qs[3], r1 = -qs[6], r2 = -qs[8];
    const det = m00 * (m11 * m22 - m12 * m12) - m01 * (m01 * m22 - m12 * m02) + m02 * (m01 * m12 - m11 * m02);
    const cands = [];
    if (Math.abs(det) > 1e-24) {
      const x = (r0 * (m11 * m22 - m12 * m12) - m01 * (r1 * m22 - m12 * r2) + m02 * (r1 * m12 - m11 * r2)) / det;
      const y = (m00 * (r1 * m22 - r2 * m12) - r0 * (m01 * m22 - m12 * m02) + m02 * (m01 * r2 - r1 * m02)) / det;
      const z = (m00 * (m11 * r2 - m12 * r1) - m01 * (m01 * r2 - r1 * m02) + r0 * (m01 * m12 - m11 * m02)) / det;
      // Only trust it near the edge.
      const mx = (P[a * 3] + P[b * 3]) / 2, my = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, mz = (P[a * 3 + 2] + P[b * 3 + 2]) / 2;
      const el = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
      if (Math.hypot(x - mx, y - my, z - mz) < el * 1.5) cands.push([x, y, z]);
    }
    cands.push([P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]],
        [(P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2]);
    let bc = null, be = Infinity;
    for (const c of cands) { const e = qerr(qs, c[0], c[1], c[2]); if (e < be) { be = e; bc = c; } }
    return {err: Math.max(0, be), p: bc};
  }
  // Binary heap of candidate collapses (lazy deletion by vertex version).
  const heap = [];
  function push(item) {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) { const pI = (i - 1) >> 1; if (heap[pI].cost <= heap[i].cost) break; [heap[pI], heap[i]] = [heap[i], heap[pI]]; i = pI; }
  }
  function pop() {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l].cost < heap[m].cost) m = l;
        if (r < heap.length && heap[r].cost < heap[m].cost) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  }
  function neighbours(v) {
    const s = new Set();
    for (const f of vf[v]) if (faceAlive[f]) for (let j = 0; j < 3; j++) { const w = F[f * 3 + j]; if (w !== v) s.add(w); }
    return s;
  }
  // An edge used by other than two faces (an open or odd edge) is never collapsed.
  function edgeFaces(a, b) {
    let n = 0;
    for (const f of vf[a]) if (faceAlive[f] && (F[f * 3] === b || F[f * 3 + 1] === b || F[f * 3 + 2] === b)) n++;
    return n;
  }
  const locked = new Uint8Array(nv);
  for (let v = 0; v < nv; v++) for (const w of neighbours(v)) if (edgeFaces(v, w) !== 2) { locked[v] = 1; locked[w] = 1; }
  if (keep) for (let v = 0; v < nv; v++) if (keep(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])) locked[v] = 1;
  function queueEdge(a, b) {
    if (locked[a] || locked[b]) return;
    const r = best(a, b);
    const el = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    // Prefer short edges a little, so triangles stay even.
    push({cost: r.err + el * el * 1e-4, a, b, va: ver[a], vb: ver[b], p: r.p});
  }
  for (let v = 0; v < nv; v++) for (const w of neighbours(v)) if (v < w) queueEdge(v, w);
  let alive = nf;
  const n0 = [0, 0, 0], n1 = [0, 0, 0];
  while (alive > targetTris && heap.length) {
    const e = pop();
    const {a, b} = e;
    if (!vertAlive[a] || !vertAlive[b] || ver[a] !== e.va || ver[b] !== e.vb) continue;
    // Link condition: exactly two shared neighbours.
    const na = neighbours(a), nb = neighbours(b);
    let shared = 0;
    for (const w of na) if (nb.has(w)) shared++;
    if (shared !== 2) continue;
    // The kept point a takes over b's edges: they must not span a bend.
    let bend = false;
    for (const w of nb) if (w !== a && nd(a, w) < MAX_TURN) { bend = true; break; }
    if (bend) continue;
    // No face may flip or get too thin.
    const p = e.p;
    let okFlip = true;
    const save = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2], P[b * 3], P[b * 3 + 1], P[b * 3 + 2]];
    for (const v of [a, b]) {
      for (const f of vf[v]) {
        if (!faceAlive[f]) continue;
        const has = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]];
        if (has.indexOf(a) !== -1 && has.indexOf(b) !== -1) continue;
        faceNormal(f, n0);
        P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2];
        faceNormal(f, n1);
        P[v * 3] = save[v === a ? 0 : 3]; P[v * 3 + 1] = save[v === a ? 1 : 4]; P[v * 3 + 2] = save[v === a ? 2 : 5];
        const l0 = Math.hypot(n0[0], n0[1], n0[2]), l1 = Math.hypot(n1[0], n1[1], n1[2]);
        if (l1 < 1e-14 || (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2]) / (l0 * l1) < 0.35) { okFlip = false; break; }
        // Thin-triangle guard: area against the longest edge squared.
        const ia = has[0] === v ? 0 : (has[1] === v ? 1 : 2);
        const pts = has.map((w, j) => (j === ia ? p : [P[w * 3], P[w * 3 + 1], P[w * 3 + 2]]));
        let longest = 0;
        for (let j = 0; j < 3; j++) {
          const q0 = pts[j], q1 = pts[(j + 1) % 3];
          longest = Math.max(longest, (q0[0] - q1[0]) ** 2 + (q0[1] - q1[1]) ** 2 + (q0[2] - q1[2]) ** 2);
        }
        if (l1 / longest < 0.12) { okFlip = false; break; }
      }
      if (!okFlip) break;
    }
    if (!okFlip) continue;
    // Collapse b into a.
    for (const f of vf[b]) {
      if (!faceAlive[f]) continue;
      const has = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]];
      if (has.indexOf(a) !== -1) { faceAlive[f] = 0; alive--; continue; }
      for (let j = 0; j < 3; j++) if (F[f * 3 + j] === b) F[f * 3 + j] = a;
      vf[a].push(f);
    }
    vf[a] = vf[a].filter((f) => faceAlive[f]);
    vertAlive[b] = 0;
    P[a * 3] = p[0]; P[a * 3 + 1] = p[1]; P[a * 3 + 2] = p[2];
    for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i];
    ver[a]++;
    ver[b]++;
    for (const w of neighbours(a)) { ver[w]++; }
    for (const w of neighbours(a)) {
      for (const x of neighbours(w)) queueEdge(Math.min(w, x), Math.max(w, x));
    }
  }
  // Compact.
  const remap = new Int32Array(nv).fill(-1);
  const pos = [], idx = [];
  for (let f = 0; f < nf; f++) {
    if (!faceAlive[f]) continue;
    for (let j = 0; j < 3; j++) {
      const v = F[f * 3 + j];
      if (remap[v] < 0) { remap[v] = pos.length / 3; pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
      idx.push(remap[v]);
    }
  }
  return {pos: new Float64Array(pos), idx: new Uint32Array(idx)};
}

// ---------------------------------------------------------------------------
// Back onto the sculpted surface, exact normals, baked shade.

function gradAt(f, x, y, z, e, out) {
  out[0] = f(x + e, y, z) - f(x - e, y, z);
  out[1] = f(x, y + e, z) - f(x, y - e, z);
  out[2] = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.hypot(out[0], out[1], out[2]) || 1;
  out[0] /= l; out[1] /= l; out[2] /= l;
  return l / (2 * e);
}

/**
 * Evens out the grid's stair-steps: each point moves toward the middle of
 * its neighbours, then back onto the sculpted surface.
 */
function relax(f, m, passes) {
  const n = m.pos.length / 3, nb = Array.from({length: n}, () => new Set());
  for (let i = 0; i < m.idx.length; i += 3) {
    for (let j = 0; j < 3; j++) { const a = m.idx[i + j], b = m.idx[i + (j + 1) % 3]; nb[a].add(b); nb[b].add(a); }
  }
  const P = Float64Array.from(m.pos), g = [0, 0, 0], e = px(0.4);
  for (let p = 0; p < passes; p++) {
    const next = Float64Array.from(P);
    for (let i = 0; i < n; i++) {
      if (!nb[i].size) continue;
      let x = 0, y = 0, z = 0;
      for (const j of nb[i]) { x += P[j * 3]; y += P[j * 3 + 1]; z += P[j * 3 + 2]; }
      x = P[i * 3] + (x / nb[i].size - P[i * 3]) * 0.5;
      y = P[i * 3 + 1] + (y / nb[i].size - P[i * 3 + 1]) * 0.5;
      z = P[i * 3 + 2] + (z / nb[i].size - P[i * 3 + 2]) * 0.5;
      for (let it = 0; it < 2; it++) {
        const gl = gradAt(f, x, y, z, e, g), d = f(x, y, z) / Math.max(0.3, gl);
        x -= g[0] * d; y -= g[1] * d; z -= g[2] * d;
      }
      next[i * 3] = x; next[i * 3 + 1] = y; next[i * 3 + 2] = z;
    }
    P.set(next);
  }
  // Fresh surface normals at the relaxed points (the simplifier uses them).
  const N = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) { gradAt(f, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], e, g); N[i * 3] = g[0]; N[i * 3 + 1] = g[1]; N[i * 3 + 2] = g[2]; }
  return {pos: P, nrm: N, idx: m.idx};
}

/** Evens out the baked shade over neighbouring points (no blotches). */
function smoothShade(m, ao, passes) {
  const n = ao.length, nb = Array.from({length: n}, () => new Set());
  for (let i = 0; i < m.idx.length; i += 3) {
    for (let j = 0; j < 3; j++) { const a = m.idx[i + j], b = m.idx[i + (j + 1) % 3]; nb[a].add(b); nb[b].add(a); }
  }
  let cur = Float64Array.from(ao);
  for (let p = 0; p < passes; p++) {
    const next = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (const j of nb[i]) sum += cur[j];
      next[i] = nb[i].size ? cur[i] * 0.4 + sum / nb[i].size * 0.6 : cur[i];
    }
    cur = next;
  }
  return cur;
}

function finish(f, m, toWhole, extraShade) {
  const n = m.pos.length / 3, nrm = new Float64Array(n * 3), g = [0, 0, 0], e = px(0.4);
  for (let i = 0; i < n; i++) {
    let x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2];
    for (let it = 0; it < 3; it++) {
      const gl = gradAt(f, x, y, z, e, g), d = f(x, y, z) / Math.max(0.3, gl);
      const step = Math.max(-px(3), Math.min(px(3), d));
      x -= g[0] * step; y -= g[1] * step; z -= g[2] * step;
    }
    gradAt(f, x, y, z, e, g);
    m.pos[i * 3] = x; m.pos[i * 3 + 1] = y; m.pos[i * 3 + 2] = z;
    nrm[i * 3] = g[0]; nrm[i * 3 + 1] = g[1]; nrm[i * 3 + 2] = g[2];
  }
  m.nrm = nrm;
  m.ao = smoothShade(m, bakeAO(m, toWhole), 5);
  if (extraShade) extraShade(m, m.ao);
  return m;
}

// ---------------------------------------------------------------------------
// Parts.

function offset(P) { return function(x, y, z, out) { out[0] = x + P[0]; out[1] = y + P[1]; out[2] = z + P[2]; }; }

const H = px(2.6);
const PARTS = [
  {name: 'head', sdf: headSdf, box: [-HEAD.w - px(6), -HEAD.h - px(6), -HEAD.dBack - px(6), HEAD.w + px(6), HEAD.h + px(6), HEAD.dFront + px(6)],
    h: H, tris: 6000, turn: 20, toWhole: offset(PLACE.head)},
  {name: 'torso', sdf: torsoSdf, box: [-px(112), px(635 - 580), -px(98), px(112), px(635 - 356), px(100)], h: H * 1.2, tris: 1500, turn: 24, toWhole: offset([0, 0, 0])},
  {name: 'leg', sdf: legSdf, box: [-px(52), -HIP_Y - px(3), -px(52), px(52), px(10), px(72)], h: H, tris: 1000, turn: 24, toWhole: offset([PLACE.legL[0], HIP_Y, 0])},
  {name: 'arm', sdf: (x, y, z) => armSdf(x, y, z, -1), box: [-px(44), -px(170), -px(36), px(44), px(34), px(46)], h: H * 0.8, tris: 1100, turn: 24,
    toWhole: function(x, y, z, out) { const r = rotZ(x, y, -ARM_OUT); out[0] = r[0] + PLACE.armL[0]; out[1] = r[1] + PLACE.armL[1]; out[2] = z + PLACE.armL[2]; }},
  {name: 'ear', sdf: earSdf, box: [-HEAD.w - px(18), -px(56), -px(60), -HEAD.w + px(30), px(36), px(32)], h: H * 0.8, tris: 600, turn: 26, toWhole: offset(PLACE.head)},
  {name: 'antenna', sdf: antennaSdf, box: [-px(26), -px(16), -px(26), px(26), px(74), px(26)], h: H * 0.6, tris: 520, turn: 32, toWhole: offset(PLACE.antenna)},
  {name: 'vent', sdf: ventSdf, box: [-px(42), -px(31), -px(14), px(42), px(31), px(14)], h: H * 0.35, tris: 1200, turn: 34, toWhole: offset(PLACE.vent)}
];

// ---------------------------------------------------------------------------
// Encoding.

function b64(typed) { return Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength).toString('base64'); }
function octEncode(x, y, z) {
  const l1 = Math.abs(x) + Math.abs(y) + Math.abs(z);
  let u = x / l1, v = y / l1;
  if (z < 0) { const ou = u; u = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1); v = (1 - Math.abs(ou)) * (v >= 0 ? 1 : -1); }
  return [Math.round(u * 32767), Math.round(v * 32767)];
}
function encode(m, withUv) {
  const n = m.pos.length / 3;
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { box[a] = Math.min(box[a], m.pos[i * 3 + a]); box[a + 3] = Math.max(box[a + 3], m.pos[i * 3 + a]); }
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  for (let a = 0; a < 6; a++) box[a] = r6(box[a]);
  const pos = new Uint16Array(n * 3), nrm = new Int16Array(n * 2), ao = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < 3; a++) pos[i * 3 + a] = Math.round((m.pos[i * 3 + a] - box[a]) / ((box[a + 3] - box[a]) || 1) * 65535);
    if (m.nrm) { const o = octEncode(m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]); nrm[i * 2] = o[0]; nrm[i * 2 + 1] = o[1]; }
    ao[i] = Math.round((m.ao ? m.ao[i] : 1) * 255);
  }
  const out = {n: n, box: box, pos: b64(pos), idx: b64(n < 65536 ? new Uint16Array(m.idx) : new Uint32Array(m.idx))};
  if (m.nrm) out.nrm = b64(nrm);
  if (m.ao) out.ao = b64(ao);
  if (withUv) out.uv = b64(new Uint16Array(Array.from(m.uv, (v) => Math.round(Math.max(0, Math.min(1, v)) * 65535))));
  return out;
}

function glass() {
  const g = screenGlass();
  return {pos: g.pos, idx: g.idx, uv: g.uv};
}

function buildAll(log) {
  const parts = {};
  let tris = 0;
  for (const part of PARTS) {
    const t = Date.now();
    const raw = relax(part.sdf, sculpt(part.sdf, part.box, part.h), 5);
    const simple = simplify(raw, part.tris, part.keep, part.turn);
    const m = finish(part.sdf, simple, part.toWhole, part.shade);
    parts[part.name] = encode(m);
    tris += m.idx.length / 3;
    if (log) log(part.name + ': ' + raw.idx.length / 3 + ' → ' + m.idx.length / 3 + ' triangles, ' + m.pos.length / 3 + ' points (' + (Date.now() - t) + ' ms)');
  }
  const gl = glass();
  parts.screen = encode(gl, true);
  tris += gl.idx.length / 3;
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  const rig = {
    K: K, height: r6(px(565)), neckY: r6(NECK_Y), hipY: r6(HIP_Y), legX: r6(LEG_X), headH: r6(HEAD.h), headW: r6(HEAD.w),
    headDFront: r6(HEAD.dFront), headDBack: r6(HEAD.dBack), armOut: ARM_OUT,
    shoulder: PLACE.armL.map(r6), antenna: r6(PLACE.antenna[1] - PLACE.head[1]), vent: [r6(PLACE.vent[1] - PLACE.head[1]), r6(PLACE.vent[2])],
    screen: {w: r6(SCREEN.w), h: r6(SCREEN.h), cy: r6(SCREEN.cy)}
  };
  return {parts, rig, tris};
}

function sourceHash() {
  return crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex').slice(0, 16);
}

function render(model) {
  const json = JSON.stringify({version: 1, source: sourceHash(), tris: model.tris, rig: model.rig, parts: model.parts});
  return '/**\n * @license\n * Copyright 2026 Thinka\n * SPDX-License-Identifier: Apache-2.0\n */\n' +
    '/**\n * Thinka Quest: the 3D Thinka Bot model (generated; do not edit).\n' +
    ' * Made by build/make_quest_bot.js (make quest-bot) from sculpted shapes;\n' +
    ' * read by maze3d/bot.js. Quantised positions, normals and shade (base64).\n */\n' +
    'window.Maze3DBotModel = ' + json + ';\n';
}

/** A binary glTF of the rest pose (for any 3D viewer). */
function writeGlb(model, file) {
  const chunks = [], views = [], accessors = [], meshes = [], nodes = [];
  let offsetB = 0;
  function addView(buf, target) {
    const pad = (4 - (buf.length % 4)) % 4;
    chunks.push(buf, Buffer.alloc(pad));
    views.push({buffer: 0, byteOffset: offsetB, byteLength: buf.length, target: target});
    offsetB += buf.length + pad;
    return views.length - 1;
  }
  const colours = {head: [1, 0.93, 0.80], screen: [0.08, 0.11, 0.19]};
  const mats = [];
  function matFor(name) {
    const c = colours[name] || [0.95, 0.47, 0.35];
    mats.push({pbrMetallicRoughness: {baseColorFactor: c.concat(1), metallicFactor: 0, roughnessFactor: 0.5}, name: name});
    return mats.length - 1;
  }
  const place = {head: PLACE.head, ear: PLACE.head, antenna: PLACE.antenna, vent: PLACE.vent, leg: [PLACE.legL[0], HIP_Y, 0], torso: [0, 0, 0],
    arm: PLACE.armL, screen: PLACE.head};
  for (const name of Object.keys(model.parts)) {
    const p = model.parts[name];
    const q = new Uint16Array(Buffer.from(p.pos, 'base64').buffer.slice(0));
    const n = p.n, pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) { const a = i % 3; pos[i] = p.box[a] + q[i] / 65535 * (p.box[a + 3] - p.box[a]); }
    if (name === 'arm') for (let i = 0; i < n; i++) { const r = rotZ(pos[i * 3], pos[i * 3 + 1], -ARM_OUT); pos[i * 3] = r[0]; pos[i * 3 + 1] = r[1]; }
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[i * 3 + a]); mx[a] = Math.max(mx[a], pos[i * 3 + a]); }
    const idxBuf = Buffer.from(p.idx, 'base64');
    const pv = addView(Buffer.from(pos.buffer), 34962), iv = addView(idxBuf, 34963);
    accessors.push({bufferView: pv, componentType: 5126, count: n, type: 'VEC3', min: mn, max: mx});
    accessors.push({bufferView: iv, componentType: n < 65536 ? 5123 : 5125, count: idxBuf.length / (n < 65536 ? 2 : 4), type: 'SCALAR'});
    meshes.push({name: name, primitives: [{attributes: {POSITION: accessors.length - 2}, indices: accessors.length - 1, material: matFor(name)}]});
    nodes.push({name: name, mesh: meshes.length - 1, translation: place[name] || [0, 0, 0]});
    if (name === 'leg' || name === 'arm' || name === 'ear') {
      const t = place[name];
      nodes.push({name: name + 'R', mesh: meshes.length - 1, translation: [-t[0], t[1], t[2]], scale: [-1, 1, 1]});
    }
  }
  const bin = Buffer.concat(chunks);
  const gltf = {asset: {version: '2.0', generator: 'Thinka make_quest_bot.js'}, scene: 0, scenes: [{nodes: nodes.map((n, i) => i)}],
    nodes, meshes, materials: mats, accessors, bufferViews: views, buffers: [{byteLength: bin.length}]};
  let js = Buffer.from(JSON.stringify(gltf));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546C67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4E4F534A, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004E4942, 4);
  fs.writeFileSync(file, Buffer.concat([header, jh, js, bh, bin]));
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--check') {
    const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    const m = /"source":"([0-9a-f]+)"/.exec(have);
    if (!m || m[1] !== sourceHash()) {
      console.error('appengine/maze3d/bot-model.js is out of date: run make quest-bot');
      process.exit(1);
    }
    console.log('bot-model.js matches build/make_quest_bot.js');
    return;
  }
  const t = Date.now();
  const model = buildAll((s) => console.log('  ' + s));
  const text = render(model);
  fs.writeFileSync(OUT, text);
  console.log('Wrote ' + path.relative(process.cwd(), OUT) + ': ' + model.tris + ' triangles, ' + Math.round(text.length / 1024) + ' KB (' + (Date.now() - t) + ' ms)');
  const gi = args.indexOf('--glb');
  if (gi !== -1 && args[gi + 1]) { writeGlb(model, args[gi + 1]); console.log('Wrote ' + args[gi + 1]); }
}

if (require.main === module) main();
module.exports = {buildAll, sourceHash, sdf: {head: headSdf, torso: torsoSdf, leg: legSdf, arm: armSdf, whole: wholeSdf}};
