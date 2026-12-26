/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka x Phaser 3: one small loader and mount helper for the scenes that
 * draw with Phaser (Grade 1-3 Week 1 hunt, Arcade Pop).
 *
 *   ThinkaPhaser.load(onReady, onFail)
 *       Injects third-party/phaser/phaser.min.js once (bundled, never a
 *       CDN), waits for the Thinka fonts, then calls onReady(Phaser). If the
 *       script is missing, the laptop has no canvas, or ?phaser=0 is set,
 *       onFail(reason) runs instead so the caller keeps its DOM/SVG screen.
 *   ThinkaPhaser.mount(parentEl, config) -> handle
 *       A 1366x768 (or config.width x config.height) game that fits its
 *       parent with no scrolling. handle.destroy() removes the canvas, its
 *       listeners and timers. Call it whenever the lesson step or the
 *       arcade level changes.
 *   ThinkaPhaser.reduced()   prefers-reduced-motion or the per-child toggle.
 *   ThinkaPhaser.sfx(name)   ThinkaSfx, so the page's mute button still works.
 *   ThinkaPhaser.C / CSS     Signal & Paper colours (numbers / CSS strings).
 *
 * Renderer: Canvas 2D (design language §16.1: no WebGL on school laptops).
 * Phaser's own audio is off; every sound goes through ThinkaSfx.
 */
(function(root) {
  var SRC = 'third-party/phaser/phaser.min.js';
  var LOAD_TIMEOUT_MS = 10000;

  // Signal & Paper tokens (appengine/common/thinka-tokens.css).
  var CSS = {
    paper0: '#FBF6EC', paper1: '#FFFFFF', paper2: '#F2EADB', paper3: '#E6DBC6',
    ink: '#241C35', ink2: '#5B5170', ink3: '#8E86A0',
    ember: '#FF5A1F', emberTint: '#FFE3D6',
    sky: '#3FA9F5', skyTint: '#DDF0FE',
    jac: '#8B6CF6', jacTint: '#ECE6FF', jacDeep: '#6E4FE0',
    fyn: '#1FA463', fynTint: '#DAF5E6',
    sun: '#FFC233', sunTint: '#FFF3CC',
    pro: '#FF6FA3', tide: '#14B8A6',
    night0: '#1B1530', night1: '#2A2147', night2: '#3A2F5E', firefly: '#FFE066'
  };
  var C = {};
  Object.keys(CSS).forEach(function(name) {
    C[name] = parseInt(CSS[name].slice(1), 16);
  });

  var FONTS = {
    display: '"Bricolage Grotesque", "Thinka Nunito", "Segoe UI", system-ui, sans-serif',
    text: '"Andika", "Thinka Nunito", "Segoe UI", system-ui, sans-serif'
  };

  var state = 'idle';  // idle | loading | ready | failed
  var failReason = '';
  var waiting = [];

  function query(name) {
    var match = String((root.location && root.location.search) || '').match(
        new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  /** ?phaser=0 (or localStorage thinkaPhaser=off) keeps the DOM version. */
  function disabled() {
    if (query('phaser') === '0') {
      return true;
    }
    try {
      return root.localStorage && localStorage.getItem('thinkaPhaser') === 'off';
    } catch (e) {
      return false;
    }
  }

  function canvasOk() {
    try {
      var c = root.document.createElement('canvas');
      return !!(c.getContext && c.getContext('2d'));
    } catch (e) {
      return false;
    }
  }

  function reduced() {
    try {
      if (root.localStorage && localStorage.getItem('thinkaPref_reducedMotion') === '1') {
        return true;
      }
    } catch (e) {
      // Storage blocked.
    }
    try {
      return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e2) {
      return false;
    }
  }

  /**
   * Fonts are only fetched when used, so ask for the faces the scenes draw
   * with; Phaser text drawn before they land would fall back for a frame.
   */
  function fontsReady(done) {
    var fonts = root.document && root.document.fonts;
    var finished = false;
    function finish() {
      if (!finished) {
        finished = true;
        done();
      }
    }
    if (!fonts || !fonts.load) {
      finish();
      return;
    }
    root.setTimeout(finish, 1500);
    try {
      Promise.all([
        fonts.load('800 32px "Bricolage Grotesque"'),
        fonts.load('400 22px "Andika"'),
        fonts.load('700 22px "Andika"')
      ]).then(function() {
        return fonts.ready;
      }).then(finish, finish);
    } catch (e) {
      finish();
    }
  }

  function settle(ok, reason) {
    var list = waiting;
    waiting = [];
    state = ok ? 'ready' : 'failed';
    failReason = reason || '';
    list.forEach(function(item) {
      try {
        if (ok) {
          item.ok(root.Phaser);
        } else if (item.fail) {
          item.fail(failReason);
        }
      } catch (err) {
        if (root.console && console.error) {
          console.error(err);
        }
      }
    });
  }

  function load(onReady, onFail) {
    if (disabled()) {
      if (onFail) {
        onFail('disabled');
      }
      return;
    }
    if (!canvasOk()) {
      if (onFail) {
        onFail('no-canvas');
      }
      return;
    }
    if (state === 'ready') {
      onReady(root.Phaser);
      return;
    }
    if (state === 'failed') {
      if (onFail) {
        onFail(failReason);
      }
      return;
    }
    waiting.push({ok: onReady, fail: onFail});
    if (state === 'loading') {
      return;
    }
    state = 'loading';
    function afterScript() {
      if (!root.Phaser || !root.Phaser.Game) {
        settle(false, 'missing');
        return;
      }
      fontsReady(function() {
        settle(true);
      });
    }
    if (root.Phaser && root.Phaser.Game) {
      afterScript();
      return;
    }
    var timer = root.setTimeout(function() {
      if (state === 'loading') {
        settle(false, 'timeout');
      }
    }, LOAD_TIMEOUT_MS);
    var script = root.document.createElement('script');
    script.src = SRC;
    script.async = true;
    script.onload = function() {
      root.clearTimeout(timer);
      if (state === 'loading') {
        afterScript();
      }
    };
    script.onerror = function() {
      root.clearTimeout(timer);
      if (state === 'loading') {
        settle(false, 'missing');
      }
    };
    (root.document.head || root.document.documentElement).appendChild(script);
  }

  /**
   * Create a game that fits parentEl. config:
   *   width, height     logical size (default 1366x768)
   *   backgroundColor   CSS colour behind the art
   *   transparent       draw over the page (Pop draws over its stage)
   *   scene             a Phaser scene config ({preload, create, update})
   *   onFail(reason)    the game could not start (fall back to DOM)
   *   bootMs            how long to wait for create() (default 8000)
   */
  function mount(parentEl, config) {
    config = config || {};
    var Phaser = root.Phaser;
    var handle = {game: null, el: parentEl, dead: false, ready: false};
    var bootTimer = 0;
    function fail(reason) {
      if (handle.dead) {
        return;
      }
      handle.destroy();
      if (config.onFail) {
        config.onFail(reason);
      }
    }
    handle.destroy = function() {
      if (handle.dead) {
        return;
      }
      handle.dead = true;
      root.clearTimeout(bootTimer);
      var game = handle.game;
      handle.game = null;
      if (game) {
        try {
          if (game.isBooted) {
            game.destroy(true);
          } else {
            game.events.once('ready', function() {
              game.destroy(true);
            });
          }
        } catch (err) {
          // A half-built game: the canvas is removed below.
        }
      }
      if (parentEl) {
        Array.prototype.slice.call(parentEl.querySelectorAll('canvas')).forEach(function(canvas) {
          if (canvas.parentNode) {
            canvas.parentNode.removeChild(canvas);
          }
        });
        parentEl.removeAttribute('data-phaser');
      }
    };
    handle.markReady = function() {
      root.clearTimeout(bootTimer);
      handle.ready = true;
      if (parentEl) {
        parentEl.setAttribute('data-phaser', 'ready');
      }
    };
    if (!Phaser || !Phaser.Game || !parentEl) {
      root.setTimeout(function() {
        fail('missing');
      }, 0);
      return handle;
    }
    var useAuto = query('phaserRenderer') === 'auto';
    try {
      handle.game = new Phaser.Game({
        type: useAuto ? Phaser.AUTO : Phaser.CANVAS,
        parent: parentEl,
        width: config.width || 1366,
        height: config.height || 768,
        backgroundColor: config.backgroundColor || CSS.paper0,
        transparent: !!config.transparent,
        banner: false,
        audio: {noAudio: true},
        input: {activePointers: 2},
        disableContextMenu: true,
        loader: {imageLoadType: 'HTMLImageElement'},
        render: {antialias: true, roundPixels: false, clearBeforeRender: true},
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH
        },
        scene: config.scene
      });
      parentEl.setAttribute('data-phaser', 'booting');
      if (handle.game.isBooted) {
        handle.markReady();
      } else {
        handle.game.events.once('ready', function() {
          if (!handle.dead && !handle.ready) {
            handle.markReady();
          }
        });
        handle.game.events.once('step', function() {
          if (!handle.dead && !handle.ready) {
            handle.markReady();
          }
        });
      }
    } catch (err) {
      root.setTimeout(function() {
        fail('boot');
      }, 0);
      return handle;
    }
    if (!handle.ready) {
      bootTimer = root.setTimeout(function() {
        if (!handle.ready) {
          fail('timeout');
        }
      }, config.bootMs || 8000);
    }
    return handle;
  }

  /** Map a CSS-pixel point on the page to logical game coordinates. */
  function toGame(handle, clientX, clientY) {
    var canvas = handle && handle.game && handle.game.canvas;
    if (!canvas) {
      return null;
    }
    var r = canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left) * handle.game.scale.width / r.width,
      y: (clientY - r.top) * handle.game.scale.height / r.height
    };
  }

  /** Map logical game coordinates to a CSS-pixel point on the page. */
  function toPage(handle, x, y) {
    var canvas = handle && handle.game && handle.game.canvas;
    if (!canvas) {
      return null;
    }
    var r = canvas.getBoundingClientRect();
    return {
      x: Math.round(r.left + x * r.width / handle.game.scale.width),
      y: Math.round(r.top + y * r.height / handle.game.scale.height)
    };
  }

  function sfx(name, arg) {
    var s = root.ThinkaSfx;
    if (!s) {
      return;
    }
    try {
      if (name === 'hit' && s.hit) {
        s.hit(arg || 1);
      } else if (name === 'pff' && s.pff && !s.play) {
        s.pff();
      } else if (s.play) {
        s.play(name);
      }
    } catch (e) {
      // Sound is never required.
    }
  }

  root.ThinkaPhaser = {
    SRC: SRC,
    C: C,
    CSS: CSS,
    FONTS: FONTS,
    load: load,
    mount: mount,
    reduced: reduced,
    disabled: disabled,
    toGame: toGame,
    toPage: toPage,
    sfx: sfx,
    state: function() {
      return state;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
