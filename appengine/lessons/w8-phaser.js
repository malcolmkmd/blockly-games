/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Term 1 Week 8 — Debugging & Signal Tower Launch in Phaser 3 (Grades 1–9).
 *
 * Shared Phaser 3 Canvas 2D stage for debug.js (Gr 1–3) and launch.js (Gr 4–9).
 *   - kind === 'debug': Crawling purple code bugs (matching Bug Squash polish),
 *     Thinka Bot scanning/highlighting the faulty step, squash particle burst
 *     on fix, and jacaranda (#8B6CF6) try-again feedback.
 *   - kind === 'launch': Signal Tower / Arcade Launch preview stage with
 *     animated 8-week lamps, launch countdown, and celebration particles.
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
    jac: 0x8B6CF6,
    jacDeep: 0x6E4FE0,
    jacTint: 0xECE6FF,
    fyn: 0x1FA463,
    sky: 0x3FA9F5,
    night0: 0x1B1530,
    night1: 0x2A2147,
    night2: 0x3D335C
  };

  function tierForGrade(grade) {
    var g = Number(grade) || 2;
    if (g >= 7) return 'senior';
    if (g >= 4) return 'middle';
    return 'junior';
  }

  function debugPuzzlesFor(tier) {
    if (tier === 'junior') {
      return [
        {
          prompt: 'Tap the broken step to squash the purple code bug!',
          fix: 'Fixed: Move Right instead of Up!',
          rows: [
            {label: '▶  Start at the depot', color: C.fyn},
            {label: '➡  Move Right', color: C.sky},
            {label: '⬆  Move Up (wrong way!)', color: C.jac, bug: true},
            {label: '⭐  Light the Signal Tower', color: C.sun}
          ]
        },
        {
          prompt: 'One more bug! Spot the silly step and squash it!',
          fix: 'Fixed: Repeat 4 waves cleanly!',
          rows: [
            {label: '▶  Start loop', color: C.fyn},
            {label: '💤  Fall asleep on the track!', color: C.jac, bug: true},
            {label: '➡  Step to the beacon', color: C.sky},
            {label: '🚀  Launch Signal', color: C.ember}
          ]
        }
      ];
    }
    if (tier === 'middle') {
      return [
        {
          prompt: 'Gremlin Trace: Tap the faulty block in the Arcade Crew program!',
          fix: 'Fixed: Turn Right to stay on the trail!',
          rows: [
            {label: '1.  moveForward(2)', color: C.sky},
            {label: '2.  turnLeft()  // hits canyon wall!', color: C.jac, bug: true},
            {label: '3.  collectDrop()', color: C.tide},
            {label: '4.  lightTowerLamp()', color: C.fyn}
          ]
        },
        {
          prompt: 'Fix the loop counter bug before the Signal Tower launches!',
          fix: 'Fixed: repeat(4) matches all 4 sea stars!',
          rows: [
            {label: '1.  resetTideBot()', color: C.fyn},
            {label: '2.  repeat(99) { step() }  // too many!', color: C.jac, bug: true},
            {label: '3.  checkBeacon()', color: C.sky},
            {label: '4.  publishToPlaySwap()', color: C.ember}
          ]
        }
      ];
    }
    return [
      {
        prompt: 'Studio Debug: Locate and squash the logic bug before launch!',
        fix: 'Fixed: score >= target unlocks the launch gate!',
        rows: [
          {label: 'let energy = 10;', color: C.sky},
          {label: 'if (score < 0) launchTower();  // unreachable!', color: C.jac, bug: true},
          {label: 'for (let i = 0; i < 8; i++) lightLamp(i);', color: C.tide},
          {label: 'return publishCart("Play-Swap");', color: C.fyn}
        ]
      },
      {
        prompt: 'Final pre-flight check: squash the off-by-one bug!',
        fix: 'Fixed: i < lamps.length lights all 8 lamps!',
        rows: [
          {label: 'const lamps = [1, 2, 3, 4, 5, 6, 7, 8];', color: C.sky},
          {label: 'let lit = 0;', color: C.tide},
          {label: 'while (lit > 8) { lit++; }  // never runs!', color: C.jac, bug: true},
          {label: 'launchSignalTower(lit);', color: C.ember}
        ]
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
    var kind = opts.kind || 'debug'; // 'debug' | 'launch'
    var compact = !!opts.compact;
    var W = compact ? 920 : 1180;
    var H = compact ? 240 : 480;

    var puzzles = debugPuzzlesFor(tier);
    var puzzleIndex = 0;
    var destroyed = false;
    var handle = null;
    var sceneRef = null;
    var fixedCount = 0;
    var mistakes = 0;
    var lampsLit = Number(opts.lampsLit) || (kind === 'launch' ? 8 : 0);
    var launched = false;
    var countdown = 0;
    var completed = false;
    var wobbleTimer = 0;
    var cheerTimer = 0;
    var bugSquashed = false;
    var particles = [];
    var feedbackMsg = '';
    var rowCenters = [];
    var launchBtn = {x: W * 0.72, y: H * 0.64, w: 240, h: 58};
    var timerId = null;

    var stage = root.document.createElement('div');
    stage.className = 'tk-phaser-stage w8-phaser-stage' + (compact ? ' is-compact' : '');
    stage.style.width = '100%';
    stage.style.maxWidth = W + 'px';
    stage.style.height = compact ? '210px' : '450px';
    stage.style.maxHeight = compact ? '28vh' : 'calc(100vh - 220px)';
    stage.style.margin = '0 auto';
    stage.style.borderRadius = '16px';
    stage.style.overflow = 'hidden';
    stage.style.border = '3px solid #241C35';
    stage.style.background = '#1B1530';
    if (!compact) parentEl.innerHTML = '';
    parentEl.appendChild(stage);

    function playSfx(name) {
      if (root.ThinkaPhaser && root.ThinkaPhaser.sfx) root.ThinkaPhaser.sfx(name);
    }

    function curPuzzle() {
      return puzzles[Math.min(puzzleIndex, puzzles.length - 1)];
    }

    function bugRowIndex() {
      var p = curPuzzle();
      for (var i = 0; i < p.rows.length; i++) {
        if (p.rows[i].bug) return i;
      }
      return 1;
    }

    function spawnBurst(x, y, colors, count) {
      for (var i = 0; i < (count || 20); i++) {
        var ang = (Math.PI * 2 * i) / (count || 20) + Math.random() * 0.3;
        var spd = 80 + Math.random() * 170;
        particles.push({
          x: x, y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          r: 4 + Math.random() * 6,
          life: 0.8 + Math.random() * 0.4,
          maxLife: 1.1,
          color: colors[i % colors.length]
        });
      }
    }

    function tapRow(idx) {
      if (kind !== 'debug' || bugSquashed || completed) return;
      var p = curPuzzle();
      var row = p.rows[idx];
      if (!row) return;
      var rc = rowCenters[idx] || {x: W * 0.5, y: H * 0.5};

      if (row.bug) {
        bugSquashed = true;
        fixedCount++;
        cheerTimer = 1.0;
        feedbackMsg = p.fix;
        spawnBurst(rc.x, rc.y, [C.jac, C.sun, C.fyn, C.ember], 28);
        playSfx('win');
        if (opts.onAttempt) opts.onAttempt(true);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();

        if (!compact) {
          if (puzzleIndex + 1 < puzzles.length) {
            timerId = root.setTimeout(function() {
              if (destroyed) return;
              puzzleIndex++;
              bugSquashed = false;
              feedbackMsg = '';
              if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
            }, opts.fast ? 90 : 950);
          } else {
            // Transition smoothly to the Signal Tower launch celebration!
            timerId = root.setTimeout(function() {
              if (destroyed) return;
              kind = 'launch';
              lampsLit = 8;
              feedbackMsg = 'All bugs squashed! Press Launch Signal Tower!';
              if (sceneRef && sceneRef._rebuildForKind) sceneRef._rebuildForKind();
            }, opts.fast ? 90 : 900);
          }
        }
      } else {
        mistakes++;
        wobbleTimer = 0.6;
        feedbackMsg = 'That step looks healthy — tap the row with the crawling purple bug!';
        spawnBurst(rc.x, rc.y, [C.jac, C.jacTint], 10);
        playSfx('wrong');
        if (opts.onAttempt) opts.onAttempt(false);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
      }
    }

    function triggerLaunch() {
      if (launched || completed) return;
      launched = true;
      countdown = 3;
      playSfx('pop');
      feedbackMsg = 'Countdown: 3...';
      if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();

      var tickMs = opts.fast ? 45 : 420;
      function stepCountdown() {
        if (destroyed) return;
        countdown--;
        if (countdown > 0) {
          feedbackMsg = 'Countdown: ' + countdown + '...';
          playSfx('tick');
          spawnBurst(W * 0.34, H * 0.28, [C.sun, C.tide, C.ember], 12);
          if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
          timerId = root.setTimeout(stepCountdown, tickMs);
        } else {
          cheerTimer = 1.5;
          completed = true;
          feedbackMsg = 'LAUNCHED! Your Term 1 Signal Tower is live!';
          playSfx('win');
          spawnBurst(W * 0.34, H * 0.22, [C.ember, C.sun, C.fyn, C.tide, C.jac], 40);
          spawnBurst(W * 0.55, H * 0.32, [C.sun, C.fyn, C.ember], 28);
          if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
          if (opts.onComplete) {
            var stars = mistakes === 0 ? 3 : (mistakes <= 2 ? 2 : 1);
            timerId = root.setTimeout(function() {
              if (!destroyed) opts.onComplete({stars: stars, fixedCount: fixedCount, mistakes: mistakes});
            }, opts.fast ? 80 : 1000);
          }
        }
      }
      timerId = root.setTimeout(stepCountdown, tickMs);
    }

    function createScene() {
      return {
        key: 'ThinkaW8Phaser',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
        },
        create: function() {
          sceneRef = this;
          this._t = 0;
          this._bg = this.add.graphics().setDepth(0);
          this._mainGfx = this.add.graphics().setDepth(4);
          this._bugGfx = this.add.graphics().setDepth(9);
          this._fxGfx = this.add.graphics().setDepth(16);
          this._dynObjects = [];

          if (this.textures.exists('thinka-bot')) {
            this._botSprite = this.add.image(130, H * 0.58, 'thinka-bot').setDepth(8);
          } else {
            this._botSprite = null;
          }

          var title = tier === 'junior' ? 'Week 8 · Bug Squash & Signal Tower' :
              (tier === 'middle' ? 'Week 8 · Arcade Debug & Launch' : 'Week 8 · Studio Debug & Launch');

          this._hudTitle = this.add.text(22, 22, title, {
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

          this._promptText = this.add.text(W * 0.5, compact ? 66 : 74, '', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: compact ? '17px' : '21px',
            fontStyle: 'bold',
            color: '#241C35',
            backgroundColor: '#FBF6EC',
            padding: {x: 16, y: 6}
          }).setOrigin(0.5).setDepth(20);

          this._feedbackText = this.add.text(W * 0.5, H - 22, '', {
            fontFamily: root.ThinkaPhaser.FONTS.text,
            fontSize: compact ? '14px' : '17px',
            fontStyle: 'bold',
            color: '#FFC233'
          }).setOrigin(0.5).setDepth(20);

          this._rebuildForKind();
        },
        update: function(time, delta) {
          var dt = Math.min(0.05, (delta || 16) / 1000);
          this._t += dt;
          if (wobbleTimer > 0) wobbleTimer = Math.max(0, wobbleTimer - dt);
          if (cheerTimer > 0) cheerTimer = Math.max(0, cheerTimer - dt);

          this._drawBackdrop();
          if (kind === 'debug') this._drawDebugStage();
          else this._drawLaunchStage();
          this._drawParticles(dt);
        },
        extend: {
        _clearDyn: function() {
          for (var i = 0; i < this._dynObjects.length; i++) {
            if (this._dynObjects[i] && this._dynObjects[i].destroy) this._dynObjects[i].destroy();
          }
          this._dynObjects = [];
        },
        _rebuildForKind: function() {
          var self = this;
          this._clearDyn();
          rowCenters = [];

          if (kind === 'debug') {
            var rx = compact ? 220 : 280;
            var rw = compact ? 650 : 840;
            var rh = compact ? 38 : 66;
            var gap = compact ? 8 : 14;
            var startY = compact ? 104 : 132;
            this._rowTexts = [];
            for (var i = 0; i < 4; i++) {
              (function(idx) {
                var cy = startY + idx * (rh + gap) + rh * 0.5;
                var cx = rx + rw * 0.5;
                rowCenters.push({x: cx, y: cy, rx: rx, ry: cy - rh * 0.5, rw: rw, rh: rh});
                var txt = self.add.text(rx + 22, cy, '', {
                  fontFamily: root.ThinkaPhaser.FONTS.display,
                  fontSize: compact ? '16px' : '21px',
                  fontStyle: 'bold',
                  color: '#241C35'
                }).setOrigin(0, 0.5).setDepth(12);
                self._dynObjects.push(txt);
                self._rowTexts.push(txt);
                if (!compact) {
                  var z = self.add.zone(cx, cy, rw, rh).setDepth(25).setInteractive({useHandCursor: true});
                  z.on('pointerdown', function() { tapRow(idx); });
                  self._dynObjects.push(z);
                }
              })(i);
            }
          } else {
            // Launch tower interactive button
            if (!compact) {
              var b = launchBtn;
              var lz = this.add.zone(b.x, b.y, b.w, b.h).setDepth(25).setInteractive({useHandCursor: true});
              var lt = this.add.text(b.x, b.y, '🚀 Launch Signal', {
                fontFamily: root.ThinkaPhaser.FONTS.display,
                fontSize: '21px',
                fontStyle: 'bold',
                color: '#FFFFFF'
              }).setOrigin(0.5).setDepth(22);
              lz.on('pointerdown', triggerLaunch);
              this._dynObjects.push(lz, lt);
            }
          }
          this._syncHud();
        },
        _syncHud: function() {
          if (kind === 'debug') {
            var p = curPuzzle();
            if (this._promptText) this._promptText.setText(opts.prompt || p.prompt);
            if (this._hudRight) this._hudRight.setText('Bugs Fixed: ' + fixedCount + '/' + puzzles.length);
            if (this._rowTexts) {
              for (var i = 0; i < this._rowTexts.length; i++) {
                var r = p.rows[i];
                this._rowTexts[i].setText(r ? ((r.bug && bugSquashed) ? ('✓  ' + p.fix) : r.label) : '');
              }
            }
          } else {
            if (this._promptText) {
              this._promptText.setText(opts.prompt || 'All 8 Week Lamps lit! Launch your Signal Tower!');
            }
            if (this._hudRight) this._hudRight.setText('Tower Lamps: ' + lampsLit + '/8');
          }
          if (this._feedbackText) {
            this._feedbackText.setText(feedbackMsg || '');
            this._feedbackText.setColor(completed || cheerTimer > 0 ? '#1FA463' : '#ECE6FF');
          }
        },
        _drawBackdrop: function() {
          var g = this._bg;
          g.clear();
          g.fillStyle(C.night0, 1);
          g.fillRect(0, 0, W, H);
          // Ambient stars
          for (var s = 0; s < 18; s++) {
            var sx = 40 + ((s * 97) % (W - 80));
            var sy = 56 + ((s * 53) % (H - 110));
            var a = 0.25 + 0.45 * Math.abs(Math.sin(this._t * 1.8 + s));
            g.fillStyle(C.sun, a);
            g.fillCircle(sx, sy, (s % 3) + 1.5);
          }
          g.fillStyle(C.ink, 1);
          g.fillRect(0, 0, W, 44);
          g.fillStyle(kind === 'debug' ? C.jac : C.ember, 1);
          g.fillRect(0, 41, W, 3);
        },
        _drawDebugStage: function() {
          var g = this._mainGfx;
          var bg = this._bugGfx;
          g.clear();
          bg.clear();

          // Thinka Bot scanner on the left
          var bx = compact ? 110 : 140;
          var by = compact ? 175 : 275;
          var wob = wobbleTimer > 0 ? Math.sin(this._t * 48) * 7 : 0;
          var hop = cheerTimer > 0 ? -Math.abs(Math.sin(this._t * 14)) * 12 : Math.sin(this._t * 3.5) * 4;

          // Scanner beam sweeping across code rows
          var scanIdx = Math.floor(this._t * 1.8) % 4;
          var scanRow = rowCenters[bugRowIndex()] || rowCenters[scanIdx];
          if (scanRow && !bugSquashed) {
            g.fillStyle(C.tide, 0.14);
            g.fillTriangle(bx + 28, by - 10, scanRow.rx, scanRow.ry, scanRow.rx, scanRow.ry + scanRow.rh);
          }

          if (this._botSprite) {
            this._botSprite.setPosition(bx + wob, by + hop);
            this._botSprite.setDisplaySize(compact ? 74 : 112, compact ? 74 : 112);
            this._botSprite.setTint(wobbleTimer > 0 ? C.jac : 0xFFFFFF);
          }

          // Code/block rows
          var p = curPuzzle();
          for (var i = 0; i < rowCenters.length; i++) {
            var rc = rowCenters[i];
            var r = p.rows[i];
            var fill = (r && r.bug && bugSquashed) ? 0xDAF5E6 :
                ((r && r.bug) ? C.jacTint : C.paper1);
            var border = (r && r.bug && !bugSquashed) ? C.jac : C.ink;

            g.fillStyle(C.ink, 0.45);
            g.fillRoundedRect(rc.rx, rc.ry + 4, rc.rw, rc.rh, 12);
            g.fillStyle(fill, 1);
            g.fillRoundedRect(rc.rx, rc.ry, rc.rw, rc.rh, 12);
            g.lineStyle(3, border, 1);
            g.strokeRoundedRect(rc.rx, rc.ry, rc.rw, rc.rh, 12);
            // Left color accent bar
            g.fillStyle((r && r.bug && bugSquashed) ? C.fyn : (r ? r.color : C.sky), 1);
            g.fillRoundedRect(rc.rx + 4, rc.ry + 4, 10, rc.rh - 8, 5);

            // Crawling purple code bug on the faulty row!
            if (r && r.bug && !bugSquashed) {
              var crawlX = rc.rx + rc.rw - 92 + Math.sin(this._t * 3.4) * 34;
              var crawlY = rc.y + Math.cos(this._t * 6.8) * 3;
              // Glow
              bg.fillStyle(C.jac, 0.35);
              bg.fillCircle(crawlX, crawlY, compact ? 20 : 28);
              // Wiggly legs
              bg.lineStyle(2.5, C.ink, 1);
              for (var leg = -1; leg <= 1; leg++) {
                var wig = Math.sin(this._t * 16 + leg * 1.4) * 4;
                bg.lineBetween(crawlX - 10, crawlY + leg * 6, crawlX - 20, crawlY + leg * 8 + wig);
                bg.lineBetween(crawlX + 10, crawlY + leg * 6, crawlX + 20, crawlY + leg * 8 - wig);
              }
              // Purple bug body + eyes
              bg.fillStyle(C.jac, 1);
              bg.fillEllipse(crawlX, crawlY, compact ? 24 : 32, compact ? 18 : 24);
              bg.lineStyle(2.5, C.ink, 1);
              bg.strokeEllipse(crawlX, crawlY, compact ? 24 : 32, compact ? 18 : 24);
              bg.fillStyle(C.sun, 1);
              bg.fillCircle(crawlX - 5, crawlY - 3, 3.5);
              bg.fillCircle(crawlX + 5, crawlY - 3, 3.5);
            }
          }
        },
        _drawLaunchStage: function() {
          var g = this._mainGfx;
          var bg = this._bugGfx;
          g.clear();
          bg.clear();

          var tx = compact ? W * 0.5 : W * 0.34;
          var baseY = compact ? (H - 36) : (H - 54);
          var topY = compact ? 100 : 120;

          // Ground pad
          g.fillStyle(C.night2, 1);
          g.fillEllipse(tx, baseY, 210, 26);

          // Signal Tower silhouette
          g.fillStyle(C.night2, 1);
          g.fillRect(tx - 46, topY + 28, 92, baseY - topY - 28);
          g.lineStyle(3, C.paper0, 0.9);
          g.strokeRect(tx - 46, topY + 28, 92, baseY - topY - 28);

          // 8 numbered Week lamps
          var lampH = (baseY - topY - 56) / 8;
          for (var i = 0; i < 8; i++) {
            var ly = baseY - 20 - (i + 0.5) * lampH;
            var lit = i < lampsLit;
            g.fillStyle(lit ? (i % 2 === 0 ? C.sun : C.tide) : C.night1, 1);
            g.fillRoundedRect(tx - 32, ly - lampH * 0.34, 64, lampH * 0.68, 6);
            g.lineStyle(2, C.ink, 0.9);
            g.strokeRoundedRect(tx - 32, ly - lampH * 0.34, 64, lampH * 0.68, 6);
          }

          // Top antenna + animated broadcast rings
          g.fillStyle(C.ember, 1);
          g.fillTriangle(tx, topY - 18, tx - 20, topY + 28, tx + 20, topY + 28);
          var ringR = 24 + ((this._t * 50) % 75);
          g.lineStyle(3, completed ? C.fyn : C.sun, Math.max(0.1, 1 - ringR / 100));
          g.strokeCircle(tx, topY - 14, ringR);
          if (completed) {
            g.lineStyle(3, C.tide, Math.max(0.1, 1 - ((ringR + 35) % 90) / 90));
            g.strokeCircle(tx, topY - 14, (ringR + 35) % 90);
          }

          // Thinka Bot beside tower
          var bx = compact ? (tx - 150) : (W * 0.72);
          var by = compact ? (baseY - 40) : (H * 0.38);
          var hop = cheerTimer > 0 ? -Math.abs(Math.sin(this._t * 14)) * 16 : Math.sin(this._t * 4) * 4;
          if (this._botSprite) {
            this._botSprite.setPosition(bx, by + hop);
            this._botSprite.setDisplaySize(compact ? 72 : 110, compact ? 72 : 110);
            this._botSprite.clearTint();
          }

          // Launch button
          if (!compact) {
            var b = launchBtn;
            g.fillStyle(C.ink, 1);
            g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2 + 4, b.w, b.h, 14);
            g.fillStyle(completed ? C.fyn : C.ember, 1);
            g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 14);
            g.lineStyle(3, C.paper0, 1);
            g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 14);
          }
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
            p.vy += 150 * dt;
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
        backgroundColor: '#1B1530',
        scene: createScene(Phaser)
      });
    }, function() {
      if (!destroyed && opts.onFallback) opts.onFallback();
    });

    current = {
      tapRow: tapRow,
      triggerLaunch: triggerLaunch,
      squashBug: function() {
        bugSquashed = true;
        fixedCount++;
        cheerTimer = 1.0;
        var bi = bugRowIndex();
        var rc = rowCenters[bi] || {x: W * 0.5, y: H * 0.5};
        spawnBurst(rc.x, rc.y, [C.jac, C.sun, C.fyn, C.ember], 26);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
      },
      setLamps: function(n) {
        lampsLit = Math.max(0, Math.min(8, Number(n) || 0));
        spawnBurst(compact ? W * 0.5 : W * 0.34, compact ? 130 : 180, [C.sun, C.tide, C.fyn], 16);
        if (sceneRef && sceneRef._syncHud) sceneRef._syncHud();
      },
      debug: function() {
        var p = curPuzzle();
        return {
          ready: !!sceneRef,
          renderer: 'canvas',
          tier: tier,
          week: 8,
          kind: kind,
          compact: compact,
          prompt: kind === 'debug' ? (opts.prompt || p.prompt) : (opts.prompt || 'All 8 Week Lamps lit! Launch your Signal Tower!'),
          bugRow: bugRowIndex(),
          bugSquashed: bugSquashed,
          fixedCount: fixedCount,
          lampsLit: lampsLit,
          launched: launched,
          completed: completed,
          mistakes: mistakes,
          rowCenters: rowCenters.map(function(rc) { return {x: rc.x, y: rc.y}; }),
          launchBtn: launchBtn
        };
      },
      destroy: function() {
        destroyed = true;
        if (timerId) {
          root.clearTimeout(timerId);
          timerId = null;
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

  root.ThinkaW8Phaser = {
    canUse: canUse,
    mount: mount,
    destroy: destroy,
    get current() { return current; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
