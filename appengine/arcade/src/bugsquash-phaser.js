/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Bug Squash — Phaser 3 Arcade game (replaces Fill Jars in arcade.html).
 *
 * Glowing purple code bugs crawl onto mini block/code snippets. Students tap
 * the broken piece to squash the bug with juicy particles and combo streaks.
 * Automatically tiered by the signed-in student's grade (with ?grade=N
 * override for preview/testing):
 *   - Grades 1–3 (junior): visual block & sequence bugs
 *   - Grades 4–6 (middle): loop, logic & order bugs
 *   - Grades 7–9 (senior): short real code & logic bugs
 *
 * Loaded via <script src="arcade/src/bugsquash-phaser.js"> (never Closure).
 * Exposed on window['ThinkaBugSquashPhaser'].
 */
(function(root) {
  'use strict';

  var W = 1366;
  var H = 768;

  var PUZZLES = {
    junior: [
      {
        goal: 'Thinka Bot wants to walk to the star on the RIGHT.',
        fix: 'Turn Right instead of Left!',
        rows: [
          {label: '▶  Start', color: 0x1FA463, tag: 'START'},
          {label: '⬆  Move Forward 2 steps', color: 0x3FA9F5, tag: 'MOVE'},
          {label: '⬅  Turn Left (not this way!)', color: 0xFF5A1F, tag: 'TURN', bug: true},
          {label: '⭐  Collect Star', color: 0xFFC233, tag: 'GOAL'}
        ]
      },
      {
        goal: 'Build a robot sandwich: bread, cheese, then bread!',
        fix: 'Put cheese between the bread!',
        rows: [
          {label: '▶  Start', color: 0x1FA463, tag: 'START'},
          {label: '🍞  Put bottom bread', color: 0x3FA9F5, tag: 'STEP 1'},
          {label: '👟  Put a shoe inside!', color: 0xFF5A1F, tag: 'STEP 2', bug: true},
          {label: '🍞  Put top bread', color: 0x14B8A6, tag: 'STEP 3'}
        ]
      },
      {
        goal: 'Wake up Thinka Bot so it can say Hello!',
        fix: 'Start must come FIRST!',
        rows: [
          {label: '🛑  Stop everything first!', color: 0xFF5A1F, tag: 'FIRST', bug: true},
          {label: '▶  Start', color: 0x1FA463, tag: 'START'},
          {label: '👋  Wave hand', color: 0x3FA9F5, tag: 'MOVE'},
          {label: '💬  Say "Hello!"', color: 0x14B8A6, tag: 'TALK'}
        ]
      },
      {
        goal: 'Help the frog jump OVER the log to the pond.',
        fix: 'Jump OVER instead of Sleep!',
        rows: [
          {label: '▶  Start at grass', color: 0x1FA463, tag: 'START'},
          {label: '⬆  Hop to the log', color: 0x3FA9F5, tag: 'MOVE'},
          {label: '💤  Fall asleep on log!', color: 0xFF5A1F, tag: 'WAIT', bug: true},
          {label: '💧  Splash into pond', color: 0x14B8A6, tag: 'GOAL'}
        ]
      },
      {
        goal: 'Brush your teeth before bed in the right order.',
        fix: 'Put toothpaste on the brush first!',
        rows: [
          {label: '🪥  Pick up toothbrush', color: 0x1FA463, tag: 'STEP 1'},
          {label: '🧴  Put toothpaste on brush', color: 0x3FA9F5, tag: 'STEP 2'},
          {label: '🍫  Eat chocolate after brushing!', color: 0xFF5A1F, tag: 'STEP 3', bug: true},
          {label: '😁  Smile clean!', color: 0xFFC233, tag: 'DONE'}
        ]
      },
      {
        goal: 'Walk straight across the bridge without falling.',
        fix: 'Keep moving forward!',
        rows: [
          {label: '▶  Start at bridge', color: 0x1FA463, tag: 'START'},
          {label: '⬆  Move Forward 1 step', color: 0x3FA9F5, tag: 'MOVE'},
          {label: '⬇  Jump off the bridge!', color: 0xFF5A1F, tag: 'JUMP', bug: true},
          {label: '🏁  Reach the other side', color: 0x14B8A6, tag: 'GOAL'}
        ]
      },
      {
        goal: 'Water the sunflower so it grows tall.',
        fix: 'Pour water, not sand!',
        rows: [
          {label: '🌱  Plant the seed', color: 0x1FA463, tag: 'STEP 1'},
          {label: '🪣  Pour dry sand on it!', color: 0xFF5A1F, tag: 'STEP 2', bug: true},
          {label: '☀️  Give it sunshine', color: 0xFFC233, tag: 'STEP 3'},
          {label: '🌻  Watch it bloom!', color: 0x14B8A6, tag: 'DONE'}
        ]
      },
      {
        goal: 'Pack your school bag for coding class.',
        fix: 'Pack your notebook, not a pillow!',
        rows: [
          {label: '🎒  Open school bag', color: 0x1FA463, tag: 'STEP 1'},
          {label: '✏️  Pack pencils', color: 0x3FA9F5, tag: 'STEP 2'},
          {label: '🛏️  Stuff a giant bed inside!', color: 0xFF5A1F, tag: 'STEP 3', bug: true},
          {label: '🔒  Zip up bag', color: 0x14B8A6, tag: 'STEP 4'}
        ]
      }
    ],
    middle: [
      {
        goal: 'Draw a SQUARE (4 equal sides and 4 corners).',
        fix: 'Repeat 4 times, not 99!',
        rows: [
          {label: '▶  Pen down (blue)', color: 0x1FA463, tag: 'PEN'},
          {label: '🔁  Repeat 99 times:', color: 0xFF5A1F, tag: 'LOOP', bug: true},
          {label: '    ⬆  Move forward 60 px', color: 0x3FA9F5, tag: 'MOVE'},
          {label: '    ↻  Turn right 90°', color: 0x14B8A6, tag: 'TURN'}
        ]
      },
      {
        goal: 'Stop the rover safely when a wall is right ahead.',
        fix: 'If a wall is ahead → STOP. Don’t speed up!',
        rows: [
          {label: '🔁  Forever:', color: 0x14B8A6, tag: 'LOOP'},
          {label: '  ❓  If wall ahead:', color: 0x3FA9F5, tag: 'IF'},
          {label: '      🚀  Speed up into wall!', color: 0xFF5A1F, tag: 'ACTION', bug: true},
          {label: '  ✅  Else: drive forward', color: 0x1FA463, tag: 'ELSE'}
        ]
      },
      {
        goal: 'Put on socks and shoes before soccer practice.',
        fix: 'Socks go on BEFORE shoes!',
        rows: [
          {label: '1.  Sit on bench', color: 0x1FA463, tag: 'ORDER'},
          {label: '2.  Put on soccer boots first!', color: 0xFF5A1F, tag: 'ORDER', bug: true},
          {label: '3.  Put on socks', color: 0x3FA9F5, tag: 'ORDER'},
          {label: '4.  Tie laces and run!', color: 0x14B8A6, tag: 'ORDER'}
        ]
      },
      {
        goal: 'Collect all 3 gold coins in a straight line.',
        fix: 'Move forward inside the loop!',
        rows: [
          {label: '🔁  Repeat 3 times:', color: 0x14B8A6, tag: 'LOOP'},
          {label: '    🔄  Spin in place forever!', color: 0xFF5A1F, tag: 'MOVE', bug: true},
          {label: '    🪙  Pick up coin', color: 0xFFC233, tag: 'GRAB'},
          {label: '🎉  Celebrate!', color: 0x1FA463, tag: 'DONE'}
        ]
      },
      {
        goal: 'Open the green door only when you have the key.',
        fix: 'Only open the door IF you have the key!',
        rows: [
          {label: '🚶  Walk to the green door', color: 0x3FA9F5, tag: 'MOVE'},
          {label: '❓  If you DON’T have the key: open door!', color: 0xFF5A1F, tag: 'IF', bug: true},
          {label: '🚪  Step through doorway', color: 0x14B8A6, tag: 'STEP'},
          {label: '⭐  Win the level!', color: 0x1FA463, tag: 'GOAL'}
        ]
      },
      {
        goal: 'Count down 3, 2, 1, Blast Off!',
        fix: 'Subtract 1 each time, not add 1!',
        rows: [
          {label: '📦  Set countdown to 3', color: 0x1FA463, tag: 'SET'},
          {label: '🔁  Repeat 3 times:', color: 0x14B8A6, tag: 'LOOP'},
          {label: '    ➕  Change countdown by +1!', color: 0xFF5A1F, tag: 'MATH', bug: true},
          {label: '🚀  Say "Blast off!"', color: 0x3FA9F5, tag: 'END'}
        ]
      },
      {
        goal: 'Add 10 points every time the player catches a star.',
        fix: 'Add +10, not -10!',
        rows: [
          {label: '⚡  When star caught:', color: 0x14B8A6, tag: 'WHEN'},
          {label: '    🔊  Play chime sound', color: 0x3FA9F5, tag: 'SOUND'},
          {label: '    ➖  Change score by -10!', color: 0xFF5A1F, tag: 'SCORE', bug: true},
          {label: '    ✨  Show the next star', color: 0x1FA463, tag: 'NEXT'}
        ]
      },
      {
        goal: 'Turn the night-light ON when the room gets dark.',
        fix: 'Turn the lamp ON when the light is below 20!',
        rows: [
          {label: '📡  Read light sensor', color: 0x3FA9F5, tag: 'SENSOR'},
          {label: '❓  If the light is below 20:', color: 0x14B8A6, tag: 'IF'},
          {label: '      🌑  Turn night-light OFF!', color: 0xFF5A1F, tag: 'LAMP', bug: true},
          {label: '✅  Else: keep light off', color: 0x1FA463, tag: 'ELSE'}
        ]
      }
    ],
    senior: [
      {
        goal: 'Loop exactly 5 times (i = 0, 1, 2, 3, 4). Find the off-by-one bug: one loop too many!',
        fix: 'Use i < 5, not i <= 5. With <= the loop runs 6 times!',
        rows: [
          {label: '1  let steps = 0;', color: 0x3FA9F5, tag: 'SET UP'},
          {label: '2  for (let i = 0; i <= 5; i++) {', color: 0xFF5A1F, tag: 'LOOP', bug: true},
          {label: '3    steps = steps + 1;', color: 0x14B8A6, tag: 'INSIDE'},
          {label: '4  }  // should run 5 times', color: 0x1FA463, tag: 'END'}
        ]
      },
      {
        goal: 'Award a trophy when score is 100 or higher.',
        fix: 'Use >= 100 instead of < 100!',
        rows: [
          {label: '1  function checkWin(score) {', color: 0x3FA9F5, tag: 'FUNCTION'},
          {label: '2    if (score < 100) {', color: 0xFF5A1F, tag: 'CHECK', bug: true},
          {label: '3      giveTrophy();', color: 0x14B8A6, tag: 'WIN'},
          {label: '4    } }', color: 0x1FA463, tag: 'END'}
        ]
      },
      {
        goal: 'Walk until the battery reaches 0, without a loop that never ends!',
        fix: 'Take 1 off the battery (battery--) inside the loop, not battery++!',
        rows: [
          {label: '1  let battery = 5;', color: 0x3FA9F5, tag: 'SET UP'},
          {label: '2  while (battery > 0) {', color: 0x14B8A6, tag: 'LOOP'},
          {label: '3    moveForward(); battery++;', color: 0xFF5A1F, tag: 'UPDATE', bug: true},
          {label: '4  }', color: 0x1FA463, tag: 'END'}
        ]
      },
      {
        goal: 'Add up every number in the array (list) [2, 4, 6] to get 12.',
        fix: 'Use total += nums[i] to add on. total = nums[i] throws the old total away!',
        rows: [
          {label: '1  let total = 0;', color: 0x3FA9F5, tag: 'SET UP'},
          {label: '2  for (let i = 0; i < nums.length; i++) {', color: 0x14B8A6, tag: 'LOOP'},
          {label: '3    total = nums[i];', color: 0xFF5A1F, tag: 'SUM', bug: true},
          {label: '4  } return total;', color: 0x1FA463, tag: 'RETURN'}
        ]
      },
      {
        goal: 'Check if the player’s pin matches secretPin, without changing it!',
        fix: 'Use === to compare. A single = changes the value!',
        rows: [
          {label: '1  const secretPin = 42;', color: 0x3FA9F5, tag: 'SET UP'},
          {label: '2  if (pin = secretPin) {', color: 0xFF5A1F, tag: 'CHECK', bug: true},
          {label: '3    unlockDoor();', color: 0x14B8A6, tag: 'CALL'},
          {label: '4  }', color: 0x1FA463, tag: 'END'}
        ]
      },
      {
        goal: 'Return the double of n (double(4) should return 8).',
        fix: 'Multiply by 2, not divide!',
        rows: [
          {label: '1  function double(n) {', color: 0x3FA9F5, tag: 'FUNCTION'},
          {label: '2    const answer = n / 2;', color: 0xFF5A1F, tag: 'MATH', bug: true},
          {label: '3    return answer;', color: 0x14B8A6, tag: 'RETURN'},
          {label: '4  }', color: 0x1FA463, tag: 'END'}
        ]
      },
      {
        goal: 'Get the FIRST item from the list ["bot", "cat", "dog"].',
        fix: 'Arrays (lists) start counting at 0, so the first item is pets[0]!',
        rows: [
          {label: '1  const pets = ["bot", "cat", "dog"];', color: 0x3FA9F5, tag: 'LIST'},
          {label: '2  const first = pets[1];', color: 0xFF5A1F, tag: 'PICK', bug: true},
          {label: '3  showPet(first);', color: 0x14B8A6, tag: 'CALL'},
          {label: '4  // expected: "bot"', color: 0x1FA463, tag: 'NOTE'}
        ]
      },
      {
        goal: 'Only speed up when turbo is on AND fuel is more than 0.',
        fix: 'Use && (AND: both true), not || (OR: either one)!',
        rows: [
          {label: '1  function boost(turbo, fuel) {', color: 0x3FA9F5, tag: 'FUNCTION'},
          {label: '2    if (turbo || fuel > 0) {', color: 0xFF5A1F, tag: 'LOGIC', bug: true},
          {label: '3      speed += 20;', color: 0x14B8A6, tag: 'INSIDE'},
          {label: '4    } }', color: 0x1FA463, tag: 'END'}
        ]
      }
    ]
  };

  function queryParam(name) {
    var m = String((root.location && root.location.search) || '').match(
        new RegExp('[?&]' + name + '=([^&]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  function detectGrade() {
    var q = Number(queryParam('grade'));
    if (q >= 1 && q <= 9) {
      return q;
    }
    var g = root.ThinkaClass && root.ThinkaClass.session &&
        Number(root.ThinkaClass.session.grade);
    if (g >= 1 && g <= 9) {
      return g;
    }
    return 4;
  }

  function tierForGrade(grade) {
    if (grade <= 3) return 'junior';
    if (grade <= 6) return 'middle';
    return 'senior';
  }

  function tierLabel(tier) {
    if (tier === 'junior') return 'Grades 1–3 · Visual Blocks';
    if (tier === 'middle') return 'Grades 4–6 · Loops & Logic';
    return 'Grades 7–9 · Code Bugs';
  }

  function shuffleCopy(list) {
    var out = list.slice(0);
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = out[i];
      out[i] = out[j];
      out[j] = t;
    }
    return out;
  }

  function attach(stageEl, opts) {
    opts = opts || {};
    var TP = root.ThinkaPhaser;
    var dead = false;
    var ready = false;
    var active = false;
    var handle = null;
    var scene = null;
    var layer = null;

    var grade = detectGrade();
    var tier = tierForGrade(grade);
    var totalRounds = Math.max(1, Number(opts.rounds) || 4);
    var roundIndex = 0;
    var hits = 0;
    var misses = 0;
    var combo = 0;
    var locked = false;
    var queue = shuffleCopy(PUZZLES[tier]);
    var currentPuzzle = null;
    var rowRects = [];

    function debugState() {
      var rect = layer ? layer.getBoundingClientRect() : null;
      return {
        'ready': ready,
        'active': active,
        'grade': grade,
        'tier': tier,
        'round': roundIndex + 1,
        'totalRounds': totalRounds,
        'hits': hits,
        'misses': misses,
        'combo': combo,
        'bugIndex': currentPuzzle ? currentPuzzle.rows.findIndex(function(r) { return !!r.bug; }) : -1,
        'rows': rowRects.map(function(r) {
          return {
            'x': rect ? Math.round(rect.left + (r.cx / W) * rect.width) : Math.round(r.cx),
            'y': rect ? Math.round(rect.top + (r.cy / H) * rect.height) : Math.round(r.cy),
            'isBug': !!r.isBug,
            'label': r.label
          };
        }),
        'renderer': handle && handle.game && handle.game.renderer ?
            (handle.game.renderer.type === 2 ? 'webgl' : 'canvas') : ''
      };
    }

    function destroy() {
      if (dead) return;
      dead = true;
      ready = false;
      active = false;
      if (handle) handle.destroy();
      handle = null;
      scene = null;
      if (stageEl) stageEl.classList.remove('is-phaser', 'is-bugsquash');
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    }

    var api = {
      'ready': function() { return ready; },
      'active': function() { return active; },
      'debug': debugState,
      'destroy': destroy
    };
    root.ThinkaBugSquashPhaser.current = api;

    if (!TP || !stageEl) {
      if (opts.onFail) opts.onFail('no-phaser');
      return api;
    }

    layer = root.document.createElement('div');
    layer.className = 'bugsquash-phaser-layer';
    layer.style.cssText = 'position:absolute;inset:0;z-index:4;overflow:hidden;border-radius:inherit;';
    stageEl.insertBefore(layer, stageEl.firstChild);

    function fail(reason) {
      destroy();
      if (opts.onFail) opts.onFail(reason || 'fail');
    }

    TP.load(function(Phaser) {
      if (dead) return;
      var C = TP.C;
      var CSS = TP.CSS;
      var FONTS = TP.FONTS;
      var reduced = TP.reduced();

      var botImg = null;
      var goalText = null;
      var roundText = null;
      var comboText = null;
      var hintText = null;
      var hintBg = null;
      var cardGroup = null;
      var bugSprite = null;
      var bugBaseX = 0;
      var bugBaseY = 0;
      var bugCrawlPhase = 0;

      function drawBugGraphics(s) {
        var g = s.add.container(0, 0);
        // Glowing purple aura
        var glow = s.add.circle(0, 0, 32, C.jac, 0.28);
        // Cute purple code bug body + legs + antennae
        var legs = s.add.graphics();
        legs.lineStyle(3.5, C.ink, 1);
        [-14, 0, 14].forEach(function(dy) {
          legs.lineBetween(-20, dy, -30, dy - 4);
          legs.lineBetween(20, dy, 30, dy - 4);
        });
        legs.lineStyle(3, C.jacDeep, 1);
        legs.lineBetween(-8, -20, -16, -32);
        legs.lineBetween(8, -20, 16, -32);
        var antL = s.add.circle(-16, -32, 4, C.sun);
        var antR = s.add.circle(16, -32, 4, C.sun);
        var body = s.add.ellipse(0, 2, 42, 48, C.jac);
        body.setStrokeStyle(3.5, C.ink);
        var stripe = s.add.rectangle(0, 6, 32, 6, C.jacDeep, 0.7);
        var eyeL = s.add.circle(-8, -8, 6, C.paper1);
        var eyeR = s.add.circle(8, -8, 6, C.paper1);
        var pupL = s.add.circle(-7, -8, 3, C.ink);
        var pupR = s.add.circle(9, -8, 3, C.ink);
        g.add([glow, legs, antL, antR, body, stripe, eyeL, eyeR, pupL, pupR]);
        g.setDepth(20);
        return g;
      }

      function spawnBurst(s, x, y, good) {
        if (reduced) return;
        var colors = good ? [C.fyn, C.sun, C.ember, C.tide] : [C.jac, C.jacDeep, C.sun];
        for (var i = 0; i < (good ? 18 : 8); i++) {
          var ang = (Math.PI * 2 * i) / (good ? 18 : 8) + Math.random() * 0.3;
          var dist = (good ? 70 : 40) + Math.random() * 75;
          var p = s.add.circle(x, y, good ? 7 + Math.random() * 5 : 5, colors[i % colors.length]);
          p.setDepth(30);
          s.tweens.add({
            targets: p,
            x: x + Math.cos(ang) * dist,
            y: y + Math.sin(ang) * dist,
            alpha: 0,
            scale: 0.2,
            duration: 420 + Math.random() * 180,
            ease: 'Cubic.easeOut',
            onComplete: function(tw, targets) { targets[0].destroy(); }
          });
        }
      }

      function floatMsg(s, x, y, msg, colorHex) {
        var t = s.add.text(x, y, msg, {
          fontFamily: FONTS.display,
          fontSize: '30px',
          fontStyle: '800',
          color: colorHex,
          stroke: CSS.paper1,
          strokeThickness: 6
        }).setOrigin(0.5).setDepth(35);
        s.tweens.add({
          targets: t,
          y: y - 55,
          alpha: 0,
          duration: 680,
          ease: 'Cubic.easeOut',
          onComplete: function() { t.destroy(); }
        });
      }

      function showHint(msg, isGood) {
        if (!hintText || !hintBg) return;
        hintText.setText(msg);
        hintBg.setFillStyle(isGood ? C.fynTint : C.jacTint, 1);
        hintBg.setStrokeStyle(3, isGood ? C.fyn : C.jac);
        hintText.setColor(isGood ? CSS.ink : CSS.jacDeep);
      }

      function buildRound(s) {
        if (cardGroup) {
          cardGroup.destroy(true);
        }
        cardGroup = s.add.group();
        rowRects = [];
        locked = false;

        currentPuzzle = queue[roundIndex % queue.length];
        roundText.setText('BUG ' + (roundIndex + 1) + ' OF ' + totalRounds);
        comboText.setText(combo >= 2 ? ('x' + combo + ' COMBO!') : 'TAP THE BUG!');
        goalText.setText(currentPuzzle.goal);
        showHint('Find the broken piece where the purple bug is hiding, then tap it!', false);

        var cardX = 460;
        var cardY = 148;
        var cardW = 840;
        var cardH = 492;

        // Card shadow + paper card
        var shadow = s.add.rectangle(cardX + cardW / 2 + 6, cardY + cardH / 2 + 8, cardW, cardH, C.ink, 0.08);
        var card = s.add.rectangle(cardX + cardW / 2, cardY + cardH / 2, cardW, cardH, C.paper1);
        card.setStrokeStyle(4, C.ink);
        cardGroup.addMultiple([shadow, card]);

        // Card header strip
        var headStrip = s.add.rectangle(cardX + cardW / 2, cardY + 34, cardW - 4, 64, C.paper2);
        var headTitle = s.add.text(cardX + 28, cardY + 34, tier === 'senior' ? 'CODE — TAP THE LINE WITH THE BUG' : 'BLOCK PLAN — TAP THE BLOCK WITH THE BUG', {
          fontFamily: FONTS.display,
          fontSize: '20px',
          fontStyle: '800',
          color: CSS.ink
        }).setOrigin(0, 0.5);
        cardGroup.addMultiple([headStrip, headTitle]);

        var rows = currentPuzzle.rows;
        var startY = cardY + 114;
        var gapY = 92;
        var rowW = cardW - 64;
        var rowH = 74;

        rows.forEach(function(row, idx) {
          var cx = cardX + cardW / 2;
          var cy = startY + idx * gapY;

          var rowBg = s.add.rectangle(cx, cy, rowW, rowH, C.paper0);
          rowBg.setStrokeStyle(3.5, row.bug ? C.jac : C.paper3);
          rowBg.setInteractive({useHandCursor: true});

          var pill = s.add.rectangle(cx - rowW / 2 + 62, cy, 98, 42, row.color);
          var pillTxt = s.add.text(cx - rowW / 2 + 62, cy, row.tag || 'STEP', {
            fontFamily: FONTS.display,
            fontSize: '15px',
            fontStyle: '800',
            color: CSS.paper1
          }).setOrigin(0.5);

          var labelTxt = s.add.text(cx - rowW / 2 + 130, cy, row.label, {
            fontFamily: tier === 'senior' ? 'ui-monospace, Menlo, Consolas, monospace' : FONTS.text,
            fontSize: tier === 'senior' ? '23px' : '24px',
            fontStyle: '700',
            color: CSS.ink
          }).setOrigin(0, 0.5);

          cardGroup.addMultiple([rowBg, pill, pillTxt, labelTxt]);
          rowRects.push({cx: cx, cy: cy, w: rowW, h: rowH, isBug: !!row.bug, label: row.label});

          if (row.bug) {
            bugBaseX = cx + rowW / 2 - 70;
            bugBaseY = cy;
            if (!bugSprite) {
              bugSprite = drawBugGraphics(s);
            }
            bugSprite.setVisible(true);
            bugSprite.setScale(1);
            bugSprite.setAlpha(1);
            bugSprite.setPosition(bugBaseX, bugBaseY);
          }

          rowBg.on('pointerover', function() {
            if (locked) return;
            rowBg.setFillStyle(C.sunTint, 1);
          });
          rowBg.on('pointerout', function() {
            if (locked) return;
            rowBg.setFillStyle(C.paper0, 1);
          });
          rowBg.on('pointerdown', function() {
            if (locked) return;
            if (row.bug) {
              locked = true;
              hits++;
              combo++;
              TP.sfx('star');
              rowBg.setFillStyle(C.fynTint, 1);
              rowBg.setStrokeStyle(4, C.fyn);
              spawnBurst(s, bugSprite.x, bugSprite.y, true);
              floatMsg(s, cx, cy - 26, combo >= 2 ? ('SQUASH! x' + combo) : 'SQUASH!', CSS.fyn);
              showHint('Fixed! ' + currentPuzzle.fix, true);
              if (bugSprite) {
                s.tweens.add({
                  targets: bugSprite,
                  scaleX: 1.5,
                  scaleY: 0.15,
                  alpha: 0,
                  duration: 240,
                  ease: 'Back.easeIn'
                });
              }
              if (botImg && !reduced) {
                s.tweens.add({
                  targets: botImg,
                  y: botImg.y - 24,
                  duration: 180,
                  yoyo: true,
                  ease: 'Sine.easeOut'
                });
              }
              if (opts.onHit) {
                opts.onHit({hits: hits, combo: combo});
              }
              s.time.delayedCall(540, function() {
                if (dead) return;
                roundIndex++;
                if (roundIndex < totalRounds) {
                  buildRound(s);
                }
              });
            } else {
              // Gentle jacaranda purple try-again wobble (NEVER red!).
              misses++;
              combo = 0;
              comboText.setText('TRY AGAIN!');
              TP.sfx('miss');
              rowBg.setFillStyle(C.jacTint, 1);
              rowBg.setStrokeStyle(4, C.jac);
              spawnBurst(s, cx, cy, false);
              floatMsg(s, cx, cy - 20, 'Look closer!', CSS.jacDeep);
              showHint('That part looks good! Look for the crawling purple bug.', false);
              if (!reduced) {
                s.tweens.add({
                  targets: [rowBg, pill, pillTxt, labelTxt],
                  x: '+=10',
                  duration: 60,
                  yoyo: true,
                  repeat: 2
                });
              }
              if (opts.onMiss) {
                opts.onMiss({misses: misses});
              }
            }
          });
        });
      }

      var sceneConfig = {
        key: 'BugSquashScene',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
        },
        create: function() {
          scene = this;
          // Paper background + subtle dot grid
          this.add.rectangle(W / 2, H / 2, W, H, C.paper0);
          var dots = this.add.graphics();
          dots.fillStyle(C.paper3, 0.7);
          for (var gx = 36; gx < W; gx += 48) {
            for (var gy = 36; gy < H; gy += 48) {
              dots.fillCircle(gx, gy, 2);
            }
          }

          // Top banner bar
          this.add.rectangle(W / 2, 58, W - 80, 74, C.paper1).setStrokeStyle(3, C.paper3);
          this.add.text(72, 58, 'BUG SQUASH', {
            fontFamily: FONTS.display,
            fontSize: '30px',
            fontStyle: '800',
            color: CSS.ink
          }).setOrigin(0, 0.5);

          // Grade tier pill
          var tierPill = this.add.rectangle(460, 58, 310, 44, C.jacTint).setStrokeStyle(2.5, C.jac);
          this.add.text(460, 58, tierLabel(tier), {
            fontFamily: FONTS.display,
            fontSize: '18px',
            fontStyle: '800',
            color: CSS.jacDeep
          }).setOrigin(0.5);
          void tierPill;

          roundText = this.add.text(850, 58, 'BUG 1 OF ' + totalRounds, {
            fontFamily: FONTS.display,
            fontSize: '22px',
            fontStyle: '800',
            color: CSS.ink
          }).setOrigin(0.5);

          var comboPill = this.add.rectangle(1160, 58, 220, 46, C.sunTint).setStrokeStyle(2.5, C.sun);
          comboText = this.add.text(1160, 58, 'TAP THE BUG!', {
            fontFamily: FONTS.display,
            fontSize: '20px',
            fontStyle: '800',
            color: CSS.ink
          }).setOrigin(0.5);
          void comboPill;

          // Left panel: Thinka Bot + mission speech bubble
          this.add.rectangle(235, 394, 350, 492, C.paper1).setStrokeStyle(3.5, C.paper3);
          if (this.textures.exists('thinka-bot')) {
            botImg = this.add.image(235, 290, 'thinka-bot').setDisplaySize(190, 190);
          } else {
            botImg = this.add.circle(235, 290, 70, C.tide).setStrokeStyle(4, C.ink);
          }
          this.add.text(235, 410, 'THINKA BOT SAYS:', {
            fontFamily: FONTS.display,
            fontSize: '16px',
            fontStyle: '800',
            color: CSS.ember
          }).setOrigin(0.5);
          goalText = this.add.text(235, 510, '', {
            fontFamily: FONTS.text,
            fontSize: '23px',
            fontStyle: '700',
            color: CSS.ink,
            align: 'center',
            wordWrap: {width: 300}
          }).setOrigin(0.5);

          // Bottom hint bar
          hintBg = this.add.rectangle(W / 2, 702, W - 80, 66, C.jacTint).setStrokeStyle(3, C.jac);
          hintText = this.add.text(W / 2, 702, '', {
            fontFamily: FONTS.text,
            fontSize: '22px',
            fontStyle: '700',
            color: CSS.jacDeep
          }).setOrigin(0.5);

          buildRound(this);
          ready = true;
          active = true;
          stageEl.classList.add('is-phaser', 'is-bugsquash');
        },
        update: function(time, delta) {
          if (!bugSprite || !bugSprite.visible || locked || reduced) return;
          bugCrawlPhase += (delta || 16) * 0.004;
          bugSprite.x = bugBaseX + Math.sin(bugCrawlPhase) * 28;
          bugSprite.y = bugBaseY + Math.cos(bugCrawlPhase * 2.2) * 5;
          bugSprite.rotation = Math.sin(bugCrawlPhase * 1.5) * 0.14;
        }
      };

      handle = TP.mount(layer, {
        width: W,
        height: H,
        backgroundColor: CSS.paper0,
        scene: sceneConfig
      });
      if (!handle) {
        fail('mount-failed');
      }
    }, fail);

    return api;
  }

  root.ThinkaBugSquashPhaser = {
    attach: attach,
    PUZZLES: PUZZLES,
    tierForGrade: tierForGrade
  };
  root['ThinkaBugSquashPhaser'] = root.ThinkaBugSquashPhaser;
})(typeof window !== 'undefined' ? window : this);
