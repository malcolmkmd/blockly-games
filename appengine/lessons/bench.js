/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 Fix-it Bench for Grades 4–9. Probe, deduce, fix, then spec
 * the machine. Grades 8–9 add CAT Desk tickets. Nothing glows the answer.
 */
(function(root) {
  var shift = null;

  function gradeOf(ctx) {
    if (ctx && ctx.grade) {
      return Number(ctx.grade) || 5;
    }
    if (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) {
      return Number(ThinkaClass.session.grade) || 5;
    }
    return 5;
  }

  function crew(grade) {
    return grade >= 7 ? 'Studio Crew' : 'Arcade Crew';
  }

  function esc(text) {
    return String(text || '').replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function starsOf(wrong, hints) {
    if (root.ThinkaMetrics) {
      return ThinkaMetrics.explainerStars(wrong, hints);
    }
    if (wrong <= 1 && hints <= 1) {
      return 3;
    }
    if (wrong <= 4) {
      return 2;
    }
    return 1;
  }

  function ensureShift(ctx) {
    var grade = gradeOf(ctx);
    var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
    var seed = ctx.seed || (root.ThinkaKit ? ThinkaKit.hashSeed(student + ':t1w1:1') : 1);
    if (shift && shift.seed === seed && shift.grade === grade) {
      return shift;
    }
    shift = {
      grade: grade,
      seed: seed,
      tickets: root.BenchFaults.shift(grade, seed),
      index: 0,
      score: 0,
      streak: 0,
      probesUsed: 0,
      probesSaved: 0,
      firstTry: 0,
      wrong: 0,
      hints: 0,
      started: Date.now(),
      ticket0: root.BenchFaults.ticket0(grade, root.ThinkaBenchNames, seed)
    };
    return shift;
  }

  function hud(state, ticketNo, total) {
    var grade = state.grade;
    var pips = '';
    var i;
    for (i = 0; i < total; i++) {
      pips += '<i class="bn-pip' + (i < ticketNo ? ' is-done' : (i === ticketNo ? ' is-now' : '')) + '"></i>';
    }
    return '<header class="bn-hud">' +
      '<a class="bn-back" href="index.html">Lessons</a>' +
      '<span class="bn-title">W1 · Fix-it Bench</span>' +
      '<span class="bn-chip">Gr ' + grade + ' · ' + crew(grade) + '</span>' +
      (grade >= 8 ? '<span class="bn-chip bn-chip--cat">CAT Desk · Systems</span>' : '') +
      '<div class="bn-pips">' + pips + '</div>' +
      '<div class="bn-stat"><small>Score</small><b id="bnScore">' + state.score + '</b></div>' +
      '<button type="button" class="bn-back" id="bnHelp">Need help</button>' +
      '</header>';
  }

  function shell(state, body, status, ticketNo, total) {
    return '<div class="bn-app" data-bench="1">' + hud(state, ticketNo, total) +
      '<div class="bn-stage">' + body + '</div>' +
      '<div class="bn-status">' + status + '</div></div>';
  }

  function markBench() {
    document.body.classList.add('is-bench');
  }

  function paintScore(state) {
    var el = document.getElementById('bnScore');
    if (el) {
      el.textContent = String(state.score);
    }
  }

  function mountBot(pose) {
    var host = document.getElementById('bnBot');
    if (!host || !root.ThinkaBot) {
      return;
    }
    ThinkaBot.mount(host, {id: 'bnBotSvg', pose: pose || 'think'});
  }

  function botPose(pose) {
    var el = document.getElementById('bnBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, pose);
    }
  }

  function quip(text) {
    var el = document.getElementById('bnQuip');
    if (el) {
      el.textContent = text;
    }
  }

  function showBubble(part, result, hot) {
    var bubble = document.getElementById('bnBubble');
    var laptop = document.querySelector('.bn-laptop');
    var box;
    var host;
    var pct;
    if (!bubble || !part || !laptop) {
      return;
    }
    host = laptop.getBoundingClientRect();
    box = part.getBoundingClientRect();
    pct = result === 'arrives' ? 86 : 28;
    bubble.hidden = false;
    bubble.className = 'bn-bubble ' + (result === 'arrives' ? 'is-ok' : 'is-bad');
    bubble.innerHTML = '<b>' + partLabel(part) + '</b><div>' +
        (result === 'arrives' ? 'Signal arrives' : 'Signal stops here') +
        (hot ? ' · warm' : '') + '</div>' +
        '<div class="bn-gauge"><i style="width:' + pct + '%"></i></div>';
    var left = box.right - host.left + 8;
    if (left + 156 > host.width) {
      left = box.left - host.left - 156;
    }
    bubble.style.left = Math.max(8, left) + 'px';
    bubble.style.top = Math.max(8, box.top - host.top + 8) + 'px';
  }

  function bump(ctx, text) {
    ctx.recordAttempt(false);
    botPose('bump');
    if (ctx.setFace) {
      ctx.setFace('bump');
    }
    var note = document.getElementById('bnOops');
    if (note) {
      note.textContent = text || 'That one tested fine.';
      note.className = 'bn-oops';
    }
    root.setTimeout(function() {
      botPose('encourage');
      if (ctx.setFace) {
        ctx.setFace('encourage');
      }
    }, 500);
  }

  function setupOpen(ctx) {
    var grade = gradeOf(ctx);
    var count = grade >= 7 ? 4 : 2;
    var left = count;
    var state = ensureShift(ctx);
    markBench();
    ctx.root.innerHTML = shell(state,
        '<div class="bn-card bn-explore" data-critical>' +
          ThinkaBenchArt.underside(count) + ThinkaBenchArt.tray() +
        '</div>',
        'Drag each screw to the tray. Click a screw, then the tray, also works.',
        0, 6);
    var tray = ctx.root.querySelector('.bn-tray');
    var screws = ctx.root.querySelectorAll('.bn-screw');
    var armed = null;
    Array.prototype.forEach.call(screws, function(screw) {
      screw._kitDrag = ThinkaKit.enableDrag(screw, {
        zones: [tray],
        onDrop: function(item) {
          if (item.getAttribute('data-gone') === '1') {
            return;
          }
          item.setAttribute('data-gone', '1');
          item.style.display = 'none';
          tray.appendChild(item.cloneNode(true));
          left--;
          if (left <= 0) {
            ctx.advance();
          }
        }
      });
      screw.addEventListener('click', function() {
        armed = screw;
      });
    });
    tray.addEventListener('click', function() {
      if (armed && armed._kitDrag) {
        armed._kitDrag.dropOn(tray);
        armed = null;
      }
    });
  }

  function setupKeypress(ctx) {
    var state = ensureShift(ctx);
    var step = 0;
    markBench();
    ctx.root.innerHTML = shell(state,
        '<div class="bn-card bn-explore" data-critical>' +
          '<div><p class="bn-kicker">Follow the keypress</p>' +
          '<p class="bn-quote" id="bnKeyMsg">Press any key. Watch the signal run.</p>' +
          ThinkaBenchArt.chassis(BenchFaults.nodesFor(state.grade)) + '</div>' +
          '<div class="bn-legend" id="bnKeyLog"></div>' +
        '</div>',
        'Press any key, then Ctrl+S.',
        0, 6);
    var board = ctx.root.querySelector('.bn-laptop');
    function onKey(event) {
      if (event.repeat) {
        return;
      }
      if (step === 0) {
        step = 1;
        if (board) {
          board.classList.add('is-pulsing');
        }
        document.getElementById('bnKeyMsg').textContent = 'Now press Ctrl+S to save.';
        document.getElementById('bnKeyLog').innerHTML = '<div class="bn-log">Key → processor → memory → screen</div>';
        return;
      }
      if (event.ctrlKey && (event.key === 's' || event.key === 'S')) {
        event.preventDefault();
        document.getElementById('bnKeyLog').innerHTML += '<div class="bn-log">Processor → storage. File saved.</div>';
        root.removeEventListener('keydown', onKey);
        ctx.advance();
      }
    }
    root.addEventListener('keydown', onKey);
    ctx.onCleanup(function() {
      root.removeEventListener('keydown', onKey);
    });
  }

  function setupPull(ctx) {
    var state = ensureShift(ctx);
    var seated = false;
    var probes = 0;
    markBench();
    ctx.root.innerHTML = shell(state,
        '<div class="bn-card bn-explore" data-critical>' +
          '<p class="bn-quote">Thinka Bot pulled the memory chip. Drag it back, then probe two parts.</p>' +
          ThinkaBenchArt.chassis(BenchFaults.nodesFor(state.grade)) +
          '<button type="button" class="bn-fix" id="bnChip" data-critical>Memory chip</button>' +
          '<div class="bn-legend" id="bnPullLog"></div>' +
        '</div>',
        'Seat the chip, then tap two parts to probe.',
        0, 6);
    var board = ctx.root.querySelector('.bn-laptop');
    var socket = board.querySelector('[data-node="memory"], [data-node="ram"]') || board;
    var chip = document.getElementById('bnChip');
    chip._kitDrag = ThinkaKit.enableDrag(chip, {
      zones: [socket],
      onDrop: function() {
        seated = true;
        chip.hidden = true;
        document.getElementById('bnPullLog').innerHTML = '<div class="bn-log">Chip seated.</div>';
      },
      onMiss: function() {
        ctx.recordAttempt(false);
        bump(ctx, 'The chip bounced back.');
      }
    });
    socket.addEventListener('click', function() {
      if (chip._kitDrag.armed()) {
        chip._kitDrag.dropOn(socket);
      }
    });
    board.addEventListener('click', function(event) {
      var btn = event.target.closest('[data-node]');
      if (!btn || !seated) {
        return;
      }
      probes++;
      btn.classList.add('is-probe-ok');
      document.getElementById('bnPullLog').innerHTML +=
          '<div class="bn-log">Probe · ' + partLabel(btn) + ' · arrives</div>';
      if (probes >= 2) {
        ctx.advance();
      }
    });
  }

  function ticketHot(ticket) {
    var symptoms = ticket.symptoms || [];
    var i;
    for (i = 0; i < symptoms.length; i++) {
      if (symptoms[i].id === 'heat' || symptoms[i].id === 'fan') {
        return true;
      }
    }
    return /fan|hairdryer|hot|heat|vents/i.test(ticket.prompt || '');
  }

  function partLabel(btn) {
    if (!btn) {
      return '';
    }
    return btn.getAttribute('data-label') ||
        (btn.querySelector('b') && btn.querySelector('b').textContent) ||
        btn.getAttribute('data-node') || '';
  }

  function ticketCard(ticket, probesLeft) {
    var dots = '';
    var i;
    var budget = ticket.kind === 'space' ? (ticket.trips || 2) : (ticket.budget || 3);
    var usedPct;
    var disk = '';
    for (i = 0; i < budget; i++) {
      dots += '<i class="bn-dot' + (i >= probesLeft ? ' is-used' : '') + '"></i>';
    }
    var syms = (ticket.symptoms || []).map(function(row) {
      return '<div class="bn-sym ' + (row.ok ? 'is-ok' : 'is-no') + '">' +
          esc(row.label) + '<div>' + (row.ok ? '✓' : '✗') + '</div></div>';
    }).join('');
    if (ticket.kind === 'space' && ticket.diskBytes) {
      usedPct = Math.round((1 - ticket.freeBytes / ticket.diskBytes) * 100);
      disk = '<div class="bn-diskmeta" id="bnDiskMeta">' +
        ThinkaBenchArt.diskDonut(usedPct, BenchFaults.bytesLabel(ticket.freeBytes)) +
        '<span>Need ' + BenchFaults.bytesLabel(ticket.needBytes) + ' free</span>' +
        '<span id="bnFreeNow"></span></div>';
    }
    return '<aside class="bn-card bn-ticket" data-critical>' +
      '<div class="bn-kicker">Ticket · ' + esc(ticket.kind) + '</div>' +
      '<div class="bn-who"><span class="bn-ava">' + esc(ticket.who.initial) + '</span>' +
      '<div><b>' + esc(ticket.who.name) + '</b><br>' + esc(ticket.who.place) + '</div></div>' +
      '<p class="bn-quote">“' + esc(ticket.prompt) + '”</p>' +
      (syms ? '<div class="bn-syms">' + syms + '</div>' : '') +
      disk +
      (ticket.kind === 'chain' || ticket.kind === 'spec' ?
        '<div class="bn-probes">Probes left ' + dots + '</div>' : '') +
      (ticket.kind === 'space' && ticket.trips ?
        '<div class="bn-probes">Bin trips left ' + dots + '</div>' : '') +
      '<button type="button" class="bn-manual" id="bnManual">Bench manual · hint</button>' +
      '<p id="bnOops"></p>' +
      '<div class="bn-botrow"><div class="bn-bot" id="bnBot"></div>' +
      '<p class="bn-quip" id="bnQuip">Probe a part. Watch the signal.</p></div></aside>';
  }

  function drawer(ticket) {
    var fixes = ticket.fixes || [];
    return '<aside class="bn-card bn-drawer" data-critical><h3>Fix drawer</h3>' +
      fixes.map(function(fix) {
        return '<button type="button" class="bn-fix" data-fix="' + fix.id + '" data-critical>' +
          '<span>' + esc(fix.label) + '<small>' + esc(fix.sub) + '</small></span></button>';
      }).join('') +
      '<div class="bn-side-fill">Drag a fix onto the laptop. The screen boots if the test passes.</div></aside>';
  }

  function chainBoard(ticket) {
    return '<section class="bn-card bn-bench" data-drop="bench" data-critical>' +
      ThinkaBenchArt.chassis(ticket.nodes || [], {hot: ticketHot(ticket)}) +
      '<div class="bn-legend" id="bnLog"></div></section>';
  }

  function bindFixes(ctx, ticket, state, onPass) {
    var bench = ctx.root.querySelector('[data-drop="bench"]') || ctx.root.querySelector('.bn-bench');
    var armed = null;
    var fixes = ctx.root.querySelectorAll('.bn-fix');
    function apply(fixId) {
      var answers = ticket.answers || [ticket.answer];
      if (answers.indexOf(fixId) !== -1) {
        state.score += 300 + Math.max(0, (ticket.budget || 3) - (ticket._used || 0)) * 100;
        if (ticket._first !== false) {
          state.streak++;
          state.firstTry++;
        }
        paintScore(state);
        botPose('cheer');
        quip('That test passed.');
        var host = ctx.root.querySelector('.bn-laptop') || ctx.root.querySelector('.bn-bench');
        if (host) {
          host.classList.remove('is-hot');
          host.classList.add('is-booting', 'is-calm');
        }
        root.setTimeout(onPass, 900);
        return;
      }
      ticket._first = false;
      state.streak = 0;
      state.wrong++;
      bump(ctx, 'That one tested fine.');
    }
    Array.prototype.forEach.call(fixes, function(card) {
      card._kitDrag = ThinkaKit.enableDrag(card, {
        zones: [bench],
        onDrop: function(item) {
          apply(item.getAttribute('data-fix'));
        }
      });
      card.addEventListener('click', function() {
        armed = card;
      });
    });
    if (bench) {
      bench.addEventListener('click', function() {
        if (armed) {
          apply(armed.getAttribute('data-fix'));
          armed = null;
        }
      });
    }
  }

  function playChain(ctx, ticket, state, ticketNo, total, onPass) {
    var probesLeft = ticket.budget || (state.grade >= 7 ? 2 : 3);
    ticket._used = 0;
    ticket._first = true;
    ctx.root.innerHTML = shell(state,
        ticketCard(ticket, probesLeft) + chainBoard(ticket) + drawer(ticket),
        'Probe a part · drag a fix onto the bench · press any key to test',
        ticketNo, total);
    var board = ctx.root.querySelector('.bn-laptop') || document.getElementById('bnBoard');
    mountBot('think');
    board.addEventListener('click', function(event) {
      var btn = event.target.closest('[data-node]');
      var id;
      var result;
      var meter;
      if (!btn) {
        return;
      }
      id = btn.getAttribute('data-node');
      result = (ticket.probes && ticket.probes[id]) || 'arrives';
      ticket._used++;
      state.probesUsed++;
      if (probesLeft > 0) {
        probesLeft--;
      } else {
        state.score = Math.max(0, state.score - 50);
        paintScore(state);
      }
      btn.classList.add('is-probing', 'is-lit');
      board.classList.add('is-pulsing');
      if (result !== 'arrives') {
        board.classList.add('is-stop');
      }
      if (ticketHot(ticket) || id === 'cpu' || id === 'processor' || id === 'gpu') {
        btn.classList.add('is-hot');
        board.classList.add('is-hot');
      }
      botPose('point');
      quip('Reading ' + partLabel(btn) + '…');
      showBubble(btn, result, board.classList.contains('is-hot'));
      meter = btn.querySelector('.bn-meter');
      if (meter) {
        meter.hidden = false;
      }
      root.setTimeout(function() {
        btn.classList.remove('is-probing');
        btn.classList.add(result === 'arrives' ? 'is-probe-ok' : 'is-probe-bad');
        botPose(result === 'arrives' ? 'think' : 'hint');
        quip(result === 'arrives' ? 'That part answered.' : 'The signal stopped there.');
      }, 280);
      document.getElementById('bnLog').innerHTML +=
          '<div class="bn-log' + (result === 'arrives' ? '' : ' is-bad') + '">Probe · ' +
          partLabel(btn) + ' · ' +
          (result === 'arrives' ? 'arrives' : 'stops here') + '</div>';
    });
    document.getElementById('bnManual').onclick = function() {
      state.hints++;
      ctx.useHint && ctx.useHint();
      var half = ticket.hintHalf || [];
      Array.prototype.forEach.call(board.querySelectorAll('[data-node]'), function(btn) {
        btn.classList.toggle('is-half', half.indexOf(btn.getAttribute('data-node')) !== -1);
      });
    };
    bindFixes(ctx, ticket, state, onPass);
  }

  function playSpace(ctx, ticket, state, ticketNo, total, onPass) {
    if (ticket.mode === 'fit') {
      ctx.root.innerHTML = shell(state,
          ticketCard(ticket, 0) +
          '<section class="bn-card bn-bench" data-critical>' +
            '<p class="bn-quote">1 KB = 1 024 bytes. Drive makers sometimes use 1 000.</p>' +
            '<div class="bn-fit-art">' + ThinkaBenchArt.diskDonut(72, ticket.stickGb + ' GB') +
            '<p>Work out the total size, then choose.</p></div>' +
            '<button type="button" class="bn-go" data-fit="yes">Yes, it fits</button> ' +
            '<button type="button" class="bn-go" data-fit="no">No, too big</button>' +
          '</section><aside class="bn-card bn-side"><h3>Bytes ladder</h3>' +
          ThinkaBenchArt.bytesLadder() + '</aside>',
          'Work in 1 024-byte units, then choose.',
          ticketNo, total);
      mountBot('think');
      ctx.root.querySelectorAll('[data-fit]').forEach(function(btn) {
        btn.onclick = function() {
          var yes = btn.getAttribute('data-fit') === 'yes';
          if (yes === BenchFaults.fitAnswer(ticket)) {
            state.score += 300;
            paintScore(state);
            onPass();
          } else {
            state.wrong++;
            bump(ctx, 'Check the units again.');
          }
        };
      });
      return;
    }
    var picked = [];
    function pickedBytes() {
      var total = 0;
      ticket.files.forEach(function(file) {
        if (picked.indexOf(file.id) !== -1) {
          total += file.bytes;
        }
      });
      return total;
    }
    function paintSpace() {
      var freed = pickedBytes();
      var freeNow = ticket.freeBytes + freed;
      var usedNow = Math.max(0, ticket.diskBytes - freeNow);
      var usedPct = Math.round(usedNow / ticket.diskBytes * 100);
      var needGap = Math.max(0, ticket.needBytes - ticket.freeBytes);
      var pct = needGap ? Math.min(100, Math.round(freed / needGap * 100)) : 100;
      var meta = document.getElementById('bnDiskMeta');
      var binLevel = document.querySelector('.bn-bin-level');
      var label = document.getElementById('bnFreeNow');
      var count = document.getElementById('bnPickCount');
      var binLabel = document.getElementById('bnBinLabel');
      if (meta) {
        meta.innerHTML = ThinkaBenchArt.diskDonut(usedPct, BenchFaults.bytesLabel(freeNow)) +
          '<span>Need ' + BenchFaults.bytesLabel(ticket.needBytes) + ' free</span>' +
          '<span id="bnFreeNow">' + BenchFaults.bytesLabel(freeNow) + ' free · picked ' +
          BenchFaults.bytesLabel(freed) + '</span>';
      } else if (label) {
        label.textContent = BenchFaults.bytesLabel(freeNow) + ' free · picked ' +
            BenchFaults.bytesLabel(freed);
      }
      if (binLevel) {
        binLevel.setAttribute('height', String(Math.round(82 * pct / 100)));
        binLevel.setAttribute('y', String(128 - Math.round(82 * pct / 100)));
      }
      if (count) {
        count.textContent = picked.length + ' selected';
      }
      if (binLabel) {
        binLabel.textContent = picked.length + ' items · ' + BenchFaults.bytesLabel(freed);
      }
      var spaceBar = document.querySelector('#bnSpaceBar i');
      if (spaceBar) {
        spaceBar.style.width = pct + '%';
      }
    }
    ctx.root.innerHTML = shell(state,
        ticketCard(ticket, ticket.trips) +
        '<section class="bn-card bn-bench bn-files" data-drop="bench" data-critical>' +
          ThinkaBenchArt.explorer(ticket, BenchFaults.bytesLabel) +
          '<div class="bn-spacebar" id="bnSpaceBar"><i></i></div>' +
        '</section>' +
        '<aside class="bn-card bn-side"><h3>Bytes ladder</h3>' +
          ThinkaBenchArt.bytesLadder() +
          '<p class="bn-side-fill">Never bin someone else’s only copy.</p>' +
          '</aside>',
        'Pick files, then drop them on the bin. Sizes sort by bytes.',
        ticketNo, total);
    mountBot('point');
    quip('Never bin someone else’s only copy.');
    paintSpace();
    ctx.root.querySelectorAll('[data-file]').forEach(function(row) {
      row.addEventListener('click', function() {
        var id = row.getAttribute('data-file');
        var at = picked.indexOf(id);
        if (at === -1) {
          picked.push(id);
          row.classList.add('is-pick');
        } else {
          picked.splice(at, 1);
          row.classList.remove('is-pick');
        }
        paintSpace();
      });
    });
    ctx.root.querySelector('.bn-bin').addEventListener('click', function() {
      var result = BenchFaults.spaceSolved(ticket, picked);
      if (!result.ok) {
        state.wrong++;
        bump(ctx, result.reason === 'only-copy' || result.reason === 'not-yours' ?
            'That went back. Leave other people’s work.' :
            'That does not free enough yet.');
        return;
      }
      state.score += 400;
      paintScore(state);
      botPose('cheer');
      onPass();
    });
  }

  function playFiles(ctx, ticket, state, ticketNo, total, onPass) {
    var placed = {};
    ctx.root.innerHTML = shell(state,
        ticketCard(ticket, 0) +
        '<section class="bn-card bn-bench" data-critical>' +
          '<p class="bn-quote">' + esc(ticket.path) + '</p>' +
          '<div class="bn-board" id="bnFileBoard">' +
          ticket.files.map(function(file) {
            return '<button type="button" class="bn-fix" data-file="' + file.id +
              '" data-folder="' + file.folder + '" data-critical>' + esc(file.name) + '</button>';
          }).join('') + '</div>' +
          '<div class="bn-legend">' +
          ticket.folders.map(function(folder) {
            return '<div class="bn-tray" data-folder="' + folder + '" data-critical>' + folder + '</div>';
          }).join('') + '</div></section>' +
        '<aside class="bn-card bn-side"><p>Match the extension to the folder. The path is already written on the bench.</p>' +
          ThinkaBenchArt.bytesLadder() + '</aside>',
        'Drag each file onto its folder, or click the file then the folder.',
        ticketNo, total);
    var armed = null;
    ctx.root.querySelectorAll('[data-file]').forEach(function(card) {
      var zone = ctx.root.querySelector('[data-folder="' + card.getAttribute('data-folder') + '"]');
      card._kitDrag = ThinkaKit.enableDrag(card, {
        zones: [zone],
        onDrop: function(item) {
          placed[item.getAttribute('data-file')] = true;
          item.hidden = true;
          if (Object.keys(placed).length === ticket.files.length) {
            state.score += 300;
            paintScore(state);
            onPass();
          }
        },
        onMiss: function() {
          state.wrong++;
          bump(ctx, 'That folder does not match.');
        }
      });
      card.addEventListener('click', function() { armed = card; });
    });
    ctx.root.querySelectorAll('.bn-tray').forEach(function(tray) {
      tray.addEventListener('click', function() {
        if (armed && armed._kitDrag) {
          armed._kitDrag.dropOn(tray);
          armed = null;
        }
      });
    });
  }

  function playSpec(ctx, ticket, state, ticketNo, total, onPass) {
    ticket.nodes = BenchFaults.nodesFor(state.grade);
    ticket.probes = {ram: 'stops', memory: 'stops'};
    ticket.budget = state.grade >= 7 ? 2 : 3;
    playChain(ctx, ticket, state, ticketNo, total, onPass);
  }

  function playNet(ctx, ticket, state, ticketNo, total, onPass) {
    var seen = {};
    ctx.root.innerHTML = shell(state,
        ticketCard(ticket, 0) +
        '<section class="bn-card bn-bench" data-critical>' +
          ticket.steps.map(function(step) {
            return '<button type="button" class="bn-opt" data-step="' + step.id +
              '" data-critical>' + esc(step.label) + '</button>';
          }).join('') +
          '<p id="bnPing">Ping the class hub to read the real round trip.</p>' +
          '<button type="button" class="bn-go" id="bnPingBtn">Ping hub</button>' +
        '</section>' +
        '<aside class="bn-card bn-side"><p>A local hub can work even when the wider internet does not.</p>' +
          '<div class="bn-side-fill">Ping the hub, then read the hops from the laptop out.</div></aside>',
        'Check each hop. Then choose the fix.',
        ticketNo, total);
    document.getElementById('bnPingBtn').onclick = function() {
      var t0 = Date.now();
      var xhr = new XMLHttpRequest();
      xhr.open('GET', '/class/api/ping', true);
      xhr.onreadystatechange = function() {
        if (xhr.readyState !== 4) {
          return;
        }
        document.getElementById('bnPing').textContent =
            xhr.status === 200 ? ('Hub answered in ' + (Date.now() - t0) + ' ms') :
              'Hub did not answer. Start Class on the teacher laptop.';
      };
      xhr.send();
    };
    ctx.root.querySelectorAll('[data-step]').forEach(function(btn) {
      btn.onclick = function() {
        var id = btn.getAttribute('data-step');
        seen[id] = true;
        if (id === ticket.broken) {
          btn.classList.add('is-on');
          if (ticket.broken === 'wan') {
            state.score += 300;
            paintScore(state);
            onPass();
          }
        } else {
          btn.classList.add('is-on');
        }
        if (ticket.broken === 'signin' && seen.signin) {
          state.score += 300;
          paintScore(state);
          onPass();
        }
      };
    });
  }

  function playTicket(ctx, ticket, state, ticketNo, total, onPass) {
    markBench();
    if (ticket.kind === 'space') {
      playSpace(ctx, ticket, state, ticketNo, total, onPass);
    } else if (ticket.kind === 'files') {
      playFiles(ctx, ticket, state, ticketNo, total, onPass);
    } else if (ticket.kind === 'spec') {
      playSpec(ctx, ticket, state, ticketNo, total, onPass);
    } else if (ticket.kind === 'net') {
      playNet(ctx, ticket, state, ticketNo, total, onPass);
    } else {
      playChain(ctx, ticket, state, ticketNo, total, onPass);
    }
    if (root.ThinkaMetrics) {
      ThinkaMetrics.saveLive({
        week: 1,
        part: ctx.part || 'exercise',
        scene: 'Ticket ' + (ticketNo + 1) + '/6',
        sceneIndex: ticketNo + 1,
        sceneTotal: 6,
        status: 'working'
      });
    }
  }

  function setupTicket0(ctx) {
    var state = ensureShift(ctx);
    playTicket(ctx, state.ticket0, state, 0, 6, function() {
      ctx.finish();
    });
  }

  function setupTickets(ctx) {
    var state = ensureShift(ctx);
    function show() {
      if (state.index >= state.tickets.length) {
        ctx.advance();
        return;
      }
      playTicket(ctx, state.tickets[state.index], state, state.index, 6, function() {
        state.probesSaved += Math.max(0, (state.tickets[state.index].budget || 3) -
            (state.tickets[state.index]._used || 0));
        state.index++;
        show();
      });
    }
    show();
  }

  var CABINET = {
    screen: [{id: 'small', label: 'Small screen', cost: 300}, {id: 'big', label: 'Big screen', cost: 700}],
    controls: [{id: 'two', label: '2 buttons', cost: 200}, {id: 'stick', label: 'Joystick + 4', cost: 450},
      {id: 'keys', label: 'Keyboard', cost: 500}],
    speaker: [{id: 'none', label: 'No speaker', cost: 0}, {id: 'mono', label: 'Mono', cost: 150},
      {id: 'stereo', label: 'Stereo', cost: 280}],
    cart: [{id: '8', label: '8 sprite slots', cost: 200}, {id: '16', label: '16 sprite slots', cost: 400},
      {id: '32', label: '32 sprite slots', cost: 700}],
    wrap: [{id: 'ember', label: 'Ember wrap', cost: 80}, {id: 'sky', label: 'Sky wrap', cost: 80}]
  };

  var DEV = {
    cpu: [{id: '2', label: '2 cores', cost: 900}, {id: '4', label: '4 cores', cost: 1600},
      {id: '8', label: '8 cores', cost: 2400}],
    ram: [{id: '4', label: '4 GB RAM', cost: 400}, {id: '8', label: '8 GB RAM', cost: 800},
      {id: '16', label: '16 GB RAM', cost: 1500}],
    storage: [{id: 'hdd500', label: 'HDD 500 GB', cost: 500}, {id: 'ssd128', label: 'SSD 128 GB', cost: 700},
      {id: 'ssd256', label: 'SSD 256 GB', cost: 1100}, {id: 'ssd512', label: 'SSD 512 GB', cost: 1800}],
    screen: [{id: 'hd', label: 'HD screen', cost: 900}, {id: 'fhd', label: 'FHD screen', cost: 1400}]
  };

  function machineCost(spec, pick) {
    var total = 0;
    Object.keys(spec).forEach(function(key) {
      var row = spec[key].filter(function(item) { return item.id === pick[key]; })[0];
      total += row ? row.cost : 0;
    });
    return total;
  }

  function setupMachine(ctx) {
    var state = ensureShift(ctx);
    var grade = state.grade;
    var senior = grade >= 7;
    var spec = senior ? DEV : CABINET;
    var budget = senior ? 6500 : 2000;
    var pick = {};
    Object.keys(spec).forEach(function(key) {
      pick[key] = spec[key][0].id;
    });
    markBench();
    function paint() {
      var cost = machineCost(spec, pick);
      var over = cost > budget;
      var pct = Math.min(100, Math.round(cost / budget * 100));
      var html = '<div class="bn-card bn-machine" data-critical>';
      html += '<div class="bn-machine-grid"><p class="bn-kicker">' +
          (senior ? 'Spec your dev machine' : 'Build your cabinet') + '</p>';
      html += '<p class="bn-quote">Stay inside ' + (senior ? 'R6 500' : 'T$2 000') +
          '. Drag a part into the chassis.</p>';
      Object.keys(spec).forEach(function(key) {
        html += '<div><p class="bn-kicker">' + key + '</p>';
        spec[key].forEach(function(item) {
          html += '<button type="button" class="bn-opt' + (pick[key] === item.id ? ' is-on' : '') +
            '" data-key="' + key + '" data-id="' + item.id + '" data-critical>' +
            esc(item.label) + '<span>' + (senior ? 'R' : 'T$') + item.cost + '</span></button>';
        });
        html += '</div>';
      });
      html += '</div><div class="bn-build-wrap" data-drop="chassis">' +
        ThinkaBenchArt.machineChassis(senior, pick) + '</div>' +
        '<aside class="bn-side">' +
        '<p class="bn-total' + (over ? ' is-over' : '') +
        '">Total ' + (senior ? 'R' : 'T$') + cost + '</p>' +
        '<div class="bn-budget' + (over ? ' is-over' : '') + '"><i style="width:' + pct + '%"></i></div>' +
        '<p>Budget ' + (senior ? 'R' : 'T$') + budget + '</p>' +
        (senior && grade >= 8 ? '<p>Studio install needs 6.0 GB. Cost per GB is on the storage choice.</p>' : '') +
        '<div class="bn-side-fill">Parts snap into the drawing. The meter fills as the cost grows.</div>' +
        '<button type="button" class="bn-go" id="bnDone"' + (over ? ' disabled' : '') +
        ' data-critical>Save machine</button></aside></div>';
      ctx.root.innerHTML = shell(state, html, 'Choose parts. Going over budget keeps Save off.', 6, 6);
      var chassis = ctx.root.querySelector('[data-drop="chassis"]');
      ctx.root.querySelectorAll('.bn-opt').forEach(function(btn) {
        btn.onclick = function() {
          pick[btn.getAttribute('data-key')] = btn.getAttribute('data-id');
          paint();
        };
        if (chassis && root.ThinkaKit) {
          btn._kitDrag = ThinkaKit.enableDrag(btn, {
            zones: [chassis],
            onDrop: function(item) {
              pick[item.getAttribute('data-key')] = item.getAttribute('data-id');
              paint();
            }
          });
        }
      });
      var done = document.getElementById('bnDone');
      if (done) {
        done.onclick = function() {
          var machine = {
            pick: pick,
            cost: machineCost(spec, pick),
            budget: budget,
            kind: senior ? 'dev' : 'cabinet'
          };
          if (senior) {
            machine.cpu = Number(pick.cpu);
            machine.ramGb = Number(pick.ram);
            machine.storage = pick.storage;
            machine.cartKb = pick.storage === 'ssd512' ? 64 : (pick.storage === 'hdd500' ? 16 : 32);
            machine.sprites = machine.cartKb;
            machine.maxEntities = machine.ramGb >= 16 ? 48 : (machine.ramGb >= 8 ? 24 : 12);
          }
          if (root.ThinkaCart) {
            ThinkaCart.patch('grade', grade);
            ThinkaCart.patch('machine', machine);
          }
          finishShift(ctx, state);
        };
      }
    }
    paint();
  }

  function finishShift(ctx, state) {
    var elapsed = Math.max(1, Math.round((Date.now() - state.started) / 1000));
    var stars = starsOf(state.wrong, state.hints);
    if (root.ThinkaMetrics) {
      ThinkaMetrics.saveBest('bench', {
        score: state.score,
        fastestSec: elapsed,
        fewestProbes: state.probesUsed,
        at: ThinkaMetrics.nowSec()
      });
      ThinkaMetrics.saveRun('bench', [ThinkaMetrics.nowSec(), state.score, stars, state.wrong, state.hints, state.seed]);
      if (state.grade >= 8) {
        try {
          var cat = JSON.parse(localStorage.getItem('thinkaCat_t1') || '{}') || {};
          cat.systems = Math.max(Number(cat.systems) || 0, stars);
          localStorage.setItem('thinkaCat_t1', JSON.stringify(cat));
        } catch (err) {}
      }
    }
    if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
      ThinkaPlayer.finishExercise({
        attempts: state.wrong + state.firstTry,
        wrongAttempts: state.wrong,
        hintsUsed: state.hints,
        stars: stars,
        timeSec: elapsed,
        game: 'bench',
        track: 'g4-9',
        grade: state.grade,
        seed: state.seed,
        meta: {
          tickets: 6,
          probesUsed: state.probesUsed,
          probesSaved: state.probesSaved,
          score: state.score,
          firstTryRate: state.firstTry / 6
        }
      });
    }
  }

  function setupOvertime(ctx) {
    var state = ensureShift(ctx);
    var n = 0;
    markBench();
    function show() {
      var ticket = root.BenchFaults.next(state.grade, state.seed, n + 1);
      playTicket(ctx, ticket, state, Math.min(5, n), 6, function() {
        n++;
        if (root.ThinkaBonus && ThinkaBonus.recordRound) {
          ThinkaBonus.recordRound('t1w1', true);
        }
        if (n >= 3) {
          if (root.ThinkaBonus && ThinkaBonus.offerKeepGoing) {
            ThinkaBonus.offerKeepGoing({
              week: 1,
              lessonId: 't1w1',
              band: state.grade >= 7 ? 'senior' : 'intermediate',
              grade: state.grade
            });
          }
          return;
        }
        show();
      });
    }
    show();
  }

  function scenes(band, grade) {
    return [
      {id: 'open', caption: '', setup: setupOpen},
      {id: 'keypress', caption: '', setup: setupKeypress},
      {id: 'pull', caption: '', setup: setupPull},
      {id: 'ticket0', caption: '', setup: setupTicket0}
    ];
  }

  function exercise(band, grade) {
    return [
      {id: 'tickets', caption: '', setup: setupTickets},
      {id: 'machine', caption: '', setup: setupMachine}
    ];
  }

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.bench = {
    id: 'bench',
    scenes: scenes,
    exercise: exercise,
    wipe: true
  };
  root.ThinkaBench = {ensureShift: ensureShift, setupOvertime: setupOvertime};
})(typeof window !== 'undefined' ? window : globalThis);
