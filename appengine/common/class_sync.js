/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * When Start Class is serving this page, load the signed-in student's
 * progress before games read localStorage, and push later writes back.
 * file:// and a plain static server leave storage completely alone.
 */
(function() {
  var core = window.ThinkaSyncCore;
  var SESSION_KEY = 'thinkaStudentSession';
  var QUEUE_KEY = 'thinkaSyncQueue';
  var WEEKS_KEY = 'thinkaOpenWeeks';
  var QUEST_KEY = 'thinkaQuestSections';
  var RESET_KEY = 'thinkaProgressResetAt';
  var STUDENT_RESET_KEY = 'thinkaStudentResetSeen';
  var resetReloading = false;
  var suppressing = false;
  var originals = null;
  var session = null;
  var flushTimer = null;
  var flushing = false;

  window.ThinkaClass = {
    server: false,
    mode: 'file',
    session: null,
    animals: [],
    openWeeks: null,
    questSections: null,
    signOut: function() {},
    flushNow: function(done) { if (done) done(false); }
  };

  if (!core) {
    return;
  }
  if (location.protocol === 'file:') {
    return;
  }
  // Teacher Lesson Walkthrough (common/walkthrough.js): no child, no sync,
  // no sign-in screen. Nothing on this page is ever saved.
  if (window.ThinkaWalkthrough) {
    window.ThinkaClass.mode = 'walkthrough';
    return;
  }

  function storage() {
    try {
      return window.localStorage;
    } catch (e) {
      return null;
    }
  }

  function syncRequest(method, url, body) {
    var xhr = new XMLHttpRequest();
    try {
      xhr.open(method, url, false);
      if (body != null) {
        xhr.setRequestHeader('Content-Type', 'application/json');
      }
      xhr.send(body == null ? null : JSON.stringify(body));
    } catch (e) {
      return {status: 0, data: null};
    }
    var data = null;
    try {
      data = JSON.parse(xhr.responseText);
    } catch (err) {
      data = null;
    }
    return {status: xhr.status, data: data};
  }

  var store = storage();
  if (!store) {
    window.ThinkaClass.mode = 'local';
    return;
  }

  var ping = syncRequest('GET', '/class/api/ping', null);
  if (!ping.data || !ping.data.ok || ping.status !== 200) {
    window.ThinkaClass.mode = 'local';
    return;
  }

  window.ThinkaClass.server = true;
  window.ThinkaClass.mode = 'class';
  window.ThinkaClass.animals = ping.data.animals || [];
  // Unsigned laptops (and signed-in ones) learn about a teacher reset here.
  applyProgressReset(ping.data.progressResetAt);

  function readSession() {
    var raw;
    try {
      raw = store.getItem(SESSION_KEY);
    } catch (e) {
      return null;
    }
    if (!raw) {
      return null;
    }
    try {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.token && parsed.studentId) {
        return parsed;
      }
    } catch (e2) {
      // Ignore a broken session and ask who is playing.
    }
    return null;
  }

  function seenReset() {
    try {
      return parseInt(store.getItem(RESET_KEY) || '0', 10) || 0;
    } catch (e) {
      return 0;
    }
  }

  function rememberReset(n) {
    suppressing = true;
    try {
      originalsSet(RESET_KEY, String(n));
    } catch (e) {
      // Without storage the next load simply checks again.
    }
    suppressing = false;
  }

  function originalsSet(key, value) {
    if (originals) {
      originals.setItem.call(store, key, value);
    } else {
      store.setItem(key, value);
    }
  }

  function originalsRemove(key) {
    if (originals) {
      originals.removeItem.call(store, key);
    } else {
      store.removeItem(key);
    }
  }

  /**
   * A teacher pressed "Reset all student progress" on the Teacher Dashboard.
   * Drop this browser's saved games, stars, scores, lessons, unlocks and
   * rewards, and the unsent sync queue, but keep the sign-in, the teacher
   * code and other private keys. Returns true when the marker was newer.
   */
  function applyProgressReset(marker) {
    var n = parseInt(marker, 10) || 0;
    var keys;
    var i;
    if (n <= seenReset()) {
      return false;
    }
    keys = snapshotKeys();
    suppressing = true;
    for (i = 0; i < keys.length; i++) {
      if (keys[i] && !core.isPrivateKey(keys[i])) {
        try {
          originalsRemove(keys[i]);
        } catch (e) {
          // Keep going.
        }
      }
    }
    try {
      originalsRemove(QUEUE_KEY);
    } catch (e2) {
      // Nothing queued.
    }
    suppressing = false;
    rememberReset(n);
    return true;
  }

  /**
   * The Teacher reset this child (one lesson or all) from the Teacher
   * Dashboard's student panel. The hub already cleared the saved keys; this
   * laptop drops its unsent saves so the old answers never come back.
   * Returns true when the marker was newer than the last one applied here.
   */
  function applyStudentReset(marker) {
    var n = parseInt(marker, 10) || 0;
    var seen = 0;
    try {
      seen = parseInt(store.getItem(STUDENT_RESET_KEY) || '0', 10) || 0;
    } catch (e) {
      seen = 0;
    }
    if (n <= seen) {
      return false;
    }
    suppressing = true;
    try {
      originalsRemove(QUEUE_KEY);
    } catch (e2) {
      // Nothing queued.
    }
    try {
      originalsSet(STUDENT_RESET_KEY, String(n));
    } catch (e3) {
      // The next load checks again.
    }
    suppressing = false;
    return true;
  }

  function snapshotKeys() {
    var keys = [];
    var i;
    try {
      for (i = 0; i < store.length; i++) {
        keys.push(store.key(i));
      }
    } catch (e) {
      return keys;
    }
    return keys;
  }

  function forgetLocalProgress() {
    var keys = snapshotKeys();
    var i;
    for (i = 0; i < keys.length; i++) {
      if (keys[i] && !core.isPrivateKey(keys[i])) {
        try {
          store.removeItem(keys[i]);
        } catch (e) {
          // Keep going.
        }
      }
    }
  }

  function applyMap(map) {
    var keys = snapshotKeys();
    var name;
    var i;
    suppressing = true;
    for (i = 0; i < keys.length; i++) {
      if (keys[i] && !core.isPrivateKey(keys[i])) {
        try {
          store.removeItem(keys[i]);
        } catch (e) {
          // Keep going.
        }
      }
    }
    for (name in map) {
      if (Object.prototype.hasOwnProperty.call(map, name) && !core.isPrivateKey(name)) {
        try {
          store.setItem(name, String(map[name]));
        } catch (e2) {
          // Quota. The queue still holds the value for a later try.
        }
      }
    }
    suppressing = false;
  }

  /**
   * Lessons open to students come from the class record on the Teacher
   * laptop. Copied into ThinkaClass.openWeeks and the private localStorage
   * key thinkaOpenWeeks (never queued), then announced as thinka:weeks so
   * lessons.html and the hub repaint.
   */
  function applyWeeks(list, quiet) {
    var clean = [1];
    var text;
    var before = null;
    var i;
    var n;
    if (!list || typeof list.length !== 'number') {
      return;
    }
    for (i = 0; i < list.length; i++) {
      n = Math.floor(Number(list[i]));
      if (n >= 2 && n <= 8 && clean.indexOf(n) === -1) {
        clean.push(n);
      }
    }
    clean.sort(function(a, b) {
      return a - b;
    });
    window.ThinkaClass.openWeeks = clean;
    text = JSON.stringify(clean);
    try {
      before = store.getItem(WEEKS_KEY);
    } catch (e) {
      before = null;
    }
    if (before === text) {
      return;
    }
    suppressing = true;
    try {
      store.setItem(WEEKS_KEY, text);
    } catch (e2) {
      // ThinkaClass.openWeeks still holds the list for this page.
    }
    suppressing = false;
    if (!quiet) {
      try {
        window.dispatchEvent(new CustomEvent('thinka:weeks', {detail: {openWeeks: clean}}));
      } catch (e3) {
        // Old browsers: pages repaint on their own timers.
      }
    }
  }

  /**
   * Thinka Quest sections open to the class (Teacher Dashboard). null = the
   * Teacher has not chosen. Copied into ThinkaClass.questSections and the
   * private key thinkaQuestSections, announced as thinka:quest.
   */
  function applyQuest(list) {
    var text;
    var before = null;
    if (list === undefined) {
      return;
    }
    if (list !== null && (typeof list.length !== 'number')) {
      return;
    }
    window.ThinkaClass.questSections = list ? Array.prototype.slice.call(list) : null;
    text = list ? JSON.stringify(window.ThinkaClass.questSections) : null;
    try {
      before = store.getItem(QUEST_KEY);
    } catch (e) {
      before = null;
    }
    if (before === text) {
      return;
    }
    suppressing = true;
    try {
      if (text === null) {
        store.removeItem(QUEST_KEY);
      } else {
        store.setItem(QUEST_KEY, text);
      }
    } catch (e2) {
      // ThinkaClass.questSections still holds the list for this page.
    }
    suppressing = false;
    try {
      window.dispatchEvent(new CustomEvent('thinka:quest', {detail: {questSections: window.ThinkaClass.questSections}}));
    } catch (e3) {
      // Old browsers: the pages repaint on their own timers.
    }
  }

  function weekOpen(week) {
    var list = window.ThinkaClass.openWeeks;
    return !list || list.indexOf(Number(week)) !== -1;
  }

  function readQueue() {
    try {
      return core.readQueue(store.getItem(QUEUE_KEY));
    } catch (e) {
      return {};
    }
  }

  function writeQueue(queue) {
    suppressing = true;
    try {
      if (!queue || !Object.keys(queue).length) {
        store.removeItem(QUEUE_KEY);
      } else {
        store.setItem(QUEUE_KEY, JSON.stringify(queue));
      }
    } catch (e) {
      // The in-memory queue is still flushed from the last copy we send.
    }
    suppressing = false;
  }

  function installWrapper() {
    if (originals) {
      return;
    }
    var proto = Object.getPrototypeOf(store);
    originals = {
      setItem: proto.setItem,
      removeItem: proto.removeItem,
      clear: proto.clear
    };
    proto.setItem = function(key, value) {
      originals.setItem.call(this, key, String(value));
      if (this === window.localStorage) {
        onWrite(String(key), String(value));
      }
    };
    proto.removeItem = function(key) {
      originals.removeItem.call(this, key);
      if (this === window.localStorage) {
        onWrite(String(key), null);
      }
    };
    proto.clear = function() {
      var keep = {};
      var keys = [];
      var i;
      var key;
      if (this === window.localStorage) {
        for (i = 0; i < this.length; i++) {
          key = this.key(i);
          keys.push(key);
          if (core.isPrivateKey(key)) {
            keep[key] = this.getItem(key);
          }
        }
      }
      originals.clear.call(this);
      if (this !== window.localStorage) {
        return;
      }
      suppressing = true;
      for (key in keep) {
        if (Object.prototype.hasOwnProperty.call(keep, key) && keep[key] != null) {
          originals.setItem.call(this, key, keep[key]);
        }
      }
      suppressing = false;
      for (i = 0; i < keys.length; i++) {
        if (keys[i] && !core.isPrivateKey(keys[i])) {
          onWrite(keys[i], null);
        }
      }
    };
  }

  function onWrite(key, value) {
    var queue;
    if (suppressing || !session || core.isPrivateKey(key)) {
      return;
    }
    queue = core.noteChange(readQueue(), key, value);
    writeQueue(queue);
    scheduleFlush();
  }

  function scheduleFlush() {
    if (flushTimer) {
      clearTimeout(flushTimer);
    }
    flushTimer = setTimeout(function() {
      flushTimer = null;
      flushNow(null);
    }, 250);
  }

  function flushNow(done) {
    var queue;
    var sent;
    var xhr;
    if (!session) {
      if (done) done(false);
      return;
    }
    queue = readQueue();
    if (!Object.keys(queue).length) {
      if (done) done(true);
      return;
    }
    if (flushing) {
      if (done) done(false);
      return;
    }
    flushing = true;
    sent = {};
    Object.keys(queue).forEach(function(key) {
      sent[key] = queue[key];
    });
    xhr = new XMLHttpRequest();
    xhr.open('PUT', '/class/api/progress', true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onreadystatechange = function() {
      var current;
      if (xhr.readyState !== 4) {
        return;
      }
      flushing = false;
      if (xhr.status === 200) {
        var reply = null;
        try {
          reply = JSON.parse(xhr.responseText);
        } catch (e) {
          reply = null;
        }
        if (reply && reply.stale) {
          // The server refused saves from before a teacher reset.
          writeQueue({});
          if ((applyProgressReset(reply.progressResetAt) | applyStudentReset(reply.studentResetAt)) && !resetReloading) {
            resetReloading = true;
            location.reload();
          }
          if (done) done(false);
          return;
        }
        current = readQueue();
        writeQueue(core.ackQueue(current, sent));
        if (done) done(true);
        return;
      }
      if (xhr.status === 401) {
        forgetSession(true);
      }
      if (done) done(false);
    };
    xhr.onerror = function() {
      flushing = false;
      if (done) done(false);
    };
    try {
      xhr.send(JSON.stringify({token: session.token, changes: sent}));
    } catch (e) {
      flushing = false;
      if (done) done(false);
    }
  }

  function forgetSession(reload) {
    suppressing = true;
    try {
      store.removeItem(SESSION_KEY);
      store.removeItem(QUEUE_KEY);
    } catch (e) {
      // Ignore.
    }
    forgetLocalProgress();
    suppressing = false;
    session = null;
    window.ThinkaClass.session = null;
    if (reload) {
      location.reload();
    }
  }

  function signOut() {
    var token = session && session.token;
    if (token) {
      syncRequest('POST', '/class/api/signout', {token: token});
    }
    forgetSession(true);
  }

  function finishAndSignOut() {
    var started = Date.now();
    function wait() {
      flushNow(function() {
        var queue = readQueue();
        if (Object.keys(queue).length && Date.now() - started < 3000) {
          setTimeout(wait, 120);
          return;
        }
        signOut();
      });
    }
    wait();
  }

  // Teacher pages never get the student waiting screens.
  var TEACHER_PAGE = /(^|\/)(live|report|projector|teacher|facilitator|leaderboard)\.html$/;

  /**
   * Start Today's Lesson → Teach Guide: while the Teacher teaches (today.phase
   * 'teach', still the warm-up part), every child's screen shows a calm
   * "Eyes up — Teacher is teaching!" card with the lesson name, so nobody
   * races ahead. Open Activity (or Next part) lifts it straight away.
   */
  function applyTeaching(today) {
    var teaching = !!(today && today.phase === 'teach' && (today.part || 'hook') === 'hook') &&
        !TEACHER_PAGE.test(location.pathname || '');
    var layer = document.getElementById('thinkaTeaching');
    var week = (today && Number(today.week)) || 1;
    var lesson = teaching && window.ThinkaLessons && ThinkaLessons.lessonByWeek ? ThinkaLessons.lessonByWeek(week) : null;
    var title = 'Week ' + week + (lesson ? ' · ' + (lesson.title || lesson.concept || '') : '');
    window.ThinkaClass.teaching = teaching;
    if (document.documentElement) {
      document.documentElement.setAttribute('data-class-phase', teaching ? 'teach' : 'activity');
    }
    if (!teaching) {
      if (layer) {
        layer.hidden = true;
      }
      return;
    }
    if (!document.body) {
      return;
    }
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'thinkaTeaching';
      layer.className = 'tk-teaching';
      layer.setAttribute('role', 'dialog');
      layer.setAttribute('aria-modal', 'true');
      layer.setAttribute('aria-labelledby', 'thinkaTeachingTitle');
      layer.innerHTML = '<div class="tk-teaching-card">' +
          '<div class="tk-teaching-bot" id="thinkaTeachingBot" aria-hidden="true"></div>' +
          '<p class="tk-teaching-week" id="thinkaTeachingWeek"></p>' +
          '<h2 class="tk-teaching-title" id="thinkaTeachingTitle">Eyes up — Teacher is teaching!</h2>' +
          '<p class="tk-teaching-sub">Look at your Teacher. We start together soon.</p>' +
        '</div>';
      document.body.appendChild(layer);
      if (window.ThinkaBot && ThinkaBot.mount) {
        ThinkaBot.mount(document.getElementById('thinkaTeachingBot'), {id: 'thinkaTeachingBotSvg', pose: 'wave'});
      }
    }
    document.getElementById('thinkaTeachingWeek').textContent = title;
    layer.hidden = false;
  }

  function applyToday(today) {
    var overlay = document.getElementById('thinkaPause');
    window.ThinkaClass.today = today || null;
    applyTeaching(today);
    if (!today || !today.paused) {
      if (overlay) {
        overlay.hidden = true;
      }
      return;
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'thinkaPause';
      overlay.className = 'tk-pause';
      overlay.innerHTML = '<div class="tk-card"><h2 class="tk-h1">Eyes on your teacher</h2><p>Wait for the next part.</p></div>';
      document.body.appendChild(overlay);
    }
    overlay.hidden = false;
  }

  /**
   * Week 8 Play-Swap: when the teacher starts it (or moves to the next
   * round) on the live board, this laptop opens a classmate's game. Once
   * per round per tab, so a child who goes back to the hub is not pulled
   * in again until the next round.
   */
  var EXPLAINER_STAY = /(^|\/)(lesson-play|live|class|report|projector|teacher|facilitator|playswap|leaderboard|lessons)\.html$/;

  function openPlaySwap(swap) {
    var page = location.pathname || '';
    var seen = '';
    // Play-Swap only exists once two or more classmates launched a game.
    if (!swap || !swap.on || swap.ready === false ||
        /(playswap|live|class|report|projector|teacher|facilitator)\.html$/.test(page)) {
      return false;
    }
    // Per child, so a classmate taking over this laptop still gets the round.
    var key = 'thinkaSwapRound_' + ((session && session.studentId) || '');
    try {
      seen = sessionStorage.getItem(key) || '';
    } catch (e) {
      seen = '';
    }
    if (seen === String(swap.round)) {
      return false;
    }
    try {
      sessionStorage.setItem(key, String(swap.round));
    } catch (e2) {
      // Without sessionStorage the page still opens once.
    }
    location.href = 'playswap.html';
    return true;
  }

  function pollToday() {
    var xhr;
    if (!session) {
      return;
    }
    xhr = new XMLHttpRequest();
    xhr.open('GET', '/class/api/today?token=' + encodeURIComponent(session.token), true);
    xhr.onreadystatechange = function() {
      var data;
      if (xhr.readyState !== 4 || xhr.status !== 200) {
        return;
      }
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        return;
      }
      if (data && (applyProgressReset(data.progressResetAt) | applyStudentReset(data.studentResetAt)) && !resetReloading) {
        // Teacher reset while this page was open: start fresh.
        resetReloading = true;
        location.reload();
        return;
      }
      applyWeeks(data && data.openWeeks, false);
      applyQuest(data ? data.questSections : undefined);
      applyToday(data && data.today);
      window.ThinkaClass.hubPass = !!(data && data.hubPass);
      try {
        window.dispatchEvent(new CustomEvent('thinka:today', {detail: data}));
      } catch (e) {
        // Old browsers: the hub also repaints on its own timer.
      }
      if (openPlaySwap(data && data.playswap)) {
        return;
      }
      // Teacher pages (reports, projector, dashboard and its old shims) and
      // pages a child browses on purpose (lessons list, leaderboard,
      // Play-Swap) never get pulled into the explainer.
      if (data && data.today && data.today.part === 'explainer' &&
          !EXPLAINER_STAY.test(location.pathname || '')) {
        var week = data.today.week || 1;
        var band = '';
        var finished = false;
        try {
          finished = localStorage.getItem('thinkaLesson_t1w' + week + '_exercise') === '1';
        } catch (e) {
          finished = false;
        }
        if (finished) {
          return;
        }
        if (window.ThinkaLessons) {
          band = ThinkaLessons.resolveBand().band;
        }
        // Last week's lesson not finished: that first, then straight on.
        var prev = week - 1;
        var prevDone = true;
        try {
          prevDone = prev < 1 || localStorage.getItem('thinkaLesson_t1w' + prev + '_exercise') === '1';
        } catch (e3) {
          prevDone = true;
        }
        // Only a week the Teacher opened. A closed week is never a catch-up.
        if (!weekOpen(week)) {
          return;
        }
        var prevLesson = !prevDone && weekOpen(prev) && window.ThinkaLessons && ThinkaLessons.lessonByWeek(prev);
        if (prevLesson && prevLesson.ready !== false) {
          location.href = 'lesson-play.html?week=' + prev + (band ? '&band=' + band : '') + '&then=' + week;
          return;
        }
        location.href = 'lesson-play.html?week=' + week + (band ? '&band=' + band : '');
      }
    };
    xhr.send(null);
  }

  session = readSession();
  if (session) {
    var remote = syncRequest(
        'GET', '/class/api/progress?token=' + encodeURIComponent(session.token), null);
    if (remote.status === 401) {
      forgetSession(false);
    } else if (remote.data && remote.data.ok) {
      applyProgressReset(remote.data.progressResetAt);
      applyStudentReset(remote.data.studentResetAt);
      var merged = core.overlay(remote.data.progress || {}, readQueue());
      applyMap(merged);
      applyWeeks(remote.data.openWeeks, true);
    }
  }

  installWrapper();
  window.ThinkaClass.session = session;
  window.ThinkaClass.signOut = signOut;
  window.ThinkaClass.flushNow = flushNow;
  window.ThinkaClass.finishAndSignOut = finishAndSignOut;
  window.ThinkaClass.flush = finishAndSignOut;

  if (session) {
    flushNow(null);
    setInterval(function() {
      flushNow(null);
    }, 3000);
    pollToday();
    setInterval(pollToday, 5000);
    window.addEventListener('online', function() {
      flushNow(null);
    });
  }

  // A direct lesson link with a grade (lesson-play.html?week=N&grade=G) opens
  // the lesson for that grade with nobody signed in, for teachers testing.
  var directLesson = /lesson-play\.html$/.test(location.pathname || '') &&
      /[?&]grade=[1-9](&|$)/.test(location.search || '');
  var gateOff = document.documentElement.getAttribute('data-thinka-gate') === 'off' || directLesson;
  if (!session && !gateOff) {
    var style = document.createElement('style');
    style.textContent = 'html.thinka-maybe-gate body > *:not(#thinkaWho):not(#thinkaWizard){visibility:hidden !important}' +
        'html.thinka-maybe-gate #thinkaWho,html.thinka-maybe-gate #thinkaWizard{visibility:visible !important}';
    document.head.appendChild(style);
    document.documentElement.classList.add('thinka-maybe-gate');
  }

  function loadSignin() {
    if (document.getElementById('thinkaSigninScript')) {
      return;
    }
    var prefix = (location.pathname || '').indexOf('/lessons/') !== -1 ? '../' : '';
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = prefix + 'common/class_signin.css';
    document.head.appendChild(css);
    var tokens = document.createElement('link');
    tokens.rel = 'stylesheet';
    tokens.href = prefix + 'common/thinka-tokens.css';
    document.head.appendChild(tokens);
    var ui = document.createElement('link');
    ui.rel = 'stylesheet';
    ui.href = prefix + 'common/thinka-ui.css';
    document.head.appendChild(ui);
    var botCss = document.createElement('link');
    botCss.rel = 'stylesheet';
    botCss.href = prefix + 'common/thinka-bot.css';
    document.head.appendChild(botCss);
    function loadSigninScript() {
      var script = document.createElement('script');
      script.id = 'thinkaSigninScript';
      script.src = prefix + 'common/class_signin.js';
      document.head.appendChild(script);
    }
    if (window.ThinkaBot) {
      loadSigninScript();
    } else {
      var bot = document.createElement('script');
      bot.src = prefix + 'common/thinka-bot.js';
      bot.onload = loadSigninScript;
      document.head.appendChild(bot);
    }
  }

  function bootUi() {
    var off = gateOff ||
        (document.body && document.body.getAttribute('data-thinka-gate') === 'off');
    if (off && !session) {
      document.documentElement.classList.remove('thinka-maybe-gate');
      return;
    }
    loadSignin();
    loadRewards();
  }

  function loadRewards() {
    if (document.getElementById('thinkaRewardsScript')) {
      return;
    }
    var prefix = (location.pathname || '').indexOf('/lessons/') !== -1 ? '../' : '';
    var script = document.createElement('script');
    script.id = 'thinkaRewardsScript';
    script.src = prefix + 'common/thinka_rewards.js?v=cycle22';
    if (!window.ThinkaQuestSurprise && !document.getElementById('thinkaSurpriseScript')) {
      var surprise = document.createElement('script');
      surprise.id = 'thinkaSurpriseScript';
      surprise.src = prefix + 'common/quest_surprise.js?v=cycle22';
      surprise.onload = surprise.onerror = function() {
        document.head.appendChild(script);
      };
      document.head.appendChild(surprise);
    } else {
      document.head.appendChild(script);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootUi);
  } else {
    bootUi();
  }
})();
