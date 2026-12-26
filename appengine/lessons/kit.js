/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Shared Grades 4–9 lesson kit. Drag uses a ghost with pointer-events
 * none, rectangle hit-tests, pointer capture, and a click-then-click
 * fallback. Safe on file:// and the class hub.
 */
(function(root) {
  function rectOf(el) {
    return el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
  }

  function hits(rect, x, y) {
    return rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }

  function centre(el) {
    var box = rectOf(el);
    if (!box) {
      return {x: 0, y: 0};
    }
    return {x: box.left + box.width / 2, y: box.top + box.height / 2};
  }

  function enableDrag(item, options) {
    var opts = options || {};
    var zones = opts.zones || [];
    var ghost = null;
    var startX = 0;
    var startY = 0;
    var moved = false;
    var armed = false;

    function zoneList() {
      return typeof zones === 'function' ? zones() : zones;
    }

    function clearGhost() {
      if (ghost && ghost.parentNode) {
        ghost.parentNode.removeChild(ghost);
      }
      ghost = null;
      item.classList.remove('is-dragging');
    }

    function dropAt(x, y) {
      var list = zoneList();
      var i;
      var box;
      for (i = 0; i < list.length; i++) {
        box = rectOf(list[i]);
        if (hits(box, x, y)) {
          if (opts.onDrop) {
            opts.onDrop(item, list[i]);
          }
          return true;
        }
      }
      if (opts.onMiss) {
        opts.onMiss(item);
      }
      return false;
    }

    function onMove(event) {
      var dx = event.clientX - startX;
      var dy = event.clientY - startY;
      if (!moved && (dx * dx + dy * dy) < 64) {
        return;
      }
      moved = true;
      if (!ghost) {
        ghost = item.cloneNode(true);
        ghost.classList.add('kit-ghost');
        ghost.style.position = 'fixed';
        ghost.style.pointerEvents = 'none';
        ghost.style.zIndex = '40';
        ghost.style.width = item.offsetWidth + 'px';
        document.body.appendChild(ghost);
        item.classList.add('is-dragging');
      }
      ghost.style.left = (event.clientX - 24) + 'px';
      ghost.style.top = (event.clientY - 18) + 'px';
      if (opts.onOver) {
        var over = null;
        var list = zoneList();
        var k;
        for (k = 0; k < list.length; k++) {
          if (hits(rectOf(list[k]), event.clientX, event.clientY)) {
            over = list[k];
            break;
          }
        }
        opts.onOver(item, over);
      }
    }

    function onUp(event) {
      item.releasePointerCapture && item.releasePointerCapture(event.pointerId);
      item.removeEventListener('pointermove', onMove);
      item.removeEventListener('pointerup', onUp);
      item.removeEventListener('pointercancel', onUp);
      clearGhost();
      if (opts.onOver) {
        opts.onOver(item, null);
      }
      if (moved) {
        // The browser still fires a click after a drag; handlers can skip it.
        item._kitDragEnd = Date.now();
        dropAt(event.clientX, event.clientY);
        armed = false;
        return;
      }
      armed = !armed;
      item.classList.toggle('is-armed', armed);
      if (opts.onArm) {
        opts.onArm(item, armed);
      }
    }

    item.addEventListener('pointerdown', function(event) {
      if (event.button && event.button !== 0) {
        return;
      }
      startX = event.clientX;
      startY = event.clientY;
      moved = false;
      item.setPointerCapture && item.setPointerCapture(event.pointerId);
      item.addEventListener('pointermove', onMove);
      item.addEventListener('pointerup', onUp);
      item.addEventListener('pointercancel', onUp);
    });

    return {
      dropOn: function(zone) {
        if (opts.onDrop) {
          opts.onDrop(item, zone);
        }
        armed = false;
        item.classList.remove('is-armed');
      },
      armed: function() {
        return armed;
      }
    };
  }

  function bindZones(zones, getArmed) {
    var i;
    for (i = 0; i < zones.length; i++) {
      (function(zone) {
        zone.addEventListener('click', function() {
          var item = getArmed && getArmed();
          if (item && item._kitDrag) {
            item._kitDrag.dropOn(zone);
          }
        });
      })(zones[i]);
    }
  }

  function routeSignal(svg, fromEl, toEl, avoidRect) {
    var a = centre(fromEl);
    var b = centre(toEl);
    var box = svg.getBoundingClientRect();
    var x1 = a.x - box.left;
    var y1 = a.y - box.top;
    var x2 = b.x - box.left;
    var y2 = b.y - box.top;
    var midX = (x1 + x2) / 2;
    var midY = (y1 + y2) / 2;
    if (avoidRect) {
      var ax = avoidRect.left - box.left;
      var ay = avoidRect.top - box.top;
      var aw = avoidRect.width;
      var ah = avoidRect.height;
      if (midX > ax && midX < ax + aw && midY > ay && midY < ay + ah) {
        midY = ay + ah + 18;
      }
    }
    return 'M' + x1 + ' ' + y1 + ' Q' + midX + ' ' + midY + ' ' + x2 + ' ' + y2;
  }

  function layoutGuard(rootEl, limitY) {
    var nodes = (rootEl || document).querySelectorAll('[data-critical]');
    var limit = limitY || 768;
    var i;
    var box;
    var bad = [];
    for (i = 0; i < nodes.length; i++) {
      box = nodes[i].getBoundingClientRect();
      if (box.bottom > limit + 1 || box.top < -1 || box.right > (window.innerWidth + 1)) {
        bad.push(nodes[i]);
        if (root.console && console.warn) {
          console.warn('layout: critical control outside the frame', nodes[i]);
        }
      }
    }
    return bad;
  }

  function hashSeed(text) {
    var h = 2166136261;
    var i;
    var s = String(text || '');
    for (i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function rng(seed) {
    var state = (Number(seed) || 1) >>> 0;
    return function() {
      state |= 0;
      state = state + 0x6D2B79F5 | 0;
      var t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  root.ThinkaKit = {
    enableDrag: enableDrag,
    justDragged: function(item) {
      return !!(item && item._kitDragEnd && Date.now() - item._kitDragEnd < 500);
    },
    bindZones: bindZones,
    routeSignal: routeSignal,
    layoutGuard: layoutGuard,
    hashSeed: hashSeed,
    rng: rng,
    hits: hits,
    rectOf: rectOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
