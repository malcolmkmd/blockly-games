/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Pixel Pet Lab — deterministic virtual robot pet coding game (Grades 3–7).
 * Teaches variables (hunger, energy, happy, clean), conditionals, events, and loops.
 * 100% offline Phaser 3 Canvas 2D + ThinkaSynth audio.
 */
(function(root) {
  'use strict';

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  var ACTIONS = ['feed', 'recharge', 'play', 'wash', 'dance'];
  var STATS = ['hunger', 'energy', 'happy', 'clean'];
  var STAT_LABEL = { hunger: 'Tummy', energy: 'Battery', happy: 'Happy', clean: 'Clean' };
  var EVENTS = ['petted', 'sleepy', 'hungry'];
  var EVENT_LABEL = { petted: 'petted', sleepy: 'sleepy', hungry: 'hungry' };

  function tummyOf(hunger) { return clamp(100 - (Number(hunger) || 0), 0, 100); }

  var ACTION_LABELS = {
    feed: 'Feed pet',
    recharge: 'Charge battery',
    play: 'Play with pet',
    wash: 'Give a bath',
    dance: 'Dance'
  };

  function applyAction(stats, act, log) {
    if (!act || act === 'none') return;
    if (act === 'feed') {
      stats.hunger = clamp(stats.hunger - 35, 0, 100);
      stats.happy = clamp(stats.happy + 5, 0, 100);
    } else if (act === 'recharge') {
      stats.energy = clamp(stats.energy + 40, 0, 100);
    } else if (act === 'play') {
      stats.happy = clamp(stats.happy + 35, 0, 100);
      stats.energy = clamp(stats.energy - 8, 0, 100);
      stats.clean = clamp(stats.clean - 5, 0, 100);
    } else if (act === 'wash') {
      stats.clean = clamp(stats.clean + 40, 0, 100);
      stats.happy = clamp(stats.happy + 8, 0, 100);
    } else if (act === 'dance') {
      stats.happy = clamp(stats.happy + 25, 0, 100);
      stats.energy = clamp(stats.energy - 5, 0, 100);
    }
    if (log) log.push(act);
  }

  var LEVELS = [
    {
      id: 1,
      title: 'Feed Your Pixel Pet',
      mission: ['🍎', 'Feed Pixel a yummy snack'],
      desc: 'Pixel is very hungry! Feed Pixel so the tummy meter fills up.',
      hints: [
        'Look at the tummy meter. Is it empty or full?',
        'Pixel is hungry. A food block can help.',
        {say: 'Look for the food block. It glows now!', glow: 'feed'}
      ],
      ticks: 1,
      par: 1,
      init: { hunger: 80, energy: 75, happy: 65, clean: 80 },
      drift: { hunger: 0, energy: 0, happy: 0, clean: 0 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 45; },
      failMsg: 'Pixel is still hungry! Add "Feed pet" to fill the tummy.',
      solution: [{ type: 'action', action: 'feed' }]
    },
    {
      id: 2,
      title: 'Dinner and Bubble Bath',
      mission: ['🛁', 'Feed Pixel and give a bath'],
      desc: 'Pixel is hungry and muddy. Feed Pixel and give a bath so the tummy and clean meters look happy.',
      hints: [
        'Pixel is hungry and muddy. Which 2 meters need help?',
        'Each job block fixes one meter. You need two jobs.',
        {say: 'Start with food. What helps a muddy pet?', glow: 'feed'}
      ],
      ticks: 1,
      par: 2,
      init: { hunger: 75, energy: 80, happy: 60, clean: 25 },
      drift: { hunger: 0, energy: 0, happy: 0, clean: 0 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 45 && st.clean >= 60; },
      failMsg: 'Almost! Pixel needs both "Feed pet" and "Give a bath".',
      solution: [{ type: 'action', action: 'feed' }, { type: 'action', action: 'wash' }]
    },
    {
      id: 3,
      title: 'Joy Booster',
      mission: ['🎾', 'Play until Pixel is happy'],
      desc: 'Pixel feels bored. Play until the happy meter is full. Try playing, or use a repeat!',
      hints: [
        'The happy meter is low. How can it fill up?',
        'A Repeat block can do one job more than once.',
        {say: 'Playing makes Pixel happy. How many plays?', glow: 'repeat'}
      ],
      ticks: 1,
      par: 1,
      init: { hunger: 25, energy: 85, happy: 30, clean: 80 },
      drift: { hunger: 0, energy: 0, happy: 0, clean: 0 },
      pettedTicks: [],
      check: function(st) { return st.happy >= 80; },
      failMsg: 'Happy is under 80. Try "Repeat 2 times → Play with pet"!',
      solution: [{ type: 'repeat', count: 2, action: 'play' }]
    },
    {
      id: 4,
      title: 'Auto-Feeder Rule',
      mission: ['🍎', 'Add a rule to feed when hungry'],
      desc: 'For 6 hours, the tummy gets emptier. Add a rule: if the tummy is low, feed pet, so Pixel stays nicely full.',
      hints: [
        'Which meter keeps going down every hour?',
        'An If block checks a meter, then does a job only when it is needed.',
        {say: 'Use “If… otherwise…” and pick Tummy. When should Pixel eat?', glow: 'if'}
      ],
      ticks: 6,
      par: 1,
      init: { hunger: 50, energy: 80, happy: 70, clean: 80 },
      drift: { hunger: 14, energy: -2, happy: -2, clean: -2 },
      pettedTicks: [],
      check: function(st, meta) { return st.hunger <= 60 && meta.actions.filter(function(a){return a==='feed';}).length >= 2; },
      failMsg: 'The tummy got too empty! Add "If Tummy is less than 40, Feed pet".',
      solution: [{ type: 'if', stat: 'hunger', op: '>', value: 60, thenAction: 'feed', elseAction: 'none' }]
    },
    {
      id: 5,
      title: 'Keep Pixel Charged',
      mission: ['🔋', 'Keep Pixel charged and awake'],
      desc: 'For 6 hours, the battery goes down every hour. Keep Pixel charged, and never let the battery reach empty.',
      hints: [
        'Energy goes down every hour. When should Pixel charge?',
        'An If block can watch the energy bar for you.',
        {say: 'Pick energy and “is less than”. Try a number, then watch.', glow: 'if'}
      ],
      ticks: 6,
      par: 1,
      init: { hunger: 25, energy: 40, happy: 75, clean: 80 },
      drift: { hunger: 4, energy: -12, happy: -2, clean: -1 },
      pettedTicks: [],
      check: function(st, meta) { return st.energy >= 40 && meta.minEnergy > 0; },
      failMsg: 'Pixel ran low on battery! Add "If energy is less than 35, Charge battery".',
      solution: [{ type: 'if', stat: 'energy', op: '<', value: 35, thenAction: 'recharge', elseAction: 'none' }]
    },
    {
      id: 6,
      title: 'Food First, Then Fun',
      mission: ['🍎', 'Feed if hungry, otherwise play'],
      desc: 'For 6 hours, the tummy empties and happy drops. Use ONE "If… otherwise…" block: if the tummy is low, feed pet, otherwise play!',
      hints: [
        'When should Pixel eat? What should happen the rest of the time?',
        'One “If… otherwise…” block can do two jobs.',
        {say: 'Check Tummy in the If part. What makes Pixel happy?', glow: 'if'}
      ],
      ticks: 6,
      par: 1,
      init: { hunger: 60, energy: 90, happy: 45, clean: 85 },
      drift: { hunger: 12, energy: -3, happy: -10, clean: -2 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 55 && st.happy >= 55; },
      failMsg: 'Look after both meters! Try "If Tummy is less than 50, Feed pet, otherwise Play with pet".',
      solution: [{ type: 'if', stat: 'hunger', op: '>', value: 50, thenAction: 'feed', elseAction: 'play' }]
    },
    {
      id: 7,
      title: 'A Routine Every 2 Hours',
      mission: ['⏰', 'Feed and bath every 2 hours'],
      desc: 'For 8 hours, the tummy empties and Pixel gets muddy. Feed Pixel and give a bath every 2 hours!',
      hints: [
        'Which two meters change every hour?',
        'An “Every few hours…” block does a job again and again.',
        {say: 'Use “Every few hours…” for food first. Then think about clean.', glow: 'every'}
      ],
      ticks: 8,
      par: 2,
      init: { hunger: 30, energy: 85, happy: 70, clean: 70 },
      drift: { hunger: 9, energy: -2, happy: -2, clean: -8 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 45 && st.clean >= 55; },
      failMsg: 'Set up a routine: "Every 2 hours → Feed pet" and "Every 2 hours → Give a bath".',
      solution: [
        { type: 'every', n: 2, action: 'feed' },
        { type: 'every', n: 2, action: 'wash' }
      ]
    },
    {
      id: 8,
      title: 'Fix It: Back-to-Front Rule',
      mission: ['🔧', 'Fix the back-to-front charge rule'],
      desc: 'Oops! Someone wrote "If battery is more than 80, Charge battery". That is back to front! Fix it so Pixel stays charged and the tummy stays full.',
      hints: [
        'Read the rule out loud. Does it make sense?',
        'Pixel should charge when energy is low, not when it is high.',
        'Change “is more than” in the energy rule. Hunger needs a rule too.'
      ],
      ticks: 6,
      par: 2,
      init: { hunger: 55, energy: 35, happy: 75, clean: 80 },
      drift: { hunger: 11, energy: -10, happy: -2, clean: -1 },
      pettedTicks: [],
      starter: [
        { type: 'if', stat: 'energy', op: '>', value: 80, thenAction: 'recharge', elseAction: 'none' },
        { type: 'if', stat: 'hunger', op: '>', value: 55, thenAction: 'feed', elseAction: 'none' }
      ],
      check: function(st) { return st.energy >= 50 && st.hunger <= 55; },
      failMsg: 'Check the first rule! Pixel should charge when energy is LESS than 50.',
      solution: [
        { type: 'if', stat: 'energy', op: '<', value: 50, thenAction: 'recharge', elseAction: 'none' },
        { type: 'if', stat: 'hunger', op: '>', value: 55, thenAction: 'feed', elseAction: 'none' }
      ]
    },
    {
      id: 9,
      title: 'When You Pet Pixel',
      mission: ['💃', 'Make Pixel dance when petted'],
      desc: 'You will pet Pixel in hour 2 and hour 4! Add "When petted → Dance" and fill the happy meter.',
      hints: [
        'Dancing helps. Is it enough to reach 85?',
        'Dancing is not enough on its own. Another block can push a bar up.',
        {say: 'Look at “Change a bar by…”. Which bar should go up?', glow: 'change'}
      ],
      ticks: 4,
      par: 2,
      init: { hunger: 25, energy: 80, happy: 30, clean: 80 },
      drift: { hunger: 3, energy: -2, happy: -4, clean: -1 },
      pettedTicks: [2, 4],
      check: function(st, meta) { return st.happy >= 85 && meta.eventHits >= 2; },
      failMsg: 'Make Pixel dance when petted with "When petted → Dance", and get happy to 85 or more!',
      solution: [
        { type: 'when', event: 'petted', action: 'dance' },
        { type: 'change', stat: 'happy', delta: 20 }
      ]
    },
    {
      id: 10,
      title: 'Three Bars to Watch',
      mission: ['📊', 'Keep all three meters healthy'],
      desc: 'For 8 hours, tummy, clean and battery all change! Keep the tummy full, Pixel clean, and the battery charged.',
      hints: [
        'Which three meters change in these 8 hours?',
        'Each bar can have its own If rule.',
        {say: 'Start with a rule for Tummy. Then do the same for the others.', glow: 'if'}
      ],
      ticks: 8,
      par: 3,
      init: { hunger: 60, energy: 45, happy: 70, clean: 40 },
      drift: { hunger: 11, energy: -9, happy: -2, clean: -9 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 45 && st.clean >= 60 && st.energy >= 60; },
      failMsg: 'One meter slipped! Add a rule for Tummy, Clean and Battery.',
      solution: [
        { type: 'if', stat: 'hunger', op: '>', value: 45, thenAction: 'feed', elseAction: 'none' },
        { type: 'if', stat: 'clean', op: '<', value: 60, thenAction: 'wash', elseAction: 'none' },
        { type: 'if', stat: 'energy', op: '<', value: 60, thenAction: 'recharge', elseAction: 'none' }
      ]
    },
    {
      id: 11,
      title: 'Healthy for 12 Hours',
      mission: ['💚', 'Keep all 4 meters healthy'],
      desc: 'Keep ALL 4 meters healthy for 12 hours: a full tummy, and charged, happy and clean.',
      hints: [
        'There are 4 meters now. Which ones need looking after?',
        'Give every bar its own If rule, with a safe number.',
        {say: 'Start with Tummy: feed Pixel when it gets too low.', glow: 'if'}
      ],
      ticks: 12,
      par: 4,
      init: { hunger: 45, energy: 55, happy: 55, clean: 55 },
      drift: { hunger: 9, energy: -8, happy: -8, clean: -8 },
      pettedTicks: [6],
      check: function(st) { return st.hunger <= 50 && st.energy >= 50 && st.happy >= 50 && st.clean >= 50; },
      failMsg: 'Keep all 4 meters healthy! Add a rule for Tummy, Battery, Happy and Clean.',
      solution: [
        { type: 'if', stat: 'hunger', op: '>', value: 45, thenAction: 'feed', elseAction: 'none' },
        { type: 'if', stat: 'energy', op: '<', value: 55, thenAction: 'recharge', elseAction: 'none' },
        { type: 'if', stat: 'happy', op: '<', value: 55, thenAction: 'play', elseAction: 'none' },
        { type: 'if', stat: 'clean', op: '<', value: 55, thenAction: 'wash', elseAction: 'none' }
      ]
    },
    {
      id: 12,
      title: 'Master Pet Keeper',
      mission: ['🏆', 'Keep Pixel happy for 12 hours'],
      desc: '12 hours, and you will pet Pixel in hour 4 and hour 8! Keep the tummy full and the other meters healthy. Try to use 4 blocks or fewer for 3 stars!',
      hints: [
        'Which meters need a rule? What happens when you pet Pixel?',
        'One “If… otherwise…” can look after two meters at once.',
        {say: 'Try: if the tummy is low, feed. Otherwise, play.', glow: 'if'}
      ],
      ticks: 12,
      par: 4,
      init: { hunger: 50, energy: 50, happy: 50, clean: 50 },
      drift: { hunger: 10, energy: -9, happy: -9, clean: -9 },
      pettedTicks: [4, 8],
      check: function(st, meta) {
        return st.hunger <= 45 && st.energy >= 55 && st.happy >= 55 && st.clean >= 55 && meta.eventHits >= 2;
      },
      failMsg: 'Almost a Master Keeper! Keep the tummy full, the other meters healthy, and dance when petted.',
      solution: [
        { type: 'if', stat: 'hunger', op: '>', value: 45, thenAction: 'feed', elseAction: 'play' },
        { type: 'if', stat: 'energy', op: '<', value: 55, thenAction: 'recharge', elseAction: 'none' },
        { type: 'if', stat: 'clean', op: '<', value: 55, thenAction: 'wash', elseAction: 'none' },
        { type: 'when', event: 'petted', action: 'dance' }
      ]
    }
  ];

  function evalTick(blocks, stats, tick, pettedNow, meta) {
    var tickActs = [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (!b) continue;
      var before = tickActs.length;
      evalRule(b);
      // Live highlight: the rules that did something, in order.
      if (meta && meta.ran && tickActs.length > before) meta.ran.push(b);
    }
    return tickActs;

    function evalRule(b) {
      if (b.type === 'action') {
        applyAction(stats, b.action, tickActs);
      } else if (b.type === 'set') {
        if (STATS.indexOf(b.stat) !== -1) {
          stats[b.stat] = clamp(Number(b.value) || 0, 0, 100);
          tickActs.push('var');
        }
      } else if (b.type === 'change') {
        if (STATS.indexOf(b.stat) !== -1) {
          stats[b.stat] = clamp(stats[b.stat] + (Number(b.delta) || 0), 0, 100);
          tickActs.push('var');
        }
      } else if (b.type === 'repeat') {
        var c = clamp(Number(b.count) || 1, 1, 6);
        for (var r = 0; r < c; r++) applyAction(stats, b.action, tickActs);
      } else if (b.type === 'every') {
        var n = clamp(Number(b.n) || 2, 1, 6);
        if (tick % n === 0) applyAction(stats, b.action, tickActs);
      } else if (b.type === 'if') {
        var v = stats[b.stat];
        var thr = Number(b.value) || 50;
        var cond = b.op === '<' ? (v < thr) : (v > thr);
        if (cond) applyAction(stats, b.thenAction, tickActs);
        else if (b.elseAction && b.elseAction !== 'none') applyAction(stats, b.elseAction, tickActs);
      } else if (b.type === 'when') {
        var fire = (b.event === 'petted' && pettedNow) ||
                   (b.event === 'sleepy' && stats.energy < 35) ||
                   (b.event === 'hungry' && stats.hunger > 65);
        if (fire) {
          applyAction(stats, b.action, tickActs);
          if (meta) meta.eventHits++;
        }
      }
    }
  }

  function simulateLevel(level, blocks) {
    var st = {
      hunger: level.init.hunger,
      energy: level.init.energy,
      happy: level.init.happy,
      clean: level.init.clean
    };
    var meta = { actions: [], eventHits: 0, minEnergy: st.energy, ran: [] };
    var history = [{ tick: 0, stats: Object.assign({}, st), acts: [], petted: false }];
    for (var t = 1; t <= level.ticks; t++) {
      st.hunger = clamp(st.hunger + level.drift.hunger, 0, 100);
      st.energy = clamp(st.energy + level.drift.energy, 0, 100);
      st.happy = clamp(st.happy + level.drift.happy, 0, 100);
      st.clean = clamp(st.clean + level.drift.clean, 0, 100);
      if (st.energy < meta.minEnergy) meta.minEnergy = st.energy;
      var pettedNow = (level.pettedTicks || []).indexOf(t) !== -1;
      var acts = evalTick(blocks || [], st, t, pettedNow, meta);
      for (var k = 0; k < acts.length; k++) meta.actions.push(acts[k]);
      if (st.energy < meta.minEnergy) meta.minEnergy = st.energy;
      history.push({ tick: t, stats: Object.assign({}, st), acts: acts, petted: pettedNow });
    }
    var pass = !!(blocks && blocks.length > 0 && level.check(st, meta));
    var bonusStar = pass && blocks.length <= level.par;
    return { pass: pass, bonusStar: bonusStar, blocks: blocks ? blocks.length : 0, finalStats: st, meta: meta, history: history, ran: meta.ran };
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lv) {
      var res = simulateLevel(lv, lv.solution);
      return { id: lv.id, title: lv.title, pass: res.pass, bonusStar: res.bonusStar, finalStats: res.finalStats };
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

  // --- Browser / Phaser 3 Studio ---
  var MY_PETS_KEY = 'thinkaMyPets_v1';
  var SHOWCASE_KEY = 'thinkaShowcase_pixelpet';
  var SHOWCASE_T1_KEY = 'thinkaShowcase_t1';
  var REPORT_KEY = 'thinkaReport_pixelpet';

  var COLOURS = {
    tidepool: 0x14B8A6,
    ember: 0xFF5A1F,
    sun: 0xFFC233,
    jacaranda: 0x8B6CF6,
    fynbos: 0x1FA463
  };

  var state = {
    mode: 'level', // 'level' | 'sandbox'
    levelIdx: 0,
    blocks: [],
    stats: { hunger: 80, energy: 75, happy: 65, clean: 80 },
    tick: 0,
    maxTicks: 1,
    petName: 'Pixel',
    petColour: 'tidepool',
    petEars: 'antenna',
    petAcc: 'bowtie',
    lastAction: '',
    actionTimer: 0,
    animTimer: null,
    bubbles: [],
    sparkles: [],
    blinkTimer: 0,
    wobble: 0,
    play: null,
    viewStats: null,
    meterFill: {}
  };

  function $(id) { return document.getElementById(id); }

  function cloneBlocks(arr) {
    return (arr || []).map(function(b) { return Object.assign({}, b); });
  }

  function setFeedback(msg, cls) {
    var el = $('ppFeedback');
    if (!el) return;
    el.textContent = msg;
    el.className = 'pp-feedback' + (cls ? ' ' + cls : '');
  }

  function saveLevelDone(id, bonus) {
    try {
      // Best so far: a later win with more blocks never lowers a '2' (bonus).
      if (bonus || localStorage.getItem('pixelpet' + id) !== '2') localStorage.setItem('pixelpet' + id, bonus ? '2' : '1');
    } catch (e) {}
    saveReport();
  }

  function countCompleted() {
    var n = 0;
    try {
      for (var i = 1; i <= LEVELS.length; i++) {
        if (localStorage.getItem('pixelpet' + i)) n++;
      }
    } catch (e) {}
    return n;
  }

  function saveReport() {
    try {
      var done = countCompleted();
      var report = {
        app: 'Pixel Pet Lab',
        levelsDone: done,
        totalLevels: LEVELS.length,
        petName: state.petName,
        updatedAt: new Date().toISOString(),
        summary: 'Pixel Pet Lab: ' + done + '/' + LEVELS.length + ' variable & state-rule missions completed.'
      };
      localStorage.setItem(REPORT_KEY, JSON.stringify(report));
    } catch (e) {}
  }

  function renderLevels() {
    var box = $('ppLevels');
    if (!box) return;
    box.innerHTML = '';
    for (var i = 0; i < LEVELS.length; i++) {
      (function(idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var done = false;
        try { done = !!localStorage.getItem('pixelpet' + LEVELS[idx].id); } catch (e) {}
        btn.className = 'pp-dot' + (state.mode === 'level' && state.levelIdx === idx ? ' active' : '') + (done ? ' done' : '');
        btn.textContent = String(LEVELS[idx].id);
        btn.title = 'Level ' + LEVELS[idx].id + ': ' + LEVELS[idx].title;
        btn.addEventListener('click', function() { selectLevel(idx); });
        box.appendChild(btn);
      })(i);
    }
  }

  function makeSelect(options, value, onChange) {
    var sel = document.createElement('select');
    for (var i = 0; i < options.length; i++) {
      var opt = document.createElement('option');
      var o = options[i];
      opt.value = typeof o === 'string' ? o : o.v;
      opt.textContent = typeof o === 'string' ? o : o.l;
      if (String(opt.value) === String(value)) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', function() { onChange(sel.value); });
    return sel;
  }

  function makeNum(value, min, max, onChange) {
    var inp = document.createElement('input');
    inp.type = 'number';
    inp.min = String(min);
    inp.max = String(max);
    inp.value = String(value);
    inp.addEventListener('change', function() { onChange(Number(inp.value) || 0); });
    return inp;
  }

  function actionOpts(includeNone) {
    var list = ACTIONS.map(function(a) { return { v: a, l: ACTION_LABELS[a] }; });
    if (includeNone) list.unshift({ v: 'none', l: 'do nothing' });
    return list;
  }

  function renderWorkspace() {
    if (window.ThinkaBlocks && !renderWorkspace._tbWired) {
      renderWorkspace._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#ppPalette", program: "#ppWorkspace", getList: function() { return state.blocks; }, render: renderWorkspace });
    }
    var ws = $('ppWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (!state.blocks.length) {
      var emp = document.createElement('div');
      emp.className = 'pp-empty tt-empty';
      emp.textContent = 'Tap a block above to add Step 1 for Pixel.';
      ws.appendChild(emp);
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      return;
    }
    state.blocks.forEach(function(b, idx) {
      var row = document.createElement('div');
      var cls = b.type === 'action' ? 'act' : (b.type === 'set' || b.type === 'change' ? 'var' : 'rule');
      row.className = 'pp-block pp-block--' + cls;
      if (root.ThinkaTutorial && root.ThinkaTutorial.tagRow) root.ThinkaTutorial.tagRow(row, b);

      var statOpts = STATS.map(function(s) { return { v: s, l: STAT_LABEL[s] }; });
      if (b.type === 'action') {
        row.appendChild(document.createTextNode(ACTION_LABELS[b.action] || b.action));
      } else if (b.type === 'set') {
        row.appendChild(document.createTextNode('Set'));
        row.appendChild(makeSelect(statOpts, b.stat, function(v) { b.stat = v; renderWorkspace(); }));
        row.appendChild(document.createTextNode('to'));
        var setShown = b.stat === 'hunger' ? tummyOf(b.value) : b.value;
        row.appendChild(makeNum(setShown, 0, 100, function(v) { b.value = b.stat === 'hunger' ? tummyOf(v) : v; }));
      } else if (b.type === 'change') {
        row.appendChild(document.createTextNode('Change'));
        row.appendChild(makeSelect(statOpts, b.stat, function(v) { b.stat = v; renderWorkspace(); }));
        row.appendChild(document.createTextNode('by'));
        var dShown = b.stat === 'hunger' ? -(Number(b.delta) || 0) : b.delta;
        row.appendChild(makeNum(dShown, -50, 50, function(v) { b.delta = b.stat === 'hunger' ? -v : v; }));
      } else if (b.type === 'if') {
        row.appendChild(document.createTextNode('If'));
        row.appendChild(makeSelect(statOpts, b.stat, function(v) { b.stat = v; renderWorkspace(); }));
        var ifOp = b.stat === 'hunger' ? (b.op === '>' ? '<' : '>') : b.op;
        var ifVal = b.stat === 'hunger' ? tummyOf(b.value) : b.value;
        row.appendChild(makeSelect([{ v: '>', l: 'is more than' }, { v: '<', l: 'is less than' }], ifOp, function(v) {
          b.op = b.stat === 'hunger' ? (v === '>' ? '<' : '>') : v;
        }));
        row.appendChild(makeNum(ifVal, 0, 100, function(v) { b.value = b.stat === 'hunger' ? tummyOf(v) : v; }));
        row.appendChild(document.createTextNode('→'));
        row.appendChild(makeSelect(actionOpts(false), b.thenAction, function(v) { b.thenAction = v; }));
        row.appendChild(document.createTextNode('otherwise'));
        row.appendChild(makeSelect(actionOpts(true), b.elseAction || 'none', function(v) { b.elseAction = v; }));
      } else if (b.type === 'every') {
        row.appendChild(document.createTextNode('Every'));
        row.appendChild(makeNum(b.n, 1, 6, function(v) { b.n = v; }));
        row.appendChild(document.createTextNode('hours →'));
        row.appendChild(makeSelect(actionOpts(false), b.action, function(v) { b.action = v; }));
      } else if (b.type === 'when') {
        row.appendChild(document.createTextNode('When'));
        row.appendChild(makeSelect(EVENTS.map(function(e) { return { v: e, l: EVENT_LABEL[e] }; }), b.event, function(v) { b.event = v; }));
        row.appendChild(document.createTextNode('→'));
        row.appendChild(makeSelect(actionOpts(false), b.action, function(v) { b.action = v; }));
      } else if (b.type === 'repeat') {
        row.appendChild(document.createTextNode('Repeat'));
        row.appendChild(makeNum(b.count, 1, 6, function(v) { b.count = v; }));
        row.appendChild(document.createTextNode('times →'));
        row.appendChild(makeSelect(actionOpts(false), b.action, function(v) { b.action = v; }));
      }

      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'pp-rm';
      rm.textContent = '×';
      rm.title = 'Remove block';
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

  // Level 1 guided tutorial: Feed pet, Run.
  // "New block!" / "New rule!" explainers (matches PALETTE_BY_LEVEL below).
  var ACT = '#FF5A1F', RULE = '#8B6CF6', CTRL = '#FFC233';
  function chip(k) { return '#ppPalette [data-add="' + k + '"]'; }
  var MECHANICS = {
    2: {badge: 'New rule!', icon: 'heart', title: 'Two meters to fix',
        diagram: [{b: 'Feed pet', c: ACT}, '= tummy fills', '+', {b: 'Give a bath', c: ACT}, '= clean up!'],
        target: chip('wash'), tip: 'Pixel is muddy: tap “Give a bath”!'},
    3: {badge: 'New block!', icon: 'repeat', title: 'Repeat times',
        diagram: [{b: 'Repeat 2 times → Play with pet', c: CTRL}, '=', 'happy up twice!'],
        target: chip('repeat'), tip: 'Tap “Repeat times”!'},
    4: {badge: 'New block!', icon: 'check', title: 'If… checks every hour',
        diagram: [{b: 'If Tummy is less than 40 → Feed pet', c: RULE}, '=', 'hungry? feed!'],
        target: chip('if'), tip: 'Tap “If… otherwise…”!'},
    5: {badge: 'New rule!', icon: 'battery', title: 'Charge when energy is low',
        diagram: [{b: 'If energy is less than 35 → Charge', c: RULE}, '=', 'never reaches 0!'],
        target: chip('if'), tip: 'Use “If…” with “Charge battery”'},
    6: {badge: 'New rule!', icon: 'check', title: 'Otherwise: one rule, two jobs',
        diagram: [{b: 'If Tummy is low → Feed', c: RULE}, {b: 'otherwise → Play', c: RULE}, '= food first, then fun!'],
        target: chip('if'), tip: 'Pick an action for “otherwise” too!'},
    7: {badge: 'New block!', icon: 'clock', title: 'Every few hours',
        diagram: [{b: 'Every 2 hours → Feed pet', c: CTRL}, '=', 'hour 2, 4, 6, 8', '→', 'a routine!'],
        target: chip('every'), tip: 'Tap “Every few hours…”!'},
    8: {badge: 'New rule!', icon: 'battery', title: 'Fix It: back to front',
        diagram: [{b: 'more than 80', c: RULE}, '→', {b: 'less than 50', c: RULE}, '= charge when it is LOW!'],
        target: '#ppWorkspace > .pp-block:first-child select:nth-of-type(2)', tip: 'Change this to “is less than”!'},
    9: {badge: 'New block!', icon: 'hand', title: 'When petted',
        diagram: [{b: 'When petted → Dance', c: RULE}, '=', 'you pet Pixel', '→', 'Pixel dances!'],
        target: chip('when'), tip: 'Tap “When petted”!'}
  };

  // What each level needs from each bar (the same numbers as the level checks).
  var BARS = {
    1: {hunger: -45}, 2: {hunger: -45, clean: 60}, 3: {happy: 80}, 4: {hunger: -60}, 5: {energy: 40},
    6: {hunger: -55, happy: 55}, 7: {hunger: -45, clean: 55}, 8: {energy: 50, hunger: -55}, 9: {happy: 85},
    10: {hunger: -45, clean: 60, energy: 60}, 11: {hunger: -50, energy: 50, happy: 50, clean: 50},
    12: {hunger: -45, energy: 55, happy: 55, clean: 55}
  };
  var BAR_FIX = {hunger: 'feed', energy: 'recharge', happy: 'play', clean: 'wash'};

  /** The "do this" part of a level's fail message ("Pixel is hungry! Add …" → "Add …"). */
  function tipOf(msg) {
    var rest = String(msg || '').replace(/^[^!.]*[!.]\s+(?=["“A-Z])/, '');
    return rest.length > 15 ? rest : msg;
  }

  function nudgeFor(lv, res) {
    var st = res.finalStats;
    var need = BARS[lv.id] || {};
    var bad = null;
    Object.keys(need).forEach(function(k) {
      var n = need[k];
      var miss = n < 0 ? st[k] - (-n) : n - st[k];
      if (miss > 0 && (!bad || miss > bad.miss)) bad = {stat: k, miss: miss, max: n < 0, limit: Math.abs(n)};
    });
    if (lv.id === 5 && res.meta.minEnergy <= 0 && !bad) bad = {stat: 'energy', miss: 1, max: false, limit: 1};
    // The rule for that bar, so we can point at it.
    var fix = bad ? BAR_FIX[bad.stat] : null;
    var at = false;
    if (bad) {
      state.blocks.forEach(function(b) {
        if (at) return;
        if ((b.type === 'if' && b.stat === bad.stat) || b.action === fix || b.thenAction === fix) at = b;
      });
    }
    if (!bad) {
      return {message: 'Nearly! Pixel needs the special rule for this level.', tip: tipOf(lv.failMsg), failAt: false};
    }
    var word = STAT_LABEL[bad.stat] || bad.stat;
    var shown = bad.stat === 'hunger' ? tummyOf(st.hunger) : Math.round(st[bad.stat]);
    var need = bad.stat === 'hunger' ? tummyOf(bad.limit) : bad.limit;
    return {
      message: word + ' ended at ' + shown + ', but it needs to be ' +
          (bad.stat === 'hunger' || !bad.max ? need + ' or more.' : need + ' or less.'),
      tip: tipOf(lv.failMsg),
      failAt: at
    };
  }

  function afterRun(lv, res) {
    var T = root.ThinkaTutorial;
    if (!T || !T.playRun) return;
    var idx = state.levelIdx;
    var last = idx >= LEVELS.length - 1;
    var nd = res.pass ? null : nudgeFor(lv, res);
    T.playRun({
      container: '#ppWorkspace', steps: res.ran, pass: res.pass,
      failAt: nd ? nd.failAt : null,
      nudge: nd,
      onDone: function() {
        if (!res.pass || state.mode !== 'level' || state.levelIdx !== idx) return;
        T.showWinAutoAdvance({
          level: lv.id, nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
          blocks: res.blocks, par: lv.par, app: 'pixelpet',
          cheer: last ? 'You beat every level! You are a Master Pet Keeper.' : 'Awesome! You solved Level ' + lv.id + '!',
          onNext: function() { selectLevel(idx + 1); }
        });
      }
    });
  }

  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    function rows() { var ws = $('ppWorkspace'); return ws ? ws.querySelectorAll(':scope > .pp-block') : []; }
    T.mount({
      id: 'pixelpet',
      panel: '#ppPanel',
      panelHide: '.pp-goal',
      nextButton: '#ppNextBtn',
      panelQuiet: '#ppFeedback',
      active: function() { return state.mode === 'level' && state.levelIdx === 0; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return state.mode === 'level' ? LEVELS[state.levelIdx].id : null; },
      goalPreview: {icon: 'pet', text: 'Goal: Feed Pixel so the tummy fills'},
      mechanics: MECHANICS,
      program: '#ppWorkspace',
      stage: '.pp-stage-wrap',
      levelNav: '#ppLevels',
      resetButtons: '#ppResetBtn, #ppClearBtn',
      runButton: '#ppRunBtn',
      steps: [
        {say: 'Pixel is hungry! Tap “Feed pet” to add it to your rules.', cue: 'Pixel is hungry! Feed it',
         target: '#ppPalette [data-add="feed"]',
         done: function() { var b = state.blocks[0]; return !!b && b.type === 'action' && b.action === 'feed'; }}
      ],
      detour: function() {
        var extra = -1;
        state.blocks.forEach(function(b, i) {
          if (extra < 0 && (i > 0 || b.type !== 'action' || b.action !== 'feed')) extra = i;
        });
        if (extra < 0) return null;
        return {say: 'Oops! Pixel only needs food right now. Tap × to take that block away.',
                target: function() { var r = rows()[extra]; return r && r.querySelector('.pp-rm'); }};
      },
      run: {target: '#ppRunBtn', say: 'Awesome! Now press Run Rules to feed Pixel!', cue: 'Run it and watch Pixel eat!'},
      next: {target: '#ppNextBtn', place: 'right', say: '🎉 You did it! Pixel is full and happy. Tap Next Level when you are ready.'}
    });
  }

  function addBlock(kind) {
    if (ACTIONS.indexOf(kind) !== -1) {
      state.blocks.push({ type: 'action', action: kind });
    } else if (kind === 'set') {
      state.blocks.push({ type: 'set', stat: 'happy', value: 80 });
    } else if (kind === 'change') {
      state.blocks.push({ type: 'change', stat: 'happy', delta: 20 });
    } else if (kind === 'if') {
      state.blocks.push({ type: 'if', stat: 'hunger', op: '>', value: 60, thenAction: 'feed', elseAction: 'none' });
    } else if (kind === 'every') {
      state.blocks.push({ type: 'every', n: 2, action: 'feed' });
    } else if (kind === 'when') {
      state.blocks.push({ type: 'when', event: 'petted', action: 'dance' });
    } else if (kind === 'repeat') {
      state.blocks.push({ type: 'repeat', count: 2, action: 'play' });
    }
    renderWorkspace();
  }

  function stopAnim() {
    if (state.animTimer) {
      clearInterval(state.animTimer);
      state.animTimer = null;
    }
  }

  function triggerFx(act) {
    state.lastAction = act;
    state.actionTimer = 36;
    if (act === 'wash') {
      for (var i = 0; i < 8; i++) {
        state.bubbles.push({ x: 650 + (Math.random() - 0.5) * 220, y: 460 + Math.random() * 60, r: 8 + Math.random() * 14, vy: -1.4 - Math.random() * 1.4, life: 1 });
      }
    } else {
      for (var s = 0; s < 8; s++) {
        state.sparkles.push({ x: 683 + (Math.random() - 0.5) * 180, y: 390 + (Math.random() - 0.5) * 120, vx: (Math.random() - 0.5) * 3, vy: -1.5 - Math.random() * 2, life: 1, col: act === 'feed' ? 0xFF5A1F : (act === 'recharge' ? 0xFFC233 : 0x14B8A6) });
      }
    }
    if (root.ThinkaSynth) {
      if (act === 'feed') root.ThinkaSynth.marimba(null, 'E5', 0.25);
      else if (act === 'recharge') root.ThinkaSynth.lead(null, 'G5', 0.18, 0.22);
      else if (act === 'wash') root.ThinkaSynth.hihat(null, 0.2, false);
      else if (act === 'dance' || act === 'play') root.ThinkaSynth.marimba(null, 'C6', 0.25);
    }
  }

  
  var PALETTE_BY_LEVEL = {"1":["feed","play","wash"],"2":["feed","play","wash","recharge"],"3":["feed","play","wash","recharge","dance","repeat"],"4":["feed","play","wash","recharge","dance","repeat","if"],"5":["feed","play","wash","recharge","dance","repeat","if"],"6":["feed","play","wash","recharge","dance","repeat","if"],"7":["feed","play","wash","recharge","dance","repeat","if","every"],"8":["feed","play","wash","recharge","dance","repeat","if","every"],"9":null,"10":null,"11":null,"12":null};
  function updatePaletteForLevel(levelId) {
    var pal = $('ppPalette');
    if (!pal) return;
    var allowed = levelId == null ? null : PALETTE_BY_LEVEL[levelId];
    var btns = pal.querySelectorAll('[data-add]');
    for (var i = 0; i < btns.length; i++) {
      var k = btns[i].getAttribute('data-add');
      btns[i].hidden = !!(allowed && allowed.indexOf(k) === -1);
    }
  }

  function selectLevel(idx) {
    stopAnim();
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    state.mode = 'level';
    state.levelIdx = clamp(idx, 0, LEVELS.length - 1);
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    state.blocks = cloneBlocks(lv.starter || []);
    state.stats = Object.assign({}, lv.init);
    state.tick = 0;
    state.maxTicks = lv.ticks;
    state.wobble = 0;
    if ($('ppSandboxPanel')) $('ppSandboxPanel').hidden = true;
    if ($('ppSandboxBtn')) $('ppSandboxBtn').classList.remove('is-on');
    if ($('ppNextBtn')) $('ppNextBtn').hidden = true;
    if ($('ppLevelTitle')) $('ppLevelTitle').textContent = 'Level ' + lv.id + ' · ' + lv.title;
    if ($('ppLevelDesc')) $('ppLevelDesc').textContent = lv.desc;
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#ppPanel', desc: '#ppLevelDesc', id: 'pixelpet'});
    if ($('ppPar')) $('ppPar').textContent = 'Target: ' + lv.par + (lv.par === 1 ? ' block' : ' blocks');
    if ($('ppStepBtn')) $('ppStepBtn').hidden = lv.id <= 3;
    state.play = null;
    state.viewStats = Object.assign({}, lv.init);
    updatePaletteForLevel(lv.id);
    renderLevels();
    renderWorkspace();
    setFeedback('Add blocks to look after Pixel, then press Run Rules!', '');
  }

  function toggleSandbox(forceOn) {
    stopAnim();
    var on = typeof forceOn === 'boolean' ? forceOn : (state.mode !== 'sandbox');
    if (!on) {
      selectLevel(state.levelIdx);
      return;
    }
    state.mode = 'sandbox';
      updatePaletteForLevel(null);
    state.stats = { hunger: 30, energy: 80, happy: 80, clean: 85 };
    state.tick = 0;
    state.maxTicks = 99;
    if ($('ppSandboxPanel')) $('ppSandboxPanel').hidden = false;
    if ($('ppSandboxBtn')) $('ppSandboxBtn').classList.add('is-on');
    if ($('ppNextBtn')) $('ppNextBtn').hidden = true;
    if ($('ppLevelTitle')) $('ppLevelTitle').textContent = 'Free Pet · ' + state.petName;
    if ($('ppLevelDesc')) $('ppLevelDesc').textContent = 'Make your pet look the way you like, add care rules, give it a pat, and save it to My Pets or the Showcase!';
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine('🎨', 'Design your own pet and its rules', {into: '#ppPanel', desc: '#ppLevelDesc', id: 'pixelpet'});
    if ($('ppPar')) $('ppPar').textContent = 'Free Studio';
    renderLevels();
    renderWorkspace();
    setFeedback('Free Pet is ready! Dress up your pet or try your own care rules.', '');
  }

  function runProgram() {
    stopAnim();
    if (state.mode === 'sandbox') {
      state.tick++;
      state.stats.hunger = clamp(state.stats.hunger + 6, 0, 100);
      state.stats.energy = clamp(state.stats.energy - 5, 0, 100);
      state.stats.happy = clamp(state.stats.happy - 4, 0, 100);
      state.stats.clean = clamp(state.stats.clean - 4, 0, 100);
      var acts = evalTick(state.blocks, state.stats, state.tick, false, { eventHits: 0 });
      if (acts.length) triggerFx(acts[acts.length - 1]);
      setFeedback(state.petName + ' ran ' + state.blocks.length + ' rule(s) in hour ' + state.tick + '!', 'pass');
      return;
    }

    var lv = LEVELS[state.levelIdx];
    var res = simulateLevel(lv, state.blocks);
    if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(res.pass, lv.id);
    state.stats = Object.assign({}, res.finalStats);
    state.tick = lv.ticks;
    state.play = {
      history: res.history,
      started: (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(),
      tickMs: 780,
      lastTick: -1
    };
    state.viewStats = Object.assign({}, res.history[0].stats);

    if (res.pass) {
      saveLevelDone(lv.id, res.bonusStar);
      renderLevels();
      if (root.ThinkaSynth) root.ThinkaSynth.soccerCheer();
      setFeedback('Awesome! Level ' + lv.id + ' complete, Pixel is happy!', 'pass');
      if ($('ppNextBtn') && state.levelIdx < LEVELS.length - 1) $('ppNextBtn').hidden = false;
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
    } else {
      state.wobble = 24;
      setFeedback(lv.failMsg, 'retry');
    }
    afterRun(lv, res);
    return res;
  }

  function stepOnce() {
    stopAnim();
    var lv = LEVELS[state.levelIdx];
    if (state.mode === 'level' && state.tick >= lv.ticks) {
      state.stats = Object.assign({}, lv.init);
      state.tick = 0;
    }
    state.tick++;
    var drift = state.mode === 'level' ? lv.drift : { hunger: 5, energy: -4, happy: -4, clean: -3 };
    state.stats.hunger = clamp(state.stats.hunger + drift.hunger, 0, 100);
    state.stats.energy = clamp(state.stats.energy + drift.energy, 0, 100);
    state.stats.happy = clamp(state.stats.happy + drift.happy, 0, 100);
    state.stats.clean = clamp(state.stats.clean + drift.clean, 0, 100);
    var petNow = state.mode === 'level' && (lv.pettedTicks || []).indexOf(state.tick) !== -1;
    var acts = evalTick(state.blocks, state.stats, state.tick, petNow, { eventHits: 0 });
    if (acts.length) triggerFx(acts[acts.length - 1]);
    setFeedback('Hour ' + state.tick + ': Tummy ' + tummyOf(state.stats.hunger) + ', Battery ' + state.stats.energy + ', Happy ' + state.stats.happy + ', Clean ' + state.stats.clean + '.', '');
  }

  function petNow() {
    state.stats.happy = clamp(state.stats.happy + 15, 0, 100);
    var acts = evalTick(state.blocks, state.stats, state.tick || 1, true, { eventHits: 0 });
    triggerFx(acts.length ? acts[acts.length - 1] : 'dance');
    setFeedback(state.petName + ' loved being petted! Happy is now ' + state.stats.happy + '.', 'pass');
  }

  function buildPetSnapshot() {
    return {
      id: 'pet_' + Date.now(),
      name: state.petName || 'Pixel',
      colour: state.petColour,
      ears: state.petEars,
      acc: state.petAcc,
      stats: Object.assign({}, state.stats),
      blocks: cloneBlocks(state.blocks).slice(0, 12),
      savedAt: new Date().toISOString()
    };
  }

  function saveToMyPets() {
    try {
      var list = JSON.parse(localStorage.getItem(MY_PETS_KEY) || '[]');
      if (!Array.isArray(list)) list = [];
      list.unshift(buildPetSnapshot());
      if (list.length > 12) list = list.slice(0, 12);
      localStorage.setItem(MY_PETS_KEY, JSON.stringify(list));
      saveReport();
      setFeedback('Saved "' + state.petName + '" to My Pets!', 'pass');
    } catch (e) {
      setFeedback('Could not save right now, try again.', 'retry');
    }
  }

  function saveToShowcase() {
    try {
      var snap = buildPetSnapshot();
      localStorage.setItem(SHOWCASE_KEY, JSON.stringify(snap));
      var t1 = JSON.parse(localStorage.getItem(SHOWCASE_T1_KEY) || '[]');
      if (!Array.isArray(t1)) t1 = [];
      t1.unshift({
        app: 'pixelpet',
        title: (state.petName || 'Pixel') + ' (Pixel Pet)',
        colour: state.petColour,
        ears: state.petEars,
        acc: state.petAcc,
        savedAt: snap.savedAt
      });
      var raw = JSON.stringify(t1);
      while (raw.length > 15000 && t1.length > 1) {
        t1.pop();
        raw = JSON.stringify(t1);
      }
      localStorage.setItem(SHOWCASE_T1_KEY, raw);
      saveReport();
      setFeedback('Shared "' + state.petName + '" to the Class Showcase!', 'pass');
    } catch (e) {
      setFeedback('Could not save to Showcase right now.', 'retry');
    }
  }

  function metersForView() {
    if (state.mode === 'sandbox') return STATS.slice();
    var need = BARS[LEVELS[state.levelIdx].id] || {};
    var keys = Object.keys(need);
    return keys.length ? keys : ['hunger'];
  }

  function meterFillOf(stat, st) {
    if (stat === 'hunger') return tummyOf(st.hunger);
    return clamp(st[stat] || 0, 0, 100);
  }

  function meterGoalOf(stat) {
    if (state.mode === 'sandbox') return null;
    var need = (BARS[LEVELS[state.levelIdx].id] || {})[stat];
    if (need == null) return null;
    if (stat === 'hunger') return tummyOf(-need);
    return need;
  }

  function drawMeterIcon(g, stat, x, y) {
    g.lineStyle(3, 0x241C35, 1);
    if (stat === 'hunger') {
      g.fillStyle(0xFF5A1F, 1);
      g.fillCircle(x, y + 2, 16);
      g.strokeCircle(x, y + 2, 16);
      g.fillStyle(0x1FA463, 1);
      g.fillEllipse(x + 8, y - 12, 12, 8);
    } else if (stat === 'energy') {
      g.fillStyle(0xFFC233, 1);
      g.fillRoundedRect(x - 12, y - 16, 24, 32, 6);
      g.strokeRoundedRect(x - 12, y - 16, 24, 32, 6);
      g.fillStyle(0x241C35, 1);
      g.fillRect(x - 5, y - 22, 10, 6);
    } else if (stat === 'happy') {
      g.fillStyle(0xFFC233, 1);
      g.fillCircle(x, y, 16);
      g.strokeCircle(x, y, 16);
      g.fillStyle(0x241C35, 1);
      g.fillCircle(x - 5, y - 3, 2.2);
      g.fillCircle(x + 5, y - 3, 2.2);
      g.lineStyle(2.5, 0x241C35, 1);
      g.beginPath();
      g.arc(x, y + 2, 7, 0.2, Math.PI - 0.2, false);
      g.strokePath();
    } else {
      g.fillStyle(0x8BE5DC, 1);
      g.fillCircle(x - 6, y + 2, 10);
      g.fillCircle(x + 7, y - 2, 12);
      g.strokeCircle(x - 6, y + 2, 10);
      g.strokeCircle(x + 7, y - 2, 12);
    }
  }

  function drawIconMeter(g, x, y, w, stat, fill, goal) {
    var cols = { hunger: 0xFF5A1F, energy: 0xFFC233, happy: 0x1FA463, clean: 0x14B8A6 };
    drawMeterIcon(g, stat, x + 22, y + 28);
    g.fillStyle(0xFFFFFF, 1);
    g.fillRoundedRect(x + 48, y + 14, w - 56, 28, 12);
    g.lineStyle(3, 0x241C35, 1);
    g.strokeRoundedRect(x + 48, y + 14, w - 56, 28, 12);
    var inner = Math.max(8, Math.round((w - 64) * clamp(fill, 0, 100) / 100));
    g.fillStyle(cols[stat] || 0x14B8A6, 1);
    g.fillRoundedRect(x + 52, y + 18, inner, 20, 8);
    if (goal != null) {
      var gx = x + 52 + Math.round((w - 64) * clamp(goal, 0, 100) / 100);
      g.fillStyle(0xFFC233, 1);
      g.fillTriangle(gx, y + 8, gx - 8, y - 4, gx + 8, y - 4);
      g.lineStyle(2, 0x241C35, 1);
      g.strokeTriangle(gx, y + 8, gx - 8, y - 4, gx + 8, y - 4);
    }
  }

  function playbackPet() {
    if (!state.play) {
      state.viewStats = state.viewStats || Object.assign({}, state.stats);
      return { stats: state.viewStats, act: state.lastAction, u: 1 };
    }
    var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    var hist = state.play.history || [];
    var elapsed = Math.max(0, now - state.play.started);
    var idx = Math.min(hist.length - 1, Math.floor(elapsed / state.play.tickMs));
    var u = hist.length <= 1 ? 1 : Math.min(1, (elapsed - idx * state.play.tickMs) / state.play.tickMs);
    var frame = hist[idx] || hist[0];
    var prev = hist[Math.max(0, idx - 1)] || frame;
    var stats = {};
    STATS.forEach(function(k) {
      stats[k] = prev.stats[k] + (frame.stats[k] - prev.stats[k]) * u;
    });
    state.viewStats = stats;
    if (frame.acts && frame.acts.length && state.play.lastTick !== idx) {
      state.play.lastTick = idx;
      triggerFx(frame.acts[frame.acts.length - 1]);
    }
    if (idx >= hist.length - 1 && u >= 1) state.viewStats = Object.assign({}, state.stats);
    return { stats: state.viewStats, act: (frame.acts && frame.acts[frame.acts.length - 1]) || '', u: u };
  }

  function mountStage() {
    var container = $('ppStage');
    if (!container || !root.ThinkaPhaser) return;
    root.ThinkaPhaser.load(function(Phaser) {
      if (!Phaser) {
        container.innerHTML = '<div class="pp-fallback">This game needs a newer browser.</div>';
        return;
      }
      var scene = {
        key: 'PixelPetScene',
        create: function() {
          this.g = this.add.graphics();
          this.t = 0;
          this.meterLabels = {};
          STATS.forEach(function(k) {
            this.meterLabels[k] = this.add.text(0, 0, STAT_LABEL[k], {
              fontFamily: '"Andika", system-ui, sans-serif',
              fontSize: '20px', fontStyle: 'bold', color: '#241C35'
            });
          }, this);
          this.moodTxt = this.add.text(683, 700, 'Pixel feels happy!', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '26px', fontStyle: 'bold', color: '#241C35'
          }).setOrigin(0.5, 0.5);
          this.hourTxt = this.add.text(1288, 176, '', {
            fontFamily: '"Andika", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#241C35'
          }).setOrigin(1, 0);
        },
        update: function() {
          this.t += 0.05;
          var g = this.g;
          g.clear();
          var play = playbackPet();
          var st = play.stats || state.stats;

          g.fillStyle(0xF7E7C6, 1);
          g.fillRect(0, 0, 1366, 768);
          g.fillStyle(0xF3D7A8, 1);
          g.fillRect(0, 0, 1366, 150);
          g.fillStyle(0xE8C48A, 1);
          g.fillRect(0, 560, 1366, 208);
          g.fillStyle(0xD7A86A, 1);
          g.fillRect(0, 548, 1366, 16);

          g.fillStyle(0x9FDBF5, 1);
          g.fillRoundedRect(470, 200, 430, 210, 22);
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(820, 230, 36);
          g.fillStyle(0xFFFFFF, 0.7);
          g.fillCircle(560, 220, 18);
          g.fillCircle(590, 214, 24);
          g.fillStyle(0x1FA463, 1);
          g.fillRect(470, 362, 430, 48);
          g.fillStyle(0x8B6CF6, 0.85);
          g.fillCircle(530, 340, 36);
          g.fillCircle(568, 348, 28);
          g.lineStyle(5, 0x241C35, 1);
          g.strokeRoundedRect(470, 200, 430, 210, 22);
          g.lineBetween(685, 200, 685, 410);

          g.fillStyle(0xFFE9A8, 1);
          g.fillEllipse(683, 600, 620, 120);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeEllipse(683, 600, 620, 120);

          g.fillStyle(0xFF5A1F, 1);
          g.fillRoundedRect(118, 575, 168, 52, 16);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(118, 575, 168, 52, 16);
          g.fillStyle(0xFFC233, 1);
          g.fillEllipse(202, 576, 128, 24);
          g.strokeEllipse(202, 576, 128, 24);

          g.fillStyle(0x14B8A6, 1);
          g.fillRoundedRect(108, 300, 200, 118, 18);
          g.strokeRoundedRect(108, 300, 200, 118, 18);
          g.lineBetween(174, 300, 174, 418);
          g.lineBetween(242, 300, 242, 418);
          g.fillStyle(0xFFC233, 1);
          g.fillTriangle(208, 318, 186, 364, 210, 364);
          g.fillTriangle(208, 400, 230, 354, 206, 354);

          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(1060, 530, 230, 108, 28);
          g.strokeRoundedRect(1060, 530, 230, 108, 28);
          g.fillStyle(0x8BE5DC, 1);
          g.fillEllipse(1175, 536, 190, 30);
          g.fillCircle(1120, 516, 16);
          g.fillCircle(1164, 508, 20);
          g.fillCircle(1210, 518, 14);

          var ballY = 455 + Math.abs(Math.sin(this.t * 2.2)) * -26;
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(1040, ballY, 32);
          g.strokeCircle(1040, ballY, 32);
          g.fillStyle(0xFF5A1F, 1);
          g.fillCircle(1032, ballY - 6, 9);

          var meters = metersForView();
          var gap = 16;
          var mw = Math.floor((1288 - gap * (meters.length - 1)) / Math.max(1, meters.length));
          meters.forEach(function(stat, i) {
            var x = 36 + i * (mw + gap);
            var fill = meterFillOf(stat, st);
            drawIconMeter(g, x, 100, mw, stat, fill, meterGoalOf(stat));
            this.meterLabels[stat].setVisible(true);
            this.meterLabels[stat].setPosition(x + 52, 142);
            this.meterLabels[stat].setText(STAT_LABEL[stat]);
            state.meterFill[stat] = fill;
          }, this);
          STATS.forEach(function(stat) {
            if (meters.indexOf(stat) === -1) this.meterLabels[stat].setVisible(false);
          }, this);

          if (state.mode === 'level' && state.maxTicks > 1) {
            this.hourTxt.setVisible(true);
            this.hourTxt.setText('Hour ' + Math.min(state.tick, state.maxTicks) + ' of ' + state.maxTicks);
          } else {
            this.hourTxt.setVisible(false);
            this.hourTxt.setText('');
          }

          if (state.wobble > 0) state.wobble--;
          if (state.actionTimer > 0) state.actionTimer--;
          var wobX = state.wobble > 0 ? Math.sin(state.wobble * 1.1) * 14 : 0;
          var hopY = state.actionTimer > 0 ? -Math.abs(Math.sin(this.t * 5)) * 28 : Math.sin(this.t * 1.6) * 7;
          var px = 683 + wobX;
          var py = 455 + hopY;
          var bodyCol = COLOURS[state.petColour] || 0x14B8A6;
          var hungry = st.hunger > 55;
          var tired = st.energy < 40;
          var dirty = st.clean < 45;
          var joyful = st.happy >= 70 && !hungry && !tired;

          g.fillStyle(0x241C35, 0.16);
          g.fillEllipse(px, 598, 180, 34);

          var tailAng = Math.sin(this.t * 4.5) * 18;
          g.lineStyle(10, 0x241C35, 1);
          g.lineBetween(px + 90, py + 50, px + 138, py + 22 + tailAng);
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(px + 142, py + 20 + tailAng, 14);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeCircle(px + 142, py + 20 + tailAng, 14);

          if (state.petEars === 'antenna') {
            g.lineStyle(5, 0x241C35, 1);
            g.lineBetween(px - 46, py - 92, px - 72, py - 146);
            g.lineBetween(px + 46, py - 92, px + 72, py - 146);
            g.fillStyle(0xFFC233, 1); g.fillCircle(px - 74, py - 150, 14); g.strokeCircle(px - 74, py - 150, 14);
            g.fillStyle(0xFF5A1F, 1); g.fillCircle(px + 74, py - 150, 14); g.strokeCircle(px + 74, py - 150, 14);
          } else if (state.petEars === 'bunny') {
            g.fillStyle(bodyCol, 1);
            g.fillRoundedRect(px - 64, py - 178, 34, 96, 16);
            g.fillRoundedRect(px + 30, py - 178, 34, 96, 16);
            g.lineStyle(4, 0x241C35, 1);
            g.strokeRoundedRect(px - 64, py - 178, 34, 96, 16);
            g.strokeRoundedRect(px + 30, py - 178, 34, 96, 16);
          } else if (state.petEars === 'cat') {
            g.fillStyle(bodyCol, 1);
            g.fillTriangle(px - 78, py - 78, px - 48, py - 152, px - 14, py - 84);
            g.fillTriangle(px + 78, py - 78, px + 48, py - 152, px + 14, py - 84);
            g.lineStyle(4, 0x241C35, 1);
            g.strokeTriangle(px - 78, py - 78, px - 48, py - 152, px - 14, py - 84);
            g.strokeTriangle(px + 78, py - 78, px + 48, py - 152, px + 14, py - 84);
          } else {
            g.fillStyle(0xFFC233, 1);
            g.fillTriangle(px - 56, py - 86, px - 46, py - 142, px - 16, py - 94);
            g.fillTriangle(px - 22, py - 86, px, py - 152, px + 22, py - 86);
            g.fillTriangle(px + 16, py - 94, px + 46, py - 142, px + 56, py - 86);
            g.lineStyle(4, 0x241C35, 1);
            g.strokeRect(px - 56, py - 96, 112, 16);
          }

          g.fillStyle(0xFF5A1F, 1);
          g.fillRoundedRect(px - 66, py + 80, 46, 30, 12);
          g.fillRoundedRect(px + 20, py + 80, 46, 30, 12);
          g.lineStyle(4, 0x241C35, 1);
          g.strokeRoundedRect(px - 66, py + 80, 46, 30, 12);
          g.strokeRoundedRect(px + 20, py + 80, 46, 30, 12);

          g.fillStyle(bodyCol, 1);
          g.fillRoundedRect(px - 102, py - 92, 204, 180, 50);
          g.lineStyle(5, 0x241C35, 1);
          g.strokeRoundedRect(px - 102, py - 92, 204, 180, 50);

          if (dirty) {
            g.fillStyle(0x8B5A2B, 0.8);
            g.fillCircle(px - 58, py + 24, 20);
            g.fillCircle(px + 50, py + 44, 18);
            g.fillCircle(px - 6, py + 62, 15);
            g.fillCircle(px + 22, py - 72, 12);
          }

          g.fillStyle(0x241C35, 1);
          g.fillRoundedRect(px - 72, py - 62, 144, 100, 26);

          var blinking = tired || (Math.floor(this.t * 10) % 45) === 0;
          if (blinking) {
            g.lineStyle(5, 0xFFC233, 1);
            g.lineBetween(px - 44, py - 18, px - 16, py - 18);
            g.lineBetween(px + 16, py - 18, px + 44, py - 18);
          } else {
            g.fillStyle(joyful ? 0xFFC233 : (hungry ? 0xFF8A4C : 0x8BE5DC), 1);
            g.fillCircle(px - 30, py - 18, 15);
            g.fillCircle(px + 30, py - 18, 15);
            g.fillStyle(0xFFFFFF, 1);
            g.fillCircle(px - 26, py - 23, 5);
            g.fillCircle(px + 34, py - 23, 5);
          }

          g.lineStyle(4, 0xFBF6EC, 1);
          if (hungry) {
            g.strokeCircle(px, py + 16, 10);
          } else if (joyful || play.act === 'feed' || play.act === 'play') {
            g.beginPath();
            g.arc(px, py + 4, 22, 0.15, Math.PI - 0.15, false);
            g.strokePath();
          } else if (tired) {
            g.lineBetween(px - 14, py + 16, px + 14, py + 12);
          } else {
            g.lineBetween(px - 16, py + 14, px + 16, py + 14);
          }

          if (play.act === 'feed' && state.actionTimer > 0) {
            g.fillStyle(0xFF5A1F, 1);
            g.fillCircle(px + 70 - state.actionTimer, py + 10, 12);
          }
          if (play.act === 'recharge' && state.actionTimer > 0) {
            g.lineStyle(4, 0xFFC233, 0.8);
            g.strokeCircle(px, py, 120 - state.actionTimer);
          }

          if (state.petAcc === 'bowtie') {
            g.fillStyle(0xFF5A1F, 1);
            g.fillTriangle(px, py + 66, px - 28, py + 50, px - 28, py + 82);
            g.fillTriangle(px, py + 66, px + 28, py + 50, px + 28, py + 82);
            g.fillCircle(px, py + 66, 8);
          } else if (state.petAcc === 'shades') {
            g.fillStyle(0x14B8A6, 0.85);
            g.fillRoundedRect(px - 56, py - 36, 48, 28, 8);
            g.fillRoundedRect(px + 8, py - 36, 48, 28, 8);
          } else if (state.petAcc === 'scarf') {
            g.fillStyle(0x8B6CF6, 1);
            g.fillRoundedRect(px - 82, py + 54, 164, 22, 10);
          } else if (state.petAcc === 'star') {
            g.fillStyle(0xFFC233, 1);
            g.fillCircle(px + 56, py + 58, 14);
          }

          for (var b = state.bubbles.length - 1; b >= 0; b--) {
            var bp = state.bubbles[b];
            bp.y += bp.vy;
            bp.life -= 0.018;
            if (bp.life <= 0) state.bubbles.splice(b, 1);
            else {
              g.fillStyle(0xFFFFFF, bp.life * 0.7);
              g.fillCircle(bp.x, bp.y, bp.r);
              g.lineStyle(2, 0x14B8A6, bp.life);
              g.strokeCircle(bp.x, bp.y, bp.r);
            }
          }
          for (var sp = state.sparkles.length - 1; sp >= 0; sp--) {
            var s = state.sparkles[sp];
            s.x += s.vx; s.y += s.vy; s.life -= 0.025;
            if (s.life <= 0) state.sparkles.splice(sp, 1);
            else {
              g.fillStyle(s.col, s.life);
              g.fillCircle(s.x, s.y, 7 * s.life);
            }
          }

          var mood = hungry ? 'is feeling hungry!' :
                     tired ? 'needs a battery charge!' :
                     dirty ? 'wants a bath!' :
                     st.happy >= 75 ? 'is super happy!' : 'is ready to play!';
          this.moodTxt.setText((state.petName || 'Pixel') + ' ' + mood);
        }
      };

      root.ThinkaPhaser.mount(container, {
        width: 1366,
        height: 768,
        backgroundColor: '#F7E7C6',
        scene: scene
      });
    });
  }

  function wireUI() {
    var pal = $('ppPalette');
    if (pal) {
      pal.addEventListener('click', function(ev) {
        var btn = ev.target.closest('[data-add]');
        if (!btn) return;
        addBlock(btn.getAttribute('data-add'));
      });
    }
    if ($('ppRunBtn')) $('ppRunBtn').addEventListener('click', runProgram);
    if ($('ppStepBtn')) $('ppStepBtn').addEventListener('click', stepOnce);
    if ($('ppResetBtn')) $('ppResetBtn').addEventListener('click', function() {
      if (state.mode === 'sandbox') toggleSandbox(true);
      else selectLevel(state.levelIdx);
    });
    if ($('ppClearBtn')) $('ppClearBtn').addEventListener('click', function() {
      state.blocks = [];
      renderWorkspace();
    });
    if ($('ppNextBtn')) $('ppNextBtn').addEventListener('click', function() {
      selectLevel(state.levelIdx + 1);
    });
    if ($('ppSandboxBtn')) $('ppSandboxBtn').addEventListener('click', function() { toggleSandbox(); });
    if ($('ppHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      // Three-step hints (Cycle 5): question, idea, small nudge; never the answer.
      // Sandbox has no level, so it gets one free-play idea instead.
      root.ThinkaTutorial.hintButton({button: '#ppHintBtn', glowFor: chip,
        level: function() { return state.mode === 'sandbox' ? 'sandbox' : LEVELS[state.levelIdx].id; },
        hints: function() { return state.mode === 'sandbox' ? [] : LEVELS[state.levelIdx].hints; },
        fallback: 'Try “When petted → Dance” with an If rule for Tummy!'});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#ppHintBtn',
        level: function() { return state.mode === 'sandbox' ? 'sandbox' : LEVELS[state.levelIdx].id; },
        hidden: function() { return state.mode === 'sandbox'; },
        howTo: {title: 'How to play Pixel Pet', steps: [
          {icon: '👆', text: 'Tap a block to add a care rule.'},
          {icon: '🔢', text: 'The rules run every hour, top to bottom.'},
          {icon: '▶️', text: 'Press Run Rules and watch Pixel’s meters!'}
        ]}});
    }
    if ($('ppPetName')) $('ppPetName').addEventListener('input', function(e) { state.petName = e.target.value || 'Pixel'; });
    if ($('ppPetColour')) $('ppPetColour').addEventListener('change', function(e) { state.petColour = e.target.value; });
    if ($('ppPetEars')) $('ppPetEars').addEventListener('change', function(e) { state.petEars = e.target.value; });
    if ($('ppPetAcc')) $('ppPetAcc').addEventListener('change', function(e) { state.petAcc = e.target.value; });
    if ($('ppPetActionBtn')) $('ppPetActionBtn').addEventListener('click', petNow);
    if ($('ppSavePetBtn')) $('ppSavePetBtn').addEventListener('click', saveToMyPets);
    if ($('ppShowcaseBtn')) $('ppShowcaseBtn').addEventListener('click', saveToShowcase);
  }

  root.ThinkaPixelPet = {
    LEVELS: LEVELS,
    selectLevel: selectLevel,
    toggleSandbox: toggleSandbox,
    loadSolution: function() {
      state.blocks = cloneBlocks(LEVELS[state.levelIdx].solution);
      renderWorkspace();
    },
    runProgram: runProgram,
    stepOnce: stepOnce,
    petNow: petNow,
    saveToMyPets: saveToMyPets,
    saveToShowcase: saveToShowcase,
    getState: function() { return state; },
    meterFill: function() { return Object.assign({}, state.meterFill); },
    tummyOf: tummyOf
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
