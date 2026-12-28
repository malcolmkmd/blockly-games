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
 * 1366x768. A button that needs a class sends the teacher back to Step 1
 * with a visible note. The page opens behind the teacher code (a div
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
  var PANELS = ['liveRosterPanel', 'liveDashPanel', 'liveBotTourneyPanel', 'liveRoboSoccerPanel', 'liveLeaderPanel', 'liveTeamsPanel',
    'liveBoardsPanel', 'liveArcadePanel', 'liveSettingsPanel',
    'liveUpdateCard'];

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
  function guideToStep1(text) {
    var step = $('liveStep1');
    var alert = $('liveStepAlert');
    if (!step) {
      return;
    }
    step.classList.remove('is-attention');
    // Restart the outline pulse.
    void step.offsetWidth;
    step.classList.add('is-attention');
    if (alert) {
      alert.textContent = text || (online ?
          (classes.length ? 'Pick a class first. Then press Start.' : 'Create a class first. It takes one minute.') :
          'Double-click Start Class first, then open this page again.');
    }
    if (step.scrollIntoView) {
      step.scrollIntoView({block: 'nearest'});
    }
    var target = classes.length ? $('liveClassPick') : $('liveNewClass');
    if (!online || !target || target.hidden) {
      target = step;
    }
    target.focus();
    clearTimeout(alertTimer);
    alertTimer = setTimeout(function() {
      step.classList.remove('is-attention');
    }, 2400);
  }

  function needClass(text) {
    if (online && classId && currentClass()) {
      return false;
    }
    guideToStep1(text);
    return true;
  }

  function setStepState(step, state) {
    var el = $(step);
    if (!el) {
      return;
    }
    el.classList.toggle('is-done', state === 'done');
    el.classList.toggle('is-now', state === 'now');
    el.classList.toggle('is-waiting', state === 'waiting');
  }

  function paintSteps() {
    var record = currentClass();
    var today = (lastReport && lastReport['class'] && lastReport['class'].today) ||
        (record && record.today) || null;
    var started = !!(today && today.week);
    var hasClass = online && !!record;
    var pick = $('liveClassPick');
    $('liveNewClass').hidden = !online || classes.length > 0;
    $('liveAddClass').hidden = !online || !classes.length;
    $('liveEditClass').hidden = !hasClass;
    if (pick) {
      pick.hidden = !classes.length;
    }
    $('liveStep1Note').textContent = !online ? 'Start Class is not running on this laptop.' :
        (classes.length ? (record ? (record.studentCount || 0) +
          ((record.studentCount || 0) === 1 ? ' child' : ' children') + ' · ' + classGradeLabel(record) : 'Choose today\'s class.') :
          'No class yet. Add the class and the children first.');
    setStepState('liveStep1', hasClass ? 'done' : 'now');
    setStepState('liveStep2', !hasClass ? 'waiting' : (started && !weekChanged(today) ? 'done' : 'now'));
    setStepState('liveStep3', !hasClass ? 'waiting' : (started ? 'now' : ''));
    var start = $('liveStart');
    start.setAttribute('aria-disabled', hasClass ? 'false' : 'true');
    start.hidden = hasClass && started && !weekChanged(today);
    $('liveRunning').hidden = !(hasClass && started);
    $('liveStep2Note').textContent = !hasClass ? 'Do step 1 first.' :
        (started ? 'Running now: Week ' + today.week + ' · ' + partName(today.part) +
          (today.paused ? ' · paused' : '') : 'Pick the week, then press Start.');
    if (hasClass) {
      // A class is picked: the Step 1 note has done its job.
      $('liveStepAlert').textContent = '';
      $('liveStep1').classList.remove('is-attention');
    }
    $('liveStep3Note').textContent = !hasClass ? 'Do step 1 first.' :
        'Walk over to anyone marked Needs help. Tap a child for a pass.';
    ['livePassAll', 'liveArcade', 'liveBoardLink', 'liveReports', 'liveTeams', 'liveBoards', 'liveDash'].forEach(function(id) {
      var el = $(id);
      if (el) {
        el.setAttribute('aria-disabled', hasClass ? 'false' : 'true');
      }
    });
    paintSwapButton();
    paintWeeks();
    $('liveMonitor').hidden = !hasClass || !!openPanel;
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
        opt.textContent = 'Week ' + lesson.week + ' · ' + lesson.concept;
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
      return;
    }
    var week = record.today && record.today.week;
    if (!week) {
      week = window.ThinkaTerm ? ThinkaTerm.suggestedWeek(record.taught || {}, new Date()) : 1;
    }
    pick.value = String(week);
  }

  // -------------------------------------------------------------------
  // Lessons open to students. One click per week. Week 1 is always open.
  // Saved in this browser (thinkaOpenWeeks, read by lessons.html, the hub
  // and lesson-play.html on a single laptop) and, with Start Class running,
  // on the picked class so every child's laptop follows within a poll.

  var pendingWeeks = null;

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
          (week === 1 ? ' aria-disabled="true" title="Week 1 is always open"' :
            ' title="' + (open ? 'Close' : 'Open') + ' Week ' + week + ' for students"') + '>' +
          '<b>Week ' + week + '</b><small>' + (open ? 'Open' : 'Closed') + '</small></button>';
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
    var lesson = lessonFor(week) || {};
    var list = $('cueList');
    var cues = lesson.cueCard || [];
    list.innerHTML = '';
    cues.forEach(function(item) {
      var li = document.createElement('li');
      li.innerHTML = '<strong></strong> <span></span>';
      li.children[0].textContent = item.label;
      li.children[1].textContent = item.text;
      list.appendChild(li);
    });
  }

  var OPEN_WORDS = {lesson: 'Lesson done', pass: 'Games pass', code: 'Teacher code'};

  function paint(report) {
    lastReport = report;
    var students = (report && report.students) || [];
    var today = (report && report['class'] && report['class'].today) || {};
    var week = Number(today.week) || Number(($('liveWeekPick') || {}).value) || 1;
    var lesson = lessonFor(week) || {concept: 'Knowing Your Computer', world: 'workshop'};
    var groups = {needs_help: [], working: [], bonus: [], done: [], away: []};
    var summary = (report && report.liveSummary) || {};
    $('liveClass').textContent = (report['class'] && report['class'].name) || 'Teacher Dashboard';
    $('liveToday').textContent = today.week ? 'Today: Week ' + week + ' · ' + (lesson.concept || '') : 'Teacher Dashboard';
    paused = !!today.paused;
    $('livePause').textContent = paused ? 'Resume' : 'Pause everyone';
    var all = !!(report && report.passAll);
    $('livePassAll').setAttribute('aria-pressed', all ? 'true' : 'false');
    $('livePassAll').textContent = all ? 'Games pass on · Undo' : 'Games pass for all';
    paintCue(week);
    $('livePills').innerHTML =
        '<span class="live-pill is-help">Needs help ' + (summary.needsHelp || 0) + '</span>' +
        '<span class="live-pill is-working">Working ' + (summary.working || 0) + '</span>' +
        '<span class="live-pill is-bonus">Bonus ' + (summary.bonus || 0) + '</span>' +
        '<span class="live-pill is-done">Done ' + (summary.done || 0) + '</span>' +
        '<span class="live-pill is-away">Not signed in ' + (summary.away || 0) + '</span>';
    students.forEach(function(student) {
      var status = (student.live && student.live.status) || 'away';
      if (!groups[status]) {
        status = 'away';
      }
      groups[status].push(student);
    });
    var order = [
      ['Needs help', 'help', groups.needs_help],
      ['Working', 'working', groups.working],
      ['Bonus', 'bonus', groups.bonus],
      ['Done', 'done', groups.done],
      ['Not signed in', 'away', groups.away]
    ];
    var host = $('liveLanes');
    host.innerHTML = '';
    if (!students.length) {
      host.innerHTML = '<p class="live-empty">No children in this class yet. Press Class &amp; children in step 1 to add them.</p>';
    }
    order.forEach(function(row) {
      if (!row[2].length) {
        return;
      }
      var section = document.createElement('section');
      section.className = 'live-lane';
      section.innerHTML = '<h2>' + row[0] + '</h2><div class="live-grid"></div>';
      row[2].forEach(function(student) {
        var card = document.createElement('button');
        var live = student.live || {};
        card.type = 'button';
        card.className = 'live-kid is-' + row[1];
        card.setAttribute('data-student', student.id);
        card.innerHTML = '<strong></strong><span></span><span></span><span class="live-badges"></span>' +
            '<span class="live-open" hidden></span><span class="live-dup" hidden></span>';
        card.children[0].textContent = student.displayName;
        card.children[1].textContent = live.label || row[0];
        card.children[2].textContent = (student.grade ? 'Grade ' + student.grade + (live.location ? ' · ' : '') : '') +
            (live.location || '');
        var badges = (student.rewards && student.rewards.badges) || [];
        badges.slice(0, 6).forEach(function(id) {
          var icon = document.createElement('i');
          icon.className = 'live-badge';
          icon.title = id.replace(/-/g, ' ');
          icon.setAttribute('aria-label', id.replace(/-/g, ' '));
          if (window.ThinkaRewards && ThinkaRewards.icon) {
            icon.innerHTML = ThinkaRewards.icon(id, true);
          }
          card.children[3].appendChild(icon);
        });
        if (student.hubOpen) {
          card.children[4].hidden = false;
          card.children[4].textContent = 'Games open · ' + (OPEN_WORDS[student.hubOpen] || 'Pass');
          card.classList.add('has-open');
        }
        if (student.duplicate) {
          var count = (student.sessions || []).length || 2;
          card.classList.add('is-dup');
          card.children[5].hidden = false;
          card.children[5].textContent = 'On ' + count + ' laptops';
        }
        card.addEventListener('click', function() {
          openDrawer(student);
        });
        section.querySelector('.live-grid').appendChild(card);
      });
      host.appendChild(section);
    });
    paintSteps();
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

  function paintDrawer(student) {
    var open = student.hubOpen;
    $('liveDrawerOpen').textContent = open ?
        'Games are open on this child\'s laptop (' + (OPEN_WORDS[open] || 'pass').toLowerCase() + ').' :
        'Games stay locked until this week\'s lesson is done.';
    var pass = $('liveDrawerPass');
    pass.hidden = open === 'lesson' || open === 'code' || (open === 'pass' && !student.hubPass);
    pass.textContent = student.hubPass ? 'Take back the games pass' : 'Give a games pass';
    pass.className = 'tk-btn' + (student.hubPass ? '' : ' tk-btn--go');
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
    drawer.hidden = false;
    drawer.setAttribute('data-student', student.id);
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
    if (!rows.length) {
      host.textContent = 'No firefly patterns yet.';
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
      paused: false
    }, function(status, data) {
      start.disabled = false;
      if (!data || !data.ok) {
        guideToStep1((data && data.error) || 'Could not start the lesson. Is Start Class still open?');
        return;
      }
      weekTouched = false;
      load();
    });
  }

  function control(action) {
    if (needClass()) {
      return;
    }
    request('POST', classUrl('/control'), {action: action}, function() { load(); });
  }

  $('liveClassPick').onchange = function() {
    classId = $('liveClassPick').value;
    weekTouched = false;
    try {
      sessionStorage.setItem('thinkaLiveClass', classId);
    } catch (err) {}
    showPanel('');
    $('liveDrawer').hidden = true;
    load();
  };
  $('liveWeekPick').onchange = function() {
    weekTouched = true;
    paintSteps();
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

  $('liveNewClass').onclick = function() { openWizard(''); };
  $('liveAddClass').onclick = function() { openWizard(''); };
  $('liveEditClass').onclick = function() {
    if (!needClass()) {
      togglePanel('liveRosterPanel', $('liveEditClass'));
    }
  };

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
    PANELS.forEach(function(other) {
      var panel = $(other);
      if (panel) {
        panel.hidden = other !== openPanel;
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-panel]'), function(btn) {
      btn.setAttribute('aria-expanded', btn.getAttribute('data-panel') === openPanel ? 'true' : 'false');
    });
    $('liveMonitor').hidden = !!openPanel || !(online && currentClass());
    var updateBtn = $('liveUpdateBtn');
    if (updateBtn) {
      updateBtn.setAttribute('aria-expanded', openPanel === 'liveUpdateCard' ? 'true' : 'false');
    }
    if (openPanel !== 'liveDashPanel') {
      // Leave the race page loaded only while its panel is open.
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
    if (openPanel && $(openPanel).scrollIntoView) {
      $(openPanel).scrollIntoView({block: 'nearest'});
    }
  }

  function togglePanel(id, button) {
    var show = openPanel !== id;
    showPanel(show ? id : '');
    return show;
  }

  Array.prototype.forEach.call(document.querySelectorAll('.live-close'), function(btn) {
    btn.addEventListener('click', function() { showPanel(''); });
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
        btn.className = 'tk-btn';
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
          '<ul class="live-cart-reports"></ul><button type="button" class="tk-btn live-cart-hide"></button>';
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
          b.className = 'tk-btn live-helpful';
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

  function note(id, text) {
    var el = $(id);
    if (el) {
      el.textContent = text || '';
    }
  }

  function paintRosterHead() {
    var record = currentClass();
    if (!record) {
      return;
    }
    $('liveCode').textContent = record.code || String(record.id || '').replace(/^c_/, '').slice(0, 4).toUpperCase();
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
          '<button type="button" class="tk-btn tk-btn--ghost live-kid-remove">Remove</button></td>';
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
      $('liveJoin').textContent = (data && data.join) || (location.origin + '/');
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
  $('liveBackup').onclick = function() {
    getText('/class/api/backup', function(status, text) {
      if (status !== 200) return;
      saveBlob('thinka-class-backup.json', text, 'application/json');
      note('liveClassNote', 'Backup downloaded. Copy it to a USB stick.');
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
        note('liveClassNote', data && data.ok ? 'Restored ' + data.classes + ' classes and ' + data.students + ' children.' :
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
        $('liveBotTourneyFrame').src = 'pond-duck.html?tournament=1&embed=1';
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
      tab.className = 'tk-btn live-lb-tab' + (g === leaderGrade ? ' is-on' : '');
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
    if (togglePanel('liveSettingsPanel', $('liveSettings'))) {
      paintCodeState();
    }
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
    $('liveUpdateBtn').textContent = ready ? 'Update ready' : 'Check for updates';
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
        $('liveUpdateBtn').textContent = 'Check for updates';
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
    toggleUpdateCard();
  };
  window.addEventListener('hashchange', function() {
    if (String(location.hash) === '#updates' && started) {
      toggleUpdateCard(true);
    }
  });
  $('liveUpdateClose').onclick = function() {
    toggleUpdateCard(false);
    $('liveUpdateBtn').focus();
  };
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
    if (event.key === 'Escape' && !$('liveUpdateCard').hidden) {
      toggleUpdateCard(false);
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

  /** Old pages land here with a hash: #roster, #settings, #cue, #dash. */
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
          var cue = $('cuePanel');
          if (cue) {
            cue.classList.add('is-attention');
          }
        }
      });
    }
  }

  // Roster opens fill themselves.
  $('liveEditClass').addEventListener('click', function() {
    if (openPanel === 'liveRosterPanel') {
      openRoster();
    }
  });

  window.ThinkaLive = {
    guideToStep1: guideToStep1,
    showPanel: showPanel,
    state: function() {
      return {classId: classId, online: online, loaded: loaded, classes: classes.length,
        panel: openPanel, swapReady: swapReady()};
    }
  };

  if (needsGate()) {
    showGate();
  } else {
    openDashboard();
  }
})();
