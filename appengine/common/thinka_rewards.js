/**
 * Points and badges. Derived from lesson and bonus progress.
 * Never writes lesson stars or spreadsheet score columns.
 */
(function(root) {
  var BADGES = [
    {id: 'first-lamp', name: 'First lamp', how: 'Finish a first lesson.', colour: '#FF5A1F'},
    {id: 'computer-care', name: 'Computer care', how: 'Finish the computer basics lesson.', colour: '#3FA9F5'},
    {id: 'steady-mouse', name: 'Steady mouse', how: 'Finish the mouse lesson.', colour: '#8B6CF6'},
    {id: 'typing-speed', name: 'Typing speed', how: 'Finish a typing lesson or save a typing score.', colour: '#14B8A6'},
    {id: 'trail-maker', name: 'Trail maker', how: 'Finish the sequencing lesson.', colour: '#C9772B'},
    {id: 'loop-maker', name: 'Loop maker', how: 'Finish the loops lesson.', colour: '#8B6CF6'},
    {id: 'bug-fixer', name: 'Bug fixer', how: 'Finish the debugging lesson.', colour: '#1FA463'},
    {id: 'perfect-week', name: 'Perfect week', how: 'Earn three stars on a lesson exercise.', colour: '#FFC233'},
    {id: 'brave-try', name: 'Brave try', how: 'Finish a lesson after a wrong try.', colour: '#FF6FA3'},
    {id: 'five-bonus', name: 'Five bonus jobs', how: 'Finish five extra challenges.', colour: '#FF5A1F'},
    {id: 'ten-bonus', name: 'Ten bonus jobs', how: 'Finish ten extra challenges.', colour: '#FFC233'},
    {id: 'signal-tower', name: 'Signal tower', how: 'Light the Signal Tower.', colour: '#3FA9F5'}
  ];

  function store() {
    try {
      return root.localStorage;
    } catch (err) {
      return null;
    }
  }

  function parse(raw) {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    try {
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function readKey(key) {
    var local = store();
    if (!local) return null;
    return parse(local.getItem(key));
  }

  function metric(week, part) {
    return readKey('thinkaMetric_t1w' + week + '_' + part) ||
        readKey('thinkaMetric_w' + week + '_' + part) || {};
  }

  function starsOf(blob) {
    var n = Number(blob && blob.stars) || 0;
    return n > 0 ? n : 0;
  }

  function bonusRounds() {
    var total = 0;
    var week;
    for (week = 1; week <= 8; week++) {
      var blob = readKey('thinkaBonus_t1w' + week) || {};
      total += Number(blob.rounds) || 0;
    }
    return total;
  }

  function bonusPoints() {
    var total = 0;
    var week;
    for (week = 1; week <= 8; week++) {
      var blob = readKey('thinkaBonus_t1w' + week) || {};
      total += Number(blob.xp) || 0;
    }
    return total;
  }

  function lessonPoints() {
    var total = 0;
    var week;
    for (week = 1; week <= 8; week++) {
      var explainer = metric(week, 'explainer');
      var exercise = metric(week, 'exercise');
      if (explainer.completedAt || starsOf(explainer)) total += 10;
      total += starsOf(exercise) * 5;
    }
    return total;
  }

  function earnedIds() {
    var ids = [];
    var week;
    var anyLesson = false;
    var perfect = false;
    var brave = false;
    for (week = 1; week <= 8; week++) {
      var explainer = metric(week, 'explainer');
      var exercise = metric(week, 'exercise');
      if (explainer.completedAt || exercise.completedAt || starsOf(exercise) || starsOf(explainer)) {
        anyLesson = true;
      }
      if (starsOf(exercise) >= 3) perfect = true;
      if (starsOf(exercise) >= 1 && (Number(exercise.attempts) || 0) > 1) brave = true;
    }
    var keys = readKey('thinkaMetric_keys') || {};
    var tower = readKey('thinkaTower_t1') || {};
    var lamps = tower.lamps || [];
    var lit = lamps.some(function(lamp) { return !!lamp; });
    var bonus = bonusRounds();
    if (anyLesson) ids.push('first-lamp');
    if (starsOf(metric(1, 'exercise')) || metric(1, 'exercise').completedAt) ids.push('computer-care');
    if (starsOf(metric(2, 'exercise')) || metric(2, 'exercise').completedAt) ids.push('steady-mouse');
    if (starsOf(metric(3, 'exercise')) || starsOf(metric(4, 'exercise')) || Number(keys.wpm) > 0) {
      ids.push('typing-speed');
    }
    if (starsOf(metric(5, 'exercise')) || metric(5, 'exercise').completedAt) ids.push('trail-maker');
    if (starsOf(metric(7, 'exercise')) || metric(7, 'exercise').completedAt) ids.push('loop-maker');
    if (starsOf(metric(8, 'exercise')) || metric(8, 'exercise').completedAt) ids.push('bug-fixer');
    if (perfect) ids.push('perfect-week');
    if (brave) ids.push('brave-try');
    if (bonus >= 5) ids.push('five-bonus');
    if (bonus >= 10) ids.push('ten-bonus');
    if (lit) ids.push('signal-tower');
    return ids;
  }

  function badgeById(id) {
    var i;
    for (i = 0; i < BADGES.length; i++) {
      if (BADGES[i].id === id) return BADGES[i];
    }
    return null;
  }

  function snapshot() {
    var saved = readKey('thinkaRewards') || {};
    var kept = Array.isArray(saved.badges) ? saved.badges.slice() : [];
    earnedIds().forEach(function(id) {
      if (kept.indexOf(id) === -1) kept.push(id);
    });
    var points = lessonPoints() + bonusPoints();
    if (Number(saved.points) > points) points = Number(saved.points);
    return {points: points, badges: kept, bonusRounds: bonusRounds()};
  }

  function persist() {
    var local = store();
    var snap = snapshot();
    if (local) {
      local.setItem('thinkaRewards', JSON.stringify({
        points: snap.points,
        badges: snap.badges,
        updatedAt: Math.floor(Date.now() / 1000)
      }));
    }
    return snap;
  }

  function paintShelf() {
    var host = document.getElementById('badgeShelf');
    if (!host) return;
    var session = root.ThinkaClass && ThinkaClass.session;
    if (!session) {
      host.hidden = true;
      return;
    }
    var snap = persist();
    host.hidden = false;
    var earned = {};
    snap.badges.forEach(function(id) { earned[id] = true; });
    var html = '<div class="shelf-head"><h2>Badge shelf</h2><p>' +
        snap.points + ' points</p></div><div class="shelf-grid">';
    BADGES.forEach(function(badge) {
      var on = !!earned[badge.id];
      html += '<article class="shelf-badge' + (on ? ' is-earned' : '') + '">' +
          '<span class="shelf-patch" style="--badge:' + badge.colour + '"></span>' +
          '<strong>' + badge.name + '</strong>' +
          '<span>' + (on ? 'Earned' : badge.how) + '</span></article>';
    });
    html += '</div>';
    host.innerHTML = html;
  }

  root.ThinkaRewards = {
    BADGES: BADGES,
    snapshot: snapshot,
    persist: persist,
    paintShelf: paintShelf,
    badgeById: badgeById
  };

  function boot() {
    if (!document.getElementById('badgeShelf')) return;
    persist();
    paintShelf();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : global);
