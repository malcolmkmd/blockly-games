/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Art Bot Studio — Phaser 3 Canvas 2D overhaul of Turtle (appengine/turtle.html).
 *
 * - Upgrades Turtle into a glowing Phaser 3 Art Bot Studio alongside the live
 *   Blockly Turtle workspace (with ?phaser=0 Classic Turtle fallback).
 * - Switchable Brush Styles: Neon Glow, Chalk, Rainbow Spark.
 * - Mirror / Symmetry Mode: 1x (Off), 2x (Mirror), 4x (Radial).
 * - Quick-start Art Missions: Ndebele Geometric Pattern, Soccer Jersey Crest,
 *   Spiral Galaxy, Spirograph Stamp — alongside all 10 Turtle levels.
 * - One-click "Save to Showcase" saves a thumbnail + program to local showcase
 *   storage (thinkaShowcase_artbot + thinkaShowcase_t1) for the Parent Report.
 * - 100% offline, Canvas 2D, Signal & Paper palette, 1366x768 zero scroll.
 */
(function(root) {
  'use strict';

  var BRUSHES = [
    {id: 'neon', label: '✨ Neon', bg: 0x1B1530, bgCss: '#1B1530', defaultColor: '#14B8A6'},
    {id: 'chalk', label: '🖍 Chalk', bg: 0x2A2147, bgCss: '#2A2147', defaultColor: '#FFC233'},
    {id: 'rainbow', label: '🌈 Rainbow', bg: 0x1B1530, bgCss: '#1B1530', defaultColor: '#FF5A1F'}
  ];

  var SYMMETRIES = [
    {id: 1, label: 'Plain', title: 'Draw just one copy.'},
    {id: 2, label: '🦋 Mirror', title: 'Mirror your drawing left and right, like butterfly wings.'},
    {id: 4, label: '❄️ 4-Way', title: 'Mirror your drawing four ways, like a snowflake.'}
  ];

  // Level missions for the Turtle levels (same goals as Classic Turtle).
  var MISSIONS = {
    1: 'Draw a square: 4 equal sides, with a 90° turn at each corner.',
    2: 'Draw a pentagon: 5 equal sides. Each turn is 72°.',
    3: 'Draw a yellow star. Use the colour block to pick yellow first.',
    4: 'Draw a small yellow star. Lift the pen, then draw a line above it.',
    5: 'Draw four stars in a square shape. Lift the pen between stars.',
    6: 'Draw three yellow stars and one white line.',
    7: 'Draw the stars, then draw four white lines.',
    8: 'Draw 360 white lines close together. It looks like a full moon!',
    9: 'Add a black circle so the full moon becomes a crescent moon.',
    10: 'Free draw! Make anything you like with all the blocks.'
  };

  // One-line missions (Cycle 6, ThinkaTutorial.missionLine): verb first, the
  // goal at a glance. The longer MISSIONS line stays below it, smaller.
  var ART_MISSIONS = {
    1: ['📐', 'Draw a square with 4 equal sides'],
    2: ['📐', 'Draw a pentagon with 5 equal sides'],
    3: ['⭐', 'Draw a yellow star'],
    4: ['⭐', 'Draw a small star and a line above'],
    5: ['⭐', 'Draw four stars in a square'],
    6: ['⭐', 'Draw three stars and a white line'],
    7: ['✨', 'Draw the stars and four white lines'],
    8: ['🌕', 'Draw 360 lines to make a full moon'],
    9: ['🌙', 'Turn the full moon into a crescent'],
    10: ['🎨', 'Draw anything you like']
  };

  // Three-step hints (Cycle 5, ThinkaTutorial.hintButton): a question, the idea, then a small nudge. Never the whole answer.
  var ART_HINTS = {
    1: [
      'How many sides does a square have?',
      'A repeat block can draw one side and turn, again and again.',
      {say: 'Each corner of a square turns 90°.', glow: 'Loops'}
    ],
    2: [
      'How many sides does a pentagon have?',
      'Change your square: more sides, and a smaller turn.',
      {say: 'Repeat once for each side. How many sides?', glow: 'Loops'}
    ],
    3: [
      'What colour is the star? How many points does it have?',
      'The “set colour” block picks the pen colour. Put it first.',
      {say: 'A star has 5 points. Each turn is 144°.', glow: 'Colour'}
    ],
    4: [
      'How can Art Bot move without drawing a line?',
      'Pen up lifts the pen. Pen down starts drawing again.',
      {say: 'Draw the small star first. Then lift the pen.', glow: 'Turtle'}
    ],
    5: [
      'How many stars? Where does each one go?',
      'Put your star inside another repeat, with a jump between stars.',
      {say: 'Lift the pen before each jump to the next star.', glow: 'Loops'}
    ],
    6: [
      'How many stars, and what colour is the line?',
      'Change the colour before you draw the line.',
      {say: 'Turn 120° after each star to space them out.', glow: 'Colour'}
    ],
    7: [
      'Where do the four white lines start?',
      'Forward, then back the same amount, makes one ray.',
      {say: 'Turn a little after each ray, then draw the next one.', glow: 'Turtle'}
    ],
    8: [
      'How many lines make a full moon?',
      'A ray is forward and back. Do it many times.',
      {say: 'Turn 1° after each ray. A repeat can count to 360.', glow: 'Loops'}
    ],
    9: [
      'How can one moon cover part of another?',
      'Black drawn on top hides what is under it.',
      {say: 'Draw the white moon first. Then move a little and draw black.', glow: 'Colour'}
    ],
    10: [
      'What would you like to draw today?',
      'Try a repeat with a turn. Small changes make new shapes.',
      {say: 'Try a repeat of 36: move forward, then turn 10°.', glow: 'Loops'}
    ]
  };

  var RAINBOW = ['#FF5A1F', '#FFC233', '#1FA463', '#14B8A6', '#3FA9F5', '#8B6CF6', '#FF6FA3'];

  var TEMPLATES = [
    {
      id: 'ndebele',
      name: 'Ndebele Pattern',
      badge: '◆ Ndebele',
      prompt: 'Ndebele pattern: bold step-shaped diamonds in bright South African colours!',
      buildOps: function() {
        var ops = [];
        var cols = ['#FF5A1F', '#FFC233', '#14B8A6', '#3FA9F5', '#FFFFFF'];
        // Central stepped diamond motif + outer geometric border
        for (var ring = 0; ring < 3; ring++) {
          var sz = 36 + ring * 28;
          ops.push({t: 'color', c: cols[ring % cols.length]});
          ops.push({t: 'jump', x: 0, y: -sz});
          ops.push({t: 'line', x: sz, y: 0});
          ops.push({t: 'line', x: 0, y: sz});
          ops.push({t: 'line', x: -sz, y: 0});
          ops.push({t: 'line', x: 0, y: -sz});
        }
        // Stepped Ndebele corner chevrons
        ops.push({t: 'color', c: '#FFC233'});
        for (var q = 0; q < 4; q++) {
          var a = q * Math.PI / 2;
          var cos = Math.cos(a), sin = Math.sin(a);
          var pts = [
            [70, -70], [115, -70], [115, -115], [70, -115], [70, -70],
            [85, -85], [100, -85], [100, -100], [85, -100], [85, -85]
          ];
          for (var p = 0; p < pts.length; p++) {
            var rx = pts[p][0] * cos - pts[p][1] * sin;
            var ry = pts[p][0] * sin + pts[p][1] * cos;
            ops.push({t: p === 0 || p === 5 ? 'jump' : 'line', x: rx, y: ry});
          }
        }
        // Accent rays
        ops.push({t: 'color', c: '#1FA463'});
        for (var r = 0; r < 8; r++) {
          var ra = r * Math.PI / 4;
          ops.push({t: 'jump', x: Math.cos(ra) * 38, y: Math.sin(ra) * 38});
          ops.push({t: 'line', x: Math.cos(ra) * 126, y: Math.sin(ra) * 126});
        }
        return ops;
      }
    },
    {
      id: 'crest',
      name: 'Soccer Crest',
      badge: '⚽ Soccer Crest',
      prompt: 'Soccer crest: a shield, a winner’s star, and slanted stripes!',
      buildOps: function() {
        var ops = [];
        // Shield outer frame
        ops.push({t: 'color', c: '#FFC233'});
        var shield = [
          [-85, -110], [85, -110], [95, 10], [0, 120], [-95, 10], [-85, -110]
        ];
        ops.push({t: 'jump', x: shield[0][0], y: shield[0][1]});
        for (var i = 1; i < shield.length; i++) {
          ops.push({t: 'line', x: shield[i][0], y: shield[i][1]});
        }
        // Inner stripes
        ops.push({t: 'color', c: '#1FA463'});
        for (var s = -50; s <= 50; s += 25) {
          ops.push({t: 'jump', x: s, y: -95});
          ops.push({t: 'line', x: s, y: 55});
        }
        // 5-point star in centre
        ops.push({t: 'color', c: '#FF5A1F'});
        var starPts = [];
        for (var k = 0; k <= 5; k++) {
          var ang = -Math.PI / 2 + k * 4 * Math.PI / 5;
          starPts.push([Math.cos(ang) * 44, -10 + Math.sin(ang) * 44]);
        }
        ops.push({t: 'jump', x: starPts[0][0], y: starPts[0][1]});
        for (var j = 1; j < starPts.length; j++) {
          ops.push({t: 'line', x: starPts[j][0], y: starPts[j][1]});
        }
        return ops;
      }
    },
    {
      id: 'galaxy',
      name: 'Spiral Galaxy',
      badge: '🌌 Spiral Galaxy',
      prompt: 'Spiral galaxy: a loop inside a loop turns a bit each time and spins out star arms!',
      buildOps: function() {
        var ops = [];
        var x = 0, y = 0, heading = 0;
        ops.push({t: 'jump', x: 0, y: 0});
        for (var i = 1; i <= 54; i++) {
          ops.push({t: 'color', c: RAINBOW[i % RAINBOW.length]});
          var len = 4 + i * 2.3;
          var rad = (heading - 90) * Math.PI / 180;
          x += Math.cos(rad) * len;
          y += Math.sin(rad) * len;
          ops.push({t: 'line', x: x, y: y});
          heading += 62;
        }
        return ops;
      }
    },
    {
      id: 'spirograph',
      name: 'Spirograph Stamp',
      badge: '🌸 Spirograph',
      prompt: 'Spirograph: draw a shape, turn a little, repeat. A glowing flower appears!',
      buildOps: function() {
        var ops = [];
        var petals = 12;
        for (var p = 0; p < petals; p++) {
          ops.push({t: 'color', c: RAINBOW[p % RAINBOW.length]});
          var baseA = (p * 360 / petals) * Math.PI / 180;
          var cx = Math.cos(baseA) * 52;
          var cy = Math.sin(baseA) * 52;
          var sides = 6;
          for (var s = 0; s <= sides; s++) {
            var sa = baseA + (s * 2 * Math.PI / sides);
            var px = cx + Math.cos(sa) * 52;
            var py = cy + Math.sin(sa) * 52;
            ops.push({t: s === 0 ? 'jump' : 'line', x: px, y: py});
          }
        }
        return ops;
      }
    }
  ];

  function getQueryParam(name) {
    var m = String((root.location && root.location.search) || '').match(
      new RegExp('[?&]' + name + '=([^&]*)')
    );
    return m ? decodeURIComponent(m[1]) : '';
  }

  function currentLevelNum() {
    var q = Number(getQueryParam('level'));
    if (q >= 1 && q <= 10) return q;
    if (root.BlocklyGames && root.BlocklyGames.LEVEL) {
      var n = Number(root.BlocklyGames.LEVEL);
      if (n >= 1 && n <= 10) return n;
    }
    return 1;
  }

  function isLevelCompleted(n) {
    try {
      return !!root.localStorage.getItem('turtle' + n);
    } catch (e) { return false; }
  }

  function hexToInt(css) {
    if (!css || typeof css !== 'string') return 0x14B8A6;
    var clean = css.replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    return isNaN(n) ? 0x14B8A6 : n;
  }

  function stripId(id) {
    return id ? String(id).replace(/^block_id_/, '') : null;
  }

  /**
   * Execute Blockly Turtle JS code into a list of relative drawing operations
   * centred at (0, 0). Each op keeps the id of the block that made it
   * (live run highlight); 'turn' ops only light up their block.
   */
  function runBlocklyToOps(ws) {
    var ops = [];
    try {
      var code = root.ThinkaBlocklyJsIds ? root.ThinkaBlocklyJsIds() : (root.ThinkaBlocklyJs ? root.ThinkaBlocklyJs() : '');
      if (!code || !code.trim()) return ops;
      var x = 0, y = 0, heading = 0, penDown = true, color = '#14B8A6';
      var steps = 0;
      ops.push({t: 'color', c: color});
      ops.push({t: 'jump', x: 0, y: 0});

      function move(dist, id) {
        if (++steps > 3000) throw new Error('stop');
        var rad = (heading - 90) * Math.PI / 180;
        x += Math.cos(rad) * dist;
        y += Math.sin(rad) * dist;
        ops.push({t: penDown ? 'line' : 'jump', x: x, y: y, id: stripId(id)});
      }
      function turn(a, id) {
        if (++steps > 3000) throw new Error('stop');
        heading += a;
        ops.push({t: 'turn', a: a, id: stripId(id)});
      }
      function tagOnly(id) {
        var i = stripId(id);
        if (i) ops.push({t: 'mark', id: i});
      }

      var fn = new Function(
        'moveForward', 'moveBackward', 'turnRight', 'turnLeft',
        'penUp', 'penDown', 'penColour', 'hideTurtle', 'showTurtle',
        'print', 'font', 'penWidth',
        code
      );
      fn(
        function(d, id) { move(Number(d) || 0, id); },
        function(d, id) { move(-(Number(d) || 0), id); },
        function(a, id) { turn(Number(a) || 0, id); },
        function(a, id) { turn(-(Number(a) || 0), id); },
        function(id) { penDown = false; tagOnly(id); },
        function(id) { penDown = true; tagOnly(id); },
        function(c, id) { color = String(c || '#14B8A6'); ops.push({t: 'color', c: color, id: stripId(id)}); },
        function(id) { tagOnly(id); },
        function(id) { tagOnly(id); },
        function(t, id) { tagOnly(id); },
        function() {},
        function(w, id) { tagOnly(id); }
      );
    } catch (e) {}
    return ops;
  }

  /**
   * Did these drawing operations make a square? Four lines of the same
   * length, a right-angle turn at each corner, ending back at the start.
   */
  function isSquare(ops) {
    var pts = [{x: 0, y: 0}];
    var jumps = 0;
    (ops || []).forEach(function(op, i) {
      if (op.t === 'line') pts.push({x: op.x, y: op.y});
      else if (op.t === 'jump' && i > 1) jumps++;
    });
    if (jumps || pts.length !== 5) return false;
    var segs = [];
    for (var i = 1; i < pts.length; i++) {
      segs.push({x: pts[i].x - pts[i - 1].x, y: pts[i].y - pts[i - 1].y});
    }
    var len = Math.hypot(segs[0].x, segs[0].y);
    if (len < 10) return false;
    for (var k = 0; k < 4; k++) {
      var a = segs[k], b = segs[(k + 1) % 4];
      if (Math.abs(Math.hypot(a.x, a.y) - len) > 0.5) return false;
      if (Math.abs(a.x * b.x + a.y * b.y) > 0.5) return false;
    }
    return Math.hypot(pts[4].x, pts[4].y) < 0.5;
  }

  /**
   * The mission picture for each Turtle level, drawn the way Classic
   * Turtle's sample answers draw it (turtle/src/main.js answer()).
   */
  /**
   * Fewest-blocks target per level (one star rule, common/thinka-tutorial.js):
   * the block count of Classic Turtle's own answer for that picture, built
   * from this level's toolbox (answerOps below draws the same picture).
   * build/test_cycle4_stars.js paints each one. Level 10 is free drawing:
   * no target, so any picture earns 3 stars.
   */
  var ART_PAR = {1: 3, 2: 3, 3: 4, 4: 8, 5: 9, 6: 15, 7: 18, 8: 18, 9: 25};

  function parFor(n) {
    return ART_PAR[n] || null;
  }

  function blockCount() {
    var b = root.ThinkaBlocklyBridge;
    try { return b && b.blockCount ? b.blockCount() : 0; } catch (e) { return 0; }
  }

  function answerOps(level) {
    var ops = [{t: 'color', c: '#14B8A6'}, {t: 'jump', x: 0, y: 0}];
    var x = 0, y = 0, heading = 0, pen = true;
    function move(d) {
      var rad = (heading - 90) * Math.PI / 180;
      x += Math.cos(rad) * d;
      y += Math.sin(rad) * d;
      ops.push({t: pen ? 'line' : 'jump', x: x, y: y});
    }
    function turn(a) { heading += a; ops.push({t: 'turn', a: a}); }
    function colour(c) { ops.push({t: 'color', c: c}); }
    function star(len) { for (var i = 0; i < 5; i++) { move(len); turn(144); } }
    function threeStars() {
      colour('#ffff00');
      for (var i = 0; i < 3; i++) { star(50); pen = false; move(150); turn(120); pen = true; }
      pen = false; turn(-90); move(100); pen = true; colour('#ffffff');
    }
    function moon() { for (var i = 0; i < 360; i++) { move(50); move(-50); turn(1); } }
    var c, n;
    switch (level) {
      case 1: for (c = 0; c < 4; c++) { move(100); turn(90); } break;
      case 2: for (c = 0; c < 5; c++) { move(100); turn(72); } break;
      case 3: colour('#ffff00'); star(100); break;
      case 4: colour('#ffff00'); star(50); pen = false; move(150); pen = true; move(20); break;
      case 5:
        colour('#ffff00');
        for (c = 0; c < 4; c++) { star(50); pen = false; move(150); turn(90); pen = true; }
        break;
      case 6: threeStars(); move(50); break;
      case 7: threeStars(); for (n = 0; n < 4; n++) { move(50); move(-50); turn(45); } break;
      case 8: threeStars(); moon(); break;
      case 9: threeStars(); moon(); turn(120); move(20); colour('#000000'); moon(); break;
      default: return null;
    }
    return ops;
  }

  /** Colour family of a pen colour (yellow / white / black / other). */
  function colourClass(css) {
    var h = String(css || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    if (isNaN(r + g + b)) return 'other';
    if (r > 200 && g > 200 && b > 200) return 'white';
    if (r < 70 && g < 70 && b < 70) return 'black';
    if (r > 180 && g > 160 && b < 140) return 'yellow';
    return 'other';
  }

  /** Pen-down lines as a map of 6-unit cells -> colour family (last one wins). */
  function inkMap(ops, anyColour) {
    var map = {};
    var cx = 0, cy = 0, colour = 'other';
    (ops || []).forEach(function(op) {
      if (op.t === 'color') colour = anyColour ? 'any' : colourClass(op.c);
      else if (op.t === 'jump') { cx = op.x; cy = op.y; }
      else if (op.t === 'line') {
        var len = Math.hypot(op.x - cx, op.y - cy);
        var n = Math.max(1, Math.ceil(len / 2));
        for (var i = 0; i <= n; i++) {
          var px = cx + (op.x - cx) * i / n, py = cy + (op.y - cy) * i / n;
          map[Math.round(px / 6) + ',' + Math.round(py / 6)] = colour;
        }
        cx = op.x; cy = op.y;
      }
    });
    return map;
  }

  function near(map, key, colour) {
    var p = key.split(',');
    var kx = Number(p[0]), ky = Number(p[1]);
    for (var dx = -1; dx <= 1; dx++) {
      for (var dy = -1; dy <= 1; dy++) {
        var v = map[(kx + dx) + ',' + (ky + dy)];
        if (v !== undefined && (colour == null || v === colour)) return true;
      }
    }
    return false;
  }

  /**
   * Is the child's drawing the mission picture? Like Classic Turtle's pixel
   * check: almost every inked spot must match (same colour family from
   * Level 3 on), with almost nothing extra.
   */
  function checkArt(level, ops) {
    var lines = (ops || []).filter(function(op) { return op.t === 'line'; }).length;
    if (level >= 10) return {pass: lines > 0, lines: lines};
    var ans = answerOps(level);
    if (!ans) return {pass: false, lines: lines};
    var anyColour = level < 3;
    var A = inkMap(ans, anyColour), U = inkMap(ops, anyColour);
    var aKeys = Object.keys(A), uKeys = Object.keys(U);
    var missing = aKeys.filter(function(k) { return !near(U, k, A[k]); }).length;
    var extra = uKeys.filter(function(k) { return !near(A, k, null); }).length;
    var pass = lines > 0 && missing <= Math.max(2, aKeys.length * 0.04) && extra <= Math.max(2, uKeys.length * 0.04);
    return {pass: pass, lines: lines, missing: missing, extra: extra,
      answerLines: ans.filter(function(op) { return op.t === 'line'; }).length};
  }

  function mountArtBotStudio() {
    if (getQueryParam('phaser') === '0') return;
    if (!root.ThinkaPhaser) return;
    var blocklyDiv = document.getElementById('blockly');
    if (!blocklyDiv) return;

    var TP = root.ThinkaPhaser;
    var levelNum = currentLevelNum();
    var brushId = 'neon';
    var symmetry = 1;
    var activeTemplateId = 'ndebele';

    Array.prototype.forEach.call(document.body.children, function(el) {
      if (el.id !== 'artBotShell') el.style.display = 'none';
    });

    document.documentElement.style.cssText = 'height:100%;overflow:hidden;';
    document.body.style.cssText = 'margin:0;padding:0;height:100vh;overflow:hidden;background:#FBF6EC;color:#241C35;font-family:"Andika","Thinka Nunito","Segoe UI",system-ui,sans-serif;';

    // Level pills keep ?lang= so a translated session stays translated.
    function levelHref(n) {
      var m = /[?&]lang=([^&#]*)/.exec(location.search);
      return '?level=' + n + (m && m[1] ? '&lang=' + m[1] : '');
    }

    var levelPills = [];
    for (var lv = 1; lv <= 10; lv++) {
      var isCur = lv === levelNum;
      var done = isLevelCompleted(lv);
      var bg = isCur ? '#FF5A1F' : (done ? '#1FA463' : '#FFFFFF');
      var fg = (isCur || done) ? '#FFFFFF' : '#241C35';
      levelPills.push(
        '<a href="' + levelHref(lv) + '" data-ab-level="' + lv + '" ' +
        'style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;border:2px solid #241C35;background:' + bg + ';color:' + fg + ';font-weight:800;font-size:14px;text-decoration:none;">' + lv + '</a>'
      );
    }

    var brushBtns = BRUSHES.map(function(b) {
      var on = b.id === brushId;
      return '<button type="button" class="tk-p-white" data-ab-brush="' + b.id + '" ' +
        'style="height:30px;padding:0 10px;border-radius:999px;border:2px solid #241C35;background:' + (on ? '#FF5A1F' : '#FFFFFF') + ';color:' + (on ? '#FFFFFF' : '#241C35') + ';font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap;">' +
        b.label + '</button>';
    }).join('');

    var symBtns = SYMMETRIES.map(function(s) {
      var on = s.id === symmetry;
      return '<button type="button" class="tk-p-white" data-ab-sym="' + s.id + '" title="' + s.title + '" ' +
        'style="height:30px;padding:0 9px;border-radius:999px;border:2px solid #241C35;background:' + (on ? '#14B8A6' : '#FFFFFF') + ';color:#241C35;font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap;">' +
        s.label + '</button>';
    }).join('');

    var tplBtns = TEMPLATES.map(function(t) {
      return '<button type="button" class="tk-p-sun" data-ab-tpl="' + t.id + '" ' +
        'style="height:28px;padding:0 9px;border-radius:8px;border:1.5px solid #241C35;background:#FFF3CC;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap;">' +
        t.badge + '</button>';
    }).join('');

    var shell = document.createElement('div');
    shell.id = 'artBotShell';
    shell.style.cssText = 'display:flex;flex-direction:column;width:100vw;height:100vh;overflow:hidden;background:#FBF6EC;';

    shell.innerHTML = '<style>#artBotShell button:not(.tt-run):not([data-tt-action]) { font-family: inherit !important; background-image: none !important; box-shadow: none !important; min-height: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }#artBotShell button.tk-p-white { background: #FFFFFF !important; color: #241C35 !important; }#artBotShell button.tk-p-ember { background: #FF5A1F !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#artBotShell button.tk-p-fyn { background: #1FA463 !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#artBotShell button.tk-p-teal { background: #14B8A6 !important; color: #241C35 !important; }#artBotShell button.tk-p-sun { background: #FFF3CC !important; color: #241C35 !important; }#artBotShell button.tk-p-dark { background: #1B1530 !important; color: #14B8A6 !important; }#artBotShell #blockly, #artBotShell #editor { visibility: visible !important; opacity: 1 !important; display: block !important; }#abBlocklySlot #blockly { position: absolute !important; inset: 0 !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100% !important; height: 100% !important; }#abBlocklySlot .injectionDiv { position: relative !important; width: 100% !important; height: 100% !important; }</style>' +
      '<header style="height:54px;flex:0 0 54px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;background:#FFFFFF;border-bottom:2px solid #241C35;box-sizing:border-box;">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<a href="games.html" style="display:inline-flex;align-items:center;height:34px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#FBF6EC;color:#241C35;font-weight:800;font-size:14px;text-decoration:none;white-space:nowrap;">← Games</a>' +
          '<span style="font-family:Bricolage Grotesque,Thinka Nunito,sans-serif;font-weight:800;font-size:18px;color:#241C35;white-space:nowrap;">🎨 Art Bot Studio</span>' +
          '<div style="display:flex;align-items:center;gap:4px;">' + levelPills.join('') + '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<span id="abSavedBadge" style="display:none;padding:4px 10px;border-radius:999px;background:#DAF5E6;border:1.5px solid #1FA463;color:#241C35;font-weight:800;font-size:14px;">⭐ Saved to Showcase!</span>' +
        '</div>' +
      '</header>' +
      '<main style="flex:1;min-height:0;display:flex;gap:12px;padding:10px 14px;box-sizing:border-box;overflow:hidden;">' +
        '<section style="flex:0 0 556px;display:flex;flex-direction:column;gap:8px;min-height:0;">' +
          '<div style="background:#FFFFFF;border:2px solid #241C35;border-radius:14px;padding:8px 10px;box-shadow:0 3px 0 #241C35;display:flex;flex-direction:column;gap:6px;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:nowrap;">' +
              '<div style="display:flex;align-items:center;gap:5px;">' + brushBtns + '</div>' +
              '<div style="display:flex;align-items:center;gap:4px;">' + symBtns + '</div>' +
            '</div>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">' +
              '<span style="font-size:14px;font-weight:800;color:#5B5170;white-space:nowrap;">Watch Art Bot draw:</span>' +
              '<div style="display:flex;align-items:center;gap:5px;">' + tplBtns + '</div>' +
            '</div>' +
          '</div>' +
          '<div id="artBotPhaserStage" style="flex:1;min-height:0;background:#1B1530;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;position:relative;"></div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;height:56px;flex:0 0 56px;">' +
            '<div style="display:flex;align-items:center;gap:8px;">' +
              '<button type="button" id="abRunBtn" class="tt-run tt-run--go" style="margin:0;min-height:50px;padding:0 16px 0 10px;font-size:17px;cursor:pointer;">Paint It!</button>' +
              '<button type="button" id="abClearBtn" class="tk-p-white" style="height:42px;padding:0 12px;border-radius:12px;border:2px solid #241C35;background:#FFFFFF;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;">↺ Clear</button>' +
              '<button type="button" id="abHintBtn" class="tk-p-sun" style="white-space:nowrap;height:42px;padding:0 12px;border-radius:12px;border:2px solid #241C35;background:#FFF3CC;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;">💡 Hint</button>' +
            '</div>' +
            '<button type="button" id="abSaveBtn" class="tk-p-fyn" style="height:42px;padding:0 16px;border-radius:12px;border:2px solid #241C35;background:#1FA463;color:#FFFFFF;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 3px 0 #241C35;">⭐ Save to Showcase</button>' +
          '</div>' +
          '<div id="abPrompt" style="font-size:14px;font-weight:700;color:#5B5170;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Snap blocks on the right, then press ▶ Paint It! Or tap a demo to watch Art Bot draw.</div>' +
        '</section>' +
        '<section id="abCodePanel" style="flex:1;min-width:0;display:flex;flex-direction:column;background:#FFFFFF;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;">' +
          '<div id="abMissionBar" style="flex:0 0 auto;display:flex;flex-direction:column;gap:2px;padding:6px 12px 6px 8px;background:#F2EADB;border-bottom:2px solid #241C35;">' +
            '<div id="abMissionRow" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
              '<span style="font-size:14px;font-weight:700;color:#5B5170;white-space:nowrap;flex-shrink:0;">Level ' + levelNum + ' of 10</span>' +
            '</div>' +
            '<span id="abMission" style="font-size:14px;line-height:1.3;color:#5B5170;min-width:0;padding-left:4px;">' + (MISSIONS[levelNum] || MISSIONS[10]) + '</span>' +
          '</div>' +
          '<div id="abBlocklySlot" style="flex:1;min-height:0;position:relative;"></div>' +
        '</section>' +
      '</main>';

    document.body.appendChild(shell);
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) {
      var artMission = ART_MISSIONS[levelNum] || ART_MISSIONS[10];
      var missionEl = root.ThinkaTutorial.missionLine(artMission[0], artMission[1], {into: '#abMissionRow', desc: '#abMission', id: 'artbot'});
      if (missionEl) missionEl.style.margin = '0';
    }

    var blocklySlot = document.getElementById('abBlocklySlot');
    blocklyDiv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    blocklySlot.appendChild(blocklyDiv);

    function resizeBlockly() {
      if (root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.resize) {
        try { root.ThinkaBlocklyBridge.resize(); } catch (e) {}
      }
    }
    setTimeout(resizeBlockly, 80);
    setTimeout(resizeBlockly, 300);
    root.addEventListener('resize', resizeBlockly);

    var STAGE_W = 552;
    var STAGE_H = 446;
    var CX = STAGE_W / 2;
    var CY = STAGE_H / 2;

    var ready = false;
    var bgGfx, artGfx, botGfx;
    var opQueue = [];
    var opIdx = 0;
    // The child's painting run: ops play out over ~2.6 s while the block
    // that made each one lights up; then the mission check.
    var artRun = null;
    var DONE_WORDS = {
      1: 'That is a perfect square: 4 equal sides and 4 right-angle turns.',
      2: 'A perfect pentagon: 5 equal sides!',
      3: 'A shining yellow star!',
      4: 'A small star with a line above it!',
      5: 'Four stars in a square!',
      6: 'Three stars and a white line!',
      7: 'Stars and four white rays!',
      8: 'A full moon made of 360 lines!',
      9: 'A crescent moon in the night sky!',
      10: 'What a picture!'
    };

    // A mission is done: cheer, remember it, light the level pill.
    function missionDone() {
      document.getElementById('abPrompt').textContent = '🎉 Mission done! ' + (DONE_WORDS[levelNum] || DONE_WORDS[10]);
      TP.sfx('win');
      try {
        if (root.ThinkaBlocklyBridge) root.localStorage.setItem('turtle' + levelNum, root.ThinkaBlocklyBridge.getCode());
      } catch (e) {}
      var pill = document.querySelector('[data-ab-level="' + levelNum + '"]');
      if (pill) { pill.style.background = '#1FA463'; pill.style.color = '#FFFFFF'; }
      if (levelNum === 1 && root.ThinkaTutorial) root.ThinkaTutorial.win();
    }

    /** Next level keeps ?lang= and every other setting; only the level changes. */
    function nextLevelUrl(n) {
      try {
        var params = new URLSearchParams(location.search);
        params.set('level', String(n));
        return location.pathname.split('/').pop() + '?' + params.toString();
      } catch (e) {
        return levelHref(n);
      }
    }

    var SHAPES = {1: ['square', 90, 4], 2: ['pentagon', 72, 5], 3: ['star', 144, 5], 4: ['star', 144, 5], 5: ['star', 144, 5],
      6: ['star', 144, 5], 7: ['star', 144, 5], 8: ['star', 144, 5], 9: ['star', 144, 5]};

    /** Plain words: what is different from the mission picture, and what to try. */
    function artNudge(ops, check) {
      var B = root.ThinkaTutorial && root.ThinkaTutorial.blockly;
      var lines = ops.filter(function(op) { return op.t === 'line'; });
      var turns = ops.filter(function(op) { return op.t === 'turn'; });
      var lastId = null;
      ops.forEach(function(op) { if (op.id) lastId = op.id; });
      var shape = SHAPES[levelNum] || ['shape', 90, 4];
      if (!lines.length) {
        return {at: lastId, message: 'Art Bot did not draw a line yet.',
          tip: levelNum >= 4 ? 'Check that the pen is down, then add “move forward”.' : 'Add a “move forward” block.'};
      }
      if (levelNum >= 3) {
        var yellow = ops.some(function(op) { return op.t === 'color' && colourClass(op.c) === 'yellow'; });
        if (!yellow) {
          var col = ops.filter(function(op) { return op.t === 'color' && op.id; })[0];
          return {at: col ? col.id : lastId, message: 'The stars need to be yellow.',
            tip: 'Put “set colour” first and pick yellow.'};
        }
      }
      var wrongTurn = turns.filter(function(op) { return Math.abs(Math.abs(op.a) - shape[1]) > 0.5; })[0];
      var rightTurn = turns.some(function(op) { return Math.abs(Math.abs(op.a) - shape[1]) <= 0.5; });
      if (!rightTurn && turns.length) {
        return {at: wrongTurn ? wrongTurn.id : lastId, message: 'Check the turn angle at the purple block.',
          tip: 'A ' + shape[0] + ' turns ' + shape[1] + '° at each corner.'};
      }
      if (levelNum >= 4 && levelNum <= 9 && !ops.some(function(op) { return op.t === 'jump' && op.id; })) {
        return {at: lastId, message: 'Art Bot drew a line where it should only move.',
          tip: 'Use “pen up” to move without drawing, then “pen down” to draw again.'};
      }
      if (levelNum <= 2 && check.answerLines && lines.length !== check.answerLines) {
        var rep = B ? B.ofType('turtle_repeat_internal')[0] : null;
        return {at: rep ? rep.node.id : lastId,
          message: 'Art Bot drew ' + lines.length + (lines.length === 1 ? ' side' : ' sides') + '. A ' + shape[0] + ' has ' + shape[2] + '.',
          tip: 'Check the number on the repeat block.'};
      }
      return {at: lastId, message: 'Nearly! The picture is not quite the mission shape yet.',
        tip: 'Check the turn angle and the repeat numbers, then paint again.'};
    }

    function finishArtRun() {
      var run = artRun;
      artRun = null;
      var TT = root.ThinkaTutorial;
      if (run.check.pass) {
        missionDone();
        if (!TT || !TT.showWinAutoAdvance) return;
        TT.clearRunHighlights();
        var last = levelNum >= 10;
        var par = parFor(levelNum);
        TT.showWinAutoAdvance({
          level: levelNum, nextLevel: last ? null : levelNum + 1, isFinal: last,
          blocks: blockCount(), par: par, app: 'artbot',
          // Free drawing (Level 10) has no fewest-blocks target.
          stars: par ? null : 3, starLine: par ? null : 'Your own picture, your own way. 3 stars!',
          cheer: last ? 'You finished every Art Bot mission!' : 'Masterpiece! You solved Level ' + levelNum + '!',
          onNext: last ? null : function() { location.href = nextLevelUrl(levelNum + 1); }
        });
        return;
      }
      TP.sfx('miss');
      document.getElementById('abPrompt').textContent = 'Not quite the mission picture yet. Change a block and paint again!';
      if (!TT || !TT.showFailureNudge) return;
      if (TT.blockly) TT.blockly.highlight(null);
      TT.setRunningStep(null);
      var nd = artNudge(run.ops, run.check);
      TT.showFailureNudge({stepEl: TT.blockly ? TT.blockly.svg(nd.at) : null,
        container: '#abBlocklySlot', message: nd.message, tip: nd.tip});
    }
    var curX = 0, curY = 0;
    var curColor = '#14B8A6';
    var strokeCount = 0;
    var sparks = [];
    var savedCount = 0;

    function drawStudioBg() {
      if (!bgGfx) return;
      bgGfx.clear();
      var b = BRUSHES.filter(function(item) { return item.id === brushId; })[0] || BRUSHES[0];
      bgGfx.fillStyle(b.bg, 1);
      bgGfx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Subtle guide grid + symmetry axes
      bgGfx.lineStyle(1, 0xFFFFFF, 0.06);
      for (var gx = 36; gx < STAGE_W; gx += 36) bgGfx.lineBetween(gx, 0, gx, STAGE_H);
      for (var gy = 36; gy < STAGE_H; gy += 36) bgGfx.lineBetween(0, gy, STAGE_W, gy);

      if (symmetry >= 2) {
        bgGfx.lineStyle(1.5, 0x14B8A6, 0.25);
        bgGfx.lineBetween(CX, 10, CX, STAGE_H - 10);
      }
      if (symmetry >= 4) {
        bgGfx.lineStyle(1.5, 0x14B8A6, 0.25);
        bgGfx.lineBetween(10, CY, STAGE_W - 10, CY);
      }
    }

    function drawSegmentWithSymmetry(x0, y0, x1, y1, colorCss) {
      if (!artGfx) return;
      var colCss = brushId === 'rainbow' ? RAINBOW[strokeCount % RAINBOW.length] : colorCss;
      var colInt = hexToInt(colCss);
      var copies = [[1, 1]];
      if (symmetry === 2) copies = [[1, 1], [-1, 1]];
      else if (symmetry === 4) copies = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

      for (var i = 0; i < copies.length; i++) {
        var sx = copies[i][0], sy = copies[i][1];
        var ax = CX + x0 * sx, ay = CY + y0 * sy;
        var bx = CX + x1 * sx, by = CY + y1 * sy;
        if (brushId === 'neon') {
          artGfx.lineStyle(11, colInt, 0.16);
          artGfx.lineBetween(ax, ay, bx, by);
          artGfx.lineStyle(6, colInt, 0.42);
          artGfx.lineBetween(ax, ay, bx, by);
          artGfx.lineStyle(2.5, 0xFFFFFF, 0.92);
          artGfx.lineBetween(ax, ay, bx, by);
        } else if (brushId === 'chalk') {
          artGfx.lineStyle(6, colInt, 0.72);
          artGfx.lineBetween(ax, ay, bx, by);
          artGfx.lineStyle(2, 0xFBF6EC, 0.55);
          artGfx.lineBetween(ax + 1, ay - 1, bx + 1, by - 1);
        } else {
          artGfx.lineStyle(9, colInt, 0.24);
          artGfx.lineBetween(ax, ay, bx, by);
          artGfx.lineStyle(3.5, colInt, 0.98);
          artGfx.lineBetween(ax, ay, bx, by);
        }
      }
      strokeCount++;
      sparks.push({x: CX + x1, y: CY + y1, col: colInt, life: 1});
    }

    function drawArtBot() {
      if (!botGfx) return;
      botGfx.clear();

      // Sparkle particles
      for (var s = sparks.length - 1; s >= 0; s--) {
        var sp = sparks[s];
        sp.life -= 0.05;
        if (sp.life <= 0) {
          sparks.splice(s, 1);
          continue;
        }
        botGfx.fillStyle(sp.col, sp.life * 0.85);
        botGfx.fillCircle(sp.x + (1 - sp.life) * 8, sp.y - (1 - sp.life) * 8, 3.5 * sp.life);
      }

      // Thinka Art Bot at (CX + curX, CY + curY)
      var bx = CX + curX;
      var by = CY + curY;
      botGfx.fillStyle(0x14B8A6, 0.25);
      botGfx.fillCircle(bx, by, 18);
      botGfx.fillStyle(0xFF5A1F, 1);
      botGfx.fillCircle(bx, by, 11);
      botGfx.lineStyle(2, 0xFFFFFF, 1);
      botGfx.strokeCircle(bx, by, 11);
      // Glowing eyes
      botGfx.fillStyle(0xFFFFFF, 1);
      botGfx.fillCircle(bx - 3.5, by - 2, 2.2);
      botGfx.fillCircle(bx + 3.5, by - 2, 2.2);
      botGfx.fillStyle(0x241C35, 1);
      botGfx.fillCircle(bx - 3.5, by - 2, 1);
      botGfx.fillCircle(bx + 3.5, by - 2, 1);
    }

    function clearCanvas() {
      artRun = null;
      opQueue = [];
      opIdx = 0;
      curX = 0;
      curY = 0;
      strokeCount = 0;
      if (artGfx) artGfx.clear();
      drawStudioBg();
      drawArtBot();
    }

    function playTemplate(tplId, instant) {
      var tpl = TEMPLATES.filter(function(t) { return t.id === tplId; })[0] || TEMPLATES[0];
      activeTemplateId = tpl.id;
      clearCanvas();
      opQueue = tpl.buildOps();
      opIdx = 0;
      document.getElementById('abPrompt').textContent = '✨ ' + tpl.prompt;
      if (instant) {
        while (opIdx < opQueue.length) stepOneOp();
        drawArtBot();
      }
      TP.sfx('click');
    }

    function runBlocklyProgram() {
      var TT = root.ThinkaTutorial;
      if (TT && TT.cancelAutoAdvance) {
        TT.cancelAutoAdvance();
        TT.clearRunHighlights();
      }
      var ws = root.BlocklyInterface && root.BlocklyInterface.workspace;
      var ops = runBlocklyToOps(ws);
      clearCanvas();
      if (!ops.some(function(op) { return op.id; })) {
        playTemplate(activeTemplateId, false);
        return;
      }
      var check = checkArt(levelNum, ops);
      if (levelNum === 1 && isSquare(ops)) check.pass = true;
      if (TT && TT.noteRun) TT.noteRun(check.pass, levelNum);
      var units = 0;
      ops.forEach(function(op) { units += op.t === 'line' || op.t === 'jump' ? 1 : 0.45; });
      opQueue = ops;
      opIdx = 0;
      artRun = {ops: ops, check: check, t: 0, nextAt: 0, lastId: null,
        stepMs: Math.max(0.5, Math.min(200, 2600 / Math.max(1, units)))};
      if (TT && TT.blockly && TT.blockly.tagProgram) TT.blockly.tagProgram();
      document.getElementById('abPrompt').textContent = '🎨 Art Bot is painting your blocks!';
      TP.sfx('click');
    }

    /** One frame of the child's painting run. */
    function stepArtRun(delta) {
      var run = artRun;
      run.t += delta;
      var lastId = null;
      while (opIdx < opQueue.length && run.t >= run.nextAt) {
        var op = opQueue[opIdx];
        stepOneOp();
        if (op.id) lastId = op.id;
        run.nextAt += op.t === 'line' || op.t === 'jump' ? run.stepMs : run.stepMs * 0.45;
      }
      var TT = root.ThinkaTutorial;
      if (lastId && lastId !== run.lastId && TT && TT.blockly) {
        run.lastId = lastId;
        TT.blockly.runStep(lastId, '#abBlocklySlot');
      }
      if (opIdx >= opQueue.length && run.t >= run.nextAt) finishArtRun();
    }

    function stepOneOp() {
      if (opIdx >= opQueue.length) return;
      var op = opQueue[opIdx++];
      if (op.t === 'color') {
        curColor = op.c;
      } else if (op.t === 'jump') {
        curX = op.x;
        curY = op.y;
      } else if (op.t === 'line') {
        drawSegmentWithSymmetry(curX, curY, op.x, op.y, curColor);
        curX = op.x;
        curY = op.y;
      }
    }

    function saveToShowcase() {
      var stageEl = document.getElementById('artBotPhaserStage');
      var canvas = stageEl ? stageEl.querySelector('canvas') : null;
      var dataUrl = '';
      try {
        if (canvas && canvas.toDataURL) dataUrl = canvas.toDataURL('image/png');
      } catch (e) {}

      var entry = {
        kind: 'artbot',
        title: 'Art Bot Studio · ' + activeTemplateId,
        brush: brushId,
        symmetry: symmetry,
        level: levelNum,
        strokes: strokeCount,
        thumbnail: dataUrl,
        savedAt: Date.now()
      };

      try {
        var list = JSON.parse(root.localStorage.getItem('thinkaShowcase_artbot') || '[]');
        if (!Array.isArray(list)) list = [];
        list.unshift(entry);
        if (list.length > 12) list.length = 12;
        root.localStorage.setItem('thinkaShowcase_artbot', JSON.stringify(list));

        // Also update the term-1 showcase slot so Parent Report picks it up
        root.localStorage.setItem('thinkaShowcase_t1', JSON.stringify({
          kind: 'artbot',
          title: entry.title,
          brush: entry.brush,
          symmetry: entry.symmetry,
          thumbnail: entry.thumbnail,
          colours: ['#FF5A1F', '#FFC233', '#14B8A6', '#8B6CF6'],
          savedAt: entry.savedAt
        }));
      } catch (e) {}

      savedCount++;
      var badge = document.getElementById('abSavedBadge');
      if (badge) badge.style.display = 'inline-block';
      document.getElementById('abPrompt').textContent = '⭐ Saved! Your art is in your Showcase and on your Parent Report.';
      TP.sfx('win');
      return entry;
    }

    function setBrush(id) {
      brushId = id;
      document.querySelectorAll('[data-ab-brush]').forEach(function(btn) {
        var on = btn.getAttribute('data-ab-brush') === brushId;
        btn.className = on ? 'tk-p-ember' : 'tk-p-white';
      });
      playTemplate(activeTemplateId, true);
    }

    function setSymmetry(val) {
      symmetry = Number(val) || 1;
      document.querySelectorAll('[data-ab-sym]').forEach(function(btn) {
        var on = Number(btn.getAttribute('data-ab-sym')) === symmetry;
        btn.className = on ? 'tk-p-teal' : 'tk-p-white';
      });
      playTemplate(activeTemplateId, true);
    }

    document.querySelectorAll('[data-ab-brush]').forEach(function(btn) {
      btn.addEventListener('click', function() { setBrush(btn.getAttribute('data-ab-brush')); });
    });
    document.querySelectorAll('[data-ab-sym]').forEach(function(btn) {
      btn.addEventListener('click', function() { setSymmetry(btn.getAttribute('data-ab-sym')); });
    });
    document.querySelectorAll('[data-ab-tpl]').forEach(function(btn) {
      btn.addEventListener('click', function() { playTemplate(btn.getAttribute('data-ab-tpl'), false); });
    });
    document.getElementById('abRunBtn').addEventListener('click', runBlocklyProgram);
    mountLevelOneCoach(levelNum);
    document.getElementById('abClearBtn').addEventListener('click', function() {
      if (root.ThinkaTutorial && root.ThinkaTutorial.clearRunHighlights) root.ThinkaTutorial.clearRunHighlights();
      clearCanvas();
    });
    document.getElementById('abSaveBtn').addEventListener('click', saveToShowcase);
    // Three-step hints (Cycle 5): a question, the idea, then a glow on the
    // toolbox group that holds the useful block. Never the whole program.
    if (root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      root.ThinkaTutorial.hintButton({button: '#abHintBtn',
        level: function() { return levelNum; },
        hints: function() { return ART_HINTS[levelNum] || []; },
        glowFor: function(name) {
          return function() {
            var TT = root.ThinkaTutorial;
            return TT && TT.blockly ? TT.blockly.category(name) : null;
          };
        }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#abHintBtn', place: 'after',
        level: function() { return levelNum; },
        howTo: {title: 'How to play Art Bot', steps: [
          {icon: '👆', text: 'Drag drawing blocks into the space on the right.'},
          {icon: '🔢', text: 'Snap them together, top to bottom.'},
          {icon: '▶️', text: 'Press Paint It! and watch Art Bot draw!'}
        ]}});
    }

    TP.load(function() {
      var stageEl = document.getElementById('artBotPhaserStage');
      var handle = TP.mount(stageEl, {
        width: STAGE_W,
        height: STAGE_H,
        backgroundColor: '#1B1530',
        scene: {
          create: function() {
            bgGfx = this.add.graphics().setDepth(1);
            artGfx = this.add.graphics().setDepth(10);
            botGfx = this.add.graphics().setDepth(20);
            drawStudioBg();
            // Render Ndebele pattern immediately so the canvas opens vibrant and inspiring
            playTemplate('ndebele', true);
            ready = true;
          },
          update: function(_time, delta) {
            if (artRun) {
              stepArtRun(Math.min(100, delta || 16));
            } else if (opIdx < opQueue.length) {
              stepOneOp();
              stepOneOp();
            }
            drawArtBot();
          }
        }
      });

      root.ThinkaArtBotPhaser.current = {
        handle: handle,
        setBrush: setBrush,
        setSymmetry: setSymmetry,
        playTemplate: playTemplate,
        runBlockly: runBlocklyProgram,
        // Test hook: is the child's drawing the mission picture (no animation)?
        check: function() {
          var ops = runBlocklyToOps(root.BlocklyInterface && root.BlocklyInterface.workspace);
          var c = checkArt(levelNum, ops);
          if (levelNum === 1 && isSquare(ops)) c.pass = true;
          return {pass: !!c.pass, blocks: blockCount(), par: parFor(levelNum)};
        },
        clear: clearCanvas,
        saveToShowcase: saveToShowcase,
        getState: function() {
          return {
            ready: ready,
            level: levelNum,
            brush: brushId,
            symmetry: symmetry,
            template: activeTemplateId,
            strokes: strokeCount,
            savedCount: savedCount
          };
        }
      };
    }, function() {
      if (shell && shell.parentNode) shell.parentNode.removeChild(shell);
      Array.prototype.forEach.call(document.body.children, function(el) {
        el.style.display = '';
      });
    });
  }

  /**
   * Level 1 coach: open Loops, drag "repeat 4 times" in, put "move forward"
   * inside it, open Turtle, add "turn right by 90°" under it, Paint It!
   */
  // "New block!" / "New rule!" cards (matches the toolbox in
  // turtle/src/html.js). The spotlight goes on the toolbox button that holds
  // the new block, and on the block itself once that flyout is open.
  var C_ART = '#14B8A6', C_LOOP = '#FFC233', C_COL = '#FF5A1F';
  function inCategory(name, type) {
    var fn = function() {
      var TT = root.ThinkaTutorial;
      if (!TT || !TT.blockly) return [];
      var out = [];
      var s = TT.blockly.flyoutSvg(type);
      if (s) out.push(s);
      var row = TT.blockly.category(name);
      if (row) out.push(row);
      return out;
    };
    fn.cat = [name, type];
    return fn;
  }
  /** "Show me": open the block's toolbox category, then scroll to the block. */
  function wireCategorySpecs(specs) {
    Object.keys(specs).forEach(function(k) {
      var spec = specs[k];
      var cat = spec.target && spec.target.cat;
      if (!cat) return;
      spec.reveal = function(why) {
        var TT = root.ThinkaTutorial;
        if (!TT || !TT.blockly) return;
        if (why === 'hint' && !TT.blockly.flyoutSvg(cat[1])) {
          var row = TT.blockly.category(cat[0]);
          if (row) row.dispatchEvent(new MouseEvent('click', {bubbles: true}));
        }
        TT.blockly.revealFlyout(cat[1]);
      };
    });
    return specs;
  }
  var ART_MECHANICS = {
    2: {badge: 'New rule!', icon: 'turn', title: 'A pentagon turns 72°',
        diagram: [{b: 'repeat 5 times', c: C_LOOP}, '+', {b: 'turn right by 72°', c: C_ART}, '= 5 equal sides, one full spin'],
        target: inCategory('Turtle', 'turtle_turn_internal'), tip: 'Pick 72° on the turn block!'},
    3: {badge: 'New block!', icon: 'paint', title: 'Set colour',
        diagram: [{b: 'set colour', c: C_COL}, 'yellow', '→', {b: 'turn right by 144°', c: C_ART}, '× 5 = a star'],
        target: inCategory('Colour', 'turtle_colour_internal'), tip: 'Put “set colour” at the top!'},
    4: {badge: 'New block!', icon: 'paint', title: 'Pen up / pen down',
        diagram: [{b: 'pen up', c: C_ART}, '→', 'moves without drawing', '+', {b: 'pen down', c: C_ART}, '→', 'draws again'],
        target: inCategory('Turtle', 'turtle_pen'), tip: 'Lift the pen before the jump!'},
    5: {badge: 'New rule!', icon: 'repeat', title: 'A repeat inside a repeat',
        diagram: [{b: 'repeat 4 times', c: C_LOOP}, '→', {b: 'repeat 5 times', c: C_LOOP}, '= one star, four times'],
        target: inCategory('Loops', 'turtle_repeat_internal'), tip: 'Put one repeat inside another!'},
    6: {badge: 'New rule!', icon: 'turn', title: 'Turn 120° between stars',
        diagram: ['3 stars', '+', {b: 'turn right by 120°', c: C_ART}, '= a triangle of stars', '+', 'one white line'],
        target: inCategory('Turtle', 'turtle_turn_internal'), tip: 'Turn 120° after each star!'},
    7: {badge: 'New rule!', icon: 'sun', title: 'Forward and back makes a ray',
        diagram: [{b: 'move forward by 50', c: C_ART}, {b: 'move backward by 50', c: C_ART}, {b: 'turn right by 45°', c: C_ART}, '= one ray'],
        target: inCategory('Turtle', 'turtle_move_internal'), tip: 'Forward, then back the same amount!'},
    8: {badge: 'New rule!', icon: 'repeat', title: 'Repeat 360 = a full moon',
        diagram: [{b: 'repeat 360 times', c: C_LOOP}, '+', 'a ray', '+', {b: 'turn right by 1°', c: C_ART}, '= a filled circle'],
        target: inCategory('Loops', 'turtle_repeat_internal'), tip: 'Pick 360 on the repeat block!'},
    9: {badge: 'New rule!', icon: 'paint', title: 'Black on top makes a crescent',
        diagram: ['white moon', '+', {b: 'set colour', c: '#241C35'}, 'black moon, moved a little', '= a crescent'],
        target: inCategory('Colour', 'turtle_colour_internal'), tip: 'Pick black for the second moon!'},
    10: {badge: 'New blocks!', icon: 'star', title: 'Free draw: every block is open',
        diagram: ['Turtle', '+', 'Colour', '+', 'Logic', '+', 'Loops', '+', 'Math', '= make anything you like!'], target: null}
  };

  wireCategorySpecs(ART_MECHANICS);

  function mountLevelOneCoach(levelNum) {
    var TT = root.ThinkaTutorial;
    if (!TT || !TT.blockly || !TT.blockly.ready()) return null;
    var B = TT.blockly;
    var REPEAT = 'turtle_repeat_internal';
    var MOVE = 'turtle_move_internal';
    var TURN = 'turtle_turn_internal';

    function repeatBlock() {
      var list = B.ofType(REPEAT);
      return list.length ? list[0].node : null;
    }
    function inside() {
      var r = repeatBlock();
      return r && r.inputs && r.inputs.DO ? r.inputs.DO : [];
    }
    function moveInside() {
      return inside().some(function(n) { return n.type === MOVE; });
    }
    function turnAfterMove() {
      var list = inside();
      for (var i = 0; i + 1 < list.length; i++) {
        if (list[i].type === MOVE && list[i + 1].type === TURN && String(list[i + 1].fields.VALUE) === '90') return true;
      }
      return false;
    }
    // A block of this type that is not inside the repeat yet.
    function outside(type) {
      var r = repeatBlock();
      var found = null;
      B.blocks().forEach(function(b) {
        if (found || b.node.type !== type) return;
        if (r && b.parent && b.parent.id === r.id) return;
        found = b.node;
      });
      return found;
    }
    function strays() {
      var r = repeatBlock();
      if (!r) return [];
      return B.blocks().filter(function(b) {
        return b.node.id !== r.id && !b.node.shadow && !(b.parent && b.parent.id === r.id);
      });
    }

    var coach = TT.mount({
      id: 'turtle',
      panel: '#abCodePanel',
      // Direct mode (Cycle 11): the level text lives behind "?", not over the blocks.
      panelHide: '#abMissionBar',
      panelQuiet: '#abPrompt',
      before: '#abBlocklySlot',
      stripClass: 'tt-coach--inset',
      active: function() { return levelNum === 1; },
      // Guided flow: goal line, "New block!" cards, run highlights, win card.
      level: function() { return levelNum; },
      goalPreview: {icon: 'paint', text: 'Goal: Paint a square with 4 equal sides'},
      mechanics: ART_MECHANICS,
      program: '#abBlocklySlot',
      stage: '#artBotPhaserStage',
      levelNav: '[data-ab-level]',
      resetButtons: '#abClearBtn',
      runButton: '#abRunBtn',
      steps: [
        {
          say: 'Tap the purple “Loops” button.',
          cue: 'Open the Loops blocks',
          place: 'right',
          target: function() { return B.category('Loops'); },
          done: function() { return !!repeatBlock() || !!B.flyoutBlockRect(REPEAT); }
        },
        {
          say: 'Drag “repeat 4 times” into the big space.',
          cue: 'Drag out “repeat 4 times”',
          action: 'drag',
          place: 'right',
          target: function() { return B.flyoutBlockRect(REPEAT); },
          drop: function() { return B.emptySpot(0.12, 0.42); },
          done: function() { return !!repeatBlock(); }
        },
        {
          say: 'Drag “move forward by 100” into the gap inside “repeat 4 times”.',
          cue: 'Put “move forward” inside',
          action: 'drag',
          target: function() { var m = outside(MOVE); return m ? B.blockRect(m.id) : null; },
          drop: function() { var r = repeatBlock(); return r ? B.dropUnder(r.id, 'DO') : null; },
          done: moveInside
        },
        {
          say: 'Tap the blue “Turtle” button.',
          cue: 'Open the Turtle blocks',
          place: 'right',
          target: function() { return B.category('Turtle'); },
          done: function() { return turnAfterMove() || !!outside(TURN) || !!B.flyoutBlockRect(TURN); }
        },
        {
          say: 'Drag “turn right by 90°” under “move forward”, inside the repeat.',
          cue: 'Add “turn right” under it',
          action: 'drag',
          place: 'right',
          target: function() {
            var t = outside(TURN);
            return t ? B.blockRect(t.id) : B.flyoutBlockRect(TURN);
          },
          drop: function() {
            var list = inside();
            var move = null;
            list.forEach(function(n) { if (n.type === MOVE) move = n; });
            return move ? B.dropUnder(move.id) : null;
          },
          done: turnAfterMove
        }
      ],
      detour: function() {
        if (!turnAfterMove()) return null;
        var extra = strays()[0];
        if (!extra) return null;
        return {
          say: 'Oops! One block is outside the repeat. Drag it back to the left to throw it away.',
          cue: 'Oops! Drag it to the bin',
          badge: 'Drag to bin',
          action: 'drag',
          target: function() { return B.blockRect(extra.node.id); },
          drop: function() { var c = B.category('Turtle'); var r = c && c.getBoundingClientRect(); return r ? {x: r.left + 10, y: r.top} : null; }
        };
      },
      run: {target: '#abRunBtn', say: 'Awesome! Now press Paint It! to watch Art Bot draw your square!', cue: 'Paint it and watch!'},
      next: {target: '[data-ab-level="2"]', say: '🎉 You did it! Art Bot painted your square. Tap Level 2 when you are ready.'},
      signature: function() { return JSON.stringify(B.program()); }
    });
    B.watch(coach, '#abBlocklySlot');
    return coach;
  }

  root.ThinkaArtBotPhaser = {
    BRUSHES: BRUSHES,
    SYMMETRIES: SYMMETRIES,
    TEMPLATES: TEMPLATES,
    current: null,
    mount: mountArtBotStudio
  };

  function bootWhenReady() {
    if (getQueryParam('phaser') === '0') return;
    var tries = 0;
    var timer = setInterval(function() {
      tries++;
      var hasBlockly = document.getElementById('blockly') &&
        ((root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.ready) || document.querySelector('#blockly svg'));
      if (hasBlockly || tries > 80) {
        clearInterval(timer);
        if (document.getElementById('blockly')) {
          mountArtBotStudio();
        }
      }
    }, 60);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootWhenReady);
  } else {
    bootWhenReady();
  }
})(window);
