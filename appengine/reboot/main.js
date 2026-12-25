/**
 * Fix-it Depot shell: map, jobs, weekly bonus, lesson metrics.
 */
(function(root) {
  var track = 'standard';
  var play = null;

  function $(id) { return document.getElementById(id); }

  function query(name) {
    var match = String(location.search || '').match(new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  function lessonWeek() {
    if (root.ThinkaMetrics && ThinkaMetrics.lessonWeek) {
      return ThinkaMetrics.lessonWeek() || 0;
    }
    var week = Number(query('lesson') || query('week'));
    return week >= 1 ? week : 0;
  }

  function readJobs() {
    try {
      return JSON.parse(localStorage.getItem('reboot_jobs') || '{}') || {};
    } catch (err) {
      return {};
    }
  }

  function saveJob(id, result) {
    var all = readJobs();
    var prev = all[id] || {};
    if (!prev.stars || result.stars > prev.stars) {
      all[id] = result;
    } else {
      all[id] = prev;
      all[id].tries = (prev.tries || 1) + 1;
    }
    localStorage.setItem('reboot_jobs', JSON.stringify(all));
  }

  function chapterDone(n) {
    var jobs = RebootJobs.jobs.filter(function(job) {
      return job.chapter === n && RebootJobs.visible(job, track) && !job.optional;
    });
    var saved = readJobs();
    return jobs.every(function(job) { return saved[job.id] && saved[job.id].ok; });
  }

  function markChapters() {
    for (var n = 1; n <= 10; n++) {
      if (chapterDone(n) || localStorage.getItem('reboot' + n) === '1') {
        if (chapterDone(n)) {
          localStorage.setItem('reboot' + n, '1');
        }
      }
    }
  }

  function chapterRange() {
    var raw = query('chapter');
    var match = raw.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) {
      return null;
    }
    return {from: Number(match[1]), to: Number(match[2] || match[1])};
  }

  function pickTrack() {
    var grade = root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade;
    var saved = localStorage.getItem('reboot_band');
    if (grade >= 7) {
      return 'fast';
    }
    if (grade >= 5) {
      return 'standard';
    }
    if (grade >= 3) {
      return 'gentle';
    }
    return saved || 'standard';
  }

  function shell(title) {
    var rootEl = $('rebootRoot');
    rootEl.innerHTML =
        '<header class="depot-hud">' +
          '<a class="tk-wordmark" href="index.html">thinka<i>.</i></a>' +
          '<p class="depot-where" id="depotWhere">Fix-it Depot</p>' +
          '<button type="button" class="tk-btn tk-btn--help" id="depotHelp">Help</button>' +
          '<button type="button" class="tk-btn" id="depotMusic">Music off</button>' +
        '</header>' +
        '<main class="depot-main" id="depotMain"></main>' +
        '<div class="depot-bot" id="depotBot"></div>' +
        '<p class="hint-chip" id="depotHint" hidden></p>';
    $('depotWhere').textContent = title || 'Fix-it Depot';
    if (root.ThinkaBot) {
      ThinkaBot.mount($('depotBot'), {pose: 'wave'});
    }
    $('depotMusic').onclick = function() {
      var on = !(root.musicWanted && musicWanted());
      if (root.saveMusicWanted) {
        saveMusicWanted(on);
      }
      $('depotMusic').textContent = on ? 'Music on' : 'Music off';
    };
    if (root.musicWanted) {
      $('depotMusic').textContent = musicWanted() ? 'Music on' : 'Music off';
    }
  }

  function map() {
    shell('Fix-it Depot · Job map');
    var main = $('depotMain');
    var range = chapterRange();
    var saved = readJobs();
    var html = '<section class="bonus-shelf tk-card"><h2>Bonus shelf</h2><div class="weeks">';
    for (var w = 1; w <= 8; w++) {
      var open = root.RebootBonus && RebootBonus.classTaskDone(w);
      html += '<a class="wk' + (open ? '' : ' locked') + '" href="' +
          (open ? 'reboot.html?bonus=t1w' + w : '#') + '"><b>Week ' + w + '</b>' +
          RebootBonus.jobs[w].title + '</a>';
    }
    html += '</div></section><div class="chapters">';
    RebootJobs.chapters.forEach(function(ch) {
      if (range && (ch.n < range.from || ch.n > range.to)) {
        return;
      }
      var partOne = true;
      for (var p = 1; p <= 4; p++) {
        if (localStorage.getItem('reboot' + p) !== '1' && !chapterDone(p)) {
          partOne = false;
        }
      }
      if (ch.n > 4 && !partOne && !(root.teacherPasswordRemoved && teacherPasswordRemoved())) {
        html += '<article class="chap tk-card"><div class="num">' + ch.n +
            '</div><div class="info"><h3>' + ch.title + '</h3><small>Finish PATCH first</small></div></article>';
        return;
      }
      var done = localStorage.getItem('reboot' + ch.n) === '1' || chapterDone(ch.n);
      html += '<article class="chap tk-card' + (done ? ' done' : '') + '"><div class="num">' + ch.n +
          '</div><div class="info"><h3>' + ch.title + '</h3><small>' + ch.machine + '</small></div><div class="jobs">';
      RebootJobs.jobs.forEach(function(job) {
        if (job.chapter !== ch.n || !RebootJobs.visible(job, track)) {
          return;
        }
        var stamped = saved[job.id] && saved[job.id].ok;
        html += '<button type="button" class="job' + (stamped ? ' done' : '') + (job.optional ? ' opt' : '') +
            '" data-job="' + job.id + '"><span>' + job.id + '</span></button>';
      });
      html += '</div></article>';
    });
    html += '</div><p><button type="button" class="tk-btn" id="openBench">Workbench</button></p>';
    main.innerHTML = html;
    main.querySelectorAll('[data-job]').forEach(function(btn) {
      btn.onclick = function() { startJob(btn.getAttribute('data-job')); };
    });
    $('openBench').onclick = function() {
      shell('Fix-it Depot · Workbench');
      RebootWorkbench.open($('depotMain'));
    };
    $('depotHelp').onclick = function() {
      $('depotHint').hidden = false;
      $('depotHint').textContent = 'Pick a job ticket. Help inside a job climbs the hint ladder.';
    };
  }

  function startJob(id) {
    var job = RebootJobs.byId(id);
    if (!job) {
      map();
      return;
    }
    var seed = (Date.now() % 100000) || 1;
    var pack = RebootJobs.content(job, seed);
    shell('Fix-it Depot · Job ' + job.id + ' ' + job.title);
    play = RebootEngine.play(job, pack, {
      stage: $('depotMain'),
      onHint: function(rung, text) {
        $('depotHint').hidden = false;
        $('depotHint').innerHTML = '<b>Hint ' + rung + ' of 3</b> ' + text +
            '<ol class="hint-ladder"><li>Nudge</li><li>Show</li><li>Do it with me</li></ol>';
      },
      onMiss: function(reason) {
        $('depotHint').hidden = false;
        $('depotHint').textContent = reason;
      },
      onDone: function(result) {
        result.seed = seed;
        result.ok = true;
        saveJob(job.id, result);
        markChapters();
        reportLesson(job, result);
        endCard(job, result);
      }
    });
    $('depotHelp').onclick = function() { play.hint(); };
  }

  function reportLesson(job, result) {
    var week = lessonWeek();
    if (!week || !root.ThinkaMetrics || query('bonus')) {
      return;
    }
    ThinkaMetrics.exerciseDone({
      week: week,
      attempts: (result.wrong || 0) + 1,
      hintsUsed: result.hints || 0,
      timeSec: result.timeSec || 0,
      stars: result.stars || 1,
      game: 'reboot',
      level: 'Reboot ' + job.chapter,
      scene: 'Reboot ' + job.id,
      sceneIndex: job.chapter,
      sceneTotal: 10,
      finishedLesson: chapterDone(10)
    });
  }

  function endCard(job, result) {
    var main = $('depotMain');
    main.innerHTML =
        '<div class="endcard tk-card"><h2>Job done</h2><p>' + result.stars +
        ' stars. Fixed with ' + result.hints + ' hint' + (result.hints === 1 ? '' : 's') +
        '.</p><button type="button" class="tk-btn tk-btn--go" id="jobNext">Next</button> ' +
        '<button type="button" class="tk-btn" id="jobAgain">Try again</button></div>';
    $('jobNext').onclick = map;
    $('jobAgain').onclick = function() { startJob(job.id); };
  }

  function bootBonus(week) {
    shell('Fix-it Depot · Week ' + week + ' bonus');
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({
        week: week,
        part: 'bonus',
        status: 'bonus',
        scene: 'Reboot · W' + week + ' ' + RebootBonus.jobs[week].title,
        needsHelp: false
      });
    }
    RebootBonusJobs.boot(week, $('depotMain'), function() {
      if (root.ThinkaBonus) {
        ThinkaBonus.recordLevel('t1w' + week, 'reboot-t1w' + week, {ok: true, hints: 0, seed: 1, timeSec: 60, acc: 100});
      }
      $('depotMain').innerHTML =
          '<div class="endcard tk-card"><h2>Machine fixed</h2><p>Bonus XP only. Lesson stars stay as they are.</p>' +
          '<button type="button" class="tk-btn tk-btn--go" id="bonusAgain">Another machine</button> ' +
          '<a class="tk-btn" href="index.html">I\'m done</a></div>';
      $('bonusAgain').onclick = function() { bootBonus(week); };
    });
  }

  function start() {
    track = pickTrack();
    document.body.setAttribute('data-band', track === 'gentle' ? 'foundation' : (track === 'fast' ? 'senior' : 'intermediate'));
    var bonus = query('bonus');
    var job = query('job');
    if (bonus) {
      bootBonus(Number(String(bonus).replace(/^t\d+w/, '')) || 1);
      return;
    }
    if (job) {
      startJob(job);
      return;
    }
    map();
  }

  root.RebootMain = {map: map, startJob: startJob, start: start};
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
