/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 4 Market Lane · Evening Rush (module `rush`) model. No DOM, loads
 * in Node (build/test_rush.js).
 *
 * - Per-grade spec (§4.11): accuracy floors Gr 4 85% … Gr 9 95%, wave
 *   sizes, patience (Grade 4 is gentle: customers never walk off).
 * - The benchmark passage, net words per minute and the ghost line.
 * - Evening Rush waves for Grades 4–6: the second wave is faster, and each
 *   wave introduces exactly one new kind of key.
 * - Story card checks (capitals, sentence count, near-miss typos) and the
 *   opening screen. Choices are never marked wrong.
 * - Four sound packs (Web Audio recipes, no audio files) and swaps.
 * - The cart v0.0 code skeleton for Grades 7–9 (Grade 9 adds a typed spec).
 * - Market Ledger (CAT, Grades 8–9): a formula engine (+ - * / ^ &,
 *   comparisons, SUM AVERAGE MIN MAX COUNT IF COUNTIF ROUND, relative and
 *   $absolute references, fill-down) and the evening-takings tasks.
 *
 * Only browser-capturable shortcuts appear here (build/test_shortcuts.js).
 */
(function(root) {
  // ---------------------------------------------------------------------
  // Seeds.

  function hashSeed(text) {
    var h = 2166136261;
    var s = String(text);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 1;
  }

  function rng(seed) {
    var s = (Number(seed) >>> 0) || 1;
    return function() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(rand, list) {
    return list[Math.floor(rand() * list.length) % list.length];
  }

  function shuffle(rand, list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = out[i];
      out[i] = out[j];
      out[j] = t;
    }
    return out;
  }

  /** Only keys a school keyboard types without Alt: printable ASCII. */
  function typeable(text) {
    return String(text == null ? '' : text).replace(/[·•–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/[^ -~]/g, '').replace(/\s+/g, ' ').trim();
  }

  // ---------------------------------------------------------------------
  // Per-grade spec (§4.11, §4.10).

  var SPEC = {
    4: {grade: 4, floor: 85, waves: [4, 6], patience: [16, 13], perChar: 0.9, gentle: true,
      sentences: [2, 2], capitals: false, help: false, label: 'Gentle evening',
      kinds: ['lowercase', 'capitals']},
    5: {grade: 5, floor: 87, waves: [5, 7], patience: [9, 7], perChar: 0.55, gentle: false,
      sentences: [2, 3], capitals: true, help: false, label: 'Rush hour',
      kinds: ['capitals', 'numbers']},
    6: {grade: 6, floor: 89, waves: [6, 8], patience: [8, 6], perChar: 0.45, gentle: false,
      sentences: [3, 3], capitals: true, help: true, label: 'Night market',
      kinds: ['numbers', 'punctuation']},
    7: {grade: 7, sentences: [2, 3], capitals: true, floor: 91, lines: 12, ledger: false, spec: false, label: 'Blueprint'},
    8: {grade: 8, sentences: [2, 3], capitals: true, floor: 93, lines: 8, ledger: true, spec: false, label: 'Blueprint + Ledger'},
    9: {grade: 9, sentences: [2, 3], capitals: true, floor: 95, lines: 14, ledger: true, spec: true, label: 'Spec + Ledger'}
  };

  function spec(grade) {
    var g = Math.max(4, Math.min(9, Number(grade) || 5));
    return SPEC[g];
  }

  function floorFor(grade) {
    return spec(grade).floor;
  }

  function accuracyPct(correct, slips) {
    var total = (Number(correct) || 0) + (Number(slips) || 0);
    if (!total) {
      return 100;
    }
    return Math.round((Number(correct) || 0) / total * 100);
  }

  function passesFloor(grade, pct) {
    return Number(pct) >= floorFor(grade);
  }

  /**
   * Gross WPM counts five characters as a word. Net takes off one word per
   * mistake per minute (the hook: 40 gross with 20 mistakes is 20 net).
   */
  // Nobody types faster than about 200 WPM; a pasted or scripted burst is capped.
  var MAX_WPM = 200;

  function grossWpm(chars, sec) {
    var min = Math.max(1, Number(sec) || 0) / 60;
    return Math.min(MAX_WPM, Math.round((Number(chars) || 0) / 5 / min));
  }

  function netWpm(chars, slips, sec) {
    var min = Math.max(1, Number(sec) || 0) / 60;
    return Math.min(MAX_WPM, Math.max(0, Math.round(((Number(chars) || 0) / 5 - (Number(slips) || 0)) / min)));
  }

  // ---------------------------------------------------------------------
  // Explore: the benchmark passage, the net-speed hook and the ghost.

  var BENCH = {
    arcade: [
      'the sun sets on market lane and the lamps come on one by one.',
      'the stalls glow at dusk and the smell of hot vetkoek fills the lane.',
      'lanterns swing over the lane and the last taxi hoots for home.'
    ],
    arcadeCaps: [
      'At dusk the lamps on Market Lane come on. Sipho sells hot pies.',
      'The night market opens at six. Naledi has fresh rooibos tea.',
      'Lanterns glow over the lane. Thabo shouts, two pies for R18!'
    ],
    studio: [
      'let lamps = 12; while (lamps > 0) { lamps -= 1; }',
      'if (coins >= 10) { score += 50; } // a bonus at ten',
      'const PRICE = 8; let total = PRICE * sold; print(total);'
    ]
  };

  function benchPassage(grade, seed) {
    var rand = rng(seed || 1);
    var g = spec(grade).grade;
    if (g >= 7) {
      return pick(rand, BENCH.studio);
    }
    return pick(rand, g === 4 ? BENCH.arcade : BENCH.arcadeCaps);
  }

  var GHOST = {
    4: 'hot pies for sale',
    5: 'Two hot pies, please.',
    6: 'Three pies cost R24, Lindi!',
    7: 'spr(HERO, x, y);',
    8: 'if (btn(2)) x -= 1;',
    9: 'state = "play"; score = 0;'
  };

  function ghostLine(grade) {
    return GHOST[spec(grade).grade];
  }

  /** Characters per second for a ghost typing at `wpm`. Never slower than 8 WPM. */
  function ghostCps(wpm) {
    return Math.max(8, Number(wpm) || 0) * 5 / 60;
  }

  /** The hook: is 40 WPM with 20 mistakes faster than 25 with none? */
  var TYPISTS = [
    {id: 'a', name: 'Typist A', wpm: 40, mistakes: 20, look: 9},
    {id: 'b', name: 'Typist B', wpm: 25, mistakes: 0, look: 22}
  ];

  function typistNet(t) {
    return Math.max(0, t.wpm - t.mistakes);
  }

  function hookWinner() {
    return typistNet(TYPISTS[0]) > typistNet(TYPISTS[1]) ? 'a' : 'b';
  }

  // ---------------------------------------------------------------------
  // Evening Rush waves (Grades 4–6). One new kind of key per wave.

  var NAMES = ['Thabo', 'Lindiwe', 'Pieter', 'Ayesha', 'Sipho', 'Naledi', 'Johan', 'Zanele', 'Kagiso',
    'Mpho', 'Fatima', 'Lerato', 'Bongani', 'Anika', 'Tshepo', 'Precious', 'Ruan', 'Nomsa', 'Yusuf', 'Karabo'];

  var POOLS = {
    // Grade 4: home row and top row words, then a capital.
    lowercase4: ['tea', 'pies', 'jelly', 'roti', 'rusk', 'grape', 'toast', 'salad', 'flask', 'dates', 'pear', 'sugar'],
    capitals4: ['Tea', 'Sipho', 'Thuli', 'Lisa', 'Ruth', 'Paarl', 'Pies', 'Tau', 'Desi', 'Kgosi'],
    // Grade 5: capitals in items, then prices and amounts.
    capitals5: ['Vetkoek', 'Hot Pies', 'Rooibos', 'Mango Juice', 'Durban Curry', 'Koeksister', 'Roti Rolls',
      'Ginger Beer', 'Soweto Chips', 'Karoo Lamb'],
    numbers5: ['R12.50', 'R8.00', '2 pies', 'R15.50', '3 vetkoek', 'R24.00', '4 rolls', 'R9.50', '6 rusks', 'R18.00'],
    // Grade 6: short sentences with numbers, then punctuation.
    numbers6: ['Two pies cost R18.', 'Five rolls for R20.', 'Three teas, R27.', 'Six rusks cost R12.',
      'Four mielies for R32.', 'One curry is R45.', 'Eight sweets, R16.', 'Two juices cost R22.'],
    punctuation6: ['Is the curry hot, Lindi?', 'Wow, that biltong is great!', 'Yes, two vetkoek, please.',
      'Hey Sipho, one more tea?', 'Hurry, the taxi is here!', 'Can I pay R50, please?',
      'Ja, three mielies, thanks!', 'Is it R8, Naledi?']
  };

  var INTRO = {lowercase: 'lowercase words', capitals: 'capitals (Shift)', numbers: 'numbers and R prices',
    punctuation: 'punctuation'};

  function poolFor(grade, kind) {
    return POOLS[kind + spec(grade).grade] || POOLS.lowercase4;
  }

  /** Patience in seconds: the second wave is the faster, evening speed. */
  function patience(grade, text, wave, overtime) {
    var s = spec(grade);
    var base = s.patience[Math.min(1, wave)] + String(text).length * s.perChar;
    if (overtime) {
      base *= 0.85;
    }
    return Math.round(base * 10) / 10;
  }

  /**
   * One wave of orders. wave is 0 or 1. Each wave declares the one kind of
   * key it introduces (§4.11 "one new thing per level").
   */
  function waveOrders(grade, seed, wave, overtime) {
    var s = spec(grade);
    var w = Math.max(0, Math.min(1, Number(wave) || 0));
    var count = s.waves[w] + (overtime ? 2 : 0);
    var kind = s.kinds[w];
    var rand = rng((Number(seed) || 1) + w * 7919 + (overtime ? 104729 : 0));
    var words = shuffle(rand, poolFor(grade, kind));
    var names = shuffle(rand, NAMES);
    var orders = [];
    for (var i = 0; i < count; i++) {
      var text = words[i % words.length];
      orders.push({
        index: i,
        wave: w,
        name: names[i % names.length],
        look: Math.floor(rand() * 60),
        text: text,
        kind: kind,
        introduces: i === 0 ? INTRO[kind] : '',
        patienceSec: patience(grade, text, w, overtime),
        gentle: !!s.gentle
      });
    }
    return {wave: w, kind: kind, introduces: INTRO[kind], floor: s.floor, orders: orders, gentle: !!s.gentle};
  }

  function comboMult(streak) {
    if (streak >= 8) {
      return 3;
    }
    if (streak >= 5) {
      return 2;
    }
    return streak >= 3 ? 1.5 : 1;
  }

  /** Points for one order. leftFrac is the share of patience left (0..1). */
  function orderPoints(len, leftFrac, slips, streak) {
    var raw = len * 10 * (0.5 + 0.5 * Math.max(0, Math.min(1, leftFrac))) - (Number(slips) || 0) * 5;
    return Math.max(5, Math.round(raw * comboMult(streak)));
  }

  /** Wave result: accuracy and whether it clears the grade's floor. */
  function waveResult(grade, correct, slips, served, total) {
    var acc = accuracyPct(correct, slips);
    return {accuracyPct: acc, floor: floorFor(grade), passed: passesFloor(grade, acc),
      served: served, total: total};
  }

  /** Accuracy-weighted score: accuracy matters more than speed. */
  function rushScore(points, accPct) {
    var a = Math.max(0, Math.min(100, Number(accPct) || 0)) / 100;
    return Math.round((Number(points) || 0) * a * a);
  }

  function mergeMissed(prev, add) {
    var out = {};
    var k;
    prev = prev || {};
    add = add || {};
    for (k in prev) {
      if (Object.prototype.hasOwnProperty.call(prev, k)) {
        out[k] = Number(prev[k]) || 0;
      }
    }
    for (k in add) {
      if (Object.prototype.hasOwnProperty.call(add, k)) {
        out[k] = (out[k] || 0) + (Number(add[k]) || 0);
      }
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Story card and opening screen (choice point, never marked wrong).

  function castNames(cart) {
    var c = cart || {};
    var cast = c.cast || {};
    return {
      title: typeable(c.title) || 'my game',
      rival: typeable(cast.rival) || 'the rival',
      collectible: typeable(cast.collectible) || 'star'
    };
  }

  function lower(word) {
    return String(word).toLowerCase();
  }

  /** Three ready-made story cards built from the child's own cart. */
  function storyStarters(cart, grade) {
    var n = castNames(cart);
    var g = spec(grade).grade;
    var item = lower(n.collectible);
    var rival = lower(n.rival).replace(/^the /, '');
    var list = [
      {id: 'lamps', label: 'Lamps out',
        text: 'The lamps of ' + n.title + ' are going out. Find every ' + item + ' before the ' + rival + ' does.'},
      {id: 'race', label: 'Night race',
        text: 'The night market closes at nine. Grab each ' + item + ' before the ' + rival + ' does! Then run for the taxi.'},
      {id: 'rescue', label: 'Rescue',
        text: 'A ' + rival + ' stole the last ' + item + '. Get it back for ' + n.title + '. The lane is counting on you.'}
    ];
    return list.map(function(s) {
      var sentences = splitSentences(s.text);
      var want = Math.max(spec(grade).sentences ? spec(grade).sentences[0] : 2, 2);
      if (g === 4) {
        sentences = sentences.slice(0, 2);
      } else if (sentences.length < want) {
        sentences.push('Good luck!');
      }
      return {id: s.id, label: s.label, text: sentences.join(' ')};
    });
  }

  function splitSentences(text) {
    var out = [];
    var re = /[^.!?]+[.!?]+|[^.!?]+$/g;
    var m;
    var str = String(text || '');
    while ((m = re.exec(str))) {
      var t = m[0].trim();
      if (t) {
        out.push(t);
      }
    }
    return out;
  }

  function editDistance(a, b) {
    a = String(a);
    b = String(b);
    if (Math.abs(a.length - b.length) > 3) {
      return 9;
    }
    var prev = [];
    var i;
    var j;
    for (j = 0; j <= b.length; j++) {
      prev.push(j);
    }
    for (i = 1; i <= a.length; i++) {
      var cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  /**
   * Check a story card. Returns words with flags (purple until fixed) and
   * whether it is ready to save. Never a wrong attempt.
   *  - typo: a near miss (1–2 letters) of the starter's word at that spot.
   *  - capital: a sentence that starts with a small letter (Gr 5+).
   */
  function checkStory(text, grade, starter) {
    var s = spec(grade);
    var str = String(text || '').replace(/\s+/g, ' ');
    var sentences = splitSentences(str.trim());
    var target = starter ? String(starter).split(' ') : null;
    var words = [];
    var re = /\S+/g;
    var m;
    var wi = 0;
    var sentenceStart = true;
    while ((m = re.exec(str))) {
      var w = m[0];
      var flag = '';
      if (target && target[wi] != null && w !== target[wi]) {
        var d = editDistance(w.replace(/[.,!?]+$/, ''), target[wi].replace(/[.,!?]+$/, ''));
        if (d > 0 && d <= 2) {
          flag = 'typo';
        } else if (d === 0 && w !== target[wi]) {
          flag = 'typo';
        }
      }
      if (!flag && s.capitals && sentenceStart && /^[a-z]/.test(w)) {
        flag = 'capital';
      }
      words.push({text: w, start: m.index, end: m.index + w.length, flag: flag, want: target ? target[wi] || '' : ''});
      sentenceStart = /[.!?]$/.test(w);
      wi++;
    }
    var flagged = words.filter(function(x) { return x.flag; });
    var min = s.sentences ? s.sentences[0] : 2;
    var max = s.sentences ? Math.max(s.sentences[1], 4) : 4;
    var ended = !str.trim() || /[.!?]$/.test(str.trim());
    var ok = sentences.length >= min && sentences.length <= max && !flagged.length && ended && str.trim().length >= 12;
    var note = '';
    if (flagged.length) {
      note = flagged[0].flag === 'typo' ? 'Fix the purple word: "' + flagged[0].text + '"' :
          'Start each sentence with a capital.';
    } else if (sentences.length < min) {
      note = 'Write ' + min + (min === s.sentences[1] ? '' : ' or ' + s.sentences[1]) + ' sentences.';
    } else if (sentences.length > max) {
      note = 'Keep it to ' + max + ' sentences.';
    } else if (!ended) {
      note = 'End with . ! or ?';
    }
    return {ok: ok, sentences: sentences.length, words: words, flagged: flagged.length, note: note,
      min: min, max: max};
  }

  var PROMPTS = ['Press Space', 'Press any key', 'Press Enter'];

  function cleanOpening(o, grade) {
    var x = o || {};
    var prompt = PROMPTS.indexOf(x.prompt) !== -1 ? x.prompt : PROMPTS[0];
    return {
      bg: [0, 1].indexOf(Number(x.bg)) !== -1 ? Number(x.bg) : 0,
      titleColour: [1, 2, 3].indexOf(Number(x.titleColour)) !== -1 ? Number(x.titleColour) : 3,
      prompt: prompt,
      layout: ['centre', 'banner'].indexOf(x.layout) !== -1 ? x.layout : 'centre'
    };
  }

  function cleanStory(text) {
    return typeable(text).slice(0, 240);
  }

  /** Grade 6 help text: one line that teaches the controls. */
  function helpStarter(cart) {
    var c = cart || {};
    var move = c.controls === 'wasd' ? 'WASD moves' : 'Arrows move';
    var act = c.action === 'enter' ? 'Enter jumps' : 'Space jumps';
    return move + '. ' + act + '. Grab every ' + lower(castNames(c).collectible) + '.';
  }

  function checkHelp(text) {
    var t = typeable(text);
    var words = t.split(' ').filter(Boolean).length;
    return {ok: words >= 3 && words <= 16, words: words};
  }

  // ---------------------------------------------------------------------
  // Sound palette. Four packs, four sounds each, played through Web Audio.
  // A sound is {wave, notes: [[hz, sec]...], gain, decay, sweep?, partials?, noise?}.

  var SOUNDS = ['jump', 'coin', 'hit', 'win'];
  var SOUND_LABELS = {jump: 'Jump', coin: 'Coin', hit: 'Hit', win: 'Win'};

  var PACKS = {
    synth: {id: 'synth', label: 'Synth Bleeps', blurb: 'Square-wave beeps from an old home computer.',
      colour: '#3FA9F5', tint: '#DDF0FE', sounds: {
        jump: {wave: 'square', notes: [[392, 0.05], [523, 0.05], [784, 0.08]], gain: 0.16, decay: 0.04},
        coin: {wave: 'square', notes: [[988, 0.05], [1319, 0.14]], gain: 0.14, decay: 0.08},
        hit: {wave: 'sawtooth', notes: [[220, 0.07], [165, 0.07], [110, 0.12]], gain: 0.16, decay: 0.06},
        win: {wave: 'square', notes: [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.26]], gain: 0.14, decay: 0.12}
      }},
    marimba: {id: 'marimba', label: 'Marimba Clicks', blurb: 'Warm wooden taps with a quick ring.',
      colour: '#C9772B', tint: '#F6E4D0', sounds: {
        jump: {wave: 'sine', notes: [[440, 0.1], [587, 0.16]], gain: 0.3, decay: 0.14, partials: [1, 4]},
        coin: {wave: 'sine', notes: [[784, 0.08], [1175, 0.2]], gain: 0.28, decay: 0.16, partials: [1, 4]},
        hit: {wave: 'sine', notes: [[196, 0.12], [147, 0.2]], gain: 0.34, decay: 0.12, partials: [1, 3.5]},
        win: {wave: 'sine', notes: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.3]], gain: 0.28, decay: 0.22, partials: [1, 4]}
      }},
    arcade: {id: 'arcade', label: 'Arcade Zap', blurb: 'Laser sweeps and crunchy arcade hits.',
      colour: '#FF5A1F', tint: '#FFE3D6', sounds: {
        jump: {wave: 'square', notes: [[300, 0.14]], sweep: [300, 900], gain: 0.13, decay: 0.03},
        coin: {wave: 'square', notes: [[1200, 0.12]], sweep: [1200, 2200], gain: 0.11, decay: 0.03},
        hit: {wave: 'sawtooth', notes: [[600, 0.22]], sweep: [600, 60], gain: 0.15, decay: 0.05, noise: true},
        win: {wave: 'square', notes: [[400, 0.1], [600, 0.1], [900, 0.24]], sweep: [400, 1400], gain: 0.12, decay: 0.08}
      }},
    chimes: {id: 'chimes', label: 'Cozy Chimes', blurb: 'Soft bells that hang in the air.',
      colour: '#8B6CF6', tint: '#ECE6FF', sounds: {
        jump: {wave: 'triangle', notes: [[659, 0.18], [880, 0.3]], gain: 0.22, decay: 0.4, partials: [1, 2.76]},
        coin: {wave: 'triangle', notes: [[1047, 0.14], [1568, 0.4]], gain: 0.2, decay: 0.5, partials: [1, 2.76, 5.4]},
        hit: {wave: 'triangle', notes: [[330, 0.2], [247, 0.36]], gain: 0.24, decay: 0.3, partials: [1, 2.1]},
        win: {wave: 'triangle', notes: [[784, 0.16], [988, 0.16], [1175, 0.16], [1568, 0.5]], gain: 0.2, decay: 0.6, partials: [1, 2.76]}
      }}
  };
  var PACK_IDS = ['synth', 'marimba', 'arcade', 'chimes'];

  // Studio Crew: sfx(id, note, length). Notes C4..C6, length 1..8 sixteenths.
  var NOTE_NAMES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'];
  var NOTE_HZ = {C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5};
  var SFX_IDS = {jump: 0, coin: 1, hit: 2, win: 3};

  function cleanSoundPack(sp) {
    var x = sp || {};
    var pack = PACKS[x.pack] ? x.pack : 'synth';
    var swap = {};
    var sfx = {};
    var swapKeys = Object.keys(x.swap || {}).filter(function(k) {
      return SOUNDS.indexOf(k) !== -1 && PACKS[x.swap[k]] && x.swap[k] !== pack;
    });
    // Gr 4–6 swap exactly one sound at most.
    if (swapKeys.length) {
      swap[swapKeys[0]] = x.swap[swapKeys[0]];
    }
    Object.keys(x.sfx || {}).forEach(function(k) {
      var v = x.sfx[k] || {};
      if (SOUNDS.indexOf(k) !== -1 && NOTE_HZ[v.note]) {
        sfx[k] = {note: v.note, len: Math.max(1, Math.min(8, Math.round(Number(v.len) || 4)))};
      }
    });
    var out = {pack: pack, swap: swap};
    if (Object.keys(sfx).length) {
      out.sfx = sfx;
    }
    return out;
  }

  /** A note from sfx(): the pack's voice at a new pitch and length. */
  function sfxSound(packId, name, note, len) {
    var base = PACKS[packId] ? PACKS[packId].sounds[name] : PACKS.synth.sounds[name];
    var hz = NOTE_HZ[note] || 523.25;
    var dur = Math.max(1, Math.min(8, Number(len) || 4)) / 16;
    var ratio = hz / base.notes[0][0];
    var out = JSON.parse(JSON.stringify(base));
    out.notes = base.notes.map(function(n2, i) {
      return [Math.round(n2[0] * ratio * 100) / 100, i === base.notes.length - 1 ? dur : n2[1]];
    });
    if (out.sweep) {
      out.sweep = [Math.round(out.sweep[0] * ratio), Math.round(out.sweep[1] * ratio)];
    }
    return out;
  }

  /** The recipe for one sound in a saved soundPack (with its swap or sfx). */
  function resolveSound(soundPack, name) {
    var sp = cleanSoundPack(soundPack);
    var from = sp.swap[name] || sp.pack;
    if (sp.sfx && sp.sfx[name]) {
      return {pack: from, name: name, sound: sfxSound(from, name, sp.sfx[name].note, sp.sfx[name].len)};
    }
    return {pack: from, name: name, sound: PACKS[from].sounds[name]};
  }

  function soundLength(sound) {
    return sound.notes.reduce(function(t, n2) { return t + n2[1]; }, 0) + (sound.decay || 0);
  }

  /** A fingerprint so test_rush can prove the four packs sound different. */
  function soundSignature(sound) {
    return [sound.wave, sound.sweep ? 'sweep' : 'steps', (sound.partials || [1]).join('/'),
      sound.notes.map(function(n2) { return Math.round(n2[0]); }).join('-'), sound.noise ? 'noise' : ''].join('|');
  }

  function sfxCode(name, note, len) {
    return 'sfx(' + name.toUpperCase() + ', "' + note + '", ' + len + ');';
  }

  // ---------------------------------------------------------------------
  // Code blueprint: cart v0.0 for Grades 7–9.

  function codeTitle(cart) {
    return typeable((cart && cart.title) || 'My Game').replace(/"/g, "'").slice(0, 20) || 'My Game';
  }

  function controlsWord(cart) {
    return cart && cart.controls === 'wasd' ? 'WASD' : 'arrows';
  }

  function actionWord(cart) {
    return cart && cart.action === 'enter' ? 'Enter' : 'Space';
  }

  /**
   * The skeleton as lines of {text, indent}. The editor types the indent
   * for you (auto-indent), so the child types `text`.
   */
  function skeleton(grade, cart) {
    var g = spec(grade).grade;
    var c = cart || {};
    var t = codeTitle(c);
    var tag = typeable(c.tagline || '').slice(0, 26);
    var n = castNames(c);
    var item = lower(n.collectible);
    var rival = lower(n.rival).replace(/^the /, '');
    var lines;
    if (g >= 9) {
      lines = [
        [0, '// GOAL: collect every ' + item],
        [0, '// PLAYER: the hero, sprite 1'],
        [0, '// INPUTS: ' + controlsWord(c) + ' + ' + actionWord(c)],
        [0, '// STATE: title, play, over'],
        [0, '// WIN: every ' + item + ' | LOSE: the ' + rival],
        [0, 'const HERO = 1;'],
        [0, 'let state = "title", x = 60, y = 64;'],
        [0, 'function TIC() {'],
        [1, 'cls(0);'],
        [1, 'if (state === "title") {'],
        [2, 'print("' + t + '", 8, 8, 3);'],
        [2, 'if (btnp(4)) state = "play";'],
        [1, '} else { spr(HERO, x, y); }'],
        [0, '}']
      ];
    } else if (g === 8) {
      lines = [
        [0, '// ' + t + (tag ? ' - ' + tag : '')],
        [0, 'const HERO = 1; let x = 60, y = 64;'],
        [0, 'function TIC() {'],
        [1, 'if (btn(2)) x -= 1;'],
        [1, 'if (btn(3)) x += 1;'],
        [1, 'cls(0); spr(HERO, x, y);'],
        [1, 'print("' + t + '", 8, 8, 3);'],
        [0, '}']
      ];
    } else {
      lines = [
        [0, '// ' + t + (tag ? ' - ' + tag : '')],
        [0, 'const HERO = 1, RIVAL = 2, ITEM = 3;'],
        [0, 'let x = 60, y = 64, score = 0;'],
        [0, 'function update() {'],
        [1, 'if (btn(0)) y -= 1;'],
        [1, 'if (btn(1)) y += 1;'],
        [0, '}'],
        [0, 'function draw() {'],
        [1, 'cls(0); spr(HERO, x, y);'],
        [1, 'print("' + t + '", 8, 8, 3);'],
        [0, '}'],
        [0, 'function TIC() { update(); draw(); }']
      ];
    }
    var out = lines.map(function(l) {
      return {indent: l[0], text: l[1]};
    });
    var src = out.map(function(l) {
      return new Array(l.indent + 1).join('  ') + l.text;
    }).join('\n');
    return {grade: g, lines: out, src: src, floor: spec(g).floor, symbols: symbolCount(src), spec: g >= 9};
  }

  function isSymbol(ch) {
    return /[^A-Za-z0-9\s]/.test(ch);
  }

  function symbolCount(text) {
    var n2 = 0;
    for (var i = 0; i < text.length; i++) {
      if (isSymbol(text.charAt(i))) {
        n2++;
      }
    }
    return n2;
  }

  /** Blueprint result: overall accuracy and symbol accuracy against the floor. */
  function blueprintResult(grade, stats) {
    var s = stats || {};
    var acc = accuracyPct(s.correct, s.slips);
    var sym = accuracyPct(s.symCorrect, s.symSlips);
    return {accuracyPct: acc, symbolPct: sym, floor: floorFor(grade), passed: sym >= floorFor(grade) && acc >= floorFor(grade) - 4};
  }

  /** What the Signal Console draws when the v0.0 skeleton runs. */
  function consoleFrame(cart, grade) {
    var g = spec(grade).grade;
    return {title: codeTitle(cart), state: g >= 9 ? 'title' : 'play', hero: {x: 60, y: 64}, bg: 0, titleColour: 3};
  }

  // ---------------------------------------------------------------------
  // Market Ledger: references, a tokenizer, a parser and an evaluator.

  var COLS = 'ABCDEFGHIJ';
  var MAX_ROWS = 20;

  function colIndex(letter) {
    return COLS.indexOf(String(letter).toUpperCase());
  }

  function refName(c, r) {
    return COLS.charAt(c) + (r + 1);
  }

  function parseRef(text) {
    var m = /^(\$?)([A-J])(\$?)([1-9][0-9]?)$/i.exec(String(text).trim());
    if (!m) {
      return null;
    }
    var r = Number(m[4]) - 1;
    if (r >= MAX_ROWS) {
      return null;
    }
    return {c: colIndex(m[2]), r: r, absC: !!m[1], absR: !!m[3]};
  }

  function tokenize(src) {
    var out = [];
    var i = 0;
    var s = String(src);
    while (i < s.length) {
      var ch = s.charAt(i);
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      var rest = s.slice(i);
      var m;
      if ((m = /^\d+(\.\d+)?/.exec(rest))) {
        out.push({t: 'num', v: Number(m[0])});
        i += m[0].length;
      } else if (ch === '"') {
        var j = s.indexOf('"', i + 1);
        if (j === -1) {
          throw err('#VALUE!', 'A closing " is missing.');
        }
        out.push({t: 'str', v: s.slice(i + 1, j)});
        i = j + 1;
      } else if ((m = /^\$?[A-J]\$?[1-9][0-9]?(:\$?[A-J]\$?[1-9][0-9]?)?(?![A-Za-z0-9(])/i.exec(rest))) {
        out.push({t: m[1] ? 'range' : 'ref', v: m[0].toUpperCase()});
        i += m[0].length;
      } else if ((m = /^[A-Za-z]+(?=\s*\()/.exec(rest))) {
        out.push({t: 'fn', v: m[0].toUpperCase()});
        i += m[0].length;
      } else if ((m = /^(<=|>=|<>|[-+*\/^&=<>(),:%])/.exec(rest))) {
        out.push({t: 'op', v: m[0]});
        i += m[0].length;
      } else {
        throw err('#NAME?', 'I don\'t know "' + rest.split(/[\s(),]/)[0] + '".');
      }
    }
    return out;
  }

  function err(code, note) {
    var e = new Error(code);
    e.code = code;
    e.note = note || '';
    return e;
  }

  /** Recursive descent. Precedence: compare < & < + - < * / < ^ < unary. */
  function parse(src) {
    var toks = tokenize(src);
    var p = 0;
    function peek() { return toks[p]; }
    function isOp(v) { return toks[p] && toks[p].t === 'op' && toks[p].v === v; }
    function expect(v) {
      if (!isOp(v)) {
        throw err('#VALUE!', 'Expected ' + v);
      }
      p++;
    }
    function compare() {
      var left = concat();
      while (toks[p] && toks[p].t === 'op' && /^(=|<>|<|>|<=|>=)$/.test(toks[p].v)) {
        var op = toks[p++].v;
        left = {k: 'bin', op: op, a: left, b: concat()};
      }
      return left;
    }
    function concat() {
      var left = add();
      while (isOp('&')) {
        p++;
        left = {k: 'bin', op: '&', a: left, b: add()};
      }
      return left;
    }
    function add() {
      var left = mul();
      while (isOp('+') || isOp('-')) {
        var op = toks[p++].v;
        left = {k: 'bin', op: op, a: left, b: mul()};
      }
      return left;
    }
    function mul() {
      var left = pow();
      while (isOp('*') || isOp('/')) {
        var op = toks[p++].v;
        left = {k: 'bin', op: op, a: left, b: pow()};
      }
      return left;
    }
    function pow() {
      var left = unary();
      while (isOp('^')) {
        p++;
        left = {k: 'bin', op: '^', a: left, b: unary()};
      }
      return left;
    }
    function unary() {
      if (isOp('-')) {
        p++;
        return {k: 'neg', a: unary()};
      }
      if (isOp('+')) {
        p++;
        return unary();
      }
      var node = primary();
      if (isOp('%')) {
        p++;
        node = {k: 'bin', op: '/', a: node, b: {k: 'num', v: 100}};
      }
      return node;
    }
    function primary() {
      var tk = peek();
      if (!tk) {
        throw err('#VALUE!', 'The formula stops too early.');
      }
      p++;
      if (tk.t === 'num') {
        return {k: 'num', v: tk.v};
      }
      if (tk.t === 'str') {
        return {k: 'str', v: tk.v};
      }
      if (tk.t === 'ref') {
        return {k: 'ref', ref: parseRef(tk.v), raw: tk.v};
      }
      if (tk.t === 'range') {
        var parts = tk.v.split(':');
        return {k: 'range', a: parseRef(parts[0]), b: parseRef(parts[1]), raw: tk.v};
      }
      if (tk.t === 'fn') {
        expect('(');
        var args = [];
        if (!isOp(')')) {
          args.push(compare());
          while (isOp(',')) {
            p++;
            args.push(compare());
          }
        }
        expect(')');
        if (!FNS[tk.v]) {
          throw err('#NAME?', tk.v + ' is not a function here.');
        }
        return {k: 'fn', name: tk.v, args: args};
      }
      if (tk.t === 'op' && tk.v === '(') {
        var inner = compare();
        expect(')');
        return inner;
      }
      throw err('#VALUE!', 'Unexpected ' + tk.v);
    }
    var ast = compare();
    if (p < toks.length) {
      throw err('#VALUE!', 'Unexpected ' + toks[p].v);
    }
    return ast;
  }

  function flat(values) {
    var out = [];
    values.forEach(function(v) {
      if (Array.isArray(v)) {
        out = out.concat(flat(v));
      } else {
        out.push(v);
      }
    });
    return out;
  }

  function nums(values) {
    return flat(values).filter(function(v) { return typeof v === 'number' && isFinite(v); });
  }

  function toNum(v) {
    if (Array.isArray(v)) {
      throw err('#VALUE!', 'Use a range inside SUM, AVERAGE, MIN or MAX.');
    }
    if (v === '' || v == null) {
      return 0;
    }
    if (typeof v === 'boolean') {
      return v ? 1 : 0;
    }
    var n2 = Number(v);
    if (typeof v === 'string' && (v.trim() === '' || isNaN(n2))) {
      throw err('#VALUE!', '"' + v + '" is text, not a number.');
    }
    return n2;
  }

  function criterion(crit) {
    var m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(String(crit));
    var op = m[1] || '=';
    var val = m[2];
    var num = val !== '' && !isNaN(Number(val)) ? Number(val) : null;
    return function(v) {
      if (num != null && typeof v === 'number') {
        return compareVals(op, v, num);
      }
      return compareVals(op, String(v).toLowerCase(), String(val).toLowerCase());
    };
  }

  function compareVals(op, a, b) {
    switch (op) {
      case '=': return a === b;
      case '<>': return a !== b;
      case '<': return a < b;
      case '>': return a > b;
      case '<=': return a <= b;
      case '>=': return a >= b;
    }
    return false;
  }

  var FNS = {
    SUM: function(args) {
      return nums(args).reduce(function(t, v) { return t + v; }, 0);
    },
    AVERAGE: function(args) {
      var list = nums(args);
      if (!list.length) {
        throw err('#DIV/0!', 'Nothing to average.');
      }
      return list.reduce(function(t, v) { return t + v; }, 0) / list.length;
    },
    MIN: function(args) {
      var list = nums(args);
      return list.length ? Math.min.apply(null, list) : 0;
    },
    MAX: function(args) {
      var list = nums(args);
      return list.length ? Math.max.apply(null, list) : 0;
    },
    COUNT: function(args) {
      return nums(args).length;
    },
    IF: function(args) {
      if (args.length < 2) {
        throw err('#VALUE!', 'IF needs a test and a value.');
      }
      var test = args[0];
      var yes = typeof test === 'string' ? test !== '' : !!toNum(test);
      return yes ? args[1] : (args.length > 2 ? args[2] : false);
    },
    COUNTIF: function(args) {
      if (args.length !== 2 || !Array.isArray(args[0])) {
        throw err('#VALUE!', 'COUNTIF needs a range and a rule.');
      }
      var test = criterion(args[1]);
      return flat([args[0]]).filter(function(v) { return v !== '' && test(v); }).length;
    },
    ROUND: function(args) {
      var digits = args.length > 1 ? toNum(args[1]) : 0;
      var f = Math.pow(10, digits);
      return Math.round(toNum(args[0]) * f) / f;
    }
  };

  function functionsIn(raw) {
    var out = [];
    var re = /([A-Za-z]+)\s*\(/g;
    var m;
    while ((m = re.exec(String(raw)))) {
      out.push(m[1].toUpperCase());
    }
    return out;
  }

  function refsIn(raw) {
    try {
      return tokenize(String(raw).replace(/^=/, '')).filter(function(t) {
        return t.t === 'ref' || t.t === 'range';
      }).map(function(t) { return t.v; });
    } catch (e) {
      return [];
    }
  }

  /** Shift relative references by (dRow, dCol); $ parts stay put (fill-down). */
  function shiftFormula(raw, dRow, dCol) {
    var s = String(raw);
    if (s.charAt(0) !== '=') {
      return s;
    }
    var out = '';
    var inStr = false;
    var i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (ch === '"') {
        inStr = !inStr;
        out += ch;
        i++;
        continue;
      }
      var m = !inStr && /^(\$?)([A-J])(\$?)([1-9][0-9]?)(?![A-Za-z0-9(])/i.exec(s.slice(i));
      var prev = s.charAt(i - 1);
      if (m && !/[A-Za-z]/.test(prev)) {
        var c = colIndex(m[2]) + (m[1] ? 0 : (dCol || 0));
        var r = Number(m[4]) - 1 + (m[3] ? 0 : (dRow || 0));
        if (c < 0 || r < 0 || c >= COLS.length || r >= MAX_ROWS) {
          out += '#REF!';
        } else {
          out += m[1] + COLS.charAt(c) + m[3] + (r + 1);
        }
        i += m[0].length;
        continue;
      }
      out += ch;
      i++;
    }
    return out;
  }

  /**
   * A sheet: raw strings by ref ("B2": "6", "D2": "=B2*C2"). value(ref)
   * evaluates with memo and cycle detection. Errors are strings like
   * "#DIV/0!" so a cell can show them.
   */
  function createSheet(cells) {
    var raw = {};
    var memo = {};
    var notes = {};
    Object.keys(cells || {}).forEach(function(k) {
      raw[k.toUpperCase()] = String(cells[k]);
    });
    var stack = {};

    function literal(text) {
      var t = String(text).trim();
      if (t === '') {
        return '';
      }
      var money = /^R\s?(-?\d+(\.\d+)?)$/i.exec(t);
      if (money) {
        return Number(money[1]);
      }
      if (!isNaN(Number(t))) {
        return Number(t);
      }
      return t;
    }

    function cellValue(c, r) {
      return value(refName(c, r));
    }

    function evalNode(node) {
      switch (node.k) {
        case 'num': return node.v;
        case 'str': return node.v;
        case 'ref':
          if (!node.ref) {
            throw err('#REF!', node.raw + ' is off the sheet.');
          }
          var v = cellValue(node.ref.c, node.ref.r);
          if (typeof v === 'string' && v.charAt(0) === '#') {
            throw err(v, notes[refName(node.ref.c, node.ref.r)] || '');
          }
          return v;
        case 'range':
          if (!node.a || !node.b) {
            throw err('#REF!', node.raw + ' is off the sheet.');
          }
          var list = [];
          for (var r = Math.min(node.a.r, node.b.r); r <= Math.max(node.a.r, node.b.r); r++) {
            for (var c = Math.min(node.a.c, node.b.c); c <= Math.max(node.a.c, node.b.c); c++) {
              var cv = cellValue(c, r);
              if (typeof cv === 'string' && cv.charAt(0) === '#') {
                throw err(cv, '');
              }
              list.push(cv);
            }
          }
          return list;
        case 'neg': return -toNum(evalNode(node.a));
        case 'fn':
          var args = node.args.map(evalNode);
          if (node.name !== 'COUNTIF' && node.name !== 'IF' && node.name !== 'SUM' && node.name !== 'AVERAGE' &&
              node.name !== 'MIN' && node.name !== 'MAX' && node.name !== 'COUNT') {
            args.forEach(function(a) {
              if (Array.isArray(a)) {
                throw err('#VALUE!', node.name + ' needs single cells.');
              }
            });
          }
          return FNS[node.name](args);
        case 'bin':
          var a = evalNode(node.a);
          var b = evalNode(node.b);
          if (node.op === '&') {
            return String(a) + String(b);
          }
          if (/^(=|<>|<|>|<=|>=)$/.test(node.op)) {
            if (typeof a === 'number' || typeof b === 'number') {
              return compareVals(node.op, toNum(a), toNum(b));
            }
            return compareVals(node.op, String(a).toLowerCase(), String(b).toLowerCase());
          }
          var x = toNum(a);
          var y = toNum(b);
          if (node.op === '+') { return x + y; }
          if (node.op === '-') { return x - y; }
          if (node.op === '*') { return x * y; }
          if (node.op === '^') { return Math.pow(x, y); }
          if (y === 0) {
            throw err('#DIV/0!', 'Dividing by zero (an empty cell counts as 0).');
          }
          return x / y;
      }
      throw err('#VALUE!', '');
    }

    function value(ref) {
      var key = String(ref).toUpperCase();
      if (Object.prototype.hasOwnProperty.call(memo, key)) {
        return memo[key];
      }
      var text = raw[key];
      if (text == null || text === '') {
        return '';
      }
      if (text.charAt(0) !== '=') {
        memo[key] = literal(text);
        return memo[key];
      }
      if (stack[key]) {
        notes[key] = 'This formula uses its own cell.';
        return '#CYCLE!';
      }
      stack[key] = true;
      var out;
      try {
        out = evalNode(parse(text.slice(1)));
        if (typeof out === 'number' && !isFinite(out)) {
          out = '#DIV/0!';
        }
        if (Array.isArray(out)) {
          throw err('#VALUE!', 'A range needs SUM, AVERAGE, MIN or MAX around it.');
        }
        delete notes[key];
      } catch (e) {
        out = e.code || '#VALUE!';
        notes[key] = e.note || '';
      }
      delete stack[key];
      memo[key] = out;
      return out;
    }

    return {
      raw: raw,
      get: function(ref) {
        return raw[String(ref).toUpperCase()] || '';
      },
      set: function(ref, text) {
        var key = String(ref).toUpperCase();
        if (text == null || text === '') {
          delete raw[key];
        } else {
          raw[key] = String(text);
        }
        memo = {};
        notes = {};
      },
      value: value,
      note: function(ref) {
        value(ref);
        return notes[String(ref).toUpperCase()] || '';
      },
      /** Evaluate a formula as if it sat in a cell (for checks and previews). */
      evaluate: function(formula) {
        try {
          memo = {};
          var v = evalNode(parse(String(formula).replace(/^=/, '')));
          return Array.isArray(v) ? '#VALUE!' : v;
        } catch (e) {
          return e.code || '#VALUE!';
        } finally {
          memo = {};
        }
      },
      fillDown: function(fromRef, toRow) {
        var src = parseRef(fromRef);
        var text = raw[refName(src.c, src.r)] || '';
        for (var r = src.r + 1; r <= toRow; r++) {
          var t = shiftFormula(text, r - src.r, 0);
          if (t) {
            raw[refName(src.c, r)] = t;
          }
        }
        memo = {};
        notes = {};
      },
      snapshot: function() {
        return JSON.parse(JSON.stringify(raw));
      }
    };
  }

  function formatValue(v, fmt) {
    if (typeof v === 'boolean') {
      return v ? 'TRUE' : 'FALSE';
    }
    if (typeof v !== 'number') {
      return v == null ? '' : String(v);
    }
    if (fmt === 'currency') {
      var neg = v < 0;
      var parts = Math.abs(v).toFixed(2).split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
      return (neg ? '-R ' : 'R ') + parts.join('.');
    }
    if (fmt === 'percent') {
      return (Math.round(v * 1000) / 10) + '%';
    }
    if (Math.round(v) !== v) {
      return String(Math.round(v * 100) / 100);
    }
    return String(v);
  }

  // ---------------------------------------------------------------------
  // Market Ledger tasks (Grade 8 and Grade 9).

  var STOCK = [
    ['Vetkoek', 6], ['Samoosas', 5], ['Mielies', 12], ['Koeksisters', 4], ['Chips', 10], ['Ginger beer', 9],
    ['Bunny chow', 35], ['Rooibos tea', 8], ['Boerewors roll', 30], ['Fat cakes', 3]
  ];

  /** Rows 2–7 are the evening's takings; the rest is the summary block. */
  function ledgerSpec(grade, seed, cart) {
    var g = Math.max(8, Math.min(9, Number(grade) || 8));
    var rand = rng((Number(seed) || 1) + 31337);
    var items = shuffle(rand, STOCK.slice(1)).slice(0, 5);
    items.unshift(STOCK[0]); // Vetkoek is always row 2 for the what-if.
    var cells = {A1: 'Item', B1: 'Price', C1: 'Sold', D1: 'Total'};
    if (g >= 9) {
      cells.E1 = 'Share';
    }
    items.forEach(function(it, i) {
      var r = i + 2;
      cells['A' + r] = it[0];
      cells['B' + r] = String(it[1]);
      cells['C' + r] = String(6 + Math.floor(rand() * 30));
    });
    cells.A9 = 'Takings';
    cells.A10 = 'Average sold';
    cells.A11 = 'Best line';
    if (g >= 9) {
      cells.A12 = 'Smallest line';
    }
    cells.A13 = 'Stall rent';
    cells.B13 = String(100 + Math.floor(rand() * 6) * 10);
    cells.A14 = 'Profit';
    if (g >= 9) {
      cells.A15 = 'Target';
      cells.B15 = String(300 + Math.floor(rand() * 5) * 50);
    }
    cells.A17 = 'Points per coin';
    cells.B17 = String((cart && cart.balance && cart.balance.pointsPerCoin) || 10);
    cells.A18 = 'Coins in level 1';
    cells.B18 = String((cart && cart.balance && cart.balance.coins) || 12);
    cells.A19 = 'Target score';

    var T = [];
    T.push({id: 'line', kind: 'formula', cell: 'D2', ref: '=B2*C2', needsRefs: true,
      label: 'Line total for row 2', prompt: 'D2: price times sold, using cell references.', shape: '=B2*?2',
      teaches: 'cell references'});
    T.push({id: 'fill', kind: 'fill', from: 'D2', to: 'D7', label: 'Fill D2 down to D7',
      prompt: 'Select D2 to D7, then Fill down.', shape: 'Select D2:D7 · Fill down', teaches: 'relative references'});
    T.push({id: 'sum', kind: 'formula', cell: 'D9', ref: '=SUM(D2:D7)', requires: ['SUM'],
      label: 'Takings with SUM', prompt: 'D9: add up every line total with SUM.', shape: '=SUM(?:?)', teaches: '=SUM'});
    if (g === 8) {
      T.push({id: 'avg', kind: 'formula', cell: 'D10', ref: '=AVERAGE(C2:C7)', requires: ['AVERAGE'],
        label: 'Average sold', prompt: 'D10: the average of the Sold column.', shape: '=AVERAGE(C?:C?)', teaches: '=AVERAGE'});
      T.push({id: 'max', kind: 'formula', cell: 'D11', ref: '=MAX(D2:D7)', requires: ['MAX'],
        label: 'Best line with MAX', prompt: 'D11: the biggest line total.', shape: '=MAX(?:?)', teaches: '=MAX'});
    } else {
      T.push({id: 'max', kind: 'formula', cell: 'D11', ref: '=MAX(D2:D7)', requires: ['MAX'],
        label: 'Best line with MAX', prompt: 'D11: the biggest line total.', shape: '=MAX(?:?)', teaches: '=MAX'});
      T.push({id: 'min', kind: 'formula', cell: 'D12', ref: '=MIN(D2:D7)', requires: ['MIN'],
        label: 'Smallest line with MIN', prompt: 'D12: the smallest line total.', shape: '=MIN(?:?)', teaches: '=MIN'});
      T.push({id: 'share', kind: 'formula', cell: 'E2', ref: '=D2/$D$9', needsAbs: 'D9',
        label: 'Share of takings ($)', prompt: 'E2: D2 divided by takings, with D9 locked as $D$9.',
        shape: '=D2/$?$?', teaches: '$absolute references'});
    }
    T.push({id: 'profit', kind: 'formula', cell: 'D14', ref: '=D9-B13', needsRefs: true,
      label: 'Budget check: profit', prompt: 'D14: takings minus the stall rent.', shape: '=D9-?', teaches: 'totals and budget'});
    if (g >= 9) {
      T.push({id: 'if', kind: 'formula', cell: 'D15', ref: '=IF(D14>=B15,"Target met","Short")', requires: ['IF'],
        label: 'Did we hit the target?', prompt: 'D15: IF profit >= target, "Target met", else "Short".',
        shape: '=IF(D14>=?,"Target met","Short")', teaches: '=IF'});
      T.push({id: 'whatif', kind: 'value', cell: 'B2', want: '8', label: 'What if vetkoek costs R8?',
        prompt: 'Change B2 to 8. Watch every total update.', shape: 'Type 8 in B2', teaches: 'what-if'});
    }
    T.push({id: 'format', kind: 'format', from: 'D2', to: 'D14', format: 'currency', label: 'Format totals as Rand',
      prompt: 'Select D2 to D14, then press R (currency).', shape: 'Select D2:D14 · R', teaches: 'number formats'});
    T.push({id: 'balance', kind: 'formula', cell: 'B19', ref: '=B17*B18', needsRefs: true, choice: ['B17', 'B18'],
      label: 'Balance your game', prompt: 'Pick points and coins. B19: points times coins.', shape: '=B17*?',
      teaches: 'your game\'s target score'});
    return {grade: g, cells: cells, tasks: T, cols: g >= 9 ? 5 : 4, rows: 19, file: 'ledger.xlsx'};
  }

  function rangeRefs(from, to) {
    var a = parseRef(from);
    var b = parseRef(to);
    var out = [];
    for (var r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) {
      for (var c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) {
        out.push(refName(c, r));
      }
    }
    return out;
  }

  function close(a, b) {
    if (typeof a === 'number' && typeof b === 'number') {
      return Math.abs(a - b) < 1e-6;
    }
    return String(a).toLowerCase() === String(b).toLowerCase();
  }

  /**
   * Check one task against the sheet. state.formats maps refs to formats.
   * Returns {ok, counts, note}: counts=false means a cheap slip, not a
   * wrong attempt (like Fill down with the wrong selection).
   */
  function checkTask(task, sheet, state) {
    var st = state || {};
    if (task.kind === 'formula') {
      var raw = sheet.get(task.cell);
      if (!raw) {
        return {ok: false, counts: false, note: 'Type a formula in ' + task.cell + '.'};
      }
      if (raw.charAt(0) !== '=') {
        return {ok: false, counts: true, note: 'Start with = so it updates when the numbers change.'};
      }
      var got = sheet.value(task.cell);
      if (typeof got === 'string' && got.charAt(0) === '#') {
        return {ok: false, counts: true, note: got + ' ' + (sheet.note(task.cell) || 'Check the formula.')};
      }
      var want = sheet.evaluate(task.ref);
      if (!close(got, want)) {
        return {ok: false, counts: true, note: task.cell + ' shows ' + formatValue(got) + '. Check the cells you used.'};
      }
      var fns = functionsIn(raw);
      var missing = (task.requires || []).filter(function(f) { return fns.indexOf(f) === -1; });
      if (missing.length) {
        return {ok: false, counts: true, note: 'Right number, but use ' + missing[0] + '(…) so it scales.'};
      }
      var refs = refsIn(raw);
      if (task.needsRefs && !refs.length) {
        return {ok: false, counts: true, note: 'Use cell references, not typed numbers.'};
      }
      if (task.needsRefs && /(^|[^A-Z$0-9.])\d/.test(raw.slice(1).replace(/\$?[A-J]\$?\d+/gi, ''))) {
        return {ok: false, counts: true, note: 'Use cell references, not typed numbers.'};
      }
      if (task.needsAbs) {
        var lock = '$' + task.needsAbs.charAt(0) + '$' + task.needsAbs.slice(1);
        if (raw.toUpperCase().indexOf(lock) === -1) {
          return {ok: false, counts: true, note: 'Lock ' + task.needsAbs + ' as ' + lock + ' so fill-down keeps it.'};
        }
      }
      return {ok: true};
    }
    if (task.kind === 'fill') {
      var cells = rangeRefs(task.from, task.to);
      var src = sheet.get(task.from);
      var allOk = cells.every(function(ref, i) {
        var want2 = shiftFormula(src, i, 0);
        var have = sheet.get(ref);
        return have && have.charAt(0) === '=' && close(sheet.value(ref), sheet.evaluate(want2));
      });
      return allOk ? {ok: true} : {ok: false, counts: false, note: 'Select ' + task.from + ' to ' + task.to + ', then Fill down.'};
    }
    if (task.kind === 'value') {
      return String(sheet.get(task.cell)).trim() === task.want ? {ok: true} :
          {ok: false, counts: false, note: 'Type ' + task.want + ' in ' + task.cell + '.'};
    }
    if (task.kind === 'format') {
      var formats = st.formats || {};
      var need = rangeRefs(task.from, task.to).filter(function(ref) {
        return typeof sheet.value(ref) === 'number';
      });
      var done = need.length && need.every(function(ref) { return formats[ref] === task.format; });
      return done ? {ok: true} : {ok: false, counts: false, note: 'Select ' + task.from + ' to ' + task.to + ', then press R.'};
    }
    return {ok: false, counts: false, note: ''};
  }

  /** Score: tasks done, minus wrong cells and hints. */
  function ledgerScore(tasksDone, wrong, hints) {
    return Math.max(0, tasksDone * 120 - (Number(wrong) || 0) * 40 - (Number(hints) || 0) * 15);
  }

  /** cart.balance from the child's own numbers. */
  function balanceFrom(sheet) {
    var p = Number(sheet.value('B17')) || 0;
    var c = Number(sheet.value('B18')) || 0;
    var t = Number(sheet.value('B19')) || p * c;
    return {pointsPerCoin: p, coins: c, target: t};
  }

  root.RushBank = {
    SPEC: SPEC,
    POOLS: POOLS,
    BENCH: BENCH,
    TYPISTS: TYPISTS,
    PACKS: PACKS,
    PACK_IDS: PACK_IDS,
    SOUNDS: SOUNDS,
    SOUND_LABELS: SOUND_LABELS,
    NOTE_NAMES: NOTE_NAMES,
    NOTE_HZ: NOTE_HZ,
    SFX_IDS: SFX_IDS,
    PROMPTS: PROMPTS,
    COLS: COLS,
    hashSeed: hashSeed,
    rng: rng,
    shuffle: shuffle,
    typeable: typeable,
    spec: spec,
    floorFor: floorFor,
    accuracyPct: accuracyPct,
    passesFloor: passesFloor,
    grossWpm: grossWpm,
    netWpm: netWpm,
    benchPassage: benchPassage,
    ghostLine: ghostLine,
    ghostCps: ghostCps,
    typistNet: typistNet,
    hookWinner: hookWinner,
    patience: patience,
    waveOrders: waveOrders,
    comboMult: comboMult,
    orderPoints: orderPoints,
    waveResult: waveResult,
    rushScore: rushScore,
    mergeMissed: mergeMissed,
    storyStarters: storyStarters,
    splitSentences: splitSentences,
    checkStory: checkStory,
    cleanStory: cleanStory,
    cleanOpening: cleanOpening,
    helpStarter: helpStarter,
    checkHelp: checkHelp,
    editDistance: editDistance,
    cleanSoundPack: cleanSoundPack,
    resolveSound: resolveSound,
    sfxSound: sfxSound,
    sfxCode: sfxCode,
    soundLength: soundLength,
    soundSignature: soundSignature,
    skeleton: skeleton,
    isSymbol: isSymbol,
    symbolCount: symbolCount,
    blueprintResult: blueprintResult,
    consoleFrame: consoleFrame,
    codeTitle: codeTitle,
    parseRef: parseRef,
    refName: refName,
    tokenize: tokenize,
    parse: parse,
    shiftFormula: shiftFormula,
    functionsIn: functionsIn,
    refsIn: refsIn,
    createSheet: createSheet,
    formatValue: formatValue,
    ledgerSpec: ledgerSpec,
    rangeRefs: rangeRefs,
    checkTask: checkTask,
    ledgerScore: ledgerScore,
    balanceFrom: balanceFrom
  };
})(typeof window !== 'undefined' ? window : globalThis);
