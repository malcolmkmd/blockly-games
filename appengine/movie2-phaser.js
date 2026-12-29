/**
 * Movie 2.0 — Age-tiered Phaser 3 animation studio (Grades 1–9).
 * Tier A (Gr 1–3): Flipbook Studio — no numbers, picture/icon blocks, 8 missions + Free Studio.
 * Tier B (Gr 4–6): Cartoon Director — layers, grid, speech, weather, kits, time/conditionals, 10 missions + Free Studio.
 * Tier C (Gr 7–9): Motion Lab — easing, gravity, trails, parallax, events, orbits, functions, 10 missions + Free Studio.
 *
 * Works in browser (window.ThinkaMovie2) and in Node (module.exports) for deterministic mission verification.
 */
'use strict';

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(null);
  } else {
    root.ThinkaMovie2 = factory(root);
  }
}(typeof self !== 'undefined' ? self : this, function(win) {
  var STAGE_W = 1366;
  var STAGE_H = 768;
  var DURATION = 10; // seconds

  var BACKDROPS = [
    {id: 'safari', label: 'Safari'},
    {id: 'space', label: 'Space'},
    {id: 'skate', label: 'Skate Park'},
    {id: 'underwater', label: 'Underwater'},
    {id: 'township', label: 'Township Sunset'},
    {id: 'fynbos', label: 'Fynbos'},
    {id: 'soccer', label: 'Soccer Stadium'}
  ];

  var SPOTS = [
    {id: 'top-left', label: 'Top Left', x: 25, y: 22},
    {id: 'top-middle', label: 'Top Middle', x: 50, y: 22},
    {id: 'top-right', label: 'Top Right', x: 75, y: 22},
    {id: 'middle-left', label: 'Middle Left', x: 25, y: 52},
    {id: 'middle', label: 'Middle', x: 50, y: 52},
    {id: 'middle-right', label: 'Middle Right', x: 75, y: 52},
    {id: 'bottom-left', label: 'Bottom Left', x: 25, y: 80},
    {id: 'bottom-middle', label: 'Bottom Middle', x: 50, y: 80},
    {id: 'bottom-right', label: 'Bottom Right', x: 75, y: 80}
  ];

  var SPOT_MAP = {};
  SPOTS.forEach(function(s) { SPOT_MAP[s.id] = s; });

  var CHARACTERS = [
    {id: 'lion', label: 'Lion', icon: '🦁'},
    {id: 'bot', label: 'Thinka Bot', icon: '🤖'},
    {id: 'rocket', label: 'Rocket', icon: '🚀'},
    {id: 'ball', label: 'Soccer Ball', icon: '⚽'},
    {id: 'star', label: 'Star', icon: '⭐'},
    {id: 'sun', label: 'Sun', icon: '☀️'},
    {id: 'soccer', label: 'Soccer Player', icon: '🏃'},
    {id: 'mountains', label: 'Mountains', icon: '⛰️'},
    {id: 'clouds', label: 'Clouds', icon: '☁️'},
    {id: 'planet', label: 'Planet', icon: '🪐'},
    {id: 'moon', label: 'Moon', icon: '🌙'},
    {id: 'goal', label: 'Goal', icon: '🥅'},
    {id: 'tree', label: 'Tree', icon: '🌳'}
  ];

  var STEP_WORDS = {
    backdrop: 'Backdrop', add: 'Add', move_spot: 'Move to', glide: 'Glide', bounce: 'Bounce',
    spin: 'Spin', grow: 'Grow', shrink: 'Shrink', hop: 'Hop', wiggle: 'Wiggle', wait: 'Wait',
    repeat: 'Repeat', play_together: 'Play together', layer: 'Layer', show_grid: 'Show grid',
    move_xy: 'Move to x (across), y (down)', time_move: 'Move with time', loop_scroll: 'Scroll round and round',
    if_time: 'If time is more than', say: 'Say', weather: 'Weather', pose: 'Pose',
    ease_move: 'Smooth move', gravity: 'Fall with gravity', orbit: 'Orbit around', trail: 'Trail',
    parallax: 'Parallax: back 1, middle 2, front 4', trigger_touch: 'When one touches another',
    key_jump: 'When the Space key is pressed: jump', draw_star_fn: 'drawStar(size)'
  };

  var REPEAT_WORDS = [
    {val: 2, word: 'twice'},
    {val: 3, word: 'three times'},
    {val: 4, word: 'four times'},
    {val: 5, word: 'five times'}
  ];

  // -------------------------------------------------------------------------
  // Easing helpers
  // -------------------------------------------------------------------------
  function clamp01(u) { return u < 0 ? 0 : u > 1 ? 1 : u; }
  function applyEase(name, u) {
    u = clamp01(u);
    if (name === 'ease-in') return u * u;
    if (name === 'ease-out') return 1 - (1 - u) * (1 - u);
    if (name === 'bounce') {
      if (u < 1 / 2.75) return 7.5625 * u * u;
      if (u < 2 / 2.75) { u -= 1.5 / 2.75; return 7.5625 * u * u + 0.75; }
      if (u < 2.5 / 2.75) { u -= 2.25 / 2.75; return 7.5625 * u * u + 0.9375; }
      u -= 2.625 / 2.75; return 7.5625 * u * u + 0.984375;
    }
    if (name === 'elastic') {
      if (u === 0 || u === 1) return u;
      return Math.pow(2, -10 * u) * Math.sin((u * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
    }
    return u;
  }

  // -------------------------------------------------------------------------
  // Deterministic program evaluator: evaluates program at time t in [0, DURATION]
  // -------------------------------------------------------------------------
  function evaluateAt(program, t, opts) {
    opts = opts || {};
    var state = {
      backdrop: 'safari',
      showGrid: false,
      weather: 'none',
      parallax: {back: 0, middle: 0, front: 0},
      actors: {},
      order: [],
      stars: [],
      usedBlocks: {},
      keyPressed: !!opts.keyPressed,
      triggerFired: false
    };

    function ensureActor(id, defSpot) {
      if (!state.actors[id]) {
        var sp = SPOT_MAP[defSpot || 'middle'] || {x: 50, y: 52};
        state.actors[id] = {
          id: id, x: sp.x, y: sp.y, baseX: sp.x, baseY: sp.y,
          scale: 1, rot: 0, visible: true, layer: 'middle',
          pose: 'idle', say: '', trail: 'none', ease: 'linear',
          hops: 0, bounced: false, moved: false
        };
        state.order.push(id);
      }
      return state.actors[id];
    }

    var cursor = 0; // time cursor for sequential Tier A actions
    var parallelMode = false;

    // countMult: how many times (Repeat). limited: true inside Repeat, so
    // bounce, spin and wiggle stop after that many (Cycle 10: Repeat's count
    // used to change nothing for them).
    function runStep(step, countMult, limited) {
      if (!step || !step.type) return;
      state.usedBlocks[step.type] = (state.usedBlocks[step.type] || 0) + 1;
      var a;
      switch (step.type) {
        case 'backdrop':
          state.backdrop = step.backdrop || 'safari';
          break;
        case 'show_grid':
          state.showGrid = true;
          break;
        case 'weather':
          state.weather = step.weather || 'rain';
          break;
        case 'add': {
          a = ensureActor(step.actor || 'lion', step.spot || 'middle');
          var sp = SPOT_MAP[step.spot || 'middle'] || {x: 50, y: 52};
          a.x = sp.x; a.y = sp.y; a.baseX = sp.x; a.baseY = sp.y;
          if (step.layer) a.layer = step.layer;
          if (step.pose) a.pose = step.pose;
          break;
        }
        case 'layer': {
          a = ensureActor(step.actor || 'bot', 'middle');
          a.layer = step.layer || 'front';
          break;
        }
        case 'move_spot': {
          a = ensureActor(step.actor || 'lion', 'middle');
          var tsp = SPOT_MAP[step.spot || 'middle-right'] || {x: 75, y: 52};
          var u = clamp01((t - cursor) / 1.8);
          a.x = a.x + (tsp.x - a.x) * u;
          a.y = a.y + (tsp.y - a.y) * u;
          if (!parallelMode) cursor += 1.2;
          break;
        }
        case 'move_xy': {
          a = ensureActor(step.actor || 'rocket', 'middle');
          var tx = Number(step.x); var ty = Number(step.y);
          if (isNaN(tx)) tx = 70;
          if (isNaN(ty)) ty = 30;
          var e = applyEase(step.ease || 'linear', clamp01(t / 4));
          a.ease = step.ease || 'linear';
          a.x = a.x + (tx - a.x) * e;
          a.y = a.y + (ty - a.y) * e;
          break;
        }
        case 'glide': {
          a = ensureActor(step.actor || 'lion', 'middle');
          var dist = step.dist === 'short' ? 14 : step.dist === 'long' ? 36 : 24;
          var dir = step.dir || 'right';
          var dur = 2.0;
          var gu = clamp01((t - (parallelMode ? 0 : cursor)) / dur);
          var ge = applyEase(step.ease || 'linear', gu);
          if (dir === 'right') a.x += dist * ge;
          else if (dir === 'left') a.x -= dist * ge;
          else if (dir === 'up') a.y -= dist * ge;
          else if (dir === 'down') a.y += dist * ge;
          if (!parallelMode) cursor += 1.0;
          break;
        }
        case 'bounce': {
          a = ensureActor(step.actor || 'ball', 'middle');
          var bt = Math.max(0, t - (parallelMode ? 0 : cursor * 0.2));
          if (limited) bt = Math.min(bt, (countMult || 1) * Math.PI / 2.8);
          a.y -= Math.abs(Math.sin(bt * 2.8)) * 18;
          a.bounced = true;
          break;
        }
        case 'spin': {
          a = ensureActor(step.actor || 'rocket', 'middle');
          var st = Math.max(0, t - (parallelMode ? 0 : cursor * 0.1));
          // In Repeat: one full turn a second, then stop after that many turns.
          a.rot += limited ? Math.min(st * 360, (countMult || 1) * 360) : st * 140;
          break;
        }
        case 'grow': {
          a = ensureActor(step.actor || 'star', 'middle');
          var ggu = clamp01(t / 3.0);
          a.scale *= (1 + 0.85 * ggu);
          break;
        }
        case 'shrink': {
          a = ensureActor(step.actor || 'star', 'middle');
          var su = clamp01(t / 3.0);
          a.scale *= (1 - 0.45 * su);
          break;
        }
        case 'hop': {
          a = ensureActor(step.actor || 'bot', 'middle');
          var reps = countMult || 1;
          var hopPeriod = 1.2;
          var ht = t;
          var hopIdx = Math.floor(ht / hopPeriod);
          if (hopIdx < reps) {
            var phase = (ht % hopPeriod) / hopPeriod;
            a.y -= Math.sin(phase * Math.PI) * 16;
          }
          a.hops += reps;
          break;
        }
        case 'wiggle': {
          a = ensureActor(step.actor || 'lion', 'middle');
          // One wiggle is about 0.9 s (a left-right shake).
          if (!limited || t < (countMult || 1) * 0.9) a.rot += Math.sin(t * 7) * 16;
          break;
        }
        case 'hide': {
          a = ensureActor(step.actor || 'lion', 'middle');
          if (t >= cursor) a.visible = false;
          break;
        }
        case 'show': {
          a = ensureActor(step.actor || 'lion', 'middle');
          if (t >= cursor) a.visible = true;
          break;
        }
        case 'wait':
          cursor += 1.0;
          break;
        case 'repeat': {
          var n = Math.max(2, Math.min(5, Number(step.count) || 3));
          var inner = step.action || 'hop';
          runStep({type: inner, actor: step.actor || 'bot', dir: step.dir || 'right', dist: 'short'}, n, true);
          break;
        }
        case 'play_together': {
          parallelMode = true;
          runStep({type: step.action1 || 'glide', actor: step.actor1 || 'lion', dir: 'right', dist: 'medium'}, 1);
          runStep({type: step.action2 || 'spin', actor: step.actor2 || 'sun'}, 1);
          parallelMode = false;
          break;
        }
        case 'time_move': {
          a = ensureActor(step.actor || 'soccer', 'middle-left');
          var spd = Number(step.speed) || 1;
          a.x = Math.min(92, a.baseX + t * 7 * spd);
          a.pose = 'walk';
          break;
        }
        case 'loop_scroll': {
          a = ensureActor(step.actor || 'clouds', 'top-left');
          a.layer = 'back';
          a.x = ((a.baseX + t * 12) % 100);
          break;
        }
        case 'if_time': {
          a = ensureActor(step.actor || 'rocket', 'bottom-middle');
          var thresh = Number(step.threshold);
          if (isNaN(thresh)) thresh = 5;
          if (t > thresh) {
            var dt = t - thresh;
            a.y = Math.max(12, a.baseY - dt * 16);
          }
          break;
        }
        case 'say': {
          a = ensureActor(step.actor || 'bot', 'middle');
          a.say = String(step.text || 'Goal!');
          break;
        }
        case 'pose': {
          a = ensureActor(step.actor || 'bot', 'middle');
          a.pose = step.pose || 'jump';
          if (a.pose === 'jump' && t > 1.5) {
            a.y = a.baseY - Math.abs(Math.sin(t * 3)) * 12;
          } else if (a.pose === 'walk') {
            // A steady waddle: step, lean, step (Cycle 10: walk looked like idle).
            a.y -= Math.abs(Math.sin(t * 6)) * 3;
            a.rot += Math.sin(t * 6) * 8;
          }
          break;
        }
        case 'ease_move': {
          a = ensureActor(step.actor || 'ball', 'middle-left');
          var eu = applyEase(step.ease || 'ease-out', clamp01(t / 4.5));
          a.ease = step.ease || 'ease-out';
          if (step.axis === 'y') {
            a.y = 20 + (78 - 20) * eu;
          } else {
            a.x = 18 + (82 - 18) * eu;
          }
          break;
        }
        case 'gravity': {
          a = ensureActor(step.actor || 'ball', 'top-middle');
          var g = Number(step.gravity) || 18;
          var gy = 18 + 0.5 * g * t * t;
          if (gy >= 80) gy = 80;
          a.y = gy;
          break;
        }
        case 'orbit': {
          var center = ensureActor(step.center || 'planet', 'middle');
          a = ensureActor(step.actor || 'moon', 'middle');
          var rad = Number(step.radius) || 18;
          a.x = center.x + Math.cos(t * 1.4) * rad;
          a.y = center.y + Math.sin(t * 1.4) * rad * 1.15;
          break;
        }
        case 'trail': {
          a = ensureActor(step.actor || 'rocket', 'bottom-left');
          a.trail = step.trail || 'sparkle';
          a.x = 18 + clamp01(t / 5) * 64;
          a.y = 78 - clamp01(t / 5) * 56;
          break;
        }
        case 'parallax': {
          state.parallax.back = Number(step.back) || 1;
          state.parallax.middle = Number(step.middle) || 2;
          state.parallax.front = Number(step.front) || 4;
          break;
        }
        case 'trigger_touch': {
          var a1 = ensureActor(step.actor1 || 'ball', 'middle-left');
          var a2 = ensureActor(step.actor2 || 'goal', 'middle-right');
          var dx = a1.x - a2.x, dy = a1.y - a2.y;
          if (Math.hypot(dx, dy) < 16) {
            state.triggerFired = true;
            state.stars.push({x: a2.x, y: a2.y - 10, size: 22});
            state.stars.push({x: a2.x - 8, y: a2.y - 4, size: 16});
            state.stars.push({x: a2.x + 8, y: a2.y - 4, size: 16});
          }
          break;
        }
        case 'key_jump': {
          a = ensureActor(step.actor || 'bot', 'bottom-middle');
          if (state.keyPressed) {
            a.y = a.baseY - 18;
            a.pose = 'jump';
          }
          break;
        }
        case 'draw_star_fn': {
          var sz = Number(step.size) || 20;
          var idx = state.stars.length;
          state.stars.push({x: 24 + (idx % 5) * 14, y: 24 + Math.floor(idx / 5) * 16, size: sz});
          break;
        }
      }
    }

    (program || []).forEach(function(step) { runStep(step, 1); });
    return state;
  }

  function sampleProgram(program, opts) {
    var times = [0, 0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    return times.map(function(t) { return {t: t, s: evaluateAt(program, t, opts)}; });
  }

  // -------------------------------------------------------------------------
  // Missions for all 3 tiers (28 guided missions + Free Studio)
  // -------------------------------------------------------------------------
  var MISSIONS = {
    A: [
      {
        id: 'A1', title: 'Pick a stage',
        id: 'A1', mission: ['🏞️', 'Pick the Safari backdrop'],
        goal: 'Choose the Safari backdrop for your movie.',
        hints: [
          'Where should your movie happen?',
          'A Backdrop block picks the stage.',
          {say: 'Tap Backdrop. It starts on Safari.', glow: 'backdrop'}
        ],
        solution: [{type: 'backdrop', backdrop: 'safari'}],
        check: function(samples) {
          return samples[0].s.backdrop === 'safari' && !!samples[0].s.usedBlocks.backdrop;
        }
      },
      {
        id: 'A2', title: 'Stamp a friend',
        id: 'A2', mission: ['🦁', 'Add the Lion to the middle'],
        goal: 'Add the Lion to the Middle spot.',
        hints: [
          'Who should be in your movie?',
          'Add Character puts a friend on the stage.',
          {say: 'Tap Add Character. Then pick Lion and Middle.', glow: 'add'}
        ],
        solution: [{type: 'backdrop', backdrop: 'safari'}, {type: 'add', actor: 'lion', spot: 'middle'}],
        check: function(samples) {
          var a = samples[0].s.actors.lion;
          return !!a && Math.abs(a.x - 50) < 2 && Math.abs(a.y - 52) < 2;
        }
      },
      {
        id: 'A3', title: 'Glide!',
        id: 'A3', mission: ['➡️', 'Make the Lion glide right'],
        goal: 'Make the Lion glide to the right.',
        hints: [
          'Who moves, and which way?',
          'Glide moves a friend across the stage.',
          {say: 'First add the Lion. Then make it move.', glow: 'add'}
        ],
        solution: [{type: 'add', actor: 'lion', spot: 'middle-left'}, {type: 'glide', actor: 'lion', dir: 'right', dist: 'medium'}],
        check: function(samples) {
          var a0 = samples[0].s.actors.lion;
          var aEnd = samples[samples.length - 1].s.actors.lion;
          return !!(a0 && aEnd && aEnd.x > a0.x + 8);
        }
      },
      {
        id: 'A4', title: 'Bounce',
        id: 'A4', mission: ['⚽', 'Make the ball bounce'],
        goal: 'Make the Soccer Ball bounce up and down.',
        hints: [
          'What should bounce up and down?',
          'The Bounce block makes things go up and down.',
          {say: 'First add the Soccer Ball to the stage.', glow: 'add'}
        ],
        solution: [{type: 'add', actor: 'ball', spot: 'bottom-middle'}, {type: 'bounce', actor: 'ball'}],
        check: function(samples) {
          var ys = samples.map(function(x) { return x.s.actors.ball ? x.s.actors.ball.y : null; }).filter(function(v) { return v !== null; });
          if (ys.length < 4) return false;
          var min = Math.min.apply(null, ys), max = Math.max.apply(null, ys);
          return (max - min) > 6;
        }
      },
      {
        id: 'A5', title: 'Spin the rocket',
        id: 'A5', mission: ['🚀', 'Make the Rocket spin'],
        goal: 'Make the Rocket spin around.',
        hints: [
          'What should spin around?',
          'The Spin block turns a friend round and round.',
          {say: 'First add the Rocket. Then pick a move for it.', glow: 'add'}
        ],
        solution: [{type: 'backdrop', backdrop: 'space'}, {type: 'add', actor: 'rocket', spot: 'middle'}, {type: 'spin', actor: 'rocket'}],
        check: function(samples) {
          var a0 = samples[0].s.actors.rocket;
          var aEnd = samples[samples.length - 1].s.actors.rocket;
          return !!(a0 && aEnd && Math.abs(aEnd.rot - a0.rot) > 60);
        }
      },
      {
        id: 'A6', title: 'Grow',
        id: 'A6', mission: ['⭐', 'Make the Star grow bigger'],
        goal: 'Make the Star grow bigger.',
        hints: [
          'What should get bigger?',
          'The Grow block makes a friend bigger.',
          {say: 'First add the Star to the stage.', glow: 'add'}
        ],
        solution: [{type: 'backdrop', backdrop: 'space'}, {type: 'add', actor: 'star', spot: 'middle'}, {type: 'grow', actor: 'star'}],
        check: function(samples) {
          var a0 = samples[0].s.actors.star;
          var aEnd = samples[samples.length - 1].s.actors.star;
          return !!(a0 && aEnd && aEnd.scale > a0.scale + 0.3);
        }
      },
      {
        id: 'A7', title: 'Again and again',
        id: 'A7', mission: ['🔁', 'Make Thinka Bot hop 3 times'],
        goal: 'Use Repeat so Thinka Bot hops three times.',
        hints: [
          'How many times should Thinka Bot hop?',
          'Repeat does the same move again and again.',
          {say: 'First add Thinka Bot to the stage.', glow: 'add'}
        ],
        solution: [{type: 'add', actor: 'bot', spot: 'bottom-middle'}, {type: 'repeat', actor: 'bot', count: 3, action: 'hop'}],
        check: function(samples) {
          var s = samples[samples.length - 1].s;
          return !!s.usedBlocks.repeat && !!(s.actors.bot && s.actors.bot.hops >= 3);
        }
      },
      {
        id: 'A8', title: 'All together',
        id: 'A8', mission: ['🎬', 'Play two moves together'],
        goal: 'Use Play Together so the Lion glides while the Sun spins.',
        hints: [
          'Which two friends move at the same time?',
          'Play together makes two moves happen at once.',
          {say: 'Add the Lion and the Sun first.', glow: 'add'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'safari'},
          {type: 'add', actor: 'lion', spot: 'bottom-left'},
          {type: 'add', actor: 'sun', spot: 'top-right'},
          {type: 'play_together', actor1: 'lion', action1: 'glide', actor2: 'sun', action2: 'spin'}
        ],
        check: function(samples) {
          var s0 = samples[0].s, sEnd = samples[samples.length - 1].s;
          return !!sEnd.usedBlocks.play_together &&
            !!(s0.actors.lion && sEnd.actors.lion && sEnd.actors.lion.x > s0.actors.lion.x + 8) &&
            !!(s0.actors.sun && sEnd.actors.sun && Math.abs(sEnd.actors.sun.rot - s0.actors.sun.rot) > 60);
        }
      }
    ],
    B: [
      {
        id: 'B1', title: 'Layers',
        id: 'B1', mission: ['🏔️', 'Put the mountains behind Thinka Bot'],
        goal: 'Put Mountains on the back layer and Thinka Bot on the front layer.',
        hints: [
          'What should be far away, and what should be close?',
          'A Layer block puts a character at the back or the front.',
          {say: 'Start with the Mountains on the back layer.', glow: 'layer'}
        ],
        solution: [
          {type: 'add', actor: 'mountains', spot: 'middle', layer: 'back'},
          {type: 'layer', actor: 'mountains', layer: 'back'},
          {type: 'add', actor: 'bot', spot: 'bottom-middle', layer: 'front'},
          {type: 'layer', actor: 'bot', layer: 'front'}
        ],
        check: function(samples) {
          var s = samples[0].s;
          return !!(s.actors.mountains && s.actors.mountains.layer === 'back' && s.actors.bot && s.actors.bot.layer === 'front');
        }
      },
      {
        id: 'B2', title: 'Grid target',
        id: 'B2', mission: ['🎯', 'Move the Rocket to the gold marker'],
        goal: 'Turn on Show grid, then move the Rocket to the gold marker: x = 70 (across), y = 30 (down).',
        hints: [
          'Where is the gold marker? Can you read its x and y?',
          '“Show grid” draws numbers so you can find spots.',
          {say: 'Turn on the grid first. Then add the Rocket.', glow: 'show_grid'}
        ],
        marker: {x: 70, y: 30},
        solution: [
          {type: 'show_grid'},
          {type: 'add', actor: 'rocket', spot: 'bottom-left'},
          {type: 'move_xy', actor: 'rocket', x: 70, y: 30}
        ],
        check: function(samples) {
          var sEnd = samples[samples.length - 1].s;
          var r = sEnd.actors.rocket;
          return sEnd.showGrid && !!r && Math.abs(r.x - 70) < 3 && Math.abs(r.y - 30) < 3;
        }
      },
      {
        id: 'B3', title: 'Move with time',
        id: 'B3', mission: ['🚶', 'Walk the player across the pitch'],
        goal: 'Make the Soccer Player walk across the pitch. The more time passes, the further they go.',
        hints: [
          'Who walks across the pitch? What makes them go further?',
          '“Move with time” moves a character further as time passes.',
          {say: 'Add the Soccer Player first.', glow: 'add'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'soccer'},
          {type: 'add', actor: 'soccer', spot: 'bottom-left'},
          {type: 'time_move', actor: 'soccer', speed: 1}
        ],
        check: function(samples) {
          var a0 = samples[0].s.actors.soccer, aEnd = samples[samples.length - 1].s.actors.soccer;
          return !!(a0 && aEnd && samples[0].s.usedBlocks.time_move && aEnd.x > a0.x + 25);
        }
      },
      {
        id: 'B4', title: 'Double speed',
        id: 'B4', mission: ['⏩', 'Make the ball move twice as fast'],
        goal: 'Make the Soccer Ball move twice as fast (speed 2).',
        hints: [
          'How much faster should the ball go?',
          'In “Move with time”, a bigger speed number goes faster.',
          {say: 'Add the Soccer Ball, then give it a speed.', glow: 'time_move'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'soccer'},
          {type: 'add', actor: 'ball', spot: 'bottom-left'},
          {type: 'time_move', actor: 'ball', speed: 2}
        ],
        check: function(samples) {
          var a0 = samples[0].s.actors.ball, a4 = samples[5].s.actors.ball;
          return !!(a0 && a4 && (a4.x - a0.x) >= 50);
        }
      },
      {
        id: 'B5', title: 'Loop a background',
        id: 'B5', mission: ['☁️', 'Scroll the clouds in a loop'],
        goal: 'Make Clouds scroll across the sky in a loop.',
        hints: [
          'What should drift across the sky again and again?',
          '“Scroll round and round” keeps moving in a loop.',
          {say: 'Add the Clouds first.', glow: 'add'}
        ],
        solution: [
          {type: 'add', actor: 'clouds', spot: 'top-left'},
          {type: 'loop_scroll', actor: 'clouds'}
        ],
        check: function(samples) {
          var s0 = samples[0].s, s5 = samples[6].s;
          return !!s0.usedBlocks.loop_scroll && !!(s0.actors.clouds && s5.actors.clouds && s0.actors.clouds.x !== s5.actors.clouds.x);
        }
      },
      {
        id: 'B6', title: 'Launch time',
        id: 'B6', mission: ['🚀', 'Launch the Rocket after 5 seconds'],
        goal: 'When more than 5 seconds have passed, launch the Rocket up.',
        hints: [
          'When should the Rocket take off?',
          '“If time is more than…” waits for the right moment.',
          {say: 'Add the Rocket at Bottom Middle first.', glow: 'add'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'space'},
          {type: 'add', actor: 'rocket', spot: 'bottom-middle'},
          {type: 'if_time', actor: 'rocket', threshold: 5}
        ],
        check: function(samples) {
          var r4 = samples[5].s.actors.rocket; // t=4
          var r8 = samples[9].s.actors.rocket; // t=8
          return !!(r4 && r8 && r4.y > 70 && r8.y < r4.y - 20);
        }
      },
      {
        id: 'B7', title: 'Speech bubble',
        id: 'B7', mission: ['💬', 'Make Thinka Bot say “Goal!”'],
        goal: 'Make Thinka Bot say "Goal!".',
        hints: [
          'What should Thinka Bot say?',
          'A Say block shows a speech bubble.',
          {say: 'Add Thinka Bot first. Then give it words.', glow: 'say'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'soccer'},
          {type: 'add', actor: 'bot', spot: 'middle'},
          {type: 'say', actor: 'bot', text: 'Goal!'}
        ],
        check: function(samples) {
          var b = samples[0].s.actors.bot;
          return !!(b && /goal/i.test(b.say));
        }
      },
      {
        id: 'B8', title: 'Weather',
        id: 'B8', mission: ['🌧️', 'Make it rain at the skate park'],
        goal: 'Pick the Skate Park backdrop and add Rain.',
        hints: [
          'Which place, and which weather?',
          'Backdrop picks the place. Weather adds rain or sun.',
          {say: 'Start with the Skate Park backdrop.', glow: 'backdrop'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'skate'},
          {type: 'weather', weather: 'rain'}
        ],
        check: function(samples) {
          return samples[0].s.backdrop === 'skate' && samples[0].s.weather === 'rain';
        }
      },
      {
        id: 'B9', title: 'Character kit pose',
        id: 'B9', mission: ['🤸', 'Put Thinka Bot in the Jump pose'],
        goal: 'Switch Thinka Bot into the Jump pose.',
        hints: [
          'Which pose should Thinka Bot show?',
          'A Pose block changes how Thinka Bot stands.',
          {say: 'Add Thinka Bot first. Then pick a pose.', glow: 'pose'}
        ],
        solution: [
          {type: 'add', actor: 'bot', spot: 'bottom-middle'},
          {type: 'pose', actor: 'bot', pose: 'jump'}
        ],
        check: function(samples) {
          var b = samples[samples.length - 1].s.actors.bot;
          return !!(b && b.pose === 'jump');
        }
      },
      {
        id: 'B10', title: 'A short 3-part story',
        id: 'B10', mission: ['📖', 'Tell a story with 3 features'],
        goal: 'Build a mini story using at least 3 features (backdrop, weather, speech, time, or pose).',
        hints: [
          'What happens in your story? Where is it?',
          'Mix at least 3 things: backdrop, weather, speech, time or pose.',
          {say: 'Start with a backdrop. Then add a character who talks.', glow: 'backdrop'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'township'},
          {type: 'weather', weather: 'stars'},
          {type: 'add', actor: 'bot', spot: 'bottom-left'},
          {type: 'time_move', actor: 'bot', speed: 1},
          {type: 'say', actor: 'bot', text: 'Action!'}
        ],
        check: function(samples) {
          var s = samples[samples.length - 1].s;
          var feats = 0;
          if (s.usedBlocks.backdrop) feats++;
          if (s.weather !== 'none') feats++;
          if (s.usedBlocks.say) feats++;
          if (s.usedBlocks.time_move || s.usedBlocks.if_time) feats++;
          if (s.usedBlocks.pose || s.usedBlocks.layer) feats++;
          return feats >= 3 && s.order.length >= 1;
        }
      }
    ],
    C: [
      {
        id: 'C1', title: 'Ease-out stop',
        id: 'C1', mission: ['⚽', 'Slow the ball down gently at the end'],
        goal: 'Move the Soccer Ball across with ease-out, so it slows down gently at the end. (Easing means changing speed during a move.)',
        hints: [
          'How should the ball move at the end of its trip?',
          'Smooth move (easing) changes speed during a move.',
          {say: 'Ease-out means slow at the end. Which ending fits?', glow: 'ease_move'}
        ],
        solution: [
          {type: 'add', actor: 'ball', spot: 'middle-left'},
          {type: 'ease_move', actor: 'ball', ease: 'ease-out', axis: 'x'}
        ],
        check: function(samples) {
          var b = samples[samples.length - 1].s.actors.ball;
          return !!(b && b.ease === 'ease-out' && b.x > 75);
        }
      },
      {
        id: 'C2', title: 'Bounce landing',
        id: 'C2', mission: ['🤖', 'Land Thinka Bot with a bounce'],
        goal: 'Make Thinka Bot move up and down (y) and land with a bounce (bounce easing).',
        hints: [
          'Which way does Thinka Bot move: across (x) or up and down (y)?',
          'Smooth move has an ending that bounces.',
          {say: 'Add Thinka Bot at the top. Move it on y.', glow: 'ease_move'}
        ],
        solution: [
          {type: 'add', actor: 'bot', spot: 'top-middle'},
          {type: 'ease_move', actor: 'bot', ease: 'bounce', axis: 'y'}
        ],
        check: function(samples) {
          var b = samples[samples.length - 1].s.actors.bot;
          return !!(b && b.ease === 'bounce' && b.y > 70);
        }
      },
      {
        id: 'C3', title: 'Gravity drop',
        id: 'C3', mission: ['🍎', 'Let gravity pull the ball down'],
        goal: 'Let gravity (the pull towards the ground) make the Soccer Ball fall faster and faster until it lands.',
        hints: [
          'Where should the ball start, so it can fall?',
          '“Fall with gravity” makes things fall faster and faster.',
          {say: 'Put the Soccer Ball at Top Middle first.', glow: 'add'}
        ],
        solution: [
          {type: 'add', actor: 'ball', spot: 'top-middle'},
          {type: 'gravity', actor: 'ball', gravity: 18}
        ],
        check: function(samples) {
          var b0 = samples[0].s.actors.ball, bEnd = samples[samples.length - 1].s.actors.ball;
          return !!(b0 && bEnd && b0.y < 30 && bEnd.y >= 78);
        }
      },
      {
        id: 'C4', title: 'Circle orbit (sin and cos)',
        id: 'C4', mission: ['🌙', 'Send the Moon round the Planet'],
        goal: 'Make the Moon go round the Planet in a circle. Sin and cos work out where each point on the circle is.',
        hints: [
          'What goes round, and what is in the middle?',
          '“Orbit in a circle” uses sin and cos to go round.',
          {say: 'Add the Planet first, then the Moon.', glow: 'add'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'space'},
          {type: 'add', actor: 'planet', spot: 'middle'},
          {type: 'add', actor: 'moon', spot: 'middle-right'},
          {type: 'orbit', center: 'planet', actor: 'moon', radius: 18}
        ],
        check: function(samples) {
          var xs = samples.map(function(x) { return x.s.actors.moon ? x.s.actors.moon.x : 50; });
          var ys = samples.map(function(x) { return x.s.actors.moon ? x.s.actors.moon.y : 52; });
          return !!samples[0].s.usedBlocks.orbit &&
            (Math.max.apply(null, xs) - Math.min.apply(null, xs)) > 20 &&
            (Math.max.apply(null, ys) - Math.min.apply(null, ys)) > 20;
        }
      },
      {
        id: 'C5', title: 'Sparkle trail',
        id: 'C5', mission: ['✨', 'Fly the Rocket with a sparkle trail'],
        goal: 'Fly the Rocket across Space leaving a Sparkle trail.',
        hints: [
          'Where does the Rocket fly? What does it leave behind?',
          'A Trail block draws a line behind a moving character.',
          {say: 'Start with the Space backdrop. Who flies across it?', glow: 'backdrop'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'space'},
          {type: 'add', actor: 'rocket', spot: 'bottom-left'},
          {type: 'trail', actor: 'rocket', trail: 'sparkle'}
        ],
        check: function(samples) {
          var r = samples[samples.length - 1].s.actors.rocket;
          return !!(r && r.trail === 'sparkle' && r.x > 60);
        }
      },
      {
        id: 'C6', title: 'Parallax layers',
        id: 'C6', mission: ['🏞️', 'Scroll three layers at different speeds'],
        goal: 'Make three layers scroll at different speeds: far away slow, close up fast. This is parallax, and it makes a flat scene look deep.',
        hints: [
          'Which layer is far away? Which is close up?',
          'Parallax: far layers move slowly, close layers move fast.',
          {say: 'Give the back layer the smallest speed.', glow: 'parallax'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'fynbos'},
          {type: 'parallax', back: 1, middle: 2, front: 4}
        ],
        check: function(samples) {
          var p = samples[0].s.parallax;
          return p.back > 0 && p.middle > p.back && p.front > p.middle;
        }
      },
      {
        id: 'C7', title: 'Touch trigger',
        id: 'C7', mission: ['🥅', 'Celebrate when the ball touches the goal'],
        goal: 'When the Soccer Ball touches the Goal, show celebration stars. (A trigger is a rule that waits for something to happen.)',
        hints: [
          'What has to happen before the stars show?',
          '“When one touches another” waits for two things to meet.',
          {say: 'First make the ball move towards the Goal.', glow: 'ease_move'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'soccer'},
          {type: 'add', actor: 'ball', spot: 'middle-left'},
          {type: 'add', actor: 'goal', spot: 'middle-right'},
          {type: 'ease_move', actor: 'ball', ease: 'ease-out', axis: 'x'},
          {type: 'trigger_touch', actor1: 'ball', actor2: 'goal'}
        ],
        check: function(samples) {
          return samples.some(function(x) { return x.s.triggerFired && x.s.stars.length >= 1; });
        }
      },
      {
        id: 'C8', title: 'Key event',
        id: 'C8', mission: ['⌨️', 'Make Thinka Bot jump on Space'],
        goal: 'Make Thinka Bot jump when the Space key is pressed.',
        hints: [
          'Which key should make Thinka Bot jump?',
          'A “When … key is pressed” block waits for a key.',
          {say: 'Add Thinka Bot first.', glow: 'add'}
        ],
        solution: [
          {type: 'add', actor: 'bot', spot: 'bottom-middle'},
          {type: 'key_jump', actor: 'bot'}
        ],
        check: function(samples, program) {
          var sOff = evaluateAt(program, 2, {keyPressed: false});
          var sOn = evaluateAt(program, 2, {keyPressed: true});
          return !!(sOff.actors.bot && sOn.actors.bot && sOn.actors.bot.y < sOff.actors.bot.y - 8);
        }
      },
      {
        id: 'C9', title: 'Your own block: drawStar(size)',
        id: 'C9', mission: ['⭐', 'Draw 3 stars of different sizes'],
        goal: 'Use drawStar(size) three times with different sizes. A function is a block you make once and use again. Size is the value you give it each time.',
        hints: [
          'How many stars, and what sizes?',
          'Use your drawStar(size) block more than once.',
          {say: 'Use it once with a small size. Then try bigger.', glow: 'draw_star_fn'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'space'},
          {type: 'draw_star_fn', size: 14},
          {type: 'draw_star_fn', size: 22},
          {type: 'draw_star_fn', size: 30}
        ],
        check: function(samples) {
          var s = samples[0].s;
          return (s.usedBlocks.draw_star_fn || 0) >= 3 && s.stars.length >= 3;
        }
      },
      {
        id: 'C10', title: 'Showcase piece',
        id: 'C10', mission: ['🏆', 'Make a showcase with easing, trigger and parallax'],
        goal: 'Make a showcase animation with easing (changing speed), a trigger (a rule that waits) and parallax (layers at different speeds).',
        hints: [
          'Which three ideas must your movie show?',
          'Easing changes speed. A trigger waits. Parallax adds depth.',
          {say: 'Start with Parallax for the background.', glow: 'parallax'}
        ],
        solution: [
          {type: 'backdrop', backdrop: 'township'},
          {type: 'parallax', back: 1, middle: 2, front: 4},
          {type: 'add', actor: 'ball', spot: 'middle-left'},
          {type: 'add', actor: 'goal', spot: 'middle-right'},
          {type: 'ease_move', actor: 'ball', ease: 'ease-out', axis: 'x'},
          {type: 'trigger_touch', actor1: 'ball', actor2: 'goal'}
        ],
        check: function(samples) {
          var sEnd = samples[samples.length - 1].s;
          var p = sEnd.parallax;
          return !!(sEnd.usedBlocks.ease_move && sEnd.usedBlocks.trigger_touch && p.front > p.back);
        }
      }
    ]
  };

  function checkMission(tier, missionIdx, program) {
    var list = MISSIONS[tier] || MISSIONS.A;
    var m = list[missionIdx];
    if (!m) return {pass: true, free: true};
    var samples = sampleProgram(program);
    var pass = !!m.check(samples, program);
    return {pass: pass, mission: m};
  }

  function verifyAllMissions() {
    var results = [];
    ['A', 'B', 'C'].forEach(function(tier) {
      MISSIONS[tier].forEach(function(m, idx) {
        var r = checkMission(tier, idx, m.solution);
        results.push({id: m.id, tier: tier, title: m.title, pass: r.pass});
      });
    });
    return results;
  }

  // Export pure engine when running in Node (for make test-levels)
  if (!win) {
    return {
      MISSIONS: MISSIONS,
      evaluateAt: evaluateAt,
      sampleProgram: sampleProgram,
      checkMission: checkMission,
      verifyAllMissions: verifyAllMissions
    };
  }

  // =========================================================================
  // Browser + Phaser 3 Studio UI
  // =========================================================================
  var PALETTES = {
    A: [
      {type: 'backdrop', label: '🎨 Backdrop', cls: 'stage', def: {type: 'backdrop', backdrop: 'safari'}},
      {type: 'add', label: '✨ Add Character', cls: 'stage', def: {type: 'add', actor: 'lion', spot: 'middle'}},
      {type: 'move_spot', label: '📍 Move to Spot', cls: 'motion', def: {type: 'move_spot', actor: 'lion', spot: 'middle-right'}},
      {type: 'glide', label: '➡️ Glide', cls: 'motion', def: {type: 'glide', actor: 'lion', dir: 'right', dist: 'medium'}},
      {type: 'bounce', label: '⬆️ Bounce', cls: 'motion', def: {type: 'bounce', actor: 'ball'}},
      {type: 'spin', label: '🔄 Spin', cls: 'motion', def: {type: 'spin', actor: 'rocket'}},
      {type: 'grow', label: '🔍 Grow', cls: 'motion', def: {type: 'grow', actor: 'star'}},
      {type: 'shrink', label: '🔎 Shrink', cls: 'motion', def: {type: 'shrink', actor: 'star'}},
      {type: 'hop', label: '🦘 Hop', cls: 'motion', def: {type: 'hop', actor: 'bot'}},
      {type: 'wiggle', label: '〰️ Wiggle', cls: 'motion', def: {type: 'wiggle', actor: 'lion'}},
      {type: 'wait', label: '⏳ Wait', cls: 'timing', def: {type: 'wait'}},
      {type: 'repeat', label: '🔁 Repeat', cls: 'timing', def: {type: 'repeat', actor: 'bot', count: 3, action: 'hop'}},
      {type: 'play_together', label: '🎭 Play together', cls: 'timing', def: {type: 'play_together', actor1: 'lion', action1: 'glide', actor2: 'sun', action2: 'spin'}}
    ],
    B: [
      {type: 'backdrop', label: '🎨 Backdrop', cls: 'stage', def: {type: 'backdrop', backdrop: 'soccer'}},
      {type: 'add', label: '✨ Add Character', cls: 'stage', def: {type: 'add', actor: 'bot', spot: 'middle'}},
      {type: 'layer', label: '📚 Layer', cls: 'stage', def: {type: 'layer', actor: 'bot', layer: 'front'}},
      {type: 'show_grid', label: '#️⃣ Show grid', cls: 'stage', def: {type: 'show_grid'}},
      {type: 'move_xy', label: '🎯 Move to x, y', cls: 'motion', def: {type: 'move_xy', actor: 'rocket', x: 70, y: 30}},
      {type: 'time_move', label: '⏱️ Move with time (x = time × speed)', cls: 'motion', def: {type: 'time_move', actor: 'soccer', speed: 1}},
      {type: 'loop_scroll', label: '🔁 Scroll round and round', cls: 'timing', def: {type: 'loop_scroll', actor: 'clouds'}},
      {type: 'if_time', label: '❓ If time is more than…', cls: 'event', def: {type: 'if_time', actor: 'rocket', threshold: 5}},
      {type: 'say', label: '💬 Say', cls: 'fx', def: {type: 'say', actor: 'bot', text: 'Goal!'}},
      {type: 'weather', label: '🌧️ Weather', cls: 'fx', def: {type: 'weather', weather: 'rain'}},
      {type: 'pose', label: '🤖 Pose', cls: 'fx', def: {type: 'pose', actor: 'bot', pose: 'jump'}}
    ],
    C: [
      {type: 'backdrop', label: '🎨 Backdrop', cls: 'stage', def: {type: 'backdrop', backdrop: 'space'}},
      {type: 'add', label: '✨ Add character', cls: 'stage', def: {type: 'add', actor: 'ball', spot: 'middle-left'}},
      {type: 'ease_move', label: '📈 Smooth move (easing)', cls: 'motion', def: {type: 'ease_move', actor: 'ball', ease: 'ease-out', axis: 'x'}},
      {type: 'gravity', label: '🍎 Fall with gravity', cls: 'motion', def: {type: 'gravity', actor: 'ball', gravity: 18}},
      {type: 'orbit', label: '🪐 Orbit in a circle (sin/cos)', cls: 'motion', def: {type: 'orbit', center: 'planet', actor: 'moon', radius: 18}},
      {type: 'trail', label: '✨ Trail', cls: 'fx', def: {type: 'trail', actor: 'rocket', trail: 'sparkle'}},
      {type: 'parallax', label: '🏔️ Parallax (far moves slower)', cls: 'fx', def: {type: 'parallax', back: 1, middle: 2, front: 4}},
      {type: 'trigger_touch', label: '⚡ When one touches another', cls: 'event', def: {type: 'trigger_touch', actor1: 'ball', actor2: 'goal'}},
      {type: 'key_jump', label: '⌨️ When the Space key is pressed', cls: 'event', def: {type: 'key_jump', actor: 'bot'}},
      {type: 'draw_star_fn', label: 'ƒ drawStar\u200B(size): my star block', cls: 'timing', def: {type: 'draw_star_fn', size: 20}}
    ]
  };

  function $(id) { return win.document.getElementById(id); }

  function detectTier() {
    var qs = String(win.location.search || '');
    var tm = qs.match(/[?&]tier=([ABC])/i);
    if (tm) return tm[1].toUpperCase();
    try {
      var ov = win.localStorage && win.localStorage.getItem('thinkaMovie2TierOverride');
      if (ov === 'A' || ov === 'B' || ov === 'C') return ov;
    } catch (e) {}
    var gm = qs.match(/[?&]grade=(\d+)/);
    var grade = gm ? Number(gm[1]) : (win.ThinkaClass && win.ThinkaClass.session && Number(win.ThinkaClass.session.grade)) || 3;
    if (grade <= 3) return 'A';
    if (grade <= 6) return 'B';
    return 'C';
  }

  function tierTitle(tier) {
    if (tier === 'A') return 'Tier A · Flipbook Studio';
    if (tier === 'B') return 'Tier B · Cartoon Director';
    return 'Tier C · Motion Lab';
  }

  var studio = {
    tier: detectTier(),
    missionIdx: 0,
    freeStudio: false,
    program: [],
    playing: false,
    time: 0,
    keyPressed: false,
    handle: null,
    ready: false,
    completed: {}
  };

  function loadCompleted() {
    try {
      var raw = win.localStorage.getItem('thinkaMovie2_done');
      if (raw) studio.completed = JSON.parse(raw) || {};
    } catch (e) {}
  }

  function markCompleted(id, idx) {
    studio.completed[id] = true;
    try {
      win.localStorage.setItem('thinkaMovie2_done', JSON.stringify(studio.completed));
      // Also write movie1..movie10 so hub & ThinkaRewards track Movie 2.0 progress seamlessly.
      var slot = Math.min(10, Math.max(1, idx + 1));
      win.localStorage.setItem('movie' + slot, JSON.stringify({tier: studio.tier, id: id, v: 2}));
      var doneCount = Object.keys(studio.completed).length;
      win.localStorage.setItem('thinkaReport_movie2', JSON.stringify({
        tier: studio.tier,
        missionsDone: doneCount,
        summary: 'Movie 2.0 (' + tierTitle(studio.tier) + '): ' + doneCount + ' missions completed.'
      }));
    } catch (e) {}
  }

  function setFeedback(text, mode) {
    var box = $('m2Feedback');
    var txt = $('m2FeedbackText');
    if (txt) txt.textContent = text;
    if (box) {
      box.className = 'm2-feedback' + (mode ? ' ' + mode : '');
    }
  }

  function updateSavedCount() {
    var el = $('m2SavedCount');
    if (!el) return;
    try {
      var list = JSON.parse(win.localStorage.getItem('thinkaMovies_v2') || '[]');
      el.textContent = list.length ? ('Saved: ' + list.length) : '';
    } catch (e) { el.textContent = ''; }
  }

  function renderDots() {
    var nav = $('m2MissionDots');
    if (!nav) return;
    nav.innerHTML = '';
    var list = MISSIONS[studio.tier];
    list.forEach(function(m, idx) {
      var btn = win.document.createElement('button');
      btn.type = 'button';
      btn.className = 'm2-dot' + (!studio.freeStudio && studio.missionIdx === idx ? ' active' : '') +
        (studio.completed[m.id] ? ' done' : '');
      btn.textContent = studio.tier === 'A' ? '★' : String(idx + 1);
      btn.title = m.title;
      btn.onclick = function() { selectMission(idx, false); };
      nav.appendChild(btn);
    });
    var freeBtn = win.document.createElement('button');
    freeBtn.type = 'button';
    freeBtn.className = 'm2-dot free' + (studio.freeStudio ? ' active' : '');
    freeBtn.textContent = 'Free Studio';
    freeBtn.onclick = function() { selectMission(list.length, true); };
    nav.appendChild(freeBtn);
  }

  function renderPalette() {
    var el = $('m2Palette');
    if (!el) return;
    el.innerHTML = '';
    (PALETTES[studio.tier] || PALETTES.A).forEach(function(item) {
      var b = win.document.createElement('button');
      b.type = 'button';
      b.className = 'm2-blk m2-blk--' + item.cls;
      b.setAttribute('data-add', item.type);
      b.textContent = item.label;
      b.onclick = function() {
        studio.program.push(JSON.parse(JSON.stringify(item.def)));
        if (win.ThinkaSfx && win.ThinkaSfx.click) win.ThinkaSfx.click();
        renderProgram();
      };
      el.appendChild(b);
    });
  }

  function makeSelect(options, value, onChange) {
    var s = win.document.createElement('select');
    options.forEach(function(o) {
      var opt = win.document.createElement('option');
      opt.value = typeof o === 'string' ? o : o.id;
      opt.textContent = typeof o === 'string' ? o : o.label;
      if (String(opt.value) === String(value)) opt.selected = true;
      s.appendChild(opt);
    });
    s.onchange = function() { onChange(s.value); };
    return s;
  }

  function renderProgram() {
    if (window.ThinkaBlocks && !renderProgram._tbWired) {
      renderProgram._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#m2Palette", program: "#m2Program", getList: function() { return studio.program; }, render: renderProgram });
    }
    var el = $('m2Program');
    var cnt = $('m2StepCount');
    if (cnt) cnt.textContent = String(studio.program.length);
    if (!el) return;
    el.innerHTML = '';
    if (!studio.program.length) {
      var empty = win.document.createElement('div');
      empty.className = 'tt-empty';
      empty.textContent = 'Tap a block above to add Step 1 of your movie.';
      el.appendChild(empty);
      if (win.ThinkaTutorial) win.ThinkaTutorial.update();
      return;
    }
    studio.program.forEach(function(step, i) {
      var row = win.document.createElement('div');
      row.className = 'm2-step';
      if (win.ThinkaTutorial && win.ThinkaTutorial.tagRow) win.ThinkaTutorial.tagRow(row, step);
      row.style.setProperty('--tt-accent', STEP_ACCENT[paletteKind(step.type)] || '#241C35');
      var badge = win.document.createElement('span');
      badge.className = 'm2-step-num tt-step-num';
      badge.textContent = String(i + 1);
      row.appendChild(badge);

      var lbl = win.document.createElement('span');
      lbl.textContent = STEP_WORDS[step.type] || step.type.replace(/_/g, ' ');
      row.appendChild(lbl);

      if (step.type === 'backdrop') {
        row.appendChild(makeSelect(BACKDROPS, step.backdrop, function(v) { step.backdrop = v; }));
      } else if (step.type === 'add') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect(SPOTS, step.spot, function(v) { step.spot = v; }));
      } else if (step.type === 'move_spot') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect(SPOTS, step.spot, function(v) { step.spot = v; }));
      } else if (step.type === 'glide') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect(['right', 'left', 'up', 'down'], step.dir, function(v) { step.dir = v; }));
        row.appendChild(makeSelect(['short', 'medium', 'long'], step.dist, function(v) { step.dist = v; }));
      } else if (['bounce', 'spin', 'grow', 'shrink', 'hop', 'wiggle', 'loop_scroll', 'key_jump'].indexOf(step.type) !== -1) {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
      } else if (step.type === 'repeat') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect(REPEAT_WORDS.map(function(r) { return {id: String(r.val), label: r.word}; }), String(step.count || 3), function(v) { step.count = Number(v); }));
        row.appendChild(makeSelect(['hop', 'bounce', 'spin', 'wiggle'], step.action || 'hop', function(v) { step.action = v; }));
      } else if (step.type === 'play_together') {
        row.appendChild(makeSelect(CHARACTERS, step.actor1, function(v) { step.actor1 = v; }));
        row.appendChild(makeSelect(['glide', 'bounce', 'spin'], step.action1, function(v) { step.action1 = v; }));
        row.appendChild(makeSelect(CHARACTERS, step.actor2, function(v) { step.actor2 = v; }));
        row.appendChild(makeSelect(['spin', 'bounce', 'grow'], step.action2, function(v) { step.action2 = v; }));
      } else if (step.type === 'layer') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect(['back', 'middle', 'front'], step.layer, function(v) { step.layer = v; }));
      } else if (step.type === 'move_xy') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        var ix = win.document.createElement('input'); ix.type = 'number'; ix.value = step.x; ix.style.width = '54px';
        ix.onchange = function() { step.x = Number(ix.value); };
        var iy = win.document.createElement('input'); iy.type = 'number'; iy.value = step.y; iy.style.width = '54px';
        iy.onchange = function() { step.y = Number(iy.value); };
        row.appendChild(ix); row.appendChild(iy);
      } else if (step.type === 'time_move') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect([{id: '1', label: 'speed 1'}, {id: '2', label: 'speed 2'}, {id: '3', label: 'speed 3'}], String(step.speed || 1), function(v) { step.speed = Number(v); }));
      } else if (step.type === 'if_time') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect([{id: '3', label: '3 seconds'}, {id: '5', label: '5 seconds'}, {id: '7', label: '7 seconds'}], String(step.threshold || 5), function(v) { step.threshold = Number(v); }));
      } else if (step.type === 'say') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        var it = win.document.createElement('input'); it.type = 'text'; it.value = step.text || 'Goal!'; it.style.width = '96px';
        it.onchange = function() { step.text = it.value; };
        row.appendChild(it);
      } else if (step.type === 'weather') {
        row.appendChild(makeSelect(['rain', 'snow', 'wind', 'stars'], step.weather, function(v) { step.weather = v; }));
      } else if (step.type === 'pose') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect(['idle', 'walk', 'jump'], step.pose, function(v) { step.pose = v; }));
      } else if (step.type === 'ease_move') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect([
          {id: 'linear', label: 'same speed all the way (linear)'},
          {id: 'ease-in', label: 'start slow (ease-in)'},
          {id: 'ease-out', label: 'slow down at the end (ease-out)'},
          {id: 'bounce', label: 'bounce at the end'},
          {id: 'elastic', label: 'springy (elastic)'}
        ], step.ease, function(v) { step.ease = v; }));
        row.appendChild(makeSelect([{id: 'x', label: 'across (x)'}, {id: 'y', label: 'up and down (y)'}], step.axis || 'x', function(v) { step.axis = v; }));
      } else if (step.type === 'gravity') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
      } else if (step.type === 'orbit') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect(CHARACTERS, step.center, function(v) { step.center = v; }));
      } else if (step.type === 'trail') {
        row.appendChild(makeSelect(CHARACTERS, step.actor, function(v) { step.actor = v; }));
        row.appendChild(makeSelect(['sparkle', 'smoke', 'stars'], step.trail, function(v) { step.trail = v; }));
      } else if (step.type === 'draw_star_fn') {
        row.appendChild(makeSelect([{id: '14', label: 'small'}, {id: '22', label: 'medium'}, {id: '30', label: 'big'}], String(step.size || 20), function(v) { step.size = Number(v); }));
      }

      var rm = win.document.createElement('button');
      rm.type = 'button';
      rm.className = 'm2-step-rm';
      rm.textContent = '×';
      rm.title = 'Remove block';
      rm.onclick = function() { studio.program.splice(i, 1); renderProgram(); };
      row.appendChild(rm);
      el.appendChild(row);
    });
    if (win.ThinkaTutorial) win.ThinkaTutorial.update();
  }

  var STEP_ACCENT = {stage: '#FFC233', motion: '#14B8A6', timing: '#8B6CF6', fx: '#1FA463', event: '#FF5A1F'};
  function paletteKind(type) {
    var list = PALETTES[studio.tier] || PALETTES.A;
    for (var i = 0; i < list.length; i++) if (list[i].type === type) return list[i].cls;
    return '';
  }

  // Level 1 guided tutorial for Mission 1 of each tier.
  // Mission 1 goal preview, per tier.
  var GOALS = {
    A: {icon: 'film', text: 'Goal: Pick the Safari backdrop'},
    B: {icon: 'film', text: 'Goal: Bot front, Mountains back'},
    C: {icon: 'ball', text: 'Goal: The ball slows down at the end'}
  };

  // "New block!" / "New rule!" explainers for every mission that brings in a
  // new block (missions per tier, 1-based).
  function chip(k) { return '#m2Palette [data-add="' + k + '"]'; }
  var STAGE = '#14B8A6', MOTION = '#FF5A1F', TIMING = '#8B6CF6', FX = '#FFC233', EVENT = '#1FA463';
  function nb(icon, title, diagram, key, tip) {
    return {badge: 'New block!', icon: icon, title: title, diagram: diagram, target: chip(key), tip: tip};
  }
  var MECHANICS = {
    A: {
      2: nb('star', 'Add Character', [{b: 'Add Character: Lion, Middle', c: STAGE}, '=', 'the Lion stands in the middle!'], 'add', 'Tap “Add Character”!'),
      3: nb('run', 'Glide', [{b: 'Glide: Lion, right', c: MOTION}, '=', 'the Lion slides smoothly →'], 'glide', 'Tap “Glide”!'),
      4: nb('ball', 'Bounce', [{b: 'Bounce: Soccer Ball', c: MOTION}, '=', 'up, down, up, down!'], 'bounce', 'Tap “Bounce”!'),
      5: nb('turn', 'Spin', [{b: 'Spin: Rocket', c: MOTION}, '=', 'round and round!'], 'spin', 'Tap “Spin”!'),
      6: nb('star', 'Grow', [{b: 'Grow: Star', c: MOTION}, '=', 'small', '→', 'BIG!'], 'grow', 'Tap “Grow”!'),
      7: nb('repeat', 'Repeat', [{b: 'Repeat 3 times: Hop', c: TIMING}, '=', 'hop, hop, hop!'], 'repeat', 'Tap “Repeat”!'),
      8: nb('film', 'Play together', [{b: 'Lion glides', c: MOTION}, '+', {b: 'Sun spins', c: MOTION}, '=', 'at the same time!'], 'play_together', 'Tap “Play together”!')
    },
    B: {
      2: nb('ruler', 'Show grid + Move to x, y', [{b: 'Show grid', c: STAGE}, {b: 'Move to x 70, y 30', c: MOTION}, '=', 'x across, y down'], 'move_xy', 'Turn on the grid first!'),
      3: nb('clock', 'Move with time', [{b: 'x = time × speed', c: MOTION}, '=', 'more time', '→', 'further along!'], 'time_move', 'Tap “Move with time”!'),
      4: {badge: 'New rule!', icon: 'speed', title: 'Double the speed', diagram: [{b: 'speed 1', c: MOTION}, '→', {b: 'speed 2', c: MOTION}, '=', 'twice as far each second!'],
          target: chip('time_move'), tip: 'Set the speed to 2'},
      5: nb('repeat', 'Scroll round and round', [{b: 'Scroll: Clouds', c: TIMING}, '=', 'off one side, back on the other!'], 'loop_scroll', 'Tap “Scroll round and round”!'),
      6: nb('clock', 'If time is more than…', [{b: 'If time is more than 5', c: EVENT}, '→', 'launch!', '= waits, then goes'], 'if_time', 'Tap “If time is more than…”!'),
      7: nb('letter', 'Say', [{b: 'Say: Goal!', c: FX}, '=', 'a speech bubble pops up!'], 'say', 'Tap “Say”!'),
      8: nb('drop', 'Weather', [{b: 'Weather: Rain', c: FX}, '=', 'rain falls on the whole scene!'], 'weather', 'Tap “Weather”!'),
      9: nb('walker', 'Pose', [{b: 'Pose: Jump', c: FX}, '=', 'Thinka Bot strikes a pose!'], 'pose', 'Tap “Pose”!')
    },
    C: {
      2: {badge: 'New rule!', icon: 'ball', title: 'Bounce easing', diagram: [{b: 'Smooth move: bounce, up-down (y)', c: MOTION}, '=', 'lands with a boing!'],
          target: chip('ease_move'), tip: 'Pick bounce in the easing box'},
      3: nb('ball', 'Fall with gravity', [{b: 'Fall with gravity', c: MOTION}, '=', 'faster', '→', 'faster', '→', 'land!'], 'gravity', 'Tap “Fall with gravity”!'),
      4: nb('turn', 'Orbit in a circle', [{b: 'Orbit: Moon round Planet', c: MOTION}, '=', 'sin and cos find each point'], 'orbit', 'Tap “Orbit in a circle”!'),
      5: nb('spark', 'Trail', [{b: 'Trail: Sparkle', c: FX}, '=', 'the Rocket leaves sparkles behind!'], 'trail', 'Tap “Trail”!'),
      6: nb('film', 'Parallax', [{b: 'far 1', c: FX}, {b: 'middle 2', c: FX}, {b: 'front 4', c: FX}, '= the scene looks deep!'], 'parallax', 'Tap “Parallax”!'),
      7: nb('spark', 'When one touches another', [{b: 'When Ball touches Goal', c: EVENT}, '→', 'stars!', '= a rule that waits'], 'trigger_touch', 'Tap “When one touches another”!'),
      8: nb('key', 'When the Space key is pressed', [{b: 'When Space is pressed', c: EVENT}, '→', 'Bot jumps!'], 'key_jump', 'Tap the Space key block!'),
      9: nb('fn', 'Your own star block', [{b: 'drawStar(size)', c: TIMING}, '× 3', '=', 'small, middle, big stars!'], 'draw_star_fn', 'Tap the star block 3 times!')
    }
  };

  function paletteLabel(type) {
    var list = PALETTES[studio.tier] || PALETTES.A;
    for (var i = 0; i < list.length; i++) if (list[i].type === type) return list[i].label;
    return '';
  }

  /** Words of a mission's hint i (0-based; hints can be {say, glow}). */
  function hintSay(m, i) {
    var h = m && m.hints ? m.hints[i] : null;
    return h ? (typeof h === 'string' ? h : h.say) : '';
  }

  function nudgeFor(res) {
    var m = res.mission;
    var have = {};
    studio.program.forEach(function(st) { have[st.type] = true; });
    var need = (m.solution || []).map(function(st) { return st.type; });
    for (var i = 0; i < need.length; i++) {
      if (!have[need[i]] && paletteLabel(need[i])) {
        return {message: 'Your movie needs a “' + paletteLabel(need[i]) + '” block.', tip: hintSay(m, 1), failAt: false};
      }
    }
    // All the blocks are there: one of them has the wrong choice picked.
    var at = false;
    for (var k = 0; k < studio.program.length && !at; k++) {
      var st = studio.program[k];
      var want = (m.solution || []).filter(function(w) { return w.type === st.type; })[0];
      if (!want) continue;
      for (var f in want) {
        if (f !== 'type' && want[f] !== st[f] && st[f] !== undefined) { at = st; break; }
      }
    }
    return {message: at ? 'Look at the purple block: one choice is not right yet.' : 'Nearly! Check the choices in your blocks.',
            tip: hintSay(m, 1), failAt: at};
  }

  function afterRun(res) {
    var T = win.ThinkaTutorial;
    if (!T || !T.playRun || res.free) return;
    var idx = studio.missionIdx;
    var tier = studio.tier;
    var list = MISSIONS[tier];
    var last = idx >= list.length - 1;
    var nd = res.pass ? null : nudgeFor(res);
    T.playRun({
      container: '#m2Program', steps: studio.program.slice(), pass: res.pass,
      stepMs: 420, maxMs: 2400,
      failAt: nd ? nd.failAt : null, nudge: nd,
      onDone: function() {
        if (!res.pass || studio.freeStudio || studio.tier !== tier || studio.missionIdx !== idx) return;
        var mission = list[idx];
        T.showWinAutoAdvance({
          level: idx + 1, unit: 'Mission', nextLevel: last ? null : idx + 2, isFinal: last,
          // One star rule: blocks in the movie vs the mission's worked solution.
          blocks: studio.program.length, par: (mission.solution || []).length, app: 'movie2' + tier,
          // The last mission's one button opens Free Studio (the game's own next step).
          finalLabel: 'Free Studio →',
          onWhatsNext: function() { selectMission(list.length, true); },
          cheer: last ? 'You finished every mission! Time for Free Studio.' : 'Awesome! Mission ' + (idx + 1) + ' done!',
          finalNote: 'Every mission done. Make your own movie in Free Studio!',
          onNext: function() { selectMission(idx + 1, false); }
        });
      }
    });
  }

  function mountTutorial() {
    var T = win.ThinkaTutorial;
    if (!T) return;
    var P = function() { return studio.program; };
    function rows() { var el = $('m2Program'); return el ? el.querySelectorAll(':scope > .m2-step') : []; }
    function sel(i, k) { return function() { var r = rows()[i]; return r && r.querySelectorAll('select')[k]; }; }
    function is(i, type) { var s = P()[i]; return !!s && s.type === type; }
    function layerCount() { return P().filter(function(st) { return st.type === 'layer'; }).length; }
    /** Index of the Layer block for this actor (-1 when there is none). */
    function layerOf(actor) {
      for (var i = 0; i < P().length; i++) if (P()[i].type === 'layer' && P()[i].actor === actor) return i;
      return -1;
    }
    /** The Layer block that is not Thinka Bot's (the newest one if both are). */
    function spareLayer() {
      var last = -1;
      for (var i = P().length - 1; i >= 0; i--) {
        if (P()[i].type !== 'layer') continue;
        if (last < 0) last = i;
        if (P()[i].actor !== 'bot') return i;
      }
      return last;
    }
    function removeExtra(types, say) {
      var extra = T.firstExtra(P(), types);
      if (extra < 0) return null;
      return {say: say || 'Oops! That block is not needed for this mission. Tap × to take it away.',
              target: function() { var r = rows()[extra]; return r && r.querySelector('.m2-step-rm'); }};
    }
    function pick(i, k, field, want, label, why) {
      var s = P()[i];
      if (!s || s[field] === want) return null;
      return {say: why + ' Pick ' + label + '.', badge: 'Pick ' + label, action: 'choose', want: want, target: sel(i, k)};
    }
    var plans = {
      A: {
        steps: [
          {say: 'Every movie needs a stage. Tap “🎨 Backdrop”. It starts on Safari.', cue: 'Pick a stage',
           target: '#m2Palette [data-add="backdrop"]',
           done: function() { return is(0, 'backdrop'); }}
        ],
        detour: function() {
          return removeExtra(['backdrop']) || pick(0, 0, 'backdrop', 'safari', 'Safari', 'This mission wants the Safari stage.');
        },
        run: 'Awesome! Now press Play Movie to see your Safari stage!'
      },
      B: {
        // Cycle 10: Mountains can go in either Layer block (or an Add
        // Character block). The old plan said "The first Layer block is for
        // Thinka Bot" the moment a child picked Mountains there, so Mountains
        // looked impossible to pick. The coach now follows the child's order.
        steps: [
          {say: 'Tap “📚 Layer”. It puts Thinka Bot on the front layer.', cue: 'Put Thinka Bot in front',
           target: '#m2Palette [data-add="layer"]',
           done: function() { return layerCount() >= 1; }},
          {say: function() {
              return layerOf('mountains') >= 0 ? 'Now Thinka Bot. Tap “📚 Layer” again.' : 'Now the mountains. Tap “📚 Layer” again.';
            },
           target: '#m2Palette [data-add="layer"]',
           done: function() { return layerCount() >= 2; }},
          {say: 'In the new Layer block, pick Mountains.', cue: 'Pick the mountains', badge: 'Pick Mountains', action: 'choose', want: 'mountains',
           target: function() { return sel(spareLayer(), 0)(); },
           done: function() { return layerOf('mountains') >= 0; }},
          {say: 'Pick “back” so the mountains go behind Thinka Bot.', cue: 'Put them at the back', badge: 'Pick back', action: 'choose', want: 'back',
           target: function() { return sel(layerOf('mountains'), 1)(); },
           done: function() { var i = layerOf('mountains'); return i >= 0 && P()[i].layer === 'back'; }}
        ],
        detour: function() {
          var extra = -1;
          var bots = 0;
          P().forEach(function(st, i) {
            if (extra < 0 && st.type !== 'layer' && st.type !== 'add') extra = i;
            if (st.type === 'layer' && st.actor === 'bot') bots++;
          });
          if (extra >= 0) {
            return {say: 'Oops! That block is not needed for this mission. Tap × to take it away.',
                    target: function() { var r = rows()[extra]; return r && r.querySelector('.m2-step-rm'); }};
          }
          var bot = layerOf('bot');
          if (layerOf('mountains') >= 0 && layerCount() >= 2 && bot < 0) {
            var other = spareLayer();
            return pick(other, 0, 'actor', 'bot', 'Thinka Bot', 'The other Layer block is for Thinka Bot.');
          }
          if (bot >= 0 && bots === 1) {
            return pick(bot, 1, 'layer', 'front', 'front', 'Thinka Bot goes on the front layer.');
          }
          return null;
        },
        run: 'Awesome! Now press Play Movie to see the layers!'
      },
      C: {
        steps: [
          {say: 'Tap “✨ Add character”. It adds the Soccer Ball on the left.', cue: 'Add the Soccer Ball',
           target: '#m2Palette [data-add="add"]',
           done: function() { return is(0, 'add'); }},
          {say: 'Now tap “📈 Smooth move (easing)”. It starts on “slow down at the end”.', cue: 'Make it slow down',
           target: '#m2Palette [data-add="ease_move"]',
           done: function() { return is(1, 'ease_move'); }}
        ],
        detour: function() {
          return removeExtra(['add', 'ease_move']) ||
              pick(0, 0, 'actor', 'ball', 'Soccer Ball', 'This mission is about the Soccer Ball.') ||
              pick(1, 0, 'actor', 'ball', 'Soccer Ball', 'Move the Soccer Ball.') ||
              pick(1, 1, 'ease', 'ease-out', 'slow down at the end', 'The ball must slow down gently.') ||
              pick(1, 2, 'axis', 'x', 'across (x)', 'The ball moves across.');
        },
        run: 'Awesome! Now press Play Movie to watch the ball slow down!'
      }
    };
    var plan = plans[studio.tier] || plans.A;
    T.mount({
      id: 'movie2',
      panel: '#m2Panel',
      panelHide: '.m2-goal',
      panelQuiet: '#m2Feedback',
      title: 'Mission 1 tutorial',
      active: function() { return !studio.freeStudio && studio.missionIdx === 0; },
      signature: function() { return JSON.stringify(studio.program); },
      level: function() { return studio.freeStudio ? null : studio.missionIdx + 1; },
      goalPreview: GOALS[studio.tier] || GOALS.A,
      getMechanic: function(n) { return (MECHANICS[studio.tier] || {})[n] || null; },
      program: '#m2Program',
      stage: '.m2-stage-wrap',
      levelNav: '#m2MissionDots',
      resetButtons: '#m2ClearBtn',
      runButton: '#m2PlayBtn, #m2ReplayBtn',
      steps: plan.steps,
      detour: plan.detour,
      run: {target: '#m2PlayBtn', say: plan.run, cue: 'Play your movie!'},
      next: {target: function() { return win.document.querySelectorAll('#m2MissionDots button')[1]; },
             badge: 'Mission 2', say: '🎉 You did it! Mission 1 done. Tap the next mission when you are ready.'}
    });
  }

  function selectMission(idx, isFree) {
    if (win.ThinkaTutorial && win.ThinkaTutorial.cancelAutoAdvance) {
      win.ThinkaTutorial.cancelAutoAdvance();
      win.ThinkaTutorial.clearRunHighlights();
    }
    studio.freeStudio = !!isFree;
    studio.missionIdx = idx;
    if (win.ThinkaTutorial && win.ThinkaTutorial.levelVisit) win.ThinkaTutorial.levelVisit(isFree ? null : idx + 1);
    studio.playing = false;
    studio.time = 0;
    var kicker = $('m2GoalKicker');
    var goal = $('m2GoalText');
    if (isFree) {
      if (kicker) kicker.textContent = 'Free Studio · ' + tierTitle(studio.tier);
      if (goal) goal.textContent = 'Make your own animation, then save it to My Movies or the Showcase!';
      if (win.ThinkaTutorial && win.ThinkaTutorial.missionLine) win.ThinkaTutorial.missionLine('🎬', 'Make any movie you like', {into: '#m2Panel', desc: '#m2GoalText', id: 'movie2'});
      if (!studio.program.length) {
        studio.program = [
          {type: 'backdrop', backdrop: 'safari'},
          {type: 'add', actor: 'lion', spot: 'bottom-left'},
          {type: 'add', actor: 'bot', spot: 'bottom-right'},
          {type: 'glide', actor: 'lion', dir: 'right', dist: 'medium'},
          {type: 'bounce', actor: 'bot'}
        ];
      }
    } else {
      var m = MISSIONS[studio.tier][idx];
      if (kicker) kicker.textContent = studio.tier === 'A' ? m.title : ('Mission ' + (idx + 1) + ' · ' + m.title);
      if (goal) goal.textContent = m.goal;
      if (win.ThinkaTutorial && win.ThinkaTutorial.missionLine) win.ThinkaTutorial.missionLine(m.mission[0], m.mission[1], {into: '#m2Panel', desc: '#m2GoalText', id: 'movie2'});
      studio.program = [];
    }
    setFeedback('Tap blocks on the left, then press Play Movie!', '');
    renderDots();
    renderPalette();
    renderProgram();
  }

  function setTier(tier) {
    studio.tier = (tier === 'B' || tier === 'C') ? tier : 'A';
    var badge = $('m2TierBadge');
    var sel = $('m2TierSelect');
    if (badge) badge.textContent = tierTitle(studio.tier);
    if (sel) sel.value = studio.tier;
    selectMission(0, false);
    mountTutorial();
  }

  function runAndCheck() {
    studio.playing = true;
    studio.time = 0;
    var playBtn = $('m2PlayBtn');
    if (playBtn) playBtn.textContent = '⏸ Pause';
    if (studio.freeStudio) {
      setFeedback('Playing your Free Studio movie! Save it any time.', 'pass');
      if (win.ThinkaSfx && win.ThinkaSfx.win) win.ThinkaSfx.win();
      return {pass: true, free: true};
    }
    var res = checkMission(studio.tier, studio.missionIdx, studio.program);
    if (win.ThinkaTutorial && win.ThinkaTutorial.noteRun) win.ThinkaTutorial.noteRun(res.pass, studio.missionIdx + 1);
    if (res.pass) {
      markCompleted(res.mission.id, studio.missionIdx);
      renderDots();
      setFeedback('Awesome! Mission "' + res.mission.title + '" complete! Tap the next star or try Free Studio.', 'pass');
      if (win.ThinkaTutorial) win.ThinkaTutorial.win();
      if (win.ThinkaSfx && win.ThinkaSfx.win) win.ThinkaSfx.win();
    } else {
      setFeedback('Almost there! ' + hintSay(res.mission, 1) + ' (Try again — Thinka Bot is cheering for you!)', 'retry');
      if (win.ThinkaSfx && win.ThinkaSfx.oops) win.ThinkaSfx.oops();
    }
    afterRun(res);
    return res;
  }

  function saveMovie(toShowcase) {
    var entry = {
      id: 'm2_' + Date.now(),
      tier: studio.tier,
      savedAt: new Date().toISOString(),
      program: studio.program.slice(0, 24)
    };
    try {
      var list = JSON.parse(win.localStorage.getItem('thinkaMovies_v2') || '[]');
      list.unshift(entry);
      if (list.length > 12) list = list.slice(0, 12);
      win.localStorage.setItem('thinkaMovies_v2', JSON.stringify(list));
      updateSavedCount();
      if (toShowcase) {
        var canvas = win.document.querySelector('#movie2PhaserStage canvas');
        var thumb = '';
        if (canvas && canvas.toDataURL) {
          // Small thumbnail to stay well under 16 KB showcase budget
          var tmp = win.document.createElement('canvas');
          tmp.width = 240; tmp.height = 135;
          var ctx = tmp.getContext('2d');
          if (ctx) {
            ctx.drawImage(canvas, 0, 0, 240, 135);
            thumb = tmp.toDataURL('image/png');
            if (thumb.length > 10000) thumb = tmp.toDataURL('image/jpeg', 0.65);
          }
        }
        var payload = JSON.stringify({
          app: 'movie2',
          tier: studio.tier,
          title: 'My Movie 2.0',
          thumb: thumb,
          program: entry.program
        });
        win.localStorage.setItem('thinkaShowcase_movie2', payload);
        if (payload.length <= 15500) {
          win.localStorage.setItem('thinkaShowcase_t1', payload);
        }
        setFeedback('Saved to Showcase and My Movies!', 'pass');
      } else {
        setFeedback('Saved to My Movies! (' + list.length + ' saved)', 'pass');
      }
      if (win.ThinkaSfx && win.ThinkaSfx.win) win.ThinkaSfx.win();
    } catch (e) {
      setFeedback('Could not save right now — try clearing old movies.', 'retry');
    }
  }

  // -------------------------------------------------------------------------
  // Phaser 3 Canvas 2D Stage Scene
  // -------------------------------------------------------------------------
  function drawBackdrop(g, id, t, parallax) {
    var px = (parallax && parallax.back) ? (t * 25 * parallax.back) % STAGE_W : 0;
    if (id === 'space') {
      g.fillStyle(0x1B1530, 1); g.fillRect(0, 0, STAGE_W, STAGE_H);
      g.fillStyle(0x2A2147, 1); g.fillCircle(280 - px * 0.2, 220, 180);
      g.fillStyle(0xFFE066, 0.9);
      for (var i = 0; i < 36; i++) {
        var sx = ((i * 197 + 40 - px * 0.4) % STAGE_W + STAGE_W) % STAGE_W;
        var sy = (i * 89 + 30) % (STAGE_H - 120);
        g.fillCircle(sx, sy, (i % 3) + 1.5);
      }
    } else if (id === 'underwater') {
      g.fillStyle(0x0E7490, 1); g.fillRect(0, 0, STAGE_W, STAGE_H);
      g.fillStyle(0x14B8A6, 0.45); g.fillRect(0, 0, STAGE_W, 240);
      g.fillStyle(0xF2EADB, 1); g.fillRect(0, STAGE_H - 110, STAGE_W, 110);
      g.lineStyle(3, 0xFFFFFF, 0.45);
      for (var b = 0; b < 12; b++) {
        var bx = (b * 123 + 60) % STAGE_W;
        var by = ((STAGE_H - 120) - ((t * 50 + b * 70) % 560));
        g.strokeCircle(bx, by, 8 + (b % 4) * 3);
      }
    } else if (id === 'skate') {
      g.fillStyle(0xDDF0FE, 1); g.fillRect(0, 0, STAGE_W, STAGE_H);
      g.fillStyle(0xE6DBC6, 1); g.fillRect(0, STAGE_H - 190, STAGE_W, 190);
      g.fillStyle(0xFF5A1F, 1); g.fillTriangle(40, STAGE_H - 190, 290, STAGE_H - 190, 40, STAGE_H - 360);
      g.fillStyle(0x14B8A6, 1); g.fillTriangle(STAGE_W - 40, STAGE_H - 190, STAGE_W - 310, STAGE_H - 190, STAGE_W - 40, STAGE_H - 360);
      g.lineStyle(4, 0x241C35, 1); g.lineBetween(0, STAGE_H - 190, STAGE_W, STAGE_H - 190);
    } else if (id === 'township') {
      g.fillStyle(0xFF5A1F, 1); g.fillRect(0, 0, STAGE_W, 380);
      g.fillStyle(0xFFC233, 1); g.fillRect(0, 260, STAGE_W, 220);
      g.fillStyle(0xFFF3CC, 1); g.fillCircle(STAGE_W * 0.72, 260, 74);
      g.fillStyle(0x241C35, 1); g.fillRect(0, STAGE_H - 170, STAGE_W, 170);
      var cols = [0x14B8A6, 0x8B6CF6, 0xFFC233, 0xFF6FA3, 0x1FA463];
      for (var h = 0; h < 7; h++) {
        var hx = ((h * 210 - px * 0.5) % (STAGE_W + 200) + STAGE_W + 200) % (STAGE_W + 200) - 100;
        g.fillStyle(cols[h % cols.length], 1);
        g.fillRect(hx, STAGE_H - 290, 150, 120);
        g.lineStyle(3, 0x241C35, 1); g.strokeRect(hx, STAGE_H - 290, 150, 120);
        g.fillStyle(0x241C35, 1); g.fillTriangle(hx - 12, STAGE_H - 290, hx + 162, STAGE_H - 290, hx + 75, STAGE_H - 340);
      }
    } else if (id === 'fynbos') {
      g.fillStyle(0xDDF0FE, 1); g.fillRect(0, 0, STAGE_W, STAGE_H);
      g.fillStyle(0x8B6CF6, 0.35); g.fillTriangle(120, 520, 520, 180, 920, 520);
      g.fillStyle(0x1FA463, 1); g.fillRect(0, STAGE_H - 230, STAGE_W, 230);
      for (var f = 0; f < 10; f++) {
        g.fillStyle(f % 2 ? 0xFF6FA3 : 0xFFC233, 1);
        g.fillCircle(90 + f * 130, STAGE_H - 180 + (f % 3) * 35, 14);
      }
    } else if (id === 'soccer') {
      g.fillStyle(0x3FA9F5, 1); g.fillRect(0, 0, STAGE_W, 340);
      g.fillStyle(0x1FA463, 1); g.fillRect(0, 340, STAGE_W, STAGE_H - 340);
      g.lineStyle(5, 0xFFFFFF, 0.9);
      g.strokeRect(60, 380, STAGE_W - 120, STAGE_H - 430);
      g.lineBetween(STAGE_W / 2, 380, STAGE_W / 2, STAGE_H - 50);
      g.strokeCircle(STAGE_W / 2, 565, 86);
    } else {
      // Safari (default)
      g.fillStyle(0xFFF3CC, 1); g.fillRect(0, 0, STAGE_W, 430);
      g.fillStyle(0xFFC233, 0.55); g.fillCircle(1130, 145, 76);
      g.fillStyle(0xE6DBC6, 1); g.fillEllipse(420 - px * 0.25, 450, 740, 180);
      g.fillStyle(0x1FA463, 0.85); g.fillRect(0, 440, STAGE_W, STAGE_H - 440);
      // Acacia silhouette
      g.fillStyle(0x241C35, 1);
      g.fillRect(180, 355, 16, 110);
      g.fillEllipse(188, 345, 160, 42);
    }
  }

  function drawActor(g, a) {
    if (!a.visible) return;
    var cx = (a.x / 100) * STAGE_W;
    var cy = (a.y / 100) * STAGE_H;
    var sc = a.scale || 1;
    var r = 46 * sc;

    // Trail
    if (a.trail && a.trail !== 'none') {
      for (var k = 1; k <= 5; k++) {
        var col = a.trail === 'sparkle' ? 0xFFC233 : a.trail === 'stars' ? 0x8B6CF6 : 0xE6DBC6;
        g.fillStyle(col, 0.7 - k * 0.11);
        g.fillCircle(cx - k * 24, cy + k * 16, (12 - k * 1.5) * sc);
      }
    }

    if (a.id === 'lion') {
      g.fillStyle(0xFF5A1F, 1); g.fillCircle(cx, cy, r * 1.15);
      g.lineStyle(4, 0x241C35, 1); g.strokeCircle(cx, cy, r * 1.15);
      g.fillStyle(0xFFC233, 1); g.fillCircle(cx, cy, r * 0.82);
      g.strokeCircle(cx, cy, r * 0.82);
      g.fillStyle(0x241C35, 1);
      g.fillCircle(cx - r * 0.28, cy - r * 0.12, 6 * sc);
      g.fillCircle(cx + r * 0.28, cy - r * 0.12, 6 * sc);
      g.fillTriangle(cx - 8 * sc, cy + 4 * sc, cx + 8 * sc, cy + 4 * sc, cx, cy + 14 * sc);
    } else if (a.id === 'bot') {
      g.fillStyle(0x14B8A6, 1); g.fillRoundedRect(cx - r, cy - r, r * 2, r * 1.9, 18 * sc);
      g.lineStyle(4, 0x241C35, 1); g.strokeRoundedRect(cx - r, cy - r, r * 2, r * 1.9, 18 * sc);
      g.lineBetween(cx, cy - r, cx, cy - r - 22 * sc);
      g.fillStyle(0xFFC233, 1); g.fillCircle(cx, cy - r - 26 * sc, 10 * sc); g.strokeCircle(cx, cy - r - 26 * sc, 10 * sc);
      g.fillStyle(0xFBF6EC, 1);
      g.fillCircle(cx - r * 0.36, cy - r * 0.18, 12 * sc); g.fillCircle(cx + r * 0.36, cy - r * 0.18, 12 * sc);
      g.fillStyle(0x241C35, 1);
      g.fillCircle(cx - r * 0.36, cy - r * 0.18, 5 * sc); g.fillCircle(cx + r * 0.36, cy - r * 0.18, 5 * sc);
      g.lineStyle(4, 0x241C35, 1);
      g.lineBetween(cx - 18 * sc, cy + 18 * sc, cx + 18 * sc, cy + 18 * sc);
    } else if (a.id === 'rocket') {
      var ang = (a.rot || 0) * Math.PI / 180;
      var cos = Math.cos(ang), sin = Math.sin(ang);
      function pt(dx, dy) { return {x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos}; }
      var tip = pt(0, -r * 1.35), bl = pt(-r * 0.65, r * 0.85), br = pt(r * 0.65, r * 0.85);
      g.fillStyle(0xFFFFFF, 1); g.fillTriangle(tip.x, tip.y, bl.x, bl.y, br.x, br.y);
      g.lineStyle(4, 0x241C35, 1); g.strokeTriangle(tip.x, tip.y, bl.x, bl.y, br.x, br.y);
      var winP = pt(0, -r * 0.15);
      g.fillStyle(0x3FA9F5, 1); g.fillCircle(winP.x, winP.y, r * 0.32); g.strokeCircle(winP.x, winP.y, r * 0.32);
      var fl = pt(0, r * 1.25);
      g.fillStyle(0xFF5A1F, 1); g.fillCircle(fl.x, fl.y, r * 0.3);
    } else if (a.id === 'ball') {
      g.fillStyle(0xFFFFFF, 1); g.fillCircle(cx, cy, r * 0.82);
      g.lineStyle(4, 0x241C35, 1); g.strokeCircle(cx, cy, r * 0.82);
      g.fillStyle(0x241C35, 1); g.fillCircle(cx, cy, r * 0.28);
    } else if (a.id === 'star' || a.id === 'sun') {
      var col2 = a.id === 'sun' ? 0xFFC233 : 0xFFE066;
      g.fillStyle(col2, 1); g.fillCircle(cx, cy, r * 0.85);
      g.lineStyle(4, 0x241C35, 1); g.strokeCircle(cx, cy, r * 0.85);
      var baseA = (a.rot || 0) * Math.PI / 180;
      for (var p = 0; p < 8; p++) {
        var pa = baseA + p * Math.PI / 4;
        g.lineBetween(cx + Math.cos(pa) * r * 0.95, cy + Math.sin(pa) * r * 0.95,
          cx + Math.cos(pa) * r * 1.35, cy + Math.sin(pa) * r * 1.35);
      }
    } else if (a.id === 'mountains') {
      g.fillStyle(0x5B5170, 1);
      g.fillTriangle(cx - 240, cy + 160, cx - 50, cy - 150, cx + 140, cy + 160);
      g.fillStyle(0x8B6CF6, 0.7);
      g.fillTriangle(cx - 80, cy + 160, cx + 110, cy - 120, cx + 280, cy + 160);
    } else if (a.id === 'clouds') {
      g.fillStyle(0xFFFFFF, 0.92);
      g.fillCircle(cx - 40, cy, 34); g.fillCircle(cx, cy - 14, 42); g.fillCircle(cx + 44, cy, 32);
    } else if (a.id === 'planet') {
      g.fillStyle(0x8B6CF6, 1); g.fillCircle(cx, cy, r * 1.25);
      g.lineStyle(6, 0xFFC233, 1); g.strokeEllipse(cx, cy, r * 3.4, r * 0.9);
    } else if (a.id === 'moon') {
      g.fillStyle(0xFBF6EC, 1); g.fillCircle(cx, cy, r * 0.55);
      g.lineStyle(3, 0x241C35, 1); g.strokeCircle(cx, cy, r * 0.55);
    } else if (a.id === 'goal') {
      g.lineStyle(6, 0xFFFFFF, 1);
      g.strokeRect(cx - 56, cy - 68, 112, 136);
      g.lineStyle(2, 0xFFFFFF, 0.5);
      for (var gx = -40; gx <= 40; gx += 20) g.lineBetween(cx + gx, cy - 68, cx + gx, cy + 68);
    } else if (a.id === 'tree') {
      // Cycle 10: Tree had no picture of its own and drew a soccer player.
      g.fillStyle(0x8B5A2B, 1); g.fillRect(cx - 12 * sc, cy - 6 * sc, 24 * sc, 70 * sc);
      g.lineStyle(4, 0x241C35, 1); g.strokeRect(cx - 12 * sc, cy - 6 * sc, 24 * sc, 70 * sc);
      g.fillStyle(0x1FA463, 1);
      g.fillCircle(cx, cy - 40 * sc, 46 * sc); g.fillCircle(cx - 38 * sc, cy - 14 * sc, 32 * sc); g.fillCircle(cx + 38 * sc, cy - 14 * sc, 32 * sc);
      g.strokeCircle(cx, cy - 40 * sc, 46 * sc);
      g.fillStyle(0xFF5A1F, 1);
      g.fillCircle(cx - 16 * sc, cy - 48 * sc, 6 * sc); g.fillCircle(cx + 20 * sc, cy - 30 * sc, 6 * sc); g.fillCircle(cx - 30 * sc, cy - 12 * sc, 6 * sc);
    } else {
      // Soccer player / generic
      g.fillStyle(0xFF5A1F, 1); g.fillRoundedRect(cx - 26 * sc, cy - 14 * sc, 52 * sc, 54 * sc, 12 * sc);
      g.lineStyle(4, 0x241C35, 1); g.strokeRoundedRect(cx - 26 * sc, cy - 14 * sc, 52 * sc, 54 * sc, 12 * sc);
      g.fillStyle(0xFFC233, 1); g.fillCircle(cx, cy - 36 * sc, 24 * sc); g.strokeCircle(cx, cy - 36 * sc, 24 * sc);
    }
  }

  function mountPhaser() {
    var parent = $('movie2PhaserStage');
    if (!parent || !win.ThinkaPhaser) return;
    win.ThinkaPhaser.load(function() {
      var scene = {
        key: 'Movie2Scene',
        create: function() {
          this.g = this.add.graphics();
          this.speechText = this.add.text(0, 0, '', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '26px', fontStyle: 'bold', color: '#241C35',
            backgroundColor: '#FFFFFF', padding: {x: 12, y: 6}
          }).setVisible(false);
          this.hudText = this.add.text(20, 16, '', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '22px', fontStyle: 'bold', color: '#241C35',
            backgroundColor: '#FBF6EC', padding: {x: 10, y: 4}
          });
          studio.ready = true;
        },
        update: function(_, delta) {
          if (studio.playing) {
            studio.time += (delta / 1000);
            if (studio.time > DURATION) studio.time = 0;
            var sc = $('m2Scrubber');
            if (sc) sc.value = String(Math.round((studio.time / DURATION) * 100));
          }
          var st = evaluateAt(studio.program, studio.time, {keyPressed: studio.keyPressed});
          var g = this.g;
          g.clear();
          drawBackdrop(g, st.backdrop, studio.time, st.parallax);

          // Optional grid guide + Tier B mission marker
          if (st.showGrid) {
            g.lineStyle(1, 0x241C35, 0.28);
            for (var x = 10; x < 100; x += 10) g.lineBetween(x / 100 * STAGE_W, 0, x / 100 * STAGE_W, STAGE_H);
            for (var y = 10; y < 100; y += 10) g.lineBetween(0, y / 100 * STAGE_H, STAGE_W, y / 100 * STAGE_H);
          }
          var curM = !studio.freeStudio && MISSIONS[studio.tier][studio.missionIdx];
          if (curM && curM.marker) {
            var mx = curM.marker.x / 100 * STAGE_W, my = curM.marker.y / 100 * STAGE_H;
            g.fillStyle(0xFFC233, 0.45); g.fillCircle(mx, my, 36);
            g.lineStyle(4, 0x241C35, 1); g.strokeCircle(mx, my, 36);
          }

          // Layer order: back -> middle -> front
          var layers = ['back', 'middle', 'front'];
          var speechShown = false;
          layers.forEach(function(lay) {
            st.order.forEach(function(id) {
              var a = st.actors[id];
              if (a && (a.layer || 'middle') === lay) {
                drawActor(g, a);
                if (a.say && !speechShown) {
                  speechShown = true;
                  this.speechText.setText(a.say)
                    .setPosition((a.x / 100) * STAGE_W - 40, (a.y / 100) * STAGE_H - 110)
                    .setVisible(true);
                }
              }
            }, this);
          }, this);
          if (!speechShown) this.speechText.setVisible(false);

          // Stars from drawStar(size) or touch trigger
          st.stars.forEach(function(star) {
            g.fillStyle(0xFFC233, 1);
            g.fillCircle(star.x / 100 * STAGE_W, star.y / 100 * STAGE_H, star.size);
            g.lineStyle(3, 0x241C35, 1);
            g.strokeCircle(star.x / 100 * STAGE_W, star.y / 100 * STAGE_H, star.size);
          });

          // Weather overlay
          if (st.weather === 'rain') {
            g.lineStyle(3, 0x3FA9F5, 0.85);
            for (var r = 0; r < 40; r++) {
              var rx = (r * 73 + studio.time * 90) % STAGE_W;
              var ry = (r * 57 + studio.time * 420) % STAGE_H;
              g.lineBetween(rx, ry, rx - 8, ry + 24);
            }
          } else if (st.weather === 'snow') {
            g.fillStyle(0xFFFFFF, 0.9);
            for (var sn = 0; sn < 34; sn++) {
              var snx = (sn * 83 + Math.sin(studio.time + sn) * 30) % STAGE_W;
              var sny = (sn * 61 + studio.time * 130) % STAGE_H;
              g.fillCircle(snx, sny, 6);
            }
          } else if (st.weather === 'wind') {
            // Wind: swooshing white streaks blow across (Cycle 10: wind drew nothing).
            g.lineStyle(4, 0xFFFFFF, 0.8);
            for (var wl = 0; wl < 14; wl++) {
              var wx = ((wl * 157 + studio.time * 520) % (STAGE_W + 260)) - 130;
              var wy = 70 + (wl * 47) % (STAGE_H - 160);
              g.lineBetween(wx, wy, wx + 110, wy);
              g.lineBetween(wx + 40, wy + 14, wx + 120, wy + 14);
            }
          } else if (st.weather === 'stars') {
            g.fillStyle(0xFFE066, 0.9);
            for (var ss = 0; ss < 22; ss++) {
              g.fillCircle((ss * 111 + 40) % STAGE_W, (ss * 71 + 40) % 340, 5 + (ss % 3) * 2);
            }
          }

          this.hudText.setText(studio.tier === 'A'
            ? (studio.playing ? '▶ Playing' : '● Ready')
            : ('Time: ' + studio.time.toFixed(1) + ' seconds'));
        }
      };
      studio.handle = win.ThinkaPhaser.mount(parent, {
        width: STAGE_W, height: STAGE_H, scene: scene
      });
    }, function() {
      parent.innerHTML = '<div style="padding:32px;color:#FBF6EC;font-weight:800;text-align:center;">This game needs a newer browser to show animations.</div>';
    });
  }

  function boot() {
    loadCompleted();
    updateSavedCount();
    var tierSel = $('m2TierSelect');
    if (tierSel) {
      tierSel.value = studio.tier;
      tierSel.onchange = function() { setTier(tierSel.value); };
    }
    var badge = $('m2TierBadge');
    if (badge) badge.textContent = tierTitle(studio.tier);

    $('m2PlayBtn').onclick = function() {
      if (studio.playing) {
        studio.playing = false;
        $('m2PlayBtn').textContent = '▶ Play Movie';
      } else {
        runAndCheck();
      }
    };
    $('m2ReplayBtn').onclick = function() {
      studio.time = 0;
      runAndCheck();
    };
    $('m2Scrubber').oninput = function() {
      studio.playing = false;
      $('m2PlayBtn').textContent = '▶ Play Movie';
      studio.time = (Number($('m2Scrubber').value) / 100) * DURATION;
    };
    $('m2ClearBtn').onclick = function() {
      studio.program = [];
      renderProgram();
      setFeedback('Cleared! Tap new blocks to build your movie.', '');
    };
    $('m2SaveMovieBtn').onclick = function() { saveMovie(false); };
    $('m2ShowcaseBtn').onclick = function() { saveMovie(true); };
    // Three-step hints (Cycle 5): question, idea, small nudge. The old
    // "Starter" button that filled in the whole answer is gone.
    if (win.ThinkaTutorial && win.ThinkaTutorial.hintButton) {
      win.ThinkaTutorial.hintButton({button: '#m2HelpBtn', glowFor: chip,
        level: function() { return studio.freeStudio ? 'free' : studio.tier + (studio.missionIdx + 1); },
        hints: function() { return studio.freeStudio ? [] : MISSIONS[studio.tier][studio.missionIdx].hints; },
        fallback: 'Tap blocks on the left, press Play Movie, then Save Movie or Showcase!'});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (win.ThinkaTutorial && win.ThinkaTutorial.helpButton) {
      win.ThinkaTutorial.helpButton({near: '#m2HelpBtn',
        level: function() { return studio.freeStudio ? 'free' : studio.tier + (studio.missionIdx + 1); },
        hidden: function() { return studio.freeStudio; },
        howTo: {title: 'How to play Movie 2.0', steps: [
          {icon: '👆', text: 'Tap a block to add a movie step.'},
          {icon: '🔢', text: 'The steps play in order, top to bottom.'},
          {icon: '▶️', text: 'Press Play Movie and watch your scene!'}
        ]}});
    }
    $('m2SoundBtn').onclick = function() {
      if (win.ThinkaSfx && win.ThinkaSfx.toggleMute) {
        var muted = win.ThinkaSfx.toggleMute();
        $('m2SoundBtn').textContent = muted ? 'Sound: Off' : 'Sound: On';
      }
    };

    win.addEventListener('keydown', function(ev) {
      if (ev.code === 'Space') studio.keyPressed = true;
    });
    win.addEventListener('keyup', function(ev) {
      if (ev.code === 'Space') studio.keyPressed = false;
    });

    selectMission(0, false);
    mountTutorial();
    mountPhaser();
  }

  if (win.document.readyState === 'loading') {
    win.document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  return {
    MISSIONS: MISSIONS,
    evaluateAt: evaluateAt,
    sampleProgram: sampleProgram,
    checkMission: checkMission,
    verifyAllMissions: verifyAllMissions,
    setTier: setTier,
    selectMission: selectMission,
    loadSolution: function() {
      var m = MISSIONS[studio.tier][studio.missionIdx];
      if (!m) return;
      studio.program = JSON.parse(JSON.stringify(m.solution));
      renderProgram();
    },
    playAndCheck: runAndCheck,
    saveMovie: saveMovie,
    /** A copy of the movie steps (tests). */
    getProgram: function() { return JSON.parse(JSON.stringify(studio.program)); },
    /** Show this moment of the movie, paused (tests and screenshots). */
    showTime: function(t) {
      studio.playing = false;
      studio.time = Math.max(0, Math.min(DURATION, Number(t) || 0));
      var pb = $('m2PlayBtn');
      if (pb) pb.textContent = '▶ Play Movie';
    },
    getState: function() {
      return {
        ready: studio.ready,
        tier: studio.tier,
        missionIdx: studio.missionIdx,
        freeStudio: studio.freeStudio,
        stepCount: studio.program.length,
        playing: studio.playing,
        completedCount: Object.keys(studio.completed).length
      };
    }
  };
}));
