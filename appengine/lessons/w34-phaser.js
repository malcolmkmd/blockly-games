/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Term 1 Weeks 3–4 — Keyboard & Typing in Phaser 3 (Grades 1–9).
 *
 * Powered by the Meteor Type laser-defender engine:
 *   - Grades 1–3 (junior): Home-row & letter meteors (W3) / short words (W4)
 *                          with Thinka Bot laser + colour-coded on-screen
 *                          keyboard & finger hints
 *   - Grades 4–6 (middle): Word meteors & short phrases with WPM/accuracy HUD
 *   - Grades 7–9 (senior): Coding keywords & symbol meteors (if, else, repeat,
 *                          (), {}) with WPM/accuracy HUD
 *
 * Signal & Paper palette — jacaranda (#8B6CF6) for typos, NEVER red.
 * 100% offline, Canvas 2D renderer, fits 1366x768 with zero scrolling.
 */
(function(root) {
  'use strict';

  var W = 1180;
  var H = 520;

  var C = {
    paper0: 0xFBF6EC,
    ink: 0x241C35,
    ember: 0xFF5A1F,
    sun: 0xFFC233,
    tide: 0x14B8A6,
    jac: 0x8B6CF6,
    fyn: 0x1FA463,
    sky: 0x3FA9F5,
    night0: 0x1B1530,
    night1: 0x2A2147
  };

  var FINGER_HINTS = {
    'a': {finger: 'Left Pinky', col: 0x8B6CF6},
    'q': {finger: 'Left Pinky', col: 0x8B6CF6},
    'z': {finger: 'Left Pinky', col: 0x8B6CF6},
    's': {finger: 'Left Ring', col: 0x3FA9F5},
    'w': {finger: 'Left Ring', col: 0x3FA9F5},
    'x': {finger: 'Left Ring', col: 0x3FA9F5},
    'd': {finger: 'Left Middle', col: 0x14B8A6},
    'e': {finger: 'Left Middle', col: 0x14B8A6},
    'c': {finger: 'Left Middle', col: 0x14B8A6},
    'f': {finger: 'Left Index (bump)', col: 0xFF5A1F},
    'g': {finger: 'Left Index', col: 0xFF5A1F},
    'r': {finger: 'Left Index', col: 0xFF5A1F},
    't': {finger: 'Left Index', col: 0xFF5A1F},
    'v': {finger: 'Left Index', col: 0xFF5A1F},
    'b': {finger: 'Left Index', col: 0xFF5A1F},
    'j': {finger: 'Right Index (bump)', col: 0xFFC233},
    'h': {finger: 'Right Index', col: 0xFFC233},
    'u': {finger: 'Right Index', col: 0xFFC233},
    'y': {finger: 'Right Index', col: 0xFFC233},
    'n': {finger: 'Right Index', col: 0xFFC233},
    'm': {finger: 'Right Index', col: 0xFFC233},
    'k': {finger: 'Right Middle', col: 0x1FA463},
    'i': {finger: 'Right Middle', col: 0x1FA463},
    'l': {finger: 'Right Ring', col: 0x3FA9F5},
    'o': {finger: 'Right Ring', col: 0x3FA9F5},
    'p': {finger: 'Right Pinky', col: 0x8B6CF6},
    ' ': {finger: 'Thumb (Space)', col: 0x14B8A6}
  };

  var KB_ROWS = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M']
  ];

  var BANKS = {
    junior_w3: ['f', 'j', 'a', 's', 'd', 'k', 'l', 'g', 'h'],
    junior_w4: ['cat', 'sun', 'bot', 'run', 'hop', 'star'],
    middle_w3: ['robot', 'loop', 'safari', 'protea', 'laser', 'spark', 'solar'],
    middle_w4: ['fast bot', 'code star', 'jump high', 'solar grid', 'type well', 'run loop'],
    senior_w3: ['if', 'else', 'repeat', '()', '{}', 'let', 'const', 'return'],
    senior_w4: ['if () {}', 'while', 'function', '===', 'for', 'return', 'array', 'async']
  };

  function tierForGrade(grade) {
    var g = Number(grade) || 2;
    if (g >= 7) return 'senior';
    if (g >= 4) return 'middle';
    return 'junior';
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
    var week = Number(opts.week) === 4 ? 4 : 3;
    var tier = opts.tier || tierForGrade(grade);
    var bankKey = tier + '_w' + week;
    var words = (opts.words && opts.words.length) ? opts.words.slice() : (BANKS[bankKey] || BANKS.junior_w3).slice();
    var targetCount = Number(opts.targetCount) || (tier === 'junior' ? 5 : 6);
    var showKeyboard = tier === 'junior';

    var destroyed = false;
    var handle = null;
    var sceneRef = null;
    var zapped = 0;
    var correctChars = 0;
    var wrongChars = 0;
    var combo = 0;
    var bestCombo = 0;
    var startedAt = Date.now();
    var completed = false;
    var activeMeteor = null;

    var stage = root.document.createElement('div');
    stage.className = 'tk-phaser-stage w34-phaser-stage';
    stage.style.width = '100%';
    stage.style.maxWidth = '1180px';
    stage.style.height = '460px';
    stage.style.maxHeight = 'calc(100vh - 210px)';
    stage.style.margin = '0 auto';
    stage.style.borderRadius = '18px';
    stage.style.overflow = 'hidden';
    stage.style.border = '3px solid #241C35';
    stage.style.background = '#1B1530';
    parentEl.innerHTML = '';
    parentEl.appendChild(stage);

    function playSfx(name) {
      if (root.ThinkaPhaser && root.ThinkaPhaser.sfx) {
        root.ThinkaPhaser.sfx(name);
      }
    }

    function calcAccuracy() {
      var tot = correctChars + wrongChars;
      return tot ? Math.round((correctChars / tot) * 100) : 100;
    }

    function calcWpm() {
      var mins = Math.max(0.08, (Date.now() - startedAt) / 60000);
      return Math.round((correctChars / 5) / mins);
    }

    function onKeyDown(ev) {
      if (destroyed || completed || !sceneRef || !activeMeteor) return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (ev.key.length !== 1) return;
      ev.preventDefault();
      sceneRef._handleChar(ev.key);
    }
    root.addEventListener('keydown', onKeyDown);

    function createScene(Phaser) {
      return {
        key: 'ThinkaW34Phaser',
        create: function() {
          sceneRef = this;
          this._t = 0;
          this._botMood = 'idle';
          this._botTimer = 0;
          this._bg = this.add.graphics().setDepth(0);
          this._fx = this.add.graphics().setDepth(10);
          this._botGfx = this.add.graphics().setDepth(8);
          this._kbGfx = this.add.graphics().setDepth(12);
          this._kbTexts = [];
          this._meteors = [];
          this._lasers = [];
          this._particles = [];
          this._stars = [];
          for (var i = 0; i < 44; i++) {
            this._stars.push({
              x: (i * 97) % W,
              y: 56 + ((i * 53) % (showKeyboard ? 280 : 380)),
              r: 1 + (i % 3) * 0.7,
              phase: i * 0.7
            });
          }

          // Background + Top HUD bar
          this._bg.fillStyle(C.night0, 1);
          this._bg.fillRect(0, 0, W, H);
          this._bg.fillStyle(C.night1, 1);
          this._bg.fillRect(0, 0, W, 48);

          var label = 'Week ' + week + ' · ' + (
            tier === 'junior' ? 'Grades 1–3 · Middle-Row Meteors' :
            (tier === 'middle' ? 'Grades 4–6 · Word Meteors' : 'Grades 7–9 · Code Token Meteors')
          );
          this._hudTitle = this.add.text(24, 24, label, {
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

          this._hintText = this.add.text(W * 0.5, showKeyboard ? 344 : H - 28, '', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '17px',
            fontStyle: 'bold',
            color: '#FFE066'
          }).setOrigin(0.5).setDepth(20);

          if (showKeyboard) {
            this._buildKeyboard();
          }

          this._spawnNextMeteor();
          this._updateHud();
        },

        extend: {
        _buildKeyboard: function() {
          var self = this;
          var startY = 368;
          var keyW = 54;
          var keyH = 40;
          var gap = 8;
          this._kbKeys = [];

          KB_ROWS.forEach(function(row, rIdx) {
            var rowW = row.length * (keyW + gap) - gap;
            var sx = (W - rowW) * 0.5 + rIdx * 10;
            var y = startY + rIdx * (keyH + gap);
            row.forEach(function(ch, cIdx) {
              var x = sx + cIdx * (keyW + gap);
              var info = FINGER_HINTS[ch.toLowerCase()] || {col: C.tide};
              var hit = self.add.rectangle(x + keyW * 0.5, y + keyH * 0.5, keyW, keyH, 0x000000, 0)
                .setDepth(18).setInteractive({useHandCursor: true});
              hit.on('pointerdown', function() {
                self._handleChar(ch.toLowerCase());
              });
              var txt = self.add.text(x + keyW * 0.5, y + keyH * 0.5, ch, {
                fontFamily: root.ThinkaPhaser.FONTS.display,
                fontSize: '18px',
                fontStyle: 'bold',
                color: '#241C35'
              }).setOrigin(0.5).setDepth(15);
              self._kbKeys.push({ch: ch.toLowerCase(), x: x, y: y, w: keyW, h: keyH, col: info.col, txt: txt});
            });
          });
        },

        _drawKeyboard: function(nextChar) {
          if (!showKeyboard || !this._kbKeys) return;
          var g = this._kbGfx;
          g.clear();
          // Keyboard tray
          g.fillStyle(0x2A2147, 0.95);
          g.fillRoundedRect(210, 358, W - 420, 152, 16);
          g.lineStyle(2, 0x8B6CF6, 0.6);
          g.strokeRoundedRect(210, 358, W - 420, 152, 16);

          var want = String(nextChar || '').toLowerCase();
          this._kbKeys.forEach(function(k) {
            var isTarget = k.ch === want;
            var isBump = k.ch === 'f' || k.ch === 'j';
            g.fillStyle(isTarget ? 0xFFC233 : 0xFBF6EC, 1);
            g.fillRoundedRect(k.x, k.y, k.w, k.h, 8);
            g.lineStyle(isTarget ? 4 : 2, isTarget ? C.ember : k.col, 1);
            g.strokeRoundedRect(k.x, k.y, k.w, k.h, 8);
            // Colour-coded finger bar at bottom of key
            g.fillStyle(k.col, 0.9);
            g.fillRect(k.x + 6, k.y + k.h - 6, k.w - 12, 4);
            if (isBump) {
              g.fillStyle(C.ink, 0.55);
              g.fillRect(k.x + k.w * 0.5 - 8, k.y + k.h - 11, 16, 2);
            }
          });
        },

        _spawnNextMeteor: function() {
          if (activeMeteor && activeMeteor.container) {
            activeMeteor.container.destroy();
          }
          var token = words[zapped % words.length];
          var x = 240 + ((zapped * 211) % (W - 480));
          var y = 104;

          var cont = this.add.container(x, y).setDepth(9);
          var g = this.add.graphics();
          var pillW = Math.max(88, token.length * 22 + 44);
          g.fillStyle(C.ember, 0.25);
          g.fillRoundedRect(-pillW * 0.5 - 8, -32, pillW + 16, 64, 32);
          g.fillStyle(0x2A2147, 1);
          g.fillRoundedRect(-pillW * 0.5, -26, pillW, 52, 26);
          g.lineStyle(3, C.sun, 1);
          g.strokeRoundedRect(-pillW * 0.5, -26, pillW, 52, 26);

          var doneTxt = this.add.text(0, 0, '', {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '28px',
            fontStyle: 'bold',
            color: '#1FA463'
          }).setOrigin(0.5);

          var restTxt = this.add.text(0, 0, token, {
            fontFamily: root.ThinkaPhaser.FONTS.display,
            fontSize: '28px',
            fontStyle: 'bold',
            color: '#FBF6EC'
          }).setOrigin(0.5);

          cont.add([g, doneTxt, restTxt]);
          activeMeteor = {
            token: token,
            typed: '',
            x: x,
            y: y,
            vy: tier === 'junior' ? 14 : (tier === 'middle' ? 20 : 24),
            container: cont,
            doneTxt: doneTxt,
            restTxt: restTxt
          };
          this._refreshMeteorText();
          this._updateFingerHint();
        },

        _refreshMeteorText: function() {
          if (!activeMeteor) return;
          var done = activeMeteor.typed;
          var rest = activeMeteor.token.slice(done.length);
          activeMeteor.doneTxt.setText(done);
          activeMeteor.restTxt.setText(rest);
          var totalW = activeMeteor.doneTxt.width + activeMeteor.restTxt.width;
          activeMeteor.doneTxt.setX(-totalW * 0.5 + activeMeteor.doneTxt.width * 0.5);
          activeMeteor.restTxt.setX(-totalW * 0.5 + activeMeteor.doneTxt.width + activeMeteor.restTxt.width * 0.5);
        },

        _updateFingerHint: function() {
          if (!activeMeteor) return;
          var nextCh = activeMeteor.token.charAt(activeMeteor.typed.length);
          var info = FINGER_HINTS[nextCh.toLowerCase()];
          if (tier === 'junior' && info) {
            this._hintText.setColor('#FFE066');
            this._hintText.setText('Type "' + nextCh.toUpperCase() + '"  ·  Finger: ' + info.finger);
          } else {
            this._hintText.setColor('#FFE066');
            this._hintText.setText('Type "' + activeMeteor.token + '" to fire Thinka Bot\u2019s laser!');
          }
        },

        _updateHud: function() {
          this._hudStats.setText(
            'Meteors ' + zapped + '/' + targetCount +
            '   ·   ' + calcWpm() + ' WPM' +
            '   ·   Accuracy ' + calcAccuracy() + '%' +
            '   ·   Combo ×' + combo
          );
        },

        _handleChar: function(ch) {
          if (!activeMeteor || completed) return;
          var want = activeMeteor.token.charAt(activeMeteor.typed.length);
          var match = tier === 'junior' ? (ch.toLowerCase() === want.toLowerCase()) : (ch === want);
          if (match) {
            correctChars += 1;
            combo += 1;
            if (combo > bestCombo) bestCombo = combo;
            activeMeteor.typed += want;
            this._refreshMeteorText();
            this._botMood = 'cheer';
            this._botTimer = 0.4;

            // Fire Thinka Bot laser beam
            var botY = showKeyboard ? 306 : 444;
            this._lasers.push({x1: W * 0.5, y1: botY - 36, x2: activeMeteor.x, y2: activeMeteor.y, life: 0.2});
            playSfx('tap');
            if (opts.onAttempt) opts.onAttempt(true);

            if (activeMeteor.typed.length >= activeMeteor.token.length) {
              // Meteor zapped!
              zapped += 1;
              this._spawnBurst(activeMeteor.x, activeMeteor.y);
              playSfx('win');
              this._updateHud();
              if (zapped >= targetCount) {
                this._finishAll();
              } else {
                this._spawnNextMeteor();
              }
            } else {
              this._updateFingerHint();
              this._updateHud();
            }
          } else {
            wrongChars += 1;
            combo = 0;
            this._botMood = 'oops';
            this._botTimer = 0.5;
            this._hintText.setColor('#8B6CF6');
            this._hintText.setText('Oops! Look for "' + want + '" — try again!');
            playSfx('bonk');
            if (opts.onAttempt) opts.onAttempt(false);
            this._updateHud();
          }
        },

        _spawnBurst: function(x, y) {
          var palette = [C.sun, C.ember, C.tide, C.fyn, C.jac];
          for (var i = 0; i < 18; i++) {
            var a = (Math.PI * 2 * i) / 18;
            var spd = 75 + (i % 4) * 35;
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

        _finishAll: function() {
          completed = true;
          if (activeMeteor && activeMeteor.container) {
            activeMeteor.container.destroy();
            activeMeteor = null;
          }
          this._hintText.setColor('#1FA463');
          this._hintText.setText('All ' + targetCount + ' meteors zapped! ' + calcWpm() + ' words a minute · ' + calcAccuracy() + '% right');
          this._spawnBurst(W * 0.5, 220);
          if (opts.onComplete) {
            opts.onComplete({
              wpm: calcWpm(),
              accuracy: calcAccuracy(),
              zapped: zapped,
              misses: wrongChars,
              bestCombo: bestCombo,
              stars: wrongChars <= 2 ? 3 : (wrongChars <= 6 ? 2 : 1)
            });
          }
        },

        _drawBot: function(bx, by) {
          var g = this._botGfx;
          g.clear();
          var wobble = this._botMood === 'oops' ? Math.sin(this._t * 28) * 5 : 0;
          var x = bx + wobble;
          var y = by;
          // Shield arc
          g.lineStyle(3, C.tide, 0.55);
          g.beginPath();
          g.arc(x, y, 52, Math.PI * 1.15, Math.PI * 1.85);
          g.strokePath();
          // Bot head + cannon
          g.fillStyle(0xFBF6EC, 1);
          g.fillRoundedRect(x - 32, y - 30, 64, 42, 14);
          g.lineStyle(3, C.ink, 1);
          g.strokeRoundedRect(x - 32, y - 30, 64, 42, 14);
          g.fillStyle(C.ink, 1);
          g.fillRoundedRect(x - 22, y - 20, 44, 18, 6);
          var eye = this._botMood === 'cheer' ? C.sun : (this._botMood === 'oops' ? C.jac : C.tide);
          g.fillStyle(eye, 1);
          g.fillCircle(x - 9, y - 11, 4.5);
          g.fillCircle(x + 9, y - 11, 4.5);
          // Laser emitter on top
          g.fillStyle(C.ember, 1);
          g.fillRoundedRect(x - 7, y - 42, 14, 14, 4);
        },

        },
        update: function(time, delta) {
          var dt = Math.min(0.05, (delta || 16) / 1000);
          this._t += dt;
          if (this._botTimer > 0) {
            this._botTimer -= dt;
            if (this._botTimer <= 0) this._botMood = 'idle';
          }

          var botY = showKeyboard ? 306 : 444;
          var floorY = showKeyboard ? 250 : 370;

          if (activeMeteor && !completed && !root.ThinkaPhaser.reduced()) {
            activeMeteor.y += activeMeteor.vy * dt;
            if (activeMeteor.y > floorY) {
              // Gentle bounce back up so no child ever gets stuck
              activeMeteor.y = 104;
            }
            activeMeteor.container.setPosition(activeMeteor.x, activeMeteor.y);
          }

          this._drawBot(W * 0.5, botY);
          if (showKeyboard) {
            var nextCh = activeMeteor ? activeMeteor.token.charAt(activeMeteor.typed.length) : '';
            this._drawKeyboard(nextCh);
          }

          var fx = this._fx;
          fx.clear();
          this._stars.forEach(function(s) {
            var a = 0.3 + 0.55 * Math.abs(Math.sin(this._t * 2 + s.phase));
            fx.fillStyle(0xFFE066, a);
            fx.fillCircle(s.x, s.y, s.r);
          }, this);

          for (var l = this._lasers.length - 1; l >= 0; l--) {
            var lz = this._lasers[l];
            lz.life -= dt;
            if (lz.life <= 0) {
              this._lasers.splice(l, 1);
            } else {
              fx.lineStyle(6, C.ember, Math.min(1, lz.life * 5));
              fx.beginPath(); fx.moveTo(lz.x1, lz.y1); fx.lineTo(lz.x2, lz.y2); fx.strokePath();
              fx.lineStyle(2, C.sun, 1);
              fx.beginPath(); fx.moveTo(lz.x1, lz.y1); fx.lineTo(lz.x2, lz.y2); fx.strokePath();
            }
          }

          for (var p = this._particles.length - 1; p >= 0; p--) {
            var pt = this._particles[p];
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.life -= dt;
            if (pt.life <= 0) this._particles.splice(p, 1);
            else {
              fx.fillStyle(pt.col, Math.min(1, pt.life * 2));
              fx.fillCircle(pt.x, pt.y, pt.r);
            }
          }
        }
      };
    }

    var api = {
      destroy: function() {
        destroyed = true;
        root.removeEventListener('keydown', onKeyDown);
        if (handle) { handle.destroy(); handle = null; }
        sceneRef = null;
      },
      debug: function() {
        return {
          ready: !!sceneRef,
          renderer: 'canvas',
          tier: tier,
          grade: grade,
          week: week,
          activeToken: activeMeteor ? activeMeteor.token : '',
          typed: activeMeteor ? activeMeteor.typed : '',
          zapped: zapped,
          targetCount: targetCount,
          wpm: calcWpm(),
          accuracy: calcAccuracy(),
          combo: combo,
          completed: completed,
          keyboardShown: showKeyboard
        };
      }
    };

    current = api;
    root.ThinkaPhaser.load(function(Phaser) {
      if (destroyed) return;
      handle = root.ThinkaPhaser.mount(stage, {
        width: W,
        height: H,
        backgroundColor: '#1B1530',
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

  root.ThinkaW34Phaser = {
    canUse: canUse,
    mount: mount,
    destroy: destroy,
    get current() { return current; }
  };
})(window);
