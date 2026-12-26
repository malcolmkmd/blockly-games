/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Beat Lab — Grades 1–9 Phaser 3 + Web Audio rhythm & music coding studio.
 * 12 deterministic guided levels + Free Studio with South African starter kits.
 * 100% offline: zero audio files, zero network calls.
 */
(function(root) {
  'use strict';

  var TRACKS = [
    { id: 'kick',    label: 'Kick',     color: '#FF5A1F', hex: 0xFF5A1F, note: 'C2' },
    { id: 'snare',   label: 'Snare',    color: '#FFC233', hex: 0xFFC233, note: 'D3' },
    { id: 'hihat',   label: 'Hi-Hat',   color: '#14B8A6', hex: 0x14B8A6, note: 'F#5' },
    { id: 'logdrum', label: 'Log/Bass', color: '#8B6CF6', hex: 0x8B6CF6, note: 'G2' },
    { id: 'marimba', label: 'Marimba',  color: '#1FA463', hex: 0x1FA463, note: 'C5' }
  ];

  var STARTER_KITS = {
    amapiano: {
      name: 'Amapiano Log-Drum',
      bpm: 112,
      steps: 8,
      grid: {
        kick:    [1,0,0,0, 1,0,0,0],
        snare:   [0,0,1,0, 0,0,1,0],
        hihat:   [1,1,1,1, 1,1,1,1],
        logdrum: [0,0,1,1, 0,1,0,1],
        marimba: [1,0,0,1, 0,0,1,0]
      }
    },
    kwaito: {
      name: 'Kwaito Groove',
      bpm: 102,
      steps: 8,
      grid: {
        kick:    [1,0,0,1, 1,0,0,0],
        snare:   [0,0,1,0, 0,0,1,0],
        hihat:   [1,0,1,0, 1,0,1,1],
        logdrum: [1,0,0,0, 0,1,1,0],
        marimba: [0,1,0,0, 1,0,0,1]
      }
    },
    hiphop: {
      name: 'Hip-Hop Boom-Bap',
      bpm: 94,
      steps: 8,
      grid: {
        kick:    [1,0,0,1, 0,1,0,0],
        snare:   [0,0,1,0, 0,0,1,0],
        hihat:   [1,1,1,1, 1,1,1,1],
        logdrum: [1,0,0,0, 0,0,1,0],
        marimba: [1,0,0,0, 1,0,0,0]
      }
    },
    marimba: {
      name: 'Marimba Dance',
      bpm: 118,
      steps: 8,
      grid: {
        kick:    [1,0,1,0, 1,0,1,0],
        snare:   [0,0,0,1, 0,0,0,1],
        hihat:   [1,1,0,1, 1,1,0,1],
        logdrum: [1,0,0,0, 1,0,0,0],
        marimba: [1,0,1,1, 0,1,1,0]
      }
    }
  };

  function emptyGrid(steps) {
    var g = {};
    for (var i = 0; i < TRACKS.length; i++) {
      g[TRACKS[i].id] = [];
      for (var s = 0; s < steps; s++) g[TRACKS[i].id].push(0);
    }
    return g;
  }

  function cloneGrid(g, steps) {
    var out = emptyGrid(steps);
    if (!g) return out;
    for (var i = 0; i < TRACKS.length; i++) {
      var id = TRACKS[i].id;
      var src = g[id] || [];
      for (var s = 0; s < steps; s++) out[id][s] = src[s] ? 1 : 0;
    }
    return out;
  }

  // Deterministic program compiler: converts blocks + grid into timed step events.
  // Each event: { step: number, bar: number, inst: string, bpm: number }
  function compileProgram(blocks, grid, baseBpm) {
    var events = [];
    var bpm = baseBpm || 110;
    var stepCursor = 0;
    var defs = {};
    var usedTypes = {};
    var maxRepeatDepth = 0;
    var tempoChanges = 0;
    var callCount = 0;
    var ifBarTriggered = 0;

    // Pre-collect function definitions
    for (var d = 0; d < (blocks || []).length; d++) {
      var blk = blocks[d];
      if (blk && blk.type === 'define' && blk.name) {
        defs[blk.name] = blk.body || [];
        usedTypes.define = true;
      }
    }

    function emitGridBar(g, stepCount, barIdx) {
      var n = stepCount || 4;
      for (var s = 0; s < n; s++) {
        for (var t = 0; t < TRACKS.length; t++) {
          var tid = TRACKS[t].id;
          if (g && g[tid] && g[tid][s]) {
            events.push({ step: stepCursor + s, bar: barIdx, inst: tid, bpm: bpm });
          }
        }
      }
      stepCursor += n;
    }

    function runList(list, depth, barCtx) {
      if (!list || depth > 8 || stepCursor > 128) return;
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (!b || !b.type) continue;
        usedTypes[b.type] = true;
        if (b.type === 'define') {
          continue; // already collected
        } else if (b.type === 'play') {
          var inst = b.inst || 'kick';
          events.push({ step: stepCursor, bar: Math.floor(stepCursor / 4) + 1, inst: inst, bpm: bpm });
          stepCursor += 1;
        } else if (b.type === 'play_chord') {
          var insts = b.insts || ['kick', 'bass'];
          for (var c = 0; c < insts.length; c++) {
            events.push({ step: stepCursor, bar: Math.floor(stepCursor / 4) + 1, inst: insts[c], bpm: bpm });
          }
          stepCursor += 1;
        } else if (b.type === 'rest') {
          stepCursor += (b.steps || 1);
        } else if (b.type === 'play_grid') {
          var gSteps = b.steps || (grid && grid.kick ? grid.kick.length : 4);
          emitGridBar(grid, gSteps, barCtx || (Math.floor(stepCursor / 4) + 1));
        } else if (b.type === 'set_tempo') {
          var nextBpm = Number(b.bpm) || 120;
          if (nextBpm !== bpm) tempoChanges++;
          bpm = nextBpm;
        } else if (b.type === 'repeat') {
          var count = Math.max(1, Math.min(16, Number(b.times) || 2));
          var nextDepth = depth + 1;
          if (nextDepth > maxRepeatDepth) maxRepeatDepth = nextDepth;
          for (var r = 0; r < count; r++) {
            runList(b.body || [], nextDepth, r + 1);
          }
        } else if (b.type === 'call') {
          callCount++;
          var fnBody = defs[b.name];
          if (fnBody) {
            runList(fnBody, depth + 1, barCtx);
          }
        } else if (b.type === 'if_bar') {
          var curBar = barCtx || (Math.floor(stepCursor / 4) + 1);
          var targetBar = Number(b.bar) || 4;
          if (curBar === targetBar) {
            ifBarTriggered++;
            runList(b.body || [], depth + 1, curBar);
          }
        }
      }
    }

    if (!blocks || blocks.length === 0) {
      // Pure grid playback when no code blocks are added
      var gLen = (grid && grid.kick) ? grid.kick.length : 4;
      emitGridBar(grid, gLen, 1);
    } else {
      runList(blocks, 0, 1);
    }

    return {
      events: events,
      totalSteps: Math.max(1, stepCursor),
      usedTypes: usedTypes,
      maxRepeatDepth: maxRepeatDepth,
      tempoChanges: tempoChanges,
      callCount: callCount,
      ifBarTriggered: ifBarTriggered
    };
  }

  function signatureOf(events) {
    return events.map(function(e) { return e.step + ':' + e.inst; }).sort().join('|');
  }

  var LEVELS = [
    {
      id: 1, tier: 'A', grades: 'Gr 1–3', concept: 'Pattern',
      title: 'Four on the Floor',
      goal: 'Tap all 4 Kick pads on the grid, then press Play.',
      steps: 4, bpm: 108, mode: 'grid',
      startGrid: {},
      startBlocks: [],
      palette: ['play_grid'],
      targetGrid: { kick: [1,1,1,1] },
      solutionGrid: { kick: [1,1,1,1] },
      solutionBlocks: [],
      check: function(comp) {
        var kicks = comp.events.filter(function(e) { return e.inst === 'kick'; }).map(function(e) { return e.step; }).sort(function(a,b){return a-b;});
        return kicks.join(',') === '0,1,2,3';
      }
    },
    {
      id: 2, tier: 'A', grades: 'Gr 1–3', concept: 'Sequencing',
      title: 'Backbeat Snares',
      goal: 'Add Snare pads on beats 2 and 4 under the Kick beats.',
      steps: 4, bpm: 108, mode: 'grid',
      startGrid: { kick: [1,0,1,0] },
      startBlocks: [],
      palette: ['play_grid'],
      targetGrid: { kick: [1,0,1,0], snare: [0,1,0,1] },
      solutionGrid: { kick: [1,0,1,0], snare: [0,1,0,1] },
      solutionBlocks: [],
      check: function(comp) {
        var hasK0 = comp.events.some(function(e){return e.inst==='kick'&&e.step===0;});
        var hasK2 = comp.events.some(function(e){return e.inst==='kick'&&e.step===2;});
        var hasS1 = comp.events.some(function(e){return e.inst==='snare'&&e.step===1;});
        var hasS3 = comp.events.some(function(e){return e.inst==='snare'&&e.step===3;});
        return hasK0 && hasK2 && hasS1 && hasS3;
      }
    },
    {
      id: 3, tier: 'A', grades: 'Gr 1–3', concept: 'Code sequence',
      title: 'Code a Beat',
      goal: 'Snap 4 blocks in order: Play Kick, Rest, Play Snare, Rest.',
      steps: 4, bpm: 108, mode: 'blocks',
      startGrid: {},
      startBlocks: [],
      palette: ['play_kick', 'rest', 'play_snare'],
      solutionGrid: {},
      solutionBlocks: [
        { type: 'play', inst: 'kick' },
        { type: 'rest', steps: 1 },
        { type: 'play', inst: 'snare' },
        { type: 'rest', steps: 1 }
      ],
      check: function(comp) {
        return comp.totalSteps === 4 &&
          comp.events.some(function(e){return e.inst==='kick'&&e.step===0;}) &&
          comp.events.some(function(e){return e.inst==='snare'&&e.step===2;}) &&
          comp.events.length === 2;
      }
    },
    {
      id: 4, tier: 'A', grades: 'Gr 1–3', concept: 'Loop',
      title: 'Loop the Bar',
      goal: 'Use a Repeat 4× block to play the 4-beat grid 4 times.',
      steps: 4, bpm: 112, mode: 'blocks',
      startGrid: { kick: [1,0,1,0], snare: [0,1,0,1] },
      startBlocks: [],
      palette: ['repeat_4_grid', 'play_grid'],
      solutionGrid: { kick: [1,0,1,0], snare: [0,1,0,1] },
      solutionBlocks: [
        { type: 'repeat', times: 4, body: [{ type: 'play_grid', steps: 4 }] }
      ],
      check: function(comp) {
        return !!comp.usedTypes.repeat && comp.totalSteps === 16 && comp.events.length >= 16;
      }
    },
    {
      id: 5, tier: 'A', grades: 'Gr 1–3', concept: 'Listening + debugging',
      title: 'Copy Thinka Bot',
      goal: 'Press Hear Groove, then match Kick (1,3), Snare (2,4), and Hi-Hat (1,2,3,4).',
      steps: 4, bpm: 110, mode: 'grid',
      startGrid: { kick: [1,0,0,0], snare: [0,1,0,0], hihat: [1,0,1,0] },
      startBlocks: [],
      palette: ['play_grid'],
      targetGrid: { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1] },
      solutionGrid: { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1] },
      solutionBlocks: [],
      check: function(comp) {
        var target = compileProgram([], { kick:[1,0,1,0], snare:[0,1,0,1], hihat:[1,1,1,1] }, 110);
        return signatureOf(comp.events) === signatureOf(target.events);
      }
    },
    {
      id: 6, tier: 'B', grades: 'Gr 4–6', concept: 'Multiple tracks',
      title: 'Drop the Bass',
      goal: 'Add Log/Bass pads on beats 1 and 3 underneath the drum groove.',
      steps: 4, bpm: 112, mode: 'grid',
      startGrid: { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1] },
      startBlocks: [],
      palette: ['play_grid'],
      targetGrid: { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1], logdrum: [1,0,1,0] },
      solutionGrid: { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1], logdrum: [1,0,1,0] },
      solutionBlocks: [],
      check: function(comp) {
        var hasB0 = comp.events.some(function(e){return e.inst==='logdrum'&&e.step===0;});
        var hasB2 = comp.events.some(function(e){return e.inst==='logdrum'&&e.step===2;});
        var hasK0 = comp.events.some(function(e){return e.inst==='kick'&&e.step===0;});
        return hasB0 && hasB2 && hasK0;
      }
    },
    {
      id: 7, tier: 'B', grades: 'Gr 4–6', concept: 'Loop of a longer pattern',
      title: 'Two-Bar Groove',
      goal: 'Repeat the 8-step (2-bar) Amapiano grid 4 times with a Repeat block.',
      steps: 8, bpm: 112, mode: 'blocks',
      startGrid: STARTER_KITS.amapiano.grid,
      startBlocks: [],
      palette: ['repeat_4_grid8', 'play_grid8'],
      solutionGrid: STARTER_KITS.amapiano.grid,
      solutionBlocks: [
        { type: 'repeat', times: 4, body: [{ type: 'play_grid', steps: 8 }] }
      ],
      check: function(comp) {
        return !!comp.usedTypes.repeat && comp.totalSteps === 32 && comp.events.length >= 24;
      }
    },
    {
      id: 8, tier: 'B', grades: 'Gr 4–6', concept: 'Nested loops',
      title: 'Nested Beat Machine',
      goal: 'Use a nested Repeat: 2 outer bars × 2 inner (Kick + Snare) hits.',
      steps: 8, bpm: 116, mode: 'blocks',
      startGrid: {},
      startBlocks: [],
      palette: ['nested_repeat_2x2', 'play_kick', 'play_snare'],
      solutionGrid: {},
      solutionBlocks: [
        {
          type: 'repeat', times: 2,
          body: [
            { type: 'repeat', times: 2, body: [
              { type: 'play', inst: 'kick' },
              { type: 'play', inst: 'snare' }
            ]}
          ]
        }
      ],
      check: function(comp) {
        return comp.maxRepeatDepth >= 2 && comp.totalSteps === 8 && comp.events.length === 8;
      }
    },
    {
      id: 9, tier: 'B', grades: 'Gr 4–6', concept: 'Functions',
      title: 'Chorus Function',
      goal: 'Define a "chorus" function and call it twice so it plays 2 times.',
      steps: 4, bpm: 114, mode: 'blocks',
      startGrid: { kick: [1,0,1,0], snare: [0,1,0,1], marimba: [1,0,1,1] },
      startBlocks: [],
      palette: ['define_chorus', 'call_chorus'],
      solutionGrid: { kick: [1,0,1,0], snare: [0,1,0,1], marimba: [1,0,1,1] },
      solutionBlocks: [
        { type: 'define', name: 'chorus', body: [{ type: 'play_grid', steps: 4 }] },
        { type: 'call', name: 'chorus' },
        { type: 'call', name: 'chorus' }
      ],
      check: function(comp) {
        return !!comp.usedTypes.define && comp.callCount >= 2 && comp.totalSteps >= 8;
      }
    },
    {
      id: 10, tier: 'C', grades: 'Gr 7–9', concept: 'Song structure',
      title: 'Full Track Arrangement',
      goal: 'Arrange Intro → Verse → Chorus → Chorus using section functions.',
      steps: 4, bpm: 115, mode: 'blocks',
      startGrid: { kick: [1,0,1,0], snare: [0,1,0,1], logdrum: [0,1,0,1], marimba: [1,1,0,1] },
      startBlocks: [
        { type: 'define', name: 'intro', body: [{ type: 'play', inst: 'hihat' }, { type: 'play', inst: 'hihat' }, { type: 'play', inst: 'marimba' }, { type: 'play', inst: 'hihat' }] },
        { type: 'define', name: 'verse', body: [{ type: 'play', inst: 'kick' }, { type: 'play', inst: 'hihat' }, { type: 'play', inst: 'snare' }, { type: 'play', inst: 'hihat' }] },
        { type: 'define', name: 'chorus', body: [{ type: 'play_grid', steps: 4 }] }
      ],
      palette: ['call_intro', 'call_verse', 'call_chorus'],
      solutionGrid: { kick: [1,0,1,0], snare: [0,1,0,1], logdrum: [0,1,0,1], marimba: [1,1,0,1] },
      solutionBlocks: [
        { type: 'define', name: 'intro', body: [{ type: 'play', inst: 'hihat' }, { type: 'play', inst: 'hihat' }, { type: 'play', inst: 'marimba' }, { type: 'play', inst: 'hihat' }] },
        { type: 'define', name: 'verse', body: [{ type: 'play', inst: 'kick' }, { type: 'play', inst: 'hihat' }, { type: 'play', inst: 'snare' }, { type: 'play', inst: 'hihat' }] },
        { type: 'define', name: 'chorus', body: [{ type: 'play_grid', steps: 4 }] },
        { type: 'call', name: 'intro' },
        { type: 'call', name: 'verse' },
        { type: 'call', name: 'chorus' },
        { type: 'call', name: 'chorus' }
      ],
      check: function(comp) {
        return !!comp.usedTypes.define && comp.callCount >= 4 && comp.totalSteps === 16;
      }
    },
    {
      id: 11, tier: 'C', grades: 'Gr 7–9', concept: 'Variables / tempo',
      title: 'Chorus Tempo Boost',
      goal: 'Start at 105 BPM for the verse, then boost tempo to 126 BPM for the chorus.',
      steps: 4, bpm: 105, mode: 'blocks',
      startGrid: { kick: [1,0,1,0], snare: [0,1,0,1], logdrum: [1,0,1,1] },
      startBlocks: [
        { type: 'define', name: 'chorus', body: [{ type: 'play_grid', steps: 4 }] }
      ],
      palette: ['set_tempo_105', 'set_tempo_126', 'play_grid', 'call_chorus'],
      solutionGrid: { kick: [1,0,1,0], snare: [0,1,0,1], logdrum: [1,0,1,1] },
      solutionBlocks: [
        { type: 'define', name: 'chorus', body: [{ type: 'play_grid', steps: 4 }] },
        { type: 'set_tempo', bpm: 105 },
        { type: 'play_grid', steps: 4 },
        { type: 'set_tempo', bpm: 126 },
        { type: 'call', name: 'chorus' }
      ],
      check: function(comp) {
        var bpms = {};
        comp.events.forEach(function(e){ bpms[e.bpm] = true; });
        return comp.tempoChanges >= 1 && Object.keys(bpms).length >= 2 && comp.totalSteps >= 8;
      }
    },
    {
      id: 12, tier: 'C', grades: 'Gr 7–9', concept: 'Conditional',
      title: 'Fourth-Bar Drum Fill',
      goal: 'Repeat 4 bars and use "if bar is 4" to drop a Snare + Marimba fill on bar 4.',
      steps: 4, bpm: 116, mode: 'blocks',
      startGrid: { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1] },
      startBlocks: [],
      palette: ['repeat_4_with_bar4_fill', 'play_grid'],
      solutionGrid: { kick: [1,0,1,0], snare: [0,1,0,1], hihat: [1,1,1,1] },
      solutionBlocks: [
        {
          type: 'repeat', times: 4,
          body: [
            { type: 'play_grid', steps: 4 },
            { type: 'if_bar', bar: 4, body: [
              { type: 'play', inst: 'snare' },
              { type: 'play', inst: 'marimba' }
            ]}
          ]
        }
      ],
      check: function(comp) {
        return !!comp.usedTypes.repeat && !!comp.usedTypes.if_bar && comp.ifBarTriggered === 1 && comp.totalSteps >= 18;
      }
    }
  ];

  var PALETTE_DEFS = {
    play_grid: { label: 'Play Grid (4 beats)', block: { type: 'play_grid', steps: 4 }, color: '#14B8A6' },
    play_grid8: { label: 'Play 8-Step Grid', block: { type: 'play_grid', steps: 8 }, color: '#14B8A6' },
    play_kick: { label: 'Play Kick', block: { type: 'play', inst: 'kick' }, color: '#FF5A1F' },
    play_snare: { label: 'Play Snare', block: { type: 'play', inst: 'snare' }, color: '#FFC233' },
    play_hihat: { label: 'Play Hi-Hat', block: { type: 'play', inst: 'hihat' }, color: '#14B8A6' },
    play_logdrum: { label: 'Play Log Drum', block: { type: 'play', inst: 'logdrum' }, color: '#8B6CF6' },
    play_marimba: { label: 'Play Marimba', block: { type: 'play', inst: 'marimba' }, color: '#1FA463' },
    rest: { label: 'Rest (1 beat)', block: { type: 'rest', steps: 1 }, color: '#8E86A0' },
    repeat_4_grid: { label: 'Repeat 4× { Play Grid }', block: { type: 'repeat', times: 4, body: [{ type: 'play_grid', steps: 4 }] }, color: '#FF5A1F' },
    repeat_4_grid8: { label: 'Repeat 4× { Play 8-Step Grid }', block: { type: 'repeat', times: 4, body: [{ type: 'play_grid', steps: 8 }] }, color: '#FF5A1F' },
    nested_repeat_2x2: {
      label: 'Repeat 2× { Repeat 2× { Kick, Snare } }',
      block: { type: 'repeat', times: 2, body: [{ type: 'repeat', times: 2, body: [{ type: 'play', inst: 'kick' }, { type: 'play', inst: 'snare' }] }] },
      color: '#8B6CF6'
    },
    define_chorus: { label: 'Define chorus { Play Grid }', block: { type: 'define', name: 'chorus', body: [{ type: 'play_grid', steps: 4 }] }, color: '#8B6CF6' },
    call_intro: { label: 'Do intro', block: { type: 'call', name: 'intro' }, color: '#1FA463' },
    call_verse: { label: 'Do verse', block: { type: 'call', name: 'verse' }, color: '#14B8A6' },
    call_chorus: { label: 'Do chorus', block: { type: 'call', name: 'chorus' }, color: '#FF5A1F' },
    set_tempo_105: { label: 'Set Tempo 105 BPM', block: { type: 'set_tempo', bpm: 105 }, color: '#FFC233' },
    set_tempo_126: { label: 'Set Tempo 126 BPM', block: { type: 'set_tempo', bpm: 126 }, color: '#FF5A1F' },
    repeat_4_with_bar4_fill: {
      label: 'Repeat 4× { Play Grid + if bar 4: Fill }',
      block: {
        type: 'repeat', times: 4,
        body: [
          { type: 'play_grid', steps: 4 },
          { type: 'if_bar', bar: 4, body: [{ type: 'play', inst: 'snare' }, { type: 'play', inst: 'marimba' }] }
        ]
      },
      color: '#8B6CF6'
    }
  };

  function blockLabel(b) {
    if (!b) return '';
    if (b.type === 'play') return 'Play ' + (b.inst || 'kick');
    if (b.type === 'rest') return 'Rest (' + (b.steps || 1) + ')';
    if (b.type === 'play_grid') return 'Play Grid (' + (b.steps || 4) + ' steps)';
    if (b.type === 'set_tempo') return 'Set Tempo → ' + b.bpm + ' BPM';
    if (b.type === 'define') return 'Define ' + b.name + ' { … }';
    if (b.type === 'call') return 'Do ' + b.name;
    if (b.type === 'if_bar') return 'If bar is ' + b.bar + ' → Play Fill';
    if (b.type === 'repeat') {
      var hasNested = (b.body || []).some(function(x){ return x.type === 'repeat'; });
      var hasIf = (b.body || []).some(function(x){ return x.type === 'if_bar'; });
      if (hasNested) return 'Repeat ' + b.times + '× { Repeat 2× { Kick, Snare } }';
      if (hasIf) return 'Repeat ' + b.times + '× { Grid + if bar 4: Fill }';
      return 'Repeat ' + b.times + '× { Play Grid }';
    }
    return b.type;
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lv) {
      var grid = cloneGrid(lv.solutionGrid, lv.steps);
      var comp = compileProgram(lv.solutionBlocks, grid, lv.bpm);
      var pass = !!lv.check(comp);
      return { id: lv.id, tier: lv.tier, title: lv.title, pass: pass, events: comp.events.length, steps: comp.totalSteps };
    });
  }

  // Export for Node tests (build/test_levels.js)
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      LEVELS: LEVELS,
      STARTER_KITS: STARTER_KITS,
      TRACKS: TRACKS,
      compileProgram: compileProgram,
      verifyAllLevels: verifyAllLevels
    };
    if (typeof window === 'undefined') return;
  }

  // --- Browser / Phaser 3 Studio ---
  var PROGRESS_KEY = 'thinkaBeatLab_progress';
  var BEATS_KEY = 'thinkaBeats_v1';
  var SHOWCASE_KEY = 'thinkaShowcase_beatlab';
  var SHOWCASE_T1_KEY = 'thinkaShowcase_t1';
  var REPORT_KEY = 'thinkaReport_beatlab';

  var state = {
    mode: 'level', // 'level' | 'free'
    levelIdx: 0,
    steps: 4,
    bpm: 110,
    grid: emptyGrid(4),
    blocks: [],
    completed: {},
    playing: false,
    playStep: -1,
    playTimer: 0,
    eqHeights: [12, 18, 10, 22, 14, 20, 11, 16],
    botBob: 0,
    sparkles: [],
    statusKind: 'idle', // 'idle' | 'pass' | 'retry'
    kitKey: 'amapiano'
  };

  var phaserGame = null;
  var sceneRef = null;

  function loadProgress() {
    try {
      var raw = root.localStorage.getItem(PROGRESS_KEY);
      if (raw) state.completed = JSON.parse(raw) || {};
    } catch (e) {}
  }

  function saveProgress() {
    try {
      root.localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.completed));
      // Mirror music stars for hub card
      var doneCount = Object.keys(state.completed).length;
      for (var i = 1; i <= 10; i++) {
        if (state.completed[i]) {
          root.localStorage.setItem('music' + i, '1');
        }
      }
      var beats = [];
      try { beats = JSON.parse(root.localStorage.getItem(BEATS_KEY) || '[]'); } catch (e2) {}
      var concepts = [];
      LEVELS.forEach(function(lv) {
        if (state.completed[lv.id] && concepts.indexOf(lv.concept) === -1) concepts.push(lv.concept);
      });
      var report = 'Beat Lab: ' + doneCount + '/12 levels completed, ' + beats.length + ' tracks saved' +
        (concepts.length ? ' — Learned: ' + concepts.slice(0, 4).join(', ') : '') + '.';
      root.localStorage.setItem(REPORT_KEY, report);
    } catch (e) {}
  }

  function $(id) { return document.getElementById(id); }

  function setFeedback(text, kind) {
    state.statusKind = kind || 'idle';
    var el = $('blFeedback');
    if (!el) return;
    el.textContent = text;
    el.className = 'bl-feedback' + (kind ? ' ' + kind : '');
  }

  function renderDots() {
    var box = $('blLevels');
    if (!box) return;
    box.innerHTML = '';
    LEVELS.forEach(function(lv, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bl-dot' + (state.mode === 'level' && state.levelIdx === idx ? ' active' : '') + (state.completed[lv.id] ? ' done' : '');
      btn.textContent = String(lv.id);
      btn.title = 'Level ' + lv.id + ': ' + lv.title;
      btn.onclick = function() { selectLevel(idx); };
      box.appendChild(btn);
    });
    var freeBtn = document.createElement('button');
    freeBtn.type = 'button';
    freeBtn.className = 'bl-dot free' + (state.mode === 'free' ? ' active' : '');
    freeBtn.textContent = 'Free Studio';
    freeBtn.onclick = function() { selectFreeStudio(state.kitKey); };
    box.appendChild(freeBtn);
  }

  function renderPalette() {
    var pal = $('blPalette');
    if (!pal) return;
    pal.innerHTML = '';
    var keys = state.mode === 'free'
      ? ['play_grid8', 'repeat_4_grid8', 'play_kick', 'play_snare', 'play_logdrum', 'play_marimba', 'rest', 'set_tempo_126']
      : (LEVELS[state.levelIdx].palette || []);
    keys.forEach(function(k) {
      var def = PALETTE_DEFS[k];
      if (!def) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bl-chip';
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

  function renderProgram() {
    var list = $('blProgram');
    if (!list) return;
    list.innerHTML = '';
    if (state.blocks.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'bl-empty';
      empty.textContent = state.mode === 'free'
        ? 'Tap pads on the glowing grid, or add blocks above to arrange a song!'
        : (LEVELS[state.levelIdx].mode === 'grid'
          ? 'Tap the pads on the glowing grid to build this beat, then press Play!'
          : 'Tap blocks above to build your music program.');
      list.appendChild(empty);
      return;
    }
    state.blocks.forEach(function(b, idx) {
      var row = document.createElement('div');
      row.className = 'bl-block';
      var lbl = document.createElement('span');
      lbl.textContent = (idx + 1) + '. ' + blockLabel(b);
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'bl-rm';
      rm.textContent = '×';
      rm.setAttribute('aria-label', 'Remove block');
      rm.onclick = function() {
        state.blocks.splice(idx, 1);
        renderProgram();
      };
      row.appendChild(lbl);
      row.appendChild(rm);
      list.appendChild(row);
    });
  }

  function updateHeaderUI() {
    var lv = LEVELS[state.levelIdx];
    var tierBadge = $('blTierBadge');
    var goalTitle = $('blGoalTitle');
    var goalText = $('blGoalText');
    var kitsRow = $('blKitsRow');
    var hearBtn = $('blHearBtn');
    var bpmVal = $('blBpmVal');

    if (state.mode === 'free') {
      if (tierBadge) tierBadge.textContent = 'Free Studio · SA Kits';
      if (goalTitle) goalTitle.textContent = 'Free Studio — ' + (STARTER_KITS[state.kitKey] ? STARTER_KITS[state.kitKey].name : 'Custom');
      if (goalText) goalText.textContent = 'Tap pads, switch South African starter kits, change BPM, and Save to Showcase!';
      if (kitsRow) kitsRow.hidden = false;
      if (hearBtn) hearBtn.hidden = true;
    } else {
      if (tierBadge) tierBadge.textContent = 'Tier ' + lv.tier + ' · ' + lv.grades;
      if (goalTitle) goalTitle.textContent = 'Level ' + lv.id + ': ' + lv.title;
      if (goalText) goalText.textContent = lv.goal;
      if (kitsRow) kitsRow.hidden = true;
      if (hearBtn) hearBtn.hidden = !lv.targetGrid;
    }
    if (bpmVal) bpmVal.textContent = state.bpm + ' BPM';
    renderDots();
    renderPalette();
    renderProgram();
  }

  function stopPlayback() {
    state.playing = false;
    state.playStep = -1;
    if (state.playTimer) {
      clearTimeout(state.playTimer);
      state.playTimer = 0;
    }
  }

  function selectLevel(idx) {
    stopPlayback();
    state.mode = 'level';
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    var lv = LEVELS[state.levelIdx];
    state.steps = lv.steps;
    state.bpm = lv.bpm;
    state.grid = cloneGrid(lv.startGrid, lv.steps);
    state.blocks = JSON.parse(JSON.stringify(lv.startBlocks || []));
    setFeedback('Build the beat and press Play & Check!', 'idle');
    updateHeaderUI();
  }

  function selectFreeStudio(kitKey) {
    stopPlayback();
    state.mode = 'free';
    state.kitKey = STARTER_KITS[kitKey] ? kitKey : 'amapiano';
    var kit = STARTER_KITS[state.kitKey];
    state.steps = kit.steps;
    state.bpm = kit.bpm;
    state.grid = cloneGrid(kit.grid, kit.steps);
    state.blocks = [];
    setFeedback('Loaded ' + kit.name + ' (' + kit.bpm + ' BPM). Tap any pad to remix!', 'idle');
    updateHeaderUI();
  }

  function loadSolution() {
    if (state.mode !== 'level') return;
    var lv = LEVELS[state.levelIdx];
    state.grid = cloneGrid(lv.solutionGrid, lv.steps);
    state.blocks = JSON.parse(JSON.stringify(lv.solutionBlocks || []));
    renderProgram();
  }

  function playEvents(comp, onDone) {
    stopPlayback();
    if (root.ThinkaSynth) root.ThinkaSynth.unlock();
    state.playing = true;
    var stepIdx = 0;
    var total = Math.min(comp.totalSteps, 32);

    // Group events by step
    var byStep = {};
    comp.events.forEach(function(e) {
      if (!byStep[e.step]) byStep[e.step] = [];
      byStep[e.step].push(e);
    });

    function tick() {
      if (!state.playing) return;
      state.playStep = stepIdx % state.steps;
      var hits = byStep[stepIdx] || [];
      var curBpm = state.bpm;
      if (hits.length) {
        curBpm = hits[0].bpm || state.bpm;
        state.botBob = 1.0;
        for (var i = 0; i < hits.length; i++) {
          var inst = hits[i].inst;
          var tIdx = 0;
          for (var j = 0; j < TRACKS.length; j++) if (TRACKS[j].id === inst) tIdx = j;
          state.eqHeights[tIdx % state.eqHeights.length] = 48 + Math.random() * 24;
          if (root.ThinkaSynth) {
            root.ThinkaSynth.trigger(inst, null, { note: TRACKS[tIdx].note });
          }
        }
      }
      stepIdx++;
      if (stepIdx < total) {
        var stepMs = Math.max(110, Math.round((60000 / curBpm) / 2));
        state.playTimer = setTimeout(tick, stepMs);
      } else {
        state.playTimer = setTimeout(function() {
          state.playing = false;
          state.playStep = -1;
          if (onDone) onDone();
        }, 180);
      }
    }
    tick();
  }

  function hearGroove() {
    if (state.mode !== 'level') return;
    var lv = LEVELS[state.levelIdx];
    if (!lv.targetGrid) return;
    var comp = compileProgram([], cloneGrid(lv.targetGrid, lv.steps), lv.bpm);
    setFeedback('Listening to Thinka Bot’s groove…', 'idle');
    playEvents(comp);
  }

  function playAndCheck() {
    var comp = compileProgram(state.blocks, state.grid, state.bpm);
    playEvents(comp);
    if (state.mode === 'free') {
      setFeedback('Playing your ' + state.bpm + ' BPM groove! Save to My Beats or Showcase anytime.', 'pass');
      return true;
    }
    var lv = LEVELS[state.levelIdx];
    var ok = !!lv.check(comp);
    if (ok) {
      state.completed[lv.id] = 3;
      saveProgress();
      renderDots();
      setFeedback('Groove locked! Level ' + lv.id + ' complete (' + lv.concept + ').', 'pass');
      spawnSparkles();
      if (root.ThinkaSfx && root.ThinkaSfx.play) root.ThinkaSfx.play('badge');
      return true;
    } else {
      setFeedback('Almost there! Check the goal: ' + lv.goal, 'retry');
      return false;
    }
  }

  function spawnSparkles() {
    for (var i = 0; i < 18; i++) {
      state.sparkles.push({
        x: 160 + Math.random() * 540,
        y: 120 + Math.random() * 260,
        vx: (Math.random() - 0.5) * 3,
        vy: -1.5 - Math.random() * 2.5,
        life: 1.0,
        color: i % 2 === 0 ? 0xFFC233 : 0x1FA463
      });
    }
  }

  function makeThumbDataUrl() {
    try {
      var c = document.createElement('canvas');
      c.width = 160; c.height = 96;
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#241C35';
      ctx.fillRect(0, 0, 160, 96);
      for (var r = 0; r < TRACKS.length; r++) {
        var row = state.grid[TRACKS[r].id] || [];
        for (var s = 0; s < state.steps; s++) {
          ctx.fillStyle = row[s] ? TRACKS[r].color : '#3A2F5E';
          ctx.fillRect(10 + s * (140 / state.steps), 10 + r * 16, (140 / state.steps) - 4, 11);
        }
      }
      return c.toDataURL('image/png');
    } catch (e) {
      return '';
    }
  }

  function saveBeat(toShowcase) {
    var entry = {
      id: 'beat_' + Date.now(),
      app: 'beatlab',
      title: state.mode === 'free' ? (STARTER_KITS[state.kitKey].name + ' Remix') : ('Level ' + LEVELS[state.levelIdx].id + ' Groove'),
      bpm: state.bpm,
      steps: state.steps,
      grid: state.grid,
      blocks: state.blocks,
      savedAt: new Date().toISOString()
    };
    try {
      var beats = JSON.parse(root.localStorage.getItem(BEATS_KEY) || '[]');
      beats.unshift(entry);
      if (beats.length > 20) beats = beats.slice(0, 20);
      root.localStorage.setItem(BEATS_KEY, JSON.stringify(beats));
      if (toShowcase) {
        var thumb = makeThumbDataUrl();
        var scPayload = JSON.stringify({
          app: 'beatlab',
          title: entry.title,
          bpm: entry.bpm,
          steps: entry.steps,
          grid: entry.grid,
          thumb: thumb,
          savedAt: entry.savedAt
        });
        root.localStorage.setItem(SHOWCASE_KEY, scPayload);
        // Keep compact showcase entry <= 16 KB
        var t1 = JSON.stringify({
          app: 'beatlab',
          title: entry.title,
          bpm: entry.bpm,
          thumb: thumb.slice(0, 12000),
          savedAt: entry.savedAt
        });
        root.localStorage.setItem(SHOWCASE_T1_KEY, t1);
      }
      saveProgress();
      setFeedback(toShowcase ? 'Saved to My Beats & Term Showcase!' : 'Saved to My Beats!', 'pass');
    } catch (e) {
      setFeedback('Could not save beat in this browser.', 'retry');
    }
  }

  // --- Phaser 3 Scene ---
  function mountStage() {
    var container = $('blStage');
    if (!container) return;
    if (!root.ThinkaPhaser) {
      container.innerHTML = '<div class="bl-fallback">This game needs a newer browser.</div>';
      return;
    }
    root.ThinkaPhaser.load(function(Phaser) {
      if (!Phaser) {
        container.innerHTML = '<div class="bl-fallback">This game needs a newer browser.</div>';
        return;
      }
      var W = 880, H = 660;
      var padRects = [];

      var scene = {
        key: 'BeatLabScene',
        create: function() {
          sceneRef = this;
          this.g = this.add.graphics();
          this.labels = [];
          this.stepNums = [];
          this.headerText = this.add.text(28, 18, 'THINKA BEAT LAB · STEP SEQUENCER', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#FBF6EC'
          });
          this.bpmText = this.add.text(W - 28, 20, state.bpm + ' BPM', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '18px', fontStyle: 'bold', color: '#FFC233'
          }).setOrigin(1, 0);

          for (var r = 0; r < TRACKS.length; r++) {
            this.labels.push(this.add.text(26, 98 + r * 72, TRACKS[r].label, {
              fontFamily: '"Andika", system-ui, sans-serif',
              fontSize: '15px', fontStyle: 'bold', color: '#FBF6EC'
            }));
          }

          this.botCaption = this.add.text(W - 140, H - 46, 'Thinka DJ Bot', {
            fontFamily: '"Andika", system-ui, sans-serif',
            fontSize: '14px', fontStyle: 'bold', color: '#FFC233'
          }).setOrigin(0.5);

          this.input.on('pointerdown', function(pointer) {
            if (root.ThinkaSynth) root.ThinkaSynth.unlock();
            for (var i = 0; i < padRects.length; i++) {
              var pr = padRects[i];
              if (pointer.x >= pr.x && pointer.x <= pr.x + pr.w && pointer.y >= pr.y && pointer.y <= pr.y + pr.h) {
                var row = state.grid[pr.trackId];
                row[pr.step] = row[pr.step] ? 0 : 1;
                if (row[pr.step] && root.ThinkaSynth) {
                  root.ThinkaSynth.trigger(pr.trackId, null, { note: TRACKS[pr.rowIdx].note });
                  state.botBob = 0.85;
                  state.eqHeights[pr.rowIdx % state.eqHeights.length] = 52;
                }
                break;
              }
            }
          });
        },
        update: function() {
          var g = this.g;
          g.clear();

          // Console deck background
          g.fillStyle(0x241C35, 1);
          g.fillRoundedRect(0, 0, W, H, 18);
          g.lineStyle(4, 0x3A2F5E, 1);
          g.strokeRoundedRect(6, 6, W - 12, H - 12, 14);

          // Top status bar glow
          g.fillStyle(0x2F2547, 1);
          g.fillRoundedRect(16, 12, W - 32, 42, 10);
          this.bpmText.setText(state.bpm + ' BPM · ' + state.steps + ' steps');

          // Pad grid geometry
          padRects = [];
          var gridX = 120;
          var gridW = W - 148;
          var colW = gridW / state.steps;
          var padW = Math.max(48, colW - 12);
          var padH = 54;

          // Playhead column highlight
          if (state.playStep >= 0 && state.playStep < state.steps) {
            g.fillStyle(0xFFC233, 0.16);
            g.fillRoundedRect(gridX + state.playStep * colW - 4, 68, colW, TRACKS.length * 72 + 4, 10);
          }

          for (var r = 0; r < TRACKS.length; r++) {
            var tr = TRACKS[r];
            var y = 78 + r * 72;
            // Track indicator dot
            g.fillStyle(tr.hex, 1);
            g.fillCircle(14, y + padH / 2, 5);

            var row = state.grid[tr.id] || [];
            for (var s = 0; s < state.steps; s++) {
              var x = gridX + s * colW + (colW - padW) / 2;
              var on = !!row[s];
              var isHead = state.playStep === s;

              // Outer glow for active pad
              if (on) {
                g.fillStyle(tr.hex, isHead ? 0.45 : 0.2);
                g.fillRoundedRect(x - 4, y - 4, padW + 8, padH + 8, 12);
              }
              g.fillStyle(on ? tr.hex : 0x352B4E, 1);
              g.fillRoundedRect(x, y, padW, padH, 10);
              g.lineStyle(isHead ? 3 : 2, isHead ? 0xFFC233 : (on ? 0xFBF6EC : 0x4E426E), 1);
              g.strokeRoundedRect(x, y, padW, padH, 10);

              // Subtle beat dot inside pad
              g.fillStyle(on ? 0xFBF6EC : 0x5B5170, on ? 0.9 : 0.5);
              g.fillCircle(x + padW / 2, y + padH / 2, on ? 6 : 3);

              padRects.push({ x: x, y: y, w: padW, h: padH, trackId: tr.id, rowIdx: r, step: s });
            }
          }

          // Bottom Studio Console: Equalizer bars + Thinka Bot with headphones
          var deckY = 452;
          g.fillStyle(0x1B1530, 1);
          g.fillRoundedRect(20, deckY, W - 40, H - deckY - 18, 14);
          g.lineStyle(2, state.statusKind === 'retry' ? 0x8B6CF6 : (state.statusKind === 'pass' ? 0x1FA463 : 0x3A2F5E), 1);
          g.strokeRoundedRect(20, deckY, W - 40, H - deckY - 18, 14);

          // Equalizer bars
          var eqColors = [0xFF5A1F, 0xFFC233, 0x14B8A6, 0x8B6CF6, 0x1FA463, 0xFFC233, 0x14B8A6, 0xFF5A1F];
          for (var e = 0; e < state.eqHeights.length; e++) {
            state.eqHeights[e] = Math.max(12, state.eqHeights[e] * 0.93 + (state.playing ? Math.random() * 4 : 0));
            var bh = Math.min(130, state.eqHeights[e] * 1.9);
            var bx = 52 + e * 62;
            g.fillStyle(eqColors[e], 0.9);
            g.fillRoundedRect(bx, H - 36 - bh, 42, bh, 8);
          }

          // Thinka Bot with headphones
          state.botBob *= 0.88;
          var bobY = Math.sin(Date.now() / 220) * (state.playing ? 5 : 1.5) - state.botBob * 10;
          var botX = W - 140;
          var botY = deckY + 86 + bobY;

          // Headphone band
          g.lineStyle(6, 0xFF5A1F, 1);
          g.beginPath();
          g.arc(botX, botY - 8, 44, Math.PI, 0, false);
          g.strokePath();
          // Ear cups
          g.fillStyle(0xFF5A1F, 1);
          g.fillRoundedRect(botX - 52, botY - 18, 14, 34, 6);
          g.fillRoundedRect(botX + 38, botY - 18, 14, 34, 6);
          // Bot head
          g.fillStyle(0x14B8A6, 1);
          g.fillRoundedRect(botX - 36, botY - 26, 72, 56, 14);
          g.lineStyle(3, 0xFBF6EC, 1);
          g.strokeRoundedRect(botX - 36, botY - 26, 72, 56, 14);
          // Eyes
          g.fillStyle(0x241C35, 1);
          g.fillCircle(botX - 13, botY - 4, 6);
          g.fillCircle(botX + 13, botY - 4, 6);
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(botX - 11, botY - 6, 2.5);
          g.fillCircle(botX + 15, botY - 6, 2.5);
          // Smile
          g.lineStyle(3, 0xFBF6EC, 1);
          g.beginPath();
          g.arc(botX, botY + 8, 11, 0.15 * Math.PI, 0.85 * Math.PI, false);
          g.strokePath();

          // Celebration sparkles
          for (var sp = state.sparkles.length - 1; sp >= 0; sp--) {
            var p = state.sparkles[sp];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.025;
            if (p.life <= 0) {
              state.sparkles.splice(sp, 1);
            } else {
              g.fillStyle(p.color, p.life);
              g.fillCircle(p.x, p.y, 6 * p.life);
            }
          }
        }
      };

      phaserGame = root.ThinkaPhaser.mount(container, {
        width: W,
        height: H,
        backgroundColor: '#241C35',
        scene: scene
      });
    });
  }

  function init() {
    loadProgress();
    if ($('blPlayBtn')) $('blPlayBtn').onclick = function() { playAndCheck(); };
    if ($('blStopBtn')) $('blStopBtn').onclick = function() { stopPlayback(); };
    if ($('blHearBtn')) $('blHearBtn').onclick = function() { hearGroove(); };
    if ($('blClearBtn')) $('blClearBtn').onclick = function() {
      stopPlayback();
      state.grid = emptyGrid(state.steps);
      state.blocks = [];
      renderProgram();
      setFeedback('Cleared! Tap pads or add blocks to start fresh.', 'idle');
    };
    if ($('blSaveBtn')) $('blSaveBtn').onclick = function() { saveBeat(false); };
    if ($('blShowcaseBtn')) $('blShowcaseBtn').onclick = function() { saveBeat(true); };
    if ($('blBpmDown')) $('blBpmDown').onclick = function() {
      state.bpm = Math.max(80, state.bpm - 6);
      if ($('blBpmVal')) $('blBpmVal').textContent = state.bpm + ' BPM';
    };
    if ($('blBpmUp')) $('blBpmUp').onclick = function() {
      state.bpm = Math.min(144, state.bpm + 6);
      if ($('blBpmVal')) $('blBpmVal').textContent = state.bpm + ' BPM';
    };
    if ($('blSoundBtn')) {
      $('blSoundBtn').onclick = function() {
        if (!root.ThinkaSynth) return;
        var next = !root.ThinkaSynth.isMuted();
        root.ThinkaSynth.setMuted(next);
        $('blSoundBtn').textContent = next ? 'Sound: Off' : 'Sound: On';
      };
    }
    var kitBtns = document.querySelectorAll('[data-kit]');
    for (var i = 0; i < kitBtns.length; i++) {
      (function(btn) {
        btn.onclick = function() { selectFreeStudio(btn.getAttribute('data-kit')); };
      })(kitBtns[i]);
    }

    selectLevel(0);
    mountStage();
  }

  root.ThinkaBeatLab = {
    LEVELS: LEVELS,
    STARTER_KITS: STARTER_KITS,
    compileProgram: compileProgram,
    verifyAllLevels: verifyAllLevels,
    selectLevel: selectLevel,
    selectFreeStudio: selectFreeStudio,
    loadSolution: loadSolution,
    playAndCheck: playAndCheck,
    stopPlayback: stopPlayback,
    saveBeat: saveBeat,
    getState: function() {
      return {
        mode: state.mode,
        levelIdx: state.levelIdx,
        levelId: LEVELS[state.levelIdx].id,
        bpm: state.bpm,
        steps: state.steps,
        completedCount: Object.keys(state.completed).length,
        statusKind: state.statusKind
      };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
