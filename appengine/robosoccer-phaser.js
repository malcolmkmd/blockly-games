/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Robo-Soccer — Grades 3–9 deterministic fixed-step Phaser 3 soccer coding game.
 * 12 deterministic levels + Teacher-launched Race Mode (?race=1).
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

  var PITCH = {
    W: 880, H: 660,
    left: 60, right: 820, top: 70, bottom: 590,
    goalTop: 224, goalBottom: 436, goalX: 820
  };

  function dist(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function goalieYAt(goalie, tick) {
    if (!goalie) return 330;
    if (!goalie.moving) return goalie.y;
    var minY = goalie.minY != null ? goalie.minY : 246;
    var maxY = goalie.maxY != null ? goalie.maxY : 414;
    var speed = goalie.speed || 0.025;
    var phase = (tick * speed + (goalie.phase || 0)) % 2;
    var tri = phase <= 1 ? phase : (2 - phase);
    return minY + tri * (maxY - minY);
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

  // Deterministic fixed-step simulation
  function simulateLevel(level, blocks) {
    var x = level.start.x;
    var y = level.start.y;
    var heading = level.start.heading || 0; // degrees, 0 = East
    var tick = 0;
    var botPath = [{ x: x, y: y, heading: heading, tick: 0 }];
    var ballPath = [{ x: x + 22, y: y, tick: 0 }];
    var hasBall = true;
    var outcome = 'miss';
    var reason = 'Kick the ball into the goal!';
    var usedTypes = {};
    var callCount = 0;
    var defs = {};

    (blocks || []).forEach(function(b) {
      if (b && b.type === 'define' && b.name) {
        defs[b.name] = b.body || [];
        usedTypes.define = true;
      }
    });

    function checkObstacle(px, py, radius) {
      var cones = level.cones || [];
      for (var i = 0; i < cones.length; i++) {
        if (dist(px, py, cones[i].x, cones[i].y) < radius + 16) {
          return 'cone';
        }
      }
      var defenders = level.defenders || [];
      for (var j = 0; j < defenders.length; j++) {
        if (dist(px, py, defenders[j].x, defenders[j].y) < radius + 22) {
          return 'defender';
        }
      }
      return null;
    }

    function defenderAhead() {
      var rad = heading * Math.PI / 180;
      var lookX = x + Math.cos(rad) * 90;
      var lookY = y + Math.sin(rad) * 90;
      var defenders = level.defenders || [];
      for (var i = 0; i < defenders.length; i++) {
        if (dist(lookX, lookY, defenders[i].x, defenders[i].y) < 88 || dist(x, y, defenders[i].x, defenders[i].y) < 120) {
          return true;
        }
      }
      return false;
    }

    function moveSteps(steps) {
      var totalSub = Math.max(1, Math.round((Number(steps) || 1) * 6));
      var rad = heading * Math.PI / 180;
      for (var s = 0; s < totalSub; s++) {
        if (outcome === 'blocked' || outcome === 'goal') return;
        var nx = x + Math.cos(rad) * 10;
        var ny = y + Math.sin(rad) * 10;
        tick++;
        if (nx < PITCH.left + 14 || nx > PITCH.right - 14 || ny < PITCH.top + 14 || ny > PITCH.bottom - 14) {
          outcome = 'blocked';
          reason = 'Out of bounds! Keep your bot on the green pitch.';
          return;
        }
        var hit = checkObstacle(nx, ny, 16);
        if (hit) {
          outcome = 'blocked';
          reason = hit === 'cone' ? 'Bumped a cone! Steer around it.' : 'A defender tackled the ball! Dodge around them.';
          botPath.push({ x: nx, y: ny, heading: heading, tick: tick });
          return;
        }
        x = nx;
        y = ny;
        botPath.push({ x: x, y: y, heading: heading, tick: tick });
        if (hasBall) {
          ballPath.push({ x: x + Math.cos(rad) * 22, y: y + Math.sin(rad) * 22, tick: tick });
        }
      }
    }

    function kickBall(power, corner) {
      if (!hasBall || outcome === 'blocked' || outcome === 'goal') return;
      hasBall = false;
      var rad = heading * Math.PI / 180;
      var bx = x + Math.cos(rad) * 22;
      var by = y + Math.sin(rad) * 22;

      var dirX = Math.cos(rad);
      var dirY = Math.sin(rad);
      if (corner === 'left' || corner === 'top') {
        var tx = PITCH.goalX, ty = PITCH.goalTop + 34;
        var d1 = dist(bx, by, tx, ty) || 1;
        dirX = (tx - bx) / d1; dirY = (ty - by) / d1;
      } else if (corner === 'center') {
        var tx2 = PITCH.goalX, ty2 = 330;
        var d2 = dist(bx, by, tx2, ty2) || 1;
        dirX = (tx2 - bx) / d2; dirY = (ty2 - by) / d2;
      } else if (corner === 'right' || corner === 'bottom') {
        var tx3 = PITCH.goalX, ty3 = PITCH.goalBottom - 34;
        var d3 = dist(bx, by, tx3, ty3) || 1;
        dirX = (tx3 - bx) / d3; dirY = (ty3 - by) / d3;
      }

      var maxDist = Math.max(180, (Number(power) || 6) * 105);
      var subSteps = Math.round(maxDist / 12);
      for (var k = 0; k < subSteps; k++) {
        bx += dirX * 12;
        by += dirY * 12;
        tick++;
        ballPath.push({ x: bx, y: by, tick: tick });

        // Check goalie save
        if (level.goalie) {
          var gy = goalieYAt(level.goalie, tick);
          if (dist(bx, by, level.goalie.x, gy) < 28) {
            outcome = 'saved';
            reason = 'The goalie saved it! Aim for the open corner, or kick at a different moment.';
            return;
          }
        }
        // Check goal scored
        if (bx >= PITCH.goalX - 4 && by >= PITCH.goalTop + 8 && by <= PITCH.goalBottom - 8) {
          outcome = 'goal';
          reason = 'GOOOAL! What a strike!';
          return;
        }
        // Check obstacle hit
        var hit = checkObstacle(bx, by, 10);
        if (hit) {
          outcome = 'blocked';
          reason = hit === 'cone' ? 'The shot hit a cone! Get a clear lane first.' : 'Defender blocked the shot!';
          return;
        }
        if (bx < PITCH.left || bx > PITCH.right + 10 || by < PITCH.top || by > PITCH.bottom) {
          outcome = 'miss';
          reason = 'Missed the goal! Check which way your bot is facing, then try again.';
          return;
        }
      }
      if (bx >= 660 && by >= 170 && by <= 490) {
        outcome = 'box';
        reason = 'Close! The ball stopped near the goal. Run closer before you kick!';
      }
    }

    // Live highlight: program rows are the top-level blocks, so a block inside
    // a repeat or "Dodge" lights up the row it belongs to.
    var ran = [];
    var failAt = null;
    var topBlock = null;

    function runList(list, depth) {
      if (!list || depth > 8 || tick > 600) return;
      for (var i = 0; i < list.length; i++) {
        if (outcome === 'blocked' || outcome === 'goal' || outcome === 'saved') return;
        var b = list[i];
        if (!b || !b.type) continue;
        if (depth === 0) topBlock = b;
        if (b.type !== 'define') ran.push(topBlock);
        runOne(b, depth);
        if (!failAt && (outcome === 'blocked' || outcome === 'saved')) failAt = topBlock;
      }
    }

    function runOne(b, depth) {
      usedTypes[b.type] = true;
      if (b.type === 'define') {
        return;
      } else if (b.type === 'move') {
        moveSteps(b.steps || 1);
      } else if (b.type === 'turn') {
        heading = (heading + (Number(b.deg) || 0)) % 360;
        tick++;
        botPath.push({ x: x, y: y, heading: heading, tick: tick });
      } else if (b.type === 'dribble_to') {
        var dx = (b.x || x) - x;
        var dy = (b.y || y) - y;
        heading = Math.atan2(dy, dx) * 180 / Math.PI;
        moveSteps(Math.sqrt(dx * dx + dy * dy) / 60);
      } else if (b.type === 'kick') {
        kickBall(b.power || 6, b.corner || 'ahead');
      } else if (b.type === 'repeat') {
        var times = Math.max(1, Math.min(10, Number(b.times) || 2));
        for (var r = 0; r < times; r++) runList(b.body || [], depth + 1);
      } else if (b.type === 'if_defender_near') {
        if (defenderAhead()) runList(b.thenBody || [], depth + 1);
        else runList(b.elseBody || [], depth + 1);
      } else if (b.type === 'call') {
        callCount++;
        if (defs[b.name]) runList(defs[b.name], depth + 1);
      }
    }

    runList(blocks, 0);

    var ruleMissing = null;
    if (outcome === 'goal' && level.requireRule) {
      if (level.requireRule === 'repeat' && !usedTypes.repeat) ruleMissing = 'Use a Repeat block to win this level!';
      if (level.requireRule === 'if_defender_near' && !usedTypes.if_defender_near) ruleMissing = 'Use the "If a defender is close → dodge up" block!';
      if (level.requireRule === 'define_2x' && (!usedTypes.define || callCount < 2)) ruleMissing = 'Make your "Dodge" block, then use it twice!';
    }
    var pass = outcome === 'goal' && !ruleMissing;
    var blkCount = countBlocks(blocks);
    var stars = pass ? starsFor(blkCount, parFor(level)) : (outcome === 'box' ? 1 : 0);

    return {
      pass: pass,
      outcome: outcome,
      reason: ruleMissing || reason,
      stars: stars,
      blockCount: blkCount,
      botPath: botPath,
      ballPath: ballPath,
      totalTicks: tick,
      ruleMissing: ruleMissing,
      ran: ran,
      failAt: failAt
    };
  }

  var LEVELS = [
    {
      id: 1, grades: 'Gr 3–4', concept: 'Move + kick', parBlocks: 2,
      title: 'Open Goal Striker',
      mission: ['⚽', 'Run 3 steps and kick'],
      goal: 'Run forward 3 steps, then kick straight into the empty goal.',
      hints: [
        'How far is the goal? Which way is it?',
        'Run forward blocks move the bot. Kick sends the ball.',
        {say: 'Count the steps to the goal first.', glow: 'move_3'}
      ],
      start: { x: 220, y: 330, heading: 0 },
      cones: [], defenders: [], goalie: null,
      palette: ['move_3', 'move_2', 'kick_ahead'],
      solution: [{ type: 'move', steps: 3 }, { type: 'kick', power: 7, corner: 'ahead' }]
    },
    {
      id: 2, grades: 'Gr 3–4', concept: 'Turns', parBlocks: 3,
      title: 'Turn and Shoot',
      mission: ['↪️', 'Turn right, then run and kick'],
      goal: 'Your bot is facing the side of the field. Turn right (a quarter turn), run forward 3 steps, and kick!',
      hints: [
        'Which way is your bot facing? Where is the goal?',
        'Turn blocks change which way the bot faces.',
        {say: 'Turn to face the goal first.', glow: 'turn_right'}
      ],
      start: { x: 240, y: 330, heading: -90 },
      cones: [], defenders: [], goalie: null,
      palette: ['turn_right', 'turn_left', 'move_3', 'kick_ahead'],
      solution: [{ type: 'turn', deg: 90 }, { type: 'move', steps: 3 }, { type: 'kick', power: 7, corner: 'ahead' }]
    },
    {
      id: 3, grades: 'Gr 3–4', concept: 'Path planning', parBlocks: 6,
      title: 'Cone in the Lane',
      mission: ['🚧', 'Steer around the cone and score'],
      goal: 'Steer around the orange cone in the middle and fire into the net.',
      hints: [
        'What is in the middle of the lane?',
        'Turn, run past the cone, then turn back.',
        {say: 'Start by turning left, away from the cone.', glow: 'turn_left'}
      ],
      start: { x: 180, y: 330, heading: 0 },
      cones: [{ x: 360, y: 330 }], defenders: [], goalie: null,
      palette: ['turn_left', 'turn_right', 'move_2', 'move_4', 'kick_ahead'],
      solution: [
        { type: 'turn', deg: -90 },
        { type: 'move', steps: 2 },
        { type: 'turn', deg: 90 },
        { type: 'move', steps: 4 },
        { type: 'turn', deg: 90 },
        { type: 'move', steps: 2 },
        { type: 'turn', deg: -90 },
        { type: 'kick', power: 7, corner: 'ahead' }
      ]
    },
    {
      id: 4, grades: 'Gr 3–4', concept: 'Sequence of turns', parBlocks: 8,
      title: 'Three-Cone Zigzag',
      mission: ['🚧', 'Zigzag past 3 cones'],
      goal: 'Zigzag past 3 cones, then kick into the middle of the goal.',
      hints: [
        'Where are the cones? Can you see a path between them?',
        'Zigzag: turn, run, turn back, again and again.',
        {say: 'Start like Cone in the Lane: turn left first.', glow: 'turn_left'}
      ],
      start: { x: 150, y: 420, heading: 0 },
      cones: [{ x: 290, y: 420 }, { x: 430, y: 270 }, { x: 580, y: 420 }],
      defenders: [], goalie: null,
      palette: ['turn_left', 'turn_right', 'move_2', 'move_3', 'kick_center'],
      solution: [
        { type: 'turn', deg: -90 },
        { type: 'move', steps: 2 },
        { type: 'turn', deg: 90 },
        { type: 'move', steps: 3 },
        { type: 'turn', deg: 90 },
        { type: 'move', steps: 2 },
        { type: 'turn', deg: -90 },
        { type: 'move', steps: 2 },
        { type: 'turn', deg: -90 },
        { type: 'move', steps: 2 },
        { type: 'kick', power: 7, corner: 'center' }
      ]
    },
    {
      id: 5, grades: 'Gr 3–4', concept: 'Aiming', parBlocks: 2,
      title: 'Beat the Keeper',
      mission: ['🧤', 'Kick past the keeper'],
      goal: 'The goalie is guarding the top corner. Run closer and kick into the bottom-right corner!',
      hints: [
        'Which corner is the goalie guarding?',
        'Kick to the corner the goalie is not guarding.',
        {say: 'Run closer first. Then pick a low kick.', glow: 'kick_right'}
      ],
      start: { x: 280, y: 330, heading: 0 },
      cones: [], defenders: [],
      goalie: { x: 796, y: 262, moving: false },
      palette: ['move_3', 'kick_left', 'kick_center', 'kick_right'],
      solution: [{ type: 'move', steps: 3 }, { type: 'kick', power: 7, corner: 'right' }]
    },
    {
      id: 6, grades: 'Gr 5–6', concept: 'Angles', parBlocks: 4,
      title: 'Slanted Shot',
      mission: ['📐', 'Turn a little right and shoot'],
      goal: 'Turn a little right (45°, half a quarter turn) to face the gap between the cones. Run forward 3 steps and kick!',
      hints: [
        'Where is the gap between the cones?',
        'A little turn (45°) is half of a quarter turn.',
        {say: 'Start with “Turn a little right”.', glow: 'turn_45'}
      ],
      start: { x: 240, y: 170, heading: 0 },
      cones: [{ x: 430, y: 170 }, { x: 260, y: 330 }],
      defenders: [], goalie: null,
      palette: ['turn_45', 'turn_neg45', 'move_3', 'kick_ahead', 'kick_center'],
      solution: [
        { type: 'turn', deg: 45 },
        { type: 'move', steps: 3 },
        { type: 'turn', deg: -45 },
        { type: 'kick', power: 8, corner: 'ahead' }
      ]
    },
    {
      id: 7, grades: 'Gr 5–6', concept: 'Loops', parBlocks: 2, requireRule: 'repeat',
      title: 'Weave Twice',
      mission: ['🔁', 'Weave twice past both cones'],
      goal: 'Use "Repeat 2 times: weave around a cone" to get past both cones, then kick!',
      hints: [
        'How many cones must you weave around?',
        'A Repeat block can weave around a cone more than once.',
        {say: 'Try the Repeat weave block first.', glow: 'repeat_2_slalom'}
      ],
      start: { x: 140, y: 390, heading: 0 },
      cones: [{ x: 250, y: 390 }, { x: 490, y: 390 }],
      defenders: [], goalie: null,
      palette: ['repeat_2_slalom', 'kick_center', 'move_2'],
      solution: [
        {
          type: 'repeat', times: 2,
          body: [
            { type: 'turn', deg: -90 },
            { type: 'move', steps: 2 },
            { type: 'turn', deg: 90 },
            { type: 'move', steps: 4 },
            { type: 'turn', deg: 90 },
            { type: 'move', steps: 2 },
            { type: 'turn', deg: -90 }
          ]
        },
        { type: 'kick', power: 7, corner: 'center' }
      ]
    },
    {
      id: 8, grades: 'Gr 5–6', concept: 'Planning', parBlocks: 5,
      title: 'Outflank the Defender',
      mission: ['🛡️', 'Go around the defender and score'],
      goal: 'A defender is blocking the middle. Dribble out to the side, go around them, and kick into the top-left corner!',
      hints: [
        'Where is the defender? Which side is open?',
        'Go out to the side, run past, then shoot.',
        {say: 'Start by turning left, out to the side.', glow: 'turn_left'}
      ],
      start: { x: 180, y: 330, heading: 0 },
      cones: [],
      defenders: [{ x: 440, y: 330 }],
      goalie: { x: 796, y: 398, moving: false },
      palette: ['turn_left', 'turn_right', 'move_2', 'move_5', 'kick_left', 'kick_right'],
      solution: [
        { type: 'turn', deg: -90 },
        { type: 'move', steps: 2 },
        { type: 'turn', deg: 90 },
        { type: 'move', steps: 5 },
        { type: 'kick', power: 7, corner: 'left' }
      ]
    },
    {
      id: 9, grades: 'Gr 5–6', concept: 'Timing', parBlocks: 2,
      title: 'Moving Goalie Timing',
      mission: ['⏱️', 'Time your kick past the moving goalie'],
      goal: 'The goalie moves up and down! Run forward 4 steps so you kick at the right moment, into the top-left corner.',
      hints: [
        'The goalie moves. When is the top-left corner open?',
        'More steps take more time. Timing matters.',
        {say: 'Try a longer run before your kick.', glow: 'move_4'}
      ],
      start: { x: 220, y: 330, heading: 0 },
      cones: [], defenders: [],
      goalie: { x: 796, y: 250, moving: true, minY: 246, maxY: 414, speed: 0.028, phase: 0.1 },
      palette: ['move_2', 'move_4', 'kick_left', 'kick_right'],
      solution: [
        { type: 'move', steps: 4 },
        { type: 'kick', power: 7, corner: 'left' }
      ]
    },
    {
      id: 10, grades: 'Gr 7–9', concept: 'Conditionals', parBlocks: 3, requireRule: 'if_defender_near',
      title: 'Spot the Defender',
      mission: ['🔍', 'Dodge the defender when it is close'],
      goal: 'Run forward 2 steps. Then use "If a defender is close → dodge up" to get around them, and kick!',
      hints: [
        'Where is the defender? When do you need to dodge?',
        'An If block lets your bot check for a defender.',
        {say: 'Run forward a little first. Then check.', glow: 'move_2'}
      ],
      start: { x: 180, y: 330, heading: 0 },
      cones: [],
      defenders: [{ x: 380, y: 330 }],
      goalie: null,
      palette: ['move_2', 'if_defender_dodge', 'kick_center'],
      solution: [
        { type: 'move', steps: 2 },
        {
          type: 'if_defender_near',
          thenBody: [
            { type: 'turn', deg: -90 },
            { type: 'move', steps: 2 },
            { type: 'turn', deg: 90 },
            { type: 'move', steps: 4 }
          ],
          elseBody: [{ type: 'move', steps: 3 }]
        },
        { type: 'kick', power: 7, corner: 'center' }
      ]
    },
    {
      id: 11, grades: 'Gr 7–9', concept: 'Functions', parBlocks: 4, requireRule: 'define_2x',
      title: 'Teach Your Bot to Dodge',
      mission: ['🧩', 'Make a Dodge block, use it twice'],
      goal: 'Make your own "Dodge" block once, then use it twice to get past both defenders and score!',
      hints: [
        'How many defenders are there? Do you dodge the same way?',
        'Make a block once, then use it again and again.',
        {say: 'Fill “Make Dodge” first. Then use Dodge.', glow: 'define_dodge'}
      ],
      start: { x: 130, y: 390, heading: 0 },
      cones: [],
      defenders: [{ x: 250, y: 390 }, { x: 490, y: 390 }],
      goalie: null,
      palette: ['define_dodge', 'call_dodge', 'kick_center'],
      solution: [
        {
          type: 'define', name: 'dodge',
          body: [
            { type: 'turn', deg: -90 },
            { type: 'move', steps: 2 },
            { type: 'turn', deg: 90 },
            { type: 'move', steps: 4 },
            { type: 'turn', deg: 90 },
            { type: 'move', steps: 2 },
            { type: 'turn', deg: -90 }
          ]
        },
        { type: 'call', name: 'dodge' },
        { type: 'call', name: 'dodge' },
        { type: 'kick', power: 7, corner: 'center' }
      ]
    },
    {
      id: 12, grades: 'Gr 7–9', concept: 'Combining & efficiency', parBlocks: 4,
      title: 'Championship Final',
      mission: ['🏆', 'Score past cone, defender and goalie'],
      goal: 'Get past the cone, dodge the defender, and kick past the moving goalie! Try to use 4 blocks or fewer for 3 stars!',
      hints: [
        'What is in the way: a cone, a defender, or both?',
        'Fewer, bigger blocks can do a lot. Look at Dribble.',
        {say: 'Start by dribbling out to the side.', glow: 'dribble_wing'}
      ],
      start: { x: 150, y: 390, heading: 0 },
      cones: [{ x: 270, y: 390 }],
      defenders: [{ x: 450, y: 270 }],
      goalie: { x: 796, y: 250, moving: true, minY: 246, maxY: 414, speed: 0.025, phase: 0.35 },
      palette: ['dribble_wing', 'move_3', 'turn_right', 'kick_right', 'kick_left'],
      solution: [
        { type: 'dribble_to', x: 350, y: 450 },
        { type: 'dribble_to', x: 560, y: 410 },
        { type: 'kick', power: 7, corner: 'right' }
      ]
    }
  ];

  var PALETTE_DEFS = {
    move_2: { label: 'Run forward 2', block: { type: 'move', steps: 2 }, color: '#14B8A6' },
    move_3: { label: 'Run forward 3', block: { type: 'move', steps: 3 }, color: '#14B8A6' },
    move_4: { label: 'Run forward 4', block: { type: 'move', steps: 4 }, color: '#14B8A6' },
    move_5: { label: 'Run forward 5', block: { type: 'move', steps: 5 }, color: '#14B8A6' },
    turn_left: { label: 'Turn left', block: { type: 'turn', deg: -90 }, color: '#FFC233' },
    turn_right: { label: 'Turn right', block: { type: 'turn', deg: 90 }, color: '#FFC233' },
    turn_45: { label: 'Turn a little right', block: { type: 'turn', deg: 45 }, color: '#FFC233' },
    turn_neg45: { label: 'Turn a little left', block: { type: 'turn', deg: -45 }, color: '#FFC233' },
    kick_ahead: { label: 'Kick straight ahead', block: { type: 'kick', power: 7, corner: 'ahead' }, color: '#FF5A1F' },
    kick_left: { label: 'Kick to top-left corner', block: { type: 'kick', power: 7, corner: 'left' }, color: '#FF5A1F' },
    kick_center: { label: 'Kick toward goal (middle)', block: { type: 'kick', power: 7, corner: 'center' }, color: '#FF5A1F' },
    kick_right: { label: 'Kick to bottom-right corner', block: { type: 'kick', power: 7, corner: 'right' }, color: '#FF5A1F' },
    dribble_wing: { label: 'Dribble out to the side', block: { type: 'dribble_to', x: 560, y: 410 }, color: '#1FA463' },
    repeat_2_slalom: {
      label: 'Repeat 2 times: weave around a cone',
      block: {
        type: 'repeat', times: 2,
        body: [
          { type: 'turn', deg: -90 }, { type: 'move', steps: 2 },
          { type: 'turn', deg: 90 }, { type: 'move', steps: 4 },
          { type: 'turn', deg: 90 }, { type: 'move', steps: 2 },
          { type: 'turn', deg: -90 }
        ]
      },
      color: '#8B6CF6'
    },
    if_defender_dodge: {
      label: 'If a defender is close → dodge up',
      block: {
        type: 'if_defender_near',
        thenBody: [
          { type: 'turn', deg: -90 }, { type: 'move', steps: 2 },
          { type: 'turn', deg: 90 }, { type: 'move', steps: 4 }
        ],
        elseBody: [{ type: 'move', steps: 3 }]
      },
      color: '#8B6CF6'
    },
    define_dodge: {
      label: 'Make “Dodge”: go around',
      block: {
        type: 'define', name: 'dodge',
        body: [
          { type: 'turn', deg: -90 }, { type: 'move', steps: 2 },
          { type: 'turn', deg: 90 }, { type: 'move', steps: 4 },
          { type: 'turn', deg: 90 }, { type: 'move', steps: 2 },
          { type: 'turn', deg: -90 }
        ]
      },
      color: '#8B6CF6'
    },
    call_dodge: { label: 'Dodge', block: { type: 'call', name: 'dodge' }, color: '#1FA463' }
  };

  function blockLabel(b) {
    if (!b) return '';
    if (b.type === 'move') return 'Run forward ' + (b.steps || 1);
    if (b.type === 'turn') return b.deg === -90 ? 'Turn left' : (b.deg === 90 ? 'Turn right' : (b.deg > 0 ? 'Turn a little right' : 'Turn a little left'));
    if (b.type === 'kick') return ({ ahead: 'Kick straight ahead', left: 'Kick to top-left corner', center: 'Kick toward goal (middle)', right: 'Kick to bottom-right corner' })[b.corner || 'ahead'] || 'Kick';
    if (b.type === 'dribble_to') return 'Dribble out to the side';
    if (b.type === 'repeat') return 'Repeat ' + b.times + ' times: weave around a cone';
    if (b.type === 'if_defender_near') return 'If a defender is close → dodge up';
    if (b.type === 'define') return 'Make “Dodge”: go around';
    if (b.type === 'call') return 'Dodge';
    return b.type;
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lv) {
      var sim = simulateLevel(lv, lv.solution);
      return { id: lv.id, title: lv.title, pass: sim.pass, stars: sim.stars, outcome: sim.outcome, reason: sim.reason };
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

  // --- Browser & Phaser 3 Pitch ---
  var PROGRESS_KEY = 'thinkaRoboSoccer_progress';
  var LB_KEY = 'thinkaLeaderboard_robosoccer';
  var REPORT_KEY = 'thinkaReport_robosoccer';

  var isRace = /[?&]race=1/.test(root.location ? root.location.search : '');

  var state = {
    levelIdx: 0,
    blocks: [],
    completed: {}, // levelId -> stars
    sim: null,
    animTick: 0,
    playing: false,
    showMissTrace: false,
    confetti: [],
    raceActive: false,
    raceSeconds: 90,
    raceGoals: 0,
    raceTimer: 0,
    view3d: null,
    preview: null
  };

  function $(id) { return document.getElementById(id); }

  function getGrade() {
    try {
      return root.localStorage.getItem('thinkaGrade') || 'Grade 5';
    } catch (e) { return 'Grade 5'; }
  }

  function getStudentName() {
    try {
      return root.localStorage.getItem('thinkaStudentName') || 'Striker';
    } catch (e) { return 'Striker'; }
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
      // Parent report
      var rep = 'Robo-Soccer: ' + done + '/12 levels completed, ' + totalStars + ' stars' +
        (concepts.length ? ' — Learned: ' + concepts.slice(0, 4).join(', ') : '') + '.';
      root.localStorage.setItem(REPORT_KEY, rep);

      // Per-grade leaderboard
      var lb = JSON.parse(root.localStorage.getItem(LB_KEY) || '{}');
      var g = getGrade();
      var board = lb[g] || [];
      var name = getStudentName();
      var existing = board.filter(function(r) { return r.name !== name; });
      existing.push({
        name: name,
        grade: g,
        stars: totalStars,
        levels: done,
        raceGoals: state.raceGoals,
        updatedAt: new Date().toISOString()
      });
      existing.sort(function(a, b) { return (b.stars - a.stars) || (b.raceGoals - a.raceGoals); });
      lb[g] = existing.slice(0, 20);
      root.localStorage.setItem(LB_KEY, JSON.stringify(lb));
    } catch (e) {}
  }

  function setFeedback(text, kind) {
    var el = $('rsFeedback');
    if (!el) return;
    el.textContent = text;
    el.className = 'rs-feedback' + (kind ? ' ' + kind : '');
  }

  function renderDots() {
    var box = $('rsLevels');
    if (!box) return;
    box.innerHTML = '';
    LEVELS.forEach(function(lv, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rs-dot' + (state.levelIdx === idx ? ' active' : '') + (state.completed[lv.id] ? ' done' : '');
      btn.textContent = String(lv.id);
      btn.title = 'Level ' + lv.id + ': ' + lv.title;
      btn.onclick = function() { selectLevel(idx); };
      box.appendChild(btn);
    });
  }

  function renderPalette() {
    var pal = $('rsPalette');
    if (!pal) return;
    pal.innerHTML = '';
    var lv = LEVELS[state.levelIdx];
    (lv.palette || []).forEach(function(k) {
      var def = PALETTE_DEFS[k];
      if (!def) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rs-chip';
      btn.setAttribute('data-add', k);
      btn.style.borderLeftColor = def.color;
      btn.textContent = '+ ' + def.label;
      btn.onclick = function() {
        if (root.ThinkaSynth) root.ThinkaSynth.unlock();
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
      window.ThinkaBlocks.register({ palette: "#rsPalette", program: "#rsProgram", getList: function() { return state.blocks; }, render: renderProgram });
    }
    var list = $('rsProgram');
    if (!list) return;
    list.innerHTML = '';
    if (state.blocks.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'rs-empty tt-empty';
      empty.textContent = 'Tap a block above to add Step 1 of your play!';
      list.appendChild(empty);
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      refreshPreview();
      return;
    }
    state.blocks.forEach(function(b, idx) {
      var row = document.createElement('div');
      row.className = 'rs-block';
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
      rm.className = 'rs-rm';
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
    refreshPreview();
  }

  function refreshPreview() {
    var lv = LEVELS[state.levelIdx];
    if (!state.sim && state.blocks.length) state.preview = simulateLevel(lv, state.blocks);
    else if (!state.sim) state.preview = null;
  }

  // "New block!" / "New rule!" explainers (match each level's palette above).
  function chip(k) { return '#rsPalette [data-add="' + k + '"]'; }
  function col(k) { return PALETTE_DEFS[k] ? PALETTE_DEFS[k].color : '#241C35'; }
  function blk(k, words) { return {b: words || (PALETTE_DEFS[k] ? PALETTE_DEFS[k].label : k), c: col(k)}; }
  var MECHANICS = {
    2: {badge: 'New block!', icon: 'turn', title: 'Turn left / Turn right',
        diagram: [blk('turn_right'), '→', blk('move_3'), '=', 'face the goal, then run!'],
        target: chip('turn_right') + ', ' + chip('turn_left'), tip: 'The bot faces the side: turn right!'},
    3: {badge: 'New rule!', icon: 'turn', title: 'Steer around the cone',
        diagram: [blk('turn_left'), blk('move_2', 'Run 2'), blk('turn_right'), '=', 'go around it!'],
        target: chip('turn_left'), tip: 'Turn before you reach the cone'},
    4: {badge: 'New rule!', icon: 'turn', title: 'Zigzag past 3 cones',
        diagram: [blk('turn_left', 'Turn'), blk('move_2', 'Run'), blk('turn_right', 'Turn'), blk('move_2', 'Run'), '…', '= a zigzag!'],
        target: chip('kick_center'), tip: 'Finish with a kick to the middle'},
    5: {badge: 'New block!', icon: 'goal', title: 'Aim for a corner',
        diagram: [blk('kick_right', 'Kick to bottom-right'), '=', 'past the goalie!'],
        target: chip('kick_left') + ', ' + chip('kick_right'), tip: 'The goalie guards the top: aim low!'},
    6: {badge: 'New block!', icon: 'turn', title: 'Turn a little',
        diagram: [blk('turn_45'), '=', 'half a turn', '→', 'a slanted shot!'],
        target: chip('turn_45') + ', ' + chip('turn_neg45'), tip: 'Tap “Turn a little right”!'},
    7: {badge: 'New block!', icon: 'repeat', title: 'Repeat',
        diagram: [blk('repeat_2_slalom', 'Repeat 2 times: weave'), '=', 'weave, weave', '→', 'past both cones!'],
        target: chip('repeat_2_slalom'), tip: 'Tap the Repeat block!'},
    8: {badge: 'New rule!', icon: 'walker', title: 'Go around the defender',
        diagram: [blk('turn_left'), blk('move_5'), blk('turn_right'), '=', 'slip past the side!'],
        target: chip('move_5'), tip: 'A long run gets you past'},
    9: {badge: 'New rule!', icon: 'clock', title: 'The goalie moves',
        diagram: [blk('move_4'), '→', blk('kick_left', 'Kick top-left'), '= kick at the right time!'],
        target: chip('move_4'), tip: '4 steps takes just the right time'},
    10: {badge: 'New block!', icon: 'check', title: 'If a defender is close',
        diagram: [blk('if_defender_dodge'), '=', 'defender? dodge!'],
        target: chip('if_defender_dodge'), tip: 'Tap the If block!'},
    11: {badge: 'New block!', icon: 'fn', title: 'Make your own “Dodge” block',
        diagram: [blk('define_dodge'), '→', blk('call_dodge'), '× 2', '= less work!'],
        target: chip('define_dodge') + ', ' + chip('call_dodge'), tip: 'Make “Dodge” first!'},
    12: {badge: 'New block!', icon: 'run', title: 'Dribble out to the side',
        diagram: [blk('dribble_wing'), '=', 'run wide with the ball', '→', 'then shoot!'],
        target: chip('dribble_wing'), tip: 'Start out wide!'}
  };

  function nudgeFor(lv, res) {
    var r = res.reason || '';
    var kicks = /"kick"/.test(JSON.stringify(state.blocks));
    if (res.ruleMissing) {
      return {message: 'Goal! But this level wants a special block.', tip: res.ruleMissing};
    }
    if (/Out of bounds/.test(r)) return {message: 'Your bot ran off the green pitch.', tip: 'Use fewer steps, or turn back toward the goal first.'};
    if (/Bumped a cone/.test(r)) return {message: 'Bump! Your bot ran into a cone.', tip: 'Turn before the cone, run past it, then turn back.'};
    if (/tackled/.test(r)) {
      return {message: 'A defender took the ball.',
              tip: lv.id === 10 ? 'Use “If a defender is close → dodge up”.' : 'Go around the defender: turn, run, turn back.'};
    }
    if (/saved/.test(r)) return {message: 'The goalie saved it!', tip: 'Kick to the corner the goalie is not guarding.'};
    if (/shot hit a cone|blocked the shot/.test(r)) return {message: 'Something was in the way of your shot.', tip: 'Move to a clear lane before you kick.'};
    if (res.outcome === 'box') return {message: 'Close! The ball stopped near the goal.', tip: 'Run 1 more step before you kick.'};
    if (!kicks) return {message: 'Your bot never kicked the ball.', tip: 'Finish your plan with a Kick block.'};
    return {message: 'The ball missed the goal.', tip: 'Check which way your bot faces before the kick.'};
  }

  function afterRun(lv, res) {
    var T = root.ThinkaTutorial;
    if (!T || !T.playRun) return;
    var idx = state.levelIdx;
    var last = idx >= LEVELS.length - 1;
    T.playRun({
      container: '#rsProgram', steps: res.ran, pass: res.pass, failAt: res.failAt,
      stepMs: 320, maxMs: 2600,
      nudge: res.pass ? null : nudgeFor(lv, res),
      onDone: function() {
        if (!res.pass || state.levelIdx !== idx) return;
        T.showWinAutoAdvance({
          level: lv.id, nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
          blocks: res.blockCount, par: parFor(lv), app: 'robosoccer',
          cheer: last ? 'You beat every level! Champion striker!' : 'GOAL! You solved Level ' + lv.id + '!',
          onNext: function() { selectLevel(idx + 1); }
        });
      }
    });
  }

  // Level 1 guided tutorial: Run forward 3, Kick straight ahead, Kick Off.
  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    var WANT = [{type: 'move', steps: 3}, {type: 'kick', corner: 'ahead'}];
    function rows() { var l = $('rsProgram'); return l ? l.querySelectorAll(':scope > .rs-block') : []; }
    T.mount({
      id: 'robosoccer',
      panel: '#rsPanel',
      panelHide: '.rs-goal',
      nextButton: '#rsNextBtn',
      panelQuiet: '#rsFeedback',
      active: function() { return state.levelIdx === 0; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return LEVELS[state.levelIdx].id; },
      goalPreview: {icon: 'ball', text: 'Goal: Run 3 steps, then kick it in'},
      mechanics: MECHANICS,
      program: '#rsProgram',
      stage: '.rs-stage-wrap',
      levelNav: '#rsLevels',
      resetButtons: '#rsResetBtn',
      runButton: '#rsRunBtn',
      steps: [
        {say: 'The goal is 3 steps away. Tap “Run forward 3”.', cue: 'Run 3 steps to the goal',
         target: '#rsPalette [data-add="move_3"]',
         done: function() { return sameBlock(state.blocks[0], WANT[0]); }},
        {say: 'Now you are close to the goal. Tap “Kick straight ahead”.', cue: 'Now kick it in!',
         target: '#rsPalette [data-add="kick_ahead"]',
         done: function() { return sameBlock(state.blocks[1], WANT[1]); }}
      ],
      detour: function() {
        for (var i = 0; i < state.blocks.length; i++) {
          if (i >= WANT.length || !sameBlock(state.blocks[i], WANT[i])) {
            var at = i;
            return {say: 'Oops! That block will miss the goal. Tap × to take it away.',
                    target: function() { var r = rows()[at]; return r && r.querySelector('.rs-rm'); }};
          }
        }
        return null;
      },
      run: {target: '#rsRunBtn', say: 'Awesome! Now press Kick Off to watch your bot score!', cue: 'Kick off and watch!'},
      next: {target: '#rsNextBtn', say: '🎉 GOAL! You did it! Tap Next Level when you are ready.'}
    });
  }

  function selectLevel(idx) {
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    state.blocks = [];
    state.sim = null;
    state.preview = null;
    state.playing = false;
    state.animTick = 0;
    state.showMissTrace = false;
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    if ($('rsGradeBadge')) $('rsGradeBadge').textContent = lv.grades + ' · ' + lv.concept;
    if ($('rsGoalTitle')) $('rsGoalTitle').textContent = 'Level ' + lv.id + ': ' + lv.title;
    if ($('rsGoalText')) $('rsGoalText').textContent = lv.goal;
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#rsPanel', desc: '#rsGoalText', id: 'robosoccer'});
    setFeedback('Add blocks to plan your play, then press Kick Off!', 'idle');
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
    state.preview = sim;
    state.animTick = 0;
    state.playing = true;
    state.showMissTrace = !sim.pass;

    if (root.ThinkaSynth) root.ThinkaSynth.soccerKick();

    if (sim.pass) {
      var prev = state.completed[lv.id] || 0;
      state.completed[lv.id] = Math.max(prev, sim.stars);
      if (state.raceActive) {
        state.raceGoals++;
        if ($('rsRaceGoals')) $('rsRaceGoals').textContent = state.raceGoals + ' goals';
      }
      saveProgress();
      renderDots();
      setFeedback('GOOOAL! ' + sim.stars + '★ — ' + lv.title + ' complete!', 'pass');
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
      for (var i = 0; i < 24; i++) {
        state.confetti.push({
          x: PITCH.goalX - 10, y: 260 + Math.random() * 140,
          vx: -2 - Math.random() * 4, vy: (Math.random() - 0.5) * 6,
          life: 1.0,
          color: [0xFFC233, 0xFF5A1F, 0x14B8A6, 0x1FA463][i % 4]
        });
      }
      if (root.ThinkaSynth) root.ThinkaSynth.soccerCheer();
    } else {
      setFeedback('Try again: ' + sim.reason, 'retry');
      if (root.ThinkaSynth) root.ThinkaSynth.soccerBounce();
    }
    afterRun(lv, sim);
    return sim;
  }

  function startRace() {
    if (root.ThinkaSynth) {
      root.ThinkaSynth.unlock();
      root.ThinkaSynth.soccerWhistle();
    }
    state.raceActive = true;
    state.raceSeconds = 90;
    state.raceGoals = 0;
    if ($('rsRaceTimer')) $('rsRaceTimer').textContent = '90s';
    if ($('rsRaceGoals')) $('rsRaceGoals').textContent = '0 goals';
    if (state.raceTimer) clearInterval(state.raceTimer);
    state.raceTimer = setInterval(function() {
      state.raceSeconds--;
      if ($('rsRaceTimer')) $('rsRaceTimer').textContent = state.raceSeconds + 's';
      if (state.raceSeconds <= 0) {
        clearInterval(state.raceTimer);
        state.raceActive = false;
        saveProgress();
        if (root.ThinkaSynth) root.ThinkaSynth.soccerWhistle();
        setFeedback('Full time! Class Race finished with ' + state.raceGoals + ' goals!', 'pass');
      }
    }, 1000);
  }

  function advancePlayback() {
    if (state.sim && state.playing) {
      state.animTick = Math.min(state.sim.totalTicks, state.animTick + 1.5);
      if (state.animTick >= state.sim.totalTicks) state.playing = false;
    }
  }

  function currentActors(lv, curTick) {
    var botPt = { x: lv.start.x, y: lv.start.y, heading: lv.start.heading };
    var ballPt = { x: lv.start.x + 22 * Math.cos(lv.start.heading * Math.PI / 180), y: lv.start.y + 22 * Math.sin(lv.start.heading * Math.PI / 180) };
    if (state.sim) {
      for (var bp = 0; bp < state.sim.botPath.length; bp++) {
        if (state.sim.botPath[bp].tick <= curTick) botPt = state.sim.botPath[bp];
      }
      for (var kp = 0; kp < state.sim.ballPath.length; kp++) {
        if (state.sim.ballPath[kp].tick <= curTick) ballPt = state.sim.ballPath[kp];
      }
    }
    return { bot: botPt, ball: ballPt };
  }

  function kickSplit(sim) {
    if (!sim || !sim.ballPath || !sim.botPath || !sim.botPath.length) return 0;
    var lastBot = sim.botPath[sim.botPath.length - 1];
    for (var i = 0; i < sim.ballPath.length; i++) {
      if (sim.ballPath[i].tick >= lastBot.tick) return i;
    }
    return sim.ballPath.length - 1;
  }

  function drawSmoothPath(g, pts, color, width) {
    if (!pts || pts.length < 2) return;
    g.lineStyle(width, color, 0.95);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
      g.lineTo(pts[1].x, pts[1].y);
    } else {
      for (var i = 1; i < pts.length - 1; i++) {
        var prev = pts[i - 1], cur = pts[i], next = pts[i + 1];
        var r = 16;
        var d1 = dist(prev.x, prev.y, cur.x, cur.y) || 1;
        var d2 = dist(cur.x, cur.y, next.x, next.y) || 1;
        var r1 = Math.min(r, d1 * 0.45), r2 = Math.min(r, d2 * 0.45);
        var ax = cur.x - (cur.x - prev.x) / d1 * r1;
        var ay = cur.y - (cur.y - prev.y) / d1 * r1;
        var bx = cur.x + (next.x - cur.x) / d2 * r2;
        var by = cur.y + (next.y - cur.y) / d2 * r2;
        g.lineTo(ax, ay);
        for (var s = 1; s <= 6; s++) {
          var t = s / 6, u = 1 - t;
          g.lineTo(u * u * ax + 2 * u * t * cur.x + t * t * bx, u * u * ay + 2 * u * t * cur.y + t * t * by);
        }
      }
      g.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    }
    g.strokePath();
    var tip = pts[pts.length - 1], before = pts[pts.length - 2];
    var ang = Math.atan2(tip.y - before.y, tip.x - before.x);
    g.fillStyle(color, 1);
    g.fillTriangle(
      tip.x + Math.cos(ang) * 10, tip.y + Math.sin(ang) * 10,
      tip.x + Math.cos(ang + 2.5) * 8, tip.y + Math.sin(ang + 2.5) * 8,
      tip.x + Math.cos(ang - 2.5) * 8, tip.y + Math.sin(ang - 2.5) * 8
    );
  }

  function drawPlayLines(g, lv, curTick) {
    var sim = state.sim || state.preview;
    if (!sim) return;
    var runPts = [];
    (sim.botPath || []).forEach(function(p) {
      if (!state.sim || p.tick <= curTick) runPts.push(p);
    });
    var split = kickSplit(sim);
    var shotPts = [];
    (sim.ballPath || []).forEach(function(p, i) {
      if (i >= split && (!state.sim || p.tick <= curTick)) shotPts.push(p);
    });
    var runColor = state.sim ? (sim.pass ? 0xFFC233 : 0x8B6CF6) : 0xFFE08A;
    drawSmoothPath(g, runPts, runColor, 8);
    drawSmoothPath(g, shotPts, sim.pass ? 0xFF5A1F : 0xFF7A45, 10);
  }

  // 2D fallback: the approved Thinka Bot turnaround (wide cream head, dark
  // visor with teal ring eyes, coral ears, antenna, pear body, mittens, feet).
  function drawThinkaBot(g, x, y, heading, bodyHex) {
    var rad = (heading || 0) * Math.PI / 180;
    var fx = Math.cos(rad), fy = Math.sin(rad);
    var ear = bodyHex === 0xF2785A ? 0xF2785A : bodyHex;
    g.fillStyle(0x241C35, 0.28);
    g.fillEllipse(x, y + 18, 38, 12);
    g.fillStyle(bodyHex, 1);
    g.fillRoundedRect(x - 13, y + 13, 11, 10, 4);
    g.fillRoundedRect(x + 2, y + 13, 11, 10, 4);
    g.fillEllipse(x, y + 5, 28, 24);
    g.fillCircle(x - 17, y + 5, 5.2);
    g.fillCircle(x + 17, y + 5, 5.2);
    g.fillStyle(0xFCEBCF, 1);
    g.fillRoundedRect(x - 17, y - 26, 34, 28, 13);
    g.lineStyle(2, 0xE8C79C, 1);
    g.strokeRoundedRect(x - 17, y - 26, 34, 28, 13);
    g.fillStyle(ear, 1);
    g.fillCircle(x - 18, y - 13, 4.4);
    g.fillCircle(x + 18, y - 13, 4.4);
    g.lineStyle(2.4, ear, 1);
    g.lineBetween(x, y - 26, x, y - 34);
    g.fillStyle(ear, 1);
    g.fillCircle(x, y - 37, 4.2);
    var faceX = x + fx * 5;
    var faceY = y - 13 + fy * 3;
    g.fillStyle(0x151C30, 1);
    g.fillRoundedRect(faceX - 12, faceY - 9, 24, 16, 8);
    g.lineStyle(2.1, 0x5EF2E2, 1);
    g.strokeCircle(faceX - 5.2, faceY, 3.2);
    g.strokeCircle(faceX + 5.2, faceY, 3.2);
    g.fillStyle(0xFF8D9A, 0.9);
    g.fillCircle(faceX - 9, faceY + 5, 1.9);
    g.fillCircle(faceX + 9, faceY + 5, 1.9);
  }

  function tryMount3D(container) {
    var noGl = /[?&]gl=0\b/.test(root.location ? root.location.search : '');
    var note = $('rsFlatNote');
    if (noGl || !root.ThinkaRoboSoccer3D) {
      if (note) note.hidden = false;
      return false;
    }
    var view = null;
    try {
      view = root.ThinkaRoboSoccer3D.create(container, {
        PITCH: PITCH,
        simulateLevel: simulateLevel,
        goalieYAt: goalieYAt,
        getLevel: function() { return LEVELS[state.levelIdx]; },
        getState: function() { return state; },
        advance: advancePlayback
      });
    } catch (e) { view = null; }
    if (!view) {
      if (note) note.hidden = false;
      return false;
    }
    state.view3d = view;
    if (note) note.hidden = true;
    if (document.body) document.body.setAttribute('data-view', '3d');
    container.setAttribute('data-robo3d', 'ready');
    return true;
  }

  function mountStage() {
    var container = $('rsStage');
    if (!container) return;
    if (tryMount3D(container)) return;
    if (document.body) document.body.setAttribute('data-view', '2d');
    if (!root.ThinkaPhaser) return;
    root.ThinkaPhaser.load(function(Phaser) {
      if (!Phaser) {
        container.innerHTML = '<div class="rs-fallback">This game needs a newer browser.</div>';
        return;
      }
      var scene = {
        key: 'RoboSoccerScene',
        create: function() {
          this.g = this.add.graphics();
          this.titleTxt = this.add.text(PITCH.left, 24, 'THINKA STADIUM · ROBO-SOCCER', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#FBF6EC'
          });
        },
        update: function() {
          // Direct mode: the goal line and tutorial bubble sit where the title
          // was (the page header already names the game).
          if (this.titleTxt) this.titleTxt.setVisible(!document.body.classList.contains('tt-direct'));
          var g = this.g;
          var lv = LEVELS[state.levelIdx];
          g.clear();

          // Stadium surround
          g.fillStyle(0x241C35, 1);
          g.fillRoundedRect(0, 0, PITCH.W, PITCH.H, 16);

          // Lush green pitch stripes
          var stripeCount = 8;
          var stripeW = (PITCH.right - PITCH.left) / stripeCount;
          for (var s = 0; s < stripeCount; s++) {
            g.fillStyle(s % 2 === 0 ? 0x1FA463 : 0x1B9358, 1);
            g.fillRect(PITCH.left + s * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
          }

          // Chalk lines
          g.lineStyle(3, 0xFBF6EC, 0.92);
          g.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
          var midX = (PITCH.left + PITCH.right) / 2;
          g.lineBetween(midX, PITCH.top, midX, PITCH.bottom);
          g.strokeCircle(midX, 330, 62);
          g.fillStyle(0xFBF6EC, 1);
          g.fillCircle(midX, 330, 5);
          // Penalty box
          g.strokeRect(PITCH.right - 150, 170, 150, 320);

          // Goal net
          g.fillStyle(0xFBF6EC, 0.25);
          g.fillRect(PITCH.goalX, PITCH.goalTop, 36, PITCH.goalBottom - PITCH.goalTop);
          g.lineStyle(4, 0xFFC233, 1);
          g.strokeRect(PITCH.goalX, PITCH.goalTop, 36, PITCH.goalBottom - PITCH.goalTop);
          g.lineStyle(1.5, 0xFBF6EC, 0.5);
          for (var ny = PITCH.goalTop + 20; ny < PITCH.goalBottom; ny += 20) {
            g.lineBetween(PITCH.goalX, ny, PITCH.goalX + 36, ny);
          }

          // Cones
          (lv.cones || []).forEach(function(c) {
            g.fillStyle(0x241C35, 0.35);
            g.fillEllipse(c.x, c.y + 12, 30, 12);
            g.fillStyle(0xFF5A1F, 1);
            g.fillTriangle(c.x, c.y - 18, c.x - 15, c.y + 12, c.x + 15, c.y + 12);
            g.lineStyle(2.5, 0x241C35, 1);
            g.strokeTriangle(c.x, c.y - 18, c.x - 15, c.y + 12, c.x + 15, c.y + 12);
            g.fillStyle(0xFBF6EC, 1);
            g.fillRect(c.x - 7, c.y - 3, 14, 5);
          });

          // Defenders
          (lv.defenders || []).forEach(function(d) {
            drawThinkaBot(g, d.x, d.y, 180, 0x8B6CF6);
          });

          // Advance playback tick
          var curTick = 0;
          if (state.sim) {
            advancePlayback();
            curTick = Math.floor(state.animTick);
          }

          // Goalie
          if (lv.goalie) {
            var gy = goalieYAt(lv.goalie, state.sim ? curTick : Math.floor(Date.now() / 40));
            drawThinkaBot(g, lv.goalie.x, gy, 180, 0xFFC233);
          }

          // Smooth planned path and a thicker shot line (preview before Kick Off).
          drawPlayLines(g, lv, curTick);

          // Bot & ball current positions
          var actors = currentActors(lv, curTick);
          var botPt = actors.bot;
          var ballPt = actors.ball;

          // Approved Thinka Bot striker (cream head, coral body, teal ring eyes).
          drawThinkaBot(g, botPt.x, botPt.y, botPt.heading || 0, 0xF2785A);

          // Soccer Ball
          g.fillStyle(0xFBF6EC, 1);
          g.fillCircle(ballPt.x, ballPt.y, 12);
          g.lineStyle(2.5, 0x241C35, 1);
          g.strokeCircle(ballPt.x, ballPt.y, 12);
          g.fillStyle(0x241C35, 1);
          g.fillCircle(ballPt.x, ballPt.y, 4.5);

          // Goal confetti
          for (var cf = state.confetti.length - 1; cf >= 0; cf--) {
            var p = state.confetti[cf];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.02;
            if (p.life <= 0) state.confetti.splice(cf, 1);
            else {
              g.fillStyle(p.color, p.life);
              g.fillRect(p.x, p.y, 8, 8);
            }
          }
        }
      };

      root.ThinkaPhaser.mount(container, {
        width: PITCH.W,
        height: PITCH.H,
        backgroundColor: '#241C35',
        scene: scene
      });
    });
  }

  function init() {
    loadProgress();
    if (isRace && $('rsRaceBar')) {
      $('rsRaceBar').hidden = false;
    }
    if ($('rsRunBtn')) $('rsRunBtn').onclick = function() { runProgram(); };
    if ($('rsResetBtn')) $('rsResetBtn').onclick = function() {
      state.blocks = [];
      state.sim = null;
      state.preview = null;
      state.playing = false;
      state.showMissTrace = false;
      renderProgram();
      setFeedback('Pitch reset! Try a new play.', 'idle');
    };
    if ($('rsNextBtn')) $('rsNextBtn').onclick = function() {
      selectLevel((state.levelIdx + 1) % LEVELS.length);
    };
    if ($('rsStartRaceBtn')) $('rsStartRaceBtn').onclick = function() { startRace(); };
    if ($('rsHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      // Three-step hints (Cycle 5): question, idea, small nudge; never the answer.
      root.ThinkaTutorial.hintButton({button: '#rsHintBtn', glowFor: chip,
        level: function() { return LEVELS[state.levelIdx].id; },
        hints: function() { return LEVELS[state.levelIdx].hints; }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#rsHintBtn',
        level: function() { return LEVELS[state.levelIdx].id; },
        howTo: {title: 'How to play Robo-Soccer', steps: [
          {icon: '👆', text: 'Tap a block to add it to your play.'},
          {icon: '🔢', text: 'Your bot does the blocks in order, top to bottom.'},
          {icon: '▶️', text: 'Press Kick Off and watch for a goal!'}
        ]}});
    }
    if ($('rsSoundBtn')) {
      $('rsSoundBtn').onclick = function() {
        if (!root.ThinkaSynth) return;
        var next = !root.ThinkaSynth.isMuted();
        root.ThinkaSynth.setMuted(next);
        $('rsSoundBtn').textContent = next ? 'Sound: Off' : 'Sound: On';
      };
    }
    selectLevel(0);
    mountTutorial();
    mountStage();
  }

  root.ThinkaRoboSoccer = {
    LEVELS: LEVELS,
    simulateLevel: simulateLevel,
    verifyAllLevels: verifyAllLevels,
    selectLevel: selectLevel,
    loadSolution: loadSolution,
    runProgram: runProgram,
    startRace: startRace,
    getState: function() {
      return {
        levelIdx: state.levelIdx,
        levelId: LEVELS[state.levelIdx].id,
        isRace: isRace,
        raceActive: state.raceActive,
        raceGoals: state.raceGoals,
        completedCount: Object.keys(state.completed).length,
        view: state.view3d ? '3d' : '2d',
        blocks: state.blocks.length
      };
    },
    getView: function() { return state.view3d; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
