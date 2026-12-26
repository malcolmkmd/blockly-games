/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Arcade Pop (arcade.html?zone=pop) drawn with Phaser 3.
 *
 * The Pop controller in arcade/src/main.js stays the source of truth: it
 * owns the beatmap, the clock, spawning, judging (Perfect / Great / OK /
 * miss), Relax mode, scoring and every progress hook. Its DOM buttons stay
 * on the stage as invisible hit targets, so a click is judged exactly as
 * before and scores cannot change. This file only draws: the night-shift
 * stage, glowing orbs, osu!-style approach rings, juicy pops, star bursts,
 * floating score and judgement words, the combo counter, and a soft
 * Jacaranda miss (never red).
 *
 * Loaded with a plain <script> (not Closure), so main.js calls it with
 * quoted names: window['ThinkaPopPhaser']['attach'](stageEl, opts).
 * If Phaser cannot start, attach() still returns a renderer whose
 * active() is false, and the DOM version keeps drawing.
 */
(function(root) {
  var W = 1024;
  var H = 768;
  var ART = 'thinka-art/pop/';
  var ORB_BODY = 200;  // orb diameter inside the 256px sprite

  function attach(stageEl, opts) {
    opts = opts || {};
    var TP = root.ThinkaPhaser;
    var api = {};
    var handle = null;
    var scene = null;
    var ready = false;
    var active = false;
    var dead = false;
    var notes = {};
    var moths = {};
    var comboText = null;
    var comboLabel = null;
    var comboValue = 0;
    var stats = {spawned: 0, hits: 0, misses: 0, lastLabel: '', lastPoints: 0, bursts: 0};
    var reduced = TP ? TP.reduced() : false;
    var layer = null;

    function C() {
      return TP.C;
    }

    function noop() {}

    // Public surface (quoted so Closure-compiled main.js can call it).
    api['ready'] = function() {
      return ready;
    };
    api['active'] = function() {
      return ready && active;
    };
    api['debug'] = function() {
      return {
        'ready': ready,
        'active': active,
        'live': Object.keys(notes).length,
        'moths': Object.keys(moths).length,
        'combo': comboValue,
        'spawned': stats.spawned,
        'hits': stats.hits,
        'misses': stats.misses,
        'bursts': stats.bursts,
        'lastLabel': stats.lastLabel,
        'lastPoints': stats.lastPoints,
        'lastCombo': stats.lastCombo || 0,
        'lastGold': !!stats.lastGold,
        'renderer': handle && handle.game && handle.game.renderer ?
            (handle.game.renderer.type === 2 ? 'webgl' : 'canvas') : ''
      };
    };
    ['begin', 'end', 'spawn', 'ring', 'follow', 'hit', 'miss', 'moth', 'mothTap', 'combo',
      'float', 'clearAll'].forEach(function(name) {
      api[name] = noop;
    });
    api['destroy'] = destroy;
    // Tests and the result card read the live renderer from here.
    root.ThinkaPopPhaser.current = api;

    function destroy() {
      if (dead) {
        return;
      }
      dead = true;
      ready = false;
      active = false;
      if (handle) {
        handle.destroy();
      }
      handle = null;
      scene = null;
      if (stageEl) {
        stageEl.classList.remove('is-phaser');
      }
      if (layer && layer.parentNode) {
        layer.parentNode.removeChild(layer);
      }
    }

    if (!TP || !stageEl) {
      return api;
    }

    layer = root.document.createElement('div');
    layer.className = 'pop-phaser-layer';
    layer.setAttribute('aria-hidden', 'true');
    stageEl.insertBefore(layer, stageEl.firstChild);

    function fail() {
      destroy();
      if (opts.onFail) {
        opts.onFail();
      }
    }

    // Level changes reload the page; make sure the game goes with it.
    root.addEventListener('pagehide', destroy);

    TP.load(function() {
      if (dead) {
        return;
      }
      handle = TP.mount(layer, {
        width: W,
        height: H,
        backgroundColor: TP.CSS.night0,
        scene: {key: 'pop', preload: preload, create: create},
        onFail: fail
      });
    }, fail);

    var loadFailed = false;

    function preload() {
      var s = this;
      s.load.on('loaderror', function() {
        loadFailed = true;
      });
      s.load.image('stage', ART + 'pop-stage-bg.webp');
      s.load.image('orb-ember', ART + 'orb-ember.png');
      s.load.image('orb-teal', ART + 'orb-teal.png');
      s.load.image('orb-gold', ART + 'orb-gold.png');
      s.load.image('burst', ART + 'star-burst.png');
    }

    function create() {
      scene = this;
      if (loadFailed) {
        root.setTimeout(fail, 0);
        return;
      }
      // Background covers the 4:3 playfield (the art is 16:9, calm centre).
      var bg = scene.add.image(W / 2, H / 2, 'stage');
      var cover = Math.max(W / 1366, H / 768);
      bg.setScale(cover);
      sparkles();
      // Combo counter, top right, big display numerals.
      comboText = scene.add.text(W - 28, 22, '0x', {
        fontFamily: TP.FONTS.display, fontSize: '64px', fontStyle: '800',
        color: TP.CSS.paper0, stroke: TP.CSS.ink, strokeThickness: 8
      }).setOrigin(1, 0).setDepth(5);
      comboLabel = scene.add.text(W - 30, 96, 'combo', {
        fontFamily: TP.FONTS.text, fontSize: '22px', fontStyle: '700',
        color: TP.CSS.sunTint, stroke: TP.CSS.ink, strokeThickness: 5
      }).setOrigin(1, 0).setDepth(5);
      // The HUD sits behind the play pieces so an orb is never hidden.
      ready = true;
      handle.markReady();
      // A round already running keeps its DOM pieces; Phaser takes over at
      // the next begin(), so nothing ever turns invisible mid-round.
      if (!stageEl.classList.contains('is-live')) {
        stageEl.classList.add('is-phaser');
      }
      bind();
      if (opts.onReady) {
        opts.onReady();
      }
    }

    function sparkles() {
      var i;
      for (i = 0; i < 12; i++) {
        var x = 80 + Math.random() * (W - 160);
        var y = 120 + Math.random() * (H - 300);
        var dot = scene.add.circle(x, y, 2 + Math.random() * 2.5, C().firefly, 0.7).setDepth(1);
        if (reduced) {
          continue;
        }
        scene.tweens.add({
          targets: dot,
          y: y - 40 - Math.random() * 60,
          x: x + (Math.random() - 0.5) * 50,
          alpha: 0.15,
          duration: 3200 + Math.random() * 2600,
          ease: 'Sine.easeInOut',
          yoyo: true,
          repeat: -1,
          delay: Math.random() * 2000
        });
      }
    }

    // ----- Helpers ---------------------------------------------------------

    function px(fx) {
      return fx * W;
    }

    function py(fy) {
      return fy * H;
    }

    /** CSS pixels on the stage -> game pixels. */
    function scaleK() {
      var w = stageEl.clientWidth || W;
      return W / w;
    }

    function orbKey(o) {
      var kind = o['kind'];
      if (kind === 'gold') {
        return 'orb-gold';
      }
      if (kind === 'double' || kind === 'slider' || kind === 'spinner') {
        return 'orb-teal';
      }
      if (kind === 'hold') {
        return 'orb-ember';
      }
      // Single orbs alternate colour by group of three, osu!-style.
      return (Math.floor((Number(o['id']) || 0) / 3) % 2) ? 'orb-teal' : 'orb-ember';
    }

    function floatText(x, y, str, color, size, rise) {
      var t = scene.add.text(x, y, str, {
        fontFamily: TP.FONTS.display, fontSize: (size || 34) + 'px', fontStyle: '800',
        color: color, stroke: TP.CSS.ink, strokeThickness: 7
      }).setOrigin(0.5).setDepth(80);
      scene.tweens.add({
        targets: t,
        y: y - (reduced ? 12 : (rise || 44)),
        alpha: 0,
        duration: 620,
        delay: 140,
        ease: 'Cubic.easeOut',
        onComplete: function() {
          t.destroy();
        }
      });
      if (!reduced) {
        t.setScale(0.6);
        scene.tweens.add({targets: t, scale: 1, duration: 140, ease: 'Back.easeOut'});
      }
      return t;
    }

    function particles(x, y, n, dist) {
      if (reduced) {
        return;
      }
      var colors = [C().sun, C().ember, C().paper0, C().firefly];
      var i;
      for (i = 0; i < n; i++) {
        var ang = (i / n) * Math.PI * 2 + Math.random() * 0.5;
        var p = scene.add.circle(x, y, 4 + Math.random() * 4, colors[i % colors.length], 1).setDepth(75);
        p.setStrokeStyle(2, C().ink, 1);
        var d = dist * (0.6 + Math.random() * 0.6);
        scene.tweens.add({
          targets: p,
          x: x + Math.cos(ang) * d,
          y: y + Math.sin(ang) * d,
          scale: 0.2,
          alpha: 0,
          duration: 420 + Math.random() * 160,
          ease: 'Cubic.easeOut',
          onComplete: function(tw, targets) {
            targets[0].destroy();
          }
        });
      }
    }

    function starBurst(x, y, size) {
      stats.bursts++;
      var b = scene.add.image(x, y, 'burst').setDepth(70);
      var target = size / 256;
      b.setScale(target * 0.4);
      scene.tweens.add({
        targets: b,
        scale: target,
        angle: reduced ? 0 : 25,
        alpha: 0,
        duration: reduced ? 260 : 380,
        ease: 'Cubic.easeOut',
        onComplete: function() {
          b.destroy();
        }
      });
    }

    function killNote(n) {
      if (!n) {
        return;
      }
      [n.orb, n.ring, n.num, n.tag, n.path, n.end, n.ball, n.glow].forEach(function(o) {
        if (o) {
          scene.tweens.killTweensOf(o);
          o.destroy();
        }
      });
    }

    function paintRing(n, scale) {
      if (reduced) {
        // Reduced motion: the ring still carries timing, in 4 steps.
        scale = 1 + Math.ceil((scale - 1) / 1.15 * 4) / 4 * 1.15;
      }
      n.ring.clear();
      var r = n.r * scale;
      n.ring.lineStyle(9, C().ink, 0.55);
      n.ring.strokeCircle(n.x, n.y, r + 2);
      n.ring.lineStyle(5, C().paper0, scale <= 1.08 ? 1 : 0.9);
      n.ring.strokeCircle(n.x, n.y, r);
    }

    // ----- Renderer --------------------------------------------------------

    function bind() {
      api['begin'] = function() {
        api['clearAll']();
        active = true;
        stageEl.classList.add('is-phaser');
        comboValue = 0;
        stats.spawned = 0;
        stats.hits = 0;
        stats.misses = 0;
        stats.bursts = 0;
        paintCombo(0, false);
        return true;
      };

      api['end'] = function() {
        api['clearAll']();
        active = false;
      };

      api['clearAll'] = function() {
        Object.keys(notes).forEach(function(id) {
          killNote(notes[id]);
        });
        notes = {};
        Object.keys(moths).forEach(function(id) {
          scene.tweens.killTweensOf(moths[id]);
          moths[id].destroy();
        });
        moths = {};
      };

      api['spawn'] = function(o) {
        if (!active) {
          return;
        }
        var id = String(o['id']);
        var k = scaleK();
        var size = (Number(o['size']) || 96) * k;
        var n = {id: id, kind: o['kind'], x: px(o['x']), y: py(o['y']), r: size / 2, size: size};
        stats.spawned++;
        var path = o['path'];
        if (n.kind === 'slider' && path && path.length >= 6) {
          var curve = new root.Phaser.Curves.QuadraticBezier(
              new root.Phaser.Math.Vector2(px(path[0]), py(path[1])),
              new root.Phaser.Math.Vector2(px(path[2]), py(path[3])),
              new root.Phaser.Math.Vector2(px(path[4]), py(path[5])));
          n.path = scene.add.graphics().setDepth(18);
          n.path.lineStyle(size * 0.62 + 8, C().ink, 0.9);
          curve.draw(n.path, 48);
          n.path.lineStyle(size * 0.62, C().night2, 1);
          curve.draw(n.path, 48);
          n.path.lineStyle(4, C().ember, 0.9);
          curve.draw(n.path, 48);
          n.end = scene.add.circle(px(path[4]), py(path[5]), size * 0.3, C().firefly, 1).setDepth(19);
          n.end.setStrokeStyle(4, C().ink, 1);
          n.ball = scene.add.circle(n.x, n.y, size * 0.34, C().sun, 1).setDepth(26);
          n.ball.setStrokeStyle(4, C().ink, 1);
        }
        n.glow = scene.add.circle(n.x, n.y, n.r * 1.25, n.kind === 'gold' ? C().sun : C().firefly, 0.18)
            .setDepth(20);
        n.orb = scene.add.image(n.x, n.y, orbKey(o)).setDepth(22);
        n.orbScale = size / ORB_BODY;
        n.orb.setScale(reduced ? n.orbScale : n.orbScale * 0.3);
        if (!reduced) {
          scene.tweens.add({targets: n.orb, scale: n.orbScale, duration: 160, ease: 'Back.easeOut'});
          scene.tweens.add({targets: n.glow, alpha: 0.32, duration: 600, yoyo: true, repeat: -1,
            ease: 'Sine.easeInOut'});
        }
        n.num = scene.add.text(n.x, n.y, String(o['n'] || ''), {
          fontFamily: TP.FONTS.display, fontSize: Math.round(size * 0.42) + 'px', fontStyle: '800',
          color: TP.CSS.paper0, stroke: TP.CSS.ink, strokeThickness: Math.max(4, Math.round(size * 0.07))
        }).setOrigin(0.5).setDepth(24);
        var tag = {hold: 'hold', double: '2 taps', spinner: 'spin', slider: 'follow'}[n.kind];
        if (tag) {
          n.tag = scene.add.text(n.x, n.y + n.r + 16, tag, {
            fontFamily: TP.FONTS.text, fontSize: '20px', fontStyle: '700',
            color: TP.CSS.paper0, stroke: TP.CSS.ink, strokeThickness: 5
          }).setOrigin(0.5).setDepth(24);
        }
        n.ring = scene.add.graphics().setDepth(25);
        paintRing(n, 2.15);
        notes[id] = n;
      };

      api['ring'] = function(id, scale) {
        var n = notes[String(id)];
        if (n) {
          paintRing(n, Math.max(1, Number(scale) || 1));
        }
      };

      api['follow'] = function(id, fx, fy) {
        var n = notes[String(id)];
        if (n && n.ball) {
          n.ball.setPosition(px(fx), py(fy));
        }
      };

      api['hit'] = function(id, label, points, combo, gold) {
        var n = notes[String(id)];
        stats.hits++;
        stats.lastLabel = String(label);
        stats.lastPoints = Number(points) || 0;
        stats.lastCombo = Number(combo) || 0;
        stats.lastGold = !!gold;
        var x = n ? n.x : W / 2;
        var y = n ? n.y : H / 2;
        var size = n ? n.size : 120;
        if (n) {
          delete notes[String(id)];
          [n.ring, n.num, n.tag, n.path, n.end, n.ball, n.glow].forEach(function(o) {
            if (o) {
              scene.tweens.killTweensOf(o);
              o.destroy();
            }
          });
          // Juicy pop: squash, stretch, gone.
          scene.tweens.killTweensOf(n.orb);
          var orb = n.orb;
          scene.tweens.add({
            targets: orb,
            scaleX: n.orbScale * 1.3,
            scaleY: n.orbScale * 0.75,
            duration: 70,
            ease: 'Quad.easeOut',
            onComplete: function() {
              scene.tweens.add({targets: orb, scale: n.orbScale * 1.5, alpha: 0, duration: 140,
                ease: 'Quad.easeIn', onComplete: function() { orb.destroy(); }});
            }
          });
        }
        starBurst(x, y, size * (label === 'Perfect' ? 2.2 : 1.7));
        particles(x, y, label === 'Perfect' ? 14 : (label === 'Great' ? 11 : 8), size * 0.9);
        var color = label === 'Perfect' ? TP.CSS.sun : (label === 'Great' ? TP.CSS.fyn : TP.CSS.paper0);
        floatText(x, y - size * 0.15, (gold ? 'Gold ' : '') + label, color, label === 'Perfect' ? 40 : 34, 50);
        floatText(x, y + size * 0.55, '+' + (Number(points) || 0), TP.CSS.paper0, 28, 36);
        paintCombo(Number(combo) || 0, true);
      };

      api['miss'] = function(id) {
        var n = notes[String(id)];
        stats.misses++;
        if (!n) {
          return;
        }
        delete notes[String(id)];
        [n.ring, n.num, n.tag, n.path, n.end, n.ball, n.glow].forEach(function(o) {
          if (o) {
            scene.tweens.killTweensOf(o);
            o.destroy();
          }
        });
        // Soft miss: the orb turns Jacaranda and drifts down. Never red.
        var veil = scene.add.circle(n.x, n.y, n.r, C().jac, 0.9).setDepth(23);
        veil.setStrokeStyle(4, C().ink, 1);
        var orb = n.orb;
        scene.tweens.killTweensOf(orb);
        scene.tweens.add({
          targets: [orb, veil],
          y: n.y + (reduced ? 0 : 36),
          alpha: 0,
          duration: 520,
          ease: 'Sine.easeIn',
          onComplete: function() {
            orb.destroy();
            veil.destroy();
          }
        });
        floatText(n.x, n.y - n.r * 0.2, 'miss', TP.CSS.jacTint, 26, 20);
        paintCombo(0, false);
      };

      api['moth'] = function(o) {
        if (!active) {
          return;
        }
        var id = String(o['id']);
        var k = scaleK();
        var size = (Number(o['size']) || 60) * k;
        var x = px(o['x']);
        var y = py(o['y']);
        var g = scene.add.container(x, y).setDepth(21);
        var wings = scene.add.graphics();
        wings.fillStyle(C().ink3, 1);
        wings.lineStyle(3, C().ink, 1);
        wings.fillEllipse(-size * 0.28, 0, size * 0.5, size * 0.7);
        wings.strokeEllipse(-size * 0.28, 0, size * 0.5, size * 0.7);
        wings.fillEllipse(size * 0.28, 0, size * 0.5, size * 0.7);
        wings.strokeEllipse(size * 0.28, 0, size * 0.5, size * 0.7);
        wings.fillStyle(C().night2, 1);
        wings.fillRoundedRect(-size * 0.07, -size * 0.3, size * 0.14, size * 0.6, size * 0.07);
        g.add(wings);
        if (!reduced) {
          scene.tweens.add({targets: wings, scaleX: 0.8, duration: 260, yoyo: true, repeat: -1,
            ease: 'Sine.easeInOut'});
          scene.tweens.add({targets: g, y: y - 10, duration: 1400, yoyo: true, repeat: -1,
            ease: 'Sine.easeInOut'});
        }
        moths[id] = g;
      };

      api['mothTap'] = function(id) {
        var g = moths[String(id)];
        if (!g) {
          return;
        }
        delete moths[String(id)];
        scene.tweens.killTweensOf(g);
        scene.tweens.add({targets: g, alpha: 0, scale: 0.6, duration: 260,
          onComplete: function() { g.destroy(); }});
      };

      api['combo'] = function(n) {
        paintCombo(Number(n) || 0, false);
      };

      api['float'] = function(fx, fy, str, good) {
        if (!active) {
          return;
        }
        floatText(px(fx), py(fy), String(str), good ? TP.CSS.sunTint : TP.CSS.jacTint, 26, 24);
      };
    }

    function paintCombo(n, bump) {
      var before = comboValue;
      comboValue = n;
      if (!comboText) {
        return;
      }
      comboText.setText(n + 'x');
      comboText.setColor(n >= 10 ? TP.CSS.firefly : TP.CSS.paper0);
      if (bump && n > before && !reduced) {
        scene.tweens.killTweensOf(comboText);
        comboText.setScale(1.2);
        scene.tweens.add({targets: comboText, scale: 1, duration: 160, ease: 'Quad.easeOut'});
      }
      if (bump && (n === 10 || n === 25 || n === 50)) {
        var x = W - 90;
        var y = 60;
        starBurst(x, y, 220);
        particles(x, y, 14, 120);
        floatText(W - 150, 150, n + ' in a row!', TP.CSS.sun, 30, 30);
      }
    }

    return api;
  }

  root.ThinkaPopPhaser = {attach: attach};
  root['ThinkaPopPhaser'] = root.ThinkaPopPhaser;
})(typeof window !== 'undefined' ? window : globalThis);
