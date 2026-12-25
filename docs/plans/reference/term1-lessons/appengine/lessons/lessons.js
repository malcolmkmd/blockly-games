/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
(function() {
  var BANDS = ['foundation', 'intermediate', 'senior'];
  var WEEK_KEY = 'thinkaLessonWeek';

  function $(id) {
    return document.getElementById(id);
  }

  function resolvedBand() {
    if (window.ThinkaLessons) {
      return ThinkaLessons.resolveBand();
    }
    return {band: 'foundation', source: 'default'};
  }

  function progressKey(week, part) {
    if (window.ThinkaLessons) {
      return ThinkaLessons.progressKey(week, part);
    }
    return 'thinkaLesson_w' + week + '_' + part;
  }

  /**
   * A concept week's exercise is done once this band's levels in its Maze
   * unit are stored. Robot weeks have no track and are never marked.
   */
  function markExercise(lesson, band) {
    var info = lesson.bands && lesson.bands[band];
    var key;
    var i;
    if (!lesson.track || !info || !(info.levels >= 1)) {
      return;
    }
    key = progressKey(lesson.week, 'exercise');
    try {
      for (i = 1; i <= info.levels; i++) {
        if (!window.localStorage.getItem(lesson.track + i)) {
          return;
        }
      }
      if (window.localStorage.getItem(key) !== '1') {
        window.localStorage.setItem(key, '1');
      }
    } catch (err) {
      // Ignore storage failures. The page still lists the lesson.
    }
  }

  function flag(key) {
    try {
      return window.localStorage.getItem(key) === '1';
    } catch (err) {
      return false;
    }
  }

  function esc(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  }

  function partChips(parts) {
    var html = '<ul class="lesson-parts">';
    var i;
    for (i = 0; i < parts.length; i++) {
      html += '<li>' + parts[i].label + ' ' + parts[i].minutes + '</li>';
    }
    html += '</ul>';
    return html;
  }

  function renderSoon(list) {
    var html = '';
    var i;
    for (i = 0; i < list.length; i++) {
      var lesson = list[i];
      html += '<article class="lesson-card is-soon">' +
          '<div class="lesson-week"><h2>Week ' + lesson.week + '</h2>' +
          '<span class="lesson-badge">Coming soon</span></div>' +
          '<p>' + esc(lesson.concept) + '</p>' +
          partChips(lesson.parts) +
          '</article>';
    }
    $('lessonSoon').innerHTML = html;
  }

  function exerciseLink(href, lesson, band, levels) {
    if (window.ThinkaLessons) {
      return ThinkaLessons.exerciseUrl(href, lesson.week, band, levels);
    }
    return href;
  }

  function readWeek(ready) {
    var match = /[?&]week=(\d+)/.exec(window.location.search || '');
    var want = match ? Number(match[1]) : 0;
    var i;
    if (!want) {
      try {
        want = Number(window.localStorage.getItem(WEEK_KEY)) || 0;
      } catch (err) {
        want = 0;
      }
    }
    for (i = 0; i < ready.length; i++) {
      if (ready[i].week === want) {
        return ready[i];
      }
    }
    return ready[0];
  }

  function rememberWeek(week) {
    try {
      window.localStorage.setItem(WEEK_KEY, String(week));
    } catch (err) {
      // The page still shows the chosen week for this visit.
    }
  }

  function renderWeeks(ready, current, band, compact) {
    var html = '';
    var i;
    if (ready.length < 2) {
      $('lessonWeeks').innerHTML = '';
      return;
    }
    for (i = 0; i < ready.length; i++) {
      var lesson = ready[i];
      var done = lesson.track && flag(progressKey(lesson.week, 'exercise'));
      html += '<button type="button" class="week-pick' +
          (lesson.week === current.week ? ' is-on' : '') +
          (lesson.type === 'robot' ? ' is-robot' : '') +
          (done ? ' is-done' : '') +
          '" data-week="' + lesson.week + '" aria-pressed="' +
          (lesson.week === current.week ? 'true' : 'false') + '">' +
          '<b>' + lesson.week + '</b><small>' +
          (lesson.type === 'robot' ? 'Robot' : 'Code') + '</small></button>';
    }
    $('lessonWeeks').innerHTML = html;
    var picks = document.querySelectorAll('.week-pick');
    for (i = 0; i < picks.length; i++) {
      picks[i].addEventListener('click', function(ev) {
        var week = Number(ev.currentTarget.getAttribute('data-week'));
        var next = ThinkaLessons.lessonByWeek(week);
        if (!next) {
          return;
        }
        rememberWeek(week);
        $('teacherNotesPanel').hidden = true;
        renderWeeks(ready, next, band, compact);
        renderReady(next, currentBand || band, currentCompact || compact);
      });
    }
  }

  // The band last shown, so changing week keeps a band picked on this visit.
  var currentBand = '';
  var currentCompact = false;

  function bandControlHtml(lesson, band, compact) {
    var html;
    var i;
    if (compact) {
      html = '<label class="lesson-band-chip">Band <select id="bandSelect" aria-label="Age band">';
      for (i = 0; i < BANDS.length; i++) {
        var id = BANDS[i];
        var item = lesson.bands[id];
        if (!item) {
          continue;
        }
        html += '<option value="' + id + '"' + (id === band ? ' selected' : '') + '>' +
            item.label + '</option>';
      }
      return html + '</select></label>';
    }
    html = '<div class="lesson-bands" id="bandPicker">';
    for (i = 0; i < BANDS.length; i++) {
      var pick = BANDS[i];
      var choice = lesson.bands[pick];
      if (!choice) {
        continue;
      }
      html += '<button type="button" class="band-pick' + (pick === band ? ' is-on' : '') +
          '" data-band="' + pick + '">' + choice.label + '<small>' + choice.grades + '</small></button>';
    }
    return html + '</div>';
  }

  function conceptBody(lesson, band, info) {
    var exerciseHref = exerciseLink(info.exerciseHref, lesson, band, info.levels);
    var earlyHref = info.earlyPlain ? info.earlyHref :
        exerciseLink(info.earlyHref, lesson, band, info.levels);
    var status = '<div class="lesson-status">';
    var actions = '<div class="lesson-actions">';
    if (lesson.player) {
      status += '<span id="statusExplainer"' +
          (flag(progressKey(lesson.week, 'explainer')) ? ' class="is-on"' : '') + '>Explainer</span>';
      actions += '<a class="lesson-go" id="startExplainer" href="lesson-play.html?week=' +
          lesson.week + '&amp;band=' + band + '">Start</a>';
    }
    status += '<span id="statusExercise"' +
        (flag(progressKey(lesson.week, 'exercise')) ? ' class="is-on"' : '') + '>Exercise</span></div>';
    actions +=
        '<a class="lesson-go" id="startExercise" href="' + esc(exerciseHref) + '">Start exercise</a>' +
        '<a class="lesson-soft" id="startEarly" href="' + esc(earlyHref) + '">' +
            esc(info.earlyButton || 'Early finishers') + '</a>' +
        '<button type="button" class="lesson-soft" id="teacherNotes">Teacher notes</button>' +
        '</div>';
    var label = info.exerciseLabel;
    if (info.earlyPlain) {
      label += ' · then ' + info.earlyLabel;
    }
    return {
      status: status,
      actions: actions,
      foot: '<p class="lesson-note" id="exerciseLabel">' + esc(label) + '</p>' +
          '<p class="lesson-note" id="exerciseNote">' + esc(info.exerciseNote || '') + '</p>'
    };
  }

  function robotTask(kit, title, item) {
    return '<div class="lesson-task lesson-task--' + kit + '">' +
        '<p class="lesson-task-kit">' + title + '</p>' +
        '<h3>' + esc(item.name) + '</h3>' +
        '<p>' + esc(item.task) + '</p></div>';
  }

  function robotBody(info) {
    return {
      status: '',
      actions: '<div class="lesson-tasks" id="robotTasks">' +
          robotTask('novice', 'Novice Bot', info.novice) +
          robotTask('microbit', 'micro:bit', info.microbit) +
          '</div>' +
          '<div class="lesson-actions">' +
          '<button type="button" class="lesson-soft" id="teacherNotes">Teacher notes</button>' +
          '</div>',
      foot: '<p class="lesson-note" id="exerciseNote">In pairs. One kit per pair.</p>'
    };
  }

  function renderReady(lesson, band, compact) {
    var info = lesson.bands[band];
    var body;
    currentBand = band;
    currentCompact = !!compact;
    markExercise(lesson, band);
    body = lesson.type === 'robot' ? robotBody(info) : conceptBody(lesson, band, info);
    $('lessonReady').innerHTML =
        '<article class="lesson-card is-ready' + (lesson.type === 'robot' ? ' is-robot' : '') +
            '" id="week' + lesson.week + '">' +
          '<div class="lesson-week"><h2>Week ' + lesson.week + ' · ' + esc(lesson.concept) + '</h2>' +
          '<span class="lesson-badge">' + lesson.minutes + ' min</span></div>' +
          body.status +
          partChips(lesson.parts) +
          bandControlHtml(lesson, band, compact) +
          body.actions +
          body.foot +
        '</article>';
    if (compact) {
      $('bandSelect').addEventListener('change', function() {
        var next = $('bandSelect').value;
        if (window.ThinkaLessons) {
          ThinkaLessons.rememberBand(next);
        }
        renderReady(lesson, next, true);
      });
    } else {
      var picks = document.querySelectorAll('.band-pick');
      var i;
      for (i = 0; i < picks.length; i++) {
        picks[i].addEventListener('click', function(ev) {
          var next = ev.currentTarget.getAttribute('data-band');
          if (window.ThinkaLessons) {
            ThinkaLessons.rememberBand(next);
          }
          renderReady(lesson, next, true);
        });
      }
    }
    $('teacherNotes').addEventListener('click', function() {
      openNotes(lesson.teacherNotes || []);
    });
  }

  function showNotes(notes) {
    var list = $('notesList');
    list.innerHTML = '';
    var i;
    for (i = 0; i < notes.length; i++) {
      var li = document.createElement('li');
      li.textContent = notes[i];
      list.appendChild(li);
    }
    $('notesGate').hidden = true;
    list.hidden = false;
  }

  function openNotes(notes) {
    var panel = $('teacherNotesPanel');
    panel.hidden = false;
    if (!window.ThinkaConfig || !ThinkaConfig.isTeacherPasswordOn()) {
      showNotes(notes);
      return;
    }
    $('notesGate').hidden = false;
    $('notesList').hidden = true;
    $('notesGate').onsubmit = function(ev) {
      ev.preventDefault();
      var value = $('notesPassword').value;
      if (ThinkaConfig.checkTeacherPassword(value)) {
        $('notesError').textContent = '';
        showNotes(notes);
      } else {
        $('notesError').textContent = 'Try again';
      }
    };
  }

  function render() {
    var lessons = window.THINKA_LESSONS || [];
    var ready = [];
    var soon = [];
    var i;
    for (i = 0; i < lessons.length; i++) {
      if (lessons[i].ready) {
        ready.push(lessons[i]);
      } else {
        soon.push(lessons[i]);
      }
    }
    var resolved = resolvedBand();
    var compact = resolved.source !== 'default';
    for (i = 0; i < ready.length; i++) {
      markExercise(ready[i], resolved.band);
    }
    if (ready.length) {
      var current = readWeek(ready);
      renderWeeks(ready, current, resolved.band, compact);
      renderReady(current, resolved.band, compact);
    }
    renderSoon(soon);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render);
  } else {
    render();
  }
})();
