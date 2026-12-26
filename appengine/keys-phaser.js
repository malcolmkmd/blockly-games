/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Meteor Type — Phaser 3 arcade typing defender for Key Lab (keys.html).
 *
 * Falling glowing meteors drift toward Thinka Bot's shield. Typing the
 * letter, word, or coding token fires a laser beam from Thinka Bot to zap
 * the meteor with star bursts and combo streaks.
 *
 * Automatically tiered by the signed-in student's grade (?grade=N override):
 *   - Grades 1–2 (junior): single letters & home-row keys + colour-coded
 *                          on-screen keyboard & finger hint
 *   - Grades 3–5 (middle): short fun words & SA/robotics vocabulary
 *   - Grades 6–9 (senior): real coding keywords & symbols
 *
 * 100% offline, Canvas 2D renderer, Signal & Paper palette (jacaranda #8B6CF6
 * for typos — NEVER red). Fits 1366x768 with zero scrolling.
 */
(function(root) {
  'use strict';

  var W = 1366;
  var H = 716;

  var WORDS = {
    junior: ['a', 's', 'd', 'f', 'j', 'k', 'l', 'g', 'h', 'e', 'r', 't', 'i', 'o', 'n'],
    middle: [
      'robot', 'loop', 'zebra', 'code', 'laser', 'protea', 'safari', 'spark',
      'star', 'jump', 'grid', 'lion', 'gear', 'bot', 'cape', 'play', 'pixel', 'solar'
    ],
    senior: [
      'if', 'else', 'repeat', 'while', 'function', '()', '{}', 'let',
      'const', 'return', 'true', 'false', 'for', '===', 'array', 'async'
    ]
  };

  var FINGER_HINTS = {
    'a': {finger: 'Left Pinky', color: 0x8B6CF6},
    'q': {finger: 'Left Pinky', color: 0x8B6CF6},
    'z': {finger: 'Left Pinky', color: 0x8B6CF6},
    's': {finger: 'Left Ring', color: 0x3FA9F5},
    'w': {finger: 'Left Ring', color: 0x3FA9F5},
    'x': {finger: 'Left Ring', color: 0x3FA9F5},
    'd': {finger: 'Left Middle', color: 0x14B8A6},
    'e': {finger: 'Left Middle', color: 0x14B8A6},
    'c': {finger: 'Left Middle', color: 0x14B8A6},
    'f': {finger: 'Left Index', color: 0xFF5A1F},
    'g': {finger: 'Left Index', color: 0xFF5A1F},
    'r': {finger: 'Left Index', color: 0xFF5A1F},
    't': {finger: 'Left Index', color: 0xFF5A1F},
    'v': {finger: 'Left Index', color: 0xFF5A1F},
    'b': {finger: 'Left Index', color: 0xFF5A1F},
    'j': {finger: 'Right Index', color: 0xFFC233},
    'h': {finger: 'Right Index', color: 0xFFC233},
    'u': {finger: 'Right Index', color: 0xFFC233},
    'y': {finger: 'Right Index', color: 0xFFC233},
    'n': {finger: 'Right Index', color: 0xFFC233},
    'm': {finger: 'Right Index', color: 0xFFC233},
    'k': {finger: 'Right Middle', color: 0x14B8A6},
    'i': {finger: 'Right Middle', color: 0x14B8A6},
    'l': {finger: 'Right Ring', color: 0x3FA9F5},
    'o': {finger: 'Right Ring', color: 0x3FA9F5},
    'p': {finger: 'Right Pinky', color: 0x8B6CF6},
    ';': {finger: 'Right Pinky', color: 0x8B6CF6}
  };

  var KB_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm']
  ];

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
    if (grade <= 2) return 'junior';
    if (grade <= 5) return 'middle';
    return 'senior';
  }

  function tierLabel(tier) {
    if (tier === 'junior') return 'Grades 1–2 · Home-Row Letters';
    if (tier === 'middle') return 'Grades 3–5 · Words & Robotics';
    return 'Grades 6–9 · Code Words & Symbols';
  }

  function recordScore(grade, score, wpm, accuracy, streak) {
    try {
      var prev = JSON.parse(localStorage.getItem('keys_meteor_best') || '{}') || {};
      var best = {
        score: Math.max(Number(prev.score) || 0, score),
        wpm: Math.max(Number(prev.wpm) || 0, wpm),
        accuracy: Math.max(Number(prev.accuracy) || 0, accuracy),
        streak: Math.max(Number(prev.streak) || 0, streak)
      };
      localStorage.setItem('keys_meteor_best', JSON.stringify(best));
      // Per-grade class leaderboard entry
      var boardKey = 'thinka_meteor_board_g' + grade;
      var board = JSON.parse(localStorage.getItem(boardKey) || '[]') || [];
      var name = (root.ThinkaClass && root.ThinkaClass.session && root.ThinkaClass.session.name) || 'Player';
      board.push({name: name, score: score, wpm: wpm, accuracy: accuracy, at: Date.now()});
      board.sort(function(a, b) { return (b.score || 0) - (a.score || 0); });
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
    var keyHandler = null;

    var grade = Number(opts.grade) || detectGrade();
    var tier = tierForGrade(grade);

    var score = 0;
    var streak = 0;
    var bestStreak = 0;
    var zapped = 0;
    var correctKeys = 0;
    var totalKeys = 0;
    var shield = 5;
    var startedAt = Date.now();
    var meteors = [];
    var lockedMeteor = null;
    var spawnTimer = 0;
    var wordCursor = 0;
    var keyCaps = {};
    var fingerHintText = null;
    var hudScore = null;
    var hudWpm = null;
    var hudAcc = null;
    var hudStreak = null;
    var hudShield = null;
    var botImg = null;
    var shieldArc = null;
    var promptBanner = null;
    var laserGfx = null;

    function calcWpm() {
      var mins = Math.max(0.08, (Date.now() - startedAt) / 60000);
      return Math.round((correctKeys / 5) / mins);
    }

    function calcAcc() {
      return totalKeys ? Math.round((correctKeys / totalKeys) * 100) : 100;
    }

    function destroy() {
      if (dead) return;
      dead = true;
      ready = false;
      active = false;
      if (keyHandler) {
        root.document.removeEventListener('keydown', keyHandler, true);
        keyHandler = null;
      }
      if (handle) handle.destroy();
      handle = null;
      scene = null;
    }

    function handleChar(ch) {
      if (!active || !scene || !ch || ch.length !== 1) return;
      totalKeys++;
      var low = ch;
      var target = lockedMeteor;
      if (!target || target.dead) {
        // Pick lowest meteor whose next character matches
        var candidates = meteors.filter(function(m) {
          return !m.dead && m.text.charAt(m.typed) === low;
        });
        if (!candidates.length) {
          // Case-insensitive fallback for junior/middle
          candidates = meteors.filter(function(m) {
            return !m.dead && m.text.charAt(m.typed).toLowerCase() === low.toLowerCase();
          });
        }
        candidates.sort(function(a, b) { return b.y - a.y; });
        target = candidates[0] || null;
      }

      if (target && (target.text.charAt(target.typed) === low ||
          (tier !== 'senior' && target.text.charAt(target.typed).toLowerCase() === low.toLowerCase()))) {
        lockedMeteor = target;
        correctKeys++;
        target.typed++;
        updateMeteorLabel(target);
        fireLaser(target.x, target.y, target.typed >= target.text.length);
        TP.sfx('pop');
        if (target.typed >= target.text.length) {
          zapMeteor(target);
          lockedMeteor = null;
        }
      } else {
        // Gentle purple ripple on typo (NEVER red!)
        streak = 0;
        TP.sfx('miss');
        flashShieldPurple();
      }
      updateHud();
      highlightNextKey();
    }

    function updateMeteorLabel(m) {
      if (!m || !m.typedText || !m.remText) return;
      var done = m.text.slice(0, m.typed);
      var rest = m.text.slice(m.typed);
      m.typedText.setText(done);
      m.remText.setText(rest);
      var totalW = m.typedText.width + m.remText.width;
      m.typedText.setX(-totalW / 2);
      m.remText.setX(-totalW / 2 + m.typedText.width);
    }

    function fireLaser(tx, ty, big) {
      if (!scene || !laserGfx) return;
      var C = TP.C;
      var bx = W / 2;
      var by = tier === 'junior' ? H - 235 : H - 125;
      laserGfx.clear();
      laserGfx.lineStyle(big ? 10 : 6, C.tide, 0.9);
      laserGfx.lineBetween(bx, by, tx, ty);
      laserGfx.lineStyle(big ? 4 : 2.5, C.sun, 1);
      laserGfx.lineBetween(bx, by, tx, ty);
      scene.time.delayedCall(120, function() {
        if (laserGfx) laserGfx.clear();
      });
    }

    function spawnBurst(x, y, colors) {
      if (!scene || TP.reduced()) return;
      for (var i = 0; i < 16; i++) {
        var ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.25;
        var dist = 50 + Math.random() * 70;
        var dot = scene.add.circle(x, y, 5 + Math.random() * 5, colors[i % colors.length]);
        dot.setDepth(28);
        scene.tweens.add({
          targets: dot,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist,
          alpha: 0,
          scale: 0.2,
          duration: 380 + Math.random() * 140,
          ease: 'Cubic.easeOut',
          onComplete: function(tw, targets) { targets[0].destroy(); }
        });
      }
    }

    function zapMeteor(m) {
      var C = TP.C;
      var CSS = TP.CSS;
      m.dead = true;
      zapped++;
      streak++;
      if (streak > bestStreak) bestStreak = streak;
      var pts = 50 + m.text.length * 15 + Math.min(streak, 10) * 10;
      score += pts;
      TP.sfx('star');
      spawnBurst(m.x, m.y, [C.sun, C.tide, C.fyn, C.ember]);
      var pop = scene.add.text(m.x, m.y, '+' + pts, {
        fontFamily: TP.FONTS.display,
        fontSize: '28px',
        fontStyle: '800',
        color: CSS.sun,
        stroke: CSS.night0,
        strokeThickness: 5
      }).setOrigin(0.5).setDepth(32);
      scene.tweens.add({
        targets: pop,
        y: m.y - 52,
        alpha: 0,
        duration: 600,
        onComplete: function() { pop.destroy(); }
      });
      if (m.container) m.container.destroy();
      meteors = meteors.filter(function(item) { return item !== m; });
      recordScore(grade, score, calcWpm(), calcAcc(), bestStreak);
    }

    function flashShieldPurple() {
      if (!scene || !shieldArc) return;
      var C = TP.C;
      shieldArc.setStrokeStyle(6, C.jac, 0.95);
      scene.time.delayedCall(260, function() {
        if (shieldArc) shieldArc.setStrokeStyle(5, C.tide, 0.85);
      });
    }

    function updateHud() {
      if (hudScore) hudScore.setText('SCORE ' + score);
      if (hudWpm) hudWpm.setText(calcWpm() + ' words a minute');
      if (hudAcc) hudAcc.setText(calcAcc() + '% correct');
      if (hudStreak) hudStreak.setText('STREAK x' + streak);
      if (hudShield) hudShield.setText('SHIELD ' + '●'.repeat(Math.max(0, shield)) + '○'.repeat(Math.max(0, 5 - shield)));
    }

    function highlightNextKey() {
      if (tier !== 'junior') return;
      var C = TP.C;
      // Find lowest active meteor
      var lowest = meteors.slice(0).sort(function(a, b) { return b.y - a.y; })[0];
      var want = lowest ? lowest.text.charAt(lowest.typed).toLowerCase() : '';
      Object.keys(keyCaps).forEach(function(k) {
        var cap = keyCaps[k];
        var hint = FINGER_HINTS[k];
        var isTarget = (k === want);
        cap.bg.setFillStyle(isTarget ? C.sun : (hint ? hint.color : C.night2), isTarget ? 1 : 0.35);
        cap.bg.setStrokeStyle(isTarget ? 4 : 2, isTarget ? C.paper1 : (hint ? hint.color : C.ink3));
        cap.txt.setColor(isTarget ? TP.CSS.ink : TP.CSS.paper1);
      });
      if (fingerHintText) {
        var h = FINGER_HINTS[want];
        fingerHintText.setText(want
          ? ('Press "' + want.toUpperCase() + '" — ' + (h ? h.finger + ' finger' : 'Tap or type it!'))
          : 'Get ready for the next meteor!');
      }
    }

    function spawnMeteor(s) {
      var C = TP.C;
      var CSS = TP.CSS;
      var bank = WORDS[tier];
      var word = bank[wordCursor % bank.length];
      wordCursor++;
      // Pick X lane with generous spacing from other meteors
      var x = 160 + ((wordCursor * 263) % (W - 320));
      var y = 104;
      var speed = tier === 'junior' ? 38 : (tier === 'middle' ? 52 : 62);
      var c = s.add.container(x, y).setDepth(16);

      // Fiery glowing meteor orb + crisp pill badge
      var halo = s.add.circle(0, 0, tier === 'junior' ? 44 : 46, C.ember, 0.25);
      var rock = s.add.circle(0, 0, tier === 'junior' ? 34 : 34, C.night1);
      rock.setStrokeStyle(4, C.ember);
      var tail = s.add.triangle(0, -46, -16, 18, 16, 18, 0, -24, C.sun, 0.55);

      var badgeW = Math.max(76, word.length * 22 + 34);
      var badge = s.add.rectangle(0, 2, badgeW, 48, C.paper1);
      badge.setStrokeStyle(3.5, C.ink);

      var typedText = s.add.text(0, 2, '', {
        fontFamily: tier === 'senior' ? 'ui-monospace, Menlo, Consolas, monospace' : TP.FONTS.display,
        fontSize: '28px',
        fontStyle: '800',
        color: CSS.fyn
      }).setOrigin(0, 0.5);

      var remText = s.add.text(0, 2, word, {
        fontFamily: tier === 'senior' ? 'ui-monospace, Menlo, Consolas, monospace' : TP.FONTS.display,
        fontSize: '28px',
        fontStyle: '800',
        color: CSS.ink
      }).setOrigin(0, 0.5);

      c.add([tail, halo, rock, badge, typedText, remText]);

      var rec = {
        text: word,
        typed: 0,
        x: x,
        y: y,
        speed: speed,
        dead: false,
        container: c,
        typedText: typedText,
        remText: remText
      };
      updateMeteorLabel(rec);
      meteors.push(rec);
      highlightNextKey();
      return rec;
    }

    var api = {
      'ready': function() { return ready; },
      'active': function() { return active; },
      'typeChar': handleChar,
      'debug': function() {
        return {
          'ready': ready,
          'active': active,
          'grade': grade,
          'tier': tier,
          'score': score,
          'wpm': calcWpm(),
          'accuracy': calcAcc(),
          'streak': streak,
          'zapped': zapped,
          'shield': shield,
          'meteors': meteors.map(function(m) {
            return {'text': m.text, 'typed': m.typed, 'x': Math.round(m.x), 'y': Math.round(m.y)};
          }),
          'renderer': handle && handle.game && handle.game.renderer ?
              (handle.game.renderer.type === 2 ? 'webgl' : 'canvas') : ''
        };
      },
      'destroy': destroy
    };
    root.ThinkaMeteorTypePhaser.current = api;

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

      var sceneConfig = {
        key: 'MeteorTypeScene',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
        },
        create: function() {
          scene = this;
          // Deep twilight sky with twinkling firefly stars
          this.add.rectangle(W / 2, H / 2, W, H, C.night0);
          var stars = this.add.graphics();
          for (var i = 0; i < 64; i++) {
            var sx = (i * 197 + 41) % W;
            var sy = 76 + ((i * 131 + 23) % (H - 180));
            stars.fillStyle(i % 4 === 0 ? C.firefly : C.paper1, 0.25 + (i % 5) * 0.12);
            stars.fillCircle(sx, sy, (i % 3) + 1);
          }

          // Top HUD strip inside canvas
          this.add.rectangle(W / 2, 36, W - 40, 56, C.night1).setStrokeStyle(2.5, C.night2);
          this.add.text(44, 36, tierLabel(tier), {
            fontFamily: FONTS.display,
            fontSize: '19px',
            fontStyle: '800',
            color: CSS.sun
          }).setOrigin(0, 0.5);

          hudScore = this.add.text(515, 36, 'SCORE 0', {
            fontFamily: FONTS.display, fontSize: '20px', fontStyle: '800', color: CSS.paper1
          }).setOrigin(0.5);
          hudWpm = this.add.text(705, 36, '0 words a minute', {
            fontFamily: FONTS.display, fontSize: '17px', fontStyle: '800', color: CSS.tide
          }).setOrigin(0.5);
          hudAcc = this.add.text(885, 36, '100% correct', {
            fontFamily: FONTS.display, fontSize: '17px', fontStyle: '800', color: CSS.fyn
          }).setOrigin(0.5);
          hudStreak = this.add.text(1055, 36, 'STREAK x0', {
            fontFamily: FONTS.display, fontSize: '20px', fontStyle: '800', color: CSS.sun
          }).setOrigin(0.5);
          hudShield = this.add.text(1245, 36, 'SHIELD ●●●●●', {
            fontFamily: FONTS.display, fontSize: '18px', fontStyle: '800', color: CSS.sky
          }).setOrigin(0.5);

          // Thinka Bot + shield arc
          var botY = tier === 'junior' ? H - 238 : H - 102;
          shieldArc = this.add.ellipse(W / 2, botY - 8, 220, 128, C.tide, 0.14);
          shieldArc.setStrokeStyle(5, C.tide, 0.85).setDepth(12);
          if (this.textures.exists('thinka-bot')) {
            botImg = this.add.image(W / 2, botY, 'thinka-bot').setDisplaySize(108, 108).setDepth(14);
          } else {
            botImg = this.add.circle(W / 2, botY, 44, C.tide).setStrokeStyle(4, C.paper1).setDepth(14);
          }

          laserGfx = this.add.graphics().setDepth(24);

          if (tier === 'junior') {
            // Colour-coded on-screen keyboard + finger hint for Grades 1–2
            this.add.rectangle(W / 2, H - 104, W - 40, 186, C.night1, 0.96).setStrokeStyle(3, C.night2).setDepth(18);
            fingerHintText = this.add.text(W / 2, H - 178, 'Type the glowing letter to zap the meteor!', {
              fontFamily: FONTS.display,
              fontSize: '20px',
              fontStyle: '800',
              color: CSS.sun
            }).setOrigin(0.5).setDepth(20);

            KB_ROWS.forEach(function(row, rIdx) {
              var keyW = 58;
              var keyH = 40;
              var gap = 8;
              var rowW = row.length * (keyW + gap) - gap;
              var startX = (W - rowW) / 2 + keyW / 2;
              var ky = H - 134 + rIdx * 48;
              row.forEach(function(ch, cIdx) {
                var kx = startX + cIdx * (keyW + gap);
                var hint = FINGER_HINTS[ch];
                var bg = scene.add.rectangle(kx, ky, keyW, keyH, hint ? hint.color : C.night2, 0.35);
                bg.setStrokeStyle(2, hint ? hint.color : C.ink3).setDepth(20).setInteractive({useHandCursor: true});
                var txt = scene.add.text(kx, ky, ch.toUpperCase(), {
                  fontFamily: FONTS.display, fontSize: '20px', fontStyle: '800', color: CSS.paper1
                }).setOrigin(0.5).setDepth(21);
                bg.on('pointerdown', function() { handleChar(ch); });
                keyCaps[ch] = {bg: bg, txt: txt};
              });
            });
          } else {
            promptBanner = this.add.text(W / 2, H - 28,
              tier === 'middle'
                ? 'Type the falling word to fire Thinka Bot’s laser!'
                : 'Type the falling code word or symbol to zap it. Capital letters count!',
              {
                fontFamily: FONTS.text,
                fontSize: '19px',
                fontStyle: '700',
                color: CSS.paper2
              }).setOrigin(0.5).setDepth(20);
          }

          // Spawn initial 2 meteors so the stage is immediately alive
          spawnMeteor(this);
          var second = spawnMeteor(this);
          second.y = 190;
          second.container.y = 190;
          if (tier === 'middle' || tier === 'senior') {
            var third = spawnMeteor(this);
            third.y = 260;
            third.container.y = 260;
          }

          keyHandler = function(e) {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key && e.key.length === 1) {
              e.preventDefault();
              handleChar(e.key);
            }
          };
          root.document.addEventListener('keydown', keyHandler, true);

          ready = true;
          active = true;
          updateHud();
          highlightNextKey();
        },
        update: function(time, delta) {
          if (!active) return;
          var dt = Math.min(0.05, (delta || 16) / 1000);
          var floorY = tier === 'junior' ? H - 265 : H - 150;
          spawnTimer += dt;
          var maxMeteors = tier === 'junior' ? 3 : 4;
          var interval = tier === 'junior' ? 2.6 : (tier === 'middle' ? 2.2 : 2.0);
          if (meteors.length < maxMeteors && spawnTimer >= interval) {
            spawnTimer = 0;
            spawnMeteor(this);
          }
          for (var i = meteors.length - 1; i >= 0; i--) {
            var m = meteors[i];
            m.y += m.speed * dt;
            if (m.container) m.container.y = m.y;
            if (m.y >= floorY) {
              // Gentle shield bump (purple, never punitive game over!)
              if (lockedMeteor === m) lockedMeteor = null;
              m.dead = true;
              if (m.container) m.container.destroy();
              meteors.splice(i, 1);
              streak = 0;
              shield = shield > 1 ? shield - 1 : 5;
              flashShieldPurple();
              TP.sfx('miss');
              updateHud();
              highlightNextKey();
            }
          }
        }
      };

      handle = TP.mount(hostEl, {
        width: W,
        height: H,
        backgroundColor: CSS.night0,
        scene: sceneConfig
      });
      if (!handle) {
        fail('mount-failed');
      }
    }, fail);

    return api;
  }

  root.ThinkaMeteorTypePhaser = {
    mount: mount,
    WORDS: WORDS,
    tierForGrade: tierForGrade
  };
  root['ThinkaMeteorTypePhaser'] = root.ThinkaMeteorTypePhaser;
})(typeof window !== 'undefined' ? window : this);
