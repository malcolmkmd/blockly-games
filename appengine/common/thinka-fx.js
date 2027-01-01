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

  function botSvg(id) {
    var safe = String(id || 'thinkaBot').replace(/[^A-Za-z0-9_-]/g, '');
    return '<svg class="thinka-bot" id="' + safe + '" viewBox="0 0 160 190" ' +
      'width="92" height="110" role="img" aria-label="Thinka Bot">' +
      '<g class="thinka-bot-arm thinka-bot-arm-l"><rect x="12" y="78" width="28" height="62" rx="14" fill="#FF8A3D"/></g>' +
      '<g class="thinka-bot-arm thinka-bot-arm-r"><rect x="120" y="78" width="28" height="62" rx="14" fill="#FF8A3D"/></g>' +
      '<rect x="46" y="150" width="24" height="28" rx="10" fill="#1F2937"/>' +
      '<rect x="90" y="150" width="24" height="28" rx="10" fill="#1F2937"/>' +
      '<rect x="38" y="56" width="84" height="100" rx="30" fill="#FF5A1F"/>' +
      '<rect x="52" y="72" width="56" height="50" rx="18" fill="#FFF7ED"/>' +
      '<circle cx="80" cy="128" r="8" fill="#FACC15"/>' +
      '<circle cx="68" cy="94" r="6" fill="#0A1628"/>' +
      '<circle cx="92" cy="94" r="6" fill="#0A1628"/>' +
      '<path d="M68 108 Q80 118 92 108" fill="none" stroke="#0A1628" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="74" y="28" width="12" height="28" rx="6" fill="#1F2937"/>' +
      '<circle cx="80" cy="24" r="10" fill="#FACC15"/>' +
      '</svg>';
  }

  function mountBot(container, id) {
    if (!container) {
      return null;
    }
    container.innerHTML = botSvg(id);
    container.classList.add('thinka-bot-cheer');
    return container.querySelector('.thinka-bot');
  }

  root.ThinkaFx = {
    reduced: reduced,
    confetti: confetti,
    burst: burst,
    burstFromEvent: burstFromEvent,
    shake: shake,
    paintStars: paintStars,
    celebrate: celebrate,
    botSvg: botSvg,
    mountBot: mountBot
  };
})(window);
