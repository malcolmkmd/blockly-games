/**
 * Fix-it Depot shell: map, jobs, weekly bonus, lesson metrics.
 */
(function(root) {
  var track = 'standard';
  var play = null;
  var bonusBeat = 0;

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

  function chapterJobs(n) {
    return RebootJobs.jobs.filter(function(job) {
      return job.chapter === n && RebootJobs.visible(job, track) && !job.optional;
    });
  }

  function chapterDone(n) {
    var saved = readJobs();
    if (localStorage.getItem('reboot' + n) === '1') {
      return true;
    }
    return chapterJobs(n).every(function(job) { return saved[job.id] && saved[job.id].ok; });
  }

  function markChapters() {
    for (var n = 1; n <= 10; n++) {
      if (chapterJobs(n).every(function(job) {
        var saved = readJobs();
        return saved[job.id] && saved[job.id].ok;
      })) {
        localStorage.setItem('reboot' + n, '1');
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
    var band = query('band');
    if (grade >= 7 || band === 'senior') {
      return 'fast';
    }
    if (grade >= 5 || band === 'intermediate') {
      return 'standard';
    }
    if (grade >= 3 || band === 'foundation') {
      return 'gentle';
    }
    // Signed in (Grades 1-2): the track comes from the grade, no question.
    if (grade >= 1) {
      return 'gentle';
    }
    return saved || '';
  }

  function xpTotal() {
    var xp = 0;
    var w;
    if (!root.ThinkaBonus) {
      return 0;
    }
    for (w = 1; w <= 8; w++) {
      xp += Number((ThinkaBonus.read('t1w' + w) || {}).xp) || 0;
    }
    return xp;
  }

  function shell(title, job) {
    var rootEl = $('rebootRoot');
    var trace = '';
    if (job) {
      RebootJobs.jobs.forEach(function(item, idx) {
        if (item.chapter !== job.chapter || !RebootJobs.visible(item, track)) {
          return;
        }
        if (trace) {
          trace += '<span class="seg' + (readJobs()[item.id] ? ' on' : '') + '"></span>';
        }
        trace += '<span class="node' + (readJobs()[item.id] ? ' done' : '') +
            (item.id === job.id ? ' now' : '') + (item.optional ? ' opt' : '') + '">' +
            item.id.split('.')[1] + '</span>';
      });
    }
    rootEl.innerHTML =
        '<header class="depot-hud">' +
          '<div class="hud-badge"><span class="hud-dot" aria-hidden="true">🔧</span>' +
            '<span>Fix-it Depot<small id="depotWhere"></small></span></div>' +
          '<div class="hud-trace">' + (trace ? '<div class="trace">' + trace + '</div>' :
            '<div class="seg-ctl" id="trackPick">' +
              '<button type="button" data-track="gentle">Gentle 3–4</button>' +
              '<button type="button" data-track="standard">Standard 5–6</button>' +
              '<button type="button" data-track="fast">Fast lane 7–9</button>' +
            '</div>') + '</div>' +
          '<div class="hud-xp">★ ' + xpTotal() + '</div>' +
          '<button type="button" class="tk-btn tk-btn--help" id="depotHelp">Need help</button>' +
          '<button type="button" class="tk-btn" id="depotMusic">Music off</button>' +
          '<a class="tk-btn" href="index.html">← Home</a>' +
        '</header>' +
        '<main class="depot-main" id="depotMain"></main>' +
        '<div class="depot-bot" id="depotBot"></div>' +
        '<p class="hint-chip" id="depotHint" hidden></p>';
    $('depotWhere').textContent = title || 'Job map';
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
    var pick = $('trackPick');
    if (pick) {
      pick.querySelectorAll('button').forEach(function(btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-track') === track ? 'true' : 'false');
        btn.onclick = function() {
          track = btn.getAttribute('data-track');
          localStorage.setItem('reboot_band', track);
          map();
        };
      });
    }
  }

  function jobOpen(job, saved) {
    var list = RebootJobs.jobs.filter(function(item) {
      return item.chapter === job.chapter && RebootJobs.visible(item, track);
    });
    var idx = list.indexOf(job);
    if (idx <= 0) {
      return job.chapter === 1 || chapterDone(job.chapter - 1) ||
          (root.teacherPasswordRemoved && teacherPasswordRemoved());
    }
    if (saved[list[idx - 1].id] && saved[list[idx - 1].id].ok) {
      return true;
    }
    if (idx >= 2 && saved[list[idx - 2].id] && saved[list[idx - 2].id].ok) {
      return true;
    }
    return !!(saved[job.id] && saved[job.id].ok);
  }

  function map() {
    if (play && play.stop) {
      play.stop();
    }
    document.body.classList.add('is-map');
    document.body.classList.remove('is-play');
    shell('Job map');
    var main = $('depotMain');
    var range = chapterRange();
    var saved = readJobs();
    var html = '<section class="bonus-shelf tk-card"><div class="shelf-head"><h2>Bonus shelf</h2>' +
        '<span>One Depot Bonus job a week. Bonus points and badges only, never stars.</span></div><div class="weeks">';
    for (var w = 1; w <= 8; w++) {
      var open = root.RebootBonus && RebootBonus.classTaskDone(w);
      html += '<a class="wk' + (open ? '' : ' locked') + '" href="' +
          (open ? 'reboot.html?bonus=t1w' + w : '#') + '"><b>Week ' + w + '</b>' +
          RebootBonus.jobs[w].title + (open ? '' : '<br>Finish Week ' + w + ' first') + '</a>';
    }
    html += '</div></section><div class="chapters">';
    RebootJobs.chapters.forEach(function(ch) {
      if (range && (ch.n < range.from || ch.n > range.to)) {
        return;
      }
      var partOne = true;
      for (var p = 1; p <= 4; p++) {
        if (!chapterDone(p)) {
          partOne = false;
        }
      }
      if (ch.n > 4 && !partOne && !(range && ch.n >= range.from) &&
          !(root.teacherPasswordRemoved && teacherPasswordRemoved())) {
        html += '<article class="chap tk-card locked"><div class="num">' + ch.n +
            '</div><div class="info"><h3>' + ch.title + '</h3><small>Finish PATCH first</small></div></article>';
        return;
      }
      var done = chapterDone(ch.n);
      var current = !done && (ch.n === 1 || chapterDone(ch.n - 1) ||
          (range && ch.n === range.from));
      html += '<article class="chap tk-card' + (done ? ' done' : (current ? ' cur' : '')) + '"><div class="num">' + ch.n +
          '</div><div class="info"><h3>' + ch.title + '</h3><small>' + ch.machine + ' · ' + ch.blurb +
          '</small></div><div class="jobs">';
      var first = true;
      RebootJobs.jobs.forEach(function(job) {
        if (job.chapter !== ch.n || !RebootJobs.visible(job, track)) {
          return;
        }
        if (!first) {
          html += '<span class="seg' + (saved[job.id] ? ' on' : '') + '"></span>';
        }
        first = false;
        var stamped = saved[job.id] && saved[job.id].ok;
        var unlocked = jobOpen(job, saved) || done;
        html += '<button type="button" class="job' + (stamped ? ' done' : '') +
            (job.optional ? ' opt' : '') + (unlocked ? '' : ' lock') +
            '" data-job="' + job.id + '"' + (unlocked ? '' : ' disabled') +
            ' title="' + job.id + ' ' + job.title + '"><span>' + job.id + '</span></button>';
      });
      html += '</div></article>';
    });
    html += '</div><p class="legend"><span><i style="background:var(--ember)"></i>Done</span>' +
        '<span><i style="background:var(--sun)"></i>Now</span>' +
        '<span><i style="background:var(--paper-2);border-style:dashed"></i>Locked</span></p>';
    var benchOpen = chapterDone(2) || localStorage.getItem('reboot2') === '1' ||
        (root.teacherPasswordRemoved && teacherPasswordRemoved());
    html += '<p><button type="button" class="tk-btn" id="openBench"' +
        (benchOpen ? '' : ' disabled') + '>Workbench</button></p>';
    main.innerHTML = html;
    main.querySelectorAll('[data-job]').forEach(function(btn) {
      btn.onclick = function() { startJob(btn.getAttribute('data-job')); };
    });
    if ($('openBench')) {
      $('openBench').onclick = function() {
        document.body.classList.add('is-map');
        document.body.classList.remove('is-play');
        shell('Workbench');
        RebootWorkbench.open($('depotMain'));
      };
    }
    $('depotHelp').onclick = function() {
      $('depotHint').hidden = false;
      $('depotHint').textContent = 'Pick a job ticket. Stuck? Tap Need help for a clue, then a ghost hand shows you, then Thinka Bot does it with you.';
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
    document.body.classList.add('is-play');
    document.body.classList.remove('is-map');
    shell(job.id + ' ' + job.title, job);
    play = RebootEngine.play(job, pack, {
      stage: $('depotMain'),
      onHint: function(rung, text) {
        var chip = $('depotHint');
        chip.hidden = false;
        chip.classList.remove('is-miss');
        chip.innerHTML = '<b>Hint ' + rung + ' of 3</b> ' + text +
            '<ol class="hint-ladder">' +
            '<li class="' + (rung >= 1 ? 'is-on' : '') + '"><span class="n">1</span>Nudge</li>' +
            '<li class="' + (rung >= 2 ? 'is-on' : '') + '"><span class="n">2</span>Show</li>' +
            '<li class="' + (rung >= 3 ? 'is-on' : '') + '"><span class="n">3</span>Do it with me</li>' +
            '</ol>';
      },
      onMiss: function(reason) {
        var chip = $('depotHint');
        chip.hidden = false;
        chip.classList.add('is-miss');
        chip.textContent = reason;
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

  function nextJobId(job) {
    var list = RebootJobs.jobs.filter(function(item) {
      return RebootJobs.visible(item, track);
    });
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === job.id && list[i + 1]) {
        return list[i + 1].id;
      }
    }
    return '';
  }

  function endCard(job, result) {
    var main = $('depotMain');
    var next = nextJobId(job);
    main.innerHTML =
        '<div class="end-dim"><div class="endcard tk-card"><h2>Job done</h2>' +
        '<div class="stars">' + (result.stars >= 1 ? '★' : '') + (result.stars >= 2 ? '★' : '') +
        (result.stars >= 3 ? '★' : '') + '</div>' +
        '<p>Fixed with ' + result.hints + ' hint' + (result.hints === 1 ? '' : 's') +
        (result.rush ? '. Rush ribbon earned.' : '.') + '</p>' +
        '<button type="button" class="tk-btn tk-btn--go" id="jobNext">' +
        (next ? 'Next job' : 'Back to the map') + '</button> ' +
        '<button type="button" class="tk-btn" id="jobAgain">Try again</button></div></div>';
    $('jobNext').onclick = function() {
      if (job.id === '10.3') {
        certificate();
        return;
      }
      if (next) {
        startJob(next);
      } else {
        map();
      }
    };
    $('jobAgain').onclick = function() { startJob(job.id); };
    $('jobNext').focus();
  }

  function certificate() {
    shell('Certificate');
    $('depotMain').innerHTML =
        '<div class="cert-card tk-card"><h2>Fix-it Depot certificate</h2>' +
        '<p>You repaired PATCH and NANA. This was extra club work, just for fun.</p>' +
        '<button type="button" class="tk-btn tk-btn--go" id="printCert">Print</button> ' +
        '<button type="button" class="tk-btn" id="certMap">Job map</button></div>';
    $('printCert').onclick = function() { window.print(); };
    $('certMap').onclick = map;
  }

  function liveBonus(week) {
    if (root.ThinkaMetrics && ThinkaMetrics.saveLive) {
      ThinkaMetrics.saveLive({
        week: week,
        part: 'bonus',
        status: 'bonus',
        scene: 'Reboot · W' + week + ' ' + RebootBonus.jobs[week].title,
        needsHelp: false
      });
    }
  }

  function bootBonus(week) {
    shell('Week ' + week + ' bonus');
    liveBonus(week);
    if (bonusBeat) {
      clearInterval(bonusBeat);
    }
    bonusBeat = setInterval(function() { liveBonus(week); }, 60000);
    if (root.ThinkaBonus) {
      ThinkaBonus.snapshotLessonStars('t1w' + week);
    }
    RebootBonusJobs.boot(week, $('depotMain'), function(result) {
      if (root.ThinkaBonus) {
        ThinkaBonus.recordLevel('t1w' + week, 'reboot-t1w' + week, result || {ok: true, hints: 0});
      }
      $('depotMain').innerHTML =
          '<div class="endcard tk-card"><h2>Machine fixed</h2><p>Bonus points only. Your lesson stars stay the same.</p>' +
          '<button type="button" class="tk-btn tk-btn--go" id="bonusAgain">Another machine</button> ' +
          '<a class="tk-btn" href="index.html">I\'m done</a></div>';
      $('bonusAgain').onclick = function() { bootBonus(week); };
    });
  }

  function whoCard() {
    shell('Pick your track');
    $('depotMain').innerHTML =
        '<div class="who-card tk-card"><h2>Pick your track</h2>' +
        '<p>Younger players pick Gentle. You can change it later on the map.</p>' +
        '<button type="button" class="tk-btn tk-btn--go" id="pickYoung">Younger · Gentle</button> ' +
        '<button type="button" class="tk-btn" id="pickOlder">Older · Standard</button></div>';
    $('pickYoung').onclick = function() {
      track = 'gentle';
      localStorage.setItem('reboot_band', track);
      map();
    };
    $('pickOlder').onclick = function() {
      track = 'standard';
      localStorage.setItem('reboot_band', track);
      map();
    };
  }

  var repairHandle = null;

  function repairShop() {
    if (play && play.stop) play.stop();
    if (repairHandle && repairHandle.destroy) {
      repairHandle.destroy();
      repairHandle = null;
    }
    var lib = root.ThinkaRepairShopPhaser;
    if (!lib || !lib.mount || query('phaser') === '0') {
      map();
      return;
    }
    document.documentElement.style.cssText = 'height:100%;overflow:hidden;';
    document.body.style.cssText = 'margin:0;height:100%;overflow:hidden;background:#FBF6EC;display:flex;flex-direction:column;';
    var session = root.ThinkaClass && root.ThinkaClass.session;
    var playerChip = session && session.name
      ? '<span style="background:#FFF3CC;color:#241C35;padding:4px 12px;border-radius:999px;font-weight:800;font-size:14px;">' + session.name + '</span>'
      : '';
    var rootEl = $('rebootRoot');
    rootEl.style.cssText = 'display:flex;flex-direction:column;height:100vh;width:100%;overflow:hidden;';
    rootEl.innerHTML =
      '<header style="height:52px;min-height:52px;display:flex;align-items:center;justify-content:space-between;padding:0 18px;background:#FFFFFF;border-bottom:2px solid #E6DBC6;color:#241C35;box-sizing:border-box;">' +
        '<div style="display:flex;align-items:center;gap:12px;">' +
          '<strong style="font-size:19px;">🔧 Thinka Repair Shop</strong>' +
          playerChip +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<button type="button" id="repairToMap" class="tk-btn" style="padding:6px 12px;font-size:14px;">Job map</button>' +
          '<a class="tk-btn" href="index.html" style="padding:6px 12px;font-size:14px;">← Home</a>' +
        '</div>' +
      '</header>' +
      '<main id="repairStage" style="flex:1;min-height:0;width:100%;position:relative;overflow:hidden;"></main>';
    $('repairToMap').onclick = function() {
      if (repairHandle && repairHandle.destroy) {
        repairHandle.destroy();
        repairHandle = null;
      }
      document.documentElement.style.cssText = '';
      document.body.style.cssText = '';
      rootEl.style.cssText = '';
      map();
    };
    repairHandle = lib.mount($('repairStage'), {
      onFail: function() {
        document.documentElement.style.cssText = '';
        document.body.style.cssText = '';
        rootEl.style.cssText = '';
        map();
      }
    });
  }

  function start() {
    var ending = '';
    try {
      ending = localStorage.getItem('reboot_ending') || '';
      if (ending === 'wipe') {
        localStorage.setItem('reboot_ending', 'repair');
      }
      if (ending === 'upload') {
        localStorage.setItem('reboot_ending', 'backup');
      }
    } catch (err) {}
    track = pickTrack();
    document.body.setAttribute('data-track', track || 'standard');
    document.body.setAttribute('data-band', track === 'gentle' ? 'foundation' : (track === 'fast' ? 'senior' : 'intermediate'));
    var bonus = query('bonus');
    var job = query('job');
    if (bonus) {
      bootBonus(Number(String(bonus).replace(/^t\d+w/, '')) || 1);
      return;
    }
    if (job) {
      if (!track) track = "standard";
      startJob(job);
      return;
    }
    if (query("chapter") || query("view") === "map" || query("phaser") === "0") {
      if (!track) {
        whoCard();
        return;
      }
      map();
      return;
    }
    repairShop();
  }

  root.RebootMain = {map: map, startJob: startJob, start: start};
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
