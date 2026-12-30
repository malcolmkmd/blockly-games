/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 6 — Algorithms. Fynbos Garden. Plan, then run.
 */
(function(root) {
  function cap(band, young, mid, older) {
    if (band === 'senior') return older;
    if (band === 'intermediate') return mid;
    return young;
  }

  function sfx(name) {
    if (root.ThinkaSfx) ThinkaSfx.play(name);
  }

  function bump(ctx, text) {
    ctx.recordAttempt(false);
    ctx.hint(text || 'Try again');
    ctx.setFace('bump');
    sfx('bonk');
    root.setTimeout(function() { ctx.setFace('encourage'); }, 600);
  }

  function stage(bot, prompt, play) {
    return '<div class="wd-stage"><aside class="wd-side">' + bot +
      '<p class="wd-prompt">' + prompt + '</p></aside><div class="wd-play">' + play + '</div></div>';
  }

  function gardenArt(opts) {
    opts = opts || {};
    var seedY = opts.seedOnTop ? 168 : 214;
    return '<svg class="wd-art" viewBox="0 0 900 420" role="img" aria-label="Fynbos garden">' +
      '<rect width="900" height="420" rx="18" fill="#DAF5E6"/>' +
      '<ellipse cx="160" cy="80" rx="70" ry="26" fill="#fff" opacity="0.7"/>' +
      '<path d="M0 250 Q 240 190 480 250 T 900 220 V420 H0 Z" fill="#1FA463"/>' +
      '<rect x="180" y="230" width="540" height="120" rx="18" fill="#8B5A2B" stroke="#241C35" stroke-width="5"/>' +
      '<ellipse cx="450" cy="' + seedY + '" rx="22" ry="14" fill="#FFC233" stroke="#241C35" stroke-width="4"/>' +
      '<g transform="translate(700 150)">' +
        '<circle cx="40" cy="70" r="36" fill="#FF6FA3" stroke="#241C35" stroke-width="4"/>' +
        '<circle cx="40" cy="70" r="14" fill="#FFC233"/>' +
        '<rect x="34" y="104" width="12" height="50" fill="#1FA463" stroke="#241C35" stroke-width="3"/>' +
      '</g>' +
      '<g class="wd-bed" data-bed="soil">' +
        '<rect x="210" y="250" width="90" height="70" rx="10" fill="#C9772B" stroke="#241C35" stroke-width="3"/>' +
        '<text x="255" y="292" text-anchor="middle" font-size="18" font-weight="800" fill="#241C35">Dig</text>' +
      '</g>' +
      '<text x="450" y="400" text-anchor="middle" font-size="20" font-weight="800" fill="#241C35">Protea</text>' +
      '</svg>';
  }

  function pathArt(lit) {
    lit = lit || 0;
    function cell(id, x, label) {
      var on = lit >= id;
      return '<g class="wd-cell" data-cell="' + label + '">' +
        '<rect x="' + x + '" y="160" width="140" height="140" rx="18" fill="' + (on ? '#FF5A1F' : '#FBF6EC') +
        '" stroke="#241C35" stroke-width="5"/>' +
        '<text x="' + (x + 70) + '" y="242" text-anchor="middle" font-size="36" font-weight="800" fill="#241C35">' +
        label + '</text></g>';
    }
    return '<svg class="wd-art" viewBox="0 0 900 420" role="img" aria-label="Garden path">' +
      '<rect width="900" height="420" rx="18" fill="#DAF5E6"/>' +
      '<path d="M80 230 H820" stroke="#1FA463" stroke-width="18"/>' +
      cell(1, 120, 'A') + cell(2, 380, 'B') + cell(3, 640, 'C') +
      '<text x="710" y="340" text-anchor="middle" font-size="18" font-weight="800" fill="#241C35">Protea</text>' +
      '</svg>';
  }

  var RECIPE = ['Dig', 'Seed', 'Cover', 'Water'];

  function scenes(band) {
    return [
      {
        id: 'recipe',
        caption: cap(band, 'Plant', 'Put the recipe in order', 'A wrong order leaves the seed on top.'),
        setup: function(ctx) {
          var next = 0;
          var order = band === 'foundation' ? RECIPE.slice() : ['Water', 'Cover', 'Dig', 'Seed'];
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap Dig first', 'Tap the steps in garden order.', 'Put the planting steps in order.'),
            gardenArt() + '<div class="wd-cards" id="trRecipe">' + order.map(function(name) {
              return '<button type="button" class="wd-card" data-step="' + name + '">' + name + '</button>';
            }).join('') + '</div>');
          ctx.root.querySelectorAll('.wd-card').forEach(function(btn) {
            btn.onclick = function() {
              if (btn.getAttribute('data-step') === RECIPE[next]) {
                btn.classList.add('is-on');
                btn.disabled = true;
                next++;
                ctx.recordAttempt(true);
                sfx('tap');
                if (next >= RECIPE.length) {
                  ctx.root.querySelector('.wd-play').insertAdjacentHTML('afterbegin', gardenArt());
                  ctx.setFace('cheer');
                  ctx.done();
                }
                return;
              }
              btn.classList.add('is-bad');
              ctx.root.querySelector('.wd-art').outerHTML = gardenArt({seedOnTop: true});
              bump(ctx, cap(band, 'Dig first', 'Start with Dig.', 'The seed cannot go on packed soil.'));
            };
          });
        }
      },
      {
        id: 'plan',
        caption: cap(band, 'Plan', 'Trace the path with your finger first', 'Plan the route before you run.'),
        setup: function(ctx) {
          var need = ['A', 'B', 'C'];
          var at = 0;
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap A, then B, then C', 'Trace A to C before Go.', 'Plan the watering route, then run.'),
            pathArt(0) + '<div class="wd-row">' +
              '<button type="button" class="wd-step" data-cell="A">A</button>' +
              '<button type="button" class="wd-step" data-cell="B">B</button>' +
              '<button type="button" class="wd-step" data-cell="C">C protea</button></div>');
          ctx.root.querySelectorAll('.wd-step').forEach(function(btn) {
            btn.onclick = function() {
              if (btn.getAttribute('data-cell') === need[at]) {
                btn.classList.add('is-on');
                at++;
                ctx.root.querySelector('.wd-art').outerHTML = pathArt(at);
                ctx.recordAttempt(true);
                sfx('snap');
                if (at >= need.length) {
                  ctx.setFace('proud');
                  ctx.done();
                }
                return;
              }
              bump(ctx, 'Follow the path');
            };
          });
        }
      },
      {
        id: 'twoways',
        caption: cap(band, 'Shorter', 'Two plans both work. Tap the shorter one.', 'Both plans work. Which is shorter?'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Which is shorter?', 'Both reach the protea. Tap the shorter plan.', 'Which plan uses fewer steps?'),
            pathArt(3) + '<div class="wd-cards">' +
              '<button type="button" class="wd-card" id="trLong">Right, right, up, up, left · 5</button>' +
              '<button type="button" class="wd-card" id="trShort">Right, up, right · 3</button></div>');
          ctx.root.querySelector('#trShort').onclick = function() {
            ctx.recordAttempt(true);
            ctx.setFace('cheer');
            sfx('stamp');
            ctx.finish();
          };
          ctx.root.querySelector('#trLong').onclick = function() {
            bump(ctx, cap(band, 'Pick the short one', 'Count the steps.', 'The shorter plan is quicker.'));
          };
        }
      }
    ];
  }

  function mazeHref(band, grade) {
    var g = Number(grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2));
    // Thinka Quest levels (Cycle 17: the 2D maze levels' ports); Grade 3 draws in Turtle.
    if (g >= 6) return 'maze3d.html?id=karoo-one-step&lesson=6';
    if (g >= 4) return 'maze3d.html?id=firefly-left-spiral&lesson=6';
    if (g === 3) return 'turtle.html?level=1&lesson=6';
    if (g === 2) return 'maze3d.html?id=fynbos-garden-walk&lesson=6';
    return 'maze3d.html?id=karoo-one-bend&lesson=6';
  }

  function exercise(band, grade) {
    var href = mazeHref(band, grade);
    return [
      {
        id: 'garden1',
        caption: cap(band, 'Plan first', 'Show the plan, then run', 'Plan, then run.'),
        setup: function(ctx) {
          var planned = false;
          var need = ['A', 'B', 'C'];
          var at = 0;
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap A, then B, then C. Then Run.', 'Trace the plan, then run.', 'Plan, then run.'),
            pathArt(0) + '<div class="wd-cards">' +
              '<button type="button" class="wd-card" id="trRun">Run</button></div>');
          ctx.setFace('point');
          ctx.root.querySelector('.wd-play').addEventListener('click', function(ev) {
            var cell = ev.target.closest && ev.target.closest('.wd-cell');
            if (!cell) return;
            if (cell.getAttribute('data-cell') === need[at]) {
              at++;
              planned = at >= need.length;
              ctx.root.querySelector('.wd-art').outerHTML = pathArt(at);
              ctx.setFace(planned ? 'proud' : 'think');
              sfx('tap');
              return;
            }
            bump(ctx, 'Follow the path');
          });
          ctx.root.querySelector('#trRun').onclick = function() {
            if (!planned) {
              bump(ctx, 'Plan first');
              return;
            }
            ctx.recordAttempt(true);
            ctx.setFace('cheer');
            ctx.done();
          };
        }
      },
      {
        id: 'gardenplay',
        caption: cap(band, 'Garden trail', 'Open Thinka Quest', 'Now try Thinka Quest.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(), 'The garden trail is ready.',
            gardenArt() + '<a class="tk-btn tk-btn--go" id="trPlay" href="' + href + '">Play</a>');
          ctx.root.querySelector('#trPlay').onclick = function() {
            try { root.localStorage.setItem('thinkaLesson_t1w6_exercise', '1'); } catch (err) {}
          };
        }
      }
    ];
  }

  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function enhanceListW6(list, band, isEx) {
    if (!(root.ThinkaW56Phaser && root.ThinkaW56Phaser.canUse())) return list;
    if (wantsPhaserMode()) {
      return [{
        id: isEx ? 'garden1' : 'recipe',
        caption: '',
        setup: function(ctx) {
          root.ThinkaW56Phaser.mount(ctx.root, {
            grade: Number(ctx.grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2)),
            week: 6,
            fast: !!ctx.fast,
            onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
            onComplete: function(stats) {
              try {
                root.localStorage.setItem('thinkaLesson_t1w6_explainer', '1');
                root.localStorage.setItem('thinkaLesson_t1w6_exercise', '1');
              } catch (e) {}
              if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
                root.ThinkaClass.reportProgress('t1w6', 'exercise', stats.stars || 3);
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
            week: 6,
            compact: true,
            compactTotal: 4,
            fast: !!ctx.fast
          });
          if (handle) {
            var clicks = 0;
            ctx.root.addEventListener('click', function(ev) {
              if (ev.target && ev.target.closest && ev.target.closest('button, .wd-card, .wd-cell')) {
                clicks++;
                handle.setProgress(Math.min(4, clicks));
              }
            });
            ctx.onCleanup(function() { if (root.ThinkaW56Phaser) root.ThinkaW56Phaser.destroy(); });
          }
        }
      };
    });
  }

  var origAlgScenes = scenes;
  scenes = function(band) { return enhanceListW6(origAlgScenes(band), band, false); };
  var origAlgEx = exercise;
  exercise = function(band, grade) { return enhanceListW6(origAlgEx(band, grade), band, true); };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.algorithm = {id: 'algorithm', scenes: scenes, exercise: exercise};
})(typeof window !== 'undefined' ? window : globalThis);
