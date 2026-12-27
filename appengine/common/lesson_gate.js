/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Which lesson weeks a student may see. Only the Teacher opens weeks.
 *
 *   - Default: Week 1 only. Week 1 is always open.
 *   - Single laptop (file:// or no Start Class): the Teacher Dashboard saves
 *     the list in localStorage under thinkaOpenWeeks.
 *   - Class hub: the class record on the Teacher laptop is the truth.
 *     common/class_sync.js copies it into ThinkaClass.openWeeks (and the same
 *     localStorage key) on every page load and every today poll.
 *   - Teacher preview: a Teacher who typed the teacher code in this tab
 *     (lessons.html Teacher view, the hub's teacher view or the Teacher
 *     Dashboard) sees every week, with a "Teacher preview" badge on weeks
 *     students cannot see yet.
 *
 * lesson-play.html loads this file before the lesson loader. A student who
 * opens a closed week by URL goes straight back to lessons.html before any
 * lesson content is drawn.
 */
(function(root) {
  var KEY = 'thinkaOpenWeeks';
  var PREVIEW_KEY = 'thinkaTeacherPreview';
  var TEACHER_KEYS = [PREVIEW_KEY, 'thinkaTeacherHub', 'thinkaTeacherDash'];
  var WEEKS = 8;
  var DEFAULT = [1];

  function normalize(list) {
    var seen = {1: true};
    var out = [1];
    var i;
    var n;
    if (!list || typeof list.length !== 'number') {
      return DEFAULT.slice();
    }
    for (i = 0; i < list.length; i++) {
      n = Math.floor(Number(list[i]));
      if (n >= 1 && n <= WEEKS && !seen[n]) {
        seen[n] = true;
        out.push(n);
      }
    }
    out.sort(function(a, b) {
      return a - b;
    });
    return out;
  }

  function parse(raw) {
    var value;
    if (raw == null || raw === '') {
      return null;
    }
    try {
      value = JSON.parse(raw);
    } catch (e) {
      value = String(raw).split(',');
    }
    if (typeof value === 'number') {
      value = [value];
    }
    return value && typeof value.length === 'number' ? normalize(value) : null;
  }

  function local() {
    try {
      return root.localStorage || null;
    } catch (e) {
      return null;
    }
  }

  function session() {
    try {
      return root.sessionStorage || null;
    } catch (e) {
      return null;
    }
  }

  function childSignedIn() {
    return !!(root.ThinkaClass && root.ThinkaClass.session);
  }

  /** The open weeks, sorted, always including Week 1. */
  function openWeeks() {
    var store;
    var saved = null;
    // A signed-in child on the class hub follows the class record.
    if (childSignedIn() && root.ThinkaClass.openWeeks) {
      return normalize(root.ThinkaClass.openWeeks);
    }
    store = local();
    if (store) {
      try {
        saved = parse(store.getItem(KEY));
      } catch (e) {
        saved = null;
      }
    }
    return saved || DEFAULT.slice();
  }

  function isOpen(week) {
    return openWeeks().indexOf(Number(week)) !== -1;
  }

  function announce(list) {
    try {
      root.dispatchEvent(new CustomEvent('thinka:weeks', {detail: {openWeeks: list}}));
    } catch (e) {
      // Old browsers: pages also repaint on their own timers.
    }
  }

  /** Save the list on this laptop (the Teacher Dashboard and class_sync). */
  function save(list, quiet) {
    var clean = normalize(list);
    var store = local();
    var before = store ? store.getItem(KEY) : null;
    var text = JSON.stringify(clean);
    if (store && before !== text) {
      try {
        store.setItem(KEY, text);
      } catch (e) {
        // Quota or private mode: the class hub copy still works.
      }
    }
    if (!quiet && before !== text) {
      announce(clean);
    }
    return clean;
  }

  function setWeek(week, open) {
    var list = openWeeks();
    var n = Number(week);
    var at = list.indexOf(n);
    if (n === 1) {
      return list;
    }
    if (open && at === -1) {
      list.push(n);
    } else if (!open && at !== -1) {
      list.splice(at, 1);
    }
    return save(list);
  }

  /** The newest open week not after max (the hub's "this week"). */
  function latestOpen(max) {
    var list = openWeeks();
    var best = 1;
    var limit = Number(max) || WEEKS;
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i] <= limit && list[i] > best) {
        best = list[i];
      }
    }
    return best;
  }

  /** True when a Teacher unlocked preview in this tab (never for a signed-in child). */
  function teacherPreview() {
    var store = session();
    var i;
    if (childSignedIn() || !store) {
      return false;
    }
    for (i = 0; i < TEACHER_KEYS.length; i++) {
      try {
        if (store.getItem(TEACHER_KEYS[i]) === '1') {
          return true;
        }
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  function setTeacherPreview(on) {
    var store = session();
    var i;
    if (!store) {
      return;
    }
    try {
      if (on) {
        store.setItem(PREVIEW_KEY, '1');
      } else {
        // Leaving Teacher view closes every teacher key this tab opened.
        for (i = 0; i < TEACHER_KEYS.length; i++) {
          store.removeItem(TEACHER_KEYS[i]);
        }
      }
    } catch (e) {
      // No sessionStorage: preview lasts for this page only.
    }
  }

  function canSee(week) {
    return isOpen(week) || teacherPreview();
  }

  function query(name) {
    var match = String((root.location && root.location.search) || '').match(
        new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : '';
  }

  function weekInUrl() {
    var week = Math.floor(Number(query('week')));
    return week >= 1 && week <= WEEKS ? week : 1;
  }

  function lessonsUrl() {
    var lang = query('lang');
    return 'lessons.html' + (/^[a-z-]{2,12}$/i.test(lang) ? '?lang=' + encodeURIComponent(lang) : '');
  }

  var api = {
    KEY: KEY,
    PREVIEW_KEY: PREVIEW_KEY,
    WEEKS: WEEKS,
    normalize: normalize,
    parse: parse,
    openWeeks: openWeeks,
    isOpen: isOpen,
    save: save,
    setWeek: setWeek,
    latestOpen: latestOpen,
    teacherPreview: teacherPreview,
    setTeacherPreview: setTeacherPreview,
    canSee: canSee,
    weekInUrl: weekInUrl,
    lessonsUrl: lessonsUrl,
    redirecting: false,
    /**
     * lesson-play.html: a closed week goes back to lessons.html at once.
     * Hides the page first, so no locked lesson ever flashes on screen.
     */
    guardPlay: function() {
      var week = weekInUrl();
      if (canSee(week)) {
        return true;
      }
      api.redirecting = true;
      if (root.document && root.document.documentElement) {
        root.document.documentElement.style.visibility = 'hidden';
      }
      if (root.location && root.location.replace) {
        root.location.replace(lessonsUrl());
      }
      return false;
    }
  };

  root.ThinkaLessonGate = api;

  if (root.document && /(^|\/)lesson-play\.html$/.test(String((root.location && root.location.pathname) || ''))) {
    api.guardPlay();
  }
})(typeof window !== 'undefined' ? window : globalThis);
