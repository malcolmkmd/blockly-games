/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Tap your name. No pictures and no PINs.
 * Only runs when Start Class is serving the page.
 */
(function() {
  if (window.__thinkaSigninStarted) {
    return;
  }
  window.__thinkaSigninStarted = true;
  if (!window.ThinkaClass || !ThinkaClass.server) {
    return;
  }

  var HUES = ['#FF5A1F', '#3FA9F5', '#8B6CF6', '#1FA463', '#FFC233', '#FF6FA3', '#14B8A6', '#C9772B'];
  var classes = [];
  var currentClass = null;
  var students = [];
  var student = null;
  var root = null;

  function esc(text) {
    return String(text == null ? '' : text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
  }

  function hueFor(id) {
    var text = String(id || '');
    var hash = 0;
    var i;
    for (i = 0; i < text.length; i++) {
      hash = ((hash << 5) - hash) + text.charCodeAt(i);
      hash |= 0;
    }
    return HUES[Math.abs(hash) % HUES.length];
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
    xhr.onerror = function() {
      done(0, null);
    };
    xhr.send(body ? JSON.stringify(body) : null);
  }

  function ensureRoot() {
    root = document.getElementById('thinkaWho');
    if (root) {
      return root;
    }
    root = document.createElement('div');
    root.id = 'thinkaWho';
    document.body.appendChild(root);
    return root;
  }

  function showChip() {
    var session = ThinkaClass.session;
    var host = document.querySelector('.thinka-bar-tools') || document.querySelector('.thinka-bar') ||
        document.querySelector('.hub-top') || document.querySelector('.xp-bar');
    var bar = document.getElementById('thinkaStudentBar');
    document.documentElement.classList.remove('thinka-maybe-gate');
    if (!session) {
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'thinkaStudentBar';
      bar.className = 'who-bar';
      if (host) {
        host.appendChild(bar);
      } else {
        document.body.appendChild(bar);
      }
    }
    bar.innerHTML = '<span class="who-bar-name"></span>' +
        (Number(session.grade) >= 7 ?
          '<label class="who-show"><input type="checkbox" id="thinkaShowName"> Show my name on class boards</label>' : '') +
        '<button type="button" class="tk-btn who-done" id="thinkaDone">I\'m done</button>';
    bar.querySelector('.who-bar-name').textContent = session.displayName || session.firstName || '';
    document.getElementById('thinkaDone').addEventListener('click', function() {
      if (ThinkaClass.finishAndSignOut) {
        ThinkaClass.finishAndSignOut();
      } else {
        ThinkaClass.signOut();
      }
    });
    var show = document.getElementById('thinkaShowName');
    if (show) {
      try {
        show.checked = localStorage.getItem('thinkaPref_showName') === '1';
      } catch (e) {}
      show.onchange = function() {
        try {
          localStorage.setItem('thinkaPref_showName', show.checked ? '1' : '0');
        } catch (err) {}
      };
    }
  }

  function paint() {
    var html = '';
    var i;
    var person;
    var letters = {};
    ensureRoot();
    root.hidden = false;
    if (!classes.length && !currentClass) {
      if (window.ThinkaWizard) {
        root.innerHTML = '';
        root.hidden = true;
        return;
      }
      root.innerHTML = '<div class="who-top"><a class="who-logo" href="index.html">thinka<i>.</i></a></div>' +
          '<div class="who-empty"><strong>Ask your Teacher</strong>Your class is not on this laptop yet.</div>';
      return;
    }
    html = '<div class="who-top"><a class="who-logo" href="index.html">thinka<i>.</i></a>';
    if (window.ThinkaBot) {
      html += '<div class="who-bot">' + ThinkaBot.svg('whoBot', student ? 'wave' : 'idle') + '</div>';
    }
    if (currentClass) {
      html += '<button type="button" class="tk-btn who-back" id="whoBack">Back</button>';
    }
    html += '</div>';
    if (!currentClass) {
      html += '<h1 class="who-title">Your class</h1><div class="who-grid" id="whoClasses">';
      classes.forEach(function(record) {
        html += '<button type="button" class="who-tile" data-class="' + esc(record.id) + '">' +
            '<span class="who-grade">' + esc(record.grade) + '</span>' +
            esc(record.name) + '</button>';
      });
      html += '</div>';
    } else if (!student) {
      html += '<h1 class="who-title">Tap your name</h1><div class="who-names">';
      html += '<div class="who-grid" id="whoNames">';
      students.forEach(function(row) {
        letters[(row.firstName || 'A').charAt(0).toUpperCase()] = true;
        html += '<button type="button" class="who-tile who-name" data-student="' + esc(row.id) + '">' +
            '<span class="who-chip" style="background:' + hueFor(row.id) + '">' +
            esc((row.firstName || '?').charAt(0).toUpperCase()) + '</span>' +
            '<span class="who-first">' + esc(row.firstName) + '</span>' +
            (row.surnameInitial ? '<small>' + esc(row.surnameInitial) + '</small>' : '') +
            (row.signedIn ? '<em class="who-busy">on another laptop</em>' : '') +
            '</button>';
      });
      html += '</div>';
      if (students.length > 24) {
        html += '<div class="who-rail" id="whoRail">';
        for (i = 65; i <= 90; i++) {
          html += '<button type="button" data-letter="' + String.fromCharCode(i) + '">' +
              String.fromCharCode(i) + '</button>';
        }
        html += '</div>';
      }
      html += '</div>';
      if (!students.length) {
        html += '<p class="who-empty">No names yet.</p>';
      }
    } else {
      html += '<div class="who-confirm tk-card">' +
          '<h1 class="who-title">Hi, ' + esc(student.firstName) + '! Is this you?</h1>' +
          '<div class="who-actions">' +
            '<button type="button" class="tk-btn tk-btn--go" id="whoYes">Yes, that\'s me</button>' +
            '<button type="button" class="tk-btn" id="whoNo">No</button>' +
          '</div></div>';
    }
    root.innerHTML = html;
    bind();
  }

  function bind() {
    var back = document.getElementById('whoBack');
    if (back) {
      back.addEventListener('click', function() {
        if (student) {
          student = null;
          paint();
          return;
        }
        currentClass = null;
        paint();
      });
    }
    root.querySelectorAll('[data-class]').forEach(function(button) {
      button.addEventListener('click', function() {
        openClass(button.getAttribute('data-class'));
      });
    });
    root.querySelectorAll('[data-student]').forEach(function(button) {
      button.addEventListener('click', function() {
        chooseStudent(button.getAttribute('data-student'));
      });
    });
    var yes = document.getElementById('whoYes');
    if (yes) {
      yes.addEventListener('click', submitTap);
    }
    var no = document.getElementById('whoNo');
    if (no) {
      no.addEventListener('click', function() {
        student = null;
        paint();
      });
    }
    root.querySelectorAll('[data-letter]').forEach(function(button) {
      button.addEventListener('click', function() {
        var letter = button.getAttribute('data-letter');
        var tile = root.querySelector('.who-first');
        var nodes = root.querySelectorAll('.who-name');
        var i;
        for (i = 0; i < nodes.length; i++) {
          var name = (nodes[i].querySelector('.who-first') || {}).textContent || '';
          if (name.charAt(0).toUpperCase() === letter) {
            nodes[i].scrollIntoView({block: 'nearest'});
            break;
          }
        }
        if (tile) {
          tile = tile;
        }
      });
    });
  }

  function openClass(id) {
    var i;
    for (i = 0; i < classes.length; i++) {
      if (classes[i].id === id) {
        currentClass = classes[i];
      }
    }
    request('GET', '/class/api/classes/' + encodeURIComponent(id) + '/students', null, function(status, data) {
      students = data && data.students ? data.students : [];
      student = null;
      paint();
    });
  }

  function chooseStudent(id) {
    var i;
    student = null;
    for (i = 0; i < students.length; i++) {
      if (students[i].id === id) {
        student = students[i];
      }
    }
    paint();
  }

  function submitTap() {
    if (!student || !currentClass) {
      return;
    }
    var deviceId = '';
    try {
      deviceId = localStorage.getItem('thinkaDeviceId') || '';
      if (!deviceId) {
        deviceId = 'd_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem('thinkaDeviceId', deviceId);
      }
    } catch (e) {
      deviceId = '';
    }
    request('POST', '/class/api/signin', {
      classId: currentClass.id,
      studentId: student.id,
      deviceId: deviceId
    }, function(status, data) {
      if (!data || !data.ok) {
        paint();
        return;
      }
      try {
        localStorage.setItem('thinkaStudentSession', JSON.stringify({
          token: data.token,
          studentId: data.student.id,
          classId: data.student.classId,
          className: data.student.className,
          grade: data.student.grade,
          displayName: data.student.displayName,
          firstName: data.student.firstName
        }));
      } catch (e) {
        return;
      }
      location.reload();
    });
  }

  function loadClasses() {
    request('GET', '/class/api/classes', null, function(status, data) {
      classes = data && data.classes ? data.classes : [];
      if (classes.length === 1) {
        openClass(classes[0].id);
        return;
      }
      paint();
    });
  }

  function teacherHubOpen() {
    try {
      if (sessionStorage.getItem('thinkaTeacherHub') === '1') {
        return true;
      }
      // Teacher view on the lessons list (teacher code) previews lessons
      // without a child signing in. Lesson pages only.
      return sessionStorage.getItem('thinkaTeacherPreview') === '1' &&
          /(^|\/)(lessons|lesson-play)\.html$/.test(location.pathname || '');
    } catch (e) {
      return false;
    }
  }

  function start() {
    if (ThinkaClass.session) {
      showChip();
      return;
    }
    if (teacherHubOpen()) {
      document.documentElement.classList.remove('thinka-maybe-gate');
      return;
    }
    loadClasses();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
