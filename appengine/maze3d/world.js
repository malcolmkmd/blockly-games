/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Bot's 3D Maze: the three.js world (third-party/three/three.min.js).
 *
 *   var view = Maze3DWorld.create(hostEl, {fast: false});   // null: no WebGL
 *   view.setLevel(level);             // build the board, bot at the start
 *   view.reset();                     // bot, stars and bridge back to the start
 *   view.play(events, {onStep, onDone});   // animate Maze3DLevels.simulate() events
 *   view.debug();                     // test hook: {mode, bot, anim, frames, ...}
 *
 * Kept light for school laptops: low-poly shapes, Lambert/Phong materials,
 * blob shadows instead of shadow maps, pixel ratio capped at 1.5, no
 * post-processing, and no frames at all while the tab is hidden.
 */
(function(root) {
  'use strict';

  var THREE = root.THREE;
  var TILE = 1;
  var STEP = 0.2;          // world height of one half step
  var BASE = 0.28;         // top of a height-0 tile
  var WATER_Y = 0.06;
  var BOT_SCALE = 1.45;

  var C = {
    path: 0xFFE6A6, pathHi: 0xFFF4D2, pathSide: 0xF2B85F,
    grass: 0x8FD86E, grassHi: 0xA6E584, grassSide: 0xC08A56,
    water: 0x79D3DD, waterDeep: 0x5BC2D2,
    leaf: 0x2DBE8C, leaf2: 0x23A97B, trunk: 0xA86A3E, bush: 0x3CC995,
    rock: 0xB7A6CB, rockLip: 0x9A87B3,
    star: 0xFFC83D, coral: 0xFF6F5C, coralLip: 0xD24A3B, teal: 0x1DB7A6,
    berry: 0xC5467E, sun: 0xFFC83D, plum: 0x4B2C60, cream: 0xFFF6E6,
    screen: 0x1D4A53, face: 0x8AF3E3, plank: 0xE7A967, plankSide: 0xB97A45,
    cloud: 0xFFFFFF
  };

  function webglOk() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) { return false; }
  }

  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function easeOutBack(k) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); }
  function clamp01(k) { return k < 0 ? 0 : (k > 1 ? 1 : k); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function sfx(name) {
    try { if (root.ThinkaSfx && root.ThinkaSfx.play) root.ThinkaSfx.play(name); } catch (e) {}
  }
  function seeded(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function roundedSquare(size, r) {
    var s = size / 2;
    var sh = new THREE.Shape();
    sh.moveTo(-s + r, -s);
    sh.lineTo(s - r, -s);
    sh.quadraticCurveTo(s, -s, s, -s + r);
    sh.lineTo(s, s - r);
    sh.quadraticCurveTo(s, s, s - r, s);
    sh.lineTo(-s + r, s);
    sh.quadraticCurveTo(-s, s, -s, s - r);
    sh.lineTo(-s, -s + r);
    sh.quadraticCurveTo(-s, -s, -s + r, -s);
    return sh;
  }

  function roundedRect(w, h, r) {
    var x = w / 2, y = h / 2;
    var sh = new THREE.Shape();
    sh.moveTo(-x + r, -y);
    sh.lineTo(x - r, -y);
    sh.quadraticCurveTo(x, -y, x, -y + r);
    sh.lineTo(x, y - r);
    sh.quadraticCurveTo(x, y, x - r, y);
    sh.lineTo(-x + r, y);
    sh.quadraticCurveTo(-x, y, -x, y - r);
    sh.lineTo(-x, -y + r);
    sh.quadraticCurveTo(-x, -y, -x + r, -y);
    return sh;
  }

  function starShape(outer, inner) {
    var sh = new THREE.Shape();
    for (var i = 0; i < 10; i++) {
      var a = Math.PI / 2 + i * Math.PI / 5;
      var r = i % 2 ? inner : outer;
      var x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    sh.closePath();
    return sh;
  }

  function create(host, opts) {
    opts = opts || {};
    if (!THREE || !host || !webglOk()) return null;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'low-power'});
    } catch (e) {
      return null;
    }
    if (!renderer || !renderer.getContext()) return null;
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    var canvas = renderer.domElement;
    canvas.className = 'm3-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(34, 1.4, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xFFF7E4, 0xE9B979, 1.55));
    var sunLight = new THREE.DirectionalLight(0xFFFFFF, 1.75);
    sunLight.position.set(-3, 8, 5);
    scene.add(sunLight);
    var rim = new THREE.DirectionalLight(0xFFE0B0, 0.55);
    rim.position.set(5, 3, -4);
    scene.add(rim);

    // ---------- shared geometry / materials ----------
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
    function pho(hex, shininess, extra) {
      var key = 'p' + hex + ':' + shininess + (extra ? JSON.stringify(extra) : '');
      if (!mats[key]) {
        var o = {color: hex, shininess: shininess, specular: 0x3A3A3A};
        if (extra) for (var k in extra) o[k] = extra[k];
        mats[key] = new THREE.MeshPhongMaterial(o);
      }
      return mats[key];
    }
    function basic(hex, extra) {
      var key = 'b' + hex + (extra ? JSON.stringify(extra) : '');
      if (!mats[key]) {
        var o = {color: hex};
        if (extra) for (var k in extra) o[k] = extra[k];
        mats[key] = new THREE.MeshBasicMaterial(o);
      }
      return mats[key];
    }

    var geoCache = {};
    function tileGeo(height) {
      var k = 't' + height.toFixed(3);
      if (!geoCache[k]) {
        var g = new THREE.ExtrudeGeometry(roundedSquare(0.9, 0.13), {
          depth: Math.max(0.05, height - 0.08), bevelEnabled: true, bevelThickness: 0.04,
          bevelSize: 0.035, bevelSegments: 2, curveSegments: 4
        });
        g.rotateX(-Math.PI / 2);
        geoCache[k] = g;
      }
      return geoCache[k];
    }
    var insetGeo = new THREE.ShapeGeometry(roundedSquare(0.66, 0.12), 4);
    insetGeo.rotateX(-Math.PI / 2);
    var blobGeo = new THREE.CircleGeometry(0.5, 20);
    blobGeo.rotateX(-Math.PI / 2);
    var blobMat = basic(0x7A4A20, {transparent: true, opacity: 0.18, depthWrite: false});
    var sphere = new THREE.SphereGeometry(1, 18, 12);
    var lowSphere = new THREE.IcosahedronGeometry(1, 1);
    var starGeo = new THREE.ExtrudeGeometry(starShape(0.2, 0.09), {depth: 0.06, bevelEnabled: true,
      bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 1});
    starGeo.center();

    // ---------- water with a moving shimmer ----------
    var shimmerTex = (function() {
      var c = document.createElement('canvas');
      c.width = c.height = 128;
      var g = c.getContext('2d');
      g.clearRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = 3;
      g.lineCap = 'round';
      for (var i = 0; i < 9; i++) {
        var x = seeded(i) * 128, y = seeded(i + 40) * 128, w = 14 + seeded(i + 80) * 22;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + w / 2, y - 4, x + w, y);
        g.stroke();
      }
      var t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(7, 7);
      return t;
    })();
    var shimmerMat = new THREE.MeshBasicMaterial({map: shimmerTex, transparent: true, opacity: 0.65, depthWrite: false});
    shimmerTex.repeat.set(0.45, 0.45);

    // ---------- clouds (drift slowly behind the board) ----------
    var clouds = [];
    for (var ci = 0; ci < 4; ci++) {
      var cg = new THREE.Group();
      for (var p = 0; p < 4; p++) {
        var puff = new THREE.Mesh(sphere, lam(C.cloud, {transparent: true, opacity: 0.95}));
        var s = 0.42 + seeded(ci * 9 + p) * 0.3;
        puff.scale.set(s * 1.3, s * 0.8, s);
        puff.position.set((p - 1.5) * 0.48, seeded(p + ci) * 0.18, 0);
        cg.add(puff);
      }
      cg.userData.speed = 0.12 + seeded(ci + 3) * 0.1;
      scene.add(cg);
      clouds.push(cg);
    }

    // ---------- particles (confetti, sparkles, dust, splash) ----------
    var PMAX = 180;
    var pGeo = new THREE.PlaneGeometry(0.09, 0.06);
    var pMesh = new THREE.InstancedMesh(pGeo, new THREE.MeshBasicMaterial({side: THREE.DoubleSide}), PMAX);
    pMesh.frustumCulled = false;
    var parts = [];
    var tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(),
        tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();
    for (var pi = 0; pi < PMAX; pi++) {
      parts.push({life: 0});
      tmpM.makeScale(0, 0, 0);
      pMesh.setMatrixAt(pi, tmpM);
      pMesh.setColorAt(pi, tmpC.set(0xFFFFFF));
    }
    scene.add(pMesh);
    function emit(x, y, z, n, o) {
      o = o || {};
      var cols = o.colors || [C.coral, C.teal, C.sun, C.berry, 0x8B6CF6];
      for (var i = 0; i < PMAX && n > 0; i++) {
        var q = parts[i];
        if (q.life > 0) continue;
        n--;
        var a = Math.random() * Math.PI * 2;
        var sp = (o.speed || 2) * (0.5 + Math.random() * 0.7);
        q.x = x + (Math.random() - 0.5) * (o.spread || 0.2);
        q.y = y;
        q.z = z + (Math.random() - 0.5) * (o.spread || 0.2);
        q.vx = Math.cos(a) * sp * (o.flat ? 1 : 0.5);
        q.vz = Math.sin(a) * sp * (o.flat ? 1 : 0.5);
        q.vy = o.flat ? (0.2 + Math.random() * 0.4) : (o.up || 3) * (0.6 + Math.random() * 0.6);
        q.g = o.gravity == null ? 6 : o.gravity;
        q.life = q.max = (o.life || 1.4) * (0.7 + Math.random() * 0.5);
        q.size = (o.size || 1) * (0.7 + Math.random() * 0.6);
        q.rx = Math.random() * 6; q.ry = Math.random() * 6; q.spin = (Math.random() - 0.5) * 14;
        if (o.still) { q.vx = q.vy = q.vz = 0; q.g = 0; q.spin = 0; q.rx = -Math.PI / 2; q.ry = 0; q.x = x; q.z = z; }
        pMesh.setColorAt(i, tmpC.set(cols[i % cols.length]));
      }
      if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
    }
    function stepParticles(dt) {
      var any = false;
      for (var i = 0; i < PMAX; i++) {
        var q = parts[i];
        if (q.life <= 0) continue;
        any = true;
        q.life -= dt;
        q.vy -= q.g * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        q.rx += q.spin * dt; q.ry += q.spin * 0.7 * dt;
        var s = q.life > 0 ? q.size * Math.min(1, q.life / (q.max * 0.4)) : 0;
        tmpE.set(q.rx, q.ry, 0);
        tmpQ.setFromEuler(tmpE);
        tmpM.compose(tmpV.set(q.x, q.y, q.z), tmpQ, tmpS.set(s, s, s));
        pMesh.setMatrixAt(i, tmpM);
      }
      if (any || pMesh.userData.dirty) {
        pMesh.instanceMatrix.needsUpdate = true;
        pMesh.userData.dirty = any;
      }
    }

    // ---------- jump trail: a dotted arc from take-off to landing ----------
    var trailMat = new THREE.MeshBasicMaterial({color: 0xFFFFFF, transparent: true, opacity: 0, depthWrite: false});
    var trail = [];
    for (var ti = 0; ti < 13; ti++) {
      var dot = new THREE.Mesh(sphere, trailMat);
      dot.scale.setScalar(0.045);
      dot.visible = false;
      scene.add(dot);
      trail.push(dot);
    }
    var trailLife = 0;
    function showTrail(fx, fy, fz, ev) {
      var to = ev.to;
      var tx = wx(to.x), tz = wz(to.y), ty = ev.type === 'splash' ? WATER_Y : topY(to.h);
      var pk = 1.0 + Math.max(0, ty - fy);
      trail.forEach(function(d, i) {
        var u = (i + 1) / (trail.length + 1);
        d.position.set(lerp(fx, tx, u), lerp(fy, ty, u) + Math.sin(u * Math.PI) * pk + 0.05, lerp(fz, tz, u));
        d.visible = true;
      });
      trailLife = 1;
      trailMat.opacity = 0.95;
    }
    function stepTrail(dt) {
      if (trailLife <= 0) return;
      // Stays while the bot is in the air, then fades out.
      if (!(anim && (anim.ev.type === 'jump' || anim.ev.type === 'splash'))) trailLife -= dt * 2.2 * speed;
      trailMat.opacity = Math.max(0, Math.min(0.95, trailLife));
      if (trailLife <= 0) trail.forEach(function(d) { d.visible = false; });
    }

    // ---------- Thinka Bot ----------
    var bot = buildBot();
    scene.add(bot.root);
    scene.add(bot.ground);

    function buildBot() {
      // Cycle 13: a softer, chibi Thinka Bot that matches the approved 2D
      // bot (common/thinka-bot.js): a big cream pillow head with a dark
      // teal screen face, big glowing eyes with glints, pink blush, teal
      // ear pills, a sunny antenna, a small coral bean body with a cream
      // belly, sunny mittens and berry feet. A little wind-up key on its
      // back shows which way it faces even when the face looks at you.
      var rootG = new THREE.Group();
      // Shadow and direction arrow stay on the ground (a jump really leaves it).
      var ground = new THREE.Group();
      var shadow = new THREE.Mesh(blobGeo, new THREE.MeshBasicMaterial({color: 0x7A4A20, transparent: true, opacity: 0.18, depthWrite: false}));
      shadow.scale.set(0.62, 1, 0.62);
      shadow.position.y = 0.012;
      ground.add(shadow);
      // Direction marker: a big soft teal arrow on the floor, in front of the feet.
      var arrowShape = new THREE.Shape();
      arrowShape.moveTo(0, 0.15);
      arrowShape.lineTo(0.15, -0.02);
      arrowShape.lineTo(0.06, -0.02);
      arrowShape.lineTo(0.06, -0.11);
      arrowShape.lineTo(-0.06, -0.11);
      arrowShape.lineTo(-0.06, -0.02);
      arrowShape.lineTo(-0.15, -0.02);
      arrowShape.closePath();
      var arrowGeo = new THREE.ShapeGeometry(arrowShape);
      arrowGeo.rotateX(-Math.PI / 2);
      // Drawn on top of everything, so it still shows when Thinka Bot faces
      // away from you and its big head would hide the floor in front of it.
      var arrow = new THREE.Mesh(arrowGeo, basic(C.teal, {transparent: true, opacity: 0.9, depthWrite: false, depthTest: false}));
      arrow.renderOrder = 5;
      arrow.position.set(0, 0.018, 0.46);
      // ShapeGeometry points +y; after rotateX it points -z. Flip so it points +z (forward).
      arrow.scale.set(1.2, 1, -1.2);
      ground.add(arrow);

      var body = new THREE.Group();          // squash and stretch pivot (feet)
      rootG.add(body);
      var footMat = pho(C.berry, 40);
      var feet = [];
      [-1, 1].forEach(function(side) {
        var f = new THREE.Mesh(sphere, footMat);
        f.scale.set(0.075, 0.05, 0.095);
        f.position.set(side * 0.085, 0.05, 0.02);
        body.add(f);
        feet.push(f);
      });
      var torso = new THREE.Mesh(sphere, pho(C.coral, 60));
      torso.scale.set(0.175, 0.17, 0.155);
      torso.position.y = 0.22;
      body.add(torso);
      var belly = new THREE.Mesh(sphere, pho(C.cream, 30));
      belly.scale.set(0.095, 0.08, 0.04);
      belly.position.set(0, 0.2, 0.128);
      body.add(belly);
      var btnA = new THREE.Mesh(sphere, basic(C.teal));
      btnA.scale.set(0.022, 0.022, 0.012);
      btnA.position.set(-0.035, 0.205, 0.165);
      body.add(btnA);
      var btnB = new THREE.Mesh(sphere, basic(C.sun));
      btnB.scale.set(0.022, 0.022, 0.012);
      btnB.position.set(0.035, 0.205, 0.165);
      body.add(btnB);
      // The wind-up key on its back (turns slowly; it marks the back).
      var key = new THREE.Group();
      key.position.set(0, 0.24, -0.16);
      var keyStem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.07, 8), pho(C.sun, 60));
      keyStem.rotation.x = Math.PI / 2;
      keyStem.position.z = -0.03;
      key.add(keyStem);
      var keyBow = new THREE.Group();
      keyBow.position.z = -0.07;
      [-1, 1].forEach(function(side) {
        var lobe = new THREE.Mesh(sphere, pho(C.sun, 60));
        lobe.scale.set(0.05, 0.035, 0.015);
        lobe.position.x = side * 0.045;
        keyBow.add(lobe);
      });
      key.add(keyBow);
      body.add(key);
      var hands = [];
      [-1, 1].forEach(function(side) {
        var arm = new THREE.Group();
        arm.position.set(side * 0.16, 0.27, 0);
        var sleeve = new THREE.Mesh(sphere, pho(C.coral, 60));
        sleeve.scale.set(0.04, 0.065, 0.04);
        sleeve.position.set(side * 0.025, -0.04, 0);
        sleeve.rotation.z = side * 0.5;
        arm.add(sleeve);
        var hnd = new THREE.Mesh(sphere, pho(C.sun, 50));
        hnd.scale.setScalar(0.058);
        hnd.position.set(side * 0.05, -0.1, 0.01);
        arm.add(hnd);
        body.add(arm);
        hands.push(arm);
      });
      // Head: a big soft pillow (about half of Thinka Bot's height).
      var neck = new THREE.Group();          // bobs a little behind the body
      neck.position.y = 0.38;
      body.add(neck);
      var head = new THREE.Group();          // turns (and may look at you)
      head.position.y = 0.22;
      neck.add(head);
      var skullGeo = new THREE.ExtrudeGeometry(roundedRect(0.46, 0.3, 0.13), {depth: 0.22, bevelEnabled: true,
        bevelThickness: 0.1, bevelSize: 0.075, bevelSegments: 5, curveSegments: 8});
      skullGeo.center();
      var skull = new THREE.Mesh(skullGeo, pho(C.cream, 50));
      head.add(skull);
      var FRONT = 0.21;
      var screenGeo = new THREE.ExtrudeGeometry(roundedRect(0.42, 0.27, 0.11), {depth: 0.012, bevelEnabled: true,
        bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8});
      screenGeo.center();
      var screen = new THREE.Mesh(screenGeo, pho(C.screen, 90));
      screen.position.set(0, -0.005, FRONT + 0.006);
      head.add(screen);
      var disc = new THREE.CircleGeometry(1, 28);
      var faceZ = FRONT + 0.028;   // just in front of the screen (its front is at FRONT + 0.022)
      var eyes = [], happy = [];
      var arcGeo = new THREE.TorusGeometry(0.042, 0.012, 6, 14, Math.PI);
      [-1, 1].forEach(function(side) {
        var eg = new THREE.Group();
        eg.position.set(side * 0.095, 0.012, faceZ);
        var halo = new THREE.Mesh(disc, basic(C.face, {transparent: true, opacity: 0.28, depthWrite: false}));
        halo.scale.set(0.078, 0.092, 1);
        eg.add(halo);
        var white = new THREE.Mesh(disc, basic(C.face));
        white.scale.set(0.056, 0.068, 1);
        white.position.z = 0.003;
        eg.add(white);
        var shine = new THREE.Mesh(disc, basic(0xE9FFFB, {transparent: true, opacity: 0.8}));
        shine.scale.set(0.024, 0.018, 1);
        shine.position.set(-0.018, 0.03, 0.005);
        eg.add(shine);
        var pupil = new THREE.Mesh(disc, basic(0x0E3138));
        pupil.scale.set(0.029, 0.036, 1);
        pupil.position.set(side * 0.006, -0.008, 0.007);
        eg.add(pupil);
        var glint = new THREE.Mesh(disc, basic(0xFFFFFF));
        glint.scale.setScalar(0.011);
        glint.position.set(side * 0.006 + 0.01, 0.006, 0.009);
        eg.add(glint);
        head.add(eg);
        eyes.push(eg);
        var h = new THREE.Mesh(arcGeo, basic(C.face));
        h.position.set(side * 0.095, -0.005, faceZ + 0.004);
        h.visible = false;
        head.add(h);
        happy.push(h);
        // Pink blush on the lower corners of the face.
        var blush = new THREE.Mesh(disc, basic(0xFF8D7B, {transparent: true, opacity: 0.85}));
        blush.scale.set(0.04, 0.024, 1);
        blush.position.set(side * 0.165, -0.078, faceZ + 0.002);
        head.add(blush);
        // Teal ear pills on both sides.
        var ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.09, 4, 10), pho(C.teal, 60));
        ear.position.set(side * 0.315, -0.01, 0);
        head.add(ear);
      });
      var smile = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 6, 14, Math.PI), basic(C.face));
      smile.rotation.z = Math.PI;
      smile.position.set(0, -0.07, faceZ + 0.004);
      head.add(smile);
      // A soft white shine on the top of the head, like the 2D bot.
      var gloss = new THREE.Mesh(sphere, basic(0xFFFFFF, {transparent: true, opacity: 0.55, depthWrite: false}));
      gloss.scale.set(0.09, 0.02, 0.05);
      gloss.position.set(-0.12, 0.218, 0.1);
      head.add(gloss);
      var antenna = new THREE.Group();
      antenna.position.set(0, 0.24, 0);
      head.add(antenna);
      var stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), basic(C.plum));
      stick.position.y = 0.065;
      antenna.add(stick);
      var ball = new THREE.Mesh(sphere, pho(C.sun, 80, {emissive: 0x7A5200}));
      ball.scale.setScalar(0.055);
      ball.position.y = 0.15;
      antenna.add(ball);
      var ballGlow = new THREE.Mesh(sphere, basic(C.sun, {transparent: true, opacity: 0.25, depthWrite: false}));
      ballGlow.scale.setScalar(0.085);
      ballGlow.position.y = 0.15;
      antenna.add(ballGlow);
      return {root: rootG, ground: ground, body: body, neck: neck, head: head, eyes: eyes, happy: happy, smile: smile, hands: hands,
        feet: feet, antenna: antenna, shadow: shadow, arrow: arrow, ball: ball, key: keyBow, headYaw: 0};
    }

    // ---------- level state ----------
    var level = null, board = null;
    var cols = 1, rows = 1;
    var state = {x: 0, y: 0, h: 0, dir: 0};
    var stars = [], trees = [], flag = null, button = null, bridgeTiles = [], extras = [];

    function wx(x) { return (x - (cols - 1) / 2) * TILE; }
    function wz(y) { return (y - (rows - 1) / 2) * TILE; }
    function topY(h) { return BASE + h * STEP; }
    function dirAngle(d) { return [Math.PI, Math.PI / 2, 0, -Math.PI / 2][d]; }

    function clearBoard() {
      if (board) scene.remove(board);
      board = new THREE.Group();
      scene.add(board);
      stars = []; trees = []; bridgeTiles = []; extras = []; flag = null; button = null;
    }

    function addTile(group, x, z, top, capHex, sideHex, hiHex) {
      var bottom = -0.5;
      var m = new THREE.Mesh(tileGeo(top - bottom), [lam(capHex), lam(sideHex)]);
      m.position.set(x, bottom, z);
      group.add(m);
      var inset = new THREE.Mesh(insetGeo, lam(hiHex));
      inset.position.set(x, top + 0.002, z);
      group.add(inset);
      return m;
    }

    function addTree(x, z, top, seed) {
      var g = new THREE.Group();
      g.position.set(x, top, z);
      var kind = seed < 0.55 ? 'tree' : 'bush';
      if (kind === 'tree') {
        var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8), lam(C.trunk));
        trunk.position.y = 0.15;
        g.add(trunk);
        var crown = new THREE.Mesh(lowSphere, lam(seed < 0.3 ? C.leaf : C.leaf2, {flatShading: true}));
        crown.scale.set(0.28, 0.3, 0.28);
        crown.position.y = 0.5;
        g.add(crown);
        var crown2 = new THREE.Mesh(lowSphere, lam(C.bush, {flatShading: true}));
        crown2.scale.setScalar(0.16);
        crown2.position.set(0.1, 0.68, 0.05);
        g.add(crown2);
      } else {
        for (var i = 0; i < 3; i++) {
          var b = new THREE.Mesh(lowSphere, lam(i === 1 ? C.leaf : C.bush, {flatShading: true}));
          var s = 0.17 + seeded(seed * 10 + i) * 0.06;
          b.scale.set(s, s * 0.9, s);
          b.position.set((i - 1) * 0.15, s * 0.8, (i === 1 ? -0.06 : 0.04));
          g.add(b);
        }
        // A few flowers on the bush.
        for (var f = 0; f < 3; f++) {
          var fl = new THREE.Mesh(sphere, basic(f % 2 ? C.coral : C.sun));
          fl.scale.setScalar(0.03);
          fl.position.set((f - 1) * 0.16, 0.25 + seeded(seed + f) * 0.06, 0.16);
          g.add(fl);
        }
      }
      var sh = new THREE.Mesh(blobGeo, blobMat);
      sh.scale.setScalar(0.6);
      sh.position.y = 0.006;
      g.add(sh);
      g.userData.phase = seed * 6.28;
      board.add(g);
      trees.push(g);
    }

    function addStar(x, y) {
      var g = new THREE.Group();
      var h = topY(Number(level.map[y].charAt(x)) || 0);
      g.position.set(wx(x), h, wz(y));
      var st = new THREE.Mesh(starGeo, pho(C.star, 90, {emissive: 0x6A4500}));
      st.position.y = 0.32;
      g.add(st);
      var sh = new THREE.Mesh(blobGeo, blobMat);
      sh.scale.setScalar(0.32);
      sh.position.y = 0.006;
      g.add(sh);
      g.userData = {cell: [x, y], star: st, phase: (x + y) * 1.3, taken: false, fly: 0};
      board.add(g);
      stars.push(g);
    }

    function addFlag(x, y) {
      var g = new THREE.Group();
      var h = topY(Number(level.map[y].charAt(x)) || 0);
      g.position.set(wx(x), h, wz(y));
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 28), basic(C.teal));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.01;
      g.add(ring);
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 8), lam(C.plum));
      pole.position.set(0.24, 0.375, -0.2);
      g.add(pole);
      var knob = new THREE.Mesh(sphere, pho(C.sun, 60));
      knob.scale.setScalar(0.035);
      knob.position.set(0.24, 0.76, -0.2);
      g.add(knob);
      var cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.19, 6, 1), lam(C.coral, {side: THREE.DoubleSide}));
      cloth.geometry.translate(0.15, 0, 0);
      cloth.position.set(0.24, 0.62, -0.2);
      g.add(cloth);
      g.userData = {ring: ring, cloth: cloth, base: cloth.geometry.attributes.position.array.slice(0)};
      board.add(g);
      flag = g;
      if (level.home) {
        var hx = x, hy = y - 1;
        var house = new THREE.Group();
        var hh = topY(2);
        house.position.set(wx(hx), hh, wz(hy) - 0.06);
        house.scale.setScalar(0.85);
        var wall = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.4, 0.46), lam(C.cream));
        wall.position.y = 0.2;
        house.add(wall);
        var roof = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.32, 4), lam(C.coral, {flatShading: true}));
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 0.56;
        house.add(roof);
        var door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.02), lam(C.teal));
        door.position.set(0, 0.11, 0.235);
        house.add(door);
        var win = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), basic(C.sun));
        win.position.set(0.17, 0.25, 0.235);
        house.add(win);
        board.add(house);
        extras.push(house);
      }
    }

    function addRock(x, y) {
      var h = topY(Number(level.map[y].charAt(x)) || 0);
      var g = new THREE.Group();
      g.position.set(wx(x), h, wz(y));
      var r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), lam(C.rock, {flatShading: true}));
      r.scale.set(1.15, 0.8, 1);
      r.position.y = 0.14;
      r.rotation.y = 0.5;
      g.add(r);
      var r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), lam(C.rockLip, {flatShading: true}));
      r2.position.set(0.2, 0.06, 0.12);
      g.add(r2);
      var sh = new THREE.Mesh(blobGeo, blobMat);
      sh.scale.setScalar(0.55);
      sh.position.y = 0.006;
      g.add(sh);
      board.add(g);
    }

    function addButton(x, y) {
      var h = topY(Number(level.map[y].charAt(x)) || 0);
      var g = new THREE.Group();
      g.position.set(wx(x), h, wz(y));
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.06, 24), lam(C.cream));
      base.position.y = 0.03;
      g.add(base);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.08, 24), pho(C.berry, 80));
      cap.position.y = 0.09;
      g.add(cap);
      g.userData = {cap: cap};
      board.add(g);
      button = g;
    }

    function addBridge(cells) {
      cells.forEach(function(c, i) {
        var g = new THREE.Group();
        var m = new THREE.Mesh(tileGeo(0.36), [lam(C.plank), lam(C.plankSide)]);
        m.position.y = -0.08;
        g.add(m);
        for (var k = -1; k <= 1; k++) {
          var line = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.012, 0.02), lam(C.plankSide));
          line.position.set(0, BASE + 0.01, k * 0.22);
          g.add(line);
        }
        g.position.set(wx(c[0]), -0.9, wz(c[1]));
        g.userData = {rise: 0, delay: i * 0.12, up: false};
        board.add(g);
        bridgeTiles.push(g);
      });
    }

    function addLilyPads() {
      level.map.forEach(function(row, y) {
        for (var x = 0; x < row.length; x++) {
          if (row.charAt(x) !== '.') continue;
          if (level.bridge && level.bridge.some(function(c) { return c[0] === x && c[1] === y; })) continue;
          var r = seeded(x * 7 + y * 13 + 1);
          if (r > 0.5) continue;
          var pad = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14, 0.4, Math.PI * 1.8), lam(0x4FC77E));
          pad.rotation.x = -Math.PI / 2;
          pad.position.set(wx(x) + (r - 0.25) * 0.6, WATER_Y + 0.012, wz(y) + (seeded(x + y) - 0.5) * 0.4);
          pad.rotation.z = r * 6;
          board.add(pad);
          extras.push(pad);
        }
      });
    }

    /**
     * The board sits in a pond on a floating toy island (grass rim, soil
     * underneath) over the buttercream sky, like a little diorama.
     */
    function addDiorama() {
      var pw = cols + 1.0, ph = rows + 1.0, rim = 0.7;
      var isl = new THREE.ExtrudeGeometry(roundedRect(pw + rim * 2, ph + rim * 2, 1.0), {
        depth: 0.62, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 8});
      isl.rotateX(-Math.PI / 2);
      var island = new THREE.Mesh(isl, [lam(C.grass), lam(C.grassSide)]);
      island.position.y = -0.74;   // top sits just under the water
      board.add(island);
      var under = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 9, 2), lam(0xB0743F, {flatShading: true}));
      under.rotation.x = Math.PI;
      under.scale.set((pw + rim * 2) * 0.5, 1.3, (ph + rim * 2) * 0.5);
      under.position.y = -0.66 - 0.65;
      board.add(under);
      var pondGeo = new THREE.ShapeGeometry(roundedRect(pw, ph, 0.55), 6);
      pondGeo.rotateX(-Math.PI / 2);
      var pond = new THREE.Mesh(pondGeo, lam(C.water));
      pond.position.y = WATER_Y;
      board.add(pond);
      var sh = new THREE.Mesh(pondGeo, shimmerMat);
      sh.position.y = WATER_Y + 0.004;
      board.add(sh);
      // A sandy lip where the water meets the grass.
      var lipGeo = new THREE.ShapeGeometry(roundedRect(pw + 0.22, ph + 0.22, 0.62), 6);
      lipGeo.rotateX(-Math.PI / 2);
      var lip = new THREE.Mesh(lipGeo, lam(0xFFE2A3));
      lip.position.y = WATER_Y - 0.004;
      board.add(lip);
      // Rim decor: trees at the back and sides, low flowers and bushes at the front.
      var hx = pw / 2 + rim * 0.5, hz = ph / 2 + rim * 0.5;
      var spots = [];
      var nBack = Math.max(3, Math.round(cols * 0.8));
      for (var i = 0; i < nBack; i++) spots.push([-hx + (i + 0.5) * (2 * hx / nBack), -hz, 'tree']);
      var nSide = Math.max(2, Math.round(rows * 0.6));
      for (var j = 0; j < nSide; j++) {
        var zz = -hz + (j + 0.8) * (2 * hz / (nSide + 0.6));
        spots.push([-hx, zz, j % 2 ? 'bush' : 'tree']);
        spots.push([hx, zz, j % 2 ? 'tree' : 'bush']);
      }
      for (var k = 0; k < 5; k++) spots.push([-hx * 0.8 + k * (hx * 1.6 / 4), hz, 'flower']);
      spots.forEach(function(sp, n) {
        var jx = (seeded(n * 3 + level.id) - 0.5) * 0.3, jz = (seeded(n * 5 + 2) - 0.5) * 0.2;
        if (sp[2] === 'flower') addFlowers(sp[0] + jx, sp[1] + jz, 0.04, n);
        else addTree(sp[0] + jx, sp[1] + jz, 0.04, sp[2] === 'tree' ? seeded(n + 9) * 0.5 : 0.6 + seeded(n) * 0.4);
      });
    }

    function addFlowers(x, z, top, n) {
      var g = new THREE.Group();
      g.position.set(x, top, z);
      for (var i = 0; i < 4; i++) {
        var a = i * 1.7 + n, r = 0.12 + seeded(n * 7 + i) * 0.12;
        var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 5), lam(C.leaf2));
        stem.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r);
        g.add(stem);
        var head = new THREE.Mesh(sphere, basic([C.coral, C.sun, 0xFFFFFF, C.berry][(i + n) % 4]));
        head.scale.setScalar(0.04);
        head.position.set(Math.cos(a) * r, 0.13, Math.sin(a) * r);
        g.add(head);
      }
      g.userData.phase = n;
      board.add(g);
      trees.push(g);
    }

    function buildBoard(lv) {
      if (fly.on) { fly.done = null; endFly(true); }
      clearBoard();
      level = lv;
      var d = root.Maze3DLevels.describe(lv);
      cols = d.cols; rows = d.rows;
      var maxH = 0;
      lv.map.forEach(function(row, y) {
        for (var x = 0; x < row.length; x++) {
          var ch = row.charAt(x);
          if (ch === '.') continue;
          if (ch === '#') {
            addTile(board, wx(x), wz(y), topY(1), C.grass, C.grassSide, C.grassHi);
            // The last level's home stands behind the flag instead of a tree.
            var homeHere = lv.home && x === lv.goal[0] && y === lv.goal[1] - 1;
            // Tall trees never stand right in front of a path tile (they would hide it).
            var behind = y > 0 ? lv.map[y - 1].charAt(x) : '';
            var low = /[0-9]/.test(behind);
            var seed = seeded(x * 31 + y * 17 + lv.id);
            if (!homeHere) addTree(wx(x), wz(y), topY(1), low ? 0.6 + seed * 0.4 : seed);
            continue;
          }
          var h = Number(ch) || 0;
          maxH = Math.max(maxH, h);
          addTile(board, wx(x), wz(y), topY(h), C.path, C.pathSide, C.pathHi);
        }
      });
      (lv.rocks || []).forEach(function(r) { addRock(r[0], r[1]); });
      (lv.stars || []).forEach(function(s) { addStar(s[0], s[1]); });
      if (lv.switchAt) addButton(lv.switchAt[0], lv.switchAt[1]);
      if (lv.bridge) addBridge(lv.bridge);
      addFlag(lv.goal[0], lv.goal[1]);
      addLilyPads();
      addDiorama();
      clouds.forEach(function(cg, i) {
        cg.position.set(-cols + seeded(i + 7) * cols * 2, 2.3 + seeded(i + 11) * 0.8, wz(0) - 2.2 - i * 0.7);
      });
      board.userData.maxH = maxH;
      fitCamera();
    }

    // ---------- camera: a tilted three-quarter view where "up the screen" stays north ----------
    // Cycle 13: compared several angles (screenshots cycle13-camera-*.png).
    // A lower pitch shows Thinka Bot's face and body from every side while
    // the grid and the facing arrow stay easy to read. ?cam=pitch,yaw,fov
    // (degrees) lets a test try other angles.
    var CAM = {pitch: 38, yaw: 18, fov: 30};
    (function() {
      var m = /[?&]cam=([\d.]+),(-?[\d.]+),([\d.]+)/.exec(String(root.location && root.location.search || ''));
      if (m) CAM = {pitch: Number(m[1]), yaw: Number(m[2]), fov: Number(m[3])};
    })();
    var playView = {pos: new THREE.Vector3(0, 8, 8), target: new THREE.Vector3(0, 0.25, 0.15), dist: 10};
    function camDir(pitchDeg, yawDeg) {
      var p = pitchDeg * Math.PI / 180, y = yawDeg * Math.PI / 180;
      return new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
    }
    function fitCamera() {
      var w = host.clientWidth || 800, h = host.clientHeight || 600;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = CAM.fov;
      camera.updateProjectionMatrix();
      var top = topY(board && board.userData.maxH || 0) + 1.0;
      var hx = cols / 2 + 0.15, hz = rows / 2 + 0.15;
      var pts = [];
      [-hx, hx].forEach(function(x) {
        [-hz, hz].forEach(function(z) {
          pts.push(new THREE.Vector3(x, -0.1, z));
          pts.push(new THREE.Vector3(x, top, z));
        });
      });
      var target = new THREE.Vector3(0, 0.25, 0.1);
      var dirV = camDir(CAM.pitch, CAM.yaw);
      // Room at the top for the goal line and the coach on the game screen.
      var TOP = 0.7, BOTTOM = -0.94, SIDE = 0.93;
      function project(d) {
        camera.position.copy(target).addScaledVector(dirV, d);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        var b = {minX: 9, maxX: -9, minY: 9, maxY: -9};
        pts.forEach(function(p) {
          var v = p.clone().project(camera);
          b.minX = Math.min(b.minX, v.x); b.maxX = Math.max(b.maxX, v.x);
          b.minY = Math.min(b.minY, v.y); b.maxY = Math.max(b.maxY, v.y);
        });
        return b;
      }
      function fitDistance() {
        var lo = 2, hi = 40;
        for (var it = 0; it < 22; it++) {
          var mid = (lo + hi) / 2, b = project(mid);
          if (b.minX >= -SIDE && b.maxX <= SIDE && b.maxY <= TOP && b.minY >= BOTTOM) hi = mid; else lo = mid;
        }
        return hi;
      }
      // Fit, then slide the view so the board sits in the middle of the free
      // space (no wide empty strip under it), and fit again: the board and
      // Thinka Bot come out as big as the screen allows.
      var hi = fitDistance();
      for (var pass = 0; pass < 3; pass++) {
        var b = project(hi);
        var halfH = Math.tan(camera.fov * Math.PI / 360) * hi, halfW = halfH * camera.aspect;
        var dy = (b.minY + b.maxY) / 2 - (TOP + BOTTOM) / 2, dx = (b.minX + b.maxX) / 2;
        var up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        var right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        target.addScaledVector(up, dy * halfH).addScaledVector(right, dx * halfW);
        hi = fitDistance();
      }
      playView.pos.copy(target).addScaledVector(dirV, hi);
      playView.target.copy(target);
      playView.dist = hi;
      if (!fly.on) {
        camera.position.copy(playView.pos);
        camera.lookAt(playView.target);
      }
    }

    // ---------- level fly-over (Cycle 13) ----------
    // On a level's first visit the camera starts close on Thinka Bot,
    // glides along the route to the flag, then settles on the play view.
    // Brief (under 4 s), any tap ends it (skipFly), never on a retry (the
    // page decides when to call it).
    var fly = {on: false, t: 0, dur: 0, pts: null, len: 0, cum: null, settle: 0, from: null, done: null, skipped: false, plays: 0};
    var FLY = {hold: 0.55, perCell: 0.24, minTravel: 0.9, maxTravel: 1.9, goalHold: 0.45, back: 0.9};
    function flyLook(k) {
      // A point on the route at fraction k of its length.
      var want = k * fly.len, c = fly.cum, p = fly.pts;
      for (var i = 1; i < p.length; i++) {
        if (c[i] >= want || i === p.length - 1) {
          var seg = c[i] - c[i - 1] || 1, u = clamp01((want - c[i - 1]) / seg);
          return new THREE.Vector3(lerp(p[i - 1].x, p[i].x, u), lerp(p[i - 1].y, p[i].y, u), lerp(p[i - 1].z, p[i].z, u));
        }
      }
      return p[p.length - 1].clone();
    }
    function flyClose(look) {
      // The close camera: a little lower than the play view, about 4 squares back.
      var d = Math.min(playView.dist * 0.62, 6);
      return look.clone().addScaledVector(camDir(CAM.pitch - 4, CAM.yaw), d);
    }
    function flyOver(cells, done) {
      if (!level || !cells || !cells.length) { if (done) done(false); return false; }
      var pts = cells.map(function(c) { return new THREE.Vector3(wx(c.x), topY(c.h || 0) + 0.45, wz(c.y)); });
      if (pts.length === 1) pts.push(pts[0].clone());
      var cum = [0];
      for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
      var travel = Math.max(FLY.minTravel, Math.min(FLY.maxTravel, cum[cum.length - 1] * FLY.perCell));
      fly = {on: true, t: 0, pts: pts, cum: cum, len: cum[cum.length - 1] || 1, travel: travel,
        dur: FLY.hold + travel + FLY.goalHold + FLY.back, settle: 0, from: null, done: done || null,
        skipped: false, plays: fly.plays + 1};
      stepFly(0);
      return true;
    }
    function endFly(skipped) {
      if (!fly.on) return;
      fly.on = false;
      fly.skipped = !!skipped;
      camera.position.copy(playView.pos);
      camera.lookAt(playView.target);
      var cb = fly.done;
      fly.done = null;
      if (cb) { try { cb(!!skipped); } catch (e) { if (root.console) console.error(e); } }
    }
    function skipFly() {
      if (!fly.on || fly.settle) return false;
      // A quick ease (0.3 s) to the play view, so a tap never jolts the picture.
      fly.settle = 0.3;
      fly.settleT = 0;
      fly.from = {pos: camera.position.clone(), look: fly.lastLook ? fly.lastLook.clone() : playView.target.clone()};
      return true;
    }
    function stepFly(dt) {
      if (!fly.on) return;
      var look, pos;
      if (fly.settle) {
        fly.settleT += dt;
        var q = ease(clamp01(fly.settleT / fly.settle));
        pos = fly.from.pos.clone().lerp(playView.pos, q);
        look = fly.from.look.clone().lerp(playView.target, q);
        camera.position.copy(pos);
        camera.lookAt(look);
        if (q >= 1) endFly(true);
        return;
      }
      fly.t += dt;
      var t = fly.t, a = FLY.hold, b = a + fly.travel, c = b + FLY.goalHold;
      if (t < a) {
        look = fly.pts[0].clone();
        pos = flyClose(look);
      } else if (t < b) {
        look = flyLook(ease((t - a) / fly.travel));
        pos = flyClose(look);
      } else if (t < c) {
        look = fly.pts[fly.pts.length - 1].clone();
        pos = flyClose(look);
      } else {
        var k = ease(clamp01((t - c) / FLY.back));
        var end = fly.pts[fly.pts.length - 1];
        look = end.clone().lerp(playView.target, k);
        pos = flyClose(end).lerp(playView.pos, k);
      }
      fly.lastLook = look;
      camera.position.copy(pos);
      camera.lookAt(look);
      if (t >= fly.dur) endFly(false);
    }

    // ---------- bot placement ----------
    function placeBot(s) {
      bot.root.position.set(wx(s.x), topY(s.h), wz(s.y));
      bot.root.rotation.set(0, dirAngle(s.dir), 0);
      bot.root.scale.setScalar(BOT_SCALE);
      bot.body.scale.set(1, 1, 1);
      bot.body.position.set(0, 0, 0);
      bot.body.rotation.set(0, 0, 0);
      bot.head.rotation.set(0, 0, 0);
      bot.hands[0].rotation.set(0, 0, 0);
      bot.hands[1].rotation.set(0, 0, 0);
      setHappy(false);
      bot.root.visible = true;
      bot.ground.visible = true;
      bot.arrow.visible = true;
    }

    function setHappy(on) {
      bot.eyes.forEach(function(e) { e.visible = !on; });
      bot.happy.forEach(function(e) { e.visible = on; });
    }

    function reset() {
      stopAnim();
      if (!level) return;
      state = {x: level.start[0], y: level.start[1], dir: level.start[2],
        h: root.Maze3DLevels.cellAt(level, level.start[0], level.start[1]).h};
      placeBot(state);
      stars.forEach(function(g) {
        g.visible = true;
        g.userData.taken = false;
        g.userData.fly = 0;
        g.userData.star.scale.setScalar(1);
        g.userData.star.position.set(0, 0.32, 0);
      });
      bridgeTiles.forEach(function(b) { b.userData.up = false; b.userData.rise = 0; b.position.y = -0.9; });
      if (button) button.userData.cap.position.y = 0.09;
      for (var i = 0; i < PMAX; i++) parts[i].life = 0;
      trailLife = 0;
      trail.forEach(function(d) { d.visible = false; });
      pMesh.userData.dirty = true;
    }

    // ---------- animation clips ----------
    var speed = opts.fast ? 4 : 1;
    var anim = null;           // {ev, t, dur, kind}
    var queue = [];
    var playCb = null;
    var hold = {type: null, held: false};
    var frames = 0;

    function stopAnim() {
      anim = null;
      queue = [];
      playCb = null;
      hold.held = false;
    }

    function durFor(ev) {
      var d = {move: 0.46, turn: 0.32, jump: 0.7, bump: 0.62, teeter: 1.0, splash: 1.1, shrug: 0.6,
        pickup: 0.62, press: 0.95, done: 1.6}[ev.type] || 0.4;
      return d / speed;
    }

    function play(events, cb) {
      stopAnim();
      queue = (events || []).slice();
      playCb = cb || {};
      nextClip();
    }

    function nextClip() {
      if (!queue.length) {
        anim = null;
        var cb = playCb;
        playCb = null;
        if (cb && cb.onDone) { try { cb.onDone(); } catch (e) { if (root.console) console.error(e); } }
        return;
      }
      var ev = queue.shift();
      anim = {ev: ev, t: 0, dur: durFor(ev), fx: {}};
      if (playCb && playCb.onStep) { try { playCb.onStep(ev); } catch (e) { if (root.console) console.error(e); } }
      if (ev.type === 'jump' || ev.type === 'splash') sfx('whoosh');
      else if (ev.type === 'move' || ev.type === 'turn') sfx('tick');
    }

    function angleTo(a, b) {
      var d = b - a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    function applyClip(a) {
      var ev = a.ev, k = clamp01(a.t / a.dur), f = ev.from, to = ev.to;
      var b = bot;
      b.body.scale.set(1, 1, 1);
      b.body.position.set(0, 0, 0);
      b.body.rotation.set(0, 0, 0);
      var fx = wx(f.x), fz = wz(f.y), fy = topY(f.h);
      var fwd = new THREE.Vector3(Math.sin(dirAngle(f.dir)), 0, Math.cos(dirAngle(f.dir)));
      if (ev.type === 'move') {
        var e = ease(k);
        var bounce = Math.abs(Math.sin(k * Math.PI * 2));
        b.root.position.set(lerp(fx, wx(to.x), e), lerp(fy, topY(to.h), e) + bounce * 0.1, lerp(fz, wz(to.y), e));
        b.body.scale.set(1 + 0.08 * (1 - bounce), 1 - 0.1 * (1 - bounce) + 0.04 * bounce, 1 + 0.08 * (1 - bounce));
        b.body.rotation.x = 0.1 * Math.sin(k * Math.PI);
        b.feet[0].position.z = 0.02 + Math.sin(k * Math.PI * 2) * 0.06;
        b.feet[1].position.z = 0.02 - Math.sin(k * Math.PI * 2) * 0.06;
        b.hands[0].rotation.x = Math.sin(k * Math.PI * 2) * 0.6;
        b.hands[1].rotation.x = -Math.sin(k * Math.PI * 2) * 0.6;
      } else if (ev.type === 'turn') {
        var a0 = dirAngle(f.dir), a1 = a0 + angleTo(a0, dirAngle(to.dir));
        b.root.rotation.y = lerp(a0, a1, ease(k));
        b.root.position.set(fx, fy + Math.sin(k * Math.PI) * 0.06, fz);
        b.body.scale.set(1 + Math.sin(k * Math.PI) * 0.05, 1 - Math.sin(k * Math.PI) * 0.05, 1);
      } else if (ev.type === 'jump' || ev.type === 'splash') {
        var tx = wx(to.x), tz = wz(to.y), ty = ev.type === 'splash' ? WATER_Y - 0.2 : topY(to.h);
        if (k < 0.2) {
          var q = k / 0.2;
          b.root.position.set(fx, fy, fz);
          b.body.scale.set(1 + 0.16 * q, 1 - 0.24 * q, 1 + 0.16 * q);
          b.hands[0].rotation.x = b.hands[1].rotation.x = 0.8 * q;
          if (q > 0.85 && !a.fx.puff) {
            a.fx.puff = true;
            showTrail(fx, fy, fz, ev);
            emit(fx, fy + 0.03, fz, 8, {colors: [0xFFFFFF, 0xFFF1D0], flat: true, speed: 1, gravity: 0.4, life: 0.5, size: 1.2});
          }
        } else if (k < 0.82 || ev.type === 'splash') {
          var air = clamp01((k - 0.2) / 0.62);
          var peak = 1.0 + Math.max(0, ty - fy);
          b.root.position.set(lerp(fx, tx, air), lerp(fy, ty, air) + Math.sin(air * Math.PI) * peak, lerp(fz, tz, air));
          var st = Math.max(0, 1 - air * 2.2);
          b.body.scale.set(1 - 0.1 * st, 1 + 0.18 * st, 1 - 0.1 * st);
          b.body.rotation.x = -0.25 + air * 0.5;
          b.hands[0].rotation.x = b.hands[1].rotation.x = -2.4 * Math.sin(air * Math.PI);
          b.hands[0].rotation.z = -0.4 * Math.sin(air * Math.PI);
          b.hands[1].rotation.z = 0.4 * Math.sin(air * Math.PI);
          if (ev.type === 'splash' && air >= 1 && !a.fx.splash) {
            a.fx.splash = true;
            emit(tx, WATER_Y + 0.05, tz, 26, {colors: [0xFFFFFF, C.water, 0xBFF1F5], up: 2.6, speed: 1.4, life: 0.9});
            sfx('bonk');
          }
          if (ev.type === 'splash' && k > 0.82) {
            // Bobbing in the water, then a friendly "boing" back to the start square.
            var bob = (k - 0.82) / 0.18;
            b.root.position.set(tx, ty + Math.sin(bob * Math.PI * 3) * 0.05, tz);
            if (bob > 0.98) { b.root.position.set(fx, fy, fz); }
          }
        } else {
          var land = (k - 0.82) / 0.18;
          b.root.position.set(tx, ty, tz);
          var sq = Math.sin(land * Math.PI);
          b.body.scale.set(1 + 0.2 * sq, 1 - 0.26 * sq, 1 + 0.2 * sq);
          if (!a.fx.dust) {
            a.fx.dust = true;
            emit(tx, ty + 0.03, tz, 10, {colors: [0xFFFFFF, 0xFFF1D0], flat: true, speed: 1.2, gravity: 0.4, life: 0.55, size: 1.3});
            sfx('snap');
          }
        }
        if (hold.type === ev.type && !hold.held && k >= 0.48) {
          hold.held = true;
          a.frozen = true;
        }
      } else if (ev.type === 'bump') {
        var out = k < 0.3 ? ease(k / 0.3) : 1 - ease((k - 0.3) / 0.7);
        b.root.position.set(fx + fwd.x * 0.24 * out, fy, fz + fwd.z * 0.24 * out);
        if (k >= 0.3) {
          var wob = (1 - (k - 0.3) / 0.7);
          b.body.rotation.z = Math.sin((k - 0.3) * 40) * 0.16 * wob;
          var sq2 = Math.max(0, 1 - (k - 0.3) / 0.25);
          b.body.scale.set(1 + 0.14 * sq2, 1 - 0.12 * sq2, 1 - 0.18 * sq2);
          if (!a.fx.boop) {
            a.fx.boop = true;
            emit(fx + fwd.x * 0.45, fy + 0.5, fz + fwd.z * 0.45, 7, {colors: [C.sun, 0xFFFFFF], up: 1.2, speed: 1, life: 0.6, gravity: 1});
            sfx('bonk');
          }
        }
        b.eyes.forEach(function(e) { e.scale.y = k > 0.3 && k < 0.8 ? 0.2 : 1; });
      } else if (ev.type === 'teeter') {
        var lean = k < 0.25 ? ease(k / 0.25) : (k < 0.75 ? 1 : 1 - ease((k - 0.75) / 0.25));
        b.root.position.set(fx + fwd.x * 0.2 * lean, fy, fz + fwd.z * 0.2 * lean);
        b.body.rotation.x = 0.32 * lean + Math.sin(k * 30) * 0.06 * lean;
        b.hands[0].rotation.x = -1.6 - Math.sin(k * 26) * 0.9 * lean;
        b.hands[1].rotation.x = -1.6 + Math.sin(k * 26) * 0.9 * lean;
        b.head.rotation.x = 0.25 * lean;
      } else if (ev.type === 'shrug') {
        var s = Math.sin(k * Math.PI);
        b.root.position.set(fx, fy, fz);
        b.hands[0].rotation.z = -1.2 * s;
        b.hands[1].rotation.z = 1.2 * s;
        b.head.rotation.z = 0.2 * s;
      } else if (ev.type === 'pickup') {
        b.root.position.set(fx, fy, fz);
        var dip = Math.sin(clamp01(k / 0.4) * Math.PI);
        b.body.scale.set(1 + 0.1 * dip, 1 - 0.14 * dip, 1 + 0.1 * dip);
        b.hands[0].rotation.x = b.hands[1].rotation.x = -1.2 * Math.sin(k * Math.PI);
        var g = starAt(ev.star);
        if (g) {
          var fl = clamp01((k - 0.25) / 0.6);
          g.userData.fly = fl;
          g.userData.star.position.y = 0.32 + fl * 0.5;
          g.userData.star.scale.setScalar(1 - fl * 0.9);
          if (fl >= 1 && !a.fx.got) {
            a.fx.got = true;
            g.visible = false;
            g.userData.taken = true;
            emit(fx, fy + 0.8, fz, 16, {colors: [C.sun, 0xFFFFFF, 0xFFE08A], up: 1.6, speed: 1.4, life: 0.8, gravity: 2});
            sfx('star');
          }
        }
      } else if (ev.type === 'press') {
        b.root.position.set(fx, fy + Math.max(0, Math.sin(clamp01(k / 0.35) * Math.PI)) * 0.18, fz);
        if (k > 0.3 && button) button.userData.cap.position.y = 0.09 - 0.05 * clamp01((k - 0.3) / 0.1);
        if (k > 0.3 && k < 0.5) {
          var sq3 = Math.sin(clamp01((k - 0.3) / 0.2) * Math.PI);
          b.body.scale.set(1 + 0.16 * sq3, 1 - 0.2 * sq3, 1 + 0.16 * sq3);
        }
        if (k > 0.35 && !a.fx.bridge) {
          a.fx.bridge = true;
          (ev.bridge || []).forEach(function(c) {
            bridgeTiles.forEach(function(t) {
              var near = Math.abs(t.position.x - wx(c[0])) < 0.01 && Math.abs(t.position.z - wz(c[1])) < 0.01;
              if (near) { t.userData.up = true; t.userData.rise = -t.userData.delay; }
            });
          });
          sfx('star');
        }
      } else if (ev.type === 'done') {
        b.root.position.set(fx, fy, fz);
        var hop1 = clamp01(k / 0.35), hop2 = clamp01((k - 0.4) / 0.45);
        var y = Math.sin(hop1 * Math.PI) * 0.3 + Math.sin(hop2 * Math.PI) * 0.45;
        b.root.position.y = fy + y;
        // One happy spin that ends facing you.
        var a0d = dirAngle(f.dir);
        b.root.rotation.y = a0d + ease(hop2) * (angleTo(a0d, 0) + Math.PI * 2);
        b.hands[0].rotation.x = b.hands[1].rotation.x = -2.6 * Math.min(1, k * 3);
        b.hands[0].rotation.z = -0.5; b.hands[1].rotation.z = 0.5;
        setHappy(true);
        if (!a.fx.confetti) {
          a.fx.confetti = true;
          emit(fx, fy + 0.9, fz, 70, {up: 3.4, speed: 1.6, life: 1.8, gravity: 4});
          if (flag) emit(flag.position.x + 0.24, flag.position.y + 0.8, flag.position.z - 0.2, 24, {colors: [C.sun, 0xFFFFFF], up: 2, speed: 1, life: 1.2, gravity: 2});
        }
        if (k > 0.9) {
          b.body.scale.set(1, 1, 1);
        }
      }
    }

    function finishClip(a) {
      var ev = a.ev, to = ev.to;
      bot.feet[0].position.z = bot.feet[1].position.z = 0.02;
      bot.hands.forEach(function(h) { h.rotation.set(0, 0, 0); });
      bot.head.rotation.set(0, 0, 0);
      bot.eyes.forEach(function(e) { e.scale.y = 1; });
      bot.body.scale.set(1, 1, 1);
      bot.body.rotation.set(0, 0, 0);
      if (ev.type === 'splash' || ev.type === 'bump' || ev.type === 'teeter' || ev.type === 'shrug') {
        state = {x: ev.from.x, y: ev.from.y, h: ev.from.h, dir: ev.from.dir};
      } else if (to) {
        state = {x: to.x, y: to.y, h: to.h, dir: to.dir};
      }
      if (ev.type !== 'done') placeBot(state);
      else { bot.root.rotation.y = 0; bot.root.position.y = topY(state.h); bot.arrow.visible = false; }
    }

    /** Ground height under a world point (tile top, or the water). */
    function groundAt(px, pz) {
      if (!level) return WATER_Y;
      var cx = Math.round(px / TILE + (cols - 1) / 2), cy = Math.round(pz / TILE + (rows - 1) / 2);
      var c = root.Maze3DLevels.cellAt(level, cx, cy, bridgeTiles.some(function(b) { return b.userData.up && b.userData.rise >= 1; }));
      if (c.kind === 'water') return WATER_Y;
      if (c.kind === 'tree') return topY(1);
      return topY(c.h);
    }

    function trackGround() {
      var p = bot.root.position;
      var gy = groundAt(p.x, p.z);
      var above = Math.max(0, p.y - gy);
      bot.ground.position.set(p.x, gy, p.z);
      bot.ground.rotation.y = bot.root.rotation.y;
      var s = BOT_SCALE * Math.max(0.45, 1 - above * 0.45);
      bot.ground.scale.set(s, 1, s);
      bot.shadow.material.opacity = 0.18 * Math.max(0.35, 1 - above * 0.6);
      bot.ground.visible = bot.root.visible;
    }

    function starAt(cell) {
      for (var i = 0; i < stars.length; i++) {
        var c = stars[i].userData.cell;
        if (c[0] === cell[0] && c[1] === cell[1]) return stars[i];
      }
      return null;
    }

    // ---------- idle life ----------
    var idle = {blinkAt: 1.5, blinkT: -1, lookAt: 3, lookT: -1, lookDir: 1, hopAt: 1.2, hopT: 0};
    function idleLife(dt, t) {
      var breathe = 1 + Math.sin(t * 2.3) * 0.022;
      bot.body.scale.set(1 + (1 - breathe) * 0.6, breathe, 1 + (1 - breathe) * 0.6);
      // Every few seconds a happy little bounce on the spot.
      idle.hopAt -= dt;
      if (idle.hopAt <= 0) {
        idle.hopT += dt;
        var hq = idle.hopT / 0.5;
        var lift = Math.sin(clamp01(hq) * Math.PI);
        bot.body.position.y = lift * 0.07;
        var sq = hq < 0.15 ? Math.sin(hq / 0.15 * Math.PI) : (hq > 0.85 && hq < 1.15 ? Math.sin((hq - 0.85) / 0.3 * Math.PI) : 0);
        bot.body.scale.set(1 + 0.1 * sq, 1 - 0.12 * sq + lift * 0.05, 1 + 0.1 * sq);
        if (hq >= 1.15) { idle.hopT = 0; idle.hopAt = 2.6 + Math.random() * 2.4; bot.body.position.y = 0; }
      }
      bot.hands[0].rotation.z = Math.sin(t * 2.3) * 0.05;
      bot.hands[1].rotation.z = -Math.sin(t * 2.3) * 0.05;
      idle.lookAt -= dt;
      if (idle.lookAt <= 0 && idle.lookT < 0) {
        idle.lookT = 0;
        idle.lookDir = Math.random() < 0.5 ? -1 : 1;
      }
      if (idle.lookT >= 0) {
        idle.lookT += dt;
        var lk = idle.lookT / 1.6;
        bot.head.rotation.y = Math.sin(clamp01(lk) * Math.PI) * 0.45 * idle.lookDir;
        if (lk >= 1) { idle.lookT = -1; idle.lookAt = 3 + Math.random() * 3; bot.head.rotation.y = 0; }
      }
    }
    function blink(dt) {
      idle.blinkAt -= dt;
      if (idle.blinkAt <= 0 && idle.blinkT < 0) idle.blinkT = 0;
      if (idle.blinkT >= 0) {
        idle.blinkT += dt;
        var s = idle.blinkT < 0.07 ? 1 - idle.blinkT / 0.07 : (idle.blinkT - 0.07) / 0.07;
        bot.eyes.forEach(function(e) { e.scale.y = Math.max(0.12, Math.min(1, s)); });
        if (idle.blinkT >= 0.14) {
          idle.blinkT = -1;
          idle.blinkAt = 2.2 + Math.random() * 2.6;
          bot.eyes.forEach(function(e) { e.scale.y = 1; });
        }
      }
    }

    // ---------- ambient world motion ----------
    function ambient(dt, t) {
      shimmerTex.offset.x = (t * 0.018) % 1;
      shimmerTex.offset.y = (t * 0.011) % 1;
      shimmerMat.opacity = 0.5 + Math.sin(t * 1.4) * 0.12;
      trees.forEach(function(g) { g.rotation.z = Math.sin(t * 1.3 + g.userData.phase) * 0.035; g.rotation.x = Math.cos(t * 1.1 + g.userData.phase) * 0.02; });
      stars.forEach(function(g) {
        if (g.userData.taken || g.userData.fly > 0) return;
        g.userData.star.position.y = 0.32 + Math.sin(t * 2.2 + g.userData.phase) * 0.06;
        g.userData.star.rotation.y = t * 1.6 + g.userData.phase;
      });
      clouds.forEach(function(cg) {
        cg.position.x += cg.userData.speed * dt;
        if (cg.position.x > cols + 3) cg.position.x = -cols - 3;
      });
      if (flag) {
        var pos = flag.userData.cloth.geometry.attributes.position;
        var base = flag.userData.base;
        for (var i = 0; i < pos.count; i++) {
          var x = base[i * 3];
          pos.array[i * 3 + 2] = Math.sin(t * 5 + x * 14) * 0.035 * (x / 0.3);
        }
        pos.needsUpdate = true;
        flag.userData.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.05);
      }
      bot.antenna.rotation.z = Math.sin(t * 3.1) * 0.12;
      bot.antenna.rotation.x = Math.cos(t * 2.4) * 0.08;
      bot.ball.material.emissive.setHex(Math.sin(t * 4) > 0 ? 0x8A5E00 : 0x5A3A00);
      bot.arrow.material.opacity = 0.65 + Math.sin(t * 4) * 0.25;
      bridgeTiles.forEach(function(b) {
        if (!b.userData.up) return;
        b.userData.rise += dt * speed * 1.6;
        var r = clamp01(b.userData.rise);
        b.position.y = lerp(-0.9, 0, easeOutBack(r));
        if (r > 0.6 && !b.userData.splashed) {
          b.userData.splashed = true;
          emit(b.position.x, WATER_Y + 0.05, b.position.z, 10, {colors: [0xFFFFFF, C.water], up: 2, speed: 1.2, life: 0.7});
        }
      });
    }

    // ---------- lively (Cycle 13): bouncy head, wind-up key, a face that finds you ----------
    // The head may turn part of the way toward the camera, so the face
    // reads from every facing direction. The body, feet, wind-up key and
    // the floor arrow still show the real facing direction.
    var HEAD = {share: 0.72, max: 2.1, moving: 0.5};
    var live = {neckOff: 0, lastY: null};
    function lively(dt) {
      if (dt <= 0) return;
      var p = bot.root.position;
      var camYaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
      var delta = angleTo(bot.root.rotation.y, camYaw);
      var kind = anim ? anim.ev.type : '';
      var share = kind === 'done' ? 0 : (kind ? HEAD.moving : HEAD.share);
      var want = Math.max(-HEAD.max, Math.min(HEAD.max, delta * share));
      bot.headYaw += (want - bot.headYaw) * Math.min(1, dt * 7);
      bot.neck.rotation.y = bot.headYaw;
      // The head lags a moment behind hops and landings (a soft jiggle).
      var vy = live.lastY == null ? 0 : (p.y - live.lastY) / dt;
      live.lastY = p.y;
      var target = -Math.max(-0.05, Math.min(0.05, vy * 0.025));
      live.neckOff += (target - live.neckOff) * Math.min(1, dt * 14);
      bot.neck.position.y = 0.38 + live.neckOff;
      bot.key.rotation.z += dt * 2.2;
    }

    // ---------- loop ----------
    var last = 0, raf = 0, running = false, elapsed = 0;
    function frame(now) {
      raf = 0;
      if (!running) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      elapsed += dt;
      if (anim) {
        if (!anim.frozen) anim.t += dt;
        applyClip(anim);
        if (!anim.frozen && anim.t >= anim.dur) {
          var done = anim;
          finishClip(done);
          nextClip();
        }
        blinkIfIdle(dt, false);
      } else {
        idleLife(dt, elapsed);
        blinkIfIdle(dt, true);
      }
      ambient(dt, elapsed);
      stepFly(dt);
      lively(dt);
      stepParticles(dt);
      stepTrail(dt);
      trackGround();
      renderer.render(scene, camera);
      frames++;
      raf = root.requestAnimationFrame(frame);
    }
    function blinkIfIdle(dt, isIdle) { if (isIdle) blink(dt); }

    function start() {
      if (running) return;
      running = true;
      last = 0;
      raf = root.requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (raf) root.cancelAnimationFrame(raf);
      raf = 0;
    }
    function onVisibility() {
      if (document.hidden) stop(); else start();
    }
    document.addEventListener('visibilitychange', onVisibility);
    var ro = null;
    if (root.ResizeObserver) {
      ro = new root.ResizeObserver(function() { if (level) fitCamera(); });
      ro.observe(host);
    } else {
      root.addEventListener('resize', function() { if (level) fitCamera(); });
    }
    if (!document.hidden) start();

    canvas.addEventListener('webglcontextlost', function(ev) {
      ev.preventDefault();
      stop();
      if (opts.onLost) opts.onLost();
    });

    return {
      mode: '3d',
      setLevel: function(lv) { buildBoard(lv); reset(); },
      reset: reset,
      play: play,
      busy: function() { return !!anim; },
      hold: function(type) { hold.type = type || null; hold.held = false; },
      release: function() {
        hold.type = null;
        hold.held = false;
        if (anim) anim.frozen = false;
      },
      setFast: function(on) { speed = on ? 4 : 1; },
      /** Fly the camera from Thinka Bot along cells [{x, y, h}] to the flag, then settle. */
      flyOver: flyOver,
      /** A tap ends the fly-over (a quick ease to the play view). */
      skipFly: skipFly,
      flyState: function() {
        return {on: fly.on, t: Math.round(fly.t * 100) / 100, dur: Math.round((fly.dur || 0) * 100) / 100,
          settling: !!fly.settle, skipped: fly.skipped, plays: fly.plays};
      },
      /** Page rect of a board square's top (for the coach's look ring). */
      cellRect: function(x, y) {
        if (!level) return null;
        var c = root.Maze3DLevels.cellAt(level, x, y);
        var r = canvas.getBoundingClientRect(), minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
        [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].forEach(function(d) {
          [0, 0.9].forEach(function(up) {
            var v = new THREE.Vector3(wx(x) + d[0], topY(c.h || 0) + up, wz(y) + d[1]).project(camera);
            var px = r.left + (v.x + 1) / 2 * r.width, py = r.top + (1 - v.y) / 2 * r.height;
            minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py);
          });
        });
        return {left: minX, top: minY, width: maxX - minX, height: maxY - minY};
      },
      /** Page rect around Thinka Bot (test hook: the bot is on screen and big enough). */
      botRect: function() {
        // The real silhouette: every vertex of Thinka Bot, projected.
        bot.root.updateMatrixWorld(true);
        var r = canvas.getBoundingClientRect(), minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, v = new THREE.Vector3();
        bot.root.traverse(function(o) {
          if (!o.isMesh || !o.visible || !o.geometry.attributes.position) return;
          var pos = o.geometry.attributes.position;
          for (var i = 0; i < pos.count; i += 3) {
            v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).project(camera);
            var px = r.left + (v.x + 1) / 2 * r.width, py = r.top + (1 - v.y) / 2 * r.height;
            minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py);
          }
        });
        return {left: minX, top: minY, width: maxX - minX, height: maxY - minY};
      },
      /** Test hook: is the face toward the camera? cos of the angle between the face normal and the view. */
      faceToCamera: function() {
        bot.head.updateMatrixWorld(true);
        var n = new THREE.Vector3(0, 0, 1).transformDirection(bot.head.matrixWorld);
        var hp = new THREE.Vector3().setFromMatrixPosition(bot.head.matrixWorld);
        var toCam = camera.position.clone().sub(hp).normalize();
        return Math.round(n.dot(toCam) * 100) / 100;
      },
      /** Test hook: how many different colours a 9×9 grid of the frame shows. */
      sample: function() {
        renderer.render(scene, camera);
        var gl = renderer.getContext();
        var w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(4), seen = {};
        for (var i = 0; i < 9; i++) {
          for (var j = 0; j < 9; j++) {
            gl.readPixels(Math.floor(w * (i + 0.5) / 9), Math.floor(h * (j + 0.5) / 9), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            seen[(px[0] >> 4) + ',' + (px[1] >> 4) + ',' + (px[2] >> 4) + ',' + (px[3] >> 6)] = 1;
          }
        }
        return Object.keys(seen).length;
      },
      debug: function() {
        var p = bot.root.position;
        var gl = renderer.getContext();
        return {
          mode: '3d', frames: frames, running: running,
          anim: anim ? anim.ev.type : null, progress: anim ? Math.min(1, anim.t / anim.dur) : 0,
          held: hold.held, cell: {x: state.x, y: state.y, dir: state.dir, h: state.h},
          botY: Math.round(p.y * 100) / 100, groundY: Math.round(topY(state.h) * 100) / 100,
          stars: stars.filter(function(s) { return s.visible; }).length,
          bridgeUp: bridgeTiles.some(function(b) { return b.userData.up; }),
          pixelRatio: renderer.getPixelRatio(),
          fly: fly.on, flyPlays: fly.plays, cam: {pitch: CAM.pitch, yaw: CAM.yaw, fov: CAM.fov},
          headYaw: Math.round(bot.headYaw * 100) / 100, bodyYaw: Math.round(bot.root.rotation.y * 100) / 100,
          webgl: gl ? (gl instanceof (root.WebGL2RenderingContext || function() {}) ? 2 : 1) : 0
        };
      },
      destroy: function() {
        stop();
        document.removeEventListener('visibilitychange', onVisibility);
        if (ro) ro.disconnect();
        renderer.dispose();
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }

  root.Maze3DWorld = {create: create, webglOk: webglOk};
})(window);
