/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 — Knowing Your Computer. The Workshop.
 * Explainer scenes, then an in-module exercise. No voice-over.
 */
(function(root) {
  function cap(band, young, mid, older) {
    if (band === 'senior') {
      return older;
    }
    if (band === 'intermediate') {
      return mid;
    }
    return young;
  }

  function laptopSvg() {
    return '<svg class="ws-laptop" viewBox="0 0 280 180" aria-hidden="true">' +
      '<rect x="40" y="16" width="200" height="120" rx="10" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="4"/>' +
      '<rect class="ws-slot" data-part="screen" x="56" y="30" width="168" height="92" rx="6" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<rect x="24" y="136" width="232" height="28" rx="8" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="4"/>' +
      '<rect class="ws-slot" data-part="keyboard" x="48" y="142" width="140" height="16" rx="3" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2"/>' +
      '<rect class="ws-slot" data-part="trackpad" x="198" y="142" width="40" height="16" rx="3" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="2"/>' +
      '</svg>';
  }

  function partButtons(parts) {
    var html = '<div class="ws-parts">';
    var i;
    for (i = 0; i < parts.length; i++) {
      html += '<button type="button" class="tk-btn ws-part" data-part="' + parts[i].id + '">' +
          parts[i].label + '</button>';
    }
    return html + '</div>';
  }

  function scenes(band) {
    return [
      {
        id: 'wake',
        caption: cap(band, 'Tap', 'Wake Thinka Bot', 'Tap the sleeping bot to start.'),
        setup: function(ctx) {
          ctx.root.innerHTML = '<button type="button" class="ws-wake" id="xpWake">' +
              ctx.robot() + '</button>';
          ctx.setFace('asleep');
          ctx.root.querySelector('#xpWake').onclick = function() {
            ctx.setFace('wave');
            ctx.recordAttempt(true);
            ctx.done();
          };
        }
      },
      {
        id: 'build',
        caption: cap(band, 'Build it', 'Put the laptop together', 'Drag each part onto the laptop.'),
        setup: function(ctx) {
          var need = band === 'foundation' ? ['screen', 'keyboard'] : ['screen', 'keyboard', 'trackpad'];
          var placed = {};
          ctx.root.innerHTML = '<div class="ws-build">' + laptopSvg() +
              partButtons([
                {id: 'screen', label: cap(band, 'Screen', 'Screen', 'Screen')},
                {id: 'keyboard', label: cap(band, 'Keys', 'Keyboard', 'Keyboard')},
                {id: 'trackpad', label: cap(band, 'Pad', 'Trackpad', 'Trackpad')}
              ]) + '</div>';
          ctx.root.querySelectorAll('.ws-part').forEach(function(button) {
            button.onclick = function() {
              var id = button.getAttribute('data-part');
              var slot = ctx.root.querySelector('.ws-slot[data-part="' + id + '"]');
              if (need.indexOf(id) === -1) {
                ctx.hint(cap(band, 'Not yet', 'That part comes later', 'Leave that part for now.'));
                ctx.setFace('bump');
                return;
              }
              placed[id] = true;
              button.classList.add('is-on');
              if (slot) {
                slot.classList.add('is-on');
              }
              ctx.recordAttempt(true);
              ctx.setFace('point');
              var done = need.every(function(part) { return placed[part]; });
              if (done) {
                ctx.done();
              }
            };
          });
        }
      },
      {
        id: 'which',
        caption: cap(band, 'Which?', 'Tap the part Thinka Bot names', 'Match the part on the screen.'),
        setup: function(ctx) {
          var ask = band === 'senior' ? 'keyboard' : 'screen';
          ctx.root.innerHTML = '<div class="ws-which">' + ctx.robot() + laptopSvg() +
              partButtons([
                {id: 'screen', label: 'Screen'},
                {id: 'keyboard', label: 'Keyboard'},
                {id: 'trackpad', label: 'Trackpad'}
              ]) + '</div>';
          ctx.setFace('point');
          ctx.root.querySelectorAll('.ws-part').forEach(function(button) {
            button.onclick = function() {
              var ok = button.getAttribute('data-part') === ask;
              ctx.recordAttempt(ok);
              if (!ok) {
                ctx.hint(cap(band, 'Try again', 'Try again', 'That is not the part Thinka Bot named.'));
                ctx.setFace('bump');
                return;
              }
              ctx.setFace('cheer');
              ctx.done();
            };
          });
        }
      },
      {
        id: 'care',
        caption: cap(band, 'Gentle', 'Sort the care cards', 'Two hands carry. Juice stays away.'),
        setup: function(ctx) {
          ctx.root.innerHTML = '<div class="ws-care">' +
              '<button type="button" class="tk-btn" id="wsCareGood">Two hands</button>' +
              '<button type="button" class="tk-btn" id="wsCareBad">Juice beside it</button>' +
              '</div>';
          ctx.root.querySelector('#wsCareGood').onclick = function() {
            ctx.recordAttempt(true);
            ctx.setFace('encourage');
            ctx.done();
          };
          ctx.root.querySelector('#wsCareBad').onclick = function() {
            ctx.recordAttempt(false);
            ctx.hint(cap(band, 'Try again', 'Keep drinks away', 'A spill can stop the laptop.'));
            ctx.setFace('bump');
          };
        }
      },
      {
        id: 'lid',
        caption: cap(band, 'Open', 'Open the lid slowly', 'Drag the lid open. Fast is a bump.'),
        setup: function(ctx) {
          ctx.root.innerHTML = '<label class="ws-lid">Lid <input id="wsLid" type="range" min="0" max="100" value="0"></label>';
          ctx.root.querySelector('#wsLid').oninput = function(ev) {
            var value = Number(ev.target.value);
            if (value >= 90) {
              ctx.recordAttempt(true);
              ctx.setFace('proud');
              ctx.finish();
            }
          };
        }
      }
    ];
  }

  function exercise(band) {
    var rounds = band === 'foundation' ? 6 : (band === 'senior' ? 5 : 6);
    var bank = {
      foundation: [
        {prompt: 'Shows pictures', answer: 'Screen', choices: ['Screen', 'Keys', 'Pad']},
        {prompt: 'You press these', answer: 'Keys', choices: ['Keys', 'Screen', 'Lid']},
        {prompt: 'Moves the pointer', answer: 'Pad', choices: ['Pad', 'Screen', 'Keys']}
      ],
      intermediate: [
        {prompt: 'A key press is', answer: 'Input', choices: ['Input', 'Output', 'Storage']},
        {prompt: 'The picture is', answer: 'Output', choices: ['Output', 'Input', 'Cable']},
        {prompt: 'A saved file is', answer: 'Storage', choices: ['Storage', 'Speaker', 'Pad']}
      ],
      senior: [
        {prompt: 'Working memory is', answer: 'RAM', choices: ['RAM', 'SSD', 'HDMI']},
        {prompt: 'The class hub is the', answer: 'Server', choices: ['Server', 'Client', 'Pixel']},
        {prompt: 'This laptop sending progress is a', answer: 'Client', choices: ['Client', 'Battery', 'Fan']}
      ]
    };
    var list = [];
    var i;
    for (i = 0; i < rounds; i++) {
      (function(index) {
        var item = (bank[band] || bank.foundation)[index % 3];
        list.push({
          id: 'hunt' + (index + 1),
          caption: cap(band, 'Find it', item.prompt, item.prompt),
          setup: function(ctx) {
            ctx.root.innerHTML = '<div class="ws-hunt"><p class="ws-prompt">' + item.prompt + '</p>' +
                partButtons(item.choices.map(function(name) {
                  return {id: name, label: name};
                })) + '</div>';
            ctx.root.querySelectorAll('.ws-part').forEach(function(button) {
              button.onclick = function() {
                var ok = button.getAttribute('data-part') === item.answer;
                ctx.recordAttempt(ok, {partsCorrectFirstTry: ok ? 1 : 0});
                if (!ok) {
                  ctx.hint('Try again');
                  ctx.setFace('bump');
                  return;
                }
                if (index >= rounds - 1) {
                  ctx.setFace('proud');
                  if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
                    ThinkaPlayer.finishExercise();
                  }
                  return;
                }
                ctx.done();
              };
            });
          }
        });
      })(i);
    }
    return list;
  }

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.computer = {
    id: 'computer',
    scenes: scenes,
    exercise: exercise
  };
  root.ThinkaComputer = {scenes: scenes, exercise: exercise};
})(typeof window !== 'undefined' ? window : globalThis);
