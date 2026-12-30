/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Rhythm Runner — 3D beat platformer (Grades 1–9).
 * The child's program is the beat chart: each block is one beat of the song.
 * Loops repeat a pattern. When-blocks look ahead. Offline three.js, with a
 * canvas fallback when WebGL is missing. Music from ThinkaSynth.
 */
(function(root) {
  'use strict';

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  var HAZARDS = [
    { v: '', l: 'pick one' },
    { v: 'hurdle', l: 'hurdle' },
    { v: 'drone', l: 'low drone' },
    { v: 'gap', l: 'gap' },
    { v: 'coin', l: 'gold coin' },
    { v: 'turbo', l: 'turbo pad' }
  ];

  var ACTIONS = [
    { v: '', l: 'pick a move' },
    { v: 'jump', l: 'Jump' },
    { v: 'duck', l: 'Duck' },
    { v: 'run', l: 'Run' },
    { v: 'super_hop', l: 'Super hop' },
    { v: 'dash', l: 'Dash' },
    { v: 'sparkle', l: 'Sparkle' }
  ];

  var MOVE_ONLY = ACTIONS.filter(function(a) { return a.v; });

  var SPEEDS = [
    { v: '', l: 'pick a speed' },
    { v: 'chill', l: 'slow' },
    { v: 'groove', l: 'medium' },
    { v: 'turbo', l: 'quick' }
  ];

  var ACTION_LABEL = {
    jump: 'Jump', duck: 'Duck', run: 'Run', super_hop: 'Super hop',
    dash: 'Dash', sparkle: 'Sparkle', double_jump: 'Double jump'
  };

  function optLabel(list, v) {
    for (var i = 0; i < list.length; i++) if (list[i].v === v) return list[i].l;
    return ACTION_LABEL[v] || String(v || '').replace('_', ' ');
  }

  var LEVELS = [
    {
      id: 1, title: 'Jump Hop', grades: '1-3',
      mission: ['🏃', 'Jump over all 3 hurdles'],
      desc: 'Jump over all 3 hurdles',
      hints: [
        'What is sitting on the first beats?',
        'Each Jump block is one beat.',
        {say: 'Tap Jump once for each hurdle.', glow: 'jump'}
      ],
      par: 3, beats: 8, bpm: 96, reqSpeed: null, reqSparkles: 0,
      track: [{ beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'hurdle' }, { beat: 3, kind: 'hurdle' }],
      solution: [{ type: 'jump' }, { type: 'jump' }, { type: 'jump' }]
    },
    {
      id: 2, title: 'Repeat the Jump', grades: '1-3',
      mission: ['🔁', 'Repeat the jump 4 times'],
      desc: 'Repeat the jump 4 times',
      hints: [
        'How many hurdles sit in a row?',
        'A Repeat block can do the same jump again.',
        {say: 'Add Repeat, then pick Jump.', glow: 'repeat'}
      ],
      par: 1, beats: 8, bpm: 96, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'hurdle' },
        { beat: 3, kind: 'hurdle' }, { beat: 4, kind: 'hurdle' }
      ],
      solution: [{ type: 'repeat', count: 4, action: 'jump' }]
    },
    {
      id: 3, title: 'Duck Slide', grades: '1-3',
      mission: ['🦆', 'Duck under all 3 drones'],
      desc: 'Duck under all 3 drones',
      hints: [
        'Do the drones fly high or low?',
        'Duck is the low move.',
        {say: 'Tap Duck once for each drone.', glow: 'duck'}
      ],
      par: 3, beats: 8, bpm: 96, reqSpeed: null, reqSparkles: 0,
      track: [{ beat: 1, kind: 'drone' }, { beat: 2, kind: 'drone' }, { beat: 3, kind: 'drone' }],
      solution: [{ type: 'duck' }, { type: 'duck' }, { type: 'duck' }]
    },
    {
      id: 4, title: 'Jump and Duck', grades: '1-3',
      mission: ['🎵', 'Jump hurdles and duck drones'],
      desc: 'Jump hurdles and duck drones',
      hints: [
        'Which beats have a hurdle, and which have a drone?',
        'The order of your blocks is the order of the beats.',
        {say: 'Start with Jump, then Duck.', glow: 'jump'}
      ],
      par: 4, beats: 8, bpm: 100, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'drone' },
        { beat: 3, kind: 'hurdle' }, { beat: 4, kind: 'drone' }
      ],
      solution: [{ type: 'jump' }, { type: 'duck' }, { type: 'jump' }, { type: 'duck' }]
    },
    {
      id: 5, title: 'Gold Coin Hop', grades: '4-9',
      mission: ['⭐', 'Super hop to grab gold coins'],
      desc: 'Super hop to grab gold coins',
      hints: [
        'Where do the gold coins float?',
        'A Super hop goes higher than a Jump.',
        {say: 'Use Super hop on the coin beats.', glow: 'super_hop'}
      ],
      par: 4, beats: 8, bpm: 100, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 1, kind: 'coin' }, { beat: 2, kind: 'hurdle' },
        { beat: 3, kind: 'coin' }, { beat: 4, kind: 'hurdle' }
      ],
      solution: [{ type: 'super_hop' }, { type: 'jump' }, { type: 'super_hop' }, { type: 'jump' }]
    },
    {
      id: 6, title: 'Gap Leap', grades: '4-9',
      mission: ['🌉', 'Super hop over the gaps'],
      desc: 'Super hop over the gaps',
      hints: [
        'Can a small Jump cross a wide gap?',
        'The furthest hop is the one you need.',
        {say: 'Put Super hop on each gap beat.', glow: 'super_hop'}
      ],
      par: 7, beats: 8, bpm: 100, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 1, kind: 'gap' }, { beat: 3, kind: 'hurdle' },
        { beat: 5, kind: 'gap' }, { beat: 7, kind: 'hurdle' }
      ],
      solution: [
        { type: 'super_hop' }, { type: 'run' }, { type: 'jump' }, { type: 'run' },
        { type: 'super_hop' }, { type: 'run' }, { type: 'jump' }
      ]
    },
    {
      id: 7, title: 'Fix the Pattern', grades: '4-9',
      mission: ['🔧', 'Swap the mixed-up moves'],
      desc: 'Swap the mixed-up moves',
      hints: [
        'Which beat has a hurdle first?',
        'The first two moves are swapped.',
        'Change the first block so the hurdle gets a Jump.'
      ],
      par: 4, beats: 8, bpm: 100, reqSpeed: null, reqSparkles: 0,
      starter: [{ type: 'duck' }, { type: 'jump' }, { type: 'duck' }, { type: 'jump' }],
      track: [
        { beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'drone' },
        { beat: 3, kind: 'hurdle' }, { beat: 4, kind: 'drone' }
      ],
      solution: [{ type: 'jump' }, { type: 'duck' }, { type: 'jump' }, { type: 'duck' }]
    },
    {
      id: 8, title: 'Double Hurdle', grades: '4-9',
      mission: ['🏃', 'Double jump 2 hurdles in a row'],
      desc: 'Double jump 2 hurdles in a row',
      hints: [
        'Are the two close hurdles one beat or two?',
        'A Double jump covers both on one beat.',
        {say: 'Add the Double jump block on that beat.', glow: 'double_hurdle'}
      ],
      par: 5, beats: 8, bpm: 100, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 1, kind: 'hurdle' }, { beat: 3, kind: 'double_hurdle' }, { beat: 5, kind: 'hurdle' }
      ],
      solution: [{ type: 'jump' }, { type: 'run' }, { type: 'double_hurdle' }, { type: 'run' }, { type: 'jump' }]
    },
    {
      id: 9, title: 'Sparkle Beat', grades: '4-9',
      mission: ['✨', 'Sparkle on every 4th beat'],
      desc: 'Sparkle on every 4th beat',
      hints: [
        'Can you count with the song?',
        'A sparkle rule lights every 4th beat.',
        {say: 'Add the sparkle rule, then the jumps.', glow: 'on_beat4'}
      ],
      par: 4, beats: 8, bpm: 104, reqSpeed: null, reqSparkles: 2,
      track: [{ beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'hurdle' }, { beat: 3, kind: 'hurdle' }],
      solution: [
        { type: 'on_beat4' }, { type: 'jump' }, { type: 'jump' }, { type: 'jump' }
      ]
    },
    {
      id: 10, title: 'Look Ahead', grades: '4-9',
      mission: ['👀', 'Check each beat and pick the move'],
      desc: 'Check each beat and pick the move',
      hints: [
        'Do the hurdles and drones stay in one fixed order?',
        'A When block looks at this beat.',
        {say: 'Add a When block for hurdles, then one for drones.', glow: 'when'}
      ],
      par: 2, beats: 8, bpm: 104, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'drone' },
        { beat: 3, kind: 'drone' }, { beat: 4, kind: 'hurdle' },
        { beat: 5, kind: 'hurdle' }, { beat: 6, kind: 'drone' }
      ],
      solution: [
        { type: 'when', hazard: 'hurdle', action: 'jump' },
        { type: 'when', hazard: 'drone', action: 'duck' }
      ]
    },
    {
      id: 11, title: 'Chorus Pattern', grades: '4-9',
      mission: ['🎶', 'Repeat the jump and duck'],
      desc: 'Repeat the jump and duck',
      hints: [
        'Does the same pair of moves come back?',
        'Repeat can play two moves as a chorus.',
        {say: 'Make a Repeat of Jump then Duck.', glow: 'repeat'}
      ],
      par: 2, beats: 8, bpm: 104, reqSpeed: 'groove', reqSparkles: 0,
      track: [
        { beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'drone' },
        { beat: 3, kind: 'hurdle' }, { beat: 4, kind: 'drone' },
        { beat: 5, kind: 'hurdle' }, { beat: 6, kind: 'drone' }
      ],
      solution: [{ type: 'repeat', count: 3, action: 'jump', action2: 'duck' }, { type: 'speed', speed: 'groove' }]
    },
    {
      id: 12, title: 'Sunset Song', grades: '4-9',
      mission: ['🏆', 'Win the sunset song run'],
      desc: 'Win the sunset song run. Try to use 6 blocks or fewer for 3 stars!',
      hints: [
        'Which speed does this song use?',
        'You already know Jump, Duck, Super hop and Sparkle.',
        {say: 'Set the speed, then write the beat moves.', glow: 'speed'}
      ],
      par: 6, beats: 8, bpm: 108, reqSpeed: 'groove', reqSparkles: 2,
      track: [
        { beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'drone' },
        { beat: 3, kind: 'coin' }, { beat: 5, kind: 'gap' },
        { beat: 7, kind: 'double_hurdle' }
      ],
      solution: [
        { type: 'speed', speed: 'groove' },
        { type: 'on_beat4' },
        { type: 'jump' }, { type: 'duck' }, { type: 'super_hop' },
        { type: 'run' }, { type: 'super_hop' }, { type: 'run' },
        { type: 'double_hurdle' }
      ]
    }
  ];

  // Level 12 solution is 9 blocks and par is 6, so 3 stars would fail cycle4.
  // Tighten L12 solution to 6 blocks using Repeat + When.
  LEVELS[11].solution = [
    { type: 'speed', speed: 'groove' },
    { type: 'on_beat4' },
    { type: 'jump' },
    { type: 'duck' },
    { type: 'when', hazard: 'coin', action: 'super_hop' },
    { type: 'when', hazard: 'gap', action: 'super_hop' }
  ];
  LEVELS[11].par = 6;
  LEVELS[11].track = [
    { beat: 1, kind: 'hurdle' }, { beat: 2, kind: 'drone' },
    { beat: 3, kind: 'coin' }, { beat: 5, kind: 'gap' }
  ];

  var NEED = {
    hurdle: ['jump', 'double_jump', 'super_hop'],
    drone: ['duck'],
    gap: ['super_hop'],
    coin: ['super_hop'],
    turbo: ['dash'],
    double_hurdle: ['double_jump']
  };

  function isAction(t) {
    return t === 'jump' || t === 'duck' || t === 'run' || t === 'super_hop' ||
      t === 'dash' || t === 'sparkle' || t === 'double_hurdle' || t === 'double_jump';
  }

  function actionOf(block) {
    if (!block) return 'run';
    if (block.type === 'double_hurdle' || block.type === 'double_jump') return 'double_jump';
    if (isAction(block.type)) return block.type;
    return 'run';
  }

  function expandProgram(blocks) {
    var steps = [];
    var speed = 'chill';
    var beat4 = false;
    var whenRules = [];
    var speedBlock = null, beatBlock = null;
    (blocks || []).forEach(function(b) {
      if (!b) return;
      if (b.type === 'speed') { speed = b.speed || speed; speedBlock = b; return; }
      if (b.type === 'on_beat4') { beat4 = true; beatBlock = b; return; }
      if (b.type === 'when' && b.hazard && b.action) { whenRules.push(b); return; }
      if (b.type === 'repeat') {
        var n = clamp(Number(b.count) || 1, 1, 8);
        var a1 = b.action || '';
        var a2 = b.action2 || '';
        for (var i = 0; i < n; i++) {
          if (a1) steps.push({ type: a1, block: b });
          if (a2) steps.push({ type: a2, block: b });
        }
        return;
      }
      if (isAction(b.type)) steps.push({ type: b.type, block: b });
    });
    return { steps: steps, speed: speed, beat4: beat4, whenRules: whenRules, speedBlock: speedBlock, beatBlock: beatBlock };
  }

  function resolveWhen(rules, item) {
    if (!item) return { action: 'run', block: null };
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].hazard === item.kind) return { action: rules[i].action, block: rules[i] };
    }
    return { action: 'run', block: null };
  }

  function simulateCourse(level, blocks) {
    var exp = expandProgram(blocks);
    var events = [];
    var bumps = 0, cleared = 0, sparkles = 0;
    var firstBumpReason = '';
    var firstBump = null;
    var failAt;
    var usedChart = exp.steps.length > 0;
    var usedWhen = exp.whenRules.length > 0;

    for (var beat = 1; beat <= level.beats; beat++) {
      var item = null;
      for (var t = 0; t < level.track.length; t++) {
        if (level.track[t].beat === beat) { item = level.track[t]; break; }
      }
      var step = usedChart ? exp.steps[beat - 1] : null;
      var act = 'run';
      var blk = null;
      if (step) {
        act = actionOf(step);
        blk = step.block;
      } else if (usedWhen) {
        var wr = resolveWhen(exp.whenRules, item);
        act = wr.action;
        blk = wr.block;
      }
      var spark = (act === 'sparkle') || (exp.beat4 && beat % 4 === 0);
      if (spark) sparkles++;
      var ok = true;
      if (item) {
        var need = NEED[item.kind] || [];
        ok = need.indexOf(act) >= 0;
        if (!ok && !firstBumpReason) {
          firstBumpReason = 'The runner bumped a ' + (item.kind === 'double_hurdle' ? 'double hurdle' : optLabel(HAZARDS, item.kind)) +
            ' on beat ' + beat + '. Try the move that fits.';
        }
        if (ok) cleared++;
        else bumps++;
      }
      if (item && !ok && !firstBump) {
        firstBump = { beat: beat, kind: item.kind, had: !!blk };
        failAt = blk || false;
      }
      events.push({ beat: beat, item: item ? item.kind : null, action: act, ok: ok, sparkle: spark, block: blk });
    }

    var speedOk = !level.reqSpeed || exp.speed === level.reqSpeed;
    var sparkOk = sparkles >= (level.reqSparkles || 0);
    if (failAt === undefined && !speedOk) failAt = exp.speedBlock || false;
    if (failAt === undefined && !sparkOk) failAt = exp.beatBlock || false;
    var pass = !!(blocks && blocks.length && bumps === 0 && speedOk && sparkOk);
    var bonusStar = pass && blocks.length <= level.par;
    var reason = '';
    if (!pass) {
      if (!blocks || !blocks.length) reason = 'Add a beat move, then press Run Track.';
      else if (bumps > 0) reason = firstBumpReason;
      else if (!speedOk) reason = 'Set the running speed to ' + optLabel(SPEEDS, level.reqSpeed) + '.';
      else if (!sparkOk) reason = 'Sparkle on every 4th beat with the song.';
    }
    return {
      pass: pass, bonusStar: bonusStar, blocks: blocks ? blocks.length : 0, speed: exp.speed,
      cleared: cleared, bumps: bumps, sparkles: sparkles, reason: reason, events: events,
      firstBump: firstBump, speedOk: speedOk, sparkOk: sparkOk,
      failAt: failAt === undefined ? null : failAt,
      ran: events.filter(function(e) { return !!e.block; }).map(function(e) { return e.block; })
    };
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lv) {
      var res = simulateCourse(lv, lv.solution);
      return { id: lv.id, title: lv.title, pass: res.pass, bonusStar: res.bonusStar, reason: res.reason };
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      LEVELS: LEVELS,
      simulateCourse: simulateCourse,
      verifyAllLevels: verifyAllLevels,
      expandProgram: expandProgram
    };
    if (typeof window === 'undefined') return;
  }

  var LB_KEY = 'thinkaLeaderboard_rhythmrunner';
  var REPORT_KEY = 'thinkaReport_rhythmrunner';
  var MUTE_KEY = 'thinkaSfxMuted';

  var state = {
    levelIdx: 0,
    blocks: [],
    beatPos: 0,
    running: false,
    runnerPose: 'run',
    wobble: 0,
    speed: 'chill',
    sparkles: [],
    lastResult: null,
    playTimer: null,
    phase: 'build-out',
    view: 'flat',
    muted: false
  };

  function $(id) { return document.getElementById(id); }
  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

  function setFeedback(msg, cls) {
    var el = $('rrFeedback');
    if (!el) return;
    el.textContent = msg;
    el.className = 'rr-feedback' + (cls ? ' ' + cls : '');
  }

  function countDone() {
    var n = 0;
    try {
      for (var i = 1; i <= LEVELS.length; i++) {
        if (localStorage.getItem('rhythmrunner' + i)) n++;
      }
    } catch (e) {}
    return n;
  }

  function saveProgress(id, bonus) {
    try {
      if (bonus || localStorage.getItem('rhythmrunner' + id) !== '2') localStorage.setItem('rhythmrunner' + id, bonus ? '2' : '1');
      var done = countDone();
      var grade = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) ? ('Grade ' + ThinkaClass.session.grade) : 'Grade 3';
      var name = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.name) ? ThinkaClass.session.name : 'Beat Runner';
      var lb = JSON.parse(localStorage.getItem(LB_KEY) || '[]');
      if (!Array.isArray(lb)) lb = [];
      var existing = lb.find(function(e) { return e.name === name && e.grade === grade; });
      if (existing) {
        existing.stars = Math.max(existing.stars || 0, done);
        existing.updatedAt = new Date().toISOString();
      } else {
        lb.push({ name: name, grade: grade, stars: done, updatedAt: new Date().toISOString() });
      }
      lb.sort(function(a, b) { return (b.stars || 0) - (a.stars || 0); });
      localStorage.setItem(LB_KEY, JSON.stringify(lb.slice(0, 20)));
      localStorage.setItem(REPORT_KEY, JSON.stringify({
        app: 'Rhythm Runner',
        levelsDone: done,
        totalLevels: LEVELS.length,
        updatedAt: new Date().toISOString(),
        summary: 'Rhythm Runner: ' + done + '/' + LEVELS.length + ' beat platformer courses completed.'
      }));
    } catch (e) {}
  }

  function renderLevels() {
    var box = $('rrLevels');
    if (!box) return;
    box.innerHTML = '';
    for (var i = 0; i < LEVELS.length; i++) {
      (function(idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var done = false;
        try { done = !!localStorage.getItem('rhythmrunner' + LEVELS[idx].id); } catch (e) {}
        btn.className = 'rr-dot' + (state.levelIdx === idx ? ' active' : '') + (done ? ' done' : '');
        btn.textContent = String(LEVELS[idx].id);
        btn.title = 'Course ' + LEVELS[idx].id + ': ' + LEVELS[idx].title;
        btn.addEventListener('click', function() { selectLevel(idx); });
        box.appendChild(btn);
      })(i);
    }
  }

  function makeSelect(opts, val, onChange) {
    var sel = document.createElement('select');
    opts.forEach(function(o) {
      var opt = document.createElement('option');
      opt.value = o.v; opt.textContent = o.l;
      if (o.v === val) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', function() { onChange(sel.value); });
    return sel;
  }

  function renderWorkspace() {
    if (window.ThinkaBlocks && !renderWorkspace._tbWired) {
      renderWorkspace._tbWired = true;
      window.ThinkaBlocks.register({ palette: '#rrPalette', program: '#rrWorkspace', getList: function() { return state.blocks; }, render: renderWorkspace });
    }
    var ws = $('rrWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (!state.blocks.length) {
      var emp = document.createElement('div');
      emp.className = 'rr-empty tt-empty';
      emp.textContent = '';
      ws.appendChild(emp);
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      return;
    }
    state.blocks.forEach(function(b, idx) {
      var row = document.createElement('div');
      var cls = b.type === 'when' ? 'when' : (b.type === 'repeat' ? 'repeat' :
        (b.type === 'double_hurdle' ? 'combo' : (b.type === 'speed' ? 'speed' :
        (b.type === 'on_beat4' ? 'beat' : (b.type === 'super_hop' ? 'hop' :
        (b.type === 'sparkle' ? 'spark' : b.type))))));
      row.className = 'rr-block rr-block--' + cls;
      if (root.ThinkaTutorial && root.ThinkaTutorial.tagRow) root.ThinkaTutorial.tagRow(row, b);

      if (b.type === 'when') {
        row.appendChild(document.createTextNode('When'));
        row.appendChild(makeSelect(HAZARDS, b.hazard || '', function(v) { b.hazard = v; renderWorkspace(); }));
        row.appendChild(document.createTextNode('ahead →'));
        row.appendChild(makeSelect(ACTIONS, b.action || '', function(v) { b.action = v; renderWorkspace(); }));
      } else if (b.type === 'repeat') {
        row.appendChild(document.createTextNode('Repeat'));
        var inp = document.createElement('input');
        inp.type = 'number'; inp.min = '1'; inp.max = '8'; inp.value = String(b.count || 2);
        inp.addEventListener('change', function() { b.count = clamp(Number(inp.value) || 1, 1, 8); });
        row.appendChild(inp);
        row.appendChild(document.createTextNode('times'));
        row.appendChild(makeSelect(ACTIONS, b.action || '', function(v) { b.action = v; }));
        if (LEVELS[state.levelIdx].id >= 11) {
          row.appendChild(document.createTextNode('then'));
          row.appendChild(makeSelect(ACTIONS, b.action2 || '', function(v) { b.action2 = v; }));
        }
      } else if (b.type === 'double_hurdle') {
        row.appendChild(document.createTextNode('2 hurdles in a row → Double jump'));
      } else if (b.type === 'on_beat4') {
        row.appendChild(document.createTextNode('Every 4th beat → Sparkle'));
      } else if (b.type === 'speed') {
        row.appendChild(document.createTextNode('Set running speed:'));
        row.appendChild(makeSelect(SPEEDS, b.speed || '', function(v) { b.speed = v; }));
      } else {
        row.appendChild(document.createTextNode(ACTION_LABEL[b.type] || 'Run'));
      }

      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'rr-rm'; rm.textContent = '×';
      rm.addEventListener('click', function() {
        state.blocks.splice(idx, 1);
        renderWorkspace();
      });
      row.appendChild(rm);
      ws.appendChild(row);
    });
    if (root.ThinkaTutorial) {
      root.ThinkaTutorial.numberRows(ws);
      root.ThinkaTutorial.update();
    }
  }

  function chip(k) { return '#rrPalette [data-add="' + k + '"]'; }
  var MECHANICS = {
    2: {badge: 'New block!', icon: 'jump', title: 'Repeat a jump',
        diagram: [{b: 'Repeat 4 times Jump', c: '#8B6CF6'}, '=', 'the same jump, again and again'],
        target: chip('repeat'), tip: 'Tap Repeat!'},
    3: {badge: 'New block!', icon: 'run', title: 'Duck under drones',
        diagram: [{b: 'Duck', c: '#8B6CF6'}, '=', 'slide under a low drone'],
        target: chip('duck'), tip: 'Tap Duck!'},
    4: {badge: 'New rule!', icon: 'jump', title: 'Jump then Duck',
        diagram: [{b: 'Jump', c: '#FF5A1F'}, '+', {b: 'Duck', c: '#8B6CF6'}, '=', 'match each beat'],
        target: chip('jump'), tip: 'Jump first, then Duck!'},
    5: {badge: 'New block!', icon: 'star', title: 'Super hop for coins',
        diagram: [{b: 'Super hop', c: '#FFC233'}, '=', 'reach the gold coins'],
        target: chip('super_hop'), tip: 'Tap Super hop!'},
    6: {badge: 'New block!', icon: 'jump', title: 'Gaps need a Super hop',
        diagram: [{b: 'Super hop', c: '#FFC233'}, '=', 'leap the wide gap'],
        target: chip('super_hop'), tip: 'Tap Super hop!'},
    7: {badge: 'New rule!', icon: 'jump', title: 'Fix the first move',
        diagram: [{b: 'Duck', c: '#8B6CF6'}, '→', {b: 'Jump', c: '#FF5A1F'}],
        target: '#rrWorkspace > .rr-block:first-child', tip: 'Fix this move!'},
    8: {badge: 'New block!', icon: 'jump', title: '2 hurdles in a row',
        diagram: [{b: '2 hurdles → Double jump', c: '#FF5A1F'}, '=', 'one big jump'],
        target: chip('double_hurdle'), tip: 'Tap Double jump!'},
    9: {badge: 'New block!', icon: 'spark', title: 'Every 4th beat',
        diagram: [{b: 'Every 4th beat → Sparkle', c: '#FFC233'}, '=', '1, 2, 3, sparkle'],
        target: chip('on_beat4'), tip: 'Tap the sparkle rule!'},
    10: {badge: 'New block!', icon: 'jump', title: 'Look ahead',
        diagram: [{b: 'When hurdle ahead → Jump', c: '#14B8A6'}, '=', 'the block looks at this beat'],
        target: chip('when'), tip: 'Tap When ahead!'},
    11: {badge: 'New block!', icon: 'jump', title: 'Repeat a pair',
        diagram: [{b: 'Repeat Jump then Duck', c: '#8B6CF6'}, '=', 'a chorus of two moves'],
        target: chip('repeat'), tip: 'Tap Repeat!'}
  };

  function nudgeFor(lv, res) {
    var fb = res.firstBump;
    if (fb) {
      var thing = fb.kind === 'double_hurdle' ? 'double hurdle' : optLabel(HAZARDS, fb.kind);
      return {message: 'Bump on beat ' + fb.beat + '. The runner met a ' + thing + '.',
              tip: 'Put the matching move on that beat.'};
    }
    if (!res.speedOk) {
      return {message: 'This song wants a different running speed.',
              tip: 'Add Set running speed and pick ' + optLabel(SPEEDS, lv.reqSpeed) + '.'};
    }
    if (!res.sparkOk) {
      return {message: 'The song still needs a sparkle on every 4th beat.', tip: 'Add Every 4th beat → Sparkle.'};
    }
    return {message: 'Add a beat move, then press Run Track.', tip: 'Tap a block above.'};
  }

  function finishRun(lv, res, idx) {
    var T = root.ThinkaTutorial;
    if (!T || !T.showWinAutoAdvance || state.levelIdx !== idx) return;
    T.setRunningStep(null, '#rrWorkspace');
    if (!res.pass) {
      var nd = nudgeFor(lv, res);
      T.showFailureNudge({container: '#rrWorkspace', stepEl: res.failAt, message: nd.message, tip: nd.tip});
      return;
    }
    var last = idx >= LEVELS.length - 1;
    T.showWinAutoAdvance({
      level: lv.id, unit: 'Course', nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
      blocks: res.blocks, par: lv.par, app: 'rhythmrunner',
      cheer: last ? 'You beat every song! Champion runner!' : 'Sharp! You cleared Course ' + lv.id + '!',
      onNext: function() { selectLevel(idx + 1); }
    });
  }

  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    function rows() { var ws = $('rrWorkspace'); return ws ? ws.querySelectorAll(':scope > .rr-block') : []; }
    T.mount({
      id: 'rhythmrunner',
      panel: '#rrPanel',
      panelHide: '.rr-goal',
      nextButton: '#rrNextBtn',
      panelQuiet: '#rrFeedback',
      active: function() { return state.levelIdx === 0; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return LEVELS[state.levelIdx].id; },
      goalPreview: {icon: 'jump', text: 'Goal: Jump over all 3 hurdles'},
      mechanics: MECHANICS,
      program: '#rrWorkspace',
      stage: '.rr-stage-wrap',
      levelNav: '#rrLevels',
      resetButtons: '#rrResetBtn, #rrClearBtn',
      runButton: '#rrRunBtn',
      steps: [
        {say: 'Hurdles on the beat! Tap Jump.', cue: 'Tap Jump for the first hurdle',
         target: chip('jump'),
         done: function() { return state.blocks.filter(function(b) { return b.type === 'jump'; }).length >= 1; }},
        {say: 'Another hurdle! Tap Jump again.', cue: 'Tap Jump again',
         target: chip('jump'),
         done: function() { return state.blocks.filter(function(b) { return b.type === 'jump'; }).length >= 2; }},
        {say: 'Last hurdle! Tap Jump one more time.', cue: 'Tap Jump one more time',
         target: chip('jump'),
         done: function() { return state.blocks.filter(function(b) { return b.type === 'jump'; }).length >= 3; }}
      ],
      detour: function() {
        var extra = state.blocks.filter(function(b) { return b.type !== 'jump'; });
        if (extra.length) {
          var idx = -1;
          for (var i = 0; i < state.blocks.length; i++) if (state.blocks[i].type !== 'jump') { idx = i; break; }
          return {say: 'This song only needs Jump. Tap × to take the extra block away.',
                  target: function() { var r = rows()[idx]; return r && r.querySelector('.rr-rm'); }};
        }
        return null;
      },
      run: {target: '#rrRunBtn', say: 'Now press Run Track and jump to the beat!', cue: 'Run it and jump to the beat!'},
      next: {target: '#rrNextBtn', place: 'right', say: 'You did it! All 3 hurdles cleared. Tap Next Course when you are ready.'}
    });
  }

  function addBlock(kind) {
    if (kind === 'when') state.blocks.push({ type: 'when', hazard: '', action: '' });
    else if (kind === 'double_hurdle') state.blocks.push({ type: 'double_hurdle' });
    else if (kind === 'on_beat4') state.blocks.push({ type: 'on_beat4' });
    else if (kind === 'speed') state.blocks.push({ type: 'speed', speed: '' });
    else if (kind === 'repeat') state.blocks.push({ type: 'repeat', count: 2, action: '', action2: '' });
    else if (isAction(kind)) state.blocks.push({ type: kind });
    renderWorkspace();
  }

  function stopRun() {
    if (state.playTimer) { clearInterval(state.playTimer); state.playTimer = null; }
    state.running = false;
  }

  var PALETTE_BY_LEVEL = {
    1: ['jump'],
    2: ['jump', 'repeat'],
    3: ['duck'],
    4: ['jump', 'duck'],
    5: ['jump', 'duck', 'super_hop'],
    6: ['jump', 'run', 'super_hop'],
    7: ['jump', 'duck'],
    8: ['jump', 'run', 'double_hurdle'],
    9: ['jump', 'on_beat4', 'sparkle'],
    10: ['when', 'jump', 'duck'],
    11: ['repeat', 'jump', 'duck', 'speed'],
    12: ['jump', 'duck', 'super_hop', 'run', 'when', 'repeat', 'on_beat4', 'speed', 'double_hurdle']
  };

  function updatePaletteForLevel(levelId) {
    var pal = $('rrPalette');
    if (!pal) return;
    var allowed = PALETTE_BY_LEVEL[levelId] || null;
    var btns = pal.querySelectorAll('[data-add]');
    for (var i = 0; i < btns.length; i++) {
      var k = btns[i].getAttribute('data-add');
      btns[i].hidden = !!(allowed && allowed.indexOf(k) === -1);
    }
  }

  function selectLevel(idx) {
    stopRun();
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    state.levelIdx = clamp(idx, 0, LEVELS.length - 1);
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    state.blocks = deepClone(lv.starter || []);
    state.beatPos = 0;
    state.runnerPose = 'run';
    state.wobble = 0;
    state.speed = lv.reqSpeed || 'chill';
    state.lastResult = null;
    if ($('rrNextBtn')) $('rrNextBtn').hidden = true;
    if ($('rrLevelTitle')) $('rrLevelTitle').textContent = 'Course ' + lv.id + ' · ' + lv.title;
    if ($('rrLevelDesc')) $('rrLevelDesc').textContent = lv.desc;
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) {
      root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#rrPanel', desc: '#rrLevelDesc', id: 'rhythmrunner'});
    }
    if ($('rrPar')) $('rrPar').textContent = 'Target: ' + lv.par + (lv.par === 1 ? ' block' : ' blocks');
    updatePaletteForLevel(lv.id);
    renderLevels();
    renderWorkspace();
    setFeedback('Add beat moves, then press Run Track.', '');
    if (world3d) world3d.setLevel(lv);
    drawFlat();
  }

  var MELODY = ['C5', 'E5', 'G5', 'E5', 'D5', 'F5', 'A5', 'G5'];
  var BASSLINE = ['C3', 'C3', 'G2', 'G2', 'A2', 'A2', 'F2', 'G2'];

  function playBeatSound(beat, ev, when) {
    if (!root.ThinkaSynth) return;
    var S = root.ThinkaSynth;
    if (beat % 2 === 1) S.kick(when, 0.42);
    else S.hihat(when, 0.16, false);
    S.bass(when, BASSLINE[(beat - 1) % BASSLINE.length], 0.22, 0.22);
    S.marimba(when, MELODY[(beat - 1) % MELODY.length], 0.22);
    if (ev && ev.action === 'jump') S.marimba(when, 'G5', 0.28);
    if (ev && ev.action === 'duck') S.snare(when, 0.18);
    if (ev && ev.sparkle) S.clap(when, 0.26);
    if (ev && ev.item && ev.ok) S.marimba(when + 0.04, 'C6', 0.18);
  }

  function runProgram() {
    stopRun();
    if (root.ThinkaTutorial && root.ThinkaTutorial.clearRunHighlights) root.ThinkaTutorial.clearRunHighlights();
    var lv = LEVELS[state.levelIdx];
    var runIdx = state.levelIdx;
    var res = simulateCourse(lv, state.blocks);
    if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(res.pass, lv.id);
    state.lastResult = res;
    state.speed = res.speed;
    state.beatPos = 0;
    state.running = true;
    if (root.ThinkaSynth) root.ThinkaSynth.unlock();

    if (res.pass) {
      saveProgress(lv.id, res.bonusStar);
      renderLevels();
      setFeedback('Sharp! Course ' + lv.id + ' cleared on the beat!', 'pass');
      if ($('rrNextBtn') && state.levelIdx < LEVELS.length - 1) $('rrNextBtn').hidden = false;
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
    } else {
      state.wobble = 26;
      setFeedback(res.reason, 'retry');
    }

    var idx = 0;
    var stepMs = Math.round(60000 / (lv.bpm || 100));
    if (res.speed === 'groove') stepMs = Math.round(stepMs * 0.92);
    if (res.speed === 'turbo') stepMs = Math.round(stepMs * 0.84);
    var ac = root.ThinkaSynth && root.ThinkaSynth.getContext ? root.ThinkaSynth.getContext() : null;
    var t0 = ac ? ac.currentTime + 0.06 : 0;

    state.playTimer = setInterval(function() {
      if (idx >= res.events.length) {
        stopRun();
        state.runnerPose = 'run';
        finishRun(lv, res, runIdx);
        drawFlat();
        return;
      }
      var ev = res.events[idx];
      if (root.ThinkaTutorial && root.ThinkaTutorial.setRunningStep) root.ThinkaTutorial.setRunningStep(ev.block || null, '#rrWorkspace');
      state.beatPos = ev.beat;
      state.runnerPose = ev.action || 'run';
      playBeatSound(ev.beat, ev, ac ? (t0 + idx * (stepMs / 1000)) : null);
      if (ev.sparkle) {
        for (var s = 0; s < 6; s++) {
          state.sparkles.push({ x: 310 + Math.random() * 60, y: 280 + (Math.random() - 0.5) * 60, vx: -2 - Math.random() * 3, vy: -1 - Math.random() * 2, life: 1, col: ['#FFC233', '#FF5A1F', '#1FA463'][s % 3] });
        }
      }
      if (ev.item && !ev.ok) state.wobble = 20;
      idx++;
      drawFlat();
    }, stepMs);

    return res;
  }

  // --- Flat canvas fallback (no WebGL) ---
  var flatCanvas = null, flatCtx = null, flatRaf = 0;

  function ensureFlat() {
    var host = $('rrStage');
    if (!host) return;
    if (!flatCanvas) {
      flatCanvas = document.createElement('canvas');
      flatCanvas.width = 960;
      flatCanvas.height = 640;
      flatCanvas.setAttribute('aria-label', 'Rhythm Runner track');
      host.appendChild(flatCanvas);
      flatCtx = flatCanvas.getContext('2d');
    }
    flatCanvas.hidden = state.view === '3d';
    flatCanvas.style.display = state.view === '3d' ? 'none' : 'block';
  }

  function drawFlat() {
    if (state.view === '3d') return;
    ensureFlat();
    if (!flatCtx) return;
    var g = flatCtx;
    var lv = LEVELS[state.levelIdx];
    var W = flatCanvas.width, H = flatCanvas.height;
    g.clearRect(0, 0, W, H);
    var sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#7EC8F0');
    sky.addColorStop(0.55, '#FFE6A6');
    sky.addColorStop(1, '#F2B85F');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#FFC233';
    g.beginPath(); g.arc(780, 110, 54, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8FD86E';
    g.fillRect(0, 430, W, 210);
    g.fillStyle = '#FFE6A6';
    g.fillRect(0, 430, W, 28);

    var px = 90;
    var runnerX = 180;
    for (var bt = 1; bt <= lv.beats; bt++) {
      var bx = runnerX + (bt - state.beatPos) * px;
      g.fillStyle = (bt % 4 === 0) ? '#FFC233' : '#1FA463';
      g.beginPath(); g.arc(bx, 448, 8, 0, Math.PI * 2); g.fill();
    }
    for (var ti = 0; ti < lv.track.length; ti++) {
      var it = lv.track[ti];
      var ix = runnerX + (it.beat - state.beatPos) * px;
      if (it.kind === 'hurdle' || it.kind === 'double_hurdle') {
        g.fillStyle = '#FF5A1F';
        g.fillRect(ix - 12, 360, 24, 70);
        if (it.kind === 'double_hurdle') g.fillRect(ix + 16, 360, 24, 70);
      } else if (it.kind === 'drone') {
        g.fillStyle = '#8B6CF6';
        g.fillRect(ix - 26, 330, 52, 28);
      } else if (it.kind === 'gap') {
        g.fillStyle = '#5B8C3E';
        g.fillRect(ix - 30, 430, 60, 40);
      } else if (it.kind === 'coin') {
        g.fillStyle = '#FFC233';
        g.beginPath(); g.arc(ix, 320, 16, 0, Math.PI * 2); g.fill();
      }
    }
    if (state.wobble > 0) state.wobble--;
    var pose = state.runnerPose;
    var ry = pose === 'super_hop' || pose === 'double_jump' ? 300 : pose === 'jump' ? 330 : pose === 'duck' ? 400 : 372;
    var rx = runnerX + (state.wobble ? Math.sin(state.wobble) * 8 : 0);
    g.fillStyle = '#FF5A1F';
    g.fillRect(rx - 22, ry - 28, 44, pose === 'duck' ? 28 : 48);
    g.fillStyle = '#FFF6E6';
    g.fillRect(rx - 14, ry - 22, 28, 18);
    g.fillStyle = '#241C35';
    g.beginPath(); g.arc(rx + 6, ry - 14, 3, 0, Math.PI * 2); g.fill();
    for (var sp = state.sparkles.length - 1; sp >= 0; sp--) {
      var s = state.sparkles[sp];
      s.x += s.vx; s.y += s.vy; s.life -= 0.03;
      if (s.life <= 0) state.sparkles.splice(sp, 1);
      else { g.globalAlpha = s.life; g.fillStyle = s.col; g.beginPath(); g.arc(s.x, s.y, 7, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    }
  }

  function loopFlat() {
    drawFlat();
    flatRaf = root.requestAnimationFrame(loopFlat);
  }

  // --- Lightweight 3D world ---
  var world3d = null;

  function webglOk() {
    if (/[?&]gl=0\b/.test(String(root.location && root.location.search || ''))) return false;
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch (e) { return false; }
  }

  function makeWorld3d(host) {
    var THREE = root.THREE;
    if (!THREE || !webglOk()) return null;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
    } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x7EC8F0, 1);
    host.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x7EC8F0, 18, 42);
    var camera = new THREE.PerspectiveCamera(48, 1, 0.1, 90);
    var hemi = new THREE.HemisphereLight(0xFFF6E6, 0x8FD86E, 1.05);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xFFE6A6, 0.7);
    sun.position.set(6, 12, 4);
    scene.add(sun);

    function lambert(color) { return new THREE.MeshLambertMaterial({ color: color }); }

    var ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), lambert(0x8FD86E));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.35;
    scene.add(ground);
    for (var hill = 0; hill < 7; hill++) {
      var mound = new THREE.Mesh(new THREE.SphereGeometry(1.6 + (hill % 3) * 0.4, 10, 8), lambert(hill % 2 ? 0x7BC85A : 0xA6E584));
      mound.position.set(hill % 2 ? -7 : 7, -0.4, hill * 4.2);
      mound.scale.y = 0.45;
      scene.add(mound);
    }

    var trackGroup = new THREE.Group();
    scene.add(trackGroup);
    var itemGroup = new THREE.Group();
    scene.add(itemGroup);

    var bot = new THREE.Group();
    var body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.55), lambert(0xFF5A1F));
    body.position.y = 0.7;
    var head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.5), lambert(0xFFF6E6));
    head.position.y = 1.25;
    var eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), lambert(0x1DB7A6));
    eyeL.position.set(-0.12, 1.28, 0.26);
    var eyeR = eyeL.clone(); eyeR.position.x = 0.12;
    var phoneL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), lambert(0x1FA463));
    phoneL.position.set(-0.38, 1.25, 0);
    var phoneR = phoneL.clone(); phoneR.position.x = 0.38;
    bot.add(body); bot.add(head); bot.add(eyeL); bot.add(eyeR); bot.add(phoneL); bot.add(phoneR);
    scene.add(bot);

    var shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), new THREE.MeshBasicMaterial({ color: 0x241C35, transparent: true, opacity: 0.22 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    scene.add(shadow);

    var sunBall = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 12), new THREE.MeshBasicMaterial({ color: 0xFFC233 }));
    sunBall.position.set(10, 9, -8);
    scene.add(sunBall);

    var level = LEVELS[0];
    var beatZ = 2.2;

    function clearGroup(g) {
      while (g.children.length) {
        var ch = g.children.pop();
        if (ch.geometry) ch.geometry.dispose();
      }
    }

    function setLevel(lv) {
      level = lv;
      clearGroup(trackGroup);
      clearGroup(itemGroup);
      for (var i = 0; i <= lv.beats + 2; i++) {
        var plat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 1.9), lambert(i % 4 === 0 ? 0xFFE6A6 : 0xFFF4D2));
        plat.position.set(0, 0.21, i * beatZ);
        trackGroup.add(plat);
        var pad = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), lambert(i % 4 === 0 ? 0xFFC233 : 0x1FA463));
        pad.position.set(0.7, 0.32, i * beatZ);
        trackGroup.add(pad);
      }
      lv.track.forEach(function(it) {
        var z = it.beat * beatZ;
        if (it.kind === 'gap') {
          var hole = trackGroup.children[(it.beat) * 2];
          if (hole) hole.visible = false;
          return;
        }
        var mesh;
        if (it.kind === 'hurdle' || it.kind === 'double_hurdle') {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.22), lambert(0xFF5A1F));
          mesh.position.set(0, 0.7, z);
          itemGroup.add(mesh);
          if (it.kind === 'double_hurdle') {
            var m2 = mesh.clone();
            m2.position.z = z + 0.45;
            itemGroup.add(m2);
          }
        } else if (it.kind === 'drone') {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.5), lambert(0x8B6CF6));
          mesh.position.set(0, 1.35, z);
          itemGroup.add(mesh);
        } else if (it.kind === 'coin') {
          mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), lambert(0xFFC233));
          mesh.position.set(0, 1.7, z);
          itemGroup.add(mesh);
        } else if (it.kind === 'turbo') {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.6), lambert(0x1FA463));
          mesh.position.set(0, 0.34, z);
          itemGroup.add(mesh);
        }
      });
    }

    function resize() {
      var w = host.clientWidth || 800;
      var h = host.clientHeight || 500;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }

    var t0 = performance.now();
    var alive = true;
    function tick(now) {
      if (!alive) return;
      if (document.hidden) { api.raf = requestAnimationFrame(tick); return; }
      var t = (now - t0) / 1000;
      var z = state.beatPos * beatZ;
      var pose = state.runnerPose;
      var y = 0.42;
      if (pose === 'jump') y = 1.15;
      else if (pose === 'super_hop' || pose === 'double_jump') y = 1.55;
      else if (pose === 'duck') y = 0.18;
      else y = 0.42 + Math.abs(Math.sin(t * 8)) * 0.06;
      bot.position.set(state.wobble ? Math.sin(state.wobble) * 0.12 : 0, y, z);
      bot.scale.y = pose === 'duck' ? 0.72 : 1;
      shadow.position.set(bot.position.x, 0.44, z);
      camera.position.set(5.6, 4.8, z - 6.4);
      camera.lookAt(0, 0.8, z + 3.6);
      renderer.render(scene, camera);
      api.raf = requestAnimationFrame(tick);
    }

    setLevel(level);
    resize();
    root.addEventListener('resize', resize);
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    var api = {
      renderer: renderer,
      setLevel: setLevel,
      resize: resize,
      raf: 0,
      destroy: function() {
        alive = false;
        cancelAnimationFrame(this.raf);
        renderer.dispose();
      }
    };
    api.raf = requestAnimationFrame(tick);
    return api;
  }

  function mountHudPhaser() {
    var host = $('rrStage');
    if (!host || !root.ThinkaPhaser) return;
    var hud = document.createElement('div');
    hud.className = 'rr-hud-canvas';
    host.appendChild(hud);
    root.ThinkaPhaser.load(function(Phaser) {
      if (!Phaser) return;
      root.ThinkaPhaser.mount(hud, {
        width: 64,
        height: 32,
        backgroundColor: '#7EC8F0',
        scene: {
          key: 'RhythmHud',
          create: function() {
            this.add.text(2, 2, 'Rhythm Runner', { fontSize: '12px', color: '#241C35' });
          }
        }
      });
    });
  }

  function mountStage() {
    var host = $('rrStage');
    if (!host) return;
    world3d = makeWorld3d(host);
    if (world3d) {
      state.view = '3d';
      world3d.setLevel(LEVELS[state.levelIdx]);
      if (flatCanvas) { flatCanvas.hidden = true; flatCanvas.style.display = 'none'; }
      if ($('rrFlatNote')) $('rrFlatNote').hidden = true;
    } else {
      state.view = 'flat';
      ensureFlat();
      if ($('rrFlatNote')) $('rrFlatNote').hidden = false;
      loopFlat();
    }
    mountHudPhaser();
  }

  function applyMute(muted) {
    try {
      if (root.ThinkaSfx && root.ThinkaSfx.setLessonMuted) root.ThinkaSfx.setLessonMuted(!!muted);
    } catch (e) {}
    try {
      if (root.ThinkaSynth && root.ThinkaSynth.setMuted) root.ThinkaSynth.setMuted(!!muted);
    } catch (e) {}
    try { localStorage.setItem('thinkaRhythmMute', muted ? '1' : '0'); } catch (e) {}
    syncMuteBtn();
  }

  function syncMuteBtn() {
    var btn = $('rrMuteBtn');
    if (!btn) return;
    var muted = false;
    try {
      muted = !!(root.ThinkaSynth && root.ThinkaSynth.isMuted && root.ThinkaSynth.isMuted());
    } catch (e) {}
    state.muted = muted;
    btn.textContent = muted ? 'Sound off' : 'Sound on';
    btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  function wireUI() {
    var pal = $('rrPalette');
    if (pal) {
      pal.addEventListener('click', function(ev) {
        var btn = ev.target.closest('[data-add]');
        if (!btn) return;
        addBlock(btn.getAttribute('data-add'));
      });
    }
    if ($('rrRunBtn')) $('rrRunBtn').addEventListener('click', runProgram);
    if ($('rrResetBtn')) $('rrResetBtn').addEventListener('click', function() { selectLevel(state.levelIdx); });
    if ($('rrClearBtn')) $('rrClearBtn').addEventListener('click', function() {
      state.blocks = [];
      renderWorkspace();
    });
    if ($('rrNextBtn')) $('rrNextBtn').addEventListener('click', function() { selectLevel(state.levelIdx + 1); });
    if ($('rrMuteBtn')) {
      $('rrMuteBtn').addEventListener('click', function() {
        var next = !(root.ThinkaSynth && root.ThinkaSynth.isMuted && root.ThinkaSynth.isMuted());
        applyMute(next);
      });
      try {
        applyMute(localStorage.getItem('thinkaRhythmMute') === '1');
      } catch (e) {
        applyMute(false);
      }
    }
    if ($('rrHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      root.ThinkaTutorial.hintButton({button: '#rrHintBtn', glowFor: chip,
        level: function() { return LEVELS[state.levelIdx].id; },
        hints: function() { return LEVELS[state.levelIdx].hints; }});
    }
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#rrHintBtn',
        level: function() { return LEVELS[state.levelIdx].id; },
        howTo: {title: 'How to play Rhythm Runner', steps: [
          {icon: '👆', text: 'Tap a beat move to add it.'},
          {icon: '🎵', text: 'Each block is one beat of the song.'},
          {icon: '▶️', text: 'Press Run Track and watch the jumps!'}
        ]}});
    }
  }

  root.ThinkaRhythmRunner = {
    LEVELS: LEVELS,
    selectLevel: selectLevel,
    loadSolution: function() {
      state.blocks = deepClone(LEVELS[state.levelIdx].solution);
      renderWorkspace();
    },
    runProgram: runProgram,
    stopRun: stopRun,
    getState: function() { return state; },
    simulateCourse: simulateCourse
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
      wireUI();
      mountStage();
      selectLevel(0);
      mountTutorial();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
