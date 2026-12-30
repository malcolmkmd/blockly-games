/**
 * Bot Factory — Grades 1–4 Phaser 3 Canvas 2D conveyor-belt coding game.
 * 12 deterministically solvable levels + Free Build sandbox.
 * Exports window.ThinkaBotFactory in browser and module.exports in Node for make test-levels.
 */
'use strict';

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(null);
  } else {
    root.ThinkaBotFactory = factory(root);
  }
}(typeof self !== 'undefined' ? self : this, function(win) {

  // One star rule for every game (common/thinka-tutorial.js): fewest blocks
  // against the level's target. Node level checks load the same file.
  function starsFor(blocks, par) {
    var T = (win && win.ThinkaTutorial) ||
        (typeof require === 'function' ? require('./common/thinka-tutorial.js') : null);
    return T && T.efficiencyStars ? T.efficiencyStars(blocks, par) : 3;
  }
  var STAGE_W = 1366;
  var STAGE_H = 768;

  function niceWord(v) {
    return ({
      raw: 'unpainted', ember: 'orange', teal: 'green', gold: 'yellow',
      standard: 'plain', none: 'no', red: 'red', blue: 'blue',
      purple: 'purple', pink: 'pink'
    })[v] || String(v);
  }

  var COLOUR_CSS = {
    raw: '#E6DBC6', ember: '#FF5A1F', teal: '#1FA463', gold: '#FFC233',
    red: '#E23B3B', blue: '#3FA9F5', purple: '#8B6CF6', pink: '#FF6FA3',
    standard: '#D9A066'
  };

  var PAINT_CHOICES = [
    {v: '', l: 'Pick a colour'},
    {v: 'ember', l: 'orange'},
    {v: 'teal', l: 'green'},
    {v: 'gold', l: 'yellow'},
    {v: 'red', l: 'red'},
    {v: 'blue', l: 'blue'},
    {v: 'purple', l: 'purple'},
    {v: 'pink', l: 'pink'}
  ];

  function blankBot(overrides) {
    return Object.assign({
      colour: 'raw',      // raw | ember | teal | gold
      bolts: 0,
      coatedBolts: 0,     // bolts added BEFORE paint get painted over!
      sticker: 'none',    // none | star | circle | heart
      eyes: 'none',       // none | happy | star | sleepy
      box: 'none'         // none | standard | gold | teal
    }, overrides || {});
  }

  // -------------------------------------------------------------------------
  // 12 deterministically solvable levels + known solutions
  // -------------------------------------------------------------------------
  var LEVELS = [
    {
      id: 1, grades: '1–2', concept: 'sequencing', par: 1,
      title: 'First Coat',
      mission: ['🎨', 'Paint one bot orange'],
      goal: 'Paint one bot orange.',
      hints: [
        'Look at the Order Card. What colour is the bot?',
        'The Paint block changes the bot’s colour.',
        {say: 'Tap Paint. Then pick the colour on the card.', glow: 'paint'}
      ],
      inputs: [blankBot()],
      targets: [blankBot({colour: 'ember'})],
      solution: [{type: 'paint', colour: 'ember'}]
    },
    {
      id: 2, grades: '1–2', concept: 'sequencing', par: 2,
      title: 'Paint & Pack',
      mission: ['📦', 'Paint it green, then pack it'],
      goal: 'Paint the bot green, then pack it in a box.',
      hints: [
        'What colour does this bot need? Where does it go after?',
        'Paint first. A box keeps the bot safe.',
        {say: 'Start with Paint and pick green.', glow: 'paint'}
      ],
      inputs: [blankBot()],
      targets: [blankBot({colour: 'teal', box: 'standard'})],
      solution: [{type: 'paint', colour: 'teal'}, {type: 'pack', box: 'standard'}]
    },
    {
      id: 3, grades: '1–2', concept: 'sequencing', par: 3,
      title: 'Yellow Star Eyes',
      mission: ['⭐', 'Paint it yellow with star eyes'],
      goal: 'Paint it yellow, give it star eyes, and put it in a box.',
      hints: [
        'What three things does the Order Card ask for?',
        'Do one job at a time, from top to bottom.',
        {say: 'Start with Paint and pick yellow.', glow: 'paint'}
      ],
      inputs: [blankBot()],
      targets: [blankBot({colour: 'gold', eyes: 'star', box: 'standard'})],
      solution: [
        {type: 'paint', colour: 'gold'},
        {type: 'eyes', eyes: 'star'},
        {type: 'pack', box: 'standard'}
      ]
    },
    {
      id: 4, grades: '1–2', concept: 'order', par: 4,
      title: 'Order Matters!',
      mission: ['🔩', 'Add a bolt, then paint it'],
      goal: 'Add a bolt FIRST, then paint the bot orange, so the bolt gets painted too. Then add a heart sticker and pack it.',
      hints: [
        'If you paint first, will the bolt be orange?',
        'Order matters! Some jobs must come first.',
        {say: 'Start with Add bolt. Then paint over it.', glow: 'bolt'}
      ],
      inputs: [blankBot()],
      targets: [blankBot({colour: 'ember', bolts: 1, coatedBolts: 1, sticker: 'heart', box: 'standard'})],
      solution: [
        {type: 'bolt'},
        {type: 'paint', colour: 'ember'},
        {type: 'sticker', sticker: 'heart'},
        {type: 'pack', box: 'standard'}
      ]
    },
    {
      id: 5, grades: '1–2', concept: 'planning', par: 4,
      title: 'Four Steps',
      mission: ['📋', 'Make the bot on the card'],
      goal: 'Make the bot on the Order Card: green paint, happy eyes, a circle sticker, then pack it.',
      hints: [
        'Read the Order Card. Which job comes first?',
        'Do the jobs from the top of the card down.',
        {say: 'Start with Paint and pick green.', glow: 'paint'}
      ],
      inputs: [blankBot()],
      targets: [blankBot({colour: 'teal', eyes: 'happy', sticker: 'circle', box: 'standard'})],
      solution: [
        {type: 'paint', colour: 'teal'},
        {type: 'eyes', eyes: 'happy'},
        {type: 'sticker', sticker: 'circle'},
        {type: 'pack', box: 'standard'}
      ]
    },
    {
      id: 6, grades: '3', concept: 'loops', par: 2, requireRepeat: true,
      title: 'Triple Bolts',
      mission: ['🔩', 'Add 3 bolts with Repeat'],
      goal: 'Use Repeat 3 times to add 3 bolts.',
      hints: [
        'How many bolts does the bot need?',
        'A Repeat block does the same job again.',
        {say: 'Try the Repeat block. How many times?', glow: 'repeat'}
      ],
      inputs: [blankBot({colour: 'teal'})],
      targets: [blankBot({colour: 'teal', bolts: 3})],
      solution: [{type: 'repeat', count: 3, body: [{type: 'bolt'}]}]
    },
    {
      id: 7, grades: '3', concept: 'loops', par: 4, requireRepeat: true,
      title: 'Three Bots in a Row',
      mission: ['🔁', 'Make 3 green bots with Repeat'],
      goal: 'Use Repeat 3 times. Paint each bot green, add a star sticker, and move the belt.',
      hints: [
        'How many bots are coming? What does each one need?',
        'Put one bot’s jobs inside a Repeat.',
        {say: 'Move belt brings the next bot. Put it last.', glow: 'move'}
      ],
      inputs: [blankBot(), blankBot(), blankBot()],
      targets: [
        blankBot({colour: 'teal', sticker: 'star'}),
        blankBot({colour: 'teal', sticker: 'star'}),
        blankBot({colour: 'teal', sticker: 'star'})
      ],
      solution: [{
        type: 'repeat', count: 3,
        body: [
          {type: 'paint', colour: 'teal'},
          {type: 'sticker', sticker: 'star'},
          {type: 'move'}
        ]
      }]
    },
    {
      id: 8, grades: '3', concept: 'debugging', par: 3,
      title: 'Fix It: Find the Bug',
      mission: ['🔧', 'Fix the step with a bug'],
      goal: 'One step has a bug! Fix it so the bot is green, has happy eyes, and is packed.',
      hints: [
        'Look at the bot and the Order Card. What is different?',
        'One step needs a different colour.',
        'Tap the colour in the Paint step and change it.'
      ],
      inputs: [blankBot()],
      targets: [blankBot({colour: 'teal', eyes: 'happy', box: 'standard'})],
      preloaded: [
        {type: 'paint', colour: 'ember'},
        {type: 'eyes', eyes: 'happy'},
        {type: 'pack', box: 'standard'}
      ],
      solution: [
        {type: 'paint', colour: 'teal'},
        {type: 'eyes', eyes: 'happy'},
        {type: 'pack', box: 'standard'}
      ]
    },
    {
      id: 9, grades: '4', concept: 'if-else', par: 4, requireIf: true,
      title: 'Check the Colour',
      mission: ['🔍', 'Give each colour its own sticker'],
      goal: 'Two bots come. Green bots get a star sticker. Orange bots get a circle sticker.',
      hints: [
        'Two bots come. Do they need the same sticker?',
        'An If… otherwise… block can choose between two stickers.',
        {say: 'Check if the bot is green. Then pick its sticker.', glow: 'if_else'}
      ],
      inputs: [blankBot({colour: 'teal'}), blankBot({colour: 'ember'})],
      targets: [
        blankBot({colour: 'teal', sticker: 'star'}),
        blankBot({colour: 'ember', sticker: 'circle'})
      ],
      solution: [{
        type: 'repeat', count: 2,
        body: [
          {type: 'if_else', cond: 'is_teal', thenAct: {type: 'sticker', sticker: 'star'}, elseAct: {type: 'sticker', sticker: 'circle'}},
          {type: 'move'}
        ]
      }]
    },
    {
      id: 10, grades: '4', concept: 'if-else', par: 4, requireIf: true,
      title: 'Sort the Boxes',
      mission: ['📦', 'Sort green and orange bots into boxes'],
      goal: 'Sort 4 bots: green bots go in yellow boxes, orange bots go in green boxes.',
      hints: [
        'How many bots are coming? Which box does each colour get?',
        'It is like Check the Colour, but with boxes.',
        {say: 'Use If… otherwise… to pick the box.', glow: 'if_else'}
      ],
      inputs: [
        blankBot({colour: 'teal'}),
        blankBot({colour: 'ember'}),
        blankBot({colour: 'teal'}),
        blankBot({colour: 'ember'})
      ],
      targets: [
        blankBot({colour: 'teal', box: 'gold'}),
        blankBot({colour: 'ember', box: 'teal'}),
        blankBot({colour: 'teal', box: 'gold'}),
        blankBot({colour: 'ember', box: 'teal'})
      ],
      solution: [{
        type: 'repeat', count: 4,
        body: [
          {type: 'if_else', cond: 'is_teal', thenAct: {type: 'pack', box: 'gold'}, elseAct: {type: 'pack', box: 'teal'}},
          {type: 'move'}
        ]
      }]
    },
    {
      id: 11, grades: '4', concept: 'loop-if', par: 4, requireRepeat: true, requireIf: true,
      title: 'Eye Check',
      mission: ['👀', 'Give star eyes to bots with none'],
      goal: 'Check all 3 bots. If a bot has no eyes, give it star eyes.',
      hints: [
        'Do all the bots need new eyes?',
        'An If block can check for a bot with no eyes.',
        {say: 'Check for no eyes first. Otherwise, do nothing.', glow: 'if_else'}
      ],
      inputs: [
        blankBot({colour: 'gold', eyes: 'none'}),
        blankBot({colour: 'teal', eyes: 'happy'}),
        blankBot({colour: 'ember', eyes: 'none'})
      ],
      targets: [
        blankBot({colour: 'gold', eyes: 'star'}),
        blankBot({colour: 'teal', eyes: 'happy'}),
        blankBot({colour: 'ember', eyes: 'star'})
      ],
      solution: [{
        type: 'repeat', count: 3,
        body: [
          {type: 'if_else', cond: 'no_eyes', thenAct: {type: 'eyes', eyes: 'star'}, elseAct: {type: 'noop'}},
          {type: 'move'}
        ]
      }]
    },
    {
      id: 12, grades: '4', concept: 'efficiency', par: 5, requireRepeat: true, requireIf: true,
      title: 'Big 5-Bot Order',
      mission: ['🏆', 'Finish the big 5-bot order'],
      goal: 'Finish 5 bots! Green bots get a star sticker, the others get a heart. Give happy eyes to any bot with no eyes, and pack them all. Try to use 5 blocks or fewer for 3 stars!',
      hints: [
        'What does every bot need, no matter what?',
        'You need two checks: one for colour and one for eyes.',
        {say: 'Every bot gets packed. Put that near the end.', glow: 'pack'}
      ],
      inputs: [
        blankBot({colour: 'teal', eyes: 'none'}),
        blankBot({colour: 'ember', eyes: 'sleepy'}),
        blankBot({colour: 'teal', eyes: 'star'}),
        blankBot({colour: 'gold', eyes: 'none'}),
        blankBot({colour: 'teal', eyes: 'none'})
      ],
      targets: [
        blankBot({colour: 'teal', eyes: 'happy', sticker: 'star', box: 'standard'}),
        blankBot({colour: 'ember', eyes: 'sleepy', sticker: 'heart', box: 'standard'}),
        blankBot({colour: 'teal', eyes: 'star', sticker: 'star', box: 'standard'}),
        blankBot({colour: 'gold', eyes: 'happy', sticker: 'heart', box: 'standard'}),
        blankBot({colour: 'teal', eyes: 'happy', sticker: 'star', box: 'standard'})
      ],
      solution: [{
        type: 'repeat', count: 5,
        body: [
          {type: 'if_else', cond: 'is_teal', thenAct: {type: 'sticker', sticker: 'star'}, elseAct: {type: 'sticker', sticker: 'heart'}},
          {type: 'if_else', cond: 'no_eyes', thenAct: {type: 'eyes', eyes: 'happy'}, elseAct: {type: 'noop'}},
          {type: 'pack', box: 'standard'},
          {type: 'move'}
        ]
      }]
    }
  ];

  function countBlocks(program) {
    var n = 0;
    (program || []).forEach(function(step) {
      n++;
      if (step.type === 'repeat' && Array.isArray(step.body)) {
        n += countBlocks(step.body);
      }
    });
    return n;
  }

  function evalCond(bot, cond) {
    if (cond === 'is_teal') return bot.colour === 'teal';
    if (cond === 'is_ember') return bot.colour === 'ember';
    if (cond === 'has_sticker') return bot.sticker !== 'none';
    if (cond === 'no_eyes') return bot.eyes === 'none';
    return false;
  }

  function simulateLevel(level, program) {
    var bots = level.inputs.map(function(b) { return Object.assign({}, b); });
    var idx = 0;
    var trace = [];
    var usedRepeat = false;
    var usedIf = false;

    function applyAction(step) {
      if (!step || step.type === 'noop') return;
      var bot = bots[Math.min(idx, bots.length - 1)];
      if (!bot) return;
      if (step.type === 'paint') {
        if (!step.colour) return;
        bot.colour = step.colour;
        // Paint coats any bolts already on the bot!
        bot.coatedBolts = bot.bolts;
        trace.push({botIdx: idx, action: 'paint', val: bot.colour});
      } else if (step.type === 'bolt') {
        bot.bolts++;
        trace.push({botIdx: idx, action: 'bolt', val: bot.bolts});
      } else if (step.type === 'sticker') {
        bot.sticker = step.sticker || 'star';
        trace.push({botIdx: idx, action: 'sticker', val: bot.sticker});
      } else if (step.type === 'eyes') {
        bot.eyes = step.eyes || 'happy';
        trace.push({botIdx: idx, action: 'eyes', val: bot.eyes});
      } else if (step.type === 'pack') {
        bot.box = step.box || 'standard';
        trace.push({botIdx: idx, action: 'pack', val: bot.box});
      } else if (step.type === 'move') {
        if (idx < bots.length - 1) idx++;
        trace.push({botIdx: idx, action: 'move'});
      } else if (step.type === 'repeat') {
        usedRepeat = true;
        var times = Math.max(1, Math.min(8, Number(step.count) || 2));
        for (var r = 0; r < times; r++) {
          (step.body || []).forEach(applyAction);
        }
      } else if (step.type === 'if_else') {
        usedIf = true;
        if (evalCond(bot, step.cond)) {
          applyAction(step.thenAct);
        } else {
          applyAction(step.elseAct);
        }
      }
    }

    (program || []).forEach(applyAction);

    // Compare each bot against target, recording exact diffs
    var diffs = [];
    for (var i = 0; i < level.targets.length; i++) {
      var got = bots[i] || blankBot();
      var want = level.targets[i];
      var d = [];
      if (got.colour !== want.colour) d.push('paint it ' + niceWord(want.colour));
      if (got.bolts !== want.bolts) d.push('it needs ' + want.bolts + (want.bolts === 1 ? ' bolt' : ' bolts'));
      if (got.coatedBolts !== want.coatedBolts) d.push('add the bolt BEFORE you paint');
      if (got.sticker !== want.sticker) d.push(want.sticker === 'none' ? 'it needs no sticker' : 'it needs a ' + niceWord(want.sticker) + ' sticker');
      if (got.eyes !== want.eyes) d.push(want.eyes === 'none' ? 'it needs no eyes' : 'it needs ' + niceWord(want.eyes) + ' eyes');
      if (got.box !== want.box) d.push(want.box === 'none' ? 'it should not be packed yet' : 'pack it in a ' + niceWord(want.box) + ' box');
      if (d.length) diffs.push({botIdx: i, fields: d});
    }

    var ruleMissing = '';
    if (level.requireRepeat && !usedRepeat) ruleMissing = 'Use a Repeat block this time.';
    if (level.requireIf && !usedIf) ruleMissing = 'Use an If block this time.';

    var blocks = countBlocks(program);
    var pass = diffs.length === 0 && !ruleMissing;
    var stars = 0;
    if (pass) {
      stars = starsFor(blocks, level.par);
    }
    return {
      pass: pass,
      bots: bots,
      diffs: diffs,
      ruleMissing: ruleMissing,
      blocks: blocks,
      stars: stars,
      trace: trace,
      // Live highlight: one program row per step (repeat / if run inside their row).
      ran: (program || []).filter(function(p) { return !!p && p.type !== 'noop'; })
    };
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lvl) {
      var r = simulateLevel(lvl, lvl.solution);
      return {id: lvl.id, title: lvl.title, pass: r.pass, stars: r.stars, diffs: r.diffs, ruleMissing: r.ruleMissing};
    });
  }

  if (!win) {
    return {
      LEVELS: LEVELS,
      blankBot: blankBot,
      simulateLevel: simulateLevel,
      verifyAllLevels: verifyAllLevels
    };
  }

  // =========================================================================
  // Browser + Phaser 3 Conveyor Workshop
  // =========================================================================
  var COLOURS = {
    raw: 0xE6DBC6,
    ember: 0xFF5A1F,
    teal: 0x1FA463,
    gold: 0xFFC233,
    red: 0xE23B3B,
    blue: 0x3FA9F5,
    purple: 0x8B6CF6,
    pink: 0xFF6FA3
  };

  var PALETTE = [
    {label: 'Paint', cls: 'paint', def: {type: 'paint', colour: ''}},
    {label: 'Add bolt', cls: 'part', def: {type: 'bolt'}},
    {label: 'Sticker', cls: 'part', def: {type: 'sticker', sticker: 'star'}},
    {label: 'Eyes', cls: 'part', def: {type: 'eyes', eyes: 'happy'}},
    {label: 'Pack in box', cls: 'belt', def: {type: 'pack', box: 'standard'}},
    {label: 'Move belt', cls: 'belt', def: {type: 'move'}},
    {label: 'Repeat', cls: 'ctrl', def: {type: 'repeat', count: 3, body: [{type: 'bolt'}]}},
    {label: 'If… otherwise…', cls: 'ctrl', def: {type: 'if_else', cond: 'is_teal', thenAct: {type: 'sticker', sticker: 'star'}, elseAct: {type: 'sticker', sticker: 'circle'}}}
  ];

  var INTRO_KEY = 'thinkaBotFactory_introDone';
  var INTRO_SOLUTION = [
    {type: 'bolt'},
    {type: 'paint', colour: 'ember'},
    {type: 'eyes', eyes: 'star'},
    {type: 'sticker', sticker: 'heart'},
    {type: 'pack', box: 'standard'}
  ];

  var STEP_WORDS = {
    paint: 'Paint', bolt: 'Add bolt', sticker: 'Sticker', eyes: 'Eyes',
    pack: 'Pack in box', move: 'Move belt', repeat: 'Repeat', if_else: 'If'
  };

  var game = {
    levelIdx: 0,
    freeBuild: false,
    program: [],
    bots: [],
    targets: [],
    diffs: [],
    beltOffset: 0,
    animating: false,
    armActive: '',
    armTimer: 0,
    ready: false,
    startedAt: Date.now(),
    progress: {},
    intro: false,
    beltPhase: 0
  };

  function $(id) { return win.document.getElementById(id); }

  function loadProgress() {
    try {
      game.progress = JSON.parse(win.localStorage.getItem('thinkaBotFactory_prog') || '{}') || {};
    } catch (e) { game.progress = {}; }
  }

  function saveProgress(lvlId, stars, blocks, ms) {
    var prev = game.progress[lvlId] || {stars: 0, blocks: 999, ms: 999999};
    game.progress[lvlId] = {
      stars: Math.max(prev.stars, stars),
      blocks: Math.min(prev.blocks, blocks),
      ms: Math.min(prev.ms, ms)
    };
    try {
      win.localStorage.setItem('thinkaBotFactory_prog', JSON.stringify(game.progress));
      win.localStorage.setItem('botfactory' + lvlId, JSON.stringify(game.progress[lvlId]));

      // Per-grade leaderboard (levels only, never sandbox)
      var totalStars = 0, levelsDone = 0, bestEffBlocks = 99, totalMs = 0;
      Object.keys(game.progress).forEach(function(k) {
        levelsDone++;
        totalStars += game.progress[k].stars || 0;
        totalMs += game.progress[k].ms || 0;
        if (Number(k) === 12) bestEffBlocks = game.progress[k].blocks;
      });
      var grade = (win.ThinkaClass && win.ThinkaClass.session && Number(win.ThinkaClass.session.grade)) || 3;
      var name = (win.ThinkaClass && win.ThinkaClass.session && win.ThinkaClass.session.name) || 'Student';
      var lb = JSON.parse(win.localStorage.getItem('thinkaLeaderboard_botfactory') || '[]');
      var entry = {grade: grade, name: name, stars: totalStars, effBlocks: bestEffBlocks, ms: totalMs};
      var found = false;
      for (var i = 0; i < lb.length; i++) {
        if (lb[i].name === name && lb[i].grade === grade) { lb[i] = entry; found = true; break; }
      }
      if (!found) lb.push(entry);
      lb.sort(function(a, b) {
        return (b.stars - a.stars) || (a.effBlocks - b.effBlocks) || (a.ms - b.ms);
      });
      win.localStorage.setItem('thinkaLeaderboard_botfactory', JSON.stringify(lb.slice(0, 30)));

      // Parent report summary
      var learned = [];
      if (levelsDone >= 1) learned.push('sequencing');
      if (levelsDone >= 6) learned.push('loops');
      if (levelsDone >= 9) learned.push('if-else');
      win.localStorage.setItem('thinkaReport_botfactory', JSON.stringify({
        levelsDone: levelsDone,
        totalLevels: LEVELS.length,
        stars: totalStars,
        learned: learned,
        summary: 'Bot Factory: ' + levelsDone + '/12 levels · ' + totalStars + ' stars · Learned: ' + learned.join(' / ')
      }));
    } catch (e) {}
    updateStats();
  }

  function updateStats() {
    var total = 0;
    Object.keys(game.progress).forEach(function(k) { total += game.progress[k].stars || 0; });
    var el = $('bfStarsStat');
    if (el) el.textContent = 'Stars: ' + total + ' / ' + (LEVELS.length * 3);
    var par = $('bfParStat');
    if (par) {
      if (game.freeBuild) par.textContent = 'Free Build';
      else par.textContent = 'Target: ' + LEVELS[game.levelIdx].par + (LEVELS[game.levelIdx].par === 1 ? ' block' : ' blocks') + ' for 3 stars';
    }
  }

  function setFeedback(text, mode) {
    var box = $('bfFeedback');
    var txt = $('bfFeedbackText');
    if (txt) txt.textContent = text;
    if (box) box.className = 'bf-feedback' + (mode ? ' ' + mode : '');
  }

  function renderDots() {
    var nav = $('bfLevelDots');
    if (!nav) return;
    nav.innerHTML = '';
    LEVELS.forEach(function(lvl, idx) {
      var b = win.document.createElement('button');
      b.type = 'button';
      b.className = 'bf-dot' + (!game.freeBuild && game.levelIdx === idx ? ' active' : '') +
        (game.progress[lvl.id] ? ' done' : '');
      b.textContent = String(lvl.id);
      b.title = 'Level ' + lvl.id + ': ' + lvl.title;
      b.onclick = function() {
        loadLevel(idx, false);
        if (win.ThinkaTutorial && win.ThinkaTutorial.destroy) win.ThinkaTutorial.destroy();
        mountTutorial();
      };
      nav.appendChild(b);
    });
    var fb = win.document.createElement('button');
    fb.type = 'button';
    fb.className = 'bf-dot free' + (game.freeBuild ? ' active' : '');
    fb.textContent = 'Free Build';
    fb.onclick = function() {
      loadLevel(LEVELS.length, true);
      if (win.ThinkaTutorial && win.ThinkaTutorial.destroy) win.ThinkaTutorial.destroy();
      mountTutorial();
    };
    nav.appendChild(fb);
  }

  function neededTypes() {
    if (game.freeBuild) return null;
    if (game.intro) return {bolt: true, paint: true, eyes: true, sticker: true, pack: true};
    var lvl = LEVELS[game.levelIdx];
    var need = {};
    function walk(steps) {
      (steps || []).forEach(function(step) {
        if (!step || step.type === 'noop') return;
        need[step.type] = true;
        if (step.body) walk(step.body);
        if (step.thenAct) walk([step.thenAct]);
        if (step.elseAct) walk([step.elseAct]);
      });
    }
    walk(lvl.solution);
    if (lvl.preloaded) walk(lvl.preloaded);
    return need;
  }

  function renderPalette() {
    var el = $('bfPalette');
    if (!el) return;
    el.innerHTML = '';
    var need = neededTypes();
    PALETTE.forEach(function(item) {
      if (need && !need[item.def.type]) return;
      var b = win.document.createElement('button');
      b.type = 'button';
      b.className = 'bf-blk bf-blk--' + item.cls;
      b.setAttribute('data-add', item.def.type);
      if (item.def.type === 'paint') {
        var sw = win.document.createElement('span');
        sw.className = 'bf-swatch bf-swatch--empty';
        sw.setAttribute('aria-hidden', 'true');
        b.appendChild(sw);
      }
      b.appendChild(win.document.createTextNode(item.label));
      b.onclick = function() {
        game.program.push(JSON.parse(JSON.stringify(item.def)));
        if (win.ThinkaSfx && win.ThinkaSfx.click) win.ThinkaSfx.click();
        renderProgram();
      };
      el.appendChild(b);
    });
  }

  function makeSelect(opts, val, onChange) {
    var s = win.document.createElement('select');
    opts.forEach(function(o) {
      var opt = win.document.createElement('option');
      opt.value = typeof o === 'string' ? o : o.v;
      opt.textContent = typeof o === 'string' ? o : o.l;
      if (String(opt.value) === String(val)) opt.selected = true;
      s.appendChild(opt);
    });
    s.onchange = function() { onChange(s.value); };
    return s;
  }

  function renderProgram() {
    if (window.ThinkaBlocks && !renderProgram._tbWired) {
      renderProgram._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#bfPalette", program: "#bfProgram", getList: function() { return game.program; }, render: renderProgram });
    }
    var el = $('bfProgram');
    var cnt = $('bfBlockCount');
    if (cnt) cnt.textContent = String(countBlocks(game.program));
    if (!el) return;
    el.innerHTML = '';
    if (!game.program.length) {
      var empty = win.document.createElement('div');
      empty.className = 'tt-empty';
      empty.textContent = 'Tap a block above to add Step 1 for the robot arm.';
      el.appendChild(empty);
      if (win.ThinkaTutorial) win.ThinkaTutorial.update();
      return;
    }
    game.program.forEach(function(step, i) {
      var row = win.document.createElement('div');
      row.className = 'bf-step' + ((step.type === 'repeat' || step.type === 'if_else') ? ' bf-step--ctrl' : '');
      if (win.ThinkaTutorial && win.ThinkaTutorial.tagRow) win.ThinkaTutorial.tagRow(row, step);
      row.style.setProperty('--tt-accent', STEP_ACCENT[paletteKind(step.type)] || '#241C35');
      var num = win.document.createElement('span');
      num.className = 'tt-step-num';
      num.textContent = String(i + 1);
      row.appendChild(num);
      var lbl = win.document.createElement('span');
      lbl.textContent = STEP_WORDS[step.type] || step.type.replace('_', ' ');
      row.appendChild(lbl);

      if (step.type === 'paint') {
        var sw = win.document.createElement('span');
        sw.className = 'bf-swatch' + (step.colour ? '' : ' bf-swatch--empty');
        sw.style.background = step.colour ? (COLOUR_CSS[step.colour] || '#E6DBC6') : '';
        sw.setAttribute('aria-hidden', 'true');
        row.appendChild(sw);
        row.appendChild(makeSelect(PAINT_CHOICES, step.colour || '', function(v) {
          step.colour = v;
          renderProgram();
        }));
      } else if (step.type === 'sticker') {
        row.appendChild(makeSelect(['star', 'circle', 'heart'], step.sticker, function(v) { step.sticker = v; }));
      } else if (step.type === 'eyes') {
        row.appendChild(makeSelect(['happy', 'star', 'sleepy'], step.eyes, function(v) { step.eyes = v; }));
      } else if (step.type === 'pack') {
        row.appendChild(makeSelect([{v: 'standard', l: 'plain box'}, {v: 'gold', l: 'yellow box'}, {v: 'teal', l: 'green box'}], step.box || 'standard', function(v) { step.box = v; }));
      } else if (step.type === 'repeat') {
        row.appendChild(makeSelect(['2', '3', '4', '5'], String(step.count || 3), function(v) { step.count = Number(v); }));
        var innerTxt = win.document.createElement('span');
        innerTxt.style.color = '#5B5170';
        innerTxt.textContent = 'times: ' + (step.body || []).map(function(b) { return (STEP_WORDS[b.type] || b.type).toLowerCase(); }).join(', ');
        row.appendChild(innerTxt);
      } else if (step.type === 'if_else') {
        row.appendChild(makeSelect([
          {v: 'is_teal', l: 'it is green'},
          {v: 'is_ember', l: 'it is orange'},
          {v: 'has_sticker', l: 'it has a sticker'},
          {v: 'no_eyes', l: 'it has no eyes'}
        ], step.cond, function(v) { step.cond = v; }));
      }

      var rm = win.document.createElement('button');
      rm.type = 'button';
      rm.className = 'bf-step-rm';
      rm.textContent = '×';
      rm.onclick = function() { game.program.splice(i, 1); renderProgram(); };
      row.appendChild(rm);
      el.appendChild(row);
    });
    if (win.ThinkaTutorial) win.ThinkaTutorial.update();
  }

  var STEP_ACCENT = {paint: '#FF5A1F', part: '#14B8A6', belt: '#1FA463', ctrl: '#8B6CF6'};
  function paletteKind(type) {
    for (var i = 0; i < PALETTE.length; i++) if (PALETTE[i].def.type === type) return PALETTE[i].cls;
    return '';
  }

  // "New block!" / "New rule!" explainers: the block (or idea) each order brings in.
  function chip(k) { return '#bfPalette [data-add="' + k + '"]'; }
  var PAINT = '#FF5A1F', PART = '#14B8A6', BELT = '#1FA463', CTRL = '#8B6CF6';
  var MECHANICS = {
    2: {badge: 'New block!', icon: 'box', title: 'Pack in box',
        diagram: [{b: 'Paint: green', c: PAINT}, '→', {b: 'Pack in box', c: BELT}, '=', 'the order is ready to ship!'],
        target: chip('pack'), tip: 'Tap “Pack in box”!'},
    3: {badge: 'New block!', icon: 'eye', title: 'Eyes',
        diagram: [{b: 'Paint: yellow', c: PAINT}, {b: 'Eyes: star', c: PART}, {b: 'Pack in box', c: BELT}, '= a star-eyed bot!'],
        target: chip('eyes'), tip: 'Tap “Eyes”, then pick star'},
    4: {badge: 'New rule!', icon: 'bolt', title: 'Order matters!',
        diagram: [{b: 'Add bolt', c: PART}, '→', {b: 'Paint', c: PAINT}, '=', 'the bolt gets painted too!'],
        target: chip('bolt'), tip: 'Add the bolt FIRST!'},
    6: {badge: 'New block!', icon: 'repeat', title: 'Repeat',
        diagram: [{b: 'Repeat 3 times: Add bolt', c: CTRL}, '=', 'bolt, bolt, bolt!'],
        target: chip('repeat'), tip: 'Tap “Repeat”!'},
    7: {badge: 'New block!', icon: 'run', title: 'Move belt',
        diagram: [{b: 'Repeat 3', c: CTRL}, '[', {b: 'Paint', c: PAINT}, {b: 'Sticker', c: PART}, {b: 'Move belt', c: BELT}, ']', '= 3 bots!'],
        target: chip('move'), tip: '“Move belt” brings the next bot'},
    8: {badge: 'New rule!', icon: 'paint', title: 'Fix It: find the bug',
        diagram: [{b: 'Paint: orange', c: PAINT}, '→', {b: 'Paint: green', c: PAINT}, '= matches the Order Card!'],
        target: '#bfProgram > .bf-step:first-child select', tip: 'Change this paint to green!'},
    9: {badge: 'New block!', icon: 'check', title: 'If… otherwise…',
        diagram: [{b: 'If green → star', c: CTRL}, {b: 'otherwise → circle', c: CTRL}, '= each bot checked!'],
        target: chip('if_else'), tip: 'Tap “If… otherwise…”!'},
    11: {badge: 'New rule!', icon: 'eye', title: 'An If inside a Repeat',
        diagram: [{b: 'Repeat 3', c: CTRL}, {b: 'If no eyes → star eyes', c: CTRL}, {b: 'Move belt', c: BELT}, '= all 3!'],
        target: chip('repeat') + ', ' + chip('if_else'), tip: 'Repeat, then If inside it'}
  };

  // Which step type fixes which Order Card difference.
  function stepFor(field) {
    if (/BEFORE you paint/.test(field)) return 'paint';
    if (/^paint it/.test(field)) return 'paint';
    if (/bolt/.test(field)) return 'bolt';
    if (/sticker/.test(field)) return 'sticker';
    if (/eyes/.test(field)) return 'eyes';
    if (/box|packed/.test(field)) return 'pack';
    return '';
  }

  /** Words of a level's hint i (0-based; hints can be {say, glow}). */
  function hintSay(lvl, i) {
    var h = lvl && lvl.hints ? lvl.hints[i] : null;
    return h ? (typeof h === 'string' ? h : h.say) : '';
  }

  function nudgeFor(lvl, res) {
    if (res.ruleMissing) {
      return {message: 'The bots match, but this order wants a special block.', tip: res.ruleMissing, failAt: false};
    }
    var d = res.diffs[0];
    if (!d) return {message: 'Check the Order Card!', tip: hintSay(lvl, 1), failAt: false};
    var field = d.fields[0];
    var type = stepFor(field);
    var at = false;
    game.program.forEach(function(st) {
      if (at) return;
      if (st.type === type || ((type === 'sticker' || type === 'eyes' || type === 'pack') && st.type === 'if_else') ||
          (type === 'bolt' && st.type === 'repeat')) at = st;
    });
    var many = res.bots.length > 1;
    return {
      message: (many ? 'Bot ' + (d.botIdx + 1) : 'The bot') + ' does not match the Order Card yet.',
      tip: field.charAt(0).toUpperCase() + field.slice(1) + (d.fields.length > 1 ? ' (and ' + (d.fields.length - 1) + ' more fix).' : '.'),
      failAt: at
    };
  }

  function afterRun(lvl, res) {
    var T = win.ThinkaTutorial;
    if (!T || !T.playRun) return;
    var idx = game.levelIdx;
    var last = idx >= LEVELS.length - 1;
    var nd = res.pass ? null : nudgeFor(lvl, res);
    T.playRun({
      container: '#bfProgram', steps: res.ran, pass: res.pass, stepMs: 300,
      failAt: nd ? nd.failAt : null, nudge: nd,
      onDone: function() {
        if (!res.pass || game.freeBuild || game.levelIdx !== idx) return;
        T.showWinAutoAdvance({
          level: lvl.id, nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
          blocks: res.blocks, par: lvl.par, app: 'botfactory',
          cheer: last ? 'You beat every order! Top factory boss!' : 'Order matched! You solved Level ' + lvl.id + '!',
          onNext: function() { loadLevel(idx + 1, false); }
        });
      }
    });
  }

  function introWanted() {
    var q = String((win.location && win.location.search) || '');
    if (/[?&]intro=1\b/.test(q)) return true;
    if (/[?&]intro=0\b/.test(q)) return false;
    try {
      if (win.navigator && win.navigator.webdriver) return false;
      return win.localStorage.getItem(INTRO_KEY) !== '1';
    } catch (e) {
      return false;
    }
  }

  function finishIntro() {
    try { win.localStorage.setItem(INTRO_KEY, '1'); } catch (e) {}
    game.intro = false;
    if (win.ThinkaTutorial && win.ThinkaTutorial.destroy) win.ThinkaTutorial.destroy();
    loadLevel(0, false);
    mountTutorial();
  }

  function mountIntro() {
    var T = win.ThinkaTutorial;
    if (!T) return;
    function rows() { var el = $('bfProgram'); return el ? el.querySelectorAll(':scope > .bf-step') : []; }
    function has(type, pred) {
      return game.program.some(function(s) { return s.type === type && (!pred || pred(s)); });
    }
    T.mount({
      id: 'botfactory-intro',
      panel: '#bfPanel',
      panelHide: '.bf-order',
      panelQuiet: '#bfFeedback',
      active: function() { return !!game.intro; },
      signature: function() { return JSON.stringify(game.program); },
      level: function() { return 0; },
      goalPreview: {icon: 'star', text: 'Goal: Build a star bot'},
      program: '#bfProgram',
      stage: '.bf-stage-wrap',
      resetButtons: '#bfResetBtn, #bfClearBtn',
      runButton: '#bfRunBtn',
      steps: [
        {say: 'First add a shiny bolt.', cue: 'Tap Add bolt',
         target: '#bfPalette [data-add="bolt"]',
         done: function() { return has('bolt'); }},
        {say: 'Now paint the bot orange.', cue: 'Tap Paint',
         target: '#bfPalette [data-add="paint"]',
         done: function() { return has('paint'); }},
        {say: 'Pick orange so the bolt gets painted too.', cue: 'Pick orange',
         action: 'choose', want: 'ember',
         target: function() { var r = rows()[1] || rows()[0]; return r && r.querySelector('select'); },
         done: function() { return has('paint', function(s) { return s.colour === 'ember'; }); }},
        {say: 'Give the bot star eyes.', cue: 'Tap Eyes',
         target: '#bfPalette [data-add="eyes"]',
         done: function() { return has('eyes'); }},
        {say: 'Pick star eyes.', cue: 'Pick star eyes',
         action: 'choose', want: 'star',
         target: function() {
           var list = rows();
           for (var i = 0; i < list.length; i++) {
             if (/Eyes/.test(list[i].textContent)) return list[i].querySelector('select');
           }
           return null;
         },
         done: function() { return has('eyes', function(s) { return s.eyes === 'star'; }); }},
        {say: 'Add a heart sticker.', cue: 'Tap Sticker',
         target: '#bfPalette [data-add="sticker"]',
         done: function() { return has('sticker'); }},
        {say: 'Pick the heart.', cue: 'Pick heart',
         action: 'choose', want: 'heart',
         target: function() {
           var list = rows();
           for (var i = 0; i < list.length; i++) {
             if (/Sticker/.test(list[i].textContent)) return list[i].querySelector('select');
           }
           return null;
         },
         done: function() { return has('sticker', function(s) { return s.sticker === 'heart'; }); }},
        {say: 'Pack the bot in a box.', cue: 'Tap Pack in box',
         target: '#bfPalette [data-add="pack"]',
         done: function() { return has('pack'); }}
      ],
      run: {target: '#bfRunBtn', say: 'Press Run Belt and watch your star bot!', cue: 'Run the belt!'},
      next: {target: '#bfRunBtn', say: 'Great factory work! Next you start at Level 1.',
             badge: 'Level 1'}
    });
  }

  // Level 1 guided tutorial: Paint, pick orange, Run Belt.
  function mountTutorial() {
    var T = win.ThinkaTutorial;
    if (!T) return;
    function rows() { var el = $('bfProgram'); return el ? el.querySelectorAll(':scope > .bf-step') : []; }
    T.mount({
      id: 'botfactory',
      panel: '#bfPanel',
      panelHide: '.bf-order',
      panelQuiet: '#bfFeedback',
      active: function() { return !game.freeBuild && !game.intro && game.levelIdx === 0; },
      signature: function() { return JSON.stringify(game.program); },
      level: function() { return game.freeBuild || game.intro ? null : LEVELS[game.levelIdx].id; },
      goalPreview: {icon: 'paint', text: 'Goal: Paint one bot orange'},
      mechanics: MECHANICS,
      program: '#bfProgram',
      stage: '.bf-stage-wrap',
      levelNav: '#bfLevelDots',
      resetButtons: '#bfResetBtn, #bfClearBtn',
      runButton: '#bfRunBtn',
      steps: [
        {say: 'The Order Card wants an orange bot. Tap Paint.', cue: 'Tap Paint',
         target: '#bfPalette [data-add="paint"]',
         done: function() { var s = game.program[0]; return !!s && s.type === 'paint'; }},
        {say: 'Pick orange for this bot.', cue: 'Pick orange',
         action: 'choose', want: 'ember',
         target: function() { var r = rows()[0]; return r && r.querySelector('select'); },
         done: function() { var s = game.program[0]; return !!s && s.colour === 'ember'; }}
      ],
      detour: function() {
        var extra = T.firstExtra(game.program, ['paint']);
        if (extra >= 0) {
          return {say: 'This order only needs paint. Tap × to take that block away.',
                  target: function() { var r = rows()[extra]; return r && r.querySelector('.bf-step-rm'); }};
        }
        return null;
      },
      run: {target: '#bfRunBtn', say: 'Now press Run Belt to paint the bot!', cue: 'Run the belt!'},
      next: {target: function() { return win.document.querySelectorAll('#bfLevelDots button')[1]; },
             badge: 'Level 2', say: 'You did it! Order matched. Tap 2 for the next order.'}
    });
  }

  function loadIntro() {
    game.intro = true;
    game.freeBuild = false;
    game.levelIdx = 0;
    game.diffs = [];
    game.startedAt = Date.now();
    game.bots = [blankBot()];
    game.targets = [blankBot({colour: 'ember', bolts: 1, coatedBolts: 1, eyes: 'star', sticker: 'heart', box: 'standard'})];
    game.program = [];
    var saveBtn = $('bfSaveBotBtn');
    if (saveBtn) saveBtn.hidden = true;
    $('bfOrderKicker').textContent = 'Factory tour';
    $('bfOrderText').textContent = 'Build a star bot with a bolt, orange paint, star eyes, a heart sticker and a box.';
    if (win.ThinkaTutorial && win.ThinkaTutorial.missionLine) {
      win.ThinkaTutorial.missionLine('⭐', 'Build a star bot', {into: '#bfPanel', desc: '#bfOrderText', id: 'botfactory'});
    }
    setFeedback('Follow the hand and build the star bot.', '');
    renderDots();
    renderPalette();
    renderProgram();
    updateStats();
  }

  function loadLevel(idx, isFree) {
    if (win.ThinkaTutorial && win.ThinkaTutorial.cancelAutoAdvance) {
      win.ThinkaTutorial.cancelAutoAdvance();
      win.ThinkaTutorial.clearRunHighlights();
    }
    game.intro = false;
    game.freeBuild = !!isFree;
    game.levelIdx = isFree ? LEVELS.length - 1 : idx;
    game.diffs = [];
    game.startedAt = Date.now();
    var saveBtn = $('bfSaveBotBtn');
    if (saveBtn) saveBtn.hidden = !isFree;
    if (isFree) {
      game.bots = [blankBot()];
      game.targets = [];
      game.program = [
        {type: 'paint', colour: 'teal'},
        {type: 'bolt'},
        {type: 'eyes', eyes: 'star'},
        {type: 'sticker', sticker: 'heart'}
      ];
      $('bfOrderKicker').textContent = 'Free Build';
      $('bfOrderText').textContent = 'Make your own bot! Run the belt, then save it to My Bots.';
      if (win.ThinkaTutorial && win.ThinkaTutorial.missionLine) win.ThinkaTutorial.missionLine('🛠️', 'Build any bot you like', {into: '#bfPanel', desc: '#bfOrderText', id: 'botfactory'});
    } else {
      var lvl = LEVELS[idx];
      if (win.ThinkaTutorial && win.ThinkaTutorial.levelVisit) win.ThinkaTutorial.levelVisit(lvl.id);
      game.bots = lvl.inputs.map(function(b) { return Object.assign({}, b); });
      game.targets = lvl.targets.map(function(b) { return Object.assign({}, b); });
      game.program = lvl.preloaded ? JSON.parse(JSON.stringify(lvl.preloaded)) : [];
      $('bfOrderKicker').textContent = 'Level ' + lvl.id + ' · ' + (/[–-]/.test(String(lvl.grades)) ? 'Grades ' : 'Grade ') + lvl.grades + ' · ' + lvl.title;
      $('bfOrderText').textContent = lvl.goal;
      if (win.ThinkaTutorial && win.ThinkaTutorial.missionLine) win.ThinkaTutorial.missionLine(lvl.mission[0], lvl.mission[1], {into: '#bfPanel', desc: '#bfOrderText', id: 'botfactory'});
    }
    setFeedback('Look at the Order Card. Add blocks, then press Run Belt!', '');
    renderDots();
    renderPalette();
    renderProgram();
    updateStats();
  }

  function runBelt() {
    game.animating = true;
    game.armTimer = 900;
    if (game.intro) {
      var introLvl = {inputs: [blankBot()], targets: game.targets, par: 5};
      var ires = simulateLevel(introLvl, game.program);
      game.bots = ires.bots;
      game.diffs = ires.diffs;
      game.armActive = ires.trace.length ? ires.trace[ires.trace.length - 1].action : 'paint';
      if (ires.pass) {
        setFeedback('Your star bot is ready! Level 1 is next.', 'pass');
        if (win.ThinkaTutorial) win.ThinkaTutorial.win();
        if (win.ThinkaSfx && win.ThinkaSfx.win) win.ThinkaSfx.win();
        win.setTimeout(finishIntro, 1400);
      } else {
        setFeedback('Almost! Check the star bot on the Order Card.', 'retry');
        if (win.ThinkaSfx && win.ThinkaSfx.oops) win.ThinkaSfx.oops();
      }
      return ires;
    }
    if (game.freeBuild) {
      var fakeLvl = {inputs: [blankBot()], targets: [], par: 99};
      var fres = simulateLevel(fakeLvl, game.program);
      game.bots = fres.bots;
      game.diffs = [];
      setFeedback('Your custom bot rolled off the belt! Click Save to My Bots to keep it.', 'pass');
      if (win.ThinkaSfx && win.ThinkaSfx.win) win.ThinkaSfx.win();
      return fres;
    }
    var lvl = LEVELS[game.levelIdx];
    var res = simulateLevel(lvl, game.program);
    if (win.ThinkaTutorial && win.ThinkaTutorial.noteRun) win.ThinkaTutorial.noteRun(res.pass, lvl.id);
    game.bots = res.bots;
    game.diffs = res.diffs;
    game.armActive = res.trace.length ? res.trace[res.trace.length - 1].action : 'paint';
    if (res.pass) {
      var ms = Math.max(500, Date.now() - game.startedAt);
      saveProgress(lvl.id, res.stars, res.blocks, ms);
      renderDots();
      setFeedback('Order matched! ' + res.stars + ' star' + (res.stars > 1 ? 's' : '') + ' earned (' + res.blocks + ' blocks). Ready for the next order!', 'pass');
      if (win.ThinkaTutorial) win.ThinkaTutorial.win();
      if (win.ThinkaSfx && win.ThinkaSfx.win) win.ThinkaSfx.win();
    } else {
      var reason = res.ruleMissing || (res.diffs[0] ? ('Bot ' + (res.diffs[0].botIdx + 1) + ': ' + res.diffs[0].fields.join(', ') + '.') : 'Check the Order Card!');
      setFeedback('Almost there! ' + reason + ' Look for the purple bot on the belt.', 'retry');
      if (win.ThinkaSfx && win.ThinkaSfx.oops) win.ThinkaSfx.oops();
    }
    afterRun(lvl, res);
    return res;
  }

  function saveFreeBot() {
    try {
      var list = JSON.parse(win.localStorage.getItem('thinkaMyBots') || '[]');
      list.unshift({
        id: 'bot_' + Date.now(),
        savedAt: new Date().toISOString(),
        bot: game.bots[0] || blankBot()
      });
      if (list.length > 12) list = list.slice(0, 12);
      win.localStorage.setItem('thinkaMyBots', JSON.stringify(list));
      setFeedback('Saved to My Bots on your progress shelf! (' + list.length + ' saved)', 'pass');
      if (win.ThinkaSfx && win.ThinkaSfx.win) win.ThinkaSfx.win();
    } catch (e) {}
  }

  // -------------------------------------------------------------------------
  // Phaser 3 Canvas 2D Bot & Workshop Renderer
  // -------------------------------------------------------------------------
  function drawStar(g, cx, cy, r, fill) {
    g.fillStyle(fill, 1);
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 === 0 ? r : r * 0.45;
      var x = cx + Math.cos(ang) * rad;
      var y = cy + Math.sin(ang) * rad;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fillPath();
    g.lineStyle(Math.max(2, r * 0.18), 0x241C35, 1);
    g.strokePath();
  }

  function drawBot(g, cx, cy, bot, scale, highlightJac) {
    var s = scale || 1;
    var w = 108 * s, h = 96 * s;
    var bounce = Math.sin((game.beltPhase || 0) * 0.12) * 2 * s;

    if (bot.box && bot.box !== 'none') {
      var boxCol = bot.box === 'gold' ? 0xFFC233 : bot.box === 'teal' ? 0x1FA463 : 0xE0A15A;
      g.fillStyle(0x241C35, 0.12);
      g.fillRoundedRect(cx - w * 0.78, cy - h * 0.18, w * 1.56, h * 0.98, 14 * s);
      g.fillStyle(boxCol, 1);
      g.fillRoundedRect(cx - w * 0.74, cy - h * 0.22, w * 1.48, h * 0.92, 14 * s);
      g.lineStyle(4 * s, 0x241C35, 1);
      g.strokeRoundedRect(cx - w * 0.74, cy - h * 0.22, w * 1.48, h * 0.92, 14 * s);
      g.fillStyle(0xFFFFFF, 0.28);
      g.fillRoundedRect(cx - w * 0.62, cy - h * 0.12, w * 0.42, h * 0.18, 8 * s);
    }

    if (highlightJac) {
      g.fillStyle(0x8B6CF6, 0.28);
      g.fillRoundedRect(cx - w * 0.9, cy - h * 0.95, w * 1.8, h * 1.8, 20 * s);
      g.lineStyle(5 * s, 0x8B6CF6, 1);
      g.strokeRoundedRect(cx - w * 0.9, cy - h * 0.95, w * 1.8, h * 1.8, 20 * s);
    }

    cy += bounce;
    g.lineStyle(4 * s, 0x241C35, 1);
    g.lineBetween(cx, cy - h * 0.52, cx, cy - h * 0.74);
    g.fillStyle(0xFFC233, 1);
    g.fillCircle(cx, cy - h * 0.8, 9 * s);
    g.strokeCircle(cx, cy - h * 0.8, 9 * s);

    var bodyCol = COLOURS[bot.colour] || COLOURS.raw;
    g.fillStyle(0x241C35, 0.12);
    g.fillRoundedRect(cx - w / 2 + 3 * s, cy - h / 2 + 5 * s, w, h, 22 * s);
    g.fillStyle(bodyCol, 1);
    g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 22 * s);
    g.fillStyle(0xFFFFFF, 0.28);
    g.fillRoundedRect(cx - w * 0.34, cy - h * 0.4, w * 0.28, h * 0.16, 8 * s);
    g.lineStyle(4 * s, 0x241C35, 1);
    g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 22 * s);

    g.fillStyle(0xFFF6E6, 1);
    g.fillRoundedRect(cx - w * 0.34, cy - h * 0.22, w * 0.68, h * 0.42, 14 * s);
    g.lineStyle(3 * s, 0x241C35, 1);
    g.strokeRoundedRect(cx - w * 0.34, cy - h * 0.22, w * 0.68, h * 0.42, 14 * s);

    for (var b = 0; b < Math.min(3, bot.bolts || 0); b++) {
      var bx = cx - 28 * s + b * 28 * s;
      var by = cy + h * 0.32;
      var coated = b < (bot.coatedBolts || 0);
      g.fillStyle(coated ? bodyCol : 0xD9D3C7, 1);
      g.fillCircle(bx, by, 8 * s);
      g.lineStyle(2.5 * s, 0x241C35, 1);
      g.strokeCircle(bx, by, 8 * s);
      g.lineBetween(bx - 4 * s, by, bx + 4 * s, by);
    }

    var ey = cy - 4 * s;
    if (bot.eyes === 'star') {
      drawStar(g, cx - 16 * s, ey, 12 * s, 0xFFC233);
      drawStar(g, cx + 16 * s, ey, 12 * s, 0xFFC233);
    } else if (bot.eyes === 'sleepy') {
      g.lineStyle(4 * s, 0x241C35, 1);
      g.lineBetween(cx - 26 * s, ey, cx - 8 * s, ey);
      g.lineBetween(cx + 8 * s, ey, cx + 26 * s, ey);
    } else if (bot.eyes === 'happy') {
      g.fillStyle(0xFFFFFF, 1);
      g.fillCircle(cx - 16 * s, ey, 11 * s); g.fillCircle(cx + 16 * s, ey, 11 * s);
      g.lineStyle(2.5 * s, 0x241C35, 1);
      g.strokeCircle(cx - 16 * s, ey, 11 * s); g.strokeCircle(cx + 16 * s, ey, 11 * s);
      g.fillStyle(0x241C35, 1);
      g.fillCircle(cx - 16 * s, ey + 1 * s, 5 * s); g.fillCircle(cx + 16 * s, ey + 1 * s, 5 * s);
      g.fillStyle(0xFFFFFF, 1);
      g.fillCircle(cx - 14 * s, ey - 2 * s, 2 * s); g.fillCircle(cx + 18 * s, ey - 2 * s, 2 * s);
    } else {
      g.fillStyle(0xC9BBA6, 1);
      g.fillCircle(cx - 16 * s, ey, 8 * s); g.fillCircle(cx + 16 * s, ey, 8 * s);
    }

    g.lineStyle(3 * s, 0x241C35, 1);
    g.beginPath();
    g.arc(cx, cy + 12 * s, 10 * s, 0.15 * Math.PI, 0.85 * Math.PI, false);
    g.strokePath();

    if (bot.sticker && bot.sticker !== 'none') {
      var sy = cy + h * 0.18;
      if (bot.sticker === 'star') {
        drawStar(g, cx + w * 0.28, sy, 11 * s, 0xFFC233);
      } else if (bot.sticker === 'heart') {
        g.fillStyle(0xFF6FA3, 1);
        g.fillCircle(cx + w * 0.28 - 5 * s, sy - 2 * s, 6 * s);
        g.fillCircle(cx + w * 0.28 + 5 * s, sy - 2 * s, 6 * s);
        g.fillTriangle(cx + w * 0.28 - 11 * s, sy, cx + w * 0.28 + 11 * s, sy, cx + w * 0.28, sy + 12 * s);
      } else {
        g.fillStyle(0x3FA9F5, 1); g.fillCircle(cx + w * 0.28, sy, 10 * s);
        g.lineStyle(2.5 * s, 0x241C35, 1); g.strokeCircle(cx + w * 0.28, sy, 10 * s);
      }
    }
  }

  function drawStation(g, kind, sx, drop, phase) {
    var body = {paint: 0xFF6F5C, bolt: 0x3FA9F5, eyes: 0x8B6CF6, sticker: 0xFF6FA3, pack: 0x1FA463}[kind] || 0xFFC233;
    g.fillStyle(0x241C35, 0.12);
    g.fillRoundedRect(sx - 46, 448, 92, 78, 16);
    g.fillStyle(body, 1);
    g.fillRoundedRect(sx - 48, 440, 96, 78, 16);
    g.lineStyle(4, 0x241C35, 1);
    g.strokeRoundedRect(sx - 48, 440, 96, 78, 16);
    g.fillStyle(0xFFF8E8, 1);
    g.fillRoundedRect(sx - 34, 454, 68, 36, 10);
    if (kind === 'paint') {
      g.fillStyle(0xFFC233, 1);
      g.fillCircle(sx - 14, 472, 8);
      g.fillStyle(0x1FA463, 1);
      g.fillCircle(sx + 4, 472, 8);
      g.fillStyle(0xFF5A1F, 1);
      g.fillCircle(sx + 20, 472, 8);
      g.fillStyle(0x5B5170, 1);
      g.fillRoundedRect(sx - 8, 418 + drop, 16, 28, 6);
    } else if (kind === 'bolt') {
      g.fillStyle(0xD9D3C7, 1);
      g.fillCircle(sx, 472, 12);
      g.lineStyle(3, 0x241C35, 1);
      g.strokeCircle(sx, 472, 12);
      g.lineBetween(sx - 7, 472, sx + 7, 472);
    } else if (kind === 'eyes') {
      drawStar(g, sx - 12, 472, 10, 0xFFC233);
      drawStar(g, sx + 12, 472, 10, 0xFFC233);
    } else if (kind === 'sticker') {
      drawStar(g, sx, 472, 12, 0xFFC233);
    } else {
      g.fillStyle(0xE0A15A, 1);
      g.fillRoundedRect(sx - 16, 462, 32, 22, 6);
      g.lineStyle(3, 0x241C35, 1);
      g.strokeRoundedRect(sx - 16, 462, 32, 22, 6);
    }
    var bob = Math.sin(phase * 0.08 + sx) * 3;
    g.lineStyle(8, 0x5B5170, 1);
    g.lineBetween(sx, 384, sx, 430 + drop + bob);
    g.fillStyle(body, 1);
    g.fillRoundedRect(sx - 22, 424 + drop + bob, 44, 22, 8);
    g.lineStyle(3, 0x241C35, 1);
    g.strokeRoundedRect(sx - 22, 424 + drop + bob, 44, 22, 8);
  }

  function mountPhaser() {
    var parent = $('botFactoryPhaserStage');
    if (!parent || !win.ThinkaPhaser) return;
    win.ThinkaPhaser.load(function() {
      var scene = {
        key: 'BotFactoryScene',
        create: function() {
          this.g = this.add.graphics();
          this.orderLabel = this.add.text(56, 28, 'ORDER CARD', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '22px', fontStyle: 'bold', color: '#241C35'
          });
          this.beltLabel = this.add.text(56, 318, 'YOUR BOTS', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#241C35'
          });
          this.stationLabels = ['PAINT', 'BOLTS', 'EYES', 'STICKER', 'PACK'].map(function(txt, idx) {
            return this.add.text(210 + idx * 230, 528, txt, {
              fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
              fontSize: '16px', fontStyle: 'bold', color: '#241C35'
            }).setOrigin(0.5);
          }, this);
          game.ready = true;
        },
        update: function(_, delta) {
          game.beltPhase = (game.beltPhase || 0) + delta;
          if (game.animating) {
            game.beltOffset = (game.beltOffset + delta * 0.18) % 48;
            game.armTimer -= delta;
            if (game.armTimer <= 0) game.animating = false;
          } else {
            game.beltOffset = (game.beltOffset + delta * 0.05) % 48;
          }
          var g = this.g;
          g.clear();

          g.fillStyle(0xFFF8E8, 1); g.fillRect(0, 0, STAGE_W, STAGE_H);
          g.fillStyle(0xFFE8C8, 1); g.fillRect(0, 300, STAGE_W, STAGE_H - 300);
          g.fillStyle(0xF2EADB, 1);
          for (var wx = 24; wx < STAGE_W; wx += 56) g.fillCircle(wx, 28, 3);

          g.fillStyle(0xFFFFFF, 1); g.fillRoundedRect(28, 16, STAGE_W - 56, 268, 22);
          g.lineStyle(4, 0x241C35, 1); g.strokeRoundedRect(28, 16, STAGE_W - 56, 268, 22);
          g.fillStyle(0xFFC233, 1); g.fillRoundedRect(48, 8, 86, 22, 8);
          if (game.targets.length) {
            var tsp = Math.min(240, (STAGE_W - 180) / Math.max(1, game.targets.length));
            var tstart = STAGE_W / 2 - ((game.targets.length - 1) * tsp) / 2;
            var tScale = game.targets.length > 3 ? 0.92 : 1.28;
            game.targets.forEach(function(tb, idx) {
              drawBot(g, tstart + idx * tsp, 168, tb, tScale, false);
            });
          } else {
            g.fillStyle(0xFFF3CC, 1); g.fillRoundedRect(360, 105, 646, 110, 16);
            g.lineStyle(3, 0x241C35, 1); g.strokeRoundedRect(360, 105, 646, 110, 16);
          }

          g.fillStyle(0x241C35, 1); g.fillRect(36, 368, STAGE_W - 72, 16);
          var stations = ['paint', 'bolt', 'eyes', 'sticker', 'pack'];
          stations.forEach(function(st, i) {
            var sx = 210 + i * 230;
            var drop = (game.animating && game.armActive === st) ? 34 : 0;
            drawStation(g, st, sx, drop, game.beltPhase);
          });

          g.fillStyle(0x241C35, 1); g.fillRoundedRect(40, 628, STAGE_W - 80, 72, 28);
          g.fillStyle(0x3A2F5E, 1); g.fillRect(78, 644, STAGE_W - 156, 40);
          g.fillStyle(0xFFC233, 1);
          for (var tx = 88 + game.beltOffset; tx < STAGE_W - 100; tx += 48) {
            g.fillRoundedRect(tx, 652, 22, 24, 6);
          }
          g.fillStyle(0xFF6F5C, 1);
          g.fillCircle(78, 664, 18);
          g.fillCircle(STAGE_W - 78, 664, 18);
          g.lineStyle(4, 0x241C35, 1);
          g.strokeCircle(78, 664, 18);
          g.strokeCircle(STAGE_W - 78, 664, 18);

          var diffSet = {};
          game.diffs.forEach(function(d) { diffSet[d.botIdx] = true; });
          var bsp = Math.min(220, (STAGE_W - 220) / Math.max(1, game.bots.length));
          var bstart = STAGE_W / 2 - ((game.bots.length - 1) * bsp) / 2;
          game.bots.forEach(function(bot, idx) {
            drawBot(g, bstart + idx * bsp, 586, bot, 1.05, !!diffSet[idx]);
          });
        }
      };
      win.ThinkaPhaser.mount(parent, {width: STAGE_W, height: STAGE_H, scene: scene});
    }, function() {
      parent.innerHTML = '<div style="padding:32px;color:#241C35;font-weight:800;text-align:center;">This game needs a newer browser to show the workshop.</div>';
    });
  }

  function boot() {
    loadProgress();
    $('bfRunBtn').onclick = runBelt;
    $('bfSaveBotBtn').onclick = saveFreeBot;
    $('bfClearBtn').onclick = function() {
      game.program = [];
      renderProgram();
      setFeedback('All clear! Add new blocks to try again.', '');
    };
    // Three-step hints (Cycle 5): question, idea, small nudge. The old
    // "Hint" button that filled in the whole answer is gone.
    if (win.ThinkaTutorial && win.ThinkaTutorial.hintButton) {
      win.ThinkaTutorial.hintButton({button: '#bfHelpBtn', glowFor: chip,
        level: function() { return game.freeBuild ? 'free' : LEVELS[game.levelIdx].id; },
        hints: function() { return game.freeBuild ? [] : LEVELS[game.levelIdx].hints; },
        fallback: 'Mix any colours, eyes, bolts and stickers, then Save to My Bots!'});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (win.ThinkaTutorial && win.ThinkaTutorial.helpButton) {
      win.ThinkaTutorial.helpButton({near: '#bfHelpBtn',
        level: function() { return game.freeBuild ? 'free' : LEVELS[game.levelIdx].id; },
        hidden: function() { return game.freeBuild; },
        howTo: {title: 'How to play Bot Factory', steps: [
          {icon: '👆', text: 'Tap a block to add a step for the robot arm.'},
          {icon: '🔢', text: 'The arm does the steps in order, top to bottom.'},
          {icon: '▶️', text: 'Press Run Belt and check the Order Card!'}
        ]}});
    }
    $('bfResetBtn').onclick = function() {
      if (game.intro) loadIntro();
      else loadLevel(game.levelIdx, game.freeBuild);
    };
    $('bfSoundBtn').onclick = function() {
      if (win.ThinkaSfx && win.ThinkaSfx.toggleMute) {
        var muted = win.ThinkaSfx.toggleMute();
        $('bfSoundBtn').textContent = muted ? 'Sound: Off' : 'Sound: On';
      }
    };
    if (introWanted()) {
      loadIntro();
      mountIntro();
    } else {
      loadLevel(0, false);
      mountTutorial();
    }
    mountPhaser();
  }

  if (win.document.readyState === 'loading') {
    win.document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  return {
    LEVELS: LEVELS,
    blankBot: blankBot,
    simulateLevel: simulateLevel,
    verifyAllLevels: verifyAllLevels,
    loadLevel: loadLevel,
    setProgram: function(prog) {
      game.program = JSON.parse(JSON.stringify(prog || []));
      renderProgram();
    },
    runBelt: runBelt,
    saveFreeBot: saveFreeBot,
    getState: function() {
      return {
        ready: game.ready,
        levelId: game.freeBuild ? 0 : LEVELS[game.levelIdx].id,
        freeBuild: game.freeBuild,
        intro: !!game.intro,
        blockCount: countBlocks(game.program),
        diffCount: game.diffs.length,
        completedCount: Object.keys(game.progress).length
      };
    }
  };
}));
