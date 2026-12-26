/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Term 1 Week 7 — Loops & Tidepool Patterns in Phaser 3 (Grades 1–9).
 *
 * Shared Phaser 3 Canvas 2D stage for loops.js (Gr 1–3) and tides.js (Gr 4–9).
 * Renders the animated coastal/tidepool scene, Thinka Bot pattern runner,
 * glowing loop-iteration badges (x1, x2, x3...), wave/sparkle particles on
 * each loop pass, and star celebrations on level complete.
 *
 * Signal & Paper palette — jacaranda (#8B6CF6) for mistakes, NEVER red.
 * 100% offline, Canvas 2D renderer, fits 1366x768 with zero scrolling.
 */
(function(root) {
  'use strict';

  var C = {
    paper0: 0xFBF6EC,
    paper1: 0xFFFFFF,
    paper2: 0xF2EADB,
    ink: 0x241C35,
    ink2: 0x5B5170,
    ember: 0xFF5A1F,
    sun: 0xFFC233,
    tide: 0x14B8A6,
    tideDark: 0x0E8A7D,
    tideLight: 0xCCF5F0,
    jac: 0x8B6CF6,
    jacTint: 0xECE6FF,
    fyn: 0x1FA463,
    sky: 0x3FA9F5,
    night0: 0x1B1530,
    night1: 0x2A2147
  };

  function tierForGrade(grade) {
    var g = Number(grade) || 2;
    if (g >= 7) return 'senior';
    if (g >= 4) return 'middle';
    return 'junior';
  }

  function missionsFor(tier) {
    if (tier === 'junior') {
      return [
        {
          title: 'Tidepool Steps · Count the Repeats',
          prompt: 'Pick how many times Thinka Bot repeats [Right] to reach the lighthouse!',
          targetRepeat: 4,
          patternLabel: '➡ Step Right',
          options: [2, 3, 4, 5],
          stars: 4
        },
        {
          title: 'Lighthouse Waves · Repeat 3',
          prompt: 'Collect all 3 glowing sea stars with one Repeat loop!',
          targetRepeat: 3,
          patternLabel: '➡ Step + ⭐ Star',
          options: [2, 3, 4, 5],
          stars: 3
        }
      ];
    }
    if (tier === 'middle') {
      return [
        {
          title: 'Coastal Tides · Arcade Loop Runner',
          prompt: 'Set how many times the loop repeats so Thinka Bot reaches all 5 sea stars!',
          targetRepeat: 5,
          patternLabel: '➡ East + 🌊 Scan',
          options: [3, 4, 5, 6],
          stars: 5
        },
        {
          title: 'Rock Steps · Fold 12 Blocks into 1 Loop',
          prompt: 'Repeat the 2-step rock pattern 4 times to light the beacon!',
          targetRepeat: 4,
          patternLabel: '➡ East, ⬇ South',
          options: [2, 3, 4, 6],
          stars: 4
        }
      ];
    }
    return [
      {
        title: 'Studio Tides · Survey Loop',
        prompt: 'Set exactly how many times the loop runs to check all 6 coast points!',
        targetRepeat: 6,
        patternLabel: 'for (i = 1..N) scanNode()',
        options: [3, 4, 5, 6],
        stars: 6
      },
      {
        title: 'Studio Tides · Beacon Cycle',
        prompt: 'Run the loop 4 full times so the lighthouse flashes in time!',
        targetRepeat: 4,
        patternLabel: 'repeat(N) { step(); pulse(); }',
        options: [2, 3, 4, 5],
        stars: 4
      }
    ];
  }

  var current = null;

  function canUse() {
    return !!(root.ThinkaPhaser && !root.ThinkaPhaser.disabled());
  }

  function mount(parentEl, opts) {
    if (!canUse() || !parentEl) return null;
    destroy();

    opts = opts || {};
    var grade = Number(opts.grade) || 2;
    var tier = opts.tier || tierForGrade(grade);
    var compact = !!opts.compact;
    var W = compact ? 920 : 1180;
    var H = compact ? 240 : 480;

    var missions = missionsFor(tier);
    var missionIndex = 0;
    var destroyed = false;
    var handle = null;
    var sceneRef = null;
    var chosenRepeat = 0;
    var iteration = 0;
    var running = false;
    var completed = false;
    var mistakes = 0;
    var botX = 110;
    var targetBotX = 110;
    var wobbleTimer = 0;
    var cheerTimer = 0;
    var loopTimer = null;
    var particles = [];
    var badges = [];
    var feedbackMsg = '';
    var uiButtons = {};
    var compactPrompt = opts.prompt || 'Tap to repeat the tidepool wave pattern!';

    var stage = root.document.createElement('div');
    stage.className = 'tk-phaser-stage w7-phaser-stage' + (compact ? ' is-compact' : '');
    stage.style.width = '100%';
    stage.style.maxWidth = W + 'px';
    stage.style.height = compact ? '210px' : '450px';
    stage.style.maxHeight = compact ? '28vh' : 'calc(100vh - 220px)';
    stage.style.margin = '0 auto';
    stage.style.borderRadius = '16px';
    stage.style.overflow = 'hidden';
    stage.style.border = '3px solid #241C35';
    stage.style.background = '#FBF6EC';
    if (!compact) parentEl.innerHTML = '';
    parentEl.appendChild(stage);

    function playSfx(name) {
      if (root.ThinkaPhaser && root.ThinkaPhaser.sfx) root.ThinkaPhaser.sfx(name);
    }

    function curMission() {
      return missions[Math.min(missionIndex, missions.length - 1)];
    }

    function stoneX(idx, total) {
      var left = compact ? 110 : 88;
      var right = compact ? (W - 140) : 575;
      if (total <= 1) return left;
      return left + ((right - left) * idx) / total;
    }

    function spawnParticles(x, y, colors, count) {
      for (var i = 0; i < (count || 16); i++) {
        var ang = (Math.PI * 2 * i) / (count || 16) + Math.random() * 0.35;
        var spd = 65 + Math.random() * 140;
        particles.push({
          x: x, y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          r: 4 + Math.random() * 5,
          life: 0.75 + Math.random() * 0.35,
          maxLife: 1.0,
          color: colors[i % colors.length]
        });
      }
    }

    function resetRun() {
      var m = curMission();
      iteration = 0;
      badges = [];
      running = false;
      botX = stoneX(0, m.targetRepeat);
      targetBotX = botX;
      if (loopTimer) {
        root.clearTimeout(loopTimer);
        loopTimer = null;
      }
    }

    function selectRepeat(n) {
      if (running || completed || compact) return;
      chosenRepeat = Number(n) || 0;
      feedbackMsg = 'Repeat ×' + chosenRepeat + ' selected — press Run Loop!';
      playSfx('click');
      if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
    }

    function runLoop() {
      if (running || completed || compact) return;
      var m = curMission();
      if (!chosenRepeat) {
        mistakes++;
        wobbleTimer = 0.6;
        feedbackMsg = 'Pick a repeat number (×2..×6) first!';
        playSfx('wrong');
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
        return;
      }
      resetRun();
      running = true;
      feedbackMsg = 'Running loop ×' + chosenRepeat + '...';
      if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();

      var stepDelay = opts.fast ? 55 : 320;
      var step = 0;

      function tickLoop() {
        if (destroyed) return;
        step++;
        iteration = step;
        var clampedIdx = Math.min(step, m.targetRepeat);
        targetBotX = stoneX(clampedIdx, m.targetRepeat);
        var by = compact ? 176 : 300;
        badges.push({n: step, x: targetBotX, y: by - 68});
        spawnParticles(targetBotX, by, [C.tide, C.sun, C.paper1], 14);
        playSfx('pop');
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();

        if (step >= chosenRepeat) {
          running = false;
          if (chosenRepeat === m.targetRepeat) {
            cheerTimer = 1.0;
            spawnParticles(targetBotX, by - 20, [C.fyn, C.sun, C.ember, C.tide], 26);
            playSfx('win');
            if (opts.onAttempt) opts.onAttempt(true);
            feedbackMsg = 'Spot on! Repeat ×' + m.targetRepeat + ' lit the lighthouse!';
            if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
            if (missionIndex + 1 < missions.length) {
              loopTimer = root.setTimeout(function() {
                if (destroyed) return;
                missionIndex++;
                chosenRepeat = 0;
                feedbackMsg = '';
                resetRun();
                if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
              }, opts.fast ? 90 : 1000);
            } else {
              completed = true;
              var stars = mistakes === 0 ? 3 : (mistakes <= 2 ? 2 : 1);
              if (opts.onComplete) {
                loopTimer = root.setTimeout(function() {
                  if (!destroyed) opts.onComplete({stars: stars, mistakes: mistakes});
                }, opts.fast ? 80 : 900);
              }
            }
          } else {
            mistakes++;
            wobbleTimer = 0.7;
            spawnParticles(targetBotX, by, [C.jac, C.jacTint], 12);
            playSfx('wrong');
            if (opts.onAttempt) opts.onAttempt(false);
            feedbackMsg = chosenRepeat < m.targetRepeat ?
                'Not quite enough repeats — count the sea stars and try a bigger loop!' :
                'A little too far — count the sea stars and try a smaller loop!';
            if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
          }
          return;
        }
        loopTimer = root.setTimeout(tickLoop, stepDelay);
      }

      loopTimer = root.setTimeout(tickLoop, opts.fast ? 30 : 180);
    }

    function createScene() {
      return {
        key: 'ThinkaW7Phaser',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
        },
        create: function() {
          sceneRef = this;
          this._t = 0;
          this._bg = this.add.graphics().setDepth(0);
          this._seaGfx = this.add.graphics().setDepth(2);
          this._stageGfx = this.add.graphics().setDepth(5);
          this._botGfx = this.add.graphics().setDepth(8);
          this._uiGfx = this.add.graphics().setDepth(10);
          this._fxGfx = this.add.graphics().setDepth(15);
          this._badgeTexts = [];

          if (this.textures.exists('thinka-bot')) {
            this._botSprite = this.add.image(0, 0, 'thinka-bot').setDepth(9);
          } else {
            this._botSprite = null;
          }

          resetRun();

          var header = tier === 'junior' ? 'Week 7 · Loops & Tidepools' :
              (tier === 'middle' ? 'Week 7 · Arcade Tides' : 'Week 7 · Studio Tides');

          this._hudTitle = this.add.text(22, 22, header, {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: compact ? '15px' : '18px',
            fontStyle: 'bold',
            color: '#FBF6EC'
          }).setOrigin(0, 0.5).setDepth(20);

          this._hudRight = this.add.text(W - 22, 22, '', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: compact ? '14px' : '16px',
            fontStyle: 'bold',
            color: '#FFC233'
          }).setOrigin(1, 0.5).setDepth(20);

          this._iterPill = this.add.text(compact ? W * 0.5 : 370, compact ? 66 : 124, 'Loop ×0', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: compact ? '18px' : '22px',
            fontStyle: 'bold',
            color: '#FFFFFF',
            backgroundColor: '#14B8A6',
            padding: {x: 16, y: 6}
          }).setOrigin(0.5).setDepth(20);

          if (!compact) {
            this._promptText = this.add.text(36, 74, '', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '17px',
              fontStyle: 'bold',
              color: '#241C35',
              backgroundColor: '#FFFFFF',
              padding: {x: 14, y: 6}
            }).setOrigin(0, 0.5).setDepth(20);

            this._feedbackText = this.add.text(36, H - 22, '', {
              fontFamily: root.ThinkaPhaser.FONTS.text,
              fontSize: '16px',
              fontStyle: 'bold',
              color: '#8B6CF6'
            }).setOrigin(0, 0.5).setDepth(20);

            this._panelTitle = this.add.text(756, 76, 'Loop Builder', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '20px',
              fontStyle: 'bold',
              color: '#241C35'
            }).setOrigin(0, 0.5).setDepth(20);

            this._patternText = this.add.text(756, 134, '', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '18px',
              fontStyle: 'bold',
              color: '#0E8A7D'
            }).setOrigin(0, 0.5).setDepth(20);

            this._buildControls();
          }

          this._syncHud();
        },
        update: function(time, delta) {
          var dt = Math.min(0.05, (delta || 16) / 1000);
          this._t += dt;
          if (wobbleTimer > 0) wobbleTimer = Math.max(0, wobbleTimer - dt);
          if (cheerTimer > 0) cheerTimer = Math.max(0, cheerTimer - dt);
          botX += (targetBotX - botX) * Math.min(1, dt * 12);

          this._drawBackdrop();
          this._drawSea();
          this._drawStonesAndLighthouse();
          this._drawBot();
          this._drawPanel();
          this._drawParticles(dt);
        },
        extend: {
        _buildControls: function() {
          var self = this;
          this._optZones = [];
          this._optTexts = [];
          var m = curMission();
          for (var i = 0; i < 4; i++) {
            (function(idx) {
              var bx = 856 + (idx % 2) * 172;
              var by = 224 + Math.floor(idx / 2) * 68;
              var val = m.options[idx];
              uiButtons['X' + val] = {x: bx, y: by, w: 144, h: 52};
              var zone = self.add.zone(bx, by, 144, 52).setDepth(25).setInteractive({useHandCursor: true});
              var txt = self.add.text(bx, by, '×' + val, {
                fontFamily: root.ThinkaPhaser.FONTS.display,
                fontSize: '22px',
                fontStyle: 'bold',
                color: '#241C35'
              }).setOrigin(0.5).setDepth(22);
              zone.on('pointerdown', function() {
                var cm = curMission();
                selectRepeat(cm.options[idx]);
              });
              self._optZones.push({x: bx, y: by, w: 144, h: 52, idx: idx});
              self._optTexts.push(txt);
            })(i);
          }

          uiButtons.RUN = {x: 942, y: 382, w: 316, h: 54};
          var runZone = self.add.zone(942, 382, 316, 54).setDepth(25).setInteractive({useHandCursor: true});
          self.add.text(942, 382, '▶ Run Loop', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '20px',
            fontStyle: 'bold',
            color: '#FFFFFF'
          }).setOrigin(0.5).setDepth(22);
          runZone.on('pointerdown', runLoop);
        },
        _syncHud: function() {
          var m = curMission();
          if (this._hudRight) {
            this._hudRight.setText(compact ?
                ('Wave Loop ×' + iteration) :
                ('Mission ' + (missionIndex + 1) + '/' + missions.length + '  ·  Stars: ' + m.stars));
          }
          if (this._iterPill) {
            this._iterPill.setText(iteration > 0 ? ('Loop Pass ×' + iteration) : 'Ready to Loop');
            this._iterPill.setStyle({backgroundColor: iteration > 0 ? '#FF5A1F' : '#14B8A6'});
          }
          if (this._promptText) this._promptText.setText(m.prompt);
          if (this._patternText) this._patternText.setText('Pattern: ' + m.patternLabel);
          if (this._feedbackText) {
            this._feedbackText.setText(feedbackMsg || '');
            this._feedbackText.setColor(completed || cheerTimer > 0 ? '#1FA463' : '#8B6CF6');
          }
          if (this._optTexts) {
            uiButtons = {RUN: uiButtons.RUN};
            for (var i = 0; i < this._optTexts.length; i++) {
              var val = m.options[i];
              this._optTexts[i].setText('Repeat ×' + val);
              this._optTexts[i].setColor(chosenRepeat === val ? '#FFFFFF' : '#241C35');
              var z = this._optZones[i];
              uiButtons['X' + val] = {x: z.x, y: z.y, w: z.w, h: z.h};
            }
          }
        },
        _drawBackdrop: function() {
          var g = this._bg;
          g.clear();
          g.fillStyle(tier === 'senior' ? C.night0 : C.paper0, 1);
          g.fillRect(0, 0, W, H);
          g.fillStyle(C.ink, 1);
          g.fillRect(0, 0, W, 44);
          g.fillStyle(C.tide, 1);
          g.fillRect(0, 41, W, 3);
        },
        _drawSea: function() {
          var g = this._seaGfx;
          g.clear();
          var seaLeft = 24;
          var seaTop = compact ? 92 : 158;
          var seaW = compact ? (W - 48) : 684;
          var seaH = compact ? (H - 110) : 284;

          // Coastal sky + tidepool card
          g.fillStyle(C.tideLight, 1);
          g.fillRoundedRect(seaLeft, seaTop, seaW, seaH, 16);
          g.fillStyle(C.tide, 0.78);
          g.fillRoundedRect(seaLeft, seaTop + seaH * 0.48, seaW, seaH * 0.52, 14);

          // Animated rolling waves
          for (var row = 0; row < 3; row++) {
            var wy = seaTop + seaH * (0.56 + row * 0.14);
            g.lineStyle(3, C.paper1, 0.45 - row * 0.1);
            g.beginPath();
            for (var x = seaLeft + 16; x < seaLeft + seaW - 16; x += 18) {
              var y = wy + Math.sin(this._t * 3 + x * 0.04 + row * 1.5) * 6;
              if (x === seaLeft + 16) g.moveTo(x, y);
              else g.lineTo(x, y);
            }
            g.strokePath();
          }

          g.lineStyle(3, C.ink, 1);
          g.strokeRoundedRect(seaLeft, seaTop, seaW, seaH, 16);
        },
        _drawStonesAndLighthouse: function() {
          var g = this._stageGfx;
          g.clear();
          var m = curMission();
          var by = compact ? 188 : 316;

          // Stepping stones & glowing sea stars
          for (var i = 0; i <= m.targetRepeat; i++) {
            var sx = stoneX(i, m.targetRepeat);
            g.fillStyle(C.paper2, 1);
            g.fillEllipse(sx, by + 26, 74, 24);
            g.lineStyle(2.5, C.ink, 1);
            g.strokeEllipse(sx, by + 26, 74, 24);

            if (i > 0) {
              var lit = i <= iteration;
              g.fillStyle(lit ? C.sun : C.paper1, 1);
              g.fillCircle(sx, by - 4, lit ? 16 : 12);
              g.lineStyle(2.5, C.ink, 1);
              g.strokeCircle(sx, by - 4, lit ? 16 : 12);
              if (lit) {
                g.fillStyle(C.ember, 0.9);
                g.fillCircle(sx, by - 4, 6);
              }
            }
          }

          // Lighthouse on the far right of the tidepool
          var lx = stoneX(m.targetRepeat, m.targetRepeat) + (compact ? 64 : 44);
          var ly = by + 22;
          g.fillStyle(C.paper1, 1);
          g.fillRect(lx - 18, ly - 88, 36, 88);
          g.fillStyle(C.ember, 1);
          g.fillRect(lx - 18, ly - 66, 36, 18);
          g.fillRect(lx - 18, ly - 32, 36, 18);
          g.lineStyle(3, C.ink, 1);
          g.strokeRect(lx - 18, ly - 88, 36, 88);
          // Beacon dome & glow
          var glow = 0.25 + 0.2 * Math.sin(this._t * 5);
          g.fillStyle(C.sun, glow + (cheerTimer > 0 ? 0.35 : 0));
          g.fillCircle(lx, ly - 98, 34);
          g.fillStyle(C.sun, 1);
          g.fillCircle(lx, ly - 98, 14);
          g.lineStyle(2.5, C.ink, 1);
          g.strokeCircle(lx, ly - 98, 14);
        },
        _drawBot: function() {
          var g = this._botGfx;
          g.clear();
          var by = compact ? 182 : 308;
          var wob = wobbleTimer > 0 ? Math.sin(this._t * 46) * 7 : 0;
          var hop = cheerTimer > 0 ? -Math.abs(Math.sin(this._t * 14)) * 14 : Math.sin(this._t * 4) * 3;
          var bx = botX + wob;
          var y = by + hop;

          if (wobbleTimer > 0) {
            g.fillStyle(C.jac, 0.32);
            g.fillCircle(bx, y, 36);
          }
          if (this._botSprite) {
            this._botSprite.setPosition(bx, y - 6);
            this._botSprite.setDisplaySize(compact ? 52 : 62, compact ? 52 : 62);
            this._botSprite.setTint(wobbleTimer > 0 ? C.jac : 0xFFFFFF);
          } else {
            g.fillStyle(wobbleTimer > 0 ? C.jac : C.ember, 1);
            g.fillRoundedRect(bx - 20, y - 24, 40, 40, 10);
            g.lineStyle(3, C.ink, 1);
            g.strokeRoundedRect(bx - 20, y - 24, 40, 40, 10);
          }
        },
        _drawPanel: function() {
          if (compact || !this._optZones) return;
          var g = this._uiGfx;
          g.clear();
          var m = curMission();

          g.fillStyle(C.paper1, 1);
          g.fillRoundedRect(732, 56, 424, 392, 16);
          g.lineStyle(3, C.ink, 1);
          g.strokeRoundedRect(732, 56, 424, 392, 16);

          // Pattern box
          g.fillStyle(C.tideLight, 0.65);
          g.fillRoundedRect(746, 106, 396, 56, 12);
          g.lineStyle(2, C.tideDark, 0.6);
          g.strokeRoundedRect(746, 106, 396, 56, 12);

          // Option buttons
          this._optZones.forEach(function(z) {
            var val = m.options[z.idx];
            var active = chosenRepeat === val;
            g.fillStyle(C.ink, 1);
            g.fillRoundedRect(z.x - z.w / 2, z.y - z.h / 2 + 4, z.w, z.h, 12);
            g.fillStyle(active ? C.ember : C.paper0, 1);
            g.fillRoundedRect(z.x - z.w / 2, z.y - z.h / 2, z.w, z.h, 12);
            g.lineStyle(2.5, C.ink, 1);
            g.strokeRoundedRect(z.x - z.w / 2, z.y - z.h / 2, z.w, z.h, 12);
          });

          // Run button
          var rb = uiButtons.RUN;
          g.fillStyle(C.ink, 1);
          g.fillRoundedRect(rb.x - rb.w / 2, rb.y - rb.h / 2 + 4, rb.w, rb.h, 12);
          g.fillStyle(C.fyn, 1);
          g.fillRoundedRect(rb.x - rb.w / 2, rb.y - rb.h / 2, rb.w, rb.h, 12);
          g.lineStyle(2.5, C.ink, 1);
          g.strokeRoundedRect(rb.x - rb.w / 2, rb.y - rb.h / 2, rb.w, rb.h, 12);
        },
        _drawParticles: function(dt) {
          var g = this._fxGfx;
          g.clear();
          for (var i = particles.length - 1; i >= 0; i--) {
            var p = particles[i];
            p.life -= dt;
            if (p.life <= 0) {
              particles.splice(i, 1);
              continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 160 * dt;
            g.fillStyle(p.color, Math.max(0, p.life / p.maxLife));
            g.fillCircle(p.x, p.y, p.r);
          }
        }
        }
      };
    }

    root.ThinkaPhaser.load(function(Phaser) {
      if (destroyed) return;
      handle = root.ThinkaPhaser.mount(stage, {
        width: W,
        height: H,
        backgroundColor: '#FBF6EC',
        scene: createScene(Phaser)
      });
    }, function() {
      if (!destroyed && opts.onFallback) opts.onFallback();
    });

    current = {
      selectRepeat: selectRepeat,
      runLoop: runLoop,
      pulseWave: function(count) {
        iteration = Math.max(1, Number(count) || (iteration + 1));
        var m = curMission();
        targetBotX = stoneX(Math.min(iteration, m.targetRepeat), m.targetRepeat);
        spawnParticles(targetBotX, compact ? 176 : 300, [C.tide, C.sun, C.fyn], 16);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
      },
      celebrate: function() {
        cheerTimer = 1.0;
        spawnParticles(targetBotX, compact ? 160 : 280, [C.fyn, C.sun, C.ember, C.tide], 24);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
      },
      debug: function() {
        var m = curMission();
        return {
          ready: !!sceneRef,
          renderer: 'canvas',
          tier: tier,
          week: 7,
          compact: compact,
          prompt: compact ? compactPrompt : m.prompt,
          repeatCount: chosenRepeat,
          targetRepeat: m.targetRepeat,
          iteration: iteration,
          missionIndex: missionIndex,
          completed: completed,
          mistakes: mistakes,
          buttons: uiButtons
        };
      },
      destroy: function() {
        destroyed = true;
        if (loopTimer) {
          root.clearTimeout(loopTimer);
          loopTimer = null;
        }
        if (handle && handle.destroy) handle.destroy();
        handle = null;
        sceneRef = null;
        if (stage.parentNode) stage.parentNode.removeChild(stage);
      }
    };
    return current;
  }

  function destroy() {
    if (current) {
      var c = current;
      current = null;
      c.destroy();
    }
  }

  root.ThinkaW7Phaser = {
    canUse: canUse,
    mount: mount,
    destroy: destroy,
    get current() { return current; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
