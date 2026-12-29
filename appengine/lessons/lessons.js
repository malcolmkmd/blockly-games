/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * The lessons list. Students only ever see the weeks their Teacher opened
 * (common/lesson_gate.js): no locked cards, no "coming soon", no padlocks.
 * Every open week has ONE primary button, Start lesson, which always starts
 * at the beginning of the lesson (Week 1: Knowing Your Computer, then the
 * Fix-it Bench), so nobody skips the learning part.
 *
 * Teacher view (teacher code, a masked text box, never type="password")
 * shows all eight weeks: "Open to students" or "Teacher preview" on each
 * card, a one-click Open / Close on a single laptop, and a link to the
 * Teacher Dashboard on the class hub.
 */
(function() {
  var BANDS = ['foundation', 'intermediate', 'senior'];
  var WEEKS = 8;

  function $(id) {
    return document.getElementById(id);
  }

  // Children know their grade, not the phase name: show "Grades 1–3" first.
  var GRADE_LABELS = {foundation: 'Grades 1–3', intermediate: 'Grades 4–6', senior: 'Grades 7–9'};

  function gradeLabel(id, info) {
    return GRADE_LABELS[id] || (info && info.label) || id;
  }

  function gate() {
    return window.ThinkaLessonGate || null;
  }

  function openWeeks() {
    return gate() ? gate().openWeeks() : [1];
  }

  function isOpen(week) {
    return openWeeks().indexOf(Number(week)) !== -1;
  }

  function teacherView() {
    return !!(gate() && gate().teacherPreview());
  }

  function resolvedBand() {
    if (window.ThinkaLessons) {
      return ThinkaLessons.resolveBand();
    }
    return {band: 'foundation', source: 'default'};
  }

  function levelsFor(band) {
    if (band === 'senior') {
      return 3;
    }
    if (band === 'intermediate') {
      return 2;
    }
    return 1;
  }

  function markExercise(band) {
    var need = levelsFor(band);
    var i;
    try {
      for (i = 1; i <= need; i++) {
        if (!window.localStorage.getItem('maze_g1_sequence' + i)) {
          return;
        }
      }
      if (window.localStorage.getItem('thinkaLesson_t1w5_exercise') !== '1' &&
          window.localStorage.getItem('thinkaLesson_w1_exercise') !== '1') {
        window.localStorage.setItem('thinkaLesson_t1w5_exercise', '1');
      }
    } catch (err) {
      // Ignore storage failures. The page still lists the lesson.
    }
  }

  function progressKey(week, part) {
    if (window.ThinkaLessons) {
      return ThinkaLessons.progressKey(week, part);
    }
    return 'thinkaLesson_t1w' + week + '_' + part;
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
      html += '<li>' + parts[i].label + ' ' + parts[i].minutes + ' min</li>';
    }
    html += '</ul>';
    return html;
  }

  function lessonHref(week, band) {
    return 'lesson-play.html?week=' + week + '&amp;band=' + band;
  }

  function statusChips(week, ids) {
    return '<div class="lesson-status">' +
        '<span' + (ids ? ' id="statusExplainer"' : '') + (flag(progressKey(week, 'explainer')) ? ' class="is-on"' : '') + '>Learn</span>' +
        '<span' + (ids ? ' id="statusExercise"' : '') + (flag(progressKey(week, 'exercise')) ? ' class="is-on"' : '') + '>Practise</span>' +
      '</div>';
  }

  /** Teacher view only: who can see this week, and a one-click change. */
  function teacherRow(week) {
    var open = isOpen(week);
    var hub = !!(window.ThinkaClass && ThinkaClass.server);
    var html = '<div class="lesson-teacher-row" data-teacher-week="' + week + '">' +
        (open ? '<span class="lesson-flag is-open">Open to students</span>' :
          '<span class="lesson-flag is-preview">Teacher preview</span>');
    if (week === 1) {
      html += '<span class="lesson-flag-note">Always open</span>';
    } else if (hub) {
      html += '<a class="lesson-flag-link" href="live.html">Change on Teacher Dashboard</a>';
    } else {
      html += '<button type="button" class="lesson-toggle" data-toggle-week="' + week + '" aria-pressed="' +
          (open ? 'true' : 'false') + '">' + (open ? 'Close' : 'Open to students') + '</button>';
    }
    return html + '</div>';
  }

  // The other weeks this child (or Teacher) can see, as small cards.
  function renderOthers(list, band, teacher) {
    var html = '';
    var i;
    for (i = 0; i < list.length; i++) {
      var lesson = list[i];
      if (!lesson.ready || !lesson.bands || !lesson.bands[band]) {
        continue;
      }
      html += '<article class="lesson-card is-ready is-week' + (teacher && !isOpen(lesson.week) ? ' is-preview' : '') +
          '" data-week="' + lesson.week + '">' +
          '<div class="lesson-week"><h2>Week ' + lesson.week + '</h2>' +
          '<span class="lesson-badge">' + lesson.minutes + ' min</span></div>' +
          '<p>' + esc(lesson.title || lesson.concept) + '</p>' +
          statusChips(lesson.week, false) +
          partChips(lesson.parts) +
          (teacher ? teacherRow(lesson.week) : '') +
          '<div class="lesson-actions">' +
            '<a class="lesson-go" data-start-week="' + lesson.week + '" href="' + lessonHref(lesson.week, band) + '">Start lesson</a>' +
          '</div>' +
        '</article>';
    }
    $('lessonSoon').innerHTML = html;
    $('lessonSoon').setAttribute('data-count', String(list.length));
  }

  function renderReady(lesson, band, compact, teacher) {
    var info = lesson.bands[band];
    var bandControl = '';
    var name;
    var child = window.ThinkaClass && ThinkaClass.session;
    if (child && !teacher) {
      // Grade lock: a signed-in child sees only their own grade's track.
      bandControl = '<p class="lesson-band-chip is-locked" id="bandLocked">My grade: Grade ' +
          (Number(child.grade) || '') + '</p>';
    } else if (compact) {
      bandControl = '<label class="lesson-band-chip">My grade <select id="bandSelect" aria-label="My grade">';
      for (name = 0; name < BANDS.length; name++) {
        var id = BANDS[name];
        var item = lesson.bands[id];
        if (!item) {
          continue;
        }
        bandControl += '<option value="' + id + '"' + (id === band ? ' selected' : '') + '>' +
            gradeLabel(id, item) + '</option>';
      }
      bandControl += '</select></label>';
    } else {
      bandControl = '<div class="lesson-bands" id="bandPicker" role="group" aria-label="My grade">';
      for (name = 0; name < BANDS.length; name++) {
        var pick = BANDS[name];
        var choice = lesson.bands[pick];
        if (!choice) {
          continue;
        }
        bandControl += '<button type="button" class="band-pick' + (pick === band ? ' is-on' : '') +
            '" data-band="' + pick + '" aria-pressed="' + (pick === band ? 'true' : 'false') + '">' +
            gradeLabel(pick, choice) + '<small>' + choice.label + '</small></button>';
      }
      bandControl += '</div>';
    }
    $('lessonReady').innerHTML =
        '<article class="lesson-card is-ready is-featured' + (teacher && !isOpen(lesson.week) ? ' is-preview' : '') +
          '" id="week1" data-week="' + lesson.week + '">' +
          '<div class="lesson-week"><h2>Week ' + lesson.week + ' · ' + esc(lesson.title || lesson.concept) + '</h2>' +
          '<span class="lesson-badge">' + lesson.minutes + ' min</span></div>' +
          statusChips(lesson.week, true) +
          partChips(lesson.parts) +
          (teacher ? teacherRow(lesson.week) : '') +
          bandControl +
          '<div class="lesson-actions">' +
            '<a class="lesson-go" id="startExplainer" data-start-week="' + lesson.week + '" href="' +
              lessonHref(lesson.week, band) + '">Start lesson</a>' +
            (teacher ? '<button type="button" class="lesson-soft lesson-notes-btn" id="teacherNotes">Teacher notes</button>' : '') +
          '</div>' +
          (lesson.week === 1 ? '<p class="lesson-note" id="exerciseLabel">Knowing Your Computer, then the Fix-it Bench</p>' :
            '<p class="lesson-note" id="exerciseLabel">' + esc(info.exerciseLabel || '') + '</p>') +
        '</article>';
    if (compact && $('bandSelect')) {
      $('bandSelect').addEventListener('change', function() {
        var next = $('bandSelect').value;
        if (window.ThinkaLessons) {
          ThinkaLessons.rememberBand(next);
        }
        render(next);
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
          render(next);
        });
      }
    }
    if ($('teacherNotes')) {
      $('teacherNotes').addEventListener('click', function() {
        openNotes(lesson.teacherNotes || []);
      });
    }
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
    if (teacherView() || !window.ThinkaConfig || !ThinkaConfig.isTeacherPasswordOn()) {
      showNotes(notes);
      return;
    }
    $('notesGate').hidden = false;
    $('notesList').hidden = true;
    var box = $('notesPassword');
    var TC = window.ThinkaTeacherCode;
    if (TC) {
      TC.mask(box);
    }
    function tryNotes(ev) {
      if (ev) {
        ev.preventDefault();
      }
      var value = TC ? TC.value(box) : box.value;
      if (ThinkaConfig.checkTeacherPassword(value)) {
        $('notesError').textContent = '';
        showNotes(notes);
      } else {
        $('notesError').textContent = 'Not that code. Try again.';
      }
      if (TC) {
        TC.clear(box);
      } else {
        box.value = '';
      }
    }
    // A div and a masked text box: browsers never offer to save the code.
    $('notesOpen').onclick = tryNotes;
    box.onkeydown = function(ev) {
      if (ev.key === 'Enter') {
        tryNotes(ev);
      }
    };
  }

  /** Teacher view banner: what students see right now. */
  function paintTeacherBar(teacher) {
    var bar = $('lessonTeacherBar');
    var btn = $('lessonTeacherBtn');
    var list = openWeeks();
    document.body.classList.toggle('is-teacher-view', teacher);
    if (btn) {
      // A signed-in child never gets Teacher view on their own laptop.
      btn.hidden = !!(window.ThinkaClass && ThinkaClass.session);
      btn.textContent = teacher ? 'Leave Teacher view' : 'Teacher view';
      btn.setAttribute('aria-pressed', teacher ? 'true' : 'false');
    }
    if (!bar) {
      return;
    }
    bar.hidden = !teacher;
    if (teacher) {
      $('lessonTeacherText').textContent = 'Students see ' +
          (list.length === 1 ? 'Week 1 only' : 'Weeks ' + list.join(', ')) +
          '. Cards marked Teacher preview are hidden from students.';
    }
  }

  // Which week is the big card: the URL's week, then the first open week
  // this child has not finished, then the newest open week.
  function pickWeek(visible) {
    var weeks = visible.map(function(lesson) { return lesson.week; });
    var wanted = 0;
    var i;
    try {
      wanted = Number(new URLSearchParams(location.search).get('week')) ||
          Number(window.localStorage.getItem('thinkaLessonWeek')) || 0;
    } catch (err) {
      wanted = 0;
    }
    if (wanted && weeks.indexOf(wanted) !== -1) {
      return wanted;
    }
    for (i = 0; i < visible.length; i++) {
      if (isOpen(visible[i].week) && !flag(progressKey(visible[i].week, 'exercise'))) {
        return visible[i].week;
      }
    }
    for (i = visible.length - 1; i >= 0; i--) {
      if (isOpen(visible[i].week)) {
        return visible[i].week;
      }
    }
    return weeks[0] || 1;
  }

  var lastSig = '';

  function render(bandPick) {
    var lessons = window.THINKA_LESSONS || [];
    var teacher = teacherView();
    var visible = [];
    var i;
    for (i = 0; i < lessons.length; i++) {
      // Students only see ready weeks their Teacher opened. Nothing else.
      if (lessons[i].ready && (teacher || isOpen(lessons[i].week))) {
        visible.push(lessons[i]);
      }
    }
    var resolved = resolvedBand();
    var band = bandPick || resolved.band;
    markExercise(band);
    var week = pickWeek(visible);
    var chosen = null;
    for (i = 0; i < visible.length; i++) {
      if (visible[i].week === week) {
        chosen = visible[i];
      }
    }
    document.body.setAttribute('data-open-weeks', openWeeks().join(','));
    document.body.setAttribute('data-visible-weeks', visible.map(function(l) { return l.week; }).join(','));
    if (chosen) {
      renderReady(chosen, band, !!bandPick || resolved.source !== 'default', teacher);
    } else {
      $('lessonReady').innerHTML = '';
    }
    renderOthers(visible.filter(function(item) {
      return !chosen || item.week !== chosen.week;
    }), band, teacher);
    paintTeacherBar(teacher);
    lastSig = sig();
  }

  function sig() {
    return openWeeks().join(',') + '|' + (teacherView() ? 't' : 's');
  }

  function enterTeacherView() {
    var TC = window.ThinkaTeacherCode;
    function ok() {
      if (gate()) {
        gate().setTeacherPreview(true);
      }
      render();
    }
    if (!TC) {
      return;
    }
    TC.ask({
      title: 'Teacher view',
      copy: 'Type the teacher code to see every week and choose which ones students can open.',
      action: 'Open Teacher view',
      always: true,
      onOk: ok
    });
  }

  function bind() {
    var btn = $('lessonTeacherBtn');
    if (btn) {
      btn.addEventListener('click', function() {
        if (teacherView()) {
          if (gate()) {
            gate().setTeacherPreview(false);
          }
          $('teacherNotesPanel').hidden = true;
          render();
          return;
        }
        enterTeacherView();
      });
    }
    document.addEventListener('click', function(ev) {
      var toggle = ev.target && ev.target.closest && ev.target.closest('[data-toggle-week]');
      if (!toggle || !teacherView() || !gate()) {
        return;
      }
      var week = Number(toggle.getAttribute('data-toggle-week'));
      gate().setWeek(week, !isOpen(week));
      render();
    });
    // The Teacher Dashboard (another tab), class sync or a Teacher here
    // changed the open weeks: show the new list straight away.
    window.addEventListener('thinka:weeks', function() {
      render();
    });
    window.addEventListener('storage', function(ev) {
      if (!ev || ev.key === null || ev.key === 'thinkaOpenWeeks') {
        render();
      }
    });
    setInterval(function() {
      if (sig() !== lastSig) {
        render();
      }
    }, 1500);
  }

  function boot() {
    render();
    bind();
    // live.html "Preview lessons" opens lessons.html?preview=1.
    if (/[?&]preview=1(&|$)/.test(location.search) && !teacherView()) {
      enterTeacherView();
    }
  }

  window.ThinkaLessonsPage = {render: render, openWeeks: openWeeks};

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
