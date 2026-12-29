/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Farm Bot — South African solar Farm Rover coding game (Grades 2–6).
 * Deterministic Karoo/Free State grid simulation with loops, sensors, solar battery, and functions.
 * 100% offline Phaser 3 Canvas 2D + ThinkaSynth audio.
 */
(function(root) {
  'use strict';

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  // Tile kinds:
  // 'track' (headland), 'empty' (needs plant), 'dry' (needs water),
  // 'wet' (already watered), 'ripe' (ready to harvest), 'young' (not ripe yet),
  // 'empty_dry' (needs plant + water), 'solar' (solar charging pad), 'solar_ripe' (solar pad + ripe crop)
  function makeGrid(rows, cols, fillFn) {
    var g = [];
    for (var y = 0; y < rows; y++) {
      var row = [];
      for (var x = 0; x < cols; x++) {
        row.push(fillFn(x, y));
      }
      g.push(row);
    }
    return g;
  }

  function cloneGrid(grid) {
    return grid.map(function(row) {
      return row.map(function(cell) { return Object.assign({}, cell); });
    });
  }

  function tile(opts) {
    return Object.assign({
      kind: 'track', crop: 'sunflower',
      needsPlant: false, planted: false,
      dry: false, watered: false,
      ripe: false, harvested: false,
      solar: false
    }, opts || {});
  }

  var LEVELS = [
    {
      id: 1,
      title: 'Plant Your First Plot',
      mission: ['🌻', 'Plant a seed on the soil'],
      desc: 'Move forward onto the Karoo soil and plant a sunflower seed.',
      hints: [
        'Where is the soil? What does the rover do there?',
        'A “Move forward” block takes the rover one square.',
        {say: 'Start with “Move forward”. What comes next?', glow: 'drive'}
      ],
      par: 2, rows: 1, cols: 3, startBat: 100,
      buildGrid: function() {
        return makeGrid(1, 3, function(x) {
          if (x === 1) return tile({ kind: 'plot', crop: 'sunflower', needsPlant: true });
          return tile({ kind: 'track' });
        });
      },
      solution: [{ type: 'drive' }, { type: 'plant' }]
    },
    {
      id: 2,
      title: 'Plant and Water',
      mission: ['💧', 'Plant a seed, then water it'],
      desc: 'This Free State soil is dry! Move forward, plant a sunflower seed, then water it.',
      hints: [
        'The soil is dry. What does a new seed need?',
        'There is a “Water crop” block for dry soil.',
        {say: 'Plant first, like Level 1. Then give it a drink.', glow: 'water'}
      ],
      par: 3, rows: 1, cols: 3, startBat: 100,
      buildGrid: function() {
        return makeGrid(1, 3, function(x) {
          if (x === 1) return tile({ kind: 'plot', crop: 'sunflower', needsPlant: true, dry: true });
          return tile({ kind: 'track' });
        });
      },
      solution: [{ type: 'drive' }, { type: 'plant' }, { type: 'water' }]
    },
    {
      id: 3,
      title: 'Sunflower Row',
      mission: ['🌻', 'Plant all 4 seeds'],
      desc: 'Plant all 4 patches in this row. Use “Repeat 4 times” so you only build the steps once!',
      hints: [
        'How many patches need a seed? What happens on each one?',
        'A Repeat block does the same steps again and again.',
        {say: 'Try the Repeat block. Which steps go inside?', glow: 'repeat'}
      ],
      par: 3, rows: 1, cols: 5, startBat: 100,
      buildGrid: function() {
        return makeGrid(1, 5, function(x) {
          if (x >= 1) return tile({ kind: 'plot', crop: 'sunflower', needsPlant: true });
          return tile({ kind: 'track' });
        });
      },
      solution: [{ type: 'repeat', count: 4, body: [{ type: 'drive' }, { type: 'plant' }] }]
    },
    {
      id: 4,
      title: 'Ripe Mealies',
      mission: ['🌽', 'Harvest all 5 mealies'],
      desc: 'All 5 golden mealies are ready! Harvest the whole row with “Repeat 5 times”.',
      hints: [
        'How many mealies are ripe? What does the rover do at each?',
        'Harvest picks a ripe crop. A Repeat saves building it 5 times.',
        {say: 'Inside the repeat, the rover moves first. What comes next?', glow: 'harvest'}
      ],
      par: 3, rows: 1, cols: 6, startBat: 100,
      buildGrid: function() {
        return makeGrid(1, 6, function(x) {
          if (x >= 1) return tile({ kind: 'plot', crop: 'mealie', ripe: true });
          return tile({ kind: 'track' });
        });
      },
      solution: [{ type: 'repeat', count: 5, body: [{ type: 'drive' }, { type: 'harvest' }] }]
    },
    {
      id: 5,
      title: 'Only Water Dry Soil',
      mission: ['💧', 'Water only the dry soil'],
      desc: 'Save Karoo water! Only water the dry patches with "If soil is dry → Water crop".',
      hints: [
        'Which patches look dry? Should the rover water all of them?',
        'An If block checks first, and only acts when the check is true.',
        {say: 'Try “If soil is dry” inside your repeat, after the rover moves.', glow: 'if_dry'}
      ],
      par: 3, rows: 1, cols: 6, startBat: 100,
      buildGrid: function() {
        var dryCols = [1, 3, 5];
        return makeGrid(1, 6, function(x) {
          if (x >= 1) return tile({ kind: 'plot', crop: 'rooibos', dry: dryCols.indexOf(x) !== -1 });
          return tile({ kind: 'track' });
        });
      },
      solution: [{ type: 'repeat', count: 5, body: [{ type: 'drive' }, { type: 'if_dry', action: 'water' }] }]
    },
    {
      id: 6,
      title: 'Harvest Only Ripe Crops',
      mission: ['🌽', 'Harvest only the ripe crops'],
      desc: 'Some rooibos and mealies are still too young. Use "If crop is ripe → Harvest" on all 5 patches.',
      hints: [
        'Which crops are ready to pick, and which are still young?',
        'An If block can check a crop before the rover picks it.',
        {say: 'Try “If crop is ripe” inside your repeat.', glow: 'if_ripe'}
      ],
      par: 3, rows: 1, cols: 6, startBat: 100,
      buildGrid: function() {
        var ripeCols = [1, 2, 4];
        return makeGrid(1, 6, function(x) {
          if (x >= 1) return tile({ kind: 'plot', crop: 'mealie', ripe: ripeCols.indexOf(x) !== -1 });
          return tile({ kind: 'track' });
        });
      },
      solution: [{ type: 'repeat', count: 5, body: [{ type: 'drive' }, { type: 'if_ripe', action: 'harvest' }] }]
    },
    {
      id: 7,
      title: 'Fix It: Too Short!',
      mission: ['🔧', 'Fix the repeat to plant 5'],
      desc: 'This repeat stops after 3 patches, so 2 sunflowers are not planted! Change it to repeat 5 times.',
      hints: [
        'How many patches are in this row? Count them.',
        'The steps inside the repeat are fine. Look at its number.',
        'Tap the number in the repeat and make it match the patches.'
      ],
      par: 3, rows: 1, cols: 6, startBat: 100,
      starter: [{ type: 'repeat', count: 3, body: [{ type: 'drive' }, { type: 'plant' }] }],
      buildGrid: function() {
        return makeGrid(1, 6, function(x) {
          if (x >= 1) return tile({ kind: 'plot', crop: 'sunflower', needsPlant: true });
          return tile({ kind: 'track' });
        });
      },
      solution: [{ type: 'repeat', count: 5, body: [{ type: 'drive' }, { type: 'plant' }] }]
    },
    {
      id: 8,
      title: 'Two Rows of Sunflowers',
      mission: ['🌻', 'Plant 2 rows of 4 seeds'],
      desc: 'Plant 2 rows of 4 patches! Use repeats, and "Go to next row" when a row is done.',
      hints: [
        'How many rows are there? How many patches in each row?',
        'A repeat can go inside another repeat: one for patches, one for rows.',
        {say: 'Build one row first. “Go to next row” takes the rover down.', glow: 'next_row'}
      ],
      par: 5, rows: 2, cols: 5, startBat: 100,
      buildGrid: function() {
        return makeGrid(2, 5, function(x) {
          if (x >= 1) return tile({ kind: 'plot', crop: 'sunflower', needsPlant: true });
          return tile({ kind: 'track' });
        });
      },
      solution: [
        { type: 'repeat', count: 2, body: [
          { type: 'repeat', count: 4, body: [{ type: 'drive' }, { type: 'plant' }] },
          { type: 'next_row' }
        ]}
      ]
    },
    {
      id: 9,
      title: 'Three Rows to Harvest',
      mission: ['🌽', 'Harvest all 12 mealies in 3 rows'],
      desc: 'Three full rows of ripe mealies! Put one repeat inside another to harvest all 12 patches.',
      hints: [
        'How many rows of mealies are there this time?',
        'It is like Two Rows of Sunflowers, but this time the rover harvests.',
        {say: 'The outside repeat counts the rows. How many rows?', glow: 'repeat'}
      ],
      par: 5, rows: 3, cols: 5, startBat: 100,
      buildGrid: function() {
        return makeGrid(3, 5, function(x) {
          if (x >= 1) return tile({ kind: 'plot', crop: 'mealie', ripe: true });
          return tile({ kind: 'track' });
        });
      },
      solution: [
        { type: 'repeat', count: 3, body: [
          { type: 'repeat', count: 4, body: [{ type: 'drive' }, { type: 'harvest' }] },
          { type: 'next_row' }
        ]}
      ]
    },
    {
      id: 10,
      title: 'Keep the Battery Charged',
      mission: ['🔋', 'Charge the battery and finish the row'],
      desc: 'The battery starts at 35%! Add "If battery is low → Charge battery" inside "Repeat 6 times" so the rover can finish.',
      hints: [
        'Watch the battery bar. Can the rover finish on 35%?',
        'An If block can check the battery on every patch.',
        {say: 'Inside the repeat, check if the battery is low.', glow: 'if_low'}
      ],
      par: 4, rows: 1, cols: 7, startBat: 35,
      buildGrid: function() {
        return makeGrid(1, 7, function(x) {
          if (x >= 1) return tile({ kind: 'plot', crop: 'rooibos', ripe: true, solar: x === 2 || x === 5 });
          return tile({ kind: 'track', solar: true });
        });
      },
      solution: [
        { type: 'repeat', count: 6, body: [
          { type: 'drive' },
          { type: 'if_low', action: 'recharge' },
          { type: 'if_ripe', action: 'harvest' }
        ]}
      ]
    },
    {
      id: 11,
      title: 'Teach the Rover: Tend a Whole Row',
      mission: ['🧩', 'Make a block that tends a row'],
      desc: 'Make your own "Tend a whole row" block that waters dry soil and harvests ripe crops on 4 patches. Then use it 3 times!',
      hints: [
        'What does the rover do on one row? How many rows are there?',
        'Make your own block once, then use it again for every row.',
        {say: 'Fill “Make Tend a whole row” first: 4 patches, with checks.', glow: 'define_tendRow'}
      ],
      par: 8, rows: 3, cols: 5, startBat: 100,
      buildGrid: function() {
        return makeGrid(3, 5, function(x, y) {
          if (x === 0) return tile({ kind: 'track', solar: true });
          var isDry = (x + y) % 2 === 0;
          var isRipe = (x + y) % 2 === 1;
          return tile({ kind: 'plot', crop: isRipe ? 'mealie' : 'rooibos', dry: isDry, ripe: isRipe });
        });
      },
      solution: [
        { type: 'define_tendRow', body: [
          { type: 'repeat', count: 4, body: [
            { type: 'drive' },
            { type: 'if_dry', action: 'water' },
            { type: 'if_ripe', action: 'harvest' }
          ]}
        ]},
        { type: 'repeat', count: 3, body: [
          { type: 'call_tendRow' },
          { type: 'next_row' }
        ]}
      ]
    },
    {
      id: 12,
      title: 'Master Karoo Harvest (4 × 4)',
      mission: ['🏆', 'Tend all 16 patches of the field'],
      desc: 'A big Karoo field: 4 rows of 4, some dry, some ripe, and a battery to watch! Use "Tend a whole row" and your If blocks. Try to use 9 blocks or fewer for 3 stars!',
      hints: [
        'How many rows are in this big field? What can run low?',
        'Your “Tend a whole row” block is back. It needs one more check.',
        {say: 'Add a battery check inside your row block.', glow: 'if_low'}
      ],
      par: 9, rows: 4, cols: 5, startBat: 50,
      buildGrid: function() {
        return makeGrid(4, 5, function(x, y) {
          if (x === 0) return tile({ kind: 'track', solar: true });
          var isDry = (x + y * 2) % 2 === 1;
          var isRipe = (x + y) % 2 === 0;
          var isSolar = (x === 2 && (y === 1 || y === 3));
          return tile({ kind: 'plot', crop: isRipe ? 'sunflower' : 'rooibos', dry: isDry, ripe: isRipe, solar: isSolar });
        });
      },
      solution: [
        { type: 'define_tendRow', body: [
          { type: 'repeat', count: 4, body: [
            { type: 'drive' },
            { type: 'if_low', action: 'recharge' },
            { type: 'if_dry', action: 'water' },
            { type: 'if_ripe', action: 'harvest' }
          ]}
        ]},
        { type: 'repeat', count: 4, body: [
          { type: 'call_tendRow' },
          { type: 'next_row' }
        ]}
      ]
    }
  ];

  function countBlocks(list) {
    var total = 0;
    for (var i = 0; i < (list || []).length; i++) {
      total++;
      if (list[i] && list[i].body) total += countBlocks(list[i].body);
    }
    return total;
  }

  function simulateLevel(level, blocks) {
    var grid = level.buildGrid();
    var rover = { x: 0, y: 0, dir: 0, battery: level.startBat }; // dir: 0=E, 1=S, 2=W, 3=N
    var trace = [{ x: 0, y: 0, dir: 0, battery: rover.battery, act: 'start' }];
    var tendRowBody = null;
    var mistakes = [];
    var steps = 0;
    var MAX_STEPS = 260;
    var ran = [];      // blocks in the order they ran (live highlight)
    var failAt = null; // the block running when the first mistake happened

    for (var d = 0; d < (blocks || []).length; d++) {
      if (blocks[d] && blocks[d].type === 'define_tendRow') {
        tendRowBody = blocks[d].body || [];
      }
    }

    function spend(cost) {
      if (rover.battery <= 0) {
        if (mistakes.indexOf('The battery ran flat! Add "If battery is low → Charge battery".') === -1) {
          mistakes.push('The battery ran flat! Add "If battery is low → Charge battery".');
        }
        return false;
      }
      rover.battery = clamp(rover.battery - cost, 0, 100);
      return true;
    }

    function doAct(act) {
      if (steps >= MAX_STEPS) return;
      steps++;
      var cell = grid[rover.y][rover.x];
      if (act === 'drive') {
        if (!spend(4)) return;
        var dx = rover.dir === 0 ? 1 : (rover.dir === 2 ? -1 : 0);
        var dy = rover.dir === 1 ? 1 : (rover.dir === 3 ? -1 : 0);
        var nx = rover.x + dx;
        var ny = rover.y + dy;
        if (nx >= 0 && nx < level.cols && ny >= 0 && ny < level.rows) {
          rover.x = nx; rover.y = ny;
        }
      } else if (act === 'left') {
        rover.dir = (rover.dir + 3) % 4;
      } else if (act === 'right') {
        rover.dir = (rover.dir + 1) % 4;
      } else if (act === 'next_row') {
        if (rover.y + 1 < level.rows) {
          if (!spend(4)) return;
          rover.y++;
          rover.x = 0;
          rover.dir = 0;
        }
      } else if (act === 'plant') {
        if (!spend(3)) return;
        if (cell.needsPlant) cell.planted = true;
      } else if (act === 'water') {
        if (!spend(3)) return;
        if (cell.dry) cell.watered = true;
        else if (cell.kind === 'plot') mistakes.push('You watered soil that was already wet! Use "If soil is dry".');
      } else if (act === 'harvest') {
        if (!spend(3)) return;
        if (cell.ripe) cell.harvested = true;
        else if (cell.kind === 'plot') mistakes.push('You picked a crop that was not ready! Use "If crop is ripe".');
      } else if (act === 'recharge') {
        rover.battery = clamp(rover.battery + (cell.solar ? 80 : 55), 0, 100);
      }
      trace.push({ x: rover.x, y: rover.y, dir: rover.dir, battery: rover.battery, act: act });
    }

    function runList(list, depth) {
      if (depth > 8 || steps >= MAX_STEPS) return;
      for (var i = 0; i < (list || []).length; i++) {
        var b = list[i];
        if (!b || b.type === 'define_tendRow') continue;
        ran.push(b);
        runOne(b, depth);
        if (!failAt && mistakes.length) failAt = b;
      }
    }

    function runOne(b, depth) {
      if (b.type === 'repeat') {
        var c = clamp(Number(b.count) || 1, 1, 12);
        for (var r = 0; r < c; r++) runList(b.body || [], depth + 1);
      } else if (b.type === 'call_tendRow') {
        if (tendRowBody) runList(tendRowBody, depth + 1);
      } else if (b.type === 'if_dry') {
        if (grid[rover.y][rover.x].dry && !grid[rover.y][rover.x].watered) doAct(b.action || 'water');
      } else if (b.type === 'if_ripe') {
        if (grid[rover.y][rover.x].ripe && !grid[rover.y][rover.x].harvested) doAct(b.action || 'harvest');
      } else if (b.type === 'if_low') {
        if (rover.battery <= 35) doAct(b.action || 'recharge');
      } else {
        doAct(b.type);
      }
    }

    runList(blocks || [], 0);

    var missed = 0;
    for (var y = 0; y < level.rows; y++) {
      for (var x = 0; x < level.cols; x++) {
        var t = grid[y][x];
        if (t.needsPlant && !t.planted) missed++;
        if (t.dry && !t.watered) missed++;
        if (t.ripe && !t.harvested) missed++;
      }
    }

    var pass = (blocks && blocks.length > 0 && missed === 0 && mistakes.length === 0);
    var blkCount = countBlocks(blocks);
    var bonusStar = pass && blkCount <= level.par;
    var reason = '';
    if (!pass) {
      if (mistakes.length) reason = mistakes[0];
      else if (missed > 0) reason = missed + (missed === 1 ? ' patch still needs care!' : ' patches still need care!') + ' Check your repeats and If blocks.';
      else reason = 'Add blocks and press Run Rover to tend the Karoo farm!';
    }
    return { pass: pass, bonusStar: bonusStar, blocks: blkCount, missed: missed, mistakes: mistakes, reason: reason, grid: grid, rover: rover, trace: trace, ran: ran, failAt: failAt };
  }

  function verifyAllLevels() {
    return LEVELS.map(function(lv) {
      var res = simulateLevel(lv, lv.solution);
      return { id: lv.id, title: lv.title, pass: res.pass, bonusStar: res.bonusStar, reason: res.reason };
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
  var LB_KEY = 'thinkaLeaderboard_farmbot';
  var REPORT_KEY = 'thinkaReport_farmbot';

  var state = {
    levelIdx: 0,
    blocks: [],
    targetContainer: null, // null = root, or array reference of a repeat/define_tendRow body
    grid: [],
    rover: { x: 0, y: 0, dir: 0, battery: 100 },
    wobble: 0,
    droplets: [],
    confetti: []
  };

  function $(id) { return document.getElementById(id); }

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function setFeedback(msg, cls) {
    var el = $('fbFeedback');
    if (!el) return;
    el.textContent = msg;
    el.className = 'fb-feedback' + (cls ? ' ' + cls : '');
  }

  function countDone() {
    var n = 0;
    try {
      for (var i = 1; i <= LEVELS.length; i++) {
        if (localStorage.getItem('farmbot' + i)) n++;
      }
    } catch (e) {}
    return n;
  }

  function saveProgress(id, bonus) {
    try {
      // Best so far: a later win with more blocks never lowers a '2' (bonus).
      if (bonus || localStorage.getItem('farmbot' + id) !== '2') localStorage.setItem('farmbot' + id, bonus ? '2' : '1');
      var done = countDone();
      var grade = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) ? ('Grade ' + ThinkaClass.session.grade) : 'Grade 4';
      var name = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.name) ? ThinkaClass.session.name : 'Farm Coder';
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
        app: 'Farm Bot',
        levelsDone: done,
        totalLevels: LEVELS.length,
        updatedAt: new Date().toISOString(),
        summary: 'Farm Bot: ' + done + '/' + LEVELS.length + ' Karoo solar farm missions completed.'
      }));
    } catch (e) {}
  }

  function renderLevels() {
    var box = $('fbLevels');
    if (!box) return;
    box.innerHTML = '';
    for (var i = 0; i < LEVELS.length; i++) {
      (function(idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var done = false;
        try { done = !!localStorage.getItem('farmbot' + LEVELS[idx].id); } catch (e) {}
        btn.className = 'fb-dot' + (state.levelIdx === idx ? ' active' : '') + (done ? ' done' : '');
        btn.textContent = String(LEVELS[idx].id);
        btn.title = 'Level ' + LEVELS[idx].id + ': ' + LEVELS[idx].title;
        btn.addEventListener('click', function() { selectLevel(idx); });
        box.appendChild(btn);
      })(i);
    }
  }

  var BLOCK_LABELS = {
    drive: 'Move forward', left: 'Turn left', right: 'Turn right', next_row: 'Go to next row',
    plant: 'Plant seed', water: 'Water crop', harvest: 'Harvest', recharge: 'Charge battery',
    call_tendRow: 'Tend a whole row'
  };

  function renderList(list, parentEl) {
    list.forEach(function(b, idx) {
      var wrap = document.createElement('div');
      var cls = (b.type === 'drive' || b.type === 'left' || b.type === 'right' || b.type === 'next_row') ? 'move' :
                (b.type === 'plant' || b.type === 'water' || b.type === 'harvest' || b.type === 'recharge') ? 'farm' :
                (b.type === 'define_tendRow' || b.type === 'call_tendRow') ? 'fn' : 'ctrl';
      wrap.className = 'fb-block fb-block--' + cls;
      if (root.ThinkaTutorial && root.ThinkaTutorial.tagRow) root.ThinkaTutorial.tagRow(wrap, b);

      var row = document.createElement('div');
      row.className = 'fb-block-row';

      if (b.type === 'repeat') {
        row.appendChild(document.createTextNode('Repeat'));
        var inp = document.createElement('input');
        inp.type = 'number'; inp.min = '1'; inp.max = '12'; inp.value = String(b.count || 2);
        inp.addEventListener('change', function() { b.count = clamp(Number(inp.value) || 1, 1, 12); });
        row.appendChild(inp);
        row.appendChild(document.createTextNode('times'));
        var tgt = document.createElement('button');
        tgt.type = 'button';
        tgt.className = 'fb-target-btn' + (state.targetContainer === b.body ? ' is-active' : '');
        tgt.textContent = state.targetContainer === b.body ? 'Adding inside ✓' : '+ Add inside';
        tgt.addEventListener('click', function() {
          state.targetContainer = (state.targetContainer === b.body) ? null : b.body;
          renderWorkspace();
        });
        row.appendChild(tgt);
      } else if (b.type === 'define_tendRow') {
        row.appendChild(document.createTextNode('Make “Tend a whole row”:'));
        var ftgt = document.createElement('button');
        ftgt.type = 'button';
        ftgt.className = 'fb-target-btn' + (state.targetContainer === b.body ? ' is-active' : '');
        ftgt.textContent = state.targetContainer === b.body ? 'Adding inside ✓' : '+ Add inside';
        ftgt.addEventListener('click', function() {
          state.targetContainer = (state.targetContainer === b.body) ? null : b.body;
          renderWorkspace();
        });
        row.appendChild(ftgt);
      } else if (b.type === 'if_dry' || b.type === 'if_ripe' || b.type === 'if_low') {
        var lbl = b.type === 'if_dry' ? 'If soil is dry →' : (b.type === 'if_ripe' ? 'If crop is ripe →' : 'If battery is low →');
        row.appendChild(document.createTextNode(lbl));
        var sel = document.createElement('select');
        ['water', 'harvest', 'plant', 'recharge'].forEach(function(optVal) {
          var o = document.createElement('option');
          o.value = optVal; o.textContent = BLOCK_LABELS[optVal];
          if ((b.action || 'water') === optVal) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', function() { b.action = sel.value; });
        row.appendChild(sel);
      } else {
        row.appendChild(document.createTextNode(BLOCK_LABELS[b.type] || b.type));
      }

      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'fb-rm'; rm.textContent = '×';
      rm.addEventListener('click', function() {
        if (b.body && state.targetContainer === b.body) state.targetContainer = null;
        list.splice(idx, 1);
        renderWorkspace();
      });
      row.appendChild(rm);
      wrap.appendChild(row);

      if (b.body) {
        var nested = document.createElement('div');
        nested.className = 'fb-nested';
        if (!b.body.length) {
          var hint = document.createElement('span');
          hint.style.color = '#6B617A'; hint.style.fontSize = '14px'; hint.style.fontWeight = '700';
          hint.textContent = '(click "+ Add inside" then pick blocks)';
          nested.appendChild(hint);
        } else {
          renderList(b.body, nested);
        }
        wrap.appendChild(nested);
      }
      parentEl.appendChild(wrap);
    });
  }

  function renderWorkspace() {
    if (window.ThinkaBlocks && !renderWorkspace._tbWired) {
      renderWorkspace._tbWired = true;
      window.ThinkaBlocks.register({ palette: "#fbPalette", program: "#fbWorkspace", getList: function() { return state.blocks; }, render: renderWorkspace });
    }
    var ws = $('fbWorkspace');
    if (!ws) return;
    ws.innerHTML = '';
    if (!state.blocks.length) {
      var emp = document.createElement('div');
      emp.className = 'fb-empty tt-empty';
      emp.textContent = 'Tap a block above to add Step 1 for your Farm Rover.';
      ws.appendChild(emp);
      if (root.ThinkaTutorial) root.ThinkaTutorial.update();
      return;
    }
    renderList(state.blocks, ws);
    if (root.ThinkaTutorial) {
      root.ThinkaTutorial.numberRows(ws, ':scope > .fb-block-row');
      root.ThinkaTutorial.update();
    }
  }

  // "New block!" / "New rule!" explainers (matches PALETTE_BY_LEVEL below).
  var MOVE = '#14B8A6', FARM = '#1FA463', CTRL = '#FFC233', FN = '#8B6CF6';
  function chip(k) { return '#fbPalette [data-add="' + k + '"]'; }
  var MECHANICS = {
    2: {badge: 'New block!', icon: 'drop', title: 'Water crop',
        diagram: [{b: 'Plant seed', c: FARM}, '→', {b: 'Water crop', c: FARM}, '=', {i: 'plant'}, 'dry soil gets a drink!'],
        target: chip('water'), tip: 'Tap “Water crop”!'},
    3: {badge: 'New block!', icon: 'repeat', title: 'Repeat times',
        diagram: [{b: 'Repeat 4', c: CTRL}, '[', {b: 'Move forward', c: MOVE}, {b: 'Plant seed', c: FARM}, ']', '= plants 4 patches!'],
        target: chip('repeat'), tip: 'Tap “Repeat times” first!'},
    4: {badge: 'New block!', icon: 'harvest', title: 'Harvest',
        diagram: [{b: 'Repeat 5', c: CTRL}, '[', {b: 'Move forward', c: MOVE}, {b: 'Harvest', c: FARM}, ']', '= 5 mealies picked!'],
        target: chip('harvest'), tip: 'Tap “Harvest”!'},
    5: {badge: 'New block!', icon: 'drop', title: 'If soil is dry',
        diagram: [{b: 'If soil is dry → Water crop', c: CTRL}, '=', 'dry soil: water', 'wet soil: skip'],
        target: chip('if_dry'), tip: 'Tap “If soil is dry”!'},
    6: {badge: 'New block!', icon: 'harvest', title: 'If crop is ripe',
        diagram: [{b: 'If crop is ripe → Harvest', c: CTRL}, '=', 'ripe: pick it', 'young: leave it'],
        target: chip('if_ripe'), tip: 'Tap “If crop is ripe”!'},
    7: {badge: 'New rule!', icon: 'repeat', title: 'Fix It: the repeat is too short',
        diagram: [{b: 'Repeat 3', c: CTRL}, '= 3 patches', '→', {b: 'Repeat 5', c: CTRL}, '= all 5 patches!'],
        target: '#fbWorkspace .fb-block input', tip: 'Change 3 to 5 here!'},
    8: {badge: 'New block!', icon: 'turn', title: 'Go to next row',
        diagram: ['end of a row', '→', {b: 'Go to next row', c: MOVE}, '=', 'start the next row!'],
        target: chip('next_row'), tip: 'Tap “Go to next row”!'},
    10: {badge: 'New block!', icon: 'battery', title: 'If battery is low',
        diagram: [{b: 'If battery is low → Charge', c: CTRL}, '=', {i: 'battery'}, 'never runs flat!'],
        target: chip('if_low'), tip: 'Tap “If battery is low”!'},
    11: {badge: 'New block!', icon: 'fn', title: 'Teach the rover',
        diagram: [{b: 'Make “Tend a whole row”', c: FN}, '→', {b: 'Tend a whole row', c: FN}, '× 3'],
        target: chip('define_tendRow') + ', ' + chip('call_tendRow'), tip: 'Make “Tend a whole row” first!'}
  };

  function nudgeFor(lv, res) {
    var m = res.mistakes[0] || '';
    if (/battery ran flat/.test(m)) {
      return {message: 'The battery ran flat before the job was done.',
              tip: 'Add “If battery is low → Charge battery” inside your repeat.'};
    }
    if (/already wet/.test(m)) {
      return {message: 'The rover watered soil that was already wet.',
              tip: 'Swap “Water crop” for “If soil is dry → Water crop”.'};
    }
    if (/not ready/.test(m)) {
      return {message: 'The rover picked a crop that was not ready yet.',
              tip: 'Swap “Harvest” for “If crop is ripe → Harvest”.'};
    }
    var plant = 0, water = 0, pick = 0;
    res.grid.forEach(function(row) {
      row.forEach(function(t) {
        if (t.needsPlant && !t.planted) plant++;
        if (t.dry && !t.watered) water++;
        if (t.ripe && !t.harvested) pick++;
      });
    });
    var job = plant ? plant + (plant === 1 ? ' patch still needs a seed' : ' patches still need seeds') :
        water ? water + (water === 1 ? ' dry patch still needs water' : ' dry patches still need water') :
        pick + (pick === 1 ? ' ripe crop is still waiting' : ' ripe crops are still waiting');
    var hasRepeat = /"repeat"/.test(JSON.stringify(state.blocks));
    return {message: 'Your rover stopped, but ' + job + '.',
            tip: hasRepeat ? 'Make the repeat number bigger so the rover reaches every patch.' :
              'Add 1 more “Move forward”, then the farm block for that patch.'};
  }

  function afterRun(lv, res) {
    var T = root.ThinkaTutorial;
    if (!T || !T.playRun) return;
    var idx = state.levelIdx;
    var last = idx >= LEVELS.length - 1;
    T.playRun({
      container: '#fbWorkspace', steps: res.ran, pass: res.pass, failAt: res.failAt,
      nudge: res.pass ? null : nudgeFor(lv, res),
      onDone: function() {
        if (!res.pass || state.levelIdx !== idx) return;
        T.showWinAutoAdvance({
          level: lv.id, nextLevel: last ? null : LEVELS[idx + 1].id, isFinal: last,
          blocks: res.blocks, par: lv.par, app: 'farmbot',
          cheer: last ? 'You beat every level! The Karoo farm is happy.' : 'Lekker! You solved Level ' + lv.id + '!',
          onNext: function() { selectLevel(idx + 1); }
        });
      }
    });
  }

  // Level 1 guided tutorial: Move forward, Plant seed, Run.
  function mountTutorial() {
    var T = root.ThinkaTutorial;
    if (!T) return;
    function rows() { var ws = $('fbWorkspace'); return ws ? ws.querySelectorAll(':scope > .fb-block') : []; }
    function at(i, type) { var b = state.blocks[i]; return !!b && b.type === type; }
    T.mount({
      id: 'farmbot',
      panel: '#fbPanel',
      panelHide: '.fb-goal',
      nextButton: '#fbNextBtn',
      panelQuiet: '#fbFeedback',
      active: function() { return state.levelIdx === 0; },
      signature: function() { return JSON.stringify(state.blocks); },
      level: function() { return LEVELS[state.levelIdx].id; },
      goalPreview: {icon: 'plant', text: 'Goal: Plant a seed on the soil'},
      mechanics: MECHANICS,
      program: '#fbWorkspace',
      stage: '.fb-stage-wrap',
      levelNav: '#fbLevels',
      resetButtons: '#fbResetBtn, #fbClearBtn',
      runButton: '#fbRunBtn',
      steps: [
        {say: 'The soil is one square ahead. Tap “Move forward”.', cue: 'Drive to the soil',
         target: '#fbPalette [data-add="drive"]',
         done: function() { return at(0, 'drive'); }},
        {say: 'Now the rover is on the soil. Tap “Plant seed”.', cue: 'Now plant a seed',
         target: '#fbPalette [data-add="plant"]',
         done: function() { return at(1, 'plant'); }}
      ],
      detour: function() {
        var extra = T.firstExtra(state.blocks, ['drive', 'plant']);
        if (extra < 0) return null;
        return {say: 'Oops! That block is not needed here. Tap × to take it away.',
                target: function() { var r = rows()[extra]; return r && r.querySelector('.fb-rm'); }};
      },
      run: {target: '#fbRunBtn', say: 'Awesome! Now press Run Rover to watch it plant!', cue: 'Run it and watch it plant!'},
      next: {target: '#fbNextBtn', place: 'right', say: '🎉 You did it! A sunflower is planted. Tap Next Level when you are ready.'}
    });
  }

  function addBlock(kind) {
    var dest = state.targetContainer || state.blocks;
    if (kind === 'repeat') {
      var nb = { type: 'repeat', count: 4, body: [] };
      dest.push(nb);
      state.targetContainer = nb.body;
    } else if (kind === 'define_tendRow') {
      var fn = { type: 'define_tendRow', body: [] };
      state.blocks.push(fn);
      state.targetContainer = fn.body;
    } else if (kind === 'if_dry') {
      dest.push({ type: 'if_dry', action: 'water' });
    } else if (kind === 'if_ripe') {
      dest.push({ type: 'if_ripe', action: 'harvest' });
    } else if (kind === 'if_low') {
      dest.push({ type: 'if_low', action: 'recharge' });
    } else {
      dest.push({ type: kind });
    }
    renderWorkspace();
  }

  
  var PALETTE_BY_LEVEL = {"1":["drive","plant"],"2":["drive","plant","water"],"3":["drive","plant","water","repeat"],"4":["drive","plant","water","harvest","repeat"],"5":["drive","plant","water","harvest","repeat","if_dry"],"6":["drive","plant","water","harvest","repeat","if_dry","if_ripe"],"7":["drive","plant","water","harvest","repeat","if_dry","if_ripe"],"8":["drive","left","right","next_row","plant","water","harvest","repeat","if_dry","if_ripe"],"9":["drive","left","right","next_row","plant","water","harvest","repeat","if_dry","if_ripe"],"10":["drive","left","right","next_row","plant","water","harvest","recharge","repeat","if_dry","if_ripe","if_low"],"11":null,"12":null};
  function updatePaletteForLevel(levelId) {
    var pal = $('fbPalette');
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
    state.levelIdx = clamp(idx, 0, LEVELS.length - 1);
    var lv = LEVELS[state.levelIdx];
    if (root.ThinkaTutorial && root.ThinkaTutorial.levelVisit) root.ThinkaTutorial.levelVisit(lv.id);
    state.blocks = deepClone(lv.starter || []);
    state.targetContainer = null;
    state.grid = lv.buildGrid();
    state.rover = { x: 0, y: 0, dir: 0, battery: lv.startBat };
    state.wobble = 0;
    if ($('fbNextBtn')) $('fbNextBtn').hidden = true;
    if ($('fbLevelTitle')) $('fbLevelTitle').textContent = 'Level ' + lv.id + ' · ' + lv.title;
    if ($('fbLevelDesc')) $('fbLevelDesc').textContent = lv.desc;
    if (root.ThinkaTutorial && root.ThinkaTutorial.missionLine) root.ThinkaTutorial.missionLine(lv.mission[0], lv.mission[1], {into: '#fbPanel', desc: '#fbLevelDesc', id: 'farmbot'});
    if ($('fbPar')) $('fbPar').textContent = 'Target: ' + lv.par + ' blocks';
    updatePaletteForLevel(lv.id);
    renderLevels();
    renderWorkspace();
    setFeedback('Add blocks to help your Farm Rover, then press Run Rover!', '');
  }

  function runProgram() {
    var lv = LEVELS[state.levelIdx];
    var res = simulateLevel(lv, state.blocks);
    if (root.ThinkaTutorial && root.ThinkaTutorial.noteRun) root.ThinkaTutorial.noteRun(res.pass, lv.id);
    state.grid = res.grid;
    state.rover = res.rover;
    if (res.pass) {
      saveProgress(lv.id, res.bonusStar);
      renderLevels();
      for (var i = 0; i < 18; i++) {
        state.confetti.push({ x: 300 + Math.random() * 760, y: 200 + Math.random() * 140, vx: (Math.random() - 0.5) * 4, vy: -2 - Math.random() * 3, life: 1, col: [0xFFC233, 0x1FA463, 0xFF5A1F, 0x14B8A6][i % 4] });
      }
      if (root.ThinkaSynth) root.ThinkaSynth.soccerCheer();
      setFeedback('Lekker! Level ' + lv.id + ' done, the farm is happy!', 'pass');
      if ($('fbNextBtn') && state.levelIdx < LEVELS.length - 1) $('fbNextBtn').hidden = false;
      if (root.ThinkaTutorial) root.ThinkaTutorial.win();
    } else {
      state.wobble = 24;
      if (root.ThinkaSynth) root.ThinkaSynth.soccerBounce();
      setFeedback(res.reason, 'retry');
    }
    afterRun(lv, res);
    return res;
  }

  function mountStage() {
    var container = $('fbStage');
    if (!container || !root.ThinkaPhaser) return;
    root.ThinkaPhaser.load(function(Phaser) {
      if (!Phaser) {
        container.innerHTML = '<div class="fb-fallback">This game needs a newer browser.</div>';
        return;
      }
      var scene = {
        key: 'FarmBotScene',
        create: function() {
          this.g = this.add.graphics();
          this.t = 0;
          this.titleTxt = this.add.text(36, 18, 'KAROO SOLAR FARM · FARM BOT', {
            fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
            fontSize: '24px', fontStyle: 'bold', color: '#241C35'
          });
          this.batTxt = this.add.text(1330, 20, 'Solar Battery: 100%', {
            fontFamily: '"Andika", system-ui, sans-serif',
            fontSize: '20px', fontStyle: 'bold', color: '#241C35'
          }).setOrigin(1, 0);
        },
        update: function() {
          this.t += 0.05;
          var g = this.g;
          var lv = LEVELS[state.levelIdx];
          g.clear();

          // Warm Karoo sky & koppie horizon
          g.fillStyle(0xFBF6EC, 1);
          g.fillRect(0, 0, 1366, 768);
          g.fillStyle(0xFFE7B8, 1);
          g.fillRect(0, 0, 1366, 195);
          // Karoo koppie silhouettes
          g.fillStyle(0xE0A86F, 1);
          g.fillTriangle(120, 195, 290, 118, 460, 195);
          g.fillTriangle(860, 195, 1080, 110, 1310, 195);
          // Sun
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(780, 106, 36);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeCircle(780, 106, 36);
          // Farm ground
          g.fillStyle(0xF3E6CE, 1);
          g.fillRect(0, 195, 1366, 573);
          g.lineStyle(4, 0x241C35, 1);
          g.lineBetween(0, 195, 1366, 195);

          // Battery bar
          var bat = clamp(state.rover.battery, 0, 100);
          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(1020, 52, 310, 22, 8);
          g.fillStyle(bat <= 35 ? 0x8B6CF6 : 0x1FA463, 1);
          g.fillRoundedRect(1024, 56, Math.max(8, Math.round(302 * bat / 100)), 14, 5);
          g.lineStyle(2.5, 0x241C35, 1);
          g.strokeRoundedRect(1020, 52, 310, 22, 8);
          this.batTxt.setText('Solar Battery: ' + bat + '%');

          // Compute centered grid layout
          var maxW = 1140, maxH = 480;
          var cellSize = Math.min(Math.floor(maxW / lv.cols), Math.floor(maxH / lv.rows), 140);
          var gridW = cellSize * lv.cols;
          var gridH = cellSize * lv.rows;
          var ox = Math.floor((1366 - gridW) / 2);
          var oy = Math.floor(225 + (510 - gridH) / 2);

          for (var y = 0; y < lv.rows; y++) {
            for (var x = 0; x < lv.cols; x++) {
              var cell = state.grid[y][x];
              var cx = ox + x * cellSize;
              var cy = oy + y * cellSize;
              var bg = cell.kind === 'track' ? 0xE6D8C3 :
                       (cell.dry && !cell.watered) ? 0xD99A5B :
                       cell.watered ? 0x8B6B4A : 0xB87D4B;
              g.fillStyle(bg, 1);
              g.fillRoundedRect(cx + 5, cy + 5, cellSize - 10, cellSize - 10, 14);
              g.lineStyle(3, 0x241C35, 1);
              g.strokeRoundedRect(cx + 5, cy + 5, cellSize - 10, cellSize - 10, 14);

              // Solar pad
              if (cell.solar) {
                g.fillStyle(0x14B8A6, 0.9);
                g.fillRoundedRect(cx + 14, cy + 14, cellSize - 28, 22, 6);
                g.lineStyle(2, 0x241C35, 1);
                g.strokeRoundedRect(cx + 14, cy + 14, cellSize - 28, 22, 6);
              }

              // Dry soil crack lines
              if (cell.dry && !cell.watered) {
                g.lineStyle(2, 0x8B5A2B, 0.8);
                g.lineBetween(cx + 22, cy + cellSize - 22, cx + 44, cy + cellSize - 34);
                g.lineBetween(cx + 44, cy + cellSize - 34, cx + 66, cy + cellSize - 20);
              }

              // Sprinkler water glint
              if (cell.watered) {
                g.fillStyle(0x14B8A6, 0.85);
                g.fillCircle(cx + cellSize - 24, cy + 24, 7);
                g.fillCircle(cx + cellSize - 38, cy + 32, 5);
              }

              // Crops (sunflower / mealie / rooibos)
              var mx = cx + cellSize / 2;
              var my = cy + cellSize / 2 + 6;
              if (cell.planted) {
                g.lineStyle(5, 0x1FA463, 1);
                g.lineBetween(mx, my + 24, mx, my - 10);
                g.fillStyle(0xFFC233, 1);
                g.fillCircle(mx, my - 14, 15);
                g.lineStyle(2.5, 0x241C35, 1);
                g.strokeCircle(mx, my - 14, 15);
                g.fillStyle(0x241C35, 1);
                g.fillCircle(mx, my - 14, 6);
              } else if (cell.needsPlant) {
                g.fillStyle(0x6B4A2B, 0.55);
                g.fillCircle(mx, my + 6, 9);
              } else if (cell.ripe && !cell.harvested) {
                // Ripe golden mealie / sunflower
                g.lineStyle(5, 0x1FA463, 1);
                g.lineBetween(mx, my + 24, mx, my - 8);
                g.fillStyle(0xFFC233, 1);
                g.fillRoundedRect(mx - 12, my - 26, 24, 34, 10);
                g.lineStyle(2.5, 0x241C35, 1);
                g.strokeRoundedRect(mx - 12, my - 26, 24, 34, 10);
              } else if (cell.harvested) {
                // Harvested golden basket star
                g.fillStyle(0x1FA463, 0.85);
                g.fillCircle(mx, my + 8, 12);
                g.lineStyle(2.5, 0x241C35, 1);
                g.strokeCircle(mx, my + 8, 12);
              } else if (cell.kind === 'plot') {
                // Young green sprout
                g.lineStyle(4, 0x1FA463, 1);
                g.lineBetween(mx, my + 20, mx, my);
                g.fillStyle(0x1FA463, 1);
                g.fillEllipse(mx - 10, my + 2, 16, 8);
                g.fillEllipse(mx + 10, my + 2, 16, 8);
              }
            }
          }

          // Draw Solar Farm Rover
          if (state.wobble > 0) state.wobble--;
          var wob = state.wobble > 0 ? Math.sin(state.wobble * 1.1) * 9 : 0;
          var rx = ox + state.rover.x * cellSize + cellSize / 2 + wob;
          var ry = oy + state.rover.y * cellSize + cellSize / 2;
          var rScale = Math.min(1, cellSize / 120);

          g.fillStyle(0x241C35, 1);
          g.fillCircle(rx - 22 * rScale, ry + 20 * rScale, 12 * rScale);
          g.fillCircle(rx + 22 * rScale, ry + 20 * rScale, 12 * rScale);
          g.fillStyle(0x1FA463, 1);
          g.fillRoundedRect(rx - 32 * rScale, ry - 14 * rScale, 64 * rScale, 34 * rScale, 10 * rScale);
          g.lineStyle(3, 0x241C35, 1);
          g.strokeRoundedRect(rx - 32 * rScale, ry - 14 * rScale, 64 * rScale, 34 * rScale, 10 * rScale);
          // Roof solar panel
          g.fillStyle(0x14B8A6, 1);
          g.fillRoundedRect(rx - 26 * rScale, ry - 30 * rScale, 52 * rScale, 14 * rScale, 5 * rScale);
          g.strokeRoundedRect(rx - 26 * rScale, ry - 30 * rScale, 52 * rScale, 14 * rScale, 5 * rScale);
          // Headlight / visor
          g.fillStyle(0xFFC233, 1);
          g.fillCircle(rx + 20 * rScale, ry + 1 * rScale, 7 * rScale);
          g.strokeCircle(rx + 20 * rScale, ry + 1 * rScale, 7 * rScale);

          // Confetti
          for (var c = state.confetti.length - 1; c >= 0; c--) {
            var p = state.confetti[c];
            p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.018;
            if (p.life <= 0) state.confetti.splice(c, 1);
            else {
              g.fillStyle(p.col, p.life);
              g.fillRect(p.x, p.y, 10, 10);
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
    var pal = $('fbPalette');
    if (pal) {
      pal.addEventListener('click', function(ev) {
        var btn = ev.target.closest('[data-add]');
        if (!btn) return;
        addBlock(btn.getAttribute('data-add'));
      });
    }
    if ($('fbRunBtn')) $('fbRunBtn').addEventListener('click', runProgram);
    if ($('fbResetBtn')) $('fbResetBtn').addEventListener('click', function() { selectLevel(state.levelIdx); });
    if ($('fbClearBtn')) $('fbClearBtn').addEventListener('click', function() {
      state.blocks = [];
      state.targetContainer = null;
      renderWorkspace();
    });
    if ($('fbNextBtn')) $('fbNextBtn').addEventListener('click', function() { selectLevel(state.levelIdx + 1); });
    if ($('fbHintBtn') && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      // Three-step hints (Cycle 5): question, idea, small nudge; never the answer.
      root.ThinkaTutorial.hintButton({button: '#fbHintBtn', glowFor: chip,
        level: function() { return LEVELS[state.levelIdx].id; },
        hints: function() { return LEVELS[state.levelIdx].hints; }});
    }
    // "?" Show me how again (Cycle 6): the level's tutorial or New block! card again.
    if (root.ThinkaTutorial && root.ThinkaTutorial.helpButton) {
      root.ThinkaTutorial.helpButton({near: '#fbHintBtn',
        level: function() { return LEVELS[state.levelIdx].id; },
        howTo: {title: 'How to play Farm Bot', steps: [
          {icon: '👆', text: 'Tap a block to add it to your program.'},
          {icon: '🔢', text: 'The rover does the blocks in order, top to bottom.'},
          {icon: '▶️', text: 'Press Run Rover and watch the farm grow!'}
        ]}});
    }
  }

  root.ThinkaFarmBot = {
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
