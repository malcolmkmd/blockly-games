/**
 * Teacher live board. Start Class serves this page.
 *
 * Three steps, top to bottom:
 *   1. Pick (or create) the class.
 *   2. Pick the week and Start Today's Lesson.
 *   3. Run the class: watch the lanes, give games passes, Play-Swap
 *      (Week 8), leaderboards and parent reports.
 * Nothing needs a class picked silently: a button that needs a class sends
 * the facilitator back to Step 1 with a visible note.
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
   * Send the facilitator to Step 1: scroll there, focus the next control,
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
    ['livePassAll', 'liveArcade', 'liveBoardLink', 'liveReports', 'liveTeams', 'liveBoards'].forEach(function(id) {
      var el = $(id);
      if (el) {
        el.setAttribute('aria-disabled', hasClass ? 'false' : 'true');
      }
    });
    $('liveMonitor').hidden = !hasClass;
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
    $('liveCueLink').href = 'facilitator.html?week=' + week;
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
    $('liveClass').textContent = (report['class'] && report['class'].name) || 'Facilitator';
    $('liveToday').textContent = today.week ? 'Today: Week ' + week + ' · ' + (lesson.concept || '') : 'Live board';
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
      host.innerHTML = '<p class="live-empty">No children in this class yet. Press Edit class in step 1 to add them.</p>';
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
        $('liveClass').textContent = 'Facilitator';
        $('liveToday').textContent = 'Live board';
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
      $('liveBoardLink').href = 'leaderboard.html?from=live&class=' + encodeURIComponent(classId);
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
    ['liveTeamsPanel', 'liveBoardsPanel', 'liveArcadePanel'].forEach(function(id) {
      $(id).hidden = true;
    });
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
      openWizard(classId);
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
  ['liveBoardLink', 'liveReports'].forEach(function(id) {
    $(id).addEventListener('click', function(event) {
      if (needClass()) {
        event.preventDefault();
      }
    });
  });

  function togglePanel(id, button) {
    var panel = $(id);
    var show = panel.hidden;
    ['liveTeamsPanel', 'liveBoardsPanel', 'liveArcadePanel'].forEach(function(other) {
      $(other).hidden = true;
    });
    ['liveTeams', 'liveBoards', 'liveArcade'].forEach(function(other) {
      $(other).setAttribute('aria-expanded', 'false');
    });
    panel.hidden = !show;
    button.setAttribute('aria-expanded', show ? 'true' : 'false');
    if (show && panel.scrollIntoView) {
      panel.scrollIntoView({block: 'nearest'});
    }
    return show;
  }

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
    request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/playswap', {action: action}, function() {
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

  window.ThinkaLive = {
    guideToStep1: guideToStep1,
    state: function() {
      return {classId: classId, online: online, loaded: loaded, classes: classes.length};
    }
  };

  paintSteps();
  load();
  setInterval(load, 5000);
})();
