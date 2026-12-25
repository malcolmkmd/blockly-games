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

  function resolveSlug() {
    var weekNum = Number(query('week'));
    var lesson;
    var fromQuery = cleanSlug(query('module'));
    if (!(weekNum >= 1)) {
      weekNum = 1;
    }
    lesson = lessonForWeek(weekNum);
    if (lesson && lesson.player) {
      return {slug: cleanSlug(lesson.player) || 'sequence', week: weekNum, lesson: lesson};
    }
    if (fromQuery) {
      return {slug: fromQuery, week: weekNum, lesson: lesson};
    }
    return {slug: 'sequence', week: weekNum, lesson: lesson || lessonForWeek(1)};
  }

  function addCss(slug) {
    var link = root.document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'lessons/' + slug + '.css?v=thinka-lessons';
    root.document.head.appendChild(link);
  }

  function loadScript(slug, done) {
    var script = root.document.createElement('script');
    script.src = 'lessons/' + slug + '.js?v=thinka-lessons';
    script.onload = function() {
      done(null);
    };
    script.onerror = function() {
      done(new Error('missing lesson module'));
    };
    root.document.head.appendChild(script);
  }

  function bandNow() {
    var requested = query('band');
    if (requested === 'foundation' || requested === 'intermediate' || requested === 'senior') {
      return requested;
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
      root.document.title = lesson.concept + ' — Thinka Lessons';
    }
    var exerciseScenes = null;
    if (typeof mod.exercise === 'function') {
      exerciseScenes = mod.exercise(sceneBand, Number((root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || 0));
    }
    if (lesson && lesson.world && root.document && root.document.body) {
      root.document.body.setAttribute('data-world', lesson.world);
    }
    root.ThinkaPlayer.start({
      scenes: mod.scenes(sceneBand),
      band: sceneBand,
      week: weekNum,
      fast: query('fast') === '1',
      stay: query('stay') === '1',
      wipe: !!(mod && mod.wipe),
      terms: terms || [],
      bands: lesson && lesson.bands,
      exerciseHref: (exerciseScenes && exerciseScenes.length) ? '' : (infoBand.exerciseHref || ''),
      exerciseScenes: exerciseScenes,
      lessonId: (lesson && lesson.id) || ('t1w' + weekNum),
      lessonLevels: infoBand.levels || 1,
      progressKey: root.ThinkaLessons ?
          ThinkaLessons.progressKey(weekNum, 'explainer') :
          ''
    });
    if (query('part') === 'exercise' && exerciseScenes && exerciseScenes.length) {
      root.ThinkaPlayer.startExercise();
    }
  }

  function boot() {
    var info;
    if (!root.document || !root.document.getElementById('xpRoot')) {
      return;
    }
    info = resolveSlug();
    addCss(info.slug);
    loadScript(info.slug, function() {
      startModule(info);
    });
  }

  root.ThinkaLessonLoader = {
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
