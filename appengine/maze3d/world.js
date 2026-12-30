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
  var BOT_SCALE = 1.72;    // the Cycle 14 bot is 0.83 units tall: about 1.4 squares
  var ARROW_AHEAD = 0.44;  // the facing arrow's middle, in front of the feet (world units)

  var C = {
    path: 0xFFE6A6, pathHi: 0xFFF4D2, pathSide: 0xF2B85F,
    grass: 0x8FD86E, grassHi: 0xA6E584, grassSide: 0xC08A56,
    water: 0x79D3DD, waterDeep: 0x5BC2D2,
    leaf: 0x2DBE8C, leaf2: 0x23A97B, trunk: 0xA86A3E, bush: 0x3CC995,
    rock: 0xB7A6CB, rockLip: 0x9A87B3,
    star: 0xFFC83D, coral: 0xFF6F5C, coralLip: 0xD24A3B, teal: 0x1DB7A6,
    berry: 0xC5467E, sun: 0xFFC83D, plum: 0x4B2C60, cream: 0xFFF6E6,
    screen: 0x1D4A53, face: 0x8AF3E3, plank: 0xE7A967, plankSide: 0xB97A45,
    cloud: 0xFFFFFF, soil: 0xB0743F, lip: 0xFFE2A3
  };
  var BASE_C = {};
  for (var ck in C) BASE_C[ck] = C[ck];

  /**
   * Each Thinka Quest section has its own look (quest/sections.txt `look`):
   * colours for the path, the ground under the bushes, the island and the
   * plants. Fynbos Garden is the original toy garden. shrubs: low round
   * Karoo bushes only (no tall trees), so long trails stay easy to see.
   */
  var LOOKS = {
    karoo: {path: 0xFFDDA8, pathHi: 0xFFEBC8, pathSide: 0xE9A563, grass: 0xE59E58, grassHi: 0xEEB271, grassSide: 0xB9653A,
      leaf: 0x8DB255, leaf2: 0x7EA348, bush: 0x9BBF5E, trunk: 0x8B5A2B, water: 0x7DCFE0, waterDeep: 0x5FBFD3,
      soil: 0xA5532E, lip: 0xF8D9A2, shrubs: true},
    fynbos: {},
    tidepool: {path: 0xFFF0C8, pathHi: 0xFFF8E2, pathSide: 0xE8C98A, grass: 0xF6DFA4, grassHi: 0xFBE9BC, grassSide: 0xD9B26E,
      leaf: 0x4FB98A, leaf2: 0x3FA77A, bush: 0x6ED1A0, water: 0x5BC2D2, waterDeep: 0x45AFC2, soil: 0xC99A5B, lip: 0xFFF0C8},
    depot: {path: 0xE4ECF7, pathHi: 0xF4F7FC, pathSide: 0x9DB3D6, grass: 0xC4D3E6, grassHi: 0xD6E1EF, grassSide: 0x7E93B8,
      leaf: 0x5FA86E, leaf2: 0x4F9A60, bush: 0x72BC80, soil: 0x6E7F9E, lip: 0xDCE6F3},
    // Cycle 16. Firefly Veld: dusk on the veld, glowing fireflies drift over it.
    firefly: {path: 0xFFE9C2, pathHi: 0xFFF5DE, pathSide: 0xD9AE78, grass: 0x6FAE6A, grassHi: 0x82BF7B, grassSide: 0x4A7A4E,
      leaf: 0x4F8F55, leaf2: 0x3F7F4A, bush: 0x6AAE68, water: 0x6C7CCB, waterDeep: 0x5867B8, soil: 0x5B4A6E, lip: 0xE9C7A2,
      fireflies: true, noClouds: true},
    // Safari Trail: golden grass, flat-topped acacia trees.
    safari: {path: 0xF8DCA0, pathHi: 0xFFEBC4, pathSide: 0xD9A653, grass: 0xE7BE5E, grassHi: 0xF0CC74, grassSide: 0xA8742E,
      leaf: 0x6FA34A, leaf2: 0x5E9440, bush: 0x8DB255, trunk: 0x8B5A2B, water: 0x6CC6D6, soil: 0x9C6230, lip: 0xF6DDA6, acacia: true},
    // Market Lane: warm paving, little stalls with striped awnings.
    market: {path: 0xF6D2B0, pathHi: 0xFBE4CE, pathSide: 0xC98A5E, grass: 0xBFE3A0, grassHi: 0xD0ECB6, grassSide: 0x8A6A4A,
      leaf: 0x5FAE5F, leaf2: 0x4F9E55, bush: 0x7CC47A, soil: 0x9C6A4A, lip: 0xF8DDBF, stalls: true},
    // Space Station: metal decks over the starry dark, crystal plants.
    space: {path: 0xDDE6F5, pathHi: 0xF2F6FD, pathSide: 0x8C9ACB, grass: 0x5A5FA8, grassHi: 0x6E74BE, grassSide: 0x3B3F7A,
      leaf: 0x5BD6E0, leaf2: 0xFF8DB0, bush: 0x7FE3EA, water: 0x2A2F6A, waterDeep: 0x1E2256, soil: 0x2F3168, lip: 0x8C9ACB,
      crystals: true, noClouds: true, noPads: true}
  };
  var look = {};
  function applyLook(lv) {
    look = LOOKS[lv && lv.theme] || {};
    for (var k in BASE_C) C[k] = look[k] != null ? look[k] : BASE_C[k];
  }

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
    if (!THREE || !host || !webglOk() || !root.Maze3DBot || !root.Maze3DBotModel) return null;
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

    // ---------- Thinka Bot (Cycle 14: maze3d/bot.js + bot-model.js) ----------
    // A sculpted toy character with soft studio reflections, a warm rim
    // light, a soft contact shadow and squash-and-stretch clips.
    var envSoft = root.Maze3DBot.makeEnv(THREE, renderer, false);
    var envGlass = root.Maze3DBot.makeEnv(THREE, renderer, true);
    var rig = root.Maze3DBot.build(THREE, {envMap: envSoft, glassEnv: envGlass});
    var bot = buildGround();
    bot.root = rig.root;
    bot.head = rig.head;
    bot.headYaw = 0;
    scene.add(bot.root);
    scene.add(bot.ground);
    scene.add(bot.pointer);

    function softSpot(inner, outer) {
      var c = document.createElement('canvas');
      c.width = c.height = 128;
      var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(110,62,28,' + inner + ')');
      gr.addColorStop(0.5, 'rgba(110,62,28,' + outer + ')');
      gr.addColorStop(1, 'rgba(110,62,28,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }

    function buildGround() {
      // The shadow stays on the ground (a jump really leaves it): a soft
      // wide shade plus a darker contact core under the feet.
      var ground = new THREE.Group();
      var shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: softSpot(0.42, 0.2), transparent: true, depthWrite: false}));
      shadow.geometry.rotateX(-Math.PI / 2);
      shadow.scale.set(0.62, 1, 0.5);
      shadow.position.y = 0.012;
      shadow.renderOrder = 1;
      ground.add(shadow);
      var core = new THREE.Mesh(shadow.geometry, new THREE.MeshBasicMaterial({map: softSpot(0.55, 0.25), transparent: true, depthWrite: false}));
      core.scale.set(0.34, 1, 0.28);
      core.position.set(0, 0.014, 0.02);
      core.renderOrder = 1;
      ground.add(core);
      // The facing arrow: a chunky teal arrow with a white edge on the
      // floor in front of the feet. Where Thinka Bot (or a tree) hides it,
      // a see-through copy is drawn on top, so it shows from every facing.
      var pointer = new THREE.Group();
      function arrowGeo(grow) {
        var sh = new THREE.Shape(), w = 0.17 + grow, n = 0.065 + grow * 0.6, tip = 0.2 + grow * 1.4, back = -0.1 - grow;
        sh.moveTo(0, tip);
        sh.lineTo(w, 0.02);
        sh.lineTo(n, 0.02);
        sh.lineTo(n, back);
        sh.lineTo(-n, back);
        sh.lineTo(-n, 0.02);
        sh.lineTo(-w, 0.02);
        sh.closePath();
        var g = new THREE.ShapeGeometry(sh);
        g.rotateX(-Math.PI / 2);
        g.scale(1, 1, -1);   // ShapeGeometry's +y now points forward (+z)
        return g;
      }
      var edgeGeo = arrowGeo(0.035), fillGeo = arrowGeo(0);
      var edge = new THREE.Mesh(edgeGeo, new THREE.MeshBasicMaterial({color: 0xFFFFFF, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide}));
      var fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({color: C.teal, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide}));
      edge.position.y = 0.016; fill.position.y = 0.02;
      edge.renderOrder = 2; fill.renderOrder = 3;
      // The see-through copy: only where something stands in front of it.
      var ghost = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({color: 0x2FE0CC, transparent: true, opacity: 0.72,
        depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide}));
      var ghostEdge = new THREE.Mesh(edgeGeo, new THREE.MeshBasicMaterial({color: 0xFFFFFF, transparent: true, opacity: 0.7,
        depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide}));
      ghost.position.y = 0.02; ghostEdge.position.y = 0.016;
      ghostEdge.renderOrder = 8; ghost.renderOrder = 9;
      [edge, fill, ghostEdge, ghost].forEach(function(m) { m.position.z = ARROW_AHEAD; pointer.add(m); });
      return {ground: ground, shadow: shadow, core: core, pointer: pointer, arrow: fill, arrowParts: [edge, fill, ghostEdge, ghost]};
    }

    // ---------- level state ----------
    var level = null, board = null;
    var cols = 1, rows = 1;
    var state = {x: 0, y: 0, h: 0, dir: 0};
    var stars = [], trees = [], flag = null, button = null, bridgeTiles = [], extras = [];
    var keyObj = null, doors = [], pads = [], flies = [], foeObjs = [], bubbleObjs = [], orbObjs = [];

    function wx(x) { return (x - (cols - 1) / 2) * TILE; }
    function wz(y) { return (y - (rows - 1) / 2) * TILE; }
    function topY(h) { return BASE + h * STEP; }
    function dirAngle(d) { return [Math.PI, Math.PI / 2, 0, -Math.PI / 2][d]; }

    function clearBoard() {
      if (board) scene.remove(board);
      board = new THREE.Group();
      scene.add(board);
      stars = []; trees = []; bridgeTiles = []; extras = []; flag = null; button = null;
      keyObj = null; doors = []; pads = []; flies = []; foeObjs = []; bubbleObjs = []; orbObjs = [];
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
      var kind = seed < 0.55 && !look.shrubs ? 'tree' : 'bush';
      if (look.crystals) kind = 'crystal';
      else if (look.stalls && kind === 'tree') kind = 'stall';
      else if (look.acacia && kind === 'tree') kind = 'acacia';
      if (kind === 'crystal') {
        // Space Station: a little cluster of glowing crystals.
        for (var ci2 = 0; ci2 < 3; ci2++) {
          var cr = new THREE.Mesh(new THREE.ConeGeometry(0.07 + ci2 * 0.015, 0.34 - ci2 * 0.06, 5), pho(ci2 === 1 ? C.leaf2 : C.leaf, 70, {emissive: ci2 === 1 ? 0x3A1020 : 0x0A3036, flatShading: true}));
          cr.position.set((ci2 - 1) * 0.12, (0.34 - ci2 * 0.06) / 2, ci2 === 1 ? -0.05 : 0.04);
          cr.rotation.z = (ci2 - 1) * 0.25;
          g.add(cr);
        }
      } else if (kind === 'stall') {
        // Market Lane: a toy stall with a striped awning and fruit.
        var table = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.34), lam(C.cream));
        table.position.y = 0.1;
        g.add(table);
        [-0.2, 0.2].forEach(function(px) {
          var post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 6), lam(C.plum));
          post.position.set(px, 0.33, -0.14);
          g.add(post);
        });
        for (var aw = 0; aw < 4; aw++) {
          var strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.4), lam(aw % 2 ? 0xFFFFFF : C.coral));
          strip.position.set(-0.21 + aw * 0.14, 0.57, -0.04);
          strip.rotation.x = 0.28;
          g.add(strip);
        }
        [C.sun, C.coral, 0x7ACB72].forEach(function(fc, fi) {
          var fruit = new THREE.Mesh(sphere, lam(fc));
          fruit.scale.setScalar(0.06);
          fruit.position.set(-0.12 + fi * 0.12, 0.25, 0.05);
          g.add(fruit);
        });
      } else if (kind === 'acacia') {
        // Safari Trail: a thin trunk and a wide, flat crown.
        var tr = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 6), lam(C.trunk));
        tr.position.y = 0.25;
        tr.rotation.z = 0.12;
        g.add(tr);
        var top = new THREE.Mesh(lowSphere, lam(C.leaf, {flatShading: true}));
        top.scale.set(0.38, 0.09, 0.3);
        top.position.set(0.04, 0.54, 0);
        g.add(top);
        var top2 = new THREE.Mesh(lowSphere, lam(C.leaf2, {flatShading: true}));
        top2.scale.set(0.22, 0.07, 0.18);
        top2.position.set(-0.06, 0.6, 0.04);
        g.add(top2);
      } else if (kind === 'tree') {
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

    function addFoe(f, i) {
      var p = (f.path && f.path[0]) || [0, 0];
      var g = new THREE.Group();
      var crab = f.kind === 'crab';
      var body = new THREE.Mesh(new THREE.SphereGeometry(crab ? 0.34 : 0.32, 14, 12),
        lam(crab ? 0xFF7A45 : (f.kind === 'weed' ? 0xC4A46A : 0xF4E4C8)));
      body.scale.set(crab ? 1.35 : 1.2, crab ? 0.72 : 0.9, 1.05);
      body.position.y = 0.32;
      g.add(body);
      var eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), lam(0x3E2549));
      eyeL.position.set(-0.1, 0.38, 0.26);
      var eyeR = eyeL.clone(); eyeR.position.x = 0.1;
      g.add(eyeL); g.add(eyeR);
      if (crab) {
        var clawL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lam(0xFF7A45));
        clawL.position.set(-0.38, 0.28, 0.12);
        var clawR = clawL.clone(); clawR.position.x = 0.38;
        g.add(clawL); g.add(clawR);
      }
      g.userData.kind = f.kind;
      g.userData.foe = i;
      g.userData.body = body;
      foeObjs.push(g);
      board.add(g);
      placeFoe(g, p[0], p[1], false);
    }
    function addBubble(x, y) {
      var g = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), pho(0x8AD8FF, 80, {transparent: true, opacity: 0.82}));
      g.position.set(wx(x), topY(Number(level.map[y].charAt(x)) || 0) + 0.38, wz(y));
      g.userData.cell = [x, y];
      bubbleObjs.push(g);
      board.add(g);
    }
    function addOrb(x, y) {
      var g = new THREE.Group();
      var ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12),
        pho(0xFF8AD4, 70, {transparent: true, opacity: 0.9}));
      ball.position.y = 0.4;
      g.add(ball);
      var shine = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), pho(0xFFFFFF, 40));
      shine.position.set(-0.06, 0.48, 0.1);
      g.add(shine);
      g.position.set(wx(x), topY(Number(level.map[y].charAt(x)) || 0), wz(y));
      g.userData.cell = [x, y];
      g.userData.ball = ball;
      orbObjs.push(g);
      board.add(g);
    }
    function placeFoe(g, x, y, frozen) {
      var h = Number((level.map[y] || '').charAt(x)) || 0;
      g.position.set(wx(x), topY(h), wz(y));
      g.userData.body.material = lam(frozen ? 0xC9F3FF : (g.userData.kind === 'crab' ? 0xFF8A7A : 0xF4E4C8));
      g.visible = true;
    }
    function showFoes(list) {
      (list || []).forEach(function(f, i) {
        var g = foeObjs[i];
        if (!g) return;
        if (f.gone) { g.visible = false; return; }
        placeFoe(g, f.x, f.y, f.frozen);
      });
    }

    // ---------- Cycle 16: key, doors, warp pads, fireflies ----------
    var PAD_COLOURS = [0xFF8A3D, 0x4C8DF6];   // pair 1 orange, pair 2 blue
    function addKey(x, y) {
      var g = new THREE.Group();
      g.position.set(wx(x), topY(Number(level.map[y].charAt(x)) || 0), wz(y));
      var key = new THREE.Group();
      var gold = pho(C.sun, 90, {emissive: 0x7A5200});
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.042, 8, 18), gold);
      ring.position.x = -0.16;
      key.add(ring);
      var shaft = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.06), gold);
      shaft.position.x = 0.06;
      key.add(shaft);
      [0.14, 0.21].forEach(function(tx) {
        var tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.10, 0.06), gold);
        tooth.position.set(tx, -0.06, 0);
        key.add(tooth);
      });
      key.scale.setScalar(1.15);
      key.position.y = 0.40;
      g.add(key);
      var sh = new THREE.Mesh(blobGeo, blobMat);
      sh.scale.setScalar(0.32);
      sh.position.y = 0.006;
      g.add(sh);
      g.userData = {cell: [x, y], key: key, taken: false, fly: 0};
      board.add(g);
      keyObj = g;
    }
    function addDoor(x, y) {
      var g = new THREE.Group();
      g.position.set(wx(x), topY(Number(level.map[y].charAt(x)) || 0), wz(y));
      // Turn the gate across the path it blocks (paths left and right: it faces them).
      var across = /[0-9]/.test((level.map[y] || '').charAt(x - 1)) || /[0-9]/.test((level.map[y] || '').charAt(x + 1));
      g.rotation.y = across ? Math.PI / 2 : 0;
      [-0.38, 0.38].forEach(function(px) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.12), lam(C.plum));
        post.position.set(px, 0.31, 0);
        g.add(post);
      });
      var panel = new THREE.Group();
      var wood = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.08), lam(C.berry));
      wood.position.y = 0.27;
      panel.add(wood);
      var hole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), basic(C.sun));
      hole.rotation.x = Math.PI / 2;
      hole.position.set(0, 0.3, 0);
      panel.add(hole);
      var slot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, 0.1), basic(C.sun));
      slot.position.set(0, 0.24, 0);
      panel.add(slot);
      g.add(panel);
      g.userData = {cell: [x, y], panel: panel, open: 0, opening: false, shake: 0};
      board.add(g);
      doors.push(g);
    }
    function addPads(list) {
      list.forEach(function(pair, i) {
        pair.forEach(function(c) {
          var g = new THREE.Group();
          g.position.set(wx(c[0]), topY(Number(level.map[c[1]].charAt(c[0])) || 0), wz(c[1]));
          var col = PAD_COLOURS[i % PAD_COLOURS.length];
          var disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.05, 28), lam(C.cream));
          disc.position.y = 0.025;
          g.add(disc);
          var glow = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 28), pho(col, 60, {emissive: col, emissiveIntensity: 0.35}));
          glow.position.y = 0.035;
          g.add(glow);
          var swirl = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 24, Math.PI * 1.4), basic(0xFFFFFF));
          swirl.rotation.x = -Math.PI / 2;
          swirl.position.y = 0.075;
          g.add(swirl);
          g.userData = {cell: c, swirl: swirl, glow: glow, pop: 0, pair: i};
          board.add(g);
          pads.push(g);
        });
      });
    }
    function addFireflies() {
      var n = Math.min(14, 4 + Math.round((cols + rows) * 0.6));
      for (var i = 0; i < n; i++) {
        var f = new THREE.Mesh(sphere, basic(0xFFF3A3, {transparent: true, opacity: 0.9}));
        f.scale.setScalar(0.035);
        f.userData = {x: (seeded(i * 7 + 1) - 0.5) * (cols + 1), z: (seeded(i * 11 + 3) - 0.5) * (rows + 1),
          y: 0.55 + seeded(i * 5) * 0.9, phase: seeded(i * 13) * 6.28};
        board.add(f);
        flies.push(f);
      }
    }
    function padAt(cell) {
      for (var i = 0; i < pads.length; i++) if (pads[i].userData.cell[0] === cell[0] && pads[i].userData.cell[1] === cell[1]) return pads[i];
      return null;
    }

    function addLilyPads() {
      if (look.noPads) return;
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
      var under = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 9, 2), lam(C.soil, {flatShading: true}));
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
      var lip = new THREE.Mesh(lipGeo, lam(C.lip));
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
      applyLook(lv);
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
      (lv.keys || []).forEach(function(k) { addKey(k[0], k[1]); });
      (lv.doors || []).forEach(function(d) { addDoor(d[0], d[1]); });
      if (lv.warps) addPads(lv.warps);
      (lv.foes || []).forEach(function(f, i) { addFoe(f, i); });
      (lv.bubbles || []).forEach(function(b) { addBubble(b[0], b[1]); });
      (lv.orbs || []).forEach(function(b) { addOrb(b[0], b[1]); });
      if (look.fireflies) addFireflies();
      addFlag(lv.goal[0], lv.goal[1]);
      addLilyPads();
      addDiorama();
      clouds.forEach(function(cg, i) {
        cg.position.set(-cols + seeded(i + 7) * cols * 2, 2.3 + seeded(i + 11) * 0.8, wz(0) - 2.2 - i * 0.7);
        cg.visible = !look.noClouds;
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

    // ---------- level fly-over (Cycle 13, sweep in Cycle 14) ----------
    // On a level's first visit the camera starts close on Thinka Bot,
    // sweeps up and over the whole board toward the flag, holds on the
    // flag, then settles on the play view. It only knows where Thinka Bot
    // and the flag are, never the answer: the look point glides on one
    // smooth curve through the middle of the board, the camera pulls back
    // to show every square and swings gently round. Under 4.5 s; any tap
    // ends it (skipFly); never on a retry (the page decides when to call it).
    var fly = {on: false, t: 0, dur: 0, A: null, B: null, C: null, settle: 0, from: null, done: null, skipped: false, plays: 0};
    var FLY = {hold: 0.55, travel: 2.0, goalHold: 0.45, back: 0.9, swing: 26, rise: 14};
    function flyLook(k) {
      // A quadratic curve from Thinka Bot to the flag through the board's middle.
      var A = fly.A, B = fly.B, Cc = fly.C, u = 1 - k;
      return new THREE.Vector3(u * u * A.x + 2 * u * k * Cc.x + k * k * B.x, u * u * A.y + 2 * u * k * Cc.y + k * k * B.y,
          u * u * A.z + 2 * u * k * Cc.z + k * k * B.z);
    }
    function flyClose(look, k) {
      // Close at both ends, pulled back to the whole board in the middle.
      var wide = Math.sin(clamp01(k) * Math.PI);
      var d = lerp(Math.min(playView.dist * 0.62, 6), playView.dist * 0.92, wide);
      var yaw = CAM.yaw + lerp(-FLY.swing, FLY.swing * 0.4, clamp01(k));
      return look.clone().addScaledVector(camDir(CAM.pitch - 4 + FLY.rise * wide, yaw), d);
    }
    function flyOver(cells, done) {
      if (!level || !cells || !cells.length) { if (done) done(false); return false; }
      var a = cells[0], b = cells[cells.length - 1];
      var A = new THREE.Vector3(wx(a.x), topY(a.h || 0) + 0.45, wz(a.y));
      var B = new THREE.Vector3(wx(b.x), topY(b.h || 0) + 0.45, wz(b.y));
      var mid = new THREE.Vector3(0, topY((board && board.userData.maxH) || 0) * 0.5 + 0.3, 0);
      // Control point so the curve passes through the board's middle halfway.
      var Cc = mid.clone().multiplyScalar(2).sub(A.clone().add(B).multiplyScalar(0.5));
      fly = {on: true, t: 0, A: A, B: B, C: Cc, travel: FLY.travel, dur: FLY.hold + FLY.travel + FLY.goalHold + FLY.back,
        settle: 0, from: null, done: done || null, skipped: false, plays: fly.plays + 1, cells: cells.length};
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
        look = flyLook(0);
        pos = flyClose(look, 0);
      } else if (t < b) {
        var kk = ease((t - a) / fly.travel);
        look = flyLook(kk);
        pos = flyClose(look, kk);
      } else if (t < c) {
        look = flyLook(1);
        pos = flyClose(look, 1);
      } else {
        var k = ease(clamp01((t - c) / FLY.back));
        var end = flyLook(1);
        look = end.clone().lerp(playView.target, k);
        pos = flyClose(end, 1).lerp(playView.pos, k);
      }
      fly.lastLook = look;
      camera.position.copy(pos);
      camera.lookAt(look);
      if (t >= fly.dur) endFly(false);
    }

    // ---------- bot placement ----------
    function placeBot(s) {
      rig.rest();
      bot.root.position.set(wx(s.x), topY(s.h), wz(s.y));
      bot.root.rotation.set(0, dirAngle(s.dir), 0);
      bot.root.scale.setScalar(BOT_SCALE);
      bot.root.visible = true;
      bot.ground.visible = true;
      bot.pointer.visible = true;
    }

    function reset() {
      stopAnim();
      cheer = 0;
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
      if (keyObj) {
        keyObj.visible = true;
        keyObj.userData.taken = false;
        keyObj.userData.fly = 0;
        keyObj.userData.key.scale.setScalar(1.15);
        keyObj.userData.key.position.set(0, 0.40, 0);
      }
      doors.forEach(function(d) { d.userData.open = 0; d.userData.opening = false; d.userData.shake = 0; d.userData.panel.position.y = 0; d.userData.panel.position.x = 0; });
      if (root.ThinkaQuestFoes) showFoes(root.ThinkaQuestFoes.startFoes(level));
      bubbleObjs.forEach(function(b) { b.visible = true; });
      orbObjs.forEach(function(b) { b.visible = true; });
      bot.root.scale.setScalar(BOT_SCALE);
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
      var d = {move: 0.5, turn: 0.4, jump: 0.8, bump: 0.75, teeter: 1.0, splash: 1.1, shrug: 0.7,
        pickup: 0.62, press: 0.95, done: 1.6, sense: 0.34, wait: 0.55, freeze: 0.6, pop: 0.7}[ev.type] || 0.4;
      if (ev.warp) d += 0.8;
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

    /** The key floats up into Thinka Bot; the doors open. */
    function keyFly(a, ev, fl) {
      if (!keyObj || keyObj.userData.taken) return;
      keyObj.userData.fly = fl;
      keyObj.userData.key.position.y = 0.40 + fl * 0.6;
      keyObj.userData.key.scale.setScalar(1.15 * (1 - fl * 0.85));
      if (fl >= 1 && !a.fx.gotKey) {
        a.fx.gotKey = true;
        keyObj.visible = false;
        keyObj.userData.taken = true;
        doors.forEach(function(d) { d.userData.opening = true; });
        emit(keyObj.position.x, keyObj.position.y + 1, keyObj.position.z, 14, {colors: [C.sun, 0xFFFFFF, 0xFFE08A], up: 1.6, speed: 1.2, life: 0.8, gravity: 2});
        sfx('star');
      }
    }
    var senseYaw = 0;

    function applyClip(a) {
      var ev = a.ev, k = clamp01(a.t / a.dur), f = ev.from, to = ev.to;
      var R = bot.root;
      var fx = wx(f.x), fz = wz(f.y), fy = topY(f.h);
      var fwd = new THREE.Vector3(Math.sin(dirAngle(f.dir)), 0, Math.cos(dirAngle(f.dir)));
      R.rotation.y = dirAngle(f.dir);
      if (ev.type === 'move' && ev.warp) {
        // Walk onto the pad, shrink into a sparkle, pop out on the other pad.
        var wf = ev.warp.from, wt = ev.warp.to, part = 0.5 / (0.5 + 0.8);
        if (k < part) {
          var ew = ease(k / part);
          R.position.set(lerp(fx, wx(wf[0]), ew), lerp(fy, topY(ev.warp.h), ew), lerp(fz, wz(wf[1]), ew));
          rig.clip('walk', k / part);
        } else {
          var q2 = (k - part) / (1 - part);
          var out2 = q2 < 0.45;
          R.position.set(out2 ? wx(wf[0]) : wx(wt[0]), (out2 ? topY(ev.warp.h) : topY(to.h)) + Math.sin(q2 * Math.PI) * 0.25, out2 ? wz(wf[1]) : wz(wt[1]));
          var sc = out2 ? 1 - q2 / 0.45 : (q2 - 0.55) / 0.45;
          R.scale.setScalar(BOT_SCALE * Math.max(0.02, Math.min(1, sc)));
          var padA = padAt(wf), padB = padAt(wt);
          if (padA) padA.userData.pop = 1;
          if (!a.fx.zap) {
            a.fx.zap = true;
            emit(wx(wf[0]), topY(ev.warp.h) + 0.4, wz(wf[1]), 22, {colors: [PAD_COLOURS[ev.warp.pair % 2], 0xFFFFFF, C.sun], up: 2, speed: 1.2, life: 0.7, gravity: 1.5});
            sfx('whoosh');
          }
          if (!out2 && !a.fx.pop) {
            a.fx.pop = true;
            if (padB) padB.userData.pop = 1;
            emit(wx(wt[0]), topY(to.h) + 0.4, wz(wt[1]), 22, {colors: [PAD_COLOURS[ev.warp.pair % 2], 0xFFFFFF, C.sun], up: 2, speed: 1.2, life: 0.7, gravity: 1.5});
            sfx('snap');
          }
        }
        if (ev.key) keyFly(a, ev, k > 0.85 ? (k - 0.85) / 0.15 : 0);
      } else if (ev.type === 'move') {
        var e = ease(k);
        R.position.set(lerp(fx, wx(to.x), e), lerp(fy, topY(to.h), e), lerp(fz, wz(to.y), e));
        rig.clip('walk', k);
        if (ev.key) keyFly(a, ev, clamp01((k - 0.55) / 0.45));
        // A little puff at each footfall.
        [0.02, 0.5].forEach(function(at, i) {
          if (k >= at && !a.fx['step' + i]) {
            a.fx['step' + i] = true;
            emit(R.position.x, R.position.y + 0.03, R.position.z, 3, {colors: [0xFFFFFF, 0xFFF1D0], flat: true, speed: 0.5, gravity: 0.3, life: 0.4, size: 0.8});
          }
        });
      } else if (ev.type === 'turn') {
        var a0 = dirAngle(f.dir), d = angleTo(a0, dirAngle(to.dir));
        // The eyes and head lead; the body turns during its little hop.
        R.rotation.y = a0 + d * ease(clamp01((k - 0.15) / 0.65));
        R.position.set(fx, fy, fz);
        rig.clip('turn', k, {dir: d >= 0 ? 1 : -1});
      } else if (ev.type === 'jump' || ev.type === 'splash') {
        var tx = wx(to.x), tz = wz(to.y), ty = ev.type === 'splash' ? WATER_Y - 0.2 : topY(to.h);
        var UP = 0.22, DOWN = 0.8;
        if (k < UP) {
          var q = k / UP;
          R.position.set(fx, fy, fz);
          rig.clip('jump', q * 0.25);
          if (q > 0.85 && !a.fx.puff) {
            a.fx.puff = true;
            showTrail(fx, fy, fz, ev);
            emit(fx, fy + 0.03, fz, 8, {colors: [0xFFFFFF, 0xFFF1D0], flat: true, speed: 1, gravity: 0.4, life: 0.5, size: 1.2});
          }
        } else if (k < DOWN || ev.type === 'splash') {
          var air = clamp01((k - UP) / (DOWN - UP));
          var peak = 1.0 + Math.max(0, ty - fy);
          R.position.set(lerp(fx, tx, air), lerp(fy, ty, air) + Math.sin(air * Math.PI) * peak, lerp(fz, tz, air));
          rig.clip('jump', 0.25 + air * 0.75);
          if (ev.type === 'splash' && air >= 1 && !a.fx.splash) {
            a.fx.splash = true;
            emit(tx, WATER_Y + 0.05, tz, 26, {colors: [0xFFFFFF, C.water, 0xBFF1F5], up: 2.6, speed: 1.4, life: 0.9});
            sfx('bonk');
          }
          if (ev.type === 'splash' && k > DOWN) {
            // Bobbing in the water, then a friendly "boing" back to the start square.
            var bob = (k - DOWN) / (1 - DOWN);
            rig.rest();
            rig.clip('splash', bob);
            R.position.set(tx, ty + Math.sin(bob * Math.PI * 3) * 0.05, tz);
            if (bob > 0.98) { R.position.set(fx, fy, fz); }
          }
        } else {
          var land = (k - DOWN) / (1 - DOWN);
          R.position.set(tx, ty, tz);
          rig.clip('land', land);
          if (!a.fx.dust) {
            a.fx.dust = true;
            emit(tx, ty + 0.03, tz, 10, {colors: [0xFFFFFF, 0xFFF1D0], flat: true, speed: 1.2, gravity: 0.4, life: 0.55, size: 1.3});
            sfx('snap');
          }
        }
        if (hold.type === ev.type && !hold.held && k >= 0.48) {
          // Test hook: freeze at exactly the same moment, however fast it runs.
          hold.held = true;
          a.frozen = true;
          a.t = a.dur * 0.48;
          rig.rest();
          applyClip(a);
        }
      } else if (ev.type === 'sense') {
        // An If looks: Thinka Bot glances that way; a path there sparkles.
        R.position.set(fx, fy, fz);
        rig.clip('idle', 0, {dt: 0, t: elapsed});
        var sideTurn = ev.side === 'left' ? 1 : (ev.side === 'right' ? -1 : 0);
        senseYaw = sideTurn * 0.55 * Math.sin(clamp01(k) * Math.PI);
        if (k > 0.3 && !a.fx.look) {
          a.fx.look = true;
          var sd = ev.side === 'left' ? (f.dir + 3) % 4 : (ev.side === 'right' ? (f.dir + 1) % 4 : f.dir);
          var lx = f.x + root.Maze3DLevels.DX[sd], ly = f.y + root.Maze3DLevels.DY[sd];
          var lc = root.Maze3DLevels.cellAt(level, lx, ly);
          var ly0 = lc.kind === 'path' ? topY(lc.h) : topY(1);
          if (ev.yes) emit(wx(lx), ly0 + 0.05, wz(ly), 9, {colors: [0x7CE8A0, 0xFFFFFF, C.sun], flat: true, speed: 0.6, gravity: 0.2, life: 0.5, size: 1.1});
          else emit(wx(lx), ly0 + 0.3, wz(ly), 4, {colors: [0xFFFFFF], flat: true, speed: 0.3, gravity: -0.2, life: 0.35, size: 0.9});
        }
      } else if (ev.type === 'bump') {
        if (ev.door) doors.forEach(function(d) { d.userData.shake = 1; });
        var out = k < 0.3 ? ease(k / 0.3) : 1 - ease((k - 0.3) / 0.7);
        R.position.set(fx + fwd.x * 0.24 * out, fy, fz + fwd.z * 0.24 * out);
        rig.clip('oops', k);
        if (k >= 0.3 && !a.fx.boop) {
          a.fx.boop = true;
          emit(fx + fwd.x * 0.45, fy + 0.8, fz + fwd.z * 0.45, 7, {colors: [C.sun, 0xFFFFFF], up: 1.2, speed: 1, life: 0.6, gravity: 1});
          sfx('bonk');
        }
      } else if (ev.type === 'teeter') {
        var lean = k < 0.25 ? ease(k / 0.25) : (k < 0.75 ? 1 : 1 - ease((k - 0.75) / 0.25));
        R.position.set(fx + fwd.x * 0.2 * lean, fy, fz + fwd.z * 0.2 * lean);
        rig.clip('teeter', k);
      } else if (ev.type === 'shrug') {
        R.position.set(fx, fy, fz);
        rig.clip('shrug', k);
      } else if (ev.type === 'pickup') {
        R.position.set(fx, fy, fz);
        rig.clip('pickup', k);
        var g = starAt(ev.star);
        if (g) {
          var fl = clamp01((k - 0.25) / 0.6);
          g.userData.fly = fl;
          g.userData.star.position.y = 0.32 + fl * 0.75;
          g.userData.star.scale.setScalar(1 - fl * 0.9);
          if (fl >= 1 && !a.fx.got) {
            a.fx.got = true;
            g.visible = false;
            g.userData.taken = true;
            emit(fx, fy + 1.1, fz, 16, {colors: [C.sun, 0xFFFFFF, 0xFFE08A], up: 1.6, speed: 1.4, life: 0.8, gravity: 2});
            sfx('star');
          }
        }
      } else if (ev.type === 'press') {
        R.position.set(fx, fy + Math.max(0, Math.sin(clamp01((k - 0.1) / 0.25) * Math.PI)) * 0.2, fz);
        rig.clip('press', k);
        if (k > 0.3 && button) button.userData.cap.position.y = 0.09 - 0.05 * clamp01((k - 0.3) / 0.1);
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
      } else if (ev.type === 'wait') {
        R.position.set(fx, fy, fz);
        rig.clip('idle', 0, {dt: 0, t: elapsed});
      } else if (ev.type === 'freeze') {
        R.position.set(fx, fy, fz);
        rig.clip('press', k);
        if (k > 0.45 && ev.foes) showFoes(ev.foes);
      } else if (ev.type === 'pop') {
        R.position.set(fx, fy, fz);
        rig.clip('press', k);
        if (k > 0.4 && ev.foes) showFoes(ev.foes);
        if (k > 0.4 && !a.fx.pop) {
          a.fx.pop = true;
          var at = ev.at || [state.x, state.y];
          emit(wx(at[0]), topY(Number((level.map[at[1]] || '').charAt(at[0])) || 0) + 0.5, wz(at[1]), 28,
            {colors: [0xFF8AD4, 0x8AD8FF, 0xFFE08A, 0xFFFFFF, 0xC9F3FF], up: 2.2, speed: 1.6, life: 0.9, gravity: 1.4});
          sfx('star');
        }
      } else if (ev.type === 'done') {
        R.position.set(fx, fy, fz);
        var hop1 = clamp01(k / 0.35), hop2 = clamp01((k - 0.4) / 0.45);
        R.position.y = fy + Math.sin(hop1 * Math.PI) * 0.3 + Math.sin(hop2 * Math.PI) * 0.45;
        // One happy spin that ends facing you.
        var a0d = dirAngle(f.dir);
        R.rotation.y = a0d + ease(hop2) * (angleTo(a0d, 0) + Math.PI * 2);
        var landing = Math.max(bump01(k, 0.35, 0.08), bump01(k, 0.85, 0.08));
        rig.clip('celebrate', k, {hop: Math.max(Math.sin(hop1 * Math.PI), Math.sin(hop2 * Math.PI)), land: landing});
        if (!a.fx.confetti) {
          a.fx.confetti = true;
          emit(fx, fy + 1.1, fz, 70, {up: 3.4, speed: 1.6, life: 1.8, gravity: 4});
          if (flag) emit(flag.position.x + 0.24, flag.position.y + 0.8, flag.position.z - 0.2, 24, {colors: [C.sun, 0xFFFFFF], up: 2, speed: 1, life: 1.2, gravity: 2});
        }
      }
    }
    /** 1 at `at`, falling to 0 within `w` either side. */
    function bump01(k, at, w) { return Math.max(0, 1 - Math.abs(k - at) / w); }

    function finishClip(a) {
      var ev = a.ev, to = ev.to;
      rig.rest();
      bot.root.scale.setScalar(BOT_SCALE);
      senseYaw = 0;
      if (ev.key && keyObj && !keyObj.userData.taken) keyFly(a, ev, 1);
      if (ev.type === 'splash' || ev.type === 'bump' || ev.type === 'teeter' || ev.type === 'shrug') {
        state = {x: ev.from.x, y: ev.from.y, h: ev.from.h, dir: ev.from.dir};
      } else if (to) {
        state = {x: to.x, y: to.y, h: to.h, dir: to.dir};
      }
      if (ev.foes) showFoes(ev.foes);
      if (ev.bubble) bubbleObjs.forEach(function(b) {
        if (b.userData.cell[0] === ev.bubble[0] && b.userData.cell[1] === ev.bubble[1]) b.visible = false;
      });
      if (ev.orb) orbObjs.forEach(function(b) {
        if (b.userData.cell[0] === ev.orb[0] && b.userData.cell[1] === ev.orb[1]) b.visible = false;
      });
      if (ev.type !== 'done') placeBot(state);
      else {
        bot.root.rotation.y = 0;
        bot.root.position.y = topY(state.h);
        bot.pointer.visible = false;
        cheer = 2.5;   // keep smiling a while
      }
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
      var fade = Math.max(0.3, 1 - above * 0.7);
      bot.shadow.material.opacity = fade;
      bot.core.material.opacity = Math.max(0, 1 - above * 2.5);
      bot.ground.visible = bot.root.visible;
      // The arrow sits on the square Thinka Bot stands on (not up in a jump).
      bot.pointer.position.set(p.x, groundAt(p.x, p.z), p.z);
      bot.pointer.rotation.y = bot.root.rotation.y;
    }

    function starAt(cell) {
      for (var i = 0; i < stars.length; i++) {
        var c = stars[i].userData.cell;
        if (c[0] === cell[0] && c[1] === cell[1]) return stars[i];
      }
      return null;
    }

    // ---------- idle life: breathing, blinks, glances, the odd hop or wave (maze3d/bot.js) ----------
    var cheer = 0;
    function idleLife(dt, t) {
      if (cheer > 0) {
        cheer -= dt;
        rig.clip('celebrate', 0.5 + Math.sin(t * 2) * 0.05, {hop: 0});
        return;
      }
      rig.clip('idle', 0, {dt: dt, t: t});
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
      foeObjs.forEach(function(g, i) {
        if (!g.visible) return;
        g.position.y += Math.sin(t * 3 + i) * 0.004;
      });
      bubbleObjs.forEach(function(g) {
        if (!g.visible) return;
        g.position.y += Math.sin(t * 2.4) * 0.003;
      });
      orbObjs.forEach(function(g) {
        if (!g.visible) return;
        g.position.y += Math.sin(t * 2.8) * 0.004;
        if (g.userData.ball) g.userData.ball.rotation.y = t * 1.4;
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
      bot.arrow.material.opacity = 0.82 + Math.sin(t * 4) * 0.14;
      if (keyObj && !keyObj.userData.taken && keyObj.userData.fly <= 0) {
        keyObj.userData.key.position.y = 0.40 + Math.sin(t * 2.4) * 0.06;
        keyObj.userData.key.rotation.y = t * 1.4;
      }
      doors.forEach(function(d) {
        var u = d.userData;
        if (u.opening && u.open < 1) u.open = Math.min(1, u.open + dt * speed * 1.8);
        u.panel.position.y = -0.58 * ease(u.open);
        u.shake = Math.max(0, u.shake - dt * 2.5);
        u.panel.position.x = Math.sin(t * 60) * 0.025 * u.shake;
      });
      pads.forEach(function(g) {
        var u = g.userData;
        u.swirl.rotation.z = -t * 2.2 * (u.pair ? -1 : 1);
        u.pop = Math.max(0, u.pop - dt * 1.6);
        u.glow.scale.setScalar(1 + Math.sin(t * 3 + u.pair) * 0.05 + u.pop * 0.25);
      });
      flies.forEach(function(f) {
        var u = f.userData;
        f.position.set(u.x + Math.sin(t * 0.4 + u.phase) * 0.6, u.y + Math.sin(t * 1.3 + u.phase) * 0.12, u.z + Math.cos(t * 0.33 + u.phase) * 0.5);
        f.material.opacity = 0.35 + 0.6 * Math.max(0, Math.sin(t * 2 + u.phase * 3));
      });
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

    // ---------- head cheat (Cycle 14: only a slight one) ----------
    // The head stays with the body so the facing is obvious (the back of
    // the head has no face, just the vent); it may turn a little toward the
    // camera so a side view still shows the eyes. Head lag and the antenna
    // spring live in maze3d/bot.js.
    var HEAD = {share: 0.2, max: 0.32, moving: 0.08};
    function lively(dt) {
      if (dt <= 0) return;
      var p = bot.root.position;
      var camYaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
      var delta = angleTo(bot.root.rotation.y, camYaw);
      var kind = anim ? anim.ev.type : '';
      // Facing away, the head does not try to look back.
      var share = kind === 'done' || Math.abs(delta) > 2.2 ? 0 : (kind ? HEAD.moving : HEAD.share);
      var want = Math.max(-HEAD.max, Math.min(HEAD.max, delta * share));
      bot.headYaw += (want - bot.headYaw) * Math.min(1, dt * 6);
      rig.p.head.y += bot.headYaw + (kind === 'sense' ? senseYaw : 0);
    }

    // ---------- close-up camera (test hook: compare with the reference turnaround) ----------
    var portrait = null;
    var freeze = null;   // test hook: hold one clip pose {name, k}
    function aimPortrait() {
      var p = bot.root.position, yaw = bot.root.rotation.y + portrait.yaw;
      var centre = new THREE.Vector3(p.x, p.y + rig.height * BOT_SCALE * 0.49, p.z);
      var d = rig.height * BOT_SCALE * (portrait.dist || 2.9);
      camera.position.set(centre.x + Math.sin(yaw) * d, centre.y + d * 0.07, centre.z + Math.cos(yaw) * d);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
    }

    // ---------- loop ----------
    var last = 0, raf = 0, running = false, elapsed = 0;
    function frame(now) {
      raf = 0;
      if (!running) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      elapsed += dt;
      rig.rest();
      if (anim) {
        if (!anim.frozen) anim.t += dt;
        applyClip(anim);
        if (!anim.frozen && anim.t >= anim.dur) {
          var done = anim;
          finishClip(done);
          nextClip();
          if (anim) applyClip(anim); else idleLife(0, elapsed);
        }
      } else if (freeze) {
        rig.clip(freeze.name, freeze.k, {dir: 1, hop: freeze.hop || 0, dt: 0, t: elapsed});
      } else {
        idleLife(dt, elapsed);
      }
      ambient(dt, elapsed);
      stepFly(dt);
      lively(dt);
      rig.update(dt, elapsed);
      stepParticles(dt);
      stepTrail(dt);
      trackGround();
      if (portrait) aimPortrait();
      renderer.render(scene, camera);
      frames++;
      raf = root.requestAnimationFrame(frame);
    }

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
          settling: !!fly.settle, skipped: fly.skipped, plays: fly.plays, path: fly.A ? 'sweep' : '', cells: fly.cells || 0};
      },
      /** Test hook: n points of the fly-over's look path, in board squares {x, y}. */
      flyPath: function(n) {
        if (!fly.A) return [];
        var out = [];
        for (var i = 0; i <= n; i++) {
          var v = flyLook(i / n);
          out.push({x: Math.round((v.x / TILE + (cols - 1) / 2) * 100) / 100, y: Math.round((v.z / TILE + (rows - 1) / 2) * 100) / 100});
        }
        return out;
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
      /** Test hook: the model and its clips. */
      botInfo: function() {
        var names = [];
        rig.root.traverse(function(o) { if (o.isMesh) names.push(o.name); });
        var M = root.Maze3DBotModel || {};
        return {tris: rig.stats.tris, buildMs: rig.stats.buildMs, parts: names, clips: rig.clips.slice(),
          model: {version: M.version, source: M.source, tris: M.tris}, scale: BOT_SCALE, height: Math.round(rig.height * BOT_SCALE * 100) / 100,
          face: rig.face ? {mode: rig.face.st.mode, draws: rig.face.draws()} : null,
          materials: [rig.mats.cream.type, rig.mats.coral.type], env: !!envSoft};
      },
      /** Test hook: every clip poses the body (how far each moves it from standing, and its face). */
      clipProbe: function() {
        var out = {};
        function flat(o, pre, acc) {
          for (var k in o) { if (typeof o[k] === 'object') flat(o[k], pre + k + '.', acc); else acc[pre + k] = o[k]; }
          return acc;
        }
        rig.clips.forEach(function(name) {
          var most = 0, faces = {};
          [0.15, 0.4, 0.6, 0.9].forEach(function(k) {
            rig.rest();
            var base = flat(rig.p, '', {});
            rig.clip(name, k, {dir: 1, hop: 0.6, land: 0.3, dt: 0.4, t: 3 + k});
            var now = flat(rig.p, '', {}), moved = 0;
            for (var key in base) moved += Math.abs(now[key] - base[key]);
            most = Math.max(most, moved);
            var f = rig.faceNow();
            if (f) faces[f] = 1;
          });
          out[name] = {moved: Math.round(most * 1000) / 1000, faces: Object.keys(faces)};
        });
        rig.rest();
        return out;
      },
      /** Test hook: hold Thinka Bot in one clip's pose at progress k (null: back to idle). */
      freezePose: function(name, k, hop) { freeze = name ? {name: name, k: k || 0, hop: hop || 0} : null; return !!freeze; },
      /** Test hook: a close camera on Thinka Bot from 'front', 'side' or 'back' (null: back to play). */
      portrait: function(view) {
        // Trees and bushes step aside so nothing stands between camera and bot.
        trees.forEach(function(g) { g.visible = !view; });
        clouds.forEach(function(g) { g.visible = !view; });
        if (!view) { portrait = null; camera.position.copy(playView.pos); camera.lookAt(playView.target); return null; }
        portrait = {yaw: {front: 0, side: Math.PI / 2, back: Math.PI, three: -0.6}[view] || 0, dist: arguments[1] || 2.9};
        aimPortrait();
        return view;
      },
      /** Test hook: page point in the middle of the facing arrow's head and the colour drawn there. */
      arrowCheck: function() {
        bot.pointer.updateMatrixWorld(true);
        var w = new THREE.Vector3(0, 0.02, ARROW_AHEAD + 0.06).applyMatrix4(bot.pointer.matrixWorld);
        var v = w.clone().project(camera), r = canvas.getBoundingClientRect();
        renderer.render(scene, camera);
        var gl = renderer.getContext(), px = new Uint8Array(4);
        var bx = Math.round((v.x + 1) / 2 * gl.drawingBufferWidth), by = Math.round((v.y + 1) / 2 * gl.drawingBufferHeight);
        gl.readPixels(bx, by, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        var teal = px[1] > px[0] + 50 && px[2] > px[0] + 30;
        return {x: Math.round(r.left + (v.x + 1) / 2 * r.width), y: Math.round(r.top + (1 - v.y) / 2 * r.height),
          rgb: [px[0], px[1], px[2]], teal: teal, visible: bot.pointer.visible};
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
          key: keyObj ? (keyObj.userData.taken ? 'taken' : 'waiting') : null,
          doors: doors.map(function(d) { return Math.round(d.userData.open * 100) / 100; }),
          pads: pads.length, look: level ? level.theme : null,
          draw: {calls: renderer.info.render.calls, tris: renderer.info.render.triangles},
          pixelRatio: renderer.getPixelRatio(),
          fly: fly.on, flyPlays: fly.plays, cam: {pitch: CAM.pitch, yaw: CAM.yaw, fov: CAM.fov},
          headYaw: Math.round(bot.headYaw * 100) / 100, bodyYaw: Math.round(bot.root.rotation.y * 100) / 100,
          pose: {squash: Math.round(rig.p.squash * 1000) / 1000, face: rig.faceNow()},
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
