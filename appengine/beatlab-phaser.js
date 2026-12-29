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
    { id: 'kick',    label: 'Kick drum',     color: '#FF5A1F', hex: 0xFF5A1F, note: 'C2' },
    { id: 'snare',   label: 'Clap',    color: '#FFC233', hex: 0xFFC233, note: 'D3' },
    { id: 'hihat',   label: 'Hi-hat',   color: '#14B8A6', hex: 0x14B8A6, note: 'F#5' },
    { id: 'logdrum', label: 'Log drum', color: '#8B6CF6', hex: 0x8B6CF6, note: 'G2' },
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

    // Live highlight: each sound remembers the program row that played it.
    var topBlock = null;

    function emitGridBar(g, stepCount, barIdx) {
      var n = stepCount || 4;
      for (var s = 0; s < n; s++) {
        for (var t = 0; t < TRACKS.length; t++) {
          var tid = TRACKS[t].id;
          if (g && g[tid] && g[tid][s]) {
            events.push({ step: stepCursor + s, bar: barIdx, inst: tid, bpm: bpm, blk: topBlock });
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
        if (depth === 0) topBlock = b;
        usedTypes[b.type] = true;
        if (b.type === 'define') {
          continue; // already collected
        } else if (b.type === 'play') {
          var inst = b.inst || 'kick';
          events.push({ step: stepCursor, bar: Math.floor(stepCursor / 4) + 1, inst: inst, bpm: bpm, blk: topBlock });
          stepCursor += 1;
        } else if (b.type === 'play_chord') {
          var insts = b.insts || ['kick', 'bass'];
          for (var c = 0; c < insts.length; c++) {
            events.push({ step: stepCursor, bar: Math.floor(stepCursor / 4) + 1, inst: insts[c], bpm: bpm, blk: topBlock });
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
      mission: ['🥁', 'Tap all 4 Kick drum pads'],
      goal: 'Tap all 4 Kick drum pads, then press Play Beat.',
      hints: [
        'Which row is the Kick drum?',
        'Tap a pad to switch it on. It lights up.',
        'Start with the first Kick drum pad.'
      ],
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
      title: 'Clap on 2 and 4',
      mission: ['👏', 'Clap on beats 2 and 4'],
      goal: 'Add Clap pads on beats 2 and 4, under the Kick drum.',
      hints: [
        'Which beats are 2 and 4? Count along the row.',
        'The Clap row is just under the Kick drum.',
        'Find beat 2 in the Clap row. Tap it.'
      ],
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
      id: 3, tier: 'A', grades: 'Gr 1–3', concept: 'Steps in order',
      title: 'Code a Beat',
      mission: ['🎵', 'Code a 4-block beat'],
      goal: 'Add 4 blocks in order: Kick drum, Quiet beat, Clap, Quiet beat.',
      hints: [
        'How many blocks does this beat need?',
        'Quiet beat is a gap with no sound.',
        {say: 'Start with Kick drum. What comes after it?', glow: 'play_kick'}
      ],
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
      mission: ['🔁', 'Play your pattern 4 times'],
      goal: 'Use "Repeat 4 times" to play your 4-beat pattern 4 times.',
      hints: [
        'How many times should your pattern play?',
        'Repeat plays the same thing again and again.',
        {say: 'Try the Repeat block.', glow: 'repeat_4_grid'}
      ],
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
      id: 5, tier: 'A', grades: 'Gr 1–3', concept: 'Listening and fixing',
      title: 'Copy Thinka Bot',
      mission: ['👂', 'Listen, then copy Thinka Bot'],
      goal: 'Press Hear Groove, then copy it: Kick drum on beats 1 and 3, Clap on 2 and 4, Hi-hat on every beat.',
      hints: [
        'Did you listen to the groove first?',
        'Hear Groove plays it. Listen to one row at a time.',
        'Start with the Kick drum. Which beats does it play?'
      ],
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
      mission: ['🥁', 'Add Log drum on beats 1 and 3'],
      goal: 'Add Log drum pads on beats 1 and 3, under the drums.',
      hints: [
        'Which row is the Log drum?',
        'The bass goes on the strong beats.',
        'Find beat 1 in the Log drum row. Which other beat matches it?'
      ],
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
      mission: ['🔁', 'Repeat the 2-bar groove 4 times'],
      goal: 'Use a Repeat block to play the 8-step (2-bar) Amapiano pattern 4 times.',
      hints: [
        'How long is the pattern now? How many times should it play?',
        'There is a Repeat block for the 8-step pattern.',
        {say: 'Try the 8-step Repeat block.', glow: 'repeat_4_grid8'}
      ],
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
      id: 8, tier: 'B', grades: 'Gr 4–6', concept: 'A repeat inside a repeat',
      title: 'Repeat Inside a Repeat',
      mission: ['🔁', 'Put a repeat inside a repeat'],
      goal: 'Put a Repeat inside a Repeat: 2 bars, and in each bar play Kick drum + Clap 2 times.',
      hints: [
        'How many bars? What plays in each bar?',
        'A repeat inside a repeat plays a small loop many times.',
        {say: 'Start with the double Repeat block.', glow: 'nested_repeat_2x2'}
      ],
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
      id: 9, tier: 'B', grades: 'Gr 4–6', concept: 'Making your own block',
      title: 'Make a Chorus Block',
      mission: ['🧩', 'Make a chorus block, play it twice'],
      goal: 'Make a "chorus" block once, then use it twice so the chorus plays 2 times.',
      hints: [
        'How many times should the chorus play?',
        'Make a block once, then use it again.',
        {say: 'Fill “Make chorus” first.', glow: 'define_chorus'}
      ],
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
      mission: ['🎼', 'Put the song parts in order'],
      goal: 'Put your song in order: Intro → Verse → Chorus → Chorus, using your song-part blocks.',
      hints: [
        'What comes first in a song? What comes at the end?',
        'Your song-part blocks play in order, top to bottom.',
        {say: 'Start with “Play intro”.', glow: 'call_intro'}
      ],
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
      id: 11, tier: 'C', grades: 'Gr 7–9', concept: 'Changing the speed',
      title: 'Speed Up the Chorus',
      mission: ['⏩', 'Speed up the beat for the chorus'],
      goal: 'Play the verse at 105 beats a minute, then speed up to 126 beats a minute for the chorus.',
      hints: [
        'Which part is slower, and which part is faster?',
        'A Speed block changes the beats a minute for what comes after it.',
        {say: 'Set the speed before the verse plays.', glow: 'set_tempo_105'}
      ],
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
      id: 12, tier: 'C', grades: 'Gr 7–9', concept: 'If blocks',
      title: 'Fourth-Bar Drum Fill',
      mission: ['🥁', 'Add a drum fill on bar 4'],
      goal: 'Repeat 4 bars, and use "if bar is 4" to add a Clap + Marimba fill on bar 4.',
      hints: [
        'Which bar gets the drum fill?',
        'An “if bar is 4” check adds something only on bar 4.',
        {say: 'Try the Repeat + If block.', glow: 'repeat_4_with_bar4_fill'}
      ],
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
    play_grid: { label: 'Play my pattern (4 beats)', block: { type: 'play_grid', steps: 4 }, color: '#14B8A6' },
    play_grid8: { label: 'Play my 8-step pattern', block: { type: 'play_grid', steps: 8 }, color: '#14B8A6' },
    play_kick: { label: 'Kick drum', block: { type: 'play', inst: 'kick' }, color: '#FF5A1F' },
    play_snare: { label: 'Clap', block: { type: 'play', inst: 'snare' }, color: '#FFC233' },
    play_hihat: { label: 'Hi-hat', block: { type: 'play', inst: 'hihat' }, color: '#14B8A6' },
    play_logdrum: { label: 'Log drum', block: { type: 'play', inst: 'logdrum' }, color: '#8B6CF6' },
    play_marimba: { label: 'Marimba', block: { type: 'play', inst: 'marimba' }, color: '#1FA463' },
    rest: { label: 'Quiet beat', block: { type: 'rest', steps: 1 }, color: '#8E86A0' },
    repeat_4_grid: { label: 'Repeat 4 times: play my pattern', block: { type: 'repeat', times: 4, body: [{ type: 'play_grid', steps: 4 }] }, color: '#FF5A1F' },
    repeat_4_grid8: { label: 'Repeat 4 times: play my 8-step pattern', block: { type: 'repeat', times: 4, body: [{ type: 'play_grid', steps: 8 }] }, color: '#FF5A1F' },
    nested_repeat_2x2: {
      label: 'Repeat 2 times: [Repeat 2 times: Kick drum, Clap]',
      block: { type: 'repeat', times: 2, body: [{ type: 'repeat', times: 2, body: [{ type: 'play', inst: 'kick' }, { type: 'play', inst: 'snare' }] }] },
      color: '#8B6CF6'
    },
    define_chorus: { label: 'Make “chorus”: play my pattern', block: { type: 'define', name: 'chorus', body: [{ type: 'play_grid', steps: 4 }] }, color: '#8B6CF6' },
    call_intro: { label: 'Play intro', block: { type: 'call', name: 'intro' }, color: '#1FA463' },
    call_verse: { label: 'Play verse', block: { type: 'call', name: 'verse' }, color: '#14B8A6' },
    call_chorus: { label: 'Play chorus', block: { type: 'call', name: 'chorus' }, color: '#FF5A1F' },
    set_tempo_105: { label: 'Speed: 105 beats a minute', block: { type: 'set_tempo', bpm: 105 }, color: '#FFC233' },
    set_tempo_126: { label: 'Speed: 126 beats a minute', block: { type: 'set_tempo', bpm: 126 }, color: '#FF5A1F' },
    repeat_4_with_bar4_fill: {
      label: 'Repeat 4 times: my pattern + if bar is 4: fill',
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

  function trackLabel(id) {
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i].label;
    return id;
  }

  function blockLabel(b) {
    if (!b) return '';
    if (b.type === 'play') return trackLabel(b.inst || 'kick');
    if (b.type === 'rest') return (b.steps || 1) > 1 ? 'Quiet for ' + b.steps + ' beats' : 'Quiet beat';
    if (b.type === 'play_grid') return 'Play my pattern (' + (b.steps || 4) + ' steps)';
    if (b.type === 'set_tempo') return 'Speed: ' + b.bpm + ' beats a minute';
    if (b.type === 'define') return 'Make “' + b.name + '”: …';
    if (b.type === 'call') return 'Play ' + b.name;
    if (b.type === 'if_bar') return 'If bar is ' + b.bar + ' → play a fill';
    if (b.type === 'repeat') {
      var hasNested = (b.body || []).some(function(x){ return x.type === 'repeat'; });
      var hasIf = (b.body || []).some(function(x){ return x.type === 'if_bar'; });
      if (hasNested) return 'Repeat ' + b.times + ' times: [Repeat 2 times: Kick drum, Clap]';
      if (hasIf) return 'Repeat ' + b.times + ' times: my pattern + if bar is 4: fill';
      return 'Repeat ' + b.times + ' times: play my pattern';
    }
    return b.type;
  }

  /**
   * One star rule (common/thinka-tutorial.js): what the child used against
   * the level's worked solution. Pad levels count lit pads; code levels
   * count blocks (blocks inside repeat / define / if count too).
   */
  function countBeatBlocks(list) {
    var n = 0;
    (list || []).forEach(function(b) {
      n++;
      if (b.body) n += countBeatBlocks(b.body);
    });
    return n;
  }

  function countPads(grid) {
    var n = 0;
    Object.keys(grid || {}).forEach(function(k) {
      (grid[k] || []).forEach(function(v) { if (v) n++; });
    });
    return n;
  }

  function effortFor(lv, blocks, grid) {
    if (lv.mode === 'grid') {
      return {used: countPads(grid), par: countPads(cloneGrid(lv.solutionGrid, lv.steps)), measure: {one: 'pad', many: 'pads'}};
    }
    return {used: countBeatBlocks(blocks), par: countBeatBlocks(lv.solutionBlocks), measure: null};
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

  function renderProgram() {
    if (window.ThinkaBlocks && !renderProgram._tbWired) {
      renderProgram._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#blPalette", program: "#blProgram", getList: function() { return state.blocks; }, render: renderProgram });
    }
    var list = $('blProgram');
    if (!list) return;
    list.innerHTML = '';
    if (state.blocks.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'bl-empty tt-empty';
      empty.textContent = state.mode === 'free'
        ? 'Tap the glowing pads, or add blocks above to build a song!'
        : (LEVELS[state.levelIdx].mode === 'grid'
          ? 'Tap the glowing pads to make this beat, then press Play Beat!'
          : 'Tap a block above to add Step 1.');
      list.appendChild(empty);
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      return;
    }
    state.blocks.forEach(function(b, idx) {
      var row = document.createElement('div');
      row.className = 'bl-block';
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
    if (root.ThinkaTutorial) root.ThinkaTutorial.update();
  }

  // Program rows get the colour of the palette block they came from.
  function accentFor(b) {
    if (b.type === 'play') {
      for (var t = 0; t < TRACKS.length; t++) if (TRACKS[t].id === b.inst) return TRACKS[t].color;
    }
    for (var key in PALETTE_DEFS) {
      if (PALETTE_DEFS[key].block.type === b.type) return PALETTE_DEFS[key].color;
    }
    return '#241C35';
  }

  // Page position of one pad on the beat maker canvas (same maths as the scene's update()).
  var PAD_W = 880, PAD_H = 660;
  function padRect(trackId, step) {
    var canvas = document.querySelector('#blStage canvas');
    if (!canvas) return null;
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    var row = -1;
    for (var t = 0; t < TRACKS.length; t++) if (TRACKS[t].id === trackId) row = t;
    if (row < 0 || step >= state.steps) return null;
    var sx = r.width / PAD_W, sy = r.height / PAD_H;
    var gridX = 120, colW = (PAD_W - 148) / state.steps, padW = Math.max(48, colW - 12);
    var x = gridX + step * colW + (colW - padW) / 2;
    var y = 78 + row * 72;
    return {left: r.left + x * sx, top: r.top + y * sy, width: padW * sx, height: 54 * sy};
  }

  // Level 1 guided tutorial: tap the 4 Kick drum pads, then Play Beat.
  // "New block!" / "New rule!" explainers (match each level's palette above).
  function chip(k) { return '#blPalette [data-add="' + k + '"]'; }
  function blk(k, words) {
    var d = PALETTE_DEFS[k];
    return {b: words || (d ? d.label : k), c: d ? d.color : '#241C35'};
  }
  var MECHANICS = {
    2: {badge: 'New rule!', icon: 'drum', title: 'Clap on beats 2 and 4',
        diagram: ['Kick', '·', {b: 'Clap', c: '#FFC233'}, '·', 'Kick', '·', {b: 'Clap', c: '#FFC233'}, '= boom, clap, boom, clap!'],
        target: null},
    3: {badge: 'New block!', icon: 'note', title: 'Code a beat with blocks',
        diagram: [blk('play_kick'), blk('rest'), blk('play_snare'), blk('rest'), '= a beat!'],
        target: chip('play_kick') + ', ' + chip('rest') + ', ' + chip('play_snare'), tip: 'Start with “Kick drum”!'},
    4: {badge: 'New block!', icon: 'repeat', title: 'Repeat 4 times',
        diagram: [blk('repeat_4_grid', 'Repeat 4 times: play my pattern'), '=', '4 bars from 1 block!'],
        target: chip('repeat_4_grid'), tip: 'Tap the Repeat block!'},
    5: {badge: 'New rule!', icon: 'note', title: 'Listen, then copy',
        diagram: [{b: '♪ Hear Groove', c: '#FFC233'}, '→', 'tap the same pads', '= copy Thinka Bot!'],
        target: '#blHearBtn', tip: 'Tap Hear Groove first!'},
    6: {badge: 'New rule!', icon: 'drum', title: 'A new track: Log drum',
        diagram: [{b: 'Log drum', c: '#8B6CF6'}, 'on beats 1 and 3', '= the bass drops!'],
        target: null},
    7: {badge: 'New block!', icon: 'repeat', title: 'An 8-step pattern',
        diagram: [blk('repeat_4_grid8', 'Repeat 4 times: 8-step pattern'), '=', '2 bars, 4 times!'],
        target: chip('repeat_4_grid8'), tip: 'Tap the 8-step Repeat block!'},
    8: {badge: 'New block!', icon: 'repeat', title: 'A repeat inside a repeat',
        diagram: [{b: 'Repeat 2', c: '#8B6CF6'}, '[', {b: 'Repeat 2: Kick, Clap', c: '#8B6CF6'}, ']', '= 2 × 2 = 4 times!'],
        target: chip('nested_repeat_2x2'), tip: 'Tap the double Repeat block!'},
    9: {badge: 'New block!', icon: 'fn', title: 'Make a chorus block',
        diagram: [blk('define_chorus', 'Make “chorus”'), '→', blk('call_chorus'), '× 2', '= 2 choruses!'],
        target: chip('define_chorus') + ', ' + chip('call_chorus'), tip: 'Make “chorus” first!'},
    10: {badge: 'New block!', icon: 'note', title: 'Song parts',
        diagram: [blk('call_intro', 'intro'), '→', blk('call_verse', 'verse'), '→', blk('call_chorus', 'chorus'), '→', blk('call_chorus', 'chorus'), '= a song!'],
        target: chip('call_intro') + ', ' + chip('call_verse'), tip: 'Start with “Play intro”!'},
    11: {badge: 'New block!', icon: 'speed', title: 'Change the speed',
        diagram: [blk('set_tempo_105', 'Speed 105'), blk('call_verse', 'verse'), '→', blk('set_tempo_126', 'Speed 126'), blk('call_chorus', 'chorus')],
        target: chip('set_tempo_105') + ', ' + chip('set_tempo_126'), tip: 'Set the speed before each part'},
    12: {badge: 'New block!', icon: 'check', title: 'If bar is 4: drum fill',
        diagram: [{b: 'Repeat 4', c: '#8B6CF6'}, '[', 'pattern', '+', {b: 'if bar is 4: fill', c: '#8B6CF6'}, ']', '= a fill at the end!'],
        target: chip('repeat_4_with_bar4_fill'), tip: 'Tap the Repeat + If block!'}
  };

  var BLOCK_NUDGE = {
    3: {message: 'The 4 sounds are not in the right order yet.', tip: 'Kick drum, Quiet beat, Clap, Quiet beat (top to bottom).'},
    4: {message: 'Your pattern did not play 4 times.', tip: 'Add “Repeat 4 times: play my pattern”.'},
    7: {message: 'The 8-step pattern did not loop 4 times.', tip: 'Use “Repeat 4 times: play my 8-step pattern”.'},
    8: {message: 'There is no repeat inside a repeat yet.', tip: 'Add the “Repeat 2 times: [Repeat 2 times …]” block.'},
    9: {message: 'The chorus did not play 2 times.', tip: 'Add “Make chorus”, then “Play chorus” 2 times.'},
    10: {message: 'The song parts are not all in order yet.', tip: 'Intro → Verse → Chorus → Chorus, top to bottom.'},
    11: {message: 'The chorus did not speed up.', tip: 'Speed 105, Play verse, then Speed 126, Play chorus.'},
    12: {message: 'No drum fill on bar 4 yet.', tip: 'Use “Repeat 4 times: my pattern + if bar is 4: fill”.'}
  };

  function trackLabel(id) {
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i].label;
    return id;
  }

  function beatsList(arr) {
    var n = arr.map(function(b) { return b + 1; });
    return n.length === 1 ? 'beat ' + n[0] : 'beats ' + n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  }

  /** Grid levels: which pads are missing or extra? Block levels: what is missing. */
  function nudgeFor(lv) {
    var want = lv.targetGrid || null;
    if (want && !BLOCK_NUDGE[lv.id]) {
      var ids = TRACKS.map(function(t) { return t.id; });
      for (var t = 0; t < ids.length; t++) {
        var id = ids[t];
        var w = want[id] || [];
        var g = (state.grid && state.grid[id]) || [];
        var miss = [], extra = [];
        for (var k = 0; k < lv.steps; k++) {
          if (w[k] && !g[k]) miss.push(k);
          if (!w[k] && g[k]) extra.push(k);
        }
        if (miss.length) {
          return {message: 'The ' + trackLabel(id) + ' row is missing a pad.', tip: 'Tap the ' + trackLabel(id) + ' pad on ' + beatsList(miss) + '.'};
        }
        if (extra.length) {
          return {message: 'There is an extra ' + trackLabel(id) + ' pad.', tip: 'Tap the ' + trackLabel(id) + ' pad on ' + beatsList(extra) + ' to switch it off.'};
        }
      }
    }
    if (!state.blocks.length && BLOCK_NUDGE[lv.id]) {
      return {message: 'There are no code blocks yet.', tip: BLOCK_NUDGE[lv.id].tip};
    }
    return BLOCK_NUDGE[lv.id] || {message: 'Almost! Check the goal.', tip: lv.goal};
  }

  /** When the beat has finished playing: nudge on a miss, or the win card. */
  function finishPlay(idx, comp) {
    var T = root.ThinkaTutorial;
    if (!T || !T.showWinAutoAdvance || state.mode !== 'level' || state.levelIdx !== idx) return;
    var lv = LEVELS[idx];
    T.setRunningStep(null);
    if (!lv.check(comp)) {
      var nd = nudgeFor(lv);
      var rows = document.querySelectorAll('#blProgram > .bl-block');
      T.showFailureNudge({container: '#blProgram', stepEl: rows.length ? rows[rows.length - 1] : null,
        message: nd.message, tip: nd.tip});
      return;
    }
    var last = idx >= LEVELS.length - 1;
    var eff = effortFor(lv, state.blocks, state.grid);
    T.showWinAutoAdvance({
      level: lv.id, nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
      blocks: eff.used, par: eff.par, measure: eff.measure, app: 'beatlab',
      cheer: last ? 'You beat every level! What a groove!' : 'Great groove! You solved Level ' + lv.id + '!',
      onNext: function() { selectLevel(idx + 1); }
    });
  }

  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    function kicksOn() {
      var row = state.grid.kick || [];
      var n = 0;
      for (var i = 0; i < 4; i++) if (row[i]) n++;
      return n;
    }
    function nextKick() {
      var row = state.grid.kick || [];
      for (var i = 0; i < 4; i++) if (!row[i]) return i;
      return -1;
    }
    function rows() { var l = $('blProgram'); return l ? l.querySelectorAll(':scope > .bl-block') : []; }
    T.mount({
      id: 'beatlab',
      panel: '#blPanel',
      panelHide: '.bl-goal',
      panelQuiet: '#blFeedback',
      active: function() { return state.mode === 'level' && state.levelIdx === 0; },
      signature: function() { return JSON.stringify([state.grid, state.blocks]); },
      level: function() { return state.mode === 'level' ? LEVELS[state.levelIdx].id : null; },
      goalPreview: {icon: 'drum', text: 'Goal: Tap all 4 Kick drum pads'},
      mechanics: MECHANICS,
      program: '#blProgram',
      stage: '.bl-stage-wrap',
      levelNav: '#blLevels',
      resetButtons: '#blClearBtn',
      runButton: '#blPlayBtn',
      steps: [
        {say: function() {
           var n = kicksOn();
           return n === 0 ? 'Tap the first orange Kick drum pad on the beat maker.'
               : 'Great! Tap the next Kick drum pad (' + n + ' of 4 on).';
         },
         cue: function() { return kicksOn() === 0 ? 'Tap the 4 Kick drum pads' : kicksOn() + ' of 4 Kick pads on'; },
         target: function() { var i = nextKick(); return i < 0 ? null : padRect('kick', i); },
         done: function() { return kicksOn() === 4; }}
      ],
      detour: function() {
        var extra = -1;
        state.blocks.forEach(function(b, i) {
          if (extra < 0 && (i > 0 || b.type !== 'play_grid' || (b.steps || 4) !== 4)) extra = i;
        });
        if (extra < 0) return null;
        return {say: 'This beat only needs the pads. Tap × to take that block away.',
                target: function() { var r = rows()[extra]; return r && r.querySelector('.bl-rm'); }};
      },
      run: {target: '#blPlayBtn', say: 'Awesome! 4 kicks in a row. Now press Play Beat to hear it!', cue: 'Play it and listen!'},
      next: {target: function() { var d = document.querySelectorAll('#blLevels button'); return d[1]; },
             badge: 'Level 2', say: '🎉 You did it! That is “four on the floor”. Tap 2 for the next level.'}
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
      if (goalText) goalText.textContent = 'Tap pads, try a South African starter kit, change the speed (beats a minute), and Save to Showcase!';
      if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine('🎧', 'Make your own beat', {into: '#blPanel', desc: '#blGoalText', id: 'beatlab'});
      if (kitsRow) kitsRow.hidden = false;
      if (hearBtn) hearBtn.hidden = true;
    } else {
      if (tierBadge) tierBadge.textContent = 'Tier ' + lv.tier + ' · ' + lv.grades;
      if (goalTitle) goalTitle.textContent = 'Level ' + lv.id + ': ' + lv.title;
      if (goalText) goalText.textContent = lv.goal;
      if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#blPanel', desc: '#blGoalText', id: 'beatlab'});
      if (kitsRow) kitsRow.hidden = true;
      if (hearBtn) hearBtn.hidden = !lv.targetGrid;
    }
    if (bpmVal) bpmVal.textContent = state.bpm + ' beats a minute';
    renderDots();
    renderPalette();
    renderProgram();
  }

  function stopPlayback() {
    state.playing = false;
    state.playStep = -1;
    if (root.ThinkaTutorial && root.ThinkaTutorial.setRunningStep) root.ThinkaTutorial.setRunningStep(null);
    if (state.playTimer) {
      clearTimeout(state.playTimer);
      state.playTimer = 0;
    }
  }

  function selectLevel(idx) {
    stopPlayback();
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    state.mode = 'level';
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    state.steps = lv.steps;
    state.bpm = lv.bpm;
    state.grid = cloneGrid(lv.startGrid, lv.steps);
    state.blocks = JSON.parse(JSON.stringify(lv.startBlocks || []));
    setFeedback('Make the beat, then press Play Beat!', 'idle');
    updateHeaderUI();
  }

  function selectFreeStudio(kitKey) {
    stopPlayback();
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    state.mode = 'free';
    state.kitKey = STARTER_KITS[kitKey] ? kitKey : 'amapiano';
    var kit = STARTER_KITS[state.kitKey];
    state.steps = kit.steps;
    state.bpm = kit.bpm;
    state.grid = cloneGrid(kit.grid, kit.steps);
    state.blocks = [];
    setFeedback('Loaded ' + kit.name + ' (' + kit.bpm + ' beats a minute). Tap any pad to change it!', 'idle');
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
      // Light up the program row that plays this beat.
      if (hits.length && hits[0].blk && root.ThinkaTutorial && root.ThinkaTutorial.setRunningStep) {
        root.ThinkaTutorial.setRunningStep(hits[0].blk, '#blProgram');
      }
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
    if (root.ThinkaTutorial && root.ThinkaTutorial.clearRunHighlights) root.ThinkaTutorial.clearRunHighlights();
    var playMode = state.mode;
    var playIdx = state.levelIdx;
    playEvents(comp, function() { if (playMode === 'level') finishPlay(playIdx, comp); });
    if (state.mode === 'free') {
      setFeedback('Playing your groove at ' + state.bpm + ' beats a minute! Save to My Beats or Showcase any time.', 'pass');
      return true;
    }
    var lv = LEVELS[state.levelIdx];
    var ok = !!lv.check(comp);
    if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(ok, lv.id);
    if (ok) {
      // Best stars so far (one star rule), never lowered.
      var eff = effortFor(lv, state.blocks, state.grid);
      var T = root.ThinkaTutorial;
      var earned = T && T.efficiencyStars ? T.efficiencyStars(eff.used, eff.par) : 3;
      state.completed[lv.id] = Math.max(Number(state.completed[lv.id]) || 0, earned);
      saveProgress();
      renderDots();
      setFeedback('Great groove! Level ' + lv.id + ' done (' + lv.concept + ').', 'pass');
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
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
          this.headerText = this.add.text(28, 18, 'THINKA BEAT LAB · BEAT MAKER', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#FBF6EC'
          });
          this.bpmText = this.add.text(W - 28, 20, state.bpm + ' beats a minute', {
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
          this.bpmText.setText(state.bpm + ' beats a minute · ' + state.steps + ' steps');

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
      if ($('blBpmVal')) $('blBpmVal').textContent = state.bpm + ' beats a minute';
    };
    if ($('blBpmUp')) $('blBpmUp').onclick = function() {
      state.bpm = Math.min(144, state.bpm + 6);
      if ($('blBpmVal')) $('blBpmVal').textContent = state.bpm + ' beats a minute';
    };
    if ($('blHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      // Three-step hints (Cycle 5): question, idea, small nudge; never the answer.
      root.ThinkaTutorial.hintButton({button: '#blHintBtn', glowFor: chip,
        fallback: 'Tap pads or blocks, then press Play Beat. Save the beats you love!',
        level: function() { return state.mode === 'free' ? 'free' : LEVELS[state.levelIdx].id; },
        hints: function() { return state.mode === 'free' ? [] : LEVELS[state.levelIdx].hints; }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#blHintBtn',
        level: function() { return state.mode === 'free' ? 'free' : LEVELS[state.levelIdx].id; },
        hidden: function() { return state.mode === 'free'; },
        howTo: {title: 'How to play Beat Lab', steps: [
          {icon: '👆', text: 'Tap pads or blocks to build your beat.'},
          {icon: '🔢', text: 'The beat plays in order, step by step.'},
          {icon: '▶️', text: 'Press Play Beat and listen!'}
        ]}});
    }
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
    mountTutorial();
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
    padRect: padRect,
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
