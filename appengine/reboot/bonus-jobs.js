/**
 * Eight weekly Depot Bonus jobs. Each has three playable stages.
 */
(function(root) {
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) {
      node.className = cls;
    }
    if (text != null) {
      node.textContent = text;
    }
    return node;
  }

  function rng(seed) {
    if (root.ThinkaBonus && ThinkaBonus.rng) {
      return ThinkaBonus.rng(seed);
    }
    var state = (Number(seed) || 1) >>> 0;
    return function() {
      state = state + 0x6D2B79F5 | 0;
      var t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function senior() {
    var grade = root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade;
    return Number(grade) >= 7;
  }

  function boot(week, stageEl, done) {
    var seed = (Date.now() % 100000) || 1;
    var rand = rng(seed);
    var at = 0;
    var hints = 0;
    var job = (root.RebootBonus && RebootBonus.jobs[week]) || {title: 'Depot Bonus'};

    function finish() {
      done({ok: true, hints: hints, seed: seed, timeSec: 90, acc: 100});
    }

    function next() {
      at += 1;
      if (at >= 3) {
        finish();
      } else {
        paint();
      }
    }

    function shell(copy) {
      stageEl.innerHTML = '';
      var card = el('div', 'bench bonus-stage');
      card.appendChild(el('p', 'speech-chip', 'Depot Bonus · week ' + week + ' · ' + job.title));
      card.appendChild(el('p', null, copy));
      stageEl.appendChild(card);
      return card;
    }

    function paint() {
      if (week === 1) {
        return week1();
      }
      if (week === 2) {
        return week2();
      }
      if (week === 3) {
        return week3();
      }
      if (week === 4) {
        return week4();
      }
      if (week === 5) {
        return week5();
      }
      if (week === 6) {
        return week6();
      }
      if (week === 7) {
        return week7();
      }
      return week8();
    }

    function week1() {
      var card = shell(at === 0 ? 'Drag each part onto the laptop outline.' :
          (at === 1 ? 'Sort the devices: input or output.' : 'Trace a key press: keyboard, processor, screen.'));
      if (at === 0) {
        var left = senior() ? 7 : 5;
        var names = ['Screen', 'Keys', 'Battery', 'Trackpad', 'Speaker', 'Memory', 'Disk'].slice(0, left);
        var slot = el('div', 'drive-slot', 'Laptop');
        names.forEach(function(name) {
          var part = el('button', 'part is-good', name);
          part.onclick = function() {
            part.remove();
            left -= 1;
            slot.textContent = 'Laptop · ' + (names.length - left) + ' parts';
            if (left <= 0) {
              next();
            }
          };
          card.appendChild(part);
        });
        card.appendChild(slot);
        return;
      }
      if (at === 1) {
        var items = senior() ?
            [['Mouse', 'in'], ['Screen', 'out'], ['Keys', 'in'], ['Speaker', 'out'], ['Mic', 'in'], ['Printer', 'out']] :
            [['Mouse', 'in'], ['Screen', 'out'], ['Keys', 'in'], ['Speaker', 'out']];
        var need = items.length;
        items.forEach(function(row) {
          var btn = el('button', 'part', row[0]);
          btn.onclick = function() {
            btn.remove();
            need -= 1;
            if (need <= 0) {
              next();
            }
          };
          card.appendChild(btn);
        });
        card.appendChild(el('div', 'shelf-bin', 'Input'));
        card.appendChild(el('div', 'bin', 'Output'));
        return;
      }
      var order = ['Keyboard', 'Processor', 'Screen'];
      var step = 0;
      order.forEach(function(name) {
        var btn = el('button', 'tk-btn', name);
        btn.onclick = function() {
          if (name === order[step]) {
            step += 1;
            btn.disabled = true;
            if (step >= order.length) {
              next();
            }
          }
        };
        card.appendChild(btn);
      });
    }

    function week2() {
      var card = shell(at === 0 ? 'Hold and follow the wire to the lantern.' :
          (at === 1 ? 'Double-click the lantern to test it.' : 'Right-click to open the fuse menu.'));
      if (at === 0) {
        var path = el('div', 'wire-path');
        path.innerHTML = '<svg viewBox="0 0 640 180" width="100%" height="180" aria-hidden="true">' +
            '<path d="M40 140 C 160 20, 320 160, 470 50 S 600 90, 600 90" fill="none" stroke="#FF5A1F" stroke-width="10" stroke-linecap="round"/>' +
            '<circle cx="40" cy="140" r="12" fill="#FFC233" stroke="#241C35" stroke-width="3"/>' +
            '<circle cx="600" cy="90" r="16" fill="#FFE066" stroke="#241C35" stroke-width="3"/></svg>';
        var plug = el('button', 'plug', 'Wire');
        var lamp = el('div', 'socket', 'Lantern');
        var holding = false;
        plug.onpointerdown = function() { holding = true; plug.classList.add('is-picked'); };
        path.onpointermove = function() {
          if (holding) {
            path.classList.add('is-hot');
          }
        };
        lamp.onclick = function() {
          if (holding || path.classList.contains('is-hot')) {
            next();
          }
        };
        card.appendChild(path);
        card.appendChild(plug);
        card.appendChild(lamp);
        return;
      }
      if (at === 1) {
        var lantern = el('button', 'power-btn', 'Lantern');
        var last = 0;
        lantern.onclick = function() {
          var now = Date.now();
          if (now - last < 450) {
            next();
          }
          last = now;
        };
        lantern.ondblclick = next;
        card.appendChild(lantern);
        return;
      }
      var fuse = el('button', 'tk-btn', 'Fuse box');
      fuse.oncontextmenu = function(e) {
        e.preventDefault();
        next();
      };
      card.appendChild(fuse);
      card.appendChild(el('p', null, 'Right-click the fuse box.'));
    }

    function week3() {
      var words = senior() ? ['MARKET LANE!', 'Home row.'] : ['CAT', 'SUN', 'MAP'];
      var word = words[at] || words[0];
      var card = shell('Type the missing letters' + (at === 1 ? ', and use Shift for the capital.' : '.'));
      card.appendChild(el('p', 'type-prompt mono', word));
      var input = el('input', 'type-in mono');
      card.appendChild(input);
      input.focus();
      input.onkeydown = function(e) {
        if (e.key === 'Enter' && input.value === word) {
          next();
        }
      };
    }

    function week4() {
      var lines = senior() ?
          ['R12.50', '2 x bread', 'R8.00', '(3) = milk', 'R4.50', 'total'] :
          ['R12.50', '2 x bread', 'R8.00', 'milk'];
      var line = lines[at] || lines[0];
      var card = shell(at === 2 ? 'Fix the typo, then press Enter.' : 'Copy the price line.');
      card.appendChild(el('p', 'type-prompt mono', line));
      var input = el('input', 'type-in mono');
      if (at === 2) {
        input.value = line.replace(/[aeiou]/, '');
      }
      card.appendChild(input);
      input.focus();
      input.onkeydown = function(e) {
        if (e.key === 'Enter' && input.value === line) {
          next();
        }
      };
    }

    function week5() {
      var steps = senior() ?
          ['Check the tank', 'Open the valve', 'Pump water', 'Pump water', 'Close the valve', 'Wipe the spout', 'Rest'] :
          ['Check the tank', 'Open the valve', 'Pump water', 'Close the valve', 'Rest'];
      var card = shell(at === 2 ? 'Press Run and watch the pump steps.' : 'Put the repair steps in order.');
      if (at === 2) {
        var run = el('button', 'tk-btn tk-btn--go', 'Run');
        run.onclick = next;
        card.appendChild(run);
        return;
      }
      var nextNeed = at === 0 ? 0 : 2;
      steps.forEach(function(text, i) {
        var btn = el('button', 'step-card', (i + 1) + '. ' + text);
        btn.onclick = function() {
          if (i === nextNeed || at === 1) {
            btn.classList.add('is-picked');
            nextNeed += 1;
            if (nextNeed >= (at === 0 ? 2 : steps.length)) {
              next();
            }
          }
        };
        card.appendChild(btn);
      });
    }

    function week6() {
      var card = shell(at === 0 ? 'Tap the tiles to plan a route to the tap.' :
          (at === 1 ? 'Pick the shorter plan.' : 'Pick the plan that never steps on a protea.'));
      if (at === 0) {
        var grid = el('div', 'tile-grid');
        grid.style.gridTemplateColumns = 'repeat(5, 52px)';
        var taps = 0;
        for (var i = 0; i < 15; i++) {
          var tile = el('button', 'tile', '');
          tile.onclick = function(ev) {
            ev.currentTarget.classList.add('is-fixed');
            taps += 1;
            if (taps >= 4) {
              next();
            }
          };
          grid.appendChild(tile);
        }
        card.appendChild(grid);
        return;
      }
      var a = el('button', 'tk-btn', at === 1 ? 'Plan A · 8 steps' : 'Plan A · steps on a protea');
      var b = el('button', 'tk-btn tk-btn--go', at === 1 ? 'Plan B · 5 steps' : 'Plan B · misses the protea');
      a.onclick = function() { hints += 1; };
      b.onclick = next;
      card.appendChild(a);
      card.appendChild(b);
    }

    function week7() {
      var card = shell(at === 0 ? 'Find the repeating blink: on, off, on, off.' :
          (at === 1 ? 'Fold it into a repeat box.' : 'Check the lamp pattern.'));
      if (at === 0) {
        ['on', 'off', 'on', 'off', 'on', 'off'].forEach(function(bit) {
          card.appendChild(el('span', 'note', bit));
        });
        var found = el('button', 'tk-btn tk-btn--go', 'It repeats');
        found.onclick = next;
        card.appendChild(found);
        return;
      }
      if (at === 1) {
        var fold = el('button', 'tk-btn tk-btn--go', senior() ? 'Repeat 3 × (blink 2)' : 'Repeat 3');
        fold.onclick = next;
        card.appendChild(fold);
        return;
      }
      var check = el('button', 'tk-btn tk-btn--go', 'Lamp matches');
      check.onclick = next;
      card.appendChild(check);
    }

    function week8() {
      var card = shell(at === 0 ? 'Run the cards. The signal stops at the bug.' :
          (at === 1 ? 'Tap the Jacaranda bug.' : 'Fix the card and run again.'));
      var steps = ['Right', at === 0 ? 'Right' : 'Up', 'Right'];
      steps.forEach(function(text, i) {
        var btn = el('button', 'step-card' + (i === 1 && at > 0 ? ' is-picked' : ''), text);
        if (i === 1 && at > 0) {
          btn.style.background = 'var(--jac-tint)';
        }
        btn.onclick = function() {
          if (at === 1 && i === 1) {
            next();
          }
          if (at === 2 && i === 1) {
            btn.textContent = 'Right';
            next();
          }
        };
        card.appendChild(btn);
      });
      if (at === 0) {
        var run = el('button', 'tk-btn tk-btn--go', 'Run');
        run.onclick = next;
        card.appendChild(run);
      }
    }

    paint();
    return {seed: seed};
  }

  root.RebootBonusJobs = {boot: boot};
})(typeof window !== 'undefined' ? window : globalThis);
