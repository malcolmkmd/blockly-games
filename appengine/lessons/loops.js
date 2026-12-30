/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 7 — Loops. Tidepool Coast.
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

  function tideArt(pattern) {
    var html = '<svg class="wd-art" viewBox="0 0 900 420" role="img" aria-label="Tidepool">' +
      '<rect width="900" height="420" rx="18" fill="#D5F6F1"/>' +
      '<ellipse cx="450" cy="250" rx="340" ry="120" fill="#14B8A6" stroke="#241C35" stroke-width="5"/>' +
      '<ellipse cx="450" cy="250" rx="250" ry="78" fill="#7EE0D6"/>';
    var items = pattern || ['wave', 'rock', 'wave', 'rock', 'ask'];
    items.forEach(function(kind, i) {
      var x = 160 + i * 140;
      if (kind === 'wave') {
        html += '<path d="M' + (x - 36) + ' 250 Q ' + x + ' 210 ' + (x + 36) + ' 250" fill="none" stroke="#FBF6EC" stroke-width="10"/>';
      } else if (kind === 'rock') {
        html += '<ellipse cx="' + x + '" cy="258" rx="28" ry="18" fill="#6B5344" stroke="#241C35" stroke-width="4"/>';
      } else {
        html += '<circle cx="' + x + '" cy="250" r="26" fill="#FFC233" stroke="#241C35" stroke-width="4"/>' +
          '<text x="' + x + '" y="258" text-anchor="middle" font-size="28" font-weight="800">?</text>';
      }
    });
    return html + '</svg>';
  }

  function lightArt(turns) {
    return '<svg class="wd-art" viewBox="0 0 900 420" role="img" aria-label="Lighthouse">' +
      '<rect width="900" height="420" rx="18" fill="#D5F6F1"/>' +
      '<rect x="0" y="300" width="900" height="120" fill="#14B8A6"/>' +
      '<rect x="400" y="120" width="100" height="200" fill="#FBF6EC" stroke="#241C35" stroke-width="5"/>' +
      '<rect x="388" y="88" width="124" height="40" rx="8" fill="#FF5A1F" stroke="#241C35" stroke-width="4"/>' +
      '<g class="wd-beam"><polygon points="450,108 820,40 820,176" fill="#FFC233" opacity="0.7"/></g>' +
      '<text x="450" y="390" text-anchor="middle" font-size="28" font-weight="800" fill="#241C35">Turns: ' +
      turns + '</text></svg>';
  }

  function scenes(band) {
    return [
      {
        id: 'waves',
        caption: cap(band, 'Next wave', 'Tap what comes next', 'Waves repeat. Find the pattern.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(), 'Wave, rock, wave, rock, ?',
            tideArt() + '<div class="wd-cards">' +
              '<button type="button" class="wd-card" id="trWave">Wave</button>' +
              '<button type="button" class="wd-card" id="trRock">Rock</button></div>');
          ctx.root.querySelector('#trWave').onclick = function() {
            ctx.recordAttempt(true);
            ctx.setFace('cheer');
            sfx('snap');
            ctx.done();
          };
          ctx.root.querySelector('#trRock').onclick = function() {
            bump(ctx, 'Wave comes next');
          };
        }
      },
      {
        id: 'fold',
        caption: cap(band, 'Squash', 'Fold six arrows into repeat 6', 'A loop (repeat) does the same steps with fewer blocks.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap Repeat 6 to fold the arrows', 'Fold six arrows into repeat 6.', 'Six same steps fold into one repeat.'),
            tideArt(['wave', 'wave', 'wave', 'wave', 'wave', 'wave']) +
            '<div class="wd-row" id="trArrows">→ → → → → →</div>' +
            '<button type="button" class="wd-card" id="trRepeat">Repeat 6</button>');
          ctx.root.querySelector('#trRepeat').onclick = function() {
            ctx.root.querySelector('#trArrows').textContent = 'Repeat 6: →';
            ctx.recordAttempt(true);
            ctx.setFace('proud');
            sfx('stamp');
            ctx.done();
          };
        }
      },
      {
        id: 'dial',
        caption: cap(band, 'How many?', 'Turn the beam the right number of times', 'Count first, then set the repeat number.'),
        setup: function(ctx) {
          var need = band === 'senior' ? 5 : 3;
          var n = 1;
          ctx.root.innerHTML = stage(ctx.robot(), 'The beam must go round ' + need + ' times.',
            lightArt(n) + '<div class="wd-cards">' +
              '<button type="button" class="wd-card" id="trMinus">−</button>' +
              '<button type="button" class="wd-card" id="trPlus">+</button>' +
              '<button type="button" class="wd-card" id="trSet">Set</button></div>');
          function paint() {
            ctx.root.querySelector('.wd-art').outerHTML = lightArt(n);
          }
          ctx.root.querySelector('#trPlus').onclick = function() { n++; paint(); sfx('tick'); };
          ctx.root.querySelector('#trMinus').onclick = function() { n = Math.max(1, n - 1); paint(); };
          ctx.root.querySelector('#trSet').onclick = function() {
            if (n === need) {
              ctx.recordAttempt(true);
              ctx.setFace('cheer');
              ctx.finish();
              return;
            }
            bump(ctx, 'Count the turns');
          };
        }
      }
    ];
  }

  function mazeHref(band, grade) {
    var g = Number(grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2));
    // Thinka Quest levels (Cycle 17: the 2D maze levels' ports).
    if (g >= 4) return 'maze3d.html?id=tidepool-sandy-stretch&lesson=7';
    if (g === 3) return 'maze3d.html?id=safari-loop-in-a-loop&lesson=7';
    if (g === 2) return 'maze3d.html?id=tidepool-sandy-stretch&lesson=7';
    return 'maze3d.html?id=karoo-long-then-right&lesson=7';
  }

  function exercise(band, grade) {
    var href = mazeHref(band, grade);
    return [
      {
        id: 'tide1',
        caption: cap(band, 'Repeat', 'Clap, clap, clap — use a loop', 'Spot the repeat.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap the four waves, then fold them', 'Fold the repeating waves.', 'Spot the repeat.'),
            tideArt(['wave', 'wave', 'wave', 'wave']) +
            '<div class="wd-row" id="trCount">Tap each wave</div>' +
            '<button type="button" class="wd-card" id="trLoop">Repeat 4</button>');
          ctx.setFace('point');
          var taps = 0;
          ctx.root.querySelector('.wd-art').addEventListener('click', function() {
            taps++;
            ctx.root.querySelector('#trCount').textContent = 'Wave ' + Math.min(taps, 4) + ' of 4';
            ctx.setFace('think');
            sfx('tick');
          });
          ctx.root.querySelector('#trLoop').onclick = function() {
            if (taps < 4) {
              bump(ctx, 'Tap the four waves first');
              return;
            }
            ctx.root.querySelector('#trCount').textContent = 'Repeat 4: wave';
            ctx.recordAttempt(true);
            ctx.setFace('cheer');
            ctx.done();
          };
        }
      },
      {
        id: 'tideplay',
        caption: cap(band, 'Tide trail', 'Open Thinka Quest', 'Now try Thinka Quest.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(), 'The tide trail is ready.',
            lightArt(3) + '<a class="tk-btn tk-btn--go" id="trPlay" href="' + href + '">Play</a>');
          ctx.root.querySelector('#trPlay').onclick = function() {
            try { root.localStorage.setItem('thinkaLesson_t1w7_exercise', '1'); } catch (err) {}
          };
        }
      }
    ];
  }

  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function enhanceListW7(list, band, isEx) {
    if (!(root.ThinkaW7Phaser && root.ThinkaW7Phaser.canUse())) return list;
    if (wantsPhaserMode()) {
      return [{
        id: isEx ? 'tide1' : 'waves',
        caption: '',
        setup: function(ctx) {
          root.ThinkaW7Phaser.mount(ctx.root, {
            grade: Number(ctx.grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2)),
            fast: !!ctx.fast,
            onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
            onComplete: function(stats) {
              try {
                root.localStorage.setItem('thinkaLesson_t1w7_explainer', '1');
                root.localStorage.setItem('thinkaLesson_t1w7_exercise', '1');
              } catch (e) {}
              if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
                root.ThinkaClass.reportProgress('t1w7', 'exercise', stats.stars || 3);
              }
              if (ctx.finish) ctx.finish();
              else if (ctx.done) ctx.done();
            }
          });
          ctx.onCleanup(function() { if (root.ThinkaW7Phaser) root.ThinkaW7Phaser.destroy(); });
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
          var handle = root.ThinkaW7Phaser.mount(host, {
            grade: Number(ctx.grade) || 2,
            compact: true,
            fast: !!ctx.fast
          });
          if (handle) {
            var taps = 0;
            ctx.root.addEventListener('click', function(ev) {
              if (ev.target && ev.target.closest && ev.target.closest('button')) {
                taps++;
                handle.pulseWave(taps);
              }
            });
            ctx.onCleanup(function() { if (root.ThinkaW7Phaser) root.ThinkaW7Phaser.destroy(); });
          }
        }
      };
    });
  }

  var origLpScenes = scenes;
  scenes = function(band) { return enhanceListW7(origLpScenes(band), band, false); };
  var origLpEx = exercise;
  exercise = function(band, grade) { return enhanceListW7(origLpEx(band, grade), band, true); };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.loops = {id: 'loops', scenes: scenes, exercise: exercise};
})(typeof window !== 'undefined' ? window : globalThis);
