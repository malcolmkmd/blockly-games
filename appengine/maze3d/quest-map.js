/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest home (quest.html): the world map and the section level
 * picker. Original art (inline SVG), Bright Toybox, big and simple for
 * Grades 1-3: one picture per section, one glowing "next" stop, one Play
 * button. No counters or long labels.
 *
 *   quest.html                 the world map (one stop per section)
 *   quest.html?section=karoo   one section: its levels on a trail
 *   ?grade=1-9                 show levels for that grade (tests; a signed-in
 *                              child's grade is used otherwise)
 *
 * Sections and levels come from the packed level data (maze3d/quest-data.js
 * via maze3d/levels.js). Which sections are open: common/quest_gate.js (the
 * Teacher chooses on the Teacher Dashboard). Levels inside a section open
 * one after another (a Teacher in preview sees them all).
 * Progress: localStorage maze3d<id> = '1'; stars: thinkaBestStars_maze3d.
 */
(function(root) {
  'use strict';

  var M = root.Maze3DLevels;
  var G = root.ThinkaQuestGate;
  var QS = String(root.location.search || '');
  var PER_ROW = 8;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function(c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }

  // ---------- section art (original, simple shapes) ----------
  var ART = {
    karoo: '<rect width="120" height="120" fill="#FFD9A0"/><circle cx="88" cy="30" r="13" fill="#FFC83D"/>' +
      '<path d="M14 74 L30 50 H62 L78 74Z" fill="#B5705A"/><path d="M30 50 H62 L58 44 H34Z" fill="#9A5A48"/>' +
      '<path d="M0 72 H120 V120 H0Z" fill="#F2A65A"/><path d="M44 120 C50 102 74 96 70 84 C67 76 54 76 58 72 H66 C64 78 82 82 80 94 C78 106 62 110 64 120Z" fill="#FFE6A6"/>' +
      '<circle cx="22" cy="92" r="9" fill="#8DB255"/><circle cx="96" cy="100" r="11" fill="#7EA348"/><circle cx="102" cy="80" r="6" fill="#8DB255"/>' +
      '<path d="M24 64 v-10 M20 58 l4 -4 4 4" stroke="#5E8C3A" stroke-width="3" fill="none" stroke-linecap="round"/>',
    fynbos: '<rect width="120" height="120" fill="#CFF1D6"/><path d="M0 80 C30 66 80 64 120 78 V120 H0Z" fill="#7ACB72"/>' +
      '<path d="M60 92 V60" stroke="#3E8E4E" stroke-width="4"/><path d="M60 80 C50 78 46 72 46 68" stroke="#3E8E4E" stroke-width="4" fill="none"/>' +
      '<path d="M44 58 C44 40 52 30 60 26 C68 30 76 40 76 58 C70 64 50 64 44 58Z" fill="#FF8DB0"/>' +
      '<path d="M50 56 C50 44 55 36 60 33 C65 36 70 44 70 56Z" fill="#FFC1D6"/><ellipse cx="60" cy="58" rx="14" ry="6" fill="#E7558A"/>' +
      '<circle cx="24" cy="96" r="7" fill="#FFC83D"/><circle cx="98" cy="98" r="6" fill="#FF6F5C"/><circle cx="88" cy="88" r="4" fill="#FFFFFF"/>',
    tidepool: '<rect width="120" height="120" fill="#BFEDF5"/><path d="M0 70 C20 62 40 78 60 70 C80 62 100 78 120 70 V120 H0Z" fill="#5BC2D2"/>' +
      '<path d="M0 92 C24 86 40 98 64 92 C84 87 100 96 120 92 V120 H0Z" fill="#FFE2A3"/>' +
      '<path d="M84 96 l5 10 11 1 -8 7 3 11 -11 -6 -10 6 3 -11 -8 -7 11 -1z" transform="translate(-6 -18) scale(1)" fill="#FF8A3D"/>' +
      '<path d="M22 104 a12 12 0 0 1 24 0 Z" fill="#FFB8C8"/><path d="M34 104 V93 M28 104 l3 -9 M40 104 l-3 -9" stroke="#E57A93" stroke-width="2"/>' +
      '<path d="M18 44 q6 -6 12 0 q6 6 12 0" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="92" cy="30" r="12" fill="#FFC83D"/>',
    depot: '<rect width="120" height="120" fill="#DCE8F7"/><path d="M18 62 L60 36 L102 62 V104 H18Z" fill="#6E8FC2"/><path d="M12 64 L60 33 L108 64" stroke="#3E5D90" stroke-width="6" fill="none" stroke-linejoin="round"/>' +
      '<rect x="44" y="72" width="32" height="32" fill="#3E5D90"/><path d="M44 80 H76 M44 88 H76 M44 96 H76" stroke="#6E8FC2" stroke-width="2"/>' +
      '<g transform="translate(86 26)"><circle r="13" fill="#FF8A3D"/><circle r="5" fill="#DCE8F7"/><path d="M0 -17 V-11 M0 11 V17 M-17 0 H-11 M11 0 H17 M-12 -12 L-8 -8 M8 8 L12 12 M-12 12 L-8 8 M8 -8 L12 -12" stroke="#FF8A3D" stroke-width="5" stroke-linecap="round"/></g>' +
      '<rect x="0" y="104" width="120" height="16" fill="#A9BCD6"/>',
    firefly: '<rect width="120" height="120" fill="#2E3A78"/><path d="M0 84 C30 74 80 74 120 84 V120 H0Z" fill="#3E7A52"/>' +
      '<path d="M14 120 V96 M20 120 V92 M100 120 V94 M106 120 V98" stroke="#5FA86E" stroke-width="3"/>' +
      '<circle cx="40" cy="50" r="9" fill="#FFE96B" opacity=".35"/><circle cx="40" cy="50" r="4" fill="#FFF3A3"/>' +
      '<circle cx="76" cy="36" r="9" fill="#FFE96B" opacity=".35"/><circle cx="76" cy="36" r="4" fill="#FFF3A3"/>' +
      '<circle cx="86" cy="66" r="7" fill="#FFE96B" opacity=".35"/><circle cx="86" cy="66" r="3" fill="#FFF3A3"/><circle cx="24" cy="26" r="2" fill="#FFFFFF"/><circle cx="98" cy="18" r="2" fill="#FFFFFF"/>',
    safari: '<rect width="120" height="120" fill="#FFE9A8"/><circle cx="30" cy="34" r="14" fill="#FF8A3D"/><path d="M0 82 C40 74 80 76 120 84 V120 H0Z" fill="#E7B84E"/>' +
      '<path d="M74 84 V54" stroke="#8B5A2B" stroke-width="5"/><ellipse cx="74" cy="50" rx="30" ry="9" fill="#5E9E45"/><ellipse cx="66" cy="44" rx="16" ry="6" fill="#6FB352"/>' +
      '<path d="M10 104 h20 M50 110 h26 M90 102 h18" stroke="#D49B32" stroke-width="3" stroke-linecap="round"/>',
    robotlab: '<rect width="120" height="120" fill="#D8F0FA"/><rect x="30" y="40" width="60" height="48" rx="12" fill="#FFF6E6" stroke="#3E2549" stroke-width="3"/>' +
      '<rect x="38" y="50" width="44" height="26" rx="8" fill="#1D4A53"/><circle cx="51" cy="63" r="5" fill="#8AF3E3"/><circle cx="69" cy="63" r="5" fill="#8AF3E3"/>' +
      '<path d="M60 40 V28" stroke="#3E2549" stroke-width="3"/><circle cx="60" cy="25" r="5" fill="#FFC83D"/><rect x="22" y="56" width="8" height="16" rx="3" fill="#1DB7A6"/><rect x="90" y="56" width="8" height="16" rx="3" fill="#1DB7A6"/>' +
      '<rect x="0" y="100" width="120" height="20" fill="#9FD4EA"/>',
    market: '<rect width="120" height="120" fill="#FFF0D6"/><rect x="22" y="56" width="76" height="48" fill="#FFFFFF" stroke="#3E2549" stroke-width="3"/>' +
      '<path d="M16 40 H104 L98 58 H22Z" fill="#FF6F5C"/><path d="M34 40 L32 58 M52 40 L52 58 M70 40 L72 58 M88 40 L92 58" stroke="#FFF0D6" stroke-width="6"/>' +
      '<circle cx="40" cy="96" r="7" fill="#FF8A3D"/><circle cx="56" cy="96" r="7" fill="#FFC83D"/><circle cx="72" cy="96" r="7" fill="#7ACB72"/><circle cx="64" cy="86" r="7" fill="#FF6F5C"/>',
    space: '<rect width="120" height="120" fill="#2A1E52"/><circle cx="34" cy="38" r="14" fill="#8B6CF6"/><ellipse cx="34" cy="38" rx="24" ry="6" fill="none" stroke="#FFC83D" stroke-width="3"/>' +
      '<path d="M78 92 C78 66 86 48 90 42 C94 48 102 66 102 92Z" fill="#FFF6E6"/><circle cx="90" cy="64" r="5" fill="#5BC2D2"/><path d="M78 92 L70 102 L80 98Z M102 92 L110 102 L100 98Z" fill="#FF6F5C"/>' +
      '<path d="M84 96 L90 112 L96 96Z" fill="#FFC83D"/><circle cx="18" cy="90" r="2" fill="#FFFFFF"/><circle cx="60" cy="20" r="2" fill="#FFFFFF"/><circle cx="56" cy="76" r="1.5" fill="#FFFFFF"/>',
    cloudhop: '<rect width="120" height="120" fill="#9FDBF5"/><ellipse cx="28" cy="28" rx="18" ry="8" fill="#FFFFFF"/><ellipse cx="86" cy="22" rx="16" ry="7" fill="#FFFFFF"/>' +
      '<rect x="8" y="78" width="40" height="18" rx="4" fill="#7ACB72"/><rect x="8" y="90" width="40" height="14" fill="#C9844A"/>' +
      '<rect x="62" y="58" width="46" height="18" rx="4" fill="#7ACB72"/><rect x="62" y="70" width="46" height="14" fill="#C9844A"/>' +
      '<circle cx="96" cy="48" r="5" fill="#FFC83D"/>'
  };

  function art(id) {
    return '<svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true"><defs><clipPath id="qmc-' + id + '"><circle cx="60" cy="60" r="60"/></clipPath></defs>' +
      '<g clip-path="url(#qmc-' + id + ')">' + (ART[id] || '<rect width="120" height="120" fill="#FFE6A6"/>') + '</g></svg>';
  }

  // ---------- who is playing ----------
  function grade() {
    var m = /[?&]grade=([1-9])\b/.exec(QS);
    if (m) return Number(m[1]);
    var s = root.ThinkaClass && root.ThinkaClass.session;
    return (s && Number(s.grade)) || 0;
  }

  function teacher() { return !!(G && G.teacherPreview()); }

  function done(lv) {
    try { return root.localStorage.getItem('maze3d' + lv.id) === '1'; } catch (e) { return false; }
  }

  function stars(lv) {
    try {
      var map = JSON.parse(root.localStorage.getItem('thinkaBestStars_maze3d') || '{}') || {};
      return Math.max(0, Math.min(3, Number(map[lv.id]) || 0));
    } catch (e) { return 0; }
  }

  /** The levels a child sees in a section (their grade; a Teacher sees all). */
  function levelsOf(id) {
    var list = M.sectionLevels(id);
    return teacher() ? list : M.forGrade(list, grade());
  }

  function isOpen(s) { return s.status !== 'planned' && s.levels.length > 0 && (!G || G.isOpen(s.id)); }

  /** Worlds this child (or Teacher) can see on the map. Hidden worlds are left off. */
  function visibleSections() {
    if (M.worldsForGrade) return M.worldsForGrade(grade(), teacher());
    return M.SECTIONS.filter(function(s) { return s.status !== 'planned' && s.levels.length; });
  }

  function canSee(s) {
    if (!s) return false;
    if (teacher()) return s.status !== 'planned' && s.levels.length > 0;
    return visibleSections().some(function(x) { return x.id === s.id; });
  }

  /** A section's state on the map: soon | closed | done | open | hidden. */
  function sectionState(s) {
    if (!canSee(s)) return 'hidden';
    if (s.status === 'planned' || !s.levels.length) return 'soon';
    if (!isOpen(s)) return 'closed';
    var list = levelsOf(s.id);
    if (!list.length) return 'hidden';
    return list.every(done) ? 'done' : 'open';
  }

  /** The section to play next: the first open one not finished (else the first open). */
  function nextSection() {
    var open = M.SECTIONS.filter(function(s) { return sectionState(s) === 'open'; });
    if (open.length) return open[0];
    var any = M.SECTIONS.filter(function(s) { return sectionState(s) === 'done'; });
    return any[0] || null;
  }

  /** The next level in a section: the first not done (else the first). */
  function nextLevel(id) {
    var list = levelsOf(id);
    for (var i = 0; i < list.length; i++) if (!done(list[i])) return list[i];
    return list[0] || null;
  }

  function unlocked(list, i) {
    return teacher() || i === 0 || done(list[i]) || done(list[i - 1]);
  }

  function levelHref(lv) { return 'maze3d.html?id=' + encodeURIComponent(lv.key); }

  // ---------- world map ----------
  // Two rows: left to right, then back right to left (a snake), so the
  // first sections (Term 1) sit along the top where children look first.
  function stopSpots(n) {
    var spots = [];
    // Grades 1-3 see five worlds: three along the top, two bigger ones below,
    // so the map fills the card instead of leaving a blank lower half.
    if (n <= 5) {
      var young = [
        {x: 16, y: 28}, {x: 50, y: 22}, {x: 84, y: 28},
        {x: 32, y: 72}, {x: 68, y: 72}
      ];
      return young.slice(0, n);
    }
    var top = Math.ceil(n / 2) + (n % 2 ? 0 : 1);
    top = Math.min(n, Math.max(top, 5));
    for (var i = 0; i < n; i++) {
      if (i < top) spots.push({x: 10 + i * (80 / Math.max(1, top - 1)), y: 30});
      else {
        var j = i - top;
        spots.push({x: 90 - 40 / Math.max(1, top - 1) - j * (80 / Math.max(1, top - 1)), y: 76});
      }
    }
    spots.forEach(function(p, i) { p.y += (i % 2 ? 6 : -4); });
    return spots;
  }

  function smoothPath(pts, w, h) {
    if (!pts.length) return '';
    var P = pts.map(function(p) { return [p.x / 100 * w, p.y / 100 * h]; });
    var d = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
    for (var i = 0; i < P.length - 1; i++) {
      var p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
      var c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      var c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ' C' + c1[0].toFixed(1) + ' ' + c1[1].toFixed(1) + ' ' + c2[0].toFixed(1) + ' ' + c2[1].toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  }

  function paintMap() {
    var host = $('qmStops');
    var secs = visibleSections();
    var spots = stopSpots(secs.length);
    var next = nextSection();
    var d = smoothPath(spots, 1300, 640);
    $('qmTrail').innerHTML = '<path d="' + d + '" class="qm-trail-edge"/><path d="' + d + '" class="qm-trail-line"/>';
    var html = '';
    host.parentNode.classList.toggle('is-young', secs.length <= 5);
    secs.forEach(function(s, i) {
      var st = sectionState(s);
      var isNext = next && next.id === s.id;
      var list = st === 'soon' ? [] : levelsOf(s.id);
      var frac = list.length ? list.filter(done).length / list.length : 0;
      var label = s.name + (st === 'soon' ? ' (coming soon)' : st === 'closed' ? ' (closed)' : st === 'done' ? ' (done)' : '');
      var inner = '<span class="qm-badge" style="--qm-frac:' + frac.toFixed(3) + '">' + art(s.id) +
          (st === 'closed' ? '<span class="qm-lock" aria-hidden="true"></span>' : '') +
          (st === 'done' ? '<span class="qm-done" aria-hidden="true">★</span>' : '') + '</span>' +
          '<span class="qm-name">' + esc(s.name) + '</span>' +
          (st === 'soon' ? '<span class="qm-soon">Soon</span>' : '');
      var tag = st === 'soon' ? 'span' : 'a';
      html += '<li class="qm-stop is-' + st + (isNext ? ' is-next' : '') + '" data-section="' + s.id + '" data-state="' + st + '"' +
          ' style="left:' + spots[i].x.toFixed(2) + '%;top:' + spots[i].y.toFixed(2) + '%">' +
          '<' + tag + (tag === 'a' ? ' href="quest.html?section=' + s.id + '"' : '') + ' class="qm-stop-link" aria-label="' + esc(label) + '">' + inner + '</' + tag + '>' +
          (isNext ? '<span class="qm-bot" id="qmBot"></span><span class="qm-tap">Tap!</span>' : '') +
          '</li>';
    });
    host.innerHTML = html;
    var bot = $('qmBot');
    if (bot && root.ThinkaBot && root.ThinkaBot.mount) root.ThinkaBot.mount(bot, {id: 'qmMapBot', pose: 'wave'});
  }

  // ---------- one section ----------
  function stoneSpots(n, w, h) {
    var rows = Math.max(1, Math.ceil(n / PER_ROW));
    // Rows as even as they can be (9 levels: 5 and 4, never 8 and a lonely 1).
    var per = Math.min(PER_ROW, Math.ceil(n / rows));
    var spots = [];
    for (var i = 0; i < n; i++) {
      var r = Math.floor(i / per), c = i % per;
      if (r % 2) c = per - 1 - c;   // snake back (a shorter last row still lines up under the one above)
      // A short trail (a section with only a few levels so far) sits closer
      // together in the middle instead of stretching across an empty card.
      var span = Math.min(84, (per - 1) * 22);
      var x = per === 1 ? 50 : 50 - span / 2 + c * (span / (per - 1));
      var y = rows === 1 ? 50 : 16 + r * (68 / (rows - 1));
      y += (c % 2 ? 5 : -5) * (rows === 1 ? 1.6 : 1);
      spots.push({x: x, y: y});
    }
    return spots;
  }

  function paintSection(id) {
    var s = M.SECTIONS.filter(function(x) { return x.id === id; })[0];
    if (!s) return false;
    var st = sectionState(s);
    document.body.setAttribute('data-look', s.look);
    $('qmSectionName').textContent = s.name;
    $('qmSectionArt').innerHTML = art(s.id);
    var closed = st === 'closed' || st === 'soon';
    $('qmClosed').hidden = !closed;
    $('qmClosed').querySelector('span').textContent = st === 'soon' ? 'Coming soon!' : 'Your Teacher opens this soon.';
    var list = closed ? [] : levelsOf(s.id);
    var next = closed ? null : nextLevel(s.id);
    var spots = stoneSpots(list.length);
    var box = $('qmLevels');
    var html = '';
    list.forEach(function(lv, i) {
      var open = unlocked(list, i);
      var isDone = done(lv);
      var isNext = next && next.key === lv.key && !(isDone && list.every(done));
      var cls = 'qm-stone' + (isDone ? ' is-done' : '') + (isNext ? ' is-next' : '') + (open ? '' : ' is-locked') + (lv.debug ? ' is-bug' : '');
      var n = stars(lv);
      var starRow = isDone ? '<span class="qm-stars" aria-hidden="true">' + [1, 2, 3].map(function(k) { return '<i' + (k <= n ? ' class="on"' : '') + '>★</i>'; }).join('') + '</span>' : '';
      var label = 'Level ' + (i + 1) + (isDone ? ', done' : '') + (open ? '' : ', locked');
      var face = open ? String(i + 1) : '<span class="qm-stone-lock" aria-hidden="true"></span>';
      html += '<li class="qm-stone-spot" style="left:' + spots[i].x.toFixed(2) + '%;top:' + spots[i].y.toFixed(2) + '%" data-key="' + lv.key + '" data-id="' + lv.id + '">' +
          (open ? '<a class="' + cls + '" href="' + levelHref(lv) + '" aria-label="' + label + '">' + face + '</a>' :
            '<span class="' + cls + '" aria-label="' + label + '" role="img">' + face + '</span>') + starRow +
          (isNext ? '<span class="qm-bot qm-bot--small" id="qmLevelBot"></span>' : '') + '</li>';
    });
    box.innerHTML = html;
    var svg = $('qmPath');
    var r = box.getBoundingClientRect();
    var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var d = smoothPath(spots, w, h);
    svg.innerHTML = d ? '<path d="' + d + '" class="qm-path-edge"/><path d="' + d + '" class="qm-path-line"/>' : '';
    var play = $('qmPlay');
    play.hidden = closed || !next;
    if (next) play.setAttribute('href', levelHref(next));
    var bot = $('qmLevelBot');
    if (bot && root.ThinkaBot && root.ThinkaBot.mount) root.ThinkaBot.mount(bot, {id: 'qmLevelBotArt', pose: 'point'});
    return true;
  }

  // ---------- views ----------
  function current() {
    var m = /[?&]section=([a-z0-9]+)/.exec(String(root.location.search || ''));
    return m ? m[1] : '';
  }

  function render() {
    var id = current();
    var sec = id && M.SECTIONS.filter(function(s) { return s.id === id; })[0];
    if (id && sec && !canSee(sec) && !teacher()) {
      try { root.history.replaceState(null, '', 'quest.html'); } catch (e) { root.location.replace('quest.html'); }
      id = '';
      sec = null;
    }
    var showSection = !!(id && sec);
    document.body.setAttribute('data-view', showSection ? 'section' : 'map');
    $('qmMap').hidden = !!showSection;
    $('qmSection').hidden = !showSection;
    $('qmTeacher').hidden = !teacher();
    var back = $('qmBack');
    if (showSection) {
      back.textContent = '← Map';
      back.setAttribute('href', 'quest.html');
      paintSection(id);
      $('qmStatus').textContent = $('qmSectionName').textContent;
    } else {
      back.textContent = '← Home';
      back.setAttribute('href', 'index.html');
      document.body.removeAttribute('data-look');
      paintMap();
      var n = nextSection();
      $('qmStatus').textContent = n ? 'Next: ' + n.name : 'Thinka Quest';
    }
  }

  /** Map stops and the Back link move between the two views without a reload. */
  function wire() {
    document.addEventListener('click', function(ev) {
      var a = ev.target.closest && ev.target.closest('a[href^="quest.html"]');
      if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      ev.preventDefault();
      var href = a.getAttribute('href');
      try { root.history.pushState(null, '', href); } catch (e) { root.location.href = href; return; }
      render();
    });
    root.addEventListener('popstate', render);
    root.addEventListener('thinka:quest', render);
    root.addEventListener('thinka:today', function() { if (document.body.getAttribute('data-view') === 'map') render(); });
    root.addEventListener('resize', function() { if (current()) render(); });
  }

  function init() {
    // Old 2D maze progress shows on the map as Quest progress (Cycle 17; safe to repeat).
    if (root.ThinkaQuestLegacy) root.ThinkaQuestLegacy.run();
    wire();
    render();
    // A signed-in child's grade and the class's open sections can arrive a moment later.
    root.setTimeout(render, 1500);
  }

  root.ThinkaQuestMap = {
    render: render,
    art: art,
    state: function() {
      var id = current();
      return {
        view: document.body.getAttribute('data-view'), section: id || null, grade: grade(), teacher: teacher(),
        next: (nextSection() || {}).id || null,
        sections: visibleSections().map(function(s) { return {id: s.id, name: s.name, state: sectionState(s), levels: s.levels.length}; }),
        hidden: M.SECTIONS.filter(function(s) { return sectionState(s) === 'hidden'; }).map(function(s) { return s.id; }),
        levels: id ? levelsOf(id).map(function(lv, i, all) {
          return {key: lv.key, id: lv.id, done: done(lv), open: unlocked(all, i), stars: stars(lv)};
        }) : [],
        nextLevel: id && nextLevel(id) ? nextLevel(id).key : null,
        sh: document.documentElement.scrollHeight
      };
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
