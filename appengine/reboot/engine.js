/**
 * Job player: tactile repairs, hint ladder, live key strip, no fail timer.
 */
(function(root) {
  var held = {Ctrl: false, Shift: false, Alt: false, Enter: false, Esc: false, Tab: false, Space: false};
  var listeners = [];
  var raf = 0;
  var movers = [];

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

  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    listeners.push([target, type, fn, opts]);
  }

  function clearPlay() {
    var i;
    for (i = 0; i < listeners.length; i++) {
      listeners[i][0].removeEventListener(listeners[i][1], listeners[i][2], listeners[i][3]);
    }
    listeners = [];
    movers = [];
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function pose(name) {
    var bot = document.getElementById('depotBot');
    if (bot && root.ThinkaBot) {
      ThinkaBot.setPose(bot.querySelector('.tb') || bot, name);
    }
  }

  // Stars follow slips only. Hints never cost a star (Cycle 5: kids stay
  // unafraid to ask); the hint count still goes to the Teacher's report.
  function starsFor(wrong) {
    if (wrong <= 1) {
      return 3;
    }
    if (wrong <= 4) {
      return 2;
    }
    return 1;
  }

  function keyStrip(target) {
    var strip = el('div', 'key-strip');
    ['Ctrl', 'Shift', 'Alt', 'Enter', 'Esc', 'Tab'].forEach(function(name) {
      var cap = el('span', 'key-cap', name);
      cap.dataset.key = name;
      if (target && target.indexOf(name) !== -1) {
        cap.classList.add('is-need');
      }
      strip.appendChild(cap);
    });
    return strip;
  }

  function paintKeys() {
    document.querySelectorAll('.key-cap').forEach(function(cap) {
      var name = cap.dataset.key;
      cap.classList.toggle('is-held', !!held[name]);
    });
  }

  function bindKeys() {
    function set(e, down) {
      if (e.key === 'Control' || e.key === 'Meta') {
        held.Ctrl = down;
      }
      if (e.key === 'Shift') {
        held.Shift = down;
      }
      if (e.key === 'Alt') {
        held.Alt = down;
      }
      if (e.key === 'Enter') {
        held.Enter = down;
      }
      if (e.key === 'Escape') {
        held.Esc = down;
      }
      if (e.key === 'Tab') {
        held.Tab = down;
      }
      if (e.key === ' ') {
        held.Space = down;
      }
      paintKeys();
    }
    document.addEventListener('keydown', function(e) { set(e, true); });
    document.addEventListener('keyup', function(e) { set(e, false); });
  }

  function machine(kind) {
    var face = el('div', kind === 'NANA' ? 'nana-screen' : 'patch-screen');
    face.appendChild(el('span', 'label', kind));
    face.appendChild(el('span', 'eye'));
    face.appendChild(el('span', 'eye'));
    face.appendChild(el('span', 'mouth'));
    return face;
  }

  function dressCombo(bench, job) {
    var fans = el('div', 'fan-row');
    ['Fan A', 'Fan B', 'Fan C'].forEach(function(name) {
      var fan = el('div', 'fan is-stop', name);
      fans.appendChild(fan);
    });
    var restart = el('div', 'restart-panel');
    restart.appendChild(el('span', 'lamp'));
    restart.appendChild(el('span', null, job && job.id === '10.3' ? 'Goodnight' : 'Restart PATCH'));
    bench.appendChild(fans);
    bench.appendChild(restart);
  }

  function makeDraggable(node, onDrop) {
    var startX = 0;
    var startY = 0;
    var origX = 0;
    var origY = 0;
    var dragging = false;
    node.style.touchAction = 'none';
    on(node, 'pointerdown', function(e) {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origX = node.offsetLeft;
      origY = node.offsetTop;
      node.setPointerCapture(e.pointerId);
      node.classList.add('is-picked');
    });
    on(node, 'pointermove', function(e) {
      if (!dragging) {
        return;
      }
      node.style.position = 'absolute';
      node.style.left = (origX + e.clientX - startX) + 'px';
      node.style.top = (origY + e.clientY - startY) + 'px';
      document.querySelectorAll('.socket, .bin, .shelf-bin, .slot, .drive-slot, .paste-box').forEach(function(box) {
        var r = box.getBoundingClientRect();
        box.classList.toggle('is-hot', e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
      });
    });
    on(node, 'pointerup', function(e) {
      var hit = null;
      dragging = false;
      node.classList.remove('is-picked');
      document.querySelectorAll('.socket, .bin, .shelf-bin, .slot, .drive-slot, .paste-box').forEach(function(box) {
        var r = box.getBoundingClientRect();
        box.classList.remove('is-hot');
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
          hit = box;
        }
      });
      onDrop(hit, node);
    });
  }

  function tick() {
    var now = Date.now();
    movers.forEach(function(item) {
      var t = (now - item.born) / item.period;
      var x = item.x + Math.sin(t) * item.dx;
      var y = item.y + Math.cos(t * 0.8) * item.dy;
      item.node.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    });
    if (movers.length) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = 0;
    }
  }

  function play(job, pack, hooks) {
    var stage = hooks.stage;
    var wrong = 0;
    var hints = 0;
    var rung = 0;
    var started = Date.now();
    var finished = false;
    var chapter = RebootJobs.chapters[job.chapter - 1] || {machine: 'PATCH', title: ''};
    clearPlay();
    stage.innerHTML = '';
    var layout = el('div', 'play-layout');
    var ticket = el('div', 'ticket tk-card');
    ticket.innerHTML = '<div class="kicker">JOB TICKET · CHAPTER ' + job.chapter + ' · ' +
        chapter.title.toUpperCase() + '</div><h2></h2><p></p>';
    ticket.querySelector('h2').textContent = job.title;
    ticket.querySelector('p').textContent = job.copy || job.idea;
    if (job.optional || job.rushSeconds) {
      ticket.appendChild(el('span', 'rush-ribbon', 'Rush ribbon under ' + (job.rushSeconds || 90) + 's (optional)'));
    }
    var bench = el('div', 'bench' + (job.type === 'combo' ? ' is-combo' : ''));
    bench.appendChild(machine(chapter.machine));
    if (job.type === 'combo') {
      dressCombo(bench, job);
    }
    layout.appendChild(ticket);
    layout.appendChild(bench);
    stage.appendChild(layout);
    var chip = el('p', 'speech-chip');
    chip.id = 'jobChip';
    chip.hidden = true;
    stage.appendChild(chip);
    pose('point');

    function miss(reason) {
      wrong += 1;
      bench.classList.remove('is-wrong');
      void bench.offsetWidth;
      bench.classList.add('is-wrong');
      chip.hidden = true;
      pose('bump');
      if (hooks.onMiss) {
        hooks.onMiss(reason || 'Try that again.', wrong);
      }
      if (wrong >= 2 && rung < 1) {
        hint();
      }
    }

    function finish() {
      if (finished) {
        return;
      }
      finished = true;
      clearPlay();
      pose(starsFor(wrong) === 3 ? 'proud' : 'cheer');
      hooks.onDone({
        ok: true,
        stars: starsFor(wrong),
        wrong: wrong,
        hints: hints,
        timeSec: Math.round((Date.now() - started) / 1000),
        rush: (Date.now() - started) / 1000 <= (job.rushSeconds || 90)
      });
    }

    function showGhost() {
      var ghost = el('div', 'ghost-hand');
      var target = bench.querySelector('[data-assist], .bolt, .power-btn, .plug, .note-x, .file, .folder');
      if (target) {
        ghost.style.left = (target.offsetLeft + 12) + 'px';
        ghost.style.top = (target.offsetTop + 12) + 'px';
        bench.appendChild(ghost);
      }
      document.querySelectorAll('.key-cap.is-need').forEach(function(cap) {
        cap.classList.add('is-ghost');
      });
    }

    function hint() {
      rung = Math.min(3, rung + 1);
      hints += 1;
      pose('hint');
      var text = job.hints[rung - 1];
      if (rung >= 2) {
        showGhost();
      }
      if (hooks.onHint) {
        hooks.onHint(rung, text);
      }
      // Hint 3 shows the "with me" helper and points at it, but never taps
      // it for the child: they still make the move themselves.
      if (rung === 3 && bench.dataset.assist !== '1') {
        bench.dataset.assist = '1';
        bench.classList.add('is-assist');
        var go = bench.querySelector('[data-assist]');
        if (go) {
          go.classList.add('is-hint-target');
        }
      }
    }

    render(job, pack, bench, {miss: miss, finish: finish, chip: chip, hint: hint});
    if (job.type === 'combo' || job.type === 'clip' || job.type === 'type' || job.type === 'tab' ||
        job.type === 'choice' || job.type === 'copycode' || job.type === 'edit' || job.type === 'find') {
      bench.appendChild(keyStrip(job.keys || null));
    }
    return {hint: hint, wrong: function() { return wrong; }, stop: clearPlay};
  }

  function render(job, pack, bench, api) {
    var type = job.type;
    if (type === 'power') {
      return power(bench, api);
    }
    if (type === 'bolts') {
      return bolts(job, pack, bench, api);
    }
    if (type === 'cable') {
      return cable(bench, api);
    }
    if (type === 'sort') {
      return sortParts(job, pack, bench, api);
    }
    if (type === 'type') {
      return typing(job, pack, bench, api);
    }
    if (type === 'edit') {
      return editing(job, pack, bench, api);
    }
    if (type === 'sparks') {
      return sparks(job, pack, bench, api);
    }
    if (type === 'popups') {
      return popups(job, bench, api);
    }
    if (type === 'tab' || type === 'choice') {
      return chooser(job, bench, api);
    }
    if (type === 'grid') {
      return grid(job, pack, bench, api);
    }
    if (type === 'order') {
      return order(job, bench, api);
    }
    if (type === 'fans') {
      return fans(job, bench, api);
    }
    if (type === 'combo') {
      return combo(job, bench, api);
    }
    if (type === 'folders' || type === 'select' || type === 'rename') {
      return files(job, pack, bench, api);
    }
    if (type === 'clip' || type === 'copycode') {
      return clipboard(job, pack, bench, api);
    }
    if (type === 'scroll' || type === 'find') {
      return manual(job, pack, bench, api);
    }
    if (type === 'gauntlet') {
      return gauntlet(job, pack, bench, api);
    }
    bench.appendChild(el('p', null, 'This job is ready.'));
  }

  function power(bench, api) {
    var btn = el('button', 'power-btn', 'Power');
    btn.dataset.assist = '1';
    btn.onclick = api.finish;
    bench.appendChild(btn);
  }

  function bolts(job, pack, bench, api) {
    var left = job.count || 6;
    pack.spots.slice(0, left).forEach(function(spot, i) {
      var bolt = el('button', 'bolt' + (job.wobble ? ' is-wobble' : ''), '');
      var col = i % 4;
      var row = Math.floor(i / 4);
      bolt.style.left = (12 + col * 20) + '%';
      bolt.style.top = (46 + row * 22) + '%';
      bolt.setAttribute('aria-label', 'Bolt ' + (i + 1));
      if (i === 0) {
        bolt.dataset.assist = '1';
      }
      bolt.onclick = function() {
        if (bolt.classList.contains('is-tight')) {
          return;
        }
        bolt.classList.add('is-tight');
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      };
      bench.appendChild(bolt);
    });
  }

  function cable(bench, api) {
    var plug = el('button', 'plug', 'Plug');
    var sock = el('div', 'socket', 'Socket');
    plug.dataset.assist = '1';
    plug.style.position = 'relative';
    bench.appendChild(plug);
    bench.appendChild(sock);
    makeDraggable(plug, function(hit) {
      if (hit && hit.classList.contains('socket')) {
        plug.remove();
        sock.textContent = 'Snapped';
        sock.classList.add('is-hot');
        api.finish();
      } else {
        api.miss('Keep holding until it is over the socket.');
      }
    });
    plug.onclick = function() { plug.classList.add('is-picked'); };
    sock.onclick = function() {
      if (plug.classList.contains('is-picked') || bench.dataset.assist === '1') {
        api.finish();
      }
    };
    plug.addEventListener('click', function() {
      if (bench.dataset.assist === '1') {
        api.finish();
      }
    });
  }

  function sortParts(job, pack, bench, api) {
    var left = job.count || 6;
    var row = el('div', 'part-row');
    var shelf = el('div', 'shelf-bin', 'Shelf');
    var bin = el('div', 'bin', 'Bin');
    function take(node, goodWanted) {
      if (!node) {
        return;
      }
      var good = node.dataset.good === '1';
      if (good === goodWanted) {
        node.remove();
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      } else {
        api.miss(good ? 'Hmm, that one works. Keep it on the shelf.' : 'That one is a bug. It goes in the bin.');
      }
    }
    for (var i = 0; i < (job.count || 6); i++) {
      var good = i % 2 === 0;
      var part = el('button', 'part' + (good ? ' is-good' : ' is-bug'), good ? 'Gear' : 'Bug');
      part.dataset.good = good ? '1' : '0';
      part.onclick = function(ev) {
        row.querySelectorAll('.part').forEach(function(p) { p.classList.remove('is-picked'); });
        ev.currentTarget.classList.add('is-picked');
      };
      makeDraggable(part, function(hit, node) {
        if (hit && hit.classList.contains('shelf-bin')) {
          take(node, true);
        } else if (hit && hit.classList.contains('bin')) {
          take(node, false);
        }
      });
      row.appendChild(part);
    }
    shelf.onclick = function() { take(row.querySelector('.part.is-picked'), true); };
    bin.onclick = function() { take(row.querySelector('.part.is-picked'), false); };
    bench.appendChild(row);
    var targets = el('div', 'target-row');
    targets.appendChild(shelf);
    targets.appendChild(bin);
    bench.appendChild(targets);
    var assist = el('button', 'tk-btn', 'Sort the first one');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      var first = row.querySelector('.part');
      if (first) {
        take(first, first.dataset.good === '1');
      }
    };
    bench.appendChild(assist);
  }

  function typing(job, pack, bench, api) {
    var lines = pack.lines && pack.lines.length ? pack.lines : ['run check'];
    var at = 0;
    var prompt = el('p', 'type-prompt mono', lines[0]);
    var input = el('input', 'type-in mono');
    input.setAttribute('aria-label', 'Type the line');
    bench.appendChild(prompt);
    bench.appendChild(input);
    input.focus();
    function check() {
      var value = input.value;
      if (value !== value.replace(/\s+$/, '')) {
        api.miss("There's an extra space at the end.");
        return;
      }
      if (value === lines[at]) {
        at += 1;
        input.value = '';
        if (at >= lines.length) {
          api.finish();
        } else {
          prompt.textContent = lines[at];
        }
      } else {
        api.miss('Check each letter, then press Enter.');
      }
    }
    on(input, 'keydown', function(e) {
      if (e.getModifierState && e.getModifierState('CapsLock')) {
        api.chip.textContent = 'Caps Lock is on. Tap it to switch it off.';
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        check();
      }
    });
    var assist = el('button', 'tk-btn', 'Type it with me');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      input.value = lines[at];
      check();
    };
    bench.appendChild(assist);
  }

  function editing(job, pack, bench, api) {
    var broken = job.mode === 'rub' ? 'lampp' : (job.mode === 'home' ? 'xatch is on' : 'PA_CH');
    var need = job.mode === 'rub' ? 'lamp' : (job.mode === 'home' ? 'PATCH is on' : 'PATCH');
    var prompt = el('p', 'type-prompt mono', broken);
    var input = el('input', 'type-in mono');
    input.value = broken;
    bench.appendChild(prompt);
    bench.appendChild(input);
    input.focus();
    on(input, 'keydown', function(e) {
      if (job.mode === 'word' && (e.ctrlKey || e.metaKey) && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        api.chip.textContent = 'Word jump.';
      }
      if (e.key === 'Enter') {
        if (input.value === need) {
          api.finish();
        } else {
          api.miss('Fix the line, then press Enter.');
        }
      }
    });
    var assist = el('button', 'tk-btn', 'Fix it with me');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      input.value = need;
      api.finish();
    };
    bench.appendChild(assist);
  }

  function sparks(job, pack, bench, api) {
    var left = job.count || 6;
    pack.spots.slice(0, left).forEach(function(spot, i) {
      var spark = el('button', 'spark', '');
      spark.style.left = spot.x + '%';
      spark.style.top = spot.y + '%';
      spark.onclick = function() {
        spark.remove();
        left -= 1;
        movers = movers.filter(function(item) { return item.node !== spark; });
        if (left <= 0) {
          api.finish();
        }
      };
      bench.appendChild(spark);
      movers.push({node: spark, x: 0, y: 0, dx: 10 + i, dy: 8, period: 900 + i * 80, born: Date.now()});
    });
    if (!raf) {
      raf = requestAnimationFrame(tick);
    }
  }

  function popups(job, bench, api) {
    var left = job.count || 5;
    var stack = el('div', 'note-stack');
    bench.appendChild(stack);
    for (var i = 0; i < left; i++) {
      var stubborn = job.stubborn || (job.mixed && i % 2 === 1);
      var win = el('div', 'note' + (stubborn ? ' is-stubborn' : ''), stubborn ? 'Locked' : 'Note');
      var close = el('button', 'note-x', 'X');
      close.onclick = function(ev) {
        var card = ev.currentTarget.parentNode;
        if (card.classList.contains('is-stubborn')) {
          api.miss('This one only listens to Esc.');
          return;
        }
        card.remove();
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      };
      win.appendChild(close);
      stack.appendChild(win);
    }
    on(document, 'keydown', function(e) {
      if (e.key !== 'Escape') {
        return;
      }
      var stuck = stack.querySelector('.note.is-stubborn');
      if (stuck) {
        stuck.remove();
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      }
    });
    var assist = el('button', 'tk-btn', 'Close one with me');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      var note = stack.querySelector('.note');
      if (note) {
        note.remove();
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      }
    };
    bench.appendChild(assist);
  }

  function chooser(job, bench, api) {
    var options = job.type === 'choice' ?
        ['Repair in place', 'Back up first'] :
        ['One', 'Two', 'Three'];
    var focus = job.back ? options.length - 1 : 0;
    var row = el('div', 'choice-row');
    var buttons = options.map(function(label, i) {
      var btn = el('button', 'tk-btn', label);
      btn.onclick = function() { pick(i); };
      row.appendChild(btn);
      return btn;
    });
    bench.appendChild(row);
    function paint() {
      buttons.forEach(function(btn, i) {
        btn.classList.toggle('is-focus', i === focus);
      });
    }
    function pick(i) {
      if (job.type === 'choice') {
        if (!(held.Ctrl && held.Shift)) {
          api.miss('Hold Ctrl and Shift, then tap Enter.');
          return;
        }
        try {
          localStorage.setItem('reboot_ending', i === 0 ? 'repair' : 'backup');
        } catch (err) {}
        api.finish();
        return;
      }
      if ((job.target === 1 && i === 0) || (i + 1 === job.target)) {
        api.finish();
      } else {
        api.miss('Tab to the glowing choice, then press Enter.');
      }
    }
    on(document, 'keydown', function(e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        focus = e.shiftKey ? (focus + options.length - 1) % options.length : (focus + 1) % options.length;
        paint();
      }
      if (e.key === 'Enter') {
        pick(focus);
      }
    });
    paint();
    var assist = el('button', 'tk-btn', 'Choose with me');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      if (job.type === 'choice') {
        held.Ctrl = true;
        held.Shift = true;
        pick(0);
      } else {
        pick((job.target || 1) - 1);
      }
    };
    bench.appendChild(assist);
  }

  function grid(job, pack, bench, api) {
    var cols = job.wide ? 10 : 5;
    var rows = job.wide ? 5 : 3;
    var x = 0;
    var y = 0;
    var need = job.fix ? (job.tiles || 3) : 1;
    var fixed = 0;
    var cells = [];
    var board = el('div', 'tile-grid');
    board.style.gridTemplateColumns = 'repeat(' + cols + ', 52px)';
    var cracks = pack.cracks || [1, 2, 3];
    for (var i = 0; i < cols * rows; i++) {
      var cell = el('div', 'tile', '');
      if ((job.fix && cracks.indexOf(i) !== -1) || (!job.fix && i === 4)) {
        cell.classList.add('is-crack');
      }
      board.appendChild(cell);
      cells.push(cell);
    }
    bench.appendChild(board);
    function paint() {
      cells.forEach(function(cell, idx) {
        cell.classList.toggle('is-here', idx === y * cols + x);
      });
    }
    on(document, 'keydown', function(e) {
      if (e.key === 'ArrowRight') x = Math.min(cols - 1, x + 1);
      if (e.key === 'ArrowLeft') x = Math.max(0, x - 1);
      if (e.key === 'ArrowDown') y = Math.min(rows - 1, y + 1);
      if (e.key === 'ArrowUp') y = Math.max(0, y - 1);
      var here = cells[y * cols + x];
      if (!job.fix && here.classList.contains('is-crack')) {
        api.finish();
        return;
      }
      if (job.fix && e.key === ' ' && here.classList.contains('is-crack')) {
        e.preventDefault();
        here.classList.remove('is-crack');
        here.classList.add('is-fixed');
        fixed += 1;
        if (fixed >= need) {
          api.finish();
          return;
        }
      }
      paint();
    });
    paint();
    var assist = el('button', 'tk-btn', 'Walk with me');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      var crack = board.querySelector('.is-crack');
      if (crack) {
        crack.classList.remove('is-crack');
        crack.classList.add('is-fixed');
        fixed += 1;
        if (!job.fix || fixed >= need) {
          api.finish();
        }
      }
    };
    bench.appendChild(assist);
  }

  function order(job, bench, api) {
    var next = 1;
    var slots = el('div', 'slot-row');
    var n;
    for (n = 1; n <= (job.count || 4); n++) {
      slots.appendChild(el('div', 'slot', String(n)));
    }
    bench.appendChild(slots);
    [3, 1, 4, 2].slice(0, job.count || 4).forEach(function(num) {
      var block = el('button', 'block', String(num));
      block.onclick = function() {
        if (num === next) {
          block.remove();
          next += 1;
          if (next > (job.count || 4)) {
            api.finish();
          }
        } else {
          api.miss('Place them in order, starting at 1.');
        }
      };
      bench.appendChild(block);
    });
    var assist = el('button', 'tk-btn', 'Place the next block');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      var blocks = bench.querySelectorAll('.block');
      var i;
      for (i = 0; i < blocks.length; i++) {
        if (Number(blocks[i].textContent) === next) {
          blocks[i].click();
          break;
        }
      }
    };
    bench.appendChild(assist);
  }

  function fans(job, bench, api) {
    var left = job.count || 3;
    var row = el('div', 'fan-row');
    var i;
    for (i = 0; i < left; i++) {
      var fan = el('div', 'fan', 'Fan');
      var bar = el('div', 'bar');
      bar.appendChild(el('i'));
      fan.appendChild(bar);
      row.appendChild(fan);
    }
    bench.appendChild(row);
    on(document, 'keydown', function(e) {
      if (e.key !== 'Escape') {
        return;
      }
      var fan = row.querySelector('.fan:not(.is-stop)');
      if (fan) {
        fan.classList.add('is-stop');
        fan.firstChild.textContent = 'Stopped';
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      }
    });
    var assist = el('button', 'tk-btn', 'Stop one with me');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      var fan = row.querySelector('.fan:not(.is-stop)');
      if (fan) {
        fan.classList.add('is-stop');
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      }
    };
    bench.appendChild(assist);
  }

  function combo(job, bench, api) {
    var need = job.keys || ['Ctrl', 'Enter'];
    on(document, 'keydown', function(e) {
      var ok = need.every(function(name) {
        if (name === 'Ctrl') {
          return e.ctrlKey || e.metaKey;
        }
        if (name === 'Shift') {
          return e.shiftKey;
        }
        if (name === 'Enter') {
          return e.key === 'Enter';
        }
        return true;
      });
      if (e.key === 'Enter' && !ok) {
        api.miss(need.indexOf('Shift') !== -1 ?
            'Hold Ctrl and Shift, then tap Enter.' :
            'Hold Ctrl first, then tap Enter.');
        return;
      }
      if (ok && e.key === 'Enter') {
        e.preventDefault();
        var panel = bench.querySelector('.restart-panel');
        if (panel) {
          panel.classList.add('is-lit');
        }
        api.finish();
      }
    });
    var assist = el('button', 'tk-btn', 'Hold the keys with me');
    assist.dataset.assist = '1';
    assist.onclick = api.finish;
    bench.appendChild(assist);
  }

  function files(job, pack, bench, api) {
    var crumb = el('button', 'tk-btn crumb', 'Drive');
    var row = el('div', 'file-row');
    var opened = null;
    var found = 0;
    var selected = [];
    bench.appendChild(crumb);
    bench.appendChild(row);
    function paintRoot() {
      row.innerHTML = '';
      (pack.tree || []).forEach(function(folder) {
        var btn = el('button', 'folder', folder.name);
        var last = 0;
        btn.onclick = function() {
          var now = Date.now();
          if (now - last < 400) {
            openFolder(folder);
          } else {
            api.miss('Two quick clicks opens it.');
          }
          last = now;
        };
        btn.ondblclick = function() { openFolder(folder); };
        row.appendChild(btn);
      });
    }
    function openFolder(folder) {
      opened = folder;
      row.innerHTML = '';
      folder.files.forEach(function(name, idx) {
        var file = el('button', 'file', name);
        file.dataset.idx = String(idx);
        file.onclick = function(e) { pickFile(file, e); };
        row.appendChild(file);
      });
      if (job.mode === 'open') {
        api.finish();
      }
    }
    function pickFile(file, e) {
      if (job.type === 'select') {
        if (job.mode === 'shift' && e.shiftKey) {
          api.finish();
          return;
        }
        if (job.mode === 'ctrl' && (e.ctrlKey || e.metaKey)) {
          api.finish();
          return;
        }
        if (job.mode === 'drag') {
          file.classList.toggle('is-picked');
          selected = Array.prototype.slice.call(row.querySelectorAll('.file.is-picked'));
          return;
        }
        api.miss(job.mode === 'shift' ? 'Hold Shift and click the last file.' : 'Hold Ctrl and click to add a file.');
        return;
      }
      file.classList.add('is-picked');
      if (job.mode === 'find') {
        found += 1;
        file.remove();
        if (found >= 2) {
          api.finish();
        }
      }
    }
    crumb.onclick = function() {
      if (job.mode === 'back' && opened) {
        api.finish();
        return;
      }
      paintRoot();
    };
    paintRoot();
    if (job.type === 'rename') {
      var input = el('input', 'type-in');
      input.placeholder = 'New name';
      bench.appendChild(input);
      on(document, 'keydown', function(e) {
        if (e.key === 'F2') {
          input.focus();
        }
        if ((e.key === 'Enter' || e.key === 'F2') && input.value.trim() && row.querySelector('.file.is-picked')) {
          api.finish();
        }
      });
    }
    if (job.mode === 'drag') {
      var shelf = el('div', 'shelf-bin', 'Shelf');
      shelf.onclick = function() {
        if (row.querySelectorAll('.file.is-picked').length) {
          api.finish();
        }
      };
      bench.appendChild(shelf);
    }
    var assist = el('button', 'tk-btn', 'Do the next step');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      if (job.mode === 'open' || job.type === 'folders' && job.mode === 'open') {
        api.finish();
        return;
      }
      if (!opened && pack.tree && pack.tree[0]) {
        openFolder(pack.tree[0]);
      }
      if (job.mode === 'back') {
        api.finish();
        return;
      }
      if (job.mode === 'find' || job.type === 'select' || job.type === 'rename') {
        api.finish();
      }
    };
    bench.appendChild(assist);
  }

  function clipboard(job, pack, bench, api) {
    var step = 0;
    var need = job.need || 'cv';
    var left = job.count || 1;
    var codes = pack.codes || [pack.code];
    var label = el('p', 'mono', job.type === 'copycode' ? codes[0] : (pack.code || 'PATCH notes'));
    var box = el('div', 'paste-box', 'Safe drive');
    var tapes = el('div', 'file-row');
    bench.appendChild(label);
    if (need === 'chosen' || need === 'a') {
      (pack.files || ['tape-a', 'tape-b', 'tape-c']).slice(0, 6).forEach(function(name) {
        var tape = el('button', 'tape', name);
        tape.onclick = function(e) {
          if (need === 'a') {
            return;
          }
          if (e.ctrlKey || e.metaKey) {
            tape.classList.toggle('is-picked');
          } else {
            api.miss('Hold Ctrl and click to add a tape.');
          }
        };
        tapes.appendChild(tape);
      });
      bench.appendChild(tapes);
    }
    bench.appendChild(box);
    on(document, 'keydown', function(e) {
      if (!(e.ctrlKey || e.metaKey)) {
        return;
      }
      var key = e.key.toLowerCase();
      if (key === 'a' || key === 'c' || key === 'v' || key === 'z' || key === 's' || key === 'f') {
        e.preventDefault();
      }
      if (need === 'a' && key === 'a') {
        api.finish();
      } else if (need === 'z' && key === 'z') {
        api.finish();
      } else if (need === 's' && key === 's') {
        api.finish();
      } else if ((need === 'cv' || need === 'chosen' || job.type === 'copycode') && key === 'c') {
        step = 1;
        api.chip.textContent = 'Copied. Click the safe drive, then paste.';
      } else if (step === 1 && key === 'v') {
        box.textContent = label.textContent;
        if (need === 'chosen') {
          step = 2;
          api.chip.textContent = 'Now save with Ctrl+S.';
          return;
        }
        left -= 1;
        if (left <= 0) {
          api.finish();
        } else {
          step = 0;
          label.textContent = codes[codes.length - left] || pack.code;
        }
      } else if (need === 'chosen' && step === 2 && key === 's') {
        api.finish();
      }
    });
    box.onclick = function() { box.classList.add('is-hot'); };
    var assist = el('button', 'tk-btn', 'Do the shortcut with me');
    assist.dataset.assist = '1';
    assist.onclick = api.finish;
    bench.appendChild(assist);
  }

  function manual(job, pack, bench, api) {
    var doc = el('div', 'manual');
    var i;
    for (i = 1; i <= 12; i++) {
      doc.appendChild(el('p', i === 8 ? 'is-target' : '',
          'Section ' + i + '. The ' + pack.question.word + ' is listed here. Answer: ' + pack.question.a));
    }
    bench.appendChild(doc);
    on(doc, 'scroll', function() {
      if (doc.scrollTop > 40 && job.mode !== 'bar' && job.type === 'scroll' && job.mode !== 'page') {
        api.finish();
      }
    });
    if (job.mode === 'bar') {
      var bar = el('input');
      bar.type = 'range';
      bar.min = '0';
      bar.max = '100';
      bar.value = '0';
      bar.setAttribute('aria-label', 'Scrollbar');
      on(bar, 'input', function() {
        doc.scrollTop = (doc.scrollHeight - doc.clientHeight) * (Number(bar.value) / 100);
        if (Number(bar.value) > 70) {
          api.finish();
        }
      });
      bench.appendChild(bar);
    }
    if (job.mode === 'page') {
      on(document, 'keydown', function(e) {
        if (e.key === 'PageDown' || e.key === 'End') {
          doc.scrollTop = doc.scrollHeight;
          api.finish();
        }
      });
    }
    if (job.type === 'find') {
      var input = el('input', 'type-in');
      bench.appendChild(input);
      on(document, 'keydown', function(e) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
          e.preventDefault();
          input.focus();
          if (!job.ask) {
            api.finish();
          }
        }
      });
      on(input, 'keydown', function(e) {
        if (e.key === 'Enter' && input.value.trim() === pack.question.a) {
          api.finish();
        }
      });
      if (job.ask) {
        bench.appendChild(el('p', null, pack.question.q));
      }
    }
    var assist = el('button', 'tk-btn', 'Find it with me');
    assist.dataset.assist = '1';
    assist.onclick = api.finish;
    bench.appendChild(assist);
  }

  function gauntlet(job, pack, bench, api) {
    var left = job.count || 3;
    var line = (pack.lines && pack.lines[0]) || 'run check';
    var input = el('input', 'type-in mono');
    var prompt = el('p', 'mono', line);
    bench.appendChild(prompt);
    bench.appendChild(input);
    function spawn() {
      var spark = el('button', 'spark', '');
      spark.style.left = '70%';
      spark.style.top = '36%';
      spark.onclick = function() { spark.remove(); };
      bench.appendChild(spark);
    }
    spawn();
    on(input, 'keydown', function(e) {
      if (e.key === 'Enter' && input.value === line) {
        left -= 1;
        input.value = '';
        spawn();
        if (left <= 0) {
          api.finish();
        }
      }
    });
    var assist = el('button', 'tk-btn', 'Type with me');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      input.value = line;
      left -= 1;
      if (left <= 0) {
        api.finish();
      }
    };
    bench.appendChild(assist);
  }

  bindKeys();
  root.RebootEngine = {play: play, starsFor: starsFor, stop: clearPlay};
})(typeof window !== 'undefined' ? window : globalThis);
