/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Robo-Soccer in lightweight offline 3D (vendored three.js r188).
 *
 *   var view = ThinkaRoboSoccer3D.create(host, api);  // null: no WebGL
 *
 * Same pitch, same simulation as the 2D game. The camera sits high on the
 * near sideline so facing and distances stay readable. Path and shot lines
 * are smooth ribbons; pitch markings are crisp raised strips.
 *
 * Kept light for school laptops: low-poly toys, Lambert/Phong, blob
 * shadows, pixel ratio capped at 1.5, no shadow maps, pause when hidden.
 */
(function(root) {
  'use strict';

  var THREE = root.THREE;
  var SCALE = 60;

  var C = {
    grass: 0x3CB86A, grass2: 0x34A85F, cream: 0xFFF6E6, ink: 0x241C35,
    coral: 0xFF6F5C, coralLip: 0xD24A3B, teal: 0x1DB7A6, sun: 0xFFC233,
    purple: 0x8B6CF6, white: 0xFFFcf6, line: 0xF7F3E8, sky: 0xFBF6EC,
    net: 0xF4EFE4, cone: 0xFF5A1F, gold: 0xFFC233, miss: 0x8B6CF6,
    shot: 0xFF5A1F, blush: 0xFF8D9A
  };

  function webglOk() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) { return false; }
  }

  function wx(x) { return (x - 440) / SCALE; }
  function wz(y) { return (y - 330) / SCALE; }
  function clamp01(k) { return k < 0 ? 0 : (k > 1 ? 1 : k); }
  function lerp(a, b, k) { return a + (b - a) * k; }

  function create(host, api) {
    THREE = root.THREE;
    if (!THREE || !host || !webglOk() || !api) return null;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true, alpha: false, powerPreference: 'low-power',
        preserveDrawingBuffer: true
      });
    } catch (e) { return null; }
    if (!renderer || !renderer.getContext()) return null;

    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(C.sky, 1);
    var canvas = renderer.domElement;
    canvas.className = 'rs-canvas rs-canvas--3d';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(C.sky, 22, 38);
    var camera = new THREE.PerspectiveCamera(38, 1.4, 0.1, 80);
    scene.add(new THREE.HemisphereLight(0xFFF7E4, 0x7BC47A, 1.35));
    var sun = new THREE.DirectionalLight(0xFFFFFF, 1.45);
    sun.position.set(-4, 10, 6);
    scene.add(sun);
    var rim = new THREE.DirectionalLight(0xFFE0B0, 0.4);
    rim.position.set(6, 4, -5);
    scene.add(rim);

    var mats = {};
    function lam(hex, extra) {
      var key = 'l' + hex + (extra ? JSON.stringify(extra) : '');
      if (!mats[key]) {
        var o = {color: hex};
        if (extra) for (var k in extra) o[k] = extra[k];
        mats[key] = new THREE.MeshLambertMaterial(o);
      }
      return mats[key];
    }
    function pho(hex, shininess) {
      var key = 'p' + hex + ':' + shininess;
      if (!mats[key]) mats[key] = new THREE.MeshPhongMaterial({
        color: hex, shininess: shininess || 40, specular: 0x444444
      });
      return mats[key];
    }
    function basic(hex) {
      var key = 'b' + hex;
      if (!mats[key]) mats[key] = new THREE.MeshBasicMaterial({color: hex});
      return mats[key];
    }

    var pitch = api.PITCH;
    var pitchW = (pitch.right - pitch.left) / SCALE;
    var pitchD = (pitch.bottom - pitch.top) / SCALE;

    // Stadium surround
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(28, 22), lam(0xE7F3C8));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    scene.add(ground);

    // Grass stripes
    var stripeN = 8;
    var stripeW = pitchW / stripeN;
    for (var s = 0; s < stripeN; s++) {
      var stripe = new THREE.Mesh(
        new THREE.BoxGeometry(stripeW + 0.01, 0.04, pitchD),
        lam(s % 2 === 0 ? C.grass : C.grass2)
      );
      stripe.position.set(wx(pitch.left) + stripeW * (s + 0.5), 0, 0);
      scene.add(stripe);
    }

    function lineBox(x, z, w, d) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.018, d), basic(C.line));
      m.position.set(x, 0.03, z);
      scene.add(m);
      return m;
    }

    // Crisp pitch markings
    var left = wx(pitch.left), right = wx(pitch.right);
    var top = wz(pitch.top), bot = wz(pitch.bottom);
    var midX = (left + right) / 2;
    var thick = 0.07;
    lineBox((left + right) / 2, top, pitchW + thick, thick);
    lineBox((left + right) / 2, bot, pitchW + thick, thick);
    lineBox(left, (top + bot) / 2, thick, pitchD + thick);
    lineBox(right, (top + bot) / 2, thick, pitchD + thick);
    lineBox(midX, 0, thick, pitchD);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(62 / SCALE, 0.028, 8, 48), basic(C.line));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(midX, 0.035, 0);
    scene.add(ring);
    var spot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 12), basic(C.line));
    spot.position.set(midX, 0.03, 0);
    scene.add(spot);

    // Penalty box: right - 150 .. right, y 170..490
    var boxL = wx(pitch.right - 150), boxR = right;
    var boxT = wz(170), boxB = wz(490);
    var boxW = boxR - boxL, boxD = boxB - boxT;
    var boxCX = (boxL + boxR) / 2, boxCZ = (boxT + boxB) / 2;
    lineBox(boxCX, boxT, boxW, thick);
    lineBox(boxCX, boxB, boxW, thick);
    lineBox(boxL, boxCZ, thick, boxD);
    lineBox(boxR, boxCZ, thick, boxD);

    // Goal: posts, crossbar, net
    var gTop = wz(pitch.goalTop), gBot = wz(pitch.goalBottom);
    var gX = wx(pitch.goalX);
    var gZ = (gTop + gBot) / 2;
    var gH = 0.72, gD = gBot - gTop, postR = 0.045;
    function post(x, z, h) {
      var p = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, h, 10), pho(C.sun, 50));
      p.position.set(x, h / 2, z);
      scene.add(p);
    }
    post(gX, gTop, gH);
    post(gX, gBot, gH);
    post(gX + 0.55, gTop, gH * 0.85);
    post(gX + 0.55, gBot, gH * 0.85);
    var bar = new THREE.Mesh(new THREE.CylinderGeometry(postR, postR, gD, 10), pho(C.sun, 50));
    bar.rotation.x = Math.PI / 2;
    bar.position.set(gX, gH, gZ);
    scene.add(bar);
    var netMat = new THREE.LineBasicMaterial({color: 0xF4EFE4, transparent: true, opacity: 0.85});
    var netPts = [];
    for (var nz = gTop; nz <= gBot + 0.001; nz += 0.18) {
      netPts.push(gX, 0.04, nz, gX + 0.55, 0.04, nz);
      netPts.push(gX, gH, nz, gX + 0.55, gH * 0.85, nz);
    }
    for (var ny = 0.12; ny < gH; ny += 0.16) {
      netPts.push(gX, ny, gTop, gX, ny, gBot);
      netPts.push(gX + 0.55, ny * 0.85, gTop, gX + 0.55, ny * 0.85, gBot);
    }
    var netGeo = new THREE.BufferGeometry();
    netGeo.setAttribute('position', new THREE.Float32BufferAttribute(netPts, 3));
    scene.add(new THREE.LineSegments(netGeo, netMat));

    function blob(r) {
      var m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), new THREE.MeshBasicMaterial({
        color: 0x1A3A22, transparent: true, opacity: 0.22, depthWrite: false
      }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.025;
      return m;
    }

    function makeBot(bodyHex, keeper) {
      var g = new THREE.Group();
      var body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), pho(bodyHex, 55));
      body.scale.set(1.05, 0.92, 0.95);
      body.position.y = 0.34;
      g.add(body);
      var belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), pho(C.cream, 30));
      belly.position.set(0.12, 0.32, 0);
      belly.scale.set(0.7, 0.85, 0.9);
      g.add(belly);
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), pho(C.cream, 48));
      head.position.set(0.04, 0.68, 0);
      g.add(head);
      var screen = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), pho(0x1D4A53, 70));
      screen.scale.set(0.62, 0.78, 1.02);
      screen.position.set(0.2, 0.68, 0);
      g.add(screen);
      var eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pho(0x8AF3E3, 80));
      var eyeR = eyeL.clone();
      eyeL.position.set(0.29, 0.71, -0.075);
      eyeR.position.set(0.29, 0.71, 0.075);
      g.add(eyeL); g.add(eyeR);
      var blushL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), lam(C.blush));
      var blushR = blushL.clone();
      blushL.position.set(0.22, 0.62, -0.14);
      blushR.position.set(0.22, 0.62, 0.14);
      g.add(blushL); g.add(blushR);
      var vent = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), pho(C.coralLip, 30));
      vent.scale.set(0.7, 0.55, 1);
      vent.position.set(-0.18, 0.7, 0);
      g.add(vent);
      var ant = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6), lam(0x5B3A70));
      ant.position.set(0.02, 0.92, 0);
      g.add(ant);
      var tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), pho(C.sun, 60));
      tip.position.set(0.02, 1.02, 0);
      g.add(tip);
      var footL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), pho(C.coralLip, 30));
      var footR = footL.clone();
      footL.scale.set(1.3, 0.55, 0.9);
      footR.scale.set(1.3, 0.55, 0.9);
      footL.position.set(0.04, 0.07, -0.12);
      footR.position.set(0.04, 0.07, 0.12);
      g.add(footL); g.add(footR);
      if (keeper) {
        var gloveL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), pho(C.sun, 40));
        var gloveR = gloveL.clone();
        gloveL.position.set(0.18, 0.38, -0.28);
        gloveR.position.set(0.18, 0.38, 0.28);
        g.add(gloveL); g.add(gloveR);
      }
      g.scale.set(1.05, 1.05, 1.05);
      g.userData.bob = body;
      return g;
    }

    function makeBall() {
      var g = new THREE.Group();
      var ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), pho(C.white, 70));
      g.add(ball);
      var patchGeo = new THREE.SphereGeometry(0.055, 6, 5);
      var spots = [
        [0.12, 0.08, 0], [-0.1, 0.1, 0.06], [0.02, -0.12, 0.08],
        [-0.04, 0.02, -0.14], [0.08, -0.06, -0.1]
      ];
      for (var i = 0; i < spots.length; i++) {
        var p = new THREE.Mesh(patchGeo, pho(C.ink, 20));
        p.position.set(spots[i][0], spots[i][1], spots[i][2]);
        g.add(p);
      }
      g.scale.set(1.2, 1.2, 1.2);
      g.userData.ball = ball;
      return g;
    }

    function makeCone() {
      var g = new THREE.Group();
      var cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 10), pho(C.cone, 35));
      cone.position.y = 0.24;
      g.add(cone);
      var band = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.06, 10), pho(C.cream, 20));
      band.position.y = 0.22;
      g.add(band);
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 10), lam(C.ink));
      base.position.y = 0.02;
      g.add(base);
      return g;
    }

    var bot = makeBot(C.coral, false);
    var ball = makeBall();
    var botShadow = blob(0.3);
    var ballShadow = blob(0.18);
    var faceArrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 8), pho(C.sun, 40));
    faceArrow.rotation.z = -Math.PI / 2;
    scene.add(bot); scene.add(ball); scene.add(botShadow); scene.add(ballShadow); scene.add(faceArrow);

    var extras = new THREE.Group();
    scene.add(extras);
    var pathGroup = new THREE.Group();
    scene.add(pathGroup);
    var confetti = [];

    var frames = 0;
    var running = true;
    var hidden = false;
    var lastLevel = -1;
    var lastSig = '';
    var t0 = performance.now();

    function clearGroup(g) {
      while (g.children.length) {
        var ch = g.children[0];
        g.remove(ch);
        if (ch.geometry) ch.geometry.dispose();
      }
    }

    function rebuildLevel(lv) {
      clearGroup(extras);
      (lv.cones || []).forEach(function(c) {
        var cone = makeCone();
        cone.position.set(wx(c.x), 0, wz(c.y));
        extras.add(cone);
        var sh = blob(0.2);
        sh.position.set(wx(c.x), 0.025, wz(c.y));
        extras.add(sh);
      });
      (lv.defenders || []).forEach(function(d) {
        var def = makeBot(C.purple, false);
        def.position.set(wx(d.x), 0, wz(d.y));
        def.rotation.y = Math.PI;
        extras.add(def);
        var sh = blob(0.26);
        sh.position.set(wx(d.x), 0.025, wz(d.y));
        extras.add(sh);
      });
      extras.userData.goalie = null;
      extras.userData.goalieShadow = null;
      lastLevel = lv.id;
    }

    function dedupe(pts) {
      var out = [];
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (!out.length || Math.abs(out[out.length - 1].x - p.x) + Math.abs(out[out.length - 1].z - p.z) > 0.02) {
          out.push(p);
        }
      }
      return out;
    }

    function simplifyColinear(pts) {
      if (pts.length < 3) return pts.slice();
      var out = [pts[0]];
      for (var i = 1; i < pts.length - 1; i++) {
        var a = out[out.length - 1], b = pts[i], c = pts[i + 1];
        var abx = b.x - a.x, abz = b.z - a.z, bcx = c.x - b.x, bcz = c.z - b.z;
        var cross = abx * bcz - abz * bcx;
        if (Math.abs(cross) > 0.002) out.push(b);
      }
      out.push(pts[pts.length - 1]);
      return out;
    }

    function roundCorners(pts, radius) {
      pts = simplifyColinear(dedupe(pts));
      if (pts.length < 3) return pts;
      var out = [pts[0]];
      for (var i = 1; i < pts.length - 1; i++) {
        var a = pts[i - 1], b = pts[i], c = pts[i + 1];
        var v1x = b.x - a.x, v1z = b.z - a.z;
        var v2x = c.x - b.x, v2z = c.z - b.z;
        var l1 = Math.sqrt(v1x * v1x + v1z * v1z) || 1;
        var l2 = Math.sqrt(v2x * v2x + v2z * v2z) || 1;
        var r = Math.min(radius, l1 * 0.45, l2 * 0.45);
        var p1 = {x: b.x - v1x / l1 * r, z: b.z - v1z / l1 * r};
        var p2 = {x: b.x + v2x / l2 * r, z: b.z + v2z / l2 * r};
        out.push(p1);
        for (var s = 1; s <= 6; s++) {
          var t = s / 7;
          var u = 1 - t;
          out.push({
            x: u * u * p1.x + 2 * u * t * b.x + t * t * p2.x,
            z: u * u * p1.z + 2 * u * t * b.z + t * t * p2.z
          });
        }
        out.push(p2);
      }
      out.push(pts[pts.length - 1]);
      return out;
    }

    function ribbon(points, color, radius, y, hop) {
      if (!points || points.length < 2) return;
      var v3 = [];
      for (var i = 0; i < points.length; i++) {
        var t = points.length === 1 ? 0 : i / (points.length - 1);
        var yy = y + (hop ? Math.sin(t * Math.PI) * hop : 0);
        v3.push(new THREE.Vector3(points[i].x, yy, points[i].z));
      }
      var curve = new THREE.CatmullRomCurve3(v3, false, 'catmullrom', 0.15);
      var geo = new THREE.TubeGeometry(curve, Math.max(12, points.length * 3), radius, 8, false);
      var mesh = new THREE.Mesh(geo, pho(color, 30));
      pathGroup.add(mesh);
      var tip = points[points.length - 1];
      var prev = points[points.length - 2];
      var arrow = new THREE.Mesh(new THREE.ConeGeometry(radius * 2.1, radius * 4.2, 8), pho(color, 30));
      var dx = tip.x - prev.x, dz = tip.z - prev.z;
      arrow.position.set(tip.x, y + (hop || 0) * 0.05, tip.z);
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, 0, dz).normalize());
      pathGroup.add(arrow);
    }

    function pathFrom(list, upToTick) {
      var pts = [];
      (list || []).forEach(function(p) {
        if (upToTick == null || p.tick <= upToTick) pts.push({x: wx(p.x), z: wz(p.y)});
      });
      return pts;
    }

    function kickIndex(sim) {
      if (!sim || !sim.ballPath) return sim && sim.botPath ? sim.botPath.length : 0;
      // Kick starts when the ball leaves the dribble offset.
      var botPath = sim.botPath || [];
      if (!botPath.length) return 0;
      var lastBot = botPath[botPath.length - 1];
      for (var i = 0; i < sim.ballPath.length; i++) {
        if (sim.ballPath[i].tick >= lastBot.tick) return i;
      }
      return sim.ballPath.length - 1;
    }

    function refreshLines(lv, st) {
      clearGroup(pathGroup);
      var preview = null;
      if (st.sim) preview = st.sim;
      else if (st.blocks && st.blocks.length) preview = api.simulateLevel(lv, st.blocks);
      if (!preview) return;
      var tick = st.sim ? Math.floor(st.animTick) : 1e9;
      var runPts = pathFrom(preview.botPath, st.sim ? tick : 1e9);
      var kIdx = kickIndex(preview);
      var dribble = [];
      var shot = [];
      (preview.ballPath || []).forEach(function(p, i) {
        if (st.sim && p.tick > tick) return;
        var pt = {x: wx(p.x), z: wz(p.y)};
        if (i <= kIdx) dribble.push(pt);
        else shot.push(pt);
      });
      var runColor = st.sim ? (preview.pass ? C.gold : C.miss) : 0xFFE08A;
      if (runPts.length > 1) ribbon(roundCorners(runPts, 0.28), runColor, 0.055, 0.06, 0);
      if (dribble.length > 1 && runPts.length < 2) ribbon(roundCorners(dribble, 0.22), runColor, 0.04, 0.055, 0);
      if (shot.length > 1) ribbon(shot, preview.pass ? C.coral : C.shot, 0.07, 0.08, 0.28);
    }

    function poseActors(lv, st, now) {
      var botPt = {x: lv.start.x, y: lv.start.y, heading: lv.start.heading || 0};
      var ballPt = {
        x: lv.start.x + 22 * Math.cos((lv.start.heading || 0) * Math.PI / 180),
        y: lv.start.y + 22 * Math.sin((lv.start.heading || 0) * Math.PI / 180)
      };
      var curTick = 0;
      if (st.sim) {
        curTick = Math.floor(st.animTick);
        for (var bp = 0; bp < st.sim.botPath.length; bp++) {
          if (st.sim.botPath[bp].tick <= curTick) botPt = st.sim.botPath[bp];
        }
        for (var kp = 0; kp < st.sim.ballPath.length; kp++) {
          if (st.sim.ballPath[kp].tick <= curTick) ballPt = st.sim.ballPath[kp];
        }
      }
      var moving = !!(st.playing);
      var bob = moving ? Math.abs(Math.sin(now / 90)) * 0.05 : 0.01 + Math.sin(now / 420) * 0.012;
      bot.position.set(wx(botPt.x), bob, wz(botPt.y));
      bot.rotation.y = -(botPt.heading || 0) * Math.PI / 180;
      botShadow.position.set(wx(botPt.x), 0.025, wz(botPt.y));
      var faceRad = (botPt.heading || 0) * Math.PI / 180;
      faceArrow.position.set(wx(botPt.x) + Math.cos(faceRad) * 0.72, 0.08, wz(botPt.y) + Math.sin(faceRad) * 0.72);
      faceArrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(faceRad), 0, Math.sin(faceRad)));
      var hop = 0;
      if (st.sim && st.playing) {
        var kIdx = kickIndex(st.sim);
        var lastBall = st.sim.ballPath[Math.min(st.sim.ballPath.length - 1, Math.max(0, curTick))];
        if (st.sim.ballPath[kIdx] && ballPt.tick >= st.sim.ballPath[kIdx].tick) {
          hop = 0.12 + Math.abs(Math.sin(now / 70)) * 0.08;
        }
      }
      ball.position.set(wx(ballPt.x), 0.26 + hop, wz(ballPt.y));
      ball.rotation.x += moving ? 0.18 : 0.01;
      ball.rotation.z += moving ? 0.12 : 0;
      ballShadow.position.set(wx(ballPt.x), 0.025, wz(ballPt.y));

      if (lv.goalie) {
        if (!extras.userData.goalie) {
          extras.userData.goalie = makeBot(C.sun, true);
          extras.add(extras.userData.goalie);
          extras.userData.goalieShadow = blob(0.26);
          extras.add(extras.userData.goalieShadow);
        }
        var gy = api.goalieYAt(lv.goalie, st.sim ? curTick : Math.floor(Date.now() / 40));
        extras.userData.goalie.position.set(wx(lv.goalie.x), 0, wz(gy));
        extras.userData.goalie.rotation.y = Math.PI;
        extras.userData.goalieShadow.position.set(wx(lv.goalie.x), 0.025, wz(gy));
      } else if (extras.userData.goalie) {
        extras.remove(extras.userData.goalie);
        extras.remove(extras.userData.goalieShadow);
        extras.userData.goalie = null;
      }
    }

    function burstConfetti() {
      for (var i = 0; i < 18; i++) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.02), basic(
          [C.sun, C.coral, C.teal, 0x1FA463][i % 4]
        ));
        m.position.set(wx(pitch.goalX) - 0.2, 0.6 + Math.random() * 0.4, (Math.random() - 0.5) * 2);
        m.userData.vx = -0.04 - Math.random() * 0.05;
        m.userData.vy = 0.04 + Math.random() * 0.05;
        m.userData.vz = (Math.random() - 0.5) * 0.06;
        m.userData.life = 1;
        scene.add(m);
        confetti.push(m);
      }
    }

    function fit() {
      var w = host.clientWidth || 800;
      var h = host.clientHeight || 560;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      // High on the near sideline: whole pitch, facing and distances readable.
      // High on the near sideline, pulled back so the whole pitch and goal fit.
      // High 3/4 view: whole pitch, distances, and a bot facing away still shows ball + arrow.
      camera.position.set(0.25, 15.4, 5.6);
      camera.lookAt(0.4, 0.0, -0.15);
    }

    function onVis() { hidden = document.hidden; }
    document.addEventListener('visibilitychange', onVis);
    root.addEventListener('resize', fit);
    fit();

    var lastPass = false;
    function frame(now) {
      if (!running) return;
      requestAnimationFrame(frame);
      if (hidden) return;
      frames++;
      var lv = api.getLevel();
      var st = api.getState();
      if (!lv) return;
      if (lv.id !== lastLevel) {
        extras.userData.goalie = null;
        rebuildLevel(lv);
      }
      if (st.sim && st.playing) api.advance();
      poseActors(lv, api.getState(), now || performance.now());
      var sig = lv.id + ':' + (st.blocks ? st.blocks.length : 0) + ':' +
        (st.sim ? Math.floor(st.animTick) + ':' + st.sim.outcome : 'p') + ':' +
        JSON.stringify(st.blocks || []);
      if (sig !== lastSig) {
        lastSig = sig;
        refreshLines(lv, api.getState());
      }
      if (st.sim && st.sim.pass && !lastPass) burstConfetti();
      lastPass = !!(st.sim && st.sim.pass);
      for (var i = confetti.length - 1; i >= 0; i--) {
        var p = confetti[i];
        p.position.x += p.userData.vx;
        p.position.y += p.userData.vy;
        p.position.z += p.userData.vz;
        p.userData.vy -= 0.003;
        p.userData.life -= 0.016;
        p.rotation.x += 0.1;
        if (p.userData.life <= 0 || p.position.y < 0) {
          scene.remove(p);
          confetti.splice(i, 1);
        }
      }
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);

    return {
      mode: '3d',
      canvas: canvas,
      resize: fit,
      destroy: function() {
        running = false;
        document.removeEventListener('visibilitychange', onVis);
        root.removeEventListener('resize', fit);
        renderer.dispose();
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      },
      debug: function() {
        var lv = api.getLevel();
        var st = api.getState();
        return {
          mode: '3d',
          frames: frames,
          webgl: 1,
          level: lv && lv.id,
          bot: {x: bot.position.x, y: bot.position.y, z: bot.position.z, heading: bot.rotation.y},
          ball: {x: ball.position.x, y: ball.position.y, z: ball.position.z},
          pathMeshes: pathGroup.children.length,
          playing: !!st.playing,
          blocks: (st.blocks || []).length
        };
      }
    };
  }

  root.ThinkaRoboSoccer3D = {create: create, webglOk: webglOk};
})(typeof window !== 'undefined' ? window : globalThis);
