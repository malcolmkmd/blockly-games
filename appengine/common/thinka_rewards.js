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
    {id: 'signal-tower', name: 'Signal tower', how: 'Light the Signal Tower.', colour: '#3FA9F5'},
    {id: 'bench-tech', name: 'Bench tech', how: 'Fix six tickets with no wrong fix.', colour: '#C9772B'},
    {id: 'shipped', name: 'Shipped', how: 'Launch your game, version 1.0, to the class Arcade.', colour: '#FF5A1F'}
  ];

  var ICONS = {
    'first-lamp': '<path d="M24 10c-6 0-10 4.4-10 10 0 3.6 1.8 6.2 4.2 8.1V32h11.6v-3.9C32.2 26.2 34 23.6 34 20c0-5.6-4-10-10-10z" fill="#FFC233" stroke="#241C35" stroke-width="2.4"/><rect x="19" y="33" width="10" height="5" rx="1.5" fill="#FBF6EC" stroke="#241C35" stroke-width="2"/><path d="M24 6v3M14 12l2 2M34 12l-2 2" stroke="#FF5A1F" stroke-width="2.2" stroke-linecap="round"/>',
    'computer-care': '<rect x="10" y="12" width="28" height="18" rx="3" fill="#DDF0FE" stroke="#241C35" stroke-width="2.4"/><rect x="14" y="16" width="20" height="10" rx="1.5" fill="#3FA9F5"/><path d="M16 34h16" stroke="#241C35" stroke-width="2.4" stroke-linecap="round"/><path d="M24 20.5c1.6-2.4 5-.6 3.4 1.8L24 26l-3.4-3.7C19 19.9 22.4 18.1 24 20.5z" fill="#FF6FA3" stroke="#241C35" stroke-width="1.4"/>',
    'steady-mouse': '<rect x="16" y="10" width="16" height="26" rx="8" fill="#ECE6FF" stroke="#241C35" stroke-width="2.4"/><path d="M24 10v10" stroke="#241C35" stroke-width="2.2"/><circle cx="24" cy="18" r="2" fill="#8B6CF6"/><path d="M24 36c0 4 4 6 8 4" fill="none" stroke="#241C35" stroke-width="2.2" stroke-linecap="round"/>',
    'typing-speed': '<rect x="8" y="16" width="32" height="18" rx="3" fill="#D5F6F1" stroke="#241C35" stroke-width="2.4"/><path d="M13 22h4M20 22h4M27 22h4M34 22h2M13 28h22" stroke="#14B8A6" stroke-width="2.2" stroke-linecap="round"/><path d="M30 10l6 4-6 4" fill="none" stroke="#FF5A1F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    'trail-maker': '<circle cx="14" cy="30" r="5" fill="#F6E4D0" stroke="#241C35" stroke-width="2.2"/><circle cx="24" cy="22" r="5" fill="#C9772B" stroke="#241C35" stroke-width="2.2"/><circle cx="34" cy="14" r="5" fill="#FFC233" stroke="#241C35" stroke-width="2.2"/><path d="M18 27l3-3M28 19l3-3" stroke="#241C35" stroke-width="2" stroke-linecap="round"/>',
    'loop-maker': '<path d="M16 24a8 8 0 1 1 3 6.2" fill="none" stroke="#8B6CF6" stroke-width="3.2" stroke-linecap="round"/><path d="M16 30l-1-7 7 2" fill="#8B6CF6" stroke="#241C35" stroke-width="1.6" stroke-linejoin="round"/><circle cx="24" cy="24" r="14" fill="none" stroke="#241C35" stroke-width="2.2"/>',
    shipped: '<path d="M24 6c7 5 10 12 8 21l-8 5-8-5c-2-9 1-16 8-21z" fill="#FBF6EC" stroke="#241C35" stroke-width="2.2" stroke-linejoin="round"/><circle cx="24" cy="18" r="3.6" fill="#3FA9F5" stroke="#241C35" stroke-width="1.8"/><path d="M19 32l-3 8M29 32l3 8M24 34v8" stroke="#FF5A1F" stroke-width="2.8" stroke-linecap="round"/>',
    'bug-fixer': '<ellipse cx="24" cy="25" rx="8" ry="10" fill="#DAF5E6" stroke="#241C35" stroke-width="2.2"/><circle cx="24" cy="16" r="4" fill="#1FA463" stroke="#241C35" stroke-width="2"/><path d="M12 20l6 3M36 20l-6 3M12 30h6M36 30h-6M24 35v5" stroke="#241C35" stroke-width="2.1" stroke-linecap="round"/><path d="M30 12l6-4" stroke="#FF5A1F" stroke-width="2.4" stroke-linecap="round"/>',
    'perfect-week': '<path d="M24 9l3.2 6.6 7.2.7-5.4 4.8 1.6 7.1L24 24.8 17.4 28.2l1.6-7.1-5.4-4.8 7.2-.7z" fill="#FFC233" stroke="#241C35" stroke-width="2.2"/><path d="M12 34h24" stroke="#241C35" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="34" r="2" fill="#FF5A1F"/><circle cx="24" cy="34" r="2" fill="#FF5A1F"/><circle cx="32" cy="34" r="2" fill="#FF5A1F"/>',
    'brave-try': '<path d="M18 28c0-6 3-10 6-12 3 2 6 6 6 12" fill="#FFE3EE" stroke="#241C35" stroke-width="2.2"/><path d="M16 28h16v6H16z" fill="#FF6FA3" stroke="#241C35" stroke-width="2.2"/><path d="M24 12v4" stroke="#241C35" stroke-width="2.2" stroke-linecap="round"/><path d="M14 18l3 2M34 18l-3 2" stroke="#8B6CF6" stroke-width="2.2" stroke-linecap="round"/>',
    'five-bonus': '<circle cx="24" cy="24" r="13" fill="#FFE3D6" stroke="#241C35" stroke-width="2.2"/><path d="M24 14l2.2 4.6 5 .5-3.8 3.4 1.1 5L24 25.4 19.5 27.5l1.1-5-3.8-3.4 5-.5z" fill="#FF5A1F" stroke="#241C35" stroke-width="1.5"/><text x="24" y="36" text-anchor="middle" font-size="8" font-weight="700" fill="#241C35">5</text>',
    'ten-bonus': '<rect x="12" y="14" width="24" height="20" rx="4" fill="#FFF3CC" stroke="#241C35" stroke-width="2.2"/><path d="M18 14v-3h12v3" fill="#FFC233" stroke="#241C35" stroke-width="2"/><text x="24" y="28" text-anchor="middle" font-size="11" font-weight="700" fill="#241C35">10</text>',
    'signal-tower': '<path d="M24 8l8 28H16z" fill="#DDF0FE" stroke="#241C35" stroke-width="2.2" stroke-linejoin="round"/><rect x="21" y="18" width="6" height="6" rx="1" fill="#FFC233" stroke="#241C35" stroke-width="1.6"/><path d="M14 36h20" stroke="#241C35" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="12" r="2.4" fill="#FF5A1F" stroke="#241C35" stroke-width="1.4"/>',
    'bench-tech': '<rect x="10" y="18" width="28" height="16" rx="3" fill="#F6E4D0" stroke="#241C35" stroke-width="2.2"/><path d="M16 18v-4h16v4" fill="#C9772B" stroke="#241C35" stroke-width="2"/><circle cx="24" cy="26" r="4" fill="#FFC233" stroke="#241C35" stroke-width="1.8"/>'
  };

  var LOCK = '<svg class="badge-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2" fill="#F2EADB" stroke="#5B5170" stroke-width="1.8"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11" fill="none" stroke="#5B5170" stroke-width="1.8"/></svg>';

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
    var bench = metric(1, 'exercise');
    if (bench.game === 'bench' && bench.meta && Number(bench.meta.tickets) >= 6 &&
        Number(bench.wrongAttempts || 0) === 0) {
      ids.push('bench-tech');
    }
    var cart = readKey('thinkaCart_t1') || {};
    if (Number(cart.launchedAt) > 0) ids.push('shipped');
    return ids;
  }

  function badgeById(id) {
    var i;
    for (i = 0; i < BADGES.length; i++) {
      if (BADGES[i].id === id) return BADGES[i];
    }
    return null;
  }

  function icon(id, earned) {
    var art = ICONS[id] || ICONS['first-lamp'];
    var cls = 'badge-icon' + (earned ? ' is-earned' : ' is-locked');
    return '<span class="' + cls + '"><svg viewBox="0 0 48 48" aria-hidden="true">' +
        art + '</svg>' + (earned ? '' : LOCK) + '</span>';
  }

  function snapshot() {
    var saved = readKey('thinkaRewards') || {};
    var kept = Array.isArray(saved.badges) ? saved.badges.slice() : [];
    earnedIds().forEach(function(id) {
      if (kept.indexOf(id) === -1) kept.push(id);
    });
    var points = lessonPoints() + bonusPoints();
    if (Number(saved.points) > points) points = Number(saved.points);
    var seen = Array.isArray(saved.seen) ? saved.seen.slice() : null;
    return {points: points, badges: kept, bonusRounds: bonusRounds(), seen: seen};
  }

  function persist() {
    var local = store();
    var snap = snapshot();
    var fresh = [];
    if (snap.seen == null) {
      snap.seen = snap.badges.slice();
    } else {
      snap.badges.forEach(function(id) {
        if (snap.seen.indexOf(id) === -1) {
          fresh.push(id);
          snap.seen.push(id);
        }
      });
    }
    if (local) {
      local.setItem('thinkaRewards', JSON.stringify({
        points: snap.points,
        badges: snap.badges,
        seen: snap.seen,
        updatedAt: Math.floor(Date.now() / 1000)
      }));
    }
    snap.fresh = fresh;
    if (fresh.length) {
      showToast(fresh[0]);
    }
    return snap;
  }

  function ensureToastCss() {
    if (typeof document === 'undefined' || !document.createElement ||
        document.getElementById('thinkaRewardCss')) {
      return;
    }
    var link = document.createElement('link');
    link.id = 'thinkaRewardCss';
    link.rel = 'stylesheet';
    var path = (typeof location !== 'undefined' && location.pathname) || '';
    var prefix = path.indexOf('/lessons/') !== -1 ? '../' : '';
    link.href = prefix + 'common/thinka_rewards.css?v=thinka-rewards';
    if (document.head) {
      document.head.appendChild(link);
    }
  }

  // The toast must never cover a primary control. It is a compact pill in
  // a free slot: the HUD band first (top centre), then the status band,
  // then the corners. If every slot touches a control it shrinks to the
  // badge alone; if that still collides it waits and tries again. While
  // it shows it keeps checking, because scenes change under it.
  var AVOID = '[data-critical], [data-primary], button, a[href], input, textarea, select, ' +
      '[role="button"], .pr-go, .tk-btn, .xp-next';
  var SLOTS = ['top', 'bottom', 'top-right', 'top-left', 'bottom-left', 'bottom-right'];
  var GAP = 6;

  function overlaps(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function slotRect(slot, vw, vh, w, h) {
    var x = slot === 'top-left' || slot === 'bottom-left' ? GAP :
        (slot === 'top-right' || slot === 'bottom-right' ? vw - w - GAP : Math.round((vw - w) / 2));
    var y = slot.indexOf('bottom') === 0 ? vh - h - GAP : GAP;
    return {slot: slot, left: x, top: y, right: x + w, bottom: y + h, width: w, height: h};
  }

  /**
   * Pure: the first slot for a w×h toast in a vw×vh viewport that touches
   * none of the avoid rectangles (with a small margin), or null.
   */
  function pickToastSlot(vw, vh, w, h, rects, prefer) {
    var order = prefer ? [prefer].concat(SLOTS.filter(function(s) { return s !== prefer; })) : SLOTS;
    var i;
    for (i = 0; i < order.length; i++) {
      var r = slotRect(order[i], vw, vh, w, h);
      var pad = {left: r.left - 2, top: r.top - 2, right: r.right + 2, bottom: r.bottom + 2};
      if (r.left < 0 || r.top < 0 || r.right > vw || r.bottom > vh) {
        continue;
      }
      if (!(rects || []).some(function(b) { return overlaps(pad, b); })) {
        return r;
      }
    }
    return null;
  }

  function avoidRects(host) {
    var out = [];
    var list = document.querySelectorAll(AVOID);
    var i;
    for (i = 0; i < list.length; i++) {
      var el = list[i];
      if (host && host.contains(el)) {
        continue;
      }
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) {
        continue;
      }
      var cs = root.getComputedStyle ? root.getComputedStyle(el) : null;
      if (cs && (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0)) {
        continue;
      }
      out.push({left: r.left, top: r.top, right: r.right, bottom: r.bottom});
    }
    return out;
  }

  /** Put the toast in a free slot. Returns false (and hides it) if none. */
  function placeToast(host) {
    var vw = root.innerWidth || document.documentElement.clientWidth || 1366;
    var vh = root.innerHeight || document.documentElement.clientHeight || 768;
    var rects = avoidRects(host);
    var tries = [false, true];
    var i;
    for (i = 0; i < tries.length; i++) {
      host.classList.toggle('is-compact', tries[i]);
      host.style.visibility = 'hidden';
      host.hidden = false;
      host.style.left = '0px';
      host.style.top = '0px';
      var box = host.getBoundingClientRect();
      var slot = pickToastSlot(vw, vh, Math.ceil(box.width), Math.ceil(box.height), rects, host.getAttribute('data-slot'));
      if (slot) {
        host.style.left = slot.left + 'px';
        host.style.top = slot.top + 'px';
        host.setAttribute('data-slot', slot.slot);
        host.style.visibility = '';
        return true;
      }
    }
    host.style.visibility = '';
    host.hidden = true;
    return false;
  }

  function showToast(id, tries) {
    if (typeof document === 'undefined' || !document.body) {
      return;
    }
    var badge = badgeById(id);
    if (!badge) {
      return;
    }
    ensureToastCss();
    var host = document.getElementById('thinkaBadgeToast');
    if (!host) {
      host = document.createElement('div');
      host.id = 'thinkaBadgeToast';
      host.className = 'badge-toast';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    host.innerHTML = '<div class="badge-toast-card">' + icon(id, true) +
        '<div class="badge-toast-text"><strong>New badge</strong><span>' + badge.name + '</span></div></div>';
    host.setAttribute('aria-label', 'New badge: ' + badge.name);
    host.removeAttribute('data-slot');
    clearTimeout(showToast.timer);
    clearInterval(showToast.watch);
    if (!placeToast(host)) {
      // Every slot touches a control right now. Try again shortly.
      if ((tries || 0) < 8) {
        showToast.timer = setTimeout(function() {
          showToast(id, (tries || 0) + 1);
        }, 700);
      }
      return;
    }
    host.classList.add('is-on');
    var shownAt = Date.now();
    showToast.watch = setInterval(function() {
      if (host.hidden) {
        return;
      }
      if (!placeToast(host) || Date.now() - shownAt > 4200) {
        host.classList.remove('is-on');
        host.hidden = true;
        clearInterval(showToast.watch);
      }
    }, 200);
    showToast.timer = setTimeout(function() {
      host.classList.remove('is-on');
      host.hidden = true;
      clearInterval(showToast.watch);
    }, 4200);
  }

  var shelfOpen = false;

  function paintShelf() {
    var host = document.getElementById('badgeShelf');
    if (!host) return;
    var session = root.ThinkaClass && ThinkaClass.session;
    if (!session) {
      host.hidden = true;
      return;
    }
    ensureToastCss();
    var snap = persist();
    host.hidden = false;
    host.classList.toggle('is-open', shelfOpen);
    var earned = {};
    var earnedCount = 0;
    snap.badges.forEach(function(id) { earned[id] = true; });
    var html = '<div class="shelf-head"><h2>Badge shelf</h2><p>' +
        snap.points + ' points</p></div><div class="shelf-row">';
    BADGES.forEach(function(badge) {
      if (!earned[badge.id]) return;
      earnedCount++;
      html += '<span class="shelf-mini" title="' + badge.name + '">' + icon(badge.id, true) + '</span>';
    });
    if (!earnedCount) {
      html += '<span>No badges yet</span>';
    }
    var left = BADGES.length - earnedCount;
    html += '<button type="button" class="tk-btn shelf-find" id="shelfFind">+' +
        left + ' to find</button></div><div class="shelf-grid">';
    BADGES.forEach(function(badge) {
      var on = !!earned[badge.id];
      html += '<article class="shelf-badge' + (on ? ' is-earned' : ' is-locked') + '">' +
          icon(badge.id, on) +
          '<strong>' + badge.name + '</strong>' +
          '<span>' + (on ? 'Earned' : badge.how) + '</span></article>';
    });
    html += '</div>';
    host.innerHTML = html;
    var find = document.getElementById('shelfFind');
    if (find) {
      find.onclick = function() {
        shelfOpen = !shelfOpen;
        paintShelf();
      };
    }
  }

  function watch() {
    persist();
    paintShelf();
  }

  root.ThinkaRewards = {
    BADGES: BADGES,
    snapshot: snapshot,
    persist: persist,
    paintShelf: paintShelf,
    badgeById: badgeById,
    icon: icon,
    showToast: showToast,
    pickToastSlot: pickToastSlot,
    AVOID: AVOID,
    watch: watch
  };

  function boot() {
    if (typeof document === 'undefined') {
      return;
    }
    ensureToastCss();
    watch();
    if (typeof setInterval === 'function') {
      setInterval(watch, 2500);
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : global);
