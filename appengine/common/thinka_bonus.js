/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Fast-finisher bonus track. Every week plugs in with ThinkaBonus.register.
 * Bonus rounds, XP and badges live in thinkaBonus_* keys. They never write
 * lesson mastery stars, thinkaMetric_* lesson scores, or CSV score columns.
 *
 * Flow after the week's exercise:
 *   ThinkaBonus.offerKeepGoing(...)  -> Keep going | I'm done
 *   Keep going -> endless generated challenges, then Make your own
 *   I'm done   -> the caller signs the child out
 */
(function(root) {
  var tracks = {};
  var extras = [];
  var session = null;
  var starSnapshot = null;

  function store() {
    try {
      var local = root.localStorage;
      if (local && local.getItem && local.setItem) {
        return local;
      }
    } catch (err) {
      // Private mode can throw.
    }
    return null;
  }

  function nowSec() {
    return Math.floor(Date.now() / 1000);
  }

  function lessonId(weekOrId) {
    if (typeof weekOrId === 'string' && /^t\d+w\d+$/.test(weekOrId)) {
      return weekOrId;
    }
    var week = Number(weekOrId);
    if (!(week >= 1)) {
      week = 1;
    }
    return 't1w' + week;
  }

  function bonusKey(weekOrId) {
    return 'thinkaBonus_' + lessonId(weekOrId);
  }

  function makeKey(weekOrId) {
    return 'thinkaBonusMake_' + lessonId(weekOrId);
  }

  function emptyBonus() {
    return {
      rounds: 0,
      correct: 0,
      attempts: 0,
      xp: 0,
      badges: [],
      creations: 0,
      plays: 0,
      seed: 0,
      startedAt: 0,
      updatedAt: 0,
      mode: '',
      levels: {},
      unlockedAt: 0,
      unlockedBy: ''
    };
  }

  function parse(raw) {
    if (!raw) {
      return null;
    }
    try {
      var data = JSON.parse(raw);
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        return data;
      }
    } catch (err) {
      // A broken bonus blob starts fresh.
    }
    return null;
  }

  function readBonus(weekOrId) {
    var local = store();
    var data = emptyBonus();
    var saved;
    if (!local) {
      return data;
    }
    saved = parse(local.getItem(bonusKey(weekOrId)));
    if (!saved) {
      return data;
    }
    data.rounds = Number(saved.rounds) || 0;
    data.correct = Number(saved.correct) || 0;
    data.attempts = Number(saved.attempts) || 0;
    data.xp = Number(saved.xp) || 0;
    data.badges = Array.isArray(saved.badges) ? saved.badges.slice() : [];
    data.creations = Number(saved.creations) || 0;
    data.plays = Number(saved.plays) || 0;
    data.seed = Number(saved.seed) || 0;
    data.startedAt = Number(saved.startedAt) || 0;
    data.updatedAt = Number(saved.updatedAt) || 0;
    data.mode = saved.mode || '';
    data.levels = saved.levels && typeof saved.levels === 'object' && !Array.isArray(saved.levels) ?
        saved.levels : {};
    data.unlockedAt = Number(saved.unlockedAt) || 0;
    data.unlockedBy = saved.unlockedBy === 'facilitator' || saved.unlockedBy === 'task' ?
        saved.unlockedBy : '';
    return data;
  }

  function writeBonus(weekOrId, data) {
    var local = store();
    if (!local) {
      return data;
    }
    data.updatedAt = nowSec();
    try {
      local.setItem(bonusKey(weekOrId), JSON.stringify(data));
    } catch (err) {
      // Quota. The live board still sees thinkaLive.
    }
    return data;
  }

  function rng(seed) {
    var state = (Number(seed) || 1) >>> 0;
    return function() {
      state |= 0;
      state = state + 0x6D2B79F5 | 0;
      var t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function pick(rand, list) {
    return list[Math.floor(rand() * list.length) % list.length];
  }

  function shuffle(rand, list) {
    var copy = list.slice();
    var i;
    var j;
    var tmp;
    for (i = copy.length - 1; i > 0; i--) {
      j = Math.floor(rand() * (i + 1));
      tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function liveBonus(week, scene) {
    if (!root.ThinkaMetrics || !ThinkaMetrics.saveLive) {
      return;
    }
    ThinkaMetrics.saveLive({
      week: Number(week) || 1,
      part: 'bonus',
      scene: scene || 'bonus',
      sceneIndex: 0,
      sceneTotal: 0,
      stuckCount: 0,
      needsHelp: false,
      status: 'bonus',
      stars: 0
    });
  }

  function liveDone(week) {
    if (!root.ThinkaMetrics || !ThinkaMetrics.saveLive) {
      return;
    }
    ThinkaMetrics.saveLive({
      week: Number(week) || 1,
      part: 'exercise',
      status: 'done',
      needsHelp: false
    });
  }

  function award(data, badge) {
    if (badge && data.badges.indexOf(badge) === -1) {
      data.badges.push(badge);
    }
  }

  function register(id, spec) {
    tracks[lessonId(id)] = spec || {};
    return tracks[lessonId(id)];
  }

  function trackFor(id) {
    return tracks[lessonId(id)] || null;
  }

  function addExtra(fn) {
    if (typeof fn === 'function') {
      extras.push(fn);
    }
  }

  function extrasFor(opts) {
    var id = lessonId(opts.lessonId || opts.week);
    var track = trackFor(id) || {};
    var list = Array.isArray(track.extras) ? track.extras.slice() : [];
    var i;
    var extra;
    for (i = 0; i < extras.length; i++) {
      extra = extras[i]({
        id: id,
        week: Number(opts.week) || 1,
        band: opts.band || 'foundation',
        grade: Number(opts.grade) || 1
      });
      if (extra) {
        list.push(extra);
      }
    }
    return list;
  }

  function stampUnlock(weekOrId, by) {
    var data = readBonus(weekOrId);
    if (!data.unlockedAt) {
      data.unlockedAt = nowSec();
      data.unlockedBy = by || 'task';
      writeBonus(weekOrId, data);
    }
    return data;
  }

  function recordLevel(weekOrId, levelId, result) {
    var data = readBonus(weekOrId);
    var id = String(levelId || 'level');
    var prev = data.levels[id] || {done: 0, tries: 0, hints: 0, seed: 0, at: 0, best: null};
    var first = !prev.done;
    result = result || {};
    data.rounds += 1;
    data.attempts += 1;
    if (result.ok) {
      data.correct += 1;
    }
    if (first && result.ok) {
      data.xp += 15;
    } else if (result.ok) {
      data.xp += 2;
    }
    if (data.xp > 25) {
      data.xp = 25;
    }
    prev.tries += 1;
    prev.hints = Number(result.hints) || prev.hints || 0;
    prev.seed = Number(result.seed) || prev.seed || 0;
    prev.at = nowSec();
    if (result.ok) {
      prev.done = 1;
      prev.best = {
        timeSec: Number(result.timeSec) || 0,
        acc: Number(result.acc) || 0
      };
    }
    data.levels[id] = prev;
    var finished = 0;
    var key;
    for (key in data.levels) {
      if (Object.prototype.hasOwnProperty.call(data.levels, key) && data.levels[key] && data.levels[key].done) {
        finished += 1;
      }
    }
    if (finished >= 2) {
      award(data, 'depot-regular-1');
    }
    if (finished >= 4) {
      award(data, 'depot-regular-2');
    }
    if (finished >= 8) {
      award(data, 'depot-regular-3');
    }
    if (result.ok && !(Number(result.hints) > 0)) {
      award(data, 'clean-fix');
    }
    data.mode = 'reboot';
    return writeBonus(weekOrId, data);
  }

  function generate(id, band, grade, round, seed) {
    var track = trackFor(id);
    var rand = rng((Number(seed) || 1) + (Number(round) || 0) * 97);
    if (track && typeof track.generate === 'function') {
      return track.generate({
        band: band || 'foundation',
        grade: Number(grade) || 1,
        round: Number(round) || 1,
        seed: Number(seed) || 1,
        rng: rand,
        pick: function(list) { return pick(rand, list); },
        shuffle: function(list) { return shuffle(rand, list); }
      });
    }
    return {
      prompt: 'Keep going',
      choices: ['Yes'],
      answer: 'Yes'
    };
  }

  function recordRound(weekOrId, ok) {
    var data = readBonus(weekOrId);
    data.attempts += 1;
    data.rounds += 1;
    if (ok) {
      data.correct += 1;
      data.xp += 4;
    } else {
      data.xp += 1;
    }
    if (data.rounds >= 3) {
      award(data, 'bonus-spark');
    }
    if (data.rounds >= 8) {
      award(data, 'bonus-trail');
    }
    data.mode = 'challenge';
    return writeBonus(weekOrId, data);
  }

  function recordCreation(weekOrId, creation) {
    var local = store();
    var data = readBonus(weekOrId);
    var list = [];
    data.creations += 1;
    data.xp += 8;
    award(data, 'bonus-maker');
    data.mode = 'make';
    writeBonus(weekOrId, data);
    if (local) {
      try {
        list = JSON.parse(local.getItem(makeKey(weekOrId)) || '[]');
      } catch (err) {
        list = [];
      }
      if (!Array.isArray(list)) {
        list = [];
      }
      list.push(creation || {});
      if (list.length > 12) {
        list = list.slice(list.length - 12);
      }
      try {
        local.setItem(makeKey(weekOrId), JSON.stringify(list));
      } catch (err2) {
        // Ignore quota.
      }
    }
    return data;
  }

  function recordPlay(weekOrId) {
    var data = readBonus(weekOrId);
    data.plays += 1;
    data.xp += 2;
    data.mode = 'try';
    return writeBonus(weekOrId, data);
  }

  function readCreations(weekOrId) {
    var local = store();
    var list;
    if (!local) {
      return [];
    }
    try {
      list = JSON.parse(local.getItem(makeKey(weekOrId)) || '[]');
    } catch (err) {
      return [];
    }
    return Array.isArray(list) ? list : [];
  }

  function lessonKeys(weekOrId) {
    var id = lessonId(weekOrId);
    var week = Number(String(id).replace(/^t\d+w/, '')) || 1;
    return [
      'thinkaMetric_' + id + '_exercise',
      'thinkaMetric_w' + week + '_exercise',
      'thinkaLesson_' + id + '_exercise',
      'thinkaLesson_w' + week + '_exercise'
    ];
  }

  function snapshotLessonStars(weekOrId) {
    var local = store();
    var keys = lessonKeys(weekOrId);
    var snap = {};
    var i;
    starSnapshot = {id: lessonId(weekOrId), values: snap};
    if (!local) {
      return snap;
    }
    for (i = 0; i < keys.length; i++) {
      snap[keys[i]] = local.getItem(keys[i]);
    }
    return snap;
  }

  function lessonStarsUntouched(weekOrId) {
    var local = store();
    var keys = lessonKeys(weekOrId);
    var i;
    if (!local || !starSnapshot || starSnapshot.id !== lessonId(weekOrId)) {
      return false;
    }
    for (i = 0; i < keys.length; i++) {
      if (local.getItem(keys[i]) !== starSnapshot.values[keys[i]]) {
        return false;
      }
    }
    return true;
  }

  function host() {
    var el = root.document && root.document.getElementById('thinkaBonus');
    if (el) {
      return el;
    }
    if (!root.document) {
      return null;
    }
    el = root.document.createElement('div');
    el.id = 'thinkaBonus';
    el.className = 'bonus-host';
    el.hidden = true;
    root.document.body.appendChild(el);
    return el;
  }

  function botHtml(pose) {
    if (root.ThinkaBot) {
      return ThinkaBot.svg('bonusBot', pose || 'proud');
    }
    return '';
  }

  function hide() {
    var el = host();
    if (el) {
      el.hidden = true;
      el.innerHTML = '';
    }
    session = null;
  }

  /**
   * Catch-up: last week's lesson is done, so go straight on to this week's.
   * One clear button, and it moves on by itself after a short cheer.
   */
  function paintNext(opts) {
    var el = host();
    var next = opts.next;
    if (!el) {
      return;
    }
    el.hidden = false;
    el.innerHTML =
        '<div class="bonus-card tk-card bonus-card--next" data-next-week="' + Number(next.week) + '">' +
          '<div class="bonus-bot">' + botHtml('cheer') + '</div>' +
          '<h2 class="tk-h1">Week ' + Number(opts.week) + ' done!</h2>' +
          '<p>Now on to this week\'s lesson.</p>' +
          '<a class="tk-btn tk-btn--go" id="bonusNext" href="' + escapeHtml(next.href) + '">Start ' +
            escapeHtml(next.title) + '</a>' +
        '</div>';
    clearTimeout(paintNext.timer);
    paintNext.timer = setTimeout(function() {
      if (!el.hidden && root.document.getElementById('bonusNext')) {
        root.location.href = next.href;
      }
    }, opts.fast ? 1500 : 3500);
  }

  function paintOffer(opts) {
    var el = host();
    var extra = extrasFor(opts)[0];
    var cards;
    if (!el) {
      return;
    }
    if (opts.next && opts.next.href) {
      paintNext(opts);
      return;
    }
    el.hidden = false;
    cards =
        '<button type="button" class="bonus-choice tk-card" id="bonusKeep">' +
          '<strong>Keep going</strong>' +
          '<span>Harder puzzles, then make one for a friend.</span>' +
        '</button>';
    if (extra) {
      cards +=
          '<button type="button" class="bonus-choice tk-card" id="bonusExtra">' +
            '<strong>' + escapeHtml(extra.title || 'Depot Bonus') + '</strong>' +
            '<span>' + escapeHtml(extra.blurb || 'A broken machine just arrived.') + '</span>' +
          '</button>';
    }
    el.innerHTML =
        '<div class="bonus-card tk-card">' +
          '<div class="bonus-bot">' + botHtml('proud') + '</div>' +
          '<h2 class="tk-h1">Keep going?</h2>' +
          '<p>You finished early. Pick what to do next.</p>' +
          '<div class="bonus-choices' + (extra ? ' bonus-choices--two' : '') + '">' + cards + '</div>' +
          '<button type="button" class="tk-btn tk-btn--ghost" id="bonusDone">I\'m done</button>' +
        '</div>';
    root.document.getElementById('bonusKeep').onclick = function() {
      start(opts);
    };
    if (extra) {
      root.document.getElementById('bonusExtra').onclick = function() {
        liveBonus(opts.week, 'Reboot');
        root.location.href = extra.href;
      };
    }
    root.document.getElementById('bonusDone').onclick = function() {
      hide();
      liveDone(opts.week);
      if (typeof opts.onDone === 'function') {
        opts.onDone();
      }
    };
  }

  function paintChallenge() {
    var el = host();
    var challenge;
    var html;
    var i;
    if (!el || !session) {
      return;
    }
    session.round += 1;
    challenge = generate(session.id, session.band, session.grade, session.round, session.seed);
    session.challenge = challenge;
    liveBonus(session.week, 'challenge ' + session.round);
    html = '<div class="bonus-card tk-card">' +
        '<div class="bonus-bot">' + botHtml('point') + '</div>' +
        '<p class="tk-small">Bonus · round ' + session.round + '</p>' +
        '<h2 class="tk-h1">' + escapeHtml(challenge.prompt || 'Try this') + '</h2>' +
        '<div class="bonus-choices">';
    for (i = 0; i < (challenge.choices || []).length; i++) {
      html += '<button type="button" class="tk-btn" data-choice="' +
          escapeHtml(challenge.choices[i]) + '">' +
          escapeHtml(challenge.choices[i]) + '</button>';
    }
    html += '</div><p class="bonus-hint tk-mistake" id="bonusHint"></p>' +
        '<div class="bonus-actions">' +
          '<button type="button" class="tk-btn" id="bonusMake">Make your own</button>' +
          '<button type="button" class="tk-btn" id="bonusDone">I\'m done</button>' +
        '</div></div>';
    el.hidden = false;
    el.innerHTML = html;
    el.querySelectorAll('[data-choice]').forEach(function(button) {
      button.onclick = function() {
        answer(button.getAttribute('data-choice'));
      };
    });
    root.document.getElementById('bonusMake').onclick = paintMake;
    root.document.getElementById('bonusDone').onclick = function() {
      var done = session && session.onDone;
      hide();
      liveDone(sessionWeek());
      if (typeof done === 'function') {
        done();
      }
    };
  }

  function sessionWeek() {
    return session ? session.week : 1;
  }

  function answer(choice) {
    var challenge = session && session.challenge;
    var ok = challenge && String(choice) === String(challenge.answer);
    var hint = root.document.getElementById('bonusHint');
    recordRound(session.id, ok);
    if (ok) {
      paintChallenge();
      return;
    }
    if (hint) {
      hint.textContent = challenge.hint || 'Try again';
    }
    if (root.ThinkaBot) {
      ThinkaBot.setPose('bonusBot', 'bump');
    }
  }

  function paintMake() {
    var el = host();
    var track = trackFor(session.id);
    var fields = (track && track.makeFields) || [
      {id: 'prompt', label: 'Your puzzle'},
      {id: 'answer', label: 'The answer'}
    ];
    var html = '<div class="bonus-card tk-card">' +
        '<div class="bonus-bot">' + botHtml('think') + '</div>' +
        '<h2 class="tk-h1">Make your own</h2>' +
        '<p>Write a puzzle a friend can try.</p>';
    var i;
    liveBonus(session.week, 'make');
    for (i = 0; i < fields.length; i++) {
      html += '<label class="bonus-field">' + escapeHtml(fields[i].label) +
          '<input id="bonusMake_' + fields[i].id + '" maxlength="48"></label>';
    }
    html += '<div class="bonus-actions">' +
        '<button type="button" class="tk-btn tk-btn--go" id="bonusSaveMake">Save puzzle</button>' +
        '<button type="button" class="tk-btn" id="bonusTry">Try a friend\'s</button>' +
        '<button type="button" class="tk-btn" id="bonusDone">I\'m done</button>' +
      '</div></div>';
    el.innerHTML = html;
    root.document.getElementById('bonusSaveMake').onclick = function() {
      var creation = {band: session.band, at: nowSec()};
      var j;
      for (j = 0; j < fields.length; j++) {
        var input = root.document.getElementById('bonusMake_' + fields[j].id);
        creation[fields[j].id] = input ? String(input.value || '').trim() : '';
      }
      if (!creation.prompt && !creation.answer) {
        return;
      }
      recordCreation(session.id, creation);
      paintChallenge();
    };
    root.document.getElementById('bonusTry').onclick = paintTry;
    root.document.getElementById('bonusDone').onclick = function() {
      var done = session && session.onDone;
      hide();
      liveDone(sessionWeek());
      if (typeof done === 'function') {
        done();
      }
    };
  }

  function showTry(item) {
    var el = host();
    if (!item) {
      el.innerHTML = '<div class="bonus-card tk-card"><h2 class="tk-h1">No puzzles yet</h2>' +
          '<p>Make one first, then a friend can try it.</p>' +
          '<button type="button" class="tk-btn tk-btn--go" id="bonusBackMake">Make your own</button></div>';
      root.document.getElementById('bonusBackMake').onclick = paintMake;
      return;
    }
    el.innerHTML = '<div class="bonus-card tk-card">' +
        '<p class="tk-small">' + escapeHtml(item.from ? (item.from + '\'s puzzle') : 'A friend\'s puzzle') + '</p>' +
        '<h2 class="tk-h1">' + escapeHtml(item.prompt || 'A friend\'s puzzle') + '</h2>' +
        '<label class="bonus-field">Your answer<input id="bonusTryAnswer" maxlength="48"></label>' +
        '<p class="bonus-hint tk-mistake" id="bonusHint"></p>' +
        '<div class="bonus-actions">' +
          '<button type="button" class="tk-btn tk-btn--go" id="bonusCheckTry">Check</button>' +
          '<button type="button" class="tk-btn" id="bonusDone">I\'m done</button>' +
        '</div></div>';
    root.document.getElementById('bonusCheckTry').onclick = function() {
      var typed = String((root.document.getElementById('bonusTryAnswer') || {}).value || '').trim();
      var ok = typed.toLowerCase() === String(item.answer || '').trim().toLowerCase();
      recordPlay(session.id);
      if (ok) {
        paintChallenge();
        return;
      }
      root.document.getElementById('bonusHint').textContent = 'Try again';
    };
    root.document.getElementById('bonusDone').onclick = function() {
      var done = session && session.onDone;
      hide();
      liveDone(sessionWeek());
      if (typeof done === 'function') {
        done();
      }
    };
  }

  function paintTry() {
    var list = readCreations(session.id);
    var localItem = list.length ? list[list.length - 1] : null;
    var token = '';
    liveBonus(session.week, 'try');
    try {
      var sessionRaw = root.localStorage && root.localStorage.getItem('thinkaStudentSession');
      var parsed = sessionRaw ? JSON.parse(sessionRaw) : null;
      token = parsed && parsed.token ? parsed.token : '';
    } catch (err) {
      token = '';
    }
    if (!token || !root.XMLHttpRequest) {
      showTry(localItem);
      return;
    }
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/class/api/puzzles?token=' + encodeURIComponent(token) +
        '&lesson=' + encodeURIComponent(session.id), true);
    xhr.onreadystatechange = function() {
      var data;
      var puzzles;
      var pick = localItem;
      var i;
      if (xhr.readyState !== 4) {
        return;
      }
      try {
        data = JSON.parse(xhr.responseText);
      } catch (err2) {
        data = null;
      }
      puzzles = (data && data.puzzles) || [];
      for (i = puzzles.length - 1; i >= 0; i--) {
        if (!puzzles[i].mine) {
          pick = puzzles[i];
          break;
        }
      }
      if (!pick && puzzles.length) {
        pick = puzzles[puzzles.length - 1];
      }
      showTry(pick);
    };
    xhr.onerror = function() { showTry(localItem); };
    xhr.send();
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
  }

  function start(opts) {
    opts = opts || {};
    session = {
      id: lessonId(opts.lessonId || opts.week),
      week: Number(opts.week) || 1,
      band: opts.band || 'foundation',
      grade: Number(opts.grade) || 1,
      seed: Number(opts.seed) || (nowSec() % 100000) || 1,
      round: 0,
      onDone: opts.onDone,
      challenge: null
    };
    var data = readBonus(session.id);
    if (!data.startedAt) {
      data.startedAt = nowSec();
      data.seed = session.seed;
      writeBonus(session.id, data);
    }
    liveBonus(session.week, 'start');
    var track = trackFor(session.id);
    if (track && typeof track.start === 'function') {
      track.start(session);
      return;
    }
    paintChallenge();
  }

  function offerKeepGoing(opts) {
    opts = opts || {};
    session = {
      id: lessonId(opts.lessonId || opts.week),
      week: Number(opts.week) || 1,
      band: opts.band || 'foundation',
      grade: Number(opts.grade) || 1,
      seed: Number(opts.seed) || 1,
      round: 0,
      onDone: opts.onDone
    };
    snapshotLessonStars(session.id);
    stampUnlock(session.id, 'task');
    liveDone(session.week);
    paintOffer(opts);
  }

  root.ThinkaBonus = {
    register: register,
    trackFor: trackFor,
    lessonId: lessonId,
    bonusKey: bonusKey,
    makeKey: makeKey,
    read: readBonus,
    generate: generate,
    recordRound: recordRound,
    recordLevel: recordLevel,
    recordCreation: recordCreation,
    recordPlay: recordPlay,
    readCreations: readCreations,
    offerKeepGoing: offerKeepGoing,
    start: start,
    paintChallenge: paintChallenge,
    hide: hide,
    rng: rng,
    addExtra: addExtra,
    extrasFor: extrasFor,
    stampUnlock: stampUnlock,
    exerciseKey: function(week) {
      return 'thinkaMetric_' + lessonId(week) + '_exercise';
    },
    snapshotLessonStars: snapshotLessonStars,
    lessonStarsUntouched: lessonStarsUntouched
  };
})(typeof window !== 'undefined' ? window : globalThis);
