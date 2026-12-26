/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Term 1 Week 2 — Mouse & Trackpad in Phaser 3 (Grades 1–9).
 *
 * Shared Phaser 3 Canvas 2D stage for pointer.js (Gr 1–3) and precision.js
 * (Gr 4–9). Preserves all lesson completion, ctx.recordAttempt, ctx.hint,
 * ctx.done, ThinkaMetrics, and class sync hooks.
 *
 * Signal & Paper palette — jacaranda (#8B6CF6) for mistakes, NEVER red.
 * 100% offline, Canvas 2D renderer, fits 1366x768 with zero scrolling.
 */
(function(root) {
  'use strict';

  var W = 1180;
  var H = 520;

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
    fyn: 0x1FA463,
    night0: 0x1B1530,
    night1: 0x2A2147
  };

  function tierForGrade(grade) {
    var g = Number(grade) || 2;
    if (g >= 7) return 'senior';
    if (g >= 4) return 'middle';
    return 'junior';
  }

  function roundsForTier(tier) {
    if (tier === 'junior') {
      return [
        {id: 'move', kind: 'hover', prompt: 'Move your mouse onto the glowing firefly!', targetR: 48, count: 1},
        {id: 'click', kind: 'click', prompt: 'Click the glowing star!', targetR: 48, count: 1},
        {id: 'drag', kind: 'drag', prompt: 'Drag the battery into Thinka Bot!', targetR: 48, count: 1},
        {id: 'dblclick', kind: 'dblclick', prompt: 'Double-click the treasure chest to open it!', targetR: 50, count: 1},
        {id: 'multi', kind: 'click', prompt: 'Click all 3 glowing fireflies!', targetR: 46, count: 3}
      ];
    }
    if (tier === 'middle') {
      return [
        {id: 'track', kind: 'hover', prompt: 'Hold your pointer inside the glowing firefly ring!', targetR: 38, count: 1, moving: true},
        {id: 'click', kind: 'click', prompt: 'Click all 3 precision beacons accurately!', targetR: 36, count: 3},
        {id: 'dblclick', kind: 'dblclick', prompt: 'Double-click the crystal core to charge it!', targetR: 38, count: 1},
        {id: 'rclick', kind: 'rclick', prompt: 'Right-click the purple shield to inspect it!', targetR: 40, count: 1},
        {id: 'drag', kind: 'drag', prompt: 'Drag the power cell into Thinka Bot\u2019s docking port!', targetR: 40, count: 1}
      ];
    }
    return [
      {id: 'track', kind: 'hover', prompt: 'Track the orbital studio beacon smoothly!', targetR: 32, count: 1, moving: true, fast: true},
      {id: 'dblclick', kind: 'dblclick', prompt: 'Double-click the studio node to activate it!', targetR: 32, count: 1},
      {id: 'rclick', kind: 'rclick', prompt: 'Right-click the locked module to inspect properties!', targetR: 34, count: 1},
      {id: 'drag', kind: 'drag', prompt: 'Drag the sprite module into its exact slot!', targetR: 34, count: 1},
      {id: 'precision', kind: 'click', prompt: 'Click all 4 studio targets with high accuracy!', targetR: 30, count: 4}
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
    var singleRoundId = opts.roundId || '';
    var allRounds = roundsForTier(tier);
    var rounds = allRounds;
    if (singleRoundId) {
      var found = allRounds.filter(function(r) { return r.id === singleRoundId; });
      if (found.length) rounds = found;
    }

    var destroyed = false;
    var handle = null;
    var sceneRef = null;
    var roundIndex = 0;
    var hits = 0;
    var misses = 0;
    var combo = 0;
    var bestCombo = 0;
    var completed = false;
    var targetPos = {x: 780, y: 270};
    var slotPos = {x: 270, y: 300};
    var subDone = 0;

    var stage = root.document.createElement('div');
    stage.className = 'tk-phaser-stage w2-phaser-stage';
    stage.style.width = '100%';
    stage.style.maxWidth = '1180px';
    stage.style.height = '460px';
    stage.style.maxHeight = 'calc(100vh - 210px)';
    stage.style.margin = '0 auto';
    stage.style.borderRadius = '18px';
    stage.style.overflow = 'hidden';
    stage.style.border = '3px solid #241C35';
    stage.style.background = '#FBF6EC';
    parentEl.innerHTML = '';
    parentEl.appendChild(stage);

    function accuracy() {
      var total = hits + misses;
      return total ? Math.round((hits / total) * 100) : 100;
    }

    function playSfx(name) {
      if (root.ThinkaPhaser && root.ThinkaPhaser.sfx) {
        root.ThinkaPhaser.sfx(name);
      }
    }

    function createScene(Phaser) {
      return {
        key: 'ThinkaW2Phaser',
        create: function() {
          sceneRef = this;
          this._t = 0;
          this._botMood = 'idle';
          this._botTimer = 0;
          this._bg = this.add.graphics().setDepth(0);
          this._botGfx = this.add.graphics().setDepth(4);
          this._slotGfx = this.add.graphics().setDepth(5);
          this._targetGfx = this.add.graphics().setDepth(7);
          this._fxGfx = this.add.graphics().setDepth(12);
          this._particles = [];
          this._ripples = [];
          this._ambientFlies = [];
          for (var i = 0; i < 14; i++) {
            this._ambientFlies.push({
              x: 100 + (i * 83) % (W - 200),
              y: 120 + (i * 61) % (H - 180),
              phase: i * 0.9
            });
          }

          // Disable right-click browser menu on canvas for right-click challenges
          if (this.input && this.input.mouse) {
            this.input.mouse.disableContextMenu();
          }

          this._drawBackdrop();

          // HUD texts
          var tierTitle = tier === 'junior' ? 'Grades 1–3 · Mouse & Trackpad' :
              (tier === 'middle' ? 'Grades 4–6 · Precision Lab' : 'Grades 7–9 · Studio Precision');
          this._hudTitle = this.add.text(24, 24, tierTitle, {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '18px',
            fontStyle: 'bold',
            color: '#FBF6EC'
          }).setOrigin(0, 0.5).setDepth(20);

          this._hudStats = this.add.text(W - 24, 24, '', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '16px',
            fontStyle: 'bold',
            color: '#FFC233'
          }).setOrigin(1, 0.5).setDepth(20);

          this._promptText = this.add.text(W * 0.5, 76, '', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '26px',
            fontStyle: 'bold',
            color: '#241C35',
            backgroundColor: '#FFFFFF',
            padding: {x: 18, y: 8}
          }).setOrigin(0.5).setDepth(20);

          this._feedbackText = this.add.text(W * 0.5, H - 28, '', {
            fontFamily: root.ThinkaPhaser.FONTS.text,
            fontSize: '18px',
            fontStyle: 'bold',
            color: '#8B6CF6'
          }).setOrigin(0.5).setDepth(20);

          this._dragging = false;
          this._selectedBattery = false;
          this._lastClickAt = 0;
          this._hoverCharge = 0;
          this._rclickBtn = null;

          var self = this;
          this.input.on('pointerdown', function(pointer) {
            self._onPointerDown(pointer);
          });
          this.input.on('pointermove', function(pointer) {
            self._onPointerMove(pointer);
          });
          this.input.on('pointerup', function(pointer) {
            self._onPointerUp(pointer);
          });

          this._startRound(0);
        },

        extend: {
        _drawBackdrop: function() {
          var g = this._bg;
          g.clear();
          // Warm Signal & Paper Firefly Veld
          g.fillStyle(tier === 'senior' ? C.night0 : C.paper0, 1);
          g.fillRect(0, 0, W, H);

          // Top HUD bar
          g.fillStyle(C.ink, 1);
          g.fillRect(0, 0, W, 48);

          // Meadow hills for junior/middle, subtle blueprint grid for senior
          if (tier === 'senior') {
            g.lineStyle(1, 0x3A2F5E, 0.55);
            for (var x = 40; x < W; x += 48) {
              g.beginPath(); g.moveTo(x, 48); g.lineTo(x, H); g.strokePath();
            }
            for (var y = 96; y < H; y += 48) {
              g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.strokePath();
            }
          } else {
            g.fillStyle(0xE8F4E5, 1);
            g.fillEllipse(W * 0.25, H + 40, 760, 260);
            g.fillStyle(0xDAF5E6, 1);
            g.fillEllipse(W * 0.78, H + 50, 820, 280);
          }

          // Interactive arena frame
          g.lineStyle(3, C.ink, 0.14);
          g.strokeRoundedRect(24, 114, W - 48, H - 166, 18);
        },

        _drawThinkaBot: function(bx, by) {
          var g = this._botGfx;
          g.clear();
          var bounce = this._botMood === 'cheer' ? -Math.abs(Math.sin(this._t * 14)) * 12 : Math.sin(this._t * 3) * 3;
          var wobble = this._botMood === 'oops' ? Math.sin(this._t * 28) * 6 : 0;
          var x = bx + wobble;
          var y = by + bounce;

          // Shadow
          g.fillStyle(0x241C35, 0.12);
          g.fillEllipse(bx, by + 68, 92, 18);

          // Body
          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(x - 42, y - 10, 84, 66, 18);
          g.lineStyle(4, C.ink, 1);
          g.strokeRoundedRect(x - 42, y - 10, 84, 66, 18);

          // Chest light
          g.fillStyle(this._botMood === 'cheer' ? C.fyn : (this._botMood === 'oops' ? C.jac : C.tide), 1);
          g.fillCircle(x, y + 24, 13);

          // Head
          g.fillStyle(0xFFFFFF, 1);
          g.fillRoundedRect(x - 36, y - 62, 72, 48, 16);
          g.lineStyle(4, C.ink, 1);
          g.strokeRoundedRect(x - 36, y - 62, 72, 48, 16);

          // Visor
          g.fillStyle(C.ink, 1);
          g.fillRoundedRect(x - 26, y - 50, 52, 24, 8);

          // Eyes
          var eyeCol = this._botMood === 'cheer' ? C.sun : (this._botMood === 'oops' ? C.jac : C.tide);
          g.fillStyle(eyeCol, 1);
          g.fillCircle(x - 11, y - 38, 6);
          g.fillCircle(x + 11, y - 38, 6);

          // Antenna
          g.lineStyle(4, C.ink, 1);
          g.beginPath(); g.moveTo(x, y - 62); g.lineTo(x, y - 80); g.strokePath();
          g.fillStyle(C.ember, 1);
          g.fillCircle(x, y - 84, 7);
        },

        _updateHud: function() {
          var r = rounds[roundIndex] || rounds[0];
          this._hudStats.setText(
            'Round ' + (roundIndex + 1) + '/' + rounds.length +
            '   ·   Accuracy ' + accuracy() + '%' +
            '   ·   Combo ×' + combo
          );
          this._promptText.setText(r.prompt);
        },

        _startRound: function(idx) {
          roundIndex = idx;
          subDone = 0;
          this._hoverCharge = 0;
          this._dragging = false;
          this._selectedBattery = false;
          this._feedbackText.setText('');

          if (this._rclickBtn) {
            this._rclickBtn.destroy();
            this._rclickBtn = null;
          }

          var r = rounds[roundIndex];
          if (!r) {
            this._finishAll();
            return;
          }

          this._placeTarget(0);
          slotPos = {x: 300, y: 310};
          this._updateHud();

          // For right-click rounds, provide a gentle accessible trackpad helper pill
          if (r.kind === 'rclick') {
            var self = this;
            this._rclickBtn = this.add.text(W - 140, H - 72, 'Right-Click (or Tap Here)', {
              fontFamily: root.ThinkaPhaser.FONTS.display,
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#FFFFFF',
              backgroundColor: '#8B6CF6',
              padding: {x: 10, y: 6}
            }).setOrigin(0.5).setDepth(20).setInteractive({useHandCursor: true});
            this._rclickBtn.on('pointerdown', function() {
              self._recordSuccess(targetPos.x, targetPos.y);
            });
          }
        },

        _placeTarget: function(step) {
          var spots = [
            {x: 780, y: 270},
            {x: 560, y: 350},
            {x: 920, y: 210},
            {x: 660, y: 220}
          ];
          var s = spots[(roundIndex + step) % spots.length];
          targetPos = {x: s.x, y: s.y};
        },

        _spawnBurst: function(x, y, col) {
          var palette = [col || C.sun, C.ember, C.fyn, C.tide];
          for (var i = 0; i < 16; i++) {
            var a = (Math.PI * 2 * i) / 16;
            var spd = 70 + (i % 4) * 35;
            this._particles.push({
              x: x, y: y,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              life: 0.55,
              col: palette[i % palette.length],
              r: 4 + (i % 3) * 2
            });
          }
        },

        _recordMiss: function(x, y, msg) {
          misses += 1;
          combo = 0;
          this._botMood = 'oops';
          this._botTimer = 0.7;
          this._ripples.push({x: x, y: y, r: 8, maxR: 46, life: 0.5, col: C.jac});
          this._feedbackText.setColor('#8B6CF6');
          this._feedbackText.setText(msg || 'Almost! Try right on the glowing target.');
          playSfx('bonk');
          this._updateHud();
          if (opts.onAttempt) opts.onAttempt(false);
        },

        _recordSuccess: function(x, y) {
          hits += 1;
          combo += 1;
          if (combo > bestCombo) bestCombo = combo;
          this._botMood = 'cheer';
          this._botTimer = 0.8;
          this._spawnBurst(x, y, C.fyn);
          this._feedbackText.setColor('#1FA463');
          this._feedbackText.setText('Awesome! +1 Star');
          playSfx('win');
          this._updateHud();
          if (opts.onAttempt) opts.onAttempt(true);

          var r = rounds[roundIndex];
          subDone += 1;
          if (subDone < (r.count || 1)) {
            this._placeTarget(subDone);
            return;
          }

          var self = this;
          this.time.delayedCall(opts.fast ? 80 : 520, function() {
            if (destroyed) return;
            if (roundIndex + 1 < rounds.length) {
              self._startRound(roundIndex + 1);
            } else {
              self._finishAll();
            }
          });
        },

        _finishAll: function() {
          completed = true;
          this._feedbackText.setColor('#1FA463');
          this._feedbackText.setText('Week 2 Phaser Lab Complete! Accuracy ' + accuracy() + '%');
          this._spawnBurst(W * 0.5, H * 0.5, C.sun);
          if (opts.onComplete) {
            opts.onComplete({
              accuracy: accuracy(),
              bestCombo: bestCombo,
              hits: hits,
              misses: misses,
              stars: misses <= 1 ? 3 : (misses <= 4 ? 2 : 1)
            });
          }
        },

        _distToTarget: function(px, py) {
          var dx = px - targetPos.x;
          var dy = py - targetPos.y;
          return Math.sqrt(dx * dx + dy * dy);
        },

        _onPointerDown: function(pointer) {
          if (completed) return;
          var r = rounds[roundIndex];
          if (!r) return;
          var px = pointer.x;
          var py = pointer.y;
          var hitR = (r.targetR || 44) + 14;
          var inside = this._distToTarget(px, py) <= hitR;

          if (r.kind === 'click') {
            if (inside) {
              this._recordSuccess(targetPos.x, targetPos.y);
            } else if (py > 114 && py < H - 52) {
              this._recordMiss(px, py, 'Tap right on the glowing target!');
            }
            return;
          }

          if (r.kind === 'dblclick') {
            if (inside) {
              var now = Date.now();
              if (now - this._lastClickAt < 550) {
                this._lastClickAt = 0;
                this._recordSuccess(targetPos.x, targetPos.y);
              } else {
                this._lastClickAt = now;
                this._feedbackText.setColor('#FF5A1F');
                this._feedbackText.setText('Click once more quickly to double-click!');
                playSfx('tap');
              }
            } else if (py > 114 && py < H - 52) {
              this._recordMiss(px, py, 'Double-click right on the glowing target!');
            }
            return;
          }

          if (r.kind === 'rclick') {
            var isRight = pointer.rightButtonDown() || pointer.button === 2;
            if (inside && isRight) {
              this._recordSuccess(targetPos.x, targetPos.y);
            } else if (inside) {
              this._recordMiss(px, py, 'Try a right-click (two-finger tap on trackpad)!');
            }
            return;
          }

          if (r.kind === 'drag') {
            var dxSlot = px - slotPos.x;
            var dySlot = py - slotPos.y;
            var inSlot = Math.sqrt(dxSlot * dxSlot + dySlot * dySlot) <= 64;
            if (inside) {
              this._dragging = true;
              this._selectedBattery = true;
              playSfx('tap');
            } else if (this._selectedBattery && inSlot) {
              // Accessible tap-then-tap fallback
              this._selectedBattery = false;
              targetPos.x = slotPos.x;
              targetPos.y = slotPos.y;
              this._recordSuccess(slotPos.x, slotPos.y);
            }
          }
        },

        _onPointerMove: function(pointer) {
          if (completed) return;
          var r = rounds[roundIndex];
          if (!r) return;
          if (r.kind === 'drag' && this._dragging) {
            targetPos.x = Math.max(60, Math.min(W - 60, pointer.x));
            targetPos.y = Math.max(130, Math.min(H - 60, pointer.y));
          }
          if (r.kind === 'hover') {
            var inside = this._distToTarget(pointer.x, pointer.y) <= (r.targetR || 44) + 12;
            if (inside) {
              this._hoverCharge = Math.min(1, this._hoverCharge + (r.moving ? 0.16 : 0.45));
              if (this._hoverCharge >= 1) {
                this._hoverCharge = 0;
                this._recordSuccess(targetPos.x, targetPos.y);
              }
            }
          }
        },

        _onPointerUp: function() {
          if (completed) return;
          var r = rounds[roundIndex];
          if (!r || r.kind !== 'drag' || !this._dragging) return;
          this._dragging = false;
          var dx = targetPos.x - slotPos.x;
          var dy = targetPos.y - slotPos.y;
          if (Math.sqrt(dx * dx + dy * dy) <= 78) {
            targetPos.x = slotPos.x;
            targetPos.y = slotPos.y;
            this._recordSuccess(slotPos.x, slotPos.y);
          } else {
            this._recordMiss(targetPos.x, targetPos.y, 'Drop it right inside the glowing slot!');
            targetPos = {x: 780, y: 270};
          }
        },

        },
        update: function(time, delta) {
          var dt = Math.min(0.05, (delta || 16) / 1000);
          this._t += dt;
          if (this._botTimer > 0) {
            this._botTimer -= dt;
            if (this._botTimer <= 0) this._botMood = 'idle';
          }

          var r = rounds[roundIndex];
          if (r && r.moving && !completed && !root.ThinkaPhaser.reduced()) {
            var spd = r.fast ? 1.8 : 1.1;
            targetPos.x = 730 + Math.cos(this._t * spd) * 140;
            targetPos.y = 285 + Math.sin(this._t * spd * 1.3) * 70;
          }

          // Draw Thinka Bot on the left
          this._drawThinkaBot(160, 310);

          // Draw docking slot on drag rounds
          var sg = this._slotGfx;
          sg.clear();
          if (r && r.kind === 'drag') {
            var pulse = 4 + Math.sin(this._t * 6) * 3;
            sg.lineStyle(4, C.ember, 0.9);
            sg.fillStyle(C.sun, 0.16);
            sg.fillCircle(slotPos.x, slotPos.y, 52 + pulse);
            sg.strokeCircle(slotPos.x, slotPos.y, 52 + pulse);
          }

          // Draw active target
          var tg = this._targetGfx;
          tg.clear();
          if (r && !completed) {
            var rad = r.targetR || 44;
            var glow = Math.sin(this._t * 5) * 4;
            var col = r.kind === 'rclick' ? C.jac : (r.kind === 'drag' ? C.tide : (r.kind === 'dblclick' ? C.ember : C.sun));

            // Outer aura
            tg.fillStyle(col, 0.24);
            tg.fillCircle(targetPos.x, targetPos.y, rad + 12 + glow);
            // Main disc
            tg.fillStyle(col, 1);
            tg.fillCircle(targetPos.x, targetPos.y, rad);
            tg.lineStyle(4, C.ink, 1);
            tg.strokeCircle(targetPos.x, targetPos.y, rad);

            // Inner symbol
            tg.fillStyle(0xFFFFFF, 0.92);
            if (r.kind === 'drag') {
              // Battery icon
              tg.fillRoundedRect(targetPos.x - 16, targetPos.y - 10, 32, 20, 4);
              tg.fillRect(targetPos.x + 16, targetPos.y - 5, 5, 10);
              tg.fillStyle(C.fyn, 1);
              tg.fillRect(targetPos.x - 12, targetPos.y - 6, 22, 12);
            } else if (r.kind === 'dblclick') {
              // Chest / core icon
              tg.fillRoundedRect(targetPos.x - 18, targetPos.y - 13, 36, 26, 6);
              tg.fillStyle(C.sun, 1);
              tg.fillCircle(targetPos.x, targetPos.y, 6);
            } else if (r.kind === 'rclick') {
              // Shield icon
              tg.fillCircle(targetPos.x, targetPos.y, 14);
              tg.fillStyle(C.ink, 1);
              tg.fillCircle(targetPos.x, targetPos.y, 6);
            } else {
              // Star / firefly core
              tg.fillCircle(targetPos.x, targetPos.y, rad * 0.36);
            }

            // Hover charge ring
            if (r.kind === 'hover' && this._hoverCharge > 0) {
              tg.lineStyle(6, C.fyn, 1);
              tg.beginPath();
              tg.arc(targetPos.x, targetPos.y, rad + 8, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * this._hoverCharge);
              tg.strokePath();
            }
          }

          // Ambient fireflies + particles + ripples
          var fx = this._fxGfx;
          fx.clear();
          this._ambientFlies.forEach(function(fl) {
            var a = 0.25 + 0.4 * Math.abs(Math.sin(this._t * 2 + fl.phase));
            fx.fillStyle(0xFFE066, a);
            fx.fillCircle(fl.x + Math.sin(this._t + fl.phase) * 8, fl.y + Math.cos(this._t * 0.8 + fl.phase) * 6, 3.5);
          }, this);

          for (var i = this._particles.length - 1; i >= 0; i--) {
            var p = this._particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0) this._particles.splice(i, 1);
            else {
              fx.fillStyle(p.col, Math.min(1, p.life * 2));
              fx.fillCircle(p.x, p.y, p.r);
            }
          }

          for (var j = this._ripples.length - 1; j >= 0; j--) {
            var rp = this._ripples[j];
            rp.r += 85 * dt;
            rp.life -= dt;
            if (rp.life <= 0) this._ripples.splice(j, 1);
            else {
              fx.lineStyle(4, rp.col, Math.min(1, rp.life * 2));
              fx.strokeCircle(rp.x, rp.y, rp.r);
            }
          }
        }
      };
    }

    var api = {
      destroy: function() {
        destroyed = true;
        if (handle) { handle.destroy(); handle = null; }
        sceneRef = null;
      },
      debug: function() {
        var r = rounds[roundIndex] || rounds[0];
        var toPage = function(pt) {
          if (handle && root.ThinkaPhaser && root.ThinkaPhaser.toPage) {
            return root.ThinkaPhaser.toPage(handle, pt.x, pt.y);
          }
          return pt;
        };
        return {
          ready: !!sceneRef,
          renderer: 'canvas',
          tier: tier,
          grade: grade,
          roundIndex: roundIndex,
          totalRounds: rounds.length,
          kind: r ? r.kind : '',
          prompt: r ? r.prompt : '',
          accuracy: accuracy(),
          combo: combo,
          hits: hits,
          misses: misses,
          completed: completed,
          target: toPage(targetPos),
          slot: toPage(slotPos)
        };
      }
    };

    current = api;
    root.ThinkaPhaser.load(function(Phaser) {
      if (destroyed) return;
      handle = root.ThinkaPhaser.mount(stage, {
        width: W,
        height: H,
        backgroundColor: '#FBF6EC',
        scene: createScene(Phaser)
      });
    }, function(reason) {
      if (opts.onFallback) opts.onFallback(reason);
    });

    return api;
  }

  function destroy() {
    if (current) {
      current.destroy();
      current = null;
    }
  }

  root.ThinkaW2Phaser = {
    canUse: canUse,
    mount: mount,
    destroy: destroy,
    get current() { return current; }
  };
})(window);
