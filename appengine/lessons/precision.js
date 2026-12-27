/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 2 Firefly Veld for Grades 4–9, module `precision`.
 *
 * Arcade Crew (Gr 4–6): Gesture Gym, then three Pixel Forge blueprints
 * with a click par, then pick a world theme and forge a hero.
 * Studio Crew (Gr 7–9): Selection Mastery on Signal OS, then a ten-task
 * Desk Speedrun with splits and a personal-best ghost, then set up the
 * project folder, pick a world and draw the hero in the sprite editor.
 *
 * No stops: every scene moves on 600 ms after success. Choices never
 * count as wrong attempts. Mistakes are purple.
 */
(function(root) {
  var run = null;
  var B = function() { return root.PrecisionBank; };
  var ART = function() { return root.ThinkaPrecisionArt; };

  // ---------------------------------------------------------------------
  // Shared helpers.

  function gradeOf(ctx) {
    var g = Number(ctx && ctx.grade) ||
        Number(root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || 5;
    return Math.max(4, Math.min(9, g));
  }

  function senior(grade) {
    return grade >= 7;
  }

  function crew(grade) {
    return senior(grade) ? 'Studio Crew' : 'Arcade Crew';
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function starsOf(wrong, hints) {
    if (root.ThinkaMetrics) {
      return ThinkaMetrics.explainerStars(wrong, hints);
    }
    if (wrong <= 1 && hints <= 1) {
      return 3;
    }
    return wrong <= 4 ? 2 : 1;
  }

  function nowSec() {
    return Math.floor(Date.now() / 1000);
  }

  function sfx(name) {
    if (root.ThinkaSfx && ThinkaSfx.play) {
      ThinkaSfx.play(name);
    }
  }

  function wait(ctx, ms) {
    return ctx && ctx.fast ? 30 : ms;
  }

  function ensureRun(ctx, overtime) {
    var grade = gradeOf(ctx);
    if (run && run.overtime && !overtime && run.grade === grade) {
      return run;
    }
    var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
    var attempt = overtime ? 2 + (Number(readJson('thinkaBonus_t1w2').rounds) || 0) : 1;
    var seed = (!overtime && ctx.seed) || (root.ThinkaKit ? ThinkaKit.hashSeed(student + ':t1w2:' + attempt) : attempt);
    if (run && run.seed === seed && run.grade === grade) {
      return run;
    }
    run = {
      grade: grade,
      seed: seed,
      overtime: !!overtime,
      started: Date.now(),
      score: 0,
      wrong: 0,
      hints: 0,
      firstTry: 0,
      forge: null,
      speed: null,
      theme: null
    };
    return run;
  }

  function readJson(key) {
    try {
      return JSON.parse(root.localStorage.getItem(key) || '{}') || {};
    } catch (err) {
      return {};
    }
  }

  function writeJson(key, value) {
    if (root.ThinkaMetrics && ThinkaMetrics.write) {
      ThinkaMetrics.write(key, value);
      return;
    }
    try {
      root.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {}
  }

  function live(scene, index, total) {
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({week: 2, part: 'exercise', scene: scene, sceneIndex: index,
        sceneTotal: total, status: 'working'});
    }
  }

  // ---------------------------------------------------------------------
  // Shell: HUD 48 · stage (left rail · centre · right rail) · status 40.

  function hud(opts) {
    var grade = run.grade;
    var pips = '';
    (opts.pips || []).forEach(function(state, i) {
      pips += '<i class="pr-pip' + (state === 'done' ? ' is-done' : (state === 'now' ? ' is-now' : '')) +
        '" title="' + esc((opts.pipNames || [])[i] || '') + '"></i>';
    });
    var stats = (opts.stats || []).map(function(s) {
      return '<div class="pr-stat' + (s.cls ? ' ' + s.cls : '') + '"><small>' + esc(s.label) + '</small><b id="' + s.id + '">' +
        esc(s.value) + '</b></div>';
    }).join('');
    return '<header class="pr-hud">' +
      '<a class="pr-back" href="lessons.html">← Lessons</a>' +
      '<span class="pr-title">Week 2 · ' + esc(opts.title) + '</span>' +
      '<span class="pr-chip">Gr ' + grade + ' · ' + crew(grade) + '</span>' +
      (opts.cat ? '<span class="pr-chip pr-chip--cat">CAT Desk · Files</span>' : '') +
      (run.overtime ? '<span class="pr-chip pr-chip--rush">Keep going</span>' : '') +
      '<div class="pr-pips">' + pips + '</div>' + stats +
      '<button type="button" class="pr-back pr-help" id="prHelp" aria-pressed="false">Need help</button>' +
      '</header>';
  }

  function shell(ctx, opts, left, centre, right, status) {
    document.body.classList.add('is-precision');
    ctx.root.innerHTML = '<div class="pr-app' + (senior(run.grade) ? ' is-studio' : ' is-arcade') +
      (opts.cls ? ' ' + opts.cls : '') + '" data-precision="1">' +
      '<div class="pr-sky">' + ART().veld() + '</div>' +
      hud(opts) +
      '<div class="pr-stage">' +
        '<aside class="pr-rail pr-left">' + left + '</aside>' +
        '<main class="pr-centre">' + centre + '</main>' +
        '<aside class="pr-rail pr-right">' + right + '</aside>' +
      '</div>' +
      '<div class="pr-status"><span>' + status + '</span></div></div>';
    var help = document.getElementById('prHelp');
    var xpHelp = document.getElementById('xpHelp');
    if (help && xpHelp) {
      help.setAttribute('aria-pressed', xpHelp.getAttribute('aria-pressed') || 'false');
      help.addEventListener('click', function() {
        xpHelp.click();
        help.setAttribute('aria-pressed', xpHelp.getAttribute('aria-pressed') || 'false');
      });
    }
    return ctx.root.querySelector('.pr-app');
  }

  function botBlock(quip, pose) {
    return '<div class="pr-botrow"><div class="pr-bot" id="prBot"></div>' +
      '<p class="pr-quip" id="prQuip">' + esc(quip) + '</p></div>';
  }

  function mountBot(pose) {
    var host = document.getElementById('prBot');
    if (host && root.ThinkaBot) {
      ThinkaBot.mount(host, {id: 'prBotSvg', pose: pose || 'idle'});
    }
  }

  function pose(name) {
    var el = document.getElementById('prBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, name);
    }
  }

  function quip(text) {
    var el = document.getElementById('prQuip');
    if (el) {
      el.textContent = text;
    }
  }

  function oops(ctx, text, counts) {
    if (counts !== false) {
      ctx.recordAttempt(false);
      run.wrong++;
      run.score = Math.max(0, run.score - 50);
      paintScore(ctx);
    }
    pose('bump');
    sfx('bonk');
    var el = document.getElementById('prOops');
    if (el) {
      el.textContent = text;
      el.className = 'pr-oops is-on';
    }
    root.setTimeout(function() {
      pose('encourage');
    }, wait(ctx, 600));
  }

  function clearOops() {
    var el = document.getElementById('prOops');
    if (el) {
      el.textContent = '';
      el.className = 'pr-oops';
    }
  }

  function paintScore(ctx) {
    var el = document.getElementById('prScore');
    if (el) {
      el.textContent = String(run.score);
    }
    if (ctx && ctx.score) {
      ctx.score(run.score);
    }
  }

  function stamp(host, text) {
    var el = document.createElement('div');
    el.className = 'pr-stamp';
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1FA463" stroke="#241C35" stroke-width="2"/>' +
      '<path d="M7 12.5l3.2 3L17 9" fill="none" stroke="#FBF6EC" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<b>' + esc(text) + '</b>';
    (host || document.body).appendChild(el);
    sfx('snap');
    return el;
  }

  function keycapsHtml(list) {
    return (list || []).map(function(combo) {
      if (!/^(Ctrl|Shift|Arrow|F2|Delete|Enter|Escape|Home|End)/.test(combo) || / /.test(combo)) {
        return '<span class="pr-mouse">' + esc(combo) + '</span>';
      }
      return '<span class="pr-combo">' + root.ThinkaOS.keycaps(combo).map(function(k) {
        return '<kbd>' + esc(k) + '</kbd>';
      }).join('<i>+</i>') + '</span>';
    }).join('');
  }

  function fmtTime(sec) {
    var s = Math.max(0, sec);
    var m = Math.floor(s / 60);
    var rest = s - m * 60;
    return (m < 10 ? '0' : '') + m + ':' + (rest < 10 ? '0' : '') + rest.toFixed(1);
  }

  // ---------------------------------------------------------------------
  // Pixel editor: pencil (drag), fill, line, mirror, select-move, right-
  // click erase, shift-click lines, wheel zoom, Ctrl+Z/Y/C/V.

  function editor(host, o) {
    var w = o.w;
    var h = o.h;
    var palette = o.palette.slice();
    var tools = o.tools || ['pencil', 'fill'];
    var st = {
      grid: (o.grid || []).slice(),
      tool: 'pencil',
      colour: 1,
      mirror: false,
      past: [],
      future: [],
      presses: 0,
      last: null,
      lineStart: null,
      sel: null,
      zoom: 1,
      stroke: null,
      clip: null
    };
    var i;
    while (st.grid.length < w * h) {
      st.grid.push(0);
    }
    var cells = '';
    for (i = 0; i < w * h; i++) {
      cells += '<i class="pe-c" data-i="' + i + '"></i>';
    }
    host.innerHTML = '<div class="pe" style="--cols:' + w + '">' +
      '<div class="pe-frame"><div class="pe-zoom"><div class="pe-grid" data-critical>' + cells + '</div>' +
      '<div class="pe-ghost" hidden></div><div class="pe-axis" hidden></div>' +
      '<div class="pe-sel" hidden></div><div class="pe-start" hidden></div></div></div></div>';
    var pe = host.querySelector('.pe');
    var frame = host.querySelector('.pe-frame');
    var zoomBox = host.querySelector('.pe-zoom');
    var grid = host.querySelector('.pe-grid');
    var ghost = host.querySelector('.pe-ghost');
    var axis = host.querySelector('.pe-axis');
    var selBox = host.querySelector('.pe-sel');
    var startDot = host.querySelector('.pe-start');
    var cellEls = grid.children;
    var unbind = null;
    var cellPx = o.cell || 24;

    function size(px) {
      cellPx = Math.max(6, Math.floor(px));
      pe.style.setProperty('--cell', cellPx + 'px');
    }
    size(cellPx);
    if (o.frame) {
      frame.classList.add('pe-frame--fixed');
      frame.style.width = o.frame + 'px';
      frame.style.height = o.frame + 'px';
    }

    function colourOf(v) {
      return v ? (palette[v - 1] || '#241C35') : '';
    }

    function paint(list) {
      var idx = list || null;
      var n = idx ? idx.length : w * h;
      var k;
      var j;
      for (k = 0; k < n; k++) {
        j = idx ? idx[k] : k;
        var v = st.grid[j];
        cellEls[j].style.background = colourOf(v);
        cellEls[j].className = v ? 'pe-c is-on' : 'pe-c';
        cellEls[j].setAttribute('data-v', String(v || 0));
      }
      if (o.onChange) {
        o.onChange(st.grid.slice());
      }
    }

    function push() {
      st.past.push(st.grid.slice());
      if (st.past.length > 80) {
        st.past.shift();
      }
      st.future = [];
    }

    function press() {
      st.presses++;
      if (o.onPress) {
        o.onPress(st.presses);
      }
    }

    function cellAt(event) {
      var r = grid.getBoundingClientRect();
      var cw = r.width / w;
      var ch = r.height / h;
      var x = Math.floor((event.clientX - r.left) / cw);
      var y = Math.floor((event.clientY - r.top) / ch);
      if (x < 0 || y < 0 || x >= w || y >= h) {
        return null;
      }
      return {x: x, y: y};
    }

    function set(cells2, value) {
      var before = st.grid.slice();
      st.grid = B().paintCells(st.grid, w, h, cells2, value, st.mirror);
      var changed = [];
      for (var k = 0; k < st.grid.length; k++) {
        if (st.grid[k] !== before[k]) {
          changed.push(k);
        }
      }
      if (changed.length) {
        paint(changed);
      }
    }

    function showSel() {
      if (!st.sel) {
        selBox.hidden = true;
        return;
      }
      selBox.hidden = false;
      selBox.style.left = (st.sel.x * cellPx) + 'px';
      selBox.style.top = (st.sel.y * cellPx) + 'px';
      selBox.style.width = (st.sel.w * cellPx) + 'px';
      selBox.style.height = (st.sel.h * cellPx) + 'px';
    }

    function showStart() {
      if (!st.lineStart) {
        startDot.hidden = true;
        return;
      }
      startDot.hidden = false;
      startDot.style.left = (st.lineStart.x * cellPx) + 'px';
      startDot.style.top = (st.lineStart.y * cellPx) + 'px';
    }

    grid.addEventListener('contextmenu', function(event) {
      event.preventDefault();
    });

    grid.addEventListener('pointerdown', function(event) {
      var c = cellAt(event);
      var erase = event.button === 2;
      if (!c || (event.button && !erase)) {
        return;
      }
      event.preventDefault();
      grid.setPointerCapture && grid.setPointerCapture(event.pointerId);
      press();
      if (erase || st.tool === 'pencil') {
        push();
        var value = erase ? 0 : st.colour;
        if (event.shiftKey && st.last && !erase) {
          set(B().lineCells(st.last.x, st.last.y, c.x, c.y), value);
          st.last = c;
          st.stroke = null;
          return;
        }
        set([[c.x, c.y]], value);
        st.stroke = {value: value, at: c};
        st.last = c;
        return;
      }
      if (st.tool === 'fill') {
        push();
        var filled = B().floodFill(st.grid, w, h, c.x, c.y, st.colour);
        if (st.mirror) {
          filled = B().floodFill(filled, w, h, w - 1 - c.x, c.y, st.colour);
        }
        st.grid = filled;
        paint();
        st.last = c;
        return;
      }
      if (st.tool === 'line') {
        if (!st.lineStart) {
          st.lineStart = c;
          showStart();
          return;
        }
        push();
        set(B().lineCells(st.lineStart.x, st.lineStart.y, c.x, c.y), st.colour);
        st.last = c;
        st.lineStart = null;
        showStart();
        return;
      }
      if (st.tool === 'select') {
        if (st.sel && c.x >= st.sel.x && c.x < st.sel.x + st.sel.w && c.y >= st.sel.y && c.y < st.sel.y + st.sel.h) {
          st.stroke = {move: true, from: c, base: st.grid.slice(), sel: Object.assign({}, st.sel)};
          return;
        }
        st.stroke = {select: true, from: c};
        st.sel = {x: c.x, y: c.y, w: 1, h: 1};
        showSel();
      }
    });

    grid.addEventListener('pointermove', function(event) {
      var c;
      if (!st.stroke) {
        return;
      }
      c = cellAt(event) || clampCell(event);
      if (!c) {
        return;
      }
      if (st.stroke.select) {
        st.sel = {x: Math.min(c.x, st.stroke.from.x), y: Math.min(c.y, st.stroke.from.y),
          w: Math.abs(c.x - st.stroke.from.x) + 1, h: Math.abs(c.y - st.stroke.from.y) + 1};
        showSel();
        return;
      }
      if (st.stroke.move) {
        var dx = c.x - st.stroke.from.x;
        var dy = c.y - st.stroke.from.y;
        st.grid = B().moveSelection(st.stroke.base, w, h, st.stroke.sel, dx, dy);
        st.sel = {x: st.stroke.sel.x + dx, y: st.stroke.sel.y + dy, w: st.stroke.sel.w, h: st.stroke.sel.h};
        paint();
        showSel();
        return;
      }
      if (st.stroke.at && (c.x !== st.stroke.at.x || c.y !== st.stroke.at.y)) {
        set(B().lineCells(st.stroke.at.x, st.stroke.at.y, c.x, c.y), st.stroke.value);
        st.stroke.at = c;
        st.last = c;
      }
    });

    function clampCell(event) {
      var r = grid.getBoundingClientRect();
      var x = Math.max(0, Math.min(w - 1, Math.floor((event.clientX - r.left) / (r.width / w))));
      var y = Math.max(0, Math.min(h - 1, Math.floor((event.clientY - r.top) / (r.height / h))));
      return {x: x, y: y};
    }

    function endStroke() {
      if (st.stroke && st.stroke.move) {
        var moved = st.grid.slice();
        st.grid = st.stroke.base;
        push();
        st.grid = moved;
        paint();
        if (o.onMove) {
          o.onMove();
        }
      }
      st.stroke = null;
    }
    grid.addEventListener('pointerup', endStroke);
    grid.addEventListener('pointercancel', endStroke);

    frame.addEventListener('wheel', function(event) {
      if (!o.zoom) {
        if (event.ctrlKey) {
          event.preventDefault();
        }
        return;
      }
      event.preventDefault();
      api.setZoom(st.zoom * (event.deltaY < 0 ? 1.25 : 0.8));
    }, {passive: false});

    function undo() {
      if (!st.past.length) {
        return false;
      }
      st.future.push(st.grid.slice());
      st.grid = st.past.pop();
      paint();
      if (o.onUndo) {
        o.onUndo();
      }
      return true;
    }

    function redo() {
      if (!st.future.length) {
        return false;
      }
      st.past.push(st.grid.slice());
      st.grid = st.future.pop();
      paint();
      return true;
    }

    function copy() {
      var r = st.sel || {x: 0, y: 0, w: w, h: h};
      var data = [];
      var x;
      var y;
      for (y = r.y; y < r.y + r.h; y++) {
        for (x = r.x; x < r.x + r.w; x++) {
          data.push(st.grid[y * w + x] || 0);
        }
      }
      st.clip = {w: r.w, h: r.h, data: data};
      api.clipboard = st.clip;
      if (o.onCopy) {
        o.onCopy(st.clip);
      }
      return st.clip;
    }

    function paste(clip) {
      var c = clip || st.clip || api.clipboard;
      var r = st.sel || {x: 0, y: 0};
      var x;
      var y;
      if (!c) {
        return false;
      }
      push();
      for (y = 0; y < c.h; y++) {
        for (x = 0; x < c.w; x++) {
          if (r.x + x < w && r.y + y < h) {
            st.grid[(r.y + y) * w + r.x + x] = c.data[y * c.w + x];
          }
        }
      }
      paint();
      if (o.onPaste) {
        o.onPaste();
      }
      return true;
    }

    function nudge(dx, dy) {
      if (!st.sel) {
        return;
      }
      push();
      st.grid = B().moveSelection(st.grid, w, h, st.sel, dx, dy);
      st.sel.x += dx;
      st.sel.y += dy;
      paint();
      showSel();
      if (o.onMove) {
        o.onMove();
      }
    }

    if (o.keys !== false && root.ThinkaOS) {
      var map = {
        'Ctrl+Z': function() { undo(); },
        'Ctrl+Y': function() { redo(); },
        'Ctrl+C': function() { copy(); },
        'Ctrl+V': function() { paste(); },
        'Escape': function() {
          st.sel = null;
          st.lineStart = null;
          showSel();
          showStart();
        },
        'Delete': function() {
          if (!st.sel) {
            return false;
          }
          push();
          var cellsDel = [];
          for (var y = st.sel.y; y < st.sel.y + st.sel.h; y++) {
            for (var x = st.sel.x; x < st.sel.x + st.sel.w; x++) {
              cellsDel.push([x, y]);
            }
          }
          var m = st.mirror;
          st.mirror = false;
          set(cellsDel, 0);
          st.mirror = m;
        },
        'ArrowLeft': function() { if (!st.sel) { return false; } nudge(-1, 0); },
        'ArrowRight': function() { if (!st.sel) { return false; } nudge(1, 0); },
        'ArrowUp': function() { if (!st.sel) { return false; } nudge(0, -1); },
        'ArrowDown': function() { if (!st.sel) { return false; } nudge(0, 1); }
      };
      Object.keys(o.extraKeys || {}).forEach(function(k) {
        map[k] = o.extraKeys[k];
      });
      unbind = ThinkaOS.bindKeys(document, map);
    }

    var api = {
      el: pe,
      grid: function() {
        return st.grid.slice();
      },
      setGrid: function(g, keepHistory) {
        if (keepHistory) {
          push();
        }
        st.grid = g.slice();
        paint();
      },
      setPalette: function(p) {
        palette = p.slice();
        paint();
      },
      setTool: function(t) {
        st.tool = t;
        st.lineStart = null;
        showStart();
        if (t !== 'select') {
          st.sel = null;
          showSel();
        }
        pe.setAttribute('data-tool', t);
      },
      tool: function() {
        return st.tool;
      },
      setColour: function(c) {
        st.colour = c;
      },
      colour: function() {
        return st.colour;
      },
      toggleMirror: function(on) {
        st.mirror = on == null ? !st.mirror : !!on;
        axis.hidden = !st.mirror;
        return st.mirror;
      },
      mirror: function() {
        return st.mirror;
      },
      presses: function() {
        return st.presses;
      },
      undo: undo,
      redo: redo,
      copy: copy,
      paste: paste,
      setCell: size,
      cell: function() {
        return cellPx;
      },
      setZoom: function(z) {
        st.zoom = Math.max(1, Math.min(8, z));
        zoomBox.style.transform = 'scale(' + st.zoom + ')';
        if (o.onZoom) {
          o.onZoom(st.zoom);
        }
      },
      zoom: function() {
        return st.zoom;
      },
      mark: function(list) {
        var k;
        for (k = 0; k < cellEls.length; k++) {
          cellEls[k].classList.remove('is-diff');
        }
        (list || []).forEach(function(j) {
          cellEls[j].classList.add('is-diff');
        });
      },
      ghost: function(target, targetPalette, on) {
        if (!on) {
          ghost.hidden = true;
          return;
        }
        ghost.innerHTML = ART().sprite(target, w, h, targetPalette || palette, 'pe-ghost-art');
        ghost.hidden = false;
      },
      selection: function() {
        return st.sel ? Object.assign({}, st.sel) : null;
      },
      setSelection: function(r) {
        st.sel = r ? Object.assign({}, r) : null;
        showSel();
      },
      destroy: function() {
        if (unbind) {
          unbind();
          unbind = null;
        }
      },
      clipboard: null
    };
    pe.setAttribute('data-tool', 'pencil');
    paint();
    if (tools.indexOf('mirror') !== -1) {
      axis.hidden = true;
    }
    return api;
  }

  /** Fit square cells into the space a host has. */
  function fitCells(host, w, h, max) {
    var box = host.getBoundingClientRect();
    var px = Math.floor(Math.min((box.width - 24) / w, (box.height - 24) / h));
    return Math.max(8, Math.min(max || 64, px || 24));
  }

  function toolButtons(tools, extra) {
    var labels = {pencil: 'Pencil', fill: 'Fill', line: 'Line', mirror: 'Mirror', select: 'Select'};
    return tools.map(function(t) {
      return '<button type="button" class="pr-toolbtn' + (t === 'pencil' ? ' is-on' : '') + '" data-tool="' + t +
        '" data-critical>' + ART().tool(t) + '<span>' + labels[t] + '</span></button>';
    }).join('') + (extra || '');
  }

  function swatches(palette, current) {
    return palette.map(function(hex, i) {
      return '<button type="button" class="pr-swatch' + (i + 1 === current ? ' is-on' : '') + '" data-colour="' + (i + 1) +
        '" style="--sw:' + hex + '" aria-label="Colour ' + (i + 1) + '" data-critical></button>';
    }).join('') +
      '<button type="button" class="pr-swatch pr-swatch--erase" data-colour="0" aria-label="Eraser" data-critical>' +
      ART().tool('eraser') + '</button>';
  }

  /** Bind tool, colour and undo buttons once; getEd() is the live editor. */
  function bindTools(scope, getEd, ui) {
    var state = ui || {};
    scope.querySelectorAll('[data-tool]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var ed = getEd();
        var t = btn.getAttribute('data-tool');
        if (!ed) {
          return;
        }
        if (t === 'mirror') {
          var on = ed.toggleMirror();
          state.mirror = on;
          btn.classList.toggle('is-on', on);
          btn.setAttribute('aria-pressed', on ? 'true' : 'false');
          return;
        }
        ed.setTool(t);
        state.tool = t;
        scope.querySelectorAll('[data-tool]').forEach(function(b) {
          if (b.getAttribute('data-tool') !== 'mirror') {
            b.classList.toggle('is-on', b === btn);
          }
        });
      });
    });
    scope.querySelectorAll('[data-colour]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var ed = getEd();
        state.colour = Number(btn.getAttribute('data-colour'));
        if (ed) {
          ed.setColour(state.colour);
        }
        scope.querySelectorAll('[data-colour]').forEach(function(b) {
          b.classList.toggle('is-on', b === btn);
        });
      });
    });
    scope.querySelectorAll('[data-act="undo"]').forEach(function(btn) {
      btn.addEventListener('click', function() { if (getEd()) { getEd().undo(); } });
    });
    scope.querySelectorAll('[data-act="redo"]').forEach(function(btn) {
      btn.addEventListener('click', function() { if (getEd()) { getEd().redo(); } });
    });
    return state;
  }

  // ---------------------------------------------------------------------
  // Arcade Crew explore: the Gesture Gym.

  var GYM = [
    {id: 'tap', label: 'Tap', verb: 'Tap each firefly before it fades.'},
    {id: 'drag', label: 'Drag-paint', verb: 'Hold and drag across the dotted cells.'},
    {id: 'line', label: 'Shift-click line', verb: 'Click one dot. Hold Shift, click the other.'},
    {id: 'erase', label: 'Right-click erase', verb: 'Right-click the purple smudges away.'},
    {id: 'zoom', label: 'Scroll zoom', verb: 'Scroll up on the picture to zoom in close.'},
    {id: 'undo', label: 'Ctrl+Z undo', verb: 'Thinka Bot spilled paint. Press Ctrl+Z.'}
  ];

  function gymRail(active) {
    return '<div class="pr-card pr-gym">' +
      '<p class="pr-kicker">Gesture Gym</p><h2 class="pr-h">Warm up your hand</h2>' +
      '<ol class="pr-moves">' + GYM.map(function(m, i) {
        return '<li class="pr-move' + (i < active ? ' is-done' : (i === active ? ' is-now' : '')) + '">' +
          ART().gesture(m.id) + '<span>' + esc(m.label) + '</span>' +
          (i < active ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('') + '</ol>' + botBlock(active === 0 ? 'Fireflies first. Small ones are worth more.' :
          'Nice hands. Next move.') + '</div>';
  }

  function gymShell(ctx, index, centre, extraRight, status) {
    var move = GYM[index];
    var right = '<div class="pr-card pr-how">' +
      '<p class="pr-kicker">Move ' + (index + 1) + ' of 6</p>' +
      '<div class="pr-how-art">' + ART().gesture(move.id) + '</div>' +
      '<p class="pr-task" data-critical>' + esc(move.verb) + '</p>' +
      (extraRight || '') + '</div>';
    shell(ctx, {title: 'Gesture Gym', pips: GYM.map(function(m, i) {
      return i < index ? 'done' : (i === index ? 'now' : '');
    }), pipNames: GYM.map(function(m) { return m.label; }),
      stats: [{label: 'Score', id: 'prScore', value: run.score}]},
    gymRail(index), centre, right, status);
    mountBot(index === 0 ? 'wave' : 'point');
  }

  function gymWin(ctx, index, bonus) {
    run.score += bonus || 100;
    paintScore(ctx);
    stamp(ctx.root.querySelector('.pr-centre .pr-card'), GYM[index].label + ' ✓');
    pose('cheer');
    if (index >= GYM.length - 1) {
      root.setTimeout(function() { ctx.finish(); }, wait(ctx, 400));
      return;
    }
    ctx.advance();
  }

  function setupGymTap(ctx) {
    var r = ensureRun(ctx);
    var sizes = [88, 74, 60, 48, 38];
    var rand = B().rng(r.seed ^ 77);
    var caught = 0;
    gymShell(ctx, 0,
        '<div class="pr-card pr-field" data-critical><div class="pr-field-sky">' + ART().veld() + '</div>' +
        '<div class="pr-flies" id="prFlies"></div></div>',
        '<div class="pr-jar" id="prJar">' + ART().jar(0, sizes.length) + '</div>',
        'Tap the firefly · smaller ones score more');
    var host = document.getElementById('prFlies');
    function spawn() {
      var size = sizes[caught];
      var fly = document.createElement('button');
      fly.type = 'button';
      fly.className = 'pr-fly';
      fly.setAttribute('aria-label', 'Firefly');
      fly.setAttribute('data-critical', '');
      fly.setAttribute('data-fly', String(caught));
      fly.style.width = size + 'px';
      fly.style.height = size + 'px';
      fly.style.left = (8 + rand() * 76) + '%';
      fly.style.top = (12 + rand() * 62) + '%';
      fly.innerHTML = ART().firefly(size, true);
      fly.addEventListener('click', function() {
        if (fly.getAttribute('data-gone')) {
          return;
        }
        fly.setAttribute('data-gone', '1');
        fly.classList.add('is-caught');
        caught++;
        sfx('tap');
        run.score += Math.round(120 - size);
        paintScore(ctx);
        document.getElementById('prJar').innerHTML = ART().jar(caught, sizes.length);
        root.setTimeout(function() {
          if (fly.parentNode) {
            fly.parentNode.removeChild(fly);
          }
        }, wait(ctx, 260));
        if (caught >= sizes.length) {
          gymWin(ctx, 0, 50);
          return;
        }
        spawn();
      });
      host.appendChild(fly);
    }
    spawn();
  }

  function gymCanvas(ctx, index, opts) {
    var r = ensureRun(ctx);
    var pal = ['#FFE066', '#8B6CF6', '#FF6FA3', '#241C35'];
    gymShell(ctx, index,
        '<div class="pr-card pr-board" data-critical><div class="pr-paper" id="prPaper"></div></div>',
        opts.right || '', opts.status);
    var paper = document.getElementById('prPaper');
    var ed = editor(paper, {w: opts.w || 8, h: opts.h || 8, palette: pal, tools: ['pencil'], grid: opts.grid,
      cell: 10, zoom: opts.zoom, onChange: opts.onChange, onZoom: opts.onZoom, onUndo: opts.onUndo,
      frame: opts.zoom ? Math.min(460, fitCells(paper, 1, 1, 460)) : 0});
    ed.setCell(fitCells(paper, opts.w || 8, opts.h || 8, opts.maxCell || 56));
    ctx.onCleanup(ed.destroy);
    (opts.marks || []).forEach(function(m) {
      var el = ed.el.querySelectorAll('.pe-c')[m.i];
      if (el) {
        el.classList.add(m.cls);
      }
    });
    r.gymEditor = ed;
    return ed;
  }

  function setupGymDrag(ctx) {
    var targets = [17, 18, 19, 20, 21, 22, 30, 38, 46];
    var done = false;
    var ed = gymCanvas(ctx, 1, {
      status: 'Hold the button · drag across the dotted cells · let go',
      marks: targets.map(function(i) { return {i: i, cls: 'is-target'}; }),
      right: '<p class="pr-small">One press can paint a whole run.</p>',
      onChange: function(grid) {
        if (done || !ed) {
          return;
        }
        if (targets.every(function(i) { return grid[i]; })) {
          done = true;
          gymWin(ctx, 1, ed.presses() <= 2 ? 150 : 100);
        }
      }
    });
  }

  function setupGymLine(ctx) {
    var a = {x: 1, y: 6};
    var b = {x: 6, y: 1};
    var cells = B().lineCells(a.x, a.y, b.x, b.y).map(function(c) { return c[1] * 8 + c[0]; });
    var done = false;
    var ed = gymCanvas(ctx, 2, {
      status: 'Click the first dot · hold Shift · click the second dot',
      marks: [{i: a.y * 8 + a.x, cls: 'is-dot'}, {i: b.y * 8 + b.x, cls: 'is-dot'}].concat(
          cells.map(function(i) { return {i: i, cls: 'is-target'}; })),
      right: '<div class="pr-keys">' + keycapsHtml(['Click', 'Shift-click']) + '</div>',
      onChange: function(grid) {
        if (done || !ed) {
          return;
        }
        if (cells.every(function(i) { return grid[i]; })) {
          done = true;
          gymWin(ctx, 2, ed.presses() <= 2 ? 150 : 100);
        }
      }
    });
  }

  function setupGymErase(ctx) {
    var base = B().blueprint(8, 'firefly', 2);
    var grid = base.grid.map(function(v) { return v === 1 ? 1 : (v === 2 ? 4 : 0); });
    var smudges = [0, 15, 57];
    var done = false;
    smudges.forEach(function(i) { grid[i] = 2; });
    var ed = gymCanvas(ctx, 3, {
      grid: grid,
      status: 'Right-click a purple smudge to erase it',
      marks: smudges.map(function(i) { return {i: i, cls: 'is-smudge'}; }),
      right: '<p class="pr-small">Right-click erases with any tool.</p>',
      onChange: function(g) {
        if (done || !ed) {
          return;
        }
        if (smudges.every(function(i) { return !g[i]; })) {
          done = true;
          gymWin(ctx, 3, 100);
        }
      }
    });
  }

  function setupGymZoom(ctx) {
    var base = B().blueprint(16, 'lantern', 3);
    var done = false;
    var ed = gymCanvas(ctx, 4, {
      w: 16, h: 16, grid: base.grid, zoom: true, maxCell: 6,
      status: 'Scroll up on the picture (two fingers on a trackpad) to zoom in',
      right: '<div class="pr-meter"><b id="prZoom">100%</b><div class="pr-bar"><i id="prZoomBar" style="width:25%"></i></div>' +
        '<small>Goal 400%</small></div>',
      onZoom: function(z) {
        var pct = Math.round(z * 100);
        document.getElementById('prZoom').textContent = pct + '%';
        document.getElementById('prZoomBar').style.width = Math.min(100, pct / 4) + '%';
        if (!done && pct >= 400) {
          done = true;
          gymWin(ctx, 4, 100);
        }
      }
    });
    ed.setPalette(base.palette);
  }

  function setupGymUndo(ctx) {
    var base = B().blueprint(8, 'bot', 3);
    var clean = base.grid.slice();
    var spilled = false;
    var done = false;
    var ed = gymCanvas(ctx, 5, {
      grid: clean,
      status: 'Press Ctrl+Z to undo the spill',
      right: '<div class="pr-keys">' + keycapsHtml(['Ctrl+Z']) + '</div><p class="pr-small">Ctrl+Y puts it back.</p>',
      onChange: function(g) {
        if (!spilled || done || !ed) {
          return;
        }
        if (g.join('') === clean.join('')) {
          done = true;
          quip('Saved by Ctrl+Z.');
          gymWin(ctx, 5, 100);
        }
      }
    });
    ed.setPalette(base.palette);
    root.setTimeout(function() {
      if (!document.body.contains(ed.el)) {
        return;
      }
      var spill = B().floodFill(clean, 8, 8, 3, 3, 2);
      spill = B().paintCells(spill, 8, 8, [[0, 0], [1, 0], [7, 7], [6, 7], [0, 7]], 2, false);
      ed.setGrid(spill, true);
      spilled = true;
      pose('bump');
      quip('Oops. My elbow hit the fill.');
    }, wait(ctx, 700));
  }

  // ---------------------------------------------------------------------
  // Arcade Crew exercise: Pixel Forge blueprints.

  function forgeState(r) {
    if (!r.forge) {
      r.forge = {
        rounds: B().forgeRounds(r.grade, r.seed + (r.overtime ? 1000 : 0)),
        index: 0,
        clicks: [],
        misses: 0,
        ghosts: 0,
        started: Date.now()
      };
    }
    return r.forge;
  }

  function exercisePips(index, total) {
    var out = [];
    for (var i = 0; i < total; i++) {
      out.push(i < index ? 'done' : (i === index ? 'now' : ''));
    }
    return out;
  }

  function setupBlueprints(ctx) {
    var r = ensureRun(ctx);
    var f = forgeState(r);
    var spec = B().forgeSpec(r.grade);
    var timer = 0;
    ctx.onCleanup(function() {
      root.clearInterval(timer);
    });

    function show() {
      var bp = f.rounds[f.index];
      var roundMiss = 0;
      var roundGhost = 0;
      var passed = false;
      var ed;
      if (!bp) {
        ctx.advance();
        return;
      }
      live('Blueprint ' + (f.index + 1) + '/3', f.index + 1, 5);
      var left = '<div class="pr-card pr-blueprint">' +
        '<p class="pr-kicker">Blueprint ' + (f.index + 1) + ' of 3 · adds ' + esc(bp.introduces) + '</p>' +
        '<h2 class="pr-h">' + esc(bp.name) + '</h2>' +
        '<div class="pr-bp-paper" data-critical>' + ART().sprite(bp.grid, bp.w, bp.h, bp.palette, 'pr-bp-art') + '</div>' +
        '<div class="pr-par"><span>Target clicks</span><b id="prPar">' + bp.par + '</b>' +
          '<div class="pr-bar"><i id="prClickBar" style="width:0"></i></div><small id="prClickNote">0 clicks</small></div>' +
        '<button type="button" class="pr-hintbtn" id="prGhost" data-critical>' + ART().tool('ghost') + 'Ghost overlay · hint</button>' +
        botBlock(f.index === 0 ? 'Copy it. Fewer clicks, more score.' :
            (bp.start ? 'Part of it slipped. Select it, drag it home.' : 'New colour. Fill beats clicking.')) +
        '</div>';
      var tools = toolButtons(spec.tools);
      var right = '<div class="pr-card pr-tools">' +
        '<p class="pr-kicker">Tools</p><div class="pr-toolgrid">' + tools + '</div>' +
        '<p class="pr-kicker">Colours</p><div class="pr-swatches">' + swatches(bp.palette, 1) + '</div>' +
        '<div class="pr-undo"><button type="button" class="pr-mini" data-act="undo">' + ART().tool('undo') + 'Undo</button>' +
        '<button type="button" class="pr-mini" data-act="redo">' + ART().tool('redo') + 'Redo</button></div>' +
        '<p class="pr-oops" id="prOops" role="status"></p>' +
        '<button type="button" class="pr-go" id="prCheck" data-critical>Check</button></div>';
      var stats = [{label: 'Clicks', id: 'prClicks', value: '0'}, {label: 'Score', id: 'prScore', value: run.score}];
      if (spec.timer) {
        stats.unshift({label: 'Time', id: 'prTime', value: '00:00'});
      }
      shell(ctx, {title: 'Pixel Forge', pips: exercisePips(f.index, 5),
        pipNames: ['Blueprint 1', 'Blueprint 2', 'Blueprint 3', 'World', 'Hero'], stats: stats},
      left, '<div class="pr-card pr-board" data-critical><div class="pr-paper" id="prPaper"></div>' +
        '<p class="pr-acc" id="prAcc"></p></div>', right,
      'Click or drag to paint · Shift-click draws a line · right-click erases · Ctrl+Z undoes');
      mountBot(f.index === 0 ? 'point' : 'think');
      var paper = document.getElementById('prPaper');
      ed = editor(paper, {w: bp.w, h: bp.h, palette: bp.palette, tools: spec.tools, grid: bp.startGrid || null,
        cell: 20,
        onPress: function(n) {
          var el = document.getElementById('prClicks');
          var accNote = document.getElementById('prAcc');
          if (accNote && accNote.classList.contains('is-miss')) {
            accNote.className = 'pr-acc';
            accNote.textContent = '';
          }
          var bar = document.getElementById('prClickBar');
          var note = document.getElementById('prClickNote');
          if (el) {
            el.textContent = String(n);
          }
          if (bar) {
            bar.style.width = Math.min(100, n / bp.par * 100) + '%';
            bar.parentNode.classList.toggle('is-over', n > bp.par);
          }
          if (note) {
            note.textContent = n + (n === 1 ? ' click' : ' clicks') + (n > bp.par ? ' · over the target' : '');
          }
        }
      });
      ed.setCell(fitCells(paper, bp.w, bp.h, 58));
      ctx.onCleanup(ed.destroy);
      r.editor = ed;
      bindTools(ctx.root, function() { return ed; });
      if (spec.timer) {
        root.clearInterval(timer);
        timer = root.setInterval(function() {
          var el = document.getElementById('prTime');
          if (el) {
            el.textContent = fmtTime((Date.now() - f.started) / 1000).slice(0, 5);
          }
        }, 500);
      }
      document.getElementById('prGhost').addEventListener('click', function() {
        roundGhost++;
        f.ghosts++;
        run.hints++;
        ctx.useHint();
        ed.ghost(bp.grid, bp.palette, true);
        quip('Ghost on for a moment.');
        root.setTimeout(function() {
          ed.ghost(null, null, false);
        }, wait(ctx, 2200));
      });
      document.getElementById('prCheck').addEventListener('click', function() {
        var grid = ed.grid();
        var acc = B().accuracy(grid, bp.grid);
        var diff = B().diffCells(grid, bp.grid);
        var accEl = document.getElementById('prAcc');
        if (passed) {
          return;
        }
        if (acc >= 100) {
          passed = true;
          var clicks = ed.presses();
          var pts = B().forgeScore(clicks, bp.par, roundMiss, roundGhost);
          f.clicks.push(clicks);
          run.score += pts;
          if (!roundMiss) {
            run.firstTry++;
          }
          ctx.recordAttempt(true, {});
          paintScore(ctx);
          accEl.className = 'pr-acc is-ok';
          accEl.textContent = '100% match · ' + clicks + ' clicks' + (clicks <= bp.par ? ' · beat the target' : '') + ' · +' + pts;
          pose(clicks <= bp.par ? 'proud' : 'cheer');
          stamp(ctx.root.querySelector('.pr-board'), clicks <= bp.par ? 'Match · beat the target' : 'Match');
          f.index++;
          root.setTimeout(show, wait(ctx, 600));
          return;
        }
        roundMiss++;
        f.misses++;
        ed.mark(diff);
        accEl.className = 'pr-acc is-miss';
        accEl.textContent = acc + '% · ' + diff.length + (diff.length === 1 ? ' square is different' : ' squares are different');
        oops(ctx, 'Close. The purple squares differ.');
        root.setTimeout(function() {
          ed.mark([]);
        }, wait(ctx, 1800));
      });
    }
    show();
  }

  // ---------------------------------------------------------------------
  // Choice point 1: world theme and palette. Never a wrong attempt.

  function setupTheme(ctx) {
    var r = ensureRun(ctx);
    var cart = root.ThinkaCart ? ThinkaCart.read() : null;
    var themes = root.ThinkaCart ? ThinkaCart.THEMES : {};
    var ids = root.ThinkaCart ? ThinkaCart.THEME_IDS : [];
    var pickId = (cart && cart.theme && cart.theme !== 'custom' && themes[cart.theme]) ? cart.theme : ids[0];
    var custom = (cart && cart.theme === 'custom' && cart.palette) ? cart.palette.colours.slice() :
        ['#241C35', '#FBF6EC', '#8B6CF6', '#FFC233'];
    var slot = 0;
    var mode = cart && cart.theme === 'custom' ? 'custom' : 'preset';
    var studio = senior(r.grade);
    var total = studio ? 4 : 5;
    var at = studio ? 2 : 3;
    live('World theme', at + 1, total);

    function colours() {
      return mode === 'custom' ? custom : themes[pickId].colours;
    }

    function paint() {
      var cols = colours();
      var close = root.ThinkaCart ? ThinkaCart.tooClose(cols) : [];
      var label = mode === 'custom' ? 'My palette' : themes[pickId].label;
      var heroGrid = B().starter('runner', 16);
      var left = '<div class="pr-card pr-world">' +
        '<p class="pr-kicker">Your game · choice 1</p><h2 class="pr-h">Pick your world</h2>' +
        '<p class="pr-small">Any pick is right. You can change it later.</p>' +
        '<div class="pr-palette' + (close.length ? ' is-close' : '') + '" data-critical>' + cols.map(function(hex, i) {
          return '<button type="button" class="pr-chipcol' + (mode === 'custom' && i === slot ? ' is-on' : '') + '" data-slot="' + i +
            '" style="--sw:' + hex + '" aria-label="Palette colour ' + (i + 1) + '"><i></i><small>' +
            ['Ground', 'Light', 'Accent', 'Pop'][i] + '</small></button>';
        }).join('') + '</div>' +
        '<p class="pr-contrast' + (close.length ? ' is-close' : '') + '" id="prContrast">' +
          (close.length ? 'Two colours are too close to tell apart.' : 'Every colour stands out.') + '</p>' +
        (mode === 'custom' ? '<p class="pr-kicker">Swatch card · pick for slot ' + (slot + 1) + '</p><div class="pr-swatchcard">' +
          ThinkaCart.SWATCHES.map(function(hex) {
            return '<button type="button" class="pr-swatch pr-swatch--sm" data-hex="' + hex + '" style="--sw:' + hex +
              '" aria-label="' + hex + '"></button>';
          }).join('') + '</div>' : botBlock(studio ? 'Your game screen uses only these four colours.' : 'Your hero gets drawn in these four.')) +
        '<button type="button" class="pr-go" id="prUseWorld" data-critical' + (close.length ? ' disabled' : '') + '>Use ' + esc(label) + '</button>' +
        '</div>';
      var centre = '<div class="pr-card pr-preview" data-critical>' +
        '<div class="pr-screen">' + ART().themeScene(mode === 'custom' ? 'custom' : pickId, cols, 'pr-theme-big') +
          '<div class="pr-screen-hero">' + ART().sprite(heroGrid, 16, 16, cols, 'pr-hero-art') + '</div>' +
          '<span class="pr-screen-title" style="color:' + cols[1] + '">' + esc(label) + '</span></div>' +
        '<p class="pr-small pr-screen-cap">240 × 136 pixel game screen · your hero in your colours</p></div>';
      var right = '<div class="pr-card pr-themes"><p class="pr-kicker">Worlds</p>' +
        ids.map(function(id) {
          return '<button type="button" class="pr-themecard' + (mode === 'preset' && id === pickId ? ' is-on' : '') + '" data-theme="' + id +
            '" data-critical>' + ART().themeScene(id, themes[id].colours, 'pr-theme-thumb') +
            '<span>' + esc(themes[id].label) + '</span><i class="pr-dots4">' + themes[id].colours.map(function(hex) {
              return '<b style="background:' + hex + '"></b>';
            }).join('') + '</i></button>';
        }).join('') +
        '<button type="button" class="pr-themecard pr-themecard--own' + (mode === 'custom' ? ' is-on' : '') +
          '" data-theme="custom" data-critical><span class="pr-own-ico">+</span><span>Make my own</span></button></div>';
      shell(ctx, {title: studio ? 'Your Project' : 'Pixel Forge', pips: exercisePips(at, total),
        pipNames: studio ? ['Speedrun', 'Project', 'World', 'Hero'] : ['Blueprint 1', 'Blueprint 2', 'Blueprint 3', 'World', 'Hero'],
        stats: [{label: 'Score', id: 'prScore', value: run.score}]},
      left, centre, right, 'Pick a world · or make your own four-colour palette');
      mountBot('think');
      ctx.root.querySelectorAll('[data-theme]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var id = btn.getAttribute('data-theme');
          if (id === 'custom') {
            mode = 'custom';
          } else {
            mode = 'preset';
            pickId = id;
          }
          sfx('tap');
          paint();
        });
      });
      ctx.root.querySelectorAll('[data-slot]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          if (mode !== 'custom') {
            custom = colours().slice();
            mode = 'custom';
          }
          slot = Number(btn.getAttribute('data-slot'));
          paint();
        });
      });
      ctx.root.querySelectorAll('[data-hex]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          custom[slot] = btn.getAttribute('data-hex');
          slot = (slot + 1) % 4;
          paint();
        });
      });
      document.getElementById('prUseWorld').addEventListener('click', function() {
        var theme = mode === 'custom' ? 'custom' : pickId;
        if (root.ThinkaCart) {
          ThinkaCart.patch('grade', r.grade);
          ThinkaCart.setTheme(theme, colours());
        }
        r.theme = {id: theme, colours: colours().slice()};
        sfx('snap');
        stamp(ctx.root.querySelector('.pr-preview'), 'World saved');
        ctx.advance();
      });
    }
    paint();
  }

  // ---------------------------------------------------------------------
  // Choice point 2: forge your hero (and an optional sidekick or
  // collectible; Gr 6+ make frame 2 by copy, paste, edit).

  function heroPalette(r) {
    if (r.theme) {
      return r.theme.colours.slice();
    }
    var cart = root.ThinkaCart ? ThinkaCart.read() : null;
    return cart && cart.palette ? cart.palette.colours.slice() : ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
  }

  function heroStudio(ctx, host, opts) {
    var r = ensureRun(ctx);
    var spec = senior(r.grade) ? {hero: 16, tools: ['pencil', 'fill', 'line', 'mirror', 'select'], frames: 2} :
        B().forgeSpec(r.grade);
    var size = spec.hero;
    var pal = heroPalette(r);
    var slots = [{id: 'hero', label: 'Hero'}];
    if (spec.frames === 2) {
      slots.push({id: 'heroFrame2', label: 'Frame 2'});
    }
    slots.push({id: 'sidekick', label: 'Sidekick', extra: true}, {id: 'collectible', label: 'Collectible', extra: true});
    var data = {};
    var cart = root.ThinkaCart ? ThinkaCart.read() : null;
    slots.forEach(function(s) {
      var saved = cart && cart.sprites && cart.sprites[s.id];
      var w = s.id === 'collectible' ? Math.min(size, 8) : size;
      data[s.id] = {w: w, h: w, grid: saved && saved.w === w ? ThinkaCart.decodeSprite(saved.frames[0], w, w) : null};
    });
    var current = 'hero';
    var ed = null;
    var animTimer = 0;
    var ui = {tool: 'pencil', colour: 1, mirror: false};
    var cleaned = false;

    function filled(grid) {
      return (grid || []).filter(Boolean).length;
    }

    function preview() {
      var heroG = data.hero.grid || [];
      var f2 = data.heroFrame2 && data.heroFrame2.grid;
      var box = document.getElementById('prHeroLive');
      var frame = 0;
      if (!box) {
        return;
      }
      root.clearInterval(animTimer);
      function draw() {
        var g = frame && f2 && filled(f2) ? f2 : heroG;
        box.innerHTML = ART().sprite(g, data.hero.w, data.hero.h, pal, 'pr-hero-art');
        frame = 1 - frame;
      }
      draw();
      if (f2 && filled(f2)) {
        animTimer = root.setInterval(draw, 420);
      }
    }

    function save() {
      var g = data.hero.grid || [];
      if (filled(g) < 6) {
        return false;
      }
      if (root.ThinkaCart) {
        slots.forEach(function(s) {
          var d = data[s.id];
          if (d.grid && filled(d.grid)) {
            ThinkaCart.setSprite(s.id, {w: d.w, h: d.h, frames: [ThinkaCart.encodeSprite(d.grid, d.w, d.h)], from: 'own'});
          }
        });
      }
      return true;
    }

    function load(id) {
      var d = data[id];
      if (ed) {
        data[current].grid = ed.grid();
        ed.destroy();
      }
      current = id;
      var paper = host.querySelector('.pr-paper');
      ed = editor(paper, {w: d.w, h: d.h, palette: pal, tools: spec.tools, grid: d.grid || null, cell: 16,
        extraKeys: opts.extraKeys,
        onChange: function(g) {
          data[current].grid = g;
          var n = filled(data.hero.grid || (current === 'hero' ? g : []));
          var btn = document.getElementById('prSaveHero');
          if (btn) {
            btn.disabled = n < 6;
          }
          var count = document.getElementById('prPixels');
          if (count) {
            count.textContent = filled(g) + ' pixels';
          }
          preview();
        }});
      ed.setCell(fitCells(paper, d.w, d.h, d.w <= 8 ? 40 : 34));
      ed.setTool(ui.tool);
      ed.setColour(ui.colour);
      ed.toggleMirror(ui.mirror);
      if (!cleaned) {
        cleaned = true;
        ctx.onCleanup(function() {
          if (ed) {
            ed.destroy();
          }
          root.clearInterval(animTimer);
        });
      }
      r.editor = ed;
      host.closest('.pr-app').querySelectorAll('[data-slotid]').forEach(function(b) {
        b.classList.toggle('is-on', b.getAttribute('data-slotid') === id);
      });
      preview();
    }

    return {
      slots: slots,
      spec: spec,
      palette: pal,
      data: data,
      load: load,
      save: save,
      editor: function() { return ed; },
      ui: ui,
      bind: function(scope) {
        bindTools(scope, function() { return ed; }, ui);
      },
      starter: function(key) {
        var d = data[current];
        ed.setGrid(B().starter(key, d.w), true);
      },
      copyFrame: function() {
        data.heroFrame2.grid = (data.hero.grid || []).slice();
        load('heroFrame2');
        quip('Frame 1 pasted. Now move one leg.');
      },
      current: function() { return current; },
      filled: filled
    };
  }

  function slotTabs(slots) {
    return '<div class="pr-tabs">' + slots.map(function(s) {
      return '<button type="button" class="pr-tab' + (s.id === 'hero' ? ' is-on' : '') + '" data-slotid="' + s.id + '" data-critical>' +
        esc(s.label) + (s.extra ? '<small>extra</small>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function setupForge(ctx) {
    var r = ensureRun(ctx);
    live('Hero', 5, 5);
    var pal = heroPalette(r);
    var themeId = r.theme ? r.theme.id : ((root.ThinkaCart && ThinkaCart.read().theme) || 'karoo-dusk');
    var proto = heroStudio(ctx, document.createElement('div'), {});
    var spec = proto.spec;
    var left = '<div class="pr-card pr-forge">' +
      '<p class="pr-kicker">Your game · choice 2</p><h2 class="pr-h">Forge your hero</h2>' +
      '<div class="pr-stagebox"><div class="pr-stagebox-bg">' + ART().themeScene(themeId, pal, 'pr-theme-mid') + '</div>' +
        '<div class="pr-herolive" id="prHeroLive"></div></div>' +
      '<p class="pr-kicker">Start from</p><div class="pr-starters">' +
        ['runner', 'blob', 'bot'].map(function(k) {
          return '<button type="button" class="pr-starter" data-starter="' + k + '">' +
            ART().sprite(B().starter(k, 16), 16, 16, pal, 'pr-starter-art') + '<span>' + k + '</span></button>';
        }).join('') + '</div>' +
      botBlock(spec.frames === 2 ? 'Draw frame 1, then copy it into frame 2.' : 'Make it yours. No wrong answers.') + '</div>';
    var right = '<div class="pr-card pr-tools">' +
      '<p class="pr-kicker">Tools</p><div class="pr-toolgrid">' + toolButtons(spec.tools) + '</div>' +
      '<p class="pr-kicker">Your palette</p><div class="pr-swatches">' + swatches(pal, 1) + '</div>' +
      '<div class="pr-undo"><button type="button" class="pr-mini" data-act="undo">' + ART().tool('undo') + 'Undo</button>' +
      '<button type="button" class="pr-mini" data-act="redo">' + ART().tool('redo') + 'Redo</button></div>' +
      (spec.frames === 2 ? '<button type="button" class="pr-mini pr-wide" id="prCopyFrame">' + ART().tool('copy') +
        'Copy frame 1 → frame 2</button>' : '') +
      '<p class="pr-small" id="prPixels">0 pixels</p>' +
      '<button type="button" class="pr-go" id="prSaveHero" data-critical disabled>Save hero</button></div>';
    shell(ctx, {title: 'Pixel Forge', pips: exercisePips(4, 5),
      pipNames: ['Blueprint 1', 'Blueprint 2', 'Blueprint 3', 'World', 'Hero'],
      stats: [{label: 'Score', id: 'prScore', value: run.score}]},
    left, '<div class="pr-card pr-board" data-critical>' + slotTabs(proto.slots) +
      '<div class="pr-paper pr-paper--hero" id="prPaper"></div></div>', right,
    'Draw your hero · sidekick and collectible are extras · Save when it feels like yours');
    mountBot('wave');
    var studioApi = heroStudio(ctx, ctx.root.querySelector('.pr-board'), {});
    studioApi.bind(ctx.root);
    studioApi.load('hero');
    ctx.root.querySelectorAll('[data-slotid]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        studioApi.load(btn.getAttribute('data-slotid'));
      });
    });
    ctx.root.querySelectorAll('[data-starter]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        studioApi.starter(btn.getAttribute('data-starter'));
      });
    });
    var copyBtn = document.getElementById('prCopyFrame');
    if (copyBtn) {
      copyBtn.addEventListener('click', studioApi.copyFrame);
    }
    document.getElementById('prSaveHero').addEventListener('click', function() {
      if (!studioApi.save()) {
        return;
      }
      stamp(ctx.root.querySelector('.pr-board'), 'Hero saved');
      pose('proud');
      root.setTimeout(function() { finishForge(ctx); }, wait(ctx, 500));
    });
  }

  function finishForge(ctx) {
    var r = ensureRun(ctx);
    var f = forgeState(r);
    var elapsed = Math.max(1, Math.round((Date.now() - r.started) / 1000));
    var stars = starsOf(r.wrong, r.hints);
    var best = readJson('thinkaBest_forge');
    var clicks = f.clicks.reduce(function(a, b) { return a + b; }, 0);
    writeJson('thinkaBest_forge', {
      score: Math.max(Number(best.score) || 0, run.score),
      bestClicks: best.bestClicks ? Math.min(best.bestClicks, clicks) : clicks,
      fastestSec: best.fastestSec ? Math.min(best.fastestSec, elapsed) : elapsed,
      at: nowSec()
    });
    if (root.ThinkaMetrics && ThinkaMetrics.saveRun) {
      ThinkaMetrics.saveRun('forge', [nowSec(), run.score, stars, r.wrong, r.hints, r.seed]);
    }
    if (root.ThinkaCart) {
      ThinkaCart.version('w2-hero', 2);
    }
    if (r.overtime) {
      return;
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise({
        attempts: f.misses + 3,
        wrongAttempts: r.wrong,
        hintsUsed: r.hints,
        stars: stars,
        timeSec: elapsed,
        game: 'forge',
        level: 'blueprints',
        track: 'g4-9',
        grade: r.grade,
        seed: r.seed,
        meta: {
          rounds: 3,
          score: run.score,
          clicks: f.clicks,
          pars: f.rounds.map(function(bp) { return bp.par; }),
          blueprints: f.rounds.map(function(bp) { return bp.id; }),
          misses: f.misses,
          ghosts: f.ghosts,
          firstTryRate: r.firstTry / 3,
          theme: r.theme ? r.theme.id : ''
        }
      });
    }
  }

  // ---------------------------------------------------------------------
  // Studio Crew explore: Selection Mastery on Signal OS.

  var DRILLS = [
    {id: 'word', label: 'Double-click a word', keys: ['Double-click'], art: 'tap',
      why: 'One move grabs a whole word. No dragging.'},
    {id: 'line', label: 'Triple-click a line', keys: ['Triple-click'], art: 'tap',
      why: 'Three clicks take the whole line.'},
    {id: 'range', label: 'Shift-click a range', keys: ['Click', 'Shift-click'], art: 'line',
      why: 'Click the first, Shift-click the last. Everything between comes too.'},
    {id: 'multi', label: 'Ctrl-click to pick', keys: ['Ctrl-click'], art: 'tap',
      why: 'Ctrl adds or removes one item at a time.'},
    {id: 'lasso', label: 'Drag-select', keys: ['Drag a box'], art: 'drag',
      why: 'Start on empty space and sweep a box over items.'},
    {id: 'clip', label: 'Ctrl+C · V · Z · Y', keys: ['Ctrl+C', 'Ctrl+V', 'Ctrl+Z', 'Ctrl+Y'], art: 'undo',
      why: 'Copy, paste, undo, redo. Four keys, every app.'}
  ];

  function drillRail(active) {
    return '<div class="pr-card pr-gym">' +
      '<p class="pr-kicker">Selection Mastery</p><h2 class="pr-h">Six moves pros use</h2>' +
      '<ol class="pr-moves pr-moves--os">' + DRILLS.map(function(d, i) {
        return '<li class="pr-move' + (i < active ? ' is-done' : (i === active ? ' is-now' : '')) + '">' +
          '<span class="pr-num">' + (i + 1) + '</span><span>' + esc(d.label) + '</span>' +
          (i < active ? '<em aria-label="done">✓</em>' : '') + '</li>';
      }).join('') + '</ol>' + botBlock(active === 0 ? 'Shortcuts really are faster.' : 'Clean. Next one.') + '</div>';
  }

  function osShell(ctx, index, task, extraRight) {
    var d = DRILLS[index];
    var right = '<div class="pr-card pr-how">' +
      '<p class="pr-kicker">Drill ' + (index + 1) + ' of 6</p>' +
      '<div class="pr-how-art">' + ART().gesture(d.art) + '</div>' +
      '<p class="pr-task" data-critical id="prTask">' + task + '</p>' +
      '<div class="pr-keys">' + keycapsHtml(d.keys) + '</div>' + (extraRight || '') +
      '<p class="pr-small">' + esc(d.why) + '</p>' +
      '<p class="pr-oops" id="prOops" role="status"></p></div>';
    shell(ctx, {title: 'Selection Mastery', pips: DRILLS.map(function(m, i) {
      return i < index ? 'done' : (i === index ? 'now' : '');
    }), pipNames: DRILLS.map(function(m) { return m.label; }),
      stats: [{label: 'Score', id: 'prScore', value: run.score}]},
    drillRail(index), '<div class="pr-desk" id="prDesk" data-critical></div>', right,
    'Signal OS is a practice desktop · a few shortcuts only work in real apps');
    mountBot(index === 0 ? 'wave' : 'point');
    var desk = ThinkaOS.desktop(document.getElementById('prDesk'), {wallpaper: ART().osWallpaper()});
    var unroute = ThinkaOS.routeKeys(desk);
    ctx.onCleanup(unroute);
    return desk;
  }

  function drillWin(ctx, index) {
    run.score += 100;
    paintScore(ctx);
    stamp(ctx.root.querySelector('.pr-desk'), DRILLS[index].label + ' ✓');
    pose('cheer');
    if (index >= DRILLS.length - 1) {
      root.setTimeout(function() { ctx.finish(); }, wait(ctx, 400));
      return;
    }
    ctx.advance();
  }

  var DRILL_NOTES = ['Dune Dash notes', 'The jackal chases the hero at dusk', 'Level 2 has three water drops',
    'Playtest on Friday with Grade 5', 'Remember to save often'];

  function setupDrillWord(ctx) {
    ensureRun(ctx);
    var desk = osShell(ctx, 0, 'Double-click the word <b>jackal</b>.');
    var win = desk.open({id: 'notes', title: 'notes.txt', icon: 'Text', x: 30, y: 24, w: 540, h: 290});
    var app = ThinkaOS.notes(win, {name: 'notes.txt', lines: DRILL_NOTES});
    var done = false;
    app.on('selection', function(info) {
      if (!done && info.text.trim() === 'jackal') {
        done = true;
        drillWin(ctx, 0);
      }
    });
  }

  function setupDrillLine(ctx) {
    ensureRun(ctx);
    var target = DRILL_NOTES[2];
    var desk = osShell(ctx, 1, 'Triple-click the line that starts with <b>Level 2</b>.');
    var win = desk.open({id: 'notes', title: 'notes.txt', icon: 'Text', x: 30, y: 24, w: 540, h: 290});
    var app = ThinkaOS.notes(win, {name: 'notes.txt', lines: DRILL_NOTES});
    var done = false;
    app.on('selection', function(info) {
      if (!done && info.text.trim() === target) {
        done = true;
        drillWin(ctx, 1);
      }
    });
  }

  function drillFiles(ctx, index, task, names, cwdName) {
    var desk = osShell(ctx, index, task);
    var fs = ThinkaOS.createFs({name: 'Studio', children: [
      {name: 'art', children: []},
      {name: cwdName || 'inbox', children: names.map(function(name, i) {
        return {name: name, size: 2000 + i * 1733, modified: 1772450000 - i * 3600};
      })}
    ]});
    var win = desk.open({id: 'files', title: 'Files', icon: 'Folder', x: 20, y: 16, w: 600, h: 420});
    var app = ThinkaOS.files(win, fs, {cwd: '/Studio/' + (cwdName || 'inbox')});
    return {desk: desk, fs: fs, app: app};
  }

  function setupDrillRange(ctx) {
    ensureRun(ctx);
    var names = ['bg_dusk.png', 'coin.png', 'firefly.png', 'gate.png', 'jackal.png', 'moon.png', 'rock.png', 'star.png'];
    var want = names.slice(1, 6);
    var env = drillFiles(ctx, 2, 'Click <b>coin.png</b>, then Shift-click <b>moon.png</b>.', names);
    var done = false;
    env.app.on('select', function() {
      var got = env.app.selectedNames();
      if (!done && got.length === want.length && want.every(function(n) { return got.indexOf(n) !== -1; })) {
        done = true;
        drillWin(ctx, 2);
      }
    });
  }

  function setupDrillMulti(ctx) {
    ensureRun(ctx);
    var names = ['coin.wav', 'hero.png', 'hit.wav', 'jump.wav', 'level.json', 'notes.txt', 'theme.mp3'];
    var want = ['coin.wav', 'hit.wav', 'jump.wav'];
    var env = drillFiles(ctx, 3, 'Ctrl-click to pick only the three <b>.wav</b> files.', names, 'sfx');
    var done = false;
    env.app.on('select', function() {
      var got = env.app.selectedNames();
      if (!done && got.length === 3 && want.every(function(n) { return got.indexOf(n) !== -1; })) {
        done = true;
        drillWin(ctx, 3);
      }
    });
  }

  function setupDrillLasso(ctx) {
    ensureRun(ctx);
    var names = ['bush.png', 'cloud.png', 'rock_1.png', 'rock_2.png', 'rock_3.png', 'rock_4.png'];
    var want = names.slice(2, 6);
    var env = drillFiles(ctx, 4, 'From the empty space below the list, drag a box up over the four <b>rock</b> files.', names, 'tiles');
    var done = false;
    env.app.on('lasso', function(ids) {
      var got = env.app.selectedNames();
      if (!done && got.length === 4 && want.every(function(n) { return got.indexOf(n) !== -1; })) {
        done = true;
        drillWin(ctx, 4);
      }
    });
  }

  function setupDrillClip(ctx) {
    ensureRun(ctx);
    var env = drillFiles(ctx, 5, 'Select <b>hero.png</b>, press Ctrl+C, open <b>art</b>, press Ctrl+V.',
        ['coin.png', 'hero.png', 'moon.png'], 'inbox');
    var step = 0;
    var task = document.getElementById('prTask');
    env.app.on('paste', function(info) {
      if (step === 0 && info.mode === 'copy' && env.fs.get(info.dest).name === 'art') {
        step = 1;
        task.innerHTML = 'Pasted. Now press <b>Ctrl+Z</b> to undo it.';
        run.score += 30;
      }
    });
    env.app.on('undo', function() {
      if (step === 1) {
        step = 2;
        task.innerHTML = 'Gone. Press <b>Ctrl+Y</b> to redo.';
      }
    });
    env.app.on('redo', function() {
      if (step === 2) {
        step = 3;
        drillWin(ctx, 5);
      }
    });
  }

  // ---------------------------------------------------------------------
  // Studio Crew exercise: the Desk Speedrun.

  function speedState(r) {
    if (!r.speed) {
      r.speed = B().speedrun(r.grade, r.seed + (r.overtime ? 1000 : 0));
      r.speed.index = 0;
      r.speed.splits = [];
      r.speed.started = 0;
      r.speed.wrong = 0;
      r.speed.hints = 0;
      r.speed.catWrong = 0;
      r.speed.catDone = 0;
      r.speed.best = readJson('thinkaBest_speedrun');
    }
    return r.speed;
  }

  function splitsRail(s) {
    var pb = (s.best && s.best.splits) || [];
    var rows = s.tasks.map(function(t, i) {
      var mine = s.splits[i];
      var ghost = pb[i];
      var delta = '';
      if (mine != null && ghost != null) {
        var dd = mine - ghost;
        delta = '<em class="' + (dd <= 0 ? 'is-ahead' : 'is-behind') + '">' + (dd <= 0 ? '−' : '+') + Math.abs(dd).toFixed(1) + '</em>';
      }
      return '<li class="pr-split' + (i < s.index ? ' is-done' : (i === s.index ? ' is-now' : '')) +
        (t.kb ? ' is-kb' : '') + (t.cat ? ' is-cat' : '') + '">' +
        '<span class="pr-num">' + (i + 1) + '</span><span class="pr-split-name">' + (t.kb ? '<i class="pr-kbico" title="Keyboard only"></i>' : '') +
          esc(t.title) + '</span>' +
        '<b>' + (mine != null ? mine.toFixed(1) : (ghost != null ? '<small>' + ghost.toFixed(1) + '</small>' : '—')) + '</b>' + delta + '</li>';
    }).join('');
    return '<div class="pr-card pr-splits">' +
      '<div class="pr-clock"><small>Run</small><b id="prClock">00:00.0</b>' +
        '<span>Target ' + fmtTime(s.parSec).slice(0, 5) + (s.best && s.best.bestSec ? ' · Best ' + fmtTime(s.best.bestSec).slice(0, 5) : '') + '</span></div>' +
      '<div class="pr-ghostbar" title="Personal best ghost"><i id="prGhostPace"></i><b id="prMePace"></b></div>' +
      '<ol class="pr-splitlist">' + rows + '</ol></div>';
  }

  function taskCard(s, t) {
    return '<div class="pr-card pr-taskcard">' +
      '<p class="pr-kicker">Task ' + (s.index + 1) + ' of ' + s.tasks.length + ' · ' + esc(t.title) + '</p>' +
      '<div class="pr-badges">' + (t.kb ? '<span class="pr-badge pr-badge--kb"><i class="pr-kbico"></i>Keyboard only</span>' : '') +
        (t.cat ? '<span class="pr-badge pr-badge--cat">CAT · File management</span>' : '') +
        (t.mouseOnly ? '<span class="pr-badge">Mouse</span>' : '') + '</div>' +
      '<p class="pr-task pr-task--big" data-critical id="prTask">' + esc(t.text) + '</p>' +
      '<div class="pr-choices" id="prChoices"></div>' +
      '<button type="button" class="pr-hintbtn" id="prShowKeys" data-critical>Show the shortcut · hint</button>' +
      '<div class="pr-keys" id="prKeys" hidden>' + keycapsHtml((t.keys.keys || []).concat(t.kb ? [] : (t.keys.mouse || []))) + '</div>' +
      '<p class="pr-oops" id="prOops" role="status"></p>' +
      (s.tasks[s.index + 1] ? '<p class="pr-upnext"><small>Up next</small>' + esc(s.tasks[s.index + 1].title) +
        (s.tasks[s.index + 1].kb ? ' · keyboard only' : '') + '</p>' : '<p class="pr-upnext"><small>Up next</small>Your project</p>') +
      botBlock(t.kb ? 'Mouse parked. Hands on keys.' : (t.cat ? 'You will use this in CAT (Computer Applications Technology).' : 'Go go go.')) + '</div>';
  }

  var HERO_VIEW = null;

  function heroViewHtml() {
    if (!HERO_VIEW) {
      var bp = B().blueprint(16, 'thinka', 3);
      HERO_VIEW = ART().sprite(bp.grid, 16, 16, bp.palette, 'os-viewer-sprite');
    }
    return HERO_VIEW;
  }

  function setupSpeedrun(ctx) {
    var r = ensureRun(ctx);
    var s = speedState(r);
    var clockTimer = 0;
    ctx.onCleanup(function() {
      root.clearInterval(clockTimer);
    });
    if (!s.started) {
      s.started = Date.now();
    }

    function elapsed() {
      return (Date.now() - s.started) / 1000;
    }

    function tick() {
      var el = document.getElementById('prClock');
      var t = elapsed();
      if (el) {
        el.textContent = fmtTime(t);
      }
      var me = document.getElementById('prMePace');
      var gh = document.getElementById('prGhostPace');
      if (me) {
        me.style.left = Math.min(100, s.index / s.tasks.length * 100) + '%';
      }
      if (gh && s.best && s.best.splits && s.best.splits.length) {
        var done = 0;
        var acc = 0;
        s.best.splits.forEach(function(x) {
          acc += x;
          if (acc <= t) {
            done++;
          }
        });
        gh.style.left = Math.min(100, done / s.tasks.length * 100) + '%';
        gh.parentNode.classList.add('has-ghost');
      }
    }

    function show() {
      var t = s.tasks[s.index];
      var taskStart = Date.now();
      var world;
      var done = false;
      if (!t) {
        finishSpeedrun(ctx);
        return;
      }
      live('Task ' + (s.index + 1) + '/' + s.tasks.length, s.index + 1, s.tasks.length);
      shell(ctx, {title: 'Desk Speedrun', cat: r.grade >= 8, pips: exercisePips(s.index, s.tasks.length),
        pipNames: s.tasks.map(function(x) { return x.title; }),
        stats: [{label: 'Wrong', id: 'prWrong', value: String(s.wrong)}, {label: 'Score', id: 'prScore', value: run.score}]},
      taskCard(s, t), '<div class="pr-desk" id="prDesk" data-critical></div>', splitsRail(s),
      t.kb ? 'Keyboard only · arrows · Shift+arrows · F2 · Delete · Enter · Ctrl+A/C/X/V/Z/Y/F/S/B' :
          'Click · Shift-click · Ctrl-click · drag · right-click · or the shortcut');
      mountBot(t.kb ? 'think' : 'point');
      root.clearInterval(clockTimer);
      clockTimer = root.setInterval(tick, 100);
      tick();

      var desk = ThinkaOS.desktop(document.getElementById('prDesk'), {wallpaper: ART().osWallpaper()});
      var fs = ThinkaOS.createFs(t.fs);
      B().prepare(t, fs);
      world = {fs: fs, files: null, notes: null, snapped: {}, zoom: 100, answer: null, zipped: false};
      var filesApp = null;
      var notesApp = null;
      var viewerApp = null;
      var areaW = desk.area.clientWidth || 760;
      var areaH = desk.area.clientHeight || 480;
      if (t.windows.indexOf('files') !== -1) {
        var fw = desk.open({id: 'files', title: 'Files', icon: 'Folder', x: 14, y: 12,
          w: Math.min(areaW - 28, 660), h: Math.min(areaH - 24, 380), closable: false});
        filesApp = ThinkaOS.files(fw, fs, {cwd: t.cwd});
        world.files = filesApp.state;
      }
      if (t.windows.indexOf('notes') !== -1 || t.windows.indexOf('notes-float') !== -1) {
        var floating = t.windows.indexOf('notes-float') !== -1;
        var nw = desk.open({id: 'notes', title: t.notes.name, icon: 'Text',
          x: floating ? Math.round(areaW * 0.3) : 24, y: floating ? Math.round(areaH * 0.28) : 18,
          w: floating ? 300 : Math.min(areaW - 48, 560), h: floating ? 180 : Math.min(areaH - 40, 320), closable: false});
        notesApp = ThinkaOS.notes(nw, t.notes, {focus: !floating});
        world.notes = {lines: notesApp.lines(), saved: false, dirty: false, bold: ''};
      }
      if (t.windows.indexOf('viewer') !== -1) {
        var vw = desk.open({id: 'viewer', title: 'hero.png · Viewer', icon: 'Image', x: 40, y: 20,
          w: Math.min(areaW - 80, 520), h: Math.min(areaH - 40, 360), closable: false});
        viewerApp = ThinkaOS.viewer(vw, {name: 'hero.png', html: heroViewHtml()});
      }
      if (t.zone) {
        desk.showTarget(t.zone);
      }
      if (t.kb) {
        desk.setKeyboardOnly(true);
        if (filesApp) {
          var first = filesApp.visible()[0];
          if (first) {
            filesApp.state.cursor = first.id;
            filesApp.state.anchor = first.id;
            filesApp.paint();
          }
          desk.focus('files');
        }
        if (notesApp) {
          desk.focus('notes');
          root.setTimeout(function() {
            placeCaret(notesApp.page);
          }, 0);
        }
        if (viewerApp) {
          desk.focus('viewer');
        }
        desk.on('parked', function() {
          quip('Mouse is parked for this one.');
        });
      }
      var unroute = ThinkaOS.routeKeys(desk);
      ctx.onCleanup(unroute);

      document.getElementById('prShowKeys').addEventListener('click', function() {
        var keys = document.getElementById('prKeys');
        if (keys.hidden) {
          keys.hidden = false;
          s.hints++;
          run.hints++;
          ctx.useHint();
          pose('hint');
        }
      });

      function refresh() {
        if (notesApp) {
          world.notes.lines = notesApp.lines();
          world.notes.dirty = notesApp.state.dirty;
          world.notes.saved = !!notesApp.state.saved;
          world.notes.bold = notesApp.boldText();
        }
        if (viewerApp) {
          world.zoom = viewerApp.state.zoom;
        }
      }

      function wrong(verdict) {
        s.wrong++;
        if (t.cat) {
          s.catWrong++;
        }
        var w = document.getElementById('prWrong');
        if (w) {
          w.textContent = String(s.wrong);
        }
        oops(ctx, verdict.note);
        if (verdict.undo && verdict.restore) {
          verdict.restore();
        } else if (verdict.undo) {
          fs.undo();
          if (filesApp) {
            filesApp.paint();
          }
        }
      }

      function evaluate(entry) {
        if (done) {
          return;
        }
        refresh();
        var verdict = entry ? B().judge(t, entry, world) : null;
        if (verdict && verdict.wrong) {
          if (entry.op === 'replace') {
            verdict.restore = function() {
              notesApp.setLines(t.notes.lines);
            };
          }
          wrong(verdict);
          return;
        }
        if (B().check(t, world)) {
          done = true;
          var split = Math.round((Date.now() - taskStart) / 100) / 10;
          s.splits.push(split);
          if (t.cat) {
            s.catDone++;
          }
          run.score += 150 + Math.max(0, Math.round((t.expertSec * 2 - split) * 10));
          paintScore(ctx);
          clearOops();
          desk.setKeyboardOnly(false);
          pose('cheer');
          stamp(ctx.root.querySelector('.pr-desk'), t.title + ' · ' + split.toFixed(1) + ' s');
          s.index++;
          root.setTimeout(show, wait(ctx, 600));
        }
      }

      fs.onChange(function(entry) {
        if (entry.op === 'undo' || entry.op === 'redo') {
          evaluate(null);
          return;
        }
        evaluate(entry);
      });
      if (filesApp) {
        ['select', 'sort', 'lasso', 'paint'].forEach(function(name) {
          filesApp.on(name, function() {
            if (name !== 'paint') {
              evaluate(null);
            }
          });
        });
        filesApp.on('zip', function(res) {
          if (t.kind !== 'cat-zip') {
            return;
          }
          if (res.id && fs.get(res.id) && t.ids.path && fs.get(t.ids.path) &&
              fs.get(res.id).name === fs.get(t.ids.path).name + '.zip') {
            world.zipped = true;
            showZipChoices(t, world, fs, res, evaluate);
          } else {
            quip('Compress the ' + t.target.path.split('/').pop() + ' folder itself.');
          }
        });
      }
      if (notesApp) {
        notesApp.on('replace', function(info) {
          evaluate({op: 'replace', find: info.find, replace: info.replace});
        });
        ['save', 'format', 'input'].forEach(function(name) {
          notesApp.on(name, function() { evaluate(null); });
        });
      }
      if (viewerApp) {
        viewerApp.on('zoom', function() { evaluate(null); });
      }
      desk.on('snap', function(info) {
        world.snapped[info.id] = info.zone;
        evaluate(null);
      });
    }

    function placeCaret(el) {
      var range;
      var sel;
      if (!el || !document.createRange) {
        return;
      }
      el.focus();
      range = document.createRange();
      range.setStart(el.firstChild || el, 0);
      range.collapse(true);
      sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }

    function showZipChoices(t, world, fs, res, evaluate) {
      var host = document.getElementById('prChoices');
      host.innerHTML = '<p class="pr-small">' + esc(fs.get(t.ids.path).name) + ' folder ' + ThinkaOS.formatSize(res.raw) +
        ' → zip ' + ThinkaOS.formatSize(res.packed) + '</p>' + t.target.choices.map(function(c, i) {
          return '<button type="button" class="pr-choice" data-choice="' + i + '" data-critical>' + esc(c) + '</button>';
        }).join('');
      host.querySelectorAll('[data-choice]').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var choice = Number(btn.getAttribute('data-choice'));
          var verdict = B().judge(t, {op: 'answer', choice: choice}, world);
          if (verdict && verdict.wrong) {
            btn.classList.add('is-miss');
            s.wrong++;
            s.catWrong++;
            oops(ctx, verdict.note);
            return;
          }
          world.answer = choice;
          btn.classList.add('is-ok');
          evaluate(null);
        });
      });
    }

    show();
  }

  function finishSpeedrun(ctx) {
    var r = ensureRun(ctx);
    var s = speedState(r);
    var total = s.splits.reduce(function(a, b) { return a + b; }, 0);
    var runSec = Math.round(total * 10) / 10;
    var best = s.best || {};
    var score = B().speedScore(runSec, s.wrong, s.parSec);
    run.score += score;
    if (!best.bestSec || runSec + 5 * s.wrong < best.bestSec) {
      writeJson('thinkaBest_speedrun', {bestSec: Math.round((runSec + 5 * s.wrong) * 10) / 10, splits: s.splits.slice(),
        score: Math.max(Number(best.score) || 0, score), grade: r.grade, at: nowSec()});
    } else if (score > (Number(best.score) || 0)) {
      best.score = score;
      writeJson('thinkaBest_speedrun', best);
    }
    if (root.ThinkaMetrics && ThinkaMetrics.saveRun) {
      ThinkaMetrics.saveRun('speedrun', [nowSec(), score, starsOf(s.wrong, s.hints), s.wrong, s.hints, r.seed, runSec]);
    }
    if (r.grade >= 8) {
      var cat = readJson('thinkaCat_t1');
      cat.files = Math.max(Number(cat.files) || 0, starsOf(s.catWrong, 0));
      writeJson('thinkaCat_t1', cat);
    }
    r.speedDone = {runSec: runSec, score: score};
    if (r.overtime) {
      if (root.ThinkaBonus && ThinkaBonus.recordRound) {
        ThinkaBonus.recordRound('t1w2', true);
      }
      offerMore(r);
      return;
    }
    ctx.advance();
  }

  // ---------------------------------------------------------------------
  // Studio Crew: project folder, then the sprite editor on Signal OS.

  function setupProject(ctx) {
    var r = ensureRun(ctx);
    var strict = r.grade >= 9;
    var cart = root.ThinkaCart ? ThinkaCart.read() : null;
    var title = (cart && cart.title) || '';
    live('Project folder', 2, 4);
    var left = '<div class="pr-card pr-brief">' +
      '<p class="pr-kicker">Your game · project setup</p><h2 class="pr-h">Make the project folder</h2>' +
      '<label class="pr-field-label">Game title<input id="prTitle" class="pr-input" type="text" maxlength="28" ' +
        'placeholder="Dune Dash" value="' + esc(title) + '" data-critical spellcheck="false"></label>' +
      (strict ? '<p class="pr-rule"><b>Naming rule</b> lowercase words joined by hyphens: <code>dune-dash</code></p>' :
          '<p class="pr-small">The folder takes your game\'s name.</p>') +
      '<ol class="pr-checklist" id="prChecks"></ol>' +
      '<button type="button" class="pr-go" id="prProjectDone" data-critical disabled>Folder ready</button>' +
      botBlock('New folder, then F2 to name it.') + '</div>';
    var right = '<div class="pr-card pr-how"><p class="pr-kicker">How</p>' +
      '<p class="pr-task">Open Studio · New folder · F2 to rename · Enter to open it · New folder × 3</p>' +
      '<div class="pr-keys">' + keycapsHtml(['F2', 'Enter', 'Ctrl+ArrowUp']) + '</div>' +
      '<div class="pr-tree" id="prTree"></div></div>';
    shell(ctx, {title: 'Your Project', pips: exercisePips(1, 4), pipNames: ['Speedrun', 'Project', 'World', 'Hero'],
      stats: [{label: 'Score', id: 'prScore', value: run.score}]},
    left, '<div class="pr-desk" id="prDesk" data-critical></div>', right,
    'Right-click for New folder · F2 renames · Enter opens · nothing here is marked wrong');
    mountBot('think');
    var desk = ThinkaOS.desktop(document.getElementById('prDesk'), {wallpaper: ART().osWallpaper()});
    var fs = ThinkaOS.createFs({name: 'Studio', children: [{name: 'inbox', children: []}, {name: 'shared', children: []}]});
    var areaW = desk.area.clientWidth || 760;
    var areaH = desk.area.clientHeight || 480;
    var win = desk.open({id: 'files', title: 'Files', icon: 'Folder', x: 14, y: 12, w: Math.min(areaW - 28, 640),
      h: Math.min(areaH - 24, 380), closable: false});
    var app = ThinkaOS.files(win, fs, {cwd: '/Studio'});
    ctx.onCleanup(ThinkaOS.routeKeys(desk));
    var input = document.getElementById('prTitle');

    function folderName() {
      var t = input.value.trim();
      return strict ? B().slug(t) : t;
    }

    function status() {
      var want = folderName();
      var proj = want ? fs.byPath('/Studio/' + want) : null;
      var ok = {
        title: input.value.trim().length >= 2,
        folder: !!proj && proj.dir && B().projectNameOk(proj.name, r.grade),
        art: !!proj && !!fs.byPath('/Studio/' + want + '/art'),
        code: !!proj && !!fs.byPath('/Studio/' + want + '/code'),
        docs: !!proj && !!fs.byPath('/Studio/' + want + '/docs')
      };
      var rows = [
        ['title', 'Type your game title'],
        ['folder', 'Folder /Studio/' + (want || '…')],
        ['art', '/' + (want || '…') + '/art'],
        ['code', '/' + (want || '…') + '/code'],
        ['docs', '/' + (want || '…') + '/docs']
      ];
      document.getElementById('prChecks').innerHTML = rows.map(function(row) {
        return '<li class="' + (ok[row[0]] ? 'is-ok' : '') + '"><i>' + (ok[row[0]] ? '✓' : '') + '</i>' + esc(row[1]) + '</li>';
      }).join('');
      var all = ok.title && ok.folder && ok.art && ok.code && ok.docs;
      document.getElementById('prProjectDone').disabled = !all;
      var tree = '';
      function walk(id, depth) {
        fs.sorted(id, 'name', 'asc').forEach(function(node) {
          if (node.dir) {
            tree += '<div style="padding-left:' + (depth * 14) + 'px">' + ThinkaOS.fileIcon('Folder') + esc(node.name) + '</div>';
            walk(node.id, depth + 1);
          }
        });
      }
      tree += '<div>' + ThinkaOS.fileIcon('Folder') + 'Studio</div>';
      walk(fs.rootId, 1);
      document.getElementById('prTree').innerHTML = tree;
      return all;
    }
    input.addEventListener('input', status);
    fs.onChange(function() {
      status();
    });
    status();
    document.getElementById('prProjectDone').addEventListener('click', function() {
      if (!status()) {
        return;
      }
      var name = folderName();
      if (root.ThinkaCart) {
        ThinkaCart.patch('grade', r.grade);
        if (!ThinkaCart.read().title) {
          ThinkaCart.patch('title', input.value.trim());
        }
        ThinkaCart.patch('project', {title: input.value.trim(), path: '/Studio/' + name,
          folders: ['art', 'code', 'docs'], convention: strict ? 'kebab-case' : 'free'});
      }
      r.project = {title: input.value.trim(), path: '/Studio/' + name};
      stamp(ctx.root.querySelector('.pr-desk'), 'Project ready');
      ctx.advance();
    });
    void app;
  }

  function setupSprite(ctx) {
    var r = ensureRun(ctx);
    live('Hero sprite', 4, 4);
    var pal = heroPalette(r);
    var proj = r.project || (root.ThinkaCart && ThinkaCart.read().project) || {path: '/Studio/my-game'};
    var left = '<div class="pr-card pr-forge">' +
      '<p class="pr-kicker">Your game · choice 2</p><h2 class="pr-h">Draw your hero</h2>' +
      '<p class="pr-small">Saves to <code>' + esc(proj.path) + '/art/hero.png</code></p>' +
      '<div class="pr-stagebox"><div class="pr-stagebox-bg">' + ART().themeScene(r.theme ? r.theme.id : 'karoo-dusk', pal, 'pr-theme-mid') +
        '</div><div class="pr-herolive" id="prHeroLive"></div></div>' +
      '<div class="pr-keys">' + keycapsHtml(['Ctrl+Z', 'Ctrl+Y', 'Ctrl+C', 'Ctrl+V', 'Ctrl+S']) + '</div>' +
      botBlock('Ctrl+S saves. Frame 2 makes it walk.') + '</div>';
    var right = '<div class="pr-card pr-tools">' +
      '<p class="pr-kicker">Tools</p><div class="pr-toolgrid">' +
        toolButtons(['pencil', 'fill', 'line', 'mirror', 'select']) + '</div>' +
      '<p class="pr-kicker">Palette</p><div class="pr-swatches">' + swatches(pal, 1) + '</div>' +
      '<div class="pr-undo"><button type="button" class="pr-mini" data-act="undo">' + ART().tool('undo') + 'Undo</button>' +
      '<button type="button" class="pr-mini" data-act="redo">' + ART().tool('redo') + 'Redo</button></div>' +
      '<button type="button" class="pr-mini pr-wide" id="prCopyFrame">' + ART().tool('copy') + 'Copy frame 1 → frame 2</button>' +
      '<p class="pr-small" id="prPixels">0 pixels</p>' +
      '<button type="button" class="pr-go" id="prSaveHero" data-critical disabled>Save hero · Ctrl+S</button></div>';
    shell(ctx, {title: 'Your Project', pips: exercisePips(3, 4), pipNames: ['Speedrun', 'Project', 'World', 'Hero'],
      stats: [{label: 'Score', id: 'prScore', value: run.score}]},
    left, '<div class="pr-desk" id="prDesk" data-critical></div>', right,
    'Sprite Editor: draw your game picture · mirror · select and move · Ctrl+S saves');
    mountBot('wave');
    var desk = ThinkaOS.desktop(document.getElementById('prDesk'), {wallpaper: ART().osWallpaper()});
    var areaW = desk.area.clientWidth || 760;
    var areaH = desk.area.clientHeight || 480;
    var win = desk.open({id: 'sprite', title: 'Sprite Editor · hero.png', icon: 'Image', x: 12, y: 10,
      w: areaW - 24, h: areaH - 20, closable: false});
    win.body.innerHTML = '<div class="pr-board pr-board--os">' +
      '<div class="pr-tabs"></div><div class="pr-paper pr-paper--hero" id="prPaper"></div></div>';
    var boardHost = win.body.querySelector('.pr-board');
    var saved = false;
    function doSave() {
      if (saved || !studioApi.save()) {
        return true;
      }
      saved = true;
      stamp(ctx.root.querySelector('.pr-desk'), 'hero.png saved');
      pose('proud');
      root.setTimeout(function() { finishStudio(ctx); }, wait(ctx, 500));
      return true;
    }
    var studioApi = heroStudio(ctx, boardHost, {extraKeys: {'Ctrl+S': doSave}});
    boardHost.querySelector('.pr-tabs').outerHTML = slotTabs(studioApi.slots);
    studioApi.bind(ctx.root);
    studioApi.load('hero');
    ctx.root.querySelectorAll('[data-slotid]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        studioApi.load(btn.getAttribute('data-slotid'));
      });
    });
    document.getElementById('prCopyFrame').addEventListener('click', studioApi.copyFrame);
    document.getElementById('prSaveHero').addEventListener('click', doSave);
  }

  function finishStudio(ctx) {
    var r = ensureRun(ctx);
    var s = speedState(r);
    var elapsed = Math.max(1, Math.round((Date.now() - r.started) / 1000));
    var stars = starsOf(s.wrong, s.hints);
    if (root.ThinkaCart) {
      ThinkaCart.version('w2-hero', 2);
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise({
        attempts: s.tasks.length + s.wrong,
        wrongAttempts: s.wrong,
        hintsUsed: s.hints,
        stars: stars,
        timeSec: elapsed,
        game: 'speedrun',
        level: 'desk',
        track: 'g4-9',
        grade: r.grade,
        seed: r.seed,
        meta: {
          tasks: s.tasks.length,
          score: run.score,
          runSec: r.speedDone ? r.speedDone.runSec : 0,
          parSec: s.parSec,
          splits: s.splits,
          kinds: s.tasks.map(function(t) { return (t.kb ? 'kb:' : '') + t.kind; }),
          kbTasks: s.tasks.filter(function(t) { return t.kb; }).length,
          catTasks: s.catDone,
          catWrong: s.catWrong,
          theme: r.theme ? r.theme.id : '',
          project: r.project ? r.project.path : ''
        }
      });
    }
  }

  // ---------------------------------------------------------------------
  // Overtime ("Keep going"): a new seed, then back to the bonus chain.

  function offerMore(r) {
    if (root.ThinkaBonus && ThinkaBonus.offerKeepGoing) {
      ThinkaBonus.offerKeepGoing({week: 2, lessonId: 't1w2', band: senior(r.grade) ? 'senior' : 'intermediate',
        grade: r.grade});
    }
  }

  function setupOvertime(ctx) {
    run = null;
    var r = ensureRun(ctx, true);
    if (senior(r.grade)) {
      setupSpeedrun(ctx);
      return;
    }
    ctx.advance = function() {
      if (root.ThinkaBonus && ThinkaBonus.recordRound) {
        ThinkaBonus.recordRound('t1w2', true);
      }
      offerMore(r);
    };
    setupBlueprints(ctx);
  }

  // ---------------------------------------------------------------------

  function scenes(band, grade) {
    var g = Math.max(4, Math.min(9, Number(grade) || (band === 'senior' ? 8 : 5)));
    if (senior(g)) {
      return [
        {id: 'sel-word', caption: '', setup: setupDrillWord},
        {id: 'sel-line', caption: '', setup: setupDrillLine},
        {id: 'sel-range', caption: '', setup: setupDrillRange},
        {id: 'sel-multi', caption: '', setup: setupDrillMulti},
        {id: 'sel-lasso', caption: '', setup: setupDrillLasso},
        {id: 'sel-clip', caption: '', setup: setupDrillClip}
      ];
    }
    return [
      {id: 'gym-tap', caption: '', setup: setupGymTap},
      {id: 'gym-drag', caption: '', setup: setupGymDrag},
      {id: 'gym-line', caption: '', setup: setupGymLine},
      {id: 'gym-erase', caption: '', setup: setupGymErase},
      {id: 'gym-zoom', caption: '', setup: setupGymZoom},
      {id: 'gym-undo', caption: '', setup: setupGymUndo}
    ];
  }

  function exercise(band, grade) {
    var g = Math.max(4, Math.min(9, Number(grade) || (band === 'senior' ? 8 : 5)));
    if (senior(g)) {
      return [
        {id: 'speedrun', caption: '', setup: setupSpeedrun},
        {id: 'project', caption: '', setup: setupProject},
        {id: 'theme', caption: '', setup: setupTheme},
        {id: 'sprite', caption: '', setup: setupSprite}
      ];
    }
    return [
      {id: 'blueprints', caption: '', setup: setupBlueprints},
      {id: 'theme', caption: '', setup: setupTheme},
      {id: 'forge', caption: '', setup: setupForge}
    ];
  }


  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function phaserLabScene(g) {
    return [{
      id: 'phaser-lab',
      caption: '',
      setup: function(ctx) {
        var grade = Number(ctx.grade) || g || 5;
        root.ThinkaW2Phaser && root.ThinkaW2Phaser.mount(ctx.root, {
          grade: grade,
          fast: !!ctx.fast,
          onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
          onComplete: function(stats) {
            try {
              root.localStorage.setItem('thinkaLesson_t1w2_exercise', '1');
              root.localStorage.setItem('thinkaLesson_t1w2_explainer', '1');
            } catch (e) {}
            if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
              root.ThinkaClass.reportProgress('t1w2', 'exercise', stats.stars || 3);
            }
            if (ctx.finish) ctx.finish();
            else if (ctx.done) ctx.done();
          }
        });
        ctx.onCleanup(function() { if (root.ThinkaW2Phaser) root.ThinkaW2Phaser.destroy(); });
      }
    }];
  }

  var origPrScenes = scenes;
  scenes = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW2Phaser && root.ThinkaW2Phaser.canUse()) {
      return phaserLabScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origPrScenes(band, grade);
  };
  var origPrExercise = exercise;
  exercise = function(band, grade) {
    if (wantsPhaserMode() && root.ThinkaW2Phaser && root.ThinkaW2Phaser.canUse()) {
      return phaserLabScene(grade || (band === 'senior' ? 8 : 5));
    }
    return origPrExercise(band, grade);
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.precision = {
    id: 'precision',
    scenes: scenes,
    exercise: exercise,
    overtime: setupOvertime,
    wipe: true
  };
  root.ThinkaPrecision = {
    editor: editor,
    ensureRun: ensureRun,
    setupOvertime: setupOvertime,
    /** Test and teacher replay hook: the run in progress. */
    peek: function() {
      return run;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
