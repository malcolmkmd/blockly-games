/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Meteor Type — Phaser 3 arcade typing defender for Key Lab (keys.html).
 *
 * Glossy toy meteors drift toward Thinka Bot's shield. Typing the letter,
 * word, or coding token fires a laser from Thinka Bot, with trails, key-hit
 * pops, explosions and combo cheers.
 *
 * Automatically tiered by the signed-in student's grade (?grade=N override):
 *   - Grades 1–2 (junior): single letters, home row first, colour keyboard
 *   - Grades 3–5 (middle): short words that use the keys they practise
 *   - Grades 6–9 (senior): coding keywords and symbols
 *
 * 100% offline, Canvas 2D renderer, Bright Toybox palette. Fits 1366x768.
 */
(function(root) {
  'use strict';

  var W = 1366;
  var H = 716;

  var WORDS = {
    juniorHome: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    junior: [
      'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l',
      'e', 'r', 'u', 'i', 'o', 't', 'n',
      'c', 'm', 'p', 'b', 'v', 'w', 'y', 'q', 'z', 'x'
    ],
    middleEasy: [
      'cat', 'dog', 'sun', 'hat', 'map', 'jam', 'red', 'hop', 'sit', 'run',
      'big', 'fun', 'yes', 'mom', 'dad', 'bus', 'cup', 'pen', 'bag', 'hen',
      'pig', 'fox', 'owl', 'bee', 'ant', 'egg', 'jam', 'log', 'mud', 'net'
    ],
    middle: [
      'cat', 'dog', 'sun', 'hat', 'map', 'jam', 'red', 'hop', 'sit', 'run',
      'big', 'fun', 'yes', 'bus', 'cup', 'pen', 'bag', 'hen', 'pig', 'fox',
      'owl', 'bee', 'egg', 'net', 'fish', 'bird', 'tree', 'book', 'ball',
      'cake', 'milk', 'rain', 'wind', 'ship', 'boat', 'farm', 'seed', 'leaf',
      'frog', 'duck', 'nest', 'song', 'drum', 'hand', 'smile', 'happy',
      'green', 'blue', 'pink', 'moon', 'star', 'jump', 'play', 'lion',
      'robot', 'loop', 'code', 'spark', 'pixel', 'solar', 'zebra', 'protea',
      'safari', 'laser', 'gear', 'grid', 'cape', 'thinka', 'school', 'friend',
      'share', 'kind', 'help', 'read', 'type', 'home', 'rocket', 'planet',
      'comet', 'cloud', 'river', 'stone', 'light', 'music', 'dance', 'paint'
    ],
    senior: [
      'if', 'else', 'repeat', 'while', 'function', '()', '{}', 'let',
      'const', 'return', 'true', 'false', 'for', '===', 'array', 'async',
      'print', 'input', 'and', 'or', 'not', 'def', 'class', 'import',
      'break', 'elif', 'None', 'True', 'False', 'len', 'range', 'list',
      'dict', 'str', 'int', 'try', 'pass', 'self', 'with', 'from',
      'yield', 'in', 'is', '==', '!=', '<=', '>=', '[]'
    ]
  };

  var FINGER_HINTS = {
    'a': {finger: 'Left Pinky', color: 0x8B6CF6},
    'q': {finger: 'Left Pinky', color: 0x8B6CF6},
    'z': {finger: 'Left Pinky', color: 0x8B6CF6},
    's': {finger: 'Left Ring', color: 0x3FA9F5},
    'w': {finger: 'Left Ring', color: 0x3FA9F5},
    'x': {finger: 'Left Ring', color: 0x3FA9F5},
    'd': {finger: 'Left Middle', color: 0x1DB7A6},
    'e': {finger: 'Left Middle', color: 0x1DB7A6},
    'c': {finger: 'Left Middle', color: 0x1DB7A6},
    'f': {finger: 'Left Index', color: 0xFF6F5C},
    'g': {finger: 'Left Index', color: 0xFF6F5C},
    'r': {finger: 'Left Index', color: 0xFF6F5C},
    't': {finger: 'Left Index', color: 0xFF6F5C},
    'v': {finger: 'Left Index', color: 0xFF6F5C},
    'b': {finger: 'Left Index', color: 0xFF6F5C},
    'j': {finger: 'Right Index', color: 0xFFC83D},
    'h': {finger: 'Right Index', color: 0xFFC83D},
    'u': {finger: 'Right Index', color: 0xFFC83D},
    'y': {finger: 'Right Index', color: 0xFFC83D},
    'n': {finger: 'Right Index', color: 0xFFC83D},
    'm': {finger: 'Right Index', color: 0xFFC83D},
    'k': {finger: 'Right Middle', color: 0x1DB7A6},
    'i': {finger: 'Right Middle', color: 0x1DB7A6},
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

  var TOY = {
    cream: 0xFFF8E8,
    card: 0xFFFDF8,
    coral: 0xFF6F5C,
    teal: 0x1DB7A6,
    sun: 0xFFC83D,
    plum: 0x4B2C60,
    ink: 0x241C35,
    sky: 0x7EC8F5,
    dusk: 0x3D4C8A,
    night: 0x2A3368,
    grass: 0x7BC67A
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
    if (grade <= 2) return 'junior';
    if (grade <= 5) return 'middle';
    return 'senior';
  }

  function tierLabel(tier) {
    if (tier === 'junior') return 'Letters';
    if (tier === 'middle') return 'Words';
    return 'Code words';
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
    var hudStreak = null;
    var hudShield = null;
    var botImg = null;
    var shieldArc = null;
    var promptBanner = null;
    var laserGfx = null;
    var comboText = null;
    var skyGfx = null;
    var trailGfx = null;
    var pulse = 0;
    var hitFlash = 0;

    function calcWpm() {
      var mins = Math.max(0.08, (Date.now() - startedAt) / 60000);
      return Math.round((correctKeys / 5) / mins);
    }

    function calcAcc() {
      return totalKeys ? Math.round((correctKeys / totalKeys) * 100) : 100;
    }

    function wordBank() {
      if (tier === 'junior') {
        return zapped < 8 ? WORDS.juniorHome : WORDS.junior;
      }
      if (tier === 'middle') {
        return zapped < 6 ? WORDS.middleEasy : WORDS.middle;
      }
      return WORDS.senior;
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

    function bounceKey(ch) {
      var cap = keyCaps[String(ch || '').toLowerCase()];
      if (!cap || !scene) return;
      cap.bg.setScale(1.12);
      cap.txt.setScale(1.12);
      scene.tweens.add({
        targets: [cap.bg, cap.txt],
        scaleX: 1,
        scaleY: 1,
        duration: 140,
        ease: 'Back.easeOut'
      });
    }

    function handleChar(ch) {
      if (!active || !scene || !ch || ch.length !== 1) return;
      totalKeys++;
      var low = ch;
      bounceKey(low);
      var target = lockedMeteor;
      if (!target || target.dead) {
        var candidates = meteors.filter(function(m) {
          return !m.dead && m.text.charAt(m.typed) === low;
        });
        if (!candidates.length) {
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
        hitFlash = 1;
        updateMeteorLabel(target);
        fireLaser(target.x, target.y, target.typed >= target.text.length);
        keyHitPop(target);
        TP.sfx('pop');
        if (target.typed >= target.text.length) {
          zapMeteor(target);
          lockedMeteor = null;
        }
      } else {
        streak = 0;
        TP.sfx('miss');
        flashShieldPurple();
        if (comboText) comboText.setText('');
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
      var bx = W / 2;
      var by = tier === 'junior' ? H - 248 : H - 128;
      laserGfx.clear();
      laserGfx.lineStyle(big ? 12 : 7, TOY.teal, 0.95);
      laserGfx.lineBetween(bx, by, tx, ty);
      laserGfx.lineStyle(big ? 5 : 3, TOY.sun, 1);
      laserGfx.lineBetween(bx, by, tx, ty);
      scene.time.delayedCall(140, function() {
        if (laserGfx) laserGfx.clear();
      });
    }

    function keyHitPop(m) {
      if (!scene || TP.reduced()) return;
      var ring = scene.add.circle(m.x, m.y, 18, TOY.sun, 0.0);
      ring.setStrokeStyle(4, TOY.sun, 0.95).setDepth(30);
      scene.tweens.add({
        targets: ring,
        scale: 2.1,
        alpha: 0,
        duration: 220,
        onComplete: function() { ring.destroy(); }
      });
    }

    function spawnBurst(x, y, colors) {
      if (!scene || TP.reduced()) return;
      var ring = scene.add.circle(x, y, 16, colors[0], 0);
      ring.setStrokeStyle(6, colors[0], 0.9).setDepth(29);
      scene.tweens.add({
        targets: ring,
        scale: 3.4,
        alpha: 0,
        duration: 340,
        onComplete: function() { ring.destroy(); }
      });
      for (var i = 0; i < 18; i++) {
        var ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
        var dist = 56 + Math.random() * 78;
        var shard = scene.add.circle(x, y, 5 + Math.random() * 6, colors[i % colors.length]);
        shard.setDepth(28);
        scene.tweens.add({
          targets: shard,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist,
          alpha: 0,
          scale: 0.15,
          duration: 400 + Math.random() * 160,
          ease: 'Cubic.easeOut',
          onComplete: function(tw, targets) { targets[0].destroy(); }
        });
      }
    }

    function showCombo() {
      if (!comboText) return;
      if (streak >= 2) {
        comboText.setText(streak >= 5 ? 'Super combo x' + streak + '!' : 'Combo x' + streak + '!');
        comboText.setScale(1.18);
        if (scene) {
          scene.tweens.add({
            targets: comboText,
            scale: 1,
            duration: 180,
            ease: 'Back.easeOut'
          });
        }
      } else {
        comboText.setText('');
      }
    }

    function zapMeteor(m) {
      m.dead = true;
      zapped++;
      streak++;
      if (streak > bestStreak) bestStreak = streak;
      var pts = 50 + m.text.length * 15 + Math.min(streak, 10) * 10;
      score += pts;
      TP.sfx('star');
      spawnBurst(m.x, m.y, [TOY.sun, TOY.teal, TOY.coral, TOY.cream]);
      var pop = scene.add.text(m.x, m.y, '+' + pts, {
        fontFamily: TP.FONTS.display,
        fontSize: '30px',
        fontStyle: '800',
        color: '#4B2C60',
        stroke: '#FFF8E8',
        strokeThickness: 6
      }).setOrigin(0.5).setDepth(32);
      scene.tweens.add({
        targets: pop,
        y: m.y - 58,
        alpha: 0,
        duration: 640,
        onComplete: function() { pop.destroy(); }
      });
      if (botImg && scene && !TP.reduced()) {
        scene.tweens.add({
          targets: botImg,
          scaleX: (botImg.scaleX || 1) * 1.08,
          scaleY: (botImg.scaleY || 1) * 1.08,
          yoyo: true,
          duration: 120
        });
      }
      if (m.container) m.container.destroy();
      meteors = meteors.filter(function(item) { return item !== m; });
      showCombo();
      recordScore(grade, score, calcWpm(), calcAcc(), bestStreak);
    }

    function flashShieldPurple() {
      if (!scene || !shieldArc) return;
      shieldArc.setStrokeStyle(7, 0x8B6CF6, 0.95);
      scene.time.delayedCall(260, function() {
        if (shieldArc) shieldArc.setStrokeStyle(6, TOY.teal, 0.9);
      });
    }

    function updateHud() {
      if (hudScore) hudScore.setText(tier === 'junior' ? ('Stars ' + zapped) : ('Score ' + score));
      if (hudStreak) hudStreak.setText(streak >= 2 ? ('Combo x' + streak) : '');
      if (hudShield) {
        var hearts = '';
        for (var i = 0; i < 5; i++) hearts += i < shield ? '♥' : '♡';
        hudShield.setText(hearts);
      }
    }

    function highlightNextKey() {
      var lowest = meteors.slice(0).sort(function(a, b) { return b.y - a.y; })[0];
      var want = lowest ? lowest.text.charAt(lowest.typed) : '';
      var wantLow = want.toLowerCase();
      if (tier === 'junior') {
        Object.keys(keyCaps).forEach(function(k) {
          var cap = keyCaps[k];
          var hint = FINGER_HINTS[k];
          var isTarget = (k === wantLow);
          cap.bg.setFillStyle(isTarget ? TOY.sun : (hint ? hint.color : 0xD9D0C2), 1);
          cap.bg.setStrokeStyle(isTarget ? 4 : 2, TOY.plum);
          cap.txt.setColor('#4B2C60');
        });
      }
      if (fingerHintText) {
        if (!want) {
          fingerHintText.setText(tier === 'junior' ? 'Get ready!' : 'Next meteor is coming');
        } else if (tier === 'junior') {
          fingerHintText.setText('Type ' + want.toUpperCase());
        } else if (tier === 'middle') {
          fingerHintText.setText('Type  ' + lowest.text.slice(lowest.typed));
        } else {
          fingerHintText.setText('Type  ' + lowest.text.slice(lowest.typed));
        }
      }
      meteors.forEach(function(m) {
        if (!m.glow) return;
        var isNext = lowest && m === lowest;
        m.glow.setStrokeStyle(isNext ? 6 : 3, isNext ? TOY.sun : TOY.coral, isNext ? 1 : 0.7);
      });
    }

    function spawnMeteor(s) {
      var bank = wordBank();
      var word = bank[wordCursor % bank.length];
      wordCursor++;
      var x = 170 + ((wordCursor * 271) % (W - 340));
      var y = 108;
      var speed = tier === 'junior' ? 36 : (tier === 'middle' ? 50 : 60);
      var c = s.add.container(x, y).setDepth(16);
      var junior = tier === 'junior';
      var rockR = junior ? 38 : 36;

      var glow = s.add.circle(0, 0, rockR + 12, TOY.coral, 0.18);
      glow.setStrokeStyle(3, TOY.coral, 0.7);
      var rock = s.add.circle(0, 2, rockR, 0xE85A3C);
      rock.setStrokeStyle(4, TOY.plum);
      var shine = s.add.ellipse(-10, -12, 18, 12, 0xFFD2C4, 0.85);
      var crater = s.add.circle(12, 10, 7, 0xC44732, 0.9);
      var crater2 = s.add.circle(-14, 12, 5, 0xC44732, 0.75);

      var badgeW = Math.max(junior ? 70 : 78, word.length * 22 + 36);
      var badge = s.add.rectangle(0, 4, badgeW, junior ? 50 : 48, TOY.card);
      badge.setStrokeStyle(3.5, TOY.plum);

      var typedText = s.add.text(0, 4, '', {
        fontFamily: tier === 'senior' ? 'ui-monospace, Menlo, Consolas, monospace' : TP.FONTS.display,
        fontSize: junior ? '32px' : '28px',
        fontStyle: '800',
        color: '#1DB7A6'
      }).setOrigin(0, 0.5);

      var remText = s.add.text(0, 4, word, {
        fontFamily: tier === 'senior' ? 'ui-monospace, Menlo, Consolas, monospace' : TP.FONTS.display,
        fontSize: junior ? '32px' : '28px',
        fontStyle: '800',
        color: '#4B2C60'
      }).setOrigin(0, 0.5);

      c.add([glow, rock, shine, crater, crater2, badge, typedText, remText]);
      c.setScale(0.2);
      s.tweens.add({
        targets: c,
        scaleX: 1,
        scaleY: 1,
        duration: TP.reduced() ? 1 : 240,
        ease: 'Back.easeOut'
      });

      var rec = {
        text: word,
        typed: 0,
        x: x,
        y: y,
        speed: speed,
        dead: false,
        container: c,
        typedText: typedText,
        remText: remText,
        glow: glow,
        trail: []
      };
      updateMeteorLabel(rec);
      meteors.push(rec);
      highlightNextKey();
      return rec;
    }

    function drawSky(g) {
      g.clear();
      g.fillStyle(0x6EA8E8, 1);
      g.fillRect(0, 0, W, H * 0.42);
      g.fillStyle(0xF7C98A, 1);
      g.fillRect(0, H * 0.42, W, H * 0.28);
      g.fillStyle(0xFFE7B8, 1);
      g.fillRect(0, H * 0.70, W, H * 0.30);
      g.fillStyle(0xFFF4C8, 0.95);
      g.fillCircle(1180, 92, 46);
      g.fillStyle(0xFFE08A, 1);
      g.fillCircle(1180, 92, 32);
      function cloud(cx, cy, s) {
        g.fillStyle(0xFFFFFF, 0.88);
        g.fillCircle(cx, cy, 22 * s);
        g.fillCircle(cx + 24 * s, cy + 4 * s, 18 * s);
        g.fillCircle(cx - 22 * s, cy + 6 * s, 16 * s);
        g.fillRoundedRect(cx - 34 * s, cy + 4 * s, 70 * s, 18 * s, 10);
      }
      cloud(220, 118, 1.1);
      cloud(640, 96, 0.9);
      cloud(980, 140, 1.2);
      g.fillStyle(TOY.grass, 1);
      g.fillEllipse(W / 2, H + 40, W + 80, 180);
    }

    function drawTrails() {
      if (!trailGfx) return;
      trailGfx.clear();
      if (TP.reduced()) return;
      for (var i = 0; i < meteors.length; i++) {
        var m = meteors[i];
        m.trail = m.trail || [];
        m.trail.push({x: m.x, y: m.y - 28});
        if (m.trail.length > 8) m.trail.shift();
        for (var t = 0; t < m.trail.length; t++) {
          var p = m.trail[t];
          var a = (t + 1) / m.trail.length;
          trailGfx.fillStyle(t % 2 ? TOY.sun : TOY.coral, 0.12 + a * 0.35);
          trailGfx.fillCircle(p.x, p.y - (m.trail.length - t) * 7, 5 + a * 7);
        }
      }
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
          'wordCount': wordBank().length,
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
      var FONTS = TP.FONTS;

      var sceneConfig = {
        key: 'MeteorTypeScene',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
        },
        create: function() {
          scene = this;
          skyGfx = this.add.graphics().setDepth(0);
          drawSky(skyGfx);
          trailGfx = this.add.graphics().setDepth(8);

          this.add.rectangle(W / 2, 36, W - 36, 56, TOY.card, 0.94).setStrokeStyle(3, TOY.plum);
          this.add.text(44, 36, tierLabel(tier), {
            fontFamily: FONTS.display,
            fontSize: '22px',
            fontStyle: '800',
            color: '#4B2C60'
          }).setOrigin(0, 0.5);

          hudScore = this.add.text(tier === 'junior' ? 520 : 560, 36, tier === 'junior' ? 'Stars 0' : 'Score 0', {
            fontFamily: FONTS.display, fontSize: '22px', fontStyle: '800', color: '#4B2C60'
          }).setOrigin(0.5);
          hudStreak = this.add.text(820, 36, '', {
            fontFamily: FONTS.display, fontSize: '22px', fontStyle: '800', color: '#FF6F5C'
          }).setOrigin(0.5);
          hudShield = this.add.text(1188, 36, '♥♥♥♥♥', {
            fontFamily: FONTS.display, fontSize: '24px', fontStyle: '800', color: '#FF6F5C'
          }).setOrigin(0.5);

          comboText = this.add.text(W / 2, 86, '', {
            fontFamily: FONTS.display,
            fontSize: '28px',
            fontStyle: '800',
            color: '#FF6F5C',
            stroke: '#FFF8E8',
            strokeThickness: 6
          }).setOrigin(0.5).setDepth(22);

          var botY = tier === 'junior' ? H - 250 : H - 108;
          shieldArc = this.add.ellipse(W / 2, botY - 6, 250, 142, TOY.teal, 0.16);
          shieldArc.setStrokeStyle(6, TOY.teal, 0.9).setDepth(12);
          if (this.textures.exists('thinka-bot')) {
            botImg = this.add.image(W / 2, botY, 'thinka-bot').setDisplaySize(128, 128).setDepth(14);
          } else {
            botImg = this.add.circle(W / 2, botY, 48, TOY.coral).setStrokeStyle(4, TOY.card).setDepth(14);
          }

          laserGfx = this.add.graphics().setDepth(24);

          if (tier === 'junior') {
            this.add.rectangle(W / 2, H - 104, W - 36, 188, TOY.card, 0.96).setStrokeStyle(3, TOY.plum).setDepth(18);
            fingerHintText = this.add.text(W / 2, H - 180, 'Type the letter', {
              fontFamily: FONTS.display,
              fontSize: '28px',
              fontStyle: '800',
              color: '#4B2C60'
            }).setOrigin(0.5).setDepth(20);

            KB_ROWS.forEach(function(row, rIdx) {
              var keyW = 60;
              var keyH = 42;
              var gap = 8;
              var rowW = row.length * (keyW + gap) - gap;
              var startX = (W - rowW) / 2 + keyW / 2;
              var ky = H - 136 + rIdx * 48;
              row.forEach(function(ch, cIdx) {
                var kx = startX + cIdx * (keyW + gap);
                var hint = FINGER_HINTS[ch];
                var bg = scene.add.rectangle(kx, ky, keyW, keyH, hint ? hint.color : 0xD9D0C2, 1);
                bg.setStrokeStyle(2, TOY.plum).setDepth(20).setInteractive({useHandCursor: true});
                var txt = scene.add.text(kx, ky, ch.toUpperCase(), {
                  fontFamily: FONTS.display, fontSize: '20px', fontStyle: '800', color: '#4B2C60'
                }).setOrigin(0.5).setDepth(21);
                bg.on('pointerdown', function() { handleChar(ch); });
                keyCaps[ch] = {bg: bg, txt: txt};
              });
            });
          } else {
            promptBanner = this.add.text(W / 2, H - 30, 'Type the glowing word', {
              fontFamily: FONTS.display,
              fontSize: '26px',
              fontStyle: '800',
              color: '#4B2C60'
            }).setOrigin(0.5).setDepth(20);
            fingerHintText = promptBanner;
          }

          spawnMeteor(this);
          var second = spawnMeteor(this);
          second.y = 196;
          second.container.y = 196;
          if (tier === 'middle' || tier === 'senior') {
            var third = spawnMeteor(this);
            third.y = 268;
            third.container.y = 268;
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
          pulse += dt;
          if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 4);
          var floorY = tier === 'junior' ? H - 278 : H - 156;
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
            if (m.container) {
              m.container.y = m.y;
              m.container.rotation = Math.sin(pulse * 2 + i) * 0.04;
            }
            if (m.y >= floorY) {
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
              if (comboText) comboText.setText('');
            }
          }
          drawTrails();
          if (shieldArc) {
            shieldArc.setScale(1 + Math.sin(pulse * 3) * 0.02);
          }
          highlightNextKey();
        }
      };

      handle = TP.mount(hostEl, {
        width: W,
        height: H,
        backgroundColor: '#6EA8E8',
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
