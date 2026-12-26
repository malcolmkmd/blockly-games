/**
 * Code Breaker — CAT-Aligned Binary, ASCII, Parity & Cipher Lab (Grades 6–9)
 * 100% offline Phaser 3 Canvas 2D, Signal & Paper palette, deterministic 12-level engine.
 */
(function(root) {
  'use strict';

  var LB_KEY = 'thinkaLeaderboard_codebreaker';
  var REPORT_KEY = 'thinkaReport_codebreaker';

  var BIT_PLACES = [128, 64, 32, 16, 8, 4, 2, 1];

  var COND_LABELS = {
    parity_odd: 'parity is odd',
    bit1_on: 'bit 1 is 1',
    bit8_on: 'bit 8 is 1',
    byte_gt_90: 'byte > 90',
    is_encrypted: 'text is encrypted'
  };

  function popcount(n) {
    var v = (n & 255);
    var c = 0;
    while (v) { c += (v & 1); v >>= 1; }
    return c;
  }

  function caesarShift(str, shift) {
    var s = ((shift % 26) + 26) % 26;
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code >= 65 && code <= 90) {
        out += String.fromCharCode(65 + ((code - 65 + s) % 26));
      } else if (code >= 97 && code <= 122) {
        out += String.fromCharCode(97 + ((code - 97 + s) % 26));
      } else {
        out += str[i];
      }
    }
    return out;
  }

  function toBin8(n) {
    return (n & 255).toString(2).padStart(8, '0');
  }

  var LEVELS = [
    {
      id: 1,
      title: 'L1 · 4-Bit Binary Number (5)',
      goal: 'Light up the 4-bit binary lamps to build decimal 5 (0101), then decode binary!',
      hint: 'Set bit 4 to 1, set bit 1 to 1, then run "decode binary".',
      mode: '4bit',
      par: 3,
      startByte: 0,
      packet: [],
      inputText: '',
      target: '5',
      starter: [],
      solution: [
        { type: 'set_bit', pos: 4, val: 1 },
        { type: 'set_bit', pos: 1, val: 1 },
        { type: 'decode_bin' }
      ]
    },
    {
      id: 2,
      title: 'L2 · 4-Bit Binary to Decimal (13)',
      goal: 'Build decimal 13 (1101) using the 8, 4, 2, 1 place-value lamps, then decode binary.',
      hint: '8 + 4 + 1 = 13. Turn on bits 8, 4, and 1, then decode binary!',
      mode: '4bit',
      par: 4,
      startByte: 0,
      packet: [],
      inputText: '',
      target: '13',
      starter: [],
      solution: [
        { type: 'set_bit', pos: 8, val: 1 },
        { type: 'set_bit', pos: 4, val: 1 },
        { type: 'set_bit', pos: 1, val: 1 },
        { type: 'decode_bin' }
      ]
    },
    {
      id: 3,
      title: 'L3 · 8-Bit Byte Power-Up (42)',
      goal: 'Build the full 8-bit byte for decimal 42 (00101010), then decode binary.',
      hint: '32 + 8 + 2 = 42. Set bits 32, 8, and 2 to 1, then decode binary.',
      mode: '8bit',
      par: 4,
      startByte: 0,
      packet: [],
      inputText: '',
      target: '42',
      starter: [],
      solution: [
        { type: 'set_bit', pos: 32, val: 1 },
        { type: 'set_bit', pos: 8, val: 1 },
        { type: 'set_bit', pos: 2, val: 1 },
        { type: 'decode_bin' }
      ]
    },
    {
      id: 4,
      title: 'L4 · Fix-It: Flip the Corrupted Bit',
      goal: 'Byte 00101011 (43) has one corrupted bit! Fix the starter program so it flips the right bit to reach 42 (00101010).',
      hint: 'Change "flip bit 2" to "flip bit 1" so 43 becomes 42!',
      mode: '8bit',
      par: 2,
      startByte: 43,
      packet: [],
      inputText: '',
      target: '42',
      starter: [
        { type: 'flip_bit', pos: 2 },
        { type: 'decode_bin' }
      ],
      solution: [
        { type: 'flip_bit', pos: 1 },
        { type: 'decode_bin' }
      ]
    },
    {
      id: 5,
      title: 'L5 · Binary to ASCII Letters ("HI")',
      goal: 'In ASCII, 01000001 (65) is "A". Loop over the incoming 2-byte packet [72, 73] to decode "HI".',
      hint: 'Use "for each item in packet", and put "ascii to letter" inside it.',
      mode: 'packet',
      par: 2,
      startByte: 72,
      packet: [72, 73],
      inputText: '',
      target: 'HI',
      starter: [],
      solution: [
        {
          type: 'for_each', body: [
            { type: 'ascii_letter' }
          ]
        }
      ]
    },
    {
      id: 6,
      title: 'L6 · Decode a 4-Letter Thinka Word',
      goal: 'Define a reusable "decodeByte" procedure and loop over the 4-byte packet [67, 79, 68, 69] to reveal "CODE".',
      hint: 'Define decodeByte with "ascii to letter", then inside "for each in packet" call decodeByte.',
      mode: 'packet',
      par: 4,
      startByte: 67,
      packet: [67, 79, 68, 69],
      inputText: '',
      target: 'CODE',
      starter: [],
      solution: [
        {
          type: 'define_decodeByte', body: [
            { type: 'ascii_letter' }
          ]
        },
        {
          type: 'for_each', body: [
            { type: 'call_decodeByte' }
          ]
        }
      ]
    },
    {
      id: 7,
      title: 'L7 · Caesar Cipher +3 Encode',
      goal: 'Encrypt the message "BOT" by shifting every letter forward by +3 on the Caesar cipher dial -> "ERW".',
      hint: 'Add "shift letter by 3" to encode BOT into ERW.',
      mode: 'cipher',
      par: 1,
      startByte: 66,
      packet: [],
      inputText: 'BOT',
      target: 'ERW',
      starter: [],
      solution: [
        { type: 'shift_letter', n: 3 }
      ]
    },
    {
      id: 8,
      title: 'L8 · Crack a Caesar Secret Message',
      goal: 'An encrypted signal "WKLQND" arrived with a +3 Caesar shift! Un-caesar it by 3 to reveal the secret word.',
      hint: 'Use "un-caesar text by 3" to shift WKLQND back to THINKA.',
      mode: 'cipher',
      par: 1,
      startByte: 84,
      packet: [],
      inputText: 'WKLQND',
      target: 'THINKA',
      starter: [],
      solution: [
        { type: 'uncaesar', n: 3 }
      ]
    },
    {
      id: 9,
      title: 'L9 · Loop Over a Packet Stream',
      goal: 'Decode a 6-byte telemetry stream [83, 65, 70, 69, 84, 89] into its ASCII word ("SAFETY").',
      hint: 'Use "for each item in packet" with "ascii to letter" inside.',
      mode: 'packet',
      par: 2,
      startByte: 83,
      packet: [83, 65, 70, 69, 84, 89],
      inputText: '',
      target: 'SAFETY',
      starter: [],
      solution: [
        {
          type: 'for_each', body: [
            { type: 'ascii_letter' }
          ]
        }
      ]
    },
    {
      id: 10,
      title: 'L10 · Even-Parity Error Detector',
      goal: 'Noise flipped bit 1 on two bytes in [76, 65, 82, 75]! Detect odd parity, repair each corrupted byte, and decode "MASK".',
      hint: 'Inside "for each in packet": if parity is odd -> check even parity; then ascii to letter.',
      mode: 'parity',
      par: 4,
      startByte: 76,
      packet: [76, 65, 82, 75],
      inputText: '',
      target: 'MASK',
      starter: [],
      solution: [
        {
          type: 'for_each', body: [
            {
              type: 'if_cond', cond: 'parity_odd', body: [
                { type: 'check_parity' }
              ]
            },
            { type: 'ascii_letter' }
          ]
        }
      ]
    },
    {
      id: 11,
      title: 'L11 · XOR Mask Decrypt',
      goal: 'Each byte in [77, 86, 91, 74] was locked with XOR key 15. Decrypt the packet with XOR 15 and convert to ASCII ("BYTE").',
      hint: 'Inside "for each in packet": xor byte with 15, then ascii to letter.',
      mode: 'xor',
      par: 3,
      startByte: 77,
      packet: [77, 86, 91, 74],
      inputText: '',
      target: 'BYTE',
      starter: [],
      solution: [
        {
          type: 'for_each', body: [
            { type: 'xor_byte', mask: 15 },
            { type: 'ascii_letter' }
          ]
        }
      ]
    },
    {
      id: 12,
      title: 'L12 · Master Cyber Vault',
      goal: 'Unlock the Thinka Vault! Repair odd-parity noise in [93, 89, 79, 95, 69], XOR decrypt with key 10, convert ASCII, then un-caesar by 3 ("SPARK").',
      hint: 'for each in packet -> if parity is odd -> check even parity; xor byte with 10; ascii to letter; then after the loop: un-caesar text by 3!',
      mode: 'vault',
      par: 6,
      startByte: 93,
      packet: [93, 89, 79, 95, 69],
      inputText: '',
      target: 'SPARK',
      starter: [],
      solution: [
        {
          type: 'for_each', body: [
            {
              type: 'if_cond', cond: 'parity_odd', body: [
                { type: 'check_parity' }
              ]
            },
            { type: 'xor_byte', mask: 10 },
            { type: 'ascii_letter' }
          ]
        },
        { type: 'uncaesar', n: 3 }
      ]
    }
  ];

  function deepClone(x) {
    return JSON.parse(JSON.stringify(x));
  }

  function countBlocks(list) {
    var total = 0;
    for (var i = 0; i < list.length; i++) {
      total++;
      if (list[i].body) total += countBlocks(list[i].body);
    }
    return total;
  }

  function createSim(level) {
    return {
      level: level,
      activeByte: level.startByte || 0,
      packet: deepClone(level.packet || []),
      packetStatus: (level.packet || []).map(function(b) {
        return { orig: b, cur: b, parityFixed: false, odd: (popcount(b) % 2) === 1 };
      }),
      output: '',
      textBuffer: level.inputText || '',
      dialShift: 0,
      parityFlags: 0,
      decoded: false
    };
  }

  function simulate(level, blocks) {
    var sim = createSim(level);
    var procs = {};
    var guard = 0;

    function evalCond(c) {
      if (c === 'parity_odd') return (popcount(sim.activeByte) % 2) === 1;
      if (c === 'bit1_on') return (sim.activeByte & 1) === 1;
      if (c === 'bit8_on') return (sim.activeByte & 8) === 8;
      if (c === 'byte_gt_90') return sim.activeByte > 90;
      if (c === 'is_encrypted') return (sim.output || sim.textBuffer).length > 0;
      return false;
    }

    function runList(list, pktIdx) {
      for (var i = 0; i < list.length; i++) {
        if (++guard > 2000) return;
        var b = list[i];
        if (b.type === 'define_decodeByte') {
          procs.decodeByte = b.body || [];
        } else if (b.type === 'call_decodeByte') {
          if (procs.decodeByte) runList(procs.decodeByte, pktIdx);
        } else if (b.type === 'set_bit') {
          var pos = parseInt(b.pos, 10) || 1;
          var val = parseInt(b.val, 10) ? 1 : 0;
          if (val) sim.activeByte = (sim.activeByte | pos) & 255;
          else sim.activeByte = (sim.activeByte & (~pos)) & 255;
        } else if (b.type === 'flip_bit') {
          var fpos = parseInt(b.pos, 10) || 1;
          sim.activeByte = (sim.activeByte ^ fpos) & 255;
        } else if (b.type === 'decode_bin') {
          sim.output = String(sim.activeByte);
          sim.decoded = true;
        } else if (b.type === 'ascii_letter') {
          var ch = String.fromCharCode(Math.max(32, Math.min(126, sim.activeByte)));
          sim.output += ch;
          sim.decoded = true;
        } else if (b.type === 'shift_letter') {
          var sh = parseInt(b.n, 10) || 0;
          sim.dialShift = sh;
          var src = sim.output || sim.textBuffer;
          sim.output = caesarShift(src, sh);
          sim.decoded = true;
        } else if (b.type === 'uncaesar') {
          var un = parseInt(b.n, 10) || 0;
          sim.dialShift = -un;
          var src2 = sim.output || sim.textBuffer;
          sim.output = caesarShift(src2, -un);
          sim.decoded = true;
        } else if (b.type === 'xor_byte') {
          var mask = parseInt(b.mask, 10) || 0;
          sim.activeByte = (sim.activeByte ^ mask) & 255;
          if (typeof pktIdx === 'number' && sim.packetStatus[pktIdx]) {
            sim.packetStatus[pktIdx].cur = sim.activeByte;
          }
        } else if (b.type === 'check_parity') {
          if ((popcount(sim.activeByte) % 2) === 1) {
            sim.activeByte = (sim.activeByte ^ 1) & 255;
            sim.parityFlags++;
            if (typeof pktIdx === 'number' && sim.packetStatus[pktIdx]) {
              sim.packetStatus[pktIdx].cur = sim.activeByte;
              sim.packetStatus[pktIdx].parityFixed = true;
              sim.packetStatus[pktIdx].odd = false;
            }
          }
        } else if (b.type === 'for_each') {
          for (var p = 0; p < sim.packet.length; p++) {
            sim.activeByte = sim.packet[p];
            runList(b.body || [], p);
          }
        } else if (b.type === 'if_cond') {
          if (evalCond(b.cond || 'parity_odd')) {
            runList(b.body || [], pktIdx);
          }
        }
      }
    }

    runList(blocks || [], null);

    var pass = sim.decoded && sim.output === level.target;
    var used = countBlocks(blocks || []);
    var bonus = pass && used <= level.par;
    var reason = '';
    if (!pass) {
      if (!sim.decoded) {
        reason = 'Add "decode binary", "ascii to letter", or a cipher block to produce output!';
      } else {
        reason = 'Got "' + sim.output + '" instead of "' + level.target + '". Check your bit values, parity, XOR key, or Caesar shift!';
      }
    }
    return {
      pass: pass,
      bonus: bonus,
      used: used,
      reason: reason,
      sim: sim
    };
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lv) {
      var res = simulate(lv, lv.solution);
      return { id: lv.id, title: lv.title, pass: res.pass, bonus: res.bonus, used: res.used, par: lv.par, reason: res.reason };
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      LEVELS: LEVELS,
      simulate: simulate,
      verifyAllLevels: verifyAllLevels
    };
  }

  if (typeof document === 'undefined') return;

  var state = {
    levelIdx: 0,
    blocks: [],
    targetContainer: null,
    sim: createSim(LEVELS[0]),
    wobble: 0,
    confetti: [],
    dialAngle: 0,
    pulse: 0
  };

  function $(id) { return document.getElementById(id); }

  function setFeedback(msg, cls) {
    var el = $('cbFeedback');
    if (!el) return;
    el.textContent = msg;
    el.className = 'cb-feedback' + (cls ? ' ' + cls : '');
  }

  function countDone() {
    var n = 0;
    try {
      for (var i = 1; i <= LEVELS.length; i++) {
        if (localStorage.getItem('codebreaker' + i)) n++;
      }
    } catch (e) {}
    return n;
  }

  function saveProgress(id, bonus) {
    try {
      localStorage.setItem('codebreaker' + id, bonus ? '2' : '1');
      var done = countDone();
      var grade = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) ? ('Grade ' + ThinkaClass.session.grade) : 'Grade 8';
      var name = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.name) ? ThinkaClass.session.name : 'Cyber Coder';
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
        app: 'Code Breaker',
        levelsDone: done,
        totalLevels: LEVELS.length,
        updatedAt: new Date().toISOString(),
        summary: 'Code Breaker: ' + done + '/' + LEVELS.length + ' binary, ASCII, parity, and cipher vaults unlocked.'
      }));
    } catch (e) {}
  }

  function renderLevels() {
    var box = $('cbLevels');
    if (!box) return;
    box.innerHTML = '';
    for (var i = 0; i < LEVELS.length; i++) {
      (function(idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var done = false;
        try { done = !!localStorage.getItem('codebreaker' + LEVELS[idx].id); } catch (e) {}
        btn.className = 'cb-lvl-btn' + (idx === state.levelIdx ? ' active' : (done ? ' done' : ''));
        btn.textContent = String(LEVELS[idx].id);
        btn.title = LEVELS[idx].title;
        btn.addEventListener('click', function() { selectLevel(idx); });
        box.appendChild(btn);
      })(i);
    }
  }

  
  var PALETTE_BY_LEVEL = {"1":["set_bit","decode_bin"],"2":["set_bit","decode_bin"],"3":["set_bit","decode_bin"],"4":["set_bit","flip_bit","decode_bin"],"5":["set_bit","flip_bit","decode_bin","ascii_letter","for_each"],"6":["set_bit","flip_bit","decode_bin","ascii_letter","for_each","define_decodeByte","call_decodeByte"],"7":["set_bit","flip_bit","decode_bin","ascii_letter","shift_letter","for_each"],"8":["set_bit","flip_bit","decode_bin","ascii_letter","shift_letter","uncaesar","for_each"],"9":["set_bit","flip_bit","decode_bin","ascii_letter","shift_letter","uncaesar","for_each"],"10":["set_bit","flip_bit","decode_bin","ascii_letter","shift_letter","uncaesar","check_parity","for_each","if_cond"],"11":["set_bit","flip_bit","decode_bin","ascii_letter","shift_letter","uncaesar","xor_byte","check_parity","for_each","if_cond"],"12":null};
  function updatePaletteForLevel(levelId) {
    var pal = $('cbPalette');
    if (!pal) return;
    var allowed = levelId == null ? null : PALETTE_BY_LEVEL[levelId];
    var btns = pal.querySelectorAll('[data-add]');
    for (var i = 0; i < btns.length; i++) {
      var k = btns[i].getAttribute('data-add');
      btns[i].hidden = !!(allowed && allowed.indexOf(k) === -1);
    }
  }

  function selectLevel(idx) {
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    var lv = LEVELS[state.levelIdx];
    state.blocks = deepClone(lv.starter || []);
    state.targetContainer = null;
    state.sim = createSim(lv);
    state.wobble = 0;
    state.confetti = [];
    if ($('cbGoalTitle')) $('cbGoalTitle').textContent = lv.title;
    if ($('cbGoalText')) $('cbGoalText').textContent = lv.goal;
    if ($('cbParBadge')) $('cbParBadge').textContent = 'Par: ' + lv.par + ' blocks';
    if ($('cbNextBtn')) $('cbNextBtn').hidden = true;
    setFeedback('Build your binary or cipher decoder and press Run Decoder!', '');
    updatePaletteForLevel(lv.id);
    renderLevels();
    renderWorkspace();
  }

  function makeBlock(type) {
    if (type === 'set_bit') return { type: 'set_bit', pos: 4, val: 1 };
    if (type === 'flip_bit') return { type: 'flip_bit', pos: 1 };
    if (type === 'shift_letter') return { type: 'shift_letter', n: 3 };
    if (type === 'uncaesar') return { type: 'uncaesar', n: 3 };
    if (type === 'xor_byte') return { type: 'xor_byte', mask: 15 };
    if (type === 'for_each' || type === 'define_decodeByte') return { type: type, body: [] };
    if (type === 'if_cond') return { type: 'if_cond', cond: 'parity_odd', body: [] };
    return { type: type };
  }

  function addBlock(type) {
    var b = makeBlock(type);
    var dest = state.targetContainer || state.blocks;
    dest.push(b);
    renderWorkspace();
    if (window.ThinkaSfx && ThinkaSfx.click) ThinkaSfx.click();
  }

  function blockClass(type) {
    if (type === 'set_bit' || type === 'flip_bit') return 'cb-block--bit';
    if (type === 'decode_bin' || type === 'ascii_letter') return 'cb-block--dec';
    if (type === 'for_each' || type === 'if_cond') return 'cb-block--ctrl';
    if (type === 'define_decodeByte' || type === 'call_decodeByte') return 'cb-block--fn';
    return 'cb-block--cip';
  }

  function renderBlockList(list, parentEl) {
    for (var i = 0; i < list.length; i++) {
      (function(idx) {
        var b = list[idx];
        var row = document.createElement('div');
        row.className = 'cb-block ' + blockClass(b.type);

        if (b.type === 'set_bit' || b.type === 'flip_bit') {
          row.appendChild(document.createTextNode(b.type === 'set_bit' ? 'set bit ' : 'flip bit '));
          var posSel = document.createElement('select');
          BIT_PLACES.forEach(function(p) {
            var o = document.createElement('option');
            o.value = String(p); o.textContent = String(p);
            if (b.pos === p) o.selected = true;
            posSel.appendChild(o);
          });
          posSel.addEventListener('change', function() { b.pos = parseInt(posSel.value, 10); });
          row.appendChild(posSel);
          if (b.type === 'set_bit') {
            row.appendChild(document.createTextNode(' to '));
            var vSel = document.createElement('select');
            [1, 0].forEach(function(v) {
              var o = document.createElement('option');
              o.value = String(v); o.textContent = String(v);
              if (b.val === v) o.selected = true;
              vSel.appendChild(o);
            });
            vSel.addEventListener('change', function() { b.val = parseInt(vSel.value, 10); });
            row.appendChild(vSel);
          }
        } else if (b.type === 'decode_bin') {
          row.appendChild(document.createTextNode('decode binary -> decimal'));
        } else if (b.type === 'ascii_letter') {
          row.appendChild(document.createTextNode('ascii byte -> letter'));
        } else if (b.type === 'shift_letter' || b.type === 'uncaesar') {
          row.appendChild(document.createTextNode(b.type === 'shift_letter' ? 'shift letter by ' : 'un-caesar text by '));
          var inp = document.createElement('input');
          inp.type = 'number'; inp.min = '-25'; inp.max = '25'; inp.style.width = '48px';
          inp.value = String(b.n || 3);
          inp.addEventListener('change', function() { b.n = parseInt(inp.value, 10) || 0; });
          row.appendChild(inp);
        } else if (b.type === 'xor_byte') {
          row.appendChild(document.createTextNode('xor byte with mask '));
          var mInp = document.createElement('input');
          mInp.type = 'number'; mInp.min = '0'; mInp.max = '255'; mInp.style.width = '54px';
          mInp.value = String(b.mask || 15);
          mInp.addEventListener('change', function() { b.mask = parseInt(mInp.value, 10) || 0; });
          row.appendChild(mInp);
        } else if (b.type === 'check_parity') {
          row.appendChild(document.createTextNode('check even parity (repair odd bit)'));
        } else if (b.type === 'for_each') {
          row.appendChild(document.createTextNode('for each item in packet'));
        } else if (b.type === 'if_cond') {
          row.appendChild(document.createTextNode('if '));
          var cSel = document.createElement('select');
          Object.keys(COND_LABELS).forEach(function(k) {
            var o = document.createElement('option');
            o.value = k; o.textContent = COND_LABELS[k];
            if (b.cond === k) o.selected = true;
            cSel.appendChild(o);
          });
          cSel.addEventListener('change', function() { b.cond = cSel.value; });
          row.appendChild(cSel);
        } else if (b.type === 'define_decodeByte') {
          row.appendChild(document.createTextNode('define decodeByte'));
        } else if (b.type === 'call_decodeByte') {
          row.appendChild(document.createTextNode('call decodeByte'));
        }

        var del = document.createElement('button');
        del.type = 'button'; del.className = 'cb-del'; del.textContent = '×';
        del.addEventListener('click', function(ev) {
          ev.stopPropagation();
          if (state.targetContainer === b.body) state.targetContainer = null;
          list.splice(idx, 1);
          renderWorkspace();
        });
        row.appendChild(del);

        if (b.body) {
          var bodyEl = document.createElement('div');
          bodyEl.className = 'cb-block-body' + (state.targetContainer === b.body ? ' selected' : '');
          bodyEl.addEventListener('click', function(ev) {
            ev.stopPropagation();
            state.targetContainer = (state.targetContainer === b.body) ? null : b.body;
            renderWorkspace();
          });
          if (b.body.length === 0) {
            var hint = document.createElement('span');
            hint.style.fontSize = '11px'; hint.style.color = '#6B617A';
            hint.textContent = state.targetContainer === b.body ? 'Adding blocks here…' : 'Click to add blocks inside';
            bodyEl.appendChild(hint);
          } else {
            renderBlockList(b.body, bodyEl);
          }
          row.appendChild(bodyEl);
        }

        parentEl.appendChild(row);
      })(i);
    }
  }

  function renderWorkspace() {
    var ws = $('cbWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (state.blocks.length === 0) {
      ws.innerHTML = '<div class="cb-empty">Click blocks above to build your binary or cipher decoder.</div>';
      return;
    }
    renderBlockList(state.blocks, ws);
  }

  function spawnConfetti() {
    var cols = [0xFF5A1F, 0xFFC233, 0x14B8A6, 0x1FA463, 0x8B6CF6];
    for (var i = 0; i < 42; i++) {
      state.confetti.push({
        x: 683 + (Math.random() - 0.5) * 440,
        y: 300 + (Math.random() - 0.5) * 120,
        vx: (Math.random() - 0.5) * 7,
        vy: -3 - Math.random() * 5,
        col: cols[i % cols.length],
        life: 1
      });
    }
  }

  function runProgram() {
    var lv = LEVELS[state.levelIdx];
    if (!state.blocks || state.blocks.length === 0) {
      state.wobble = 1;
      setFeedback('Add at least one decoder block before running the Cyber Vault!', 'retry');
      if (window.ThinkaSfx && ThinkaSfx.bump) ThinkaSfx.bump();
      return;
    }
    var res = simulate(lv, state.blocks);
    state.sim = res.sim;
    if (res.pass) {
      state.wobble = 0;
      saveProgress(lv.id, res.bonus);
      renderLevels();
      spawnConfetti();
      var bonusTxt = res.bonus ? ' ★ Efficiency Bonus Star!' : '';
      setFeedback('Vault unlocked! Output "' + res.sim.output + '" matched target in ' + res.used + ' blocks.' + bonusTxt, 'pass');
      if ($('cbNextBtn') && state.levelIdx < LEVELS.length - 1) $('cbNextBtn').hidden = false;
      if (window.ThinkaSfx && ThinkaSfx.win) ThinkaSfx.win();
      if (window.ThinkaSynth && ThinkaSynth.playNote) ThinkaSynth.playNote('E5', 0.14);
    } else {
      state.wobble = 1;
      setFeedback('Check your decoder: ' + res.reason, 'retry');
      if (window.ThinkaSfx && ThinkaSfx.bump) ThinkaSfx.bump();
    }
  }

  function mountStage() {
    var container = $('cbStage');
    if (!container || !root.ThinkaPhaser) return;

    root.ThinkaPhaser.load(function() {
      var texts = {};
      var lampVals = [];
      var lampPlaces = [];
      var pktTexts = [];

      var scene = {
        key: 'CodeBreakerScene',
        create: function() {
          this.g = this.add.graphics();
          var hStyle = { fontFamily: 'Bricolage Grotesque, Andika, sans-serif', fontSize: '21px', fontStyle: 'bold', color: '#241C35' };
          var sStyle = { fontFamily: 'Andika, monospace', fontSize: '18px', fontStyle: 'bold', color: '#241C35' };
          texts.header = this.add.text(36, 22, 'BINARY LAMP REGISTER (8-BIT PLACE VALUES)', hStyle);
          texts.decPill = this.add.text(975, 22, '', hStyle);

          for (var i = 0; i < 8; i++) {
            var lx = 110 + i * 162;
            lampPlaces.push(this.add.text(lx, 84, String(BIT_PLACES[i]), { fontFamily: 'Andika, sans-serif', fontSize: '19px', fontStyle: 'bold', color: '#6B617A' }).setOrigin(0.5));
            lampVals.push(this.add.text(lx, 146, '0', { fontFamily: 'Bricolage Grotesque, monospace', fontSize: '34px', fontStyle: 'bold', color: '#241C35' }).setOrigin(0.5));
          }

          texts.dialTitle = this.add.text(260, 248, 'CAESAR CIPHER DIAL', hStyle).setOrigin(0.5);
          texts.dialInfo = this.add.text(260, 415, 'Shift: 0', { fontFamily: 'Bricolage Grotesque, sans-serif', fontSize: '24px', fontStyle: 'bold', color: '#241C35' }).setOrigin(0.5);

          texts.pktTitle = this.add.text(560, 248, 'SIGNAL PACKET STREAM & PARITY', hStyle);
          for (var p = 0; p < 6; p++) {
            pktTexts.push(this.add.text(575 + (p % 3) * 245, 305 + Math.floor(p / 3) * 78, '', sStyle));
          }

          texts.vaultTitle = this.add.text(560, 520, 'CYBER VAULT TERMINAL', hStyle);
          texts.targetLine = this.add.text(560, 566, '', { fontFamily: 'monospace', fontSize: '24px', fontStyle: 'bold', color: '#14B8A6' });
          texts.outputLine = this.add.text(560, 614, '', { fontFamily: 'monospace', fontSize: '24px', fontStyle: 'bold', color: '#241C35' });
          texts.botCaption = this.add.text(260, 688, 'THINKA CYBER BOT · CAT DATA LAB', { fontFamily: 'Andika, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#6B617A' }).setOrigin(0.5);
        },
        update: function(time, delta) {
          var g = this.g;
          g.clear();
          state.pulse += (delta || 16) / 1000;
          if (state.wobble > 0) state.wobble = Math.max(0, state.wobble - 0.025);
          var wob = Math.sin(state.wobble * 28) * state.wobble * 7;

          var sim = state.sim;
          var lv = sim.level;

          // Smooth dial rotation
          var targetAngle = (sim.dialShift || 0) * (Math.PI * 2 / 26);
          state.dialAngle += (targetAngle - state.dialAngle) * 0.14;

          // Paper background
          g.fillStyle(0xFBF6EC, 1);
          g.fillRect(0, 0, 1366, 768);

          // Top binary register card
          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(22, 14, 1322, 198, 18);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(22, 14, 1322, 198, 18);

          var chPreview = (sim.activeByte >= 32 && sim.activeByte <= 126) ? (' · ASCII "' + String.fromCharCode(sim.activeByte) + '"') : '';
          texts.decPill.setText('DEC: ' + sim.activeByte + chPreview);

          for (var i = 0; i < 8; i++) {
            var place = BIT_PLACES[i];
            var on = (sim.activeByte & place) !== 0;
            var dimmed = (lv.mode === '4bit' && i < 4);
            var lx = 110 + i * 162;

            g.fillStyle(dimmed ? 0xF2ECE0 : (on ? 0xFFC233 : 0xFBF6EC), 1);
            g.fillRoundedRect(lx - 58, 102, 116, 88, 14);
            g.lineStyle(3, dimmed ? 0xC8BFA8 : 0x241C35, 1);
            g.strokeRoundedRect(lx - 58, 102, 116, 88, 14);

            if (on && !dimmed) {
              g.fillStyle(0x14B8A6, 0.35 + 0.15 * Math.sin(state.pulse * 6 + i));
              g.fillCircle(lx, 146, 36);
            }
            lampVals[i].setText(on ? '1' : '0');
            lampVals[i].setColor(dimmed ? '#B0A695' : '#241C35');
            lampPlaces[i].setColor(dimmed ? '#C0B7A4' : '#6B617A');
          }

          // Left card: Rotating Caesar Cipher Dial + Cyber Bot
          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(22, 230, 480, 510, 18);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(22, 230, 480, 510, 18);

          var dcx = 260 + wob;
          var dcy = 415;
          g.fillStyle(0x241C35, 1);
          g.fillCircle(dcx, dcy, 128);
          g.fillStyle(0x14B8A6, 1);
          g.fillCircle(dcx, dcy, 96);
          g.lineStyle(3, 0xFBF6EC, 1);
          g.strokeCircle(dcx, dcy, 96);

          // Tick marks rotating on inner ring
          for (var k = 0; k < 12; k++) {
            var ang = state.dialAngle + k * (Math.PI * 2 / 12);
            var x1 = dcx + Math.cos(ang) * 76;
            var y1 = dcy + Math.sin(ang) * 76;
            var x2 = dcx + Math.cos(ang) * 116;
            var y2 = dcy + Math.sin(ang) * 116;
            g.lineStyle(4, k === 0 ? 0xFFC233 : 0xFBF6EC, 1);
            g.lineBetween(x1, y1, x2, y2);
          }
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(dcx, dcy, 58);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeCircle(dcx, dcy, 58);
          texts.dialInfo.setText('Shift: ' + (sim.dialShift >= 0 ? '+' + sim.dialShift : String(sim.dialShift)));

          // Thinka Cyber Bot avatar below dial
          var bx = 260;
          var by = 612 + Math.sin(state.pulse * 3) * 4;
          g.fillStyle(0x14B8A6, 1);
          g.fillRoundedRect(bx - 42, by - 28, 84, 56, 14);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(bx - 42, by - 28, 84, 56, 14);
          g.fillStyle(0x241C35, 1);
          g.fillRoundedRect(bx - 28, by - 14, 56, 26, 8);
          var eyeCol = (sim.decoded && sim.output === lv.target) ? 0x1FA463 : (state.wobble > 0.05 ? 0x8B6CF6 : 0xFFC233);
          g.fillStyle(eyeCol, 1);
          g.fillCircle(bx - 12, by - 1, 6);
          g.fillCircle(bx + 12, by - 1, 6);

          // Right top card: Signal Packet Stream
          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(524, 230, 820, 250, 18);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(524, 230, 820, 250, 18);

          for (var p = 0; p < 6; p++) {
            var px = 556 + (p % 3) * 245;
            var py = 294 + Math.floor(p / 3) * 78;
            if (p < sim.packetStatus.length) {
              var ps = sim.packetStatus[p];
              var pillBg = ps.parityFixed ? 0xDAF5E6 : (ps.odd ? 0xEFE9FF : 0xFBF6EC);
              var pillBorder = ps.odd ? 0x8B6CF6 : 0x241C35;
              g.fillStyle(pillBg, 1);
              g.fillRoundedRect(px, py, 228, 60, 12);
              g.lineStyle(2.5, pillBorder, 1);
              g.strokeRoundedRect(px, py, 228, 60, 12);
              var tag = ps.parityFixed ? 'FIXED ✓' : (ps.odd ? 'ODD!' : 'EVEN');
              pktTexts[p].setText(toBin8(ps.cur) + String.fromCharCode(10) + ps.cur + ' · ' + tag);
            } else if (p === 0 && sim.packetStatus.length === 0) {
              pktTexts[p].setText(lv.inputText ? ('Input text: "' + lv.inputText + '"') : ('Single byte: ' + toBin8(sim.activeByte)));
            } else {
              pktTexts[p].setText('');
            }
          }

          // Right bottom card: Vault Terminal
          var vaultPass = sim.decoded && sim.output === lv.target;
          g.fillStyle(vaultPass ? 0xDAF5E6 : (state.wobble > 0.05 ? 0xEFE9FF : 0xFFFFFF), 1);
          g.fillRoundedRect(524 + wob, 500, 820, 240, 18);
          g.lineStyle(3.5, vaultPass ? 0x1FA463 : (state.wobble > 0.05 ? 0x8B6CF6 : 0x241C35), 1);
          g.strokeRoundedRect(524 + wob, 500, 820, 240, 18);

          texts.targetLine.setText('TARGET : ' + lv.target);
          texts.outputLine.setText('OUTPUT : ' + (sim.decoded ? sim.output : '(waiting for Run Decoder)'));
          texts.outputLine.setColor(vaultPass ? '#1FA463' : (state.wobble > 0.05 ? '#8B6CF6' : '#241C35'));

          // Confetti
          for (var c = state.confetti.length - 1; c >= 0; c--) {
            var pt = state.confetti[c];
            pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.1; pt.life -= 0.016;
            if (pt.life <= 0) state.confetti.splice(c, 1);
            else {
              g.fillStyle(pt.col, pt.life);
              g.fillRect(pt.x, pt.y, 10, 10);
            }
          }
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
    var pal = $('cbPalette');
    if (pal) {
      pal.addEventListener('click', function(ev) {
        var btn = ev.target.closest('[data-add]');
        if (!btn) return;
        addBlock(btn.getAttribute('data-add'));
      });
    }
    if ($('cbRunBtn')) $('cbRunBtn').addEventListener('click', runProgram);
    if ($('cbResetBtn')) $('cbResetBtn').addEventListener('click', function() { selectLevel(state.levelIdx); });
    if ($('cbClearBtn')) $('cbClearBtn').addEventListener('click', function() {
      state.blocks = [];
      state.targetContainer = null;
      renderWorkspace();
    });
    if ($('cbNextBtn')) $('cbNextBtn').addEventListener('click', function() { selectLevel(state.levelIdx + 1); });
    if ($('cbHintBtn')) $('cbHintBtn').addEventListener('click', function() {
      setFeedback('Hint: ' + LEVELS[state.levelIdx].hint, '');
    });
  }

  root.ThinkaCodeBreaker = {
    LEVELS: LEVELS,
    selectLevel: selectLevel,
    loadSolution: function() {
      state.blocks = deepClone(LEVELS[state.levelIdx].solution);
      state.targetContainer = null;
      renderWorkspace();
    },
    runProgram: runProgram,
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
