/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Grades 1-3 Week 1 "Knowing Your Computer": the 10-round Workshop Hunt
 * drawn with Phaser 3 on the warm classroom desk.
 *
 * Each round mounts one Phaser game inside #xpRoot (div.tk-phaser-stage)
 * and destroys it in ctx.onCleanup, so Next / Replay never leak canvases.
 * The round reports through the same lesson ctx as the DOM hunt in
 * computer.js: ctx.recordAttempt(ok, {partsCorrectFirstTry, roundType}),
 * ctx.hint(), ctx.done() and, after round 10, ThinkaPlayer.finishExercise().
 * Stars, ThinkaMetrics, class sync, badges (computer-care), rewards,
 * catch-up and the parent report therefore stay exactly as they were.
 *
 * Three kinds of round:
 *   laptop  tap a part on the big laptop (screen, trackpad, power)
 *   which   tap one of four chunky objects on the desk ("Which part ...?")
 *   drag    the laptop has a dashed glowing slot; drag a picture tile into
 *           it, or tap the tile and then tap the slot (both always work)
 * Mistakes are Jacaranda purple with a gentle wobble, never red, never a
 * buzzer. Correct answers get a Fynbos check and a star burst.
 *
 * If Phaser cannot start (no canvas, script missing, art missing, or
 * ?phaser=0) the round falls back to the DOM/SVG hunt in computer.js.
 */
(function(root) {
  var ART = 'thinka-art/';

  var PARTS = {
    camera: {label: 'Camera', src: 'g1w1/part-camera.png'},
    keyboard: {label: 'Keys', src: 'g1w1/part-keyboard.png'},
    mouse: {label: 'Mouse', src: 'g1w1/part-mouse.png'},
    speaker: {label: 'Speaker', src: 'g1w1/part-speaker.png'},
    power: {label: 'Power', src: 'g1w1/part-power.png'},
    mic: {label: 'Mic', src: 'g1w1/part-mic.png'},
    trackpad: {label: 'Trackpad', src: 'g1w1/part-trackpad.png'},
    laptop: {label: 'Laptop', src: 'g1w1/part-laptop.png'},
    screen: {label: 'Screen', src: ''}
  };

  // Concrete questions a 6-year-old understands. One short sentence each,
  // naming the part or its job. Grades 1-3 only.
  var ROUNDS = [
    {type: 'tap', mode: 'which', part: 'camera', prompt: 'Which part of the computer can see you?',
      choices: ['camera', 'mic', 'speaker', 'mouse']},
    {type: 'tap', mode: 'laptop', part: 'screen', prompt: 'Tap the screen.'},
    {type: 'drag', mode: 'drag', part: 'keyboard', prompt: 'Put the keys on the laptop.',
      tiles: ['keyboard', 'speaker']},
    {type: 'tap', mode: 'laptop', part: 'trackpad', prompt: 'Tap the trackpad. It moves the pointer.'},
    {type: 'tap', mode: 'laptop', part: 'power', prompt: 'Tap the power button.'},
    {type: 'tap', mode: 'which', part: 'speaker', prompt: 'Which part plays sound?',
      choices: ['mic', 'speaker', 'camera', 'power']},
    {type: 'drag', mode: 'drag', part: 'mouse', prompt: 'Put the mouse next to the laptop.',
      tiles: ['mic', 'mouse']},
    {type: 'tap', mode: 'which', part: 'mic', prompt: 'Which part can hear you?',
      choices: ['speaker', 'camera', 'mic', 'mouse']},
    {type: 'drag', mode: 'drag', part: 'screen', prompt: 'Put the screen on the laptop.',
      tiles: ['camera', 'screen']},
    {type: 'tap', mode: 'which', part: 'keyboard', prompt: 'Which part do you press to type?',
      choices: ['mouse', 'keyboard', 'speaker', 'mic']}
  ];

  var FIRST_DRAG = (function() {
    var i;
    for (i = 0; i < ROUNDS.length; i++) {
      if (ROUNDS[i].type === 'drag') {
        return i;
      }
    }
    return -1;
  })();

  // Where each part sits on part-laptop.png (384x384 frame, pixels).
  var LAPTOP = {
    screen: {x: 130, y: 64, w: 182, h: 128},
    keyboard: {x: 70, y: 198, w: 246, h: 72},
    trackpad: {x: 108, y: 264, w: 94, h: 40},
    power: {x: 235, y: 284, w: 28, h: 28}
  };
  var LAPTOP_C = 192;

  // Laptop placement per kind of round (centre x, centre y, scale).
  var LAYOUT = {
    laptop: {x: 640, y: 392, s: 1.55},
    which: {x: 772, y: 280, s: 0.92},
    drag: {x: 560, y: 392, s: 1.42}
  };
  var BOT = {x: 150, y: 578, h: 230};
  var MOUSE_SLOT = {x: 905, y: 548, w: 176, h: 176};
  var TRAY = {x: 1030, y: 96, w: 312, h: 604};

  var TRY_AGAIN = 'Try again. Look at the picture.';

  var HAND_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64">' +
      '<path d="M27 9a5 5 0 0 1 10 0v19l4-1a5 5 0 0 1 6 4l3-.5a5 5 0 0 1 6 5V45c0 9-6 15-15 15H36c-6 0-10-3-13-8L13 38a5 5 0 0 1 8-6l6 6z" ' +
        'fill="#FFFFFF" stroke="#241C35" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M37 28v8M47 31v6M56 35v4" stroke="#241C35" stroke-width="2.5" stroke-linecap="round"/>' +
      '<rect x="27" y="56" width="26" height="6" rx="3" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/></svg>';

  // There is no separate screen sprite: a screen card in the same style.
  var SCREEN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 384 384">' +
      '<rect x="40" y="78" width="304" height="214" rx="26" fill="#F3E3C3" stroke="#241C35" stroke-width="9"/>' +
      '<rect x="66" y="102" width="252" height="166" rx="14" fill="#1E6E73" stroke="#241C35" stroke-width="6"/>' +
      '<rect x="80" y="114" width="224" height="142" rx="10" fill="#7DDCF8"/>' +
      '<rect x="100" y="134" width="96" height="16" rx="8" fill="#FF5A1F"/>' +
      '<rect x="100" y="162" width="140" height="10" rx="5" fill="#FFFFFF" opacity="0.8"/>' +
      '<circle cx="262" cy="214" r="22" fill="#FFC233" stroke="#241C35" stroke-width="4"/></svg>';

  function svgUri(svg) {
    return 'data:image/svg+xml;base64,' + root.btoa(svg);
  }

  function available() {
    return !!(root.ThinkaPhaser && !ThinkaPhaser.disabled());
  }

  var current = null;

  /** Test and accessibility hook: where things are on the page right now. */
  function debug() {
    if (!current) {
      return null;
    }
    var out = {
      round: current.index + 1,
      mode: current.item.mode,
      type: current.item.type,
      answer: current.item.part,
      ready: !!current.ready,
      solved: !!current.solved,
      selected: current.selected || '',
      wrong: current.wrong || 0,
      guide: !!current.guideOn,
      targets: {}
    };
    var game = current.handle && current.handle.game;
    out.renderer = game && game.renderer ? (game.renderer.type === 2 ? 'webgl' : 'canvas') : '';
    out.textures = game && game.textures ? game.textures.getTextureKeys() : [];
    out.canvases = root.document.querySelectorAll('canvas').length;
    var name;
    for (name in current.targets) {
      if (Object.prototype.hasOwnProperty.call(current.targets, name)) {
        var t = current.targets[name];
        var p = root.ThinkaPhaser.toPage(current.handle, t.x, t.y);
        if (p) {
          out.targets[name] = {x: p.x, y: p.y, w: t.w, h: t.h};
        }
      }
    }
    return out;
  }

  function setupRound(ctx, item, index, total, fallback) {
    var rootEl = ctx.root;
    var doc = root.document;
    var dead = false;
    var stage = doc.createElement('div');
    var state = {item: item, index: index, total: total, handle: null, targets: {}, actions: {},
      ready: false, solved: false, selected: '', wrong: 0, guideOn: false, fallBack: null};
    rootEl.setAttribute('data-round-type', item.type);
    rootEl.setAttribute('data-answer', item.part);
    rootEl.setAttribute('data-mode', item.mode);
    // #xpRoot lives across rounds: clear the last round's marks.
    rootEl.removeAttribute('data-solved');
    rootEl.removeAttribute('data-phaser');
    stage.className = 'tk-phaser-stage cp-stage';
    stage.setAttribute('data-round', String(index + 1));
    rootEl.appendChild(stage);
    doc.body.classList.add('is-phaser-stage');
    current = state;

    function fallBack() {
      if (dead) {
        return;
      }
      dead = true;
      doc.body.classList.remove('is-phaser-stage');
      if (state.handle) {
        state.handle.destroy();
      }
      if (current === state) {
        current = null;
      }
      rootEl.setAttribute('data-phaser', 'fallback');
      fallback();
    }

    state.fallBack = fallBack;

    ctx.onCleanup(function() {
      dead = true;
      doc.body.classList.remove('is-phaser-stage');
      if (state.handle) {
        state.handle.destroy();
      }
      if (current === state) {
        current = null;
      }
    });

    root.ThinkaPhaser.load(function() {
      if (dead) {
        return;
      }
      state.handle = root.ThinkaPhaser.mount(stage, {
        width: 1366,
        height: 768,
        backgroundColor: root.ThinkaPhaser.CSS.paper0,
        scene: makeScene(ctx, state),
        onFail: fallBack
      });
    }, fallBack);
  }

  // -------------------------------------------------------------------------
  // The scene.

  function makeScene(ctx, state) {
    var TP = root.ThinkaPhaser;
    var C = TP.C;
    var CSS = TP.CSS;
    var F = TP.FONTS;
    var item = state.item;
    var reduced = TP.reduced();
    var fast = !!ctx.fast;
    var loadFailed = false;

    function ms(n) {
      return fast ? Math.max(16, Math.round(n * 0.05)) : n;
    }

    function preload() {
      var scene = this;
      scene.load.on('loaderror', function() {
        loadFailed = true;
      });
      scene.load.image('desk', ART + 'g1w1/g1w1-desk-bg.webp');
      scene.load.image('bot', ART + 'bot/thinka-bot.png');
      scene.load.image('star', ART + 'pop/star-burst.png');
      Object.keys(PARTS).forEach(function(id) {
        if (PARTS[id].src) {
          scene.load.image(id, ART + PARTS[id].src);
        }
      });
      scene.load.image('screen', svgUri(SCREEN_SVG));
      scene.load.image('hand', svgUri(HAND_SVG));
    }

    function create() {
      var scene = this;
      if (loadFailed) {
        // Missing art: keep the DOM/SVG hunt rather than a half-drawn desk.
        root.setTimeout(state.fallBack, 0);
        return;
      }
      build(scene);
      state.ready = true;
      state.handle.markReady();
    }

    // ----- Drawing helpers -------------------------------------------------

    function text(scene, x, y, str, opts) {
      opts = opts || {};
      return scene.add.text(x, y, str, {
        fontFamily: opts.display ? F.display : F.text,
        fontSize: (opts.size || 24) + 'px',
        fontStyle: opts.weight || (opts.display ? '800' : '700'),
        color: opts.color || CSS.ink,
        align: opts.align || 'center',
        wordWrap: opts.wrap ? {width: opts.wrap, useAdvancedWrap: true} : undefined
      }).setOrigin(opts.ox == null ? 0.5 : opts.ox, opts.oy == null ? 0.5 : opts.oy);
    }

    function freshTextCanvas(obj) {
      try {
        var attrs = obj.context && obj.context.getContextAttributes ?
          obj.context.getContextAttributes() : null;
        if (attrs && attrs.alpha !== false) {
          return;
        }
        var canvas = root.document.createElement('canvas');
        canvas.width = obj.canvas.width;
        canvas.height = obj.canvas.height;
        var context = canvas.getContext('2d', {alpha: true});
        obj.canvas = canvas;
        obj.context = context;
        if (obj.texture && obj.texture.source && obj.texture.source[0]) {
          obj.texture.source[0].image = canvas;
        }
        if (obj.frame && obj.frame.source) {
          obj.frame.source.image = canvas;
        }
        obj.updateText();
      } catch (err) {
        // Keep the pooled canvas; the bubble still shows its words.
      }
    }

    function card(scene, x, y, w, h, opts) {
      opts = opts || {};
      var g = scene.add.graphics();
      var r = opts.r == null ? 22 : opts.r;
      var lift = opts.lift == null ? 5 : opts.lift;
      g.fillStyle(C.ink, 1);
      g.fillRoundedRect(x, y + lift, w, h, r);
      g.fillStyle(opts.fill == null ? C.paper1 : opts.fill, opts.alpha == null ? 1 : opts.alpha);
      g.fillRoundedRect(x, y, w, h, r);
      g.lineStyle(opts.stroke || 3, C.ink, 1);
      g.strokeRoundedRect(x, y, w, h, r);
      return g;
    }

    /** Point on a rounded rectangle's outline at distance s (clockwise). */
    function perimeterPoint(x, y, w, h, r, s) {
      var straightW = w - 2 * r;
      var straightH = h - 2 * r;
      var arc = Math.PI * r / 2;
      var segs = [straightW, arc, straightH, arc, straightW, arc, straightH, arc];
      var i;
      for (i = 0; i < segs.length; i++) {
        if (s <= segs[i]) {
          break;
        }
        s -= segs[i];
      }
      var a;
      switch (i) {
        case 0: return {x: x + r + s, y: y};
        case 1: a = -Math.PI / 2 + s / r; return {x: x + w - r + Math.cos(a) * r, y: y + r + Math.sin(a) * r};
        case 2: return {x: x + w, y: y + r + s};
        case 3: a = s / r; return {x: x + w - r + Math.cos(a) * r, y: y + h - r + Math.sin(a) * r};
        case 4: return {x: x + w - r - s, y: y + h};
        case 5: a = Math.PI / 2 + s / r; return {x: x + r + Math.cos(a) * r, y: y + h - r + Math.sin(a) * r};
        case 6: return {x: x, y: y + h - r - s};
        default: a = Math.PI + s / r; return {x: x + r + Math.cos(a) * r, y: y + r + Math.sin(a) * r};
      }
    }

    function dashedRoundRect(g, x, y, w, h, r, dash, gap) {
      var total = 2 * (w - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r;
      var s;
      var t;
      for (s = 0; s < total; s += dash + gap) {
        var end = Math.min(total, s + dash);
        var p = perimeterPoint(x, y, w, h, r, s);
        g.beginPath();
        g.moveTo(p.x, p.y);
        for (t = s + 3; t <= end; t += 3) {
          p = perimeterPoint(x, y, w, h, r, t);
          g.lineTo(p.x, p.y);
        }
        p = perimeterPoint(x, y, w, h, r, end);
        g.lineTo(p.x, p.y);
        g.strokePath();
      }
    }

    function burst(scene, x, y, count, dist) {
      if (reduced) {
        return;
      }
      var i;
      for (i = 0; i < count; i++) {
        var ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        var star = scene.add.image(x, y, 'star').setScale(0.07).setDepth(60);
        var d = (dist || 120) * (0.7 + Math.random() * 0.5);
        scene.tweens.add({
          targets: star,
          x: x + Math.cos(ang) * d,
          y: y + Math.sin(ang) * d,
          scale: 0.16 + Math.random() * 0.06,
          angle: 90,
          alpha: 0,
          duration: ms(560),
          ease: 'Cubic.easeOut',
          onComplete: function(tw, targets) {
            targets[0].destroy();
          }
        });
      }
    }

    // ----- Build -----------------------------------------------------------

    function build(scene) {
      var W = 1366;
      var H = 768;
      var lay = LAYOUT[item.mode];
      var targets = state.targets;
      var first = true;
      var finished = false;
      var idleTimer = null;
      var hand = null;
      var handTween = null;
      var focusRing = scene.add.graphics().setDepth(70);

      scene.input.dragDistanceThreshold = 8;
      scene.input.topOnly = true;

      // Desk, full bleed.
      var desk = scene.add.image(W / 2, H / 2, 'desk');
      desk.setDisplaySize(W, H);

      // Round progress: "3 of 10" in the display font, with dots.
      card(scene, 22, 16, 318, 64, {r: 18, lift: 4});
      text(scene, 42, 48, (state.index + 1) + ' of ' + state.total, {display: true, size: 32, ox: 0});
      var dots = scene.add.graphics();
      var d;
      for (d = 0; d < state.total; d++) {
        var dx = 168 + d * 16;
        if (d < state.index) {
          dots.fillStyle(C.fyn, 1);
        } else if (d === state.index) {
          dots.fillStyle(C.ember, 1);
        } else {
          dots.fillStyle(C.paper2, 1);
        }
        dots.fillCircle(dx, 48, d === state.index ? 7 : 6);
        dots.lineStyle(2, C.ink, 1);
        dots.strokeCircle(dx, 48, d === state.index ? 7 : 6);
      }

      // The laptop.
      var laptop = scene.add.image(lay.x, lay.y, 'laptop').setScale(lay.s).setDepth(10);

      function laptopBox(part, pad) {
        var b = LAPTOP[part];
        var p = pad || 0;
        return {
          x: lay.x + (b.x - LAPTOP_C) * lay.s - p,
          y: lay.y + (b.y - LAPTOP_C) * lay.s - p,
          w: b.w * lay.s + 2 * p,
          h: b.h * lay.s + 2 * p
        };
      }

      function centre(box) {
        return {x: box.x + box.w / 2, y: box.y + box.h / 2};
      }

      // Thinka Bot, lower left, bobbing gently.
      var botScale = BOT.h / 512;
      var bot = scene.add.image(BOT.x, BOT.y, 'bot').setScale(botScale).setDepth(30);
      var botBob = null;
      function idleBob() {
        if (reduced || fast) {
          return;
        }
        if (botBob) {
          botBob.stop();
        }
        bot.y = BOT.y;
        botBob = scene.tweens.add({targets: bot, y: BOT.y - 4, duration: 800, ease: 'Sine.easeInOut',
          yoyo: true, repeat: -1});
      }
      idleBob();

      // Speech bubble above Thinka Bot.
      var bubble = scene.add.container(0, 0).setDepth(32);
      var bubbleG = scene.add.graphics();
      var bubbleText = text(scene, 178, 372, '', {size: 24, wrap: 272});
      // Phaser's CanvasPool can hand a Text object the canvas of a destroyed
      // game, whose 2D context was created with {alpha: false}. On such a
      // canvas clearRect() paints opaque black, so the words sat on a black
      // box. Give the bubble text its own fresh, transparent canvas.
      freshTextCanvas(bubbleText);
      bubble.add([bubbleG, bubbleText]);
      function say(str, tone) {
        var fill = C.paper1;
        var color = CSS.ink;
        if (tone === 'ok') {
          fill = C.fynTint;
          color = '#11663D';
        } else if (tone === 'try') {
          fill = C.jacTint;
          color = CSS.jacDeep;
        }
        bubbleG.clear();
        bubbleG.fillStyle(C.ink, 1);
        bubbleG.fillRoundedRect(28, 322, 300, 104, 20);
        bubbleG.fillStyle(fill, 1);
        bubbleG.fillRoundedRect(28, 318, 300, 104, 20);
        bubbleG.lineStyle(3, C.ink, 1);
        bubbleG.strokeRoundedRect(28, 318, 300, 104, 20);
        bubbleG.fillStyle(fill, 1);
        bubbleG.fillTriangle(120, 420, 160, 420, 136, 448);
        bubbleG.lineStyle(3, C.ink, 1);
        bubbleG.lineBetween(120, 421, 136, 448);
        bubbleG.lineBetween(160, 421, 136, 448);
        bubbleText.setText(str);
        bubbleText.setColor(color);
        if (!reduced) {
          bubble.setScale(0.96);
          scene.tweens.add({targets: bubble, scale: 1, duration: ms(160), ease: 'Back.easeOut'});
        }
      }

      function botCheer() {
        if (reduced) {
          return;
        }
        if (botBob) {
          botBob.stop();
        }
        scene.tweens.add({targets: bot, y: BOT.y - 14, duration: ms(160), ease: 'Quad.easeOut', yoyo: true,
          repeat: 1, onComplete: idleBob});
      }

      function botEncourage() {
        if (reduced) {
          return;
        }
        if (botBob) {
          botBob.stop();
        }
        bot.y = BOT.y;
        // bump: a small wobble back, then a nod.
        scene.tweens.add({targets: bot, x: BOT.x - 8, duration: ms(110), yoyo: true, ease: 'Quad.easeOut',
          onComplete: function() {
            scene.tweens.add({targets: bot, scaleY: botScale * 0.94, duration: ms(140), yoyo: true,
              ease: 'Sine.easeInOut', onComplete: idleBob});
          }});
      }

      function wobble(obj) {
        if (reduced || !obj) {
          return;
        }
        var x0 = obj.x;
        scene.tweens.add({targets: obj, x: x0 + 8, duration: ms(50), yoyo: true, repeat: 1,
          ease: 'Sine.easeInOut', onComplete: function() { obj.x = x0; }});
      }

      // Jacaranda glow on the thing that was tried.
      function tryGlow(box) {
        var g = scene.add.graphics().setDepth(55);
        g.lineStyle(8, C.jac, 0.9);
        g.strokeRoundedRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12, 18);
        g.lineStyle(3, C.ink, 1);
        g.strokeRoundedRect(box.x - 10, box.y - 10, box.w + 20, box.h + 20, 20);
        scene.tweens.add({targets: g, alpha: 0, delay: ms(520), duration: ms(260),
          onComplete: function() { g.destroy(); }});
      }

      // Fynbos check badge and "Yes!".
      function okBadge(x, y) {
        var badge = scene.add.container(x, y).setDepth(65);
        var g = scene.add.graphics();
        g.fillStyle(C.ink, 1);
        g.fillCircle(0, 4, 36);
        g.fillStyle(C.fyn, 1);
        g.fillCircle(0, 0, 36);
        g.lineStyle(4, C.ink, 1);
        g.strokeCircle(0, 0, 36);
        g.lineStyle(9, C.paper1, 1);
        g.beginPath();
        g.moveTo(-16, 0);
        g.lineTo(-4, 13);
        g.lineTo(18, -12);
        g.strokePath();
        var chip = scene.add.graphics();
        chip.fillStyle(C.ink, 1);
        chip.fillRoundedRect(-52, 46, 104, 44, 14);
        chip.fillStyle(C.fynTint, 1);
        chip.fillRoundedRect(-52, 42, 104, 44, 14);
        chip.lineStyle(3, C.ink, 1);
        chip.strokeRoundedRect(-52, 42, 104, 44, 14);
        var yes = text(scene, 0, 64, 'Yes!', {display: true, size: 28, color: '#11663D'});
        badge.add([g, chip, yes]);
        if (!reduced) {
          badge.setScale(0.2);
          scene.tweens.add({targets: badge, scale: 1, duration: ms(220), ease: 'Back.easeOut'});
        }
        return badge;
      }

      // ----- Idle guide hand (drag rounds) ---------------------------------

      function stopGuide() {
        state.guideOn = false;
        if (handTween) {
          handTween.stop();
          handTween = null;
        }
        if (hand) {
          hand.destroy();
          hand = null;
        }
      }

      function showGuide() {
        if (item.mode !== 'drag' || state.solved || finished) {
          return;
        }
        stopGuide();
        var from = targets['tile-' + item.part];
        var to = targets.slot;
        if (!from || !to) {
          return;
        }
        state.guideOn = true;
        // The fingertip is at (45, 6) in the 96px hand.
        hand = scene.add.image(from.x, from.y, 'hand').setOrigin(45 / 96, 6 / 96).setDepth(80).setAlpha(0);
        if (reduced) {
          hand.setAlpha(1);
          hand.setPosition(to.x, to.y);
          handTween = scene.tweens.add({targets: hand, alpha: 0, delay: 1600, duration: 300,
            onComplete: stopGuide});
          return;
        }
        handTween = scene.tweens.chain({
          targets: hand,
          tweens: [
            {alpha: 1, duration: ms(200)},
            {x: to.x, y: to.y, duration: ms(1100), ease: 'Sine.easeInOut'},
            {scale: 0.85, duration: ms(140), yoyo: true},
            {alpha: 0, duration: ms(300), delay: ms(200)}
          ],
          onComplete: stopGuide
        });
      }

      function armIdle() {
        if (idleTimer) {
          idleTimer.remove(false);
        }
        if (item.mode !== 'drag' || state.solved) {
          return;
        }
        idleTimer = scene.time.delayedCall(8000, function() {
          showGuide();
          armIdle();
        });
      }

      scene.input.on('pointerdown', function() {
        stopGuide();
        armIdle();
      });

      // ----- Judging -------------------------------------------------------

      function succeed(at, after) {
        if (finished) {
          return;
        }
        finished = true;
        state.solved = true;
        stopGuide();
        if (idleTimer) {
          idleTimer.remove(false);
        }
        ctx.root.setAttribute('data-solved', '1');
        ctx.recordAttempt(true, {partsCorrectFirstTry: first ? 1 : 0, roundType: item.type});
        TP.sfx('snap');
        if (ctx.setFace) {
          ctx.setFace(state.index >= state.total - 1 ? 'proud' : 'cheer');
        }
        okBadge(at.x, at.y - 70);
        burst(scene, at.x, at.y, 10, 130);
        botCheer();
        say(state.index >= state.total - 1 ? 'You know your computer!' : 'Yes! Well done!', 'ok');
        if (after) {
          after();
        }
        if (state.index >= state.total - 1) {
          lessonFinale();
          scene.time.delayedCall(ms(1200), function() {
            if (root.ThinkaPlayer && root.ThinkaPlayer.finishExercise) {
              root.ThinkaPlayer.finishExercise();
            }
          });
          return;
        }
        ctx.done();
      }

      function fail(box, obj) {
        if (finished) {
          return;
        }
        first = false;
        state.wrong++;
        // The same soft try-again as the DOM hunt (computer.js bump()).
        ctx.recordAttempt(false);
        ctx.hint(TRY_AGAIN);
        if (ctx.setFace) {
          ctx.setFace('bump');
          root.setTimeout(function() {
            ctx.setFace('encourage');
          }, 600);
        }
        TP.sfx('bonk');
        tryGlow(box);
        wobble(obj);
        botEncourage();
        say(TRY_AGAIN, 'try');
      }

      function lessonFinale() {
        // The laptop lights up, Thinka Bot cheers, a big star burst.
        var sb = laptopBox('screen');
        var glow = scene.add.graphics().setDepth(12);
        glow.fillStyle(C.sun, 0.55);
        glow.fillRoundedRect(sb.x, sb.y, sb.w, sb.h, 12);
        glow.setAlpha(0);
        scene.tweens.add({targets: glow, alpha: 1, duration: ms(300), yoyo: !reduced, repeat: reduced ? 0 : 2});
        var c = centre(sb);
        burst(scene, c.x, c.y, 14, 220);
        if (!reduced && !fast) {
          scene.cameras.main.shake(180, 0.003);
        }
      }

      function register(name, box, action) {
        targets[name] = {x: box.x + box.w / 2, y: box.y + box.h / 2, w: Math.round(box.w), h: Math.round(box.h)};
        if (action) {
          state.actions[name] = action;
        }
      }

      // ----- Laptop rounds: tap the part on the laptop ---------------------

      function laptopHotspots(onTap) {
        ['screen', 'keyboard', 'trackpad', 'power'].forEach(function(part) {
          var box = laptopBox(part);
          // Generous: every target is at least 96x96 on the stage.
          var hw = Math.max(96, box.w);
          var hh = Math.max(96, box.h);
          if (part === 'trackpad') {
            hh = Math.max(hh, 100);
          }
          var c = centre(box);
          var zone = scene.add.zone(c.x, c.y, hw, hh).setDepth(20);
          var hit = {x: c.x - hw / 2, y: c.y - hh / 2, w: hw, h: hh};
          function tap() {
            onTap(part, hit);
          }
          zone.setInteractive({useHandCursor: true});
          zone.on('pointerup', tap);
          register(part, hit, tap);
        });
      }

      function buildLaptopRound() {
        // A clue card: the picture of the part to find.
        var cx = 1196;
        card(scene, 1060, 150, 272, 330, {r: 22});
        text(scene, cx, 190, 'Find it on the laptop', {size: 22, wrap: 240});
        var pic = scene.add.image(cx, 318, item.part === 'screen' ? 'screen' : item.part).setScale(0.5);
        var chipG = card(scene, cx - 90, 410, 180, 50, {r: 14, lift: 3, fill: C.sunTint});
        text(scene, cx, 435, PARTS[item.part].label, {display: true, size: 28});
        var clue = scene.add.zone(cx, 315, 272, 330).setInteractive({useHandCursor: true});
        // The clue is a picture, not the answer: a nudge, never a penalty.
        clue.on('pointerup', function() {
          say('Tap it on the laptop.', 'try');
        });
        register('clue', {x: 1060, y: 150, w: 272, h: 330});
        void pic;
        void chipG;
        laptopHotspots(function(part, box) {
          if (part === item.part) {
            var c = centre(laptopBox(part));
            succeed(c, function() {
              var g = scene.add.graphics().setDepth(15);
              var b = laptopBox(part, 6);
              g.lineStyle(7, C.fyn, 1);
              g.strokeRoundedRect(b.x, b.y, b.w, b.h, 14);
            });
            return;
          }
          fail(box, null);
        });
        say(item.part === 'power' ? 'It wakes the laptop.' :
            (item.part === 'trackpad' ? 'Slide a finger on it.' : 'Look at the laptop.'));
      }

      // ----- Which rounds: tap one chunky object on the desk ---------------

      function buildWhichRound() {
        var xs = [455, 690, 925, 1160];
        var y = 540;
        var objs = {};
        laptopHotspots(function(part, box) {
          // The laptop's own parts are not the answer in these rounds.
          fail(box, null);
        });
        item.choices.forEach(function(id, i) {
          var x = xs[i];
          var obj = scene.add.container(x, y).setDepth(25);
          var shadow = scene.add.ellipse(0, 78, 150, 26, C.ink, 0.18);
          var pic = scene.add.image(0, -4, id).setScale(0.44);
          var chip = scene.add.graphics();
          chip.fillStyle(C.ink, 1);
          chip.fillRoundedRect(-76, 104, 152, 50, 16);
          chip.fillStyle(C.paper1, 1);
          chip.fillRoundedRect(-76, 100, 152, 50, 16);
          chip.lineStyle(3, C.ink, 1);
          chip.strokeRoundedRect(-76, 100, 152, 50, 16);
          var label = text(scene, 0, 125, PARTS[id].label, {display: true, size: 28});
          obj.add([shadow, pic, chip, label]);
          obj.setSize(200, 290);
          obj.setInteractive({useHandCursor: true});
          var box = {x: x - 100, y: y - 110, w: 200, h: 270};
          obj.on('pointerover', function() {
            if (!reduced && !finished) {
              scene.tweens.add({targets: pic, scale: 0.47, duration: ms(90)});
            }
          });
          obj.on('pointerout', function() {
            if (!finished) {
              scene.tweens.add({targets: pic, scale: 0.44, duration: ms(90)});
            }
          });
          function choose() {
            if (id === item.part) {
              succeed({x: x, y: y - 40}, function() {
                var g = scene.add.graphics().setDepth(24);
                g.lineStyle(7, C.fyn, 1);
                g.strokeRoundedRect(box.x, box.y, box.w, box.h, 22);
                if (!reduced) {
                  scene.tweens.add({targets: pic, scaleX: 0.52, scaleY: 0.38, duration: ms(90), yoyo: true,
                    ease: 'Quad.easeOut'});
                }
              });
              return;
            }
            fail(box, obj);
          }
          obj.on('pointerup', choose);
          objs[id] = obj;
          register(id, box, choose);
        });
        say('Tap the right one.');
      }

      // ----- Drag rounds: a dashed glowing slot on the laptop --------------

      function buildDragRound() {
        var slotBox;
        if (item.part === 'mouse') {
          slotBox = {x: MOUSE_SLOT.x - MOUSE_SLOT.w / 2, y: MOUSE_SLOT.y - MOUSE_SLOT.h / 2,
            w: MOUSE_SLOT.w, h: MOUSE_SLOT.h};
        } else {
          slotBox = laptopBox(item.part, 4);
        }
        var cover = scene.add.graphics().setDepth(14);
        var glow = scene.add.graphics().setDepth(15);
        var dash = scene.add.graphics().setDepth(16);
        var ghost = scene.add.image(slotBox.x + slotBox.w / 2, slotBox.y + slotBox.h / 2, item.part)
            .setDepth(15).setAlpha(0.22);
        ghost.setScale(Math.min(slotBox.w, slotBox.h) / 384 * 0.9);
        // The cut-out where the part belongs.
        cover.fillStyle(C.paper2, item.part === 'mouse' ? 0.8 : 1);
        cover.fillRoundedRect(slotBox.x, slotBox.y, slotBox.w, slotBox.h, 14);
        function paintSlot(color) {
          glow.clear();
          glow.lineStyle(10, color, 1);
          glow.strokeRoundedRect(slotBox.x - 6, slotBox.y - 6, slotBox.w + 12, slotBox.h + 12, 18);
          dash.clear();
          dash.lineStyle(4, C.ink, 1);
          dashedRoundRect(dash, slotBox.x, slotBox.y, slotBox.w, slotBox.h, 14, 14, 9);
        }
        paintSlot(C.ember);
        var glowPulse = null;
        function pulse() {
          if (glowPulse) {
            glowPulse.stop();
          }
          glow.setAlpha(reduced ? 0.8 : 0.3);
          if (!reduced) {
            glowPulse = scene.tweens.add({targets: glow, alpha: 0.85, duration: 700, yoyo: true, repeat: -1,
              ease: 'Sine.easeInOut'});
          }
        }
        pulse();

        // The tray card on the right.
        card(scene, TRAY.x, TRAY.y, TRAY.w, TRAY.h, {r: 24});
        text(scene, TRAY.x + TRAY.w / 2, TRAY.y + 36, 'Pick the right part', {size: 22});
        var tiles = {};
        item.tiles.forEach(function(id, i) {
          var home = {x: TRAY.x + TRAY.w / 2, y: TRAY.y + 190 + i * 266};
          var tile = scene.add.container(home.x, home.y).setDepth(40);
          var bg = scene.add.graphics();
          function paintTile(selected) {
            bg.clear();
            bg.fillStyle(C.ink, 1);
            bg.fillRoundedRect(-120, -112, 240, 236, 22);
            bg.fillStyle(selected ? C.emberTint : C.paper1, 1);
            bg.fillRoundedRect(-120, -116, 240, 236, 22);
            bg.lineStyle(selected ? 6 : 3, selected ? C.ember : C.ink, 1);
            bg.strokeRoundedRect(-120, -116, 240, 236, 22);
          }
          paintTile(false);
          var pic = scene.add.image(0, -34, id).setScale(0.42);
          var label = text(scene, 0, 82, PARTS[id].label, {display: true, size: 30});
          tile.add([bg, pic, label]);
          tile.setSize(240, 236);
          tile.setInteractive({useHandCursor: true, draggable: true});
          tile.setData('id', id);
          tile.setData('home', home);
          tile.paint = paintTile;
          tile.pic = pic;
          tiles[id] = tile;
          register('tile-' + id, {x: home.x - 120, y: home.y - 116, w: 240, h: 236}, function() {
            if (finished) {
              return;
            }
            TP.sfx('tap');
            select(state.selected === id ? '' : id);
          });
        });

        function select(id) {
          state.selected = id;
          Object.keys(tiles).forEach(function(other) {
            var t = tiles[other];
            var on = other === id;
            t.paint(on);
            scene.tweens.add({targets: t, y: t.getData('home').y - (on ? 10 : 0), duration: ms(120),
              ease: 'Quad.easeOut'});
          });
          if (id) {
            paintSlot(C.sun);
          } else {
            paintSlot(C.ember);
          }
        }

        function goHome(tile, wob) {
          var home = tile.getData('home');
          scene.tweens.add({targets: tile, x: home.x, y: home.y, angle: 0, scale: 1, duration: ms(260),
            ease: 'Back.easeOut', onComplete: function() {
              if (wob) {
                wobble(tile);
              }
            }});
        }

        function inSlot(x, y) {
          var pad = 40;
          return x >= slotBox.x - pad && x <= slotBox.x + slotBox.w + pad &&
              y >= slotBox.y - pad && y <= slotBox.y + slotBox.h + pad;
        }

        function place(id, tile) {
          if (finished || !id) {
            return;
          }
          if (id !== item.part) {
            select('');
            goHome(tile, true);
            paintSlot(C.jac);
            glow.setAlpha(1);
            scene.time.delayedCall(ms(700), function() {
              if (!finished) {
                paintSlot(C.ember);
                pulse();
              }
            });
            fail(slotBox, null);
            return;
          }
          var c = centre(slotBox);
          if (glowPulse) {
            glowPulse.stop();
          }
          tile.disableInteractive();
          state.selected = '';
          var keep = item.part === 'mouse';
          // Snap in: fly to the slot, squash and stretch, then settle.
          scene.tweens.add({
            targets: tile, x: c.x, y: c.y, scale: keep ? 0.7 : 0.55, duration: ms(220), ease: 'Quad.easeOut',
            onComplete: function() {
              glow.clear();
              dash.clear();
              ghost.destroy();
              cover.clear();
              if (keep) {
                // The mouse stays on the desk next to the laptop.
                tile.list[0].clear();
                tile.list[2].setVisible(false);
                tile.setScale(1);
                tile.pic.setScale(0.42);
              } else {
                tile.setVisible(false);
              }
              var target = keep ? tile.pic : laptop;
              var sx = target.scaleX;
              var sy = target.scaleY;
              if (!reduced) {
                scene.tweens.add({targets: target, scaleX: sx * 1.08, scaleY: sy * 0.92, duration: ms(90),
                  yoyo: true, ease: 'Quad.easeOut'});
              }
              TP.sfx('snap');
            }
          });
          succeed(c, null);
        }

        scene.input.on('dragstart', function(pointer, obj) {
          if (finished || !obj.getData || !obj.getData('id')) {
            return;
          }
          obj.setData('dragged', true);
          obj.setDepth(50);
          select('');
          scene.tweens.add({targets: obj, scale: 1.04, angle: -3, duration: ms(90)});
        });
        scene.input.on('drag', function(pointer, obj, x, y) {
          if (finished) {
            return;
          }
          obj.x = x;
          obj.y = y;
          var over = inSlot(x, y);
          if (over !== obj.getData('over')) {
            obj.setData('over', over);
            paintSlot(over ? C.sun : C.ember);
          }
        });
        scene.input.on('dragend', function(pointer, obj) {
          if (!obj.getData || !obj.getData('id')) {
            return;
          }
          obj.setDepth(40);
          obj.setData('over', false);
          if (finished) {
            return;
          }
          if (inSlot(obj.x, obj.y)) {
            place(obj.getData('id'), obj);
            return;
          }
          // Dropped on the desk: float back, no penalty.
          paintSlot(C.ember);
          goHome(obj, false);
          ctx.hint('Drop it on the glowing spot.');
          say('Drop it on the glowing spot.');
        });

        Object.keys(tiles).forEach(function(id) {
          var tile = tiles[id];
          tile.on('pointerup', function() {
            if (tile.getData('dragged')) {
              tile.setData('dragged', false);
              return;
            }
            state.actions['tile-' + id]();
          });
        });

        var slotZone = scene.add.zone(slotBox.x + slotBox.w / 2, slotBox.y + slotBox.h / 2,
            slotBox.w + 40, slotBox.h + 40).setDepth(18);
        function tapSlot() {
          if (finished) {
            return;
          }
          if (!state.selected) {
            // Which tile? Pulse the one that fits.
            var fit = tiles[item.part];
            if (fit && !reduced) {
              scene.tweens.add({targets: fit, scale: 1.06, duration: ms(120), yoyo: true});
            }
            say('Pick a part first.');
            return;
          }
          place(state.selected, tiles[state.selected]);
        }
        slotZone.setInteractive({useHandCursor: true});
        slotZone.on('pointerup', tapSlot);
        register('slot', slotBox, tapSlot);

        say(item.part === 'mouse' ? 'The mouse goes on the desk.' : 'Drag it to the glowing spot.');
        if (state.index === FIRST_DRAG) {
          scene.time.delayedCall(ms(500), showGuide);
        }
        armIdle();
      }

      if (item.mode === 'laptop') {
        buildLaptopRound();
      } else if (item.mode === 'which') {
        buildWhichRound();
      } else {
        buildDragRound();
      }

      // ----- Tap vs drag cues (for 6-year-olds who cannot read yet) ---------

      var cueLayer = [];
      var cueTimers = [];

      function cueIcon(kind, x, y, scale) {
        var c = scene.add.container(x, y).setDepth(75);
        var g = scene.add.graphics();
        g.fillStyle(C.ink, 1);
        g.fillCircle(0, 4, 34);
        g.fillStyle(kind === 'drag' ? C.sun : C.ember, 1);
        g.fillCircle(0, 0, 34);
        g.lineStyle(4, C.ink, 1);
        g.strokeCircle(0, 0, 34);
        c.add(g);
        if (kind === 'drag') {
          // A hand holding, with a small arrow: "move it".
          var h = scene.add.image(0, 2, 'hand').setScale(0.5);
          c.add(h);
          var a = scene.add.graphics();
          a.lineStyle(5, C.ink, 1);
          a.lineBetween(-24, -22, 18, -22);
          a.fillStyle(C.ink, 1);
          a.fillTriangle(16, -30, 16, -14, 28, -22);
          c.add(a);
        } else {
          var h2 = scene.add.image(2, 4, 'hand').setScale(0.5);
          c.add(h2);
          var r1 = scene.add.circle(-12, -20, 6).setStrokeStyle(3, C.ink, 1);
          c.add(r1);
        }
        c.setScale(scale || 1);
        cueLayer.push(c);
        return c;
      }

      function ripple(x, y, color) {
        var ring = scene.add.circle(x, y, 18).setStrokeStyle(6, color || C.ember, 0.9).setDepth(74);
        cueLayer.push(ring);
        if (reduced) {
          ring.setRadius(34);
          return ring;
        }
        scene.tweens.add({targets: ring, radius: 52, alpha: 0, duration: ms(1100),
          repeat: -1, ease: 'Sine.easeOut'});
        return ring;
      }

      function pulseTargets(list) {
        list.forEach(function(box) {
          var g = scene.add.graphics().setDepth(23);
          g.lineStyle(7, C.sun, 1);
          g.strokeRoundedRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12, 20);
          cueLayer.push(g);
          if (!reduced) {
            g.setAlpha(0.35);
            scene.tweens.add({targets: g, alpha: 1, duration: 800, yoyo: true, repeat: -1,
              ease: 'Sine.easeInOut'});
          }
        });
      }

      function clearCues() {
        cueTimers.forEach(function(t) { t.remove(false); });
        cueTimers = [];
        cueLayer.forEach(function(o) { if (o && o.destroy) { o.destroy(); } });
        cueLayer = [];
      }

      function addTapCues() {
        cueIcon('tap', 392, 50, 0.72);
        var boxes = [];
        if (item.mode === 'which') {
          item.choices.forEach(function(id) {
            if (targets[id]) {
              var t = targets[id];
              boxes.push({x: t.x - t.w / 2, y: t.y - t.h / 2, w: t.w, h: t.h});
            }
          });
        } else {
          var b = laptopBox(item.part, 4);
          boxes.push(b);
          var c = centre(b);
          ripple(c.x, c.y, C.ember);
        }
        pulseTargets(boxes);
        // Idle demo: a tapping hand on one choice.
        var demo = null;
        function tapDemo() {
          if (state.solved || finished || !boxes.length) {
            return;
          }
          var b = boxes[0];
          var c = centre(b);
          if (demo) {
            demo.destroy();
          }
          demo = scene.add.image(c.x + 10, c.y + 10, 'hand').setOrigin(45 / 96, 6 / 96).setDepth(81).setScale(0.8);
          cueLayer.push(demo);
          if (reduced) {
            cueTimers.push(scene.time.delayedCall(1800, function() {
              if (demo) { demo.destroy(); demo = null; }
            }));
            return;
          }
          scene.tweens.add({targets: demo, y: c.y + 22, duration: ms(260), yoyo: true, repeat: 2,
            ease: 'Sine.easeInOut', onComplete: function() {
              if (demo) { demo.destroy(); demo = null; }
            }});
        }
        cueTimers.push(scene.time.delayedCall(ms(2600), tapDemo));
      }

      function addDragCues() {
        cueIcon('drag', 392, 50, 0.72);
        var from = targets['tile-' + item.part];
        var to = targets.slot;
        if (!from || !to) {
          return;
        }
        // Dotted arrow from the right tile to the drop zone.
        var dots = scene.add.graphics().setDepth(73);
        cueLayer.push(dots);
        var x1 = from.x - from.w / 2 - 6;
        var y1 = from.y;
        var x2 = to.x + to.w / 2 + 16;
        var y2 = to.y;
        var steps = 14;
        var i;
        for (i = 0; i <= steps; i++) {
          var t = i / steps;
          var px = x1 + (x2 - x1) * t;
          var py = y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * 70;
          dots.fillStyle(C.ember, 1);
          dots.fillCircle(px, py, 6);
          dots.lineStyle(2, C.ink, 1);
          dots.strokeCircle(px, py, 6);
        }
        dots.fillStyle(C.ember, 1);
        dots.fillTriangle(x2 - 4, y2 - 16, x2 - 4, y2 + 16, x2 - 26, y2);
        // Looping drag hand until the child touches a piece.
        var loopHand = null;
        function loop() {
          if (state.solved || finished) {
            return;
          }
          if (loopHand) {
            loopHand.destroy();
          }
          loopHand = scene.add.image(from.x, from.y, 'hand').setOrigin(45 / 96, 6 / 96).setDepth(82).setAlpha(0);
          cueLayer.push(loopHand);
          if (reduced) {
            loopHand.setAlpha(0.9);
            return;
          }
          scene.tweens.add({targets: loopHand, alpha: 1, duration: ms(200)});
          scene.tweens.add({targets: loopHand, x: to.x, y: to.y, duration: ms(1400), delay: ms(200),
            ease: 'Sine.easeInOut', onComplete: function() {
              if (!loopHand) {
                return;
              }
              scene.tweens.add({targets: loopHand, alpha: 0, duration: ms(250), onComplete: function() {
                cueTimers.push(scene.time.delayedCall(ms(500), loop));
              }});
            }});
        }
        cueTimers.push(scene.time.delayedCall(ms(700), loop));
        scene.input.on('pointerdown', function() {
          if (loopHand) {
            loopHand.destroy();
            loopHand = null;
          }
          dots.setVisible(false);
        });
      }

      if (item.type === 'drag') {
        addDragCues();
      } else {
        addTapCues();
      }

      // Keyboard access: one invisible button per target; focus draws a ring.
      a11yButtons(scene, focusRing);
    }

    function a11yButtons(scene, ring) {
      var stage = state.handle && state.handle.el;
      if (!stage) {
        return;
      }
      var list = Object.keys(state.targets);
      var host = root.document.createElement('div');
      host.className = 'cp-a11y';
      list.forEach(function(name) {
        if (name === 'clue') {
          return;
        }
        var t = state.targets[name];
        var b = root.document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-target', name);
        var id = name.replace(/^tile-/, '');
        b.textContent = name === 'slot' ? 'Put it here' : ((PARTS[id] && PARTS[id].label) || id);
        b.addEventListener('focus', function() {
          ring.clear();
          ring.lineStyle(4, C.sky, 1);
          ring.strokeRoundedRect(t.x - t.w / 2 - 8, t.y - t.h / 2 - 8, t.w + 16, t.h + 16, 18);
        });
        b.addEventListener('blur', function() {
          ring.clear();
        });
        b.addEventListener('click', function() {
          // The same action a tap on the canvas runs.
          if (state.actions[name]) {
            state.actions[name]();
          }
        });
        host.appendChild(b);
      });
      stage.appendChild(host);
    }

    return {key: 'cp-hunt', preload: preload, create: create};
  }

  root.ThinkaComputerPhaser = {
    ROUNDS: ROUNDS,
    PARTS: PARTS,
    LAPTOP: LAPTOP,
    available: available,
    setupRound: setupRound,
    debug: debug
  };
})(typeof window !== 'undefined' ? window : globalThis);
