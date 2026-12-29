/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Per-child lesson telemetry. Writes compact JSON into the same
 * localStorage keys the class sync already ships to the teacher laptop.
 * Safe on file://, a local HTTP server, and in node tests.
 */
(function(root) {
  var LIVE_KEY = 'thinkaLive';
  var KEYS_KEY = 'thinkaMetric_keys';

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
      // A broken metric is ignored. The next write starts a fresh one.
    }
    return null;
  }

  function read(key) {
    var local = store();
    if (!local) {
      return null;
    }
    try {
      return parse(local.getItem(key));
    } catch (err) {
      return null;
    }
  }

  function write(key, value) {
    var local = store();
    if (!local || !key) {
      return false;
    }
    try {
      local.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function weekNum(week) {
    var n = Number(week);
    return n >= 1 ? n : 1;
  }

  function lessonId(week) {
    return 't1w' + weekNum(week);
  }

  function explainerKey(week) {
    return 'thinkaMetric_' + lessonId(week) + '_explainer';
  }

  function exerciseKey(week) {
    return 'thinkaMetric_' + lessonId(week) + '_exercise';
  }

  function migrate() {
    var local = store();
    var pairs;
    var i;
    if (!local) {
      return false;
    }
    try {
      if (local.getItem('thinkaMigrated_t1') === '1') {
        return false;
      }
    } catch (err) {
      return false;
    }
    pairs = [
      ['thinkaLesson_w1_explainer', 'thinkaLesson_t1w5_explainer'],
      ['thinkaLesson_w1_exercise', 'thinkaLesson_t1w5_exercise'],
      ['thinkaMetric_w1_explainer', 'thinkaMetric_t1w5_explainer'],
      ['thinkaMetric_w1_exercise', 'thinkaMetric_t1w5_exercise']
    ];
    for (i = 0; i < pairs.length; i++) {
      try {
        if (local.getItem(pairs[i][0]) && !local.getItem(pairs[i][1])) {
          local.setItem(pairs[i][1], local.getItem(pairs[i][0]));
        }
      } catch (err2) {
        // Keep going. A later visit can finish the copy.
      }
    }
    try {
      local.setItem('thinkaMigrated_t1', '1');
    } catch (err3) {
      // Ignore quota.
    }
    return true;
  }

  function explainerStars(wrongAttempts, hintsUsed) {
    var wrong = Number(wrongAttempts) || 0;
    var hints = Number(hintsUsed) || 0;
    if (wrong <= 1 && hints <= 1) {
      return 3;
    }
    if (wrong <= 4) {
      return 2;
    }
    return 1;
  }

  function query(name) {
    var search = '';
    try {
      search = String((root.location && root.location.search) || '');
    } catch (err) {
      search = '';
    }
    var match = search.match(new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : '';
  }

  function lessonWeek() {
    var week = Number(query('lesson') || query('week'));
    return week >= 1 ? week : 0;
  }

  function mergeMeta(into, extra) {
    var name;
    into = into || {};
    extra = extra || {};
    for (name in extra) {
      if (Object.prototype.hasOwnProperty.call(extra, name) && extra[name] != null) {
        into[name] = extra[name];
      }
    }
    return into;
  }

  function samePlace(partial, current) {
    return (partial.week == null || Number(partial.week) === Number(current.week)) &&
        (!partial.part || partial.part === current.part);
  }

  function saveLive( partial) {
    var current = read(LIVE_KEY) || {};
    var next = {
      week: Number(partial.week != null ? partial.week : current.week) || 0,
      part: partial.part || current.part || 'explainer',
      scene: partial.scene != null ? String(partial.scene) : (current.scene || ''),
      sceneIndex: Number(partial.sceneIndex != null ? partial.sceneIndex : current.sceneIndex) || 0,
      sceneTotal: Number(partial.sceneTotal != null ? partial.sceneTotal : current.sceneTotal) || 0,
      stuckCount: Number(partial.stuckCount != null ? partial.stuckCount : current.stuckCount) || 0,
      needsHelp: !!(partial.needsHelp != null ? partial.needsHelp : current.needsHelp),
      status: partial.status || current.status || 'working',
      stars: Number(partial.stars != null ? partial.stars : current.stars) || 0,
      // The exact step and a short answer summary for the Teacher's student
      // panel (lessons/player.js). A new week or part starts them fresh.
      label: String(partial.label != null ? partial.label :
          (samePlace(partial, current) ? current.label || '' : '')).slice(0, 60),
      answers: String(partial.answers != null ? partial.answers :
          (samePlace(partial, current) ? current.answers || '' : '')).slice(0, 240),
      level: String(partial.level != null ? partial.level : (samePlace(partial, current) ? current.level || '' : '')).slice(0, 60),
      updatedAt: nowSec()
    };
    if (next.stuckCount >= 3) {
      next.needsHelp = true;
    }
    if (next.status === 'bonus') {
      next.part = 'bonus';
      next.needsHelp = false;
    }
    write(LIVE_KEY, next);
    return next;
  }

  function bonusKey(week) {
    return 'thinkaBonus_t1w' + weekNum(week);
  }

  function saveBonus(week, data) {
    var payload = {
      rounds: Number(data.rounds) || 0,
      correct: Number(data.correct) || 0,
      attempts: Number(data.attempts) || 0,
      xp: Number(data.xp) || 0,
      badges: Array.isArray(data.badges) ? data.badges.slice() : [],
      creations: Number(data.creations) || 0,
      plays: Number(data.plays) || 0,
      seed: Number(data.seed) || 0,
      startedAt: Number(data.startedAt) || 0,
      updatedAt: nowSec(),
      mode: data.mode || ''
    };
    write(bonusKey(week), payload);
    return payload;
  }

  function keepFinished(prev, payload) {
    if (!prev || !(Number(prev.completedAt) > 0)) {
      return payload;
    }
    if (!(Number(payload.completedAt) > 0)) {
      return prev;
    }
    if ((Number(prev.stars) || 0) > (Number(payload.stars) || 0)) {
      payload.stars = prev.stars;
    }
    return payload;
  }

  function saveExplainer(week, data) {
    var payload = {
      attempts: Number(data.attempts) || 0,
      wrongAttempts: Number(data.wrongAttempts) || 0,
      hintsUsed: Number(data.hintsUsed) || 0,
      replays: Number(data.replays) || 0,
      sceneIndex: Number(data.sceneIndex) || 0,
      sceneTotal: Number(data.sceneTotal) || 0,
      timeSec: Number(data.timeSec) || 0,
      stars: Number(data.stars) || 0,
      needsHelp: !!data.needsHelp,
      completedAt: Number(data.completedAt) || 0,
      meta: data.meta && typeof data.meta === 'object' ? data.meta : {}
    };
    payload = keepFinished(read(explainerKey(week)), payload);
    write(explainerKey(week), payload);
    return payload;
  }

  function saveExercise(week, data) {
    var payload = mergeMeta({
      attempts: Number(data.attempts) || 0,
      timeSec: Number(data.timeSec) || 0,
      stars: Number(data.stars) || 0,
      needsHelp: !!data.needsHelp,
      completedAt: Number(data.completedAt) || 0,
      game: data.game || '',
      level: data.level || ''
    }, data);
    payload = keepFinished(read(exerciseKey(week)), payload);
    write(exerciseKey(week), payload);
    return payload;
  }

  function saveBest(game, data) {
    var key = 'thinkaBest_' + String(game || 'bench');
    var prev = read(key) || {};
    var next = {
      score: Math.max(Number(prev.score) || 0, Number(data.score) || 0),
      fastestSec: prev.fastestSec ?
          Math.min(Number(prev.fastestSec) || 0, Number(data.fastestSec) || 0) :
          (Number(data.fastestSec) || 0),
      fewestProbes: prev.fewestProbes ?
          Math.min(Number(prev.fewestProbes) || 0, Number(data.fewestProbes) || 0) :
          (Number(data.fewestProbes) || 0),
      at: Number(data.at) || nowSec()
    };
    write(key, next);
    return next;
  }

  function saveRun(game, row) {
    var key = 'thinkaRuns_' + String(game || 'bench');
    var list = [];
    var local = store();
    try {
      list = JSON.parse((local && local.getItem(key)) || '[]');
    } catch (err) {
      list = [];
    }
    if (!Array.isArray(list)) {
      list = [];
    }
    list.push(row);
    if (list.length > 20) {
      list = list.slice(list.length - 20);
    }
    try {
      local.setItem(key, JSON.stringify(list));
    } catch (err2) {}
    return list;
  }

  function saveKeys(data) {
    var payload = {
      wpm: Number(data.wpm) || 0,
      accuracyPct: Number(data.accuracyPct) || 0,
      errorCount: Number(data.errorCount) || 0,
      timeSec: Number(data.timeSec) || 0,
      stars: Number(data.stars) || 0
    };
    write(KEYS_KEY, payload);
    return payload;
  }

  function exerciseOpen(info) {
    info = info || {};
    var week = weekNum(info.week || lessonWeek() || 1);
    return saveLive({
      week: week,
      part: 'exercise',
      scene: info.scene || '',
      sceneIndex: info.sceneIndex || 0,
      sceneTotal: info.sceneTotal || 0,
      stuckCount: 0,
      needsHelp: false,
      status: 'working',
      stars: 0
    });
  }

  function exerciseWrong(info) {
    info = info || {};
    var live = read(LIVE_KEY) || {};
    var stuck = (Number(live.stuckCount) || 0) + 1;
    return saveLive({
      week: info.week || live.week || lessonWeek() || 1,
      part: 'exercise',
      scene: info.scene || live.scene || '',
      sceneIndex: info.sceneIndex != null ? info.sceneIndex : live.sceneIndex,
      sceneTotal: info.sceneTotal != null ? info.sceneTotal : live.sceneTotal,
      stuckCount: stuck,
      needsHelp: stuck >= 3 || !!live.needsHelp,
      status: 'working',
      stars: live.stars || 0
    });
  }

  function exerciseDone(info) {
    info = info || {};
    var week = weekNum(info.week || lessonWeek() || 1);
    var stars = Number(info.stars) || 0;
    saveExercise(week, info);
    return saveLive({
      week: week,
      part: 'exercise',
      scene: info.scene || info.level || '',
      sceneIndex: info.sceneIndex || 0,
      sceneTotal: info.sceneTotal || 0,
      stuckCount: 0,
      needsHelp: false,
      status: info.finishedLesson ? 'done' : 'working',
      stars: stars
    });
  }

  root.ThinkaMetrics = {
    LIVE_KEY: LIVE_KEY,
    KEYS_KEY: KEYS_KEY,
    nowSec: nowSec,
    parse: parse,
    read: read,
    write: write,
    explainerKey: explainerKey,
    exerciseKey: exerciseKey,
    explainerStars: explainerStars,
    lessonWeek: lessonWeek,
    query: query,
    saveLive: saveLive,
    saveExplainer: saveExplainer,
    saveExercise: saveExercise,
    saveKeys: saveKeys,
    saveBest: saveBest,
    saveRun: saveRun,
    exerciseOpen: exerciseOpen,
    exerciseWrong: exerciseWrong,
    exerciseDone: exerciseDone,
    mergeMeta: mergeMeta,
    bonusKey: bonusKey,
    saveBonus: saveBonus,
    lessonId: lessonId,
    migrate: migrate
  };
  migrate();
})(typeof window !== 'undefined' ? window : globalThis);
