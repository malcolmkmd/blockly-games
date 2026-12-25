/**
 * Shared Thinka visual effects. Safe to load on every game page.
 * Caps particles, skips motion when the OS asks for reduced motion.
 */
(function(root) {
  'use strict';

  var COLORS = ['#FF5A1F', '#FF4500', '#FACC15', '#60A5FA', '#3B82F6',
    '#4ADE80', '#F472B6', '#FFFFFF'];
  var MAX_CONFETTI = 42;
  var MAX_SPARKS = 14;
  var layer = null;

  function reduced() {
    try {
      return !!(root.matchMedia &&
          root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function ensureLayer() {
    if (layer && layer.parentNode) {
      return layer;
    }
    layer = document.createElement('div');
    layer.className = 'thinka-fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    return layer;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function confetti(opts) {
    if (reduced() || !document.body) {
      return;
    }
    opts = opts || {};
    var count = Math.min(MAX_CONFETTI, opts.count || 36);
    var host = ensureLayer();
    var i;
    for (i = 0; i < count; i++) {
      (function(n) {
        var bit = document.createElement('span');
        bit.className = 'thinka-fx-bit' + (n % 5 === 0 ? ' is-star' : '');
        bit.style.left = rand(4, 96) + '%';
        bit.style.background = COLORS[n % COLORS.length];
        bit.style.setProperty('--dx', rand(-80, 80) + 'px');
        bit.style.setProperty('--rot', rand(-220, 220) + 'deg');
        bit.style.setProperty('--dur', rand(1.1, 1.8) + 's');
        bit.style.animationDelay = rand(0, 0.25) + 's';
        host.appendChild(bit);
        root.setTimeout(function() {
          if (bit.parentNode) {
            bit.parentNode.removeChild(bit);
          }
        }, 2100);
      })(i);
    }
  }

  function burst(x, y, color) {
    if (reduced() || !document.body) {
      return;
    }
    var host = ensureLayer();
    var i;
    var n = MAX_SPARKS;
    for (i = 0; i < n; i++) {
      (function(k) {
        var spark = document.createElement('span');
        var ang = (Math.PI * 2 * k) / n;
        var dist = rand(18, 42);
        spark.className = 'thinka-fx-spark';
        spark.style.left = x + 'px';
        spark.style.top = y + 'px';
        spark.style.background = color || COLORS[k % COLORS.length];
        spark.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
        spark.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
        host.appendChild(spark);
        root.setTimeout(function() {
          if (spark.parentNode) {
            spark.parentNode.removeChild(spark);
          }
        }, 600);
      })(i);
    }
  }

  function burstFromEvent(ev, color) {
    if (!ev) {
      return;
    }
    var x = ev.clientX;
    var y = ev.clientY;
    if (x == null && ev.target && ev.target.getBoundingClientRect) {
      var box = ev.target.getBoundingClientRect();
      x = box.left + box.width / 2;
      y = box.top + box.height / 2;
    }
    burst(x || 0, y || 0, color);
  }

  function shake(el) {
    if (!el || reduced()) {
      return;
    }
    el.classList.remove('thinka-shake');
    void el.offsetWidth;
    el.classList.add('thinka-shake');
    root.setTimeout(function() {
      el.classList.remove('thinka-shake');
    }, 240);
  }

  function paintStars(container, earned) {
    if (!container) {
      return;
    }
    container.textContent = '';
    container.classList.add('thinka-stars');
    var i;
    for (i = 1; i <= 3; i++) {
      var star = document.createElement('span');
      star.className = 'thinka-star' + (i <= earned ? ' is-on' : '');
      star.textContent = '\u2605';
      container.appendChild(star);
    }
  }

  function celebrate(stars) {
    if (stars) {
      confetti({count: 28 + stars * 4});
    }
  }

  root.ThinkaFx = {
    reduced: reduced,
    confetti: confetti,
    burst: burst,
    burstFromEvent: burstFromEvent,
    shake: shake,
    paintStars: paintStars,
    celebrate: celebrate
  };
})(window);
