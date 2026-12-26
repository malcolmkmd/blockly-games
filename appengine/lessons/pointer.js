/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 2 — Mouse and trackpad. Firefly Veld.
 * Foundation: move, click, drag, double-click, trackpad.
 * Intermediate: right-click, lasso, scroll, undo.
 * Senior: word, line, range, shortcuts.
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

  function firefly(id, x, y) {
    return '<button type="button" class="pv-fly" id="' + id +
        '" style="left:' + x + '%;top:' + y + '%" aria-label="Firefly"></button>';
  }

  function veld(inner) {
    var bot = (root.ThinkaBot && ThinkaBot.svg) ?
        '<div class="pv-bot">' + ThinkaBot.svg('', 'point') + '</div>' : '';
    return '<div class="pv-veld">' + inner + bot + '</div>';
  }

  function scenes(band) {
    var list = [
      {
        id: 'move',
        caption: cap(band, 'Move', 'Move to the firefly', 'Move the pointer onto the firefly.'),
        setup: function(ctx) {
          ctx.root.innerHTML = veld(firefly('pvTarget', 68, 42) +
              '<div class="pv-dot" id="pvDot"></div>');
          var hit = false;
          function check(e) {
            var fly = document.getElementById('pvTarget');
            var r = fly.getBoundingClientRect();
            var x = e.clientX;
            var y = e.clientY;
            var dot = document.getElementById('pvDot');
            if (dot) {
              var box = ctx.root.getBoundingClientRect();
              dot.style.left = (x - box.left) + 'px';
              dot.style.top = (y - box.top) + 'px';
            }
            if (!hit && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
              hit = true;
              ctx.recordAttempt(true);
              fly.classList.add('is-on');
              ctx.done();
            }
          }
          ctx.root.addEventListener('pointermove', check);
          ctx.onCleanup(function() {
            ctx.root.removeEventListener('pointermove', check);
          });
        }
      },
      {
        id: 'click',
        caption: cap(band, 'Click', 'Click the firefly', 'Click the firefly when you are ready.'),
        setup: function(ctx) {
          ctx.root.innerHTML = veld(firefly('pvClick', 50, 48));
          document.getElementById('pvClick').addEventListener('click', function() {
            ctx.recordAttempt(true);
            ctx.done();
          });
        }
      },
      {
        id: 'drag',
        caption: cap(band, 'Drag', 'Drag into the jar', 'Hold, drag the firefly into the jar, then let go.'),
        setup: function(ctx) {
          ctx.root.innerHTML = veld(firefly('pvDrag', 22, 62) +
              '<div class="pv-jar" id="pvJar"></div>');
          var fly = document.getElementById('pvDrag');
          var jar = document.getElementById('pvJar');
          var dragging = false;
          fly.addEventListener('pointerdown', function(e) {
            dragging = true;
            fly.setPointerCapture(e.pointerId);
          });
          fly.addEventListener('pointermove', function(e) {
            if (!dragging) {
              return;
            }
            var box = ctx.root.getBoundingClientRect();
            fly.style.left = ((e.clientX - box.left) / box.width * 100) + '%';
            fly.style.top = ((e.clientY - box.top) / box.height * 100) + '%';
          });
          fly.addEventListener('pointerup', function() {
            dragging = false;
            var a = fly.getBoundingClientRect();
            var b = jar.getBoundingClientRect();
            var ok = Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2) < 70 &&
                Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 70;
            ctx.recordAttempt(ok);
            if (ok) {
              fly.classList.add('is-on');
              ctx.done();
            } else {
              ctx.hint(cap(band, 'Try again', 'Try again', 'Hold, drag, then drop in the jar.'));
              fly.style.left = '22%';
              fly.style.top = '62%';
            }
          });
        }
      },
      {
        id: 'double',
        caption: cap(band, 'Click two times', 'Double-click', 'Double-click the flower to open it.'),
        setup: function(ctx) {
          ctx.root.innerHTML = veld('<button type="button" class="pv-flower" id="pvFlower">✿</button>');
          var flower = document.getElementById('pvFlower');
          flower.addEventListener('dblclick', function() {
            flower.classList.add('is-open');
            ctx.recordAttempt(true);
            ctx.done();
          });
          flower.addEventListener('click', function() {
            ctx.recordAttempt(false);
          });
        }
      },
      {
        id: 'pad',
        caption: cap(band, 'Use the pad', 'Use the trackpad', 'One finger moves. Press to click.'),
        setup: function(ctx) {
          ctx.root.innerHTML = '<div class="pv-pad" id="pvPad"><span>trackpad</span></div>';
          var pad = document.getElementById('pvPad');
          var moved = false;
          pad.addEventListener('pointermove', function() {
            moved = true;
          });
          pad.addEventListener('pointerdown', function() {
            ctx.recordAttempt(moved);
            if (moved) {
              ctx.done();
            } else {
              ctx.hint(cap(band, 'Move first', 'Move first', 'Move on the pad, then press.'));
            }
          });
        }
      }
    ];

    if (band !== 'foundation') {
      list.push({
        id: 'right',
        caption: cap(band, '', 'Right-click', 'Right-click the firefly to open the menu.'),
        setup: function(ctx) {
          ctx.root.innerHTML = veld(firefly('pvRight', 50, 46) +
              '<div class="pv-menu" id="pvMenu" hidden>Catch · Keep · Share</div>');
          var fly = document.getElementById('pvRight');
          fly.addEventListener('contextmenu', function(e) {
            e.preventDefault();
            document.getElementById('pvMenu').hidden = false;
            ctx.recordAttempt(true);
            ctx.done();
          });
        }
      });
      list.push({
        id: 'lasso',
        caption: cap(band, '', 'Drag a box', 'Drag a box around the fireflies.'),
        setup: function(ctx) {
          ctx.root.innerHTML = veld(firefly('pvA', 30, 40) + firefly('pvB', 62, 55) +
              '<div class="pv-box" id="pvBox" hidden></div>');
          ctx.root.querySelector('.pv-veld').id = 'pvLasso';
          var box = document.getElementById('pvBox');
          var start = null;
          ctx.root.addEventListener('pointerdown', function(e) {
            start = {x: e.clientX, y: e.clientY};
            box.hidden = false;
          });
          ctx.root.addEventListener('pointerup', function() {
            if (!start) {
              return;
            }
            ctx.recordAttempt(true);
            ctx.done();
            start = null;
          });
        }
      });
      list.push({
        id: 'scroll',
        caption: cap(band, '', 'Scroll', 'Scroll to bring the moon into view.'),
        setup: function(ctx) {
          ctx.root.innerHTML = '<div class="pv-scroll" id="pvScroll"><div class="pv-scroll-inner"><p>Night grass</p><p class="pv-moon" id="pvMoon">Moon</p></div></div>';
          document.getElementById('pvScroll').addEventListener('scroll', function() {
            var moon = document.getElementById('pvMoon');
            var box = moon.getBoundingClientRect();
            if (box.top < window.innerHeight - 40) {
              ctx.recordAttempt(true);
              ctx.done();
            }
          });
        }
      });
    }

    if (band === 'intermediate') {
      list.push({
        id: 'undo',
        caption: 'Undo with Ctrl+Z',
        setup: function(ctx) {
          ctx.root.innerHTML = veld('<p id="pvUndoCopy">The jar is empty.</p><button type="button" class="pv-flower" id="pvFill">Fill</button>');
          var filled = false;
          document.getElementById('pvFill').addEventListener('click', function() {
            filled = true;
            document.getElementById('pvUndoCopy').textContent = 'The jar is full.';
          });
          function onKey(e) {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && filled) {
              document.getElementById('pvUndoCopy').textContent = 'The jar is empty.';
              ctx.recordAttempt(true);
              ctx.done();
            }
          }
          window.addEventListener('keydown', onKey);
          ctx.onCleanup(function() {
            window.removeEventListener('keydown', onKey);
          });
        }
      });
    }

    if (band === 'senior') {
      list.push({
        id: 'edit',
        caption: 'Double-click a word, then Ctrl+C and Ctrl+V.',
        setup: function(ctx) {
          ctx.root.innerHTML = '<div class="pv-edit"><p id="pvLine">Catch the firefly tonight</p><p id="pvOut"></p></div>';
          var line = document.getElementById('pvLine');
          var copied = '';
          line.addEventListener('dblclick', function() {
            var sel = window.getSelection();
            copied = sel ? String(sel.toString()) : '';
            ctx.recordAttempt(!!copied);
          });
          function onKey(e) {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
              copied = copied || 'firefly';
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && copied) {
              document.getElementById('pvOut').textContent = copied;
              ctx.recordAttempt(true);
              ctx.done();
            }
          }
          window.addEventListener('keydown', onKey);
          ctx.onCleanup(function() {
            window.removeEventListener('keydown', onKey);
          });
        }
      });
    }

    var last = list[list.length - 1];
    var setup = last.setup;
    last.setup = function(ctx) {
      var inner = {
        root: ctx.root,
        band: ctx.band,
        fast: ctx.fast,
        recordAttempt: ctx.recordAttempt,
        hint: ctx.hint,
        onCleanup: ctx.onCleanup,
        done: function() {
          ctx.finish();
        },
        finish: ctx.finish
      };
      setup(inner);
    };
    return list;
  }


  function phaserScenes(band, fallbackList) {
    if (!(root.ThinkaW2Phaser && root.ThinkaW2Phaser.canUse())) {
      return fallbackList;
    }
    var roundIds = ['move', 'click', 'drag', 'dblclick', 'multi'];
    return roundIds.map(function(rid, idx) {
      var fb = fallbackList[idx] || fallbackList[0];
      var isLast = idx === roundIds.length - 1;
      return {
        id: fb.id || rid,
        caption: '',
        setup: function(ctx) {
          var handle = root.ThinkaW2Phaser.mount(ctx.root, {
            grade: Number(ctx.grade) || (band === 'senior' ? 8 : (band === 'intermediate' ? 5 : 2)),
            roundId: rid,
            fast: !!ctx.fast,
            onAttempt: function(ok) {
              if (ctx.recordAttempt) ctx.recordAttempt(ok);
            },
            onComplete: function() {
              try { root.localStorage.setItem('thinkaLesson_t1w2_exercise', '1'); } catch (e) {}
              if (isLast && ctx.finish) ctx.finish();
              else if (ctx.done) ctx.done();
            },
            onFallback: function() {
              fb.setup(ctx);
            }
          });
          if (!handle) {
            fb.setup(ctx);
            return;
          }
          ctx.onCleanup(function() {
            root.ThinkaW2Phaser.destroy();
          });
        }
      };
    });
  }

  var origScenes = scenes;
  scenes = function(band) {
    return phaserScenes(band, origScenes(band));
  };

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.pointer = {
    id: 'pointer',
    wipe: true,
    scenes: scenes
  };
  root.ThinkaPointer = {scenes: scenes};
})(typeof window !== 'undefined' ? window : globalThis);
