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
        card.innerHTML = '<strong></strong><span></span><span></span><span class="live-badges"></span><span class="live-dup" hidden></span>';
        card.children[0].textContent = student.displayName;
        card.children[1].textContent = live.label || row[0];
        card.children[2].textContent = (student.grade ? 'Gr ' + student.grade + ' · ' : '') +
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
        if (student.duplicate) {
          var count = (student.sessions || []).length || 2;
          card.classList.add('is-dup');
          card.children[4].hidden = false;
          card.children[4].textContent = 'On ' + count + ' laptops';
        }
        card.addEventListener('click', function() {
          openDrawer(student);
        });
        section.querySelector('.live-grid').appendChild(card);
      });
      host.appendChild(section);
    });
  }

  function openDrawer(student) {
    var drawer = $('liveDrawer');
    var sessions = student.sessions || [];
    if (!drawer) {
      return;
    }
    drawer.hidden = false;
    $('liveDrawerTitle').textContent = student.displayName || 'Child';
    $('liveDrawerNote').textContent = student.duplicate ?
        'This child is signed in on two laptops. End the other session if that was a mistake.' :
        'One laptop is signed in.';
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
  }

  function classGradeLabel(row) {
    var grades = (row && row.grades) || [];
    var min;
    var max;
    if (!grades.length) {
      return 'Gr ' + ((row && row.grade) || '');
    }
    min = Math.min.apply(null, grades);
    max = Math.max.apply(null, grades);
    return min === max ? 'Gr ' + min : 'Gr ' + min + '–' + max;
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
      opt.textContent = row.name + ' · ' + classGradeLabel(row);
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
      var proj = $('liveProjector');
      if (proj && classId) {
        proj.href = 'projector.html?class=' + encodeURIComponent(classId);
      }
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
      paused: false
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

  if ($('liveDrawerClose')) {
    $('liveDrawerClose').onclick = function() {
      $('liveDrawer').hidden = true;
    };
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
        request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/teams', {
          lanes: next
        }, function() { loadTeams(); });
      });
      host.appendChild(box);
    });
  }

  function loadTeams() {
    if (!classId) return;
    request('GET', '/class/api/classes/' + encodeURIComponent(classId) + '/report', null, function(st, report) {
      request('GET', '/class/api/classes/' + encodeURIComponent(classId) + '/teams', null, function(st2, data) {
        paintTeams((report && report.students) || [], data && data.teams);
      });
    });
  }

  if ($('liveTeams')) {
    $('liveTeams').onclick = function() {
      $('liveTeamsPanel').hidden = !$('liveTeamsPanel').hidden;
      $('liveBoardsPanel').hidden = true;
      loadTeams();
    };
  }
  if ($('liveTeamsAuto')) {
    $('liveTeamsAuto').onclick = function() {
      request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/teams', {auto: true}, function() {
        loadTeams();
      });
    };
  }
  if ($('liveBoards')) {
    $('liveBoards').onclick = function() {
      $('liveBoardsPanel').hidden = !$('liveBoardsPanel').hidden;
      $('liveTeamsPanel').hidden = true;
      request('GET', '/class/api/classes/' + encodeURIComponent(classId) + '/report', null, function(st, report) {
        var host = $('liveBoardHide');
        host.innerHTML = '';
        ((report && report.students) || []).forEach(function(student) {
          if (Number(student.grade) < 7) return;
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tk-btn';
          btn.textContent = (student.boardsHidden ? 'Show ' : 'Hide ') + student.displayName;
          btn.onclick = function() {
            request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/boards',
                student.boardsHidden ? {show: student.id} : {hide: student.id}, function() {
                  load();
                });
          };
          host.appendChild(btn);
        });
      });
    };
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-board]'), function(btn) {
    btn.onclick = function() {
      request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/boards', {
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
      card.children[2].textContent = cart.displayName + ' · Gr ' + cart.grade + (cart.easy ? ' · easy' : '');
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
        request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/arcade',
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
    request('GET', '/class/api/classes/' + encodeURIComponent(classId) + '/arcade', null, function(st, view) {
      if (view && view.ok) {
        paintArcade(view);
      }
    });
  }

  function swapAction(action) {
    request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/playswap', {action: action}, function() {
      loadArcade();
    });
  }

  if ($('liveArcade')) {
    $('liveArcade').onclick = function() {
      $('liveArcadePanel').hidden = !$('liveArcadePanel').hidden;
      $('liveTeamsPanel').hidden = true;
      $('liveBoardsPanel').hidden = true;
      loadArcade();
    };
    $('liveSwapStart').onclick = function() { swapAction('start'); };
    $('liveSwapNext').onclick = function() { swapAction('next'); };
    $('liveSwapStop').onclick = function() { swapAction('stop'); };
    setInterval(function() {
      if (!$('liveArcadePanel').hidden) {
        loadArcade();
      }
    }, 5000);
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
