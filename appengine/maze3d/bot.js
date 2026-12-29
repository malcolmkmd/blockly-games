/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest: the 3D Thinka Bot (Cycle 14), a sculpted toy character.
 *
 *   var rig = Maze3DBot.build(THREE, {envMap: tex, anisotropy: 4});
 *   scene.add(rig.root);
 *   rig.rest();                 // every pose channel back to standing still
 *   rig.p.armL.x = -1.2 …       // set pose channels (see POSE below)
 *   rig.face.set('happy');      // eyes: ring, happy, wide, focus, worry, dizzy, squint, unsure
 *   rig.update(dt, t);          // apply the pose, springs (antenna, head), face redraw
 *   rig.idle(dt, t);            // breathing, blinking, glances, the odd wave
 *
 * The model is not a stack of primitives: each part (head, torso, legs,
 * arms, ears, antenna, back vent) is a smooth signed-distance sculpt
 * (soft unions, a recessed screen with a rounded lip, mitten hands with a
 * thumb, slipper feet), meshed once in the browser with surface nets and
 * given exact SDF normals plus baked ambient occlusion. Building it needs
 * no files and no network, so it works from file:// in the offline pack;
 * it takes well under half a second on a school laptop and is about
 * 30–40k triangles.
 *
 * Proportions and colours follow the reference turnaround
 * (thinka-gr49-shots/ref/quest-bot-turnaround.jpg): a wide cream head with
 * a dark glossy screen and glowing ring eyes, pink blush, coral ear discs
 * and antenna, a coral pear body, mitten hands and slipper feet. The back
 * of the head is plain cream with a small coral vent and no face, so
 * "facing away" reads at a glance.
 */
(function(root) {
  'use strict';

  // One unit here is one pixel of the reference sheet times K (the
  // reference bot is 565 px tall, so Thinka Bot is about 0.82 units tall).
  var K = 0.00145;
  function px(v) { return v * K; }

  var COL = {
    cream: 0xFCEBCF, coral: 0xF2785A, screen: 0x151C30, eye: '#5EF2E2', eyeGlow: 'rgba(80,240,226,0.95)',
    blush: '255,122,138'
  };

  // ---------- the model (maze3d/bot-model.js, made by build/make_quest_bot.js) ----------
  function b64(str) {
    var bin = root.atob(str), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  function octDecode(u, v, out, o) {
    var x = u / 32767, y = v / 32767, z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) { var ox = x; x = (1 - Math.abs(y)) * (ox >= 0 ? 1 : -1); y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1); }
    var l = Math.sqrt(x * x + y * y + z * z) || 1;
    out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l;
  }
  /** A part of the model as a BufferGeometry (mirror: flip left/right). */
  function partGeometry(THREE, p, mirror) {
    var n = p.n, q = new Uint16Array(b64(p.pos)), pos = new Float32Array(n * 3), box = p.box;
    for (var i = 0; i < n * 3; i++) {
      var a = i % 3;
      pos[i] = box[a] + q[i] / 65535 * (box[a + 3] - box[a]);
      if (mirror && a === 0) pos[i] = -pos[i];
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var idx = n < 65536 ? new Uint16Array(b64(p.idx)) : new Uint32Array(b64(p.idx));
    if (mirror) for (var t = 0; t < idx.length; t += 3) { var s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    if (p.nrm) {
      var o = new Int16Array(b64(p.nrm)), nrm = new Float32Array(n * 3);
      for (var j = 0; j < n; j++) {
        octDecode(o[j * 2], o[j * 2 + 1], nrm, j * 3);
        if (mirror) nrm[j * 3] = -nrm[j * 3];
      }
      geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    } else geo.computeVertexNormals();
    if (p.ao) {
      var ao = new Uint8Array(b64(p.ao)), col = new Float32Array(n * 3);
      for (var k = 0; k < n; k++) col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = ao[k] / 255;
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    if (p.uv) {
      var uq = new Uint16Array(b64(p.uv)), uv = new Float32Array(n * 2);
      for (var m = 0; m < n * 2; m++) uv[m] = uq[m] / 65535;
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    geo.computeBoundingSphere();
    return geo;
  }

  var COL = {
    cream: 0xFCEBCF, coral: 0xF2785A, eye: '#5EF2E2', eyeGlow: 'rgba(80,240,226,0.95)', blush: '255,122,138'
  };

  // ---------- the face: a canvas drawn per expression ----------
  var FACE_W = 512, FACE_H = 358;
  function makeFace(THREE) {
    function layer() {
      var c = document.createElement('canvas');
      c.width = FACE_W;
      c.height = FACE_H;
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return {canvas: c, g: c.getContext('2d'), tex: t};
    }
    // Two layers: the colour of the glass, and the glow (eyes and blush only).
    var colour = layer(), glowL = layer();
    var canvas = colour.canvas, tex = colour.tex, g = colour.g, glowOnly = false;
    var st = {mode: 'ring', open: 1, lookX: 0, lookY: 0, blush: 1, mouth: '', size: 1};
    var key = '';
    var draws = 0;

    function ring(x, y, rx, ry, lw) {
      g.beginPath();
      g.ellipse(x, y, rx, Math.max(1, ry), 0, 0, Math.PI * 2);
      g.lineWidth = lw;
      g.stroke();
    }
    function draw() {
      draws++;
      g = colour.g; glowOnly = false;
      paint();
      g = glowL.g; glowOnly = true;
      paint();
      colour.tex.needsUpdate = true;
      glowL.tex.needsUpdate = true;
    }
    function paint() {
      var W = FACE_W, H = FACE_H;
      if (glowOnly) {
        // The glass glows a little navy of its own, so room light never greys it.
        g.fillStyle = '#121E42';
        g.fillRect(0, 0, W, H);
      }
      var bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1C2B55');
      bg.addColorStop(0.55, '#111B3D');
      bg.addColorStop(1, '#0A112A');
      if (!glowOnly) {
        g.fillStyle = bg;
        g.fillRect(0, 0, W, H);
      }
      // A soft inner glow from the eyes.
      var glow = g.createRadialGradient(W / 2, H * 0.55, 10, W / 2, H * 0.55, W * 0.55);
      glow.addColorStop(0, 'rgba(70,220,210,0.10)');
      glow.addColorStop(1, 'rgba(70,220,210,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, W, H);
      // Blush.
      if (st.blush > 0) {
        [0.155, 0.845].forEach(function(bx) {
          var cx = W * bx, cy = H * 0.77, rr = W * 0.075 * (0.85 + st.blush * 0.15);
          var bl = g.createRadialGradient(cx, cy, 2, cx, cy, rr);
          bl.addColorStop(0, 'rgba(' + COL.blush + ',' + (0.85 * Math.min(1, st.blush)) + ')');
          bl.addColorStop(0.55, 'rgba(' + COL.blush + ',' + (0.55 * Math.min(1, st.blush)) + ')');
          bl.addColorStop(1, 'rgba(' + COL.blush + ',0)');
          g.fillStyle = bl;
          g.save();
          g.translate(cx, cy);
          g.scale(1, 0.55);
          g.translate(-cx, -cy);
          g.beginPath();
          g.arc(cx, cy, rr, 0, Math.PI * 2);
          g.fill();
          g.restore();
        });
      }
      // Eyes.
      g.save();
      g.strokeStyle = COL.eye;
      g.fillStyle = COL.eye;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.shadowColor = COL.eyeGlow;
      g.shadowBlur = 26;
      // Cycle 15: slightly smaller eyes, as in the approved turnaround.
      var lw = W * 0.046;
      var ex = W * 0.21, ey = H * 0.53;
      var lx = st.lookX * W * 0.06, ly = st.lookY * H * 0.06;
      [-1, 1].forEach(function(side) {
        var cx = W / 2 + side * ex + lx, cy = ey + ly;
        var rx = W * 0.085 * st.size, ry = H * 0.155 * st.size;
        var m = st.mode;
        if (m === 'unsure' && side > 0) { rx *= 0.8; ry *= 0.8; }
        if (m === 'happy') {
          g.beginPath();
          g.arc(cx, cy + ry * 0.45, rx * 1.05, Math.PI * 1.08, Math.PI * 1.92);
          g.lineWidth = lw * 1.05;
          g.stroke();
        } else if (m === 'squint') {
          // > <
          var d = side < 0 ? 1 : -1;
          g.beginPath();
          g.moveTo(cx - d * rx * 0.75, cy - ry * 0.6);
          g.lineTo(cx + d * rx * 0.7, cy);
          g.lineTo(cx - d * rx * 0.75, cy + ry * 0.6);
          g.lineWidth = lw * 1.05;
          g.stroke();
        } else if (m === 'dizzy') {
          g.beginPath();
          for (var a = 0; a < Math.PI * 4.2; a += 0.15) {
            var rr = rx * (0.12 + a / (Math.PI * 4.2) * 0.95);
            var x = cx + Math.cos(a * side + st.spin) * rr, y = cy + Math.sin(a * side + st.spin) * rr * (ry / rx);
            if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.lineWidth = lw * 0.75;
          g.stroke();
        } else {
          var open = Math.max(0.08, st.open);
          if (m === 'wide') { rx *= 1.12; ry *= 1.12; }
          if (open < 0.2) {
            g.beginPath();
            g.moveTo(cx - rx * 0.95, cy + ry * 0.1);
            g.quadraticCurveTo(cx, cy + ry * 0.32, cx + rx * 0.95, cy + ry * 0.1);
            g.lineWidth = lw;
            g.stroke();
          } else {
            ring(cx, cy + ry * (1 - open) * 0.35, rx, ry * open, lw);
            if (m === 'wide') {
              g.beginPath();
              g.arc(cx, cy, rx * 0.28, 0, Math.PI * 2);
              g.fill();
            }
          }
          if (m === 'focus' || m === 'worry') {
            // A lid line: determined (slanting in) or worried (slanting up).
            g.save();
            g.shadowBlur = 0;
            g.fillStyle = '#18203A';
            g.beginPath();
            var tilt = (m === 'focus' ? 1 : -1) * side;
            g.moveTo(cx - rx * 1.6, cy - ry * 1.6);
            g.lineTo(cx + rx * 1.6, cy - ry * 1.6);
            g.lineTo(cx + rx * 1.6, cy - ry * 0.35 - tilt * ry * 0.45);
            g.lineTo(cx - rx * 1.6, cy - ry * 0.35 + tilt * ry * 0.45);
            g.closePath();
            g.fill();
            g.restore();
            g.beginPath();
            g.moveTo(cx - rx * 1.05, cy - ry * 0.62 + tilt * ry * 0.45);
            g.lineTo(cx + rx * 1.05, cy - ry * 0.62 - tilt * ry * 0.45);
            g.lineWidth = lw * 0.8;
            g.stroke();
          }
        }
      });
      // Mouth (most of the time there is none, like the reference).
      var mx = W / 2 + lx * 0.6, my = H * 0.8 + ly * 0.6;
      g.lineWidth = lw * 0.7;
      if (st.mouth === 'smile') {
        g.beginPath();
        g.arc(mx, my - H * 0.06, W * 0.06, Math.PI * 0.15, Math.PI * 0.85);
        g.stroke();
      } else if (st.mouth === 'o') {
        ring(mx, my, W * 0.028, H * 0.045, lw * 0.6);
      } else if (st.mouth === 'wobble') {
        g.beginPath();
        for (var wx = -1; wx <= 1.001; wx += 0.1) {
          var yy = my + Math.sin(wx * Math.PI * 2) * H * 0.018;
          if (wx === -1) g.moveTo(mx + wx * W * 0.06, yy); else g.lineTo(mx + wx * W * 0.06, yy);
        }
        g.stroke();
      }
      g.restore();
      // Glass shine: a soft bright arc along the top right, like the reference.
      // (In both layers, so it reads as a soft reflection on the dark glass.)
      g.save();
      var a = glowOnly ? 0.16 : 0.2;
      var sh = g.createLinearGradient(W * 0.6, 0, W, H * 0.5);
      sh.addColorStop(0, 'rgba(255,255,255,0)');
      sh.addColorStop(0.45, 'rgba(255,255,255,' + a + ')');
      sh.addColorStop(1, 'rgba(255,255,255,' + (a * 0.25) + ')');
      g.strokeStyle = sh;
      g.lineWidth = W * 0.03;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(W * 0.6, H * 0.07);
      g.quadraticCurveTo(W * 0.92, H * 0.055, W * 0.95, H * 0.4);
      g.stroke();
      // A small soft glint near the top left.
      var gl = g.createRadialGradient(W * 0.14, H * 0.14, 1, W * 0.14, H * 0.14, W * 0.05);
      gl.addColorStop(0, 'rgba(255,255,255,' + (a * 0.9) + ')');
      gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl;
      g.fillRect(0, 0, W * 0.3, H * 0.3);
      g.restore();
    }
    function q(v, s) { return Math.round(v * s); }
    function refresh() {
      var k = st.mode + q(st.open, 14) + ',' + q(st.lookX, 20) + ',' + q(st.lookY, 20) + ',' + q(st.blush, 10) + st.mouth + q(st.size, 30) +
        (st.mode === 'dizzy' ? q(st.spin, 4) : '');
      if (k === key) return false;
      key = k;
      draw();
      return true;
    }
    return {
      tex: tex, glow: glowL.tex, canvas: canvas, st: st, refresh: refresh,
      set: function(mode, o) {
        st.mode = mode || 'ring';
        o = o || {};
        st.mouth = o.mouth || '';
        st.blush = o.blush == null ? 1 : o.blush;
        st.size = o.size || 1;
      },
      draws: function() { return draws; }
    };
  }

  // ---------- materials ----------
  function rimify(mat, strength, colorHex) {
    // A soft warm rim on the silhouette (fresnel), like a back light.
    mat.onBeforeCompile = function(shader) {
      shader.uniforms.rimColor = {value: new mat.color.constructor(colorHex)};
      shader.uniforms.rimStrength = {value: strength};
      shader.fragmentShader = 'uniform vec3 rimColor;\nuniform float rimStrength;\n' + shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n' +
          '  float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\n' +
          '  totalEmissiveRadiance += rimColor * rimStrength * pow(rimF, 2.6) * smoothstep(-0.2, 0.6, normal.y + 0.35);\n');
    };
    mat.customProgramCacheKey = function() { return 'thinkaRim'; };
    return mat;
  }

  // ---------- build ----------
  /** Pose channels: all zero / one at rest. */
  function restPose() {
    return {
      lift: 0, squash: 1, flat: 0, lean: 0, roll: 0, twist: 0, crouch: 0,
      legL: {x: 0, z: 0, lift: 0}, legR: {x: 0, z: 0, lift: 0},
      armL: {x: 0, z: 0, y: 0}, armR: {x: 0, z: 0, y: 0},
      head: {x: 0, y: 0, z: 0}, antenna: 0,
      look: {x: 0, y: 0}
    };
  }

  function build(THREE, opts) {
    opts = opts || {};
    var MODEL = opts.model || root.Maze3DBotModel;
    if (!MODEL || !MODEL.parts) throw new Error('Thinka Bot model (maze3d/bot-model.js) is missing');
    var t0 = (root.performance && performance.now) ? performance.now() : Date.now();
    var R = MODEL.rig, HIP_Y = R.hipY, NECK_Y = R.neckY, HEAD_H = R.headH, LEG_X = R.legX, ARM_OUT = R.armOut;
    var tris = 0;
    var envMap = opts.envMap || null;
    function vinyl(hex, rough, coat, name) {
      var m = rimify(new THREE.MeshPhysicalMaterial({color: hex, roughness: rough, metalness: 0, clearcoat: coat, clearcoatRoughness: 0.4,
        envMap: envMap, envMapIntensity: 0.6, vertexColors: true}), 0.4, 0xFFF3DD);
      m.name = name;
      return m;
    }
    var mats = {
      cream: vinyl(COL.cream, 0.52, 0.35, 'thinka-cream'),
      coral: vinyl(COL.coral, 0.5, 0.3, 'thinka-coral')
    };
    var geos = {};
    function geo(name, mirror) {
      var key = name + (mirror ? 'R' : '');
      if (!geos[key]) geos[key] = partGeometry(THREE, MODEL.parts[name], mirror);
      return geos[key];
    }
    function mesh(g, mat, name) {
      var m = new THREE.Mesh(g, mat);
      m.name = name;
      tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      return m;
    }

    var rootG = new THREE.Group();
    rootG.name = 'ThinkaBot';
    var body = new THREE.Group();          // squash and stretch pivot (the feet)
    rootG.add(body);

    // Legs (pivot at the hips).
    var legs = [-1, 1].map(function(side) {
      var pivot = new THREE.Group();
      pivot.position.set(side * LEG_X, HIP_Y, 0);
      pivot.add(mesh(geo('leg', side > 0), mats.coral, side < 0 ? 'legL' : 'legR'));
      body.add(pivot);
      return pivot;
    });

    // Torso (pivot at the hips: it leans and rolls).
    var torsoG = new THREE.Group();
    torsoG.position.y = HIP_Y;
    body.add(torsoG);
    var torso = mesh(geo('torso'), mats.coral, 'torso');
    torso.position.y = -HIP_Y;
    torsoG.add(torso);

    // Arms (pivot at the shoulders), hanging a little away from the body.
    var arms = [-1, 1].map(function(side) {
      var S = R.shoulder;
      var pivot = new THREE.Group();
      pivot.position.set(side * Math.abs(S[0]), S[1] - HIP_Y, S[2]);
      var inner = new THREE.Group();       // the rest angle, so pose channels start at 0
      inner.rotation.z = side * ARM_OUT;
      inner.add(mesh(geo('arm', side > 0), mats.coral, side < 0 ? 'armL' : 'armR'));
      pivot.add(inner);
      torsoG.add(pivot);
      return pivot;
    });

    // Neck (lags a little behind hops) and head.
    var neck = new THREE.Group();
    neck.position.y = NECK_Y - HIP_Y;
    torsoG.add(neck);
    var head = new THREE.Group();          // pivot at the bottom of the head
    neck.add(head);
    var headC = new THREE.Group();          // head centre
    headC.position.y = HEAD_H;
    head.add(headC);
    headC.add(mesh(geo('head'), mats.cream, 'head'));
    var ears = [-1, 1].map(function(side) {
      var e = mesh(geo('ear', side > 0), mats.coral, side < 0 ? 'earL' : 'earR');
      headC.add(e);
      return e;
    });
    var screenMat = new THREE.MeshPhysicalMaterial({color: 0x1C1C1C, emissive: 0xFFFFFF, emissiveIntensity: 1.0,
      roughness: 0.1, metalness: 0, specularIntensity: 0.2, clearcoat: 0.55, clearcoatRoughness: 0.04,
      envMap: opts.glassEnv || envMap, envMapIntensity: opts.glassEnv ? 1.2 : 0.15});
    screenMat.name = 'thinka-screen';
    var face = null;
    if (root.document && !opts.noFace) {
      face = makeFace(THREE);
      screenMat.map = face.tex;
      screenMat.emissiveMap = face.glow;
      face.refresh();
    } else {
      screenMat.color.setHex(0x151C30);
      screenMat.emissive.setHex(0x000000);
    }
    var screen = mesh(geo('screen'), screenMat, 'screen');
    headC.add(screen);
    var vent = new THREE.Group();
    vent.position.set(0, R.vent[0], R.vent[1]);
    vent.add(mesh(geo('vent'), mats.coral, 'vent'));
    headC.add(vent);
    var antenna = new THREE.Group();        // pivot on the top of the head
    antenna.position.y = R.antenna;
    antenna.add(mesh(geo('antenna'), mats.coral, 'antenna'));
    headC.add(antenna);

    var t1 = (root.performance && performance.now) ? performance.now() : Date.now();
    var p = restPose();
    var spring = {ant: 0, antV: 0, antZ: 0, antZV: 0, neck: 0, lastY: null, lastX: null, lastZ: null, vx: 0, vz: 0};
    var face0 = {blinkAt: 1.6, blinkT: -1, glanceAt: 2.5, glanceT: -1, glanceX: 0, glanceY: 0, waveAt: 7, waveT: -1, hopAt: 4, hopT: -1};
    var faceOverride = null;   // set by a clip each frame

    function rest() {
      p = restPose();
      rig.p = p;
      faceOverride = null;
    }

    function apply() {
      // Squash and stretch keep the volume: y grows, x and z shrink.
      var sy = p.squash, sxz = 1 / Math.sqrt(Math.max(0.3, sy));
      body.scale.set(sxz * (1 + p.flat * 0.6), sy, sxz * (1 - p.flat));
      body.position.y = p.lift;
      body.rotation.set(0, p.twist, 0);
      torsoG.rotation.set(p.lean, 0, p.roll);
      torsoG.position.y = HIP_Y - p.crouch * px(14);
      legs[0].rotation.set(p.legL.x, 0, p.legL.z);
      legs[1].rotation.set(p.legR.x, 0, p.legR.z);
      legs[0].position.y = HIP_Y + p.legL.lift;
      legs[1].position.y = HIP_Y + p.legR.lift;
      arms[0].rotation.set(p.armL.x, p.armL.y, -p.armL.z);
      arms[1].rotation.set(p.armR.x, p.armR.y, p.armR.z);
      head.rotation.set(p.head.x, p.head.y, p.head.z);
    }

    function update(dt, t) {
      if (dt > 0) {
        // Secondary motion from how the whole bot moves (world space).
        rootG.updateMatrixWorld();
        var wp = new THREE.Vector3().setFromMatrixPosition(body.matrixWorld);
        var vy = spring.lastY == null ? 0 : (wp.y - spring.lastY) / dt;
        var vx = spring.lastX == null ? 0 : (wp.x - spring.lastX) / dt;
        var vz = spring.lastZ == null ? 0 : (wp.z - spring.lastZ) / dt;
        spring.lastY = wp.y; spring.lastX = wp.x; spring.lastZ = wp.z;
        var ax = (vx - spring.vx) / dt, az = (vz - spring.vz) / dt;
        spring.vx = vx; spring.vz = vz;
        // Head lag: dips a touch going up, lifts coming down.
        var target = -Math.max(-px(22), Math.min(px(22), vy * px(9)));
        spring.neck += (target - spring.neck) * Math.min(1, dt * 14);
        neck.position.y = NECK_Y - HIP_Y + spring.neck;
        // Antenna: a damped spring pushed by acceleration (in the bot's own frame).
        var yaw = rootG.rotation.y, fwdA = ax * Math.sin(yaw) + az * Math.cos(yaw), sideA = ax * Math.cos(yaw) - az * Math.sin(yaw);
        var kS = 160, damp = 9;
        spring.antV += (-kS * spring.ant - damp * spring.antV - fwdA * 0.05 + vy * 0.0) * dt;
        spring.ant += spring.antV * dt;
        spring.antZV += (-kS * spring.antZ - damp * spring.antZV + sideA * 0.05) * dt;
        spring.antZ += spring.antZV * dt;
        spring.ant = Math.max(-0.7, Math.min(0.7, spring.ant));
        spring.antZ = Math.max(-0.7, Math.min(0.7, spring.antZ));
        antenna.rotation.set(spring.ant + p.antenna + Math.sin(t * 2.7) * 0.05, 0, spring.antZ + Math.cos(t * 2.1) * 0.05);
      }
      apply();
      if (face) {
        var st = face.st;
        if (faceOverride) {
          face.set(faceOverride.mode, faceOverride);
          st.open = faceOverride.open == null ? 1 : faceOverride.open;
          st.lookX = p.look.x; st.lookY = p.look.y;
          st.spin = (st.spin || 0) + dt * 9;
        } else {
          face.set('ring');
          st.lookX = p.look.x + face0.glanceX; st.lookY = p.look.y + face0.glanceY;
          st.open = blinkOpen();
        }
        face.refresh();
      }
    }

    function blinkOpen() {
      if (face0.blinkT < 0) return 1;
      var b = face0.blinkT / 0.16;
      return b < 0.5 ? 1 - b * 2 : (b - 0.5) * 2;
    }
    function tickBlink(dt) {
      face0.blinkAt -= dt;
      if (face0.blinkAt <= 0 && face0.blinkT < 0) face0.blinkT = 0;
      if (face0.blinkT >= 0) {
        face0.blinkT += dt;
        if (face0.blinkT >= 0.16) {
          face0.blinkT = -1;
          // Now and then a quick double blink.
          face0.blinkAt = Math.random() < 0.2 ? 0.18 : 2 + Math.random() * 2.6;
        }
      }
    }

    /** Standing still: breathing, blinks, glances, a little bounce, a wave now and then. */
    function idle(dt, t) {
      tickBlink(dt);
      var br = Math.sin(t * 2.2);
      p.squash = 1 + br * 0.018;
      p.head.x = -br * 0.02;
      p.armL.z = 0.04 + br * 0.04;
      p.armR.z = 0.04 + br * 0.04;
      p.armL.x = Math.sin(t * 1.1) * 0.05;
      p.armR.x = -Math.sin(t * 1.1) * 0.05;
      // Glance: eyes first, then the head follows a little.
      face0.glanceAt -= dt;
      if (face0.glanceAt <= 0 && face0.glanceT < 0) {
        face0.glanceT = 0;
        face0.gx = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.4);
        face0.gy = (Math.random() - 0.3) * 0.5;
      }
      if (face0.glanceT >= 0) {
        face0.glanceT += dt;
        var gk = face0.glanceT / 1.8, env = gk < 0.15 ? gk / 0.15 : (gk > 0.8 ? Math.max(0, (1 - gk) / 0.2) : 1);
        face0.glanceX = face0.gx * env;
        face0.glanceY = face0.gy * env;
        var he = Math.sin(Math.min(1, Math.max(0, (gk - 0.08) / 0.84)) * Math.PI);
        p.head.y = face0.gx * 0.16 * he;
        p.head.z = -face0.gx * 0.05 * he;
        if (gk >= 1) { face0.glanceT = -1; face0.glanceAt = 2.5 + Math.random() * 3; face0.glanceX = face0.glanceY = 0; }
      }
      // A happy little bounce.
      face0.hopAt -= dt;
      if (face0.hopAt <= 0 && face0.hopT < 0) face0.hopT = 0;
      if (face0.hopT >= 0) {
        face0.hopT += dt;
        var hk = face0.hopT / 0.55;
        hopPose(hk);
        if (hk >= 1) { face0.hopT = -1; face0.hopAt = 3.5 + Math.random() * 3; }
      }
      // Say hello with one arm every so often.
      face0.waveAt -= dt;
      if (face0.waveAt <= 0 && face0.waveT < 0) face0.waveT = 0;
      if (face0.waveT >= 0) {
        face0.waveT += dt;
        var wk = face0.waveT / 1.5, up = Math.sin(Math.min(1, wk) * Math.PI);
        up = Math.min(1, up * 1.6);
        p.armR.z = 0.04 + 2.3 * up;
        p.armR.x = -0.25 * up;
        p.armR.y = Math.sin(wk * Math.PI * 6) * 0.35 * up;
        p.head.z += 0.08 * up;
        faceOverride = up > 0.3 ? {mode: 'happy', blush: 1.3} : null;
        if (wk >= 1) { face0.waveT = -1; face0.waveAt = 9 + Math.random() * 6; faceOverride = null; }
      } else faceOverride = null;
    }
    function hopPose(hk) {
      // Crouch, pop up, land soft.
      if (hk < 0.22) { var c = Math.sin(hk / 0.22 * Math.PI / 2); p.squash = 1 - 0.1 * c; p.crouch = c * 0.5; }
      else if (hk < 0.78) { var a = (hk - 0.22) / 0.56; p.lift = Math.sin(a * Math.PI) * px(36); p.squash = 1 + 0.07 * Math.max(0, 1 - a * 2); p.legL.x = p.legR.x = -0.2 * Math.sin(a * Math.PI); }
      else { var l = (hk - 0.78) / 0.22; p.squash = 1 - 0.09 * Math.sin(l * Math.PI); }
    }


    function c01(k) { return k < 0 ? 0 : (k > 1 ? 1 : k); }
    function ez(k) { k = c01(k); return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
    function bell(k) { return Math.sin(c01(k) * Math.PI); }
    /**
     * Body animation for one clip at progress k (0..1). world.js moves the
     * whole bot (where it stands, which way it faces); this poses the body,
     * limbs and face. o: {dir: ±1 for turns, hop: 0..1 for celebrate}.
     */
    function clip(name, k, o) {
      o = o || {};
      var b, s, w;
      if (name === 'walk') {
        // Two bouncy steps per square, arms swinging against the legs.
        var ph = k * Math.PI * 2, sw = Math.sin(ph), up = Math.abs(sw);
        p.legL.x = sw * 0.6; p.legR.x = -sw * 0.6;
        p.legL.lift = Math.max(0, -sw) * px(9); p.legR.lift = Math.max(0, sw) * px(9);
        p.armL.x = -sw * 0.65; p.armR.x = sw * 0.65;
        p.armL.z = p.armR.z = 0.06;
        p.lean = 0.12;
        p.roll = sw * 0.06;
        p.twist = sw * 0.08;
        p.squash = 1 - 0.07 * (1 - up) + 0.035 * up;
        p.lift = up * px(20);
        p.head.x = -0.04; p.head.z = -sw * 0.05;
        p.antenna = 0.15;
      } else if (name === 'turn') {
        // Eyes and head lead, the body follows with a little hop.
        var lead = Math.sin(c01(k / 0.3) * Math.PI / 2) * (1 - ez((k - 0.3) / 0.7));
        p.head.y = o.dir * 0.42 * lead;
        p.look.x = o.dir * 0.9 * lead;
        var hop = bell((k - 0.18) / 0.64);
        p.lift = hop * px(26);
        p.squash = k < 0.18 ? 1 - 0.1 * bell(k / 0.18) : (k > 0.82 ? 1 - 0.08 * bell((k - 0.82) / 0.18) : 1 + 0.05 * hop);
        p.legL.x = p.legR.x = -0.2 * hop;
        p.armL.z = p.armR.z = 0.35 * hop;
        p.twist = -o.dir * 0.22 * hop;
      } else if (name === 'jump') {
        if (k < 0.25) {
          // Wind up: a deep crouch, arms back, eyes set.
          var c = Math.sin(c01(k / 0.25) * Math.PI / 2);
          p.squash = 1 - 0.26 * c; p.crouch = c; p.lean = 0.22 * c;
          p.armL.x = p.armR.x = 0.9 * c; p.armL.z = p.armR.z = 0.2 * c;
          p.legL.x = p.legR.x = -0.15 * c;
          p.head.x = 0.1 * c;
          faceOverride = {mode: 'focus'};
        } else {
          // Up and over: a stretch, arms up, legs tucked, eyes wide.
          var u = (k - 0.25) / 0.75;
          p.squash = 1 + 0.24 * Math.max(0, 1 - u * 1.6) - 0.04 * bell((u - 0.62) / 0.38);
          p.armL.x = p.armR.x = -2.5 * Math.pow(bell(u * 0.9), 0.6);
          p.armL.z = p.armR.z = 0.55 * bell(u);
          p.legL.x = p.legR.x = -0.5 * bell(u);
          p.legL.lift = p.legR.lift = px(16) * bell(u);
          p.lean = -0.2 + 0.4 * u;
          p.head.x = -0.15 * bell(u);
          p.antenna = -0.35 * bell(u);
          faceOverride = {mode: 'wide', mouth: 'o'};
        }
      } else if (name === 'land') {
        // Squash on touch-down, a small bounce back, a happy blink.
        var hit = bell(c01(k / 0.55)), over = bell((k - 0.5) / 0.5);
        p.squash = 1 - 0.3 * hit + 0.06 * over;
        p.crouch = hit * 0.8;
        p.armL.z = p.armR.z = 0.7 * hit;
        p.armL.x = p.armR.x = -0.5 * hit;
        p.lean = 0.12 * hit;
        p.head.x = 0.12 * hit;
        p.antenna = 0.5 * hit;
        faceOverride = {mode: k < 0.25 ? 'squint' : 'happy'};
      } else if (name === 'celebrate') {
        // Arms up, a wave of both hands, happy eyes and a smile.
        w = Math.min(1, k * 4);
        p.armL.z = p.armR.z = 2.3 * w + Math.sin(k * Math.PI * 9) * 0.25 * w;
        p.armL.x = p.armR.x = -0.35 * w;
        p.armL.y = Math.sin(k * Math.PI * 9) * 0.4 * w; p.armR.y = -p.armL.y;
        var hp = o.hop || 0;
        p.squash = 1 + 0.12 * hp - 0.16 * (o.land || 0);
        p.legL.x = p.legR.x = -0.3 * hp;
        p.head.z = Math.sin(k * Math.PI * 4) * 0.1;
        faceOverride = {mode: 'happy', mouth: 'smile', blush: 1.6};
      } else if (name === 'oops') {
        // Walks into something: boop, squish, a dizzy wobble.
        if (k < 0.3) {
          p.lean = 0.2 * ez(k / 0.3); p.armL.x = p.armR.x = -0.4 * ez(k / 0.3);
          faceOverride = {mode: 'wide'};
        } else {
          var q = (k - 0.3) / 0.7, sq = Math.max(0, 1 - q / 0.3);
          p.flat = 0.22 * sq;
          p.squash = 1 + 0.05 * sq;
          p.lean = -0.18 * sq;
          p.roll = Math.sin(q * 26) * 0.12 * (1 - q);
          p.head.z = Math.sin(q * 20 + 1) * 0.16 * (1 - q);
          p.armL.z = p.armR.z = 0.6 * (1 - q) + Math.sin(q * 30) * 0.2 * (1 - q);
          faceOverride = q < 0.25 ? {mode: 'squint'} : {mode: 'dizzy', mouth: 'wobble'};
        }
      } else if (name === 'teeter') {
        // On the edge: leaning over, arms whirling, a worried face.
        var lean = k < 0.25 ? ez(k / 0.25) : (k < 0.75 ? 1 : 1 - ez((k - 0.75) / 0.25));
        p.lean = 0.38 * lean + Math.sin(k * 30) * 0.05 * lean;
        p.armL.x = -1.5 * lean - Math.sin(k * 26) * 0.9 * lean;
        p.armR.x = -1.5 * lean + Math.sin(k * 26) * 0.9 * lean;
        p.armL.z = p.armR.z = 0.6 * lean;
        p.legL.x = 0.35 * lean;   // one foot up behind
        p.head.x = 0.2 * lean;
        faceOverride = {mode: 'worry', mouth: 'wobble'};
      } else if (name === 'splash') {
        // In the water: arms up, a splutter, then back to the start square.
        b = bell(k);
        p.armL.z = p.armR.z = 1.8 * b + Math.sin(k * 30) * 0.3 * b;
        p.armL.x = p.armR.x = -0.6 * b;
        p.legL.x = Math.sin(k * 24) * 0.4 * b; p.legR.x = -p.legL.x;
        faceOverride = k < 0.5 ? {mode: 'squint', mouth: 'o'} : {mode: 'dizzy', mouth: 'wobble'};
      } else if (name === 'shrug') {
        // Nothing to do here: arms out, head on one side.
        s = bell(k);
        p.armL.z = p.armR.z = 1.15 * s;
        p.armL.x = p.armR.x = -0.35 * s;
        p.armL.y = 0.5 * s; p.armR.y = -0.5 * s;
        p.head.z = 0.2 * s;
        p.squash = 1 - 0.04 * s;
        faceOverride = {mode: 'unsure'};
      } else if (name === 'pickup') {
        // Bend, scoop the star, hold it up.
        var dip = bell(k / 0.45), lift = ez((k - 0.35) / 0.4);
        p.squash = 1 - 0.14 * dip; p.crouch = dip; p.lean = 0.3 * dip;
        p.armL.x = p.armR.x = -1.0 * dip * (1 - lift) - 2.6 * lift * (1 - ez((k - 0.85) / 0.15));
        p.armL.z = p.armR.z = 0.15 + 0.3 * lift;
        p.head.x = 0.25 * dip - 0.2 * lift;
        faceOverride = k < 0.4 ? {mode: 'wide'} : {mode: 'happy', blush: 1.4};
      } else if (name === 'press') {
        // A hop and a stomp on the button.
        var crouch = bell(k / 0.3) * (k < 0.15 ? 1 : 0.6), stomp = k > 0.3 && k < 0.55 ? bell((k - 0.3) / 0.25) : 0;
        p.squash = 1 - 0.12 * crouch - 0.22 * stomp + 0.1 * bell((k - 0.12) / 0.2);
        p.crouch = crouch + stomp * 0.8;
        p.armL.z = p.armR.z = 0.9 * bell((k - 0.1) / 0.5);
        p.legR.x = -0.6 * bell((k - 0.1) / 0.25);
        faceOverride = k < 0.4 ? {mode: 'focus'} : {mode: 'happy'};
      } else if (name === 'wave') {
        w = Math.min(1, bell(k) * 1.6);
        p.armR.z = 0.04 + 2.3 * w; p.armR.x = -0.25 * w; p.armR.y = Math.sin(k * Math.PI * 6) * 0.35 * w;
        p.head.z = 0.08 * w;
        faceOverride = {mode: 'happy', blush: 1.3};
      } else if (name === 'idle') {
        idle(o.dt || 0, o.t || 0);
      }
    }

    var rig = {
      root: rootG, body: body, torso: torsoG, legs: legs, arms: arms, neck: neck, head: head, headCentre: headC,
      antenna: antenna, ears: ears, vent: vent, screen: screen, face: face, p: p, mats: mats,
      height: R.height, headWidth: 2 * R.headW,
      rest: rest, update: update, idle: idle, hopPose: hopPose, clip: clip, clips: CLIPS,
      /** A clip sets a face for this frame (mode: happy, wide, focus, worry, dizzy, squint, unsure). */
      faceFor: function(mode, o) { faceOverride = Object.assign({mode: mode}, o || {}); },
      blink: function() { face0.blinkT = 0; },
      /** The face a clip or idle chose this frame ('ring' when none). */
      faceNow: function() { return faceOverride ? faceOverride.mode : 'ring'; },
      stats: {tris: Math.round(tris), buildMs: Math.round(t1 - t0), parts: 0}
    };
    rig.stats.parts = 0;
    rootG.traverse(function(o) { if (o.isMesh) rig.stats.parts++; });
    rest();
    apply();
    return rig;
  }

  /**
   * A soft studio light for the glossy toy look (reflections and gentle
   * shading): a warm sky, a peach horizon, a key softbox above left and a
   * warm rim softbox behind right, pre-filtered once with PMREMGenerator.
   */
  function makeEnv(THREE, renderer, studio) {
    try {
      var scene = new THREE.Scene();
      var sky = new THREE.SphereGeometry(10, 24, 12);
      var cols = [], pos = sky.attributes.position, c = new THREE.Color();
      var top = new THREE.Color(0xFFF7EA), mid = new THREE.Color(0xFFD9AE), low = new THREE.Color(0xB98A5E);
      // The glass sees a darker room, so only the soft boxes reflect in it.
      if (studio) { top.setHex(0x3A4C86).multiplyScalar(0.22); mid.setHex(0x26305A).multiplyScalar(0.12); low.setHex(0x14101C).multiplyScalar(0.1); }
      for (var i = 0; i < pos.count; i++) {
        var y = pos.getY(i) / 10;
        if (y > 0) c.copy(mid).lerp(top, Math.pow(y, 0.6)); else c.copy(mid).lerp(low, Math.pow(-y, 0.5));
        cols.push(c.r, c.g, c.b);
      }
      sky.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide})));
      function box(w, h, x, y, z, r, g, b) {
        var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({side: THREE.DoubleSide}));
        m.material.color.setRGB(r, g, b);
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        scene.add(m);
      }
      box(7, 5, -5, 7, 5, 3.2, 3.1, 2.9);     // key, above left in front
      box(5, 6, 7, 3, -6, 2.2, 1.9, 1.6);     // warm rim, behind right
      box(6, 3, 6, 2, 6, 1.1, 1.1, 1.1);      // a small fill, front right
      var pm = new THREE.PMREMGenerator(renderer);
      var rt = pm.fromScene(scene, 0.035);
      pm.dispose();
      return rt.texture;
    } catch (e) {
      return null;
    }
  }

  /** The animation clips Thinka Bot knows (world.js plays them from simulate() events). */
  var CLIPS = ['idle', 'walk', 'turn', 'jump', 'land', 'celebrate', 'oops', 'pickup', 'press', 'teeter', 'splash', 'shrug', 'wave'];

  root.Maze3DBot = {build: build, makeEnv: makeEnv, CLIPS: CLIPS, K: K};
})(typeof window !== 'undefined' ? window : this);
