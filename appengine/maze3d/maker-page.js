/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest Maze Maker page (quest-maker.html, Cycle 17).
 *
 * Pick a brush, tap or drag on the board. Thinka Bot's brush on Thinka Bot
 * turns it. After every change the board is checked with the level
 * checker's rules (maze3d/maker.js check()); the status line says in a few
 * words whether Thinka Bot can reach the flag. Test ▶ plays the maze in
 * Thinka Quest (maze3d.html?custom=draft&from=maker); Share keeps it on this
 * laptop and sends it to the class, but only when the check passes. The
 * list on the right opens friends' mazes. The draft is kept between visits.
 */
(function(root) {
  'use strict';

  var K = root.ThinkaQuestMaker;
  var state = {made: null, brush: 'path', painting: false, last: null, checkTimer: 0, result: null, shared: ''};

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function(c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function same(a, b) { return !!a && !!b && a[0] === b[0] && a[1] === b[1]; }
  function setRow(y, x, ch) {
    var r = state.made.rows[y];
    state.made.rows[y] = r.slice(0, x) + ch + r.slice(x + 1);
  }
  function starAt(x, y) {
    var list = state.made.stars || [];
    for (var i = 0; i < list.length; i++) if (list[i][0] === x && list[i][1] === y) return i;
    return -1;
  }

  // ---------- painting ----------
  function paint(x, y, tapped) {
    var m = state.made, b = state.brush, cell = [x, y];
    var onBot = same(m.start, cell), onFlag = same(m.goal, cell), star = starAt(x, y);
    if (b === 'path') {
      setRow(y, x, '0');
    } else if (b === 'bush' || b === 'water') {
      if (onBot || onFlag) return false;   // Thinka Bot and the flag stay on a path.
      if (star !== -1) m.stars.splice(star, 1);
      setRow(y, x, b === 'bush' ? '#' : '.');
    } else if (b === 'star') {
      if (onBot || onFlag) return false;
      if (star !== -1) { if (tapped) m.stars.splice(star, 1); else return false; }
      else { setRow(y, x, '0'); m.stars.push(cell); }
    } else if (b === 'bot') {
      if (onBot) { if (!tapped) return false; m.start[2] = (m.start[2] + 1) % 4; }
      else {
        if (onFlag) return false;
        if (star !== -1) m.stars.splice(star, 1);
        setRow(y, x, '0');
        m.start = [x, y, m.start ? m.start[2] : 1];
      }
    } else if (b === 'flag') {
      if (onBot || onFlag) return false;
      if (star !== -1) m.stars.splice(star, 1);
      setRow(y, x, '0');
      m.goal = cell;
    }
    return true;
  }

  // ---------- the board ----------
  function cellHtml(x, y) {
    var m = state.made, ch = m.rows[y].charAt(x);
    var kind = ch === '#' ? 'bush' : (ch === '.' ? 'water' : 'path');
    var inner = '';
    if (same(m.goal, [x, y])) inner = '<i class="mk-flag"></i>';
    else if (starAt(x, y) !== -1) inner = '<i class="mk-star"></i>';
    if (same(m.start, [x, y])) inner = '<i class="mk-bot" data-dir="' + m.start[2] + '"></i>';
    var what = same(m.start, [x, y]) ? 'Thinka Bot' : (same(m.goal, [x, y]) ? 'flag' : (starAt(x, y) !== -1 ? 'star' : kind));
    return '<button type="button" class="mk-cell mk-tile mk-tile--' + kind + '" data-x="' + x + '" data-y="' + y + '" role="gridcell" ' +
        'aria-label="' + what + ', row ' + (y + 1) + ', square ' + (x + 1) + '">' + inner + '</button>';
  }

  function renderBoard() {
    var m = state.made, html = '';
    var board = $('mkBoard');
    board.style.setProperty('--mk-cols', m.rows[0].length);
    board.style.setProperty('--mk-rows', m.rows.length);
    for (var y = 0; y < m.rows.length; y++) for (var x = 0; x < m.rows[y].length; x++) html += cellHtml(x, y);
    board.innerHTML = html;
  }

  function renderBrushes() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-brush]'), function(btn) {
      var on = btn.getAttribute('data-brush') === state.brush;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function changed() {
    renderBoard();
    K.saveDraft(state.made);
    state.shared = '';
    root.clearTimeout(state.checkTimer);
    state.checkTimer = root.setTimeout(runCheck, 120);
  }

  // ---------- the check ----------
  function runCheck() {
    var res = K.check(state.made);
    state.result = res;
    var st = $('mkStatus');
    st.classList.toggle('is-ok', res.ok);
    st.classList.toggle('is-not', !res.ok);
    st.innerHTML = '<span class="mk-status-ico" aria-hidden="true">' + (res.ok ? '✓' : '!') + '</span><span>' +
        esc(state.shared ? 'Shared! Friends can play it now.' : res.why) + '</span>';
    $('mkTest').disabled = !res.ok;
    $('mkShare').disabled = !res.ok || !!state.shared;
    document.body.setAttribute('data-check', res.ok ? 'ok' : 'not');
    return res;
  }

  // ---------- friends' mazes ----------
  function thumb(m) {
    var html = '<span class="mk-thumb" style="--mk-cols:' + m.rows[0].length + '" aria-hidden="true">';
    for (var y = 0; y < m.rows.length; y++) {
      for (var x = 0; x < m.rows[y].length; x++) {
        var ch = m.rows[y].charAt(x);
        var cls = ch === '#' ? 'b' : (ch === '.' ? 'w' : 'p');
        if (same(m.goal, [x, y])) cls = 'f';
        if (same(m.start, [x, y])) cls = 's';
        html += '<i class="' + cls + '"></i>';
      }
    }
    return html + '</span>';
  }

  function renderList() {
    var list = K.list().filter(function(m) { return m.id !== 'draft'; }).slice(0, 5);
    var me = root.ThinkaClass && root.ThinkaClass.session && (root.ThinkaClass.session.displayName || root.ThinkaClass.session.firstName);
    var box = $('mkList');
    if (!list.length) {
      box.innerHTML = '<li class="mk-empty"><span class="mk-empty-art" aria-hidden="true"></span>No mazes yet.<br>Share yours!</li>';
      return;
    }
    box.innerHTML = list.map(function(m) {
      var by = m.author ? (me && m.author === me ? 'You' : m.author) : '';
      return '<li class="mk-item">' + thumb(m) +
          '<span class="mk-item-copy"><strong>' + esc(m.title || 'A maze') + '</strong>' + (by ? '<small>' + esc(by) + '</small>' : '') + '</span>' +
          '<a class="mk-play" href="maze3d.html?custom=' + encodeURIComponent(m.id) + '" data-id="' + esc(m.id) + '">Play <span aria-hidden="true">▶</span></a></li>';
    }).join('');
  }

  // ---------- wiring ----------
  function cellOf(ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('.mk-cell') : null;
    if (!el && ev.clientX != null) {
      var hit = document.elementFromPoint(ev.clientX, ev.clientY);
      el = hit && hit.closest ? hit.closest('.mk-cell') : null;
    }
    return el ? [Number(el.getAttribute('data-x')), Number(el.getAttribute('data-y'))] : null;
  }

  function wire() {
    $('mkBrushes').addEventListener('click', function(ev) {
      var b = ev.target.closest('[data-brush]');
      if (!b) return;
      state.brush = b.getAttribute('data-brush');
      renderBrushes();
    });
    var board = $('mkBoard');
    board.addEventListener('pointerdown', function(ev) {
      var c = cellOf(ev);
      if (!c) return;
      ev.preventDefault();
      state.painting = true;
      state.last = c.join();
      if (paint(c[0], c[1], true)) changed();
    });
    board.addEventListener('pointermove', function(ev) {
      if (!state.painting || state.brush === 'bot' || state.brush === 'flag') return;
      var c = cellOf(ev);
      if (!c || c.join() === state.last) return;
      state.last = c.join();
      if (paint(c[0], c[1], false)) changed();
    });
    root.addEventListener('pointerup', function() { state.painting = false; state.last = null; });
    board.addEventListener('keydown', function(ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var c = cellOf(ev);
      if (!c) return;
      ev.preventDefault();
      if (paint(c[0], c[1], true)) changed();
    });
    $('mkTitle').addEventListener('input', function() {
      state.made.title = K.cleanTitle($('mkTitle').value);
      K.saveDraft(state.made);
      state.shared = '';
      runCheck();
    });
    $('mkTest').addEventListener('click', function() {
      if (!runCheck().ok) return;
      K.saveDraft(state.made);
      root.location.href = 'maze3d.html?custom=draft&from=maker';
    });
    $('mkShare').addEventListener('click', function() {
      if (!runCheck().ok) return;
      var made = JSON.parse(JSON.stringify(state.made));
      made.title = K.cleanTitle($('mkTitle').value) || 'My maze';
      var session = root.ThinkaClass && root.ThinkaClass.session;
      made.author = (session && (session.displayName || session.firstName)) || '';
      K.share(made, function(ok) {
        if (!ok) { runCheck(); return; }
        state.shared = 'yes';
        runCheck();
        renderList();
      });
    });
  }

  function init() {
    state.made = K.draft();
    state.made.stars = state.made.stars || [];
    $('mkTitle').value = state.made.title || '';
    renderBrushes();
    renderBoard();
    runCheck();
    renderList();
    wire();
    K.loadFriends(function() { renderList(); });
  }

  root.ThinkaQuestMakerPage = {
    /** Test hooks. */
    state: function() {
      return {made: JSON.parse(JSON.stringify(state.made)), brush: state.brush, ok: !!(state.result && state.result.ok),
        why: state.result ? state.result.why : '', blocks: state.result ? state.result.blocks : 0, shared: !!state.shared,
        list: K.list().map(function(m) { return m.id; }), sh: document.documentElement.scrollHeight};
    },
    paintAt: function(brush, x, y) { state.brush = brush; renderBrushes(); var r = paint(x, y, true); if (r) { renderBoard(); K.saveDraft(state.made); state.shared = ''; runCheck(); } return r; },
    load: function(made) { state.made = JSON.parse(JSON.stringify(made)); state.made.stars = state.made.stars || []; renderBoard(); K.saveDraft(state.made); runCheck(); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
