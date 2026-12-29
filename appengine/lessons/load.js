/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Load the explainer module for ?week=N (from THINKA_LESSONS.player) or
 * ?module=<slug>. A later week only needs lessons/<slug>.js, an outline
 * entry, and a progress_catalog.json row. Dynamic script tags work on
 * file:// and on a local HTTP server.
 */
(function(root) {
  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaLessonLoad = true;

  function query(name) {
    var match = String(root.location && root.location.search || '').match(
        new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : '';
  }

  function cleanSlug(value) {
    var slug = String(value || '').toLowerCase();
    if (!/^[a-z][a-z0-9_-]{0,40}$/.test(slug)) {
      return '';
    }
    return slug;
  }

  function lessonForWeek(weekNum) {
    var list = root.THINKA_LESSONS || [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].week === weekNum) {
        return list[i];
      }
    }
    return null;
  }

  function gradeNow() {
    var requested = Number(query('grade'));
    var session = root.ThinkaClass && ThinkaClass.session;
    var saved = 0;
    if (requested >= 1 && requested <= 9) {
      return requested;
    }
    if (session && Number(session.grade) >= 1) {
      return Number(session.grade);
    }
    try {
      saved = Number(root.localStorage && localStorage.getItem('thinkaLessonGrade'));
    } catch (err) {
      saved = 0;
    }
    if (saved >= 1 && saved <= 9) {
      return saved;
    }
    if (bandNow() === 'senior') {
      return 8;
    }
    if (bandNow() === 'intermediate') {
      return 5;
    }
    return 2;
  }

  function resolveSlug() {
    var weekNum = Number(query('week'));
    var lesson;
    var fromQuery = cleanSlug(query('module'));
    var grade = gradeNow();
    var track;
    if (!(weekNum >= 1)) {
      weekNum = 1;
    }
    lesson = lessonForWeek(weekNum);
    if (fromQuery) {
      return {slug: fromQuery, week: weekNum, lesson: lesson, grade: grade};
    }
    if (lesson && root.ThinkaLessons && ThinkaLessons.trackForGrade) {
      track = ThinkaLessons.trackForGrade(lesson, grade);
      if (track && track.player) {
        return {slug: cleanSlug(track.player) || 'sequence', week: weekNum, lesson: lesson, grade: grade};
      }
    }
    if (lesson && lesson.player) {
      return {slug: cleanSlug(lesson.player) || 'sequence', week: weekNum, lesson: lesson, grade: grade};
    }
    return {slug: 'sequence', week: weekNum, lesson: lesson || lessonForWeek(1), grade: grade};
  }

  function addCss(slug) {
    var link = root.document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'lessons/' + slug + '.css?v=thinka-lessons';
    root.document.head.appendChild(link);
  }

  function loadScript(src, done) {
    var script = root.document.createElement('script');
    script.src = src;
    script.onload = function() {
      done(null);
    };
    script.onerror = function() {
      done(new Error('missing lesson module'));
    };
    root.document.head.appendChild(script);
  }

  // Modules with helpers (Grades 4–9) load their files in order.
  var MODULE_FILES = {
    // Grades 1–3 Week 1: the hunt draws with Phaser 3 (bundled, loaded on
    // demand by common/thinka-phaser.js) and falls back to the SVG hunt.
    computer: [
      'common/thinka-phaser.js',
      'lessons/computer-phaser.js',
      'lessons/computer-explainer-phaser.js',
      'lessons/computer.js'
    ],
    pointer: [
      'common/thinka-phaser.js',
      'lessons/w2-phaser.js',
      'lessons/pointer.js'
    ],
    keyboard: [
      'common/thinka-phaser.js',
      'lessons/w34-phaser.js',
      'lessons/keyboard.js'
    ],
    typing: [
      'common/thinka-phaser.js',
      'lessons/w34-phaser.js',
      'lessons/typing.js'
    ],
    sequence: [
      'common/thinka-phaser.js',
      'lessons/w56-phaser.js',
      'lessons/sequence.js'
    ],
    algorithm: [
      'common/thinka-phaser.js',
      'lessons/w56-phaser.js',
      'lessons/algorithm.js'
    ],
    loops: [
      'common/thinka-phaser.js',
      'lessons/w7-phaser.js',
      'lessons/loops.js'
    ],
    // Week 1 for every grade: Knowing Your Computer first, then the Fix-it
    // Bench; Grades 1–3 practise with the Workshop Hunt afterwards.
    basics: [
      'common/thinka-phaser.js',
      'lessons/computer-phaser.js',
      'lessons/computer-explainer-phaser.js',
      'lessons/computer.js',
      'common/thinka_cart.js',
      'lessons/kit.js',
      'lessons/bench-names.js',
      'lessons/bench-faults.js',
      'lessons/art/bench-art.js',
      'lessons/bench.js',
      'lessons/basics.js'
    ],
    bench: [
      'common/thinka_cart.js',
      'lessons/kit.js',
      'lessons/bench-names.js',
      'lessons/bench-faults.js',
      'lessons/art/bench-art.js',
      'lessons/bench.js'
    ],
    precision: [
      'common/thinka-phaser.js',
      'lessons/w2-phaser.js',
      'common/thinka_cart.js',
      'lessons/kit.js',
      'lessons/kit-os.js',
      'lessons/precision-bank.js',
      'lessons/art/precision-art.js',
      'lessons/precision.js'
    ],
    // Week 3 reuses the W2 sprite editor and Signal OS for the cast and Doc Lab.
    keyline: [
      'common/thinka-phaser.js',
      'lessons/w34-phaser.js',
      'common/thinka_cart.js',
      'lessons/kit.js',
      'lessons/kit-os.js',
      'lessons/precision-bank.js',
      'lessons/art/precision-art.js',
      'lessons/precision.js',
      'lessons/keyline-bank.js',
      'lessons/art/keyline-art.js',
      'lessons/keyline.js'
    ],
    // Week 4 reuses the W3 keyboard, customers and title art, the W2 theme
    // scenes and sprites, and Signal OS for the Market Ledger.
    rush: [
      'common/thinka-phaser.js',
      'lessons/w34-phaser.js',
      'common/thinka_cart.js',
      'lessons/kit.js',
      'lessons/kit-os.js',
      'lessons/precision-bank.js',
      'lessons/art/precision-art.js',
      'lessons/keyline-bank.js',
      'lessons/art/keyline-art.js',
      'lessons/rush-bank.js',
      'lessons/art/rush-art.js',
      'lessons/rush.js'
    ],
    // Week 5 runs ThinkaSolver live (trails, the Level 1 map), the W2 palette
    // and hero, the W3 cast, and Signal OS for the CAT Network Lab.
    route: [
      'common/thinka_cart.js',
      'common/thinka_solver.js',
      'common/thinka-phaser.js',
      'lessons/w56-phaser.js',
      'lessons/kit.js',
      'lessons/kit-os.js',
      'lessons/precision-bank.js',
      'lessons/keyline-bank.js',
      'lessons/route-bank.js',
      'lessons/art/route-art.js',
      'lessons/route.js'
    ],
    // Week 6 runs ThinkaSolver for the garden bot, draws the child's W5 Level
    // 1 (route bank and art) for the rules preview, the W2 palette and hero,
    // the W3 cast, and Signal OS for the CAT Seed Bank.
    planner: [
      'common/thinka-phaser.js',
      'lessons/w56-phaser.js',
      'common/thinka_cart.js',
      'common/thinka_solver.js',
      'lessons/kit.js',
      'lessons/kit-os.js',
      'lessons/precision-bank.js',
      'lessons/keyline-bank.js',
      'lessons/route-bank.js',
      'lessons/art/route-art.js',
      'lessons/planner-bank.js',
      'lessons/art/planner-art.js',
      'lessons/planner.js'
    ],
    // Week 7 runs ThinkaSolver for the tide puzzles, draws the child's W5
    // Level 1 (route bank and art) for the spawn preview, the W2 palette and
    // hero, the W3 cast, and Signal OS for the CAT Survey Loop.
    tides: [
      'common/thinka-phaser.js',
      'lessons/w7-phaser.js',
      'common/thinka_cart.js',
      'common/thinka_solver.js',
      'lessons/kit.js',
      'lessons/kit-os.js',
      'lessons/precision-bank.js',
      'lessons/keyline-bank.js',
      'lessons/route-bank.js',
      'lessons/art/route-art.js',
      'lessons/tides-bank.js',
      'lessons/art/tides-art.js',
      'lessons/tides.js'
    ],
    // Week 8 plays the child's own cart: ThinkaSolver and the W5 route art
    // for the Gremlin trace and the Tower trails, the W2 palette and hero,
    // the W3 cast, the W4 sound packs, the W6 rules, the W7 console, the
    // cart player and JS-Interpreter (ThinkaSandbox) for their code, and
    // Signal OS for the CAT Safe Launch.
    launch: [
      'common/thinka-phaser.js',
      'lessons/w8-phaser.js',
      'common/thinka_cart.js',
      'common/thinka_solver.js',
      'lessons/kit.js',
      'lessons/kit-os.js',
      'lessons/precision-bank.js',
      'lessons/keyline-bank.js',
      'lessons/rush-bank.js',
      'lessons/route-bank.js',
      'lessons/art/route-art.js',
      'lessons/planner-bank.js',
      'lessons/tides-bank.js',
      'third-party/JS-Interpreter/compressed.js',
      'common/cart_sandbox.js',
      'common/cart_player.js',
      'lessons/launch-bank.js',
      'lessons/art/launch-art.js',
      'lessons/launch.js'
    ],
    // Grades 1–3 Week 8 keeps Fix-it Depot and the Signal Tower, then the
    // creative showcase piece for the parent report (lessons/showcase.js).
    debug: [
      'common/showcase_art.js',
      'lessons/showcase.js',
      'lessons/debug.js',
      'common/thinka-phaser.js',
      'lessons/w8-phaser.js'
    ]
  };
  var MODULE_CSS = {precision: ['kit-os'], keyline: ['kit-os', 'precision'], rush: ['kit-os', 'precision', 'keyline'],
    route: ['kit-os', 'precision', 'keyline'], planner: ['kit-os', 'precision', 'keyline', 'route'],
    tides: ['kit-os', 'precision', 'keyline', 'route', 'planner'],
    launch: ['kit-os', 'precision', 'keyline', 'route', 'planner', 'tides'],
    debug: ['showcase'],
    basics: ['computer', 'bench']};

  function loadFiles(list, done) {
    var i = 0;
    function next(err) {
      if (err || i >= list.length) {
        done(err);
        return;
      }
      loadScript(list[i++] + '?v=thinka-lessons', next);
    }
    next();
  }

  function loadBench(done) {
    loadFiles(MODULE_FILES.bench, done);
  }

  function bandNow() {
    var requested = query('band');
    var grade = Number(query('grade'));
    if (requested === 'foundation' || requested === 'intermediate' || requested === 'senior') {
      return requested;
    }
    // An explicit ?grade= decides the band, so Grade 6 stays intermediate
    // (Arcade Crew) and Grade 7 is senior (Studio Crew) whatever was saved.
    if (grade >= 1 && grade <= 9 && root.ThinkaLessons && ThinkaLessons.bandForGrade) {
      return ThinkaLessons.bandForGrade(grade);
    }
    if (root.ThinkaLessons) {
      return ThinkaLessons.resolveBand().band;
    }
    return 'foundation';
  }

  function startModule(info) {
    var slug = info.slug;
    var mod = (root.ThinkaModules && ThinkaModules[slug]) ||
        (slug === 'sequence' ? root.ThinkaSequence : null);
    var band = bandNow();
    var lesson = info.lesson;
    var weekNum = (lesson && lesson.week) || info.week || 1;
    var sceneBand = band;
    var infoBand;
    var terms;
    if (!mod || typeof mod.scenes !== 'function' || !root.ThinkaPlayer) {
      return;
    }
    if (lesson && lesson.bands && !lesson.bands[sceneBand]) {
      sceneBand = 'foundation';
    }
    infoBand = (lesson && lesson.bands && lesson.bands[sceneBand]) || {};
    terms = lesson && lesson.bands && lesson.bands.senior && lesson.bands.senior.terms;
    if (root.document && root.document.title && lesson && lesson.concept) {
      root.document.title = (lesson.title || lesson.concept) + ' — Thinka Lessons';
    }
    var exerciseScenes = null;
    var grade = info.grade || gradeNow();
    if (typeof mod.exercise === 'function') {
      exerciseScenes = mod.exercise(sceneBand, grade);
    }
    if (lesson && lesson.world && root.document && root.document.body) {
      root.document.body.setAttribute('data-world', lesson.world);
    }
    root.ThinkaPlayer.start({
      scenes: mod.scenes(sceneBand, grade),
      band: sceneBand,
      grade: grade,
      week: weekNum,
      fast: query('fast') === '1',
      stay: query('stay') === '1',
      wipe: !!(mod && mod.wipe),
      terms: terms || [],
      bands: lesson && lesson.bands,
      exerciseHref: (exerciseScenes && exerciseScenes.length) ? '' : (infoBand.exerciseHref || ''),
      exerciseScenes: exerciseScenes,
      lessonId: (lesson && lesson.id) || ('t1w' + weekNum),
      module: slug,
      lessonLevels: infoBand.levels || 1,
      progressKey: root.ThinkaLessons ?
          ThinkaLessons.progressKey(weekNum, 'explainer') :
          ''
    });
    if (query('part') === 'exercise' && exerciseScenes && exerciseScenes.length) {
      root.ThinkaPlayer.startExercise();
    }
    var overtime = (mod && mod.overtime) ||
        ((slug === 'bench' || slug === 'basics') && root.ThinkaBench && ThinkaBench.setupOvertime);
    if (query('overtime') === '1' && grade >= 4 && overtime) {
      root.ThinkaPlayer.start({
        scenes: [{id: 'overtime', caption: '', setup: overtime}],
        band: sceneBand,
        grade: grade,
        week: weekNum,
        fast: query('fast') === '1',
        stay: true,
        lessonId: (lesson && lesson.id) || ('t1w' + weekNum)
      });
    }
  }

  /**
   * Teacher preview of a week students cannot see yet: a small badge in the
   * lesson bar, or pinned at the bottom when a full-screen lesson hides it.
   */
  function paintPreview(week) {
    var gate = root.ThinkaLessonGate;
    var doc = root.document;
    var badge;
    var walk = !!root.ThinkaWalkthrough;
    if (!doc || (!walk && (!gate || gate.isOpen(week) || !gate.teacherPreview()))) {
      return;
    }
    badge = doc.createElement('p');
    badge.id = walk ? 'xpWalk' : 'xpPreview';
    badge.className = 'xp-preview' + (walk ? ' is-walk' : '');
    badge.setAttribute('role', 'status');
    badge.innerHTML = walk ? '<b>Teacher walkthrough</b><span>Nothing is saved</span>' :
        '<b>Teacher preview</b><span>Students cannot see Week ' + week + ' yet</span>';
    function place() {
      var bar = doc.querySelector('.xp-bar');
      var shown = bar && root.getComputedStyle && root.getComputedStyle(bar).display !== 'none' &&
          bar.getBoundingClientRect().height > 0;
      if (shown && badge.parentNode !== bar) {
        bar.insertBefore(badge, bar.children[1] || null);
      } else if (!shown && badge.parentNode !== doc.body) {
        doc.body.appendChild(badge);
      }
      badge.classList.toggle('is-pinned', !shown);
    }
    place();
    root.setInterval(place, 800);
  }

  function boot() {
    var info;
    if (!root.document || !root.document.getElementById('xpRoot')) {
      return;
    }
    // A closed week is already on its way back to lessons.html.
    if (root.ThinkaLessonGate && ThinkaLessonGate.redirecting) {
      return;
    }
    info = resolveSlug();
    paintPreview(info.week);
    (MODULE_CSS[info.slug] || []).forEach(addCss);
    addCss(info.slug);
    if (MODULE_FILES[info.slug]) {
      loadFiles(MODULE_FILES[info.slug], function() {
        startModule(info);
      });
      return;
    }
    loadScript('lessons/' + info.slug + '.js?v=thinka-lessons', function() {
      startModule(info);
    });
  }

  root.ThinkaLessonLoader = {
    MODULE_FILES: MODULE_FILES,
    resolveSlug: resolveSlug,
    startModule: startModule
  };

  if (root.document) {
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
