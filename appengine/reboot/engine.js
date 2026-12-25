/**
 * Job player: tactile repairs, hint ladder, live key strip, no fail timer.
 */
(function(root) {
  var held = {Ctrl: false, Shift: false, Alt: false, Enter: false};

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

  function pose(name) {
    var bot = document.getElementById('depotBot');
    if (bot && root.ThinkaBot) {
      ThinkaBot.setPose(bot.querySelector('.tb') || bot, name);
    }
  }

  function starsFor(wrong, hints) {
    if (wrong <= 1 && hints <= 1) {
      return 3;
    }
    if (wrong <= 4) {
      return 2;
    }
    return 1;
  }

  function keyStrip(target) {
    var strip = el('div', 'key-strip');
    ['Ctrl', 'Shift', 'Enter', 'Esc', 'Tab'].forEach(function(name) {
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
      cap.classList.toggle('is-held', !!held[name] || (name === 'Esc' && held.Esc) || (name === 'Tab' && held.Tab));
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
      paintKeys();
    }
    document.addEventListener('keydown', function(e) { set(e, true); });
    document.addEventListener('keyup', function(e) { set(e, false); });
  }

  function play(job, pack, hooks) {
    var stage = hooks.stage;
    var wrong = 0;
    var hints = 0;
    var rung = 0;
    var started = Date.now();
    var finished = false;
    stage.innerHTML = '';
    var chip = el('p', 'speech-chip', job.title + '. ' + job.idea + '.');
    var bench = el('div', 'bench');
    var keys = keyStrip(job.keys || (job.type === 'combo' ? job.keys : null));
    stage.appendChild(chip);
    stage.appendChild(bench);
    if (job.type === 'combo' || job.type === 'clip' || job.type === 'type' || job.type === 'tab' || job.type === 'choice') {
      stage.appendChild(keys);
    }
    pose('point');

    function miss(reason) {
      wrong += 1;
      bench.classList.remove('is-wrong');
      void bench.offsetWidth;
      bench.classList.add('is-wrong');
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
      pose(starsFor(wrong, hints) === 3 ? 'proud' : 'cheer');
      hooks.onDone({
        ok: true,
        stars: starsFor(wrong, hints),
        wrong: wrong,
        hints: hints,
        timeSec: Math.round((Date.now() - started) / 1000),
        rush: (Date.now() - started) / 1000 <= (job.rushSeconds || 90)
      });
    }

    function hint() {
      rung = Math.min(3, rung + 1);
      hints += 1;
      pose('hint');
      var text = job.hints[rung - 1];
      if (hooks.onHint) {
        hooks.onHint(rung, text);
      }
      if (rung === 3 && bench.dataset.assist !== '1') {
        bench.dataset.assist = '1';
        var go = bench.querySelector('[data-assist]');
        if (go) {
          go.click();
        }
      }
    }

    render(job, pack, bench, {miss: miss, finish: finish, chip: chip});
    return {hint: hint, wrong: function() { return wrong; }};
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
    if (type === 'type' || type === 'edit') {
      return typing(job, pack, bench, api);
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
      return grid(job, bench, api);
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
    var done = el('button', 'tk-btn tk-btn--go', 'Done');
    done.onclick = api.finish;
    bench.appendChild(done);
  }

  function power(bench, api) {
    var btn = el('button', 'power-btn', 'Power');
    btn.dataset.assist = '1';
    btn.onclick = api.finish;
    bench.appendChild(el('div', 'machine-face', 'PATCH'));
    bench.appendChild(btn);
  }

  function bolts(job, pack, bench, api) {
    var left = job.count || 6;
    bench.appendChild(el('div', 'machine-face', 'PATCH'));
    pack.spots.slice(0, left).forEach(function(spot, i) {
      var bolt = el('button', 'bolt', '');
      bolt.style.left = spot.x + '%';
      bolt.style.top = spot.y + '%';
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
    plug.draggable = true;
    plug.dataset.assist = '1';
    plug.onclick = function() { plug.classList.add('is-held'); };
    sock.onclick = function() {
      if (plug.classList.contains('is-held')) {
        api.finish();
      } else {
        api.miss('Hold the plug, then drop it on the socket.');
      }
    };
    plug.ondragstart = function() { plug.classList.add('is-held'); };
    sock.ondragover = function(e) { e.preventDefault(); sock.classList.add('is-hot'); };
    sock.ondrop = function(e) { e.preventDefault(); api.finish(); };
    bench.appendChild(plug);
    bench.appendChild(sock);
  }

  function sortParts(job, pack, bench, api) {
    var left = job.count || 6;
    var bin = el('div', 'bin', 'Bin');
    var shelf = el('div', 'shelf-bin', 'Shelf');
    function drop(good) {
      return function(e) {
        e.preventDefault();
        var wantGood = e.dataTransfer.getData('good') === '1';
        if (wantGood === good) {
          left -= 1;
          if (left <= 0) {
            api.finish();
          }
        } else {
          api.miss(good ? 'That one still works. Keep it on the shelf.' : 'That one is broken. It goes in the bin.');
        }
      };
    }
    bin.ondragover = shelf.ondragover = function(e) { e.preventDefault(); };
    bin.ondrop = drop(false);
    shelf.ondrop = drop(true);
    for (var i = 0; i < (job.count || 6); i++) {
      var good = i % 2 === 0;
      var part = el('button', 'part' + (good ? ' is-good' : ' is-bug'), good ? 'Part' : 'Bug');
      part.draggable = true;
      part.dataset.good = good ? '1' : '0';
      part.ondragstart = function(ev) {
        ev.dataTransfer.setData('good', ev.target.dataset.good);
      };
      part.onclick = function(ev) {
        var node = ev.currentTarget;
        node.classList.toggle('is-picked');
      };
      bench.appendChild(part);
    }
    shelf.onclick = function() {
      var picked = bench.querySelector('.part.is-picked');
      if (!picked) {
        return;
      }
      if (picked.dataset.good === '1') {
        picked.remove();
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      } else {
        api.miss('That one is broken. It goes in the bin.');
      }
    };
    bin.onclick = function() {
      var picked = bench.querySelector('.part.is-picked');
      if (!picked) {
        return;
      }
      if (picked.dataset.good === '0') {
        picked.remove();
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      } else {
        api.miss('That one still works. Keep it on the shelf.');
      }
    };
    bench.appendChild(shelf);
    bench.appendChild(bin);
    var assist = el('button', 'tk-btn', 'Sort the first one');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      var first = bench.querySelector('.part');
      if (first) {
        first.remove();
        left -= 1;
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
      if (value !== value.trimEnd()) {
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
    input.addEventListener('keydown', function(e) {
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

  function sparks(job, pack, bench, api) {
    var left = job.count || 6;
    pack.spots.slice(0, left).forEach(function(spot) {
      var spark = el('button', 'spark', '');
      spark.style.left = spot.x + '%';
      spark.style.top = spot.y + '%';
      spark.onclick = function() {
        spark.remove();
        left -= 1;
        if (left <= 0) {
          api.finish();
        }
      };
      bench.appendChild(spark);
    });
  }

  function popups(job, bench, api) {
    var left = job.count || 5;
    for (var i = 0; i < left; i++) {
      var stubborn = job.stubborn || (job.mixed && i % 2 === 1);
      var win = el('div', 'note' + (stubborn ? ' is-stubborn' : ''), stubborn ? 'Esc' : 'Note');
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
      bench.appendChild(win);
    }
    function onKey(e) {
      if (e.key !== 'Escape') {
        return;
      }
      var stuck = bench.querySelector('.note.is-stubborn');
      if (stuck) {
        stuck.remove();
        left -= 1;
        if (left <= 0) {
          document.removeEventListener('keydown', onKey);
          api.finish();
        }
      }
    }
    document.addEventListener('keydown', onKey);
  }

  function chooser(job, bench, api) {
    var options = job.type === 'choice' ?
        ['Repair in place', 'Back up first'] :
        ['One', 'Two', 'Three'];
    var focus = job.back ? options.length - 1 : 0;
    var buttons = options.map(function(label, i) {
      var btn = el('button', 'tk-btn', label);
      btn.onclick = function() { pick(i); };
      bench.appendChild(btn);
      return btn;
    });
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
      if (i + 1 === job.target || (job.target === 1 && i === 0)) {
        api.finish();
      } else {
        api.miss('Tab to the glowing choice, then press Enter.');
      }
    }
    function onKey(e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        focus = e.shiftKey ? (focus + options.length - 1) % options.length : (focus + 1) % options.length;
        paint();
      }
      if (e.key === 'Enter') {
        pick(focus);
      }
    }
    document.addEventListener('keydown', onKey);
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

  function grid(job, bench, api) {
    var cols = job.wide ? 10 : 5;
    var rows = job.wide ? 5 : 3;
    var x = 0;
    var y = 0;
    var need = job.fix ? (job.tiles || 3) : 1;
    var fixed = 0;
    var cells = [];
    bench.classList.add('tile-grid');
    bench.style.gridTemplateColumns = 'repeat(' + cols + ', 44px)';
    for (var i = 0; i < cols * rows; i++) {
      var cell = el('div', 'tile', '');
      if (i > 0 && i <= need) {
        cell.classList.add('is-crack');
      }
      bench.appendChild(cell);
      cells.push(cell);
    }
    function paint() {
      cells.forEach(function(cell, i) {
        cell.classList.toggle('is-here', i === y * cols + x);
      });
    }
    function onKey(e) {
      if (e.key === 'ArrowRight') x = Math.min(cols - 1, x + 1);
      if (e.key === 'ArrowLeft') x = Math.max(0, x - 1);
      if (e.key === 'ArrowDown') y = Math.min(rows - 1, y + 1);
      if (e.key === 'ArrowUp') y = Math.max(0, y - 1);
      var here = cells[y * cols + x];
      if (!job.fix && here.classList.contains('is-crack')) {
        document.removeEventListener('keydown', onKey);
        api.finish();
        return;
      }
      if (job.fix && e.key === ' ' && here.classList.contains('is-crack')) {
        e.preventDefault();
        here.classList.remove('is-crack');
        here.classList.add('is-fixed');
        fixed += 1;
        if (fixed >= need) {
          document.removeEventListener('keydown', onKey);
          api.finish();
          return;
        }
      }
      paint();
    }
    document.addEventListener('keydown', onKey);
    paint();
  }

  function order(job, bench, api) {
    var next = 1;
    var slots = el('div', 'slot-row');
    for (var n = 1; n <= (job.count || 4); n++) {
      slots.appendChild(el('div', 'slot', String(n)));
    }
    bench.appendChild(slots);
    [3, 1, 4, 2].slice(0, job.count || 4).forEach(function(n) {
      var block = el('button', 'block', String(n));
      block.onclick = function() {
        if (n === next) {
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
  }

  function fans(job, bench, api) {
    var left = job.count || 3;
    for (var i = 0; i < left; i++) {
      bench.appendChild(el('div', 'fan', 'Fan'));
    }
    function onKey(e) {
      if (e.key !== 'Escape') {
        return;
      }
      var fan = bench.querySelector('.fan');
      if (fan) {
        fan.remove();
        left -= 1;
        if (left <= 0) {
          document.removeEventListener('keydown', onKey);
          api.finish();
        }
      }
    }
    document.addEventListener('keydown', onKey);
  }

  function combo(job, bench, api) {
    var need = job.keys || ['Ctrl', 'Enter'];
    bench.appendChild(el('p', null, 'Hold ' + need.join(' + ')));
    function onKey(e) {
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
        api.miss('Hold Ctrl first, then tap Enter.');
        return;
      }
      if (ok && e.key === 'Enter') {
        e.preventDefault();
        document.removeEventListener('keydown', onKey);
        api.finish();
      }
    }
    document.addEventListener('keydown', onKey);
    var assist = el('button', 'tk-btn', 'Hold the keys with me');
    assist.dataset.assist = '1';
    assist.onclick = function() {
      document.removeEventListener('keydown', onKey);
      api.finish();
    };
    bench.appendChild(assist);
  }

  function files(job, pack, bench, api) {
    var folder = el('button', 'folder', pack.folder);
    var file = el('button', 'file', pack.file);
    var crumb = el('button', 'crumb', 'Drive');
    var opened = false;
    bench.appendChild(crumb);
    bench.appendChild(folder);
    folder.onclick = function() {
      api.miss('Two quick clicks opens it.');
    };
    folder.ondblclick = function() {
      opened = true;
      bench.appendChild(file);
      if (job.mode === 'open' || job.type === 'folders' && job.mode === 'open') {
        api.finish();
      }
    };
    crumb.onclick = function() {
      if (job.mode === 'back' && opened) {
        api.finish();
      }
    };
    file.onclick = function() {
      if (job.mode === 'find' || job.type === 'select' || job.type === 'rename') {
        file.classList.add('is-picked');
      }
    };
    if (job.type === 'rename') {
      var input = el('input', 'type-in');
      input.placeholder = 'New name';
      bench.appendChild(input);
      function onKey(e) {
        if ((e.key === 'F2' || e.key === 'Enter') && file.classList.contains('is-picked') && input.value.trim()) {
          api.finish();
        }
      }
      input.addEventListener('keydown', onKey);
      document.addEventListener('keydown', function(e) {
        if (e.key === 'F2') {
          input.focus();
        }
      });
    }
    if (job.mode === 'find') {
      file.ondblclick = api.finish;
    }
    if (job.type === 'select') {
      file.onclick = function(e) {
        if (job.mode === 'shift' && e.shiftKey) {
          api.finish();
        } else if (job.mode === 'ctrl' && (e.ctrlKey || e.metaKey)) {
          api.finish();
        } else if (job.mode === 'drag') {
          api.finish();
        } else {
          api.miss(job.mode === 'shift' ? 'Hold Shift and click the last file.' : 'Hold Ctrl and click to add a file.');
        }
      };
    }
  }

  function clipboard(job, pack, bench, api) {
    var step = 0;
    var need = job.need || 'cv';
    bench.appendChild(el('p', 'mono', pack.code || 'PATCH notes'));
    var box = el('div', 'paste-box', 'Drop here');
    bench.appendChild(box);
    function onKey(e) {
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
      } else if (step === 1 && key === 'v') {
        box.textContent = pack.code || 'Pasted';
        if (job.count > 1) {
          job.count -= 1;
          step = 0;
        } else {
          api.finish();
        }
      }
    }
    document.addEventListener('keydown', onKey);
    var assist = el('button', 'tk-btn', 'Do the shortcut with me');
    assist.dataset.assist = '1';
    assist.onclick = api.finish;
    bench.appendChild(assist);
  }

  function manual(job, pack, bench, api) {
    var doc = el('div', 'manual');
    for (var i = 1; i <= 8; i++) {
      doc.appendChild(el('p', i === 7 ? 'is-target' : '', 'Section ' + i + '. The ' + pack.question.word + ' is listed here.'));
    }
    bench.appendChild(doc);
    doc.addEventListener('scroll', function() {
      if (doc.scrollTop > 40 && job.mode !== 'bar') {
        if (!job.ask && job.type === 'scroll') {
          api.finish();
        }
      }
    });
    if (job.type === 'find') {
      var input = el('input', 'type-in');
      bench.appendChild(input);
      function onKey(e) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
          e.preventDefault();
          input.focus();
          if (!job.ask) {
            api.finish();
          }
        }
      }
      document.addEventListener('keydown', onKey);
      input.addEventListener('keydown', function(e) {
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
    var input = el('input', 'type-in mono');
    var prompt = el('p', 'mono', pack.lines[0] || 'run check');
    bench.appendChild(prompt);
    bench.appendChild(input);
    var spark = el('button', 'spark', '');
    spark.style.left = '70%';
    spark.style.top = '30%';
    spark.onclick = function() { spark.remove(); };
    bench.appendChild(spark);
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && input.value === (pack.lines[0] || 'run check')) {
        left -= 1;
        input.value = '';
        if (left <= 0) {
          api.finish();
        }
      }
    });
  }

  bindKeys();
  root.RebootEngine = {play: play, starsFor: starsFor};
})(typeof window !== 'undefined' ? window : globalThis);
