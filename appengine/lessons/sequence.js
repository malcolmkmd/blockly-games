/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 5 — Sequencing. Karoo Trails.
 * Five explainer scenes, then an illustrated trail exercise.
 */
(function(root) {
  var PREDICT = {
    cols: 3,
    rows: 2,
    start: {c: 0, r: 1},
    charge: {c: 2, r: 1},
    walls: [{c: 0, r: 0}, {c: 1, r: 0}, {c: 2, r: 0}],
    bad: ['up', 'right'],
    good: ['right', 'right']
  };

  var PLANS = {
    foundation: {
      cell: 'big',
      arrows: ['right', 'up'],
      scene2: {cols: 2, rows: 1, start: {c: 0, r: 0}, charge: {c: 1, r: 0}, walls: []},
      predict: PREDICT,
      // One turn up to the charger, so it isn't the predict trail again.
      program: {
        cols: 3, rows: 2, start: {c: 0, r: 1}, charge: {c: 1, r: 0},
        walls: [{c: 0, r: 0}, {c: 2, r: 0}], steps: ['right', 'up']
      },
      bug: {shown: ['right', 'right'], fixIndex: 1, fixTo: 'up'}
    },
    intermediate: {
      cell: 'mid',
      arrows: ['left', 'up', 'right', 'down'],
      scene2: {cols: 2, rows: 1, start: {c: 0, r: 0}, charge: {c: 1, r: 0}, walls: []},
      predict: PREDICT,
      program: {
        cols: 3, rows: 2, start: {c: 0, r: 1}, charge: {c: 2, r: 0},
        walls: [{c: 0, r: 0}], steps: ['right', 'right', 'up']
      },
      bug: {shown: ['right', 'up', 'up'], fixIndex: 1, fixTo: 'right'}
    },
    senior: {
      cell: 'mid',
      arrows: ['left', 'up', 'right', 'down'],
      scene2: {cols: 2, rows: 1, start: {c: 0, r: 0}, charge: {c: 1, r: 0}, walls: []},
      predict: PREDICT,
      program: {
        cols: 4, rows: 2, start: {c: 0, r: 1}, charge: {c: 3, r: 0},
        walls: [{c: 0, r: 0}, {c: 1, r: 0}], steps: ['right', 'right', 'up', 'right']
      },
      bug: {shown: ['right', 'right', 'right', 'right'], fixIndex: 2, fixTo: 'up'}
    }
  };

  function planFor(band) {
    return PLANS[band] || PLANS.foundation;
  }

  function cap(band, young, mid, older) {
    if (band === 'senior') return older;
    if (band === 'intermediate') return mid;
    return young;
  }

  function sfx(name) {
    if (root.ThinkaSfx) ThinkaSfx.play(name);
  }

  function mapOf(spec, cell) {
    return {
      cols: spec.cols, rows: spec.rows, start: spec.start, charge: spec.charge,
      walls: spec.walls || [], cell: cell
    };
  }

  function stone(n, x, y) {
    return '<g class="wd-stone" data-n="' + n + '" tabindex="0" role="button" aria-label="Stone ' + n + '">' +
      '<circle cx="' + x + '" cy="' + y + '" r="26" fill="#E8C48A" stroke="#241C35" stroke-width="4"/>' +
      '<text x="' + x + '" y="' + (y + 6) + '" text-anchor="middle" font-size="18" font-weight="800" pointer-events="none">' + n + '</text></g>';
  }

  function karooArt() {
    return '<svg class="wd-art" viewBox="0 0 900 420" role="img" aria-label="Karoo trail">' +
      '<rect width="900" height="420" rx="18" fill="#F6E4D0"/>' +
      '<ellipse cx="180" cy="90" rx="70" ry="28" fill="#fff" opacity="0.7"/>' +
      '<ellipse cx="700" cy="70" rx="90" ry="32" fill="#fff" opacity="0.55"/>' +
      '<path d="M0 250 Q 220 180 420 240 T 900 210 V420 H0 Z" fill="#C9772B"/>' +
      '<path d="M40 300 Q 240 250 460 310 T 860 280" fill="none" stroke="#F3D7B0" stroke-width="46" stroke-linecap="round"/>' +
      stone(1, 120, 292) + stone(2, 250, 278) + stone(3, 390, 292) +
      stone(4, 530, 304) + stone(5, 670, 292) +
      '<g transform="translate(760 120)">' +
        '<rect x="18" y="70" width="16" height="150" fill="#241C35"/>' +
        '<circle cx="26" cy="62" r="28" fill="#FBF6EC" stroke="#241C35" stroke-width="4"/>' +
        '<path d="M26 62 L26 18 M26 62 L62 78 M26 62 L-8 86 M26 62 L48 28" stroke="#FF5A1F" stroke-width="5"/>' +
        '<rect x="8" y="214" width="36" height="18" rx="4" fill="#FFC233" stroke="#241C35" stroke-width="3"/>' +
      '</g></svg>';
  }

  function stage(bot, prompt, play) {
    return '<div class="wd-stage"><aside class="wd-side">' + bot +
      '<p class="wd-prompt">' + prompt + '</p></aside><div class="wd-play">' + play + '</div></div>';
  }

  function scenes(band) {
    var plan = planFor(band);
    return [
      {
        id: 'meet',
        caption: cap(band, 'Tap', 'Tap the robot', 'Wake the robot to start.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage('',
            cap(band, 'Tap Thinka Bot on the trail', 'Wake Thinka Bot.', 'Tap the bot to start the steps.'),
            '<button type="button" class="wd-meet" id="xpWake">' + ctx.robot() + '</button>' + karooArt());
          ctx.setFace('asleep');
          var woke = false;
          document.getElementById('xpWake').addEventListener('click', function() {
            if (woke) return;
            woke = true;
            ctx.setFace('wave');
            sfx('tap');
            window.setTimeout(function() {
              ctx.setFace('happy');
              ctx.done();
            }, ctx.fast ? 40 : 700);
          });
        }
      },
      {
        id: 'arrows',
        caption: cap(band, 'Drag', 'Drag one arrow', 'Each arrow is one step.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Put one arrow. Bot walks.', 'Drag one arrow onto the stone.', 'Each arrow is one step.'),
            '');
          var play = ctx.root.querySelector('.wd-play');
          var api = ctx.board(mapOf(plan.scene2, plan.cell));
          play.appendChild(ctx.root.querySelector('.xp-grid'));
          api.place();
          var controls = document.createElement('div');
          controls.className = 'xp-controls';
          controls.innerHTML = ctx.slotsHtml([null]) + ctx.paletteHtml(plan.arrows);
          play.appendChild(controls);
          var running = false;
          ctx.onSlots(function() {
            if (running || api.dead) return;
            var got = ctx.readSlots();
            if (!got[0]) return;
            running = true;
            ctx.play(api, [got[0]], function(ok) {
              running = false;
              if (api.dead) return;
              if (ok) ctx.done();
              else {
                ctx.clearSlots();
                ctx.hint('Try again');
              }
            });
          });
        }
      },
      {
        id: 'order',
        caption: cap(band, 'Which?', 'Which way works?', 'Order matters. The wrong order bumps.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Which path reaches the windpump?', 'Which way works?', 'Order matters. The wrong order bumps.'),
            '');
          var play = ctx.root.querySelector('.wd-play');
          var api = ctx.board(mapOf(plan.predict, plan.cell));
          play.appendChild(ctx.root.querySelector('.xp-grid'));
          api.place();
          var choices = document.createElement('div');
          choices.className = 'xp-choices';
          choices.innerHTML =
              '<button type="button" id="xpChoiceBad" class="xp-choice" aria-label="first path">' +
              ctx.symbolsHtml(plan.predict.bad) + '</button>' +
              '<button type="button" id="xpChoiceGood" class="xp-choice" aria-label="second path">' +
              ctx.symbolsHtml(plan.predict.good) + '</button>';
          play.appendChild(choices);
          var running = false;
          function pick(steps, good) {
            if (running || api.dead) return;
            running = true;
            ctx.play(api, steps, function(ok) {
              running = false;
              if (api.dead) return;
              if (good && ok) ctx.done();
              else ctx.hint('Try again');
            });
          }
          document.getElementById('xpChoiceBad').addEventListener('click', function() {
            pick(plan.predict.bad, false);
          });
          document.getElementById('xpChoiceGood').addEventListener('click', function() {
            pick(plan.predict.good, true);
          });
        }
      },
      {
        id: 'program',
        caption: cap(band, 'Go', 'Build the steps', 'Plan the steps that reach the charger.'),
        setup: function(ctx) {
          var steps = plan.program.steps;
          var blanks = [];
          var i;
          for (i = 0; i < steps.length; i++) blanks.push(null);
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Build the steps. Then Go.', 'Build the steps to the windpump.', 'Build the steps that reach the charger.'),
            '');
          var play = ctx.root.querySelector('.wd-play');
          var api = ctx.board(mapOf(plan.program, plan.cell));
          play.appendChild(ctx.root.querySelector('.xp-grid'));
          api.place();
          var controls = document.createElement('div');
          controls.className = 'xp-controls';
          controls.innerHTML = ctx.slotsHtml(blanks) + ctx.paletteHtml(plan.arrows) +
              '<button type="button" id="xpRun" class="xp-run">Go</button>';
          play.appendChild(controls);
          var running = false;
          document.getElementById('xpRun').addEventListener('click', function() {
            if (running || api.dead) return;
            var got = ctx.readSlots();
            var seq = [];
            for (i = 0; i < got.length; i++) {
              if (got[i]) seq.push(got[i]);
            }
            if (!seq.length) {
              ctx.hint('Try again');
              return;
            }
            running = true;
            ctx.play(api, seq, function(ok) {
              running = false;
              if (api.dead) return;
              if (ok && ctx.same(got, steps)) ctx.done();
              else ctx.hint('Try again');
            });
          });
        }
      },
      {
        id: 'bug',
        caption: cap(band, 'Fix', 'Tap the wrong arrow', 'Bug hunt: one step is swapped. Tap it to fix it.'),
        setup: function(ctx) {
          var bugPlan = plan.bug;
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap the wrong arrow', 'One step is swapped. Tap it.', 'Bug hunt: one step is swapped. Tap it to fix it.'),
            '');
          var play = ctx.root.querySelector('.wd-play');
          var api = ctx.board(mapOf(plan.program, plan.cell));
          play.appendChild(ctx.root.querySelector('.xp-grid'));
          api.place();
          var controls = document.createElement('div');
          controls.className = 'xp-controls';
          controls.innerHTML = ctx.slotsHtml(bugPlan.shown);
          play.appendChild(controls);
          var slots = ctx.root.querySelectorAll('.xp-slot');
          var bug = slots[bugPlan.fixIndex];
          bug.id = 'xpBug';
          bug.classList.add('is-bug');
          bug.setAttribute('data-fix', bugPlan.fixTo);
          ctx.play(api, bugPlan.shown, function() {
            if (api.dead) return;
            ctx.hint('Try again');
          });
          bug.addEventListener('click', function() {
            if (bug.getAttribute('data-fixed') === '1' || api.dead) return;
            bug.setAttribute('data-fixed', '1');
            bug.classList.remove('is-bug');
            bug.classList.add('is-fixed');
            ctx.fillSlot(bug, bugPlan.fixTo);
            var fixed = ctx.readSlots();
            ctx.play(api, fixed, function(ok) {
              if (api.dead) return;
              if (ok) ctx.finish();
              else ctx.hint('Try again');
            });
          });
        }
      }
    ];
  }

  function query(name) {
    var match = String(root.location && root.location.search || '').match(
        new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1].replace(/\+/g, ' ')) : '';
  }

  function lessonRecord(weekNum) {
    var list = root.THINKA_LESSONS || [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].week === weekNum && list[i].player === 'sequence') return list[i];
    }
    return list[0] || null;
  }

  function boot() {
    if (!root.document || !root.document.getElementById('xpRoot') || !root.ThinkaPlayer) return;
    var requested = query('band');
    var band = (requested === 'foundation' || requested === 'intermediate' || requested === 'senior') ?
        requested : (root.ThinkaLessons ? ThinkaLessons.resolveBand().band : 'foundation');
    var weekNum = Number(query('week'));
    if (!(weekNum >= 1)) weekNum = 5;
    var lesson = lessonRecord(weekNum);
    var info = (lesson && lesson.bands && lesson.bands[band]) || {};
    var terms = lesson && lesson.bands && lesson.bands.senior && lesson.bands.senior.terms;
    root.ThinkaPlayer.start({
      scenes: scenes(band),
      band: band,
      week: lesson && lesson.week || weekNum,
      fast: query('fast') === '1',
      stay: query('stay') === '1',
      terms: terms || [],
      bands: lesson && lesson.bands,
      exerciseHref: info.exerciseHref || '',
      lessonLevels: info.levels || 1,
      progressKey: root.ThinkaLessons ?
          ThinkaLessons.progressKey(lesson && lesson.week || weekNum, 'explainer') : ''
    });
  }

  // The exercise's last scene opens a Thinka Quest level (Cycle 17: these
  // were 2D maze levels; each opens its one-for-one Quest port, and
  // &lesson=5 gives the Quest page its "← Lesson" way back).
  function mazeHref(band, grade) {
    var g = Number(grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2));
    if (g >= 6) return 'maze3d.html?id=karoo-one-step&lesson=5';
    if (g === 3) return 'maze3d.html?id=tidepool-two-stars&lesson=5';
    if (g === 2) return 'maze3d.html?id=fynbos-long-hedge&lesson=5';
    return 'maze3d.html?id=karoo-one-step&lesson=5';
  }

  function exercise(band, grade) {
    var href = mazeHref(band, grade);
    var stones = band === 'senior' ? 5 : (band === 'intermediate' ? 4 : 3);
    return [
      {
        id: 'trail1',
        caption: cap(band, 'Order', 'Tap the stones in trail order', 'A sequence is steps in order.'),
        setup: function(ctx) {
          var next = 1;
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap stone 1, then the next', 'Tap the stones in order.', 'Follow the stones in order.'),
            karooArt());
          ctx.setFace('point');
          ctx.root.querySelectorAll('.wd-stone').forEach(function(node) {
            var n = Number(node.getAttribute('data-n'));
            if (n > stones) {
              node.style.opacity = '0.35';
            }
            node.style.cursor = 'pointer';
            node.addEventListener('click', function() {
              if (n === next) {
                node.classList.add('is-on');
                node.querySelector('circle').setAttribute('fill', '#FF5A1F');
                next++;
                ctx.recordAttempt(true);
                ctx.setFace('think');
                sfx('snap');
                if (next > stones) {
                  ctx.setFace('cheer');
                  ctx.done();
                }
                return;
              }
              node.classList.add('is-bad');
              ctx.hint('Start at stone 1');
              ctx.setFace('bump');
            });
          });
        }
      },
      {
        id: 'trail2',
        caption: cap(band, 'Swap', 'Put Right then Right', 'Swapped steps miss the windpump.'),
        setup: function(ctx) {
          var need = ['Right', 'Right'];
          var at = 0;
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap Right, then Right', 'Order the two steps.', 'The swapped plan bumps.'),
            karooArt() + '<div class="wd-cards">' +
              '<button type="button" class="wd-card" id="trRight1">Right</button>' +
              '<button type="button" class="wd-card" id="trUp">Up</button>' +
              '<button type="button" class="wd-card" id="trRight2">Right</button></div>');
          function tap(ok) {
            if (!ok) {
              ctx.hint('Try again');
              ctx.setFace('bump');
              return;
            }
            at++;
            ctx.recordAttempt(true);
            if (at >= need.length) {
              ctx.setFace('cheer');
              ctx.done();
            }
          }
          ctx.root.querySelector('#trRight1').onclick = function() { tap(at === 0); };
          ctx.root.querySelector('#trRight2').onclick = function() { tap(at === 1); };
          ctx.root.querySelector('#trUp').onclick = function() { tap(false); };
        }
      },
      {
        id: 'trailplay',
        caption: cap(band, 'Trail', 'Open Thinka Quest', 'Now try Thinka Quest.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(), 'The Karoo trail is ready.',
            karooArt() + '<a class="tk-btn tk-btn--go" id="trPlay" href="' + href + '">Play</a>');
          ctx.root.querySelector('#trPlay').onclick = function() {
            try { root.localStorage.setItem('thinkaLesson_t1w5_exercise', '1'); } catch (err) {}
          };
        }
      }
    ];
  }

  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function enhanceListW5(list, band, isEx) {
    if (!(root.ThinkaW56Phaser && root.ThinkaW56Phaser.canUse())) return list;
    if (wantsPhaserMode()) {
      return [{
        id: isEx ? 'trail1' : 'meet',
        caption: '',
        setup: function(ctx) {
          root.ThinkaW56Phaser.mount(ctx.root, {
            grade: Number(ctx.grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2)),
            week: 5,
            fast: !!ctx.fast,
            onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
            onComplete: function(stats) {
              try {
                root.localStorage.setItem('thinkaLesson_t1w5_explainer', '1');
                root.localStorage.setItem('thinkaLesson_t1w5_exercise', '1');
              } catch (e) {}
              if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
                root.ThinkaClass.reportProgress('t1w5', 'exercise', stats.stars || 3);
              }
              if (ctx.finish) ctx.finish();
              else if (ctx.done) ctx.done();
            }
          });
          ctx.onCleanup(function() { if (root.ThinkaW56Phaser) root.ThinkaW56Phaser.destroy(); });
        }
      }];
    }
    return list.map(function(item) {
      var origSetup = item.setup;
      return {
        id: item.id,
        caption: item.caption,
        setup: function(ctx) {
          origSetup(ctx);
          var art = ctx.root.querySelector('.wd-art');
          if (!art || !art.parentNode) return;
          var host = root.document.createElement('div');
          host.className = 'wd-phaser-host';
          host.style.width = '100%';
          if (art.querySelector('[data-n], [data-cell], [data-tower], #trBug, button, a')) {
            art.style.maxHeight = '76px';
            art.parentNode.insertBefore(host, art);
          } else {
            art.parentNode.replaceChild(host, art);
          }
          var handle = root.ThinkaW56Phaser.mount(host, {
            grade: Number(ctx.grade) || 2,
            week: 5,
            compact: true,
            compactTotal: 3,
            fast: !!ctx.fast
          });
          if (handle) {
            var clicks = 0;
            ctx.root.addEventListener('click', function(ev) {
              if (ev.target && ev.target.closest && ev.target.closest('button, .wd-stone, .wd-card, .xp-arrow')) {
                clicks++;
                handle.setProgress(Math.min(3, clicks));
              }
            });
            ctx.onCleanup(function() { if (root.ThinkaW56Phaser) root.ThinkaW56Phaser.destroy(); });
          }
        }
      };
    });
  }

  var origSeqScenes = scenes;
  scenes = function(band) { return enhanceListW5(origSeqScenes(band), band, false); };
  var origSeqEx = exercise;
  exercise = function(band, grade) { return enhanceListW5(origSeqEx(band, grade), band, true); };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.sequence = {id: 'sequence', scenes: scenes, exercise: exercise};
  root.ThinkaSequence = {plans: PLANS, scenes: scenes, exercise: exercise};

  if (root.document && !root.ThinkaLessonLoad) {
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
