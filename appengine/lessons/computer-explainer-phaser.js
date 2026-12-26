/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 "Knowing Your Computer" interactive explainer in Phaser 3 (Canvas 2D),
 * on the same Thinka art pack desk, laptop and Thinka Bot as the Workshop Hunt
 * (lessons/computer-phaser.js). Foundation, Core (intermediate) and Extend
 * (senior) share the scenes; the words change per band.
 *
 * Scenes: wake (tap Thinka Bot), build (drag parts onto the laptop), which
 * (tap the named part), care (pick the kind card), lid (open slowly), and for
 * Core/Extend signal (press a key, follow it to the screen).
 *
 * Each scene keeps the old DOM hooks (#xpWake, .ws-chip, .ws-hot, .ws-slot,
 * #wsCareGood, #wsCareBad, #wsLid) as invisible buttons placed over the
 * canvas targets, so keyboard use, screen readers and the browser tests
 * drive the Phaser scene exactly as they drove the SVG scene.
 *
 * Progress goes through the same ctx calls as before: recordAttempt, hint,
 * done, finish. If Phaser cannot start, fallback() draws the SVG scene.
 */
(function(root) {
  var ART = 'thinka-art/';

  var PART_SRC = {
    camera: 'g1w1/part-camera.png',
    keyboard: 'g1w1/part-keyboard.png',
    mouse: 'g1w1/part-mouse.png',
    speaker: 'g1w1/part-speaker.png',
    power: 'g1w1/part-power.png',
    mic: 'g1w1/part-mic.png',
    trackpad: 'g1w1/part-trackpad.png'
  };

  var LABELS = {
    screen: ['Screen', 'Screen', 'Screen'],
    keyboard: ['Keys', 'Keyboard', 'Keyboard'],
    trackpad: ['Pad', 'Trackpad', 'Trackpad'],
    power: ['Power', 'Power', 'Power button']
  };

  // Where each part sits on part-laptop.png (384x384 frame, pixels).
  var LAPTOP = {
    screen: {x: 130, y: 64, w: 182, h: 128},
    keyboard: {x: 70, y: 198, w: 246, h: 72},
    trackpad: {x: 108, y: 264, w: 94, h: 40},
    power: {x: 235, y: 284, w: 28, h: 28}
  };

  var SCREEN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 384 384">' +
      '<rect x="40" y="78" width="304" height="214" rx="26" fill="#F3E3C3" stroke="#241C35" stroke-width="9"/>' +
      '<rect x="66" y="102" width="252" height="166" rx="14" fill="#1E6E73" stroke="#241C35" stroke-width="6"/>' +
      '<rect x="80" y="114" width="224" height="142" rx="10" fill="#7DDCF8"/>' +
      '<rect x="100" y="134" width="96" height="16" rx="8" fill="#FF5A1F"/>' +
      '<rect x="100" y="162" width="140" height="10" rx="5" fill="#FFFFFF" opacity="0.8"/>' +
      '<circle cx="262" cy="214" r="22" fill="#FFC233" stroke="#241C35" stroke-width="4"/></svg>';

  var HAND_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64">' +
      '<path d="M27 9a5 5 0 0 1 10 0v19l4-1a5 5 0 0 1 6 4l3-.5a5 5 0 0 1 6 5V45c0 9-6 15-15 15H36c-6 0-10-3-13-8L13 38a5 5 0 0 1 8-6l6 6z" ' +
        'fill="#FFFFFF" stroke="#241C35" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M37 28v8M47 31v6M56 35v4" stroke="#241C35" stroke-width="2.5" stroke-linecap="round"/>' +
      '<rect x="27" y="56" width="26" height="6" rx="3" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/></svg>';

  function svgUri(svg) {
    return 'data:image/svg+xml;base64,' + root.btoa(svg);
  }

  function available() {
    return !!(root.ThinkaPhaser && !ThinkaPhaser.disabled());
  }

  function bandIndex(band) {
    return band === 'senior' ? 2 : (band === 'intermediate' ? 1 : 0);
  }

  var current = null;

  function debug() {
    if (!current || !current.handle) {
      return null;
    }
    var out = {scene: current.id, ready: !!current.ready, targets: {}};
    var name;
    for (name in current.targets) {
      if (Object.prototype.hasOwnProperty.call(current.targets, name)) {
        var t = current.targets[name];
        var p = root.ThinkaPhaser.toPage(current.handle, t.x, t.y);
        if (p) {
          out.targets[name] = {x: p.x, y: p.y};
        }
      }
    }
    return out;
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
      obj.canvas = canvas;
      obj.context = canvas.getContext('2d', {alpha: true});
      if (obj.texture && obj.texture.source && obj.texture.source[0]) {
        obj.texture.source[0].image = canvas;
      }
      if (obj.frame && obj.frame.source) {
        obj.frame.source.image = canvas;
      }
      obj.updateText();
    } catch (err) {
      // Keep the pooled canvas.
    }
  }

  /**
   * Mount one explainer scene. spec: {id, band, fallback}.
   */
  function setupScene(ctx, spec) {
    var rootEl = ctx.root;
    var doc = root.document;
    var dead = false;
    var stage = doc.createElement('div');
    var state = {id: spec.id, band: spec.band || ctx.band || 'foundation', handle: null,
      targets: {}, ready: false, proxies: []};
    rootEl.removeAttribute('data-phaser');
    rootEl.removeAttribute('data-build');
    stage.className = 'tk-phaser-stage cp-stage cp-explainer';
    stage.setAttribute('data-explainer', spec.id);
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
      rootEl.innerHTML = '';
      rootEl.setAttribute('data-phaser', 'fallback');
      spec.fallback();
    }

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

  function makeScene(ctx, state) {
    var TP = root.ThinkaPhaser;
    var C = TP.C;
    var CSS = TP.CSS;
    var F = TP.FONTS;
    var reduced = TP.reduced();
    var fast = !!ctx.fast;
    var band = state.band;
    var bi = bandIndex(band);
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
      scene.load.image('laptop', ART + 'g1w1/part-laptop.png');
      Object.keys(PART_SRC).forEach(function(id) {
        scene.load.image(id, ART + PART_SRC[id]);
      });
      scene.load.image('screen', svgUri(SCREEN_SVG));
      scene.load.image('hand', svgUri(HAND_SVG));
    }

    function create() {
      if (loadFailed) {
        root.setTimeout(state.handle ? function() {} : function() {}, 0);
      }
      build(this);
      state.ready = true;
      if (state.handle) {
        state.handle.markReady();
      }
    }

    function text(scene, x, y, str, opts) {
      opts = opts || {};
      var t = scene.add.text(x, y, str, {
        fontFamily: opts.display ? F.display : F.text,
        fontSize: (opts.size || 24) + 'px',
        fontStyle: opts.weight || (opts.display ? '800' : '700'),
        color: opts.color || CSS.ink,
        align: opts.align || 'center',
        wordWrap: opts.wrap ? {width: opts.wrap, useAdvancedWrap: true} : undefined
      }).setOrigin(opts.ox == null ? 0.5 : opts.ox, opts.oy == null ? 0.5 : opts.oy);
      freshTextCanvas(t);
      return t;
    }

    function paintCard(g, x, y, w, h, fill, r, lift) {
      r = r == null ? 22 : r;
      lift = lift == null ? 5 : lift;
      g.fillStyle(C.ink, 1);
      g.fillRoundedRect(x, y + lift, w, h, r);
      g.fillStyle(fill == null ? C.paper1 : fill, 1);
      g.fillRoundedRect(x, y, w, h, r);
      g.lineStyle(3, C.ink, 1);
      g.strokeRoundedRect(x, y, w, h, r);
    }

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

    function build(scene) {
      var W = 1366;
      var H = 768;
      var proxies = state.proxies;
      scene.input.dragDistanceThreshold = 8;

      var desk = scene.add.image(W / 2, H / 2, 'desk');
      desk.setDisplaySize(W, H);

      function burst(x, y, count) {
        if (reduced) {
          return;
        }
        var i;
        for (i = 0; i < count; i++) {
          var ang = (i / count) * Math.PI * 2;
          var star = scene.add.image(x, y, 'star').setScale(0.07).setDepth(60);
          scene.tweens.add({targets: star, x: x + Math.cos(ang) * 130, y: y + Math.sin(ang) * 130,
            alpha: 0, angle: 90, scale: 0.16, duration: ms(560), ease: 'Cubic.easeOut',
            onComplete: function(tw, targets) { targets[0].destroy(); }});
        }
      }

      // Laptop placement.
      var lay = {x: 700, y: 380, s: 1.5};
      if (state.id === 'build') {
        lay = {x: 600, y: 380, s: 1.42};
      }
      var laptop = scene.add.image(lay.x, lay.y, 'laptop').setScale(lay.s).setDepth(10);

      function laptopBox(part, pad) {
        var b = LAPTOP[part];
        var p = pad || 0;
        return {
          x: lay.x + (b.x - 192) * lay.s - p,
          y: lay.y + (b.y - 192) * lay.s - p,
          w: b.w * lay.s + 2 * p,
          h: b.h * lay.s + 2 * p
        };
      }
      function centre(box) {
        return {x: box.x + box.w / 2, y: box.y + box.h / 2};
      }

      // Thinka Bot and its speech bubble.
      var botScale = 230 / 512;
      var bot = scene.add.image(150, 578, 'bot').setScale(botScale).setDepth(30);
      if (!reduced && !fast) {
        scene.tweens.add({targets: bot, y: 574, duration: 800, ease: 'Sine.easeInOut', yoyo: true, repeat: -1});
      }
      var bubbleG = scene.add.graphics().setDepth(32);
      var bubbleText = text(scene, 178, 372, '', {size: 26, wrap: 272}).setDepth(33);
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
        paintCard(bubbleG, 28, 318, 300, 104, fill, 20, 4);
        bubbleG.fillStyle(fill, 1);
        bubbleG.fillTriangle(120, 420, 160, 420, 136, 448);
        bubbleG.lineStyle(3, C.ink, 1);
        bubbleG.lineBetween(120, 421, 136, 448);
        bubbleG.lineBetween(160, 421, 136, 448);
        bubbleText.setText(str);
        bubbleText.setColor(color);
      }

      // Cue badge: tap or drag.
      function cueBadge(kind) {
        var c = scene.add.container(392, 50).setDepth(75);
        var g = scene.add.graphics();
        g.fillStyle(C.ink, 1);
        g.fillCircle(0, 4, 36);
        g.fillStyle(kind === 'drag' ? C.sun : C.ember, 1);
        g.fillCircle(0, 0, 36);
        g.lineStyle(4, C.ink, 1);
        g.strokeCircle(0, 0, 36);
        c.add(g);
        c.add(scene.add.image(2, 4, 'hand').setScale(0.52));
        var label = text(scene, 470, 50, kind === 'drag' ? 'Drag' : 'Tap', {display: true, size: 26}).setDepth(75);
        if (!reduced && !fast) {
          scene.tweens.add({targets: c, scale: 1.08, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'});
        }
        return label;
      }

      function rippleAt(x, y) {
        var ring = scene.add.circle(x, y, 20).setStrokeStyle(6, C.ember, 0.9).setDepth(26);
        if (!reduced) {
          scene.tweens.add({targets: ring, radius: 60, alpha: 0, duration: 1100, repeat: -1, ease: 'Sine.easeOut'});
        } else {
          ring.setRadius(40);
        }
        return ring;
      }

      function glowBox(box, color) {
        var g = scene.add.graphics().setDepth(22);
        g.lineStyle(7, color || C.sun, 1);
        g.strokeRoundedRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12, 18);
        if (!reduced) {
          g.setAlpha(0.35);
          scene.tweens.add({targets: g, alpha: 1, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'});
        }
        return g;
      }

      function tryGlow(box) {
        var g = scene.add.graphics().setDepth(55);
        g.lineStyle(8, C.jac, 0.9);
        g.strokeRoundedRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12, 18);
        scene.tweens.add({targets: g, alpha: 0, delay: ms(520), duration: ms(260), onComplete: function() { g.destroy(); }});
      }

      function okBadge(x, y) {
        var g = scene.add.graphics().setDepth(65);
        g.fillStyle(C.ink, 1);
        g.fillCircle(x, y + 4, 36);
        g.fillStyle(C.fyn, 1);
        g.fillCircle(x, y, 36);
        g.lineStyle(4, C.ink, 1);
        g.strokeCircle(x, y, 36);
        g.lineStyle(9, C.paper1, 1);
        g.beginPath();
        g.moveTo(x - 16, y);
        g.lineTo(x - 4, y + 13);
        g.lineTo(x + 18, y - 12);
        g.strokePath();
      }

      // Invisible DOM proxies over canvas targets (same selectors as the SVG scene).
      function proxy(tag, attrs, box, onAct) {
        var stage = state.handle && state.handle.el;
        if (!stage) {
          return null;
        }
        var el = root.document.createElement(tag);
        Object.keys(attrs).forEach(function(k) {
          if (k === 'class') {
            el.className = attrs[k];
          } else if (k === 'text') {
            el.textContent = attrs[k];
          } else {
            el.setAttribute(k, attrs[k]);
          }
        });
        el.className += ' cp-proxy';
        stage.appendChild(el);
        var item = {el: el, box: box};
        proxies.push(item);
        place(item);
        if (onAct) {
          el.addEventListener('click', function(ev) {
            ev.preventDefault();
            onAct();
          });
        }
        return el;
      }

      function place(item) {
        var stage = state.handle && state.handle.el;
        if (!stage || !state.handle) {
          return;
        }
        var a = TP.toPage(state.handle, item.box.x, item.box.y);
        var b = TP.toPage(state.handle, item.box.x + item.box.w, item.box.y + item.box.h);
        var sr = stage.getBoundingClientRect();
        if (!a || !b) {
          return;
        }
        item.el.style.left = (a.x - sr.left) + 'px';
        item.el.style.top = (a.y - sr.top) + 'px';
        item.el.style.width = Math.max(44, b.x - a.x) + 'px';
        item.el.style.height = Math.max(44, b.y - a.y) + 'px';
      }

      function placeAll() {
        proxies.forEach(place);
      }
      root.addEventListener('resize', placeAll);
      scene.scale && scene.scale.on && scene.scale.on('resize', function() {
        root.setTimeout(placeAll, 0);
      });
      scene.events.once('shutdown', function() {
        root.removeEventListener('resize', placeAll);
      });
      root.setTimeout(placeAll, 50);

      function zone(box, onTap, depth) {
        var c = centre(box);
        var z = scene.add.zone(c.x, c.y, Math.max(44, box.w), Math.max(44, box.h)).setDepth(depth || 20);
        z.setInteractive({useHandCursor: true});
        z.on('pointerup', onTap);
        return z;
      }

      // ------------------------------------------------------------ wake
      if (state.id === 'wake') {
        laptop.setAlpha(0.55);
        var lidShade = scene.add.graphics().setDepth(11);
        lidShade.fillStyle(C.ink, 0.18);
        var sb = laptopBox('screen');
        lidShade.fillRoundedRect(sb.x, sb.y, sb.w, sb.h, 12);
        say(['Tap me', 'The laptop is asleep.', 'Tap the bot to wake the laptop.'][bi]);
        cueBadge('tap');
        var botBox = {x: 150 - 120, y: 578 - 120, w: 240, h: 240};
        rippleAt(150, 470);
        var woke = false;
        var wake = function() {
          if (woke) {
            return;
          }
          woke = true;
          laptop.setAlpha(1);
          lidShade.clear();
          TP.sfx('tap');
          burst(150, 470, 10);
          okBadge(250, 450);
          say(['Hello!', 'Hello! Let us look.', 'The workshop is open.'][bi], 'ok');
          ctx.recordAttempt(true);
          ctx.done();
        };
        zone(botBox, wake, 31);
        proxy('button', {type: 'button', id: 'xpWake', 'aria-label': 'Tap Thinka Bot'}, botBox, wake);
      }

      // ------------------------------------------------------------ build
      if (state.id === 'build') {
        var need = band === 'foundation' ? ['screen', 'keyboard'] : ['screen', 'keyboard', 'trackpad'];
        var placed = {};
        var selected = '';
        var slots = {};
        var chips = {};
        root_setBuild('start');
        say(['Drag a part', 'Drag each piece onto the laptop.', 'Match screen, keys and trackpad.'][bi]);
        cueBadge('drag');
        ctx.root.setAttribute('data-build', 'start');

        // Layout hooks the SVG build scene exposed, kept invisible over the Phaser desk.
        (function markLayout() {
          var host = state.handle && state.handle.el;
          if (!host) {
            return;
          }
          function mark(cls, box) {
            var el = root.document.createElement('div');
            el.className = cls + ' cp-proxy';
            el.setAttribute('aria-hidden', 'true');
            host.appendChild(el);
            var item = {el: el, box: box};
            state.proxies.push(item);
            place(item);
          }
          mark('ws-stage', {x: 8, y: 8, w: 1350, h: 752});
          mark('ws-side ws-side--bot', {x: 20, y: 430, w: 250, h: 300});
          mark('ws-bench', {x: 300, y: 140, w: 680, h: 560});
          mark('ws-laptop', {x: 430, y: 180, w: 420, h: 420});
          mark('ws-side ws-side--tools', {x: 1010, y: 80, w: 320, h: 620});
        })();

        function root_setBuild(v) {
          ctx.root.setAttribute('data-build', v);
        }

        need.forEach(function(id) {
          var box = laptopBox(id, 2);
          var g = scene.add.graphics().setDepth(15);
          var glow = scene.add.graphics().setDepth(14);
          var ghost = scene.add.image(box.x + box.w / 2, box.y + box.h / 2, id).setDepth(15).setAlpha(0.25);
          ghost.setDisplaySize(Math.min(box.w, box.h * 1.6) * 0.9, Math.min(box.w, box.h * 1.6) * 0.9);
          function paint(color) {
            glow.clear();
            glow.lineStyle(10, color, 0.8);
            glow.strokeRoundedRect(box.x - 6, box.y - 6, box.w + 12, box.h + 12, 16);
            g.clear();
            g.fillStyle(C.paper2, 0.55);
            g.fillRoundedRect(box.x, box.y, box.w, box.h, 12);
            g.lineStyle(4, C.ink, 1);
            dashedRoundRect(g, box.x, box.y, box.w, box.h, 12, 14, 9);
          }
          paint(C.ember);
          if (!reduced) {
            glow.setAlpha(0.4);
            scene.tweens.add({targets: glow, alpha: 1, duration: 700, yoyo: true, repeat: -1});
          }
          slots[id] = {box: box, paint: paint, glow: glow, g: g, ghost: ghost, zone: null};
          state.targets['slot-' + id] = centre(box);
        });

        // Tray on the right.
        var trayG = scene.add.graphics().setDepth(12);
        paintCard(trayG, 1010, 80, 320, 620, C.paper1, 24, 5);
        text(scene, 1170, 116, ['Drag a part', 'Drag each piece', 'Parts'][bi], {size: 24}).setDepth(13);
        need.forEach(function(id, i) {
          var home = {x: 1170, y: 250 + i * (need.length > 2 ? 180 : 250)};
          var tile = scene.add.container(home.x, home.y).setDepth(40);
          var bg = scene.add.graphics();
          var tw = 230;
          var th = need.length > 2 ? 160 : 220;
          function paintTile(on) {
            bg.clear();
            paintCard(bg, -tw / 2, -th / 2, tw, th, on ? C.emberTint : C.paper1, 20, 4);
            if (on) {
              bg.lineStyle(6, C.ember, 1);
              bg.strokeRoundedRect(-tw / 2, -th / 2, tw, th, 20);
            }
          }
          paintTile(false);
          var pic = scene.add.image(0, -16, id).setScale(need.length > 2 ? 0.28 : 0.38);
          var label = text(scene, 0, th / 2 - 26, LABELS[id][bi], {display: true, size: 26});
          tile.add([bg, pic, label]);
          tile.setSize(tw, th);
          tile.setInteractive({useHandCursor: true, draggable: true});
          tile.home = home;
          tile.paint = paintTile;
          chips[id] = tile;
          state.targets['tile-' + id] = {x: home.x, y: home.y};
          var chipBox = {x: home.x - tw / 2, y: home.y - th / 2, w: tw, h: th};
          tile.proxy = proxy('button', {type: 'button', 'class': 'ws-chip', 'data-part': id,
            'aria-pressed': 'false'}, chipBox, function() {
            pick(id);
          });
          if (tile.proxy) {
            tile.proxy.innerHTML = '<svg class="ws-chip-art" viewBox="0 0 48 40" aria-hidden="true"></svg>' +
              '<span class="ws-chip-label">' + LABELS[id][bi] + '</span>';
          }
        });

        function markPick() {
          need.forEach(function(id) {
            if (!placed[id]) {
              chips[id].paint(selected === id);
            }
            if (chips[id].proxy) {
              chips[id].proxy.classList.toggle('is-pick', selected === id);
              chips[id].proxy.setAttribute('aria-pressed', selected === id ? 'true' : 'false');
            }
            if (slots[id].proxy) {
              slots[id].proxy.classList.toggle('is-ready', !!selected && selected === id);
            }
          });
        }

        function pick(id) {
          if (placed[id]) {
            return;
          }
          selected = selected === id ? '' : id;
          markPick();
          TP.sfx('tap');
          stopGuide();
        }

        function goHome(tile) {
          scene.tweens.add({targets: tile, x: tile.home.x, y: tile.home.y, duration: ms(240), ease: 'Back.easeOut'});
        }

        function slotAt(x, y) {
          var hit = '';
          need.forEach(function(id) {
            var b = slots[id].box;
            var pad = 30;
            if (!placed[id] && x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) {
              hit = id;
            }
          });
          return hit;
        }

        function placePart(id, slotId) {
          if (!id || placed[id]) {
            return;
          }
          if (!slotId) {
            ctx.hint(['Here!', 'Drop it on the glowing spot.', 'Drop it on its matching shape.'][bi]);
            return;
          }
          if (slotId !== id) {
            ctx.recordAttempt(false);
            ctx.hint(['Try again', 'That spot is for another part.', 'Each piece has its own shape.'][bi]);
            say(['Try again', 'That spot is for another part.', 'Not that spot.'][bi], 'try');
            slots[slotId].paint(C.jac);
            goHome(chips[id]);
            return;
          }
          placed[id] = true;
          selected = '';
          if (slots[id].proxy && slots[id].proxy.parentNode) {
            slots[id].proxy.parentNode.removeChild(slots[id].proxy);
            slots[id].proxy = null;
          }
          var placedMark = root.document.createElement('span');
          placedMark.className = 'ws-placed is-snap';
          placedMark.setAttribute('data-part-art', id);
          placedMark.setAttribute('aria-hidden', 'true');
          if (state.handle && state.handle.el) {
            state.handle.el.appendChild(placedMark);
          }
          var tile = chips[id];
          tile.disableInteractive();
          var c = centre(slots[id].box);
          slots[id].glow.clear();
          slots[id].g.clear();
          slots[id].ghost.destroy();
          scene.tweens.add({targets: tile, x: c.x, y: c.y, scale: 0.6, duration: ms(220), ease: 'Quad.easeOut',
            onComplete: function() {
              tile.setVisible(false);
            }});
          if (tile.proxy) {
            tile.proxy.classList.add('is-on');
            tile.proxy.disabled = true;
          }
          ctx.root.setAttribute('data-placed', need.filter(function(p) { return placed[p]; }).join(','));
          ctx.recordAttempt(true);
          TP.sfx('snap');
          burst(c.x, c.y, 8);
          markPick();
          if (need.every(function(p) { return placed[p]; })) {
            ctx.root.setAttribute('data-build', 'done');
            say(['You built it!', 'Built! Well done.', 'All parts in place.'][bi], 'ok');
            okBadge(lay.x, lay.y - 250);
            ctx.done();
          } else {
            say(['Next part', 'Now the next piece.', 'Now the next piece.'][bi]);
            startGuide();
          }
        }

        need.forEach(function(id) {
          var box = slots[id].box;
          var hit = {x: box.x - 20, y: box.y - 20, w: box.w + 40, h: box.h + 40};
          slots[id].zone = zone(hit, function() {
            stopGuide();
            if (!selected) {
              say(['Pick a part first', 'Tap a piece first.', 'Tap a piece first.'][bi], 'try');
              return;
            }
            placePart(selected, id);
          }, 18);
          var cls = id === 'screen' ? 'ws-hot ws-slot' : 'ws-hot ws-slot';
          slots[id].proxy = proxy('button', {type: 'button', 'class': cls, 'data-part': id, 'data-slot': id}, hit, function() {
            stopGuide();
            if (!selected) {
              return;
            }
            placePart(selected, id);
          });
          // The SVG scene used .ws-slot; keep data-slot for tests.
          if (slots[id].proxy) {
            slots[id].proxy.innerHTML =
              '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="width:100%;height:100%;display:block">' +
              '<rect class="ws-slot-glow" x="4" y="4" width="92" height="92" rx="12"/>' +
              '<rect class="ws-slot-shape" x="8" y="8" width="84" height="84" rx="12"/>' +
              '<rect class="ws-slot-ghost" x="18" y="18" width="64" height="64" rx="8"/></svg>';
          }
        });

        var dragGhost = null;
        function clearDragMarks() {
          need.forEach(function(id) {
            if (chips[id].proxy) {
              chips[id].proxy.classList.remove('is-lifted');
            }
            if (slots[id].proxy) {
              slots[id].proxy.classList.remove('is-over');
              slots[id].proxy.classList.remove('is-match');
            }
          });
          if (dragGhost && dragGhost.parentNode) {
            dragGhost.parentNode.removeChild(dragGhost);
          }
          dragGhost = null;
        }
        scene.input.on('dragstart', function(pointer, obj) {
          stopGuide();
          obj.setDepth(50);
          obj.setData('dragged', true);
          var id = need.filter(function(p) { return chips[p] === obj; })[0];
          if (id && chips[id].proxy) {
            chips[id].proxy.classList.add('is-lifted');
          }
          if (state.handle && state.handle.el && !dragGhost) {
            dragGhost = root.document.createElement('div');
            dragGhost.className = 'ws-chip-ghost';
            dragGhost.setAttribute('aria-hidden', 'true');
            state.handle.el.appendChild(dragGhost);
          }
        });
        scene.input.on('drag', function(pointer, obj, x, y) {
          obj.x = x;
          obj.y = y;
          var id = need.filter(function(p) { return chips[p] === obj; })[0];
          var over = slotAt(x, y);
          need.forEach(function(slotId) {
            if (!slots[slotId].proxy) {
              return;
            }
            slots[slotId].proxy.classList.toggle('is-over', over === slotId);
            slots[slotId].proxy.classList.toggle('is-match', over === slotId && slotId === id);
          });
        });
        scene.input.on('dragend', function(pointer, obj) {
          clearDragMarks();
          if (!obj.home) {
            return;
          }
          obj.setDepth(40);
          var id = need.filter(function(p) { return chips[p] === obj; })[0];
          var slotId = slotAt(obj.x, obj.y);
          if (slotId) {
            if (slotId !== id) {
              goHome(obj);
            }
            placePart(id, slotId);
            return;
          }
          goHome(obj);
        });
        need.forEach(function(id) {
          chips[id].on('pointerup', function() {
            if (chips[id].getData('dragged')) {
              chips[id].setData('dragged', false);
              return;
            }
            pick(id);
          });
        });

        // Guide hand from the next piece to its slot.
        var guide = null;
        var guideDom = null;
        function stopGuide() {
          if (guide) {
            guide.destroy();
            guide = null;
          }
          if (guideDom && guideDom.parentNode) {
            guideDom.parentNode.removeChild(guideDom);
          }
          guideDom = null;
        }
        function startGuide() {
          stopGuide();
          var next = need.filter(function(p) { return !placed[p]; })[0];
          if (!next || reduced) {
            return;
          }
          var from = chips[next].home;
          var to = centre(slots[next].box);
          guide = scene.add.image(from.x, from.y, 'hand').setOrigin(45 / 96, 6 / 96).setDepth(82);
          scene.tweens.add({targets: guide, x: to.x, y: to.y, duration: ms(1400), ease: 'Sine.easeInOut',
            repeat: -1, repeatDelay: ms(500)});
          var stage = state.handle && state.handle.el;
          if (stage) {
            guideDom = root.document.createElement('div');
            guideDom.className = 'ws-guide';
            guideDom.setAttribute('aria-hidden', 'true');
            guideDom.setAttribute('data-from', next);
            guideDom.setAttribute('data-to', next);
            guideDom.style.pointerEvents = 'none';
            guideDom.innerHTML = '<svg class="ws-guide-path" width="8" height="8"><path d="M0 0 Q 4 0 8 8"/>' +
              '<circle class="ws-guide-ring" cx="4" cy="4" r="3"/></svg>' +
              '<div class="ws-guide-hand"></div>';
            stage.appendChild(guideDom);
          }
        }
        scene.time.delayedCall(ms(600), startGuide);
        scene.events.once('shutdown', stopGuide);
      }

      // ------------------------------------------------------------ which
      if (state.id === 'which') {
        var ask = band === 'senior' ? 'keyboard' : 'screen';
        var names = {screen: ['screen', 'screen', 'screen'], keyboard: ['keys', 'keyboard', 'keyboard']};
        say(['Tap the ' + names[ask][0], 'Tap the ' + names[ask][1], 'Thinka Bot needs the ' + names[ask][2] + '.'][bi]);
        cueBadge('tap');
        var whichDone = false;
        ['screen', 'keyboard', 'trackpad', 'power'].forEach(function(part) {
          var box = laptopBox(part, 4);
          var hw = Math.max(96, box.w);
          var hh = Math.max(96, box.h);
          var c = centre(box);
          var hit = {x: c.x - hw / 2, y: c.y - hh / 2, w: hw, h: hh};
          if (part === ask) {
            glowBox(box, C.sun);
            rippleAt(c.x, c.y);
          }
          var tap = function() {
            if (whichDone) {
              return;
            }
            if (part !== ask) {
              ctx.recordAttempt(false);
              ctx.hint(['Try again', 'Try the part Thinka Bot named.', 'That is not the part.'][bi]);
              say(['Try again', 'Try the part Thinka Bot named.', 'That is not the part.'][bi], 'try');
              tryGlow(hit);
              return;
            }
            whichDone = true;
            ctx.recordAttempt(true);
            TP.sfx('snap');
            var g = scene.add.graphics().setDepth(24);
            g.lineStyle(7, C.fyn, 1);
            g.strokeRoundedRect(box.x, box.y, box.w, box.h, 14);
            okBadge(c.x, box.y - 50);
            burst(c.x, c.y, 10);
            say(['Yes!', 'Yes! Well done!', 'Yes, that is it!'][bi], 'ok');
            ctx.done();
          };
          zone(hit, tap, 21);
          proxy('button', {type: 'button', 'class': 'ws-hot', 'data-part': part, text: LABELS[part][bi]}, hit, tap);
        });
      }

      // ------------------------------------------------------------ care
      if (state.id === 'care') {
        say(['Pick the kind one', 'Tap the safe card.', 'Choose the safe habit.'][bi]);
        cueBadge('tap');
        var careDone = false;
        var cards = [
          {id: 'wsCareGood', good: true, icon: '🙌', label: ['Two hands', 'Two hands carry', 'Carry with two hands'][bi], x: 470},
          {id: 'wsCareBad', good: false, icon: '🧃', label: ['Juice', 'Juice beside it', 'A drink next to the laptop'][bi], x: 800}
        ];
        cards.forEach(function(card) {
          var w = 280;
          var h = 300;
          var y = 250;
          var box = {x: card.x - w / 2, y: y - h / 2, w: w, h: h};
          var cont = scene.add.container(card.x, y).setDepth(25);
          var g = scene.add.graphics();
          paintCard(g, -w / 2, -h / 2, w, h, card.good ? C.fynTint : C.paper1, 24, 5);
          cont.add(g);
          cont.add(scene.add.text(0, -50, card.icon, {fontSize: '110px'}).setOrigin(0.5));
          cont.add(text(scene, 0, 90, card.label, {display: true, size: 32, wrap: 250}));
          cont.setSize(w, h);
          cont.setInteractive({useHandCursor: true});
          if (card.good) {
            glowBox(box, C.sun);
          }
          var act = function() {
            if (careDone) {
              return;
            }
            if (!card.good) {
              ctx.recordAttempt(false);
              ctx.hint(['Try again', 'Keep drinks away.', 'A spill can stop the laptop.'][bi]);
              say(['Try again', 'Keep drinks away.', 'A spill can stop the laptop.'][bi], 'try');
              tryGlow(box);
              if (!reduced) {
                scene.tweens.add({targets: cont, x: card.x + 8, duration: ms(50), yoyo: true, repeat: 1});
              }
              return;
            }
            careDone = true;
            ctx.recordAttempt(true);
            TP.sfx('snap');
            okBadge(card.x, box.y - 30);
            burst(card.x, y, 10);
            say(['Kind!', 'Safe choice!', 'Two hands keep it safe.'][bi], 'ok');
            ctx.done();
          };
          cont.on('pointerup', act);
          proxy('button', {type: 'button', id: card.id, 'class': 'ws-care-card', text: card.label}, box, act);
        });
      }

      // ------------------------------------------------------------ lid
      if (state.id === 'lid') {
        say(['Slow', 'Slide the lid open slowly.', 'Open it wide, nice and slowly.'][bi]);
        cueBadge('drag');
        var lidDone = false;
        var value = 18;
        var last = 18;
        var lastT = Date.now();
        // Track and knob.
        var tx = 1080;
        var top = 150;
        var bottom = 640;
        var trackG = scene.add.graphics().setDepth(20);
        paintCard(trackG, tx - 26, top - 20, 52, bottom - top + 40, C.paper2, 26, 4);
        var fillG = scene.add.graphics().setDepth(21);
        var knob = scene.add.container(tx, 0).setDepth(23);
        var kg = scene.add.graphics();
        kg.fillStyle(C.ink, 1);
        kg.fillCircle(0, 4, 40);
        kg.fillStyle(C.ember, 1);
        kg.fillCircle(0, 0, 40);
        kg.lineStyle(4, C.ink, 1);
        kg.strokeCircle(0, 0, 40);
        knob.add(kg);
        knob.add(scene.add.image(0, 2, 'hand').setScale(0.5));
        knob.setSize(90, 90);
        knob.setInteractive({useHandCursor: true, draggable: true});
        var arrow = scene.add.graphics().setDepth(22);
        arrow.lineStyle(6, C.ember, 1);
        arrow.lineBetween(tx + 70, bottom - 40, tx + 70, top + 60);
        arrow.fillStyle(C.ember, 1);
        arrow.fillTriangle(tx + 54, top + 64, tx + 86, top + 64, tx + 70, top + 36);

        function yFor(v) {
          return bottom - (bottom - top) * v / 100;
        }
        function paintLid() {
          knob.y = yFor(value);
          fillG.clear();
          fillG.fillStyle(C.sun, 1);
          fillG.fillRoundedRect(tx - 16, yFor(value), 32, bottom - yFor(value) + 10, 16);
          // Lid opening: the laptop grows from a squat closed shape.
          var open = 0.45 + 0.55 * value / 100;
          laptop.setScale(lay.s, lay.s * open);
          laptop.y = lay.y + (lay.s * 384 * (1 - open)) / 2;
        }
        paintLid();

        var input = proxy('input', {type: 'range', id: 'wsLid', min: '0', max: '100', value: '18',
          'aria-label': 'Lid'}, {x: tx - 50, y: top - 30, w: 100, h: bottom - top + 60}, null);

        function setValue(v, fromInput) {
          if (lidDone) {
            return;
          }
          v = Math.max(0, Math.min(100, v));
          var now = Date.now();
          var speed = Math.abs(v - last) / Math.max(16, now - lastT);
          value = v;
          last = v;
          lastT = now;
          paintLid();
          if (input && !fromInput) {
            input.value = String(Math.round(v));
          }
          if (speed > 0.35 && !fast) {
            ctx.recordAttempt(false);
            ctx.hint(['Slow', 'Too fast. Try slowly.', 'A fast lid makes Thinka Bot wobble.'][bi]);
            say(['Slow', 'Too fast. Try slowly.', 'Gently!'][bi], 'try');
            return;
          }
          if (value >= 90) {
            lidDone = true;
            ctx.recordAttempt(true);
            TP.sfx('snap');
            burst(lay.x, lay.y - 100, 12);
            say(['Open!', 'Open. Well done!', 'Opened gently.'][bi], 'ok');
            if (band === 'foundation') {
              ctx.finish();
            } else {
              ctx.done();
            }
          }
        }
        if (input) {
          input.addEventListener('input', function() {
            setValue(Number(input.value), true);
          });
        }
        knob.on('drag', function(pointer, dragX, dragY) {
          var v = (bottom - dragY) / (bottom - top) * 100;
          setValue(v, false);
        });
      }

      // ------------------------------------------------------------ signal
      if (state.id === 'signal') {
        say(['Press a key', 'Press any key on the real keyboard.', 'Keys in, computer thinks, screen shows it.'][bi]);
        cueBadge('tap');
        var armed = false;
        var signalDone = false;
        var kb = laptopBox('keyboard', 4);
        var sc = laptopBox('screen', 4);
        var glow = glowBox(kb, C.sun);
        function arm() {
          if (armed || signalDone) {
            return;
          }
          armed = true;
          TP.sfx('whoosh');
          var kc = centre(kb);
          var scc = centre(sc);
          var dot = scene.add.circle(kc.x, kc.y, 16, C.ember, 1).setDepth(26);
          scene.tweens.add({targets: dot, x: scc.x, y: scc.y, duration: ms(600), ease: 'Sine.easeInOut'});
          var kg = scene.add.graphics().setDepth(24);
          kg.lineStyle(7, C.fyn, 1);
          kg.strokeRoundedRect(kb.x, kb.y, kb.w, kb.h, 14);
          say(['Now tap the screen', 'Now tap the screen.', 'Follow it to the screen.'][bi]);
        }
        function onKey() {
          arm();
        }
        root.addEventListener('keydown', onKey);
        scene.events.once('shutdown', function() {
          root.removeEventListener('keydown', onKey);
        });
        ['screen', 'keyboard', 'trackpad', 'power'].forEach(function(part) {
          var box = laptopBox(part, 4);
          var c = centre(box);
          var hw = Math.max(96, box.w);
          var hh = Math.max(96, box.h);
          var hit = {x: c.x - hw / 2, y: c.y - hh / 2, w: hw, h: hh};
          var tap = function() {
            if (signalDone) {
              return;
            }
            if (!armed) {
              if (part === 'keyboard') {
                arm();
                return;
              }
              ctx.recordAttempt(false);
              ctx.hint('Press a key first.');
              tryGlow(hit);
              return;
            }
            if (part !== 'screen') {
              ctx.recordAttempt(false);
              ctx.hint('Tap the screen.');
              tryGlow(hit);
              return;
            }
            signalDone = true;
            ctx.recordAttempt(true);
            var sg = scene.add.graphics().setDepth(24);
            sg.lineStyle(7, C.fyn, 1);
            sg.strokeRoundedRect(sc.x, sc.y, sc.w, sc.h, 14);
            burst(c.x, c.y, 10);
            say(['Yes!', 'Yes! Well done!', 'It reached the screen!'][bi], 'ok');
            ctx.finish();
          };
          zone(hit, tap, 21);
          proxy('button', {type: 'button', 'class': 'ws-hot', 'data-part': part, text: LABELS[part][bi]}, hit, tap);
        });
        void glow;
      }
    }

    return {key: 'cp-explainer', preload: preload, create: create};
  }

  root.ThinkaComputerExplainerPhaser = {
    available: available,
    setupScene: setupScene,
    debug: debug
  };
})(typeof window !== 'undefined' ? window : globalThis);
