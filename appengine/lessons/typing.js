/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 4 — Typing. Market Lane · Evening Rush.
 * Shift for capitals, short words, then Keys Race / Catch / Code.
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

  function board() {
    var rows = [
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
      ['SHIFT', 'Z', 'X', 'C', 'V', 'B', 'N', 'M']
    ];
    var html = '<div class="mk-board" id="tpBoard">';
    rows.forEach(function(row) {
      html += '<div class="mk-row">';
      row.forEach(function(letter) {
        html += '<button type="button" class="mk-key' + (letter === 'SHIFT' ? ' mk-key--wide' : '') +
            '" data-key="' + letter + '">' + (letter === 'SHIFT' ? 'Shift' : letter) + '</button>';
      });
      html += '</div>';
    });
    html += '<div class="mk-row"><button type="button" class="mk-key mk-key--space" data-key=" ">Space</button></div></div>';
    return html;
  }

  function stage(inner, prompt, bot) {
    return '<div class="mk-stage">' +
      '<aside class="mk-side"><p class="mk-prompt">' + prompt + '</p>' + (bot || '') + '</aside>' +
      '<div class="mk-lane">' + inner + '</div></div>';
  }

  function stall(name) {
    return '<div class="mk-stall"><div class="mk-awning"></div>' +
      '<p class="mk-stall-name">' + name + '</p>' +
      '<div class="mk-sign" id="tpSign"></div></div>';
  }

  function bind(ctx, onKey) {
    var shift = false;
    function paint(key) {
      ctx.root.querySelectorAll('.mk-key').forEach(function(node) {
        node.classList.toggle('is-down', node.getAttribute('data-key') === key);
      });
    }
    function handle(raw, fromShift) {
      var key = raw;
      if (key === 'Shift' || key === 'SHIFT') {
        shift = true;
        paint('SHIFT');
        onKey('SHIFT', true);
        return;
      }
      if (key && key.length === 1) {
        var out = (shift || fromShift) ? key.toUpperCase() : key;
        if (!shift && !fromShift && key.length === 1) {
          out = key;
        }
        paint(key.toUpperCase());
        onKey(out, shift || fromShift);
        shift = false;
        return;
      }
      if (key === ' ') {
        paint(' ');
        onKey(' ', false);
      }
    }
    function onDoc(ev) {
      handle(ev.key, ev.shiftKey);
    }
    function onClick(ev) {
      var btn = ev.target.closest && ev.target.closest('.mk-key');
      if (!btn) {
        return;
      }
      handle(btn.getAttribute('data-key'), false);
    }
    root.addEventListener('keydown', onDoc);
    ctx.root.addEventListener('click', onClick);
    ctx.onCleanup(function() {
      root.removeEventListener('keydown', onDoc);
    });
  }

  function scenes(band) {
    var name = band === 'foundation' ? 'Amina' : (band === 'senior' ? 'Tinka' : 'Lebo');
    var list = [
      {
        id: 'shift',
        caption: cap(band, 'Hold Shift', 'Shift makes a capital letter', 'Customers’ names start with a capital.'),
        setup: function(ctx) {
          var first = name.charAt(0);
          ctx.root.innerHTML = stage(stall('Sign: ' + name) + board(),
              cap(band, 'Shift then ' + first, 'Type a capital ' + first, 'Hold Shift and press ' + first + '.'),
              ctx.robot());
          ctx.setFace('point');
          bind(ctx, function(key, shifted) {
            ctx.root.querySelector('#tpSign').textContent = key;
            if (key === first && shifted) {
              ctx.recordAttempt(true);
              ctx.setFace('cheer');
              sfx('snap');
              ctx.done();
              return;
            }
            bump(ctx, cap(band, 'Shift first', 'Use Shift for the capital.', 'Capital ' + first + ' needs Shift.'));
          });
        }
      },
      {
        id: 'word',
        caption: cap(band, 'A short word', 'Type the stall word', 'Type the word on the sign.'),
        setup: function(ctx) {
          var word = band === 'senior' ? 'print' : (band === 'intermediate' ? 'bread' : 'jam');
          var typed = '';
          ctx.root.innerHTML = stage(stall(word) + board(),
              cap(band, 'Type ' + word, 'Type ' + word, 'Careful, not fast: ' + word),
              ctx.robot());
          bind(ctx, function(key) {
            if (!key || key === 'SHIFT') {
              return;
            }
            typed += key.toLowerCase();
            ctx.root.querySelector('#tpSign').textContent = typed;
            if (word.indexOf(typed) !== 0) {
              typed = '';
              bump(ctx, 'Start again');
              ctx.root.querySelector('#tpSign').textContent = '';
              return;
            }
            sfx('tap');
            if (typed === word) {
              ctx.recordAttempt(true);
              ctx.setFace('cheer');
              ctx.done();
            }
          });
        }
      },
      {
        id: 'both',
        caption: cap(band, 'Mouse and keys', 'Click the stall, then type', 'Your hand moves from the mouse to the keys.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(
              stall('Evening stall') +
              '<button type="button" class="tk-btn" id="tpClick">Open stall</button>' + board(),
              cap(band, 'Click, then J', 'Click the stall, then press J.', 'Mouse first, then the keys.'),
              ctx.robot());
          var opened = false;
          ctx.root.querySelector('#tpClick').onclick = function() {
            opened = true;
            sfx('tap');
            ctx.setFace('point');
          };
          bind(ctx, function(key) {
            if (opened && (key === 'J' || key === 'j')) {
              ctx.recordAttempt(true);
              ctx.setFace('proud');
              sfx('stamp');
              if (band === 'foundation') {
                ctx.finish();
              } else {
                ctx.done();
              }
              return;
            }
            bump(ctx, opened ? 'Now press J' : 'Click the stall first');
          });
        }
      }
    ];
    if (band !== 'foundation') {
      list.push({
        id: 'symbols',
        caption: cap(band, 'Find ( and )', 'Type a bracket pair', 'Coders use ( ) and = a lot.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(
              stall('Code stall') +
              '<div class="mk-row">' +
                '<button type="button" class="mk-key" data-sym="(">(</button>' +
                '<button type="button" class="mk-key" data-sym=")">)</button>' +
                '<button type="button" class="mk-key" data-sym="=">=</button>' +
              '</div>',
              band === 'senior' ? 'Type () then =' : 'Tap ( then )',
              ctx.robot());
          var need = '(';
          function take(sym) {
            if (sym === need) {
              ctx.recordAttempt(true);
              sfx('tap');
              ctx.root.querySelector('#tpSign').textContent += sym;
              if (need === '(') {
                need = ')';
                return;
              }
              if (band === 'senior' && need === ')') {
                need = '=';
                return;
              }
              ctx.setFace('cheer');
              ctx.finish();
              return;
            }
            bump(ctx, 'Need ' + need);
          }
          ctx.root.querySelectorAll('[data-sym]').forEach(function(btn) {
            btn.onclick = function() { take(btn.getAttribute('data-sym')); };
          });
          function onDoc(ev) {
            if (ev.key === '(' || ev.key === ')' || ev.key === '=') {
              take(ev.key);
            }
          }
          root.addEventListener('keydown', onDoc);
          ctx.onCleanup(function() { root.removeEventListener('keydown', onDoc); });
        }
      });
    } else {
      // foundation already finishes on both
    }
    return list;
  }

  function gameHref(band, grade) {
    var g = Number(grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2));
    if (band === 'senior' || g >= 7) {
      return 'keys.html?mode=code&level=5&lesson=4';
    }
    if (g >= 4) {
      return 'keys.html?mode=race&level=4&lesson=4';
    }
    if (g === 3) {
      return 'keys.html?mode=race&level=1&lesson=4';
    }
    return 'arcade.html?zone=combo&level=1&lesson=4';
  }

  function exercise(band, grade) {
    var href = gameHref(band, grade);
    return [
      {
        id: 'rush1',
        caption: cap(band, 'Type A', 'Type the glowing letter', 'Evening rush: A'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stall('Rush') + board(), 'Type A', ctx.robot());
          ctx.root.setAttribute('data-round-type', 'type');
          bind(ctx, function(key) {
            if (key === 'A' || key === 'a') {
              ctx.recordAttempt(true);
              ctx.setFace('cheer');
              ctx.done();
              return;
            }
            bump(ctx, 'A');
          });
        }
      },
      {
        id: 'rush2',
        caption: cap(band, 'Capital A', 'Shift + A', 'Capital A for a name'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(stall('Name') + board(), 'Shift then A', ctx.robot());
          ctx.root.setAttribute('data-round-type', 'shift');
          bind(ctx, function(key, shifted) {
            if (key === 'A' && shifted) {
              ctx.recordAttempt(true);
              ctx.setFace('cheer');
              ctx.done();
              return;
            }
            bump(ctx, 'Shift + A');
          });
        }
      },
      {
        id: 'playgame',
        caption: cap(band, 'Play', 'Open the evening game', 'Race, Combo or Code.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stage(
              stall('Market Lane · Evening') +
              '<a class="tk-btn tk-btn--go mk-play" id="tpPlay" href="' + href + '">Play</a>',
              'Now play the game.',
              ctx.robot());
          ctx.root.querySelector('#tpPlay').addEventListener('click', function() {
            try {
              root.localStorage.setItem('thinkaLesson_t1w4_exercise', '1');
            } catch (err) {}
          });
        }
      }
    ];
  }


  var origTpScenes = scenes;
  scenes = function(band) {
    var list = origTpScenes(band);
    if (!(root.ThinkaW34Phaser && root.ThinkaW34Phaser.canUse())) {
      return list;
    }
    var fb = list[0];
    return [{
      id: 'shift',
      caption: '',
      setup: function(ctx) {
        var handle = root.ThinkaW34Phaser.mount(ctx.root, {
          grade: Number(ctx.grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2)),
          week: 4,
          targetCount: ctx.fast ? 2 : 5,
          onAttempt: function(ok) {
            if (ctx.recordAttempt) ctx.recordAttempt(ok);
          },
          onComplete: function() {
            try { root.localStorage.setItem('thinkaLesson_t1w4_exercise', '1'); } catch (e) {}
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
  root.ThinkaModules.typing = {id: 'typing', scenes: scenes, exercise: exercise};
  root.ThinkaTyping = {scenes: scenes, exercise: exercise, gameHref: gameHref};
})(typeof window !== 'undefined' ? window : globalThis);
