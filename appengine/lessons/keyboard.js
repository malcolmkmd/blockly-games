/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 3 — Keyboard. Market Lane.
 * On-screen keys mirror the real keyboard, then the lesson opens Keys / Zap / Catch.
 */
(function(root) {
  var ROWS = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M']
  ];

  function cap(band, young, mid, older) {
    if (band === 'senior') {
      return older;
    }
    if (band === 'intermediate') {
      return mid;
    }
    return young;
  }

  function sfx(name) {
    if (root.ThinkaSfx) {
      ThinkaSfx.play(name);
    }
  }

  function bump(ctx, text) {
    ctx.recordAttempt(false);
    ctx.hint(text || 'Try again');
    ctx.setFace('bump');
    sfx('bonk');
    root.setTimeout(function() { ctx.setFace('encourage'); }, 600);
  }

  function keysBoard(opts) {
    opts = opts || {};
    var html = '<div class="mk-board" id="mkBoard">';
    ROWS.forEach(function(row) {
      html += '<div class="mk-row">';
      row.forEach(function(letter) {
        var glow = opts.glow === letter ? ' is-glow' : '';
        var bump = (letter === 'F' || letter === 'J') ? ' is-bump' : '';
        html += '<button type="button" class="mk-key' + glow + bump + '" data-key="' + letter + '">' +
            letter + '</button>';
      });
      html += '</div>';
    });
    html += '<div class="mk-row">' +
        '<button type="button" class="mk-key mk-key--wide" data-key="BACK">Back</button>' +
        '<button type="button" class="mk-key mk-key--space" data-key=" ">Space</button>' +
        '<button type="button" class="mk-key mk-key--wide" data-key="ENTER">Enter</button>' +
      '</div></div>';
    return html;
  }

  function stallHtml(title) {
    return '<div class="mk-stall">' +
      '<div class="mk-awning"></div>' +
      '<p class="mk-stall-name">' + title + '</p>' +
      '<div class="mk-sign" id="mkSign"></div>' +
      '</div>';
  }

  function stage(inner, prompt, bot) {
    return '<div class="mk-stage">' +
      '<aside class="mk-side"><p class="mk-prompt">' + prompt + '</p>' + (bot || '') + '</aside>' +
      '<div class="mk-lane">' + inner + '</div>' +
    '</div>';
  }

  function light(scope, key) {
    scope.querySelectorAll('.mk-key').forEach(function(node) {
      node.classList.toggle('is-down', node.getAttribute('data-key') === key);
    });
  }

  function bindKeys(ctx, onKey) {
    function fromEvent(ev) {
      var key = ev.key;
      if (key === 'Backspace') {
        key = 'BACK';
      } else if (key === 'Enter') {
        key = 'ENTER';
      } else if (key === ' ') {
        key = ' ';
      } else if (key && key.length === 1) {
        key = key.toUpperCase();
      } else {
        return;
      }
      light(ctx.root, key);
      onKey(key);
    }
    function fromClick(ev) {
      var btn = ev.target.closest && ev.target.closest('.mk-key');
      if (!btn) {
        return;
      }
      var key = btn.getAttribute('data-key');
      light(ctx.root, key);
      onKey(key);
    }
    root.addEventListener('keydown', fromEvent);
    ctx.root.addEventListener('click', fromClick);
    ctx.onCleanup(function() {
      root.removeEventListener('keydown', fromEvent);
    });
  }

  function scenes(band) {
    var glow = band === 'senior' ? 'J' : 'F';
    return [
      {
        id: 'mirror',
        caption: cap(band, 'Press a key', 'Press any letter. The stall lights up.', 'The keys on the screen copy your real keyboard.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stallHtml('Keys stall') + keysBoard(),
              cap(band, 'Press a letter', 'Press a real key.', 'Watch the matching key light.'),
              ctx.robot());
          ctx.setFace('point');
          bindKeys(ctx, function(key) {
            if (key.length === 1 && key !== ' ') {
              ctx.root.querySelector('#mkSign').textContent = key;
              ctx.recordAttempt(true);
              ctx.setFace('cheer');
              sfx('tap');
              ctx.done();
            }
          });
        }
      },
      {
        id: 'glow',
        caption: cap(band, 'Find the glow', 'Find the glowing letter', 'Tap the glowing key.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stallHtml('Find ' + glow) + keysBoard({glow: glow}),
              cap(band, 'Tap ' + glow, 'Find the glowing ' + glow, 'Find ' + glow + '. Feel for its bump.'),
              ctx.robot());
          ctx.setFace('point');
          bindKeys(ctx, function(key) {
            if (key === glow) {
              ctx.recordAttempt(true);
              ctx.setFace('cheer');
              sfx('snap');
              ctx.done();
              return;
            }
            bump(ctx, cap(band, 'The glowing one', 'Look for the glow.', 'Find ' + glow + '.'));
          });
        }
      },
      {
        id: 'space',
        caption: cap(band, 'Space hops', 'Space makes Thinka Bot hop', 'Press Space.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stallHtml('Hop') + keysBoard(),
              cap(band, 'Press Space', 'Space is the long key.', 'Space adds a gap between words.'),
              ctx.robot());
          ctx.setFace('idle');
          bindKeys(ctx, function(key) {
            if (key === ' ') {
              ctx.recordAttempt(true);
              ctx.setFace('cheer');
              sfx('whoosh');
              ctx.done();
              return;
            }
            bump(ctx, 'Space');
          });
        }
      },
      {
        id: 'enter',
        caption: cap(band, 'Enter', 'Enter starts a new line of stalls', 'Press Enter.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stallHtml('Next stall') + keysBoard(),
              cap(band, 'Press Enter', 'Enter starts the next line.', 'Enter finishes the line.'),
              ctx.robot());
          bindKeys(ctx, function(key) {
            if (key === 'ENTER') {
              ctx.recordAttempt(true);
              ctx.setFace('proud');
              sfx('stamp');
              ctx.done();
              return;
            }
            bump(ctx, 'Enter');
          });
        }
      },
      {
        id: 'backs',
        caption: cap(band, 'Backspace', 'Backspace eats a wrong letter', 'Press Backspace.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stallHtml('Oops') + keysBoard(),
              cap(band, 'Eat the wrong letter', 'Backspace removes it.', 'Backspace rubs out the letter before.'),
              ctx.robot());
          ctx.root.querySelector('#mkSign').textContent = 'Q';
          bindKeys(ctx, function(key) {
            if (key === 'BACK') {
              ctx.root.querySelector('#mkSign').textContent = '';
              ctx.recordAttempt(true);
              ctx.setFace('encourage');
              sfx('pff');
              ctx.done();
              return;
            }
            bump(ctx, 'Backspace');
          });
        }
      },
      {
        id: 'bumps',
        caption: cap(band, 'Bumps', 'Feel the F and J bumps', 'The F and J bumps help you find keys without looking.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stallHtml('Bumpy keys') + keysBoard({glow: 'F'}),
              cap(band, 'Tap F then J', 'Tap F, then J.', 'Your pointer fingers rest on F and J.'),
              ctx.robot());
          var need = 'F';
          bindKeys(ctx, function(key) {
            if (key === need) {
              ctx.recordAttempt(true);
              sfx('tap');
              if (need === 'F') {
                need = 'J';
                ctx.root.querySelectorAll('.mk-key').forEach(function(node) {
                  node.classList.toggle('is-glow', node.getAttribute('data-key') === 'J');
                });
                ctx.setFace('point');
                return;
              }
              ctx.setFace('cheer');
              ctx.done();
              return;
            }
            bump(ctx, need);
          });
        }
      },
      {
        id: 'sit',
        caption: cap(band, 'Sit tall', 'Sit like a cat: tall, feet down', 'Drag the figure into a tall seat.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(
              '<div class="mk-posture">' +
                '<div class="mk-seat" id="mkSeat">Seat</div>' +
                '<button type="button" class="mk-kid is-slouch" id="mkKid">Slouch</button>' +
              '</div>' + keysBoard(),
              cap(band, 'Drag to the seat', 'Sit tall at the stall.', 'Feet down, screen at eye height.'),
              ctx.robot());
          var kid = ctx.root.querySelector('#mkKid');
          var seat = ctx.root.querySelector('#mkSeat');
          kid.onclick = function() {
            kid.classList.remove('is-slouch');
            kid.classList.add('is-tall');
            kid.textContent = 'Tall';
            seat.classList.add('is-on');
            ctx.recordAttempt(true);
            ctx.setFace('proud');
            sfx('stamp');
            ctx.finish();
          };
        }
      }
    ];
  }

  function gameHref(band, grade) {
    var g = Number(grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2));
    if (band === 'senior' || g >= 7) {
      return 'keys.html?mode=code&level=1&lesson=3';
    }
    if (g >= 4) {
      return 'keys.html?mode=race&level=2&lesson=3';
    }
    if (g === 3) {
      return 'arcade.html?zone=catch&level=1&lesson=3';
    }
    if (g === 2) {
      return 'arcade.html?zone=zap&level=2&lesson=3';
    }
    return 'keys.html?mode=lessons&level=1&lesson=3';
  }

  function exercise(band, grade) {
    var href = gameHref(band, grade);
    var letters = band === 'foundation' ? ['A', 'S', 'D', 'F'] : ['F', 'J', 'K', 'L'];
    var rounds = letters.map(function(letter, index) {
      return {
        id: 'keyhunt' + (index + 1),
        caption: cap(band, 'Find ' + letter, 'Find ' + letter + ' at the stall', 'Find the letter ' + letter),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stallHtml('Market hunt') + keysBoard({glow: letter}),
              'Press ' + letter, ctx.robot());
          ctx.root.setAttribute('data-round-type', 'glow');
          ctx.root.setAttribute('data-answer', letter);
          bindKeys(ctx, function(key) {
            if (key === letter) {
              ctx.recordAttempt(true, {partsCorrectFirstTry: 1});
              ctx.setFace('cheer');
              sfx('snap');
              ctx.done();
              return;
            }
            bump(ctx, 'Find ' + letter);
          });
        }
      };
    });
    rounds.push({
      id: 'playgame',
      caption: cap(band, 'Play the stall game', 'Open Keys or Zap', 'Start the week’s typing game.'),
      setup: function(ctx) {
        ctx.root.innerHTML = stage(
            stallHtml('Market Lane') +
            '<a class="tk-btn tk-btn--go mk-play" id="mkPlay" href="' + href + '">Play</a>',
            cap(band, 'Tap Play', 'Now play the game.', 'Play Keys, Catch or Zap.'),
            ctx.robot());
        ctx.root.querySelector('#mkPlay').addEventListener('click', function() {
          try {
            root.localStorage.setItem('thinkaLesson_t1w3_exercise', '1');
          } catch (err) {}
        });
      }
    });
    return rounds;
  }


  var origKbScenes = scenes;
  scenes = function(band) {
    var list = origKbScenes(band);
    if (!(root.ThinkaW34Phaser && root.ThinkaW34Phaser.canUse())) {
      return list;
    }
    var fb = list[0];
    return [{
      id: 'mirror',
      caption: '',
      setup: function(ctx) {
        var handle = root.ThinkaW34Phaser.mount(ctx.root, {
          grade: Number(ctx.grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2)),
          week: 3,
          targetCount: ctx.fast ? 2 : 5,
          onAttempt: function(ok) {
            if (ctx.recordAttempt) ctx.recordAttempt(ok);
          },
          onComplete: function() {
            try { root.localStorage.setItem('thinkaLesson_t1w3_exercise', '1'); } catch (e) {}
            if (ctx.finish) ctx.finish();
            else if (ctx.done) ctx.done();
          },
          onFallback: function() {
            if (fb) fb.setup(ctx);
          }
        });
        if (!handle && fb) {
          fb.setup(ctx);
          return;
        }
        ctx.onCleanup(function() {
          root.ThinkaW34Phaser.destroy();
        });
      }
    }];
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.keyboard = {id: 'keyboard', scenes: scenes, exercise: exercise};
  root.ThinkaKeyboard = {scenes: scenes, exercise: exercise, gameHref: gameHref};
})(typeof window !== 'undefined' ? window : globalThis);
