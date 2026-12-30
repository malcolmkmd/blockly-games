/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Compact identity strip on lesson screens: avatar, name, grade, week and
 * step. Read-only. Unsigned testing and Teacher walkthrough get a plain
 * label. Long names shrink instead of overflowing at 1366x768.
 */
(function(root) {
  function session() {
    return (root.ThinkaClass && ThinkaClass.session) || null;
  }

  function query(name) {
    var match = String(root.location && root.location.search || '').match(
        new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : '';
  }

  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return String(name || '?').slice(0, 2).toUpperCase();
  }

  function who() {
    var s = session();
    var walk = query('walkthrough') === '1';
    var grade = Number((s && s.grade) || query('grade') || 0);
    if (s && (s.displayName || s.firstName)) {
      return {
        name: s.displayName || s.firstName,
        grade: Number(s.grade) || grade,
        kind: 'student'
      };
    }
    if (walk) {
      return {name: 'Teacher', grade: grade || 2, kind: 'walk'};
    }
    return {name: 'Trying', grade: grade || 2, kind: 'try'};
  }

  function stepWords() {
    var week = Number(query('week')) || 1;
    var take = root.document.getElementById('thinkaTakeaway');
    if (take && !take.hidden) {
      return 'Week ' + week + ' done';
    }
    if (root.ThinkaPlayer && ThinkaPlayer.stepState) {
      var st = ThinkaPlayer.stepState();
      if (st && st.total) {
        return 'Week ' + week + ' · Step ' + st.index + ' of ' + st.total;
      }
    }
    return 'Week ' + week;
  }

  function host() {
    var bar = root.document.querySelector('.xp-bar');
    var el = root.document.getElementById('thinkaLessonWho');
    if (el) {
      return el;
    }
    el = root.document.createElement('div');
    el.id = 'thinkaLessonWho';
    el.className = 'xp-who';
    el.setAttribute('aria-live', 'polite');
    if (bar) {
      var back = bar.querySelector('.xp-back');
      if (back && back.nextSibling) {
        bar.insertBefore(el, back.nextSibling);
      } else {
        bar.appendChild(el);
      }
    } else {
      root.document.body.insertBefore(el, root.document.body.firstChild);
    }
    return el;
  }

  function paint() {
    if (!root.document || !root.document.body) {
      return;
    }
    var info = who();
    var el = host();
    var grade = info.grade ? ('Grade ' + info.grade) : 'Grade';
    el.innerHTML =
        '<span class="xp-who-av" aria-hidden="true">' + initials(info.name) + '</span>' +
        '<span class="xp-who-text"><b class="xp-who-name"></b><span class="xp-who-meta"></span></span>';
    el.querySelector('.xp-who-name').textContent = info.name;
    el.querySelector('.xp-who-meta').textContent = grade + ' · ' + stepWords();
    el.setAttribute('data-kind', info.kind);
    var chip = root.document.getElementById('thinkaStudentBar');
    if (chip) {
      chip.hidden = true;
    }
  }

  function start() {
    paint();
    root.setInterval(paint, 800);
  }

  if (root.document.readyState === 'loading') {
    root.document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  root.ThinkaLessonWho = {paint: paint, who: who};
})(typeof window !== 'undefined' ? window : globalThis);
