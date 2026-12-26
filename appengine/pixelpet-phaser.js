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
  var EVENTS = ['petted', 'sleepy', 'hungry'];

  var ACTION_LABELS = {
    feed: 'feed pet',
    recharge: 'recharge pet',
    play: 'play ball',
    wash: 'bubble wash',
    dance: 'dance'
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
      desc: 'Pixel is super hungry (hunger = 80). Lower hunger to 45 or less by adding a feed pet block.',
      hint: 'Click "feed pet" once, then press Run Rules.',
      ticks: 1,
      par: 1,
      init: { hunger: 80, energy: 75, happy: 65, clean: 80 },
      drift: { hunger: 0, energy: 0, happy: 0, clean: 0 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 45; },
      failMsg: 'Pixel is still hungry! Try adding "feed pet" to bring hunger down.',
      solution: [{ type: 'action', action: 'feed' }]
    },
    {
      id: 2,
      title: 'Dinner and Bubble Bath',
      desc: 'Pixel is hungry (75) and muddy (clean = 25). Feed and wash Pixel so hunger <= 45 and clean >= 60.',
      hint: 'Add "feed pet" and "bubble wash" in sequence.',
      ticks: 1,
      par: 2,
      init: { hunger: 75, energy: 80, happy: 60, clean: 25 },
      drift: { hunger: 0, energy: 0, happy: 0, clean: 0 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 45 && st.clean >= 60; },
      failMsg: 'Almost! Make sure Pixel gets both "feed pet" and "bubble wash".',
      solution: [{ type: 'action', action: 'feed' }, { type: 'action', action: 'wash' }]
    },
    {
      id: 3,
      title: 'Joy Booster',
      desc: 'Pixel feels bored (happy = 30). Raise happy to at least 80 using play ball or repeat!',
      hint: 'Use "repeat 2 -> play ball" or add "play ball" and "dance".',
      ticks: 1,
      par: 1,
      init: { hunger: 25, energy: 85, happy: 30, clean: 80 },
      drift: { hunger: 0, energy: 0, happy: 0, clean: 0 },
      pettedTicks: [],
      check: function(st) { return st.happy >= 80; },
      failMsg: 'Happy is under 80. Try "repeat 2 -> play ball" to boost happy!',
      solution: [{ type: 'repeat', count: 2, action: 'play' }]
    },
    {
      id: 4,
      title: 'Auto-Feeder Rule',
      desc: 'Over 6 ticks, hunger rises +14 each tick. Add an "if hunger > 60 then feed pet" rule so hunger stays <= 60.',
      hint: 'Add an "if / else" block: if hunger > 60 then feed pet.',
      ticks: 6,
      par: 1,
      init: { hunger: 50, energy: 80, happy: 70, clean: 80 },
      drift: { hunger: 14, energy: -2, happy: -2, clean: -2 },
      pettedTicks: [],
      check: function(st, meta) { return st.hunger <= 60 && meta.actions.filter(function(a){return a==='feed';}).length >= 2; },
      failMsg: 'Hunger climbed too high! Add "if hunger > 60 then feed pet".',
      solution: [{ type: 'if', stat: 'hunger', op: '>', value: 60, thenAction: 'feed', elseAction: 'none' }]
    },
    {
      id: 5,
      title: 'Solar Recharge Guard',
      desc: 'Energy drops -12 every tick for 6 ticks. Keep energy >= 40 and never let it hit 0.',
      hint: 'Add "if energy < 35 then recharge pet".',
      ticks: 6,
      par: 1,
      init: { hunger: 25, energy: 40, happy: 75, clean: 80 },
      drift: { hunger: 4, energy: -12, happy: -2, clean: -1 },
      pettedTicks: [],
      check: function(st, meta) { return st.energy >= 40 && meta.minEnergy > 0; },
      failMsg: 'Pixel ran low on battery! Add "if energy < 35 then recharge pet".',
      solution: [{ type: 'if', stat: 'energy', op: '<', value: 35, thenAction: 'recharge', elseAction: 'none' }]
    },
    {
      id: 6,
      title: 'If / Else Care Priority',
      desc: 'Over 6 ticks, hunger rises +12 and happy drops -10. Use ONE if/else block: if hunger > 50 feed pet, else play ball!',
      hint: 'Use "if hunger > 50 then feed pet else play ball".',
      ticks: 6,
      par: 1,
      init: { hunger: 60, energy: 90, happy: 45, clean: 85 },
      drift: { hunger: 12, energy: -3, happy: -10, clean: -2 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 55 && st.happy >= 55; },
      failMsg: 'Balance both stats! Try "if hunger > 50 then feed pet else play ball".',
      solution: [{ type: 'if', stat: 'hunger', op: '>', value: 50, thenAction: 'feed', elseAction: 'play' }]
    },
    {
      id: 7,
      title: 'Every 2 Ticks Routine',
      desc: 'Over 8 ticks, hunger rises +9 and clean drops -8 each tick. Schedule feed and wash every 2 ticks!',
      hint: 'Add "every 2 ticks -> feed pet" and "every 2 ticks -> bubble wash".',
      ticks: 8,
      par: 2,
      init: { hunger: 30, energy: 85, happy: 70, clean: 70 },
      drift: { hunger: 9, energy: -2, happy: -2, clean: -8 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 45 && st.clean >= 55; },
      failMsg: 'Set up a steady routine: "every 2 ticks -> feed pet" and "every 2 ticks -> bubble wash".',
      solution: [
        { type: 'every', n: 2, action: 'feed' },
        { type: 'every', n: 2, action: 'wash' }
      ]
    },
    {
      id: 8,
      title: 'Fix-It: Broken Care Rule',
      desc: 'Oops! Someone coded "if energy > 80 then recharge pet" backwards. Fix the condition so energy >= 50 and hunger <= 55.',
      hint: 'Change ">" to "<" and 80 to 50, then add "if hunger > 55 then feed pet".',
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
      failMsg: 'Check the first rule! It should recharge when energy is LESS than (<) 50.',
      solution: [
        { type: 'if', stat: 'energy', op: '<', value: 50, thenAction: 'recharge', elseAction: 'none' },
        { type: 'if', stat: 'hunger', op: '>', value: 55, thenAction: 'feed', elseAction: 'none' }
      ]
    },
    {
      id: 9,
      title: 'When Petted Event',
      desc: 'You will pet Pixel on ticks 2 and 4! Add "when petted -> dance" and boost happy to at least 85.',
      hint: 'Add "when petted -> dance" and "change happy by +20".',
      ticks: 4,
      par: 2,
      init: { hunger: 25, energy: 80, happy: 30, clean: 80 },
      drift: { hunger: 3, energy: -2, happy: -4, clean: -1 },
      pettedTicks: [2, 4],
      check: function(st, meta) { return st.happy >= 85 && meta.eventHits >= 2; },
      failMsg: 'Make sure Pixel reacts to being petted with "when petted -> dance" and reaches happy >= 85!',
      solution: [
        { type: 'when', event: 'petted', action: 'dance' },
        { type: 'change', stat: 'happy', delta: 20 }
      ]
    },
    {
      id: 10,
      title: 'Triple-Sensor Care',
      desc: 'Over 8 ticks, hunger, clean, and energy all drift! Keep hunger <= 45, clean >= 60, and energy >= 60.',
      hint: 'Add three "if" rules: one for hunger, one for clean, and one for energy.',
      ticks: 8,
      par: 3,
      init: { hunger: 60, energy: 45, happy: 70, clean: 40 },
      drift: { hunger: 11, energy: -9, happy: -2, clean: -9 },
      pettedTicks: [],
      check: function(st) { return st.hunger <= 45 && st.clean >= 60 && st.energy >= 60; },
      failMsg: 'One of the three stats slipped! Guard hunger (> 45), clean (< 60), and energy (< 60).',
      solution: [
        { type: 'if', stat: 'hunger', op: '>', value: 45, thenAction: 'feed', elseAction: 'none' },
        { type: 'if', stat: 'clean', op: '<', value: 60, thenAction: 'wash', elseAction: 'none' },
        { type: 'if', stat: 'energy', op: '<', value: 60, thenAction: 'recharge', elseAction: 'none' }
      ]
    },
    {
      id: 11,
      title: '12-Tick Healthy Streak',
      desc: 'Keep ALL 4 stats healthy for 12 ticks: hunger <= 50, energy >= 50, happy >= 50, clean >= 50.',
      hint: 'Add four "if" guards — one for each stat!',
      ticks: 12,
      par: 4,
      init: { hunger: 45, energy: 55, happy: 55, clean: 55 },
      drift: { hunger: 9, energy: -8, happy: -8, clean: -8 },
      pettedTicks: [6],
      check: function(st) { return st.hunger <= 50 && st.energy >= 50 && st.happy >= 50 && st.clean >= 50; },
      failMsg: 'Keep all 4 bars in the healthy zone! Guard hunger, energy, happy, and clean.',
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
      desc: '12 ticks + petted events on ticks 4 & 8! Keep all 4 stats healthy (hunger <= 45, others >= 55) in <= 4 blocks for the efficiency bonus star!',
      hint: 'Combine if/else (hunger vs play), energy guard, clean guard, and when petted -> dance!',
      ticks: 12,
      par: 4,
      init: { hunger: 50, energy: 50, happy: 50, clean: 50 },
      drift: { hunger: 10, energy: -9, happy: -9, clean: -9 },
      pettedTicks: [4, 8],
      check: function(st, meta) {
        return st.hunger <= 45 && st.energy >= 55 && st.happy >= 55 && st.clean >= 55 && meta.eventHits >= 2;
      },
      failMsg: 'Almost a Master Keeper! Keep hunger <= 45, all other stats >= 55, and dance when petted.',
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
    return tickActs;
  }

  function simulateLevel(level, blocks) {
    var st = {
      hunger: level.init.hunger,
      energy: level.init.energy,
      happy: level.init.happy,
      clean: level.init.clean
    };
    var meta = { actions: [], eventHits: 0, minEnergy: st.energy };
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
    return { pass: pass, bonusStar: bonusStar, finalStats: st, meta: meta, history: history };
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
    wobble: 0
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
      localStorage.setItem('pixelpet' + id, bonus ? '2' : '1');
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
    if (includeNone) list.unshift({ v: 'none', l: 'nothing' });
    return list;
  }

  function renderWorkspace() {
    var ws = $('ppWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (!state.blocks.length) {
      var emp = document.createElement('div');
      emp.className = 'pp-empty';
      emp.textContent = 'Click blocks above to build your Pixel Pet rules.';
      ws.appendChild(emp);
      return;
    }
    state.blocks.forEach(function(b, idx) {
      var row = document.createElement('div');
      var cls = b.type === 'action' ? 'act' : (b.type === 'set' || b.type === 'change' ? 'var' : 'rule');
      row.className = 'pp-block pp-block--' + cls;

      if (b.type === 'action') {
        row.appendChild(document.createTextNode(ACTION_LABELS[b.action] || b.action));
      } else if (b.type === 'set') {
        row.appendChild(document.createTextNode('set'));
        row.appendChild(makeSelect(STATS, b.stat, function(v) { b.stat = v; }));
        row.appendChild(document.createTextNode('to'));
        row.appendChild(makeNum(b.value, 0, 100, function(v) { b.value = v; }));
      } else if (b.type === 'change') {
        row.appendChild(document.createTextNode('change'));
        row.appendChild(makeSelect(STATS, b.stat, function(v) { b.stat = v; }));
        row.appendChild(document.createTextNode('by'));
        row.appendChild(makeNum(b.delta, -50, 50, function(v) { b.delta = v; }));
      } else if (b.type === 'if') {
        row.appendChild(document.createTextNode('if'));
        row.appendChild(makeSelect(STATS, b.stat, function(v) { b.stat = v; }));
        row.appendChild(makeSelect(['>', '<'], b.op, function(v) { b.op = v; }));
        row.appendChild(makeNum(b.value, 0, 100, function(v) { b.value = v; }));
        row.appendChild(document.createTextNode('then'));
        row.appendChild(makeSelect(actionOpts(false), b.thenAction, function(v) { b.thenAction = v; }));
        row.appendChild(document.createTextNode('else'));
        row.appendChild(makeSelect(actionOpts(true), b.elseAction || 'none', function(v) { b.elseAction = v; }));
      } else if (b.type === 'every') {
        row.appendChild(document.createTextNode('every'));
        row.appendChild(makeNum(b.n, 1, 6, function(v) { b.n = v; }));
        row.appendChild(document.createTextNode('ticks'));
        row.appendChild(makeSelect(actionOpts(false), b.action, function(v) { b.action = v; }));
      } else if (b.type === 'when') {
        row.appendChild(document.createTextNode('when'));
        row.appendChild(makeSelect(EVENTS, b.event, function(v) { b.event = v; }));
        row.appendChild(document.createTextNode('→'));
        row.appendChild(makeSelect(actionOpts(false), b.action, function(v) { b.action = v; }));
      } else if (b.type === 'repeat') {
        row.appendChild(document.createTextNode('repeat'));
        row.appendChild(makeNum(b.count, 1, 6, function(v) { b.count = v; }));
        row.appendChild(document.createTextNode('×'));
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
    state.mode = 'level';
    state.levelIdx = clamp(idx, 0, LEVELS.length - 1);
    var lv = LEVELS[state.levelIdx];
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
    if ($('ppPar')) $('ppPar').textContent = 'Goal: <= ' + lv.par + (lv.par === 1 ? ' block' : ' blocks');
    updatePaletteForLevel(lv.id);
    renderLevels();
    renderWorkspace();
    setFeedback('Add blocks above and press Run Rules to care for your Pixel Pet.', '');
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
    if ($('ppLevelTitle')) $('ppLevelTitle').textContent = 'Free Pet Sandbox · ' + state.petName;
    if ($('ppLevelDesc')) $('ppLevelDesc').textContent = 'Customise your Pixel Pet, code fun care rules, pet them, and save to My Pets or Showcase!';
    if ($('ppPar')) $('ppPar').textContent = 'Free Studio';
    renderLevels();
    renderWorkspace();
    setFeedback('Free Pet Sandbox ready! Customise your pet or run your own care rules.', '');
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
      setFeedback(state.petName + ' ran ' + state.blocks.length + ' rule(s) on tick ' + state.tick + '!', 'pass');
      return;
    }

    var lv = LEVELS[state.levelIdx];
    var res = simulateLevel(lv, state.blocks);
    state.stats = Object.assign({}, res.finalStats);
    state.tick = lv.ticks;

    var lastHist = res.history[res.history.length - 1];
    if (lastHist && lastHist.acts && lastHist.acts.length) {
      triggerFx(lastHist.acts[lastHist.acts.length - 1]);
    }

    if (res.pass) {
      saveLevelDone(lv.id, res.bonusStar);
      renderLevels();
      if (root.ThinkaSynth) root.ThinkaSynth.soccerCheer();
      var bonusTxt = res.bonusStar ? ' ★ Efficiency bonus star!' : '';
      setFeedback('Awesome! Level ' + lv.id + ' complete!' + bonusTxt, 'pass');
      if ($('ppNextBtn') && state.levelIdx < LEVELS.length - 1) $('ppNextBtn').hidden = false;
    } else {
      state.wobble = 24;
      setFeedback(lv.failMsg, 'retry');
    }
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
    setFeedback('Tick ' + state.tick + ': Hunger ' + state.stats.hunger + ', Energy ' + state.stats.energy + ', Happy ' + state.stats.happy + ', Clean ' + state.stats.clean + '.', '');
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

  function drawStatBar(g, x, y, w, h, label, val, col, invert) {
    g.fillStyle(0xFFFFFF, 1);
    g.fillRoundedRect(x, y, w, h, 10);
    g.lineStyle(3, 0x241C35, 1);
    g.strokeRoundedRect(x, y, w, h, 10);
    var fillW = Math.max(6, Math.round(((w - 8) * clamp(val, 0, 100)) / 100));
    g.fillStyle(col, 1);
    g.fillRoundedRect(x + 4, y + 4, fillW, h - 8, 7);
    // Healthy marker
    var markX = x + Math.round(w * (invert ? 0.45 : 0.55));
    g.lineStyle(2, 0x241C35, 0.55);
    g.lineBetween(markX, y + 3, markX, y + h - 3);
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
          this.titleTxt = this.add.text(36, 20, 'THINKA PIXEL PET LAB', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '24px', fontStyle: 'bold', color: '#241C35'
          });
          this.tickTxt = this.add.text(1330, 22, 'Tick 0 / 1', {
            fontFamily: '"Andika", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#241C35'
          }).setOrigin(1, 0);
          this.barLabels = {};
          var defs = [
            { k: 'hunger', x: 36, lbl: 'HUNGER (low = full)' },
            { k: 'energy', x: 366, lbl: 'ENERGY' },
            { k: 'happy', x: 696, lbl: 'HAPPY' },
            { k: 'clean', x: 1026, lbl: 'CLEAN' }
          ];
          for (var i = 0; i < defs.length; i++) {
            var d = defs[i];
            this.barLabels[d.k] = this.add.text(d.x + 6, 62, d.lbl, {
              fontFamily: '"Andika", system-ui, sans-serif',
              fontSize: '15px', fontStyle: 'bold', color: '#241C35'
            });
          }
          this.moodTxt = this.add.text(683, 668, 'Pixel feels happy!', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '22px', fontStyle: 'bold', color: '#241C35'
          }).setOrigin(0.5, 0.5);
        },
        update: function() {
          this.t += 0.05;
          var g = this.g;
          g.clear();

          // Warm Pet Lab room background
          g.fillStyle(0xFBF6EC, 1);
          g.fillRect(0, 0, 1366, 768);

          // Upper wall + lab baseboard
          g.fillStyle(0xF3EBD8, 1);
          g.fillRect(0, 130, 1366, 390);
          g.fillStyle(0xE8D8B9, 1);
          g.fillRect(0, 520, 1366, 248);
          g.lineStyle(4, 0x241C35, 1);
          g.lineBetween(0, 520, 1366, 520);

          // Lab window with SA sunrise & jacaranda tree
          g.fillStyle(0xD6F4F0, 1);
          g.fillRoundedRect(460, 165, 446, 210, 18);
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(815, 225, 34);
          g.fillStyle(0x8B6CF6, 0.75);
          g.fillCircle(535, 325, 42);
          g.fillCircle(575, 338, 34);
          g.fillStyle(0x1FA463, 0.85);
          g.fillRect(460, 340, 446, 35);
          g.lineStyle(4, 0x241C35, 1);
          g.strokeRoundedRect(460, 165, 446, 210, 18);
          g.lineBetween(683, 165, 683, 375);

          // Floor rug
          g.fillStyle(0xE0F7F4, 1);
          g.fillEllipse(683, 585, 560, 110);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeEllipse(683, 585, 560, 110);

          // Station 1: Food bowl (bottom-left)
          g.fillStyle(0xFF5A1F, 1);
          g.fillRoundedRect(130, 565, 150, 46, 14);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(130, 565, 150, 46, 14);
          g.fillStyle(0xFFC233, 1);
          g.fillEllipse(205, 566, 120, 22);
          g.strokeEllipse(205, 566, 120, 22);

          // Station 2: Solar Charger Pad (top-left)
          g.fillStyle(0x14B8A6, 1);
          g.fillRoundedRect(115, 290, 190, 110, 16);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(115, 290, 190, 110, 16);
          g.lineBetween(178, 290, 178, 400);
          g.lineBetween(242, 290, 242, 400);
          g.lineBetween(115, 345, 305, 345);
          g.fillStyle(0xFFC233, 1);
          g.fillTriangle(205, 308, 185, 352, 208, 352);
          g.fillTriangle(205, 386, 226, 342, 202, 342);

          // Station 3: Bubble Bath Tub (bottom-right)
          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(1040, 520, 210, 96, 26);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(1040, 520, 210, 96, 26);
          g.fillStyle(0x8BE5DC, 1);
          g.fillEllipse(1145, 524, 178, 28);
          g.fillCircle(1095, 506, 14);
          g.fillCircle(1135, 500, 18);
          g.fillCircle(1180, 508, 13);

          // Station 4: Bouncy Toy Ball (right)
          var ballY = 445 + Math.abs(Math.sin(this.t * 2.2)) * -24;
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(1025, ballY, 30);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeCircle(1025, ballY, 30);
          g.fillStyle(0xFF5A1F, 1);
          g.fillCircle(1018, ballY - 6, 9);

          // Live Stat Bars
          var st = state.stats;
          drawStatBar(g, 36, 86, 304, 28, 'HUNGER', st.hunger, st.hunger > 55 ? 0x8B6CF6 : 0xFF5A1F, true);
          drawStatBar(g, 366, 86, 304, 28, 'ENERGY', st.energy, st.energy < 40 ? 0x8B6CF6 : 0xFFC233, false);
          drawStatBar(g, 696, 86, 304, 28, 'HAPPY', st.happy, st.happy < 45 ? 0x8B6CF6 : 0x1FA463, false);
          drawStatBar(g, 1026, 86, 304, 28, 'CLEAN', st.clean, st.clean < 45 ? 0x8B6CF6 : 0x14B8A6, false);

          this.barLabels.hunger.setText('HUNGER: ' + st.hunger + ' (low = full)');
          this.barLabels.energy.setText('ENERGY: ' + st.energy);
          this.barLabels.happy.setText('HAPPY: ' + st.happy);
          this.barLabels.clean.setText('CLEAN: ' + st.clean);
          this.tickTxt.setText(state.mode === 'sandbox' ? ('Sandbox Tick ' + state.tick) : ('Tick ' + state.tick + ' / ' + state.maxTicks));

          // Animated Thinka Pixel Pet
          if (state.wobble > 0) state.wobble--;
          if (state.actionTimer > 0) state.actionTimer--;
          var wobX = state.wobble > 0 ? Math.sin(state.wobble * 1.1) * 14 : 0;
          var hopY = state.actionTimer > 0 ? -Math.abs(Math.sin(this.t * 5)) * 28 : Math.sin(this.t * 1.6) * 7;
          var px = 683 + wobX;
          var py = 465 + hopY;
          var bodyCol = COLOURS[state.petColour] || 0x14B8A6;

          // Shadow
          g.fillStyle(0x241C35, 0.16);
          g.fillEllipse(px, 588, 170, 32);

          // Wagging tail
          var tailAng = Math.sin(this.t * 4.5) * 18;
          g.lineStyle(9, 0x241C35, 1);
          g.lineBetween(px + 86, py + 48, px + 132, py + 24 + tailAng);
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(px + 136, py + 22 + tailAng, 13);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeCircle(px + 136, py + 22 + tailAng, 13);

          // Ears / Antennas
          if (state.petEars === 'antenna') {
            g.lineStyle(5, 0x241C35, 1);
            g.lineBetween(px - 44, py - 88, px - 68, py - 138);
            g.lineBetween(px + 44, py - 88, px + 68, py - 138);
            g.fillStyle(0xFFC233, 1); g.fillCircle(px - 70, py - 142, 13); g.strokeCircle(px - 70, py - 142, 13);
            g.fillStyle(0xFF5A1F, 1); g.fillCircle(px + 70, py - 142, 13); g.strokeCircle(px + 70, py - 142, 13);
          } else if (state.petEars === 'bunny') {
            g.fillStyle(bodyCol, 1);
            g.fillRoundedRect(px - 62, py - 170, 32, 90, 16);
            g.fillRoundedRect(px + 30, py - 170, 32, 90, 16);
            g.lineStyle(4, 0x241C35, 1);
            g.strokeRoundedRect(px - 62, py - 170, 32, 90, 16);
            g.strokeRoundedRect(px + 30, py - 170, 32, 90, 16);
          } else if (state.petEars === 'cat') {
            g.fillStyle(bodyCol, 1);
            g.fillTriangle(px - 74, py - 76, px - 46, py - 146, px - 14, py - 82);
            g.fillTriangle(px + 74, py - 76, px + 46, py - 146, px + 14, py - 82);
            g.lineStyle(4, 0x241C35, 1);
            g.strokeTriangle(px - 74, py - 76, px - 46, py - 146, px - 14, py - 82);
            g.strokeTriangle(px + 74, py - 76, px + 46, py - 146, px + 14, py - 82);
          } else if (state.petEars === 'crown') {
            g.fillStyle(0xFFC233, 1);
            g.fillTriangle(px - 56, py - 86, px - 46, py - 142, px - 16, py - 94);
            g.fillTriangle(px - 22, py - 86, px, py - 152, px + 22, py - 86);
            g.fillTriangle(px + 16, py - 94, px + 46, py - 142, px + 56, py - 86);
            g.lineStyle(4, 0x241C35, 1);
            g.strokeRect(px - 56, py - 96, 112, 16);
          }

          // Feet
          g.fillStyle(0xFF5A1F, 1);
          g.fillRoundedRect(px - 62, py + 76, 44, 28, 12);
          g.fillRoundedRect(px + 18, py + 76, 44, 28, 12);
          g.lineStyle(4, 0x241C35, 1);
          g.strokeRoundedRect(px - 62, py + 76, 44, 28, 12);
          g.strokeRoundedRect(px + 18, py + 76, 44, 28, 12);

          // Main Pet Body
          g.fillStyle(bodyCol, 1);
          g.fillRoundedRect(px - 96, py - 88, 192, 172, 46);
          g.lineStyle(5, 0x241C35, 1);
          g.strokeRoundedRect(px - 96, py - 88, 192, 172, 46);

          // Face screen
          g.fillStyle(0x241C35, 1);
          g.fillRoundedRect(px - 68, py - 58, 136, 94, 24);

          // Expressive eyes (blink periodically)
          var blinking = (Math.floor(this.t * 10) % 45) === 0;
          var isHappy = st.happy >= 55 && st.hunger <= 55 && st.energy >= 40;
          if (blinking) {
            g.lineStyle(5, 0xFFC233, 1);
            g.lineBetween(px - 42, py - 18, px - 18, py - 18);
            g.lineBetween(px + 18, py - 18, px + 42, py - 18);
          } else {
            g.fillStyle(isHappy ? 0xFFC233 : 0x8B6CF6, 1);
            g.fillCircle(px - 30, py - 18, 14);
            g.fillCircle(px + 30, py - 18, 14);
            g.fillStyle(0xFFFFFF, 1);
            g.fillCircle(px - 26, py - 23, 4.5);
            g.fillCircle(px + 34, py - 23, 4.5);
          }

          // Mouth
          g.lineStyle(4, 0xFBF6EC, 1);
          if (isHappy) {
            g.beginPath();
            g.arc(px, py + 4, 20, 0.2, Math.PI - 0.2, false);
            g.strokePath();
          } else {
            g.lineBetween(px - 16, py + 14, px + 16, py + 14);
          }

          // Accessory
          if (state.petAcc === 'bowtie') {
            g.fillStyle(0xFF5A1F, 1);
            g.fillTriangle(px, py + 62, px - 26, py + 48, px - 26, py + 76);
            g.fillTriangle(px, py + 62, px + 26, py + 48, px + 26, py + 76);
            g.fillCircle(px, py + 62, 8);
          } else if (state.petAcc === 'shades') {
            g.fillStyle(0x14B8A6, 0.85);
            g.fillRoundedRect(px - 54, py - 34, 46, 26, 8);
            g.fillRoundedRect(px + 8, py - 34, 46, 26, 8);
            g.lineStyle(3, 0xFFC233, 1);
            g.strokeRoundedRect(px - 54, py - 34, 46, 26, 8);
            g.strokeRoundedRect(px + 8, py - 34, 46, 26, 8);
            g.lineBetween(px - 8, py - 22, px + 8, py - 22);
          } else if (state.petAcc === 'scarf') {
            g.fillStyle(0x8B6CF6, 1);
            g.fillRoundedRect(px - 78, py + 52, 156, 22, 10);
            g.fillRoundedRect(px + 32, py + 66, 24, 34, 8);
          } else if (state.petAcc === 'star') {
            g.fillStyle(0xFFC233, 1);
            g.fillCircle(px + 54, py + 56, 14);
            g.lineStyle(2.5, 0x241C35, 1);
            g.strokeCircle(px + 54, py + 56, 14);
          }

          // Bubbles & sparkles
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

          // Mood label
          var mood = st.hunger > 60 ? 'is feeling hungry!' :
                     st.energy < 35 ? 'needs solar energy!' :
                     st.clean < 40 ? 'wants a bubble wash!' :
                     st.happy >= 75 ? 'is super happy!' : 'is ready to play!';
          this.moodTxt.setText((state.petName || 'Pixel') + ' ' + mood);
        }
      };

      root.ThinkaPhaser.mount(container, {
        width: 1366,
        height: 768,
        backgroundColor: '#FBF6EC',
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
    if ($('ppHintBtn')) $('ppHintBtn').addEventListener('click', function() {
      var lv = LEVELS[state.levelIdx];
      setFeedback('Hint: ' + (state.mode === 'sandbox' ? 'Try combining "when petted -> dance" with "if hunger > 50 then feed pet"!' : lv.hint), '');
    });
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
    getState: function() { return state; }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function() {
      wireUI();
      selectLevel(0);
      mountStage();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
