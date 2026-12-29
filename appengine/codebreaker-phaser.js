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
    parity_odd: 'the count of 1s is odd',
    bit1_on: 'lamp 1 is on',
    bit8_on: 'lamp 8 is on',
    byte_gt_90: 'the number is more than 90',
    is_encrypted: 'there is secret text'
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
      title: 'L1 · Light Up the Number 5',
      mission: ['💡', 'Light up lamps to make 5'],
      goal: 'Each lamp has a number above it: 8, 4, 2, 1. Turn on lamps that add up to 5. Example: 4 + 1 = 5, so switch on lamp 4 and lamp 1, then read the number. Counting with on/off lamps is called binary.',
      hints: [
        'Which lamps add up to 5? Look at the numbers above them.',
        'Each “switch a lamp” block turns one lamp on. You can use it more than once.',
        {say: 'Start with lamp 4. What do you still need to make 5?', glow: 'set_bit'}
      ],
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
      title: 'L2 · Make 13',
      mission: ['💡', 'Light up lamps to make 13'],
      goal: 'Turn on the lamps that add up to 13, then read the number. Tip: start with the biggest lamp that fits (8), then see what is left.',
      hints: [
        'What is the biggest lamp that fits inside 13?',
        'Switch on the biggest lamp that fits, then look at what is left over.',
        {say: 'Start with lamp 8. Now 5 is left. Which lamps make 5?', glow: 'set_bit'}
      ],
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
      title: 'L3 · All 8 Lamps: Make 42',
      mission: ['💡', 'Use 8 lamps to make 42'],
      goal: 'Now there are 8 lamps: 128, 64, 32, 16, 8, 4, 2, 1. Turn on lamps that add up to 42, then read the number. A row of 8 lamps is called a byte.',
      hints: [
        'There are 8 lamps now. Which is the biggest one that fits in 42?',
        'Take away the biggest lamp that fits, then do the same with what is left.',
        {say: 'Start with lamp 32. That leaves 10. Keep going!', glow: 'set_bit'}
      ],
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
      title: 'L4 · Fix-It: Fix the Lamp',
      mission: ['🔧', 'Fix the lamp so it shows 42'],
      goal: 'The lamps show 43 (00101011), but the answer must be 42. One lamp needs fixing! Change the program so it flips the right lamp.',
      hints: [
        'The lamps show 43, but you need 42. How far off is that?',
        'A “flip a lamp” block turns one lamp on or off.',
        {say: 'Which lamp is worth exactly 1? That is the one to flip.', glow: 'flip_bit'}
      ],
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
      title: 'L5 · Numbers Become Letters (ASCII)',
      mission: ['🔤', 'Turn numbers into letters: spell HI'],
      goal: 'Computers keep letters as numbers. The code is called ASCII: 65 is "A", 66 is "B", 67 is "C", and so on. The message is [72, 73]. Turn each number into a letter to spell "HI".',
      hints: [
        'The message has 2 numbers. What should happen to each one?',
        'A “for each number” block does the same job to every number.',
        {say: 'Start with “for each number”. What goes inside it?', glow: 'for_each'}
      ],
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
      title: 'L6 · Make Your Own Block (Function)',
      mission: ['🧩', 'Make a Decode Letter block, spell CODE'],
      goal: 'Make a block called "Decode Letter". A function is a group of blocks with a name that you can use again. Use it on each number in [67, 79, 68, 69] to spell "CODE".',
      hints: [
        'What is the same job you do to every number?',
        'Make a block once, give it a name, then use it again and again.',
        {say: 'Fill “make Decode Letter” first. What turns a number into a letter?', glow: 'define_decodeByte'}
      ],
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
      title: 'L7 · Secret Code: Shift Forward 3',
      mission: ['🔐', 'Shift BOT 3 letters forward'],
      goal: 'Hide the word "BOT" by moving every letter 3 places forward in the alphabet: B → E, O → R, T → W. This secret code is called a Caesar cipher. The answer is "ERW".',
      hints: [
        'B becomes E. How many letters forward is that?',
        'One block moves every letter forward in the alphabet.',
        {say: 'Count on your fingers: B, C, D, E. That is your number.', glow: 'shift_letter'}
      ],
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
      title: 'L8 · Crack the Secret Message',
      mission: ['🕵️', 'Shift letters back to read the message'],
      goal: 'A secret message "WKLQND" arrived. Every letter was moved 3 places forward. Move each letter 3 places back to read it: W → T, K → H, and so on.',
      hints: [
        'The letters were moved forward. Which way do you move them to read it?',
        'One block moves every letter back. It undoes the secret code.',
        {say: 'W goes back to T. Count: W, V, U, T. How many steps?', glow: 'uncaesar'}
      ],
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
      title: 'L9 · A Longer Message',
      mission: ['🔤', 'Spell SAFETY from 6 numbers'],
      goal: 'Turn the 6 numbers [83, 65, 70, 69, 84, 89] into letters (ASCII) to spell "SAFETY".',
      hints: [
        'There are 6 numbers this time. Does each one need the same job?',
        'You solved a message like this in Level 5. The same idea works.',
        {say: 'Start with “for each number”. Then think about what goes inside.', glow: 'for_each'}
      ],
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
      title: 'L10 · Even Check: Find the Mistakes (Parity)',
      mission: ['✅', 'Fix 2 broken numbers, spell MASK'],
      goal: 'Noise broke 2 numbers in [76, 65, 82, 75]. A good number here always has an EVEN count of lamps that are on (1s). If the count is odd, it is broken. The even check fixes it. Then spell "MASK".',
      hints: [
        'Some numbers are broken. How can you tell which ones?',
        'An “if …” block can check each number. Only broken ones get fixed.',
        {say: 'Inside “for each number”, check first. Make the letter after.', glow: 'if_cond'}
      ],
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
      title: 'L11 · Flip Switches with a Key (XOR)',
      mission: ['🔑', 'Unlock with key 15, spell BYTE'],
      goal: 'Each number in [77, 86, 91, 74] was locked with key 15. XOR means: wherever the key has a lamp on, flip that lamp. Flip with key 15 again to unlock, then spell "BYTE".',
      hints: [
        'Each number was locked with key 15. How do you unlock a lock?',
        'Flipping the same switches twice puts them back. Use the same key again.',
        {say: 'Unlock a number before it becomes a letter. Which comes first?', glow: 'xor_byte'}
      ],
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
      title: 'L12 · Master Code Vault',
      mission: ['🏆', 'Unlock the vault: spell SPARK'],
      goal: 'Unlock the Thinka Vault! For each number in [93, 89, 79, 95, 69]: fix it with the even check, flip switches with key 10, and turn it into a letter. Then shift the word back by 3 to get "SPARK".',
      hints: [
        'Which jobs happen to every number, and which happen once at the end?',
        'You learned every step in earlier levels. The order matters!',
        {say: 'The shift back happens once, after “for each number” is done.', glow: 'uncaesar'}
      ],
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
    var ran = [];   // blocks in the order they ran (live highlight)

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
        if (b.type !== 'define_decodeByte') ran.push(b);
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
        reason = 'Add "read the number", "number → letter", or a shift block so the vault shows an answer!';
      } else {
        reason = 'You got "' + sim.output + '" but the vault needs "' + level.target + '". Check your lamps, even check, key, or shift!';
      }
    }
    return {
      pass: pass,
      bonus: bonus,
      used: used,
      reason: reason,
      sim: sim,
      ran: ran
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
      // Best so far: a later win with more blocks never lowers a '2' (bonus).
      if (bonus || localStorage.getItem('codebreaker' + id) !== '2') localStorage.setItem('codebreaker' + id, bonus ? '2' : '1');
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
        summary: 'Code Breaker: ' + done + '/' + LEVELS.length + ' number and secret-code vaults unlocked.'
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
    if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
      root.ThinkaTutorial.cancelAutoAdvance();
      root.ThinkaTutorial.clearRunHighlights();
    }
    state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    state.blocks = deepClone(lv.starter || []);
    state.targetContainer = null;
    state.sim = createSim(lv);
    state.wobble = 0;
    state.confetti = [];
    if ($('cbGoalTitle')) $('cbGoalTitle').textContent = lv.title;
    if ($('cbGoalText')) $('cbGoalText').textContent = lv.goal;
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#cbPanel', desc: '#cbGoalText', id: 'codebreaker'});
    if ($('cbParBadge')) $('cbParBadge').textContent = 'Target: ' + lv.par + ' blocks';
    if ($('cbNextBtn')) $('cbNextBtn').hidden = true;
    setFeedback('Add blocks to crack the code, then press Crack Code!', '');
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
        if (root.ThinkaTutorial && root.ThinkaTutorial.tagRow) root.ThinkaTutorial.tagRow(row, b);

        if (b.type === 'set_bit' || b.type === 'flip_bit') {
          row.appendChild(document.createTextNode(b.type === 'set_bit' ? 'switch lamp ' : 'flip lamp '));
          var posSel = document.createElement('select');
          BIT_PLACES.forEach(function(p) {
            var o = document.createElement('option');
            o.value = String(p); o.textContent = String(p);
            if (b.pos === p) o.selected = true;
            posSel.appendChild(o);
          });
          posSel.addEventListener('change', function() { b.pos = parseInt(posSel.value, 10); });
          row.appendChild(posSel);
          if (b.type === 'flip_bit') row.appendChild(document.createTextNode(' (on ↔ off)'));
          if (b.type === 'set_bit') {
            row.appendChild(document.createTextNode(' '));
            var vSel = document.createElement('select');
            [1, 0].forEach(function(v) {
              var o = document.createElement('option');
              o.value = String(v); o.textContent = v ? 'on (1)' : 'off (0)';
              if (b.val === v) o.selected = true;
              vSel.appendChild(o);
            });
            vSel.addEventListener('change', function() { b.val = parseInt(vSel.value, 10); });
            row.appendChild(vSel);
          }
        } else if (b.type === 'decode_bin') {
          row.appendChild(document.createTextNode('read the number (add up the lamps that are on)'));
        } else if (b.type === 'ascii_letter') {
          row.appendChild(document.createTextNode('number → letter (ASCII: 65 is A)'));
        } else if (b.type === 'shift_letter' || b.type === 'uncaesar') {
          row.appendChild(document.createTextNode(b.type === 'shift_letter' ? 'shift letters forward by ' : 'shift letters back by '));
          var inp = document.createElement('input');
          inp.type = 'number'; inp.min = '-25'; inp.max = '25'; inp.style.width = '48px';
          inp.value = String(b.n || 3);
          inp.addEventListener('change', function() { b.n = parseInt(inp.value, 10) || 0; });
          row.appendChild(inp);
        } else if (b.type === 'xor_byte') {
          row.appendChild(document.createTextNode('flip switches with key '));
          var mInp = document.createElement('input');
          mInp.type = 'number'; mInp.min = '0'; mInp.max = '255'; mInp.style.width = '54px';
          mInp.value = String(b.mask || 15);
          mInp.addEventListener('change', function() { b.mask = parseInt(mInp.value, 10) || 0; });
          row.appendChild(mInp);
          row.appendChild(document.createTextNode(' (XOR)'));
        } else if (b.type === 'check_parity') {
          row.appendChild(document.createTextNode('even check: if the 1s are odd, fix lamp 1 (parity)'));
        } else if (b.type === 'for_each') {
          row.appendChild(document.createTextNode('for each number in the message'));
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
          row.appendChild(document.createTextNode('Decode Letter is:'));
        } else if (b.type === 'call_decodeByte') {
          row.appendChild(document.createTextNode('do Decode Letter'));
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
            hint.style.fontSize = '14px'; hint.style.fontWeight = '700'; hint.style.color = '#6B617A';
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
    if (window.ThinkaBlocks && !renderWorkspace._tbWired) {
      renderWorkspace._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#cbPalette", program: "#cbWorkspace", getList: function() { return state.blocks; }, render: renderWorkspace });
    }
    var ws = $('cbWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (state.blocks.length === 0) {
      ws.innerHTML = '<div class="cb-empty tt-empty">Tap a block above to add Step 1 and start cracking the code.</div>';
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      return;
    }
    renderBlockList(state.blocks, ws);
    if (root.ThinkaTutorial) {
      root.ThinkaTutorial.numberRows(ws);
      root.ThinkaTutorial.update();
    }
  }

  // Level 1 guided tutorial: switch on lamps 4 and 1 (4 + 1 = 5), read the number, Run.
  // "New block!" / "New rule!" explainers (matches PALETTE_BY_LEVEL above).
  var BIT = '#14B8A6', DEC = '#1FA463', CIP = '#FF5A1F', CTRL = '#FFC233', FN = '#8B6CF6';
  function chip(k) { return '#cbPalette [data-add="' + k + '"]'; }
  var MECHANICS = {
    3: {badge: 'New rule!', icon: 'lamp', title: 'Now there are 8 lamps',
        diagram: ['128 64 32 16 8 4 2 1', '→', {b: 'lamp 32', c: BIT}, '+', {b: 'lamp 8', c: BIT}, '+', {b: 'lamp 2', c: BIT}, '= 42'],
        target: chip('set_bit'), tip: 'Start with the biggest lamp that fits!'},
    4: {badge: 'New block!', icon: 'lamp', title: 'Flip a lamp',
        diagram: [{b: 'flip lamp 1', c: BIT}, '=', 'on → off, off → on', '→', '43 − 1 = 42'],
        target: chip('flip_bit'), tip: 'Tap “flip a lamp”!'},
    5: {badge: 'New block!', icon: 'letter', title: 'Numbers become letters',
        diagram: [{b: 'for each number', c: CTRL}, {b: 'number → letter', c: DEC}, '=', '72 73', '→', 'H I'],
        target: chip('for_each') + ', ' + chip('ascii_letter'), tip: 'First tap “for each number”!'},
    6: {badge: 'New block!', icon: 'fn', title: 'Make your own block',
        diagram: [{b: 'Decode Letter is: number → letter', c: FN}, '→', {b: 'do Decode Letter', c: FN}, '= use it again!'],
        target: chip('define_decodeByte') + ', ' + chip('call_decodeByte'), tip: 'Build “Decode Letter” first!'},
    7: {badge: 'New block!', icon: 'dial', title: 'Shift letters forward',
        diagram: [{b: 'shift letters forward by 3', c: CIP}, '=', 'B → E', 'O → R', 'T → W'],
        target: chip('shift_letter'), tip: 'Tap “shift letters forward”!'},
    8: {badge: 'New block!', icon: 'dial', title: 'Shift letters back',
        diagram: [{b: 'shift letters back by 3', c: CIP}, '=', 'W → T', 'K → H', '= read the secret!'],
        target: chip('uncaesar'), tip: 'Tap “shift letters back”!'},
    10: {badge: 'New block!', icon: 'check', title: 'Even check finds broken numbers',
        diagram: [{b: 'if the 1s are odd', c: CTRL}, '→', {b: 'even check', c: CIP}, '= broken number fixed!'],
        target: chip('if_cond') + ', ' + chip('check_parity'), tip: 'Tap “if …” first!'},
    11: {badge: 'New block!', icon: 'key', title: 'Flip switches with a key',
        diagram: [{b: 'flip switches with key 15', c: CIP}, '=', 'locked', '↻', 'unlocked'],
        target: chip('xor_byte'), tip: 'Tap “flip switches”!'}
  };

  function nudgeFor(lv, res) {
    var sim = res.sim;
    var want = String(lv.target);
    var got = String(sim.output || '');
    if (!sim.decoded) {
      return {message: 'The vault screen is still empty.',
              tip: /^\d+$/.test(want) ? 'End with “read the number” to add up the lamps.' : 'Add “number → letter” or a shift block so the vault shows letters.'};
    }
    if (/^\d+$/.test(want)) {
      var diff = Number(want) - Number(got);
      return {message: 'Your lamps make ' + got + ', but the vault needs ' + want + '.',
              tip: diff > 0 ? 'You need ' + diff + ' more: switch on another lamp.' : 'That is ' + (-diff) + ' too many: switch a lamp off (or flip it).'};
    }
    if (got.length !== want.length) {
      return {message: 'You made ' + got.length + (got.length === 1 ? ' letter' : ' letters') + ', but the vault needs ' + want.length + '.',
              tip: 'Put your blocks inside “for each number” so every number becomes a letter.'};
    }
    return {message: 'You got “' + got + '”, but the vault needs “' + want + '”.',
            tip: lv.id >= 10 ? 'Check each number: even check, the key, then number → letter.' : 'Check the shift: forward or back, and by how many?'};
  }

  function afterRun(lv, res) {
    var T = root.ThinkaTutorial;
    if (!T || !T.playRun) return;
    var idx = state.levelIdx;
    var last = idx >= LEVELS.length - 1;
    T.playRun({
      container: '#cbWorkspace', steps: res.ran, pass: res.pass,
      nudge: res.pass ? null : nudgeFor(lv, res),
      onDone: function() {
        if (!res.pass || state.levelIdx !== idx) return;
        T.showWinAutoAdvance({
          level: lv.id, nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
          blocks: res.used, par: lv.par, app: 'codebreaker',
          cheer: last ? 'You beat every level! The Master Vault is open.' : 'Awesome! You cracked Level ' + lv.id + '!',
          onNext: function() { selectLevel(idx + 1); }
        });
      }
    });
  }

  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    var NEED = [4, 1];
    function rows() { var ws = $('cbWorkspace'); return ws ? ws.querySelectorAll(':scope > .cb-block') : []; }
    function lamps() {
      var out = [];
      state.blocks.forEach(function(b, i) { if (b.type === 'set_bit') out.push({i: i, b: b}); });
      return out;
    }
    function missing() {
      var have = lamps().map(function(l) { return l.b.pos; });
      return NEED.filter(function(n) { return have.indexOf(n) === -1; });
    }
    // The lamp row that should change: not lamp 4 or 1, or a second copy of one.
    function wrongLamp() {
      var seen = {};
      var list = lamps();
      for (var k = 0; k < list.length; k++) {
        var pos = list[k].b.pos;
        if (NEED.indexOf(pos) === -1 || seen[pos]) return list[k].i;
        seen[pos] = true;
      }
      return -1;
    }
    T.mount({
      id: 'codebreaker',
      panel: '#cbPanel',
      panelHide: '.cb-goal',
      nextButton: '#cbNextBtn',
      panelQuiet: '#cbFeedback',
      active: function() { return state.levelIdx === 0; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return LEVELS[state.levelIdx].id; },
      goalPreview: {icon: 'lamp', text: 'Goal: Light lamps 4 + 1 to make 5'},
      mechanics: MECHANICS,
      program: '#cbWorkspace',
      stage: '.cb-stage-wrap',
      levelNav: '#cbLevels',
      resetButtons: '#cbResetBtn, #cbClearBtn',
      runButton: '#cbRunBtn',
      steps: [
        {say: 'Tap “switch a lamp”. It switches lamp 4 on.', cue: 'Switch on lamp 4',
         target: '#cbPalette [data-add="set_bit"]',
         done: function() { return lamps().length >= 1; }},
        {say: 'We need one more lamp. Tap “switch a lamp” again.', cue: 'Add one more lamp',
         target: '#cbPalette [data-add="set_bit"]',
         done: function() { return lamps().length >= 2; }},
        {say: function() { return '4 + 1 = 5. In the new block, change the lamp to ' + (missing()[0] || 1) + '.'; },
         cue: function() { return '4 + 1 = 5. Make this lamp ' + (missing()[0] || 1); },
         badge: function() { return 'Pick ' + (missing()[0] || 1); },
         action: 'choose', want: function() { return String(missing()[0] || 1); },
         target: function() { var i = wrongLamp(); var r = rows()[i]; return r && r.querySelector('select'); },
         done: function() { return lamps().length >= 2 && missing().length === 0; }},
        {say: 'Lamps 4 and 1 are on. Tap “read the number” to add them up.', cue: 'Now read the number',
         target: '#cbPalette [data-add="decode_bin"]',
         done: function() { var b = state.blocks[2]; return !!b && b.type === 'decode_bin'; }}
      ],
      detour: function() {
        var extra = T.firstExtra(state.blocks, ['set_bit', 'set_bit', 'decode_bin']);
        if (extra >= 0) {
          return {say: 'Oops! That block is not needed yet. Tap × to take it away.',
                  target: function() { var r = rows()[extra]; return r && r.querySelector('.cb-del'); }};
        }
        var off = lamps().filter(function(l) { return l.b.val !== 1; })[0];
        if (off) {
          return {say: 'That lamp is set to off. Pick “on (1)” so it counts.', badge: 'Pick on',
                  action: 'choose', want: '1',
                  target: function() { var r = rows()[off.i]; var sels = r && r.querySelectorAll('select'); return sels && sels[1]; }};
        }
        return null;
      },
      run: {target: '#cbRunBtn', say: 'Awesome! Now press Crack Code to unlock the vault!', cue: 'Crack the code and watch!'},
      next: {target: '#cbNextBtn', place: 'right', say: '🎉 You did it! 4 + 1 = 5 in binary. Tap Next Level when you are ready.'}
    });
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
      if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(false, lv.id);
      setFeedback('Add at least one block first, then press Crack Code.', 'retry');
      if (window.ThinkaSfx && ThinkaSfx.bump) ThinkaSfx.bump();
      return;
    }
    var res = simulate(lv, state.blocks);
    if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(res.pass, lv.id);
    state.sim = res.sim;
    if (res.pass) {
      state.wobble = 0;
      saveProgress(lv.id, res.bonus);
      renderLevels();
      spawnConfetti();
      var bonusTxt = res.bonus ? ' You hit the target: 3 stars!' : '';
      setFeedback('Vault unlocked! You got "' + res.sim.output + '" using ' + res.used + ' blocks.' + bonusTxt, 'pass');
      if ($('cbNextBtn') && state.levelIdx < LEVELS.length - 1) $('cbNextBtn').hidden = false;
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
      if (window.ThinkaSfx && ThinkaSfx.win) ThinkaSfx.win();
      if (window.ThinkaSynth && ThinkaSynth.playNote) ThinkaSynth.playNote('E5', 0.14);
    } else {
      state.wobble = 1;
      setFeedback('Not yet: ' + res.reason, 'retry');
      if (window.ThinkaSfx && ThinkaSfx.bump) ThinkaSfx.bump();
    }
    afterRun(lv, res);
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
          texts.header = this.add.text(36, 22, 'NUMBER LAMPS (BINARY): ADD UP THE LAMPS THAT ARE ON', hStyle);
          texts.decPill = this.add.text(975, 22, '', hStyle);

          for (var i = 0; i < 8; i++) {
            var lx = 110 + i * 162;
            lampPlaces.push(this.add.text(lx, 84, String(BIT_PLACES[i]), { fontFamily: 'Andika, sans-serif', fontSize: '19px', fontStyle: 'bold', color: '#6B617A' }).setOrigin(0.5));
            lampVals.push(this.add.text(lx, 146, '0', { fontFamily: 'Bricolage Grotesque, monospace', fontSize: '34px', fontStyle: 'bold', color: '#241C35' }).setOrigin(0.5));
          }

          texts.dialTitle = this.add.text(260, 248, 'LETTER SHIFT DIAL', hStyle).setOrigin(0.5);
          texts.dialInfo = this.add.text(260, 415, 'Shift: 0', { fontFamily: 'Bricolage Grotesque, sans-serif', fontSize: '24px', fontStyle: 'bold', color: '#241C35' }).setOrigin(0.5);

          texts.pktTitle = this.add.text(560, 248, 'MESSAGE NUMBERS & EVEN CHECK', hStyle);
          for (var p = 0; p < 6; p++) {
            pktTexts.push(this.add.text(575 + (p % 3) * 245, 305 + Math.floor(p / 3) * 78, '', sStyle));
          }

          texts.vaultTitle = this.add.text(560, 520, 'CODE VAULT', hStyle);
          texts.targetLine = this.add.text(560, 566, '', { fontFamily: 'monospace', fontSize: '24px', fontStyle: 'bold', color: '#14B8A6' });
          texts.outputLine = this.add.text(560, 614, '', { fontFamily: 'monospace', fontSize: '24px', fontStyle: 'bold', color: '#241C35' });
          texts.botCaption = this.add.text(260, 688, 'THINKA CODE BOT · SECRET CODE LAB', { fontFamily: 'Andika, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#6B617A' }).setOrigin(0.5);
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

          var chPreview = (sim.activeByte >= 32 && sim.activeByte <= 126) ? (' · letter "' + String.fromCharCode(sim.activeByte) + '"') : '';
          texts.decPill.setText('Number: ' + sim.activeByte + chPreview);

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
          texts.dialInfo.setText(sim.dialShift === 0 ? 'Shift: 0' : ('Shift: ' + Math.abs(sim.dialShift) + (sim.dialShift > 0 ? ' forward' : ' back')));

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
              var tag = ps.parityFixed ? 'fixed ✓' : (ps.odd ? 'odd: broken!' : 'even: OK');
              pktTexts[p].setText(toBin8(ps.cur) + String.fromCharCode(10) + ps.cur + ' · ' + tag);
            } else if (p === 0 && sim.packetStatus.length === 0) {
              pktTexts[p].setText(lv.inputText ? ('Input text: "' + lv.inputText + '"') : ('Lamps: ' + toBin8(sim.activeByte)));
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
          texts.outputLine.setText('ANSWER : ' + (sim.decoded ? sim.output : '(press Crack Code)'));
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
    if ($('cbHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      // Three-step hints (Cycle 5): question, idea, small nudge; never the answer.
      root.ThinkaTutorial.hintButton({button: '#cbHintBtn', glowFor: chip,
        level: function() { return LEVELS[state.levelIdx].id; },
        hints: function() { return LEVELS[state.levelIdx].hints; }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#cbHintBtn',
        level: function() { return LEVELS[state.levelIdx].id; },
        howTo: {title: 'How to play Code Breaker', steps: [
          {icon: '👆', text: 'Tap a block to add it to your program.'},
          {icon: '🔢', text: 'The blocks run in order, top to bottom.'},
          {icon: '▶️', text: 'Press Run and crack the code!'}
        ]}});
    }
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
      mountTutorial();
      mountStage();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
