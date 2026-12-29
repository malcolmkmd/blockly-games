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

  // Mirror angles: 0 = flat (blocks), 1 = '/' (E<->N, W<->S), 2 = vertical (blocks), 3 = '\' (E<->S, W<->N)
  function reflectDir(angle, dir) {
    var a = ((angle % 4) + 4) % 4;
    if (a === 1) { // '/'
      if (dir === 0) return 3;
      if (dir === 3) return 0;
      if (dir === 2) return 1;
      if (dir === 1) return 2;
    } else if (a === 3) { // '\'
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
      mirrors: (lv.mirrors || []).map(function(m) { return { x: m.x, y: m.y, angle: m.angle }; }),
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
    var fired = false;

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
        else if (b.type === 'fire_beam') fired = true;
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
      fired: fired,
      reason: reason,
      ruleMissing: ruleMissing,
      ran: ran
    };
  }

  var LEVELS = [
    {
      id: 1, grades: 'Gr 4–5', concept: 'Cause and effect', parBlocks: 2,
      title: 'First Reflection',
      mission: ['🔦', 'Bounce the laser into the vault'],
      goal: 'Turn mirror 1 right once so the orange laser bounces down into the vault door. Then fire!',
      hints: [
        'Where does the laser hit now? Where should it go?',
        'Turning a mirror changes where the beam bounces.',
        {say: 'Try turning mirror 1. Which way sends it down?', glow: 'rotate_m0_r'}
      ],
      bot: { x: 1, y: 4, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'ember' },
      mirrors: [{ x: 4, y: 1, angle: 2 }], // needs angle 3 ('\')
      doors: [{ x: 4, y: 5 }],
      palette: ['rotate_m0_r', 'rotate_m0_l', 'fire_beam'],
      solution: [{ type: 'rotate_mirror', index: 0, dir: 'right' }, { type: 'fire_beam' }]
    },
    {
      id: 2, grades: 'Gr 4–5', concept: 'Sequence', parBlocks: 3,
      title: 'Double Bounce',
      mission: ['🔄', 'Turn 2 mirrors round the corner'],
      goal: 'Turn mirror 1 right and mirror 2 right, so the laser bounces around the corner into the vault.',
      hints: [
        'How many mirrors does the beam touch on its way?',
        'Each mirror can turn so the beam goes round the corner.',
        {say: 'Turn mirror 1 first. Then look at mirror 2.', glow: 'rotate_m0_r'}
      ],
      bot: { x: 1, y: 4, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'ember' },
      mirrors: [{ x: 4, y: 1, angle: 2 }, { x: 4, y: 4, angle: 2 }], // M0->3('\'), M1->3('\') -> East
      doors: [{ x: 8, y: 4 }],
      palette: ['rotate_m0_r', 'rotate_m1_r', 'fire_beam'],
      solution: [
        { type: 'rotate_mirror', index: 0, dir: 'right' },
        { type: 'rotate_mirror', index: 1, dir: 'right' },
        { type: 'fire_beam' }
      ]
    },
    {
      id: 3, grades: 'Gr 4–5', concept: 'Moving the bot', parBlocks: 3,
      title: 'Power Plate',
      mission: ['⚡', 'Step onto the glowing plate'],
      goal: 'Move Thinka Bot forward 2 squares onto the glowing plate. That switches the laser on!',
      hints: [
        'The laser is off. What turns it on?',
        'Standing on the glowing plate switches the laser on.',
        {say: 'How many squares away is the plate?', glow: 'move'}
      ],
      bot: { x: 1, y: 4, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'teal' },
      plates: [{ x: 3, y: 4 }],
      doors: [{ x: 8, y: 1 }],
      palette: ['move', 'turn_left', 'turn_right', 'fire_beam'],
      solution: [{ type: 'move' }, { type: 'move' }, { type: 'fire_beam' }]
    },
    {
      id: 4, grades: 'Gr 4–5', concept: 'Putting steps together', parBlocks: 4,
      title: 'Power and Aim',
      mission: ['⚡', 'Power up, then aim mirror 1'],
      goal: 'Move Thinka Bot onto the plate, then turn mirror 1 right to open the vault.',
      hints: [
        'What switches the laser on? Where should the beam go?',
        'First power up, then aim.',
        {say: 'Walk to the plate first.', glow: 'move'}
      ],
      bot: { x: 2, y: 4, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'gold' },
      plates: [{ x: 4, y: 4 }],
      mirrors: [{ x: 6, y: 1, angle: 2 }], // -> 3('\') -> South to (6,5)
      doors: [{ x: 6, y: 5 }],
      palette: ['move', 'rotate_m0_r', 'fire_beam'],
      solution: [
        { type: 'move' }, { type: 'move' },
        { type: 'rotate_mirror', index: 0, dir: 'right' },
        { type: 'fire_beam' }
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
        {say: 'Look closely at mirror 2.', glow: 'rotate_m1_r'}
      ],
      bot: { x: 1, y: 5, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'ember' },
      mirrors: [
        { x: 3, y: 1, angle: 3 }, // '\' -> S
        { x: 3, y: 4, angle: 1 }, // WRONG '/' (goes W), needs 3('\') -> E
        { x: 7, y: 4, angle: 1 }  // '/' -> N to (7,0)
      ],
      doors: [{ x: 7, y: 0 }],
      palette: ['rotate_m0_r', 'rotate_m1_r', 'rotate_m2_r', 'fire_beam'],
      solution: [
        { type: 'rotate_mirror', index: 1, dir: 'right' },
        { type: 'rotate_mirror', index: 1, dir: 'right' },
        { type: 'fire_beam' }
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
      bot: { x: 0, y: 5, dir: 0 },
      emitter: { x: 0, y: 0, dir: 0, color: 'teal' },
      mirrors: [
        { x: 3, y: 0, angle: 2 }, // -> 3('\') -> S
        { x: 3, y: 3, angle: 2 }, // -> 3('\') -> E
        { x: 6, y: 3, angle: 0 }, // -> 1('/') -> N
        { x: 6, y: 1, angle: 0 }  // -> 1('/') -> E to (8,1)
      ],
      doors: [{ x: 8, y: 1 }],
      palette: ['repeat_4_next', 'rotate_next_r', 'fire_beam'],
      solution: [
        { type: 'repeat', times: 4, body: [{ type: 'rotate_mirror', index: 'next', dir: 'right' }] },
        { type: 'fire_beam' }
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
        {say: 'Try the “Keep turning mirror 1” block.', glow: 'repeat_until_m0'}
      ],
      bot: { x: 1, y: 4, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'gold' },
      mirrors: [{ x: 5, y: 1, angle: 0 }], // needs 3('\') -> S to (5,5)
      doors: [{ x: 5, y: 5 }],
      palette: ['repeat_until_m0', 'rotate_m0_r', 'fire_beam'],
      solution: [
        { type: 'repeat_until', cond: 'beam_hits_target', body: [{ type: 'rotate_mirror', index: 0, dir: 'right' }] },
        { type: 'fire_beam' }
      ]
    },
    {
      id: 8, grades: 'Gr 6–7', concept: 'Planning', parBlocks: 2,
      title: 'Splitter Crystal',
      mission: ['💎', 'Aim at the crystal to open both doors'],
      goal: 'Aim mirror 1 at the splitter crystal. It splits the beam up AND down to open both vault doors!',
      hints: [
        'Where is the splitter crystal? What does it do to the beam?',
        'Aim the beam at the crystal, and it opens both doors.',
        {say: 'Turn mirror 1 first. Is the beam on the crystal yet?', glow: 'rotate_m0_r'}
      ],
      bot: { x: 1, y: 5, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'teal' },
      mirrors: [{ x: 3, y: 1, angle: 2 }, { x: 3, y: 3, angle: 2 }], // M0->3('\') S, M1->3('\') E into splitter at (6,3)
      splitters: [{ x: 6, y: 3 }], // splits E -> S (6,5) and N (6,0)
      doors: [{ x: 6, y: 0 }, { x: 6, y: 5 }],
      palette: ['rotate_m0_r', 'rotate_m1_r', 'fire_beam'],
      solution: [
        { type: 'rotate_mirror', index: 0, dir: 'right' },
        { type: 'rotate_mirror', index: 1, dir: 'right' },
        { type: 'fire_beam' }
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
      bot: { x: 1, y: 4, dir: 0 },
      emitter: { x: 0, y: 2, dir: 0, color: 'ember' },
      plates: [{ x: 2, y: 4 }],
      doors: [{ x: 8, y: 2, color: 'teal' }],
      palette: ['move', 'if_plate_teal', 'colour_gold', 'fire_beam'],
      solution: [
        { type: 'move' },
        { type: 'if_cond', cond: 'plate_pressed', thenBody: [{ type: 'change_colour', color: 'teal' }], elseBody: [] },
        { type: 'fire_beam' }
      ]
    },
    {
      id: 10, grades: 'Gr 8–9', concept: 'Both at once (AND)', parBlocks: 4,
      title: 'Two Plates at Once (AND)',
      mission: ['📦', 'Press both plates at the same time'],
      goal: 'Both plates must be pressed at the same time! Push the crate onto plate 1, then step onto plate 2.',
      hints: [
        'Two plates must be pressed. How can you press both at once?',
        'Moving into the crate pushes it forward.',
        {say: 'Push the crate onto plate 1 first.', glow: 'move'}
      ],
      bot: { x: 1, y: 4, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'ember' },
      crates: [{ x: 2, y: 4 }],
      plates: [{ x: 4, y: 4 }, { x: 3, y: 4 }], // Push crate 2 tiles east to (4,4); bot lands on (3,4)!
      doors: [{ x: 8, y: 1 }],
      palette: ['move', 'turn_left', 'turn_right', 'fire_beam'],
      solution: [
        { type: 'move' },
        { type: 'move' },
        { type: 'fire_beam' }
      ]
    },
    {
      id: 11, grades: 'Gr 8–9', concept: 'Making your own block', parBlocks: 4, requireRule: 'define_3x',
      title: 'Make Your Own Block',
      mission: ['🧩', 'Make an Aim block, use it 3 times'],
      goal: 'Make an "Aim next mirror" block once, then use it 3 times to line up all 3 mirrors!',
      hints: [
        'How many mirrors need lining up? Is each job the same?',
        'Make a block once, then use it again for each mirror.',
        {say: 'Fill “Make Aim next mirror” first.', glow: 'define_align'}
      ],
      bot: { x: 0, y: 5, dir: 0 },
      emitter: { x: 0, y: 1, dir: 0, color: 'gold' },
      mirrors: [
        { x: 2, y: 1, angle: 2 }, // -> 3('\') S
        { x: 2, y: 4, angle: 2 }, // -> 3('\') E
        { x: 7, y: 4, angle: 0 }  // -> 1('/') N to (7,0)
      ],
      doors: [{ x: 7, y: 0 }],
      palette: ['define_align', 'call_align', 'fire_beam'],
      solution: [
        { type: 'define', name: 'align_next', body: [{ type: 'rotate_mirror', index: 'next', dir: 'right' }, { type: 'fire_beam' }] },
        { type: 'call', name: 'align_next' },
        { type: 'call', name: 'align_next' },
        { type: 'call', name: 'align_next' }
      ]
    },
    {
      id: 12, grades: 'Gr 8–9', concept: 'Master vault', parBlocks: 5,
      title: 'The Grand Laser Vault',
      mission: ['🏆', 'Open both yellow vault doors'],
      goal: 'Push the crate onto plate 1 (your bot ends up on plate 2). Make the beam yellow, then aim mirror 1 at the splitter to open both yellow doors!',
      hints: [
        'What colour are the doors? What switches the laser on?',
        'You know every block here from earlier vaults.',
        {say: 'Push the crate first. Your bot ends on plate 2.', glow: 'move'}
      ],
      bot: { x: 1, y: 4, dir: 0 },
      emitter: { x: 0, y: 2, dir: 0, color: 'ember' },
      crates: [{ x: 2, y: 4 }],
      plates: [{ x: 4, y: 4 }, { x: 3, y: 4 }],
      mirrors: [{ x: 3, y: 2, angle: 2 }, { x: 3, y: 3, angle: 2 }], // M0->3('\') S to (3,3), M1->3('\') E to splitter (6,3)
      splitters: [{ x: 6, y: 3 }],
      doors: [{ x: 6, y: 0, color: 'gold' }, { x: 6, y: 5, color: 'gold' }],
      palette: ['move', 'colour_gold', 'rotate_m0_r', 'rotate_m1_r', 'fire_beam'],
      solution: [
        { type: 'move' },
        { type: 'move' },
        { type: 'change_colour', color: 'gold' },
        { type: 'rotate_mirror', index: 0, dir: 'right' },
        { type: 'rotate_mirror', index: 1, dir: 'right' },
        { type: 'fire_beam' }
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
    fire_beam: { label: 'Fire laser', block: { type: 'fire_beam' }, color: '#FF5A1F' },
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
      label: 'Make “Aim next mirror”: turn + fire',
      block: { type: 'define', name: 'align_next', body: [{ type: 'rotate_mirror', index: 'next', dir: 'right' }, { type: 'fire_beam' }] },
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
    if (b.type === 'change_colour') return 'Make the beam ' + (b.color === 'ember' ? 'orange' : b.color);
    if (b.type === 'fire_beam') return 'Fire laser';
    if (b.type === 'repeat') return 'Repeat ' + b.times + ' times: turn the next mirror';
    if (b.type === 'repeat_until') return 'Keep turning mirror 1 until the beam hits the vault';
    if (b.type === 'if_cond') return 'If the plate is pressed → make the beam green';
    if (b.type === 'define') return 'Make “Aim next mirror”: turn + fire';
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

  var state = {
    levelIdx: 0,
    blocks: [],
    completed: {},
    sim: null,
    pulse: 0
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
      btn.onclick = function() {
        if (root.ThinkaSynth) { root.ThinkaSynth.unlock(); root.ThinkaSynth.laserClick(); }
        state.blocks.push(JSON.parse(JSON.stringify(def.block)));
        renderProgram();
      };
      pal.appendChild(btn);
    });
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

  function renderProgram() {
    if (window.ThinkaBlocks && !renderProgram._tbWired) {
      renderProgram._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#lvPalette", program: "#lvProgram", getList: function() { return state.blocks; }, render: renderProgram });
    }
    var list = $('lvProgram');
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
      row.className = 'lv-block';
      if (root.ThinkaTutorial && root.ThinkaTutorial.tagRow) root.ThinkaTutorial.tagRow(row, b);
      row.style.setProperty('--tt-accent', accentFor(b));
      var num = document.createElement('span');
      num.className = 'tt-step-num';
      num.textContent = String(idx + 1);
      row.appendChild(num);
      var lbl = document.createElement('span');
      lbl.textContent = blockLabel(b);
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'lv-rm';
      rm.textContent = '×';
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
        target: chip('rotate_m0_r'), tip: 'Aim mirror 1 at the crystal'},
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

  function nudgeFor(lv, res) {
    if (res.ruleMissing) return {message: 'The vault opened, but this vault wants a special block.', tip: res.ruleMissing};
    if (!res.trace.powered) {
      return {message: 'The laser has no power yet.',
              tip: lv.id === 10 || lv.id === 12 ? 'Push the crate onto plate 1, then stand on plate 2.' : 'Move the bot onto the glowing plate first.'};
    }
    var doors = res.state.doors || [];
    var shut = doors.filter(function(d) { return !d.open; }).length;
    var coloured = doors.some(function(d) { return d.color && d.color !== res.state.emitter.color; });
    if (coloured) return {message: 'Not quite! The beam needs to match the door’s colour.', tip: 'Change the beam to the door’s colour before you fire.'};
    return {message: 'The beam missed ' + (shut === 1 ? 'the vault door.' : shut + ' vault doors.'),
            tip: 'Watch where the beam stops. Turn that mirror one more time, or the other way.'};
  }

  function afterRun(lv, res) {
    var T = root.ThinkaTutorial;
    if (!T || !T.playRun) return;
    var idx = state.levelIdx;
    var last = idx >= LEVELS.length - 1;
    T.playRun({
      container: '#lvProgram', steps: res.ran, pass: res.pass,
      nudge: res.pass ? null : nudgeFor(lv, res),
      onDone: function() {
        if (!res.pass || state.levelIdx !== idx) return;
        T.showWinAutoAdvance({
          level: lv.id, unit: 'Vault', nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
          blocks: res.blockCount, par: parFor(lv), app: 'laservault',
          cheer: last ? 'You beat every vault! The Grand Laser Vault is open.' : 'Awesome! You opened Vault ' + lv.id + '!',
          onNext: function() { selectLevel(idx + 1); }
        });
      }
    });
  }

  // Level 1 guided tutorial: Turn mirror 1 right, Fire laser, Run & Fire.
  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    var WANT = [{type: 'rotate_mirror', index: 0, dir: 'right'}, {type: 'fire_beam'}];
    function rows() { var l = $('lvProgram'); return l ? l.querySelectorAll(':scope > .lv-block') : []; }
    // Spots in the vault (canvas 880 x 660, tiles 84 px from x 62, y 88).
    function cell(x, y) {
      return function() { return T.canvasRect('#lvStage canvas', 62 + x * 84, 88 + y * 84, 84, 84, 880, 660); };
    }
    var lv1 = LEVELS[0];
    var mirror = cell(lv1.mirrors[0].x, lv1.mirrors[0].y);
    var door = cell(lv1.doors[0].x, lv1.doors[0].y);
    // Show, don't tell: a see-through mirror turns and its new beam bounces into the door.
    function preview(on) {
      state.demo = on ? {sim: simulateLevel(lv1, [WANT[0], WANT[1]]), t0: Date.now()} : null;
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
      runButton: '#lvRunBtn',
      steps: [
        {say: 'The laser hits mirror 1 and misses the door. Tap “Turn mirror 1 right”.',
         cue: 'Turn this mirror to the door', look: mirror, demo: preview,
         target: '#lvPalette [data-add="rotate_m0_r"]',
         done: function() { return sameBlock(state.blocks[0], WANT[0]); }},
        {say: 'Now the mirror points at the vault door. Tap “Fire laser”.',
         cue: 'Now fire the laser', look: door,
         target: '#lvPalette [data-add="fire_beam"]',
         done: function() { return sameBlock(state.blocks[1], WANT[1]); }}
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
      run: {target: '#lvRunBtn', say: 'Awesome! Now press Run & Fire to open the vault!', cue: 'Run it and watch the laser!', look: door},
      next: {target: '#lvNextBtn', say: '🎉 You did it! The vault is open. Tap Next Vault when you are ready.'}
    });
  }

  function selectLevel(idx) {
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    state.blocks = [];
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    state.sim = simulateLevel(lv, []);
    if ($('lvGradeBadge')) $('lvGradeBadge').textContent = lv.grades + ' · ' + lv.concept;
    if ($('lvGoalTitle')) $('lvGoalTitle').textContent = 'Vault ' + lv.id + ': ' + lv.title;
    if ($('lvGoalText')) $('lvGoalText').textContent = lv.goal;
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#lvPanel', desc: '#lvGoalText', id: 'laservault'});
    setFeedback('Turn the mirrors so the laser hits the vault door, then press Run & Fire!', 'idle');
    renderDots();
    renderPalette();
    renderProgram();
  }

  function loadSolution() {
    var lv = LEVELS[state.levelIdx];
    state.blocks = JSON.parse(JSON.stringify(lv.solution));
    renderProgram();
  }

  function runProgram() {
    if (root.ThinkaSynth) root.ThinkaSynth.unlock();
    var lv = LEVELS[state.levelIdx];
    var sim = simulateLevel(lv, state.blocks);
    if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(sim.pass, lv.id);
    state.sim = sim;
    state.pulse = 1.0;

    if (sim.pass) {
      var prev = state.completed[lv.id] || 0;
      state.completed[lv.id] = Math.max(prev, sim.stars);
      saveProgress();
      renderDots();
      setFeedback('Vault ' + lv.id + ' unlocked! ' + sim.stars + '★ — ' + lv.concept + ' done!', 'pass');
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
      if (root.ThinkaSynth) root.ThinkaSynth.vaultUnlock();
    } else {
      setFeedback('Not unlocked yet: ' + sim.reason, 'retry');
      if (root.ThinkaSynth) root.ThinkaSynth.laserHum(260);
    }
    afterRun(lv, sim);
    return sim;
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
          this.titleTxt = this.add.text(OX, 26, 'THINKA LASER VAULT · SECURITY GRID', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#FBF6EC'
          });
          this.powerTxt = this.add.text(W - OX, 28, 'LASER: READY', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '15px', fontStyle: 'bold', color: '#14B8A6'
          }).setOrigin(1, 0);
        },
        update: function() {
          var g = this.g;
          var gl = this.glow;
          g.clear();
          gl.clear();
          // Direct mode: the goal line and tutorial bubble sit where the title
          // was (the page header already names the game).
          this.titleTxt.setVisible(!document.body.classList.contains('tt-direct'));

          var sim = state.sim || simulateLevel(LEVELS[state.levelIdx], []);
          var st = sim.state;
          var tr = sim.trace;

          // Vault backdrop
          g.fillStyle(0x1B1530, 1);
          g.fillRoundedRect(0, 0, W, H, 16);

          this.powerTxt.setText(tr.powered ? ('LASER: ' + ({ ember: 'ORANGE', teal: 'GREEN', gold: 'YELLOW' }[st.emitter.color] || String(st.emitter.color).toUpperCase())) : 'LASER: OFF');
          this.powerTxt.setColor(tr.powered ? '#14B8A6' : '#FFC233');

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

          // Pressure plates
          st.plates.forEach(function(p) {
            var px = cx(p.x), py = cy(p.y);
            var active = (st.bot.x === p.x && st.bot.y === p.y) || st.crates.some(function(c){ return c.x === p.x && c.y === p.y; });
            g.fillStyle(active ? 0x1FA463 : 0x8B6CF6, 0.35);
            g.fillRoundedRect(px - 28, py - 28, 56, 56, 10);
            g.lineStyle(3, active ? 0x1FA463 : 0xFFC233, 1);
            g.strokeRoundedRect(px - 26, py - 26, 52, 52, 10);
          });

          // Crates
          st.crates.forEach(function(c) {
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

          // Mirrors
          st.mirrors.forEach(function(m, idx) {
            var mx = cx(m.x), my = cy(m.y);
            g.fillStyle(0x3A2F5E, 1);
            g.fillCircle(mx, my, 24);
            var a = ((m.angle % 4) + 4) % 4;
            g.lineStyle(6, 0xFFC233, 1);
            if (a === 0) g.lineBetween(mx - 24, my, mx + 24, my);
            else if (a === 1) g.lineBetween(mx - 20, my + 20, mx + 20, my - 20); // '/'
            else if (a === 2) g.lineBetween(mx, my - 24, mx, my + 24);
            else g.lineBetween(mx - 20, my - 20, mx + 20, my + 20); // '\'
            g.lineStyle(2, 0xFBF6EC, 1);
            g.strokeCircle(mx, my, 6);
          });

          // Vault Doors
          st.doors.forEach(function(d) {
            var dx = cx(d.x), dy = cy(d.y);
            var dHex = d.open ? 0x1FA463 : (d.color ? BEAM_HEX[d.color] : 0x8B6CF6);
            g.fillStyle(d.open ? 0x1FA463 : 0x241C35, 1);
            g.fillRoundedRect(dx - 30, dy - 30, 60, 60, 12);
            g.lineStyle(4, dHex, 1);
            g.strokeRoundedRect(dx - 30, dy - 30, 60, 60, 12);
            // Receiver gem
            g.fillStyle(d.open ? 0xFFC233 : dHex, 1);
            g.fillCircle(dx, dy, d.open ? 16 : 11);
          });

          // Additive-glow Laser Beams
          var shimmer = 0.78 + 0.22 * Math.sin(Date.now() / 120);
          tr.segments.forEach(function(seg) {
            var col = BEAM_HEX[seg.color] || 0xFF5A1F;
            var x1 = cx(seg.x1), y1 = cy(seg.y1), x2 = cx(seg.x2), y2 = cy(seg.y2);
            // Wide outer additive glow
            gl.lineStyle(16, col, 0.28 * shimmer);
            gl.lineBetween(x1, y1, x2, y2);
            gl.lineStyle(8, col, 0.7 * shimmer);
            gl.lineBetween(x1, y1, x2, y2);
            // Hot core
            g.lineStyle(3, 0xFBF6EC, 0.95);
            g.lineBetween(x1, y1, x2, y2);
          });

          // Tutorial preview (Cycle 11): a see-through mirror turns and its
          // new beam bounces on to the door, so the child sees what the block does.
          var demo = state.demo;
          if (demo && demo.sim) {
            var ph = ((Date.now() - demo.t0) % 2600) / 2600;
            var a = ph < 0.15 ? ph / 0.15 : (ph > 0.85 ? (1 - ph) / 0.15 : 1);
            demo.sim.state.mirrors.forEach(function(m, mi) {
              if (m.angle === st.mirrors[mi].angle) return;
              var mx = cx(m.x), my = cy(m.y);
              g.lineStyle(7, 0xFFC233, 0.75 * a);
              var ang = ((m.angle % 4) + 4) % 4;
              if (ang === 0) g.lineBetween(mx - 24, my, mx + 24, my);
              else if (ang === 1) g.lineBetween(mx - 20, my + 20, mx + 20, my - 20);
              else if (ang === 2) g.lineBetween(mx, my - 24, mx, my + 24);
              else g.lineBetween(mx - 20, my - 20, mx + 20, my + 20);
            });
            var reach = Math.min(1, ph / 0.7);
            var segs = demo.sim.trace.segments;
            segs.forEach(function(seg, si) {
              var f = Math.max(0, Math.min(1, reach * segs.length - si));
              if (f <= 0) return;
              var x1 = cx(seg.x1), y1 = cy(seg.y1);
              var x2 = x1 + (cx(seg.x2) - x1) * f, y2 = y1 + (cy(seg.y2) - y1) * f;
              gl.lineStyle(12, 0xFFC233, 0.45 * a);
              gl.lineBetween(x1, y1, x2, y2);
              g.lineStyle(3, 0xFFF4D6, 0.9 * a);
              g.lineBetween(x1, y1, x2, y2);
            });
          }

          // Thinka Bot
          var bx = cx(st.bot.x), by = cy(st.bot.y);
          g.fillStyle(0x14B8A6, 1);
          g.fillRoundedRect(bx - 20, by - 20, 40, 40, 10);
          g.lineStyle(3, 0xFBF6EC, 1);
          g.strokeRoundedRect(bx - 20, by - 20, 40, 40, 10);
          g.fillStyle(0x241C35, 1);
          g.fillCircle(bx - 6, by - 3, 3.5);
          g.fillCircle(bx + 6, by - 3, 3.5);
          // Direction indicator dot
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(bx + DX[st.bot.dir] * 14, by + DY[st.bot.dir] * 14, 4.5);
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
    if ($('lvRunBtn')) $('lvRunBtn').onclick = function() { runProgram(); };
    if ($('lvResetBtn')) $('lvResetBtn').onclick = function() {
      state.blocks = [];
      state.sim = simulateLevel(LEVELS[state.levelIdx], []);
      renderProgram();
      setFeedback('Vault reset! Try new steps.', 'idle');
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
          {icon: '🔢', text: 'The vault bot does the blocks in order.'},
          {icon: '▶️', text: 'Press Run and fire the laser at the vault!'}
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
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
