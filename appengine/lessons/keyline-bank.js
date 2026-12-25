/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 3 Market Lane (module `keyline`) model. No DOM, loads in Node.
 *
 * - The keyboard map (rows, fingers, which Shift) for the on-screen keys.
 * - Stall Rush orders for Grades 4–6, with the §4.11 ramp: one new kind of
 *   key every two customers, patience per grade, combo and score.
 * - A keystroke editor model (caret, selection, word jumps, cut/paste,
 *   undo) so Edit Golf counts strokes the same way on every laptop.
 * - Edit Golf holes for Grades 7–9: before/after text with a reference
 *   solution; par = reference strokes + the grade's slack.
 * - Doc Lab (CAT, Grades 8–9): the draft game brief and its style checks.
 *   The rule is styles, not manual formatting.
 * - The character cast: three rivals and three collectibles per world.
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
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function take(rand, list, n) {
    return shuffle(rand, list).slice(0, n);
  }

  // ---------------------------------------------------------------------
  // The keyboard. Fingers: lp lr lm li (left pinky … index), ri rm rr rp, th.

  var ROWS = [
    [['`', '~'], ['1', '!'], ['2', '@'], ['3', '#'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'],
      ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+'], ['Backspace', '', 2]],
    [['Tab', '', 1.5], ['q'], ['w'], ['e'], ['r'], ['t'], ['y'], ['u'], ['i'], ['o'], ['p'], ['[', '{'], [']', '}'],
      ['\\', '|', 1.5]],
    [['Caps', '', 1.8], ['a'], ['s'], ['d'], ['f'], ['g'], ['h'], ['j'], ['k'], ['l'], [';', ':'], ["'", '"'],
      ['Enter', '', 2.2]],
    [['ShiftL', '', 2.4], ['z'], ['x'], ['c'], ['v'], ['b'], ['n'], ['m'], [',', '<'], ['.', '>'], ['/', '?'],
      ['ShiftR', '', 2.6]],
    [['Ctrl', '', 1.6], ['Space', '', 6.4], ['ArrowLeft', '', 1], ['ArrowUp', '', 1], ['ArrowDown', '', 1],
      ['ArrowRight', '', 1], ['End', '', 1.1], ['Home', '', 1.1]]
  ];

  var FINGERS = {
    lp: '`1qaz', lr: '2wsx', lm: '3edc', li: '45rtfgvb',
    ri: '67yuhjnm', rm: '8ik,', rr: '9ol.', rp: "0-=p[]\\;'/"
  };

  var HOME_ROW = 'asdfghjkl;';
  var TOP_ROW = 'qwertyuiop';

  function fingerOf(base) {
    var f;
    if (base === 'Space') {
      return 'th';
    }
    for (f in FINGERS) {
      if (FINGERS[f].indexOf(base) !== -1) {
        return f;
      }
    }
    return /^Shift|Ctrl|Caps|Tab/.test(base) && base.slice(-1) !== 'R' ? 'lp' : 'rp';
  }

  var SHIFTED = {};
  ROWS.forEach(function(row) {
    row.forEach(function(k) {
      if (k[1]) {
        SHIFTED[k[1]] = k[0];
      }
    });
  });

  /** Which physical key types ch, and whether it needs Shift (and which). */
  function keyFor(ch) {
    var base;
    var shift = false;
    if (ch === ' ') {
      return {base: 'Space', shift: false, finger: 'th', shiftKey: ''};
    }
    if (ch === '\n') {
      return {base: 'Enter', shift: false, finger: 'rp', shiftKey: ''};
    }
    if (/[A-Z]/.test(ch)) {
      base = ch.toLowerCase();
      shift = true;
    } else if (SHIFTED[ch]) {
      base = SHIFTED[ch];
      shift = true;
    } else {
      base = ch.toLowerCase();
    }
    var finger = fingerOf(base);
    return {
      base: base,
      shift: shift,
      finger: finger,
      // Shift with the other hand, so the letter hand stays home.
      shiftKey: shift ? (finger.charAt(0) === 'l' ? 'ShiftR' : 'ShiftL') : ''
    };
  }

  function kindOf(text) {
    if (/[^A-Za-z0-9 ]/.test(text)) {
      return 'punctuation';
    }
    if (/[0-9]/.test(text)) {
      return 'numbers';
    }
    if (/[A-Z]/.test(text)) {
      return 'capitals';
    }
    return 'lowercase';
  }

  // ---------------------------------------------------------------------
  // Stall Rush (Grades 4–6). South African names, foods and places.

  var NAMES = ['Thabo', 'Lindiwe', 'Pieter', 'Ayesha', 'Sipho', 'Naledi', 'Johan', 'Zanele', 'Kagiso',
    'Fatima', 'Lerato', 'Ruan', 'Busi', 'Mandla', 'Priya', 'Anele', 'Karabo', 'Mpho', 'Elsa', 'Yusuf'];

  // Gr 4 pools only use home-row and top-row letters (3–5 letters).
  var HOME_WORDS = ['salad', 'flask', 'glass', 'jag', 'dal', 'half', 'lass', 'sash', 'flag', 'hash', 'gas', 'dash'];
  var TOP_WORDS = ['tea', 'roti', 'pear', 'jelly', 'rusk', 'grape', 'toast', 'sugar', 'pie', 'spud', 'dates',
    'apple', 'fish', 'kudu', 'stew', 'yogurt'].filter(function(w) { return w.length <= 5; });
  var HT_CAPS = ['Sipho', 'Thato', 'Kgosi', 'Lisa', 'Ruth', 'Tau', 'Paarl', 'Desi', 'Thuli', 'Tshepo']
      .filter(function(w) { return w.length <= 5; });

  var WORDS = ['mango', 'vetkoek', 'biltong', 'samoosa', 'chips', 'pap', 'boerewors', 'koeksister',
    'naartjie', 'melon', 'bunny chow', 'chakalaka', 'mielies', 'rooibos', 'bread', 'juice'];
  var CAP_WORDS = ['Durban', 'Soweto', 'Polokwane', 'Gqeberha', 'Mbombela', 'Karoo', 'Kimberley', 'Tembisa',
    'Stellenbosch', 'Makhanda'];
  var ITEMS = ['samoosas', 'vetkoek', 'mangoes', 'pies', 'naartjies', 'koeksisters', 'apples', 'rusks'];

  var PHRASES = ['two hot pies', 'one cold juice', 'fresh bread rolls', 'a bag of chips', 'green apples please',
    'one bunny chow'];
  var CAP_SENTENCES = ['Thabo wants a koeksister.', 'Naledi buys rooibos tea.', 'Pieter loves the chakalaka.',
    'Ayesha orders two rotis.', 'Sipho wants warm vetkoek.', 'Zanele has the mango.'];
  var NUM_SENTENCES = ['Three pies cost R24.', 'Two juices for R18.', 'Five apples for R10.',
    'Four rusks cost R12.', 'Six mangoes for R30.'];
  var PUNCT_SENTENCES = ['Is the chakalaka hot, Lindi?', 'Wow, that biltong is great!', 'Yes, two vetkoek, please.',
    'Can I have rooibos, Mpho?', 'Hey Ruan, one bunny chow!', 'Sorry, no more mangoes!'];

  var STALL = {
    4: {patience: 12, perChar: 0.7, kinds: ['home', 'home', 'top', 'top', 'caps', 'caps', 'caps', 'caps'],
      label: 'Home row and top row words'},
    5: {patience: 10, perChar: 0.6, kinds: ['word', 'word', 'capword', 'capword', 'number', 'price', 'pricep', 'pricep'],
      label: 'Whole keyboard, prices from customer 6'},
    6: {patience: 9, perChar: 0.5, kinds: ['phrase', 'phrase', 'capsentence', 'capsentence', 'numsentence', 'numsentence',
      'punctsentence', 'punctsentence'], label: 'Sentences with punctuation'}
  };

  // Overtime (Keep going) is tier 4: faster, and mixes every kind of key.
  var RUSH_KINDS = {4: ['top', 'caps', 'caps', 'number', 'number', 'price', 'top', 'caps'],
    5: ['pricep', 'capword', 'pricep', 'punctsentence', 'capword', 'pricep', 'punctsentence', 'pricep'],
    6: ['punctsentence', 'numsentence', 'punctsentence', 'punctsentence', 'numsentence', 'punctsentence',
      'punctsentence', 'punctsentence']};

  function stallSpec(grade) {
    return STALL[Math.max(4, Math.min(6, Number(grade) || 5))];
  }

  function price(rand) {
    var rands = 5 + Math.floor(rand() * 40);
    var cents = pick(rand, ['00', '50', '50', '20', '80']);
    return 'R' + rands + '.' + cents;
  }

  function orderText(kind, rand, used) {
    function fresh(list) {
      var options = list.filter(function(w) { return !used[w]; });
      var w = pick(rand, options.length ? options : list);
      used[w] = 1;
      return w;
    }
    switch (kind) {
      case 'home': return fresh(HOME_WORDS);
      case 'top': return fresh(TOP_WORDS);
      case 'caps': return fresh(HT_CAPS);
      case 'word': return fresh(WORDS);
      case 'capword': return fresh(CAP_WORDS);
      case 'number': return (2 + Math.floor(rand() * 7)) + ' ' + fresh(ITEMS);
      case 'price': return price(rand);
      case 'pricep': return fresh(['vetkoek', 'samoosa', 'juice', 'mango', 'pie']) + ', ' + price(rand);
      case 'phrase': return fresh(PHRASES);
      case 'capsentence': return fresh(CAP_SENTENCES);
      case 'numsentence': return fresh(NUM_SENTENCES);
      default: return fresh(PUNCT_SENTENCES);
    }
  }

  // The kind of key each order source adds (§4.11: one new kind every 2 customers).
  var SOURCE_KIND = {home: 'lowercase', top: 'lowercase', word: 'lowercase', phrase: 'lowercase',
    caps: 'capitals', capword: 'capitals', capsentence: 'capitals',
    number: 'numbers', price: 'numbers', numsentence: 'numbers',
    pricep: 'punctuation', punctsentence: 'punctuation'};

  var INTRO = {lowercase: 'lowercase', capitals: 'capitals (Shift)', numbers: 'the number row',
    punctuation: 'punctuation'};

  /** Seconds a customer waits: the grade's base plus time per extra key. */
  function patience(grade, text, overtime) {
    var spec = stallSpec(grade);
    var sec = spec.patience + Math.max(0, String(text).length - 6) * spec.perChar;
    return Math.round(sec * (overtime ? 0.85 : 1) * 10) / 10;
  }

  function stallOrders(grade, seed, overtime) {
    var g = Math.max(4, Math.min(6, Number(grade) || 5));
    var rand = rng((Number(seed) || 1) ^ 0x5eed ^ (overtime ? 0x77 : 0));
    var kinds = overtime ? RUSH_KINDS[g] : STALL[g].kinds;
    var names = take(rand, NAMES, kinds.length);
    var used = {};
    var prevKind = '';
    return kinds.map(function(k, i) {
      var text = orderText(k, rand, used);
      var kind = SOURCE_KIND[k] || kindOf(text);
      var row = {
        index: i,
        kind: kind,
        source: k,
        text: text,
        introduces: kind !== prevKind ? INTRO[kind] : '',
        name: names[i],
        look: Math.floor(rand() * 1000),
        patienceSec: patience(g, text, overtime)
      };
      prevKind = kind;
      return row;
    });
  }

  /** Combo multiplier from a streak of customers served with no slip. */
  function comboMult(streak) {
    if (streak >= 5) {
      return 2;
    }
    if (streak >= 3) {
      return 1.5;
    }
    return 1;
  }

  /** Points for one served order: base, a speed bonus, minus slips, × combo. */
  function orderPoints(len, leftFrac, slips, streak) {
    var base = 60 + Math.min(80, len * 4);
    var speed = Math.round(Math.max(0, Math.min(1, leftFrac)) * 50);
    var pts = Math.max(10, base + speed - slips * 8);
    return Math.round(pts * comboMult(streak));
  }

  function accuracyPct(correct, slips) {
    var total = correct + slips;
    return total ? Math.round(correct / total * 1000) / 10 : 100;
  }

  /** Score = served points × accuracy (the plan's served × accuracy × combo). */
  function stallScore(points, accPct) {
    return Math.round(points * Math.max(0, Math.min(100, accPct)) / 100);
  }

  /** Merge missed keys into thinkaMetric_keys.missedKeys (top 12 kept). */
  function mergeMissed(prev, add) {
    var out = {};
    var k;
    [prev || {}, add || {}].forEach(function(src) {
      for (k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k) && k.length <= 6) {
          out[k] = (out[k] || 0) + (Number(src[k]) || 0);
        }
      }
    });
    var top = Object.keys(out).sort(function(a, b) { return out[b] - out[a] || (a < b ? -1 : 1); }).slice(0, 12);
    var trimmed = {};
    top.forEach(function(key) { trimmed[key] = out[key]; });
    return trimmed;
  }

  // ---------------------------------------------------------------------
  // Keystroke editor model. Strokes are single characters ('a', ' ') or
  // whitelisted names ('Enter', 'Backspace', 'Ctrl+ArrowRight', ...).

  var STROKES = ['Enter', 'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End',
    'Shift+ArrowLeft', 'Shift+ArrowRight', 'Shift+ArrowUp', 'Shift+ArrowDown', 'Shift+Home', 'Shift+End',
    'Ctrl+ArrowLeft', 'Ctrl+ArrowRight', 'Ctrl+Shift+ArrowLeft', 'Ctrl+Shift+ArrowRight',
    'Ctrl+A', 'Ctrl+C', 'Ctrl+X', 'Ctrl+V', 'Ctrl+Z', 'Ctrl+Y'];

  function edit(text, caret) {
    var t = String(text == null ? '' : text);
    return {text: t, caret: caret == null ? 0 : Math.max(0, Math.min(t.length, caret)), anchor: null,
      clip: '', undo: [], redo: [], goal: -1};
  }

  function selection(st) {
    if (st.anchor == null || st.anchor === st.caret) {
      return null;
    }
    return [Math.min(st.anchor, st.caret), Math.max(st.anchor, st.caret)];
  }

  function lineStart(text, i) {
    var at = text.lastIndexOf('\n', i - 1);
    return at === -1 ? 0 : at + 1;
  }

  function lineEnd(text, i) {
    var at = text.indexOf('\n', i);
    return at === -1 ? text.length : at;
  }

  function cls(ch) {
    if (ch === ' ' || ch === '\t') {
      return 's';
    }
    if (/[A-Za-z0-9_]/.test(ch)) {
      return 'w';
    }
    return 'p';
  }

  /** Windows-style word jump right: skip this run, then spaces. */
  function wordRight(text, i) {
    if (i >= text.length) {
      return i;
    }
    if (text.charAt(i) === '\n') {
      return i + 1;
    }
    var c = cls(text.charAt(i));
    if (c !== 's') {
      while (i < text.length && text.charAt(i) !== '\n' && cls(text.charAt(i)) === c) {
        i++;
      }
    }
    while (i < text.length && cls(text.charAt(i)) === 's') {
      i++;
    }
    return i;
  }

  /** Word jump left: skip spaces, then the run before them. */
  function wordLeft(text, i) {
    if (i <= 0) {
      return 0;
    }
    if (text.charAt(i - 1) === '\n') {
      return i - 1;
    }
    while (i > 0 && cls(text.charAt(i - 1)) === 's') {
      i--;
    }
    if (i > 0 && text.charAt(i - 1) !== '\n') {
      var c = cls(text.charAt(i - 1));
      while (i > 0 && text.charAt(i - 1) !== '\n' && cls(text.charAt(i - 1)) === c) {
        i--;
      }
    }
    return i;
  }

  function vertical(text, i, dir, goal) {
    var start = lineStart(text, i);
    var col = goal >= 0 ? goal : i - start;
    var target;
    if (dir < 0) {
      if (start === 0) {
        return {at: 0, goal: col};
      }
      target = lineStart(text, start - 1);
    } else {
      var end = lineEnd(text, i);
      if (end >= text.length) {
        return {at: text.length, goal: col};
      }
      target = end + 1;
    }
    return {at: Math.min(target + col, lineEnd(text, target)), goal: col};
  }

  function snapshot(st) {
    st.undo.push({text: st.text, caret: st.caret});
    if (st.undo.length > 100) {
      st.undo.shift();
    }
    st.redo = [];
  }

  function replaceSel(st, str) {
    var sel = selection(st);
    var a = sel ? sel[0] : st.caret;
    var b = sel ? sel[1] : st.caret;
    snapshot(st);
    st.text = st.text.slice(0, a) + str + st.text.slice(b);
    st.caret = a + str.length;
    st.anchor = null;
  }

  function move(st, to, extend) {
    if (extend) {
      if (st.anchor == null) {
        st.anchor = st.caret;
      }
    } else {
      st.anchor = null;
    }
    st.caret = Math.max(0, Math.min(st.text.length, to));
  }

  /** Apply one stroke in place. Returns true if the stroke was understood. */
  function apply(st, stroke) {
    var sel = selection(st);
    var keepGoal = false;
    var v;
    if (typeof stroke === 'string' && stroke.length === 1) {
      replaceSel(st, stroke);
      st.goal = -1;
      return true;
    }
    switch (stroke) {
      case 'Enter':
        replaceSel(st, '\n');
        break;
      case 'Backspace':
        if (sel) {
          replaceSel(st, '');
        } else if (st.caret > 0) {
          snapshot(st);
          st.text = st.text.slice(0, st.caret - 1) + st.text.slice(st.caret);
          st.caret--;
        }
        break;
      case 'Delete':
        if (sel) {
          replaceSel(st, '');
        } else if (st.caret < st.text.length) {
          snapshot(st);
          st.text = st.text.slice(0, st.caret) + st.text.slice(st.caret + 1);
        }
        break;
      case 'ArrowLeft':
        move(st, sel ? sel[0] : st.caret - 1, false);
        break;
      case 'ArrowRight':
        move(st, sel ? sel[1] : st.caret + 1, false);
        break;
      case 'Shift+ArrowLeft':
        move(st, st.caret - 1, true);
        break;
      case 'Shift+ArrowRight':
        move(st, st.caret + 1, true);
        break;
      case 'ArrowUp':
      case 'ArrowDown':
      case 'Shift+ArrowUp':
      case 'Shift+ArrowDown':
        v = vertical(st.text, st.caret, /Up$/.test(stroke) ? -1 : 1, st.goal);
        move(st, v.at, /^Shift/.test(stroke));
        st.goal = v.goal;
        keepGoal = true;
        break;
      case 'Home':
        move(st, lineStart(st.text, st.caret), false);
        break;
      case 'End':
        move(st, lineEnd(st.text, st.caret), false);
        break;
      case 'Shift+Home':
        move(st, lineStart(st.text, st.caret), true);
        break;
      case 'Shift+End':
        move(st, lineEnd(st.text, st.caret), true);
        break;
      case 'Ctrl+ArrowLeft':
        move(st, wordLeft(st.text, st.caret), false);
        break;
      case 'Ctrl+ArrowRight':
        move(st, wordRight(st.text, st.caret), false);
        break;
      case 'Ctrl+Shift+ArrowLeft':
        move(st, wordLeft(st.text, st.caret), true);
        break;
      case 'Ctrl+Shift+ArrowRight':
        move(st, wordRight(st.text, st.caret), true);
        break;
      case 'Ctrl+A':
        st.anchor = 0;
        st.caret = st.text.length;
        break;
      case 'Ctrl+C':
        if (sel) {
          st.clip = st.text.slice(sel[0], sel[1]);
        }
        break;
      case 'Ctrl+X':
        if (sel) {
          st.clip = st.text.slice(sel[0], sel[1]);
          replaceSel(st, '');
        }
        break;
      case 'Ctrl+V':
        if (st.clip) {
          replaceSel(st, st.clip);
        }
        break;
      case 'Ctrl+Z':
        if (st.undo.length) {
          st.redo.push({text: st.text, caret: st.caret});
          var back = st.undo.pop();
          st.text = back.text;
          st.caret = back.caret;
          st.anchor = null;
        }
        break;
      case 'Ctrl+Y':
        if (st.redo.length) {
          st.undo.push({text: st.text, caret: st.caret});
          var fwd = st.redo.pop();
          st.text = fwd.text;
          st.caret = fwd.caret;
          st.anchor = null;
        }
        break;
      default:
        return false;
    }
    if (!keepGoal) {
      st.goal = -1;
    }
    return true;
  }

  function play(text, caret, strokes) {
    var st = edit(text, caret);
    (strokes || []).forEach(function(s) {
      apply(st, s);
    });
    return st;
  }

  /** "speed " → ['s','p','e','e','d',' ']; newlines become Enter. */
  function typed(str) {
    return String(str).split('').map(function(ch) {
      return ch === '\n' ? 'Enter' : ch;
    });
  }

  function times(stroke, n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push(stroke);
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Edit Golf (Grades 7–9). Each template returns before, after, caret and
  // a reference solution. Strokes are counted; the mouse is parked.

  var SENTENCES = [
    ['the', 'market', 'opens', 'at', 'six'],
    ['fresh', 'bread', 'sells', 'out', 'fast'],
    ['the', 'stall', 'sign', 'is', 'bright', 'orange'],
    ['our', 'rival', 'hides', 'behind', 'the', 'crates'],
    ['collect', 'three', 'drops', 'before', 'dusk']
  ];
  var SWAPS = [['fresh', 'fersh'], ['stall', 'stlal'], ['market', 'makret'], ['bright', 'brigth'], ['orange', 'ornage']];
  var PLACES = [['cape', 'town'], ['east', 'london'], ['table', 'mountain'], ['kruger', 'park'], ['port', 'nolloth']];
  var PAIRS = [['pies', 'hot'], ['apples', 'green'], ['vetkoek', 'fresh'], ['bread', 'warm'], ['mangoes', 'ripe']];
  var RENAMES = [['spd', 'speed'], ['hp', 'health'], ['pts', 'points'], ['lvl', 'level'], ['t', 'timer']];
  var VARS = ['lives', 'coins', 'speed', 'level', 'score'];
  var COMPARES = [['lives', '<', '1'], ['timer', '>', '60'], ['coins', '>=', '10'], ['x', '<', '0'], ['y', '>', '128']];

  var HOLE_KINDS = {
    text: ['t-word', 't-typo', 't-caps', 't-move'],
    line: ['c-rename', 'c-bracket', 'c-number', 'c-semi'],
    multi: ['m-swap', 'm-indent', 'm-delete', 'm-ends']
  };

  var HOLE_INFO = {
    't-word': {title: 'Cut the extra word', introduces: 'word jumps and select', lang: 'text'},
    't-typo': {title: 'Fix the swapped letters', introduces: 'arrow keys inside a word', lang: 'text'},
    't-caps': {title: 'Capital letters for a place', introduces: 'Delete then retype', lang: 'text'},
    't-move': {title: 'Move a word', introduces: 'cut and paste', lang: 'text'},
    'c-rename': {title: 'Rename the variable', introduces: 'code: select a name', lang: 'js'},
    'c-bracket': {title: 'Close the bracket', introduces: 'code: End, then step back', lang: 'js'},
    'c-number': {title: 'Change the number', introduces: 'code: edit a value', lang: 'js'},
    'c-semi': {title: 'Finish the line', introduces: 'code: End of line', lang: 'js'},
    'm-swap': {title: 'Swap two lines', introduces: 'multi-line: move a line', lang: 'js'},
    'm-indent': {title: 'Indent the body', introduces: 'multi-line: indent', lang: 'js'},
    'm-delete': {title: 'Delete the TODO line', introduces: 'multi-line: select a line', lang: 'js'},
    'm-ends': {title: 'Semicolons on two lines', introduces: 'multi-line: line ends', lang: 'js'}
  };

  function holeTemplate(kind, rand) {
    var s;
    var i;
    var before;
    var after;
    var sol;
    switch (kind) {
      case 't-word': {
        s = pick(rand, SENTENCES);
        i = 1 + Math.floor(rand() * (s.length - 2));
        var dup = s.slice(0, i + 1).concat([s[i]], s.slice(i + 1));
        before = dup.join(' ');
        after = s.join(' ');
        sol = times('Ctrl+ArrowRight', i + 1).concat(['Ctrl+Shift+ArrowRight', 'Delete']);
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 't-typo': {
        var sw = pick(rand, SWAPS);
        var words = ['the', sw[1], 'sign'];
        before = words.join(' ');
        after = ['the', sw[0], 'sign'].join(' ');
        var at = 0;
        while (sw[0].charAt(at) === sw[1].charAt(at)) {
          at++;
        }
        sol = ['Ctrl+ArrowRight'].concat(times('ArrowRight', at), ['Delete', 'ArrowRight', sw[1].charAt(at)]);
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 't-caps': {
        var p = pick(rand, PLACES);
        before = 'we drove to ' + p[0] + ' ' + p[1];
        after = 'we drove to ' + p[0].charAt(0).toUpperCase() + p[0].slice(1) + ' ' +
          p[1].charAt(0).toUpperCase() + p[1].slice(1);
        sol = times('Ctrl+ArrowRight', 3).concat(['Delete', p[0].charAt(0).toUpperCase(), 'Ctrl+ArrowRight', 'Delete',
          p[1].charAt(0).toUpperCase()]);
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 't-move': {
        var pr = pick(rand, PAIRS);
        before = pr[0] + ' ' + pr[1] + ' for sale';
        after = pr[1] + ' ' + pr[0] + ' for sale';
        sol = ['Ctrl+Shift+ArrowRight', 'Ctrl+X', 'Ctrl+ArrowRight', 'Ctrl+V'];
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 'c-rename': {
        var rn = pick(rand, RENAMES);
        var val = 2 + Math.floor(rand() * 7);
        before = 'let ' + rn[0] + ' = ' + val + ';';
        after = 'let ' + rn[1] + ' = ' + val + ';';
        sol = ['Ctrl+ArrowRight', 'Ctrl+Shift+ArrowRight'].concat(typed(rn[1] + ' '));
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 'c-bracket': {
        var c = pick(rand, COMPARES);
        before = 'if (' + c.join(' ') + ' {';
        after = 'if (' + c.join(' ') + ') {';
        sol = ['End', 'ArrowLeft', 'ArrowLeft', ')'];
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 'c-number': {
        var v = pick(rand, VARS);
        var from = 2 + Math.floor(rand() * 4);
        var to = from + 2 + Math.floor(rand() * 3);
        before = 'let ' + v + ' = ' + from + ';';
        after = 'let ' + v + ' = ' + to + ';';
        sol = ['End', 'ArrowLeft', 'Backspace'].concat(typed(String(to)));
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 'c-semi': {
        var vs = pick(rand, VARS);
        var add = pick(rand, ['1', '5', '10']);
        before = vs + ' += ' + add;
        after = vs + ' += ' + add + ';';
        sol = ['End', ';'];
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 'm-swap': {
        var a = 'cls(0);';
        var lines = shuffle(rand, [['map(0, 0);', 'spr(hero, x, y);'], ['moveHero();', 'drawHero();'],
          ['score += 1;', 'print(score, 4, 4);']])[0];
        var last = pick(rand, ['flip();', 'tick += 1;', 'sfx(0);']);
        before = [a, lines[1], lines[0], last].join('\n');
        after = [a, lines[0], lines[1], last].join('\n');
        sol = ['ArrowDown', 'ArrowDown', 'Shift+ArrowDown', 'Ctrl+X', 'ArrowUp', 'Ctrl+V'];
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 'm-indent': {
        var body = shuffle(rand, ['cls(0);', 'spr(hero, x, y);', 'x += 1;', 'print("go", 8, 8);']).slice(0, 2);
        var fn = pick(rand, ['TIC', 'draw', 'update']);
        before = ['function ' + fn + '() {', body[0], body[1], '}'].join('\n');
        after = ['function ' + fn + '() {', '  ' + body[0], '  ' + body[1], '}'].join('\n');
        sol = ['ArrowDown', ' ', ' ', 'ArrowDown', 'Home', ' ', ' '];
        return {before: before, after: after, caret: 0, solution: sol};
      }
      case 'm-delete': {
        var keep = shuffle(rand, ['let x = 8;', 'let y = 40;', 'let lives = 3;', 'let coins = 0;']).slice(0, 3);
        var todo = pick(rand, ['// TODO: remove me', '// TODO: old test', '// TODO: delete this']);
        before = [keep[0], keep[1], todo, keep[2]].join('\n');
        after = [keep[0], keep[1], keep[2]].join('\n');
        sol = ['ArrowDown', 'ArrowDown', 'Shift+ArrowDown', 'Delete'];
        return {before: before, after: after, caret: 0, solution: sol};
      }
      default: {
        var rows = shuffle(rand, ['x += dx', 'y += dy', 'tick += 1', 'score += 10']).slice(0, 2);
        before = [rows[0], rows[1], 'draw();'].join('\n');
        after = [rows[0] + ';', rows[1] + ';', 'draw();'].join('\n');
        sol = ['End', ';', 'ArrowDown', 'End', ';'];
        return {before: before, after: after, caret: 0, solution: sol};
      }
    }
  }

  var GOLF = {
    7: {slack: 4, plan: ['text', 'text', 'text', 'text', 'line', 'multi'], label: 'Holes 1–4 text, 5–6 code'},
    8: {slack: 2, plan: ['text', 'text', 'line', 'line', 'multi', 'multi'], label: 'Holes 1–2 text, 3–6 code'},
    9: {slack: 1, plan: ['line', 'line', 'multi', 'multi', 'multi', 'multi'], label: 'All code, multi-line from hole 3'}
  };

  function golfSpec(grade) {
    return GOLF[Math.max(7, Math.min(9, Number(grade) || 8))];
  }

  function golfHoles(grade, seed, overtime) {
    var g = Math.max(7, Math.min(9, Number(grade) || 8));
    var spec = GOLF[g];
    var rand = rng((Number(seed) || 1) ^ 0x901f ^ (overtime ? 0x31 : 0));
    var queues = {
      text: shuffle(rand, HOLE_KINDS.text),
      line: shuffle(rand, HOLE_KINDS.line),
      multi: shuffle(rand, HOLE_KINDS.multi)
    };
    var plan = overtime ? ['line', 'multi', 'line', 'multi', 'multi', 'multi'] : spec.plan;
    var slack = overtime ? Math.max(0, spec.slack - 1) : spec.slack;
    return plan.map(function(tier, i) {
      var kind = queues[tier].shift() || pick(rand, HOLE_KINDS[tier]);
      var t = holeTemplate(kind, rand);
      var info = HOLE_INFO[kind];
      return {
        index: i,
        kind: kind,
        tier: tier,
        title: info.title,
        introduces: info.introduces,
        lang: info.lang,
        before: t.before,
        after: t.after,
        caret: t.caret,
        solution: t.solution,
        ref: t.solution.length,
        par: t.solution.length + slack
      };
    });
  }

  /** Golf names for strokes against par. */
  function golfResult(strokes, par) {
    var d = strokes - par;
    var name = d <= -2 ? 'eagle' : (d === -1 ? 'birdie' : (d === 0 ? 'par' : (d === 1 ? 'bogey' : 'double bogey')));
    return {delta: d, name: name, label: d === 0 ? 'Par' : name.charAt(0).toUpperCase() + name.slice(1) +
      ' (' + (d > 0 ? '+' : '−') + Math.abs(d) + ')'};
  }

  function holePoints(strokes, par) {
    return Math.max(20, 100 + (par - strokes) * 25);
  }

  function golfTotals(results) {
    var strokes = 0;
    var par = 0;
    var under = 0;
    (results || []).forEach(function(r) {
      strokes += r.strokes;
      par += r.par;
      if (r.strokes < r.par) {
        under++;
      }
    });
    return {strokes: strokes, par: par, toPar: strokes - par, underPar: under};
  }

  // ---------------------------------------------------------------------
  // Doc Lab (CAT, Grades 8–9): format the Studio's draft game brief.
  // Block model: {type: 'h1'|'h2'|'p'|'li'|'break', list: 'ul'|'ol', align,
  // text, runs: [{text, b, i, u, big}]}.

  var FIND = 'GAMENAME';

  function controlWords(controls) {
    return controls === 'wasd' ? 'W A S D keys' : 'arrow keys';
  }

  /** The draft document (blocks) and the checks for this grade. */
  function docSpec(grade, info) {
    var g = Math.max(8, Math.min(9, Number(grade) || 8));
    var o = info || {};
    var title = String(o.title || 'Dune Dash').trim() || 'Dune Dash';
    var tagline = String(o.tagline || 'Outrun the dust storm').trim() || 'Outrun the dust storm';
    var rival = String(o.rival || 'jackal');
    var item = String(o.collectible || 'water drop');
    var move = controlWords(o.controls);
    var action = o.action === 'enter' ? 'Enter' : 'Space';
    function p(text, runs) {
      return {type: 'p', align: 'left', text: text, runs: runs || [{text: text}]};
    }
    var blocks = [
      p(FIND, [{text: FIND, b: true, big: true}]),
      p(tagline),
      p('How to play', [{text: 'How to play', b: true}]),
      p('Move with the ' + move + '.'),
      p('Collect every ' + item + '.'),
      p('Stay away from the ' + rival + '.'),
      p('Controls'),
      p(move.charAt(0).toUpperCase() + move.slice(1) + ' move the hero'),
      p(action + ' is the action key'),
      p('Cast'),
      p('In ' + FIND + ' the ' + rival + ' guards every ' + item + '. ' + FIND + ' is made by our studio.')
    ];
    var sections = ['How to play', 'Controls', 'Cast'];
    if (g >= 9) {
      blocks.push(
          p('Win and lose'),
          p('You win when every ' + item + ' is collected.'),
          p('You lose if the ' + rival + ' catches you three times.'),
          p('Credits'),
          p('Made in Thinka Studio, Term 1. Art, code and words by the ' + title + ' team.'));
      sections.push('Win and lose', 'Credits');
    }
    var checks = [
      {id: 'replace', label: 'Find & replace ' + FIND + ' → ' + title, tool: 'Find & replace'},
      {id: 'h1', label: 'Title uses the Heading 1 style', tool: 'Heading 1'},
      {id: 'centre', label: 'Title is centred', tool: 'Centre'},
      {id: 'h2', label: sections.length + ' section names use Heading 2', tool: 'Heading 2'},
      {id: 'italic', label: 'Tagline in italics', tool: 'Italic'},
      {id: 'numbered', label: 'How-to-play steps as a numbered list', tool: 'Numbered list'},
      {id: 'bullets', label: 'Controls as a bulleted list', tool: 'Bulleted list'},
      {id: 'bold', label: 'The ' + rival + ' in bold', tool: 'Bold'},
      {id: 'underline', label: 'The ' + item + ' underlined in Cast', tool: 'Underline'}
    ];
    if (g >= 9) {
      checks.push({id: 'break', label: 'Page break before Credits', tool: 'Page break'});
    }
    return {
      grade: g,
      title: title,
      tagline: tagline,
      rival: rival,
      collectible: item,
      find: FIND,
      sections: sections,
      steps: blocks.slice(3, 6).map(function(b) { return b.text; }),
      controls: blocks.slice(7, 9).map(function(b) { return b.text; }),
      blocks: blocks,
      checks: checks,
      file: 'brief.docx'
    };
  }

  function flags(block) {
    var out = [];
    (block.runs || [{text: block.text}]).forEach(function(r) {
      var t = String(r.text || '');
      for (var i = 0; i < t.length; i++) {
        out.push({ch: t.charAt(i), b: !!r.b, i: !!r.i, u: !!r.u, big: !!r.big});
      }
    });
    return out;
  }

  function textOf(block) {
    return (block.runs ? block.runs.map(function(r) { return r.text; }).join('') : block.text || '').replace(/\s+/g, ' ').trim();
  }

  function fully(block, flag) {
    var f = flags(block).filter(function(c) { return /\S/.test(c.ch); });
    return f.length > 0 && f.every(function(c) { return c[flag]; });
  }

  /** Is every letter of the word (first match) styled with flag? */
  function wordHas(block, word, flag) {
    var f = flags(block);
    var text = f.map(function(c) { return c.ch; }).join('').toLowerCase();
    var at = text.indexOf(String(word).toLowerCase());
    if (at === -1) {
      return false;
    }
    for (var i = at; i < at + word.length; i++) {
      if (!f[i][flag]) {
        return false;
      }
    }
    return true;
  }

  function findBlock(blocks, pred) {
    for (var i = 0; i < blocks.length; i++) {
      if (pred(blocks[i], i)) {
        return {block: blocks[i], index: i};
      }
    }
    return null;
  }

  function same(a, b) {
    return String(a).replace(/[.\s]+$/, '').toLowerCase() === String(b).replace(/[.\s]+$/, '').toLowerCase();
  }

  /** A paragraph that is all bold or big is a fake heading. */
  function fakeHeading(block) {
    return block.type === 'p' && textOf(block).length > 0 && textOf(block).length <= 40 &&
      (fully(block, 'b') || fully(block, 'big'));
  }

  /**
   * Run every check against a parsed document. Returns [{id, label, ok,
   * note}] in the spec's order. Notes are purple fix-it hints, never "wrong".
   */
  function docCheck(blocks, spec) {
    var list = blocks || [];
    var all = list.map(textOf).join(' ');
    var out = [];
    var titleHit = findBlock(list, function(b) { return same(textOf(b), spec.title); });
    spec.checks.forEach(function(c) {
      var ok = false;
      var note = '';
      switch (c.id) {
        case 'replace': {
          var left = all.split(spec.find).length - 1;
          var count = all.split(spec.title).length - 1;
          ok = left === 0 && count >= 3;
          note = left ? left + ' × ' + spec.find + ' left. Find & replace changes them all at once.' :
              'The title should appear 3 times.';
          break;
        }
        case 'h1':
          ok = !!titleHit && titleHit.block.type === 'h1';
          note = titleHit && fakeHeading(titleHit.block) ? 'Big bold text is not a heading. Use the Heading 1 style.' :
              'Click in the title line, then pick Heading 1.';
          break;
        case 'centre':
          ok = !!titleHit && titleHit.block.align === 'center';
          note = 'Click in the title line, then Centre.';
          break;
        case 'h2': {
          var missing = spec.sections.filter(function(name) {
            var hit = findBlock(list, function(b) { return same(textOf(b), name); });
            return !hit || hit.block.type !== 'h2';
          });
          ok = missing.length === 0;
          var fake = missing.filter(function(name) {
            var hit = findBlock(list, function(b) { return same(textOf(b), name); });
            return hit && fakeHeading(hit.block);
          });
          note = fake.length ? '"' + fake[0] + '" is bold text, not a heading. Use Heading 2.' :
              (missing.length ? '"' + missing[0] + '" still needs Heading 2.' : '');
          break;
        }
        case 'italic': {
          var tag = findBlock(list, function(b) { return same(textOf(b), spec.tagline); });
          ok = !!tag && fully(tag.block, 'i');
          note = 'Select the whole tagline, then Italic (Ctrl+I).';
          break;
        }
        case 'numbered':
        case 'bullets': {
          var want = c.id === 'numbered' ? 'ol' : 'ul';
          var lines = c.id === 'numbered' ? spec.steps : spec.controls;
          ok = lines.every(function(line) {
            var hit = findBlock(list, function(b) { return same(textOf(b), line); });
            return hit && hit.block.type === 'li' && hit.block.list === want;
          });
          note = 'Select the ' + lines.length + (c.id === 'numbered' ? ' steps' : ' control lines') + ', then ' + c.tool + '.';
          break;
        }
        case 'bold':
        case 'underline': {
          var flag = c.id === 'bold' ? 'b' : 'u';
          var word = c.id === 'bold' ? spec.rival : spec.collectible;
          var cast = findBlock(list, function(b) { return b.type !== 'h2' && textOf(b).indexOf(' guards every ') !== -1; });
          ok = !!cast && wordHas(cast.block, word, flag);
          note = 'Double-click "' + word.split(' ')[0] + '" in the Cast paragraph' + (word.indexOf(' ') !== -1 ? ' (select both words)' : '') +
            ', then ' + c.tool + '.';
          break;
        }
        case 'break': {
          var credits = findBlock(list, function(b) { return same(textOf(b), 'Credits'); });
          ok = !!credits && credits.index > 0 && list[credits.index - 1].type === 'break';
          note = 'Click at the start of Credits, then Page break.';
          break;
        }
      }
      out.push({id: c.id, label: c.label, ok: ok, note: ok ? '' : note, tool: c.tool});
    });
    return out;
  }

  function wordCount(blocks) {
    return (blocks || []).map(textOf).join(' ').split(/\s+/).filter(function(w) { return /[A-Za-z0-9]/.test(w); }).length;
  }

  /** A compact copy of the brief for the cart (≤ 2 KB). */
  function briefForCart(blocks) {
    var out = [];
    var bytes = 0;
    (blocks || []).forEach(function(b) {
      var row = {s: b.type === 'li' ? b.list : b.type, t: textOf(b).slice(0, 160)};
      bytes += row.t.length + 12;
      if (bytes < 2000) {
        out.push(row);
      }
    });
    return out;
  }

  // ---------------------------------------------------------------------
  // Title, tagline and controls.

  var CONTROLS = {
    arrows: {label: 'Arrow keys', keys: ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']},
    wasd: {label: 'W A S D', keys: ['W', 'A', 'S', 'D']}
  };
  var ACTIONS = {
    space: {label: 'Space', key: 'Space'},
    enter: {label: 'Enter', key: 'Enter'}
  };

  function cleanTitle(text) {
    return String(text || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  }

  /** Tagline: up to 6 words (it is typed, so it is still typing practice). */
  function cleanTagline(text) {
    return String(text || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim()
      .split(' ').filter(Boolean).slice(0, 6).join(' ').slice(0, 48);
  }

  function taglineWords(text) {
    return String(text || '').trim().split(/\s+/).filter(Boolean).length;
  }

  function slug(title) {
    return String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  }

  /** The Studio Crew cart header, as the console shows it. */
  function headerCode(o) {
    var t = cleanTitle(o.title) || 'Untitled';
    return [
      '// ' + t + (o.tagline ? ' · ' + cleanTagline(o.tagline) : ''),
      '// made in Thinka Studio · Term 1',
      'const TITLE = "' + t.replace(/"/g, "'") + '";',
      'const CONTROLS = "' + (o.controls === 'wasd' ? 'wasd' : 'arrows') + '";',
      'const ACTION = "' + (o.action === 'enter' ? 'enter' : 'space') + '";',
      'const HERO = 1;',
      'const RIVAL = 2;' + (o.rival ? ' // ' + o.rival : ''),
      'const ITEM = 3;' + (o.collectible ? ' // ' + o.collectible : '')
    ].join('\n');
  }

  // ---------------------------------------------------------------------
  // The cast. Pixels: 1 ground, 2 light, 3 accent, 4 pop (the cart palette).
  // Rivals are drawn on a 12×12 core (padded to 16); collectibles are 8×8.

  function sym(rows) {
    return rows.map(function(row) {
      return row + row.split('').reverse().join('');
    });
  }

  var RIVALS = {
    jackal: {label: 'Jackal', rows: [
      '.1...1......',
      '.31.131.....',
      '.3313331....',
      '1433333.....',
      '13333331....',
      '.111333311.1',
      '...13333331.',
      '...1333333..',
      '...1322331..',
      '...13.13.1..',
      '...1..1..1..',
      '..11.11.11..']},
    crow: {label: 'Crow', rows: [
      '............',
      '....111.....',
      '...11411....',
      '..1111113...',
      '..11111.....',
      '.1111111....',
      '111111111...',
      '.11111111...',
      '..11111111..',
      '...1111.111.',
      '....3..3....',
      '...33.33....']},
    whirl: {label: 'Dust devil', rows: [
      '.2222222222.',
      '..33333333..',
      '.2222222222.',
      '...333333...',
      '..22222222..',
      '....3333....',
      '...222222...',
      '....3333....',
      '.....22.....',
      '....233.....',
      '.....2......',
      '....2.......']},
    bee: {label: 'Bee', rows: sym([
      '..22..',
      '.2222.',
      '.22221',
      '...111',
      '..1444',
      '.14111',
      '.14444',
      '.14111',
      '..1444',
      '...111',
      '....1.',
      '......'])},
    beetle: {label: 'Beetle', rows: sym([
      '....1.',
      '...1..',
      '...111',
      '.1.144',
      '..1331',
      '.13333',
      '113331',
      '.13333',
      '113331',
      '.13333',
      '..1331',
      '.1..11'])},
    crab: {label: 'Crab', rows: sym([
      '......',
      '11..1.',
      '131.1.',
      '.11.14',
      '..1111',
      '.13333',
      '133333',
      '133333',
      '.13333',
      '..1111',
      '.1.1..',
      '1..1..'])},
    jelly: {label: 'Jellyfish', rows: sym([
      '......',
      '...111',
      '..1222',
      '.12222',
      '.12142',
      '.12222',
      '.11111',
      '..3.3.',
      '..3.3.',
      '.3..3.',
      '.3.3..',
      '..3...'])},
    drone: {label: 'Drone', rows: sym([
      '......',
      '3333..',
      '..1...',
      '..1...',
      '.11111',
      '.12222',
      '.12442',
      '.12222',
      '..1111',
      '...1..',
      '..1...',
      '......'])},
    cloud: {label: 'Storm cloud', rows: sym([
      '......',
      '....11',
      '..1122',
      '.12222',
      '122222',
      '124222',
      '122222',
      '.11111',
      '...3..',
      '..3...',
      '...3..',
      '..3...'])},
    comet: {label: 'Comet', rows: [
      '...........4',
      '.........34.',
      '........34..',
      '......334...',
      '....1133....',
      '...1222.....',
      '..12422.....',
      '..12222.....',
      '..12221.....',
      '...111......',
      '............',
      '............']}
  };

  var ITEMS8 = {
    drop: {label: 'Water drop', rows: ['...1....', '..131...', '..131...', '.13331..', '.13233..', '.13333..', '..1331..', '...11...']},
    coin: {label: 'Coin', rows: ['..1111..', '.144441.', '14422441', '14424441', '14424441', '14422441', '.144441.', '..1111..']},
    star: {label: 'Star', rows: ['...44...', '...44...', '44444444', '.444444.', '..4444..', '.444444.', '.44..44.', '44....44']},
    protea: {label: 'Protea', rows: ['.4.44.4.', '.444444.', '44422444', '.442244.', '.444444.', '..3333..', '...33...', '..3..3..']},
    gem: {label: 'Gem', rows: ['........', '.111111.', '13232321', '13333331', '.133331.', '..1331..', '...11...', '........']},
    shell: {label: 'Shell', rows: ['........', '...44...', '..4244..', '.442424.', '.4242424', '44242424', '.4444444', '..1111..']},
    bolt: {label: 'Battery', rows: ['...11...', '.111111.', '.144441.', '.143341.', '.133341.', '.144331.', '.144441.', '.111111.']}
  };

  var THEME_CAST = {
    'karoo-dusk': {rivals: ['jackal', 'crow', 'whirl'], items: ['drop', 'coin', 'star']},
    'fynbos-neon': {rivals: ['bee', 'beetle', 'crow'], items: ['protea', 'drop', 'gem']},
    'tidepool-coral': {rivals: ['crab', 'jelly', 'crow'], items: ['shell', 'gem', 'star']},
    'rooftop-rain': {rivals: ['drone', 'cloud', 'crow'], items: ['bolt', 'coin', 'drop']},
    'space-veld': {rivals: ['comet', 'drone', 'jelly'], items: ['star', 'gem', 'bolt']}
  };

  function castFor(theme) {
    return THEME_CAST[theme] || THEME_CAST['karoo-dusk'];
  }

  function rowsToGrid(rows, size) {
    var h = rows.length;
    var w = rows[0].length;
    var offX = Math.floor((size - w) / 2);
    var offY = Math.floor((size - h) / 2);
    var grid = [];
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var ch = (rows[y - offY] || '').charAt(x - offX);
        grid.push(ch && ch !== '.' ? Number(ch) : 0);
      }
    }
    return grid;
  }

  /** A preset rival at 12 or 16 pixels, or a collectible at 8. */
  function castSprite(id, size) {
    if (RIVALS[id]) {
      return rowsToGrid(RIVALS[id].rows, size || 16);
    }
    if (ITEMS8[id]) {
      return rowsToGrid(ITEMS8[id].rows, size || 8);
    }
    return null;
  }

  function castLabel(id) {
    return (RIVALS[id] || ITEMS8[id] || {label: id}).label;
  }

  /** Enemy matches the W2 hero size (Gr 4: 12, else 16); collectibles are 8. */
  function castSize(grade, slot) {
    if (slot === 'collectible') {
      return 8;
    }
    return Number(grade) === 4 ? 12 : 16;
  }

  root.KeylineBank = {
    ROWS: ROWS,
    FINGERS: FINGERS,
    HOME_ROW: HOME_ROW,
    TOP_ROW: TOP_ROW,
    STALL: STALL,
    SOURCE_KIND: SOURCE_KIND,
    GOLF: GOLF,
    STROKES: STROKES,
    HOLE_KINDS: HOLE_KINDS,
    HOLE_INFO: HOLE_INFO,
    RIVALS: RIVALS,
    ITEMS: ITEMS8,
    THEME_CAST: THEME_CAST,
    CONTROLS: CONTROLS,
    ACTIONS: ACTIONS,
    NAMES: NAMES,
    FIND: FIND,
    hashSeed: hashSeed,
    rng: rng,
    shuffle: shuffle,
    keyFor: keyFor,
    fingerOf: fingerOf,
    kindOf: kindOf,
    stallSpec: stallSpec,
    stallOrders: stallOrders,
    patience: patience,
    comboMult: comboMult,
    orderPoints: orderPoints,
    accuracyPct: accuracyPct,
    stallScore: stallScore,
    mergeMissed: mergeMissed,
    edit: edit,
    apply: apply,
    play: play,
    selection: selection,
    typed: typed,
    wordLeft: wordLeft,
    wordRight: wordRight,
    lineStart: lineStart,
    lineEnd: lineEnd,
    golfSpec: golfSpec,
    golfHoles: golfHoles,
    holeTemplate: holeTemplate,
    golfResult: golfResult,
    holePoints: holePoints,
    golfTotals: golfTotals,
    docSpec: docSpec,
    docCheck: docCheck,
    textOf: textOf,
    wordCount: wordCount,
    briefForCart: briefForCart,
    fakeHeading: fakeHeading,
    cleanTitle: cleanTitle,
    cleanTagline: cleanTagline,
    taglineWords: taglineWords,
    slug: slug,
    headerCode: headerCode,
    castFor: castFor,
    castSprite: castSprite,
    castLabel: castLabel,
    castSize: castSize
  };
})(typeof window !== 'undefined' ? window : globalThis);
