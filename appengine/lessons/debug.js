/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 8 — Debugging in Fix-it Depot, then the Signal Tower checkpoint,
 * then (straight after the tower, no tap-through) the showcase piece for
 * the parent report (lessons/showcase.js, thinkaShowcase_t1).
 */
(function(root) {
  var LAMP = ['#FF5A1F', '#8B6CF6', '#14B8A6', '#FF6FA3', '#C9772B', '#1FA463', '#3FA9F5', '#FFC233'];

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

  function depotArt(bug) {
    return '<svg class="wd-art" viewBox="0 0 900 420" role="img" aria-label="Fix-it Depot">' +
      '<rect width="900" height="420" rx="18" fill="#2A2147"/>' +
      '<rect x="80" y="250" width="740" height="90" rx="12" fill="#3D335C" stroke="#FBF6EC" stroke-width="4"/>' +
      '<rect x="140" y="150" width="160" height="80" rx="12" fill="#FBF6EC" stroke="#241C35" stroke-width="4"/>' +
      '<text x="220" y="198" text-anchor="middle" font-size="28" font-weight="800">Right</text>' +
      '<rect x="370" y="150" width="160" height="80" rx="12" fill="' + (bug ? '#8B6CF6' : '#FBF6EC') +
        '" stroke="#241C35" stroke-width="4"/>' +
      '<text x="450" y="198" text-anchor="middle" font-size="28" font-weight="800">' + (bug ? 'Up' : 'Right') + '</text>' +
      '<rect x="600" y="150" width="160" height="80" rx="12" fill="#FBF6EC" stroke="#241C35" stroke-width="4"/>' +
      '<text x="680" y="198" text-anchor="middle" font-size="28" font-weight="800">Right</text>' +
      '<path class="wd-trace' + (bug ? ' is-bug' : '') + '" d="M160 280 H' + (bug ? '450' : '740') + '"/>' +
      '</svg>';
  }

  function towerArt(lit, finish) {
    var html = '<svg class="wd-art wd-tower-art" viewBox="0 0 420 640" role="img" aria-label="Signal Tower">' +
      '<rect width="420" height="640" rx="18" fill="#1B1530"/>' +
      '<ellipse cx="210" cy="600" rx="150" ry="22" fill="#3D335C"/>' +
      '<path d="M150 560 L170 120 H250 L270 560 Z" fill="#3D335C" stroke="#FBF6EC" stroke-width="5"/>' +
      '<rect x="156" y="78" width="108" height="48" rx="10" fill="#FF5A1F" stroke="#FBF6EC" stroke-width="4"/>' +
      '<polygon points="210,18 228,78 192,78" fill="#FFC233" stroke="#FBF6EC" stroke-width="3"/>';
    var i;
    for (i = 0; i < 8; i++) {
      var y = 150 + i * 48;
      var on = i < lit;
      html += '<circle class="wd-tower-lamp' + (on ? ' is-on' : '') + (i === lit && !finish ? ' is-now' : '') +
        '" cx="210" cy="' + y + '" r="18" fill="' + (on ? LAMP[i] : '#F2EADB') +
        '" stroke="#241C35" stroke-width="3"/>';
      if (on) {
        html += '<circle cx="210" cy="' + y + '" r="26" fill="' + LAMP[i] + '" opacity="0.28"/>';
      }
    }
    if (finish) {
      html += '<text x="210" y="620" text-anchor="middle" font-size="22" font-weight="800" fill="#FFC233">Term 1 lit</text>';
    }
    return html + '</svg>';
  }

  function miniLaptop() {
    return '<svg class="wd-mini" viewBox="0 0 360 240" role="img" aria-label="Laptop">' +
      '<rect x="40" y="18" width="280" height="130" rx="12" fill="#FBF6EC" stroke="#241C35" stroke-width="4"/>' +
      '<rect class="wd-hit" data-tower="screen" x="58" y="34" width="244" height="96" rx="8" fill="#DDF0FE" stroke="#241C35" stroke-width="3"/>' +
      '<rect x="28" y="150" width="304" height="70" rx="10" fill="#F2EADB" stroke="#241C35" stroke-width="4"/>' +
      '<rect class="wd-hit" data-tower="keys" x="70" y="164" width="220" height="28" rx="6" fill="#FFFFFF" stroke="#241C35" stroke-width="3"/>' +
      '</svg>';
  }

  function scenes(band) {
    return [
      {
        id: 'spot',
        caption: cap(band, 'Bug!', 'The signal stops at the bug', 'Find the step that stops the plan.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(),
            cap(band, 'Tap the wrong step', 'The trace turns purple at the bug.', 'Predict where it stops, then tap that step.'),
            depotArt(true) + '<div class="wd-row">' +
              '<button type="button" class="wd-step" data-ok="1">Right</button>' +
              '<button type="button" class="wd-step is-bad" id="trBug" data-ok="0">Up</button>' +
              '<button type="button" class="wd-step" data-ok="1">Right</button></div>');
          ctx.setFace('think');
          ctx.root.querySelectorAll('.wd-step').forEach(function(btn) {
            btn.onclick = function() {
              if (btn.id === 'trBug') {
                ctx.recordAttempt(true);
                ctx.setFace('encourage');
                sfx('snap');
                ctx.done();
                return;
              }
              bump(ctx, 'Bugs are normal. Tap the purple step.');
            };
          });
        }
      },
      {
        id: 'fix',
        caption: cap(band, 'Fix', 'Change one step, then run', 'One change, then run.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(), 'Change Up to Right, then Run.',
            depotArt(true) + '<div class="wd-row">' +
              '<button type="button" class="wd-step">Right</button>' +
              '<button type="button" class="wd-step is-bad" id="trFix">Up</button></div>' +
            '<button type="button" class="wd-card" id="trRun">Run</button>');
          var fixed = false;
          ctx.root.querySelector('#trFix').onclick = function() {
            fixed = true;
            this.textContent = 'Right';
            this.classList.remove('is-bad');
            this.classList.add('is-on');
            ctx.root.querySelector('.wd-art').outerHTML = depotArt(false);
            sfx('tap');
          };
          ctx.root.querySelector('#trRun').onclick = function() {
            if (!fixed) {
              bump(ctx, 'Fix the step first');
              return;
            }
            ctx.recordAttempt(true);
            ctx.setFace('proud');
            sfx('stamp');
            ctx.finish();
          };
        }
      }
    ];
  }

  function challengeHtml(index, band) {
    if (index === 0) {
      return miniLaptop();
    }
    if (index === 1) {
      return '<svg class="wd-mini" viewBox="0 0 360 240"><rect width="360" height="240" rx="16" fill="#1B1530"/>' +
        '<circle class="wd-hit" data-tower="firefly" cx="180" cy="120" r="28" fill="#FFE066" stroke="#FBF6EC" stroke-width="4"/>' +
        '<circle cx="80" cy="70" r="10" fill="#8B6CF6"/><circle cx="280" cy="170" r="8" fill="#8B6CF6"/></svg>';
    }
    if (index === 2) {
      return '<div class="wd-keys">' +
        ['A', 'S', 'D', 'F', 'G', 'H', 'J'].map(function(k) {
          return '<button type="button" class="wd-card wd-hit" data-tower="' + k + '">' + k + '</button>';
        }).join('') + '</div>';
    }
    if (index === 3) {
      return '<div class="wd-keys">' +
        '<button type="button" class="wd-card wd-hit" data-tower="shift">Shift</button>' +
        '<button type="button" class="wd-card wd-hit" data-tower="a">a</button>' +
        '<button type="button" class="wd-card wd-hit" data-tower="A">A</button></div>';
    }
    if (index === 4) {
      return '<div class="wd-row">' +
        '<button type="button" class="wd-step wd-hit" data-tower="1">1</button>' +
        '<button type="button" class="wd-step wd-hit" data-tower="2">2</button>' +
        '<button type="button" class="wd-step wd-hit" data-tower="3">3</button></div>';
    }
    if (index === 5) {
      return '<div class="wd-cards">' +
        '<button type="button" class="wd-card wd-hit" data-tower="long">Right right up up left</button>' +
        '<button type="button" class="wd-card wd-hit" data-tower="short">Right up right</button></div>';
    }
    if (index === 6) {
      return '<div class="wd-row" id="twWaves">～ ～ ～ ～</div>' +
        '<button type="button" class="wd-card wd-hit" data-tower="repeat">Repeat 4</button>';
    }
    return '<div class="wd-row">' +
      '<button type="button" class="wd-step wd-hit" data-tower="ok">Right</button>' +
      '<button type="button" class="wd-step wd-hit is-bad" data-tower="bug">Up</button>' +
      '<button type="button" class="wd-step wd-hit" data-tower="ok">Right</button></div>';
  }

  function promptFor(index, band) {
    var young = [
      'Tap the screen',
      'Tap the glowing firefly',
      'Tap the F key',
      'Tap Shift, then A',
      'Tap stones 1, 2, 3',
      'Tap the shorter path',
      'Fold the waves into Repeat 4',
      'Tap the bug'
    ];
    var older = [
      'Tap the output that shows pictures',
      'Pop the firefly',
      'Tap home-row F',
      'Make a capital A',
      'Walk the stones in order',
      'Choose the shorter algorithm',
      'Fold the repeat',
      'Tap the step that stops the signal'
    ];
    return band === 'foundation' ? young[index] : older[index];
  }

  function exercise(band) {
    var rounds = [];
    var i;
    for (i = 0; i < 8; i++) {
      (function(index) {
        rounds.push({
          id: 'tower' + (index + 1),
          caption: 'Signal Tower · lamp ' + (index + 1),
          setup: function(ctx) {
            ctx.root.innerHTML = '<div class="wd-stage wd-stage--tower">' +
              '<aside class="wd-side">' + ctx.robot() +
              '<p class="wd-prompt">' + promptFor(index, band) + '</p></aside>' +
              '<div class="wd-play wd-play--tower">' + towerArt(index) +
              '<div class="wd-challenge">' + challengeHtml(index, band) + '</div></div></div>';
            ctx.setFace(index === 0 ? 'point' : 'think');
            ctx.setFace('think');
            var step = 0;
            var shift = false;
            function win() {
              ctx.recordAttempt(true, {partsCorrectFirstTry: 1});
              ctx.setFace('cheer');
              sfx('star');
              var art = ctx.root.querySelector('.wd-tower-art');
              if (art) art.outerHTML = towerArt(index + 1);
              if (index >= 7) {
                ctx.done();
                return;
              }
              ctx.done();
            }
            ctx.root.querySelectorAll('.wd-hit').forEach(function(node) {
              node.addEventListener('click', function() {
                var id = node.getAttribute('data-tower');
                if (index === 0 && id === 'screen') return win();
                if (index === 1 && id === 'firefly') return win();
                if (index === 2 && id === 'F') return win();
                if (index === 3) {
                  if (id === 'shift') {
                    shift = true;
                    node.classList.add('is-on');
                    ctx.setFace('point');
                    sfx('tap');
                    return;
                  }
                  if (shift && id === 'A') return win();
                  bump(ctx, 'Shift, then A');
                  return;
                }
                if (index === 4) {
                  if (Number(id) === step + 1) {
                    step++;
                    node.classList.add('is-on');
                    ctx.setFace('think');
                    sfx('snap');
                    if (step >= 3) win();
                    return;
                  }
                  bump(ctx, 'Start at stone 1');
                  return;
                }
                if (index === 5 && id === 'short') return win();
                if (index === 6 && id === 'repeat') return win();
                if (index === 7 && id === 'bug') return win();
                bump(ctx, 'Try again');
              });
            });
          }
        });
      })(i);
    }
    rounds.push({
      id: 'towerfinish',
      caption: 'Term 1 is lit',
      setup: function(ctx) {
        ctx.root.innerHTML = '<div class="wd-stage wd-stage--tower">' +
          '<aside class="wd-side">' + ctx.robot() +
          '<p class="wd-prompt">Every lamp is on. You finished Term 1.</p></aside>' +
          '<div class="wd-play wd-play--tower">' + towerArt(8, true) +
          '<p class="wd-finish">The Signal Tower is shining. Well done.</p></div></div>';
        ctx.setFace('proud');
        sfx('badge');
        // On to the showcase piece by itself; the lesson finishes when it is saved.
        root.setTimeout(function() {
          if (root.ThinkaShowcase) {
            ctx.advance();
          } else if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
            ThinkaPlayer.finishExercise();
          }
        }, ctx.fast ? 40 : 1400);
      }
    });
    rounds.push({
      id: 'showcase',
      caption: 'Make your picture',
      setup: function(ctx) {
        if (!root.ThinkaShowcase) {
          if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
            ThinkaPlayer.finishExercise();
          }
          return;
        }
        ThinkaShowcase.setup(ctx, {
          grade: ctx.grade,
          onSaved: function() {
            root.setTimeout(function() { ctx.advance(); }, ctx.fast ? 40 : 1200);
          }
        });
      }
    });
    return rounds;
  }

  function wantsPhaserMode() {
    return /[?&]mode=phaser(?:&|$)/.test(String((root.location && root.location.search) || ''));
  }

  function enhanceListW8(list, band, isEx) {
    if (!(root.ThinkaW8Phaser && root.ThinkaW8Phaser.canUse())) return list;
    if (wantsPhaserMode()) {
      return [{
        id: isEx ? 'tower1' : 'spot',
        caption: '',
        setup: function(ctx) {
          root.ThinkaW8Phaser.mount(ctx.root, {
            grade: Number(ctx.grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2)),
            kind: isEx ? 'launch' : 'debug',
            fast: !!ctx.fast,
            onAttempt: function(ok) { if (ctx.recordAttempt) ctx.recordAttempt(ok); },
            onComplete: function(stats) {
              try {
                root.localStorage.setItem('thinkaLesson_t1w8_explainer', '1');
                root.localStorage.setItem('thinkaLesson_t1w8_exercise', '1');
              } catch (e) {}
              if (root.ThinkaClass && root.ThinkaClass.reportProgress) {
                root.ThinkaClass.reportProgress('t1w8', 'exercise', stats.stars || 3);
              }
              if (ctx.finish) ctx.finish();
              else if (ctx.done) ctx.done();
            }
          });
          ctx.onCleanup(function() { if (root.ThinkaW8Phaser) root.ThinkaW8Phaser.destroy(); });
        }
      }];
    }
    return list.map(function(item) {
      if (item.id === 'showcase') return item;
      var origSetup = item.setup;
      return {
        id: item.id,
        caption: item.caption,
        setup: function(ctx) {
          origSetup(ctx);
          var art = ctx.root.querySelector('.wd-art');
          if (!art || !art.parentNode) return;
          var isTower = String(item.id || '').indexOf('tower') === 0;
          var host = root.document.createElement('div');
          host.className = 'wd-phaser-host';
          host.style.width = '100%';
          if (art.querySelector('[data-n], [data-cell], [data-tower], #trBug, button, a')) {
            art.style.maxHeight = '76px';
            art.parentNode.insertBefore(host, art);
          } else {
            art.parentNode.replaceChild(host, art);
          }
          var handle = root.ThinkaW8Phaser.mount(host, {
            grade: Number(ctx.grade) || 2,
            kind: isTower ? 'launch' : 'debug',
            lampsLit: isTower ? Math.max(1, Number(String(item.id).replace(/[^0-9]/g, '')) || 8) : 0,
            compact: true,
            fast: !!ctx.fast
          });
          if (handle) {
            ctx.root.addEventListener('click', function(ev) {
              if (!ev.target || !ev.target.closest) return;
              if (ev.target.closest('#trBug')) handle.squashBug();
              else if (ev.target.closest('[data-tower]')) handle.setLamps(8);
            });
            ctx.onCleanup(function() { if (root.ThinkaW8Phaser) root.ThinkaW8Phaser.destroy(); });
          }
        }
      };
    });
  }

  var origDbScenes = scenes;
  scenes = function(band) { return enhanceListW8(origDbScenes(band), band, false); };
  var origDbEx = exercise;
  exercise = function(band) { return enhanceListW8(origDbEx(band), band, true); };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.debug = {id: 'debug', scenes: scenes, exercise: exercise};
})(typeof window !== 'undefined' ? window : globalThis);
