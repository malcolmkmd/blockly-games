/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Compact identity strip on lesson screens and games opened from a lesson:
 * avatar, name, grade, lesson name and step. Read-only. Unsigned testing
 * and Teacher walkthrough get a plain label. Long names shrink instead of
 * overflowing at 1366x768. The child's "I'm done" control stays available.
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

  function weekNow() {
    return Number(query('week') || query('lesson')) || 1;
  }

  function fromLesson() {
    var path = String(root.location && root.location.pathname || '');
    if (/lesson-play\.html/.test(path)) {
      return true;
    }
    return !!(query('lesson') || query('week'));
  }

  function stepWords() {
    var week = weekNow();
    var take = root.document.getElementById('thinkaTakeaway');
    if (take && !take.hidden) {
      return 'Week ' + week + ' done';
    }
    var teach = root.document.getElementById('xpTeach');
    if (teach && !teach.hidden) {
      var card = teach.getAttribute('data-card') || '1';
      return 'Week ' + week + ' · Learn ' + card;
    }
    if (root.ThinkaPlayer && ThinkaPlayer.stepState) {
      var st = ThinkaPlayer.stepState();
      if (st && st.total) {
        return 'Week ' + week + ' · Step ' + st.index + ' of ' + st.total;
      }
    }
    if (query('lesson') || (!/lesson-play\.html/.test(String(root.location.pathname || '')) && query('week'))) {
      return 'Week ' + week + ' · Game';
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
    var teach = doc.getElementById('xpTeach');
    if (shown(teach)) {
      var top = teach.querySelector('.xp-teach-top');
      if (top) {
        return top;
      }
    }
    var bar = doc.querySelector('.xp-bar');
    if (shown(bar)) {
      return bar;
    }
    var path = String(root.location && root.location.pathname || '');
    var arcade = doc.querySelectorAll('header.veld-top, .thinka-header > tbody > tr > td:first-child, .thinka-header > tr > td:first-child');
    for (var j = 0; j < arcade.length; j++) {
      if (shown(arcade[j])) {
        return arcade[j];
      }
    }
    if (/\/keys\.html$/.test(path)) {
      var keysHead = doc.querySelector('header');
      if (shown(keysHead)) {
        return keysHead;
      }
    }
    var headers = doc.querySelectorAll(
        'header.kc-hud, header.bn-hud, header.kl-hud, header.pr-hud, header.sc-head, header.game-hud, .game-top, #gameHud');
    for (var i = 0; i < headers.length; i++) {
      if (shown(headers[i])) {
        return headers[i];
      }
    }
    return bar;
  }

  function gameBar() {
    var el = root.document.getElementById('thinkaLessonWhoBar');
    if (el) {
      return el;
    }
    el = root.document.createElement('div');
    el.id = 'thinkaLessonWhoBar';
    el.setAttribute('role', 'status');
    root.document.body.insertBefore(el, root.document.body.firstChild);
    return el;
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
        } else if (bar.tagName === 'TD' && bar.closest('.thinka-header')) {
          var titleBlock = bar.querySelector('h1');
          bar.insertBefore(el, titleBlock ? titleBlock.nextSibling : null);
        } else if (bar.classList && (bar.classList.contains('sc-head') || bar.classList.contains('xp-teach-top'))) {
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

  var savedDone = null;
  function keepDone() {
    var done = root.document.getElementById('thinkaDone');
    var chip = root.document.getElementById('thinkaStudentBar');
    var whoEl = root.document.getElementById('thinkaLessonWho');
    var bar = whoEl && whoEl.parentNode;
    // A lesson sub-step can replace the whole header that held this button.
    if (!done && savedDone && !savedDone.isConnected && session() && bar) {
      done = savedDone;
    }
    if (!done && session() && bar) {
      done = root.document.createElement('button');
      done.type = 'button';
      done.className = 'tk-btn who-done';
      done.id = 'thinkaDone';
      done.textContent = 'I\'m done';
      done.addEventListener('click', function() {
        if (root.ThinkaClass && ThinkaClass.finishAndSignOut) {
          ThinkaClass.finishAndSignOut();
        } else if (root.ThinkaClass && ThinkaClass.signOut) {
          ThinkaClass.signOut();
        }
      });
    }
    if (!done) {
      if (!session()) {
        savedDone = null;
      }
      return;
    }
    savedDone = done;
    if (chip) {
      chip.hidden = false;
      chip.classList.add('is-done-only');
    }
    if (bar && done.parentNode !== bar) {
      bar.appendChild(done);
    }
    Array.prototype.forEach.call(root.document.querySelectorAll('.who-done, #thinkaDone'), function(btn) {
      if (btn !== done && btn.parentNode) {
        btn.parentNode.removeChild(btn);
      }
    });
  }

  function paint() {
    if (!root.document || !root.document.body) {
      return;
    }
    if (!fromLesson() && !/lesson-play\.html/.test(String(root.location.pathname || ''))) {
      return;
    }
    root.document.body.classList.add('is-lesson-game');
    var info = who();
    var bar = visibleBar();
    if (!bar && fromLesson()) {
      bar = gameBar();
    }
    var el = host(bar);
    var grade = info.grade ? ('Grade ' + info.grade) : 'Grade';
    var meta = grade + ' · ' + stepWords();
    var week = weekNow();
    var lesson = root.ThinkaLessons && root.ThinkaLessons.lessonByWeek ?
        root.ThinkaLessons.lessonByWeek(week) : null;
    var lessonName = lesson ? (lesson.concept || lesson.title || '') : '';
    if (!lessonName && root.ThinkaTeachGuide) {
      lessonName = (ThinkaTeachGuide.forWeek(week, 'foundation') || {}).title || '';
    }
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
    if (bar && bar.classList && !bar.classList.contains('xp-who-host')) {
      bar.classList.add('xp-who-host');
    }
    var previous = root.document.querySelectorAll('.xp-who-host');
    for (var i = 0; i < previous.length; i++) {
      if (previous[i] !== bar) {
        previous[i].classList.remove('xp-who-host');
      }
    }
    var fallback = root.document.getElementById('thinkaLessonWhoBar');
    if (fallback && bar && bar !== fallback && fallback.parentNode) {
      var done = root.document.getElementById('thinkaDone');
      if (done && done.parentNode === fallback) {
        bar.appendChild(done);
      }
      fallback.parentNode.removeChild(fallback);
    }
    keepDone();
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
