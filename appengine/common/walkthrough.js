/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Teacher Lesson Walkthrough (lesson-play.html?walkthrough=1, opened from
 * the Teacher Dashboard). The Teacher can jump to any step, switch grade
 * tracks, and play everything, and NOTHING is saved: this page's
 * localStorage is swapped for an in-memory copy before any other script
 * runs, so no child's progress on this laptop (or on the class hub) can
 * change. Class sync stays off (common/class_sync.js checks
 * ThinkaWalkthrough). Load this first, before class_sync.js.
 */
(function() {
  if (!/[?&]walkthrough=1(&|$)/.test(String(location.search || ''))) {
    return;
  }
  window.ThinkaWalkthrough = true;
  document.documentElement.setAttribute('data-walkthrough', '1');
  // Teacher preview for this tab: closed weeks open, no sign-in screen.
  try {
    sessionStorage.setItem('thinkaTeacherPreview', '1');
  } catch (e) {
    // Without sessionStorage the lesson gate still lets Week 1 through.
  }
  var store;
  try {
    store = window.localStorage;
  } catch (e2) {
    return;
  }
  if (!store) {
    return;
  }
  var proto = Object.getPrototypeOf(store);
  var real = {
    getItem: proto.getItem,
    setItem: proto.setItem,
    removeItem: proto.removeItem,
    key: proto.key,
    clear: proto.clear
  };
  var lengthDesc = Object.getOwnPropertyDescriptor(proto, 'length');
  // Class settings and the teacher code come along; a child's progress does not.
  var KEEP = /^(thinkaOpenWeeks|thinkaTeacherPassword|thinkaLessonMuted|thinkaSfx|thinkaLang)/;
  var mem = {};
  var i;
  var name;
  try {
    for (i = 0; i < store.length; i++) {
      name = real.key.call(store, i);
      if (name && KEEP.test(name)) {
        mem[name] = real.getItem.call(store, name);
      }
    }
  } catch (e3) {
    mem = {};
  }
  function own(k) {
    return Object.prototype.hasOwnProperty.call(mem, k);
  }
  proto.getItem = function(k) {
    if (this !== store) {
      return real.getItem.call(this, k);
    }
    k = String(k);
    return own(k) ? mem[k] : null;
  };
  proto.setItem = function(k, v) {
    if (this !== store) {
      return real.setItem.call(this, k, v);
    }
    mem[String(k)] = String(v);
  };
  proto.removeItem = function(k) {
    if (this !== store) {
      return real.removeItem.call(this, k);
    }
    delete mem[String(k)];
  };
  proto.key = function(n) {
    if (this !== store) {
      return real.key.call(this, n);
    }
    return Object.keys(mem)[n] || null;
  };
  proto.clear = function() {
    if (this !== store) {
      return real.clear.call(this);
    }
    mem = {};
  };
  if (lengthDesc && lengthDesc.get) {
    try {
      Object.defineProperty(proto, 'length', {
        configurable: true,
        enumerable: lengthDesc.enumerable,
        get: function() {
          return this === store ? Object.keys(mem).length : lengthDesc.get.call(this);
        }
      });
    } catch (e4) {
      // Old browsers: key() still walks the in-memory copy.
    }
  }
  window.ThinkaWalkthroughStore = {
    keys: function() {
      return Object.keys(mem);
    },
    /** For tests: the real saved value behind the in-memory copy. */
    realGet: function(k) {
      return real.getItem.call(store, k);
    }
  };
})();
