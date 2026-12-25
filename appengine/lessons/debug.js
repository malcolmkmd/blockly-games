/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 8 — Debugging in Fix-it Depot, then the Signal Tower checkpoint.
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

  function towerArt(lit) {
    var html = '<svg class="wd-art" viewBox="0 0 900 420" role="img" aria-label="Signal Tower">' +
      '<rect width="900" height="420" rx="18" fill="#2A2147"/>' +
      '<rect x="390" y="70" width="120" height="300" rx="12" fill="#3D335C" stroke="#FBF6EC" stroke-width="5"/>';
    var i;
    for (i = 0; i < 8; i++) {
      html += '<circle cx="450" cy="' + (100 + i * 32) + '" r="12" fill="' +
        (i < lit ? LAMP[i] : '#F2EADB') + '" stroke="#241C35" stroke-width="3"/>';
    }
    return html + '</svg>';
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

  var POOL = {
    foundation: [
      {prompt: 'Tap the part that shows pictures.', answer: 'Screen', choices: ['Screen', 'Keys', 'Pad']},
      {prompt: 'Pop the glowing firefly.', answer: 'Firefly', choices: ['Firefly', 'Rock', 'Cloud']},
      {prompt: 'Tap the home key F.', answer: 'F', choices: ['F', 'J', 'A']},
      {prompt: 'A capital letter needs', answer: 'Shift', choices: ['Shift', 'Space', 'Tab']},
      {prompt: 'Put Dig, Seed, Cover in order. First step?', answer: 'Dig', choices: ['Dig', 'Water', 'Cover']},
      {prompt: 'Wave, rock, wave, ?', answer: 'Rock', choices: ['Rock', 'Wave', 'Sun']},
      {prompt: 'A wrong step is a', answer: 'Bug', choices: ['Bug', 'Star', 'Loop']},
      {prompt: 'After a fix you', answer: 'Test again', choices: ['Test again', 'Stop', 'Guess']}
    ],
    intermediate: [
      {prompt: 'A key press is', answer: 'Input', choices: ['Input', 'Output', 'Storage']},
      {prompt: 'The pointer is moved by the', answer: 'Trackpad', choices: ['Trackpad', 'Speaker', 'Lid']},
      {prompt: 'Home row bumps sit on', answer: 'F and J', choices: ['F and J', 'Q and P', 'A and L']},
      {prompt: 'Shift makes a', answer: 'Capital', choices: ['Capital', 'Space', 'Sound']},
      {prompt: 'Plan, then', answer: 'Run', choices: ['Run', 'Guess', 'Skip']},
      {prompt: 'Repeat 6 uses fewer', answer: 'Blocks', choices: ['Blocks', 'Screens', 'Mice']},
      {prompt: 'Test after every', answer: 'Fix', choices: ['Fix', 'Snack', 'Bell']},
      {prompt: 'One change, then', answer: 'Run', choices: ['Run', 'Delete all', 'Hide']}
    ],
    senior: [
      {prompt: 'Working memory is', answer: 'RAM', choices: ['RAM', 'HDMI', 'USB']},
      {prompt: 'A click is an', answer: 'Input', choices: ['Input', 'Output', 'Cable']},
      {prompt: 'Typing a password uses', answer: 'Keys', choices: ['Keys', 'Vents', 'Lid']},
      {prompt: 'A shortcut often uses', answer: 'Ctrl', choices: ['Ctrl', 'Caps only', 'Power']},
      {prompt: 'Fewer steps can mean more', answer: 'Efficient', choices: ['Efficient', 'Loud', 'Random']},
      {prompt: 'A game loop runs many', answer: 'Times', choices: ['Times', 'Colours', 'Names']},
      {prompt: 'Read the error, then make a', answer: 'One-line fix', choices: ['One-line fix', 'New laptop', 'Guess']},
      {prompt: 'Predict the stop, then', answer: 'Run', choices: ['Run', 'Rewrite all', 'Skip']}
    ]
  };

  function exercise(band) {
    var pool = POOL[band] || POOL.foundation;
    return pool.map(function(item, index) {
      return {
        id: 'tower' + (index + 1),
        caption: 'Signal Tower · lamp ' + (index + 1),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(ctx.robot(), item.prompt,
            towerArt(index) + '<div class="wd-cards">' +
            item.choices.map(function(choice) {
              return '<button type="button" class="wd-card" data-choice="' + choice + '">' + choice + '</button>';
            }).join('') + '</div>');
          ctx.root.querySelectorAll('[data-choice]').forEach(function(btn) {
            btn.onclick = function() {
              if (btn.getAttribute('data-choice') === item.answer) {
                ctx.recordAttempt(true, {partsCorrectFirstTry: 1});
                ctx.setFace('cheer');
                sfx('star');
                ctx.root.querySelector('.wd-art').outerHTML = towerArt(index + 1);
                if (index >= pool.length - 1) {
                  if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
                    ThinkaPlayer.finishExercise();
                  }
                  return;
                }
                ctx.done();
                return;
              }
              bump(ctx, 'Try again');
            };
          });
        }
      };
    });
  }

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.debug = {id: 'debug', scenes: scenes, exercise: exercise};
})(typeof window !== 'undefined' ? window : globalThis);
