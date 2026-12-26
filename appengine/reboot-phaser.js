/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Repair Shop — Phaser 3 tactile repair workbench for Fix-it Depot (reboot.html).
 *
 * Customers bring broken laptops, tablets, and bots onto the workbench.
 * Students drag glowing cables into ports, snap in charged batteries, blow
 * dust off fans, or flip switches with sparks, repair streaks, and happy
 * customer checkmarks.
 *
 * Easy enough and fun for EVERY grade (auto-tiered from ThinkaClass.session.grade
 * or ?grade=N):
 *   - Grades 1–3 (junior): 1 obvious glowing visual fix per device, 44px+ hit targets
 *   - Grades 4–6 (middle): 2 clear visual steps per device
 *   - Grades 7–9 (senior): realistic 2–3 step device & network troubleshooting
 *
 * 100% offline, Canvas 2D renderer, Signal & Paper palette (jacaranda #8B6CF6
 * for mistakes — NEVER red). Fits 1366x768 with zero scrolling.
 */
(function(root) {
  'use strict';

  var W = 1366;
  var H = 716;

  var JOBS = {
    junior: [
      {
        customer: 'Lebo’s Sleepy Laptop',
        issue: 'The battery is empty!',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Plug the charger into the glowing yellow port!',
            partLabel: '🔌 Charger',
            partColor: 0xFF5A1F,
            targetLabel: 'Power Port',
            targetX: 820,
            targetY: 360
          }
        ]
      },
      {
        customer: 'Zanele’s Quiet Tablet',
        issue: 'The screen is sleeping!',
        deviceSprite: 'part-power',
        steps: [
          {
            kind: 'tap',
            prompt: 'Tap the glowing Power Button to wake it up!',
            targetLabel: '⚡ Power Button',
            targetX: 740,
            targetY: 350
          }
        ]
      },
      {
        customer: 'Sipho’s Missing Mouse',
        issue: 'The cursor cannot move!',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Plug the mouse into the glowing USB port!',
            partLabel: '🖱️ Mouse',
            partSprite: 'part-mouse',
            partColor: 0x14B8A6,
            targetLabel: 'USB Port',
            targetX: 830,
            targetY: 390
          }
        ]
      },
      {
        customer: 'Amahle’s Muted Bot',
        issue: 'No music is playing!',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Snap the speaker into the glowing audio slot!',
            partLabel: '🔊 Speaker',
            partSprite: 'part-speaker',
            partColor: 0x3FA9F5,
            targetLabel: 'Audio Slot',
            targetX: 820,
            targetY: 320
          }
        ]
      },
      {
        customer: 'Thabo’s Empty Rover',
        issue: 'Needs a fresh green battery!',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Snap the charged battery into the glowing bay!',
            partLabel: '🔋 Battery',
            partColor: 0x1FA463,
            targetLabel: 'Battery Bay',
            targetX: 740,
            targetY: 410
          }
        ]
      }
    ],
    middle: [
      {
        customer: 'Class Laptop #4 — No Sound',
        issue: 'Speaker cable is loose AND volume is muted.',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Step 1: Plug the speaker cable into the glowing Audio Port.',
            partLabel: '🔊 Speaker Cable',
            partSprite: 'part-speaker',
            partColor: 0x3FA9F5,
            targetLabel: 'Audio Port',
            targetX: 835,
            targetY: 350
          },
          {
            kind: 'tap',
            prompt: 'Step 2: Tap the Muted Switch to turn sound ON!',
            targetLabel: '🔇 Unmute Sound',
            targetX: 690,
            targetY: 310
          }
        ]
      },
      {
        customer: 'Lab Tablet — Overheating',
        issue: 'Fan is dusty and battery is low.',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Step 1: Drag the Air Blower over the dusty fan vent!',
            partLabel: '💨 Air Blower',
            partColor: 0x14B8A6,
            targetLabel: 'Dusty Fan',
            targetX: 720,
            targetY: 395
          },
          {
            kind: 'drag',
            prompt: 'Step 2: Snap the fresh green battery into the battery bay.',
            partLabel: '🔋 Fresh Battery',
            partColor: 0x1FA463,
            targetLabel: 'Battery Bay',
            targetX: 835,
            targetY: 395
          }
        ]
      },
      {
        customer: 'Teacher’s Projector Laptop',
        issue: 'Won’t start and charger is unplugged.',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Step 1: Plug the charger into the glowing Power Port.',
            partLabel: '🔌 Charger',
            partColor: 0xFF5A1F,
            targetLabel: 'Power Port',
            targetX: 835,
            targetY: 360
          },
          {
            kind: 'tap',
            prompt: 'Step 2: Tap the Power Switch to start it up!',
            targetLabel: '⚡ Power On',
            targetX: 730,
            targetY: 320
          }
        ]
      },
      {
        customer: 'Storage Full Alert',
        issue: 'Old junk files are blocking saves.',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Step 1: Drag the Junk Files folder into the Recycle Bin!',
            partLabel: '🗂️ Junk Files',
            partColor: 0x8B6CF6,
            targetLabel: 'Recycle Bin',
            targetX: 830,
            targetY: 400
          },
          {
            kind: 'tap',
            prompt: 'Step 2: Tap Restart to clear memory.',
            targetLabel: '🔄 Restart',
            targetX: 720,
            targetY: 330
          }
        ]
      }
    ],
    senior: [
      {
        customer: 'Ticket #101 — No Classroom Wi-Fi',
        issue: 'The Wi-Fi switch is off and the network cable is loose.',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'tap',
            prompt: 'Step 1: Flip the Wi-Fi Switch ON.',
            targetLabel: '📶 Wi-Fi Switch',
            targetX: 680,
            targetY: 310
          },
          {
            kind: 'drag',
            prompt: 'Step 2: Plug the network cable into the LAN port (the wired internet socket).',
            partLabel: '🌐 Network Cable',
            partColor: 0x14B8A6,
            targetLabel: 'LAN Port',
            targetX: 840,
            targetY: 375
          },
          {
            kind: 'tap',
            prompt: 'Step 3: Tap Ping Test. It sends a quick “hello?” to check the internet answers!',
            targetLabel: '✅ Run Ping Test',
            targetX: 745,
            targetY: 425
          }
        ]
      },
      {
        customer: 'Ticket #102 — Blank Projector & Frozen App',
        issue: 'The HDMI cable (the screen cable) is unplugged and the slideshow app froze.',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Step 1: Plug the HDMI cable into the screen port.',
            partLabel: '📺 HDMI Cable',
            partColor: 0xFF5A1F,
            targetLabel: 'Screen Port',
            targetX: 840,
            targetY: 345
          },
          {
            kind: 'tap',
            prompt: 'Step 2: Tap Force Quit to close the stuck app.',
            targetLabel: '⏹ Force Quit App',
            targetX: 725,
            targetY: 325
          },
          {
            kind: 'tap',
            prompt: 'Step 3: Tap Relaunch to open the app again and check the picture.',
            targetLabel: '🚀 Relaunch App',
            targetX: 745,
            targetY: 420
          }
        ]
      },
      {
        customer: 'Ticket #103 — Slow Disk & Hot CPU',
        issue: 'Temp files filled the SSD (storage drive). Dust blocks the CPU (brain) fan.',
        deviceSprite: 'part-laptop',
        steps: [
          {
            kind: 'drag',
            prompt: 'Step 1: Drag the old Temp Files into the Cleanup Bin.',
            partLabel: '📦 Temp Files',
            partColor: 0x8B6CF6,
            targetLabel: 'Cleanup Bin',
            targetX: 835,
            targetY: 400
          },
          {
            kind: 'drag',
            prompt: 'Step 2: Drag the Air Duster over the dusty CPU fan.',
            partLabel: '💨 Air Duster',
            partColor: 0x3FA9F5,
            targetLabel: 'CPU Fan Vent',
            targetX: 715,
            targetY: 390
          },
          {
            kind: 'tap',
            prompt: 'Step 3: Tap Health Check to make sure the laptop is fixed.',
            targetLabel: '✅ Health Check',
            targetX: 745,
            targetY: 315
          }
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
    if (q >= 1 && q <= 9) return q;
    var g = root.ThinkaClass && root.ThinkaClass.session &&
        Number(root.ThinkaClass.session.grade);
    if (g >= 1 && g <= 9) return g;
    return 4;
  }

  function tierForGrade(grade) {
    if (grade <= 3) return 'junior';
    if (grade <= 6) return 'middle';
    return 'senior';
  }

  function tierLabel(tier) {
    if (tier === 'junior') return 'Grades 1–3 · 1-Step Easy Fixes';
    if (tier === 'middle') return 'Grades 4–6 · 2-Step Bench Checks';
    return 'Grades 7–9 · Tech & Network Tickets';
  }

  function saveRepairProgress(grade, repairs, streak, stars) {
    try {
      var prev = JSON.parse(localStorage.getItem('reboot_repair_shop') || '{}') || {};
      var next = {
        repairs: Math.max(Number(prev.repairs) || 0, repairs),
        streak: Math.max(Number(prev.streak) || 0, streak),
        stars: Math.max(Number(prev.stars) || 0, stars)
      };
      localStorage.setItem('reboot_repair_shop', JSON.stringify(next));
      var boardKey = 'thinka_repair_board_g' + grade;
      var board = JSON.parse(localStorage.getItem(boardKey) || '[]') || [];
      var name = (root.ThinkaClass && root.ThinkaClass.session && root.ThinkaClass.session.name) || 'Player';
      board.push({name: name, repairs: repairs, stars: stars, streak: streak, at: Date.now()});
      board.sort(function(a, b) { return (b.stars || 0) - (a.stars || 0); });
      localStorage.setItem(boardKey, JSON.stringify(board.slice(0, 10)));
      if (root.ThinkaRewards && root.ThinkaRewards.refresh) {
        root.ThinkaRewards.refresh();
      }
    } catch (e) {
      // Storage blocked.
    }
  }

  function mount(hostEl, opts) {
    opts = opts || {};
    var TP = root.ThinkaPhaser;
    var dead = false;
    var ready = false;
    var active = false;
    var handle = null;
    var scene = null;

    var grade = Number(opts.grade) || detectGrade();
    var tier = tierForGrade(grade);
    var jobList = JOBS[tier];
    var jobIndex = 0;
    var stepIndex = 0;
    var repairs = 0;
    var streak = 0;
    var stars = 0;
    var locked = false;

    var benchGroup = null;
    var hudRepairs = null;
    var hudStreak = null;
    var hudStars = null;
    var customerTitle = null;
    var issueText = null;
    var stepBadge = null;
    var botPrompt = null;
    var botImg = null;
    var feedbackBg = null;
    var feedbackText = null;
    var activeSource = null;
    var activeTarget = null;
    var pulseTarget = null;
    var pulsePhase = 0;

    function destroy() {
      if (dead) return;
      dead = true;
      ready = false;
      active = false;
      if (handle) handle.destroy();
      handle = null;
      scene = null;
    }

    function toClientPoint(cx, cy) {
      var rect = hostEl ? hostEl.getBoundingClientRect() : null;
      if (!rect) return {x: Math.round(cx), y: Math.round(cy)};
      return {
        x: Math.round(rect.left + (cx / W) * rect.width),
        y: Math.round(rect.top + (cy / H) * rect.height)
      };
    }

    var api = {
      'ready': function() { return ready; },
      'active': function() { return active; },
      'debug': function() {
        var job = jobList[jobIndex % jobList.length];
        var step = job.steps[stepIndex];
        return {
          'ready': ready,
          'active': active,
          'grade': grade,
          'tier': tier,
          'jobIndex': jobIndex,
          'stepIndex': stepIndex,
          'totalSteps': job.steps.length,
          'repairs': repairs,
          'streak': streak,
          'stars': stars,
          'currentStep': step ? {
            'kind': step.kind,
            'prompt': step.prompt,
            'source': activeSource ? toClientPoint(activeSource.x, activeSource.y) : null,
            'target': activeTarget ? toClientPoint(activeTarget.x, activeTarget.y) : null
          } : null,
          'renderer': handle && handle.game && handle.game.renderer ?
              (handle.game.renderer.type === 2 ? 'webgl' : 'canvas') : ''
        };
      },
      'destroy': destroy
    };
    root.ThinkaRepairShopPhaser.current = api;

    if (!TP || !hostEl) {
      if (opts.onFail) opts.onFail('no-phaser');
      return api;
    }

    function fail(reason) {
      destroy();
      if (opts.onFail) opts.onFail(reason || 'fail');
    }

    TP.load(function() {
      if (dead) return;
      var C = TP.C;
      var CSS = TP.CSS;
      var FONTS = TP.FONTS;
      var reduced = TP.reduced();

      function spawnSparks(s, x, y, good) {
        if (reduced) return;
        var colors = good ? [C.fyn, C.sun, C.tide, C.ember] : [C.jac, C.jacDeep];
        for (var i = 0; i < (good ? 18 : 8); i++) {
          var ang = (Math.PI * 2 * i) / (good ? 18 : 8) + Math.random() * 0.25;
          var dist = (good ? 65 : 35) + Math.random() * 65;
          var p = s.add.circle(x, y, good ? 6 + Math.random() * 4 : 5, colors[i % colors.length]);
          p.setDepth(40);
          s.tweens.add({
            targets: p,
            x: x + Math.cos(ang) * dist,
            y: y + Math.sin(ang) * dist,
            alpha: 0,
            scale: 0.2,
            duration: 420,
            ease: 'Cubic.easeOut',
            onComplete: function(tw, targets) { targets[0].destroy(); }
          });
        }
      }

      function setBanner(msg, good) {
        if (!feedbackText || !feedbackBg) return;
        feedbackText.setText(msg);
        feedbackBg.setFillStyle(good ? C.fynTint : C.jacTint, 1);
        feedbackBg.setStrokeStyle(3, good ? C.fyn : C.jac);
        feedbackText.setColor(good ? CSS.ink : CSS.jacDeep);
      }

      function updateHud() {
        if (hudRepairs) hudRepairs.setText('FIXED ' + repairs);
        if (hudStreak) hudStreak.setText('STREAK x' + streak);
        if (hudStars) hudStars.setText('★ ' + stars);
      }

      function buildBench(s) {
        if (benchGroup) {
          benchGroup.destroy(true);
        }
        benchGroup = s.add.group();
        locked = false;
        activeSource = null;
        activeTarget = null;
        pulseTarget = null;

        var job = jobList[jobIndex % jobList.length];
        var step = job.steps[stepIndex];

        customerTitle.setText(job.customer);
        issueText.setText(job.issue);
        stepBadge.setText('STEP ' + (stepIndex + 1) + ' OF ' + job.steps.length);
        botPrompt.setText(step.prompt);
        setBanner(step.kind === 'drag'
          ? 'Drag the glowing tool from the Parts Tray onto the pulsing spot!'
          : 'Tap the glowing button on the device to fix it!', false);

        // Device workbench card (center-right)
        var devX = 760;
        var devY = 365;
        var benchShadow = s.add.rectangle(devX + 6, devY + 8, 520, 350, C.ink, 0.08);
        var benchCard = s.add.rectangle(devX, devY, 520, 350, C.paper1).setStrokeStyle(4, C.ink);
        var mat = s.add.rectangle(devX, devY + 18, 480, 270, C.paper2).setStrokeStyle(2, C.paper3);
        var benchLbl = s.add.text(devX - 235, devY - 146, 'REPAIR BENCH', {
          fontFamily: FONTS.display, fontSize: '16px', fontStyle: '800', color: CSS.ink2
        }).setOrigin(0, 0.5);
        benchGroup.addMultiple([benchShadow, benchCard, mat, benchLbl]);

        // Device illustration (reusing thinka-art hardware sprite)
        if (job.deviceSprite && s.textures.exists(job.deviceSprite)) {
          var devImg = s.add.image(devX - 90, devY + 15, job.deviceSprite).setDisplaySize(220, 220);
          benchGroup.add(devImg);
        } else {
          var laptop = s.add.rectangle(devX - 80, devY + 15, 210, 150, C.skyTint).setStrokeStyle(4, C.ink);
          benchGroup.add(laptop);
        }

        // Glowing target slot / switch on the device
        var tx = step.targetX;
        var ty = step.targetY;
        activeTarget = {x: tx, y: ty};

        var glowRing = s.add.circle(tx, ty, 54, C.sun, 0.28);
        pulseTarget = glowRing;
        var slotBox = s.add.rectangle(tx, ty, 156, 78, step.kind === 'tap' ? C.sunTint : C.paper0);
        slotBox.setStrokeStyle(4, step.kind === 'tap' ? C.ember : C.sun);
        var slotTxt = s.add.text(tx, ty, step.targetLabel, {
          fontFamily: FONTS.display,
          fontSize: '18px',
          fontStyle: '800',
          color: CSS.ink,
          align: 'center',
          wordWrap: {width: 140}
        }).setOrigin(0.5);
        benchGroup.addMultiple([glowRing, slotBox, slotTxt]);

        function completeStep() {
          if (locked) return;
          locked = true;
          TP.sfx('star');
          slotBox.setFillStyle(C.fynTint, 1);
          slotBox.setStrokeStyle(4, C.fyn);
          slotTxt.setText('✓ FIXED!');
          spawnSparks(s, tx, ty, true);
          if (botImg && !reduced) {
            s.tweens.add({targets: botImg, y: botImg.y - 20, duration: 170, yoyo: true});
          }

          var isJobDone = (stepIndex + 1 >= job.steps.length);
          if (isJobDone) {
            repairs++;
            streak++;
            stars += 3;
            saveRepairProgress(grade, repairs, streak, stars);
            updateHud();
            setBanner('Awesome repair! Your customer is happy (+3 ★)!', true);
          } else {
            setBanner('Nice! Step ' + (stepIndex + 1) + ' done — ready for the next step!', true);
          }

          s.time.delayedCall(620, function() {
            if (dead) return;
            if (isJobDone) {
              jobIndex++;
              stepIndex = 0;
            } else {
              stepIndex++;
            }
            buildBench(s);
          });
        }

        if (step.kind === 'tap') {
          slotBox.setInteractive({useHandCursor: true});
          slotBox.on('pointerover', function() {
            if (!locked) slotBox.setFillStyle(C.sun, 0.55);
          });
          slotBox.on('pointerout', function() {
            if (!locked) slotBox.setFillStyle(C.sunTint, 1);
          });
          slotBox.on('pointerdown', completeStep);
        } else {
          // Right-hand Parts Tray with generous draggable part (and click-to-snap fallback for accessibility!)
          var trayX = 1175;
          var trayY = 365;
          var tray = s.add.rectangle(trayX, trayY, 270, 350, C.paper1).setStrokeStyle(3.5, C.paper3);
          var trayHdr = s.add.text(trayX, trayY - 146, 'PARTS TRAY', {
            fontFamily: FONTS.display, fontSize: '18px', fontStyle: '800', color: CSS.ember
          }).setOrigin(0.5);
          var traySub = s.add.text(trayX, trayY - 118, 'Drag onto glowing port', {
            fontFamily: FONTS.text, fontSize: '15px', fontStyle: '700', color: CSS.ink2
          }).setOrigin(0.5);
          benchGroup.addMultiple([tray, trayHdr, traySub]);

          var partHomeX = trayX;
          var partHomeY = trayY - 10;
          activeSource = {x: partHomeX, y: partHomeY};

          var partContainer = s.add.container(partHomeX, partHomeY).setDepth(25);
          var partCard = s.add.rectangle(0, 0, 210, 108, C.paper0).setStrokeStyle(4, step.partColor || C.ember);
          var partChip = s.add.rectangle(0, 32, 186, 32, step.partColor || C.ember);
          var partTxt = s.add.text(0, 32, step.partLabel, {
            fontFamily: FONTS.display, fontSize: '17px', fontStyle: '800', color: CSS.paper1
          }).setOrigin(0.5);
          partContainer.add([partCard, partChip, partTxt]);

          if (step.partSprite && s.textures.exists(step.partSprite)) {
            var pImg = s.add.image(0, -16, step.partSprite).setDisplaySize(54, 54);
            partContainer.add(pImg);
          } else {
            var iconTxt = s.add.text(0, -16, step.partLabel.split(' ')[0], {
              fontSize: '36px'
            }).setOrigin(0.5);
            partContainer.add(iconTxt);
          }

          partContainer.setSize(210, 108);
          partContainer.setInteractive({useHandCursor: true, draggable: true});
          s.input.setDraggable(partContainer);
          benchGroup.add(partContainer);

          // Also add a decoy non-needed spare part in middle/senior tiers
          if (tier !== 'junior') {
            var spare = s.add.rectangle(trayX, trayY + 112, 190, 56, C.paper2).setStrokeStyle(2.5, C.paper3);
            var spareTxt = s.add.text(trayX, trayY + 112, '🔩 Spare Screws', {
              fontFamily: FONTS.text, fontSize: '16px', fontStyle: '700', color: CSS.ink2
            }).setOrigin(0.5);
            spare.setInteractive({useHandCursor: true});
            spare.on('pointerdown', function() {
              if (locked) return;
              TP.sfx('miss');
              spare.setFillStyle(C.jacTint, 1);
              spare.setStrokeStyle(3, C.jac);
              setBanner('Not those screws! Grab ' + step.partLabel + ' instead.', false);
            });
            benchGroup.addMultiple([spare, spareTxt]);
          }

          partContainer.on('drag', function(pointer, dragX, dragY) {
            if (locked) return;
            partContainer.x = dragX;
            partContainer.y = dragY;
            var dist = Phaser.Math.Distance.Between(dragX, dragY, tx, ty);
            slotBox.setFillStyle(dist <= 130 ? C.fynTint : C.paper0, 1);
          });

          partContainer.on('dragend', function() {
            if (locked) return;
            var dist = Phaser.Math.Distance.Between(partContainer.x, partContainer.y, tx, ty);
            if (dist <= 135) {
              partContainer.x = tx;
              partContainer.y = ty;
              partContainer.disableInteractive();
              completeStep();
            } else {
              // Gentle purple bounce back (NEVER red!)
              TP.sfx('miss');
              slotBox.setFillStyle(C.jacTint, 1);
              slotBox.setStrokeStyle(4, C.jac);
              setBanner('Almost! Drop ' + step.partLabel + ' right onto the glowing ' + step.targetLabel + '.', false);
              s.tweens.add({
                targets: partContainer,
                x: partHomeX,
                y: partHomeY,
                duration: 240,
                ease: 'Back.easeOut',
                onComplete: function() {
                  if (!locked) {
                    slotBox.setFillStyle(C.paper0, 1);
                    slotBox.setStrokeStyle(4, C.sun);
                  }
                }
              });
            }
          });
        }
      }

      var sceneConfig = {
        key: 'RepairShopScene',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
          this.load.image('part-laptop', 'thinka-art/g1w1/part-laptop.png');
          this.load.image('part-power', 'thinka-art/g1w1/part-power.png');
          this.load.image('part-mouse', 'thinka-art/g1w1/part-mouse.png');
          this.load.image('part-speaker', 'thinka-art/g1w1/part-speaker.png');
        },
        create: function() {
          scene = this;
          // Warm workshop paper backdrop
          this.add.rectangle(W / 2, H / 2, W, H, C.paper0);
          var grid = this.add.graphics();
          grid.lineStyle(1, C.paper3, 0.55);
          for (var x = 0; x < W; x += 48) grid.lineBetween(x, 0, x, H);
          for (var y = 0; y < H; y += 48) grid.lineBetween(0, y, W, y);

          // Top status bar inside canvas
          this.add.rectangle(W / 2, 48, W - 60, 68, C.paper1).setStrokeStyle(3, C.paper3);
          this.add.text(56, 48, 'THINKA REPAIR SHOP', {
            fontFamily: FONTS.display, fontSize: '26px', fontStyle: '800', color: CSS.ink
          }).setOrigin(0, 0.5);

          this.add.rectangle(535, 48, 340, 42, C.jacTint).setStrokeStyle(2.5, C.jac);
          this.add.text(535, 48, tierLabel(tier), {
            fontFamily: FONTS.display, fontSize: '17px', fontStyle: '800', color: CSS.jacDeep
          }).setOrigin(0.5);

          hudRepairs = this.add.text(850, 48, 'FIXED 0', {
            fontFamily: FONTS.display, fontSize: '20px', fontStyle: '800', color: CSS.fyn
          }).setOrigin(0.5);
          hudStreak = this.add.text(1025, 48, 'STREAK x0', {
            fontFamily: FONTS.display, fontSize: '20px', fontStyle: '800', color: CSS.ember
          }).setOrigin(0.5);
          hudStars = this.add.text(1215, 48, '★ 0', {
            fontFamily: FONTS.display, fontSize: '22px', fontStyle: '800', color: CSS.ink
          }).setOrigin(0.5);

          // Left column: Customer Ticket + Thinka Bot helper
          this.add.rectangle(250, 175, 420, 150, C.paper1).setStrokeStyle(3.5, C.ink);
          this.add.rectangle(250, 118, 416, 36, C.sunTint);
          stepBadge = this.add.text(60, 118, 'STEP 1 OF 1', {
            fontFamily: FONTS.display, fontSize: '15px', fontStyle: '800', color: CSS.ink
          }).setOrigin(0, 0.5);
          customerTitle = this.add.text(60, 158, '', {
            fontFamily: FONTS.display, fontSize: '21px', fontStyle: '800', color: CSS.ink
          }).setOrigin(0, 0.5);
          issueText = this.add.text(60, 196, '', {
            fontFamily: FONTS.text, fontSize: '17px', fontStyle: '700', color: CSS.ink2,
            wordWrap: {width: 380}
          }).setOrigin(0, 0.5);

          this.add.rectangle(250, 420, 420, 300, C.paper1).setStrokeStyle(3.5, C.paper3);
          if (this.textures.exists('thinka-bot')) {
            botImg = this.add.image(250, 355, 'thinka-bot').setDisplaySize(148, 148);
          } else {
            botImg = this.add.circle(250, 355, 56, C.tide).setStrokeStyle(4, C.ink);
          }
          botPrompt = this.add.text(250, 488, '', {
            fontFamily: FONTS.text, fontSize: '20px', fontStyle: '700', color: CSS.ink,
            align: 'center', wordWrap: {width: 380}
          }).setOrigin(0.5);

          // Bottom feedback bar
          feedbackBg = this.add.rectangle(W / 2, 650, W - 60, 62, C.jacTint).setStrokeStyle(3, C.jac);
          feedbackText = this.add.text(W / 2, 650, '', {
            fontFamily: FONTS.text, fontSize: '20px', fontStyle: '700', color: CSS.jacDeep
          }).setOrigin(0.5);

          buildBench(this);
          ready = true;
          active = true;
          updateHud();
        },
        update: function(time, delta) {
          if (!pulseTarget || reduced) return;
          pulsePhase += (delta || 16) * 0.005;
          var sc = 1 + Math.sin(pulsePhase) * 0.12;
          pulseTarget.setScale(sc);
        }
      };

      handle = TP.mount(hostEl, {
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

  root.ThinkaRepairShopPhaser = {
    mount: mount,
    JOBS: JOBS,
    tierForGrade: tierForGrade
  };
  root['ThinkaRepairShopPhaser'] = root.ThinkaRepairShopPhaser;
})(typeof window !== 'undefined' ? window : this);
