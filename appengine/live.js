/**
 * Teacher Dashboard: the one teacher page. Start Class serves it.
 *
 * Three steps, left to right, and one work area under them:
 *   1. Pick (or create) the class. Class & children edits the roster inline
 *      (add, rename, change grade, move, remove, class code, backup).
 *   2. Pick the week and Start Today's Lesson. Market Dash runs inline.
 *   3. Run the class: watch the lanes, give games passes, per-grade
 *      leaderboards, parent reports, and Play-Swap once two or more
 *      children have launched a game.
 * Teacher code & data (header) changes the code and clears this laptop.
 * Check for updates (header) installs a newer version from GitHub on the
 * teacher laptop with one click (build/updater.py); it never touches class
 * lists, progress, launched games or the teacher code.
 * Panels open in the work area one at a time, so the page never scrolls at
 * 1366x768. With no class open, every tab offers the classes in place
 * (Today's Class: class cards with an Add class form; no classes: Create
 * class right there; Activities: a strip of classes; Settings: Which
 * class?), and a button that needs a class lights those up with a note.
 * An empty class shows an inline Add children form (Cycle 10). The page opens behind the teacher code (a div
 * dialog with a masked text box, so browsers never offer to save it).
 */
'use strict';

(function() {
  var classId = '';
  var classes = [];
  var paused = false;
  var online = false;
  var loaded = false;
  var lastReport = null;
  var weekTouched = false;
  var openPanel = '';
  var activeTab = 'today';
  var statusFilter = 'all';
  // Add children stays open in Today's Class while the teacher is adding.
  var quickAdding = '';
  var focusKids = false;
  var joinUrl = location.origin + '/';
  var ACTIVITY_PANELS = ['liveQuestPanel', 'liveDashPanel', 'liveBotTourneyPanel', 'liveRoboSoccerPanel', 'liveLeaderPanel', 'liveTeamsPanel', 'liveBoardsPanel', 'liveArcadePanel'];
  var SETTINGS_PANELS = ['liveRosterPanel', 'liveProgressPanel', 'liveSettingsPanel', 'liveBackupPanel', 'liveGamesPanel', 'liveUpdateCard'];
  var PANELS = ACTIVITY_PANELS.concat(SETTINGS_PANELS);

  function $(id) {
    return document.getElementById(id);
  }

  function request(method, url, body, done) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onreadystatechange = function() {
      var data = null;
      if (xhr.readyState !== 4) {
        return;
      }
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        data = null;
      }
      done(xhr.status, data);
    };
    xhr.onerror = function() { done(0, null); };
    xhr.send(body ? JSON.stringify(body) : null);
  }

  function classUrl(tail) {
    return '/class/api/classes/' + encodeURIComponent(classId) + tail;
  }

  function lessonFor(week) {
    if (window.ThinkaLessons) {
      return ThinkaLessons.lessonByWeek(week);
    }
    return null;
  }

  function currentClass() {
    var i;
    for (i = 0; i < classes.length; i++) {
      if (classes[i].id === classId) {
        return classes[i];
      }
    }
    return null;
  }

  // -------------------------------------------------------------------
  // Step guidance.

  var alertTimer = null;

  /**
   * Send the teacher to Step 1: scroll there, focus the next control,
   * outline the step and say what to do. Used by every button that needs a
   * class, so none of them fails quietly.
   */
  // Minimal offline QR Code (Version 2 & 3, Byte mode, EC Level L) -> SVG.
  function makeQrSvg(text) {
    var bytes = [];
    var i;
    for (i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      bytes.push(c < 128 ? c : 63);
    }
    // Ver 2-L: 25x25, 34 data codewords, 10 ec codewords (max 32 bytes)
    // Ver 3-L: 29x29, 55 data codewords, 15 ec codewords (max 53 bytes)
    var ver = bytes.length <= 32 ? 2 : 3;
    var size = ver === 2 ? 25 : 29;
    var dataLen = ver === 2 ? 34 : 55;
    var ecLen = ver === 2 ? 10 : 15;
    if (bytes.length > dataLen - 2) {
      bytes = bytes.slice(0, dataLen - 2);
    }
    var bits = [];
    function pushBits(val, len) {
      for (var b = len - 1; b >= 0; b--) bits.push((val >> b) & 1);
    }
    pushBits(4, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    for (i = 0; i < 4 && bits.length < dataLen * 8; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (i = 0; i < bits.length; i += 8) {
      var v = 0;
      for (var j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      cw.push(v);
    }
    var pad = [236, 17];
    var pi = 0;
    while (cw.length < dataLen) cw.push(pad[pi++ % 2]);
    // GF(256) Reed-Solomon
    var exp = new Array(512), log = new Array(256), x = 1;
    for (i = 0; i < 255; i++) {
      exp[i] = x; log[x] = i;
      x <<= 1; if (x & 256) x ^= 285;
    }
    for (i = 255; i < 512; i++) exp[i] = exp[i - 255];
    function mul(a, b) { return a && b ? exp[log[a] + log[b]] : 0; }
    var gen = [1];
    for (i = 0; i < ecLen; i++) {
      var ng = new Array(gen.length + 1);
      for (var k = 0; k < ng.length; k++) ng[k] = 0;
      for (k = 0; k < gen.length; k++) {
        ng[k] ^= gen[k];
        ng[k + 1] ^= mul(gen[k], exp[i]);
      }
      gen = ng;
    }
    var rem = cw.concat(new Array(ecLen).fill(0));
    for (i = 0; i < dataLen; i++) {
      var factor = rem[i];
      if (factor) {
        for (var g = 0; g < gen.length; g++) rem[i + g] ^= mul(gen[g], factor);
      }
    }
    var all = cw.concat(rem.slice(dataLen));
    var mat = [], res = [];
    for (i = 0; i < size; i++) {
      mat.push(new Array(size).fill(0));
      res.push(new Array(size).fill(0));
    }
    function setMod(r, col, val) {
      if (r >= 0 && r < size && col >= 0 && col < size) {
        mat[r][col] = val ? 1 : 0;
        res[r][col] = 1;
      }
    }
    function finder(r0, c0) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r0 + dr, c0 + dc, on);
        }
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    var ac = ver === 2 ? 18 : 22;
    for (var ar = -2; ar <= 2; ar++) {
      for (var ac2 = -2; ac2 <= 2; ac2++) {
        setMod(ac + ar, ac + ac2, Math.max(Math.abs(ar), Math.abs(ac2)) !== 1);
      }
    }
    for (i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0);
      setMod(i, 6, i % 2 === 0);
    }
    setMod(size - 8, 8, 1);
    for (i = 0; i < 9; i++) {
      if (!res[8][i]) res[8][i] = 1;
      if (!res[i][8]) res[i][8] = 1;
    }
    for (i = 0; i < 8; i++) {
      res[8][size - 1 - i] = 1;
      res[size - 1 - i][8] = 1;
    }
    var bitIdx = 0, dir = -1, col = size - 1;
    while (col > 0) {
      if (col === 6) col--;
      for (var step = 0; step < size; step++) {
        var r = dir === -1 ? size - 1 - step : step;
        for (var dx = 0; dx < 2; dx++) {
          var cc = col - dx;
          if (!res[r][cc]) {
            var bit = 0;
            if (bitIdx < all.length * 8) {
              bit = (all[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            if ((r + cc) % 2 === 0) bit ^= 1; // Mask 0
            mat[r][cc] = bit;
          }
        }
      }
      col -= 2;
      dir = -dir;
    }
    // Format info for EC Level L (01), Mask 0 (000) -> 0x77C4 (111011111000100)
    var fmt = 0x77C4;
    var f1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    var f2 = [[size-1,8],[size-2,8],[size-3,8],[size-4,8],[size-5,8],[size-6,8],[size-7,8],[8,size-8],[8,size-7],[8,size-6],[8,size-5],[8,size-4],[8,size-3],[8,size-2],[8,size-1]];
    for (i = 0; i < 15; i++) {
      var fb = (fmt >> (14 - i)) & 1;
      mat[f1[i][0]][f1[i][1]] = fb;
      mat[f2[i][0]][f2[i][1]] = fb;
    }
    var rects = '';
    for (var rr = 0; rr < size; rr++) {
      for (var cc2 = 0; cc2 < size; cc2++) {
        if (mat[rr][cc2]) rects += '<rect x="' + (cc2 + 2) + '" y="' + (rr + 2) + '" width="1" height="1"/>';
      }
    }
    var vb = size + 4;
    return '<svg viewBox="0 0 ' + vb + ' ' + vb + '" shape-rendering="crispEdges"><rect width="' + vb + '" height="' + vb + '" fill="#fff"/><g fill="#241C35">' + rects + '</g></svg>';
  }

  function paintJoinViews() {
    var record = currentClass();
    var code = record ? (record.code || String(record.id || '').replace(/^c_/, '').slice(0, 4).toUpperCase()) : '—';
    var shortUrl = String(joinUrl || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
    var svg = makeQrSvg(joinUrl || (location.origin + '/'));
    if ($('liveSideCode')) $('liveSideCode').textContent = code;
    if ($('liveSideUrl')) $('liveSideUrl').textContent = shortUrl || (location.host || 'localhost');
    if ($('liveSideQr')) $('liveSideQr').innerHTML = svg;
    if ($('livePopCode')) $('livePopCode').textContent = code;
    if ($('livePopUrl')) $('livePopUrl').textContent = shortUrl || (location.host || 'localhost');
    if ($('livePopQr')) $('livePopQr').innerHTML = svg;
    // The roster shows the same short address; it never breaks mid-number.
    if ($('liveJoin')) {
      $('liveJoin').textContent = shortUrl || (location.host || 'localhost');
      $('liveJoin').title = joinUrl || '';
    }
    if ($('liveSideJoin')) $('liveSideJoin').hidden = !(online && record);
    if ($('liveJoinBtn')) $('liveJoinBtn').hidden = !(online && record);
  }

  function fetchJoinUrl() {
    if (!online) return;
    request('GET', '/class/api/info', null, function(st, data) {
      joinUrl = (data && data.join) || (location.origin + '/');
      paintJoinViews();
    });
  }

  function guideToStep1(text) {
    var wrap = $('liveClassPickWrap');
    var alert = $('liveStepAlert');
    if (wrap) {
      wrap.classList.remove('is-attention');
      void wrap.offsetWidth;
      wrap.classList.add('is-attention');
    }
    if (alert) {
      alert.textContent = text || (online ?
          (classes.length ? 'Pick a class first. Then press Start.' :
            (activeTab === 'today' ? 'Create a class first. Type its name below.' : 'Create a class first. Tap Create class below.')) :
          'Double-click Start Class first, then open this page again.');
      alert.hidden = false;
    }
    // The classes are right here on every tab: light them up and focus the
    // first one (or the new class name when there are none yet).
    var box = activeTab === 'activities' ? $('liveActPick') :
        (activeTab === 'settings' ? $('liveSetPick') : $('liveEmptyState'));
    if (box && !box.hidden) {
      box.classList.remove('is-attention');
      void box.offsetWidth;
      box.classList.add('is-attention');
    }
    var target = null;
    if (online && box && !box.hidden) {
      target = box.querySelector(classes.length ? '[data-class-id]' : '#liveNewName');
      if (!target && !classes.length) {
        target = box.querySelector('.live-class-add, [data-add-class]');
      }
    }
    if (!target) {
      target = classes.length ? $('liveClassPick') : $('liveNewClass');
    }
    if (online && target && !target.hidden && target.getClientRects().length) {
      target.focus();
    }
    clearTimeout(alertTimer);
    alertTimer = setTimeout(function() {
      if (wrap) wrap.classList.remove('is-attention');
      if (box) box.classList.remove('is-attention');
    }, 2400);
  }

  function needClass(text) {
    if (online && classId && currentClass()) {
      return false;
    }
    guideToStep1(text);
    return true;
  }

  function switchTab(tab, keepPanel) {
    if (tab !== 'today' && tab !== 'activities' && tab !== 'settings') {
      tab = 'today';
    }
    activeTab = tab;
    ['today', 'activities', 'settings'].forEach(function(t) {
      var view = document.querySelector('[data-tab-view="' + t + '"]');
      var btn = document.querySelector('.live-tab[data-tab="' + t + '"]');
      if (view) view.hidden = t !== activeTab;
      if (btn) btn.setAttribute('aria-selected', t === activeTab ? 'true' : 'false');
    });
    if (!keepPanel) {
      if (activeTab === 'today') {
        showPanel('');
      } else if (activeTab === 'activities') {
        showPanel('');
      } else if (activeTab === 'settings') {
        if (online && currentClass()) {
          showPanel('liveRosterPanel');
          openRoster();
        } else {
          showPanel('liveSettingsPanel');
          paintCodeState();
        }
      }
    }
  }

  function paintSteps() {
    var record = currentClass();
    var today = (lastReport && lastReport['class'] && lastReport['class'].today) ||
        (record && record.today) || null;
    var started = !!(today && today.week);
    var hasClass = online && !!record;
    var pick = $('liveClassPick');
    $('liveNewClass').hidden = !online || classes.length > 0;
    if ($('liveAddClass')) $('liveAddClass').hidden = !online;
    if (pick) {
      pick.hidden = !classes.length;
    }
    var start = $('liveStart');
    start.setAttribute('aria-disabled', hasClass ? 'false' : 'true');
    start.hidden = hasClass;
    $('liveRunning').hidden = !(hasClass && started);
    var stateEl = $('liveToday');
    if (stateEl) {
      if (!hasClass) {
        stateEl.textContent = online ? 'Pick a class' : 'Offline';
        stateEl.classList.remove('is-running');
      } else if (started) {
        var wk = Number(today.week) || 1;
        var les = lessonFor(wk) || {};
        stateEl.textContent = 'Week ' + wk + (today.paused ? ' · paused' : '');
        stateEl.classList.add('is-running');
      } else {
        stateEl.textContent = 'Not started';
        stateEl.classList.remove('is-running');
      }
    }
    if (stateEl) {
      var runningNow = !!(hasClass && started);
      stateEl.parentNode.classList.toggle('is-running', runningNow);
      var weekPick = $('liveWeekPick');
      if (weekPick) {
        Array.prototype.forEach.call(weekPick.options, function(opt) {
          if (!opt.getAttribute('data-full-label')) {
            opt.setAttribute('data-full-label', opt.textContent);
          }
          var label = runningNow ? 'Week ' + opt.value : opt.getAttribute('data-full-label');
          if (opt.textContent !== label) opt.textContent = label;
          opt.title = opt.getAttribute('data-full-label');
        });
      }
    }
    if (hasClass) {
      if ($('liveStepAlert')) {
        $('liveStepAlert').textContent = '';
        $('liveStepAlert').hidden = true;
      }
      if ($('liveClassPickWrap')) $('liveClassPickWrap').classList.remove('is-attention');
    }
    ['livePassAll', 'liveArcade', 'liveBoardLink', 'liveReports', 'liveTeams', 'liveBoards', 'liveDash', 'liveExportCsvAct'].forEach(function(id) {
      var el = $(id);
      if (el) {
        el.setAttribute('aria-disabled', hasClass ? 'false' : 'true');
      }
    });
    if ($('liveTermMeta')) {
      $('liveTermMeta').textContent = record && record.day ? 'Term 1 · ' + record.day : 'Term 1';
    }
    if ($('liveEmptyState')) {
      $('liveEmptyState').hidden = hasClass;
      if (!hasClass) {
        paintEmptyToday();
      }
    }
    paintPickers(hasClass);
    if (!hasClass) {
      // The cue card still shows the chosen week, so nothing sits blank.
      paintGuide();
    }
    $('liveMonitor').hidden = !hasClass;
    paintGuide(today);
    paintJoinViews();
    paintSwapButton();
    paintWeeks();
    paintQuest();
  }

  // -------------------------------------------------------------------
  // Classes in place (Cycle 10). Each class is a card: name, children and
  // grades, this week and day. Tapping it opens the class. The same cards
  // appear on Today's Class, Settings and (as chips) Activities.

  /** The week a class is on: today's lesson, else its newest open week. */
  function classWeek(row) {
    var weeks = (row && row.openWeeks) || [];
    if (row && row.today && Number(row.today.week)) {
      return Number(row.today.week);
    }
    return weeks.length ? Math.max.apply(null, weeks.map(Number)) : 1;
  }

  function classMeta(row) {
    var n = Number(row.studentCount) || 0;
    if (!n) {
      return 'No children yet';
    }
    return classGradeLabel(row) + ' · ' + n + (n === 1 ? ' child' : ' children');
  }

  function classCardHtml(row, chip) {
    var week = 'Week ' + classWeek(row) + (row.day ? ' · ' + row.day : '');
    if (chip) {
      return '<button type="button" class="live-class-chip" role="listitem" data-class-id="' + esc(row.id) + '">' +
          '<b>' + esc(row.name) + '</b><span>' + esc(classMeta(row)) + '</span></button>';
    }
    return '<button type="button" class="live-class-card" role="listitem" data-class-id="' + esc(row.id) + '">' +
        '<span class="live-class-name">' + esc(row.name) + '</span>' +
        '<span class="live-class-meta">' + esc(classMeta(row)) + '</span>' +
        '<span class="live-class-week">' + esc(week) + '</span></button>';
  }

  function classesSig() {
    return classes.map(function(row) {
      return [row.id, row.name, row.studentCount, classWeek(row), row.day, (row.grades || []).join('-')].join('|');
    }).join(';');
  }

  /** Fill a host with class cards (or chips). Repaints only when they change. */
  function paintClassList(host, opts) {
    var sig = classesSig() + '#' + JSON.stringify(opts || {});
    var html = '';
    if (!host || host.getAttribute('data-sig') === sig) {
      return;
    }
    host.setAttribute('data-sig', sig);
    classes.forEach(function(row) {
      html += classCardHtml(row, opts && opts.chip);
    });
    if (opts && opts.add) {
      html += '<button type="button" class="' + (opts.chip ? 'live-class-chip' : 'live-class-card') +
          ' live-class-add" role="listitem" data-add-class="' + opts.add + '">' +
          '<span class="live-class-plus" aria-hidden="true">+</span>' +
          '<span class="live-class-name">' + (classes.length ? 'Add class' : 'Create class') + '</span></button>';
    }
    host.innerHTML = html;
  }

  /** Open a class from any picker: same as choosing it in the top bar. */
  function selectClass(id) {
    classId = id || '';
    statusFilter = 'all';
    weekTouched = false;
    guideBandTouched = false;
    guideMode = 'auto';
    try {
      sessionStorage.setItem('thinkaLiveClass', classId);
    } catch (err) {}
    if (activeTab === 'settings' && openPanel === 'liveRosterPanel') {
      openRoster();
    } else if (activeTab === 'activities') {
      showPanel('');
    }
    $('liveDrawer').hidden = true;
    load();
  }

  function showNewForm(show) {
    var form = $('liveNewForm');
    if (!form) {
      return;
    }
    form.hidden = !show;
    note('liveNewMsg', '');
    if (show) {
      $('liveNewCancel').hidden = !classes.length;
      setTimeout(function() {
        if (!form.hidden) $('liveNewName').focus();
      }, 0);
    }
  }

  /** Today's Class with no class open: the classes, Add class, or Create. */
  function paintEmptyToday() {
    var cards = $('liveClassCards');
    var form = $('liveNewForm');
    var box = $('liveEmptyState');
    box.setAttribute('data-empty', !online ? 'offline' : (classes.length ? 'pick' : 'none'));
    $('liveEmptyAction').hidden = online;
    if (!online) {
      $('liveEmptyTitle').textContent = 'Start Class is not running';
      $('liveEmptyText').textContent = 'Double-click Start Class, leave that window open, then press Check again.';
      cards.hidden = true;
      form.hidden = true;
      return;
    }
    if (!classes.length) {
      $('liveEmptyTitle').textContent = 'Create your first class';
      $('liveEmptyText').textContent = 'Type the class name and pick its day. You add the children next.';
      cards.hidden = true;
      if (form.hidden) {
        form.hidden = false;
        note('liveNewMsg', '');
      }
      $('liveNewCancel').hidden = true;
      return;
    }
    $('liveEmptyTitle').textContent = 'Pick today\'s class';
    $('liveEmptyText').textContent = 'Tap a class to open it.';
    cards.hidden = false;
    paintClassList(cards, {add: 'today'});
  }

  /** Activities and Settings: the classes in place while none is open. */
  function paintPickers(hasClass) {
    var act = $('liveActPick');
    var set = $('liveSetPick');
    if (act) {
      act.hidden = hasClass || !online;
      if (!act.hidden) {
        $('liveActPickLabel').textContent = classes.length ? 'Pick a class for races, boards and reports' :
            'Create a class for races, boards and reports';
        paintClassList($('liveActPickList'), {chip: true, add: 'wizard'});
      }
    }
    if (set) {
      set.hidden = hasClass || !online;
      if ($('liveRosterBody')) $('liveRosterBody').hidden = !hasClass;
      if (!set.hidden) {
        paintClassList($('liveSetPickList'), {add: 'wizard'});
      }
    }
  }

  function createClassHere() {
    var name = $('liveNewName').value.trim();
    var btn = $('liveNewCreate');
    if (!name) {
      note('liveNewMsg', 'Type a class name first.', true);
      $('liveNewName').focus();
      return;
    }
    btn.disabled = true;
    request('POST', '/class/api/classes', {name: name, grade: 4, day: $('liveNewDay').value}, function(status, data) {
      btn.disabled = false;
      if (!data || !data.ok || !data['class']) {
        note('liveNewMsg', (data && data.error) || 'Could not create the class. Try again.', true);
        return;
      }
      $('liveNewName').value = '';
      $('liveNewForm').hidden = true;
      quickAdding = data['class'].id;
      focusKids = true;
      selectClass(data['class'].id);
    });
  }

  // Add children, inline, for an empty class (and while still adding).
  function gradeOptions(selected) {
    var html = '';
    var n;
    for (n = 1; n <= 9; n++) {
      html += '<option value="' + n + '"' + (n === Number(selected) ? ' selected' : '') + '>Grade ' + n + '</option>';
    }
    return html;
  }

  function kidsAddEl() {
    var el = $('liveKidsAdd');
    if (el) {
      return el;
    }
    el = document.createElement('div');
    el.className = 'live-kids-add';
    el.id = 'liveKidsAdd';
    el.innerHTML = '<div class="live-kids-add-head"><h3 id="liveQuickTitle">Add the children</h3>' +
          '<button type="button" class="live-btn live-btn--sm" id="liveQuickDone" hidden>Done adding</button></div>' +
        '<div class="live-add-row">' +
          '<input id="liveQuickFirst" class="live-field" maxlength="24" autocomplete="off" placeholder="First name" aria-label="First name">' +
          '<input id="liveQuickInitial" class="live-field" maxlength="2" autocomplete="off" placeholder="Surname letter" aria-label="Surname letter">' +
          '<select id="liveQuickGrade" class="live-field" aria-label="Grade">' + gradeOptions(4) + '</select>' +
          '<button type="button" class="live-btn live-btn--go" id="liveQuickAdd">Add child</button>' +
        '</div>' +
        '<details class="live-paste"><summary>Paste a list of children</summary>' +
          '<textarea id="liveQuickPaste" placeholder="Amahle, 4&#10;Thabo K, 2" aria-label="One child on each line, with a grade"></textarea>' +
          '<button type="button" class="live-btn live-btn--sm" id="liveQuickImport">Add the list</button></details>' +
        '<p class="live-note" id="liveQuickNote" role="status"></p>';
    el.querySelector('#liveQuickAdd').onclick = quickAddChild;
    el.querySelector('#liveQuickFirst').onkeydown = function(ev) {
      if (ev.key === 'Enter') quickAddChild();
    };
    el.querySelector('#liveQuickInitial').onkeydown = function(ev) {
      if (ev.key === 'Enter') quickAddChild();
    };
    el.querySelector('#liveQuickImport').onclick = quickImport;
    el.querySelector('#liveQuickDone').onclick = function() {
      quickAdding = '';
      if (lastReport) paint(lastReport);
    };
    return el;
  }

  function quickAddChild() {
    var first = $('liveQuickFirst').value.trim();
    if (needClass()) return;
    if (!first) {
      note('liveQuickNote', 'Type the child\'s first name.', true);
      $('liveQuickFirst').focus();
      return;
    }
    request('POST', classUrl('/students'), {
      firstName: first,
      surnameInitial: $('liveQuickInitial').value,
      grade: $('liveQuickGrade').value
    }, function(status, data) {
      if (!data || !data.ok) {
        note('liveQuickNote', (data && data.error) || 'Could not add that child.', true);
        return;
      }
      quickAdding = classId;
      note('liveQuickNote', 'Added ' + first + '. Add the next child, or press Done adding.');
      $('liveQuickFirst').value = '';
      $('liveQuickInitial').value = '';
      $('liveQuickFirst').focus();
      load();
    });
  }

  function quickImport() {
    var rows = window.ThinkaWizard && ThinkaWizard.parseList ? ThinkaWizard.parseList($('liveQuickPaste').value) : [];
    var i = 0;
    if (needClass()) return;
    if (!rows.length) {
      note('liveQuickNote', 'Paste one child on each line, with a grade.', true);
      return;
    }
    (function next() {
      if (i >= rows.length) {
        quickAdding = classId;
        $('liveQuickPaste').value = '';
        note('liveQuickNote', 'Added ' + rows.length + (rows.length === 1 ? ' child.' : ' children.'));
        load();
        return;
      }
      request('POST', classUrl('/students'), rows[i++], next);
    })();
  }

  /** Play-Swap shows only once two or more children in the class launched a game. */
  function swapReady() {
    var record = currentClass();
    if (lastReport && lastReport['class'] && record && lastReport['class'].id === record.id) {
      return !!lastReport.playswapReady;
    }
    return !!(record && Number(record.launchedGames || 0) >= 2);
  }

  function paintSwapButton() {
    var btn = $('liveArcade');
    var ready = online && !!currentClass() && swapReady();
    btn.hidden = !ready;
    if ($('liveArcadeTile')) $('liveArcadeTile').classList.toggle('is-off', !ready);
    if ($('liveArcadeBadge')) $('liveArcadeBadge').hidden = ready;
    if ($('liveArcadeWait')) $('liveArcadeWait').hidden = ready;
    if (!ready && openPanel === 'liveArcadePanel') {
      showPanel('');
    }
  }

  function partName(part) {
    return String(part || 'hook').replace(/^\w/, function(ch) {
      return ch.toUpperCase();
    });
  }

  function weekChanged(today) {
    var pick = $('liveWeekPick');
    return !!(today && pick && Number(pick.value) && Number(pick.value) !== Number(today.week));
  }

  function fillWeeks(record) {
    var pick = $('liveWeekPick');
    if (!pick) {
      return;
    }
    if (!pick.options.length) {
      (window.THINKA_LESSONS || []).forEach(function(lesson) {
        var opt = document.createElement('option');
        opt.value = String(lesson.week);
        opt.textContent = 'Week ' + lesson.week;
        opt.setAttribute('data-full-label', 'Week ' + lesson.week + ' · ' + lesson.concept);
        opt.title = 'Week ' + lesson.week + ' · ' + lesson.concept;
        pick.appendChild(opt);
      });
      if (!pick.options.length) {
        var i;
        for (i = 1; i <= 8; i++) {
          var o = document.createElement('option');
          o.value = String(i);
          o.textContent = 'Week ' + i;
          pick.appendChild(o);
        }
      }
    }
    if (weekTouched || !record) {
      paintWeekName();
      return;
    }
    var week = record.today && record.today.week;
    if (!week) {
      week = window.ThinkaTerm ? ThinkaTerm.suggestedWeek(record.taught || {}, new Date()) : 1;
    }
    pick.value = String(week);
    paintWeekName();
  }

  function paintWeekName() {
    var pick = $('liveWeekPick');
    var name = $('liveWeekName');
    var week = Number(pick && pick.value) || 1;
    var lesson = lessonFor(week) || {};
    if (name) {
      name.textContent = lesson.concept || ('Week ' + week);
    }
  }

  // -------------------------------------------------------------------
  // Lessons open to students. One click per week. Week 1 is always open.
  // Saved in this browser (thinkaOpenWeeks, read by lessons.html, the hub
  // and lesson-play.html on a single laptop) and, with Start Class running,
  // on the picked class so every child's laptop follows within a poll.

  var pendingWeeks = null;

  // -------------------------------------------------------------------
  // Thinka Quest sections (Cycle 15). The Teacher opens and closes whole
  // sections (Karoo Trails, Fynbos Garden ...) for the class, like weeks.
  // Saved on the class record (POST /class/api/classes/<id>/quest) or, on
  // one laptop, in localStorage (common/quest_gate.js).
  var pendingQuest = null;

  function questApi() {
    return window.ThinkaQuestGate || null;
  }

  function shownQuest() {
    var record = currentClass();
    var reportClass = lastReport && lastReport['class'];
    var api = questApi();
    var list;
    if (!api) {
      return [];
    }
    if (pendingQuest) {
      return pendingQuest.slice();
    }
    if (online && record) {
      list = (reportClass && reportClass.id === record.id && reportClass.questSections !== undefined) ?
          reportClass.questSections : record.questSections;
      return list ? api.clean(list) : api.playable();
    }
    return api.openSections();
  }

  function questNote(text) {
    var el = $('liveQuestNote');
    if (el && text != null) {
      el.textContent = text;
    }
  }

  function questWords(list) {
    var data = window.ThinkaQuestData;
    var names = ((data && data.sections) || []).filter(function(s) {
      return list.indexOf(s.id) !== -1;
    }).map(function(s) {
      return s.name;
    });
    return names.length ? names.join(', ') : 'no sections';
  }

  // What each section brings in, in words a Teacher scans quickly (Cycle 16).
  var QUEST_BLOCK_WORDS = {forward: 'Move forward', left: 'Turn left', right: 'Turn right', jump: 'Jump', pickup: 'Pick up',
    press: 'Press button', repeat: 'Repeat', until: 'Repeat until', 'if': 'If path', ifelse: 'If / else',
    wait: 'Wait', freeze: 'Freeze'};

  function questFacts(data) {
    var seen = {};
    var facts = {};
    data.sections.forEach(function(s) {
      var mine = data.levels.filter(function(lv) { return lv.theme === s.id; });
      var fresh = [];
      var things = {};
      mine.forEach(function(lv) {
        (lv.palette || []).forEach(function(k) {
          if (!seen[k] && fresh.indexOf(k) === -1) {
            fresh.push(k);
          }
        });
        if (lv.nest) { things.nest = 1; }
        if (lv.keys) { things.keys = 1; }
        if (lv.warps) { things.warps = 1; }
      });
      fresh.forEach(function(k) { seen[k] = 1; });
      var words = fresh.map(function(k) { return QUEST_BLOCK_WORDS[k] || k; });
      if (things.nest && !seen.nest) { words.push('Loops inside loops'); seen.nest = 1; }
      if (things.keys && !seen.keys) { words.push('Keys and doors'); seen.keys = 1; }
      if (things.warps && !seen.warps) { words.push('Warp pads'); seen.warps = 1; }
      var band = function(lo, hi) {
        return mine.filter(function(lv) {
          return !(lv.grades || []).length || (lv.grades || []).some(function(g) { return g >= lo && g <= hi; });
        }).length;
      };
      facts[s.id] = {young: band(1, 3), old: band(4, 9), words: words};
    });
    return facts;
  }

  /**
   * How far the class has got in each section (Cycle 17: the class hub's
   * Thinka Quest progress, including levels done in the old 2D maze):
   * {sectionId: {kids, levels}} for sections someone has played.
   */
  function questPlayed() {
    var out = {};
    ((lastReport && lastReport.students) || []).forEach(function(student) {
      ((student.quest && student.quest.sections) || []).forEach(function(sec) {
        if (!sec.done) return;
        var row = out[sec.id] || (out[sec.id] = {kids: 0, levels: 0});
        row.kids++;
        row.levels += sec.done;
      });
    });
    return out;
  }

  /** "Thinka Quest: 12 of 98 levels · 30 stars" for the student drawer. */
  function questWordsFor(student) {
    var q = student.quest;
    if (!q || !q.total) return {line: '', sections: ''};
    if (!q.done) return {line: 'Not started yet.', sections: ''};
    return {
      line: q.done + ' of ' + q.total + ' levels done · ' + q.stars + ' star' + (q.stars === 1 ? '' : 's'),
      sections: (q.sections || []).filter(function(sec) { return sec.done; }).map(function(sec) {
        return sec.name + ' ' + sec.done + ' of ' + sec.total;
      }).join(' · ')
    };
  }

  /** Which worlds each grade band sees (Cycle 18). Compact, one line a band. */
  function paintQuestGrades(data, openIds) {
    var host = $('liveQuestGrades');
    if (!host || !data) return;
    var M = window.Maze3DLevels;
    var bands = (M && M.worldsByBand) ? M.worldsByBand() : [];
    var html = '';
    bands.forEach(function(row) {
      var names = (row.worlds || []).filter(function(name) {
        var sec = (data.sections || []).filter(function(s) { return s.name === name; })[0];
        return !sec || openIds.indexOf(sec.id) !== -1;
      });
      html += '<p class="live-quest-grade" data-band="' + row.band + '"><b>' + row.label + '</b> ' +
        (names.length ? names.join(', ') : 'No worlds yet') + '</p>';
    });
    if (host.innerHTML !== html) host.innerHTML = html;
  }

  function paintQuest() {
    var host = $('liveQuestGrid');
    var data = window.ThinkaQuestData;
    var list = shownQuest();
    var record = currentClass();
    var html = '';
    if (!host || !data) {
      return;
    }
    var facts = questFacts(data);
    html += '<div class="live-quest-row live-quest-head" aria-hidden="true"><span>Section</span><span>Week</span>' +
        '<span>Levels</span><span>Children</span><span>New in this section</span><span></span></div>';
    var played = questPlayed();
    data.sections.forEach(function(s) {
      var soon = s.status === 'planned' || !s.levels.length;
      var open = !soon && list.indexOf(s.id) !== -1;
      var weeks = (s.lessons || []).map(function(w) {
        return 'Week ' + w.replace(/^t\d+w/, '');
      }).join(', ');
      var f = facts[s.id] || {young: 0, old: 0, words: []};
      html += '<div class="live-quest-row live-quest-card' + (open ? ' is-open' : '') + (soon ? ' is-soon' : '') + '" data-section="' + s.id + '">' +
          '<span class="live-quest-copy"><strong>' + s.name + '</strong><small>' + s.concept + '</small></span>' +
          '<span class="live-quest-week">' + (weeks || '<span class="live-quest-dash">—</span>') + '</span>' +
          '<span class="live-quest-levels">' + (soon ? '<span class="live-quest-dash">—</span>' :
            '<b>' + s.levels.length + '</b> <small>Gr 1–3: ' + f.young + ' · Gr 4–9: ' + f.old + '</small>') + '</span>' +
          '<span class="live-quest-kids">' + (soon || !played[s.id] ? '<span class="live-quest-dash">—</span>' :
            '<b>' + played[s.id].kids + '</b> <small>playing · ' + played[s.id].levels + ' level' + (played[s.id].levels === 1 ? '' : 's') + ' done</small>') + '</span>' +
          '<span class="live-quest-new">' + (soon ? 'New levels later' : (f.words.length ? f.words.join(', ') : 'Mixes what children know')) + '</span>' +
          (soon ? '<span class="live-quest-soon">Coming soon</span>' :
            '<button type="button" class="live-quest-toggle" data-section="' + s.id + '" aria-pressed="' + (open ? 'true' : 'false') +
            '" aria-label="' + s.name + ': ' + (open ? 'open' : 'closed') + '">' + (open ? 'Open' : 'Closed') + '</button>') +
          '</div>';
    });
    if (host.innerHTML !== html) {
      host.innerHTML = html;
    }
    paintQuestGrades(data, list);
    document.body.setAttribute('data-quest-sections', list.join(','));
    var tileNote = $('liveQuestTileNote');
    if (tileNote) {
      tileNote.textContent = list.length ? (list.length === 1 ? '1 section open: ' + questWords(list) + '.' : list.length + ' sections open.') : 'Every section is closed.';
    }
    if (!$('liveQuestNote').getAttribute('data-busy')) {
      questNote(online && record ? 'Children in ' + record.name + ' can play: ' + questWords(list) + '.' :
          'Children on this laptop can play: ' + questWords(list) + '.');
    }
  }

  function saveQuest(list) {
    var api = questApi();
    var clean = api ? api.clean(list) || [] : [];
    var record = currentClass();
    var note = $('liveQuestNote');
    if (api) {
      api.save(clean);
    }
    if (!(online && record)) {
      pendingQuest = null;
      paintQuest();
      questNote('Saved on this laptop. Children can play: ' + questWords(clean) + '.');
      return;
    }
    pendingQuest = clean;
    record.questSections = clean;
    if (lastReport && lastReport['class'] && lastReport['class'].id === record.id) {
      lastReport['class'].questSections = clean;
    }
    note.setAttribute('data-busy', '1');
    paintQuest();
    questNote('Saving…');
    var sentFor = record.id;
    request('POST', classUrl('/quest'), {questSections: clean}, function(status, data) {
      if (pendingQuest === clean) {
        pendingQuest = null;
      }
      note.removeAttribute('data-busy');
      if (!data || !data.ok) {
        questNote('Could not save. Is Start Class still open?');
        return;
      }
      if (record.id === sentFor) {
        record.questSections = data.questSections;
      }
      paintQuest();
      questNote('Saved. ' + record.name + ' can play ' + questWords(data.questSections) + ' in a few seconds.');
    });
  }

  if ($('liveQuestGrid')) {
    $('liveQuestGrid').addEventListener('click', function(event) {
      var btn = event.target && event.target.closest && event.target.closest('.live-quest-toggle');
      var list;
      var id;
      var at;
      if (!btn) {
        return;
      }
      id = btn.getAttribute('data-section');
      list = shownQuest();
      at = list.indexOf(id);
      if (at === -1) {
        list.push(id);
      } else {
        list.splice(at, 1);
      }
      saveQuest(list);
    });
  }

  if ($('liveQuest')) {
    $('liveQuest').onclick = function() {
      if (togglePanel('liveQuestPanel', $('liveQuest'))) {
        paintQuest();
      }
    };
  }

  function gateApi() {
    return window.ThinkaLessonGate || null;
  }

  function cleanWeeks(list) {
    return gateApi() ? gateApi().normalize(list) : [1];
  }

  function shownWeeks() {
    var record = currentClass();
    var reportClass = lastReport && lastReport['class'];
    if (pendingWeeks) {
      return pendingWeeks.slice();
    }
    if (online && record) {
      if (reportClass && reportClass.id === record.id && reportClass.openWeeks) {
        return cleanWeeks(reportClass.openWeeks);
      }
      return cleanWeeks(record.openWeeks || [1]);
    }
    return gateApi() ? gateApi().openWeeks() : [1];
  }

  function weeksNote(text) {
    var el = $('liveWeeksNote');
    if (el && text != null) {
      el.textContent = text;
    }
  }

  function paintWeeks() {
    var host = $('liveWeekPills');
    var list = shownWeeks();
    var html = '';
    var week;
    var open;
    if (!host) {
      return;
    }
    for (week = 1; week <= 8; week++) {
      open = list.indexOf(week) !== -1;
      html += '<button type="button" class="live-week-pill' + (open ? ' is-open' : '') + '" data-week="' + week +
          '" aria-pressed="' + (open ? 'true' : 'false') + '"' +
          (week === 1 ? ' aria-disabled="true" aria-label="Week 1 (always open)" title="Week 1 is always open"' :
            ' aria-label="Week ' + week + '" title="' + (open ? 'Close' : 'Open') + ' Week ' + week + ' for students"') + '>' +
          '<b>' + week + '</b><small>' + (open ? 'Open' : 'Closed') + '</small></button>';
    }
    if (host.innerHTML !== html) {
      host.innerHTML = html;
    }
    var next = $('liveOpenNext');
    if (next) {
      var closed = 0;
      for (week = 2; week <= 8 && !closed; week++) {
        if (list.indexOf(week) === -1) {
          closed = week;
        }
      }
      next.textContent = closed ? 'Open Week ' + closed : 'All weeks open';
      next.setAttribute('data-week', String(closed || ''));
      next.disabled = !closed;
    }
    var record = currentClass();
    document.body.setAttribute('data-open-weeks', list.join(','));
    if (!$('liveWeeksNote').getAttribute('data-busy')) {
      weeksNote(online && record ? 'Students in ' + record.name + ' see ' + weekWords(list) + '.' :
          'Students on this laptop see ' + weekWords(list) + '.');
    }
  }

  function weekWords(list) {
    return list.length === 1 ? 'Week 1 only' : 'Weeks ' + list.join(', ');
  }

  function saveWeeks(list) {
    var clean = cleanWeeks(list);
    var record = currentClass();
    var note = $('liveWeeksNote');
    if (gateApi()) {
      gateApi().save(clean);
    }
    if (!(online && record)) {
      pendingWeeks = null;
      paintWeeks();
      weeksNote('Saved on this laptop. Students see ' + weekWords(clean) + '.');
      return;
    }
    pendingWeeks = clean;
    record.openWeeks = clean;
    if (lastReport && lastReport['class'] && lastReport['class'].id === record.id) {
      lastReport['class'].openWeeks = clean;
    }
    note.setAttribute('data-busy', '1');
    paintWeeks();
    weeksNote('Saving…');
    var sentFor = record.id;
    request('POST', classUrl('/weeks'), {openWeeks: clean}, function(status, data) {
      if (pendingWeeks === clean) {
        pendingWeeks = null;
      }
      note.removeAttribute('data-busy');
      if (!data || !data.ok) {
        weeksNote('Could not save. Is Start Class still open?');
        return;
      }
      if (record.id === sentFor) {
        record.openWeeks = data.openWeeks;
      }
      paintWeeks();
      weeksNote('Saved. ' + record.name + ' sees ' + weekWords(data.openWeeks) + ' in a few seconds.');
    });
  }

  $('liveWeekPills').addEventListener('click', function(event) {
    var pill = event.target && event.target.closest && event.target.closest('.live-week-pill');
    var week;
    var list;
    if (!pill) {
      return;
    }
    week = Number(pill.getAttribute('data-week'));
    if (week === 1) {
      weeksNote('Week 1 is always open.');
      return;
    }
    list = shownWeeks();
    if (list.indexOf(week) === -1) {
      list.push(week);
    } else {
      list = list.filter(function(n) { return n !== week; });
    }
    saveWeeks(list);
  });
  $('liveOpenNext').onclick = function() {
    var week = Number(this.getAttribute('data-week'));
    if (week) {
      saveWeeks(shownWeeks().concat([week]));
    }
  };
  $('livePreviewLessons').onclick = function() {
    // The Teacher already typed the code for this dashboard: the new tab
    // starts in Teacher view (sessionStorage is copied to it).
    if (gateApi()) {
      gateApi().setTeacherPreview(true);
    }
    window.open('lessons.html?preview=1', '_blank');
  };

  // -------------------------------------------------------------------
  // Monitoring (Step 3).

  function paintCue(week) {
    var data = window.ThinkaTeachGuide ? ThinkaTeachGuide.forWeek(week, guideBand) : null;
    if ($('cueTitle')) $('cueTitle').textContent = 'Teacher guide · Week ' + (week || 1);
    var list = $('cueList');
    if (!list) {
      return;
    }
    list.innerHTML = '';
    if (!data) {
      return;
    }
    [
      {label: 'Goal', text: data.goal},
      {label: 'Wrap-up', text: data.wrap.q + ' ' + data.wrap.a}
    ].forEach(function(item) {
      var li = document.createElement('li');
      li.innerHTML = '<strong></strong> <span></span>';
      li.children[0].textContent = item.label;
      li.children[1].textContent = item.text;
      list.appendChild(li);
    });
  }

  var OPEN_WORDS = {lesson: 'Lesson done', pass: 'Games pass', code: 'Teacher code'};

  var PASS_ICON = '<svg class="live-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="11" rx="2"/><path d="M8 7v11M16 7v11"/></svg>';

  function initialsOf(name) {
    var parts = String(name || '?').trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return String(name || '?').slice(0, 2).toUpperCase();
  }

  function paint(report) {
    lastReport = report;
    var students = (report && report.students) || [];
    var today = (report && report['class'] && report['class'].today) || {};
    var week = Number(today.week) || Number(($('liveWeekPick') || {}).value) || 1;
    var groups = {needs_help: [], working: [], bonus: [], done: [], away: []};
    var summary = (report && report.liveSummary) || {};
    $('liveClass').textContent = (report['class'] && report['class'].name) || 'Teacher Dashboard';
    paused = !!today.paused;
    $('livePause').textContent = paused ? 'Resume' : 'Pause everyone';
    var all = !!(report && report.passAll);
    $('livePassAll').setAttribute('aria-pressed', all ? 'true' : 'false');
    $('livePassAll').textContent = all ? 'Games pass on · Undo' : 'Games pass for all';
    paintCue(week);
    var onlineCount = students.length - (summary.away || 0);
    if ($('liveOnlineCount')) {
      $('liveOnlineCount').textContent = students.length ? (onlineCount + ' of ' + students.length + ' online') : '';
    }
    if ($('liveLiveCounts')) {
      var joined = onlineCount;
      $('liveLiveCounts').querySelector('[data-count="joined"]').textContent = 'Joined ' + joined;
      $('liveLiveCounts').querySelector('[data-count="working"]').textContent = 'Working ' + (summary.working || 0);
      $('liveLiveCounts').querySelector('[data-count="help"]').textContent = 'Need help ' + (summary.needsHelp || 0);
      $('liveLiveCounts').querySelector('[data-count="done"]').textContent = 'Done ' + (summary.done || 0);
      document.body.classList.toggle('live-has-joined', joined > 0);
      document.body.classList.toggle('live-need-help', (summary.needsHelp || 0) > 0);
    }
    var pillDefs = [
      ['all', '', 'All ' + students.length],
      ['needs_help', 'is-help', 'Needs help ' + (summary.needsHelp || 0)],
      ['working', 'is-working', 'Working ' + (summary.working || 0)],
      ['bonus', 'is-bonus', 'Bonus ' + (summary.bonus || 0)],
      ['done', 'is-done', 'Done ' + (summary.done || 0)],
      ['away', 'is-away', 'Not signed in ' + (summary.away || 0)]
    ];
    var pillsHost = $('livePills');
    pillsHost.innerHTML = '';
    pillDefs.forEach(function(def) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'live-pill' + (def[1] ? ' ' + def[1] : '') + (statusFilter === def[0] ? ' is-active' : '');
      b.setAttribute('data-filter', def[0]);
      b.innerHTML = (def[1] ? '<i class="live-pill-dot" aria-hidden="true"></i>' : '') + esc(def[2]);
      b.onclick = function() {
        statusFilter = def[0];
        if (lastReport) paint(lastReport);
      };
      pillsHost.appendChild(b);
    });
    students.forEach(function(student) {
      var status = (student.live && student.live.status) || 'away';
      if (!groups[status]) status = 'away';
      groups[status].push(student);
    });
    var order = [
      ['needs_help', 'Needs help', 'help', groups.needs_help],
      ['working', 'Working', 'working', groups.working],
      ['bonus', 'Bonus', 'bonus', groups.bonus],
      ['done', 'Done', 'done', groups.done],
      ['away', 'Not signed in', 'away', groups.away]
    ];
    var lanes = $('liveLanes');
    var adder = kidsAddEl();
    var host = $('liveLanesGrid');
    if (!host) {
      lanes.innerHTML = '';
      lanes.appendChild(adder);
      host = document.createElement('div');
      host.id = 'liveLanesGrid';
      lanes.appendChild(host);
    }
    host.innerHTML = '';
    // An empty class: Add children right here (and keep it open while adding).
    var adding = !students.length || (quickAdding && quickAdding === classId);
    var recordName = (report['class'] && report['class'].name) || 'this class';
    adder.hidden = !adding;
    $('liveMonitor').classList.toggle('is-empty', !students.length);
    $('livePills').hidden = !students.length;
    $('livePassAll').hidden = !students.length;
    if (adding) {
      $('liveQuickTitle').textContent = students.length ? 'Add more children to ' + recordName : 'Add the children in ' + recordName;
      $('liveQuickDone').hidden = !students.length;
      if (adder.getAttribute('data-class') !== classId) {
        adder.setAttribute('data-class', classId);
        note('liveQuickNote', '');
        var cls = currentClass();
        $('liveQuickGrade').value = String((cls && cls.grades && cls.grades.length ? cls.grades[0] : (cls && cls.grade)) || 4);
      }
      if (focusKids) {
        focusKids = false;
        setTimeout(function() { $('liveQuickFirst').focus(); }, 0);
      }
    }
    if (!students.length) {
      // Nothing more to show until the first child is added.
    } else {
      var grid = document.createElement('div');
      grid.className = 'live-grid';
      var shown = 0;
      order.forEach(function(row) {
        if (statusFilter !== 'all' && statusFilter !== row[0]) return;
        row[3].forEach(function(student) {
          shown++;
          var live = student.live || {};
          var card = document.createElement('div');
          card.className = 'live-kid is-' + row[2];
          card.setAttribute('role', 'button');
          card.setAttribute('tabindex', '0');
          card.setAttribute('data-student', student.id);
          if ($('liveDrawer') && !$('liveDrawer').hidden && $('liveDrawer').getAttribute('data-student') === student.id) {
            card.classList.add('is-picked');
          }
          card.innerHTML =
            '<div class="live-kid-av" aria-hidden="true"></div>' +
            '<div class="live-kid-info">' +
              '<div class="live-kid-top"><strong></strong><span class="live-kid-grade"></span></div>' +
              '<div class="live-kid-meta"><span class="live-kid-st"></span><span class="live-kid-loc"></span></div>' +
              '<div class="live-kid-tags"><span class="live-badges"></span><span class="live-open" hidden></span><span class="live-dup" hidden></span></div>' +
            '</div>' +
            '<button type="button" class="live-kid-pass" title="Give a games pass">' + PASS_ICON + '<span>Pass</span></button>';
          card.querySelector('.live-kid-av').textContent = initialsOf(student.displayName);
          card.querySelector('strong').textContent = student.displayName;
          card.querySelector('.live-kid-grade').textContent = student.grade ? '· Grade ' + student.grade : '';
          card.querySelector('.live-kid-st').textContent = live.label || row[1];
          card.querySelector('.live-kid-loc').textContent = live.location ? ' · ' + live.location : '';
          var badgesHost = card.querySelector('.live-badges');
          var badges = (student.rewards && student.rewards.badges) || [];
          badges.forEach(function(id) {
            var icon = document.createElement('button');
            icon.type = 'button';
            icon.className = 'live-badge';
            icon.setAttribute('data-badge', id);
            var meta = window.ThinkaRewards && ThinkaRewards.badgeById ? ThinkaRewards.badgeById(id) : null;
            icon.title = meta ? meta.name : id.replace(/-/g, ' ');
            icon.setAttribute('aria-label', icon.title);
            if (window.ThinkaRewards && ThinkaRewards.icon) {
              icon.innerHTML = ThinkaRewards.icon(id, true);
            }
            badgesHost.appendChild(icon);
          });
          if (badges.length) {
            var more = document.createElement('button');
            more.type = 'button';
            more.className = 'live-badge-all';
            more.textContent = 'See ' + badges.length + (badges.length === 1 ? ' medal' : ' medals');
            more.title = 'See every medal ' + student.displayName + ' has earned';
            more.addEventListener('click', function(ev) {
              ev.stopPropagation();
              openDrawer(student);
            });
            badgesHost.appendChild(more);
          }
          if (window.ThinkaRewards && ThinkaRewards.bindTaps) ThinkaRewards.bindTaps(badgesHost);
          var openEl = card.querySelector('.live-open');
          if (student.hubOpen) {
            openEl.hidden = false;
            openEl.textContent = 'Games open · ' + (OPEN_WORDS[student.hubOpen] || 'Pass');
            card.classList.add('has-open');
          }
          var dupEl = card.querySelector('.live-dup');
          if (student.duplicate) {
            var count = (student.sessions || []).length || 2;
            card.classList.add('is-dup');
            dupEl.hidden = false;
            dupEl.textContent = 'On ' + count + ' laptops';
          }
          var passBtn = card.querySelector('.live-kid-pass');
          passBtn.classList.toggle('is-on', !!student.hubPass);
          passBtn.setAttribute('aria-pressed', student.hubPass ? 'true' : 'false');
          passBtn.setAttribute('aria-label', (student.hubPass ? 'Take back games pass for ' : 'Give a games pass to ') + student.displayName);
          passBtn.title = student.hubPass ? 'Take back games pass' : 'Give a games pass';
          passBtn.addEventListener('click', function(ev) {
            ev.stopPropagation();
            request('POST', classUrl('/pass'), {studentId: student.id, on: !student.hubPass}, function() { load(); });
          });
          card.addEventListener('click', function() { openDrawer(student); });
          card.addEventListener('keydown', function(ev) {
            if (ev.key === 'Enter' || ev.key === ' ') {
              ev.preventDefault();
              openDrawer(student);
            }
          });
          grid.appendChild(card);
        });
      });
      if (!shown) {
        host.innerHTML = '<p class="live-empty">No students in this filter right now. ' +
            '<button type="button" class="live-btn live-btn--sm" id="liveShowAll">Show all students</button></p>';
        $('liveShowAll').onclick = function() {
          statusFilter = 'all';
          if (lastReport) paint(lastReport);
        };
      } else {
        host.appendChild(grid);
      }
    }
    paintSteps();
    // Thinka Quest progress per section (Cycle 17) follows the live report.
    paintQuest();
    var drawer = $('liveDrawer');
    if (drawer && !drawer.hidden && drawer.getAttribute('data-student')) {
      var sid = drawer.getAttribute('data-student');
      students.forEach(function(student) {
        if (student.id === sid) {
          paintDrawer(student);
        }
      });
    }
  }

  /** "Week 1 · Step 3 of 6: Quick check" from a child's live line. */
  function nowWords(student) {
    var live = student.live || {};
    var bits = [];
    if (!live.week && (live.status || 'away') === 'away') {
      return (student.sessions || []).length ? 'Signed in. Not in a lesson yet.' : 'Not signed in.';
    }
    if (live.part === 'bonus') {
      return 'Week ' + (live.week || '?') + ' · Bonus round' + (live.scene ? ': ' + live.scene : '');
    }
    if (live.week) {
      bits.push('Week ' + live.week);
    }
    if (live.sceneTotal) {
      bits.push('Step ' + (live.sceneIndex || 1) + ' of ' + live.sceneTotal +
          (live.stepLabel ? ': ' + live.stepLabel : ''));
    } else if (live.stepLabel || live.scene) {
      bits.push(live.stepLabel || live.scene);
    }
    if (live.level) {
      bits.push('Level ' + live.level);
    }
    var words = bits.join(' · ') || (live.label || 'Working');
    if (live.part === 'exercise') {
      words += ' (Practise)';
    } else if (live.part === 'explainer') {
      words += ' (Learn)';
    }
    if (live.status === 'done') {
      words += ' · Done';
    }
    return words;
  }

  function lessonOptions(student) {
    var pick = $('liveDrawerLesson');
    var live = student.live || {};
    var started = student.lessonsStarted || [];
    var keep = pick.getAttribute('data-student') === student.id ? pick.value : '';
    var html = '';
    var lessons = window.THINKA_LESSONS || [];
    var i;
    for (i = 1; i <= 8; i++) {
      var les = lessons.filter(function(l) { return Number(l.week) === i; })[0] || {};
      html += '<option value="t1w' + i + '">Week ' + i + (les.concept ? ' · ' + esc(les.concept) : '') +
          (started.indexOf(i) !== -1 ? ' (started)' : '') + '</option>';
    }
    pick.innerHTML = html;
    pick.value = keep || ('t1w' + (Number(live.week) || (started.length ? started[started.length - 1] : 0) ||
        Number((todayNow() || {}).week) || 1));
    pick.setAttribute('data-student', student.id);
  }

  function postStudentReset(studentId, lesson, code, done) {
    var xhr = new XMLHttpRequest();
    xhr.open('POST', '/class/api/students/' + encodeURIComponent(studentId) + '/reset-progress', true);
    xhr.timeout = 8000;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('X-Thinka-Teacher-Code', code || '');
    xhr.onreadystatechange = function() {
      var data = null;
      if (xhr.readyState !== 4) {
        return;
      }
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        data = null;
      }
      done(xhr.status, data);
    };
    xhr.onerror = function() { done(0, null); };
    xhr.ontimeout = function() { done(0, null); };
    xhr.send(JSON.stringify({lesson: lesson}));
  }

  function askStudentReset(student, lesson) {
    var name = student.displayName || 'this child';
    var all = lesson === 'all';
    var week = all ? 0 : Number(String(lesson).replace('t1w', '')) || 1;
    TC.ask({
      title: all ? 'Reset all progress for ' + name + '?' : 'Reset Week ' + week + ' for ' + name + '?',
      copy: all ? 'Every lesson, star, score and reward for ' + name + ' is cleared. Their name, class and sign-in stay. Other children are not changed. Type the teacher code to reset.' :
          'Week ' + week + ' starts again from Step 1 for ' + name + ' only. Other weeks and other children are not changed. Type the teacher code to reset.',
      action: all ? 'Reset all for ' + name : 'Reset Week ' + week,
      confirmOnly: true,
      onOk: function(code) {
        note('liveDrawerResetNote', 'Resetting…');
        postStudentReset(student.id, lesson, code, function(status, data) {
          if (status === 200 && data && data.ok) {
            note('liveDrawerResetNote', all ? 'Done. All progress for ' + name + ' is reset.' :
                'Done. Week ' + week + ' is reset for ' + name + '. Their laptop starts it again.');
            load();
            return;
          }
          note('liveDrawerResetNote', status === 403 ? 'Not that code for the class laptop. Nothing was reset.' :
              ((data && data.error) || 'Could not reset. Is Start Class still open?'));
        });
      }
    });
  }

  function paintDrawer(student) {
    var live = student.live || {};
    var resume = student.resume || {};
    $('liveDrawerGrade').textContent = (student.grade ? 'Grade ' + student.grade : '') +
        (live.label ? (student.grade ? ' · ' : '') + live.label : '');
    $('liveDrawerNow').textContent = nowWords(student);
    var tries = $('liveDrawerTries');
    var stuck = Number(live.stuckCount) || 0;
    tries.textContent = live.needsHelp ? 'Needs help' + (stuck ? ' · stuck ' + stuck + ' times' : '') :
        (stuck ? 'Tried ' + stuck + ' times on this step' : '');
    tries.classList.toggle('is-stuck', !!live.needsHelp);
    $('liveDrawerAnswers').textContent = live.answers ? 'Answers so far: ' + live.answers : '';
    var quest = questWordsFor(student);
    if ($('liveDrawerQuest')) {
      $('liveDrawerQuest').textContent = quest.line;
      $('liveDrawerQuestSections').textContent = quest.sections;
      $('liveDrawerQuestSec').hidden = !quest.line;
    }
    $('liveDrawerResume').innerHTML = Object.keys(resume).sort().map(function(wk) {
      var r = resume[wk];
      return '<li>Week ' + esc(wk) + ' left at Step ' + esc(r.step) + (r.total ? ' of ' + esc(r.total) : '') +
          (r.label ? ': ' + esc(r.label) : '') + '</li>';
    }).join('');
    lessonOptions(student);
    $('liveDrawerResetLesson').onclick = function() {
      askStudentReset(student, $('liveDrawerLesson').value);
    };
    $('liveDrawerResetAll').onclick = function() {
      askStudentReset(student, 'all');
    };
    var open = student.hubOpen;
    $('liveDrawerOpen').textContent = open ?
        'Games are open on this child\'s laptop (' + (OPEN_WORDS[open] || 'pass').toLowerCase() + ').' :
        'Games stay locked until this week\'s lesson is done.';
    var pass = $('liveDrawerPass');
    pass.hidden = open === 'lesson' || open === 'code' || (open === 'pass' && !student.hubPass);
    pass.textContent = student.hubPass ? 'Take back the games pass' : 'Give a games pass';
    pass.className = 'live-btn' + (student.hubPass ? '' : ' live-btn--go');
    pass.onclick = function() {
      request('POST', classUrl('/pass'), {studentId: student.id, on: !student.hubPass}, function(status, data) {
        if (!data || !data.ok) {
          $('liveDrawerOpen').textContent = (data && data.error) || 'Could not change the pass. Is Start Class still open?';
          return;
        }
        load();
      });
    };
  }

  function openDrawer(student) {
    var drawer = $('liveDrawer');
    var sessions = student.sessions || [];
    if (!drawer) {
      return;
    }
    if (drawer.getAttribute('data-student') !== student.id) {
      note('liveDrawerResetNote', '');
    }
    drawer.hidden = false;
    drawer.setAttribute('data-student', student.id);
    Array.prototype.forEach.call(document.querySelectorAll('.live-kid'), function(card) {
      card.classList.toggle('is-picked', card.getAttribute('data-student') === student.id);
    });
    $('liveDrawerTitle').textContent = student.displayName || 'Child';
    paintDrawer(student);
    $('liveDrawerNote').textContent = student.duplicate ?
        'This child is signed in on two laptops. End the other session if that was a mistake.' :
        (sessions.length ? 'One laptop is signed in.' : '');
    var host = $('liveDrawerSessions');
    host.innerHTML = '';
    sessions.forEach(function(session, index) {
      var row = document.createElement('div');
      row.className = 'live-session';
      row.innerHTML = '<strong></strong><button type="button" class="tk-btn">End this session</button>';
      row.children[0].textContent = 'Laptop ' + (index + 1);
      row.children[1].onclick = function(event) {
        event.stopPropagation();
        request('POST', '/class/api/students/' + encodeURIComponent(student.id) + '/end-session', {
          sessionId: session.id
        }, function() {
          drawer.hidden = true;
          load();
        });
      };
      host.appendChild(row);
    });
    if (!sessions.length) {
      host.textContent = 'Not signed in.';
    }
    $('liveDrawerClose').focus();
  }

  function classGradeLabel(row) {
    var grades = (row && row.grades) || [];
    var min;
    var max;
    if (!grades.length) {
      return 'Grade ' + ((row && row.grade) || '');
    }
    min = Math.min.apply(null, grades);
    max = Math.max.apply(null, grades);
    return min === max ? 'Grade ' + min : 'Grades ' + min + '–' + max;
  }

  function fillPicker() {
    var pick = $('liveClassPick');
    var saved = '';
    try {
      saved = sessionStorage.getItem('thinkaLiveClass') || '';
    } catch (err) {
      saved = '';
    }
    pick.innerHTML = '';
    if (classes.length > 1) {
      var blank = document.createElement('option');
      blank.value = '';
      blank.textContent = 'Choose a class…';
      pick.appendChild(blank);
    }
    classes.forEach(function(row) {
      var opt = document.createElement('option');
      opt.value = row.id;
      opt.textContent = row.name;
      pick.appendChild(opt);
    });
    if (online && classes.length > 0) {
      var addOpt = document.createElement('option');
      addOpt.value = '__new__';
      addOpt.textContent = '+ New class…';
      pick.appendChild(addOpt);
    }
    var known = function(id) {
      return classes.some(function(row) { return row.id === id; });
    };
    if (!classId && saved && known(saved)) {
      classId = saved;
    }
    if (classId && !known(classId)) {
      classId = '';
    }
    if (!classId && classes.length === 1) {
      classId = classes[0].id;
    }
    pick.value = classId;
  }

  function paintPatterns(rows) {
    var host = $('livePatterns');
    if (!host) {
      return;
    }
    host.innerHTML = '';
    if ($('livePatternsWrap')) $('livePatternsWrap').hidden = !rows.length;
    if (!rows.length) {
      return;
    }
    rows.forEach(function(row) {
      var a = document.createElement('a');
      a.className = 'live-pattern';
      a.href = 'bonus.html?week=2&play=' + encodeURIComponent(row.id);
      a.textContent = (row.displayName || 'Classmate') + ' · ' + (row.prompt || 'Firefly pattern');
      host.appendChild(a);
    });
  }

  function load() {
    request('GET', '/class/api/classes', null, function(status, data) {
      online = !!status && !!(data && data.ok);
      loaded = true;
      $('liveOffline').hidden = online;
      document.body.setAttribute('data-live', online ? 'online' : 'offline');
      classes = (online && data.classes) || [];
      fillPicker();
      var record = currentClass();
      fillWeeks(record);
      if (!record) {
        lastReport = null;
        $('liveClass').textContent = 'Teacher Dashboard';
        $('liveToday').textContent = 'Teacher Dashboard';
        paintSteps();
        return;
      }
      request('GET', classUrl('/report'), null, function(st, report) {
        if (report && report['class']) {
          paint(report);
        } else {
          paintSteps();
        }
      });
      request('GET', '/class/api/patterns?classId=' + encodeURIComponent(classId), null, function(st, rows) {
        paintPatterns((rows && rows.patterns) || []);
      });
      var proj = $('liveProjector');
      if (proj && classId) {
        proj.href = 'projector.html?class=' + encodeURIComponent(classId);
      }
      $('liveReports').href = 'report.html?class=' + encodeURIComponent(classId);
      if (openPanel === 'liveRosterPanel') {
        paintRosterHead();
      }
      fetchJoinUrl();
    });
  }

  function startToday() {
    if (needClass()) {
      return;
    }
    var week = Number($('liveWeekPick').value) || 1;
    var start = $('liveStart');
    start.disabled = true;
    request('POST', classUrl('/today'), {
      term: 1,
      week: week,
      part: 'hook',
      paused: false,
      // Teacher-paced: the Teach Guide first; students wait on "Eyes up".
      phase: 'teach'
    }, function(status, data) {
      start.disabled = false;
      if (!data || !data.ok) {
        guideToStep1((data && data.error) || 'Could not start the lesson. Is Start Class still open?');
        return;
      }
      weekTouched = false;
      guideMode = 'auto';
      guideAnswerOpen = false;
      fullGuideOpen = false;
      endSummary = null;
      paintGuide(data.today);
      load();
    });
  }

  // -------------------------------------------------------------------
  // Teach Guide → Open Activity. While today.phase is 'teach' (still the
  // warm-up part) student screens show "Eyes up — Teacher is teaching!"
  // (common/class_sync.js). Open Activity moves the class to the lesson
  // (part 'explainer'), which unlocks every laptop and pulls children in;
  // the dashboard shows the Live Room, with Teach Guide to look again.

  var guideMode = 'auto';   // auto: lesson is the centre; open; closed.
  var guideBand = 'foundation';
  var guideBandTouched = false;
  var guideAnswerOpen = false;
  var fullGuideOpen = false;
  var endSummary = null;

  function classGuideBand() {
    var record = currentClass();
    var grade = Number(record && record.grade) || 0;
    if (window.ThinkaTeachGuide) {
      return ThinkaTeachGuide.bandOf(grade || 2);
    }
    if (grade >= 7) return 'senior';
    if (grade >= 4) return 'intermediate';
    return 'foundation';
  }

  function todayNow() {
    var record = currentClass();
    return (lastReport && lastReport['class'] && lastReport['class'].today) ||
        (record && record.today) || null;
  }

  function isTeaching(today) {
    return !!(today && today.week && today.phase === 'teach' && (today.part || 'hook') === 'hook');
  }

  function currentStageId(today) {
    if (window.ThinkaTeachGuide && ThinkaTeachGuide.stageForPart) {
      return ThinkaTeachGuide.stageForPart(today && today.part, today && today.phase);
    }
    if (!today || !today.week || today.phase === 'teach' || (today.part || 'hook') === 'hook') {
      return 'teach';
    }
    if (today.part === 'explainer') return 'activity';
    if (today.part === 'exercise' || today.part === 'bonus') return 'practice';
    if (today.part === 'share') return 'wrap';
    return 'teach';
  }

  function guideShown(today) {
    if (!online || !currentClass()) {
      return false;
    }
    if (guideMode === 'closed') {
      return false;
    }
    return true;
  }

  function fillList(id, items, tag) {
    var host = $(id);
    if (!host) {
      return;
    }
    host.innerHTML = (items || []).map(function(text) {
      return '<' + (tag || 'li') + '>' + esc(text) + '</' + (tag || 'li') + '>';
    }).join('');
  }

  function fillGuide(week, today) {
    var host = $('liveGuide');
    var data = window.ThinkaTeachGuide ? ThinkaTeachGuide.forWeek(week, guideBand) : null;
    var stageId = currentStageId(today);
    var stage;
    var key;
    if (!host || !data) {
      return;
    }
    stage = (data.stages && data.stages[stageId]) || data.stages.teach;
    key = week + ':' + data.band + ':' + stageId + ':' + (fullGuideOpen ? 'full' : 'now') + ':' + (endSummary ? 'end' : 'run');
    host.setAttribute('data-guide', key);
    host.setAttribute('data-week', String(week));
    host.setAttribute('data-stage', stageId);
    document.body.classList.toggle('live-stage-wrap', stageId === 'wrap' && !endSummary);
    $('liveGuideKicker').textContent = 'Week ' + week + ' · ' + data.bandLabel;
    $('liveGuideTitle').textContent = data.title;
    $('liveGuideGoal').textContent = data.goal;
    $('liveGuideStory').textContent = data.goal;
    if ($('liveWeekName')) {
      $('liveWeekName').textContent = data.title;
    }
    $('liveGuideFlow').innerHTML = ['teach', 'activity', 'practice', 'wrap'].map(function(id) {
      var meta = data.stages[id];
      var on = id === stageId && !endSummary;
      return '<li class="' + (on ? 'is-now' : '') + '" data-stage="' + id + '"><strong>' +
          esc(meta.label) + '</strong><span>' + meta.minutes + ' min</span>' +
          (on ? '<em id="liveStageTimer">0:00</em>' : '') + '</li>';
    }).join('');
    $('liveStageKicker').textContent = stage.label + ' · ' + stage.minutes + ' min';
    fillList('liveStageSay', stage.say);
    $('liveStageShow').textContent = stage.show;
    $('liveStageKids').textContent = stage.children;
    $('liveStageCorrect').textContent = stage.correct;
    fillList('liveStageWatch', stage.watch);
    fillList('liveStageStuck', stage.stuck);
    $('liveGuideSay').innerHTML = data.say.map(function(line) {
      return '<li>' + esc(line) + '</li>';
    }).join('');
    $('liveGuidePoints').innerHTML = data.teach.map(function(text) {
      return '<li>' + esc(text) + '</li>';
    }).join('');
    $('liveGuideWatch').innerHTML = data.watch.map(function(text) {
      return '<li>' + esc(text) + '</li>';
    }).join('');
    if ($('liveGuideStuck')) {
      $('liveGuideStuck').innerHTML = (data.stuck || []).map(function(text) {
        return '<li>' + esc(text) + '</li>';
      }).join('');
    }
    $('liveGuideWrapQ').textContent = data.wrap.q;
    $('liveGuideWrapA').textContent = 'Expected answer: ' + data.wrap.a;
    $('liveGuideAsk').innerHTML = '<li>' + esc(data.wrap.q) + '</li>';
    if ($('liveFullStages')) {
      $('liveFullStages').innerHTML = ['teach', 'activity', 'practice', 'wrap'].map(function(id) {
        var s = data.stages[id];
        return '<section class="live-full-stage"><h3>' + esc(s.label) + ' · ' + s.minutes + ' min</h3>' +
            '<p><b>Say this.</b> ' + s.say.map(esc).join(' ') + '</p>' +
            '<p><b>Show or do.</b> ' + esc(s.show) + '</p>' +
            '<p><b>Children.</b> ' + esc(s.children) + '</p>' +
            '<p><b>A correct response.</b> ' + esc(s.correct) + '</p></section>';
      }).join('') + '<p class="live-guide-wrap-a"><b>Wrap-up.</b> ' + esc(data.wrap.q) +
          ' Expected answer: ' + esc(data.wrap.a) + '</p>';
    }
    fillPrintGuide(data);
    Array.prototype.forEach.call(document.querySelectorAll('#liveGuideBands [data-band]'), function(btn) {
      btn.setAttribute('aria-selected', btn.getAttribute('data-band') === data.band ? 'true' : 'false');
    });
    paintStageTimer(today, stage);
  }

  function fillPrintGuide(data) {
    var host = $('livePrintGuide');
    if (!host || !data) {
      return;
    }
    host.innerHTML = '<h1>' + esc(data.title) + '</h1>' +
        '<p>' + esc(data.bandLabel) + ' · Week ' + data.week + '</p>' +
        '<p><b>Goal.</b> ' + esc(data.goal) + '</p>' +
        ['teach', 'activity', 'practice', 'wrap'].map(function(id) {
          var s = data.stages[id];
          return '<h2>' + esc(s.label) + ' · ' + s.minutes + ' min</h2>' +
              '<p><b>Say this.</b></p><ol>' + s.say.map(function(line) { return '<li>' + esc(line) + '</li>'; }).join('') + '</ol>' +
              '<p><b>Show or do.</b> ' + esc(s.show) + '</p>' +
              '<p><b>Children.</b> ' + esc(s.children) + '</p>' +
              '<p><b>A correct response.</b> ' + esc(s.correct) + '</p>' +
              '<p><b>Watch for.</b> ' + s.watch.map(esc).join(' ') + '</p>' +
              '<p><b>If a child is stuck.</b> ' + s.stuck.map(esc).join(' ') + '</p>';
        }).join('') +
        '<h2>Wrap-up check</h2><p>' + esc(data.wrap.q) + '</p>' +
        '<p>Expected answer: ' + esc(data.wrap.a) + '</p>';
  }

  function paintStageTimer(today, stage) {
    var el = $('liveStageTimer');
    var started;
    var elapsed;
    var left;
    var mm;
    var ss;
    if (!el || !stage) {
      return;
    }
    started = Number(today && (today.partStartedAt || today.startedAt)) || 0;
    if (!started || !(today && today.week)) {
      el.textContent = stage.minutes + ':00';
      return;
    }
    elapsed = Math.max(0, Math.floor(Date.now() / 1000) - started);
    left = stage.minutes * 60 - elapsed;
    if (left < 0) {
      left = 0;
    }
    mm = Math.floor(left / 60);
    ss = left % 60;
    el.textContent = mm + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function paintGuide(todayArg) {
    var today = todayArg || todayNow();
    var week = Number((today && today.week) || ($('liveWeekPick') || {}).value) || 1;
    var teaching = isTeaching(today);
    var started = !!(today && today.week);
    var stageId = currentStageId(today);
    var show = guideShown(today);
    var host = $('liveGuide');
    var needsHelp = document.body.classList.contains('live-need-help');
    if (!host) {
      return;
    }
    if (!guideBandTouched) {
      guideBand = classGuideBand();
    }
    host.hidden = !show && !endSummary;
    if (endSummary) {
      host.hidden = false;
    }
    document.body.classList.toggle('live-guide-on', show || !!endSummary);
    document.body.classList.toggle('live-guide-wide', !show && !!currentClass() && !endSummary);
    document.body.classList.toggle('live-full-guide-on', fullGuideOpen);
    if ($('liveGuideBtn')) {
      $('liveGuideBtn').setAttribute('aria-expanded', show ? 'true' : 'false');
    }
    if ($('liveStart')) {
      $('liveStart').hidden = !!currentClass();
    }
    if ($('liveOpenActivity')) {
      $('liveOpenActivity').hidden = true;
    }
    if ($('livePause')) {
      $('livePause').hidden = !started || teaching;
    }
    if ($('liveNext')) {
      $('liveNext').hidden = true;
    }
    $('liveGuideStart').hidden = started || !(show || endSummary);
    $('liveGuideOpen').hidden = !show || !teaching || !!endSummary;
    if ($('liveGuidePractice')) {
      $('liveGuidePractice').hidden = !show || !started || teaching || stageId !== 'activity' || !!endSummary;
    }
    if ($('liveGuideWrapAsk')) {
      $('liveGuideWrapAsk').hidden = !show || stageId !== 'practice' || !!endSummary;
    }
    $('liveGuideAnswerBtn').hidden = !show || stageId !== 'wrap' || guideAnswerOpen || !!endSummary;
    if ($('liveGuideEnd')) {
      $('liveGuideEnd').hidden = !show || stageId !== 'wrap' || !guideAnswerOpen || !!endSummary;
    }
    $('liveGuideClose').hidden = !show && !endSummary;
    $('liveGuideClose').textContent = guideMode === 'closed' ? 'Back to the lesson' : 'See students full width';
    if ($('liveFullGuideBtn')) {
      $('liveFullGuideBtn').hidden = !!endSummary;
      $('liveFullGuideBtn').textContent = fullGuideOpen ? 'Back to this stage' : 'Full guide';
    }
    if ($('liveStageNow')) {
      $('liveStageNow').hidden = fullGuideOpen || !!endSummary;
    }
    if ($('liveFullGuide')) {
      $('liveFullGuide').hidden = !fullGuideOpen || !!endSummary;
    }
    if ($('liveEndSummary')) {
      $('liveEndSummary').hidden = !endSummary;
    }
    if ($('liveGuideWrap')) {
      $('liveGuideWrap').hidden = stageId !== 'wrap' || fullGuideOpen || !!endSummary;
    }
    if ($('liveSayBlock')) {
      $('liveSayBlock').hidden = !!endSummary;
    }
    if ($('liveStageCorrect')) {
      var correctCol = $('liveStageCorrect').parentNode;
      if (correctCol) {
        correctCol.hidden = stageId === 'wrap' && !guideAnswerOpen && !fullGuideOpen && !endSummary;
      }
    }
    $('liveGuideWrapA').hidden = !guideAnswerOpen;
    $('liveGuideAnswerBtn').setAttribute('aria-expanded', guideAnswerOpen ? 'true' : 'false');
    $('liveGuideAnswerBtn').textContent = 'Reveal answer';
    if ($('liveHelp')) {
      $('liveHelp').open = !!needsHelp;
    }
    if ($('liveGuideNote')) {
      $('liveGuideNote').hidden = true;
    }
    var phase = $('liveGuidePhase');
    if (endSummary) {
      phase.textContent = 'Lesson closed';
    } else if (teaching) {
      phase.textContent = 'Student screens: “Eyes up — Teacher is teaching!”';
    } else if (stageId === 'wrap') {
      phase.textContent = 'Ask the wrap-up question, then reveal the answer.';
    } else if (stageId === 'practice') {
      phase.textContent = 'Children are practising on their laptops.';
    } else if (started) {
      phase.textContent = 'Activity is open on student laptops';
    } else {
      phase.textContent = 'Laptops stay closed while you teach.';
    }
    phase.classList.toggle('is-open', !teaching && started && !endSummary);
    fillGuide(week, today);
    paintCue(week);
  }

  function setTodayPart(part, phase, failMsg) {
    if (needClass()) {
      return;
    }
    request('POST', classUrl('/today'), {part: part, phase: phase || 'activity', paused: false}, function(status, data) {
      if (!data || !data.ok) {
        guideToStep1((data && data.error) || failMsg || 'Could not move the lesson on. Is Start Class still open?');
        return;
      }
      guideMode = 'auto';
      guideAnswerOpen = false;
      fullGuideOpen = false;
      if (lastReport && lastReport['class']) {
        lastReport['class'].today = data.today;
      }
      paintGuide(data.today);
      load();
    });
  }

  function openActivity() {
    setTodayPart('explainer', 'activity', 'Could not open the activity. Is Start Class still open?');
  }

  function startPractice() {
    setTodayPart('exercise', 'activity', 'Could not start practice. Is Start Class still open?');
  }

  function askWrap() {
    setTodayPart('share', 'activity', 'Could not start wrap-up. Is Start Class still open?');
  }

  function endLesson() {
    var students = ((lastReport && lastReport.students) || []).slice();
    var done = [];
    var follow = [];
    students.forEach(function(student) {
      var status = (student.live && student.live.status) || 'away';
      if (status === 'done' || status === 'bonus') {
        done.push(student.displayName);
      } else {
        follow.push(student.displayName + (status === 'needs_help' ? ' (needs help)' : ''));
      }
    });
    endSummary = {
      done: done,
      follow: follow
    };
    request('POST', classUrl('/control'), {action: 'end'}, function() {
      if ($('liveEndDone')) {
        $('liveEndDone').textContent = done.length ? ('Finished: ' + done.join(', ') + '.') : 'No child has finished yet.';
      }
      if ($('liveEndFollow')) {
        $('liveEndFollow').textContent = follow.length ? ('Follow up: ' + follow.join(', ') + '.') : 'Every child finished. No follow-up needed.';
      }
      load();
    });
  }

  /** The week the Teacher is looking at: today's lesson, else the week picker. */
  function weekForTools() {
    var today = todayNow();
    var pick = Number(($('liveWeekPick') || {}).value) || 0;
    return pick || Number(today && today.week) || 1;
  }

  /** Walk through lesson: Teacher preview, any step and grade, nothing saved. */
  function walkHref() {
    var record = currentClass();
    var grade = Number(record && record.grade) || 2;
    return 'lesson-play.html?week=' + weekForTools() + '&grade=' + grade + '&walkthrough=1';
  }

  function openTab(href) {
    // window.open (not a target=_blank link) so this tab's Teacher session
    // comes along: the new tab starts in Teacher view.
    try {
      sessionStorage.setItem('thinkaTeacherDash', '1');
    } catch (e) {}
    var win = window.open(href, '_blank');
    if (!win) {
      location.href = href;
    }
    return win;
  }

  function control(action) {
    if (needClass()) {
      return;
    }
    request('POST', classUrl('/control'), {action: action}, function() { load(); });
  }

  $('liveClassPick').onchange = function() {
    var val = $('liveClassPick').value;
    if (val === '__new__') {
      $('liveClassPick').value = classId;
      openWizard('');
      return;
    }
    selectClass(val);
  };
  $('liveWeekPick').onchange = function() {
    weekTouched = true;
    paintWeekName();
    paintSteps();
    paintGuide();
  };

  function openWizard(id) {
    if (!online) {
      guideToStep1();
      return;
    }
    if (window.ThinkaWizard) {
      ThinkaWizard.open(id || '');
    }
  }

  // Create your first class (top bar): the form is right on Today's Class.
  $('liveNewClass').onclick = function() {
    if (!online) {
      guideToStep1();
      return;
    }
    switchTab('today');
    showNewForm(true);
  };
  $('liveAddClass').onclick = function() { openWizard(''); };
  // Classes & children: with no class open it asks "Which class?" in place.
  $('liveEditClass').onclick = function() {
    showPanel('liveRosterPanel');
    if (online && currentClass()) {
      openRoster();
    } else {
      paintPickers(false);
    }
  };
  // Every class card, chip and Add class button, on any tab.
  document.addEventListener('click', function(ev) {
    var card = ev.target && ev.target.closest && ev.target.closest('[data-class-id], [data-add-class]');
    if (!card || !document.getElementById('livePage').contains(card)) {
      return;
    }
    if (card.hasAttribute('data-class-id')) {
      selectClass(card.getAttribute('data-class-id'));
    } else if (card.getAttribute('data-add-class') === 'today') {
      showNewForm($('liveNewForm').hidden);
    } else {
      openWizard('');
    }
  });
  $('liveNewCreate').onclick = createClassHere;
  $('liveNewName').onkeydown = function(ev) {
    if (ev.key === 'Enter') createClassHere();
  };
  $('liveNewCancel').onclick = function() { showNewForm(false); };
  if ($('liveBackupNav')) {
    $('liveBackupNav').onclick = function() { showPanel('liveBackupPanel'); };
  }
  // Reset student progress has its own Settings section, so it is easy to find.
  $('liveProgressNav').onclick = function() { showPanel('liveProgressPanel'); };
  $('liveGamesNav').onclick = function() { showPanel('liveGamesPanel'); };
  $('liveResetBackup').onclick = function() { $('liveBackup').click(); };
  $('liveResetTile').onclick = function() {
    switchTab('settings', true);
    showPanel('liveProgressPanel');
  };
  // Today's Class → the roster in one tap.
  $('liveEditKids').onclick = function() {
    if (!needClass()) {
      switchTab('settings', true);
      showPanel('liveRosterPanel');
      openRoster();
    }
  };
  // Start Class not running: check again without reloading.
  if ($('liveEmptyAction')) {
    $('liveEmptyAction').onclick = function() { load(); };
  }
  Array.prototype.forEach.call(document.querySelectorAll('.live-tab'), function(tabBtn) {
    tabBtn.addEventListener('click', function() {
      switchTab(tabBtn.getAttribute('data-tab'));
    });
  });
  if ($('liveJoinBtn')) {
    $('liveJoinBtn').onclick = function(ev) {
      ev.stopPropagation();
      var pop = $('liveJoinPop');
      var show = pop.hidden;
      pop.hidden = !show;
      $('liveJoinBtn').setAttribute('aria-expanded', show ? 'true' : 'false');
      if (show) fetchJoinUrl();
    };
    document.addEventListener('click', function(ev) {
      var pop = $('liveJoinPop');
      if (pop && !pop.hidden && !pop.contains(ev.target) && ev.target !== $('liveJoinBtn')) {
        pop.hidden = true;
        $('liveJoinBtn').setAttribute('aria-expanded', 'false');
      }
    });
  }
  if ($('liveJoinCopy')) {
    $('liveJoinCopy').onclick = function() {
      var text = joinUrl || (location.origin + '/');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function() {
          note('liveJoinNote', 'Copied.');
        }, function() {
          note('liveJoinNote', text);
        });
      } else {
        note('liveJoinNote', text);
      }
    };
  }
  if ($('liveJoinPrint')) {
    $('liveJoinPrint').onclick = function() { window.print(); };
  }

  $('liveDrawerClose').onclick = function() {
    $('liveDrawer').hidden = true;
    $('liveDrawer').removeAttribute('data-student');
  };

  $('livePassAll').onclick = function() {
    if (needClass()) {
      return;
    }
    var on = !(lastReport && lastReport.passAll);
    request('POST', classUrl('/pass'), {all: on}, function() { load(); });
  };

  // Links that need a class: guide instead of opening a page with nothing on it.
  ['liveReports'].forEach(function(id) {
    $(id).addEventListener('click', function(event) {
      if (needClass()) {
        event.preventDefault();
      }
    });
  });

  /**
   * Open one panel in the work area (or none: the class view). Every panel
   * button carries data-panel, so aria-expanded always matches.
   */
  function showPanel(id) {
    openPanel = id || '';
    if (openPanel) {
      if (ACTIVITY_PANELS.indexOf(openPanel) !== -1 && activeTab !== 'activities') {
        switchTab('activities', true);
      } else if (SETTINGS_PANELS.indexOf(openPanel) !== -1 && activeTab !== 'settings') {
        switchTab('settings', true);
      }
    }
    PANELS.forEach(function(other) {
      var panel = $(other);
      if (panel) {
        panel.hidden = other !== openPanel;
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-panel]'), function(btn) {
      btn.setAttribute('aria-expanded', btn.getAttribute('data-panel') === openPanel ? 'true' : 'false');
    });
    if ($('liveActGrid')) {
      $('liveActGrid').hidden = ACTIVITY_PANELS.indexOf(openPanel) !== -1;
    }
    $('liveMonitor').hidden = !(online && currentClass());
    var updateBtn = $('liveUpdateBtn');
    if (updateBtn) {
      updateBtn.setAttribute('aria-expanded', openPanel === 'liveUpdateCard' ? 'true' : 'false');
    }
    if (openPanel !== 'liveDashPanel') {
      var frame = $('liveDashFrame');
      if (frame && frame.getAttribute('src')) {
        frame.removeAttribute('src');
      }
    }
    if (openPanel !== 'liveBotTourneyPanel') {
      var btFrame = $('liveBotTourneyFrame');
      if (btFrame && btFrame.getAttribute('src')) {
        btFrame.removeAttribute('src');
      }
    }
    if (openPanel !== 'liveRoboSoccerPanel') {
      var rsFrame = $('liveRoboSoccerFrame');
      if (rsFrame && rsFrame.getAttribute('src')) {
        rsFrame.removeAttribute('src');
      }
    }
  }

  function togglePanel(id, button) {
    var show = openPanel !== id;
    showPanel(show ? id : '');
    return show;
  }

  Array.prototype.forEach.call(document.querySelectorAll('.live-close'), function(btn) {
    btn.addEventListener('click', function() {
      var fromSettings = SETTINGS_PANELS.indexOf(openPanel) !== -1;
      showPanel('');
      if (fromSettings) {
        switchTab('today', true);
      }
    });
  });

  function paintTeams(students, teams) {
    var host = $('liveTeamsLanes');
    var lanes = (teams && teams.lanes) || [];
    var byId = {};
    (students || []).forEach(function(row) { byId[row.id] = row; });
    host.innerHTML = '';
    lanes.forEach(function(lane) {
      var box = document.createElement('div');
      box.className = 'live-team';
      box.innerHTML = '<strong></strong><ul></ul>';
      box.children[0].textContent = lane.name;
      (lane.members || []).forEach(function(id) {
        var li = document.createElement('li');
        li.textContent = (byId[id] && byId[id].displayName) || id;
        li.draggable = true;
        li.setAttribute('data-student', id);
        li.addEventListener('dragstart', function(event) {
          event.dataTransfer.setData('text/plain', id);
        });
        box.children[1].appendChild(li);
      });
      box.setAttribute('data-lane', lane.id);
      box.addEventListener('dragover', function(event) {
        event.preventDefault();
        box.classList.add('is-drop');
      });
      box.addEventListener('dragleave', function() {
        box.classList.remove('is-drop');
      });
      box.addEventListener('drop', function(event) {
        var sid = event.dataTransfer.getData('text/plain');
        var next;
        event.preventDefault();
        box.classList.remove('is-drop');
        if (!sid) return;
        next = lanes.map(function(row) {
          return {
            id: row.id,
            name: row.name,
            members: (row.members || []).filter(function(id) { return id !== sid; })
          };
        });
        next.forEach(function(row) {
          if (row.id === lane.id && row.members.indexOf(sid) === -1) {
            row.members.push(sid);
          }
        });
        request('POST', classUrl('/teams'), {
          lanes: next
        }, function() { loadTeams(); });
      });
      host.appendChild(box);
    });
  }

  function loadTeams() {
    if (!classId) return;
    request('GET', classUrl('/report'), null, function(st, report) {
      request('GET', classUrl('/teams'), null, function(st2, data) {
        paintTeams((report && report.students) || [], data && data.teams);
      });
    });
  }

  $('liveTeams').onclick = function() {
    if (needClass()) {
      return;
    }
    if (togglePanel('liveTeamsPanel', $('liveTeams'))) {
      loadTeams();
    }
  };
  $('liveTeamsAuto').onclick = function() {
    request('POST', classUrl('/teams'), {auto: true}, function() {
      loadTeams();
    });
  };

  function loadBoardNames() {
    request('GET', classUrl('/report'), null, function(st, report) {
      var host = $('liveBoardHide');
      host.innerHTML = '';
      ((report && report.students) || []).forEach(function(student) {
        if (Number(student.grade) < 7) return;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'live-btn live-btn--sm';
        btn.textContent = (student.boardsHidden ? 'Show ' : 'Hide ') + student.displayName;
        btn.onclick = function() {
          request('POST', classUrl('/boards'),
              student.boardsHidden ? {show: student.id} : {hide: student.id}, function() {
                loadBoardNames();
              });
        };
        host.appendChild(btn);
      });
    });
  }

  $('liveBoards').onclick = function() {
    if (needClass()) {
      return;
    }
    if (togglePanel('liveBoardsPanel', $('liveBoards'))) {
      loadBoardNames();
    }
  };
  Array.prototype.forEach.call(document.querySelectorAll('[data-board]'), function(btn) {
    btn.onclick = function() {
      request('POST', classUrl('/boards'), {
        mode: btn.getAttribute('data-board')
      }, function() { load(); });
    };
  });

  // -------------------------------------------------------------------
  // Week 8 Arcade Launch · Play-Swap (gr4-9-term1-plan.md §4 W8, §8.4).

  function paintArcade(view) {
    var swap = (view && view.playswap) || {};
    var carts = (view && view.carts) || [];
    $('liveSwapState').textContent = swap.on ? 'Play-Swap is on · round ' + (Number(swap.round) + 1) : 'Play-Swap is off';
    $('liveSwapState').className = 'live-swap-state' + (swap.on ? ' is-on' : '');
    $('liveSwapNext').disabled = !swap.on;
    $('liveSwapStop').disabled = !swap.on;
    $('liveSwapStart').disabled = !swap.on && swap.ready === false;
    var host = $('liveCarts');
    host.innerHTML = '';
    if (!carts.length) {
      host.textContent = 'No games launched yet. Children press Launch v1.0 at the end of Week 8.';
    }
    carts.forEach(function(cart) {
      var card = document.createElement('article');
      card.className = 'live-cart' + (cart.hidden ? ' is-hidden' : '');
      card.setAttribute('data-owner', cart.ownerId);
      card.innerHTML = '<div class="live-cart-shot"></div><strong></strong><span></span><span class="live-cart-stats"></span>' +
          '<ul class="live-cart-reports"></ul><button type="button" class="live-btn live-btn--sm live-cart-hide"></button>';
      var shot = card.children[0];
      if (cart.snapshot) {
        var img = document.createElement('img');
        img.src = cart.snapshot;
        img.alt = cart.title;
        shot.appendChild(img);
      } else {
        shot.textContent = cart.title;
      }
      card.children[1].textContent = cart.title;
      card.children[2].textContent = cart.displayName + ' · Grade ' + cart.grade + (cart.easy ? ' · easy' : '');
      card.children[3].textContent = 'Played ' + cart.plays + (cart.minis ? ' · ' + cart.minis + ' by Grades 1–3' : '') +
          ' · ' + (cart.reports || []).length + ' notes';
      (cart.reports || []).slice(-3).forEach(function(rep) {
        var li = document.createElement('li');
        li.textContent = rep.kind === 'bug' ? 'Bug: ' + rep.did + ' → ' + rep.got : 'Kind word: ' + rep.chip;
        if (rep.kind === 'bug' && !rep.helpful) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'live-btn live-btn--sm live-helpful';
          b.textContent = 'Helpful';
          b.onclick = function() {
            request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/arcade', {helpful: rep.id}, function() { loadArcade(); });
          };
          li.appendChild(b);
        } else if (rep.helpful) {
          li.className = 'is-helpful';
        }
        card.children[4].appendChild(li);
      });
      var hide = card.children[5];
      hide.textContent = cart.hidden ? 'Show in the Arcade' : 'Hide from the Arcade';
      hide.onclick = function() {
        request('POST', classUrl('/arcade'),
            cart.hidden ? {show: cart.ownerId} : {hide: cart.ownerId}, function() { loadArcade(); });
      };
      host.appendChild(card);
    });
    var waiting = (view && view.notLaunched) || [];
    $('liveNotLaunched').textContent = waiting.length ? 'Not launched yet: ' + waiting.join(', ') : '';
    var pairs = $('livePairs');
    pairs.innerHTML = '';
    ((view && view.pairs) || []).forEach(function(row) {
      var li = document.createElement('li');
      li.setAttribute('data-player', row.playerId);
      li.setAttribute('data-owner', row.ownerId || '');
      li.textContent = row.ownerId ? row.player + ' plays ' + row.title + ' (' + row.owner + ')' : row.player + ' waits for a classmate\'s game';
      pairs.appendChild(li);
    });
  }

  function loadArcade() {
    if (!classId) {
      return;
    }
    request('GET', classUrl('/arcade'), null, function(st, view) {
      if (view && view.ok) {
        paintArcade(view);
      }
    });
  }

  function swapAction(action) {
    if (needClass()) {
      return;
    }
    request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/playswap', {action: action}, function(status, data) {
      $('liveSwapNote').textContent = data && data.ok ? '' : ((data && data.error) || 'Could not change Play-Swap.');
      loadArcade();
    });
  }

  $('liveArcade').onclick = function() {
    if (needClass()) {
      return;
    }
    if (togglePanel('liveArcadePanel', $('liveArcade'))) {
      loadArcade();
    }
  };
  $('liveSwapStart').onclick = function() { swapAction('start'); };
  $('liveSwapNext').onclick = function() { swapAction('next'); };
  $('liveSwapStop').onclick = function() { swapAction('stop'); };
  setInterval(function() {
    if (!$('liveArcadePanel').hidden) {
      loadArcade();
    }
  }, 5000);

  $('liveStart').onclick = startToday;
  $('liveOpenActivity').onclick = openActivity;
  $('liveGuideOpen').onclick = openActivity;
  $('liveGuideStart').onclick = startToday;
  if ($('liveGuidePractice')) {
    $('liveGuidePractice').onclick = startPractice;
  }
  if ($('liveGuideWrapAsk')) {
    $('liveGuideWrapAsk').onclick = askWrap;
  }
  if ($('liveGuideEnd')) {
    $('liveGuideEnd').onclick = endLesson;
  }
  if ($('liveFullGuideBtn')) {
    $('liveFullGuideBtn').onclick = function() {
      fullGuideOpen = !fullGuideOpen;
      paintGuide();
    };
  }
  $('liveGuideBtn').onclick = function() {
    guideMode = guideShown(todayNow()) ? 'closed' : 'open';
    paintGuide();
  };
  $('liveGuideClose').onclick = function() {
    guideMode = guideMode === 'closed' ? 'open' : 'closed';
    paintGuide();
  };
  $('liveGuideAnswerBtn').onclick = function() {
    guideAnswerOpen = true;
    $('liveGuideWrapA').hidden = false;
    $('liveGuideAnswerBtn').setAttribute('aria-expanded', 'true');
    paintGuide();
  };
  setInterval(function() {
    var today = todayNow();
    var week = Number((today && today.week) || ($('liveWeekPick') || {}).value) || 1;
    var data = window.ThinkaTeachGuide ? ThinkaTeachGuide.forWeek(week, guideBand) : null;
    var stageId = currentStageId(today);
    if (data && data.stages) {
      paintStageTimer(today, data.stages[stageId]);
    }
  }, 1000);
  $('liveGuideBands').onclick = function(event) {
    var btn = event.target && event.target.closest && event.target.closest('[data-band]');
    if (!btn) {
      return;
    }
    guideBand = btn.getAttribute('data-band');
    guideBandTouched = true;
    endSummary = null;
    if ($('liveGuide')) {
      $('liveGuide').removeAttribute('data-guide');
    }
    paintGuide();
  };
  $('liveWalk').onclick = function() {
    openTab(walkHref());
  };
  $('liveOpenGames').onclick = function() {
    openTab('games.html?teacher=1');
  };
  $('livePause').onclick = function() {
    control(paused ? 'resume' : 'pause');
  };
  $('liveNext').onclick = function() { control('next'); };

  // -------------------------------------------------------------------
  // Step 1: Class & children, inline (was class.html).

  var kids = [];

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function note(id, text, isErr) {
    var el = $(id);
    if (el) {
      el.textContent = text || '';
      el.classList.toggle('is-err', !!isErr);
    }
  }

  function paintRosterHead() {
    var record = currentClass();
    if (!record) {
      return;
    }
    $('liveCode').textContent = record.code || String(record.id || '').replace(/^c_/, '').slice(0, 4).toUpperCase();
    if ($('liveRosterSummary')) {
      $('liveRosterSummary').textContent = (record.name || '') + ' · ' + (record.studentCount || 0) +
          ((record.studentCount || 0) === 1 ? ' child' : ' children');
    }
    if (document.activeElement !== $('liveClassName')) {
      $('liveClassName').value = record.name || '';
    }
    if (document.activeElement !== $('liveClassDay') && record.day) {
      $('liveClassDay').value = record.day;
    }
  }

  function gradeSelect(value) {
    var html = '<select class="live-kid-grade" aria-label="Grade">';
    var n;
    for (n = 1; n <= 9; n++) {
      html += '<option' + (n === Number(value) ? ' selected' : '') + '>' + n + '</option>';
    }
    return html + '</select>';
  }

  function paintKids() {
    var body = $('liveKidTable').querySelector('tbody');
    body.innerHTML = '';
    if (!kids.length) {
      body.innerHTML = '<tr><td colspan="4" class="live-empty">No children yet. Add a name and a grade above.</td></tr>';
    }
    kids.forEach(function(kid) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-kid', kid.id);
      tr.innerHTML = '<td><input class="live-kid-first" maxlength="24" autocomplete="off" aria-label="First name"></td>' +
          '<td><input class="live-kid-initial" maxlength="2" autocomplete="off" aria-label="Surname letter"></td>' +
          '<td>' + gradeSelect(kid.grade) + '</td>' +
          '<td class="live-kid-actions"><button type="button" class="tk-btn live-kid-save">Save</button>' +
          '<select class="live-kid-move" aria-label="Move to another class"><option value="">Move to…</option></select>' +
          '<button type="button" class="live-btn live-btn--quiet live-btn--sm live-kid-remove">Remove</button></td>';
      tr.querySelector('.live-kid-first').value = kid.firstName || '';
      tr.querySelector('.live-kid-initial').value = kid.surnameInitial || '';
      var move = tr.querySelector('.live-kid-move');
      classes.forEach(function(row) {
        if (row.id === classId) return;
        var opt = document.createElement('option');
        opt.value = row.id;
        opt.textContent = row.name;
        move.appendChild(opt);
      });
      move.hidden = classes.length < 2;
      tr.querySelector('.live-kid-save').onclick = function() {
        request('POST', '/class/api/students/' + encodeURIComponent(kid.id) + '/edit', {
          firstName: tr.querySelector('.live-kid-first').value,
          surnameInitial: tr.querySelector('.live-kid-initial').value,
          grade: tr.querySelector('.live-kid-grade').value
        }, function(status, data) {
          note('liveKidNote', data && data.ok ? 'Saved ' + data.student.displayName + '.' :
              ((data && data.error) || 'Could not save that child.'));
          loadKids();
          load();
        });
      };
      move.onchange = function() {
        if (!move.value) return;
        request('POST', '/class/api/students/' + encodeURIComponent(kid.id) + '/move', {classId: move.value}, function() {
          note('liveKidNote', 'Moved ' + kid.displayName + '.');
          loadKids();
          load();
        });
      };
      var remove = tr.querySelector('.live-kid-remove');
      remove.onclick = function() {
        if (remove.getAttribute('data-sure') !== '1') {
          // Two taps, no browser pop-up: the first tap asks.
          remove.setAttribute('data-sure', '1');
          remove.textContent = 'Tap again to remove';
          remove.classList.add('is-sure');
          return;
        }
        request('POST', '/class/api/students/' + encodeURIComponent(kid.id) + '/remove', {}, function() {
          note('liveKidNote', 'Removed ' + kid.displayName + '.');
          loadKids();
          load();
        });
      };
      body.appendChild(tr);
    });
  }

  function loadKids() {
    if (!classId) {
      kids = [];
      paintKids();
      return;
    }
    request('GET', classUrl('/students'), null, function(status, data) {
      kids = (data && data.students) || [];
      paintKids();
    });
  }

  function openRoster() {
    paintRosterHead();
    loadKids();
    request('GET', '/class/api/ping', null, function(status, data) {
      joinUrl = (data && data.join) || (location.origin + '/');
      paintJoinViews();
    });
  }

  $('liveClassSave').onclick = function() {
    if (needClass()) return;
    request('POST', '/class/api/classes/' + encodeURIComponent(classId), {
      name: $('liveClassName').value,
      day: $('liveClassDay').value
    }, function(status, data) {
      note('liveClassNote', data && data.ok ? 'Class saved.' : ((data && data.error) || 'Could not save the class.'));
      load();
    });
  };

  $('liveKidAdd').onclick = function() {
    if (needClass()) return;
    request('POST', classUrl('/students'), {
      firstName: $('liveKidFirst').value,
      surnameInitial: $('liveKidInitial').value,
      grade: $('liveKidGrade').value
    }, function(status, data) {
      if (!data || !data.ok) {
        note('liveKidNote', (data && data.error) || 'Could not add that child.');
        return;
      }
      note('liveKidNote', 'Added ' + data.student.displayName + '.');
      $('liveKidFirst').value = '';
      $('liveKidInitial').value = '';
      $('liveKidFirst').focus();
      loadKids();
      load();
    });
  };

  $('liveKidImport').onclick = function() {
    if (needClass()) return;
    var rows = window.ThinkaWizard ? ThinkaWizard.parseList($('liveKidPaste').value) : [];
    var i = 0;
    if (!rows.length) {
      note('liveKidNote', 'Paste one child on each line, with a grade.');
      return;
    }
    function next() {
      if (i >= rows.length) {
        note('liveKidNote', 'Added ' + rows.length + (rows.length === 1 ? ' child.' : ' children.'));
        $('liveKidPaste').value = '';
        loadKids();
        load();
        return;
      }
      request('POST', classUrl('/students'), rows[i++], next);
    }
    next();
  };

  function saveBlob(filename, text, type) {
    var blob = new Blob([text], {type: type});
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function getText(url, done) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function() {
      if (xhr.readyState === 4) {
        done(xhr.status, xhr.responseText);
      }
    };
    xhr.send(null);
  }

  $('liveExportCsv').onclick = function() {
    if (needClass()) return;
    getText('/class/api/export.csv?classId=' + encodeURIComponent(classId), function(status, text) {
      if (status === 200) saveBlob('thinka-progress.csv', text, 'text/csv');
    });
  };
  if ($('liveExportCsvAct')) {
    $('liveExportCsvAct').onclick = function() { $('liveExportCsv').click(); };
  }
  $('liveBackup').onclick = function() {
    getText('/class/api/backup', function(status, text) {
      if (status !== 200) return;
      saveBlob('thinka-class-backup.json', text, 'application/json');
      note('liveBackupNote', 'Backup downloaded. Copy it to a USB stick.');
    });
  };
  $('liveRestore').onchange = function(event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function() {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', '/class/api/restore', true);
      xhr.onreadystatechange = function() {
        var data = null;
        if (xhr.readyState !== 4) return;
        try { data = JSON.parse(xhr.responseText); } catch (e) { data = null; }
        note('liveBackupNote', data && data.ok ? 'Restored ' + data.classes + ' classes and ' + data.students + ' children.' :
            ((data && data.error) || 'Could not restore that file.'));
        load();
      };
      xhr.send(String(reader.result || ''));
      event.target.value = '';
    };
    reader.readAsText(file);
  };

  // -------------------------------------------------------------------
  // Step 2: Market Dash, inline. The race host runs in a frame here.

  $('liveDash').onclick = function() {
    if (needClass()) {
      return;
    }
    if (togglePanel('liveDashPanel', $('liveDash'))) {
      $('liveDashFrame').src = 'race.html?host=1&embed=1';
    }
  };

  if ($('liveMovie2Tier')) {
    var m2Sel = $('liveMovie2Tier');
    var m2Note = $('liveMovie2TierNote');
    try {
      m2Sel.value = window.localStorage.getItem('thinkaMovie2TierOverride') || '';
    } catch (e) {}
    m2Sel.onchange = function() {
      try {
        if (m2Sel.value) {
          window.localStorage.setItem('thinkaMovie2TierOverride', m2Sel.value);
          if (m2Note) m2Note.textContent = 'Movie 2.0 locked to Tier ' + m2Sel.value + ' on this laptop.';
        } else {
          window.localStorage.removeItem('thinkaMovie2TierOverride');
          if (m2Note) m2Note.textContent = 'Movie 2.0 set back to Auto (by grade).';
        }
      } catch (e) {}
    };
  }

  if ($('liveRoboSoccer')) {
    $('liveRoboSoccer').onclick = function() {
      if (togglePanel('liveRoboSoccerPanel', $('liveRoboSoccer'))) {
        var f = $('liveRoboSoccerFrame');
        if (f && (!f.src || f.src.indexOf('robosoccer.html') === -1)) {
          f.src = 'robosoccer.html?race=1';
        }
      }
    };
  }

  if ($('liveBotTourney')) {
    $('liveBotTourney').onclick = function() {
      if (togglePanel('liveBotTourneyPanel', 'liveRoboSoccerPanel', $('liveBotTourney'))) {
        // The class goes along so the tournament shows that class's bots only.
        $('liveBotTourneyFrame').src = 'pond-duck.html?tournament=1&embed=1' + (classId ? '&classId=' + encodeURIComponent(classId) : '');
      }
    };
  }

  // -------------------------------------------------------------------
  // Step 3: per-grade leaderboards, inline.

  var leaderGrade = 0;

  function paintLeaders(board) {
    var grades = (board && board.grades) || {};
    var tabs = $('liveLeaderTabs');
    var list = $('liveLeaderList');
    var present = Object.keys(grades).filter(function(g) { return (grades[g] || []).length; });
    if (!leaderGrade || !grades[leaderGrade] || !grades[leaderGrade].length) {
      leaderGrade = Number(present[0]) || 0;
    }
    tabs.innerHTML = '';
    var g;
    for (g = 1; g <= 9; g++) {
      var tab = document.createElement('button');
      var count = (grades[g] || []).length;
      tab.type = 'button';
      tab.className = 'live-btn live-btn--sm live-lb-tab' + (g === leaderGrade ? ' is-on' : '');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', g === leaderGrade ? 'true' : 'false');
      tab.setAttribute('data-grade', String(g));
      tab.disabled = !count;
      tab.textContent = 'Grade ' + g;
      tab.onclick = (function(grade) {
        return function() {
          leaderGrade = grade;
          paintLeaders(board);
        };
      })(g);
      tabs.appendChild(tab);
    }
    list.innerHTML = '';
    var rows = grades[leaderGrade] || [];
    if (!rows.length) {
      list.innerHTML = '<li class="live-empty">No points yet. Boards fill as children finish lessons and games.</li>';
    }
    var names = {};
    ((lastReport && lastReport.students) || []).forEach(function(st) { names[st.id] = st.displayName; });
    rows.forEach(function(row) {
      var li = document.createElement('li');
      li.className = 'live-lb-row';
      li.setAttribute('data-grade', String(row.grade));
      li.setAttribute('data-id', row.id);
      li.innerHTML = '<b></b><strong></strong><span></span>';
      li.children[0].textContent = '#' + row.rank;
      // The teacher sees every name; the projector rules stay on the projector.
      li.children[1].textContent = names[row.id] || row.name || 'Classmate';
      li.children[2].textContent = row.points + ' points · ' + (row.stars || 0) + ' stars · ' + (row.trophies || 0) + ' trophies';
      list.appendChild(li);
    });
  }

  function loadLeaders() {
    if (!classId) return;
    request('GET', '/class/api/leaderboard?classId=' + encodeURIComponent(classId), null, function(status, board) {
      paintLeaders(board || {});
    });
  }

  $('liveBoardLink').onclick = function() {
    if (needClass()) {
      return;
    }
    if (togglePanel('liveLeaderPanel', $('liveBoardLink'))) {
      loadLeaders();
    }
  };

  // Cue card: print just the cue card for today's week.
  $('liveCueLink').onclick = function() {
    var week = weekForTools();
    var data = window.ThinkaTeachGuide ? ThinkaTeachGuide.forWeek(week, guideBand) : null;
    fillPrintGuide(data);
    document.body.classList.add('is-print-cue');
    window.print();
    setTimeout(function() {
      document.body.classList.remove('is-print-cue');
    }, 500);
  };

  // -------------------------------------------------------------------
  // Teacher code & data. Clear data lives here only, behind the code.

  var TC = window.ThinkaTeacherCode;

  function paintCodeState() {
    var on = !!(window.ThinkaConfig && ThinkaConfig.isTeacherPasswordOn());
    $('liveCodeState').textContent = on ? 'The teacher code is on.' : 'The teacher code is off. Locked levels open with no code.';
    $('liveRemoveCode').hidden = !on;
  }

  $('liveSettings').onclick = function() {
    showPanel('liveSettingsPanel');
    paintCodeState();
  };

  $('liveSaveCode').onclick = function() {
    var a = TC.value($('liveNewCode')).trim();
    var b = TC.value($('liveNewCode2')).trim();
    if (!a || !b) {
      note('liveCodeNote', 'Type the new code in both boxes.');
      return;
    }
    if (a !== b) {
      note('liveCodeNote', 'Those two codes are not the same. Try again.');
      TC.clear($('liveNewCode2'));
      $('liveNewCode2').focus();
      return;
    }
    TC.ask({
      title: 'Change the teacher code',
      copy: 'Type the current teacher code first.',
      action: 'Change it',
      onOk: function() {
        ThinkaConfig.setTeacherPassword(a, function(ok) {
          if (ok) {
            syncServerCode({code: a});
          }
          TC.clear($('liveNewCode'));
          TC.clear($('liveNewCode2'));
          note('liveCodeNote', ok ? 'Saved. Use the new code from now on.' : 'Could not save the code in this browser.');
          paintCodeState();
        });
      }
    });
  };

  $('liveResetCode').onclick = function() {
    TC.ask({
      title: 'Reset the teacher code',
      copy: 'The code goes back to thinka. Type the current code first.',
      action: 'Reset',
      confirmOnly: true,
      onOk: function() {
        var reset = ThinkaConfig.resetTeacherPassword();
        if (reset) {
          syncServerCode({code: ThinkaConfig.TEACHER_PASSWORD || 'thinka'});
        }
        note('liveCodeNote', reset ? 'Reset. The teacher code is thinka again.' :
            'Could not reset the code in this browser.');
        paintCodeState();
      }
    });
  };

  $('liveRemoveCode').onclick = function() {
    TC.ask({
      title: 'Turn the teacher code off',
      copy: 'Locked levels and the dashboard will open with no code.',
      action: 'Turn it off',
      onOk: function() {
        var off = ThinkaConfig.removeTeacherPassword();
        if (off) {
          syncServerCode({off: true});
        }
        note('liveCodeNote', off ? 'The teacher code is off.' :
            'Could not change the code in this browser.');
        paintCodeState();
      }
    });
  };

  $('liveClearData').onclick = function() {
    TC.ask({
      title: 'Clear data on this laptop?',
      copy: 'Saved games, stars, scores and unlocks in this browser will be deleted. Type the teacher code to clear.',
      action: 'Clear data',
      confirmOnly: true,
      onOk: function() {
        var ok = window.ThinkaConfig && ThinkaConfig.clearStudentProgress();
        try {
          // The dashboard stays open in this tab.
          sessionStorage.setItem('thinkaTeacherDash', '1');
        } catch (e) {}
        note('liveClearNote', ok ? 'Done. Data on this laptop is cleared. The teacher code is unchanged.' :
            'Could not clear data in this browser.');
      }
    });
  };

  function clearThisBrowser() {
    var ok = !!(window.ThinkaConfig && ThinkaConfig.clearStudentProgress());
    try {
      // The dashboard stays open in this tab.
      sessionStorage.setItem('thinkaTeacherDash', '1');
    } catch (e) {}
    return ok;
  }

  function pingHub(done) {
    if (!serverHere()) {
      done(false);
      return;
    }
    request('GET', '/class/api/ping', null, function(status, data) {
      done(status === 200 && !!(data && data.ok));
    });
  }

  function postResetAll(code, done) {
    var xhr = new XMLHttpRequest();
    xhr.open('POST', '/class/api/progress/reset', true);
    xhr.timeout = 8000;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('X-Thinka-Teacher-Code', code || '');
    xhr.onreadystatechange = function() {
      var data = null;
      if (xhr.readyState !== 4) {
        return;
      }
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        data = null;
      }
      done(xhr.status, data);
    };
    xhr.onerror = function() { done(0, null); };
    xhr.ontimeout = function() { done(0, null); };
    xhr.send('{}');
  }

  $('liveResetAll').onclick = function() {
    TC.ask({
      title: 'Reset all student progress?',
      copy: 'Every student starts again from the beginning: saved games, stars, scores, lessons, rewards and unlocks are cleared for every child, and this laptop is cleared too. Student names, classes and the teacher code stay. Type the teacher code to reset.',
      action: 'Reset all progress',
      confirmOnly: true,
      onOk: function(code) {
        pingHub(function(hub) {
          if (!hub) {
            var local = clearThisBrowser();
            note('liveResetAllNote', local ?
                'Done. Student progress on this laptop is cleared. There is no class hub here, so other laptops keep their own saved progress. The teacher code is unchanged.' :
                'Could not clear data in this browser.');
            return;
          }
          postResetAll(code, function(status, data) {
            if (status === 200 && data && data.ok) {
              clearThisBrowser();
              try {
                localStorage.setItem('thinkaProgressResetAt', String(data.progressResetAt || 0));
              } catch (e) {}
              note('liveResetAllNote', 'Done. All student progress is reset. Student names, classes and the teacher code are unchanged. Signed-in laptops clear their saved progress the next time they connect.');
              return;
            }
            if (status === 403) {
              note('liveResetAllNote', 'Not that code for the class laptop. Nothing was reset.');
              return;
            }
            note('liveResetAllNote', 'Could not reset progress on the class laptop. Nothing was reset.');
          });
        });
      }
    });
  };

  // -------------------------------------------------------------------
  // Check for updates. serve.py answers /api/update/* (build/updater.py).
  // Status is read-only and offline-safe; installing runs on the teacher
  // laptop only, behind the teacher code checked by the server.

  var updateCode = '';     // typed at the gate in this page load (memory only)
  var updatePoll = 0;
  var updateStatus = null;
  var UPDATE_PHASES = {
    downloading: 'Downloading the update…',
    checking: 'Checking the update…',
    building: 'Building the games…',
    'backing-up': 'Saving a backup…',
    installing: 'Installing…',
    'rolling-back': 'Putting your games back…'
  };

  function serverHere() {
    return /^https?:$/.test(location.protocol);
  }

  function updateRequest(method, url, body, code, done) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.timeout = 8000;
    xhr.setRequestHeader('Content-Type', 'application/json');
    if (method !== 'GET') {
      xhr.setRequestHeader('X-Thinka-Update', '1');
      if (code != null) {
        xhr.setRequestHeader('X-Thinka-Teacher-Code', code);
      }
    }
    xhr.onreadystatechange = function() {
      var data = null;
      if (xhr.readyState !== 4) {
        return;
      }
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        data = null;
      }
      done(xhr.status, data);
    };
    xhr.ontimeout = function() { done(0, null); };
    xhr.onerror = function() { done(0, null); };
    xhr.send(body ? JSON.stringify(body) : null);
  }

  /** Keep the server's copy of the teacher code in step (loopback only). */
  function syncServerCode(body) {
    if (!serverHere()) {
      return;
    }
    updateRequest('POST', '/api/update/teacher-code', body, null, function() {});
  }

  function setUpdate(state, text, why) {
    var status = $('liveUpdateStatus');
    status.textContent = text;
    status.setAttribute('data-state', state);
    $('liveUpdateWhy').textContent = why || '';
    $('liveUpdateWhy').hidden = !why;
    $('liveUpdateCard').setAttribute('data-state', state);
  }

  function showUpdateButtons(opts) {
    $('liveUpdateCheck').hidden = !!opts.busy;
    $('liveUpdateInstall').hidden = !opts.install;
    $('liveUpdateReload').hidden = !opts.reload;
    $('liveUpdateBar').hidden = !opts.busy;
    $('liveUpdateCheck').disabled = !!opts.checking;
    if (!opts.install) {
      $('liveUpdateCodeRow').hidden = true;
    }
  }

  function paintVersion(st) {
    var cur = st && st.current;
    var text = 'Version: ';
    if (cur && cur.commit) {
      text += (cur.label ? cur.label + ' ' : '') + '(' + (cur.short || String(cur.commit).slice(0, 7)) + ')';
    } else {
      text += 'unknown';
    }
    $('liveUpdateVersion').textContent = text;
  }

  function paintUpdateBadge(st) {
    var ready = !!(st && st.updateAvailable);
    $('liveUpdateBtn').classList.toggle('has-update', ready);
    $('liveUpdateLabel').textContent = ready ? 'Update ready' : 'Check for updates';
    if ($('liveTabSettings')) $('liveTabSettings').classList.toggle('has-update', ready);
  }

  function paintUpdateStatus(st) {
    updateStatus = st;
    paintVersion(st);
    paintUpdateBadge(st);
    if (st.busy) {
      pollUpdate();
      return;
    }
    if (st.offline) {
      setUpdate('offline', 'No internet right now. Connect to Wi-Fi and try again.');
      showUpdateButtons({});
      return;
    }
    if (st.updateAvailable) {
      var latest = st.latest || {};
      setUpdate('ready', 'A new version is ready.', st.canInstall ?
          (latest.message ? 'New: ' + latest.message : '') : st.reason);
      showUpdateButtons({install: !!st.canInstall});
      return;
    }
    setUpdate('newest', 'You have the newest version.');
    showUpdateButtons({});
  }

  function checkUpdates(force, quiet) {
    if (!serverHere()) {
      setUpdate('offline', 'Double-click Start Class, then check for updates here.');
      showUpdateButtons({});
      return;
    }
    if (!quiet) {
      setUpdate('checking', 'Checking for updates…');
      showUpdateButtons({checking: true});
    }
    updateRequest('GET', '/api/update/status' + (force ? '?force=1' : ''), null, null, function(code, data) {
      if (code !== 200 || !data) {
        if (!quiet) {
          setUpdate('offline', 'Double-click Start Class, leave it open, then check again.');
          showUpdateButtons({});
        }
        return;
      }
      if (quiet && $('liveUpdateCard').hidden) {
        updateStatus = data;
        paintVersion(data);
        paintUpdateBadge(data);
        return;
      }
      paintUpdateStatus(data);
    });
  }

  function pollUpdate() {
    clearTimeout(updatePoll);
    updateRequest('GET', '/api/update/progress', null, null, function(code, data) {
      if (code !== 200 || !data) {
        // The server may be restarting; keep trying for a little while.
        updatePoll = setTimeout(pollUpdate, 1500);
        return;
      }
      var phase = data.phase;
      var result = data.result || {};
      if (phase === 'done') {
        $('liveUpdateFill').style.width = '100%';
        setUpdate('done', result.message || 'Update installed. Reload the page.');
        showUpdateButtons({reload: true});
        $('liveUpdateBtn').classList.remove('has-update');
        $('liveUpdateLabel').textContent = 'Check for updates';
        return;
      }
      if (phase === 'error') {
        setUpdate('error', 'The update did not install. Your games are unchanged.', result.error || '');
        showUpdateButtons({});
        return;
      }
      if (phase === 'idle') {
        showUpdateButtons({});
        return;
      }
      setUpdate('busy', UPDATE_PHASES[phase] || 'Installing…');
      showUpdateButtons({busy: true});
      $('liveUpdateFill').style.width = Math.max(4, Number(data.percent) || 0) + '%';
      updatePoll = setTimeout(pollUpdate, 700);
    });
  }

  function codeNeeded() {
    return !!(window.ThinkaConfig && ThinkaConfig.isTeacherPasswordOn());
  }

  function installUpdate() {
    var row = $('liveUpdateCodeRow');
    var box = $('liveUpdateCode');
    var code = updateCode;
    if (!row.hidden) {
      code = TC.value(box).trim();
    }
    if (codeNeeded() && !code) {
      // The masked, non-credential code box (never type="password").
      row.hidden = false;
      TC.mask(box);
      TC.clear(box);
      box.focus();
      setUpdate('ready', 'Type the teacher code, then press Install update.');
      return;
    }
    var commit = updateStatus && updateStatus.latest ? updateStatus.latest.commit : '';
    setUpdate('busy', 'Downloading the update…');
    showUpdateButtons({busy: true});
    $('liveUpdateFill').style.width = '4%';
    updateRequest('POST', '/api/update/apply', {commit: commit}, code || '', function(status, data) {
      if (status === 202) {
        updateCode = code;
        TC.clear(box);
        row.hidden = true;
        pollUpdate();
        return;
      }
      if (status === 403 && data && /code/i.test(data.error || '')) {
        updateCode = '';
        setUpdate('ready', 'Not that code. Try again.');
        showUpdateButtons({install: true});
        row.hidden = false;
        TC.mask(box);
        TC.clear(box);
        box.focus();
        return;
      }
      setUpdate('error', 'The update did not install. Your games are unchanged.',
          (data && data.error) || 'Double-click Start Class, leave it open, then try again.');
      showUpdateButtons({});
    });
  }

  function toggleUpdateCard(open) {
    var card = $('liveUpdateCard');
    if (open == null) {
      open = card.hidden;
    }
    // The card lives in the work area, so opening it swaps out the class
    // view (and any other panel) instead of covering the three steps.
    if (open) {
      showPanel('liveUpdateCard');
    } else if (openPanel === 'liveUpdateCard') {
      showPanel('');
    } else {
      card.hidden = true;
    }
    $('liveUpdateBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      if (updateStatus && !updateStatus.busy) {
        paintUpdateStatus(updateStatus);
      }
      checkUpdates(true);
    }
  }

  $('liveUpdateBtn').onclick = function() {
    toggleUpdateCard(true);
  };
  window.addEventListener('hashchange', function() {
    if (String(location.hash) === '#updates' && started) {
      toggleUpdateCard(true);
    }
  });
  if ($('liveUpdateClose')) {
    $('liveUpdateClose').onclick = function() {
      toggleUpdateCard(false);
      $('liveUpdateBtn').focus();
    };
  }
  $('liveUpdateCheck').onclick = function() {
    checkUpdates(true);
  };
  $('liveUpdateInstall').onclick = installUpdate;
  $('liveUpdateReload').onclick = function() {
    location.reload();
  };
  $('liveUpdateCode').addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      installUpdate();
    }
  });
  document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
      if ($('liveJoinPop') && !$('liveJoinPop').hidden) {
        $('liveJoinPop').hidden = true;
        $('liveJoinBtn').setAttribute('aria-expanded', 'false');
      } else if ($('liveDrawer') && !$('liveDrawer').hidden) {
        $('liveDrawer').hidden = true;
        $('liveDrawer').removeAttribute('data-student');
      }
    }
  });

  // -------------------------------------------------------------------
  // The teacher code gate.

  function unlocked() {
    try {
      return sessionStorage.getItem('thinkaTeacherDash') === '1';
    } catch (e) {
      return false;
    }
  }

  function needsGate() {
    return !!(window.ThinkaConfig && ThinkaConfig.isTeacherPasswordOn()) && !unlocked();
  }

  var started = false;

  function openDashboard() {
    $('liveGate').hidden = true;
    document.body.classList.remove('is-gated');
    if (started) {
      return;
    }
    started = true;
    paintSteps();
    load();
    setInterval(load, 5000);
    route();
    // A quiet look for updates: the header button says "Update ready".
    setTimeout(function() {
      checkUpdates(false, true);
    }, 1200);
  }

  function showGate() {
    var box = $('liveGateCode');
    document.body.classList.add('is-gated');
    $('liveGate').hidden = false;
    TC.mask(box);
    TC.clear(box);
    box.focus();
  }

  function tryGate() {
    var box = $('liveGateCode');
    if (!TC.check(TC.value(box))) {
      $('liveGateMsg').textContent = 'Not that code. Try again.';
      TC.clear(box);
      box.focus();
      return;
    }
    $('liveGateMsg').textContent = '';
    try {
      sessionStorage.setItem('thinkaTeacherDash', '1');
    } catch (e) {}
    // Kept in memory for this page only, so Install update needs no retyping.
    updateCode = TC.value(box);
    syncServerCode({code: updateCode});
    TC.clear(box);
    openDashboard();
  }

  $('liveGateGo').onclick = tryGate;
  $('liveGateCode').addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      tryGate();
    }
  });
  $('liveGateCode').addEventListener('input', function() {
    $('liveGateMsg').textContent = '';
  });
  $('liveLock').onclick = function() {
    try {
      sessionStorage.removeItem('thinkaTeacherDash');
    } catch (e) {}
    if (window.ThinkaConfig && ThinkaConfig.isTeacherPasswordOn()) {
      showPanel('');
      showGate();
    } else {
      location.href = 'index.html';
    }
  };

  /** Old pages land here with a hash: #roster, #settings, #reset, #cue, #dash. */
  function route() {
    var hash = String(location.hash || '').replace(/^#/, '');
    var wait = 0;
    function when(ready, fn) {
      if (ready() || wait > 40) {
        fn();
        return;
      }
      wait++;
      setTimeout(function() { when(ready, fn); }, 150);
    }
    if (hash === 'settings') {
      showPanel('liveSettingsPanel');
      paintCodeState();
    } else if (hash === 'reset') {
      showPanel('liveProgressPanel');
    } else if (hash === 'updates') {
      toggleUpdateCard(true);
    } else if (hash === 'roster' || hash === 'dash' || hash === 'cue') {
      when(function() { return loaded; }, function() {
        if (!online || !currentClass()) {
          if (hash === 'roster' && online && !classes.length) {
            openWizard('');
          }
          return;
        }
        if (hash === 'roster') {
          showPanel('liveRosterPanel');
          openRoster();
        } else if (hash === 'dash') {
          $('liveDash').click();
        } else {
          guideMode = 'open';
          paintGuide();
          var guide = $('liveGuide');
          if (guide) {
            guide.classList.add('is-attention');
          }
        }
      });
    }
  }

  // Hash route cue highlights cue card on Today's Class.

  window.ThinkaLive = {
    guideToStep1: guideToStep1,
    showPanel: showPanel,
    switchTab: switchTab,
    state: function() {
      return {classId: classId, online: online, loaded: loaded, classes: classes.length,
        tab: activeTab, panel: openPanel, swapReady: swapReady()};
    }
  };

  if (needsGate()) {
    showGate();
  } else {
    openDashboard();
  }
})();
