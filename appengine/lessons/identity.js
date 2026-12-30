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

  function shown(el) {
    if (!el || !el.isConnected || !el.getClientRects().length) {
      return false;
    }
    var cs = root.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  function visibleBar() {
    var doc = root.document;
    var bar = doc.querySelector('.xp-bar');
    if (shown(bar)) {
      return bar;
    }
    var headers = doc.querySelectorAll(
        'header.kc-hud, header.bn-hud, header.kl-hud, header.pr-hud, header.sc-head');
    for (var i = 0; i < headers.length; i++) {
      if (shown(headers[i])) {
        return headers[i];
      }
    }
    return bar;
  }

  function host(bar) {
    var el = root.document.getElementById('thinkaLessonWho');
    if (!el) {
      el = root.document.createElement('div');
      el.id = 'thinkaLessonWho';
      el.className = 'xp-who';
      el.setAttribute('aria-live', 'polite');
    }
    if (bar) {
      if (el.parentNode !== bar) {
        var back = bar.firstElementChild;
        if (back && (back.tagName === 'A' || /back/.test(back.className))) {
          bar.insertBefore(el, back.nextSibling);
        } else if (bar.classList && bar.classList.contains('sc-head')) {
          bar.appendChild(el);
        } else {
          bar.insertBefore(el, back);
        }
      }
    } else if (!el.parentNode) {
      root.document.body.insertBefore(el, root.document.body.firstChild);
    }
    return el;
  }

  function paint() {
    if (!root.document || !root.document.body) {
      return;
    }
    var info = who();
    var bar = visibleBar();
    var el = host(bar);
    var grade = info.grade ? ('Grade ' + info.grade) : 'Grade';
    var meta = grade + ' · ' + stepWords();
    var week = Number(query('week')) || 1;
    var lesson = root.ThinkaLessons && root.ThinkaLessons.lessonByWeek ?
        root.ThinkaLessons.lessonByWeek(week) : null;
    var lessonName = lesson ? (lesson.concept || lesson.title || '') : '';
    var key = [info.name, meta, info.kind, lessonName].join('|');
    if (el.getAttribute('data-painted') !== key) {
      el.innerHTML =
          '<span class="xp-who-av" aria-hidden="true"></span>' +
          '<span class="xp-who-text"><span class="xp-who-top"><b class="xp-who-name"></b>' +
          '<span class="xp-who-lesson"></span></span><span class="xp-who-meta"></span></span>';
      el.querySelector('.xp-who-lesson').textContent = lessonName ? ' · ' + lessonName : '';
      el.querySelector('.xp-who-av').textContent = initials(info.name);
      el.querySelector('.xp-who-name').textContent = info.name;
      el.querySelector('.xp-who-meta').textContent = meta;
      el.title = info.name + ' · ' + meta + (lessonName ? ' · ' + lessonName : '');
      el.setAttribute('data-kind', info.kind);
      el.setAttribute('data-painted', key);
    }
    if (bar && !bar.classList.contains('xp-who-host')) {
      bar.classList.add('xp-who-host');
    }
    var previous = root.document.querySelectorAll('.xp-who-host');
    for (var i = 0; i < previous.length; i++) {
      if (previous[i] !== bar) {
        previous[i].classList.remove('xp-who-host');
      }
    }
    var chip = root.document.getElementById('thinkaStudentBar');
    if (chip && !chip.hidden) {
      chip.hidden = true;
    }
  }

  function start() {
    paint();
    root.setInterval(paint, 800);
    if (root.MutationObserver) {
      var queued = false;
      var observer = new root.MutationObserver(function(records) {
        if (queued) {
          return;
        }
        var relevant = records.some(function(rec) {
          var el = root.document.getElementById('thinkaLessonWho');
          if (rec.target.id === 'thinkaLessonWho' ||
              (el && el.contains(rec.target))) {
            return false;
          }
          if (rec.type === 'attributes') {
            return rec.target === root.document.body ||
                rec.attributeName === 'hidden' ||
                rec.target.tagName === 'HEADER' ||
                (rec.target.classList && rec.target.classList.contains('xp-bar'));
          }
          return true;
        });
        if (!relevant) {
          return;
        }
        queued = true;
        root.setTimeout(function() {
          queued = false;
          paint();
        }, 0);
      });
      observer.observe(root.document.body, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['class', 'hidden']
      });
    }
  }

  if (root.document.readyState === 'loading') {
    root.document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  root.ThinkaLessonWho = {paint: paint, who: who};
})(typeof window !== 'undefined' ? window : globalThis);
