/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Sky Drone Rescue — Phaser 3 Canvas 2D overhaul of Bird (appengine/bird.html).
 *
 * - Replaces the flat Bird grid with a South African rescue mission across
 *   Drakensberg Peaks, Karoo Valley, and Cape Coast.
 * - Animated Thinka Rescue Drone with spinning rotors, supply crate / mini-bot
 *   pickup, pulsing rescue landing pad, storm clouds, and wind gusts.
 * - Live translucent x/y radar-zone shading parsed directly from the student's
 *   Blockly workspace (x < N, y > N, no-supply conditionals, heading angles).
 * - Preserves all 10 Bird levels, completion storage, and ?phaser=0 fallback.
 * - Signal & Paper palette (jacaranda #8B6CF6 for bumps — NEVER red).
 * - Fits 1366x768 with zero scrolling and zero CDN requests.
 */
(function(root) {
  'use strict';

  var LANDSCAPES = [
    {
      id: 'drakensberg',
      name: 'Drakensberg Peaks',
      badge: '🏔 Drakensberg',
      skyTop: 0xDDF0FE,
      skyMid: 0xEEF7FF,
      skyBot: 0xFBF6EC,
      peakFar: 0x8BA5C4,
      peakNear: 0x4E7A66,
      ground: 0x3B6E52,
      accent: 0x14B8A6,
      accentCss: '#14B8A6'
    },
    {
      id: 'karoo',
      name: 'Karoo Valley',
      badge: '🌅 Karoo Valley',
      skyTop: 0xFFE8C8,
      skyMid: 0xFFF3DE,
      skyBot: 0xFBF6EC,
      peakFar: 0xD69A6C,
      peakNear: 0xB86F45,
      ground: 0xA65D37,
      accent: 0xFF5A1F,
      accentCss: '#FF5A1F'
    },
    {
      id: 'cape',
      name: 'Cape Coast',
      badge: '🌊 Cape Coast',
      skyTop: 0xCBEAFE,
      skyMid: 0xE5F4FF,
      skyBot: 0xD9F4F0,
      peakFar: 0x7A8FA8,
      peakNear: 0x526A85,
      ground: 0x14B8A6,
      accent: 0x3FA9F5,
      accentCss: '#3FA9F5'
    }
  ];

  // Exact 10 Bird levels preserved (coordinates in 0..100, y=0 bottom, y=100 top).
  var LEVELS = [
    {
      level: 1,
      landscape: 'drakensberg',
      title: 'Level 1 · First Rescue Flight',
      mission: ['📦', 'Fly through the crate to the pad'],
      prompt: 'Pick an angle so the drone flies through the supply crate and lands on the green rescue pad.',
      start: {x: 20, y: 20},
      startAngle: 90,
      crate: {x: 50, y: 50},
      pad: {x: 80, y: 80},
      walls: [],
      hints: [
        'Where is the crate? Where is the pad?',
        'The angle picks the way: 0° right →, 90° up ↑.',
        {say: 'The pad is up and to the right. Try an angle between 0° and 90°.', glow: 'heading'}
      ]
    },
    {
      level: 2,
      landscape: 'drakensberg',
      title: 'Level 2 · Crate Before Landing',
      mission: ['📦', 'Grab the crate, then land'],
      prompt: 'Use "has no crate yet": fly right → to the crate first, then fly up ↑ to the pad.',
      start: {x: 20, y: 20},
      startAngle: 0,
      crate: {x: 80, y: 20},
      pad: {x: 80, y: 80},
      walls: [{x0: 0, y0: 50, x1: 60, y1: 50}],
      hints: [
        'Which way is the crate from the start? And the pad from the crate?',
        'An “if … else” can pick one angle before the crate, and one after.',
        {say: 'Before the drone has the crate, it flies right → (0°).', glow: 'crate'}
      ]
    },
    {
      level: 3,
      landscape: 'karoo',
      title: 'Level 3 · Valley Dip',
      mission: ['↘️', 'Dip under the cloud, grab the crate'],
      prompt: 'Dip down and right ↘ under the storm cloud to grab the crate, then climb up and right ↗ to the pad.',
      start: {x: 20, y: 70},
      startAngle: 270,
      crate: {x: 50, y: 20},
      pad: {x: 80, y: 70},
      walls: [{x0: 50, y0: 50, x1: 50, y1: 100}],
      hints: [
        'The crate is down in the valley. Which way first?',
        'Use “has no crate yet” to choose the angle for each part.',
        {say: 'Before the crate, fly down and right ↘. After it, think up.', glow: 'crate'}
      ]
    },
    {
      level: 4,
      landscape: 'karoo',
      title: 'Level 4 · Across Radar (x)',
      mission: ['📡', 'Fly right until x is 80'],
      prompt: 'See the shaded radar zone? Fly right → while x (how far across) is less than 80, then dive down ↓ to the pad.',
      start: {x: 20, y: 80},
      startAngle: 0,
      crate: null,
      pad: {x: 80, y: 20},
      walls: [{x0: 0, y0: 0, x1: 65, y1: 65}],
      hints: [
        'Watch x (how far across). When should the drone stop flying right?',
        'A check like “x < 80” can choose the angle.',
        {say: 'While x is less than 80, fly right → (0°).', glow: 'compare'}
      ]
    },
    {
      level: 5,
      landscape: 'cape',
      title: 'Level 5 · Height Radar (y)',
      mission: ['📡', 'Fly down until y is 20'],
      prompt: 'Fly down ↓ while y (how far up) is more than 20, so you clear the storm ridge. Then turn left ← to the pad.',
      start: {x: 80, y: 80},
      startAngle: 270,
      crate: null,
      pad: {x: 20, y: 20},
      walls: [{x0: 0, y0: 100, x1: 65, y1: 35}],
      hints: [
        'Watch y (how far up). When is it safe to turn?',
        'A y check like “y > 20” can choose the angle.',
        {say: 'While y is more than 20, fly down ↓ (270°).', glow: 'compare'}
      ]
    },
    {
      level: 6,
      landscape: 'drakensberg',
      title: 'Level 6 · Three-Way Radar',
      mission: ['⛈️', 'Grab the crate, climb past the storm'],
      prompt: 'Mix "has no crate yet" with a y (how far up) check: grab the crate, climb past the storm, then land.',
      start: {x: 20, y: 40},
      startAngle: 0,
      crate: {x: 80, y: 20},
      pad: {x: 20, y: 80},
      walls: [{x0: 0, y0: 59, x1: 50, y1: 59}],
      hints: [
        'How many parts does this trip have?',
        'Get the crate, climb, then head for the pad. Each part needs an angle.',
        {say: 'First part: fly to the crate while it has no crate yet.', glow: 'crate'}
      ]
    },
    {
      level: 7,
      landscape: 'karoo',
      title: 'Level 7 · Canyon Switchback',
      mission: ['🏔️', 'Weave through the canyon to the pad'],
      prompt: 'Weave between two storm ridges. Use x (across) and y (up) checks to change direction.',
      start: {x: 80, y: 80},
      startAngle: 180,
      crate: {x: 80, y: 20},
      pad: {x: 20, y: 20},
      walls: [
        {x0: 0, y0: 70, x1: 40, y1: 70},
        {x0: 70, y0: 50, x1: 100, y1: 50}
      ],
      hints: [
        'Where is the crate from the start? Which ridge is in the way?',
        'A check keeps the drone flying one way until it is far enough.',
        {say: 'First, fly down ↓ until the drone is low enough.', glow: 'compare'}
      ]
    },
    {
      level: 8,
      landscape: 'cape',
      title: 'Level 8 · Storm Crosswinds',
      mission: ['🌪️', 'Find a way round four storm walls'],
      prompt: 'Four storm walls! Check x (across) and y (up) together to find a way round them.',
      start: {x: 20, y: 25},
      startAngle: 90,
      crate: {x: 80, y: 25},
      pad: {x: 80, y: 75},
      walls: [
        {x0: 50, y0: 0, x1: 50, y1: 25},
        {x0: 75, y0: 50, x1: 100, y1: 50},
        {x0: 50, y0: 100, x1: 50, y1: 75},
        {x0: 0, y0: 50, x1: 25, y1: 50}
      ],
      hints: [
        'Four storm walls! Where is the gap you can fly through?',
        'Check x and y together to know which part of the trip you are on.',
        {say: 'The gap is near x 50 and y 50. Head there first.', glow: 'and'}
      ]
    },
    {
      level: 9,
      landscape: 'drakensberg',
      title: 'Level 9 · Mountain Corridor',
      mission: ['🔀', 'Use “and” to fly the corridor'],
      prompt: 'Use an "and" block to check two things at once and steer through the mountain corridor.',
      start: {x: 80, y: 70},
      startAngle: 180,
      crate: {x: 20, y: 20},
      pad: {x: 80, y: 20},
      walls: [
        {x0: 0, y0: 69, x1: 31, y1: 100},
        {x0: 40, y0: 50, x1: 71, y1: 0},
        {x0: 80, y0: 50, x1: 100, y1: 50}
      ],
      hints: [
        'Which two things must be true to fly this way?',
        'An “and” block checks two things at once.',
        {say: 'Put an x check and a y check in one “and” block.', glow: 'and'}
      ]
    },
    {
      level: 10,
      landscape: 'cape',
      title: 'Level 10 · Master Coast Rescue',
      mission: ['🏆', 'Rescue the crate and return to base'],
      prompt: 'Fly around the storm hook, grab the crate, and come back to base camp!',
      start: {x: 20, y: 20},
      startAngle: 90,
      crate: {x: 80, y: 50},
      pad: {x: 20, y: 20},
      walls: [
        {x0: 40, y0: 60, x1: 60, y1: 60},
        {x0: 40, y0: 60, x1: 60, y1: 30},
        {x0: 60, y0: 30, x1: 100, y1: 30}
      ],
      hints: [
        'Where is the storm hook? Which way round is clear?',
        'Break the trip into parts: up, across, then down.',
        {say: 'First part: fly up ↑ until you are above the hook.', glow: 'compare'}
      ]
    }
  ];

  var ZONE_PALETTE = [
    {fill: 0x14B8A6, stroke: 0x0F766E, css: '#14B8A6'},
    {fill: 0xFFC233, stroke: 0xB45309, css: '#FFC233'},
    {fill: 0x3FA9F5, stroke: 0x1D4ED8, css: '#3FA9F5'},
    {fill: 0x8B6CF6, stroke: 0x6D28D9, css: '#8B6CF6'}
  ];

  // Sky Drone words for the shared Bird blocks (bird/src/blocks.js reads
  // window.ThinkaBlockWords). Classic Bird (?phaser=0) keeps its worm words.
  if (getQueryParam('phaser') !== '0') {
    root.ThinkaBlockWords = {
      'Bird.noWorm': 'has no crate yet',
      'Bird.noWormTooltip': 'True until the drone picks up the supply crate.',
      'Bird.headingTooltip': 'Fly the drone at this angle: 0° goes right →, 90° goes up ↑, 180° goes left ←, 270° goes down ↓.',
      'Bird.positionTooltip': 'x = how far across the drone is (0 is the left edge, 100 is the right edge). y = how far up it is (0 is the bottom, 100 is the top).'
    };
  }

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

  function getLandscape(id) {
    for (var i = 0; i < LANDSCAPES.length; i++) {
      if (LANDSCAPES[i].id === id) return LANDSCAPES[i];
    }
    return LANDSCAPES[0];
  }

  function getLevelDef(n) {
    return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, (n || 1) - 1))];
  }

  /**
   * Fewest-blocks target per level (one star rule, common/thinka-tutorial.js).
   * Classic Bird has no par, so each is the block count of a short worked
   * solution (the starting "if" block counts; the number inside an x / y
   * check is its own block). build/test_cycle4_stars.js flies every one.
   */
  var DRONE_PAR = {1: 1, 2: 4, 3: 4, 4: 6, 5: 6, 6: 8, 7: 8, 8: 12, 9: 14, 10: 24};

  function parFor(n) {
    return DRONE_PAR[n] || null;
  }

  function blockCount() {
    var b = root.ThinkaBlocklyBridge;
    try { return b && b.blockCount ? b.blockCount() : 0; } catch (e) { return 0; }
  }

  function isLevelCompleted(n) {
    try {
      if (root.localStorage.getItem('bird' + n)) return true;
      var saved = JSON.parse(root.localStorage.getItem('thinkaDroneRescue_v1') || '{}');
      return !!(saved && saved.completed && saved.completed[n]);
    } catch (e) {
      return false;
    }
  }

  function markLevelCompleted(n) {
    try {
      if (!root.localStorage.getItem('bird' + n)) {
        root.localStorage.setItem('bird' + n, '1');
      }
      var saved = JSON.parse(root.localStorage.getItem('thinkaDroneRescue_v1') || '{}');
      saved.completed = saved.completed || {};
      saved.completed[n] = Date.now();
      root.localStorage.setItem('thinkaDroneRescue_v1', JSON.stringify(saved));
    } catch (e) {}
  }

  function distPointToSeg(px, py, w) {
    var a = px - w.x0;
    var b = py - w.y0;
    var c = w.x1 - w.x0;
    var d = w.y1 - w.y0;
    var dot = a * c + b * d;
    var lenSq = c * c + d * d;
    var param = lenSq ? dot / lenSq : -1;
    var cx, cy;
    if (param < 0) { cx = w.x0; cy = w.y0; }
    else if (param > 1) { cx = w.x1; cy = w.y1; }
    else { cx = w.x0 + param * c; cy = w.y0 + param * d; }
    var dx = px - cx;
    var dy = py - cy;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Parse live translucent radar zones from the Blockly workspace.
   * Extracts bird_compare (x < N, x > N, y < N, y > N), bird_noWorm,
   * and associated bird_heading angles from if/else-if branches.
   */
  function parseRadarZones(xmlOrWs) {
    var zones = [];
    var xmlText = '';
    if (typeof xmlOrWs === 'string') {
      xmlText = xmlOrWs;
    } else if (root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.getCode) {
      try { xmlText = root.ThinkaBlocklyBridge.getCode() || ''; } catch (e) {}
    }
    if (!xmlText || xmlText.indexOf('<') === -1) return zones;

    try {
      var doc = new DOMParser().parseFromString(xmlText, 'text/xml');
      function directChild(el, tag, nameAttr) {
        if (!el) return null;
        for (var i = 0; i < el.children.length; i++) {
          var c = el.children[i];
          if (c.tagName.toLowerCase() === tag && (!nameAttr || c.getAttribute('name') === nameAttr)) {
            return c;
          }
        }
        return null;
      }
      function firstBlock(container) {
        return directChild(container, 'block') || directChild(container, 'shadow');
      }
      function fieldVal(block, name) {
        var f = directChild(block, 'field', name);
        return f ? f.textContent : null;
      }
      function findHeadingInStmt(stmtEl) {
        var b = firstBlock(stmtEl);
        while (b) {
          if (b.getAttribute('type') === 'bird_heading') {
            var a = Number(fieldVal(b, 'ANGLE'));
            return isNaN(a) ? 0 : a;
          }
          var nxt = directChild(b, 'next');
          b = firstBlock(nxt);
        }
        return null;
      }
      function extractCond(condBlock, headingAngle, out) {
        if (!condBlock) return;
        var t = condBlock.getAttribute('type');
        if (t === 'bird_compare') {
          var op = fieldVal(condBlock, 'OP') || 'LT';
          var aBlock = firstBlock(directChild(condBlock, 'value', 'A'));
          var bBlock = firstBlock(directChild(condBlock, 'value', 'B'));
          var axis = (aBlock && aBlock.getAttribute('type') === 'bird_position')
            ? String(fieldVal(aBlock, 'XY') || 'X').toUpperCase()
            : null;
          var valRaw = bBlock ? fieldVal(bBlock, 'NUM') : null;
          var val = valRaw !== null ? Number(valRaw) : NaN;
          if (axis && !isNaN(val)) {
            var clamped = Math.max(0, Math.min(100, val));
            out.push({
              kind: 'axis',
              axis: axis,
              op: op,
              value: clamped,
              heading: headingAngle,
              label: axis.toLowerCase() + (op === 'LT' ? ' < ' : ' > ') + clamped +
                (headingAngle !== null ? ' → ' + headingAngle + '°' : '')
            });
          }
        } else if (t === 'bird_noWorm') {
          out.push({
            kind: 'crate',
            heading: headingAngle,
            label: 'No crate yet' + (headingAngle !== null ? ' → ' + headingAngle + '°' : '')
          });
        } else if (t === 'bird_and' || t === 'logic_operation') {
          extractCond(firstBlock(directChild(condBlock, 'value', 'A')), headingAngle, out);
          extractCond(firstBlock(directChild(condBlock, 'value', 'B')), headingAngle, out);
        }
      }

      var allBlocks = doc.getElementsByTagName('block');
      for (var i = 0; i < allBlocks.length; i++) {
        var b = allBlocks[i];
        var bt = b.getAttribute('type');
        if (bt === 'bird_ifElse') {
          var condVal = directChild(b, 'value', 'CONDITION');
          var doStmt0 = directChild(b, 'statement', 'DO');
          if (condVal) extractCond(firstBlock(condVal), findHeadingInStmt(doStmt0), zones);
          var elseStmt0 = directChild(b, 'statement', 'ELSE');
          if (elseStmt0) {
            var eAng0 = findHeadingInStmt(elseStmt0);
            if (eAng0 !== null) zones.push({kind: 'else', heading: eAng0, label: 'Else → ' + eAng0 + '°'});
          }
        } else if (bt === 'controls_if') {
          for (var k = 0; k < 6; k++) {
            var ifVal = directChild(b, 'value', 'IF' + k);
            if (!ifVal) break;
            var doStmt = directChild(b, 'statement', 'DO' + k);
            var ang = findHeadingInStmt(doStmt);
            extractCond(firstBlock(ifVal), ang, zones);
          }
          var elseStmt = directChild(b, 'statement', 'ELSE');
          if (elseStmt) {
            var eAng = findHeadingInStmt(elseStmt);
            if (eAng !== null) {
              zones.push({kind: 'else', heading: eAng, label: 'Else → ' + eAng + '°'});
            }
          }
        }
      }
      if (zones.length === 0) {
        for (var j = 0; j < allBlocks.length; j++) {
          if (allBlocks[j].getAttribute('type') === 'bird_heading') {
            var h = Number(fieldVal(allBlocks[j], 'ANGLE'));
            if (!isNaN(h)) {
              zones.push({kind: 'heading', heading: h, label: 'Fly at ' + h + '°'});
              break;
            }
          }
        }
      }
    } catch (e) {}
    return zones;
  }

  /**
   * Evaluate the student's Blockly program for a single tick at (x, y, hasCrate).
   * Returns heading angle in degrees (0=East, 90=North, 180=West, 270=South).
   */
  function evalWorkspaceStep(_ws, x, y, hasCrate, fallbackAngle, info) {
    try {
      // The code keeps its 'block_id_…' arguments, so we learn which
      // "fly at angle" block steered this tick (live run highlight).
      var code = info && info.code != null ? info.code :
          (root.ThinkaBlocklyJsIds ? root.ThinkaBlocklyJsIds() : (root.ThinkaBlocklyJs ? root.ThinkaBlocklyJs() : ''));
      if (!code || !code.trim()) return fallbackAngle;
      var chosen = fallbackAngle;
      var fn = info && info.fn ? info.fn : new Function('heading', 'noWorm', 'getX', 'getY', code);
      if (info) info.fn = fn;
      fn(
        function(a, id) {
          chosen = Number(a);
          if (info) info.id = id ? String(id).replace(/^block_id_/, '') : null;
        },
        function() { return !hasCrate; },
        function() { return x; },
        function() { return y; }
      );
      return isNaN(chosen) ? fallbackAngle : chosen;
    } catch (e) {
      return fallbackAngle;
    }
  }

  function simulateFlight(ws, levelDef) {
    var x = levelDef.start.x;
    var y = levelDef.start.y;
    var ang = levelDef.startAngle;
    var hasCrate = !levelDef.crate;
    var frames = [{x: x, y: y, angle: ang, hasCrate: hasCrate, event: null}];
    var outcome = 'timeout';
    var STEP = 1.6;
    var MAX_STEPS = 140;
    var info = {code: root.ThinkaBlocklyJsIds ? root.ThinkaBlocklyJsIds() : null, fn: null, id: null};
    var edge = false;

    for (var s = 0; s < MAX_STEPS; s++) {
      info.id = null;
      ang = evalWorkspaceStep(ws, x, y, hasCrate, ang, info);
      var stepId = info.id;
      var rad = ang * Math.PI / 180;
      x += Math.cos(rad) * STEP;
      y += Math.sin(rad) * STEP;

      var ev = null;
      // Check bounds
      if (x < 3 || x > 97 || y < 3 || y > 97) {
        x = Math.max(3, Math.min(97, x));
        y = Math.max(3, Math.min(97, y));
        frames.push({x: x, y: y, angle: ang, hasCrate: hasCrate, event: 'bump', id: stepId});
        outcome = 'bump';
        edge = true;
        break;
      }

      // Check storm/mountain walls
      var hitWall = false;
      for (var w = 0; w < levelDef.walls.length; w++) {
        if (distPointToSeg(x, y, levelDef.walls[w]) < 4.5) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) {
        frames.push({x: x, y: y, angle: ang, hasCrate: hasCrate, event: 'bump', id: stepId});
        outcome = 'bump';
        break;
      }

      // Check supply crate pickup
      if (!hasCrate && levelDef.crate) {
        var dc = Math.hypot(x - levelDef.crate.x, y - levelDef.crate.y);
        if (dc < 8.5) {
          hasCrate = true;
          ev = 'crate';
        }
      }

      // Check rescue pad landing
      if (hasCrate) {
        var dp = Math.hypot(x - levelDef.pad.x, y - levelDef.pad.y);
        if (dp < 8.5) {
          frames.push({x: levelDef.pad.x, y: levelDef.pad.y, angle: ang, hasCrate: true, event: 'win', id: stepId});
          outcome = 'win';
          break;
        }
      }

      frames.push({x: x, y: y, angle: ang, hasCrate: hasCrate, event: ev, id: stepId});
    }

    var last = frames[frames.length - 1];
    return {frames: frames, outcome: outcome, edge: edge, hasCrate: !!(last && last.hasCrate),
      lastId: (function() {
        for (var i = frames.length - 1; i >= 0; i--) if (frames[i].id) return frames[i].id;
        return null;
      })()};
  }

  function mountSkyDrone() {
    if (getQueryParam('phaser') === '0') return;
    if (!root.ThinkaPhaser) return;

    var blocklyDiv = document.getElementById('blockly');
    if (!blocklyDiv) return;

    var TP = root.ThinkaPhaser;
    var levelNum = currentLevelNum();
    var activeLevel = getLevelDef(levelNum);
    var activeLandscape = getLandscape(activeLevel.landscape);

    // Hide classic Bird chrome cleanly while keeping #blockly live
    Array.prototype.forEach.call(document.body.children, function(el) {
      if (el.id !== 'dronePhaserShell') {
        el.style.display = 'none';
      }
    });

    document.documentElement.style.cssText = 'height:100%;overflow:hidden;';
    document.body.style.cssText = 'margin:0;padding:0;height:100vh;overflow:hidden;background:#FBF6EC;color:#241C35;font-family:"Andika","Thinka Nunito","Segoe UI",system-ui,sans-serif;';

    // Level pills keep ?lang= so a translated session stays translated.
    function levelHref(n) {
      var m = /[?&]lang=([^&#]*)/.exec(location.search);
      return '?level=' + n + (m && m[1] ? '&lang=' + m[1] : '');
    }

    var shell = document.createElement('div');
    shell.id = 'dronePhaserShell';
    shell.style.cssText = 'display:flex;flex-direction:column;width:100vw;height:100vh;overflow:hidden;background:#FBF6EC;';

    var levelPillsHtml = LEVELS.map(function(lv) {
      var isCur = lv.level === levelNum;
      var done = isLevelCompleted(lv.level);
      var bg = isCur ? '#FF5A1F' : (done ? '#1FA463' : '#FFFFFF');
      var fg = (isCur || done) ? '#FFFFFF' : '#241C35';
      return '<a href="' + levelHref(lv.level) + '" data-dr-level="' + lv.level + '" ' +
        'style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:999px;border:2px solid #241C35;background:' + bg + ';color:' + fg + ';font-weight:800;font-size:14px;text-decoration:none;">' +
        lv.level + '</a>';
    }).join('');

    var landBtnsHtml = LANDSCAPES.map(function(l) {
      var on = l.id === activeLandscape.id;
      return '<button type="button" class="tk-p-white" data-dr-land="' + l.id + '" ' +
        'style="height:32px;padding:0 10px;border-radius:999px;border:2px solid #241C35;background:' + (on ? l.accentCss : '#FFFFFF') + ';color:' + (on ? '#FFFFFF' : '#241C35') + ';font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap;">' +
        l.badge + '</button>';
    }).join('');

    shell.innerHTML = '<style>#dronePhaserShell button:not(.tt-run):not([data-tt-action]) { font-family: inherit !important; background-image: none !important; box-shadow: none !important; min-height: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }#dronePhaserShell button.tk-p-white { background: #FFFFFF !important; color: #241C35 !important; }#dronePhaserShell button.tk-p-ember { background: #FF5A1F !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#dronePhaserShell button.tk-p-fyn { background: #1FA463 !important; color: #FFFFFF !important; box-shadow: 0 3px 0 #241C35 !important; }#dronePhaserShell button.tk-p-teal { background: #14B8A6 !important; color: #241C35 !important; }#dronePhaserShell button.tk-p-sun { background: #FFF3CC !important; color: #241C35 !important; }#dronePhaserShell button.tk-p-dark { background: #1B1530 !important; color: #14B8A6 !important; }#dronePhaserShell #blockly, #dronePhaserShell #editor { visibility: visible !important; opacity: 1 !important; display: block !important; }</style>' +
      '<header style="height:54px;flex:0 0 54px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;background:#FFFFFF;border-bottom:2px solid #241C35;box-sizing:border-box;">' +
        '<div style="display:flex;align-items:center;gap:10px;min-width:0;">' +
          '<a href="games.html" style="display:inline-flex;align-items:center;height:34px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#FBF6EC;color:#241C35;font-weight:800;font-size:14px;text-decoration:none;white-space:nowrap;">← Games</a>' +
          '<span style="font-family:Bricolage Grotesque,Thinka Nunito,sans-serif;font-weight:800;font-size:18px;color:#241C35;white-space:nowrap;">🚁 Sky Drone Rescue</span>' +
          '<div style="display:flex;align-items:center;gap:4px;" id="drLevelPills">' + levelPillsHtml + '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:6px;">' +
          landBtnsHtml +
        '</div>' +
      '</header>' +
      '<main style="flex:1;min-height:0;display:flex;gap:12px;padding:10px 14px;box-sizing:border-box;overflow:hidden;">' +
        '<section style="flex:0 0 544px;display:flex;flex-direction:column;gap:8px;min-height:0;">' +
          '<div id="drLevelCard" hidden style="background:#FFFFFF;border:2px solid #241C35;border-radius:14px;padding:8px 12px;box-shadow:0 3px 0 #241C35;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
              '<strong id="drLevelTitle" style="font-family:Bricolage Grotesque,sans-serif;font-size:16px;color:#241C35;">' + activeLevel.title + '</strong>' +
              '<span id="drRadarBadge" style="padding:2px 8px;border-radius:999px;background:#DDF0FE;border:1.5px solid #241C35;font-size:14px;font-weight:800;color:#241C35;white-space:nowrap;">📡 Radar Live</span>' +
            '</div>' +
            '<p id="drPrompt" style="margin:3px 0 0;font-size:14px;line-height:1.3;color:#5B5170;">' + activeLevel.prompt + '</p>' +
            '<p id="drSteerKey" style="margin:4px 0 0;font-size:14px;font-weight:800;color:#241C35;white-space:nowrap;">🧭 Angles: 0° right → · 90° up ↑ · 180° left ← · 270° down ↓</p>' +
          '</div>' +
          '<div id="dronePhaserStage" style="flex:1;min-height:0;background:#DDF0FE;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;position:relative;"></div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;height:56px;flex:0 0 56px;">' +
            '<div style="display:flex;align-items:center;gap:6px;">' +
              '<button type="button" id="drRunBtn" class="tt-run tt-run--go" style="margin:0;min-height:50px;padding:0 16px 0 10px;font-size:17px;cursor:pointer;">Launch Drone</button>' +
              '<button type="button" id="drResetBtn" class="tk-p-white" style="white-space:nowrap;height:44px;padding:0 10px;border-radius:12px;border:2px solid #241C35;background:#FFFFFF;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;">↺ Reset</button>' +
              '<button type="button" id="drHintBtn" class="tk-p-sun" style="white-space:nowrap;height:44px;padding:0 10px;border-radius:12px;border:2px solid #241C35;background:#FFF3CC;color:#241C35;font-weight:800;font-size:14px;cursor:pointer;">💡 Hint</button>' +
            '</div>' +
            '<div id="drTelemetry" style="flex-shrink:0;display:flex;align-items:center;gap:6px;font-size:14px;font-weight:800;color:#241C35;">' +
              '<span id="drChipPos" style="white-space:nowrap;padding:4px 6px;border-radius:8px;background:#FFFFFF;border:1.5px solid #241C35;">x 20 · y 20</span>' +
              '<span id="drChipZones" title="Radar zones on the map" style="white-space:nowrap;padding:4px 6px;border-radius:8px;background:#DAF5E6;border:1.5px solid #241C35;">0 zones</span>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section id="drCodePanel" style="flex:1;min-width:0;display:flex;flex-direction:column;background:#FFFFFF;border:2px solid #241C35;border-radius:16px;overflow:hidden;box-shadow:0 4px 0 #241C35;">' +
          '<div id="drCodeHead" hidden style="height:36px;flex:0 0 36px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;background:#F2EADB;border-bottom:2px solid #241C35;">' +
            '<span style="font-weight:800;font-size:14px;color:#241C35;">🧩 Flight blocks</span>' +
            '<span id="drZoneSummary" style="font-size:14px;font-weight:700;color:#5B5170;">Ready</span>' +
          '</div>' +
          '<div id="drBlocklySlot" style="flex:1;min-height:0;position:relative;"></div>' +
        '</section>' +
      '</main>';

    document.body.appendChild(shell);
    // Angles as a picture on the map (Cycle 11), not a sentence in the panel.
    var stageHost = document.getElementById('dronePhaserStage');
    if (stageHost) {
      var compass = document.createElement('div');
      compass.className = 'dr-compass';
      compass.setAttribute('role', 'img');
      compass.setAttribute('aria-label', 'Angles: 0 degrees right, 90 up, 180 left, 270 down');
      compass.innerHTML = '<span class="dr-c-n">90°<b>↑</b></span><span class="dr-c-e"><b>→</b>0°</span>' +
          '<span class="dr-c-s"><b>↓</b>270°</span><span class="dr-c-w">180°<b>←</b></span><i></i>';
      stageHost.appendChild(compass);
    }
    // One-line mission (Cycle 6) before Phaser measures the map, so the map fits below it.
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) {
      root.ThinkaTutorial.missionLine(activeLevel.mission[0], activeLevel.mission[1], {into: '#drLevelCard', desc: '#drPrompt', id: 'drone'});
    }

    var blocklySlot = document.getElementById('drBlocklySlot');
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

    // Phaser 3 Canvas 2D stage
    var STAGE_W = 540;
    var STAGE_H = 510;
    var PAD = 34;
    var MAP_W = STAGE_W - PAD * 2;
    var MAP_H = STAGE_H - PAD * 2;

    function toPxX(gx) { return PAD + (gx / 100) * MAP_W; }
    function toPxY(gy) { return PAD + (1 - gy / 100) * MAP_H; }

    var ready = false;
    var running = false;
    var droneState = {
      x: activeLevel.start.x,
      y: activeLevel.start.y,
      angle: activeLevel.startAngle,
      hasCrate: !activeLevel.crate,
      won: false,
      bumped: false
    };
    var liveZones = [];
    var flightFrames = [];
    var flightIdx = 0;
    var trailPts = [];
    var windStreaks = [];
    for (var wi = 0; wi < 8; wi++) {
      windStreaks.push({
        x: Math.random() * STAGE_W,
        y: 30 + Math.random() * (STAGE_H - 60),
        len: 28 + Math.random() * 44,
        spd: 0.4 + Math.random() * 0.7
      });
    }

    var bgGfx, radarGfx, worldGfx, trailGfx, fxGfx, droneContainer;
    var zoneLabels = [];
    var sceneRef = null;
    var rotorPhase = 0;
    var pulsePhase = 0;
    var bumpRipple = 0;

    function refreshRadarZones() {
      var ws = root.BlocklyInterface && root.BlocklyInterface.workspace;
      liveZones = parseRadarZones(ws);
      var axisZones = liveZones.filter(function(z) { return z.kind === 'axis'; });
      document.getElementById('drChipZones').textContent =
        '📡 ' + liveZones.length + (liveZones.length === 1 ? ' zone' : ' zones');
      document.getElementById('drZoneSummary').textContent =
        axisZones.length > 0
          ? axisZones.map(function(z) { return z.label; }).join(' · ')
          : (liveZones.length > 0 ? liveZones[0].label : 'Add a "fly at angle" block');
      drawRadarLayer();
    }

    function clearZoneLabels() {
      zoneLabels.forEach(function(t) { if (t && t.destroy) t.destroy(); });
      zoneLabels = [];
    }

    function drawBackground() {
      if (!bgGfx || !sceneRef) return;
      bgGfx.clear();
      var L = activeLandscape;
      // Sky bands
      bgGfx.fillStyle(L.skyTop, 1);
      bgGfx.fillRect(0, 0, STAGE_W, STAGE_H * 0.38);
      bgGfx.fillStyle(L.skyMid, 1);
      bgGfx.fillRect(0, STAGE_H * 0.38, STAGE_W, STAGE_H * 0.34);
      bgGfx.fillStyle(L.skyBot, 1);
      bgGfx.fillRect(0, STAGE_H * 0.72, STAGE_W, STAGE_H * 0.28);

      // Sun disc
      bgGfx.fillStyle(0xFFC233, 0.35);
      bgGfx.fillCircle(STAGE_W - 76, 68, 36);
      bgGfx.fillStyle(0xFFC233, 0.85);
      bgGfx.fillCircle(STAGE_W - 76, 68, 20);

      // Far SA peaks / mesas / Table Mountain
      bgGfx.fillStyle(L.peakFar, 0.45);
      bgGfx.beginPath();
      bgGfx.moveTo(0, STAGE_H);
      if (L.id === 'cape') {
        bgGfx.lineTo(0, STAGE_H - 130);
        bgGfx.lineTo(130, STAGE_H - 170);
        bgGfx.lineTo(310, STAGE_H - 170);
        bgGfx.lineTo(390, STAGE_H - 125);
        bgGfx.lineTo(STAGE_W, STAGE_H - 140);
      } else if (L.id === 'karoo') {
        bgGfx.lineTo(0, STAGE_H - 120);
        bgGfx.lineTo(90, STAGE_H - 155);
        bgGfx.lineTo(200, STAGE_H - 155);
        bgGfx.lineTo(260, STAGE_H - 115);
        bgGfx.lineTo(380, STAGE_H - 145);
        bgGfx.lineTo(470, STAGE_H - 145);
        bgGfx.lineTo(STAGE_W, STAGE_H - 110);
      } else {
        bgGfx.lineTo(0, STAGE_H - 130);
        bgGfx.lineTo(95, STAGE_H - 210);
        bgGfx.lineTo(190, STAGE_H - 145);
        bgGfx.lineTo(310, STAGE_H - 225);
        bgGfx.lineTo(430, STAGE_H - 150);
        bgGfx.lineTo(STAGE_W, STAGE_H - 185);
      }
      bgGfx.lineTo(STAGE_W, STAGE_H);
      bgGfx.closePath();
      bgGfx.fillPath();

      // Near valley hills
      bgGfx.fillStyle(L.peakNear, 0.35);
      bgGfx.beginPath();
      bgGfx.moveTo(0, STAGE_H);
      bgGfx.lineTo(0, STAGE_H - 72);
      bgGfx.lineTo(140, STAGE_H - 102);
      bgGfx.lineTo(290, STAGE_H - 76);
      bgGfx.lineTo(440, STAGE_H - 108);
      bgGfx.lineTo(STAGE_W, STAGE_H - 78);
      bgGfx.lineTo(STAGE_W, STAGE_H);
      bgGfx.closePath();
      bgGfx.fillPath();

      // Coordinate map frame & subtle 0..100 grid
      bgGfx.lineStyle(1, 0x241C35, 0.14);
      for (var g = 0; g <= 100; g += 20) {
        var gx = toPxX(g);
        var gy = toPxY(g);
        bgGfx.lineBetween(gx, PAD, gx, PAD + MAP_H);
        bgGfx.lineBetween(PAD, gy, PAD + MAP_W, gy);
      }
      bgGfx.lineStyle(2, 0x241C35, 0.45);
      bgGfx.strokeRect(PAD, PAD, MAP_W, MAP_H);
    }

    function drawRadarLayer() {
      if (!radarGfx || !sceneRef) return;
      radarGfx.clear();
      clearZoneLabels();

      var axisIdx = 0;
      for (var i = 0; i < liveZones.length; i++) {
        var z = liveZones[i];
        var col = ZONE_PALETTE[axisIdx % ZONE_PALETTE.length];
        if (z.kind === 'axis') {
          axisIdx++;
          var rx = PAD, ry = PAD, rw = MAP_W, rh = MAP_H;
          if (z.axis === 'X') {
            var bx = toPxX(z.value);
            if (z.op === 'LT') { rx = PAD; rw = Math.max(2, bx - PAD); }
            else { rx = bx; rw = Math.max(2, PAD + MAP_W - bx); }
            radarGfx.fillStyle(col.fill, 0.22);
            radarGfx.fillRect(rx, ry, rw, rh);
            // Dashed boundary line
            radarGfx.lineStyle(2.5, col.stroke, 0.85);
            for (var dy = PAD; dy < PAD + MAP_H; dy += 14) {
              radarGfx.lineBetween(bx, dy, bx, Math.min(PAD + MAP_H, dy + 8));
            }
            var lblX = sceneRef.add.text(
              Math.max(PAD + 8, Math.min(PAD + MAP_W - 115, rx + 8)),
              PAD + 8 + (axisIdx - 1) * 24,
              '📡 ' + z.label,
              {
                fontFamily: '"Andika","Thinka Nunito",sans-serif',
                fontSize: '14px',
                fontStyle: 'bold',
                color: '#241C35',
                backgroundColor: '#FFFFFF',
                padding: {x: 6, y: 3}
              }
            ).setDepth(15);
            zoneLabels.push(lblX);
          } else {
            var by = toPxY(z.value);
            if (z.op === 'LT') { ry = by; rh = Math.max(2, PAD + MAP_H - by); }
            else { ry = PAD; rh = Math.max(2, by - PAD); }
            radarGfx.fillStyle(col.fill, 0.22);
            radarGfx.fillRect(rx, ry, rw, rh);
            radarGfx.lineStyle(2.5, col.stroke, 0.85);
            for (var dx = PAD; dx < PAD + MAP_W; dx += 14) {
              radarGfx.lineBetween(dx, by, Math.min(PAD + MAP_W, dx + 8), by);
            }
            var lblY = sceneRef.add.text(
              PAD + 8,
              Math.max(PAD + 8, Math.min(PAD + MAP_H - 26, ry + 8)),
              '📡 ' + z.label,
              {
                fontFamily: '"Andika","Thinka Nunito",sans-serif',
                fontSize: '14px',
                fontStyle: 'bold',
                color: '#241C35',
                backgroundColor: '#FFFFFF',
                padding: {x: 6, y: 3}
              }
            ).setDepth(15);
            zoneLabels.push(lblY);
          }
        }
      }

      // Always draw a crisp translucent radar heading cone from the drone
      var headingDeg = droneState.angle;
      for (var j = 0; j < liveZones.length; j++) {
        if (liveZones[j].heading !== null && liveZones[j].heading !== undefined) {
          headingDeg = liveZones[j].heading;
          break;
        }
      }
      var cx = toPxX(droneState.x);
      var cy = toPxY(droneState.y);
      var rad = -headingDeg * Math.PI / 180;
      radarGfx.fillStyle(0x14B8A6, 0.14);
      radarGfx.beginPath();
      radarGfx.moveTo(cx, cy);
      radarGfx.arc(cx, cy, 88, rad - 0.28, rad + 0.28, false);
      radarGfx.closePath();
      radarGfx.fillPath();
      radarGfx.lineStyle(2, 0xFF5A1F, 0.7);
      radarGfx.lineBetween(cx, cy, cx + Math.cos(rad) * 76, cy + Math.sin(rad) * 76);
    }

    function drawWorldObjects() {
      if (!worldGfx) return;
      worldGfx.clear();

      // Storm cloud / mountain ridge barriers for each wall
      for (var w = 0; w < activeLevel.walls.length; w++) {
        var seg = activeLevel.walls[w];
        var x0 = toPxX(seg.x0), y0 = toPxY(seg.y0);
        var x1 = toPxX(seg.x1), y1 = toPxY(seg.y1);
        var dist = Math.hypot(x1 - x0, y1 - y0);
        var puffs = Math.max(4, Math.ceil(dist / 20));
        // Storm core line
        worldGfx.lineStyle(18, 0x3A2F5E, 0.85);
        worldGfx.lineBetween(x0, y0, x1, y1);
        for (var p = 0; p <= puffs; p++) {
          var t = p / puffs;
          var px = x0 + (x1 - x0) * t;
          var py = y0 + (y1 - y0) * t + Math.sin(pulsePhase * 2 + p) * 2;
          worldGfx.fillStyle(0x5B5170, 0.92);
          worldGfx.fillCircle(px, py, 12);
          worldGfx.fillStyle(0x8B6CF6, 0.38);
          worldGfx.fillCircle(px - 3, py - 4, 7);
        }
      }

      // Pulsing Rescue Landing Pad (Fynbos green)
      var padX = toPxX(activeLevel.pad.x);
      var padY = toPxY(activeLevel.pad.y);
      var pulse = 22 + Math.sin(pulsePhase * 3.5) * 5;
      worldGfx.fillStyle(0x1FA463, 0.22);
      worldGfx.fillCircle(padX, padY, pulse + 8);
      worldGfx.fillStyle(0x1FA463, 0.95);
      worldGfx.fillCircle(padX, padY, 20);
      worldGfx.lineStyle(3, 0x241C35, 1);
      worldGfx.strokeCircle(padX, padY, 20);
      worldGfx.lineStyle(3, 0xFFFFFF, 1);
      // H helipad mark
      worldGfx.lineBetween(padX - 6, padY - 7, padX - 6, padY + 7);
      worldGfx.lineBetween(padX + 6, padY - 7, padX + 6, padY + 7);
      worldGfx.lineBetween(padX - 6, padY, padX + 6, padY);

      // Supply Crate (Sun yellow + Ember strap) if not yet collected
      if (activeLevel.crate && !droneState.hasCrate) {
        var cx = toPxX(activeLevel.crate.x);
        var cy = toPxY(activeLevel.crate.y) + Math.sin(pulsePhase * 4) * 3;
        worldGfx.fillStyle(0xFFC233, 0.28);
        worldGfx.fillCircle(cx, cy, 22);
        worldGfx.fillStyle(0xFFC233, 1);
        worldGfx.fillRoundedRect(cx - 13, cy - 11, 26, 22, 5);
        worldGfx.lineStyle(2.5, 0x241C35, 1);
        worldGfx.strokeRoundedRect(cx - 13, cy - 11, 26, 22, 5);
        worldGfx.fillStyle(0xFF5A1F, 1);
        worldGfx.fillRect(cx - 3, cy - 11, 6, 22);
        worldGfx.fillRect(cx - 13, cy - 3, 26, 6);
      }
    }

    function drawDrone(gfx) {
      gfx.clear();
      var dx = toPxX(droneState.x);
      var dy = toPxY(droneState.y);

      // Flight trail
      if (trailPts.length > 1) {
        gfx.lineStyle(3, 0xFF5A1F, 0.55);
        gfx.beginPath();
        gfx.moveTo(toPxX(trailPts[0].x), toPxY(trailPts[0].y));
        for (var i = 1; i < trailPts.length; i++) {
          gfx.lineTo(toPxX(trailPts[i].x), toPxY(trailPts[i].y));
        }
        gfx.strokePath();
      }

      // Wind gusts
      gfx.lineStyle(1.5, 0xFFFFFF, 0.55);
      for (var w = 0; w < windStreaks.length; w++) {
        var ws = windStreaks[w];
        gfx.lineBetween(ws.x, ws.y, ws.x + ws.len, ws.y);
      }

      // Gentle jacaranda bounce-back ripple on storm bump (NEVER red)
      if (bumpRipple > 0) {
        gfx.lineStyle(4, 0x8B6CF6, bumpRipple);
        gfx.strokeCircle(dx, dy, 20 + (1 - bumpRipple) * 34);
      }

      // Drone arms
      gfx.lineStyle(3.5, 0x241C35, 1);
      gfx.lineBetween(dx - 16, dy - 12, dx + 16, dy + 12);
      gfx.lineBetween(dx - 16, dy + 12, dx + 16, dy - 12);

      // 4 Spinning rotors
      var rotors = [
        {x: dx - 16, y: dy - 12},
        {x: dx + 16, y: dy - 12},
        {x: dx - 16, y: dy + 12},
        {x: dx + 16, y: dy + 12}
      ];
      for (var r = 0; r < rotors.length; r++) {
        var rx = rotors[r].x, ry = rotors[r].y;
        gfx.fillStyle(0x14B8A6, 0.25);
        gfx.fillCircle(rx, ry, 9);
        var a = rotorPhase + r * 1.1;
        gfx.lineStyle(2.5, 0x241C35, 0.9);
        gfx.lineBetween(rx - Math.cos(a) * 8, ry - Math.sin(a) * 3, rx + Math.cos(a) * 8, ry + Math.sin(a) * 3);
      }

      // Drone body
      gfx.fillStyle(0xFF5A1F, 1);
      gfx.fillRoundedRect(dx - 12, dy - 9, 24, 18, 7);
      gfx.lineStyle(2.5, 0x241C35, 1);
      gfx.strokeRoundedRect(dx - 12, dy - 9, 24, 18, 7);
      // Visor eyes
      gfx.fillStyle(0xDDF0FE, 1);
      gfx.fillRoundedRect(dx - 7, dy - 4, 14, 6, 3);
      gfx.fillStyle(0x241C35, 1);
      gfx.fillCircle(dx - 3, dy - 1, 1.8);
      gfx.fillCircle(dx + 3, dy - 1, 1.8);

      // Carried supply crate indicator
      if (activeLevel.crate && droneState.hasCrate) {
        gfx.fillStyle(0xFFC233, 1);
        gfx.fillRoundedRect(dx - 6, dy + 10, 12, 9, 2);
        gfx.lineStyle(1.5, 0x241C35, 1);
        gfx.strokeRoundedRect(dx - 6, dy + 10, 12, 9, 2);
      }
    }

    function resetDrone() {
      running = false;
      flightFrames = [];
      flightIdx = 0;
      bumpRipple = 0;
      droneState = {
        x: activeLevel.start.x,
        y: activeLevel.start.y,
        angle: activeLevel.startAngle,
        hasCrate: !activeLevel.crate,
        won: false,
        bumped: false
      };
      trailPts = [{x: droneState.x, y: droneState.y}];
      document.getElementById('drChipPos').textContent =
        'x ' + Math.round(droneState.x) + ' · y ' + Math.round(droneState.y);
      document.getElementById('drPrompt').textContent = activeLevel.prompt;
      if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) {
        root.ThinkaTutorial.missionLine(activeLevel.mission[0], activeLevel.mission[1], {into: '#drLevelCard', desc: '#drPrompt', id: 'drone'});
      }
      refreshRadarZones();
    }

    var lastSim = null;
    var lastStepId = null;

    function launchDrone() {
      var TT = root.ThinkaTutorial;
      if (TT && TT.cancelAutoAdvance) {
        TT.cancelAutoAdvance();
        TT.clearRunHighlights();
      }
      resetDrone();
      var ws = root.BlocklyInterface && root.BlocklyInterface.workspace;
      var sim = simulateFlight(ws, activeLevel);
      if (TT && TT.noteRun) TT.noteRun(sim.outcome === 'win', levelNum);
      lastSim = sim;
      lastStepId = null;
      if (TT && TT.blockly && TT.blockly.tagProgram) TT.blockly.tagProgram();
      flightFrames = sim.frames;
      flightIdx = 0;
      running = true;
      TP.sfx('click');
    }

    /** Light up the "fly at angle" block that is steering the drone now. */
    function showStep(id) {
      var TT = root.ThinkaTutorial;
      if (!id || id === lastStepId || !TT || !TT.blockly) return;
      lastStepId = id;
      TT.blockly.runStep(id, '#drBlocklySlot');
    }

    /** Plain words: why the flight missed and what to try next. */
    function nudgeFor(sim) {
      var angles = 'Check the angle on the purple block: 0° is right →, 90° is up ↑, 180° is left ←, 270° is down ↓.';
      if (sim.outcome === 'bump') {
        return {message: sim.edge ? 'Bump! The drone flew into the edge of the map.' : 'Bump! The drone flew into a storm cloud.',
          tip: angles};
      }
      if (activeLevel.crate && !sim.hasCrate) {
        return {message: 'The drone missed the supply crate.',
          tip: 'Point the drone at the crate first, then fly to the green pad.'};
      }
      return {message: 'The drone has the crate, but it missed the green pad.',
        tip: 'After the crate, change the angle so the drone points at the pad.'};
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

    function endFlight(outcome) {
      var TT = root.ThinkaTutorial;
      if (!TT || !TT.showWinAutoAdvance) return;
      if (outcome === 'win') {
        TT.clearRunHighlights();
        var last = levelNum >= LEVELS.length;
        TT.showWinAutoAdvance({
          level: levelNum, nextLevel: last ? null : levelNum + 1, isFinal: last,
          blocks: blockCount(), par: parFor(levelNum), app: 'drone',
          cheer: last ? 'You mastered all 10 Sky Drone rescues!' : 'Rescue complete! You solved Level ' + levelNum + '!',
          onNext: last ? null : function() { location.href = nextLevelUrl(levelNum + 1); }
        });
        return;
      }
      var sim = lastSim || {outcome: outcome};
      if (TT.blockly) TT.blockly.highlight(null);
      TT.setRunningStep(null);
      var nd = nudgeFor(sim);
      TT.showFailureNudge({stepEl: TT.blockly ? TT.blockly.svg(sim.lastId) : null,
        container: '#drBlocklySlot', message: nd.message, tip: nd.tip});
    }

    function setLandscape(id) {
      activeLandscape = getLandscape(id);
      document.querySelectorAll('[data-dr-land]').forEach(function(btn) {
        var isCur = btn.getAttribute('data-dr-land') === activeLandscape.id;
        btn.className = isCur ? 'tk-p-teal' : 'tk-p-white';
      });
      drawBackground();
    }

    document.querySelectorAll('[data-dr-land]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        setLandscape(btn.getAttribute('data-dr-land'));
      });
    });
    document.getElementById('drRunBtn').addEventListener('click', launchDrone);
    mountLevelOneCoach(levelNum);
    document.getElementById('drResetBtn').addEventListener('click', function() {
      if (root.ThinkaTutorial && root.ThinkaTutorial.clearRunHighlights) root.ThinkaTutorial.clearRunHighlights();
      resetDrone();
    });
    // Three-step hints (Cycle 5): a question, the idea, then a glow on the
    // useful flight block. Never the whole flight plan.
    if (root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      root.ThinkaTutorial.hintButton({button: '#drHintBtn',
        level: function() { return activeLevel.level; },
        hints: function() { return activeLevel.hints; },
        glowFor: function(key) {
          var f = DRONE_GLOW[key];
          return f ? function() {
            var TT = root.ThinkaTutorial;
            return TT && TT.blockly ? TT.blockly.flyoutSvg(f[0], f[1] || null) : null;
          } : null;
        }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#drHintBtn',
        level: function() { return activeLevel.level; },
        howTo: {title: 'How to play Sky Drone', steps: [
          {icon: '👆', text: 'Drag flight blocks into the space on the right.'},
          {icon: '🔢', text: 'Snap them together, top to bottom.'},
          {icon: '▶️', text: 'Press Launch Drone and watch it fly!'}
        ]}});
    }

    TP.load(function() {
      var stageEl = document.getElementById('dronePhaserStage');
      var handle = TP.mount(stageEl, {
        width: STAGE_W,
        height: STAGE_H,
        backgroundColor: '#DDF0FE',
        scene: {
          create: function() {
            sceneRef = this;
            bgGfx = this.add.graphics().setDepth(1);
            radarGfx = this.add.graphics().setDepth(5);
            worldGfx = this.add.graphics().setDepth(10);
            fxGfx = this.add.graphics().setDepth(20);

            // Axis labels (0, 20, 40, 60, 80, 100)
            for (var g = 0; g <= 100; g += 20) {
              this.add.text(toPxX(g), PAD + MAP_H + 6, String(g), {
                fontFamily: '"Andika",sans-serif',
                fontSize: '14px',
                fontStyle: 'bold',
                color: '#241C35'
              }).setOrigin(0.5, 0).setDepth(6);
              this.add.text(PAD - 6, toPxY(g), String(g), {
                fontFamily: '"Andika",sans-serif',
                fontSize: '14px',
                fontStyle: 'bold',
                color: '#241C35'
              }).setOrigin(1, 0.5).setDepth(6);
            }
            // 14px captions: x sits top-right, level with the y caption, so it
            // never collides with the 0-100 tick numbers under the map.
            this.add.text(STAGE_W - PAD, PAD - 8, 'x = how far across →', {
              fontFamily: '"Andika",sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#5B5170'
            }).setOrigin(1, 1).setDepth(6);
            this.add.text(PAD + 6, PAD - 8, '↑ y = how far up', {
              fontFamily: '"Andika",sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#5B5170'
            }).setOrigin(0, 1).setDepth(6);

            setLandscape(activeLandscape.id);
            resetDrone();

            // Subscribe to Blockly workspace changes for live radar-zone updates
            if (root.ThinkaBlocklyBridge && root.ThinkaBlocklyBridge.onChange) {
              root.ThinkaBlocklyBridge.onChange(function() {
                refreshRadarZones();
              });
            }
            ready = true;
          },
          update: function(_time, delta) {
            var dt = Math.min(0.05, (delta || 16) / 1000);
            rotorPhase += dt * 28;
            pulsePhase += dt * 2.2;
            if (bumpRipple > 0) bumpRipple = Math.max(0, bumpRipple - dt * 1.4);

            for (var w = 0; w < windStreaks.length; w++) {
              windStreaks[w].x += windStreaks[w].spd * 60 * dt;
              if (windStreaks[w].x > STAGE_W + 20) {
                windStreaks[w].x = -windStreaks[w].len - 10;
              }
            }

            if (running && flightFrames.length > 0) {
              flightIdx = Math.min(flightFrames.length - 1, flightIdx + 1);
              var f = flightFrames[flightIdx];
              showStep(f.id);
              droneState.x = f.x;
              droneState.y = f.y;
              droneState.angle = f.angle;
              droneState.hasCrate = f.hasCrate;
              trailPts.push({x: f.x, y: f.y});
              document.getElementById('drChipPos').textContent =
                'x ' + Math.round(f.x) + ' · y ' + Math.round(f.y);

              if (f.event === 'crate') {
                TP.sfx('ok');
                document.getElementById('drPrompt').textContent = '📦 Got the supply crate! Now fly to the green rescue pad!';
              } else if (f.event === 'bump') {
                running = false;
                droneState.bumped = true;
                bumpRipple = 1;
                TP.sfx('miss');
                document.getElementById('drPrompt').textContent =
                  'Bump! The drone hit a storm or the edge. Change an angle or a number, then try again.';
                endFlight('bump');
              } else if (f.event === 'win') {
                running = false;
                droneState.won = true;
                markLevelCompleted(levelNum);
                TP.sfx('win');
                if (levelNum === 1 && root.ThinkaTutorial) root.ThinkaTutorial.win();
                var nextLv = levelNum < 10 ? levelNum + 1 : 1;
                document.getElementById('drPrompt').textContent =
                  '🎉 Rescue complete! Level ' + levelNum + ' cleared! ' +
                  (levelNum < 10 ? 'Level ' + nextLv + ' is next.' : 'You mastered all 10 Sky Drone Rescue missions!');
                var pill = document.querySelector('[data-dr-level="' + levelNum + '"]');
                if (pill) { pill.style.background = '#1FA463'; pill.style.color = '#FFFFFF'; }
                endFlight('win');
              } else if (flightIdx >= flightFrames.length - 1) {
                running = false;
                document.getElementById('drPrompt').textContent =
                  'The drone ran out of battery before the pad. Change your blocks and try again!';
                endFlight('timeout');
              }
            }

            drawWorldObjects();
            drawDrone(fxGfx);
          }
        }
      });

      root.ThinkaDronePhaser.current = {
        handle: handle,
        launch: launchDrone,
        // Direct tutorial (Cycle 11): where a map spot is on the page.
        worldRect: function(gx, gy, half) {
          var c = document.querySelector('#dronePhaserStage canvas');
          var h = half || 7;
          return root.ThinkaTutorial && root.ThinkaTutorial.canvasRect(c, toPxX(gx - h), toPxY(gy + h),
              (2 * h / 100) * MAP_W, (2 * h / 100) * MAP_H, STAGE_W, STAGE_H);
        },
        crate: function() { return activeLevel.crate || null; },
        // Test hook: how the child's blocks would fly, without the animation.
        simulate: function() {
          var sim = simulateFlight(root.BlocklyInterface && root.BlocklyInterface.workspace, activeLevel);
          return {outcome: sim.outcome, blocks: blockCount(), par: parFor(levelNum)};
        },
        reset: resetDrone,
        setLandscape: setLandscape,
        refreshRadarZones: refreshRadarZones,
        getState: function() {
          return {
            ready: ready,
            level: levelNum,
            landscape: activeLandscape.id,
            drone: droneState,
            radarZones: liveZones.slice(),
            running: running
          };
        }
      };
    }, function() {
      // Graceful fallback: restore Classic Bird if Phaser fails to load
      if (shell && shell.parentNode) shell.parentNode.removeChild(shell);
      Array.prototype.forEach.call(document.body.children, function(el) {
        el.style.display = '';
      });
    });
  }

  /**
   * Level 1 coach: tap the angle on "fly at angle", type 45, Launch Drone.
   * 45° is halfway between right and up, straight through the crate.
   */
  // "New block!" / "New rule!" cards for the levels that bring in something
  // new (matches the toolbox in bird/src/html.js).
  var C_FLY = '#14B8A6', C_IF = '#3FA9F5', C_CHECK = '#FFC233';
  function flyout(type, value) {
    var fn = function() {
      var TT = root.ThinkaTutorial;
      var s = TT && TT.blockly ? TT.blockly.flyoutSvg(type, value) : null;
      return s ? [s] : [];
    };
    fn.fly = [type, value];
    return fn;
  }
  function onCanvas(type) {
    return function() {
      var TT = root.ThinkaTutorial;
      if (!TT || !TT.blockly) return [];
      var list = TT.blockly.ofType(type);
      var s = list.length ? TT.blockly.svg(list[0].node.id) : null;
      return s ? [s] : [];
    };
  }
  // Hint 3 glows: key -> flyout block [type, field value].
  var DRONE_GLOW = {
    heading: ['bird_heading'], crate: ['bird_noWorm'], compare: ['bird_compare'], and: ['bird_and']
  };
  var DRONE_MECHANICS = {
    2: {badge: 'New block!', icon: 'box', title: 'If the drone has no crate yet',
        diagram: [{b: 'has no crate yet', c: C_CHECK}, '→', {b: 'fly at 0°', c: C_FLY}, {b: 'else', c: C_IF}, '→', {b: 'fly at 90°', c: C_FLY}],
        target: flyout('bird_noWorm'), tip: 'Drag it into the “if” gap!'},
    3: {badge: 'New rule!', icon: 'dial', title: 'In-between angles',
        diagram: [{b: 'fly at 300°', c: C_FLY}, '= down and right ↘', '+', {b: 'fly at 60°', c: C_FLY}, '= up and right ↗'],
        target: onCanvas('bird_ifElse'), tip: 'Change the angles inside “if”!'},
    4: {badge: 'New block!', icon: 'ruler', title: 'x: how far across',
        diagram: [{b: 'x < 80', c: C_CHECK}, '→', 'fly right →', {b: 'else', c: C_IF}, '→', 'dive down ↓'],
        target: flyout('bird_compare', 'X'), tip: 'Drag the x check into “if”!'},
    5: {badge: 'New block!', icon: 'ruler', title: 'y: how far up',
        diagram: [{b: 'y > 20', c: C_CHECK}, '→', 'fly down ↓', '+', 'tap ⚙ on “if” to add else'],
        target: flyout('bird_compare', 'Y'), tip: 'Drag the y check into “if”!'},
    6: {badge: 'New rule!', icon: 'check', title: 'Else if: three choices',
        diagram: [{b: 'if no crate', c: C_IF}, '→', '345°', {b: 'else if y < 80', c: C_IF}, '→', '90°', {b: 'else', c: C_IF}, '→', '180°'],
        target: onCanvas('controls_if'), tip: 'Tap ⚙ on “if” to add “else if”!'},
    8: {badge: 'New block!', icon: 'check', title: 'And: both must be true',
        diagram: [{b: 'x > 50', c: C_CHECK}, 'and', {b: 'y < 50', c: C_CHECK}, '= only flies that way when both are true'],
        target: flyout('bird_and'), tip: 'Put two checks inside “and”!'}
  };

  // Scroll the flyout so the new block is in view when its card shows.
  Object.keys(DRONE_MECHANICS).forEach(function(k) {
    var spec = DRONE_MECHANICS[k];
    var fly = spec.target && spec.target.fly;
    if (!fly) return;
    spec.reveal = function() {
      var TT = root.ThinkaTutorial;
      if (TT && TT.blockly && TT.blockly.revealFlyout) TT.blockly.revealFlyout(fly[0], fly[1]);
    };
  });

  function mountLevelOneCoach(levelNum) {
    var TT = root.ThinkaTutorial;
    if (!TT || !TT.blockly || !TT.blockly.ready()) return null;
    var B = TT.blockly;
    function heading() {
      var list = B.ofType('bird_heading');
      return list.length ? list[0].node : null;
    }
    function angle() {
      var h = heading();
      return h ? Number(h.fields.ANGLE) : NaN;
    }
    function angleRect() {
      var h = heading();
      return h ? B.fieldRect(h.id, 'ANGLE') : null;
    }
    function angleOk() {
      var a = angle();
      return !isNaN(a) && Math.abs(a - 45) <= 4;
    }
    function crateRing() {
      var cur = root.ThinkaDronePhaser.current;
      var c = cur && cur.crate && cur.crate();
      return c && cur.worldRect ? cur.worldRect(c.x, c.y, 7) : null;
    }
    var coach = TT.mount({
      id: 'bird',
      panel: '#drCodePanel',
      before: '#drBlocklySlot',
      stripClass: 'tt-coach--inset',
      panelHide: '#drLevelCard, #drCodeHead',
      active: function() { return levelNum === 1; },
      // Guided flow: goal line, "New block!" cards, run highlights, win card.
      level: function() { return levelNum; },
      goalPreview: {icon: 'box', text: 'Goal: Fly through the crate to the green pad'},
      mechanics: DRONE_MECHANICS,
      program: '#drBlocklySlot',
      stage: '#dronePhaserStage',
      levelNav: '#drLevelPills',
      resetButtons: '#drResetBtn',
      runButton: '#drRunBtn',
      steps: [
        {
          say: function() {
            var a = angle();
            return 'Tap the ' + (isNaN(a) ? '90' : Math.round(a)) + '° on the “fly at angle” block.';
          },
          badge: function() { var a = angle(); return 'Tap ' + (isNaN(a) ? 90 : Math.round(a)) + '°'; },
          cue: 'Aim the drone at the crate',
          look: crateRing,
          target: angleRect,
          done: function() { return angleOk() || B.editing(angleRect()); }
        },
        {
          say: 'Type 45, then press Enter. 45° flies halfway between right → and up ↑, through the crate.',
          badge: 'Type 45',
          cue: '45° flies to the crate',
          look: crateRing,
          action: 'type',
          want: '45',
          target: function() { return B.editorInput(); },
          done: angleOk
        }
      ],
      run: {target: '#drRunBtn', say: 'Awesome! Now press Launch Drone to watch it fly!', cue: 'Launch it and watch it fly!'},
      next: {target: '[data-dr-level="2"]', say: '🎉 You did it! The crate is safe on the rescue pad. Tap Level 2 when you are ready.'},
      signature: function() { return JSON.stringify(B.program()); }
    });
    B.watch(coach, '#drBlocklySlot');
    return coach;
  }

  root.ThinkaDronePhaser = {
    LANDSCAPES: LANDSCAPES,
    LEVELS: LEVELS,
    parseRadarZones: parseRadarZones,
    current: null,
    mount: mountSkyDrone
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
          mountSkyDrone();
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
