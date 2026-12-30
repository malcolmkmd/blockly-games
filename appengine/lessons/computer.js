/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 — Knowing Your Computer. The Workshop.
 * Hands-on explainer, then a 10-round Workshop Hunt on a cut-paper laptop.
 */
(function(root) {
  function cap(band, young, mid, older) {
    if (band === 'senior') {
      return older;
    }
    if (band === 'intermediate') {
      return mid;
    }
    return young;
  }

  function sfx(name) {
    if (root.ThinkaSfx) {
      ThinkaSfx.play(name);
    }
  }

  function bump(ctx, text) {
    ctx.recordAttempt(false);
    ctx.hint(text || 'Try again');
    ctx.setFace('bump');
    sfx('bonk');
    root.setTimeout(function() {
      ctx.setFace('encourage');
    }, 600);
  }

  function okFace(ctx, pose) {
    ctx.setFace(pose || 'cheer');
    sfx('snap');
  }

  var PARTS = [
    {id: 'webcam', young: 'Camera', mid: 'Webcam', job: 'Sees you'},
    {id: 'screen', young: 'Screen', mid: 'Screen', job: 'Shows pictures'},
    {id: 'speaker', young: 'Speaker', mid: 'Speaker', job: 'Plays sound'},
    {id: 'keyboard', young: 'Keys', mid: 'Keyboard', job: 'You press these'},
    {id: 'trackpad', young: 'Pad', mid: 'Trackpad', job: 'Moves the pointer'},
    {id: 'power', young: 'Power', mid: 'Power button', job: 'Wakes the laptop'},
    {id: 'charger', young: 'Charger', mid: 'Charger port', job: 'Charges the battery'},
    {id: 'usb', young: 'USB', mid: 'USB port', job: 'Plug in a mouse or stick'},
    {id: 'jack', young: 'Headphones', mid: 'Headphone jack', job: 'Sound just for you'},
    {id: 'vents', young: 'Vents', mid: 'Vents', job: 'Lets heat out'},
    {id: 'lid', young: 'Lid', mid: 'Lid', job: 'Opens the laptop'}
  ];

  function partById(id) {
    var i;
    for (i = 0; i < PARTS.length; i++) {
      if (PARTS[i].id === id) {
        return PARTS[i];
      }
    }
    return PARTS[1];
  }

  function labelOf(part, band) {
    return band === 'foundation' ? part.young : part.mid;
  }

  // Mini illustrations for the part tiles (48×40 box, cut-paper style:
  // ink outline, one landscape fill). Grade 1 children match the picture,
  // not the word.
  var PART_ART = {
    screen: '<rect x="5" y="4" width="38" height="26" rx="4" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<rect x="10" y="9" width="14" height="4" rx="2" fill="var(--ember)"/><circle cx="34" cy="20" r="4.5" fill="var(--sun)"/>' +
      '<path d="M18 36h12" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>',
    keyboard: '<rect x="3" y="9" width="42" height="24" rx="4" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M9 16h4M16 16h4M23 16h4M30 16h4M37 16h2M9 22h4M16 22h4M23 22h4M30 22h4M37 22h2M14 28h20" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>',
    trackpad: '<rect x="7" y="5" width="34" height="30" rx="5" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M7 26h34M24 26v9" stroke="var(--ink)" stroke-width="2.5"/><circle cx="21" cy="14" r="2.5" fill="var(--ember)"/>',
    webcam: '<circle cx="24" cy="20" r="13" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
      '<circle cx="24" cy="20" r="6.5" fill="var(--ink)" stroke="var(--ember)" stroke-width="2.5"/><circle cx="26.5" cy="17.5" r="2" fill="var(--paper-1)"/>',
    speaker: '<path d="M8 15h7l9-7v24l-9-7H8z" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M30 14c3 3 3 9 0 12M35 10c6 6 6 14 0 20" fill="none" stroke="var(--ember)" stroke-width="3" stroke-linecap="round"/>',
    power: '<circle cx="24" cy="20" r="15" fill="var(--ember)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M18.5 14.5a8 8 0 1 0 11 0M24 10v9" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>',
    charger: '<rect x="6" y="13" width="18" height="16" rx="4" fill="var(--ember-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M24 21h10" stroke="var(--ink)" stroke-width="4"/><rect x="34" y="15" width="9" height="12" rx="2" fill="var(--sun)" stroke="var(--ink)" stroke-width="2.5"/>',
    usb: '<rect x="8" y="12" width="32" height="16" rx="3" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
      '<rect x="14" y="17" width="5" height="5" fill="var(--ink)"/><rect x="29" y="17" width="5" height="5" fill="var(--ink)"/>',
    jack: '<path d="M10 26v-4a14 14 0 0 1 28 0v4" fill="none" stroke="var(--ink)" stroke-width="3.5"/>' +
      '<rect x="6" y="24" width="8" height="11" rx="3" fill="var(--jac)" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<rect x="34" y="24" width="8" height="11" rx="3" fill="var(--jac)" stroke="var(--ink)" stroke-width="2.5"/>',
    vents: '<rect x="6" y="9" width="36" height="22" rx="4" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M13 15v10M20 15v10M27 15v10M34 15v10" stroke="var(--ink-2)" stroke-width="3" stroke-linecap="round"/>',
    lid: '<path d="M10 30L16 6h24l-6 24z" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M4 33h40" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/>'
  };

  function partArt(id, cls) {
    return '<svg class="' + (cls || 'ws-chip-art') + '" viewBox="0 0 48 40" aria-hidden="true">' +
        (PART_ART[id] || PART_ART.screen) + '</svg>';
  }

  // Where each buildable part sits on the open laptop (viewBox units).
  var SLOT_BOX = {
    screen: {x: 196, y: 60, w: 588, h: 234},
    keyboard: {x: 180, y: 330, w: 606, h: 112},
    trackpad: {x: 392, y: 446, w: 196, h: 68}
  };

  /**
   * An empty cut-out where a part goes: a dashed Ember outline with a faint
   * picture of the part, a soft glow, and a bigger invisible hit area so a
   * small hand can miss by a bit (§12.4).
   */
  function slotSvg(id, label) {
    var b = SLOT_BOX[id];
    var pad = id === 'trackpad' ? 34 : 22;
    var gw = Math.min(b.w * 0.5, 220);
    var gh = gw * 40 / 48;
    if (gh > b.h - 12) {
      gh = b.h - 12;
      gw = gh * 48 / 40;
    }
    return '<g class="ws-slot ws-hot" data-part="' + id + '" data-slot="' + id + '" tabindex="0" role="button" aria-label="' + label + ' goes here">' +
      '<rect class="ws-slot-hit" x="' + (b.x - pad) + '" y="' + (b.y - pad / 2) + '" width="' + (b.w + pad * 2) + '" height="' + (b.h + pad) + '" rx="22"/>' +
      '<rect class="ws-slot-glow" x="' + (b.x - 6) + '" y="' + (b.y - 6) + '" width="' + (b.w + 12) + '" height="' + (b.h + 12) + '" rx="16"/>' +
      '<rect class="ws-slot-shape" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" rx="12"/>' +
      '<svg class="ws-slot-ghost" x="' + (b.x + (b.w - gw) / 2) + '" y="' + (b.y + (b.h - gh) / 2) + '" width="' + gw + '" height="' + gh + '" viewBox="0 0 48 40">' +
        (PART_ART[id] || '') + '</svg>' +
    '</g>';
  }

  function laptopSvg(opts) {
    opts = opts || {};
    var lid = opts.lid == null ? 1 : opts.lid;
    var missing = opts.missing || [];
    var snap = opts.snap || '';
    var labels = opts.labels || {};
    var open = Math.max(0.12, Math.min(1, lid));
    var hinge = 318;
    var lidH = 56 + open * 230;
    var lidTop = hinge - lidH;
    var screenY = lidTop + 28;
    var screenH = Math.max(28, lidH - 52);
    var portsOpen = open >= 0.92;
    function has(id) {
      return missing.indexOf(id) === -1;
    }
    function snapCls(id) {
      return id === snap ? ' ws-placed is-snap' : '';
    }
    var screen = has('screen') ?
        '<g class="ws-part' + snapCls('screen') + '" data-part-art="screen">' +
          '<rect class="ws-hot" data-part="screen" x="196" y="' + screenY + '" width="588" height="' + screenH + '" rx="8" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="4"/>' +
          '<g class="ws-screen-art" pointer-events="none">' +
            '<rect x="230" y="' + (screenY + 18) + '" width="160" height="18" rx="6" fill="var(--ember)" opacity="' + (0.25 + open * 0.75) + '"/>' +
            '<rect x="230" y="' + (screenY + 46) + '" width="240" height="12" rx="4" fill="var(--ink-3)" opacity="' + open + '"/>' +
            '<circle cx="690" cy="' + (screenY + Math.min(90, screenH - 24)) + '" r="22" fill="var(--sun)" opacity="' + open + '"/>' +
          '</g>' +
        '</g>' : slotSvg('screen', labels.screen || 'Screen');
    return '<svg class="ws-laptop" viewBox="0 0 1040 620" role="img" aria-label="Laptop">' +
      '<rect x="40" y="548" width="900" height="48" rx="10" fill="var(--paper-3)" stroke="var(--ink)" stroke-width="4"/>' +
      '<g class="ws-lid-group">' +
        '<rect x="168" y="' + lidTop + '" width="644" height="' + lidH + '" rx="18" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="5"/>' +
        '<g class="ws-hot ws-webcam" data-part="webcam">' +
          '<rect x="454" y="' + (lidTop + 4) + '" width="72" height="28" rx="10" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
          '<circle cx="490" cy="' + (lidTop + 18) + '" r="10" fill="var(--ink)" stroke="var(--ember)" stroke-width="3"/>' +
          '<circle cx="494" cy="' + (lidTop + 15) + '" r="3" fill="var(--paper-1)"/>' +
        '</g>' +
        screen +
        '<rect class="ws-hot" data-part="speaker" x="214" y="' + (hinge - 22) + '" width="70" height="10" rx="4" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="2"/>' +
        '<rect class="ws-hot" data-part="speaker" x="696" y="' + (hinge - 22) + '" width="70" height="10" rx="4" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="2"/>' +
      '</g>' +
      '<rect x="120" y="318" width="740" height="214" rx="20" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="5"/>' +
      (has('keyboard') ? '<g class="ws-part' + snapCls('keyboard') + '" data-part-art="keyboard">' + keysHtml() + '</g>' :
        slotSvg('keyboard', labels.keyboard || 'Keys')) +
      (has('trackpad') ? '<g class="ws-part' + snapCls('trackpad') + '" data-part-art="trackpad">' +
        '<rect class="ws-hot" data-part="trackpad" x="392" y="446" width="196" height="68" rx="12" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="4"/></g>' :
        slotSvg('trackpad', labels.trackpad || 'Trackpad')) +
      '<circle class="ws-hot" data-part="power" cx="812" cy="348" r="20" fill="var(--ember)" stroke="var(--ink)" stroke-width="4"/>' +
      '<rect class="ws-hot" data-part="usb" x="118" y="384" width="42" height="20" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
      '<rect class="ws-hot" data-part="usb" x="118" y="412" width="42" height="20" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
      '<circle class="ws-hot" data-part="jack" cx="140" cy="458" r="16" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="4"/>' +
      (portsOpen ? '<g class="ws-hot ws-charger" data-part="charger">' +
        '<rect x="792" y="468" width="52" height="44" rx="8" fill="var(--ember-tint)" stroke="var(--ink)" stroke-width="4"/>' +
        '<rect x="844" y="480" width="62" height="20" rx="5" fill="var(--ember)" stroke="var(--ink)" stroke-width="3"/>' +
        '<rect x="906" y="468" width="34" height="44" rx="8" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
        '<rect x="940" y="478" width="28" height="24" rx="4" fill="var(--sun)" stroke="var(--ink)" stroke-width="3"/>' +
        '<text x="868" y="458" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ink)">Charger</text>' +
      '</g>' : '') +
      '<g class="ws-hot" data-part="vents">' +
        '<rect x="300" y="518" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="326" y="518" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="352" y="518" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="610" y="518" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="636" y="518" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="662" y="518" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
      '</g>' +
      '<path class="ws-hot ws-lid-edge" data-part="lid" d="M168 318 H812" stroke="var(--ink)" stroke-width="10" fill="none"/>' +
      '<path class="ws-signal" d="M300 400 C 360 360, 420 250, 490 180" fill="none" stroke="var(--ember)" stroke-width="5" stroke-linecap="round" opacity="0"/>' +
      '</svg>';
  }

  function keysHtml() {
    var html = '<g class="ws-hot" data-part="keyboard">';
    var row;
    var col;
    var x;
    var y;
    for (row = 0; row < 3; row++) {
      for (col = 0; col < 12; col++) {
        x = 188 + col * 50;
        y = 338 + row * 27;
        html += '<rect x="' + x + '" y="' + y + '" width="42" height="21" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2"/>';
      }
    }
    html += '<rect x="338" y="420" width="304" height="16" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2"/>';
    html += '</g>';
    return html;
  }

  function stageHtml(inner, side) {
    return '<div class="ws-stage">' +
      '<aside class="ws-side ws-side--bot">' + (side && side.bot ? side.bot : '') +
        (side && side.prompt ? '<p class="ws-prompt">' + side.prompt + '</p>' : '') +
      '</aside>' +
      '<div class="ws-bench">' + inner + '</div>' +
      '<aside class="ws-side ws-side--tools"' + (side && side.tools ? '' : ' hidden') + '>' +
        (side && side.tools ? side.tools : '') + '</aside>' +
    '</div>';
  }

  function bindHot(scope, onPart) {
    scope.querySelectorAll('.ws-hot').forEach(function(node) {
      node.addEventListener('click', function(ev) {
        ev.preventDefault();
        onPart(node.getAttribute('data-part'), node);
      });
    });
  }

  function markHot(scope, part, cls) {
    scope.querySelectorAll('.ws-hot').forEach(function(node) {
      node.classList.remove('is-hit', 'is-miss', 'is-want');
    });
    if (!part) {
      return;
    }
    scope.querySelectorAll('.ws-hot[data-part="' + part + '"]').forEach(function(node) {
      node.classList.add(cls);
    });
  }

  /**
   * Forgiving drop target: the candidate whose box (grown by a margin, so
   * a near miss still counts) contains the point, nearest first, smaller
   * targets winning a tie. Returns the element or null.
   */
  function targetAt(list, x, y) {
    var best = null;
    var bestDist = Infinity;
    var bestArea = Infinity;
    Array.prototype.forEach.call(list || [], function(el) {
      var box = el.querySelector && el.querySelector('.ws-slot-shape');
      var r = (box || el).getBoundingClientRect();
      if (!r.width || !r.height) {
        return;
      }
      var pad = Math.max(28, Math.min(r.width, r.height) * 0.35);
      if (x < r.left - pad || x > r.right + pad || y < r.top - pad || y > r.bottom + pad) {
        return;
      }
      var dx = Math.max(r.left - x, 0, x - r.right);
      var dy = Math.max(r.top - y, 0, y - r.bottom);
      var dist = Math.sqrt(dx * dx + dy * dy);
      var area = r.width * r.height;
      if (dist < bestDist - 0.5 || (Math.abs(dist - bestDist) <= 0.5 && area < bestArea)) {
        best = el;
        bestDist = dist;
        bestArea = area;
      }
    });
    return best;
  }

  /**
   * Drag a part tile, or tap it. A press only becomes a drag after the
   * pointer moves 8px, so a tap stays a normal click (no preventDefault on
   * pointerdown). While dragging, a ghost copy follows the pointer with
   * pointer-events off, so the drop point is measured on the laptop, not
   * on the tile. opts: targets() → candidates, onStart(id), onOver(el),
   * onDrop(id, el, chip).
   */
  function enableDrag(scope, opts) {
    var drag = null;
    var THRESHOLD = 8;
    function clear() {
      if (drag && drag.ghost && drag.ghost.parentNode) {
        drag.ghost.parentNode.removeChild(drag.ghost);
      }
      if (drag && drag.chip) {
        drag.chip.classList.remove('is-lifted');
      }
    }
    function down(ev) {
      var chip = ev.target.closest && ev.target.closest('.ws-chip');
      if (!chip || chip.disabled || (ev.button != null && ev.button > 0)) {
        return;
      }
      drag = {id: chip.getAttribute('data-part'), chip: chip, pid: ev.pointerId,
        x0: ev.clientX, y0: ev.clientY, moving: false, ghost: null, over: null};
      if (opts.onStart) {
        opts.onStart(drag.id, chip);
      }
    }
    function move(ev) {
      if (!drag || ev.pointerId !== drag.pid) {
        return;
      }
      var dx = ev.clientX - drag.x0;
      var dy = ev.clientY - drag.y0;
      if (!drag.moving) {
        if (Math.sqrt(dx * dx + dy * dy) < THRESHOLD) {
          return;
        }
        var r = drag.chip.getBoundingClientRect();
        drag.moving = true;
        drag.ox = drag.x0 - r.left;
        drag.oy = drag.y0 - r.top;
        drag.ghost = drag.chip.cloneNode(true);
        drag.ghost.removeAttribute('id');
        drag.ghost.className += ' ws-chip-ghost';
        drag.ghost.setAttribute('aria-hidden', 'true');
        drag.ghost.style.width = r.width + 'px';
        drag.ghost.style.height = r.height + 'px';
        document.body.appendChild(drag.ghost);
        drag.chip.classList.add('is-lifted');
        try {
          drag.chip.setPointerCapture(ev.pointerId);
        } catch (e) {
          // Synthetic pointers: scope listeners still see the moves.
        }
      }
      ev.preventDefault();
      drag.ghost.style.transform = 'translate(' + (ev.clientX - drag.ox) + 'px,' + (ev.clientY - drag.oy) + 'px) rotate(-3deg)';
      var over = targetAt(opts.targets(), ev.clientX, ev.clientY);
      if (over !== drag.over) {
        drag.over = over;
        if (opts.onOver) {
          opts.onOver(over, drag.id);
        }
      }
    }
    function up(ev) {
      if (!drag || ev.pointerId !== drag.pid) {
        return;
      }
      var d = drag;
      if (!d.moving) {
        drag = null;
        return;
      }
      clear();
      drag = null;
      d.chip.setAttribute('data-dragged', String(Date.now()));
      if (opts.onOver) {
        opts.onOver(null, d.id);
      }
      if (ev.type === 'pointercancel') {
        return;
      }
      opts.onDrop(d.id, targetAt(opts.targets(), ev.clientX, ev.clientY), d.chip);
    }
    // A finished drag must not also count as a tap on the tile.
    function swallow(ev) {
      var chip = ev.target.closest && ev.target.closest('.ws-chip');
      var at = chip && Number(chip.getAttribute('data-dragged'));
      if (at && Date.now() - at < 500) {
        chip.removeAttribute('data-dragged');
        ev.stopPropagation();
        ev.preventDefault();
      }
    }
    scope.addEventListener('pointerdown', down);
    scope.addEventListener('pointermove', move);
    scope.addEventListener('pointerup', up);
    scope.addEventListener('pointercancel', up);
    scope.addEventListener('click', swallow, true);
    function remove() {
      clear();
      drag = null;
      scope.removeEventListener('pointerdown', down);
      scope.removeEventListener('pointermove', move);
      scope.removeEventListener('pointerup', up);
      scope.removeEventListener('pointercancel', up);
      scope.removeEventListener('click', swallow, true);
    }
    // The lesson root lives across scenes: drop these listeners with the scene.
    if (opts.ctx && opts.ctx.onCleanup) {
      opts.ctx.onCleanup(remove);
    }
    return {remove: remove};
  }

  /**
   * The "do this" hint for Grade 1: a dashed Ember path from the tile to its
   * slot, a ring on the slot, and a paper hand that slides along it.
   * Shown until the child's first move. Transform and opacity only.
   */
  var HAND_SVG = '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M27 9a5 5 0 0 1 10 0v19l4-1a5 5 0 0 1 6 4l3-.5a5 5 0 0 1 6 5V45c0 9-6 15-15 15H36c-6 0-10-3-13-8L13 38a5 5 0 0 1 8-6l6 6z" ' +
        'fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M37 28v8M47 31v6M56 35v4" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<rect x="27" y="56" width="26" height="6" rx="3" fill="var(--sun)" stroke="var(--ink)" stroke-width="2.5"/></svg>';

  function showGuide(stage, fromEl, toEl) {
    var old = stage.querySelector('.ws-guide');
    if (old) {
      old.parentNode.removeChild(old);
    }
    if (!fromEl || !toEl) {
      return null;
    }
    var host = stage.getBoundingClientRect();
    var a = fromEl.getBoundingClientRect();
    var shape = toEl.querySelector('.ws-slot-shape') || toEl;
    var b = shape.getBoundingClientRect();
    // The hand starts on the tile's picture; the path leaves the tile's
    // edge and curves down into the middle of the slot.
    var hx = Math.round(a.left + Math.min(48, a.width / 2) - host.left);
    var x0 = Math.round(a.left - 8 - host.left);
    var y0 = Math.round(a.top + a.height / 2 - host.top);
    var x1 = Math.round(b.left + b.width / 2 - host.left);
    var y1 = Math.round(b.top + b.height / 2 - host.top);
    var cx = Math.round(x1 + (x0 - x1) * 0.2);
    var cy = y0;
    var guide = document.createElement('div');
    guide.className = 'ws-guide';
    guide.setAttribute('aria-hidden', 'true');
    guide.setAttribute('data-from', fromEl.getAttribute('data-part') || '');
    guide.setAttribute('data-to', toEl.getAttribute('data-slot') || '');
    guide.innerHTML = '<svg class="ws-guide-path" width="' + Math.round(host.width) + '" height="' + Math.round(host.height) + '">' +
        '<path d="M' + x0 + ' ' + y0 + ' Q ' + cx + ' ' + cy + ' ' + x1 + ' ' + y1 + '"/>' +
        '<circle class="ws-guide-ring" cx="' + x1 + '" cy="' + y1 + '" r="30"/></svg>' +
        '<div class="ws-guide-hand">' + HAND_SVG + '</div>';
    var hand = guide.querySelector('.ws-guide-hand');
    // The fingertip is at (30, 4) in the 64px hand.
    hand.style.setProperty('--x0', (hx - 30) + 'px');
    hand.style.setProperty('--y0', (y0 - 4) + 'px');
    hand.style.setProperty('--x1', (x1 - 30) + 'px');
    hand.style.setProperty('--y1', (y1 - 4) + 'px');
    stage.appendChild(guide);
    return guide;
  }

  function huntTray(item, band, index, total) {
    var part = partById(item.part);
    var html = '';
    var i;
    if (band !== 'foundation') {
      html += '<p class="ws-tray-kicker">Round ' + (index + 1) + ' of ' + total + '</p>';
      html += '<div class="ws-progress" aria-hidden="true">';
      for (i = 0; i < total; i++) {
        html += '<span class="ws-pip' + (i < index ? ' is-done' : (i === index ? ' is-now' : '')) + '"></span>';
      }
      html += '</div>';
    }
    if (item.type === 'label' || item.type === 'match') {
      html += chipsHtml([item.part, item.part === 'screen' ? 'keyboard' : 'screen'], band);
    } else if (band !== 'foundation') {
      html += '<div class="ws-hint-card"><span class="ws-hint-job">' +
          part.mid + '</span>' +
          '<span class="ws-hint-do">' + part.job + '</span></div>';
      html += '<p class="ws-tray-help">Tap the glowing part on the laptop.</p>';
    }
    return html;
  }

  function chipsHtml(ids, band) {
    var html = '<div class="ws-chips">';
    ids.forEach(function(id) {
      var part = partById(id);
      html += '<button type="button" class="ws-chip tk-btn" data-part="' + id + '" aria-label="' + labelOf(part, band) + '">' +
          '<span class="ws-chip-icon">' + partArt(id) + '</span>' +
          '<span class="ws-chip-label">' + labelOf(part, band) + '</span></button>';
    });
    return html + '</div>';
  }

  function scenes(band) {
    var list = svgScenes(band);
    var phaser = root.ThinkaComputerExplainerPhaser;
    // The Week 1 explainer is drawn with Phaser 3 on the Thinka art desk.
    // If Phaser cannot start, each scene falls back to its SVG version.
    if (phaser && phaser.available()) {
      return list.map(function(scene) {
        return {
          id: scene.id,
          caption: scene.caption,
          setup: function(ctx) {
            phaser.setupScene(ctx, {
              id: scene.id,
              band: band,
              fallback: function() {
                scene.setup(ctx);
              }
            });
          }
        };
      });
    }
    return list;
  }

  function svgScenes(band) {
    var list = [
      {
        id: 'wake',
        caption: cap(band, 'Tap Thinka Bot', 'Wake Thinka Bot', 'Tap the sleeping bot to open the workshop.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stageHtml(
              laptopSvg({lid: 0.42}),
              {
                bot: '<button type="button" class="ws-wake" id="xpWake">' + ctx.robot() + '</button>',
                prompt: cap(band, 'Tap me', 'The laptop is asleep.', 'Tap the bot to wake the laptop.')
              });
          ctx.setFace('asleep');
          ctx.root.querySelector('#xpWake').onclick = function() {
            ctx.setFace('wave');
            sfx('tap');
            ctx.recordAttempt(true);
            ctx.done();
          };
        }
      },
      {
        id: 'build',
        caption: cap(band, 'Build it', 'Drag the parts onto the laptop', 'Drop each piece on its matching shape.'),
        setup: function(ctx) {
          var need = band === 'foundation' ? ['screen', 'keyboard'] : ['screen', 'keyboard', 'trackpad'];
          var labels = {};
          var placed = {};
          var selected = '';
          var moved = false;
          need.forEach(function(id) {
            labels[id] = labelOf(partById(id), band);
          });
          function missing() {
            return need.filter(function(id) { return !placed[id]; });
          }
          ctx.root.innerHTML = stageHtml(
              laptopSvg({lid: 1, missing: need, labels: labels}),
              {
                bot: ctx.robot(),
                prompt: cap(band, 'Drag a part', 'Drag each piece onto the laptop.', 'Match screen, keys and trackpad.'),
                tools: chipsHtml(need, band)
              });
          ctx.root.setAttribute('data-build', 'start');
          ctx.setFace('point');
          var stage = ctx.root.querySelector('.ws-stage');
          var bench = ctx.root.querySelector('.ws-bench');

          function slots() {
            return ctx.root.querySelectorAll('.ws-slot');
          }

          function slotFor(id) {
            return ctx.root.querySelector('.ws-slot[data-slot="' + id + '"]');
          }

          function chipFor(id) {
            return ctx.root.querySelector('.ws-chip[data-part="' + id + '"]');
          }

          function paintGuide() {
            if (moved) {
              return;
            }
            var next = missing()[0];
            showGuide(stage, chipFor(next), slotFor(next));
          }

          function firstMove() {
            if (moved) {
              return;
            }
            moved = true;
            ctx.root.setAttribute('data-build', 'moved');
            var guide = stage.querySelector('.ws-guide');
            if (guide) {
              guide.parentNode.removeChild(guide);
            }
          }

          function markReady() {
            Array.prototype.forEach.call(slots(), function(slot) {
              slot.classList.toggle('is-ready', !!selected && slot.getAttribute('data-slot') === selected);
            });
            ctx.root.querySelectorAll('.ws-chip').forEach(function(chip) {
              chip.classList.toggle('is-pick', chip.getAttribute('data-part') === selected);
              chip.setAttribute('aria-pressed', chip.getAttribute('data-part') === selected ? 'true' : 'false');
            });
          }

          function nudge(id) {
            var slot = slotFor(id);
            if (!slot) {
              return;
            }
            slot.classList.remove('is-nudge');
            void slot.getBoundingClientRect();
            slot.classList.add('is-nudge');
          }

          function place(id, slot) {
            var target = slot && slot.getAttribute('data-slot');
            if (!id || placed[id]) {
              return;
            }
            if (!target) {
              // Dropped on the bench, not near a spot: show where, no penalty.
              ctx.hint(cap(band, 'Here!', 'Drop it on the glowing spot.', 'Drop it on its matching shape.'));
              nudge(id);
              return;
            }
            if (target !== id) {
              bump(ctx, cap(band, 'Try again', 'That spot is for another part.', 'Each piece has its own shape.'));
              nudge(id);
              return;
            }
            placed[id] = true;
            selected = '';
            bench.innerHTML = laptopSvg({lid: 1, missing: missing(), labels: labels, snap: id});
            var chip = chipFor(id);
            if (chip) {
              chip.classList.add('is-on');
              chip.classList.remove('is-pick');
              chip.disabled = true;
            }
            markReady();
            ctx.root.setAttribute('data-placed', need.filter(function(p) { return placed[p]; }).join(','));
            ctx.recordAttempt(true);
            okFace(ctx, 'point');
            if (!missing().length) {
              ctx.root.setAttribute('data-build', 'done');
              ctx.done();
            }
          }

          enableDrag(ctx.root, {
            ctx: ctx,
            targets: slots,
            onStart: function() {
              firstMove();
            },
            onOver: function(over, id) {
              Array.prototype.forEach.call(slots(), function(slot) {
                slot.classList.toggle('is-over', slot === over);
                slot.classList.toggle('is-match', slot === over && slot.getAttribute('data-slot') === id);
              });
            },
            onDrop: function(id, slot) {
              place(id, slot);
            }
          });

          ctx.root.querySelectorAll('.ws-chip').forEach(function(chip) {
            chip.onclick = function() {
              firstMove();
              var id = chip.getAttribute('data-part');
              selected = selected === id ? '' : id;
              markReady();
              sfx('tap');
            };
          });

          // Tap a tile, then tap the laptop. The spot itself, or near it.
          function tapBench(ev) {
            var slot = ev.target.closest && ev.target.closest('.ws-slot');
            if (!slot && ev.clientX) {
              slot = targetAt(slots(), ev.clientX, ev.clientY);
            }
            firstMove();
            if (!selected) {
              if (slot) {
                // Which tile? Pulse the one that fits this spot.
                var chip = chipFor(slot.getAttribute('data-slot'));
                if (chip) {
                  chip.classList.remove('is-nudge');
                  void chip.offsetWidth;
                  chip.classList.add('is-nudge');
                }
              }
              return;
            }
            place(selected, slot);
          }
          bench.addEventListener('click', tapBench);
          bench.addEventListener('keydown', function(ev) {
            if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest && ev.target.closest('.ws-slot')) {
              ev.preventDefault();
              tapBench(ev);
            }
          });

          root.requestAnimationFrame(function() {
            root.requestAnimationFrame(paintGuide);
          });
          function onResize() {
            if (!moved) {
              paintGuide();
            }
          }
          root.addEventListener('resize', onResize);
          ctx.onCleanup(function() {
            root.removeEventListener('resize', onResize);
          });
        }
      },
      {
        id: 'which',
        caption: cap(band, 'Which part?', 'Tap the part Thinka Bot names', 'Match the named part on the laptop.'),
        setup: function(ctx) {
          var ask = band === 'senior' ? 'keyboard' : 'screen';
          var part = partById(ask);
          ctx.root.innerHTML = stageHtml(
              laptopSvg({lid: 1}),
              {
                bot: ctx.robot(),
                prompt: cap(band, 'Tap the ' + part.young, 'Tap the ' + part.mid, 'Thinka Bot needs the ' + part.mid + '.')
              });
          ctx.setFace('point');
          markHot(ctx.root, '', '');
          bindHot(ctx.root, function(id) {
            var ok = id === ask;
            ctx.recordAttempt(ok);
            if (!ok) {
              markHot(ctx.root, id, 'is-miss');
              bump(ctx, cap(band, 'Try again', 'Try the part Thinka Bot named.', 'That is not the part.'));
              return;
            }
            markHot(ctx.root, id, 'is-hit');
            okFace(ctx, 'cheer');
            ctx.done();
          });
        }
      },
      {
        id: 'care',
        caption: cap(band, 'Gentle', 'Sort the care cards', 'Two hands carry. Juice stays away.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stageHtml(
              '<div class="ws-care-row">' +
                '<button type="button" class="ws-care-card is-good" id="wsCareGood"><span>🙌</span><strong>' +
                  cap(band, 'Two hands', 'Two hands carry', 'Carry with two hands') + '</strong></button>' +
                '<button type="button" class="ws-care-card is-bad" id="wsCareBad"><span>🧃</span><strong>' +
                  cap(band, 'Juice', 'Juice beside it', 'A drink next to the laptop') + '</strong></button>' +
              '</div>' + laptopSvg({lid: 1}),
              {bot: ctx.robot(), prompt: cap(band, 'Pick the kind one', 'Tap the safe card.', 'Choose the safe habit.')});
          ctx.setFace('think');
          ctx.root.querySelector('#wsCareGood').onclick = function() {
            ctx.recordAttempt(true);
            okFace(ctx, 'encourage');
            ctx.done();
          };
          ctx.root.querySelector('#wsCareBad').onclick = function() {
            bump(ctx, cap(band, 'Try again', 'Keep drinks away.', 'A spill can stop the laptop.'));
          };
        }
      },
      {
        id: 'lid',
        caption: cap(band, 'Open slowly', 'Open the lid slowly', 'Drag the lid up slowly.'),
        setup: function(ctx) {
          var last = 0;
          var lastT = Date.now();
          ctx.root.innerHTML = stageHtml(
              '<div class="ws-lid-play">' + laptopSvg({lid: 0.18}) +
              '<label class="ws-lid">Lid <input id="wsLid" type="range" min="0" max="100" value="18"></label></div>',
              {bot: ctx.robot(), prompt: cap(band, 'Slow', 'Slide the lid open slowly.', 'Open it wide, nice and slowly.')});
          ctx.setFace('idle');
          function onLid(ev) {
            var value = Number(ev.target.value);
            var now = Date.now();
            var speed = Math.abs(value - last) / Math.max(16, now - lastT);
            var play = ctx.root.querySelector('.ws-lid-play');
            last = value;
            lastT = now;
            play.innerHTML = laptopSvg({lid: value / 100}) +
                '<label class="ws-lid">Lid <input id="wsLid" type="range" min="0" max="100" value="' + value + '"></label>';
            ctx.root.querySelector('#wsLid').oninput = onLid;
            if (speed > 0.35 && !ctx.fast) {
              bump(ctx, cap(band, 'Slow', 'Too fast. Try slowly.', 'A fast lid makes Thinka Bot wobble.'));
              return;
            }
            if (value >= 90) {
              ctx.recordAttempt(true);
              okFace(ctx, 'proud');
              if (band === 'foundation') {
                ctx.finish();
              } else {
                ctx.done();
              }
            }
          }
          ctx.root.querySelector('#wsLid').oninput = onLid;
        }
      }
    ];
    if (band !== 'foundation') {
      list.push({
        id: 'signal',
        caption: cap(band, 'Signal', 'Press a key and follow the signal', 'Press a key. Watch it reach the screen.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stageHtml(
              laptopSvg({lid: 1}),
              {bot: ctx.robot(), prompt: cap(band, 'Press a key', 'Press any key on the real keyboard.', 'Keys in, computer thinks, screen shows it.')});
          ctx.setFace('point');
          function go() {
            var path = ctx.root.querySelector('.ws-signal');
            if (path) {
              path.style.opacity = '1';
              path.classList.add('is-run');
            }
            markHot(ctx.root, 'keyboard', 'is-hit');
            sfx('whoosh');
            ctx.recordAttempt(true);
            root.setTimeout(function() {
              markHot(ctx.root, 'screen', 'is-hit');
              okFace(ctx, 'cheer');
              ctx.finish();
            }, ctx.fast ? 40 : 700);
            root.removeEventListener('keydown', go);
          }
          root.addEventListener('keydown', go);
          ctx.onCleanup(function() {
            root.removeEventListener('keydown', go);
          });
          bindHot(ctx.root, function(id) {
            if (id === 'keyboard') {
              go();
            }
          });
        }
      });
    }
    return list;
  }

  function huntBank(band) {
    if (band === 'senior') {
      return [
        {type: 'tap', part: 'screen', prompt: 'Tap the part that shows the picture.'},
        {type: 'label', part: 'keyboard', prompt: 'Drag the Keyboard label onto the keys.'},
        {type: 'point', part: 'trackpad', prompt: 'Thinka Bot points. Tap that part.'},
        {type: 'port', part: 'charger', prompt: 'Find where the charger plugs in.'},
        {type: 'care', part: 'vents', prompt: 'A cloth is covering the vents. Tap the blocked part.'},
        {type: 'function', part: 'usb', prompt: 'Where do you plug in a mouse stick?'},
        {type: 'sort', part: 'keyboard', prompt: 'Tap a part you use to tell the computer something.'},
        {type: 'signal', part: 'screen', prompt: 'Press a key, then tap where the picture appears.'},
        {type: 'match', part: 'webcam', prompt: 'Drag Webcam onto the camera.'},
        {type: 'practice', part: 'power', prompt: 'Safe stop: tap Power after you save.'}
      ];
    }
    if (band === 'intermediate') {
      return [
        {type: 'tap', part: 'screen', prompt: 'Tap the screen.'},
        {type: 'label', part: 'keyboard', prompt: 'Drag Keyboard onto the keys.'},
        {type: 'point', part: 'trackpad', prompt: 'Tap the part Thinka Bot points at.'},
        {type: 'port', part: 'usb', prompt: 'Find a USB port, the flat plug hole.'},
        {type: 'care', part: 'jack', prompt: 'Tap where the headphones plug in.'},
        {type: 'function', part: 'speaker', prompt: 'Which part plays the sound?'},
        {type: 'sort', part: 'screen', prompt: 'Tap a part that shows you something.'},
        {type: 'signal', part: 'screen', prompt: 'Press a key, then tap the screen.'},
        {type: 'match', part: 'charger', prompt: 'Drag Charger onto the power port.'},
        {type: 'practice', part: 'power', prompt: 'Tap Power to finish the hunt.'}
      ];
    }
    return [
      {type: 'tap', part: 'screen', prompt: 'Tap the screen'},
      {type: 'label', part: 'keyboard', prompt: 'Put Keys on the laptop'},
      {type: 'point', part: 'trackpad', prompt: 'Tap the pad'},
      {type: 'port', part: 'charger', prompt: 'Find the charger'},
      {type: 'care', part: 'lid', prompt: 'Tap the lid'},
      {type: 'function', part: 'webcam', prompt: 'Which part sees you?'},
      {type: 'sort', part: 'keyboard', prompt: 'You press these'},
      {type: 'signal', part: 'screen', prompt: 'Press a key, then tap the picture'},
      {type: 'match', part: 'power', prompt: 'Put Power on the button'},
      {type: 'practice', part: 'trackpad', prompt: 'Tap the pad, then you can finish'}
    ];
  }

  function exercise(band) {
    var rounds = huntBank(band);
    var phaser = root.ThinkaComputerPhaser;
    // Grades 1-3: the Workshop Hunt is drawn with Phaser 3 on the classroom
    // desk (lessons/computer-phaser.js). If Phaser cannot start, each round
    // falls back to the DOM/SVG hunt below with its own prompt.
    if (band === 'foundation' && phaser && phaser.available()) {
      return phaser.ROUNDS.map(function(item, index) {
        var legacy = rounds[index] || rounds[rounds.length - 1];
        return {
          id: 'hunt' + (index + 1),
          caption: item.prompt,
          setup: function(ctx) {
            phaser.setupRound(ctx, item, index, phaser.ROUNDS.length, function() {
              var caption = root.document && root.document.getElementById('xpCaption');
              if (caption) {
                caption.textContent = legacy.prompt;
              }
              setupHunt(ctx, band, legacy, index, rounds.length);
            });
          }
        };
      });
    }
    return rounds.map(function(item, index) {
      return {
        id: 'hunt' + (index + 1),
        caption: cap(band, item.prompt, item.prompt, item.prompt),
        setup: function(ctx) {
          setupHunt(ctx, band, item, index, rounds.length);
        }
      };
    });
  }

  function setupHunt(ctx, band, item, index, total) {
    var part = partById(item.part);
    var tools = huntTray(item, band, index, total);
    var first = true;
    ctx.root.innerHTML = stageHtml(
        laptopSvg({lid: 1}),
        {
          bot: ctx.robot(),
          prompt: item.prompt + (band === 'foundation' ? '' : ('<span class="ws-round tk-small">Round ' + (index + 1) +
              ' of ' + total + '</span>')),
          tools: tools
        });
    ctx.root.setAttribute('data-round-type', item.type);
    ctx.root.setAttribute('data-answer', item.part);
    ctx.setFace(item.type === 'point' ? 'point' : 'think');
    markHot(ctx.root, item.part, 'is-want');
    ctx.root.querySelectorAll('.ws-hot[data-part="' + item.part + '"]').forEach(function(node) {
      node.classList.add('is-target');
    });

    function succeed() {
      markHot(ctx.root, item.part, 'is-hit');
      ctx.recordAttempt(true, {partsCorrectFirstTry: first ? 1 : 0, roundType: item.type});
      okFace(ctx, index >= total - 1 ? 'proud' : 'cheer');
      if (index >= total - 1) {
        if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
          ThinkaPlayer.finishExercise();
        }
        return;
      }
      ctx.done();
    }

    function fail(id) {
      first = false;
      markHot(ctx.root, id, 'is-miss');
      bump(ctx, cap(band, 'Try again', 'Try again', 'Look at the job, then the part.'));
    }

    if (item.type === 'label' || item.type === 'match') {
      var selected = '';
      var hots = function() {
        return ctx.root.querySelectorAll('.ws-laptop .ws-hot');
      };
      enableDrag(ctx.root, {
        ctx: ctx,
        targets: hots,
        onOver: function(over) {
          Array.prototype.forEach.call(hots(), function(node) {
            node.classList.toggle('is-over', !!over && node.getAttribute('data-part') === over.getAttribute('data-part'));
          });
        },
        onDrop: function(id, hot) {
          if (!hot) {
            ctx.hint(cap(band, 'On the laptop', 'Drop it on the laptop.', 'Drop the label on the part.'));
            return;
          }
          if (id === item.part && hot.getAttribute('data-part') === item.part) {
            succeed();
            return;
          }
          fail(hot.getAttribute('data-part'));
        }
      });
      ctx.root.querySelectorAll('.ws-chip').forEach(function(chip) {
        chip.onclick = function() {
          selected = chip.getAttribute('data-part');
          ctx.root.querySelectorAll('.ws-chip').forEach(function(other) {
            other.classList.toggle('is-pick', other === chip);
            other.setAttribute('aria-pressed', other === chip ? 'true' : 'false');
          });
          sfx('tap');
        };
      });
      bindHot(ctx.root, function(id) {
        if (selected === item.part && id === item.part) {
          succeed();
          return;
        }
        if (selected) {
          fail(id);
        }
      });
      return;
    }

    if (item.type === 'signal') {
      var armed = false;
      function arm() {
        armed = true;
        var path = ctx.root.querySelector('.ws-signal');
        if (path) {
          path.style.opacity = '1';
        }
        markHot(ctx.root, 'keyboard', 'is-want');
        sfx('whoosh');
        root.removeEventListener('keydown', arm);
      }
      root.addEventListener('keydown', arm);
      ctx.onCleanup(function() {
        root.removeEventListener('keydown', arm);
      });
      bindHot(ctx.root, function(id) {
        if (!armed && id === 'keyboard') {
          arm();
          return;
        }
        if (armed && id === item.part) {
          succeed();
          return;
        }
        fail(id);
      });
      return;
    }

    bindHot(ctx.root, function(id) {
      if (id === item.part) {
        succeed();
        return;
      }
      fail(id);
    });
  }

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.computer = {
    id: 'computer',
    scenes: scenes,
    exercise: exercise
  };
  root.ThinkaComputer = {scenes: scenes, exercise: exercise, laptopSvg: laptopSvg};
})(typeof window !== 'undefined' ? window : globalThis);
