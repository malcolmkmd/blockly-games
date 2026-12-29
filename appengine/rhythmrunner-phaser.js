/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Rhythm Runner — deterministic beat-synced reactive auto-runner (Grades 1–5).
 * Teaches event rules (when ahead -> action), pattern combos, beat timing, and speed control.
 * 100% offline Phaser 3 Canvas 2D + ThinkaSynth beat engine.
 */
(function(root) {
  'use strict';

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  var HAZARDS = [
    { v: 'hurdle', l: 'hurdle' },
    { v: 'drone', l: 'low drone' },
    { v: 'gap', l: 'gap' },
    { v: 'coin', l: 'gold coin' },
    { v: 'turbo', l: 'turbo pad' }
  ];

  var ACTIONS = [
    { v: 'jump', l: 'Jump' },
    { v: 'duck', l: 'Duck' },
    { v: 'super_hop', l: 'Super hop' },
    { v: 'dash', l: 'Dash' }
  ];

  var SPEEDS = [
    { v: 'chill', l: 'slow (chill)' },
    { v: 'groove', l: 'medium (groove)' },
    { v: 'turbo', l: 'fast (turbo)' }
  ];

  function optLabel(list, v) {
    for (var i = 0; i < list.length; i++) if (list[i].v === v) return list[i].l;
    return String(v || '').replace('_', ' ');
  }

  // Track items: { beat: number, kind: 'hurdle' | 'drone' | 'gap' | 'coin' | 'turbo' | 'double_hurdle' }
  var LEVELS = [
    {
      id: 1,
      title: 'Hurdle Hop',
      mission: ['🏃', 'Jump over all 3 hurdles'],
      desc: 'Jump over all 3 hurdles! Add "When hurdle ahead → Jump" and press Run Track.',
      hints: [
        'What is in the runner’s way on this track?',
        'A “When … ahead” rule tells the runner what to do.',
        {say: 'Look for the hurdle rule. It glows now!', glow: 'when'}
      ],
      par: 1, beats: 12, reqSpeed: null, reqSparkles: 0,
      track: [{ beat: 3, kind: 'hurdle' }, { beat: 6, kind: 'hurdle' }, { beat: 9, kind: 'hurdle' }],
      solution: [{ type: 'when', hazard: 'hurdle', action: 'jump' }]
    },
    {
      id: 2,
      title: 'Drone Duck',
      mission: ['🦆', 'Duck under the 3 drones'],
      desc: 'Three buzzing drones fly low ahead! Add "When low drone ahead → Duck" to slide under them.',
      hints: [
        'Drones fly low. How can the runner get under them?',
        'A “When … ahead” block can pick drone.',
        {say: 'Which move goes low: jump, duck or dash?', glow: 'when'}
      ],
      par: 1, beats: 12, reqSpeed: null, reqSparkles: 0,
      track: [{ beat: 3, kind: 'drone' }, { beat: 7, kind: 'drone' }, { beat: 10, kind: 'drone' }],
      solution: [{ type: 'when', hazard: 'drone', action: 'duck' }]
    },
    {
      id: 3,
      title: 'Jump and Duck Groove',
      mission: ['🎵', 'Jump hurdles and duck drones'],
      desc: 'Hurdles and low drones are both on the Joburg track! Add two rules: jump over hurdles and duck under drones.',
      hints: [
        'Two things are on this track. What are they?',
        'Each thing on the track needs its own rule.',
        {say: 'Start with your hurdle rule. Then add one for drones.', glow: 'when'}
      ],
      par: 2, beats: 14, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 3, kind: 'hurdle' }, { beat: 6, kind: 'drone' },
        { beat: 9, kind: 'hurdle' }, { beat: 12, kind: 'drone' }
      ],
      solution: [
        { type: 'when', hazard: 'hurdle', action: 'jump' },
        { type: 'when', hazard: 'drone', action: 'duck' }
      ]
    },
    {
      id: 4,
      title: 'Gold Coin Super-Hop',
      mission: ['⭐', 'Super hop to grab gold coins'],
      desc: 'Gold coins float high above the track! Add "When gold coin ahead → Super hop" as well as your hurdle jump.',
      hints: [
        'The gold coins float up high. How can the runner reach them?',
        'Some moves go higher than a jump.',
        {say: 'Keep your hurdle rule. Add a rule for gold coins.', glow: 'when'}
      ],
      par: 2, beats: 14, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 3, kind: 'coin' }, { beat: 6, kind: 'hurdle' },
        { beat: 9, kind: 'coin' }, { beat: 12, kind: 'coin' }
      ],
      solution: [
        { type: 'when', hazard: 'coin', action: 'super_hop' },
        { type: 'when', hazard: 'hurdle', action: 'jump' }
      ]
    },
    {
      id: 5,
      title: 'Turbo Pad Streak',
      mission: ['⚡', 'Dash over every turbo pad'],
      desc: 'Dash over every glowing turbo pad to zoom ahead, and jump the hurdles!',
      hints: [
        'What glows on this track? What else is there?',
        'One move zooms over turbo pads.',
        {say: 'Keep your hurdle rule. Which move is fast and low?', glow: 'when'}
      ],
      par: 2, beats: 14, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 3, kind: 'turbo' }, { beat: 6, kind: 'hurdle' },
        { beat: 9, kind: 'turbo' }, { beat: 12, kind: 'turbo' }
      ],
      solution: [
        { type: 'when', hazard: 'turbo', action: 'dash' },
        { type: 'when', hazard: 'hurdle', action: 'jump' }
      ]
    },
    {
      id: 6,
      title: 'Bridge Gaps & Hurdles',
      mission: ['🌉', 'Super hop over the gaps'],
      desc: 'Wide gaps in the road need a Super hop! Super hop over gaps and jump over hurdles.',
      hints: [
        'Gaps in the road are wide. Can a small jump cross them?',
        'Pick the move that goes the furthest.',
        {say: 'Keep your hurdle rule. Add a rule for gaps.', glow: 'when'}
      ],
      par: 2, beats: 16, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 3, kind: 'gap' }, { beat: 7, kind: 'hurdle' },
        { beat: 10, kind: 'gap' }, { beat: 14, kind: 'hurdle' }
      ],
      solution: [
        { type: 'when', hazard: 'gap', action: 'super_hop' },
        { type: 'when', hazard: 'hurdle', action: 'jump' }
      ]
    },
    {
      id: 7,
      title: 'Fix It: Mixed-Up Rules',
      mission: ['🔧', 'Swap the mixed-up moves'],
      desc: 'Uh-oh! Thinka Runner ducks at hurdles and jumps at drones! Swap the two moves to fix it.',
      hints: [
        'Watch the runner. What happens at a hurdle?',
        'The two rules have their moves mixed up.',
        'Change the move in the hurdle rule first.'
      ],
      par: 2, beats: 14, reqSpeed: null, reqSparkles: 0,
      starter: [
        { type: 'when', hazard: 'hurdle', action: 'duck' },
        { type: 'when', hazard: 'drone', action: 'jump' }
      ],
      track: [
        { beat: 3, kind: 'hurdle' }, { beat: 6, kind: 'drone' },
        { beat: 9, kind: 'hurdle' }, { beat: 12, kind: 'drone' }
      ],
      solution: [
        { type: 'when', hazard: 'hurdle', action: 'jump' },
        { type: 'when', hazard: 'drone', action: 'duck' }
      ]
    },
    {
      id: 8,
      title: 'Double-Hurdle Combo',
      mission: ['🏃', 'Double jump 2 hurdles in a row'],
      desc: 'Watch out for 2 hurdles in a row! Add "2 hurdles in a row → Double jump" and your normal hurdle jump.',
      hints: [
        'Two hurdles come close together. Is one jump enough?',
        'There is a special rule for 2 hurdles in a row.',
        {say: 'Add the double rule. Keep a rule for single hurdles too.', glow: 'double_hurdle'}
      ],
      par: 2, beats: 16, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 3, kind: 'hurdle' }, { beat: 7, kind: 'double_hurdle' },
        { beat: 11, kind: 'hurdle' }, { beat: 14, kind: 'double_hurdle' }
      ],
      solution: [
        { type: 'double_hurdle' },
        { type: 'when', hazard: 'hurdle', action: 'jump' }
      ]
    },
    {
      id: 9,
      title: 'Sparkle on Every 4th Beat',
      mission: ['✨', 'Sparkle on every 4th beat'],
      desc: 'Count 1, 2, 3, SPARKLE! Add "Every 4th beat → Sparkle", and handle the hurdles and gold coins too.',
      hints: [
        'Count 1, 2, 3, 4. What happens on beat 4?',
        'An “Every 4th beat” rule makes the sparkle.',
        {say: 'Add the sparkle rule. Then look: what else is on the track?', glow: 'on_beat4'}
      ],
      par: 3, beats: 16, reqSpeed: null, reqSparkles: 4,
      track: [
        { beat: 3, kind: 'hurdle' }, { beat: 6, kind: 'coin' },
        { beat: 10, kind: 'hurdle' }, { beat: 14, kind: 'coin' }
      ],
      solution: [
        { type: 'on_beat4' },
        { type: 'when', hazard: 'hurdle', action: 'jump' },
        { type: 'when', hazard: 'coin', action: 'super_hop' }
      ]
    },
    {
      id: 10,
      title: 'City Mix Track',
      mission: ['🏔️', 'Clear all four things on the track'],
      desc: 'Four things on one Table Mountain track: hurdles, drones, gaps and gold coins!',
      hints: [
        'What 4 things are on this track?',
        'Every thing on the track needs its own rule.',
        {say: 'Start with hurdles and drones. Then gaps and coins.', glow: 'when'}
      ],
      par: 4, beats: 16, reqSpeed: null, reqSparkles: 0,
      track: [
        { beat: 3, kind: 'hurdle' }, { beat: 6, kind: 'drone' },
        { beat: 9, kind: 'gap' }, { beat: 12, kind: 'coin' }, { beat: 14, kind: 'hurdle' }
      ],
      solution: [
        { type: 'when', hazard: 'hurdle', action: 'jump' },
        { type: 'when', hazard: 'drone', action: 'duck' },
        { type: 'when', hazard: 'gap', action: 'super_hop' },
        { type: 'when', hazard: 'coin', action: 'super_hop' }
      ]
    },
    {
      id: 11,
      title: 'Medium Speed Run',
      mission: ['🎚️', 'Run at medium speed and clear all'],
      desc: 'Set your running speed to medium (groove), then clear hurdles, low drones, turbo pads and double hurdles!',
      hints: [
        'How fast should the runner go? What is on the track?',
        'A “Set running speed” block goes first.',
        {say: 'Set the speed to medium first. Then add your rules.', glow: 'speed'}
      ],
      par: 5, beats: 16, reqSpeed: 'groove', reqSparkles: 0,
      track: [
        { beat: 3, kind: 'turbo' }, { beat: 6, kind: 'drone' },
        { beat: 9, kind: 'double_hurdle' }, { beat: 12, kind: 'hurdle' }, { beat: 15, kind: 'turbo' }
      ],
      solution: [
        { type: 'speed', speed: 'groove' },
        { type: 'double_hurdle' },
        { type: 'when', hazard: 'hurdle', action: 'jump' },
        { type: 'when', hazard: 'drone', action: 'duck' },
        { type: 'when', hazard: 'turbo', action: 'dash' }
      ]
    },
    {
      id: 12,
      title: 'Championship Sunset Sprint',
      mission: ['🏆', 'Win the fast sunset sprint'],
      desc: 'Fast speed, a sparkle every 4th beat, and the whole sunset track! Try to use 8 blocks or fewer for 3 stars!',
      hints: [
        'Which speed does this sprint need? Which beat sparkles?',
        'You know every rule from the earlier tracks.',
        {say: 'Start with the speed and the sparkle. Then one rule per thing.', glow: 'speed'}
      ],
      par: 8, beats: 16, reqSpeed: 'turbo', reqSparkles: 4,
      track: [
        { beat: 2, kind: 'turbo' }, { beat: 5, kind: 'hurdle' }, { beat: 7, kind: 'drone' },
        { beat: 10, kind: 'gap' }, { beat: 12, kind: 'coin' }, { beat: 15, kind: 'double_hurdle' }
      ],
      solution: [
        { type: 'speed', speed: 'turbo' },
        { type: 'on_beat4' },
        { type: 'double_hurdle' },
        { type: 'when', hazard: 'hurdle', action: 'jump' },
        { type: 'when', hazard: 'drone', action: 'duck' },
        { type: 'when', hazard: 'gap', action: 'super_hop' },
        { type: 'when', hazard: 'coin', action: 'super_hop' },
        { type: 'when', hazard: 'turbo', action: 'dash' }
      ]
    }
  ];

  var EXPECTED_ACTION = {
    hurdle: 'jump',
    drone: 'duck',
    gap: 'super_hop',
    coin: 'super_hop',
    turbo: 'dash',
    double_hurdle: 'double_jump'
  };

  function simulateCourse(level, blocks) {
    var rules = {};
    var hasDouble = false;
    var hasBeat4 = false;
    var speed = 'chill';
    var repeatBonus = 0;
    // Which block handles what (for the live highlight on each beat).
    var ruleBlock = {};
    var doubleBlock = null, beatBlock = null, speedBlock = null;

    for (var i = 0; i < (blocks || []).length; i++) {
      var b = blocks[i];
      if (!b) continue;
      if (b.type === 'when') { rules[b.hazard] = b.action; ruleBlock[b.hazard] = b; }
      else if (b.type === 'double_hurdle') { hasDouble = true; doubleBlock = b; }
      else if (b.type === 'on_beat4') { hasBeat4 = true; beatBlock = b; }
      else if (b.type === 'speed') { speed = b.speed || 'chill'; speedBlock = b; }
      else if (b.type === 'repeat') repeatBonus += clamp(Number(b.count) || 1, 1, 8);
    }

    var events = [];
    var bumps = 0;
    var cleared = 0;
    var sparkles = 0;
    var firstBumpReason = '';
    var firstBump = null;
    var failAt;

    for (var beat = 1; beat <= level.beats; beat++) {
      var spark = hasBeat4 && (beat % 4 === 0);
      if (spark) sparkles++;
      var item = null;
      for (var t = 0; t < level.track.length; t++) {
        if (level.track[t].beat === beat) { item = level.track[t]; break; }
      }
      var act = 'run';
      var ok = true;
      if (item) {
        if (item.kind === 'double_hurdle') {
          act = hasDouble ? 'double_jump' : (rules.hurdle || 'run');
          ok = (act === 'double_jump');
          if (!ok && !firstBumpReason) firstBumpReason = 'Bumped the double hurdle! Add "2 hurdles in a row → Double jump".';
        } else {
          act = rules[item.kind] || 'run';
          ok = (act === EXPECTED_ACTION[item.kind]);
          if (!ok && !firstBumpReason) {
            firstBumpReason = 'Oops, you bumped into a ' + optLabel(HAZARDS, item.kind) + '! Add "When ' + optLabel(HAZARDS, item.kind) + ' ahead → ' + optLabel(ACTIONS, EXPECTED_ACTION[item.kind]) + '".';
          }
        }
        if (ok) cleared++;
        else bumps++;
      }
      var blk = item ? (item.kind === 'double_hurdle' ? (hasDouble ? doubleBlock : (ruleBlock.hurdle || null)) : (ruleBlock[item.kind] || null)) :
          (spark ? beatBlock : null);
      if (item && !ok && !firstBump) {
        firstBump = { beat: beat, kind: item.kind, had: !!blk };
        failAt = blk || false;
      }
      events.push({ beat: beat, item: item ? item.kind : null, action: act, ok: ok, sparkle: spark, block: blk });
    }

    var speedOk = !level.reqSpeed || speed === level.reqSpeed;
    var sparkOk = sparkles >= (level.reqSparkles || 0);
    if (failAt === undefined && !speedOk) failAt = speedBlock || false;
    if (failAt === undefined && !sparkOk) failAt = beatBlock || false;
    var pass = (blocks && blocks.length > 0 && bumps === 0 && speedOk && sparkOk);
    var bonusStar = pass && blocks.length <= level.par;
    var reason = '';
    if (!pass) {
      if (!blocks || !blocks.length) reason = 'Add a rule above, then press Run Track!';
      else if (bumps > 0) reason = firstBumpReason;
      else if (!speedOk) reason = 'Use "Set running speed" and pick ' + optLabel(SPEEDS, level.reqSpeed) + '!';
      else if (!sparkOk) reason = 'Add "Every 4th beat → Sparkle" to light up every 4th beat!';
    }
    return {
      pass: pass, bonusStar: bonusStar, blocks: blocks ? blocks.length : 0, speed: speed, cleared: cleared,
      bumps: bumps, sparkles: sparkles, repeatBonus: repeatBonus,
      reason: reason, events: events,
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
      verifyAllLevels: verifyAllLevels
    };
    if (typeof window === 'undefined') return;
  }

  // --- Browser / Phaser 3 Studio ---
  var LB_KEY = 'thinkaLeaderboard_rhythmrunner';
  var REPORT_KEY = 'thinkaReport_rhythmrunner';

  var state = {
    levelIdx: 0,
    blocks: [],
    beatPos: 0,
    running: false,
    runnerPose: 'run', // 'run' | 'jump' | 'duck' | 'super_hop' | 'dash' | 'double_jump'
    wobble: 0,
    speed: 'chill',
    sparkles: [],
    lastResult: null,
    playTimer: null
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
      // Best so far: a later win with more blocks never lowers a '2' (bonus).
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
        summary: 'Rhythm Runner: ' + done + '/' + LEVELS.length + ' reactive beat-runner courses completed.'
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
      window.ThinkaBlocks.register({ palette: "#rrPalette", program: "#rrWorkspace", getList: function() { return state.blocks; }, render: renderWorkspace });
    }
    var ws = $('rrWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (!state.blocks.length) {
      var emp = document.createElement('div');
      emp.className = 'rr-empty tt-empty';
      emp.textContent = 'Tap a rule above to add Step 1 for Thinka Runner.';
      ws.appendChild(emp);
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      return;
    }
    state.blocks.forEach(function(b, idx) {
      var row = document.createElement('div');
      var cls = b.type === 'when' ? 'when' : (b.type === 'double_hurdle' ? 'combo' : (b.type === 'speed' ? 'speed' : 'beat'));
      row.className = 'rr-block rr-block--' + cls;
      if (root.ThinkaTutorial && root.ThinkaTutorial.tagRow) root.ThinkaTutorial.tagRow(row, b);

      if (b.type === 'when') {
        row.appendChild(document.createTextNode('When'));
        row.appendChild(makeSelect(HAZARDS, b.hazard, function(v) { b.hazard = v; }));
        row.appendChild(document.createTextNode('ahead →'));
        row.appendChild(makeSelect(ACTIONS, b.action, function(v) { b.action = v; }));
      } else if (b.type === 'double_hurdle') {
        row.appendChild(document.createTextNode('2 hurdles in a row → Double jump'));
      } else if (b.type === 'on_beat4') {
        row.appendChild(document.createTextNode('Every 4th beat → Sparkle'));
      } else if (b.type === 'speed') {
        row.appendChild(document.createTextNode('Set running speed:'));
        row.appendChild(makeSelect(SPEEDS, b.speed, function(v) { b.speed = v; }));
      } else if (b.type === 'repeat') {
        row.appendChild(document.createTextNode('Repeat'));
        var inp = document.createElement('input');
        inp.type = 'number'; inp.min = '1'; inp.max = '8'; inp.value = String(b.count || 2);
        inp.addEventListener('change', function() { b.count = clamp(Number(inp.value) || 1, 1, 8); });
        row.appendChild(inp);
        row.appendChild(document.createTextNode('times'));
        row.appendChild(makeSelect(ACTIONS, b.action || 'jump', function(v) { b.action = v; }));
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

  // Level 1 guided tutorial: When hurdle ahead -> Jump, Run.
  // "New block!" / "New rule!" explainers: a new thing on the track, or a new block.
  var WHEN = '#14B8A6', COMBO = '#FF5A1F', BEAT = '#FFC233', SPEED = '#8B6CF6';
  function chip(k) { return '#rrPalette [data-add="' + k + '"]'; }
  function whenRule(n, thing, move, icon, tip) {
    return {badge: 'New rule!', icon: icon, title: 'New on the track: ' + thing,
      diagram: [{b: 'When ' + thing + ' ahead → ' + move, c: WHEN}, '=', tip],
      target: chip('when'), tip: 'Add a When block, then pick “' + thing + '”'};
  }
  var MECHANICS = {
    2: whenRule(2, 'low drone', 'Duck', 'run', 'slide under it!'),
    3: {badge: 'New rule!', icon: 'jump', title: 'Two rules at once',
        diagram: [{b: 'hurdle → Jump', c: WHEN}, '+', {b: 'low drone → Duck', c: WHEN}, '= 2 rules, both work!'],
        target: chip('when'), tip: 'Add 2 When blocks!'},
    4: whenRule(4, 'gold coin', 'Super hop', 'star', 'hop up high and grab it!'),
    5: whenRule(5, 'turbo pad', 'Dash', 'speed', 'zoom over it!'),
    6: whenRule(6, 'gap', 'Super hop', 'jump', 'leap over the gap!'),
    7: {badge: 'New rule!', icon: 'jump', title: 'Fix It: the moves are swapped',
        diagram: [{b: 'hurdle → Duck', c: WHEN}, '→', {b: 'hurdle → Jump', c: WHEN}, '·', {b: 'drone → Duck', c: WHEN}],
        target: '#rrWorkspace > .rr-block:first-child select:nth-of-type(2)', tip: 'Swap this move!'},
    8: {badge: 'New block!', icon: 'jump', title: '2 hurdles in a row',
        diagram: [{b: '2 hurdles in a row → Double jump', c: COMBO}, '=', 'one big jump over both!'],
        target: chip('double_hurdle'), tip: 'Tap “2 hurdles in a row”!'},
    9: {badge: 'New block!', icon: 'spark', title: 'Every 4th beat',
        diagram: [{b: 'Every 4th beat → Sparkle', c: BEAT}, '=', '1, 2, 3,', {i: 'spark'}, '1, 2, 3,', {i: 'spark'}],
        target: chip('on_beat4'), tip: 'Tap “Every 4th beat”!'},
    11: {badge: 'New block!', icon: 'speed', title: 'Set running speed',
        diagram: [{b: 'Set running speed: medium (groove)', c: SPEED}, '=', 'run faster to the beat!'],
        target: chip('speed'), tip: 'Tap “Set running speed”!'}
  };

  function nudgeFor(lv, res) {
    var fb = res.firstBump;
    if (fb) {
      var thing = fb.kind === 'double_hurdle' ? '2 hurdles in a row' : optLabel(HAZARDS, fb.kind);
      var move = fb.kind === 'double_hurdle' ? 'Double jump' : optLabel(ACTIONS, EXPECTED_ACTION[fb.kind]);
      return {message: 'Bump! The runner hit a ' + thing + ' on beat ' + fb.beat + '.',
              tip: fb.kind === 'double_hurdle' ? 'Add “2 hurdles in a row → Double jump”.' :
                (fb.had ? 'Change that rule to: ' + thing + ' → ' + move + '.' : 'Add “When ' + thing + ' ahead → ' + move + '”.')};
    }
    if (!res.speedOk) {
      return {message: 'Almost there! This track needs a different running speed.',
              tip: 'Add “Set running speed” and pick ' + optLabel(SPEEDS, lv.reqSpeed) + '.'};
    }
    if (!res.sparkOk) {
      return {message: 'No sparkle on every 4th beat yet.', tip: 'Add “Every 4th beat → Sparkle”.'};
    }
    return {message: 'Add a rule, then press Run Track!', tip: 'Tap a When block above.'};
  }

  /** At the end of the run: nudge on a miss, or the win card. */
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
      cheer: last ? 'You beat every course! Champion runner!' : 'Sharp! You cleared Course ' + lv.id + '!',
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
        {say: 'Hurdles are coming! Tap “When hurdle ahead → Jump”.', cue: 'Hurdles ahead! Add a jump',
         target: '#rrPalette [data-add="when"]',
         done: function() { var b = state.blocks[0]; return !!b && b.type === 'when'; }}
      ],
      detour: function() {
        var extra = T.firstExtra(state.blocks, ['when']);
        if (extra >= 0) {
          return {say: 'Oops! One rule is enough here. Tap × to take the extra one away.',
                  target: function() { var r = rows()[extra]; return r && r.querySelector('.rr-rm'); }};
        }
        var b = state.blocks[0];
        if (b && b.hazard !== 'hurdle') {
          return {say: 'This track has hurdles. Pick “hurdle” in your rule.', badge: 'Pick hurdle',
                  action: 'choose', want: 'hurdle',
                  target: function() { var r = rows()[0]; return r && r.querySelectorAll('select')[0]; }};
        }
        if (b && b.action !== 'jump') {
          return {say: 'Thinka Runner must jump over hurdles. Pick “Jump”.', badge: 'Pick Jump',
                  action: 'choose', want: 'jump',
                  target: function() { var r = rows()[0]; return r && r.querySelectorAll('select')[1]; }};
        }
        return null;
      },
      run: {target: '#rrRunBtn', say: 'Awesome! Now press Run Track to watch Thinka Runner jump!', cue: 'Run it and watch the jumps!'},
      next: {target: '#rrNextBtn', place: 'right', say: '🎉 You did it! All 3 hurdles cleared. Tap Next Course when you are ready.'}
    });
  }

  function addBlock(kind) {
    if (kind === 'when') state.blocks.push({ type: 'when', hazard: 'hurdle', action: 'jump' });
    else if (kind === 'double_hurdle') state.blocks.push({ type: 'double_hurdle' });
    else if (kind === 'on_beat4') state.blocks.push({ type: 'on_beat4' });
    else if (kind === 'speed') state.blocks.push({ type: 'speed', speed: 'groove' });
    else if (kind === 'repeat') state.blocks.push({ type: 'repeat', count: 2, action: 'jump' });
    renderWorkspace();
  }

  function stopRun() {
    if (state.playTimer) { clearInterval(state.playTimer); state.playTimer = null; }
    state.running = false;
  }

  
  var PALETTE_BY_LEVEL = {"1":["when"],"2":["when"],"3":["when"],"4":["when"],"5":["when"],"6":["when"],"7":["when"],"8":["when","double_hurdle"],"9":["when","double_hurdle","on_beat4"],"10":["when","double_hurdle","on_beat4"],"11":null,"12":null};
  function updatePaletteForLevel(levelId) {
    var pal = $('rrPalette');
    if (!pal) return;
    var allowed = levelId == null ? null : PALETTE_BY_LEVEL[levelId];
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
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#rrPanel', desc: '#rrLevelDesc', id: 'rhythmrunner'});
    if ($('rrPar')) $('rrPar').textContent = 'Target: ' + lv.par + (lv.par === 1 ? ' block' : ' blocks');
    updatePaletteForLevel(lv.id);
    renderLevels();
    renderWorkspace();
    setFeedback('Add rules, then press Run Track to run to the beat!', '');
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

    // Play a quick beat-synced visual sprint & immediately commit deterministic result
    if (res.pass) {
      saveProgress(lv.id, res.bonusStar);
      renderLevels();
      if (root.ThinkaSynth) {
        root.ThinkaSynth.kick(null, 0.5);
        root.ThinkaSynth.marimba(null, 'G5', 0.35);
      }
      setFeedback('Sharp! Course ' + lv.id + ' cleared on the beat!', 'pass');
      if ($('rrNextBtn') && state.levelIdx < LEVELS.length - 1) $('rrNextBtn').hidden = false;
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
    } else {
      state.wobble = 26;
      if (root.ThinkaSynth) root.ThinkaSynth.soccerBounce();
      setFeedback(res.reason, 'retry');
    }

    var idx = 0;
    var stepMs = res.speed === 'turbo' ? 140 : (res.speed === 'groove' ? 175 : 210);
    state.playTimer = setInterval(function() {
      if (idx >= res.events.length) {
        stopRun();
        state.runnerPose = 'run';
        finishRun(lv, res, runIdx);
        return;
      }
      var ev = res.events[idx++];
      // Light up the rule that handles this beat (nothing on an empty beat).
      if (root.ThinkaTutorial && root.ThinkaTutorial.setRunningStep) root.ThinkaTutorial.setRunningStep(ev.block || null, '#rrWorkspace');
      state.beatPos = ev.beat;
      state.runnerPose = ev.action || 'run';
      if (root.ThinkaSynth) {
        if (ev.beat % 2 === 1) root.ThinkaSynth.kick(null, 0.35);
        else root.ThinkaSynth.hihat(null, 0.18, false);
        if (ev.sparkle) root.ThinkaSynth.clap(null, 0.28);
      }
      if (ev.sparkle) {
        for (var s = 0; s < 6; s++) {
          state.sparkles.push({ x: 310 + Math.random() * 60, y: 460 + (Math.random() - 0.5) * 60, vx: -2 - Math.random() * 3, vy: -1 - Math.random() * 2, life: 1, col: [0xFFC233, 0xFF5A1F, 0x14B8A6][s % 3] });
        }
      }
      if (ev.item && !ev.ok) state.wobble = 20;
    }, stepMs);

    return res;
  }

  function mountStage() {
    var container = $('rrStage');
    if (!container || !root.ThinkaPhaser) return;
    root.ThinkaPhaser.load(function(Phaser) {
      if (!Phaser) {
        container.innerHTML = '<div class="rr-fallback">This game needs a newer browser.</div>';
        return;
      }
      var scene = {
        key: 'RhythmRunnerScene',
        create: function() {
          this.g = this.add.graphics();
          this.t = 0;
          this.titleTxt = this.add.text(36, 20, 'THINKA SUNSET TRACK · RHYTHM RUNNER', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '24px', fontStyle: 'bold', color: '#FBF6EC'
          });
          this.beatTxt = this.add.text(1330, 22, 'Beat 0 of 12 · slow', {
            fontFamily: '"Andika", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#FFC233'
          }).setOrigin(1, 0);
        },
        update: function() {
          this.t += 0.08;
          var g = this.g;
          var lv = LEVELS[state.levelIdx];
          g.clear();

          // Vibrant South African sunset sky
          g.fillStyle(0x241C35, 1);
          g.fillRect(0, 0, 1366, 768);
          g.fillStyle(0x3D2652, 1);
          g.fillRect(0, 120, 1366, 260);
          g.fillStyle(0xFF5A1F, 0.28);
          g.fillRect(0, 320, 1366, 220);

          // Glowing sunset sun
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(1040, 290, 92);
          g.fillStyle(0xFF5A1F, 0.45);
          g.fillCircle(1040, 290, 118);

          // Table Mountain + Jozi skyline silhouette
          g.fillStyle(0x2F2247, 1);
          g.fillTriangle(40, 520, 180, 360, 480, 360);
          g.fillRect(180, 360, 300, 160);
          g.fillTriangle(480, 360, 620, 520, 480, 520);
          // City towers
          var bldgs = [
            { x: 660, w: 60, h: 150 }, { x: 740, w: 80, h: 210 },
            { x: 840, w: 55, h: 130 }, { x: 920, w: 70, h: 185 },
            { x: 1150, w: 65, h: 165 }, { x: 1235, w: 80, h: 195 }
          ];
          for (var bi = 0; bi < bldgs.length; bi++) {
            var b = bldgs[bi];
            g.fillStyle(0x1E1630, 1);
            g.fillRect(b.x, 520 - b.h, b.w, b.h);
            g.fillStyle(0xFFC233, 0.65);
            for (var wy = 520 - b.h + 18; wy < 500; wy += 26) {
              g.fillRect(b.x + 12, wy, 10, 12);
              g.fillRect(b.x + b.w - 22, wy, 10, 12);
            }
          }

          // Pulsing soundwave equalizer bars in sky
          for (var eq = 0; eq < 24; eq++) {
            var eqH = 18 + Math.abs(Math.sin(this.t * 1.4 + eq * 0.55)) * 54;
            g.fillStyle(eq % 3 === 0 ? 0x14B8A6 : (eq % 3 === 1 ? 0xFFC233 : 0x8B6CF6), 0.35);
            g.fillRoundedRect(40 + eq * 54, 150 - eqH / 2, 26, eqH, 6);
          }

          // Track deck & beat lane
          g.fillStyle(0xFBF6EC, 1);
          g.fillRect(0, 520, 1366, 248);
          g.fillStyle(0x241C35, 1);
          g.fillRect(0, 520, 1366, 10);

          // Beat markers along track
          var pxPerBeat = 150;
          var runnerX = 280;
          var scrollX = state.beatPos * pxPerBeat;

          for (var bt = 1; bt <= lv.beats; bt++) {
            var bx = runnerX + (bt - state.beatPos) * pxPerBeat;
            if (bx < -80 || bx > 1440) continue;
            var is4 = (bt % 4 === 0);
            g.fillStyle(is4 ? 0xFFC233 : 0x14B8A6, is4 ? 0.9 : 0.45);
            g.fillRoundedRect(bx - 16, 548, 32, 14, 6);
          }

          // Track items (hurdles, drones, gaps, coins, turbo pads, double hurdles)
          for (var ti = 0; ti < lv.track.length; ti++) {
            var it = lv.track[ti];
            var ix = runnerX + (it.beat - state.beatPos) * pxPerBeat;
            if (ix < -100 || ix > 1460) continue;
            if (it.kind === 'hurdle') {
              g.fillStyle(0xFF5A1F, 1);
              g.fillRoundedRect(ix - 14, 444, 28, 76, 6);
              g.lineStyle(3, 0x241C35, 1);
              g.strokeRoundedRect(ix - 14, 444, 28, 76, 6);
              g.fillStyle(0xFBF6EC, 1);
              g.fillRect(ix - 14, 456, 28, 12);
            } else if (it.kind === 'double_hurdle') {
              for (var dh = -22; dh <= 18; dh += 40) {
                g.fillStyle(0xFF5A1F, 1);
                g.fillRoundedRect(ix + dh - 12, 438, 24, 82, 6);
                g.lineStyle(3, 0x241C35, 1);
                g.strokeRoundedRect(ix + dh - 12, 438, 24, 82, 6);
              }
            } else if (it.kind === 'drone') {
              g.fillStyle(0x8B6CF6, 1);
              g.fillRoundedRect(ix - 28, 398, 56, 32, 12);
              g.lineStyle(3, 0x241C35, 1);
              g.strokeRoundedRect(ix - 28, 398, 56, 32, 12);
              g.fillStyle(0xFFC233, 1);
              g.fillCircle(ix - 10, 414, 6);
              g.fillCircle(ix + 10, 414, 6);
            } else if (it.kind === 'gap') {
              g.fillStyle(0x241C35, 1);
              g.fillRect(ix - 38, 520, 76, 248);
              g.fillStyle(0x8B6CF6, 0.5);
              g.fillRect(ix - 38, 520, 76, 14);
            } else if (it.kind === 'coin') {
              var cy = 365 + Math.sin(this.t * 2 + ti) * 8;
              g.fillStyle(0xFFC233, 1);
              g.fillCircle(ix, cy, 22);
              g.lineStyle(3, 0x241C35, 1);
              g.strokeCircle(ix, cy, 22);
              g.fillStyle(0xFF5A1F, 1);
              g.fillCircle(ix, cy, 8);
            } else if (it.kind === 'turbo') {
              g.fillStyle(0x14B8A6, 1);
              g.fillRoundedRect(ix - 36, 510, 72, 18, 6);
              g.lineStyle(2.5, 0x241C35, 1);
              g.strokeRoundedRect(ix - 36, 510, 72, 18, 6);
              g.fillStyle(0xFFC233, 1);
              g.fillTriangle(ix - 10, 514, ix + 16, 519, ix - 10, 524);
            }
          }

          // Animated Thinka Runner Bot
          if (state.wobble > 0) state.wobble--;
          var wobX = state.wobble > 0 ? Math.sin(state.wobble * 1.3) * 12 : 0;
          var rx = runnerX + wobX;
          var pose = state.runnerPose;
          var ry = pose === 'super_hop' || pose === 'double_jump' ? 372 :
                   pose === 'jump' ? 408 :
                   pose === 'duck' ? 486 : 458 + Math.abs(Math.sin(this.t * 3.5)) * -8;
          var bodyH = pose === 'duck' ? 34 : 52;

          // Speed lines
          g.lineStyle(4, 0xFFC233, 0.7);
          g.lineBetween(rx - 70, ry + 8, rx - 34, ry + 8);
          g.lineStyle(4, 0xFF5A1F, 0.7);
          g.lineBetween(rx - 86, ry + 24, rx - 40, ry + 24);

          // Runner legs
          var legSwing = Math.sin(this.t * 5) * 18;
          g.lineStyle(8, 0x241C35, 1);
          g.lineBetween(rx - 6, ry + bodyH / 2, rx - 14 - legSwing, ry + bodyH / 2 + 26);
          g.lineBetween(rx + 6, ry + bodyH / 2, rx + 14 + legSwing, ry + bodyH / 2 + 26);

          // Runner body (jacaranda tint when wobbling)
          g.fillStyle(state.wobble > 0 ? 0x8B6CF6 : 0xFF5A1F, 1);
          g.fillRoundedRect(rx - 28, ry - bodyH / 2, 56, bodyH, 16);
          g.lineStyle(4, 0x241C35, 1);
          g.strokeRoundedRect(rx - 28, ry - bodyH / 2, 56, bodyH, 16);

          // Headphones & glowing visor
          g.fillStyle(0x14B8A6, 1);
          g.fillCircle(rx - 24, ry - 4, 10);
          g.strokeCircle(rx - 24, ry - 4, 10);
          g.fillStyle(0xFBF6EC, 1);
          g.fillRoundedRect(rx - 2, ry - 14, 24, 16, 6);
          g.fillStyle(0x241C35, 1);
          g.fillCircle(rx + 14, ry - 6, 4.5);

          // Sparkles
          for (var sp = state.sparkles.length - 1; sp >= 0; sp--) {
            var s = state.sparkles[sp];
            s.x += s.vx; s.y += s.vy; s.life -= 0.03;
            if (s.life <= 0) state.sparkles.splice(sp, 1);
            else {
              g.fillStyle(s.col, s.life);
              g.fillCircle(s.x, s.y, 8 * s.life);
            }
          }

          this.beatTxt.setText('Beat ' + state.beatPos + ' of ' + lv.beats + ' · ' + optLabel(SPEEDS, state.speed).split(' ')[0]);
        }
      };

      root.ThinkaPhaser.mount(container, {
        width: 1366,
        height: 768,
        backgroundColor: '#241C35',
        scene: scene
      });
    });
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
    if ($('rrHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      // Three-step hints (Cycle 5): question, idea, small nudge; never the answer.
      root.ThinkaTutorial.hintButton({button: '#rrHintBtn', glowFor: chip,
        level: function() { return LEVELS[state.levelIdx].id; },
        hints: function() { return LEVELS[state.levelIdx].hints; }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#rrHintBtn',
        level: function() { return LEVELS[state.levelIdx].id; },
        howTo: {title: 'How to play Rhythm Runner', steps: [
          {icon: '👆', text: 'Tap a block to add a “when … do” rule.'},
          {icon: '🏃', text: 'Thinka Runner checks the rules at every step.'},
          {icon: '▶️', text: 'Press Run Track and watch the run!'}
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
    getState: function() { return state; }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
      wireUI();
      selectLevel(0);
      mountTutorial();
      mountStage();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
