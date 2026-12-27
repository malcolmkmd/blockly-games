/**
 * Thinka Tutorial Coach: a live, non-blocking Level 1 guide.
 *
 * A small Thinka Bot strip sits at the top of the code panel ("Step 1 of 3:
 * Tap ...") with progress dots. The next thing to tap gets a pulsing
 * orange/sun ring and a small "Tap here!" pointer. Nothing blocks the page:
 * children keep tapping the real blocks, and the coach moves on as soon as
 * the program matches the step. It works out the step again on every
 * change, so Reset, Clear or removing a block takes the coach back to the
 * right step. After the last step it lights up the green Run button.
 *
 * Offline-first: no network, no images, no dependencies. Works for the
 * Wave 3-4 Phaser games and for the Blockly games.
 *
 *   var coach = ThinkaTutorial.mount({
 *     id: 'trafficboss',
 *     panel: '#tbPanel',             // the coach strip goes at the top of this
 *     before: '#tbPalette',          // optional: insert the strip before this child
 *     active: function() { return levelIdx === 0; },   // show only on Level 1
 *     steps: [
 *       {say: 'Tap “Up-Down road light” below.', target: '[data-add="set_ns"]',
 *        done: function() { ... }},
 *       {say: 'Change 2 to 4.', target: function() { return inputEl; },
 *        badge: 'Type 4', action: 'type', want: '4', done: function() { ... }}
 *     ],
 *     detour: function() { return null || {say: 'Oops! ...', target: el, badge: 'Tap ×'}; },
 *     run: {target: '#tbRunBtn', say: 'Awesome! Now press Run to watch it work!'},
 *     next: {target: '#tbNextBtn', say: 'You did it! Tap Next Level.', place: 'right'},
 *     signature: function() { return JSON.stringify(program); },  // optional
 *     stripClass: 'tt-coach--inset'  // optional extra class on the strip
 *   });
 *   ThinkaTutorial.update();   // after the game changes its program (also polled)
 *   ThinkaTutorial.win();      // when Level 1 passes
 *   ThinkaTutorial.destroy();
 *   ThinkaTutorial.state();    // {active, step, total, won, detour, say, action, want}
 *
 * win() celebrates any program that passes (not only the guided one) and
 * stays won until the program changes: `signature` (or, without it, the
 * steps' done() results) is compared with the one saved at the win.
 *
 * A step target can be a CSS selector, an element, or a function returning
 * an element or a page rect {left, top, width, height} (for Phaser canvas
 * pads and Blockly blocks). say / badge / target / want / drop may all be
 * functions.
 *
 * Drag steps (Blockly): {action: 'drag', target: <block rect>, drop: {x, y}}.
 * `drop` is where the dragged block's top-left corner should land (for a
 * snap, the connection point from ThinkaTutorial.blockly.dropUnder()).
 *
 * `run: false` leaves out the Run step (games that check every move at once,
 * like the Puzzle warm-up).
 *
 * ThinkaTutorial.blockly has helpers that read the workspace through the
 * compiled bundle's window.ThinkaBlocklyBridge (program tree, block / field /
 * flyout rects, connection points, the open field editor).
 */
(function(root) {
  'use strict';

  var doc = root.document;
  var current = null;

  function val(x, self) {
    return typeof x === 'function' ? x.call(self) : x;
  }

  function el(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function find(target, self) {
    var t = val(target, self);
    if (!t) return null;
    if (typeof t === 'string') {
      var list = doc.querySelectorAll(t);
      for (var i = 0; i < list.length; i++) {
        if (visible(list[i])) return list[i];
      }
      return list[0] || null;
    }
    return t;
  }

  function isElement(t) {
    return !!(t && t.nodeType === 1);
  }

  function visible(e) {
    if (!isElement(e) || e.hidden || !e.isConnected) return false;
    var r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  /** Nearest ancestor that scrolls on its own (never the page). */
  function scroller(e) {
    var p = e.parentElement;
    while (p && p !== doc.body && p !== doc.documentElement) {
      var cs = root.getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
      p = p.parentElement;
    }
    return null;
  }

  /** Bring a target into view inside its own scroll box, without moving the page. */
  function reveal(e) {
    var box = scroller(e);
    if (!box) return;
    var r = e.getBoundingClientRect();
    var b = box.getBoundingClientRect();
    if (r.top < b.top + 4) box.scrollTop -= (b.top + 4 - r.top);
    else if (r.bottom > b.bottom - 4) box.scrollTop += (r.bottom - b.bottom + 4);
  }

  /** The part of the target's rect that is actually on screen (clipped by scroll boxes). */
  function shownRect(e) {
    var r = e.getBoundingClientRect();
    var left = r.left, top = r.top, right = r.right, bottom = r.bottom;
    var p = e.parentElement;
    while (p && p !== doc.body && p !== doc.documentElement) {
      var cs = root.getComputedStyle(p);
      if (cs.overflowY !== 'visible' || cs.overflowX !== 'visible') {
        var b = p.getBoundingClientRect();
        left = Math.max(left, b.left); top = Math.max(top, b.top);
        right = Math.min(right, b.right); bottom = Math.min(bottom, b.bottom);
      }
      p = p.parentElement;
    }
    right = Math.min(right, root.innerWidth); bottom = Math.min(bottom, root.innerHeight);
    left = Math.max(left, 0); top = Math.max(top, 0);
    if (right - left < 4 || bottom - top < 4) return null;
    return {left: left, top: top, right: right, bottom: bottom, width: right - left, height: bottom - top};
  }

  function Coach(opts) {
    this.opts = opts || {};
    this.steps = this.opts.steps || [];
    this.won = false;
    this.key = '';
    this.targetEl = null;
    this.total = this.steps.length + (this.opts.run === false ? 0 : 1);
    this.info = {active: false, step: 0, total: this.total, won: false, detour: false, say: '', action: '', want: null};
    this.build();
    var self = this;
    this.onEvent = function() { self.schedule(); };
    this.onResize = function() { self.place(); };
    ['click', 'change', 'input', 'pointerup', 'keyup'].forEach(function(type) {
      doc.addEventListener(type, self.onEvent, false);
    });
    root.addEventListener('resize', this.onResize);
    this.timer = root.setInterval(function() { self.update(); }, this.opts.poll || 400);
    this.update();
  }

  Coach.prototype.build = function() {
    var o = this.opts;
    var strip = el('div', 'tt-coach' + (o.stripClass ? ' ' + o.stripClass : ''));
    strip.setAttribute('role', 'status');
    strip.setAttribute('aria-live', 'polite');
    if (o.id) strip.setAttribute('data-tutorial', o.id);
    strip.hidden = true;
    var bot = el('span', 'tt-coach-bot', '🤖');
    bot.setAttribute('aria-hidden', 'true');
    var body = el('div', 'tt-coach-body');
    this.kickerEl = el('div', 'tt-coach-kicker');
    this.sayEl = el('div', 'tt-coach-say');
    body.appendChild(this.kickerEl);
    body.appendChild(this.sayEl);
    this.dotsEl = el('ol', 'tt-coach-dots');
    this.dotsEl.setAttribute('aria-hidden', 'true');
    strip.appendChild(bot);
    strip.appendChild(body);
    strip.appendChild(this.dotsEl);
    this.strip = strip;

    var panel = find(o.panel);
    var before = o.before ? find(o.before) : null;
    if (panel) {
      if (before && before.parentNode === panel) panel.insertBefore(strip, before);
      else panel.insertBefore(strip, panel.firstChild);
    }

    this.pointer = el('div', 'tt-pointer');
    this.pointer.setAttribute('aria-hidden', 'true');
    this.pointer.hidden = true;
    this.ring = el('div', 'tt-ring');
    this.ring.setAttribute('aria-hidden', 'true');
    this.ring.hidden = true;
    doc.body.appendChild(this.ring);
    doc.body.appendChild(this.pointer);
  };

  Coach.prototype.schedule = function() {
    var self = this;
    if (this.pending) return;
    this.pending = root.setTimeout(function() {
      self.pending = null;
      self.update();
      // Phaser canvases change their state on their own frame; look again shortly.
      root.setTimeout(function() { if (current === self) self.update(); }, 120);
    }, 30);
  };

  Coach.prototype.isActive = function() {
    var a = this.opts.active;
    try { return a ? !!a() : true; } catch (e) { return false; }
  };

  Coach.prototype.sig = function() {
    if (this.opts.signature) {
      try { return String(this.opts.signature()); } catch (e) { return ''; }
    }
    var self = this;
    return this.steps.map(function(s) { return self.done(s) ? 1 : 0; }).join('');
  };

  Coach.prototype.done = function(step) {
    try { return !!step.done.call(step); } catch (e) { return false; }
  };

  /** Work out what the child should do next. */
  Coach.prototype.compute = function() {
    var i;
    var at = this.steps.length;
    for (i = 0; i < this.steps.length; i++) {
      if (!this.done(this.steps[i])) { at = i; break; }
    }
    var detour = null;
    if (this.opts.detour) {
      try { detour = this.opts.detour(); } catch (e) { detour = null; }
    }
    if (this.won && this.sig() !== this.wonSig) this.won = false;
    if (this.won) return {kind: 'win', index: this.steps.length + 1, step: this.opts.next || {}};
    if (detour) {
      return {kind: 'detour', index: at, step: detour};
    }
    if (at < this.steps.length) return {kind: 'step', index: at, step: this.steps[at]};
    if (this.opts.run === false) {
      // No Run button: the game checks the last move itself and calls win().
      var last = this.steps.length - 1;
      return {kind: 'step', index: Math.max(0, last), step: this.steps[last] || {}};
    }
    return {kind: 'run', index: this.steps.length, step: this.opts.run || {}};
  };

  Coach.prototype.update = function() {
    if (current !== this) return;
    var active = this.isActive();
    if (!active) {
      this.won = false;
      this.hide();
      this.info = {active: false, step: 0, total: this.total, won: false, detour: false, say: '', action: '', want: null};
      return;
    }
    var now = this.compute();
    var s = now.step || {};
    var total = this.total;
    var stepNo = Math.min(now.index + 1, total);
    var say = val(s.say, s) || '';
    var badge = val(s.badge, s);
    if (!badge) {
      badge = now.kind === 'run' ? 'Press Run!' : (now.kind === 'win' ? 'Next!' : (now.kind === 'detour' ? 'Tap ×' : 'Tap here!'));
    }
    if (!say) {
      if (now.kind === 'run') say = 'Awesome! Now press Run to watch it work!';
      else if (now.kind === 'win') say = '🎉 You did it! Tap Next Level when you are ready.';
    }
    var kicker = (this.opts.title || 'Level 1 tutorial') + ' · ' +
        (now.kind === 'win' ? 'Done!' : ('Step ' + stepNo + ' of ' + total));
    if (badge === 'Tap here!' && val(s.action, s) === 'drag') badge = 'Drag me!';
    var key = [now.kind, now.index, say, kicker].join('|');
    if (key !== this.key) {
      this.key = key;
      this.kickerEl.textContent = kicker;
      this.sayEl.textContent = say;
      this.strip.className = 'tt-coach' + (this.opts.stripClass ? ' ' + this.opts.stripClass : '') +
          (now.kind === 'detour' ? ' is-detour' : '') +
          (now.kind === 'run' ? ' is-run' : '') + (now.kind === 'win' ? ' is-win' : '');
      this.dotsEl.innerHTML = '';
      for (var d = 0; d < total; d++) {
        var li = el('li');
        if (now.kind === 'win' || d < now.index) li.className = 'done';
        else if (d === now.index) li.className = now.kind === 'detour' ? 'now oops' : 'now';
        this.dotsEl.appendChild(li);
      }
    }
    this.strip.hidden = false;
    // Classic Blockly help pop-ups wait while the coach is guiding Level 1.
    doc.body.classList.add('tt-coach-on');
    this.badgeText = badge;
    this.kind = now.kind;
    this.target = s.target;
    this.stepRef = s;
    this.info = {
      active: true, step: stepNo, total: total, won: this.won, detour: now.kind === 'detour',
      kind: now.kind, say: say,
      action: val(s.action, s) || (now.kind === 'run' ? 'run' : 'tap'),
      want: s.want != null ? val(s.want, s) : null,
      drop: s.drop != null ? val(s.drop, s) : null
    };
    this.place();
  };

  Coach.prototype.clearTarget = function() {
    if (this.targetEl) {
      this.targetEl.classList.remove('tt-target', 'tt-target--run', 'tt-target--oops');
      this.targetEl = null;
    }
  };

  Coach.prototype.hide = function() {
    this.strip.hidden = true;
    doc.body.classList.remove('tt-coach-on');
    this.pointer.hidden = true;
    this.ring.hidden = true;
    this.clearTarget();
    this.key = '';
  };

  /** Ring + pointer badge next to the target, kept fully on screen. */
  Coach.prototype.place = function() {
    if (this.strip.hidden) return;
    var t = find(this.target, this.stepRef);
    var rect = null;
    if (isElement(t)) {
      this.ring.hidden = true;
      if (t !== this.targetEl) {
        this.clearTarget();
        this.targetEl = t;
      }
      t.classList.add('tt-target');
      t.classList.toggle('tt-target--run', this.kind === 'run' || this.kind === 'win');
      t.classList.toggle('tt-target--oops', this.kind === 'detour');
      if (visible(t)) {
        reveal(t);
        rect = shownRect(t);
      }
    } else {
      this.clearTarget();
      if (t && t.width > 0 && t.height > 0) {
        rect = {left: t.left, top: t.top, width: t.width, height: t.height, right: t.left + t.width, bottom: t.top + t.height};
        var rs = this.ring.style;
        rs.left = Math.round(rect.left - 4) + 'px';
        rs.top = Math.round(rect.top - 4) + 'px';
        rs.width = Math.round(rect.width + 8) + 'px';
        rs.height = Math.round(rect.height + 8) + 'px';
        this.ring.hidden = false;
      } else {
        this.ring.hidden = true;
      }
    }
    var p = this.pointer;
    if (!rect) { p.hidden = true; return; }
    if (p.textContent !== this.badgeText) p.textContent = this.badgeText;
    p.className = 'tt-pointer' + (this.kind === 'run' || this.kind === 'win' ? ' is-run' : '') +
        (this.kind === 'detour' ? ' is-oops' : '');
    p.hidden = false;
    var pw = p.offsetWidth, ph = p.offsetHeight;
    var gap = 10;
    // Wide targets: point near the right end and let the badge hang to the right,
    // so the "1 Pick blocks" style labels on the left stay readable.
    var wide = rect.width > 110;
    var cx = wide ? rect.right - Math.min(26, rect.width * 0.2) : rect.left + rect.width / 2;
    var below = rect.top - ph - gap < 4;
    var top = below ? rect.bottom + gap : rect.top - ph - gap;
    top = Math.max(4, Math.min(root.innerHeight - ph - 4, top));
    var left = Math.max(4, Math.min(root.innerWidth - pw - 4, wide ? cx - 20 : cx - pw / 2));
    if (below) p.classList.add('is-below');
    // place: 'right' puts the badge beside the target (arrow pointing left) when it fits.
    if (val(this.stepRef && this.stepRef.place, this.stepRef) === 'right' &&
        rect.right + gap + pw <= root.innerWidth - 4) {
      p.classList.remove('is-below');
      p.classList.add('is-right');
      left = rect.right + gap;
      top = Math.max(4, Math.min(root.innerHeight - ph - 4, rect.top + rect.height / 2 - ph / 2));
    }
    p.style.left = Math.round(left) + 'px';
    p.style.top = Math.round(top) + 'px';
    p.style.setProperty('--tt-arrow-x', Math.round(Math.max(12, Math.min(pw - 12, cx - left))) + 'px');
  };

  Coach.prototype.win = function() {
    if (!this.isActive()) return;
    this.won = true;
    this.wonSig = this.sig();
    this.update();
  };

  Coach.prototype.destroy = function() {
    var self = this;
    ['click', 'change', 'input', 'pointerup', 'keyup'].forEach(function(type) {
      doc.removeEventListener(type, self.onEvent, false);
    });
    root.removeEventListener('resize', this.onResize);
    root.clearInterval(this.timer);
    if (this.pending) root.clearTimeout(this.pending);
    this.clearTarget();
    doc.body.classList.remove('tt-coach-on');
    if (this.unwatch) this.unwatch();
    [this.strip, this.pointer, this.ring].forEach(function(n) {
      if (n && n.parentNode) n.parentNode.removeChild(n);
    });
    if (current === this) current = null;
  };

  /**
   * Helper for "list of blocks" games: compare a program with the expected
   * Level 1 block types and return the first block that is not wanted
   * (wrong type at its place, or extra at the end), or -1.
   */
  function firstExtra(list, types) {
    list = list || [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var type = b && (b.type || b);
      if (i >= types.length || type !== types[i]) {
        // A block that is still missing is fine; a wrong one is not.
        return i;
      }
    }
    return -1;
  }

  /**
   * Put a round step number at the front of each program row ("1", "2", ...).
   * `inner` (optional selector) picks the element inside each row that gets it.
   */
  function numberRows(container, inner) {
    if (!container) return;
    var n = 0;
    Array.prototype.forEach.call(container.children, function(row) {
      if (row.classList.contains('tt-empty') || row.classList.contains('tt-coach')) return;
      n++;
      var host = inner ? (row.querySelector(inner) || row) : row;
      var badge = host.querySelector(':scope > .tt-step-num');
      if (!badge) {
        badge = el('span', 'tt-step-num');
        host.insertBefore(badge, host.firstChild);
      }
      badge.textContent = String(n);
    });
  }

  /* ---------- Blockly helpers (read through window.ThinkaBlocklyBridge) ---------- */

  function bridge() {
    var b = root.ThinkaBlocklyBridge;
    return b && b.program ? b : null;
  }

  function call(name, args) {
    var b = bridge();
    if (!b || typeof b[name] !== 'function') return null;
    try { return b[name].apply(b, args || []); } catch (e) { return null; }
  }

  /** Flatten the program: every block with its stack, index and parent. */
  function flatten(stacks) {
    var out = [];
    function walk(list, parent, inputName, top) {
      (list || []).forEach(function(node, i) {
        out.push({node: node, list: list, index: i, parent: parent, input: inputName || null, top: top});
        var inputs = node.inputs || {};
        Object.keys(inputs).forEach(function(name) { walk(inputs[name], node, name, top); });
      });
    }
    (stacks || []).forEach(function(stack, i) { walk(stack, null, null, i); });
    return out;
  }

  function asRect(r) {
    return r && r.width > 0 && r.height > 0 ?
        {left: r.left, top: r.top, width: r.width, height: r.height} : null;
  }

  var blockly = {
    ready: function() { return !!bridge(); },
    /** Stacks of plain {id, type, fields, inputs} nodes, top to bottom. */
    program: function() { return call('program') || []; },
    /** Every block, flattened: [{node, list, index, parent, input, top}]. */
    blocks: function() { return flatten(blockly.program()); },
    /** All (non-shadow) blocks of a type. */
    ofType: function(type) {
      return blockly.blocks().filter(function(b) { return b.node.type === type && !b.node.shadow; });
    },
    scale: function() { return Number(call('scale')) || 0; },
    blockRect: function(id) { return asRect(call('blockRect', [id])); },
    fieldRect: function(id, name) { return asRect(call('fieldRect', [id, name])); },
    flyoutShown: function() { return !!call('flyoutShown'); },
    flyoutBlockRect: function(type) { return asRect(call('flyoutBlockRect', [type])); },
    /** Where a dragged block's top-left goes to snap under (or inside) a block. */
    dropUnder: function(id, inputName) { return call('connectionPoint', [id, inputName || null]); },
    /** The toolbox category button whose label starts with `name`. */
    category: function(name) {
      var rows = doc.querySelectorAll('.blocklyTreeRow');
      var want = String(name).toLowerCase();
      for (var i = 0; i < rows.length; i++) {
        var text = (rows[i].textContent || '').trim().toLowerCase();
        if (text.indexOf(want) === 0 && visible(rows[i])) return rows[i];
      }
      return null;
    },
    /** The text box of the field editor that is open now, if any. */
    editorInput: function() {
      var list = doc.querySelectorAll('.blocklyWidgetDiv .blocklyHtmlInput');
      for (var i = 0; i < list.length; i++) {
        if (visible(list[i])) return list[i];
      }
      return null;
    },
    /** Is the field editor open over this rect (e.g. a block's number field)? */
    editing: function(rect) {
      var input = blockly.editorInput();
      if (!input || !rect) return false;
      var r = input.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return cx >= rect.left - 6 && cx <= rect.left + rect.width + 6 &&
          cy >= rect.top - 6 && cy <= rect.top + rect.height + 6;
    },
    /** Rect of the main (paper) workspace. */
    workspaceRect: function() {
      var bg = doc.querySelector('.blocklyMainBackground');
      return bg ? asRect(bg.getBoundingClientRect()) : null;
    },
    /** An empty spot in the workspace, to the right of and below the start. */
    emptySpot: function(fx, fy) {
      var r = blockly.workspaceRect();
      if (!r) return null;
      return {x: Math.round(r.left + r.width * (fx == null ? 0.45 : fx)),
        y: Math.round(r.top + r.height * (fy == null ? 0.5 : fy))};
    },
    /**
     * Keep the coach in step with Blockly: workspace changes re-check the
     * step at once, and when the strip shows or hides inside `slot` the
     * workspace is resized to fit what is left.
     */
    watch: function(coach, slot) {
      if (!coach) return;
      var b = bridge();
      var alive = true;
      if (b && b.onChange) {
        b.onChange(function() { if (alive && current === coach) coach.schedule(); });
      }
      var host = typeof slot === 'string' ? doc.querySelector(slot) : slot;
      var ro = null;
      if (host && root.ResizeObserver) {
        ro = new root.ResizeObserver(function() {
          var bb = root.ThinkaBlocklyBridge;
          if (alive && bb && bb.resize) { try { bb.resize(); } catch (e) {} }
        });
        ro.observe(host);
      }
      coach.unwatch = function() {
        alive = false;
        if (ro) ro.disconnect();
      };
    }
  };

  var api = {
    mount: function(opts) {
      if (current) current.destroy();
      if (!doc || !doc.body) return null;
      current = new Coach(opts);
      current.update();
      return current;
    },
    update: function() { if (current) current.update(); },
    win: function() { if (current) current.win(); },
    destroy: function() { if (current) current.destroy(); },
    state: function() { return current ? current.info : {active: false, step: 0, total: 0}; },
    targetElement: function() { return current ? find(current.target, current.stepRef) : null; },
    firstExtra: firstExtra,
    numberRows: numberRows,
    blockly: blockly
  };
  Object.defineProperty(api, 'current', {get: function() { return current; }});
  root.ThinkaTutorial = api;
})(typeof window !== 'undefined' ? window : this);
