/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Laser Vault — Grades 4–9 deterministic grid-traced laser puzzle game in Phaser 3.
 * 12 deterministic levels with additive-glow beams, mirrors, splitters, colour filters,
 * pressure plates, movable crates, and vault doors.
 * 100% offline: zero audio files, zero network calls.
 */
(function(root) {
  'use strict';

  // One star rule for every game (common/thinka-tutorial.js): fewest blocks
  // against the level's target. Node level checks load the same file.
  function starsFor(blocks, par) {
    var T = (typeof window !== 'undefined' && window.ThinkaTutorial) ||
        (typeof require === 'function' ? require('./common/thinka-tutorial.js') : null);
    return T && T.efficiencyStars ? T.efficiencyStars(blocks, par) : 3;
  }

  // Fewest-blocks target: the level's par, but never below its own worked
  // solution (some pars counted top-level blocks only), so 3 stars can be won.
  function parFor(lv) {
    return Math.max(lv.parBlocks || 0, countBlocks(lv.solution || [])) || 99;
  }

  var COLS = 9;
  var ROWS = 6;
  var DX = [1, 0, -1, 0]; // 0:E, 1:S, 2:W, 3:N
  var DY = [0, 1, 0, -1];

  // Mirror angles go clockwise on screen, 45 degrees a turn: 0 = flat
  // (stops the beam), 1 = back-slash (E<->S, W<->N), 2 = upright (stops the
  // beam), 3 = '/' (E<->N, W<->S). A "right" turn adds 1.
  function reflectDir(angle, dir) {
    var a = ((angle % 4) + 4) % 4;
    if (a === 3) { // '/'
      if (dir === 0) return 3;
      if (dir === 3) return 0;
      if (dir === 2) return 1;
      if (dir === 1) return 2;
    } else if (a === 1) { // back-slash
      if (dir === 0) return 1;
      if (dir === 1) return 0;
      if (dir === 2) return 3;
      if (dir === 3) return 2;
    }
    return -1; // blocked / absorbed
  }

  var BEAM_HEX = {
    ember: 0xFF5A1F,
    teal:  0x14B8A6,
    gold:  0xFFC233
  };

  function cloneState(lv) {
    return {
      bot: { x: lv.bot.x, y: lv.bot.y, dir: lv.bot.dir },
      emitter: { x: lv.emitter.x, y: lv.emitter.y, dir: lv.emitter.dir, color: lv.emitter.color || 'ember' },
      // turns: the net turns so far (the stage spins a mirror that far, 45 degrees each).
      mirrors: (lv.mirrors || []).map(function(m) { return { x: m.x, y: m.y, angle: m.angle, turns: 0 }; }),
      splitters: (lv.splitters || []).map(function(s) { return { x: s.x, y: s.y }; }),
      filters: (lv.filters || []).map(function(f) { return { x: f.x, y: f.y, color: f.color }; }),
      plates: (lv.plates || []).map(function(p) { return { x: p.x, y: p.y }; }),
      crates: (lv.crates || []).map(function(c) { return { x: c.x, y: c.y }; }),
      doors: (lv.doors || []).map(function(d) { return { x: d.x, y: d.y, color: d.color || null, open: false }; }),
      walls: (lv.walls || []).map(function(w) { return { x: w.x, y: w.y }; }),
      mirrorCursor: 0
    };
  }

  function platesAllPressed(st) {
    if (!st.plates.length) return true;
    for (var i = 0; i < st.plates.length; i++) {
      var p = st.plates[i];
      var pressed = (st.bot.x === p.x && st.bot.y === p.y);
      if (!pressed) {
        for (var c = 0; c < st.crates.length; c++) {
          if (st.crates[c].x === p.x && st.crates[c].y === p.y) { pressed = true; break; }
        }
      }
      if (!pressed) return false;
    }
    return true;
  }

  function traceBeams(st) {
    var segments = [];
    st.doors.forEach(function(d) { d.open = false; });
    if (!platesAllPressed(st)) {
      return { segments: segments, powered: false, allDoorsOpen: false };
    }

    var queue = [{ x: st.emitter.x, y: st.emitter.y, dir: st.emitter.dir, color: st.emitter.color }];
    var visited = {};
    var guard = 0;

    while (queue.length && guard < 120) {
      guard++;
      var ray = queue.shift();
      var cx = ray.x, cy = ray.y, dir = ray.dir, color = ray.color;
      for (var step = 0; step < 24; step++) {
        var nx = cx + DX[dir];
        var ny = cy + DY[dir];
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) break;
        var vkey = nx + ',' + ny + ',' + dir + ',' + color;
        if (visited[vkey]) break;
        visited[vkey] = true;

        segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, color: color });

        // Wall check
        var hitWall = false;
        for (var w = 0; w < st.walls.length; w++) {
          if (st.walls[w].x === nx && st.walls[w].y === ny) { hitWall = true; break; }
        }
        if (hitWall) break;

        // Door check
        var hitDoor = false;
        for (var d = 0; d < st.doors.length; d++) {
          var dr = st.doors[d];
          if (dr.x === nx && dr.y === ny) {
            if (!dr.color || dr.color === color) dr.open = true;
            hitDoor = true;
            break;
          }
        }
        if (hitDoor) break;

        // Filter check
        for (var f = 0; f < st.filters.length; f++) {
          if (st.filters[f].x === nx && st.filters[f].y === ny) {
            color = st.filters[f].color;
          }
        }

        // Splitter check
        var hitSplit = false;
        for (var sp = 0; sp < st.splitters.length; sp++) {
          if (st.splitters[sp].x === nx && st.splitters[sp].y === ny) {
            queue.push({ x: nx, y: ny, dir: (dir + 1) % 4, color: color });
            queue.push({ x: nx, y: ny, dir: (dir + 3) % 4, color: color });
            hitSplit = true;
            break;
          }
        }
        if (hitSplit) break;

        // Mirror check
        var hitMirror = false;
        for (var m = 0; m < st.mirrors.length; m++) {
          if (st.mirrors[m].x === nx && st.mirrors[m].y === ny) {
            var ndir = reflectDir(st.mirrors[m].angle, dir);
            hitMirror = true;
            if (ndir >= 0) {
              dir = ndir;
              cx = nx; cy = ny;
              hitMirror = false; // continue ray from mirror
            }
            break;
          }
        }
        if (hitMirror) break;

        cx = nx; cy = ny;
      }
    }

    var allOpen = st.doors.length > 0 && st.doors.every(function(d) { return d.open; });
    return { segments: segments, powered: true, allDoorsOpen: allOpen };
  }

  function countBlocks(blocks) {
    var n = 0;
    (blocks || []).forEach(function(b) {
      if (!b) return;
      n += 1;
      if (b.body) n += countBlocks(b.body);
      if (b.thenBody) n += countBlocks(b.thenBody);
      if (b.elseBody) n += countBlocks(b.elseBody);
    });
    return n;
  }

  function simulateLevel(lv, blocks) {
    var st = cloneState(lv);
    var usedTypes = {};
    var defs = {};
    var callCount = 0;

    (blocks || []).forEach(function(b) {
      if (b && b.type === 'define' && b.name) {
        defs[b.name] = b.body || [];
        usedTypes.define = true;
      }
    });

    function isBlocked(x, y) {
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return true;
      for (var w = 0; w < st.walls.length; w++) if (st.walls[w].x === x && st.walls[w].y === y) return true;
      for (var d = 0; d < st.doors.length; d++) if (st.doors[d].x === x && st.doors[d].y === y) return true;
      return false;
    }

    function moveBot() {
      var nx = st.bot.x + DX[st.bot.dir];
      var ny = st.bot.y + DY[st.bot.dir];
      if (isBlocked(nx, ny)) return;
      // Check crate push
      for (var c = 0; c < st.crates.length; c++) {
        if (st.crates[c].x === nx && st.crates[c].y === ny) {
          var cx = nx + DX[st.bot.dir];
          var cy = ny + DY[st.bot.dir];
          if (isBlocked(cx, cy)) return;
          st.crates[c].x = cx;
          st.crates[c].y = cy;
          break;
        }
      }
      st.bot.x = nx;
      st.bot.y = ny;
    }

    function rotateMirror(idx, delta) {
      var targetIdx = idx;
      if (idx === 'next') {
        targetIdx = st.mirrorCursor % Math.max(1, st.mirrors.length);
        st.mirrorCursor++;
      }
      if (st.mirrors[targetIdx]) {
        st.mirrors[targetIdx].angle = (st.mirrors[targetIdx].angle + delta + 4) % 4;
        st.mirrors[targetIdx].turns += delta;
      }
    }

    // Live highlight: rows are the top-level blocks, so a block inside a
    // repeat or "Aim next mirror" lights up the row it belongs to.
    var ran = [];
    var topBlock = null;

    function runList(list, depth) {
      if (!list || depth > 8) return;
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (!b || !b.type) continue;
        usedTypes[b.type] = true;
        if (b.type === 'define') continue;
        if (depth === 0) topBlock = b;
        ran.push(topBlock);
        if (b.type === 'move') moveBot();
        else if (b.type === 'turn_left') st.bot.dir = (st.bot.dir + 3) % 4;
        else if (b.type === 'turn_right') st.bot.dir = (st.bot.dir + 1) % 4;
        else if (b.type === 'rotate_mirror') rotateMirror(b.index != null ? b.index : 0, b.dir === 'left' ? -1 : 1);
        else if (b.type === 'change_colour') st.emitter.color = b.color || 'teal';
        else if (b.type === 'repeat') {
          var times = Math.max(1, Math.min(12, Number(b.times) || 2));
          for (var r = 0; r < times; r++) runList(b.body || [], depth + 1);
        } else if (b.type === 'repeat_until') {
          for (var u = 0; u < 8; u++) {
            var tr = traceBeams(st);
            if (tr.allDoorsOpen) break;
            runList(b.body || [], depth + 1);
          }
        } else if (b.type === 'if_cond') {
          var ok = false;
          if (b.cond === 'plate_pressed') ok = platesAllPressed(st);
          else if (b.cond === 'beam_teal') ok = st.emitter.color === 'teal';
          if (ok) runList(b.thenBody || [], depth + 1);
          else runList(b.elseBody || [], depth + 1);
        } else if (b.type === 'call') {
          callCount++;
          if (defs[b.name]) runList(defs[b.name], depth + 1);
        }
      }
    }

    runList(blocks, 0);
    var trace = traceBeams(st);

    var ruleMissing = null;
    if (trace.allDoorsOpen && lv.requireRule) {
      if (lv.requireRule === 'repeat' && !usedTypes.repeat) ruleMissing = 'Use a Repeat block to turn the row of mirrors!';
      if (lv.requireRule === 'repeat_until' && !usedTypes.repeat_until) ruleMissing = 'Use the "Keep turning mirror 1 until…" block to aim the mirror!';
      if (lv.requireRule === 'if_cond' && !usedTypes.if_cond) ruleMissing = 'Use an If block to check the plate and change the beam colour!';
      if (lv.requireRule === 'define_3x' && (!usedTypes.define || callCount < 3)) ruleMissing = 'Make your "Aim next mirror" block, then use it 3 times!';
    }

    var pass = trace.allDoorsOpen && !ruleMissing;
    var blkCount = countBlocks(blocks);
    var stars = pass ? starsFor(blkCount, parFor(lv)) : 0;
    var reason = pass
      ? 'Vault unlocked! ' + stars + '★'
      : (ruleMissing || (!trace.powered
          ? 'Step on every pressure plate to switch the laser on!'
          : 'The laser has not hit every vault door of its colour yet.'));

    return {
      pass: pass,
      stars: stars,
      blockCount: blkCount,
      state: st,
      trace: trace,
      reason: reason,
      ruleMissing: ruleMissing,
      ran: ran
    };
  }

  // Every block works the moment it is added (Cycle 12): there is no Run
  // button and no Fire block, the laser is always on while it has power.
  // Rows were flipped top-to-bottom in Cycle 12 so a "right" turn spins a
  // mirror clockwise on screen (angle 1 is now a back-slash, 3 is '/'); the
  // block programs that solve each vault did not change.
  var LEVELS = [
    {
      id: 1, grades: 'Gr 4–5', concept: 'Cause and effect', parBlocks: 1,
      title: 'First Reflection',
      mission: ['🔦', 'Bounce the laser into the vault'],
      goal: 'Turn mirror 1 right once so the orange laser bounces up into the vault door.',
      hints: [
        'Where does the laser hit now? Where should it go?',
        'Turning a mirror changes where the beam bounces.',
        {say: 'Try turning mirror 1. Which way sends it up?', glow: 'rotate_m0_r'}
      ],
      bot: { x: 1, y: 1, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'ember' },
      mirrors: [{ x: 4, y: 4, angle: 2 }],
      doors: [{ x: 4, y: 0 }],
      palette: ['rotate_m0_r', 'rotate_m0_l'],
      solution: [{ type: 'rotate_mirror', index: 0, dir: 'right' }]
    },
    {
      id: 2, grades: 'Gr 4–5', concept: 'Sequence', parBlocks: 2,
      title: 'Double Bounce',
      mission: ['🔄', 'Turn 2 mirrors round the corner'],
      goal: 'Turn mirror 1 right and mirror 2 right, so the laser bounces around the corner into the vault.',
      hints: [
        'How many mirrors does the beam touch on its way?',
        'Each mirror can turn so the beam goes round the corner.',
        {say: 'Turn mirror 1 first. Where does the beam go next?', glow: 'rotate_m0_r'}
      ],
      bot: { x: 1, y: 1, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'ember' },
      mirrors: [{ x: 4, y: 4, angle: 2 }, { x: 4, y: 1, angle: 2 }],
      doors: [{ x: 8, y: 1 }],
      palette: ['rotate_m0_r', 'rotate_m1_r'],
      solution: [
        { type: 'rotate_mirror', index: 0, dir: 'right' },
        { type: 'rotate_mirror', index: 1, dir: 'right' }
      ]
    },
    {
      id: 3, grades: 'Gr 4–5', concept: 'Moving the bot', parBlocks: 2,
      title: 'Power Plate',
      mission: ['⚡', 'Step onto the glowing plate'],
      goal: 'Move Thinka Bot forward 2 squares onto the glowing plate. That switches the laser on!',
      hints: [
        'The laser is off. What turns it on?',
        'Standing on the glowing plate switches the laser on.',
        {say: 'How many squares away is the plate?', glow: 'move'}
      ],
      bot: { x: 1, y: 1, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'teal' },
      plates: [{ x: 3, y: 1 }],
      doors: [{ x: 8, y: 4 }],
      palette: ['move', 'turn_left', 'turn_right'],
      solution: [{ type: 'move' }, { type: 'move' }]
    },
    {
      id: 4, grades: 'Gr 4–5', concept: 'Putting steps together', parBlocks: 3,
      title: 'Power and Aim',
      mission: ['⚡', 'Power up, then aim mirror 1'],
      goal: 'Move Thinka Bot onto the plate, then turn mirror 1 right to open the vault.',
      hints: [
        'What switches the laser on? Where should the beam go?',
        'First power up, then aim.',
        {say: 'Walk to the plate first.', glow: 'move'}
      ],
      bot: { x: 2, y: 1, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'gold' },
      plates: [{ x: 4, y: 1 }],
      mirrors: [{ x: 6, y: 4, angle: 2 }],
      doors: [{ x: 6, y: 0 }],
      palette: ['move', 'rotate_m0_r'],
      solution: [
        { type: 'move' }, { type: 'move' },
        { type: 'rotate_mirror', index: 0, dir: 'right' }
      ]
    },
    {
      id: 5, grades: 'Gr 4–5', concept: 'Fixing mistakes', parBlocks: 2,
      title: 'Fix It: Wonky Mirror',
      mission: ['🔧', 'Fix the wonky mirror 2'],
      goal: 'Mirrors 1 and 3 are fine, but mirror 2 is tilted the other way! Find the bug and turn mirror 2.',
      hints: [
        'Watch the beam. Which mirror sends it off course?',
        'One mirror is tilted the other way. Turning it can fix it.',
        {say: 'Follow the beam to the second mirror it hits. Which way does it tilt?', glow: 'rotate_m1_r'}
      ],
      bot: { x: 1, y: 0, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'ember' },
      mirrors: [
        { x: 3, y: 4, angle: 3 },
        { x: 3, y: 1, angle: 1 },
        { x: 7, y: 1, angle: 1 }
      ],
      doors: [{ x: 7, y: 5 }],
      palette: ['rotate_m0_r', 'rotate_m1_r', 'rotate_m2_r'],
      solution: [
        { type: 'rotate_mirror', index: 1, dir: 'right' },
        { type: 'rotate_mirror', index: 1, dir: 'right' }
      ]
    },
    {
      id: 6, grades: 'Gr 6–7', concept: 'Loops', parBlocks: 2, requireRule: 'repeat',
      title: 'Mirror Relay Loop',
      mission: ['🔁', 'Turn all 4 mirrors with Repeat'],
      goal: 'All 4 mirrors need 1 turn right. Use "Repeat 4 times: turn the next mirror"!',
      hints: [
        'How many mirrors need a turn? Do they all turn the same way?',
        'A Repeat block can turn one mirror after another.',
        {say: 'Try the Repeat block. Which mirror turns each time?', glow: 'repeat_4_next'}
      ],
      bot: { x: 0, y: 0, dir: 0 },
      emitter: { x: 0, y: 5, dir: 0, color: 'teal' },
      mirrors: [
        { x: 3, y: 5, angle: 2 },
        { x: 3, y: 2, angle: 2 },
        { x: 6, y: 2, angle: 0 },
        { x: 6, y: 4, angle: 0 }
      ],
      doors: [{ x: 8, y: 4 }],
      palette: ['repeat_4_next', 'rotate_next_r'],
      solution: [
        { type: 'repeat', times: 4, body: [{ type: 'rotate_mirror', index: 'next', dir: 'right' }] }
      ]
    },
    {
      id: 7, grades: 'Gr 6–7', concept: 'Repeat until', parBlocks: 2, requireRule: 'repeat_until',
      title: 'Keep Turning Until It Hits',
      mission: ['🔄', 'Keep turning until the beam hits'],
      goal: 'Mirror 1 starts flat. Use "Keep turning mirror 1 until the beam hits the vault"!',
      hints: [
        'How many turns does mirror 1 need? Do you know yet?',
        'A “keep turning until” block stops when the beam hits.',
        {say: 'Tap the “Keep turning” block and watch the mirror spin.', glow: 'repeat_until_m0'}
      ],
      bot: { x: 1, y: 1, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'gold' },
      mirrors: [{ x: 5, y: 4, angle: 0 }],
      doors: [{ x: 5, y: 0 }],
      palette: ['repeat_until_m0', 'rotate_m0_r'],
      solution: [
        { type: 'repeat_until', cond: 'beam_hits_target', body: [{ type: 'rotate_mirror', index: 0, dir: 'right' }] }
      ]
    },
    {
      id: 8, grades: 'Gr 6–7', concept: 'Planning', parBlocks: 2,
      title: 'Splitter Crystal',
      mission: ['💎', 'Aim at the crystal to open both doors'],
      goal: 'Turn mirrors 1 and 2 so the beam hits the splitter crystal. It splits the beam up AND down to open both vault doors!',
      hints: [
        'Where is the splitter crystal? What does it do to the beam?',
        'Aim the beam at the crystal, and it opens both doors.',
        {say: 'Turn mirror 1 first. Is the beam on the crystal yet?', glow: 'rotate_m0_r'}
      ],
      bot: { x: 1, y: 0, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'teal' },
      mirrors: [{ x: 3, y: 4, angle: 2 }, { x: 3, y: 2, angle: 2 }],
      splitters: [{ x: 6, y: 2 }],
      doors: [{ x: 6, y: 5 }, { x: 6, y: 0 }],
      palette: ['rotate_m0_r', 'rotate_m1_r'],
      solution: [
        { type: 'rotate_mirror', index: 0, dir: 'right' },
        { type: 'rotate_mirror', index: 1, dir: 'right' }
      ]
    },
    {
      id: 9, grades: 'Gr 8–9', concept: 'If blocks', parBlocks: 3, requireRule: 'if_cond',
      title: 'Green Vault Filter',
      mission: ['🎨', 'Turn the beam green for the green door'],
      goal: 'Move onto the plate. Then use "If the plate is pressed → make the beam green" to open the green vault door!',
      hints: [
        'What colour is the vault door? What colour is the beam?',
        'An If block can change the beam when the plate is pressed.',
        {say: 'Step onto the plate first.', glow: 'move'}
      ],
      bot: { x: 1, y: 1, dir: 0 },
      emitter: { x: 0, y: 3, dir: 0, color: 'ember' },
      plates: [{ x: 2, y: 1 }],
      doors: [{ x: 8, y: 3, color: 'teal' }],
      palette: ['move', 'if_plate_teal', 'colour_gold'],
      solution: [
        { type: 'move' },
        { type: 'if_cond', cond: 'plate_pressed', thenBody: [{ type: 'change_colour', color: 'teal' }], elseBody: [] }
      ]
    },
    {
      id: 10, grades: 'Gr 8–9', concept: 'Both at once (AND)', parBlocks: 2,
      title: 'Two Plates at Once (AND)',
      mission: ['📦', 'Press both plates at the same time'],
      goal: 'Both plates must be pressed at the same time! Push the crate onto plate 1, then step onto plate 2.',
      hints: [
        'Two plates must be pressed. How can you press both at once?',
        'Bump the crate and it slides one square.',
        {say: 'Get the crate onto plate 1 first.', glow: 'move'}
      ],
      bot: { x: 1, y: 1, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'ember' },
      crates: [{ x: 2, y: 1 }],
      plates: [{ x: 4, y: 1 }, { x: 3, y: 1 }],
      doors: [{ x: 8, y: 4 }],
      palette: ['move', 'turn_left', 'turn_right'],
      solution: [
        { type: 'move' },
        { type: 'move' }
      ]
    },
    {
      id: 11, grades: 'Gr 8–9', concept: 'Making your own block', parBlocks: 5, requireRule: 'define_3x',
      title: 'Make Your Own Block',
      mission: ['🧩', 'Make an Aim block, use it 3 times'],
      goal: 'Make an "Aim next mirror" block once, then use it 3 times to line up all 3 mirrors!',
      hints: [
        'How many mirrors need lining up? Is each job the same?',
        'Make a block once, then use it again for each mirror.',
        {say: 'Start with the “Make” block. Then use your new block.', glow: 'define_align'}
      ],
      bot: { x: 0, y: 0, dir: 0 },
      emitter: { x: 0, y: 4, dir: 0, color: 'gold' },
      mirrors: [
        { x: 2, y: 4, angle: 2 },
        { x: 2, y: 1, angle: 2 },
        { x: 7, y: 1, angle: 0 }
      ],
      doors: [{ x: 7, y: 5 }],
      palette: ['define_align', 'call_align'],
      solution: [
        { type: 'define', name: 'align_next', body: [{ type: 'rotate_mirror', index: 'next', dir: 'right' }] },
        { type: 'call', name: 'align_next' },
        { type: 'call', name: 'align_next' },
        { type: 'call', name: 'align_next' }
      ]
    },
    {
      id: 12, grades: 'Gr 8–9', concept: 'Master vault', parBlocks: 5,
      title: 'The Grand Laser Vault',
      mission: ['🏆', 'Open both yellow vault doors'],
      goal: 'Push the crate onto plate 1 (your bot ends up on plate 2). Make the beam yellow, then turn mirrors 1 and 2 so the beam hits the crystal and opens both yellow doors!',
      hints: [
        'What colour are the doors? What switches the laser on?',
        'You know every block here from earlier vaults.',
        {say: 'Push the crate first. Your bot ends on plate 2.', glow: 'move'}
      ],
      bot: { x: 1, y: 1, dir: 0 },
      emitter: { x: 0, y: 3, dir: 0, color: 'ember' },
      crates: [{ x: 2, y: 1 }],
      plates: [{ x: 4, y: 1 }, { x: 3, y: 1 }],
      mirrors: [{ x: 3, y: 3, angle: 2 }, { x: 3, y: 2, angle: 2 }],
      splitters: [{ x: 6, y: 2 }],
      doors: [{ x: 6, y: 5, color: 'gold' }, { x: 6, y: 0, color: 'gold' }],
      palette: ['move', 'colour_gold', 'rotate_m0_r', 'rotate_m1_r'],
      solution: [
        { type: 'move' },
        { type: 'move' },
        { type: 'change_colour', color: 'gold' },
        { type: 'rotate_mirror', index: 0, dir: 'right' },
        { type: 'rotate_mirror', index: 1, dir: 'right' }
      ]
    }
  ];

  var PALETTE_DEFS = {
    move: { label: 'Move forward (pushes crates)', block: { type: 'move' }, color: '#14B8A6' },
    turn_left: { label: 'Turn left', block: { type: 'turn_left' }, color: '#FFC233' },
    turn_right: { label: 'Turn right', block: { type: 'turn_right' }, color: '#FFC233' },
    rotate_m0_r: { label: 'Turn mirror 1 right', block: { type: 'rotate_mirror', index: 0, dir: 'right' }, color: '#FFC233' },
    rotate_m0_l: { label: 'Turn mirror 1 left', block: { type: 'rotate_mirror', index: 0, dir: 'left' }, color: '#FFC233' },
    rotate_m1_r: { label: 'Turn mirror 2 right', block: { type: 'rotate_mirror', index: 1, dir: 'right' }, color: '#FFC233' },
    rotate_m2_r: { label: 'Turn mirror 3 right', block: { type: 'rotate_mirror', index: 2, dir: 'right' }, color: '#FFC233' },
    rotate_next_r: { label: 'Turn the next mirror right', block: { type: 'rotate_mirror', index: 'next', dir: 'right' }, color: '#FFC233' },
    colour_teal: { label: 'Make the beam green', block: { type: 'change_colour', color: 'teal' }, color: '#14B8A6' },
    colour_gold: { label: 'Make the beam yellow', block: { type: 'change_colour', color: 'gold' }, color: '#FFC233' },
    repeat_4_next: {
      label: 'Repeat 4 times: turn the next mirror',
      block: { type: 'repeat', times: 4, body: [{ type: 'rotate_mirror', index: 'next', dir: 'right' }] },
      color: '#8B6CF6'
    },
    repeat_until_m0: {
      label: 'Keep turning mirror 1 until the beam hits the vault',
      block: { type: 'repeat_until', cond: 'beam_hits_target', body: [{ type: 'rotate_mirror', index: 0, dir: 'right' }] },
      color: '#8B6CF6'
    },
    if_plate_teal: {
      label: 'If the plate is pressed → make the beam green',
      block: { type: 'if_cond', cond: 'plate_pressed', thenBody: [{ type: 'change_colour', color: 'teal' }], elseBody: [] },
      color: '#8B6CF6'
    },
    define_align: {
      label: 'Make “Aim next mirror”: turn the next mirror right',
      block: { type: 'define', name: 'align_next', body: [{ type: 'rotate_mirror', index: 'next', dir: 'right' }] },
      color: '#8B6CF6'
    },
    call_align: { label: 'Aim next mirror', block: { type: 'call', name: 'align_next' }, color: '#1FA463' }
  };

  function blockLabel(b) {
    if (!b) return '';
    if (b.type === 'move') return 'Move forward (pushes crates)';
    if (b.type === 'turn_left') return 'Turn left';
    if (b.type === 'turn_right') return 'Turn right';
    if (b.type === 'rotate_mirror') {
      var who = b.index === 'next' ? 'the next mirror' : ('mirror ' + (Number(b.index) + 1));
      return 'Turn ' + who + ' ' + (b.dir === 'left' ? 'left' : 'right');
    }
    // Basic colour words only (ember/teal/gold are the art names).
    if (b.type === 'change_colour') return 'Make the beam ' + ({ember: 'orange', teal: 'green', gold: 'yellow'}[b.color] || b.color);
    if (b.type === 'repeat') return 'Repeat ' + b.times + ' times: turn the next mirror';
    if (b.type === 'repeat_until') return 'Keep turning mirror 1 until the beam hits the vault';
    if (b.type === 'if_cond') return 'If the plate is pressed → make the beam green';
    if (b.type === 'define') return 'Make “Aim next mirror”: turn the next mirror right';
    if (b.type === 'call') return 'Aim next mirror';
    return b.type;
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lv) {
      var sim = simulateLevel(lv, lv.solution);
      return { id: lv.id, title: lv.title, pass: sim.pass, stars: sim.stars, reason: sim.reason };
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      LEVELS: LEVELS,
      simulateLevel: simulateLevel,
      verifyAllLevels: verifyAllLevels
    };
    if (typeof window === 'undefined') return;
  }

  // --- Browser & Phaser 3 Vault ---
  var PROGRESS_KEY = 'thinkaLaserVault_progress';
  var LB_KEY = 'thinkaLeaderboard_laservault';
  var REPORT_KEY = 'thinkaReport_laservault';

  // Live play (Cycle 12, Malcolm: "The mirrors should change direction as I
  // add the code no need for the run button"). Every add, move or removal
  // runs the whole program again at once: mirrors spin TURN_MS per 45
  // degrees, the bot walks STEP_MS a square, then the beam runs on BEAM_MS a
  // square. The win waits BEAT_MS after the door opens so the child sees it,
  // and only if the program has not changed since.
  var TURN_MS = 240;
  var STEP_MS = 200;
  var BEAM_MS = 45;
  var BEAT_MS = 750;
  var SETTLE_MS = 40;   // one drag-and-drop can redraw the program twice

  var state = {
    levelIdx: 0,
    blocks: [],
    completed: {},
    sim: null,
    view: null,       // what the stage shows now, animating towards sim
    liveSig: null,    // the program the stage last worked out
    liveTimer: null,
    pending: null,    // {sig, timer}: a win waiting for its beat
    nudgeTimer: null,
    wonSig: null,     // the program that won on this visit
    fixes: 0,         // blocks taken out, moved or reset on this visit
    lastSigs: [],
    renderSigs: [],
    wins: 0,
    demo: null
  };

  function $(id) { return document.getElementById(id); }

  function getGrade() {
    try { return root.localStorage.getItem('thinkaGrade') || 'Grade 6'; } catch (e) { return 'Grade 6'; }
  }
  function getStudentName() {
    try { return root.localStorage.getItem('thinkaStudentName') || 'Vault Coder'; } catch (e) { return 'Vault Coder'; }
  }

  function loadProgress() {
    try {
      var raw = root.localStorage.getItem(PROGRESS_KEY);
      if (raw) state.completed = JSON.parse(raw) || {};
    } catch (e) {}
  }

  function saveProgress() {
    try {
      root.localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.completed));
      var totalStars = 0, done = 0, concepts = [];
      LEVELS.forEach(function(lv) {
        if (state.completed[lv.id]) {
          done++;
          totalStars += state.completed[lv.id];
          if (concepts.indexOf(lv.concept) === -1) concepts.push(lv.concept);
        }
      });
      var rep = 'Laser Vault: ' + done + '/12 vaults unlocked, ' + totalStars + ' stars' +
        (concepts.length ? ' — Learned: ' + concepts.slice(0, 4).join(', ') : '') + '.';
      root.localStorage.setItem(REPORT_KEY, rep);

      var lb = JSON.parse(root.localStorage.getItem(LB_KEY) || '{}');
      var g = getGrade();
      var board = (lb[g] || []).filter(function(r) { return r.name !== getStudentName(); });
      board.push({
        name: getStudentName(),
        grade: g,
        stars: totalStars,
        levels: done,
        updatedAt: new Date().toISOString()
      });
      board.sort(function(a, b) { return b.stars - a.stars; });
      lb[g] = board.slice(0, 20);
      root.localStorage.setItem(LB_KEY, JSON.stringify(lb));
    } catch (e) {}
  }

  function setFeedback(text, kind) {
    var el = $('lvFeedback');
    if (!el) return;
    el.textContent = text;
    el.className = 'lv-feedback' + (kind ? ' ' + kind : '');
  }

  function renderDots() {
    var box = $('lvLevels');
    if (!box) return;
    box.innerHTML = '';
    LEVELS.forEach(function(lv, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lv-dot' + (state.levelIdx === idx ? ' active' : '') + (state.completed[lv.id] ? ' done' : '');
      btn.textContent = String(lv.id);
      btn.title = 'Vault ' + lv.id + ': ' + lv.title;
      btn.onclick = function() { selectLevel(idx); };
      box.appendChild(btn);
    });
  }

  function renderPalette() {
    var pal = $('lvPalette');
    if (!pal) return;
    pal.innerHTML = '';
    var lv = LEVELS[state.levelIdx];
    (lv.palette || []).forEach(function(k) {
      var def = PALETTE_DEFS[k];
      if (!def) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lv-chip';
      btn.setAttribute('data-add', k);
      btn.style.borderLeftColor = def.color;
      btn.textContent = '+ ' + def.label;
      addSwatch(btn, def.block);
      btn.onclick = function() {
        if (root.ThinkaSynth) root.ThinkaSynth.unlock();
        state.blocks.push(JSON.parse(JSON.stringify(def.block)));
        renderProgram();
      };
      pal.appendChild(btn);
    });
  }

  // Blocks that pick a beam colour show that colour as a swatch.
  var SWATCH = {ember: '#FF5A1F', teal: '#14B8A6', gold: '#FFC233'};
  function swatchOf(b) {
    if (!b) return null;
    if (b.type === 'change_colour') return SWATCH[b.color] || null;
    if (b.type === 'if_cond' && b.thenBody && b.thenBody[0] && b.thenBody[0].type === 'change_colour') return SWATCH[b.thenBody[0].color] || null;
    return null;
  }
  function addSwatch(el, b) {
    var hex = swatchOf(b);
    if (!hex) return;
    var sw = document.createElement('span');
    sw.className = 'lv-swatch';
    sw.setAttribute('aria-hidden', 'true');
    sw.style.background = hex;
    el.appendChild(sw);
  }

  // Program rows get the colour of the palette block they came from.
  function accentFor(b) {
    for (var key in PALETTE_DEFS) {
      if (PALETTE_DEFS[key].block.type === b.type) return PALETTE_DEFS[key].color;
    }
    return '#241C35';
  }

  /** Does block b match the wanted block w (type plus every field w names)? */
  function sameBlock(b, w) {
    if (!b || b.type !== w.type) return false;
    for (var f in w) if (w[f] !== b[f]) return false;
    return true;
  }

  function blockSigs(list) {
    return (list || []).map(function(b) { return JSON.stringify(b); });
  }

  /** Was the new program made only by adding blocks to the old one? */
  function onlyAdded(oldSigs, newSigs) {
    if (newSigs.length < oldSigs.length) return false;
    var j = 0;
    for (var i = 0; i < newSigs.length && j < oldSigs.length; i++) {
      if (newSigs[i] === oldSigs[j]) j++;
    }
    return j === oldSigs.length;
  }

  function programSig() {
    return state.levelIdx + ':' + JSON.stringify(state.blocks);
  }

  function renderProgram() {
    if (window.ThinkaBlocks && !renderProgram._tbWired) {
      renderProgram._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#lvPalette", program: "#lvProgram", getList: function() { return state.blocks; }, render: renderProgram });
    }
    var list = $('lvProgram');
    var sigs = blockSigs(state.blocks);
    // The block just added (or dropped in) pops so the child links it to the turn.
    var fresh = -1;
    if (sigs.length === state.renderSigs.length + 1) {
      fresh = sigs.length - 1;
      for (var k = 0; k < state.renderSigs.length; k++) {
        if (sigs[k] !== state.renderSigs[k]) { fresh = k; break; }
      }
    }
    state.renderSigs = sigs;
    scheduleLive();
    if (!list) return;
    list.innerHTML = '';
    if (state.blocks.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'lv-empty tt-empty';
      empty.textContent = 'Tap a block above to add Step 1.';
      list.appendChild(empty);
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      return;
    }
    state.blocks.forEach(function(b, idx) {
      var row = document.createElement('div');
      row.className = 'lv-block' + (idx === fresh ? ' lv-just-added' : '');
      if (root.ThinkaTutorial && root.ThinkaTutorial.tagRow) root.ThinkaTutorial.tagRow(row, b);
      row.style.setProperty('--tt-accent', accentFor(b));
      var num = document.createElement('span');
      num.className = 'tt-step-num';
      num.textContent = String(idx + 1);
      row.appendChild(num);
      var lbl = document.createElement('span');
      lbl.textContent = blockLabel(b);
      addSwatch(lbl, b);
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'lv-rm';
      rm.textContent = '×';
      rm.setAttribute('aria-label', 'Take out step ' + (idx + 1));
      rm.onclick = function() {
        state.blocks.splice(idx, 1);
        renderProgram();
      };
      row.appendChild(lbl);
      row.appendChild(rm);
      list.appendChild(row);
    });
    if (root.ThinkaTutorial) root.ThinkaTutorial.update();
  }

  /* ---------- Live play: the stage follows the program at once ---------- */

  function scheduleLive() {
    if (state.liveTimer) root.clearTimeout(state.liveTimer);
    state.liveTimer = root.setTimeout(liveUpdate, SETTLE_MS);
  }

  function dragging() {
    return !!document.querySelector('.tb-is-dragging');
  }

  function cancelPending() {
    if (state.pending) root.clearTimeout(state.pending.timer);
    state.pending = null;
    if (state.nudgeTimer) root.clearTimeout(state.nudgeTimer);
    state.nudgeTimer = null;
  }

  /** Where every mirror, the bot and the crates end up for this result. */
  function targetOf(lv, sim) {
    var st = sim.state;
    return {
      deg: st.mirrors.map(function(m, i) { return ((lv.mirrors[i].angle || 0) + m.turns) * 45; }),
      bot: {x: st.bot.x, y: st.bot.y},
      crates: st.crates.map(function(c) { return {x: c.x, y: c.y}; })
    };
  }

  function ease(f) { return f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; }

  /** The stage picture at time t: mirror angles, bot and crate squares, beam reach. */
  function viewAt(v, t) {
    var f = v.moveMs > 0 ? Math.max(0, Math.min(1, (t - v.t0) / v.moveMs)) : 1;
    var e = ease(f);
    function mix(a, b) { return a + (b - a) * e; }
    return {
      deg: v.to.deg.map(function(d, i) { return mix(v.from.deg[i] != null ? v.from.deg[i] : d, d); }),
      bot: {x: mix(v.from.bot.x, v.to.bot.x), y: mix(v.from.bot.y, v.to.bot.y)},
      crates: v.to.crates.map(function(c, i) {
        var o = v.from.crates[i] || c;
        return {x: mix(o.x, c.x), y: mix(o.y, c.y)};
      }),
      moved: f >= 1,
      reach: t < v.growAt ? v.prefix : Math.min(v.segs.length, v.prefix + (t - v.growAt) / BEAM_MS),
      lit: t >= v.doneAt
    };
  }

  function sameSeg(a, b) {
    return a && b && a.x1 === b.x1 && a.y1 === b.y1 && a.x2 === b.x2 && a.y2 === b.y2 && a.color === b.color;
  }

  /** Start the stage moving towards sim. Returns ms until the beam has arrived. */
  function animateTo(sim, instant) {
    var now = Date.now();
    var lv = LEVELS[state.levelIdx];
    var to = targetOf(lv, sim);
    var old = state.view;
    var cur = old && !instant ? viewAt(old, now) : null;
    var from = cur ? {deg: cur.deg, bot: cur.bot, crates: cur.crates} : to;
    var turns = 0;
    to.deg.forEach(function(d, i) { turns = Math.max(turns, Math.abs(d - from.deg[i]) / 45); });
    var walk = Math.abs(to.bot.x - from.bot.x) + Math.abs(to.bot.y - from.bot.y);
    to.crates.forEach(function(c, i) {
      walk = Math.max(walk, Math.abs(c.x - from.crates[i].x) + Math.abs(c.y - from.crates[i].y));
    });
    var moveMs = instant ? 0 : Math.min(1400, Math.max(turns * TURN_MS, walk * STEP_MS));
    var segs = sim.trace.segments;
    // The beam up to the first thing that changed stays lit; the rest runs
    // on again once the mirrors and the bot have stopped.
    var prefix = segs.length;
    if (cur) {
      var shown = Math.floor(cur.reach);
      prefix = 0;
      while (prefix < segs.length && prefix < old.segs.length && prefix < shown && sameSeg(segs[prefix], old.segs[prefix])) prefix++;
    }
    var growAt = now + moveMs;
    state.view = {from: from, to: to, t0: now, moveMs: moveMs, segs: segs, prefix: prefix,
      growAt: growAt, doneAt: growAt + (segs.length - prefix) * BEAM_MS};
    return state.view.doneAt - now;
  }

  function liveWords(lv, sim) {
    if (sim.pass) return 'The laser hits the vault door!';
    if (sim.ruleMissing) return sim.ruleMissing;
    if (!sim.trace.powered) return 'The laser is off. Press every glowing plate.';
    return 'The laser has not reached the vault door yet.';
  }

  /** Work the program out again (after any change) and move the stage. */
  function liveUpdate() {
    state.liveTimer = null;
    var lv = LEVELS[state.levelIdx];
    var sig = programSig();
    if (sig === state.liveSig) return state.sim;
    var sigs = blockSigs(state.blocks);
    // First try (Cycle 12): building a program block by block is never a
    // miss. Taking a block out, moving one or Reset counts as a fix.
    if (!onlyAdded(state.lastSigs, sigs)) state.fixes++;
    state.lastSigs = sigs;
    state.liveSig = sig;
    cancelPending();
    var sim = simulateLevel(lv, state.blocks);
    var turned = state.sim && state.sim.state.mirrors.some(function(m, i) { return m.turns !== sim.state.mirrors[i].turns; });
    state.sim = sim;
    var ms = animateTo(sim);
    if (root.ThinkaSynth) {
      if (turned) root.ThinkaSynth.laserClick();
      if (sim.trace.powered && sim.trace.segments.length) root.ThinkaSynth.laserHum(180);
    }
    setFeedback(liveWords(lv, sim), sim.pass ? 'pass' : 'idle');
    if (sim.pass && sig !== state.wonSig) {
      state.pending = {sig: sig, timer: root.setTimeout(function() { finishWin(sig); }, ms + BEAT_MS)};
    } else if (sim.ruleMissing) {
      state.nudgeTimer = root.setTimeout(function() { ruleNudge(sig); }, ms + BEAT_MS);
    }
    return sim;
  }

  /** The beam reached the door, but the vault wants its special block. */
  function ruleNudge(sig) {
    state.nudgeTimer = null;
    var T = root.ThinkaTutorial;
    if (!T || !T.showFailureNudge || programSig() !== sig || !state.sim || !state.sim.ruleMissing) return;
    var rows = document.querySelectorAll('#lvProgram > .lv-block');
    T.showFailureNudge({container: '#lvProgram', stepEl: rows[rows.length - 1] || null,
      message: 'The vault wants a special block.', tip: state.sim.ruleMissing});
  }

  /** The door has been open for a beat and the program is unchanged: a win. */
  function finishWin(sig) {
    var p = state.pending;
    state.pending = null;
    if (!p || p.sig !== sig || programSig() !== sig) return;
    if (dragging()) {
      // A block is in the air: wait for it to land (the drop re-checks).
      state.pending = {sig: sig, timer: root.setTimeout(function() { finishWin(sig); }, 300)};
      return;
    }
    var sim = state.sim;
    if (!sim || !sim.pass) return;
    var idx = state.levelIdx;
    var lv = LEVELS[idx];
    var last = idx >= LEVELS.length - 1;
    state.wonSig = sig;
    state.wins++;
    var prev = state.completed[lv.id] || 0;
    state.completed[lv.id] = Math.max(prev, sim.stars);
    saveProgress();
    renderDots();
    setFeedback('Vault ' + lv.id + ' unlocked! ' + sim.stars + '★ — ' + lv.concept + ' done!', 'pass');
    if (root.ThinkaSynth) root.ThinkaSynth.vaultUnlock();
    var T = root.ThinkaTutorial;
    if (!T) return;
    T.win();
    if (!T.showWinAutoAdvance) return;
    T.showWinAutoAdvance({
      level: lv.id, unit: 'Vault', nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
      blocks: sim.blockCount, par: parFor(lv), app: 'laservault',
      firstTry: state.fixes === 0,
      cheer: last ? 'You beat every vault! The Grand Laser Vault is open.' : 'Awesome! You opened Vault ' + lv.id + '!',
      onNext: function() { selectLevel(idx + 1); }
    });
  }

  // "New block!" / "New rule!" explainers (match each vault's palette above).
  function chip(k) { return '#lvPalette [data-add="' + k + '"]'; }
  function blk(k, words) {
    var d = PALETTE_DEFS[k];
    return {b: words || (d ? d.label : k), c: d ? d.color : '#241C35'};
  }
  var MECHANICS = {
    2: {badge: 'New rule!', icon: 'mirror', title: 'Two mirrors: a double bounce',
        diagram: [blk('rotate_m0_r', 'mirror 1 right'), '+', blk('rotate_m1_r', 'mirror 2 right'), '=', 'around the corner!'],
        target: chip('rotate_m1_r'), tip: 'Now turn mirror 2 as well!'},
    3: {badge: 'New block!', icon: 'bolt', title: 'Move onto the power plate',
        diagram: [blk('move', 'Move forward'), '× 2', '=', 'on the plate', '→', 'laser on!'],
        target: chip('move'), tip: 'Tap “Move forward” 2 times!'},
    5: {badge: 'New rule!', icon: 'mirror', title: 'Fix It: one mirror is wonky',
        diagram: ['mirror 1 ✓', 'mirror 3 ✓', 'mirror 2 ✗', '→', blk('rotate_m1_r')],
        target: chip('rotate_m1_r'), tip: 'Mirror 2 is the wonky one!'},
    6: {badge: 'New block!', icon: 'repeat', title: 'Repeat: turn the next mirror',
        diagram: [blk('repeat_4_next', 'Repeat 4 times: turn the next mirror'), '=', '4 mirrors turned!'],
        target: chip('repeat_4_next'), tip: 'Tap the Repeat block!'},
    7: {badge: 'New block!', icon: 'repeat', title: 'Keep turning until it hits',
        diagram: [blk('repeat_until_m0', 'Keep turning mirror 1 until…'), '=', 'turn, check, turn…', '→', 'hit!'],
        target: chip('repeat_until_m0'), tip: 'Tap “Keep turning mirror 1”!'},
    8: {badge: 'New rule!', icon: 'laser', title: 'The crystal splits the beam',
        diagram: [{i: 'laser'}, '→', 'crystal', '→', 'one beam up + one beam down', '= 2 doors!'],
        target: chip('rotate_m0_r'), tip: 'Turn the mirrors so the beam hits the crystal'},
    9: {badge: 'New block!', icon: 'check', title: 'If the plate is pressed',
        diagram: [blk('if_plate_teal', 'If the plate is pressed → green beam'), '=', 'green door opens!'],
        target: chip('if_plate_teal'), tip: 'Stand on the plate, then use the If block'},
    10: {badge: 'New rule!', icon: 'box', title: 'Both plates at once (AND)',
        diagram: ['crate on plate 1', 'and', 'bot on plate 2', '=', 'laser on!'],
        target: chip('move'), tip: 'Moving into the crate pushes it'},
    11: {badge: 'New block!', icon: 'fn', title: 'Make your own block',
        diagram: [blk('define_align', 'Make “Aim next mirror”'), '→', blk('call_align'), '× 3'],
        target: chip('define_align') + ', ' + chip('call_align'), tip: 'Make “Aim next mirror” first!'}
  };

  // Level 1 guided tutorial: tap "Turn mirror 1 right" and watch it work.
  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    var WANT = [{type: 'rotate_mirror', index: 0, dir: 'right'}];
    function rows() { var l = $('lvProgram'); return l ? l.querySelectorAll(':scope > .lv-block') : []; }
    // Spots in the vault (canvas 880 x 660, tiles 84 px from x 62, y 88).
    function cell(x, y) {
      return function() { return T.canvasRect('#lvStage canvas', 62 + x * 84, 88 + y * 84, 84, 84, 880, 660); };
    }
    var lv1 = LEVELS[0];
    var mirror = cell(lv1.mirrors[0].x, lv1.mirrors[0].y);
    var door = cell(lv1.doors[0].x, lv1.doors[0].y);
    function turned() { return state.levelIdx === 0 && sameBlock(state.blocks[0], WANT[0]); }
    // Show, don't tell: while the program is empty a see-through mirror
    // turns and its beam bounces into the door.
    function preview(on) {
      state.demo = on ? {sim: simulateLevel(lv1, WANT), t0: Date.now()} : null;
    }
    T.mount({
      id: 'laservault',
      panel: '#lvPanel',
      panelHide: '.lv-goal',
      nextButton: '#lvNextBtn',
      panelQuiet: '#lvFeedback',
      active: function() { return state.levelIdx === 0; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return LEVELS[state.levelIdx].id; },
      goalPreview: {icon: 'laser', text: 'Goal: Laser into the vault door'},
      mechanics: MECHANICS,
      program: '#lvProgram',
      stage: '.lv-stage-wrap',
      levelNav: '#lvLevels',
      resetButtons: '#lvResetBtn',
      // No Run button: each block works the moment it is added.
      run: false,
      watch: 'Watch the mirror turn and the laser go into the vault door.',
      steps: [
        {say: function() {
           return turned() ? 'Look! Mirror 1 turned, and the laser bounces up into the vault door.' :
               'The laser hits mirror 1 and misses the door. Tap “Turn mirror 1 right”.';
         },
         cue: function() { return turned() ? 'Watch the laser!' : 'Turn this mirror to the door'; },
         look: function() { return turned() ? door() : mirror(); },
         demo: preview,
         target: function() { return turned() ? null : document.querySelector('#lvPalette [data-add="rotate_m0_r"]'); },
         done: turned}
      ],
      detour: function() {
        for (var i = 0; i < state.blocks.length; i++) {
          if (i >= WANT.length || !sameBlock(state.blocks[i], WANT[i])) {
            var at = i;
            return {say: 'Not quite! That block sends the laser off course. Tap × to take it away.', cue: 'Oops! Take that one out',
                    target: function() { var r = rows()[at]; return r && r.querySelector('.lv-rm'); }};
          }
        }
        return null;
      },
      next: {target: '#lvNextBtn', say: '🎉 You did it! The vault is open. Tap Next Vault when you are ready.'}
    });
  }

  function selectLevel(idx) {
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    cancelPending();
    if (state.liveTimer) root.clearTimeout(state.liveTimer);
    state.liveTimer = null;
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    state.blocks = [];
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    state.sim = simulateLevel(lv, []);
    state.liveSig = programSig();
    state.lastSigs = [];
    state.renderSigs = [];
    state.fixes = 0;
    state.wonSig = null;
    animateTo(state.sim, true);
    if ($('lvGradeBadge')) $('lvGradeBadge').textContent = lv.grades + ' · ' + lv.concept;
    if ($('lvGoalTitle')) $('lvGoalTitle').textContent = 'Vault ' + lv.id + ': ' + lv.title;
    if ($('lvGoalText')) $('lvGoalText').textContent = lv.goal;
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#lvPanel', desc: '#lvGoalText', id: 'laservault'});
    setFeedback('Turn the mirrors so the laser hits the vault door.', 'idle');
    renderDots();
    renderPalette();
    renderProgram();
  }

  function loadSolution() {
    var lv = LEVELS[state.levelIdx];
    state.blocks = JSON.parse(JSON.stringify(lv.solution));
    renderProgram();
  }

  /** Test hook: work the program out now (no waiting for the settle timer). */
  function runProgram() {
    if (state.liveTimer) root.clearTimeout(state.liveTimer);
    return liveUpdate();
  }

  // Mirror bar as a turned rectangle (half length, half thickness).
  function barPoints(mx, my, deg, half, thick) {
    var r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    var nx = -s * thick, ny = c * thick;
    return [
      {x: mx - c * half + nx, y: my - s * half + ny},
      {x: mx + c * half + nx, y: my + s * half + ny},
      {x: mx + c * half - nx, y: my + s * half - ny},
      {x: mx - c * half - nx, y: my - s * half - ny}
    ];
  }

  /** A mirror that reads as a mirror at any angle: dark frame, silver glass, a shine. */
  function drawMirror(g, mx, my, deg, alpha) {
    var r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    g.fillStyle(0x241C35, alpha);
    g.fillPoints(barPoints(mx, my, deg, 31, 8), true);
    g.fillStyle(0xBFD9F2, alpha);
    g.fillPoints(barPoints(mx, my, deg, 28, 5), true);
    g.lineStyle(2.5, 0xFFFFFF, 0.95 * alpha);
    g.lineBetween(mx - c * 22 - s * 1.5, my - s * 22 + c * 1.5, mx + c * 6 - s * 1.5, my + s * 6 + c * 1.5);
    g.fillStyle(0xFFC233, alpha);
    g.fillCircle(mx, my, 4);
  }

  function mountStage() {
    var container = $('lvStage');
    if (!container || !root.ThinkaPhaser) return;
    root.ThinkaPhaser.load(function(Phaser) {
      if (!Phaser) {
        container.innerHTML = '<div class="lv-fallback">This game needs a newer browser.</div>';
        return;
      }
      var W = 880, H = 660;
      var TILE = 84;
      var OX = Math.floor((W - COLS * TILE) / 2);
      var OY = 88;

      var scene = {
        key: 'LaserVaultScene',
        create: function() {
          this.g = this.add.graphics();
          this.glow = this.add.graphics();
          if (Phaser.BlendModes && Phaser.BlendModes.ADD != null) {
            this.glow.setBlendMode(Phaser.BlendModes.ADD);
          }
          this.top = this.add.graphics();
          this.titleTxt = this.add.text(OX, 26, 'THINKA LASER VAULT · SECURITY GRID', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#FBF6EC'
          });
          this.powerTxt = this.add.text(W - OX, 28, 'LASER: READY', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '15px', fontStyle: 'bold', color: '#14B8A6'
          }).setOrigin(1, 0);
          // Mirror numbers on the board, so "mirror 2" is easy to find.
          state.scene = this;
          this.nums = [];
          for (var n = 0; n < 4; n++) {
            this.nums.push(this.add.text(0, 0, String(n + 1), {
              fontFamily: '"Andika", "Thinka Nunito", system-ui, sans-serif',
              fontSize: '17px', fontStyle: 'bold', color: '#241C35'
            }).setOrigin(0.5, 0.5).setDepth(5).setVisible(false));
          }
        },
        update: function() {
          var g = this.g;
          var gl = this.glow;
          var tp = this.top;
          g.clear();
          gl.clear();
          tp.clear();
          // Direct mode: the goal line and tutorial bubble sit where the title
          // was (the page header already names the game).
          this.titleTxt.setVisible(!document.body.classList.contains('tt-direct'));

          var lv = LEVELS[state.levelIdx];
          var sim = state.sim || simulateLevel(lv, []);
          var st = sim.state;
          var tr = sim.trace;
          if (!state.view) animateTo(sim, true);
          var now = Date.now();
          var v = viewAt(state.view, now);

          // Vault backdrop
          g.fillStyle(0x1B1530, 1);
          g.fillRoundedRect(0, 0, W, H, 16);

          var powered = tr.powered && v.moved;
          this.powerTxt.setText(powered ? ('LASER: ' + ({ ember: 'ORANGE', teal: 'GREEN', gold: 'YELLOW' }[st.emitter.color] || String(st.emitter.color).toUpperCase())) : 'LASER: OFF');
          this.powerTxt.setColor(powered ? '#14B8A6' : '#FFC233');

          // Grid floor tiles
          for (var y = 0; y < ROWS; y++) {
            for (var x = 0; x < COLS; x++) {
              var tx = OX + x * TILE;
              var ty = OY + y * TILE;
              g.fillStyle((x + y) % 2 === 0 ? 0x261E3F : 0x2C2348, 1);
              g.fillRoundedRect(tx + 3, ty + 3, TILE - 6, TILE - 6, 10);
              g.lineStyle(1.5, 0x3D3263, 1);
              g.strokeRoundedRect(tx + 3, ty + 3, TILE - 6, TILE - 6, 10);
            }
          }

          function cx(gx) { return OX + gx * TILE + TILE / 2; }
          function cy(gy) { return OY + gy * TILE + TILE / 2; }

          // Pressure plates (lit once the bot or a crate has arrived)
          st.plates.forEach(function(p) {
            var px = cx(p.x), py = cy(p.y);
            var active = v.moved && ((st.bot.x === p.x && st.bot.y === p.y) || st.crates.some(function(c){ return c.x === p.x && c.y === p.y; }));
            g.fillStyle(active ? 0x1FA463 : 0x8B6CF6, 0.35);
            g.fillRoundedRect(px - 28, py - 28, 56, 56, 10);
            g.lineStyle(3, active ? 0x1FA463 : 0xFFC233, 1);
            g.strokeRoundedRect(px - 26, py - 26, 52, 52, 10);
          });

          // Crates
          v.crates.forEach(function(c) {
            var px = cx(c.x), py = cy(c.y);
            g.fillStyle(0xFFC233, 1);
            g.fillRoundedRect(px - 24, py - 24, 48, 48, 8);
            g.lineStyle(3, 0x241C35, 1);
            g.strokeRoundedRect(px - 24, py - 24, 48, 48, 8);
            g.lineBetween(px - 18, py - 18, px + 18, py + 18);
            g.lineBetween(px + 18, py - 18, px - 18, py + 18);
          });

          // Emitter
          var ex = cx(st.emitter.x), ey = cy(st.emitter.y);
          var eHex = BEAM_HEX[st.emitter.color] || 0xFF5A1F;
          g.fillStyle(0x241C35, 1);
          g.fillRoundedRect(ex - 28, ey - 28, 56, 56, 12);
          g.lineStyle(3, eHex, 1);
          g.strokeRoundedRect(ex - 28, ey - 28, 56, 56, 12);
          g.fillStyle(eHex, 1);
          g.fillCircle(ex, ey, 14);

          // Splitters
          st.splitters.forEach(function(sp) {
            var sx = cx(sp.x), sy = cy(sp.y);
            g.fillStyle(0x14B8A6, 0.85);
            g.fillTriangle(sx, sy - 26, sx + 26, sy, sx, sy + 26);
            g.fillTriangle(sx, sy - 26, sx - 26, sy, sx, sy + 26);
            g.lineStyle(2.5, 0xFBF6EC, 1);
            g.strokeCircle(sx, sy, 10);
          });

          // Mirrors: a stand, the mirror at its live angle, and its number.
          var nums = this.nums;
          nums.forEach(function(t) { t.setVisible(false); });
          st.mirrors.forEach(function(m, idx) {
            var mx = cx(m.x), my = cy(m.y);
            g.fillStyle(0x3A2F5E, 1);
            g.fillCircle(mx, my, 32);
            g.lineStyle(2, 0x5B4E8A, 1);
            g.strokeCircle(mx, my, 32);
            drawMirror(tp, mx, my, v.deg[idx], 1);
            if (nums[idx]) {
              tp.fillStyle(0xFFC233, 1);
              tp.fillCircle(mx - 27, my - 27, 13);
              tp.lineStyle(2.5, 0x241C35, 1);
              tp.strokeCircle(mx - 27, my - 27, 13);
              nums[idx].setPosition(mx - 27, my - 27).setVisible(true);
            }
          });

          // Vault Doors (open once the beam has really arrived)
          st.doors.forEach(function(d) {
            var open = d.open && v.lit;
            var dx = cx(d.x), dy = cy(d.y);
            var dHex = open ? 0x1FA463 : (d.color ? BEAM_HEX[d.color] : 0x8B6CF6);
            g.fillStyle(open ? 0x1FA463 : 0x241C35, 1);
            g.fillRoundedRect(dx - 30, dy - 30, 60, 60, 12);
            g.lineStyle(4, dHex, 1);
            g.strokeRoundedRect(dx - 30, dy - 30, 60, 60, 12);
            // Receiver gem
            g.fillStyle(open ? 0xFFC233 : dHex, 1);
            g.fillCircle(dx, dy, open ? 16 : 11);
            if (open) {
              var burst = 0.5 + 0.5 * Math.sin(now / 140);
              gl.lineStyle(4, 0x1FA463, 0.5 * burst);
              gl.strokeCircle(dx, dy, 34 + 6 * burst);
            }
          });

          // Additive-glow laser beam, running out to how far it has reached.
          var shimmer = 0.78 + 0.22 * Math.sin(now / 120);
          var segs = state.view.segs;
          for (var si = 0; si < segs.length && si < v.reach; si++) {
            var seg = segs[si];
            var col = BEAM_HEX[seg.color] || 0xFF5A1F;
            var part = Math.min(1, v.reach - si);
            var x1 = cx(seg.x1), y1 = cy(seg.y1);
            var x2 = x1 + (cx(seg.x2) - x1) * part, y2 = y1 + (cy(seg.y2) - y1) * part;
            gl.lineStyle(16, col, 0.28 * shimmer);
            gl.lineBetween(x1, y1, x2, y2);
            gl.lineStyle(8, col, 0.7 * shimmer);
            gl.lineBetween(x1, y1, x2, y2);
            tp.lineStyle(3, 0xFBF6EC, 0.95);
            tp.lineBetween(x1, y1, x2, y2);
            if (part < 1 || si === segs.length - 1) {
              // The beam's tip glows where it stops.
              gl.fillStyle(col, 0.55 * shimmer);
              gl.fillCircle(x2, y2, 9);
            }
          }

          // Tutorial preview (Cycle 11): while the program is empty a
          // see-through mirror turns and its beam bounces on to the door.
          var demo = state.demo;
          if (demo && demo.sim && state.blocks.length === 0) {
            var ph = ((now - demo.t0) % 2600) / 2600;
            var a = ph < 0.15 ? ph / 0.15 : (ph > 0.85 ? (1 - ph) / 0.15 : 1);
            demo.sim.state.mirrors.forEach(function(m, mi) {
              if (m.turns === 0) return;
              var base = lv.mirrors[mi] ? lv.mirrors[mi].angle * 45 : 0;
              drawMirror(tp, cx(m.x), cy(m.y), base + m.turns * 45 * Math.min(1, ph / 0.3), 0.55 * a);
            });
            var reach = Math.min(1, ph / 0.7);
            var dsegs = demo.sim.trace.segments;
            dsegs.forEach(function(seg, di) {
              var f = Math.max(0, Math.min(1, reach * dsegs.length - di));
              if (f <= 0) return;
              var x1 = cx(seg.x1), y1 = cy(seg.y1);
              var x2 = x1 + (cx(seg.x2) - x1) * f, y2 = y1 + (cy(seg.y2) - y1) * f;
              gl.lineStyle(12, 0xFFC233, 0.45 * a);
              gl.lineBetween(x1, y1, x2, y2);
              tp.lineStyle(3, 0xFFF4D6, 0.9 * a);
              tp.lineBetween(x1, y1, x2, y2);
            });
          }

          // Thinka Bot
          var bx = cx(v.bot.x), by = cy(v.bot.y);
          tp.fillStyle(0x14B8A6, 1);
          tp.fillRoundedRect(bx - 20, by - 20, 40, 40, 10);
          tp.lineStyle(3, 0xFBF6EC, 1);
          tp.strokeRoundedRect(bx - 20, by - 20, 40, 40, 10);
          tp.fillStyle(0x241C35, 1);
          tp.fillCircle(bx - 6, by - 3, 3.5);
          tp.fillCircle(bx + 6, by - 3, 3.5);
          // Direction indicator dot
          tp.fillStyle(0xFFC233, 1);
          tp.fillCircle(bx + DX[st.bot.dir] * 14, by + DY[st.bot.dir] * 14, 4.5);
        }
      };

      root.ThinkaPhaser.mount(container, {
        width: W,
        height: H,
        backgroundColor: '#1B1530',
        scene: scene
      });
    });
  }

  function init() {
    loadProgress();
    if ($('lvResetBtn')) $('lvResetBtn').onclick = function() {
      state.blocks = [];
      renderProgram();
    };
    if ($('lvNextBtn')) $('lvNextBtn').onclick = function() {
      selectLevel((state.levelIdx + 1) % LEVELS.length);
    };
    if ($('lvHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      // Three-step hints (Cycle 5): question, idea, small nudge; never the answer.
      root.ThinkaTutorial.hintButton({button: '#lvHintBtn', glowFor: chip,
        level: function() { return LEVELS[state.levelIdx].id; },
        hints: function() { return LEVELS[state.levelIdx].hints; }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#lvHintBtn',
        level: function() { return LEVELS[state.levelIdx].id; },
        howTo: {title: 'How to play Laser Vault', steps: [
          {icon: '👆', text: 'Tap a block to add it to your program.'},
          {icon: '🪞', text: 'Each block works at once: watch the mirrors turn.'},
          {icon: '🔓', text: 'Bounce the laser into the vault door to open it!'}
        ]}});
    }
    if ($('lvSoundBtn')) {
      $('lvSoundBtn').onclick = function() {
        if (!root.ThinkaSynth) return;
        var next = !root.ThinkaSynth.isMuted();
        root.ThinkaSynth.setMuted(next);
        $('lvSoundBtn').textContent = next ? 'Sound: Off' : 'Sound: On';
      };
    }
    selectLevel(0);
    mountTutorial();
    mountStage();
  }

  root.ThinkaLaserVault = {
    LEVELS: LEVELS,
    simulateLevel: simulateLevel,
    verifyAllLevels: verifyAllLevels,
    selectLevel: selectLevel,
    loadSolution: loadSolution,
    runProgram: runProgram,
    getState: function() {
      return {
        levelIdx: state.levelIdx,
        levelId: LEVELS[state.levelIdx].id,
        completedCount: Object.keys(state.completed).length
      };
    },
    // Test hook (Cycle 12): what the live stage shows right now.
    liveState: function() {
      var v = state.view ? viewAt(state.view, Date.now()) : null;
      var sim = state.sim;
      return {
        level: LEVELS[state.levelIdx].id,
        blocks: state.blocks.length,
        pass: !!(sim && sim.pass),
        ruleMissing: sim ? sim.ruleMissing : null,
        powered: !!(sim && sim.trace.powered),
        angles: sim ? sim.state.mirrors.map(function(m) { return m.angle; }) : [],
        shownDeg: v ? v.deg.map(function(d) { return Math.round(d * 10) / 10; }) : [],
        targetDeg: state.view ? state.view.to.deg.slice() : [],
        moving: !!(v && !v.moved),
        beamSegments: state.view ? state.view.segs.length : 0,
        beamShown: v ? Math.round(v.reach * 100) / 100 : 0,
        doorsLit: !!(v && v.lit && sim && sim.trace.allDoorsOpen),
        pendingWin: !!state.pending,
        wins: state.wins,
        fixes: state.fixes,
        firstTry: state.fixes === 0,
        // Mirror numbers drawn on the board (number + canvas spot).
        numbers: state.scene ? state.scene.nums.filter(function(t) { return t.visible; }).map(function(t) {
          return {text: t.text, x: Math.round(t.x), y: Math.round(t.y)};
        }) : []
      };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
