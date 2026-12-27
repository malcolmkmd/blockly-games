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

  /**
   * Execute Blockly Turtle JS code into a list of relative drawing operations
   * centred at (0, 0).
   */
  function runBlocklyToOps(ws) {
    var ops = [];
    try {
      var code = root.ThinkaBlocklyJs ? root.ThinkaBlocklyJs() : '';
      if (!code || !code.trim()) return ops;
      var x = 0, y = 0, heading = 0, penDown = true, color = '#14B8A6';
      var steps = 0;
      ops.push({t: 'color', c: color});
      ops.push({t: 'jump', x: 0, y: 0});

      function move(dist) {
        if (++steps > 600) return;
        var rad = (heading - 90) * Math.PI / 180;
        x += Math.cos(rad) * dist;
        y += Math.sin(rad) * dist;
        ops.push({t: penDown ? 'line' : 'jump', x: x, y: y});
      }

      var fn = new Function(
        'moveForward', 'moveBackward', 'turnRight', 'turnLeft',
        'penUp', 'penDown', 'penColour', 'hideTurtle', 'showTurtle',
        'print', 'font',
        code
      );
      fn(
        function(d) { move(Number(d) || 0); },
        function(d) { move(-(Number(d) || 0)); },
        function(a) { heading += Number(a) || 0; },
        function(a) { heading -= Number(a) || 0; },
        function() { penDown = false; },
        function() { penDown = true; },
        function(c) { color = String(c || '#14B8A6'); ops.push({t: 'color', c: color}); },
        function() {},
        function() {},
        function() {},
        function() {}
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

    var levelPills = [];
    for (var lv = 1; lv <= 10; lv++) {
      var isCur = lv === levelNum;
      var done = isLevelCompleted(lv);
      var bg = isCur ? '#FF5A1F' : (done ? '#1FA463' : '#FFFFFF');
      var fg = (isCur || done) ? '#FFFFFF' : '#241C35';
      levelPills.push(
        '<a href="?level=' + lv + '" data-ab-level="' + lv + '" ' +
        'style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;border:2px solid #241C35;background:' + bg + ';color:' + fg + ';font-weight:800;font-size:12px;text-decoration:none;">' + lv + '</a>'
      );
    }

    var brushBtns = BRUSHES.map(function(b) {
      var on = b.id === brushId;
      return '<button type="button" class="tk-p-white" data-ab-brush="' + b.id + '" ' +
        'style="height:30px;padding:0 10px;border-radius:999px;border:2px solid #241C35;background:' + (on ? '#FF5A1F' : '#FFFFFF') + ';color:' + (on ? '#FFFFFF' : '#241C35') + ';font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;">' +
        b.label + '</button>';
    }).join('');

    var symBtns = SYMMETRIES.map(function(s) {
      var on = s.id === symmetry;
      return '<button type="button" class="tk-p-white" data-ab-sym="' + s.id + '" title="' + s.title + '" ' +
        'style="height:30px;padding:0 9px;border-radius:999px;border:2px solid #241C35;background:' + (on ? '#14B8A6' : '#FFFFFF') + ';color:#241C35;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;">' +
        s.label + '</button>';
    }).join('');

    var tplBtns = TEMPLATES.map(function(t) {
      return '<button type="button" class="tk-p-sun" data-ab-tpl="' + t.id + '" ' +
        'style="height:28px;padding:0 9px;border-radius:8px;border:1.5px solid #241C35;background:#FFF3CC;color:#241C35;font-weight:800;font-size:11.5px;cursor:pointer;white-space:nowrap;">' +
        t.badge + '</button>';
    }).join('');

    var shell = document.createElement('div');
    shell.id = 'artBotShell';
    shell.style.cssText = 'display:flex;flex-direction:column;width:100vw;height:100vh;overflow:hidden;background:#FBF6EC;';

    shell.innerHTML = '<style>#artBotShell button:not(.tt-run) { font-family: inherit !important; background-image: none !important; box-shadow: none !important; min-height: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }#artBotShell button.tk-p-white { background: #FFFFFF !important; color: #241C35 !important; }#artBotShell button.tk-p-ember { background: #FF5A1F !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#artBotShell button.tk-p-fyn { background: #1FA463 !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#artBotShell button.tk-p-teal { background: #14B8A6 !important; color: #241C35 !important; }#artBotShell button.tk-p-sun { background: #FFF3CC !important; color: #241C35 !important; }#artBotShell button.tk-p-dark { background: #1B1530 !important; color: #14B8A6 !important; }#artBotShell #blockly, #artBotShell #editor { visibility: visible !important; opacity: 1 !important; display: block !important; }</style>' +
      '<header style="height:54px;flex:0 0 54px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;background:#FFFFFF;border-bottom:2px solid #241C35;box-sizing:border-box;">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<a href="index.html" style="display:inline-flex;align-items:center;height:34px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#FBF6EC;color:#241C35;font-weight:800;font-size:13px;text-decoration:none;white-space:nowrap;">← Games</a>' +
          '<span style="font-family:Bricolage Grotesque,Thinka Nunito,sans-serif;font-weight:800;font-size:18px;color:#241C35;white-space:nowrap;">🎨 Art Bot Studio</span>' +
          '<div style="display:flex;align-items:center;gap:4px;">' + levelPills.join('') + '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<span id="abSavedBadge" style="display:none;padding:4px 10px;border-radius:999px;background:#DAF5E6;border:1.5px solid #1FA463;color:#241C35;font-weight:800;font-size:12px;">⭐ Saved to Showcase!</span>' +
          '<a href="?level=' + levelNum + '&phaser=0" style="display:inline-flex;align-items:center;height:32px;padding:0 10px;border-radius:10px;border:2px solid #E6DBC6;background:#FBF6EC;color:#5B5170;font-weight:700;font-size:12px;text-decoration:none;white-space:nowrap;">Classic Turtle</a>' +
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
              '<span style="font-size:11.5px;font-weight:800;color:#5B5170;white-space:nowrap;">Watch Art Bot draw:</span>' +
              '<div style="display:flex;align-items:center;gap:5px;">' + tplBtns + '</div>' +
            '</div>' +
          '</div>' +
          '<div id="artBotPhaserStage" style="flex:1;min-height:0;background:#1B1530;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;position:relative;"></div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;height:56px;flex:0 0 56px;">' +
            '<div style="display:flex;align-items:center;gap:8px;">' +
              '<button type="button" id="abRunBtn" class="tt-run tt-run--go" style="margin:0;min-height:50px;padding:0 16px 0 10px;font-size:17px;cursor:pointer;">Paint It!</button>' +
              '<button type="button" id="abClearBtn" class="tk-p-white" style="height:42px;padding:0 12px;border-radius:12px;border:2px solid #241C35;background:#FFFFFF;color:#241C35;font-weight:800;font-size:13px;cursor:pointer;">↺ Clear</button>' +
            '</div>' +
            '<button type="button" id="abSaveBtn" class="tk-p-fyn" style="height:42px;padding:0 16px;border-radius:12px;border:2px solid #241C35;background:#1FA463;color:#FFFFFF;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 3px 0 #241C35;">⭐ Save to Showcase</button>' +
          '</div>' +
          '<div id="abPrompt" style="font-size:12.5px;font-weight:700;color:#5B5170;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Snap blocks on the right, then press ▶ Paint It! Or tap a demo to watch Art Bot draw.</div>' +
        '</section>' +
        '<section id="abCodePanel" style="flex:1;min-width:0;display:flex;flex-direction:column;background:#FFFFFF;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;">' +
          '<div style="height:36px;flex:0 0 36px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;background:#F2EADB;border-bottom:2px solid #241C35;">' +
            '<span id="abMission" style="font-weight:800;font-size:13px;color:#241C35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;">🎯 Mission: ' + (MISSIONS[levelNum] || MISSIONS[10]) + '</span>' +
            '<span style="font-size:12px;font-weight:700;color:#5B5170;white-space:nowrap;flex-shrink:0;">Level ' + levelNum + ' of 10</span>' +
          '</div>' +
          '<div id="abBlocklySlot" style="flex:1;min-height:0;position:relative;"></div>' +
        '</section>' +
      '</main>';

    document.body.appendChild(shell);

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
    var squarePending = false;

    // Level 1 mission: once Art Bot has finished painting a square, cheer.
    function finishSquare() {
      squarePending = false;
      document.getElementById('abPrompt').textContent = '🎉 Mission done! That is a perfect square: 4 equal sides and 4 right-angle turns.';
      TP.sfx('win');
      try {
        if (root.ThinkaBlocklyBridge) root.localStorage.setItem('turtle1', root.ThinkaBlocklyBridge.getCode());
      } catch (e) {}
      var pill = document.querySelector('[data-ab-level="1"]');
      if (pill) { pill.style.background = '#1FA463'; pill.style.color = '#FFFFFF'; }
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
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
      var ws = root.BlocklyInterface && root.BlocklyInterface.workspace;
      var ops = runBlocklyToOps(ws);
      clearCanvas();
      if (ops.length <= 2) {
        playTemplate(activeTemplateId, false);
        return;
      }
      opQueue = ops;
      opIdx = 0;
      squarePending = levelNum === 1 && isSquare(ops);
      document.getElementById('abPrompt').textContent = '🎨 Art Bot is painting your blocks!';
      TP.sfx('click');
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
    document.getElementById('abClearBtn').addEventListener('click', clearCanvas);
    document.getElementById('abSaveBtn').addEventListener('click', saveToShowcase);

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
          update: function() {
            if (opIdx < opQueue.length) {
              stepOneOp();
              stepOneOp();
            } else if (squarePending) {
              finishSquare();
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
  function mountLevelOneCoach(levelNum) {
    var TT = root.ThinkaTutorial;
    if (!TT || !TT.blockly || !TT.blockly.ready() || levelNum !== 1) return null;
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
      before: '#abBlocklySlot',
      stripClass: 'tt-coach--inset',
      active: function() { return true; },
      steps: [
        {
          say: 'Tap the purple “Loops” button.',
          place: 'right',
          target: function() { return B.category('Loops'); },
          done: function() { return !!repeatBlock() || !!B.flyoutBlockRect(REPEAT); }
        },
        {
          say: 'Drag “repeat 4 times” into the big space.',
          action: 'drag',
          place: 'right',
          target: function() { return B.flyoutBlockRect(REPEAT); },
          drop: function() { return B.emptySpot(0.12, 0.42); },
          done: function() { return !!repeatBlock(); }
        },
        {
          say: 'Drag “move forward by 100” into the gap inside “repeat 4 times”.',
          action: 'drag',
          target: function() { var m = outside(MOVE); return m ? B.blockRect(m.id) : null; },
          drop: function() { var r = repeatBlock(); return r ? B.dropUnder(r.id, 'DO') : null; },
          done: moveInside
        },
        {
          say: 'Tap the blue “Turtle” button.',
          place: 'right',
          target: function() { return B.category('Turtle'); },
          done: function() { return turnAfterMove() || !!outside(TURN) || !!B.flyoutBlockRect(TURN); }
        },
        {
          say: 'Drag “turn right by 90°” under “move forward”, inside the repeat.',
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
          badge: 'Drag to bin',
          action: 'drag',
          target: function() { return B.blockRect(extra.node.id); },
          drop: function() { var c = B.category('Turtle'); var r = c && c.getBoundingClientRect(); return r ? {x: r.left + 10, y: r.top} : null; }
        };
      },
      run: {target: '#abRunBtn', say: 'Awesome! Now press Paint It! to watch Art Bot draw your square!'},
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
