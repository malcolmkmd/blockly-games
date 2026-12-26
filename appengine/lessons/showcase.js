/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Grades 1–3 Week 8 showcase piece (term1-2027-plan.md §(f2.3)): about
 * three minutes straight after the Signal Tower, no tap-through. Each
 * child makes one creation of their own for the parent report's showcase
 * page, saved as thinkaShowcase_t1 (≤ 16 KB, synced like any progress key):
 *
 *  · Grade 1: a stamped scene. Pick a backdrop (Karoo Trails, Fynbos
 *    Garden, Tidepool Coast), tap or drag up to 12 stamps and Thinka Bot,
 *    colour them from 4 swatches, pick a title from 3.
 *  · Grade 2: the scene (plus arrow stamps for a Thinka Bot route), or a
 *    three-picture story: beginning, middle and end, one word under each.
 *  · Grade 3: a Turtle picture made with repeat blocks (star, flower,
 *    shape, spiral, waves) in 4 colours, or the story with a sentence per
 *    picture. Type a title.
 *
 * Never marked: no stars, no wrong attempts. Save waits until there is
 * enough to show. Coming back loads the saved piece so it can be improved.
 */
(function(root) {
  var A = function() { return root.ThinkaShowcaseArt; };
  var KEY = 'thinkaShowcase_t1';
  var MAX_SCENE = 12;
  var MAX_PANEL = 6;
  var MAX_DRAWINGS = 8;

  var TITLES = {
    karoo: ['My Karoo day', 'Sunset on the trail', 'The windpump hill'],
    fynbos: ['My fynbos garden', 'The busy bees', 'Flowers for Thinka'],
    coast: ['A day at the coast', 'The lighthouse rocks', 'Crab beach']
  };

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function sfx(name) {
    if (root.ThinkaSfx && ThinkaSfx.play) {
      ThinkaSfx.play(name);
    }
  }

  function read() {
    try {
      var raw = root.localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function write(piece) {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(piece));
      return true;
    } catch (err) {
      return false;
    }
  }

  function gradeOf(ctx) {
    var g = Number(ctx && ctx.grade) || Number(root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || 2;
    return Math.max(1, Math.min(3, g));
  }

  /** A small PNG of the piece for the hub and the launch wall (≤ 6 KB, may be ''). */
  function thumbOf(piece, done) {
    var svgText = A().svg(piece).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    var story = piece.kind === 'story';
    var img = new root.Image();
    var finished = false;
    function finish(url) {
      if (!finished) {
        finished = true;
        done(url || '');
      }
    }
    img.onload = function() {
      var sizes = story ? [[240, 60], [180, 45]] : [[160, 100], [120, 75], [96, 60]];
      for (var i = 0; i < sizes.length; i++) {
        var c = document.createElement('canvas');
        c.width = sizes[i][0];
        c.height = sizes[i][1];
        var g = c.getContext('2d');
        g.drawImage(img, 0, 0, c.width, c.height);
        var tries = [['image/png'], ['image/webp', 0.75], ['image/jpeg', 0.7]];
        for (var t = 0; t < tries.length; t++) {
          var url = '';
          try {
            url = c.toDataURL(tries[t][0], tries[t][1]);
          } catch (err) {
            url = '';
          }
          if (url.indexOf('data:' + tries[t][0]) === 0 && url.length <= A().MAX_THUMB) {
            finish(url);
            return;
          }
        }
      }
      finish('');
    };
    img.onerror = function() { finish(''); };
    root.setTimeout(function() { finish(''); }, 1500);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
  }

  /**
   * Mount the showcase maker in ctx.root. opts: {grade, onSaved(piece)}.
   */
  function setup(ctx, opts) {
    var o = opts || {};
    var grade = Math.max(1, Math.min(3, Number(o.grade) || gradeOf(ctx)));
    // The maker owns the frame under the lesson bar (no scrolling at 1366×768).
    document.body.classList.add('is-showcase');
    var bar = document.querySelector('.xp-bar');
    if (bar) {
      document.body.style.setProperty('--sc-top', Math.ceil(bar.getBoundingClientRect().bottom) + 'px');
    }
    if (ctx.onCleanup) {
      ctx.onCleanup(function() {
        document.body.classList.remove('is-showcase');
      });
    }
    var old = read();
    var kinds = grade === 1 ? ['scene'] : (grade === 2 ? ['scene', 'story'] : ['turtle', 'story']);
    var st = {
      kind: old && kinds.indexOf(old.kind) !== -1 ? old.kind : kinds[0],
      world: (old && old.world) || 'karoo',
      stamps: old && old.kind === 'scene' ? JSON.parse(JSON.stringify(old.data.stamps || [])) : [],
      panels: old && old.kind === 'story' ? JSON.parse(JSON.stringify(old.data.panels)) : [
        {world: 'karoo', stamps: [], caption: ''}, {world: 'karoo', stamps: [], caption: ''}, {world: 'karoo', stamps: [], caption: ''}],
      panel: 0,
      strokes: old && old.kind === 'turtle' ? JSON.parse(JSON.stringify(old.data.strokes || [])) : [],
      shapes: old && old.kind === 'turtle' ? JSON.parse(JSON.stringify(old.data.shapes || [])) : [],
      sky: old && old.kind === 'turtle' && old.data.sky === 'paper' ? 'paper' : 'night',
      tool: '',
      colour: 0,
      sel: -1,
      shape: 'star',
      times: 5,
      size: 30,
      title: (old && old.title) || '',
      saving: false
    };
    if (!st.tool) {
      st.tool = A().WORLDS[st.world].stamps[0];
    }

    function curStamps() {
      return st.kind === 'story' ? st.panels[st.panel].stamps : st.stamps;
    }

    function curWorld() {
      return st.kind === 'story' ? st.panels[st.panel].world : st.world;
    }

    function maxStamps() {
      return st.kind === 'story' ? MAX_PANEL : MAX_SCENE + 1;
    }

    function prompt() {
      if (st.kind === 'turtle') {
        return 'Pick a shape and a repeat, then tap the sky to draw it.';
      }
      if (st.kind === 'story') {
        return 'Make three pictures: beginning, middle, end. ' + (grade === 3 ? 'Write a sentence' : 'Type one word') + ' under each.';
      }
      return grade === 1 ? 'Pick a place. Tap a stamp, then tap the picture.' : 'Stamp your scene. Arrow stamps make a route for Thinka Bot.';
    }

    function ready() {
      if (!String(st.title).trim()) {
        return false;
      }
      if (st.kind === 'scene') {
        return st.stamps.length >= 3;
      }
      if (st.kind === 'story') {
        return st.panels.every(function(p) { return p.stamps.length >= 1 && String(p.caption).trim().length >= 1; });
      }
      return st.strokes.length >= 2;
    }

    function piece() {
      var data;
      if (st.kind === 'scene') {
        data = {stamps: st.stamps};
      } else if (st.kind === 'story') {
        data = {panels: st.panels};
      } else {
        data = {sky: st.sky, strokes: st.strokes, shapes: st.shapes};
      }
      return A().clean({kind: st.kind, title: st.title, world: st.kind === 'story' ? st.panels[0].world : st.world, data: data, grade: grade});
    }

    function shell() {
      var world = curWorld();
      var W = A().WORLDS[world];
      var kindTabs = kinds.length > 1 ? '<div class="sc-kinds">' + kinds.map(function(k) {
        var label = {scene: 'Stamp a scene', story: 'Three-picture story', turtle: 'Turtle picture'}[k];
        return '<button type="button" class="sc-kind' + (st.kind === k ? ' is-on' : '') + '" data-kind="' + k + '" data-critical>' + label + '</button>';
      }).join('') + '</div>' : '';
      var worlds = st.kind === 'turtle' ? '<p class="sc-label">Sky</p><div class="sc-worlds">' + ['night', 'paper'].map(function(s) {
        return '<button type="button" class="sc-world' + (st.sky === s ? ' is-on' : '') + '" data-sky="' + s + '" data-critical><svg viewBox="0 0 320 200">' +
          A().backdrop('karoo', s === 'night' ? 'night' : 'paper') + '</svg><span>' + (s === 'night' ? 'Night sky' : 'Day') + '</span></button>';
      }).join('') + '</div>' : '<p class="sc-label">Place</p><div class="sc-worlds">' + A().WORLD_IDS.map(function(id) {
        return '<button type="button" class="sc-world' + (world === id ? ' is-on' : '') + '" data-world="' + id + '" data-critical><svg viewBox="0 0 320 200">' +
          A().backdrop(id) + '</svg><span>' + esc(A().WORLDS[id].label) + '</span></button>';
      }).join('') + '</div>';
      var swatches = '<p class="sc-label">Colour</p><div class="sc-swatches">' + W.colours.map(function(c, i) {
        return '<button type="button" class="sc-swatch' + (st.colour === i ? ' is-on' : '') + '" data-colour="' + i + '" style="--sw:' + c + '" aria-label="colour ' + (i + 1) + '" data-critical></button>';
      }).join('') + '</div>';
      var titleBox = '<p class="sc-label">Title</p>' + (grade === 1 ? '<div class="sc-titles">' + TITLES[st.kind === 'story' ? st.panels[0].world : st.world].map(function(t) {
        return '<button type="button" class="sc-title' + (st.title === t ? ' is-on' : '') + '" data-title="' + esc(t) + '" data-critical>' + esc(t) + '</button>';
      }).join('') + '</div>' : '<input type="text" class="sc-input" id="scTitle" maxlength="40" value="' + esc(st.title) + '" placeholder="' +
        esc(TITLES[st.world][0]) + '" aria-label="title" data-critical>');
      var left = kindTabs + worlds + swatches + titleBox;
      var tray;
      if (st.kind === 'turtle') {
        tray = '<p class="sc-label">Shape</p><div class="sc-shapes">' + Object.keys(A().SHAPES).map(function(s) {
          return '<button type="button" class="sc-shape' + (st.shape === s ? ' is-on' : '') + '" data-shape="' + s + '" data-critical><svg viewBox="0 0 320 200">' +
            '<path d="' + A().turtlePath(s, 5, 60, 160, 100) + '" fill="none" stroke="#241C35" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg><span>' +
            esc(A().SHAPES[s].label) + '</span></button>';
        }).join('') + '</div>' +
          '<div class="sc-steppers"><div class="sc-stepper"><span>Repeat</span><button type="button" id="scTimesDown" data-critical>−</button><b id="scTimes">' + st.times +
          '</b><button type="button" id="scTimesUp" data-critical>+</button></div>' +
          '<div class="sc-stepper"><span>Size</span><button type="button" id="scSizeDown" data-critical>−</button><b id="scSize">' + st.size + '</b><button type="button" id="scSizeUp" data-critical>+</button></div></div>' +
          '<p class="sc-block" id="scBlock">' + esc(A().shapeBlock(st.shape, st.times, st.size)) + '</p>';
      } else {
        var ids = W.stamps.concat(grade >= 2 && st.kind === 'scene' ? A().ARROWS : []);
        tray = '<p class="sc-label">Stamps</p><div class="sc-stamps' + (ids.length > 12 ? ' is-more' : '') + '">' + ids.map(function(id) {
          return '<button type="button" class="sc-stamp' + (st.tool === id ? ' is-on' : '') + '" data-stamp="' + id + '" aria-label="' + esc(A().LABELS[id]) + '" title="' +
            esc(A().LABELS[id]) + '" data-critical><svg viewBox="-24 -24 48 48">' + A().stampSvg(id, W.colours[st.colour]) + '</svg></button>';
        }).join('') + '</div>' +
          (grade >= 2 ? '<div class="sc-steppers"><div class="sc-stepper"><span>Size</span><button type="button" id="scSmaller" data-critical>−</button>' +
            '<button type="button" id="scBigger" data-critical>+</button></div></div>' : '');
      }
      var panelTabs = st.kind === 'story' ? '<div class="sc-panels">' + ['Beginning', 'Middle', 'End'].map(function(name, i) {
        var p = st.panels[i];
        var ok = p.stamps.length && String(p.caption).trim();
        return '<button type="button" class="sc-paneltab' + (st.panel === i ? ' is-on' : '') + (ok ? ' is-done' : '') + '" data-panel="' + i + '" data-critical>' + (i + 1) + ' · ' + name + '</button>';
      }).join('') + '</div>' : '';
      var caption = st.kind === 'story' ? '<input type="text" class="sc-input sc-caption" id="scCaption" maxlength="' + (grade === 3 ? 60 : 14) + '" value="' +
        esc(st.panels[st.panel].caption) + '" placeholder="' + (grade === 3 ? 'Write a sentence for this picture' : 'One word') + '" aria-label="caption" data-critical>' : '';
      ctx.root.innerHTML = '<div class="sc-app" data-grade="' + grade + '" data-kind="' + st.kind + '">' +
        '<header class="sc-head"><div class="sc-bot">' + (ctx.robot ? ctx.robot() : '') + '</div><div><p class="sc-kicker">Showcase · for your family</p>' +
          '<h2 class="sc-h">Make your picture</h2><p class="sc-prompt" id="scPrompt">' + esc(prompt()) + '</p></div>' +
          '<span class="sc-count" id="scCount"></span></header>' +
        '<div class="sc-body"><aside class="sc-left">' + left + '</aside>' +
          '<main class="sc-centre">' + panelTabs + '<div class="sc-canvas" id="scCanvas" data-critical></div>' + caption + '</main>' +
          '<aside class="sc-right">' + tray + '</aside></div>' +
        '<footer class="sc-foot"><button type="button" class="sc-btn" id="scUndo" data-critical>Undo</button>' +
          '<button type="button" class="sc-btn" id="scClear" data-critical>Start again</button>' +
          '<span class="sc-note" id="scNote"></span>' +
          '<button type="button" class="sc-save" id="scSave" data-critical>Save my picture</button></footer></div>';
      if (ctx.setFace) {
        ctx.setFace('proud');
      }
      bind();
      paint();
    }

    function paint() {
      var host = document.getElementById('scCanvas');
      if (!host) {
        return;
      }
      var p = piece();
      if (st.kind === 'story') {
        var pan = st.panels[st.panel];
        host.innerHTML = '<svg class="sc-art" viewBox="0 0 320 200" id="scSvg">' + A().backdrop(pan.world) + stampsSvg(pan.stamps, A().WORLDS[pan.world].colours) + '</svg>';
      } else if (st.kind === 'turtle') {
        host.innerHTML = A().svg(p, {cls: 'sc-art'}).replace('<svg ', '<svg id="scSvg" ');
      } else {
        host.innerHTML = '<svg class="sc-art" viewBox="0 0 320 200" id="scSvg">' + A().backdrop(st.world) + stampsSvg(st.stamps, A().WORLDS[st.world].colours) + '</svg>';
      }
      var count = document.getElementById('scCount');
      if (st.kind === 'turtle') {
        count.textContent = st.strokes.length + ' / ' + MAX_DRAWINGS + ' drawings';
      } else {
        count.textContent = curStamps().length + ' / ' + maxStamps() + ' stamps';
      }
      var ok = ready();
      var save = document.getElementById('scSave');
      save.disabled = !ok || st.saving;
      document.getElementById('scNote').textContent = ok ? 'Ready when you are.' : need();
      bindCanvas();
    }

    function need() {
      if (st.kind === 'scene' && st.stamps.length < 3) {
        return 'Add ' + (3 - st.stamps.length) + ' more stamp' + (st.stamps.length === 2 ? '' : 's') + '.';
      }
      if (st.kind === 'turtle' && st.strokes.length < 2) {
        return 'Draw ' + (2 - st.strokes.length) + ' more.';
      }
      if (st.kind === 'story') {
        var i = st.panels.map(function(p) { return p.stamps.length >= 1 && String(p.caption).trim().length >= 1; }).indexOf(false);
        if (i !== -1) {
          return 'Picture ' + (i + 1) + ' needs a stamp and ' + (grade === 3 ? 'a sentence.' : 'a word.');
        }
      }
      return grade === 1 ? 'Pick a title.' : 'Type a title.';
    }

    function stampsSvg(list, colours) {
      return list.map(function(s, i) {
        var sc = Number(s[3]) || 1;
        return '<g class="sc-placed' + (st.sel === i ? ' is-sel' : '') + '" data-i="' + i + '" transform="translate(' + s[1] + ' ' + s[2] + ') scale(' + sc + ')">' +
          (st.sel === i ? '<circle r="24" fill="none" stroke="#FF5A1F" stroke-width="2" stroke-dasharray="4 3"/>' : '') +
          A().stampSvg(s[0], colours[s[4] % 4]) + '<circle r="22" fill="transparent"/></g>';
      }).join('');
    }

    function toSvg(ev) {
      var svg = document.getElementById('scSvg');
      var r = svg.getBoundingClientRect();
      return {x: Math.max(8, Math.min(312, (ev.clientX - r.left) / r.width * 320)), y: Math.max(8, Math.min(192, (ev.clientY - r.top) / r.height * 200))};
    }

    function bindCanvas() {
      var svg = document.getElementById('scSvg');
      if (!svg) {
        return;
      }
      var drag = null;
      svg.addEventListener('pointerdown', function(ev) {
        var g = ev.target.closest('.sc-placed');
        if (g && st.kind !== 'turtle') {
          // Select in place (no repaint mid-drag, or the listeners go with the old picture).
          st.sel = Number(g.getAttribute('data-i'));
          drag = {i: st.sel, moved: false};
          svg.querySelectorAll('.sc-placed').forEach(function(el) { el.classList.toggle('is-sel', el === g); });
          try {
            svg.setPointerCapture(ev.pointerId);
          } catch (err) {}
          ev.preventDefault();
          return;
        }
        var p = toSvg(ev);
        if (st.kind === 'turtle') {
          drawAt(p);
          return;
        }
        var list = curStamps();
        if (list.length >= maxStamps()) {
          document.getElementById('scNote').textContent = 'That is plenty! Move or recolour a stamp.';
          sfx('bonk');
          return;
        }
        list.push([st.tool, Math.round(p.x), Math.round(p.y), st.tool === 'bot' ? 1.2 : 1, st.colour]);
        // A new stamp is not selected: the next swatch is for the next stamp. Tap a stamp to recolour it.
        st.sel = -1;
        sfx('stamp');
        paint();
      });
      svg.addEventListener('pointermove', function(ev) {
        if (!drag) {
          return;
        }
        var p = toSvg(ev);
        var s = curStamps()[drag.i];
        if (s) {
          s[1] = Math.round(p.x);
          s[2] = Math.round(p.y);
          drag.moved = true;
          var g = svg.querySelector('[data-i="' + drag.i + '"]');
          if (g) {
            g.setAttribute('transform', 'translate(' + s[1] + ' ' + s[2] + ') scale(' + s[3] + ')');
          }
        }
      });
      var end = function() {
        if (!drag) {
          return;
        }
        if (drag.moved) {
          sfx('tap');
        }
        drag = null;
        paint();
      };
      svg.addEventListener('pointerup', end);
      svg.addEventListener('pointercancel', end);
    }

    function drawAt(p) {
      if (st.strokes.length >= MAX_DRAWINGS) {
        document.getElementById('scNote').textContent = 'The sky is full. Undo one to draw another.';
        sfx('bonk');
        return;
      }
      var d = A().turtlePath(st.shape, st.times, st.size, Math.round(p.x), Math.round(p.y));
      var total = st.strokes.reduce(function(a, s) { return a + s.d.length; }, 0);
      if (total + d.length > A().MAX_PATH) {
        document.getElementById('scNote').textContent = 'The sky is full. Undo one to draw another.';
        return;
      }
      st.strokes.push({d: d, c: st.colour});
      st.shapes.push({shape: st.shape, times: st.times, size: st.size});
      sfx('snap');
      paint();
      var paths = document.querySelectorAll('#scSvg path[stroke-width="3"]');
      var last = paths[paths.length - 1];
      if (last && last.getTotalLength && !ctx.fast) {
        var len = last.getTotalLength();
        last.style.strokeDasharray = len;
        last.style.strokeDashoffset = len;
        last.getBoundingClientRect();
        last.style.transition = 'stroke-dashoffset 900ms linear';
        last.style.strokeDashoffset = '0';
      }
    }

    function bind() {
      var host = ctx.root;
      function on(sel, fn) {
        host.querySelectorAll(sel).forEach(function(el) {
          el.addEventListener('click', function() { fn(el); });
        });
      }
      on('[data-kind]', function(el) {
        st.kind = el.getAttribute('data-kind');
        st.sel = -1;
        sfx('tap');
        shell();
      });
      on('[data-world]', function(el) {
        var id = el.getAttribute('data-world');
        if (st.kind === 'story') {
          st.panels[st.panel].world = id;
        } else {
          st.world = id;
        }
        if (A().WORLDS[id].stamps.indexOf(st.tool) === -1 && A().ARROWS.indexOf(st.tool) === -1) {
          st.tool = A().WORLDS[id].stamps[0];
        }
        sfx('tap');
        shell();
      });
      on('[data-sky]', function(el) {
        st.sky = el.getAttribute('data-sky');
        sfx('tap');
        shell();
      });
      on('[data-colour]', function(el) {
        st.colour = Number(el.getAttribute('data-colour'));
        var list = curStamps();
        if (st.kind !== 'turtle' && st.sel >= 0 && list[st.sel]) {
          list[st.sel][4] = st.colour;
        }
        sfx('tap');
        shell();
      });
      on('[data-stamp]', function(el) {
        st.tool = el.getAttribute('data-stamp');
        st.sel = -1;
        sfx('tap');
        host.querySelectorAll('[data-stamp]').forEach(function(b) { b.classList.toggle('is-on', b === el); });
        paint();
      });
      on('[data-shape]', function(el) {
        st.shape = el.getAttribute('data-shape');
        sfx('tap');
        host.querySelectorAll('[data-shape]').forEach(function(b) { b.classList.toggle('is-on', b === el); });
        document.getElementById('scBlock').textContent = A().shapeBlock(st.shape, st.times, st.size);
      });
      on('[data-panel]', function(el) {
        st.panel = Number(el.getAttribute('data-panel'));
        st.sel = -1;
        sfx('tap');
        shell();
      });
      on('[data-title]', function(el) {
        st.title = el.getAttribute('data-title');
        host.querySelectorAll('[data-title]').forEach(function(b) { b.classList.toggle('is-on', b === el); });
        sfx('tap');
        paint();
      });
      function stepper(id, key, delta, lo, hi) {
        var el = document.getElementById(id);
        if (el) {
          el.addEventListener('click', function() {
            st[key] = Math.max(lo, Math.min(hi, st[key] + delta));
            document.getElementById(key === 'times' ? 'scTimes' : 'scSize').textContent = String(st[key]);
            document.getElementById('scBlock').textContent = A().shapeBlock(st.shape, st.times, st.size);
            sfx('tap');
          });
        }
      }
      stepper('scTimesDown', 'times', -1, 3, 12);
      stepper('scTimesUp', 'times', 1, 3, 12);
      stepper('scSizeDown', 'size', -5, 10, 70);
      stepper('scSizeUp', 'size', 5, 10, 70);
      function resize(f) {
        var list = curStamps();
        var s = list[st.sel >= 0 ? st.sel : list.length - 1];
        if (s) {
          s[3] = Math.max(0.6, Math.min(2, Math.round(s[3] * f * 10) / 10));
          sfx('tap');
          paint();
        }
      }
      var big = document.getElementById('scBigger');
      if (big) {
        big.addEventListener('click', function() { resize(1.25); });
        document.getElementById('scSmaller').addEventListener('click', function() { resize(0.8); });
      }
      var title = document.getElementById('scTitle');
      if (title) {
        title.addEventListener('input', function() {
          st.title = title.value.replace(/[^\x20-\x7E]/g, '');
          paint();
        });
      }
      var cap = document.getElementById('scCaption');
      if (cap) {
        cap.addEventListener('input', function() {
          st.panels[st.panel].caption = cap.value.replace(/[^\x20-\x7E]/g, '');
          var tab = host.querySelector('[data-panel="' + st.panel + '"]');
          var p = st.panels[st.panel];
          if (tab) {
            tab.classList.toggle('is-done', !!(p.stamps.length && String(p.caption).trim()));
          }
          paint();
        });
      }
      document.getElementById('scUndo').addEventListener('click', function() {
        if (st.kind === 'turtle') {
          st.strokes.pop();
          st.shapes.pop();
        } else {
          curStamps().pop();
        }
        st.sel = -1;
        sfx('tap');
        paint();
      });
      document.getElementById('scClear').addEventListener('click', function() {
        if (st.kind === 'turtle') {
          st.strokes = [];
          st.shapes = [];
        } else if (st.kind === 'story') {
          st.panels[st.panel].stamps = [];
        } else {
          st.stamps = [];
        }
        st.sel = -1;
        paint();
      });
      document.getElementById('scSave').addEventListener('click', function() {
        if (!ready() || st.saving) {
          return;
        }
        st.saving = true;
        document.getElementById('scSave').disabled = true;
        var p = piece();
        thumbOf(p, function(thumb) {
          p.thumb = thumb;
          p = A().clean(p);
          write(p);
          sfx('badge');
          if (ctx.setFace) {
            ctx.setFace('cheer');
          }
          var note = document.getElementById('scNote');
          if (note) {
            note.textContent = 'Saved for your family. Lovely work!';
          }
          var stampEl = document.createElement('div');
          stampEl.className = 'sc-stampdone';
          stampEl.textContent = 'Saved · ' + p.title;
          var c = document.querySelector('.sc-centre');
          if (c) {
            c.appendChild(stampEl);
          }
          if (o.onSaved) {
            o.onSaved(p);
          }
        });
      });
    }

    shell();
    return {
      state: function() { return st; },
      piece: piece,
      ready: ready
    };
  }

  root.ThinkaShowcase = {
    KEY: KEY,
    TITLES: TITLES,
    MAX_SCENE: MAX_SCENE,
    setup: setup,
    read: read,
    thumbOf: thumbOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
