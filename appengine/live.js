/**
 * Teacher live board. Start Class serves this page.
 */
'use strict';

(function() {
  var classId = '';
  var paused = false;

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

  function lessonFor(week) {
    if (window.ThinkaLessons) {
      return ThinkaLessons.lessonByWeek(week);
    }
    return null;
  }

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

  function lane(title, status, rows) {
    var html = '<section class="live-lane"><h2>' + title + '</h2><div class="live-grid">';
    rows.forEach(function(student) {
      var live = student.live || {};
      html += '<article class="live-kid is-' + status + '"><strong></strong><span class="live-where"></span></article>';
    });
    html += '</div></section>';
    return html;
  }

  function paint(report) {
    var students = (report && report.students) || [];
    var today = (report && report['class'] && report['class'].today) || {};
    var week = Number(today.week) || 1;
    var lesson = lessonFor(week) || {concept: 'Knowing Your Computer', world: 'workshop'};
    var groups = {needs_help: [], working: [], bonus: [], done: [], away: []};
    var summary = (report && report.liveSummary) || {};
    $('liveClass').textContent = (report['class'] && report['class'].name) || 'Class';
    $('liveToday').textContent = 'Today: Week ' + week + ' · ' + (lesson.concept || '');
    $('livePart').textContent = (today.part || 'hook').replace(/^\w/, function(ch) {
      return ch.toUpperCase();
    });
    paused = !!today.paused;
    $('livePause').textContent = paused ? 'Resume' : 'Pause everyone';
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
    order.forEach(function(row) {
      var section = document.createElement('section');
      section.className = 'live-lane';
      section.innerHTML = '<h2>' + row[0] + '</h2><div class="live-grid"></div>';
      row[2].forEach(function(student) {
        var card = document.createElement('article');
        var live = student.live || {};
        card.className = 'live-kid is-' + row[1];
        card.innerHTML = '<strong></strong><span></span><span></span><span class="live-badges"></span>';
        card.children[0].textContent = student.displayName;
        card.children[1].textContent = live.label || row[0];
        card.children[2].textContent = live.location || '';
        var badges = (student.rewards && student.rewards.badges) || [];
        badges.slice(0, 6).forEach(function(id) {
          var icon = document.createElement('i');
          icon.className = 'live-badge';
          icon.title = id.replace(/-/g, ' ');
          icon.setAttribute('aria-label', id.replace(/-/g, ' '));
          card.children[3].appendChild(icon);
        });
        section.querySelector('.live-grid').appendChild(card);
      });
      host.appendChild(section);
    });
  }

  function fillPicker(classes) {
    var pick = $('liveClassPick');
    var saved = '';
    try {
      saved = sessionStorage.getItem('thinkaLiveClass') || '';
    } catch (err) {
      saved = '';
    }
    if (!pick) {
      return;
    }
    pick.innerHTML = '';
    classes.forEach(function(row) {
      var opt = document.createElement('option');
      opt.value = row.id;
      opt.textContent = row.name + ' · Gr ' + row.grade;
      pick.appendChild(opt);
    });
    if (saved && classes.some(function(row) { return row.id === saved; })) {
      classId = saved;
    } else if (!classId || !classes.some(function(row) { return row.id === classId; })) {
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
      var classes = (data && data.classes) || [];
      if (!status) {
        $('liveOffline').hidden = false;
        return;
      }
      $('liveOffline').hidden = true;
      if (!classes.length) {
        return;
      }
      fillPicker(classes);
      request('GET', '/class/api/classes/' + encodeURIComponent(classId) + '/report', null, function(st, report) {
        if (report) {
          paint(report);
        }
      });
      request('GET', '/class/api/patterns?classId=' + encodeURIComponent(classId), null, function(st, data) {
        paintPatterns((data && data.patterns) || []);
      });
    });
  }

  function startToday() {
    var week = 1;
    if (window.ThinkaTerm) {
      week = ThinkaTerm.suggestedWeek({}, new Date());
    }
    request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/today', {
      term: 1,
      week: week,
      part: 'hook',
      paused: true
    }, function() { load(); });
  }

  function control(action) {
    request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/control', {
      action: action
    }, function() { load(); });
  }

  if ($('liveClassPick')) {
    $('liveClassPick').onchange = function() {
      classId = $('liveClassPick').value;
      try {
        sessionStorage.setItem('thinkaLiveClass', classId);
      } catch (err) {}
      load();
    };
  }

  $('liveStart').onclick = startToday;
  $('livePause').onclick = function() {
    control(paused ? 'resume' : 'pause');
  };
  $('liveUnlock').onclick = function() { control('unlock'); };
  $('liveNext').onclick = function() { control('next'); };

  load();
  setInterval(load, 5000);
})();
