/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 Fix-it Bench. Grades 1–3 play Thinka Bot's Fix-it Shop (see
 * setupShop: three friends, one clear problem each, tap or drag the right
 * part). Grades 4–9 play the deeper bench below.
 *
 * Every step has ONE short, concrete action in the mission bar at the top
 * ("Drag the 2 screws into the tray to open the laptop!"). The thing to
 * touch glows, a hand shows the first move, and every tap or drag answers
 * straight away: snaps and sparkles when right, a purple wobble and a
 * "try another" when not (never red).
 *
 * Explainer: open the laptop (screws), follow a keypress (Ctrl+S saves),
 * seat the memory stick and cool the hot fan, then a first guided ticket.
 * Exercise: six tickets (test the broken part, drag the best fix; Grades
 * 5–9 mix in disk space, file folders and network checks; Grades 8–9 add
 * CAT Desk tickets), then spec a machine inside a budget.
 * Broken parts spark, smoke, overheat or flicker, and calm down when fixed:
 * the power traces light up, the screen boots "Fixed!" and Thinka Bot cheers.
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

  function sfx(name) {
    if (root.ThinkaSfx && ThinkaSfx.play) {
      ThinkaSfx.play(name);
    }
  }

  function later(ctx, ms, fn) {
    var id = root.setTimeout(fn, ctx && ctx.fast ? Math.min(ms, 120) : ms);
    if (ctx && ctx.onCleanup) {
      ctx.onCleanup(function() {
        root.clearTimeout(id);
      });
    }
    return id;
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
    // Grades 1–3 meet the bench in Week 1 too: they get the Grade 4 parts
    // (Keys, Pad, Chip, Screen, Sound, Power) and jobs.
    var shown = gradeOf(ctx);
    var grade = Math.max(4, shown);
    var student = (root.ThinkaClass && ThinkaClass.session && ThinkaClass.session.studentId) || 'solo';
    var seed = ctx.seed || (root.ThinkaKit ? ThinkaKit.hashSeed(student + ':t1w1:1') : 1);
    if (shift && shift.seed === seed && shift.grade === grade && shift.shown === shown) {
      return shift;
    }
    shift = {
      grade: grade,
      shown: shown,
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

  // -------------------------------------------------------------------
  // Shell: HUD, the mission bar (one action), and the stage.

  var WRENCH = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#FF5A1F" stroke="#241C35" stroke-width="2.5"/>' +
      '<path d="M25.5 10.5a6 6 0 0 0-7.6 7.6l-7.4 7.4a2.2 2.2 0 0 0 3.1 3.1l7.4-7.4a6 6 0 0 0 7.6-7.6l-3.4 3.4-3.1-.6-.6-3.1z" ' +
      'fill="#FBF6EC" stroke="#241C35" stroke-width="2" stroke-linejoin="round"/></svg>';

  function hud(state, ticketNo, total) {
    var grade = state.grade;
    var shown = state.shown || grade;
    var pips = '';
    var i;
    for (i = 0; i < total; i++) {
      pips += '<i class="bn-pip' + (i < ticketNo ? ' is-done' : (i === ticketNo ? ' is-now' : '')) + '"></i>';
    }
    return '<header class="bn-hud">' +
      '<a class="bn-back" href="lessons.html">← Lessons</a>' +
      '<span class="bn-title">Fix-it Bench</span>' +
      '<span class="bn-chip">Grade ' + shown + (shown >= 4 ? ' · ' + crew(grade) : '') + '</span>' +
      (grade >= 8 ? '<span class="bn-chip bn-chip--cat">CAT Desk · Systems</span>' : '') +
      '<div class="bn-pips" aria-label="Job ' + Math.min(total, ticketNo + 1) + ' of ' + total + '">' + pips + '</div>' +
      '<div class="bn-stat"><small>Score</small><b id="bnScore">' + state.score + '</b></div>' +
      // Week 1 starts with Knowing Your Computer (lessons/basics.js): one
      // small button looks at the parts again without leaving the bench.
      (root.ThinkaBasics ? '<button type="button" class="bn-back bn-review" id="bnReview" title="Look at the computer parts again">Computer parts</button>' : '') +
      '<button type="button" class="bn-back" id="bnHelp">Need help</button>' +
      '</header>';
  }

  /**
   * @param {string} prompt The one action for this step.
   * @param {string=} step e.g. "Step 1 of 2".
   */
  function shell(state, body, prompt, ticketNo, total, step) {
    return '<div class="bn-app" data-bench="1">' + hud(state, ticketNo, total) +
      '<div class="bn-mission" data-critical role="status" aria-live="polite">' +
        '<span class="bn-mission-icon">' + WRENCH + '</span>' +
        '<div class="bn-mission-text"><b id="bnPrompt">' + esc(prompt) + '</b>' +
        '<span class="bn-sub" id="bnSub"></span></div>' +
        '<span class="bn-mission-step" id="bnStep">' + esc(step || '') + '</span>' +
      '</div>' +
      '<div class="bn-stage">' + body + '</div></div>';
  }

  function reviewBeat(ctx, state, spec) {
    markBench();
    document.body.classList.add('is-bench');
    ctx.root.innerHTML = shell(state,
        '<div class="bn-card bn-review-card" data-critical>' +
          '<div class="bn-review-art">' + (spec.art || '') + '</div>' +
          '<div class="bn-review-copy">' +
            '<p><b>You did:</b> ' + esc(spec.did) + '</p>' +
            '<p><b>What happened:</b> ' + esc(spec.happened) + '</p>' +
            '<p><b>Why it worked:</b> ' + esc(spec.why) + '</p>' +
          '</div>' +
        '</div>',
        spec.title, spec.ticketNo || 0, spec.total || 6, spec.step || '');
    mountBot('cheer');
  }

  function setPrompt(text, step) {
    var el = document.getElementById('bnPrompt');
    var st = document.getElementById('bnStep');
    var mission = document.querySelector('.bn-mission');
    if (el && el.textContent !== text) {
      el.textContent = text;
      if (mission) {
        mission.classList.remove('is-new');
        void mission.offsetWidth;
        mission.classList.add('is-new');
      }
    }
    if (st && step != null) {
      st.textContent = step;
    }
    setSub('', '');
  }

  /** kind: 'oops' (purple, a mistake), 'ok' (green), 'info' or ''. */
  function setSub(text, kind) {
    var el = document.getElementById('bnSub');
    if (!el) {
      return;
    }
    el.textContent = text || '';
    el.className = 'bn-sub' + (kind ? ' bn-sub--' + kind : '');
  }

  function markBench() {
    document.body.classList.add('is-bench');
  }

  function paintScore(state) {
    var el = document.getElementById('bnScore');
    if (el) {
      el.textContent = String(state.score);
      el.classList.remove('is-up');
      void el.offsetWidth;
      el.classList.add('is-up');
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
    var tries = 0;
    function apply() {
      var now = document.getElementById('bnBotSvg');
      if (!now || !root.ThinkaBot) {
        return;
      }
      ThinkaBot.setPose(now, pose);
      // Thinka Bot ignores a new pose for 400 ms, so a cheer right after a
      // bump would otherwise stay on encourage.
      if (now.getAttribute('data-pose') !== pose && tries < 3) {
        tries++;
        root.setTimeout(apply, 420);
      }
    }
    if (el && root.ThinkaBot) {
      apply();
    }
  }

  function quip(text) {
    var el = document.getElementById('bnQuip');
    if (el) {
      el.textContent = text;
    }
  }

  // -------------------------------------------------------------------
  // Feedback: glow, hint hand, sparkle burst, purple wobble.

  function glow(el, on) {
    if (el) {
      el.classList.toggle('bn-target', on !== false);
    }
  }

  function clearGlow(scope) {
    Array.prototype.forEach.call((scope || document).querySelectorAll('.bn-target'), function(el) {
      el.classList.remove('bn-target');
    });
  }

  function clearGuide() {
    var old = document.getElementById('bnGuide');
    if (old && old.parentNode) {
      old.parentNode.removeChild(old);
    }
  }

  /** A hand that slides from one thing to another, over and over. */
  function guide(fromEl, toEl) {
    clearGuide();
    if (!fromEl || !toEl || !document.body) {
      return;
    }
    root.setTimeout(function() {
      var a = fromEl.getBoundingClientRect();
      var b = toEl.getBoundingClientRect();
      if (!a.width || !b.width) {
        return;
      }
      var fx = Math.round(a.left + a.width / 2);
      var fy = Math.round(a.top + a.height / 2);
      var tx = Math.round(b.left + b.width / 2);
      var ty = Math.round(b.top + b.height / 2);
      var host = document.createElement('div');
      host.id = 'bnGuide';
      host.className = 'bn-guide';
      host.setAttribute('aria-hidden', 'true');
      host.style.setProperty('--fx', fx + 'px');
      host.style.setProperty('--fy', fy + 'px');
      host.style.setProperty('--tx', tx + 'px');
      host.style.setProperty('--ty', ty + 'px');
      host.innerHTML = '<svg class="bn-guide-path" width="100%" height="100%"><path d="M' + fx + ' ' + fy + ' Q' +
          Math.round((fx + tx) / 2) + ' ' + Math.round(Math.min(fy, ty) - 60) + ' ' + tx + ' ' + ty + '"/></svg>' +
          '<span class="bn-guide-hand"><svg viewBox="0 0 48 48"><path d="M18 26V10a4 4 0 0 1 8 0v12l2-1a4 4 0 0 1 4 1l1 1 2-1a4 4 0 0 1 5 3v9c0 6-5 11-11 11h-3c-4 0-7-2-9-5l-6-8a4 4 0 0 1 6-5z" ' +
          'fill="#FBF6EC" stroke="#241C35" stroke-width="2.6" stroke-linejoin="round"/></svg></span>';
      document.body.appendChild(host);
    }, 60);
  }

  /** A short burst of sparkles at an element (cause and effect you can see). */
  function burst(el, colour) {
    if (!el || !document.body) {
      return;
    }
    var r = el.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    var colours = colour ? [colour] : ['#FFC233', '#FF5A1F', '#1FA463', '#3FA9F5', '#FF6FA3'];
    var i;
    for (i = 0; i < 12; i++) {
      var dot = document.createElement('i');
      var angle = (Math.PI * 2 * i) / 12;
      var dist = 50 + (i % 3) * 22;
      dot.className = 'bn-spark';
      dot.style.left = cx + 'px';
      dot.style.top = cy + 'px';
      dot.style.background = colours[i % colours.length];
      dot.style.setProperty('--dx', Math.round(Math.cos(angle) * dist) + 'px');
      dot.style.setProperty('--dy', Math.round(Math.sin(angle) * dist) + 'px');
      document.body.appendChild(dot);
      (function(node) {
        root.setTimeout(function() {
          if (node.parentNode) {
            node.parentNode.removeChild(node);
          }
        }, 900);
      })(dot);
    }
  }

  function wobble(el) {
    if (!el) {
      return;
    }
    el.classList.remove('is-oops');
    void (el.getBoundingClientRect && el.getBoundingClientRect());
    el.classList.add('is-oops');
    root.setTimeout(function() {
      el.classList.remove('is-oops');
    }, 600);
  }

  var oopsTimer = null;

  /** A mistake: purple message, the thing wobbles, Thinka Bot bumps then encourages. */
  function oops(ctx, text, el) {
    ctx.recordAttempt(false);
    sfx('bonk');
    botPose('bump');
    if (ctx.setFace) {
      ctx.setFace('bump');
    }
    setSub(text || 'Not that one. Try again!', 'oops');
    wobble(el);
    if (oopsTimer) {
      root.clearTimeout(oopsTimer);
    }
    oopsTimer = root.setTimeout(function() {
      oopsTimer = null;
      botPose('encourage');
      if (ctx.setFace) {
        ctx.setFace('encourage');
      }
    }, 500);
  }

  function clearOops() {
    if (oopsTimer) {
      root.clearTimeout(oopsTimer);
      oopsTimer = null;
    }
  }

  function bubbleAt(part, title, text, kind) {
    var bubble = document.getElementById('bnBubble');
    var laptop = document.querySelector('.bn-laptop');
    if (!bubble || !part || !laptop) {
      return;
    }
    var host = laptop.getBoundingClientRect();
    var box = part.getBoundingClientRect();
    bubble.hidden = false;
    bubble.className = 'bn-bubble is-' + (kind || 'ok');
    bubble.innerHTML = '<b>' + esc(title) + '</b><div>' + esc(text) + '</div>';
    var left = box.right - host.left + 8;
    if (left + 170 > host.width) {
      left = box.left - host.left - 170;
    }
    bubble.style.left = Math.max(8, left) + 'px';
    bubble.style.top = Math.max(8, box.top - host.top + 8) + 'px';
  }

  function partLabel(btn) {
    if (!btn) {
      return '';
    }
    return btn.getAttribute('data-label') ||
        (btn.querySelector('b') && btn.querySelector('b').textContent) ||
        btn.getAttribute('data-node') || '';
  }

  var FAULT_WORD = {flicker: 'flickering', heat: 'overheating', smoke: 'smoking', spark: 'sparking'};

  /** Light the power traces one after another, then boot the screen. */
  function bootLaptop(laptop) {
    if (!laptop) {
      return;
    }
    laptop.classList.remove('is-hot', 'is-stop', 'has-fault');
    laptop.classList.add('is-live', 'is-booting', 'is-calm', 'is-fixed');
    Array.prototype.forEach.call(laptop.querySelectorAll('.bn-part.is-fault'), function(part) {
      part.classList.remove('is-fault');
      part.classList.add('is-healed');
    });
  }

  // -------------------------------------------------------------------
  // Explainer 1: open the laptop.

  function setupOpen(ctx) {
    var grade = gradeOf(ctx);
    var count = grade >= 7 ? 4 : 2;
    var left = count;
    var state = ensureShift(ctx);
    var started = false;
    if (ctx.reviewing) {
      reviewBeat(ctx, state, {
        title: 'You opened the laptop',
        art: ThinkaBenchArt.underside(count),
        did: 'You took out ' + count + ' screws and put them in the tray.',
        happened: 'The laptop opened.',
        why: 'The screws hold the bottom on. Taking them out lets us look inside.',
        step: 'Step 1 of 4'
      });
      return;
    }
    markBench();
    ctx.root.innerHTML = shell(state,
        '<div class="bn-card bn-explore bn-open" data-critical>' +
          '<div class="bn-open-art">' + ThinkaBenchArt.underside(count) + '</div>' +
          ThinkaBenchArt.tray() +
        '</div>',
        'Drag the ' + count + ' screws into the tray to open the laptop!',
        0, 6, 'Step 1 of 4');
    mountBot('point');
    var tray = ctx.root.querySelector('.bn-tray');
    var screws = ctx.root.querySelectorAll('.bn-screw');
    var counter = document.getElementById('bnTrayCount');
    var armed = null;
    function paintCount() {
      if (counter) {
        counter.textContent = (count - left) + ' of ' + count + ' screws';
      }
    }
    paintCount();
    glow(tray);
    Array.prototype.forEach.call(screws, function(screw) {
      glow(screw);
    });
    guide(screws[0], tray);
    // The story hook: whose laptop this is, and why it matters today.
    var who = state.ticket0 && state.ticket0.who;
    setSub((who && who.name ? who.name : 'A classmate') + '’s laptop must work for class day tomorrow!', 'info');
    function begin() {
      if (!started) {
        started = true;
        clearGuide();
      }
    }
    Array.prototype.forEach.call(screws, function(screw) {
      screw._kitDrag = ThinkaKit.enableDrag(screw, {
        zones: [tray],
        onOver: function(item, zone) {
          tray.classList.toggle('is-over', !!zone);
        },
        onDrop: function(item) {
          if (item.getAttribute('data-gone') === '1') {
            return;
          }
          begin();
          item.setAttribute('data-gone', '1');
          item.classList.remove('bn-target', 'is-armed');
          item.classList.add('is-out');
          root.setTimeout(function() {
            item.style.display = 'none';
          }, ctx.fast ? 20 : 380);
          var copy = item.cloneNode(true);
          copy.classList.remove('is-out', 'bn-target');
          copy.style.display = '';
          var mini = document.createElement('span');
          mini.className = 'bn-tray-screw';
          tray.appendChild(mini);
          tray.appendChild(copy);
          copy.style.display = 'none';
          sfx('snap');
          burst(tray, '#FFC233');
          left--;
          paintCount();
          setSub(left > 0 ? 'Great! ' + left + (left === 1 ? ' screw' : ' screws') + ' to go.' : 'All screws out!', 'ok');
          if (left <= 0) {
            glow(tray, false);
            ctx.root.querySelector('.bn-open').classList.add('is-opening');
            setPrompt('The laptop is open. Let\'s look inside!', 'Step 1 of 4');
            botPose('cheer');
            sfx('whoosh');
            ctx.saveAnswer({summary: 'Opened the laptop', did: 'Took out ' + count + ' screws'});
            ctx.advance();
          }
        },
        onMiss: function() {
          setSub('Drop it inside the glowing tray.', 'oops');
          wobble(tray);
        }
      });
      screw.addEventListener('click', function() {
        if (screw.getAttribute('data-gone') === '1' || ThinkaKit.justDragged(screw)) {
          return;
        }
        begin();
        armed = screw;
        Array.prototype.forEach.call(screws, function(s) { s.classList.remove('is-armed'); });
        screw.classList.add('is-armed');
        setSub('Now tap the tray.', 'info');
      });
    });
    tray.addEventListener('click', function() {
      if (armed && armed._kitDrag) {
        armed._kitDrag.dropOn(tray);
        armed = null;
      }
    });
    ctx.onCleanup(clearGuide);
  }

  // -------------------------------------------------------------------
  // Explainer 2: follow a keypress, then Ctrl+S.

  function setupKeypress(ctx) {
    var state = ensureShift(ctx);
    var step = 0;
    var ctrlTapped = false;
    if (ctx.reviewing) {
      reviewBeat(ctx, state, {
        title: 'You followed a key press',
        art: ThinkaBenchArt.chassis(BenchFaults.nodesFor(state.grade)),
        did: 'You pressed a key, then saved with Ctrl+S.',
        happened: 'The signal ran to the screen, then storage kept the work.',
        why: 'A key press is input. Saving writes the work into storage so it stays.',
        step: 'Step 2 of 4'
      });
      return;
    }
    markBench();
    ctx.root.innerHTML = shell(state,
        '<div class="bn-card bn-explore" data-critical>' +
          '<div class="bn-explore-main">' + ThinkaBenchArt.chassis(BenchFaults.nodesFor(state.grade)) + '</div>' +
          '<div class="bn-side-col">' +
            '<div class="bn-keys" id="bnKeys">' +
              '<button type="button" class="bn-key bn-key--big" id="bnKeyAny" data-critical>A</button>' +
            '</div>' +
            '<p class="bn-keys-note" id="bnKeysNote">Press a key on your keyboard, or tap the A key.</p>' +
            '<div class="bn-legend bn-legend--col" id="bnKeyLog"></div>' +
            '<div class="bn-botrow"><div class="bn-bot" id="bnBot"></div>' +
            '<p class="bn-quip" id="bnQuip">Watch the orange signal!</p></div>' +
          '</div>' +
        '</div>',
        'Press any key and watch the signal run to the screen!',
        0, 6, 'Step 2 of 4');
    mountBot('point');
    var board = ctx.root.querySelector('.bn-laptop');
    var typed = board.querySelector('.bn-typed');
    var keyAny = document.getElementById('bnKeyAny');
    glow(keyAny);
    glow(board.querySelector('[data-node="keyboard"]'));
    function firstKey(letter) {
      step = 1;
      clearGlow(ctx.root);
      board.classList.add('is-pulsing');
      if (typed) {
        typed.textContent = String(letter || 'A').slice(0, 1).toUpperCase();
        typed.classList.add('is-on');
      }
      sfx('tap');
      burst(board.querySelector('[data-node="screen"], [data-node="display"]') || board, '#FFC233');
      document.getElementById('bnKeyLog').innerHTML = '<div class="bn-log">Key → processor → memory → screen</div>';
      quip('It went all the way to the screen!');
      botPose('cheer');
      setPrompt('Now press Ctrl + S to save your work!', 'Step 2 of 4');
      document.getElementById('bnKeys').innerHTML =
          '<button type="button" class="bn-key bn-target" id="bnKeyCtrl" data-critical>Ctrl</button>' +
          '<span class="bn-key-plus">+</span>' +
          '<button type="button" class="bn-key bn-target" id="bnKeyS" data-critical>S</button>';
      document.getElementById('bnKeysNote').textContent = 'Hold Ctrl and press S. Or tap Ctrl, then S.';
      glow(board.querySelector('[data-node="storage"], [data-node="ssd"]'));
      document.getElementById('bnKeyCtrl').onclick = function() {
        ctrlTapped = true;
        this.classList.add('is-down');
        sfx('tap');
      };
      document.getElementById('bnKeyS').onclick = function() {
        if (!ctrlTapped) {
          setSub('Tap Ctrl first, then S.', 'oops');
          wobble(document.getElementById('bnKeyCtrl'));
          return;
        }
        saved();
      };
    }
    function saved() {
      if (step !== 1) {
        return;
      }
      step = 2;
      root.removeEventListener('keydown', onKey);
      clearGlow(ctx.root);
      var store = board.querySelector('[data-node="storage"], [data-node="ssd"]');
      if (store) {
        store.classList.add('is-healed');
        bubbleAt(store, 'Saved!', 'Your work is safe in storage.', 'ok');
        burst(store, '#1FA463');
      }
      sfx('star');
      document.getElementById('bnKeyLog').innerHTML += '<div class="bn-log">Processor → storage. Saved!</div>';
      setPrompt('Saved! Storage keeps your work safe.', 'Step 2 of 4');
      quip('Saved. Nothing lost!');
      ctx.saveAnswer({summary: 'Pressed a key and saved', did: 'Pressed a key, then Ctrl+S'});
      ctx.advance();
    }
    keyAny.onclick = function() {
      if (step === 0) {
        firstKey('A');
      }
    };
    function onKey(event) {
      if (event.repeat) {
        return;
      }
      if (step === 0) {
        if (event.key && event.key.length === 1) {
          firstKey(event.key);
        } else {
          firstKey('A');
        }
        return;
      }
      if (step === 1 && (event.ctrlKey || event.metaKey) && (event.key === 's' || event.key === 'S')) {
        event.preventDefault();
        saved();
      }
    }
    root.addEventListener('keydown', onKey);
    ctx.onCleanup(function() {
      root.removeEventListener('keydown', onKey);
    });
  }

  // -------------------------------------------------------------------
  // Explainer 3: seat the memory stick, then cool the hot fan.

  function setupPull(ctx) {
    var state = ensureShift(ctx);
    var nodes = BenchFaults.nodesFor(state.grade);
    var memId = nodes.some(function(n) { return n.id === 'ram'; }) ? 'ram' :
        (nodes.some(function(n) { return n.id === 'memory'; }) ? 'memory' : '');
    var cpuId = nodes.some(function(n) { return n.id === 'cpu'; }) ? 'cpu' : 'processor';
    var phase = memId ? 'seat' : 'cool';
    var started = false;
    if (ctx.reviewing) {
      reviewBeat(ctx, state, {
        title: memId ? 'You seated the memory stick' : 'You cooled the fan',
        art: ThinkaBenchArt.chassis(nodes),
        did: memId ? 'You put the memory stick into its slot, then cooled the fan.' : 'You cooled the hot fan.',
        happened: 'The laptop ran calmly again.',
        why: memId ? 'RAM holds what is open now. It only works when the stick sits in its slot.' : 'A cool fan lets the chip keep working.',
        step: 'Step 3 of 4'
      });
      return;
    }
    markBench();
    ctx.root.innerHTML = shell(state,
        '<div class="bn-card bn-explore" data-critical>' +
          '<div class="bn-explore-main">' +
            ThinkaBenchArt.chassis(nodes, {empty: memId, fault: cpuId, faultKind: 'heat', hot: true}) + '</div>' +
          '<div class="bn-side-col">' +
            (memId ? '<button type="button" class="bn-fix bn-chip-card" id="bnChip" data-critical>' +
              '<svg viewBox="0 0 120 52" aria-hidden="true"><rect x="4" y="4" width="112" height="36" rx="6" fill="#DAF5E6" stroke="#241C35" stroke-width="3"/>' +
              '<rect x="14" y="12" width="16" height="20" rx="2" fill="#1FA463" stroke="#241C35" stroke-width="2"/>' +
              '<rect x="38" y="12" width="16" height="20" rx="2" fill="#1FA463" stroke="#241C35" stroke-width="2"/>' +
              '<rect x="62" y="12" width="16" height="20" rx="2" fill="#1FA463" stroke="#241C35" stroke-width="2"/>' +
              '<rect x="86" y="12" width="16" height="20" rx="2" fill="#1FA463" stroke="#241C35" stroke-width="2"/>' +
              '<path d="M14 40v8M26 40v8M38 40v8M50 40v8M70 40v8M82 40v8M94 40v8M106 40v8" stroke="#241C35" stroke-width="2.5"/></svg>' +
              '<span>Memory stick<small>Drag me!</small></span></button>' : '') +
            '<div class="bn-legend bn-legend--col" id="bnPullLog"></div>' +
            '<div class="bn-botrow"><div class="bn-bot" id="bnBot"></div>' +
            '<p class="bn-quip" id="bnQuip">' + (memId ? 'I pulled the memory out. Oops!' : 'Phew, it is hot in here!') + '</p></div>' +
          '</div>' +
        '</div>',
        memId ? 'Drag the memory stick into the glowing slot!' : 'Tap the overheating fan to cool the laptop!',
        0, 6, 'Step 3 of 4');
    mountBot('point');
    var board = ctx.root.querySelector('.bn-laptop');
    var cpu = board.querySelector('[data-node="' + cpuId + '"]');
    var chip = document.getElementById('bnChip');
    var socket = memId ? board.querySelector('[data-node="' + memId + '"]') : null;
    function toCool() {
      phase = 'cool';
      setPrompt('Tap the overheating fan to cool the laptop!', 'Step 3 of 4');
      glow(cpu);
      quip('The fan is wobbling. It is too hot!');
    }
    if (memId) {
      glow(chip);
      glow(socket);
      guide(chip, socket);
      chip._kitDrag = ThinkaKit.enableDrag(chip, {
        zones: [socket],
        onOver: function(item, zone) {
          socket.classList.toggle('is-over', !!zone);
        },
        onDrop: function() {
          if (phase !== 'seat') {
            return;
          }
          clearGuide();
          started = true;
          chip.hidden = true;
          socket.classList.remove('is-empty', 'bn-target');
          socket.classList.add('is-snap', 'is-healed');
          board.classList.add('is-pulsing');
          sfx('snap');
          burst(socket, '#1FA463');
          document.getElementById('bnPullLog').innerHTML = '<div class="bn-log">Memory stick: click! Seated.</div>';
          setSub('Click! The memory is back in.', 'ok');
          botPose('cheer');
          later(ctx, 700, toCool);
        },
        onMiss: function() {
          oops(ctx, 'Drop the stick right on the glowing slot.', chip);
        }
      });
      socket.addEventListener('click', function() {
        if (phase === 'seat' && chip._kitDrag.armed()) {
          chip._kitDrag.dropOn(socket);
        }
      });
    } else {
      toCool();
    }
    board.addEventListener('click', function(event) {
      var part = event.target.closest('[data-node]');
      if (!part || phase !== 'cool') {
        return;
      }
      if (part !== cpu) {
        oops(ctx, 'That part is cool. Tap the wobbling fan!', part);
        return;
      }
      phase = 'done';
      clearGlow(ctx.root);
      cpu.classList.remove('is-fault');
      cpu.classList.add('is-healed');
      board.classList.remove('is-hot');
      board.classList.add('is-calm', 'is-live');
      sfx('whoosh');
      burst(cpu, '#3FA9F5');
      document.getElementById('bnPullLog').innerHTML += '<div class="bn-log">Fan: cool and steady.</div>';
      setPrompt('Cool! The fan spins smoothly again.', 'Step 3 of 4');
      botPose('cheer');
      quip('Ahh, much better.');
      ctx.saveAnswer({summary: memId ? 'Seated memory and cooled the fan' : 'Cooled the fan'});
      ctx.advance();
    });
    ctx.onCleanup(clearGuide);
  }

  // -------------------------------------------------------------------
  // Tickets.

  function ticketHot(ticket) {
    var symptoms = ticket.symptoms || [];
    var i;
    for (i = 0; i < symptoms.length; i++) {
      if ((symptoms[i].id === 'heat' || symptoms[i].id === 'fan') && !symptoms[i].ok) {
        return true;
      }
    }
    return /fan|hairdryer|hot|heat|vents/i.test(ticket.prompt || '');
  }

  function faultOf(ticket) {
    var probes = ticket.probes || {};
    var nodes = ticket.nodes || [];
    var i;
    for (i = 0; i < nodes.length; i++) {
      if (probes[nodes[i].id] && probes[nodes[i].id] !== 'arrives') {
        return nodes[i].id;
      }
    }
    return '';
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
      '<div class="bn-kicker">Job from</div>' +
      '<div class="bn-who"><span class="bn-ava">' + esc(ticket.who.initial) + '</span>' +
      '<div><b>' + esc(ticket.who.name) + '</b><br>' + esc(ticket.who.place) + '</div></div>' +
      '<p class="bn-quote">“' + esc(ticket.prompt) + '”</p>' +
      (syms ? '<div class="bn-syms">' + syms + '</div>' : '') +
      disk +
      (ticket.kind === 'chain' || ticket.kind === 'spec' ?
        '<div class="bn-probes">Tests left ' + dots + '</div>' : '') +
      (ticket.kind === 'space' && ticket.trips ?
        '<div class="bn-probes">Bin trips left ' + dots + '</div>' : '') +
      '<button type="button" class="bn-manual" id="bnManual">Hint</button>' +
      '<div class="bn-botrow"><div class="bn-bot" id="bnBot"></div>' +
      '<p class="bn-quip" id="bnQuip">Let\'s fix it!</p></div></aside>';
  }

  function drawer(ticket) {
    var fixes = ticket.fixes || [];
    return '<aside class="bn-card bn-drawer" data-critical><h3>Fixes</h3>' +
      fixes.map(function(fix) {
        return '<button type="button" class="bn-fix" data-fix="' + fix.id + '" data-critical>' +
          '<span>' + esc(fix.label) + '<small>' + esc(fix.sub) + '</small></span></button>';
      }).join('') +
      '<div class="bn-side-fill">Drag a fix onto the laptop. Or tap a fix, then tap the laptop.</div></aside>';
  }

  function chainBoard(ticket) {
    var fault = faultOf(ticket);
    return '<section class="bn-card bn-bench" data-drop="bench" data-critical>' +
      ThinkaBenchArt.chassis(ticket.nodes || [], {hot: ticketHot(ticket), fault: fault}) +
      '<div class="bn-legend" id="bnLog"></div></section>';
  }

  function playChain(ctx, ticket, state, ticketNo, total, onPass, opts) {
    if (ctx.reviewing) {
      reviewBeat(ctx, state, {
        title: 'You fixed this job',
        art: ThinkaBenchArt.chassis(ticket.nodes || [], {fault: faultOf(ticket)}),
        did: (ctx.saved && ctx.saved.did) || 'You tested the broken part, then chose the fix.',
        happened: (ctx.saved && ctx.saved.happened) || 'The laptop worked again.',
        why: (ctx.saved && ctx.saved.why) || (ticket && ticket.why) || 'The right fix matches the broken part, so the laptop can do its job.',
        ticketNo: ticketNo,
        total: total,
        step: 'Job ' + (ticketNo + 1) + ' of ' + total
      });
      return;
    }
    var probesLeft = ticket.budget || (state.grade >= 7 ? 2 : 3);
    var guided = !!(opts && opts.guided);
    var phase = 'test';
    var fault = faultOf(ticket);
    ticket._used = 0;
    ticket._first = true;
    ctx.root.innerHTML = shell(state,
        ticketCard(ticket, probesLeft) + chainBoard(ticket) + drawer(ticket),
        'Tap the sparking part to test it!', ticketNo, total, 'Job ' + (ticketNo + 1) + ' of ' + total);
    var board = ctx.root.querySelector('.bn-laptop') || document.getElementById('bnBoard');
    var faultPart = fault ? board.querySelector('[data-node="' + fault + '"]') : null;
    var kind = faultPart ? faultPart.getAttribute('data-fault') : 'spark';
    var word = FAULT_WORD[kind] || 'sparking';
    var name = faultPart ? partLabel(faultPart) : '';
    // Keep acronyms (CPU, RAM, SSD, GPU) in capitals.
    name = /^[A-Z]{2,}$/.test(name) ? name : name.toLowerCase();
    var testPrompt = faultPart ? 'Tap the ' + word + ' ' + name + ' to test it!' : 'Tap a part to test it!';
    setPrompt(testPrompt, 'Job ' + (ticketNo + 1) + ' of ' + total);
    mountBot('think');
    quip('Something is broken. Can you see it?');
    if (faultPart) {
      glow(faultPart);
      if (guided) {
        guide(document.querySelector('.bn-quote') || faultPart, faultPart);
      }
    }
    function toFix() {
      phase = 'fix';
      clearGuide();
      clearGlow(ctx.root);
      setPrompt('Drag the best fix onto the laptop!', 'Job ' + (ticketNo + 1) + ' of ' + total);
      setSub('Read ' + ticket.who.name + '\'s note for a clue.', 'info');
      Array.prototype.forEach.call(ctx.root.querySelectorAll('.bn-fix:not(.is-tried)'), function(card) {
        glow(card);
      });
      if (guided) {
        guide(ctx.root.querySelector('.bn-drawer h3'), board);
      }
      botPose('point');
      quip('Which fix will help?');
    }
    board.addEventListener('click', function(event) {
      var btn = event.target.closest('[data-node]');
      var id;
      var result;
      if (!btn || phase === 'done') {
        return;
      }
      if (fixArmed()) {
        // A tapped fix, then the laptop: that is a fix, not a test.
        return;
      }
      id = btn.getAttribute('data-node');
      result = (ticket.probes && ticket.probes[id]) || 'arrives';
      ticket._used++;
      state.probesUsed++;
      if (probesLeft > 0) {
        probesLeft--;
        var dots = ctx.root.querySelectorAll('.bn-probes .bn-dot:not(.is-used)');
        if (dots.length) {
          dots[dots.length - 1].classList.add('is-used');
        }
      } else {
        state.score = Math.max(0, state.score - 50);
        paintScore(state);
      }
      btn.classList.add('is-lit');
      board.classList.add('is-pulsing');
      sfx('tick');
      if (result === 'arrives') {
        btn.classList.add('is-probe-ok');
        bubbleAt(btn, partLabel(btn), 'Works fine ✓', 'ok');
        if (phase === 'test') {
          setSub('That part works. Find the ' + word + ' one!', 'info');
        }
        quip(partLabel(btn) + ' works.');
        return;
      }
      board.classList.add('is-stop');
      btn.classList.add('is-probe-bad');
      bubbleAt(btn, partLabel(btn), 'Found it! The signal stops here.', 'bad');
      document.getElementById('bnLog').innerHTML =
          '<div class="bn-log is-bad">Test · ' + esc(partLabel(btn)) + ' · signal stops here</div>';
      botPose('hint');
      if (phase === 'test') {
        toFix();
      }
    });
    document.getElementById('bnManual').onclick = function() {
      state.hints++;
      ctx.useHint && ctx.useHint();
      var half = ticket.hintHalf || [];
      Array.prototype.forEach.call(board.querySelectorAll('[data-node]'), function(btn) {
        btn.classList.toggle('is-half', half.indexOf(btn.getAttribute('data-node')) !== -1);
      });
      setSub(phase === 'test' ? 'Look at ' + (ticket.hintArea || 'the glowing parts') + '.' :
          'Think: what would fix "' + ticket.prompt + '"?', 'info');
    };
    var fixArmed = bindFixes(ctx, ticket, state, function() {
      phase = 'done';
      clearGuide();
      clearGlow(ctx.root);
      bootLaptop(board);
      setPrompt('Fixed! The laptop works again.', 'Job ' + (ticketNo + 1) + ' of ' + total);
      burst(board.querySelector('.bn-boot') || board);
      sfx('badge');
      later(ctx, 1500, onPass);
    }, function() {
      if (phase === 'test') {
        toFix();
      }
    });
    ctx.onCleanup(clearGuide);
  }

  /**
   * Fix cards: drag onto the laptop, or tap then tap the laptop.
   * @return {function(): boolean} Whether a fix card is armed.
   */
  function bindFixes(ctx, ticket, state, onFixed, onTried) {
    var bench = ctx.root.querySelector('[data-drop="bench"]') || ctx.root.querySelector('.bn-bench');
    var armed = null;
    var fixes = ctx.root.querySelectorAll('.bn-fix');
    var done = false;
    function apply(card) {
      var fixId = card.getAttribute('data-fix');
      var answers = ticket.answers || [ticket.answer];
      if (done) {
        return;
      }
      Array.prototype.forEach.call(fixes, function(c) { c.classList.remove('is-armed'); });
      if (answers.indexOf(fixId) !== -1) {
        done = true;
        state.score += 300 + Math.max(0, (ticket.budget || 3) - (ticket._used || 0)) * 100;
        if (ticket._first !== false) {
          state.streak++;
          state.firstTry++;
        }
        paintScore(state);
        card.classList.add('is-right');
        clearOops();
        botPose('cheer');
        quip('Yes! That fixed it!');
        if (ctx.setFace) {
          ctx.setFace('cheer');
        }
        ctx.saveAnswer({
          summary: 'Fixed: ' + (ticket.prompt || ticket.id || 'job'),
          did: 'You chose ' + ((card.querySelector('span') && card.querySelector('span').textContent) || 'the fix') + '.',
          happened: 'The laptop worked again.',
          why: ticket.why || 'The right fix matches the broken part, so the laptop can do its job.'
        });
        onFixed();
        return;
      }
      ticket._first = false;
      state.streak = 0;
      state.wrong++;
      card.classList.remove('bn-target');
      card.classList.add('is-tried');
      oops(ctx, 'That fix did not help. Try another one!', card);
      quip('Hmm. Not that one.');
      if (onTried) {
        onTried();
      }
    }
    Array.prototype.forEach.call(fixes, function(card) {
      card._kitDrag = ThinkaKit.enableDrag(card, {
        zones: [bench],
        onOver: function(item, zone) {
          if (bench) {
            bench.classList.toggle('is-over', !!zone);
          }
        },
        onDrop: function(item) {
          clearGuide();
          apply(item);
        }
      });
      card.addEventListener('click', function() {
        if (card.classList.contains('is-tried') || done || ThinkaKit.justDragged(card)) {
          return;
        }
        armed = card;
        Array.prototype.forEach.call(fixes, function(c) { c.classList.remove('is-armed'); });
        card.classList.add('is-armed');
        setSub('Now tap the laptop to try "' + card.querySelector('span').firstChild.textContent + '".', 'info');
      });
    });
    if (bench) {
      bench.addEventListener('click', function() {
        if (armed) {
          var card = armed;
          armed = null;
          apply(card);
        }
      });
    }
    return function() {
      return !!armed;
    };
  }

  function playSpace(ctx, ticket, state, ticketNo, total, onPass) {
    var step = 'Job ' + (ticketNo + 1) + ' of ' + total;
    if (ticket.mode === 'fit') {
      ctx.root.innerHTML = shell(state,
          ticketCard(ticket, 0) +
          '<section class="bn-card bn-bench" data-critical>' +
            '<p class="bn-quote">' + ticket.photos.toLocaleString('en-ZA') + ' photos × ' + ticket.photoMb + ' MB each. The stick holds ' +
              ticket.stickGb + ' GB.</p>' +
            '<div class="bn-fit-art">' + ThinkaBenchArt.diskDonut(72, ticket.stickGb + ' GB') +
            '<p>1 GB = 1 024 MB. Work out the total, then choose.</p></div>' +
            '<div class="bn-fit-row"><button type="button" class="bn-go bn-target" data-fit="yes" data-critical>Yes, it fits</button> ' +
            '<button type="button" class="bn-go bn-target" data-fit="no" data-critical>No, too big</button></div>' +
          '</section><aside class="bn-card bn-side"><h3>Bytes ladder</h3>' +
          ThinkaBenchArt.bytesLadder() + '</aside>',
          'Will the photos fit on the stick? Tap Yes or No.', ticketNo, total, step);
      mountBot('think');
      ctx.root.querySelectorAll('[data-fit]').forEach(function(btn) {
        btn.onclick = function() {
          var yes = btn.getAttribute('data-fit') === 'yes';
          if (yes === BenchFaults.fitAnswer(ticket)) {
            state.score += 300;
            paintScore(state);
            btn.classList.add('is-right');
            burst(btn);
            sfx('badge');
            botPose('cheer');
            setPrompt(yes ? 'Right! They fit, with room to spare.' : 'Right! They are too big for the stick.', step);
            later(ctx, 1200, onPass);
          } else {
            state.wrong++;
            oops(ctx, 'Not quite. Multiply photos × MB, then compare with 1 024 × GB.', btn);
          }
        };
      });
      return;
    }
    var picked = [];
    function pickedBytes() {
      var total2 = 0;
      ticket.files.forEach(function(file) {
        if (picked.indexOf(file.id) !== -1) {
          total2 += file.bytes;
        }
      });
      return total2;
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
      var bin = document.querySelector('.bn-bin');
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
      // The bin glows once enough is picked: "now tap me".
      glow(bin, pct >= 100);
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
        'Tap the files that are safe to delete, then tap the bin!', ticketNo, total, step);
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
          sfx('tap');
        } else {
          picked.splice(at, 1);
          row.classList.remove('is-pick');
        }
        paintSpace();
      });
    });
    ctx.root.querySelector('.bn-bin').addEventListener('click', function() {
      var bin = ctx.root.querySelector('.bn-bin');
      var result = BenchFaults.spaceSolved(ticket, picked);
      if (!result.ok) {
        state.wrong++;
        if (result.file) {
          var row = ctx.root.querySelector('[data-file="' + result.file.id + '"]');
          if (row) {
            row.classList.add('is-oops');
          }
        }
        oops(ctx, result.reason === 'only-copy' || result.reason === 'not-yours' || result.reason === 'keep' ?
            'Keep that one! It is someone else’s work. Untick it.' :
            'Not enough space yet. Pick more big files.', bin);
        return;
      }
      state.score += 400;
      paintScore(state);
      botPose('cheer');
      burst(bin);
      sfx('badge');
      setPrompt('Space cleared! Now it can install.', step);
      later(ctx, 1200, onPass);
    });
  }

  function playFiles(ctx, ticket, state, ticketNo, total, onPass) {
    var placed = {};
    var step = 'Job ' + (ticketNo + 1) + ' of ' + total;
    ctx.root.innerHTML = shell(state,
        ticketCard(ticket, 0) +
        '<section class="bn-card bn-bench" data-critical>' +
          '<p class="bn-path">' + esc(ticket.path) + '</p>' +
          '<div class="bn-board bn-file-board" id="bnFileBoard">' +
          ticket.files.map(function(file) {
            return '<button type="button" class="bn-fix bn-target" data-file="' + file.id +
              '" data-folder="' + file.folder + '" data-critical>' + esc(file.name) + '</button>';
          }).join('') + '</div>' +
          '<div class="bn-legend bn-folders">' +
          ticket.folders.map(function(folder) {
            return '<div class="bn-tray bn-folder" data-folder="' + folder + '" data-critical><b>' + folder + '</b>' +
              '<span class="bn-folder-files"></span></div>';
          }).join('') + '</div></section>' +
        '<aside class="bn-card bn-side"><p><b>.png</b> → art · <b>.mp3</b> → sound · <b>.docx .xlsx</b> → docs · ' +
          '<b>.zip</b> → pack · <b>.js</b> → code</p>' +
          ThinkaBenchArt.bytesLadder() + '</aside>',
        'Drag each file into the folder that matches its type!', ticketNo, total, step);
    mountBot('point');
    var armed = null;
    ctx.root.querySelectorAll('[data-file]').forEach(function(card) {
      var zone = ctx.root.querySelector('.bn-folder[data-folder="' + card.getAttribute('data-folder') + '"]');
      card._kitDrag = ThinkaKit.enableDrag(card, {
        zones: [zone],
        onOver: function(item, over) {
          zone.classList.toggle('is-over', !!over);
        },
        onDrop: function(item) {
          placed[item.getAttribute('data-file')] = true;
          item.hidden = true;
          zone.querySelector('.bn-folder-files').textContent =
              (zone.querySelector('.bn-folder-files').textContent ? zone.querySelector('.bn-folder-files').textContent + ' · ' : '') +
              item.textContent;
          zone.classList.add('is-snap');
          sfx('snap');
          burst(zone, '#1FA463');
          setSub('Yes! ' + item.textContent + ' goes in ' + zone.getAttribute('data-folder') + '.', 'ok');
          if (Object.keys(placed).length === ticket.files.length) {
            state.score += 300;
            paintScore(state);
            botPose('cheer');
            sfx('badge');
            setPrompt('Every file is in the right folder!', step);
            later(ctx, 1200, onPass);
          }
        },
        onMiss: function(item) {
          state.wrong++;
          oops(ctx, 'That folder does not match. Look at the end of the file name.', item);
        }
      });
      card.addEventListener('click', function() {
        if (card.hidden || ThinkaKit.justDragged(card)) {
          return;
        }
        armed = card;
        ctx.root.querySelectorAll('[data-file]').forEach(function(c) { c.classList.remove('is-armed'); });
        card.classList.add('is-armed');
        setSub('Now tap its folder.', 'info');
      });
    });
    ctx.root.querySelectorAll('.bn-folder').forEach(function(tray) {
      tray.addEventListener('click', function() {
        if (!armed || !armed._kitDrag) {
          return;
        }
        var card = armed;
        armed = null;
        card.classList.remove('is-armed');
        if (card.getAttribute('data-folder') === tray.getAttribute('data-folder')) {
          card._kitDrag.dropOn(tray);
        } else {
          state.wrong++;
          oops(ctx, 'That folder does not match. Look at the end of the file name.', tray);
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
    var step = 'Job ' + (ticketNo + 1) + ' of ' + total;
    var next = 0;
    var done = false;
    ctx.root.innerHTML = shell(state,
        ticketCard(ticket, 0) +
        '<section class="bn-card bn-bench bn-net" data-critical>' +
          '<ol class="bn-net-steps">' +
          ticket.steps.map(function(s, i) {
            return '<li><button type="button" class="bn-opt bn-net-step' + (i === 0 ? ' bn-target' : '') + '" data-step="' + s.id +
              '" data-critical><span class="bn-net-n">' + (i + 1) + '</span>' + esc(s.label) +
              '<span class="bn-net-mark"></span></button></li>';
          }).join('') +
          '</ol>' +
          '<p id="bnPing">Tap Ping hub to see how fast the class hub answers.</p>' +
          '<button type="button" class="bn-go" id="bnPingBtn">Ping hub</button>' +
        '</section>' +
        '<aside class="bn-card bn-side"><p>A local hub can work even when the wider internet does not.</p>' +
          '<div class="bn-side-fill">Check from the laptop outwards: Wi-Fi first, outside sites last.</div></aside>',
        'Tap each check from top to bottom to find the one that fails!', ticketNo, total, step);
    mountBot('point');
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
              'Hub did not answer. Ask your Teacher to start the class hub.';
      };
      xhr.send();
    };
    var buttons = ctx.root.querySelectorAll('[data-step]');
    Array.prototype.forEach.call(buttons, function(btn, index) {
      btn.onclick = function() {
        var id = btn.getAttribute('data-step');
        if (done) {
          return;
        }
        if (index !== next) {
          oops(ctx, 'Go in order: tap check ' + (next + 1) + ' first.', btn);
          return;
        }
        btn.classList.remove('bn-target');
        if (id === ticket.broken) {
          done = true;
          btn.classList.add('is-bad');
          btn.querySelector('.bn-net-mark').textContent = '✗ fails';
          state.score += 300;
          paintScore(state);
          botPose('cheer');
          burst(btn, '#8B6CF6');
          sfx('badge');
          setPrompt('Found it! "' + btn.textContent.replace(/✗ fails$/, '').replace(/^\d/, '').trim() + '" is the broken step.', step);
          later(ctx, 1400, onPass);
          return;
        }
        btn.classList.add('is-on');
        btn.querySelector('.bn-net-mark').textContent = '✓ ok';
        sfx('tick');
        next++;
        if (buttons[next]) {
          glow(buttons[next]);
        }
      };
    });
  }

  function playTicket(ctx, ticket, state, ticketNo, total, onPass, opts) {
    if (ctx.reviewing && ticket.kind && ticket.kind !== 'chain') {
      reviewBeat(ctx, state, {
        title: 'You finished this job',
        art: ticket.kind === 'space' && ThinkaBenchArt.diskDonut ?
            ThinkaBenchArt.diskDonut(40, 'Disk') :
            (ThinkaBenchArt.chassis ? ThinkaBenchArt.chassis(ticket.nodes || BenchFaults.nodesFor(gradeOf(ctx))) : ''),
        did: (ctx.saved && ctx.saved.did) || 'You solved the job.',
        happened: (ctx.saved && ctx.saved.happened) || 'The laptop was ready again.',
        why: (ctx.saved && ctx.saved.why) || ticket.why || 'The right check matches the problem.',
        ticketNo: ticketNo,
        total: total,
        step: 'Job ' + (ticketNo + 1) + ' of ' + total
      });
      return;
    }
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
      playChain(ctx, ticket, state, ticketNo, total, onPass, opts);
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
    }, {guided: true});
    var step = document.getElementById('bnStep');
    if (step) {
      step.textContent = 'Step 4 of 4';
    }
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
      }, {guided: state.index === 0});
    }
    show();
  }

  // -------------------------------------------------------------------
  // Spec the machine.

  var CABINET = {
    screen: [{id: 'small', label: 'Small screen', cost: 300}, {id: 'big', label: 'Big screen', cost: 700}],
    controls: [{id: 'two', label: '2 buttons', cost: 200}, {id: 'stick', label: 'Joystick + 4', cost: 450},
      {id: 'keys', label: 'Keyboard', cost: 500}],
    speaker: [{id: 'none', label: 'No speaker', cost: 0}, {id: 'mono', label: 'One speaker', cost: 150},
      {id: 'stereo', label: 'Two speakers', cost: 280}],
    cart: [{id: '8', label: '8 characters', cost: 200}, {id: '16', label: '16 characters', cost: 400},
      {id: '32', label: '32 characters', cost: 700}],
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

  // Slot headings in plain words. Grades 7–9 see the real term with its meaning.
  var SLOT_NAMES = {
    screen: 'Screen', controls: 'Controls', speaker: 'Sound', cart: 'Game cartridge · how many characters',
    wrap: 'Colour wrap', cpu: 'CPU · the brain that does the work', ram: 'RAM · short-term memory for open apps',
    storage: 'Storage · keeps files (SSD is faster than HDD)'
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
    var money = senior ? 'R' : 'T$';
    var pick = {};
    var last = '';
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
          (senior ? 'Choose your coding computer' : 'Build your arcade cabinet') + '</p>';
      html += '<p class="bn-quote">Stay inside ' + (senior ? 'R6 500' : 'T$2 000') +
          '. Tap a part, or drag it into the drawing.</p>';
      Object.keys(spec).forEach(function(key) {
        html += '<div><p class="bn-kicker">' + esc(SLOT_NAMES[key] || key) + '</p>';
        spec[key].forEach(function(item) {
          html += '<button type="button" class="bn-opt' + (pick[key] === item.id ? ' is-on' : '') +
            '" data-key="' + key + '" data-id="' + item.id + '" data-critical>' +
            esc(item.label) + '<span>' + money + item.cost + '</span></button>';
        });
        html += '</div>';
      });
      html += '</div><div class="bn-build-wrap" data-drop="chassis">' +
        ThinkaBenchArt.machineChassis(senior, pick) + '</div>' +
        '<aside class="bn-side">' +
        '<p class="bn-total' + (over ? ' is-over' : '') +
        '">Total ' + money + cost + '</p>' +
        '<div class="bn-budget' + (over ? ' is-over' : '') + '"><i style="width:' + pct + '%"></i></div>' +
        '<p>Budget ' + money + budget + '</p>' +
        (over ? '<p class="bn-over-note">Over budget! Pick a cheaper part.</p>' : '') +
        (senior && grade >= 8 ? '<p>Studio install needs 6.0 GB. Cost per GB is on the storage choice.</p>' : '') +
        '<div class="bn-side-fill">Parts snap into the drawing. The bar fills as the cost grows.</div>' +
        '<button type="button" class="bn-go' + (over ? '' : ' bn-target') + '" id="bnDone"' + (over ? ' disabled' : '') +
        ' data-critical>Save machine</button></aside></div>';
      ctx.root.innerHTML = shell(state, html,
          over ? 'Too expensive! Swap a part for a cheaper one.' :
            'Pick one part for each slot, then tap Save machine!', 6, 6, 'Last job');
      if (last) {
        var snapped = ctx.root.querySelector('.bn-slot.is-in');
        if (snapped) {
          burst(ctx.root.querySelector('.bn-build-wrap'), '#FFC233');
        }
      }
      var chassis = ctx.root.querySelector('[data-drop="chassis"]');
      ctx.root.querySelectorAll('.bn-opt').forEach(function(btn) {
        btn.onclick = function() {
          pick[btn.getAttribute('data-key')] = btn.getAttribute('data-id');
          last = btn.getAttribute('data-key');
          sfx('snap');
          paint();
        };
        if (chassis && root.ThinkaKit) {
          btn._kitDrag = ThinkaKit.enableDrag(btn, {
            zones: [chassis],
            onDrop: function(item) {
              pick[item.getAttribute('data-key')] = item.getAttribute('data-id');
              last = item.getAttribute('data-key');
              sfx('snap');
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
          burst(done);
          sfx('badge');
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

  // -------------------------------------------------------------------
  // Grades 1–3: Thinka Bot's Fix-it Shop. Class day is tomorrow, and three
  // friends bring in a broken laptop, one at a time. The friend's one-line
  // story says WHY ("My screen went dark before story time!"), one big
  // question asks which part fixes it, and three big part pictures (the
  // Bright Toybox Week 1 set) wait in the tray. Tap a part (or drag it onto
  // the glowing spot): the right part flies in and snaps, a power beam
  // runs, the screen wakes up smiling, sparkles burst and the friend
  // bounces "Yay!". A wrong part wobbles with a gentle purple hint (never
  // red); after two, the right part glows. Grades 4–9 keep the deeper bench.

  var SHOP_ART = {
    screen: ['part-screen', 'Screen'],
    keyboard: ['part-keyboard', 'Keyboard'],
    trackpad: ['part-trackpad-mouse', 'Trackpad'],
    power: ['part-power-charger', 'Charger'],
    speakers: ['part-speakers-headphones', 'Headphones']
  };

  function shopJobs() {
    return root.BenchFaults && BenchFaults.shopJobs ? BenchFaults.shopJobs() : [];
  }

  function friendOf(id) {
    var list = (root.ThinkaBenchNames && ThinkaBenchNames.shop) || [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        return list[i];
      }
    }
    return {id: id, name: id, animal: 'otter', colour: '#B9774A', tint: '#F6E3D3'};
  }

  /** A friendly animal face (otter, zebra, lion), sad or happy by CSS. */
  function face(id) {
    var f = friendOf(id);
    var ink = '#241C35';
    var head = '';
    var ears = '';
    var extra = '';
    if (f.animal === 'lion') {
      ears = '<circle cx="60" cy="62" r="52" fill="#F29A2E" stroke="' + ink + '" stroke-width="3"/>' +
          '<circle cx="60" cy="62" r="52" fill="none" stroke="#D9761A" stroke-width="10" stroke-dasharray="6 9"/>' +
          '<circle cx="30" cy="30" r="10" fill="#FFC233" stroke="' + ink + '" stroke-width="3"/>' +
          '<circle cx="90" cy="30" r="10" fill="#FFC233" stroke="' + ink + '" stroke-width="3"/>';
      head = '<circle cx="60" cy="64" r="36" fill="#FFC233" stroke="' + ink + '" stroke-width="3"/>';
      extra = '<ellipse cx="60" cy="80" rx="15" ry="11" fill="#FFF1D6"/>';
    } else if (f.animal === 'zebra') {
      ears = '<path d="M30 30 L24 6 L44 22 Z M90 30 L96 6 L76 22 Z" fill="#fff" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +
          '<path d="M52 14 Q60 2 68 14" fill="none" stroke="' + ink + '" stroke-width="7" stroke-linecap="round"/>';
      head = '<ellipse cx="60" cy="62" rx="38" ry="44" fill="#fff" stroke="' + ink + '" stroke-width="3"/>' +
          '<path d="M24 50 Q36 52 40 44 M22 66 Q36 66 40 58 M96 50 Q84 52 80 44 M98 66 Q84 66 80 58 M50 22 Q56 32 54 40 M70 22 Q64 32 66 40" ' +
          'fill="none" stroke="' + ink + '" stroke-width="5" stroke-linecap="round"/>';
      extra = '<ellipse cx="60" cy="88" rx="22" ry="16" fill="#CFC7E0" stroke="' + ink + '" stroke-width="3"/>' +
          '<circle cx="53" cy="88" r="2.6" fill="' + ink + '"/><circle cx="67" cy="88" r="2.6" fill="' + ink + '"/>';
    } else {
      ears = '<circle cx="28" cy="34" r="11" fill="#B9774A" stroke="' + ink + '" stroke-width="3"/>' +
          '<circle cx="92" cy="34" r="11" fill="#B9774A" stroke="' + ink + '" stroke-width="3"/>';
      head = '<circle cx="60" cy="62" r="42" fill="#B9774A" stroke="' + ink + '" stroke-width="3"/>';
      extra = '<ellipse cx="60" cy="80" rx="24" ry="17" fill="#F6E3D3"/>' +
          '<path d="M34 80h-16M34 86h-14M86 80h16M86 86h14" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>';
    }
    var eyes = '<g class="bs-eyes"><circle cx="46" cy="58" r="5.5" fill="' + ink + '"/><circle cx="74" cy="58" r="5.5" fill="' + ink + '"/>' +
        '<circle cx="47.5" cy="56.5" r="1.8" fill="#fff"/><circle cx="75.5" cy="56.5" r="1.8" fill="#fff"/></g>';
    var brows = '<path class="bs-brow-sad" d="M38 50l12 -6M82 50l-12 -6" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
    var nose = f.animal === 'zebra' ? '' : '<ellipse cx="60" cy="74" rx="6" ry="4.5" fill="' + ink + '"/>';
    var mouthY = f.animal === 'zebra' ? 98 : 84;
    var mouths = '<path class="bs-mouth-sad" d="M50 ' + (mouthY + 6) + 'q10 -8 20 0" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>' +
        '<path class="bs-mouth-happy" d="M48 ' + mouthY + 'q12 14 24 0" fill="#FF6FA3" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>';
    var cheeks = '<g class="bs-cheeks"><circle cx="36" cy="72" r="6" fill="#FF6FA3" opacity=".55"/><circle cx="84" cy="72" r="6" fill="#FF6FA3" opacity=".55"/></g>';
    return '<svg class="bs-face" data-friend="' + esc(f.id) + '" viewBox="0 0 120 120" role="img" aria-label="' +
        esc(f.name + ' the ' + f.animal) + '">' + ears + head + extra + eyes + brows + nose + mouths + cheeks + '</svg>';
  }

  /** The broken laptop for one job: the problem, the glowing spot, the fixed look. */
  function shopLaptop(job) {
    var ink = '#241C35';
    var keys = '';
    var r;
    var c;
    for (r = 0; r < 3; r++) {
      for (c = 0; c < 10; c++) {
        keys += '<rect x="' + (156 + c * 25 + (r % 2) * 6) + '" y="' + (262 + r * 15) + '" width="20" height="11" rx="3" fill="#FBF6EC" stroke="' + ink + '" stroke-width="1.6"/>';
      }
    }
    // The screen's three looks: off (the problem), music (Zara) and on (smiling).
    var off = job.problem === 'battery' ?
        '<g class="bs-scr-off"><rect x="128" y="28" width="304" height="194" rx="8" fill="#3D3550"/>' +
          '<rect x="232" y="100" width="86" height="46" rx="8" fill="none" stroke="#CFC7E0" stroke-width="5"/>' +
          '<rect x="318" y="114" width="8" height="18" rx="2" fill="#CFC7E0"/>' +
          '<rect class="bs-batt-low" x="240" y="108" width="16" height="30" rx="3" fill="#FF9A3C"/>' +
          '<text class="bs-zzz" x="338" y="96" fill="#CFC7E0" font-size="30" font-weight="800">z z z</text></g>' :
        job.problem === 'sound' ?
        '<g class="bs-scr-off"><rect x="128" y="28" width="304" height="194" rx="8" fill="#E9F5FE"/>' +
          '<path d="M208 108h18l22-18v60l-22-18h-18z" fill="#8B6CF6" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +
          '<path d="M266 102l28 28M294 102l-28 28" stroke="#8B6CF6" stroke-width="7" stroke-linecap="round"/>' +
          '<g fill="' + ink + '" opacity=".35"><circle cx="340" cy="140" r="9"/><rect x="346" y="96" width="5" height="44"/><circle cx="372" cy="128" r="9"/><rect x="378" y="84" width="5" height="44"/><rect x="346" y="84" width="37" height="7"/></g></g>' :
        '<g class="bs-scr-off"><rect x="128" y="28" width="304" height="194" rx="8" fill="#241C35"/>' +
          '<path d="M150 48l40 30M410 200l-46 -26" stroke="#3D3550" stroke-width="4" stroke-linecap="round"/></g>';
    var on = '<g class="bs-scr-on"><rect x="128" y="28" width="304" height="194" rx="8" fill="#BFE3FB"/>' +
        '<circle cx="390" cy="66" r="20" fill="#FFC233"/>' +
        '<path d="M128 200l70 -44 52 30 50 -28 132 54v2a8 8 0 0 1 -8 8H136a8 8 0 0 1 -8 -8z" fill="#1FA463" opacity=".8"/>' +
        '<g class="bs-smile"><circle cx="246" cy="104" r="10" fill="' + ink + '"/><circle cx="314" cy="104" r="10" fill="' + ink + '"/>' +
        '<path d="M244 136q36 34 72 0" fill="none" stroke="' + ink + '" stroke-width="7" stroke-linecap="round"/></g></g>';
    var slot = '';
    var fixedBits = '';
    if (job.problem === 'screen') {
      slot = '<g class="bs-slot" id="bnShopSpot" data-spot="screen"><rect x="122" y="22" width="316" height="206" rx="12" fill="rgba(255,194,51,.12)"/>' +
          '<text x="280" y="148" text-anchor="middle" font-size="84" font-weight="800" fill="#FFC233">?</text></g>';
    } else if (job.problem === 'sound') {
      slot = '<g class="bs-slot" id="bnShopSpot" data-spot="sound"><circle cx="512" cy="296" r="34" fill="rgba(255,194,51,.14)"/>' +
          '<circle cx="512" cy="296" r="8" fill="' + ink + '"/><text x="512" y="252" text-anchor="middle" font-size="40" font-weight="800" fill="#E0A100">?</text></g>';
      fixedBits = '<g class="bs-fixed-bits"><path class="bs-cable" d="M512 296c30 -10 26 -70 -2 -96" fill="none" stroke="' + ink + '" stroke-width="5" stroke-linecap="round"/>' +
          '<g class="bs-phones" transform="translate(470 120)"><path d="M10 52a32 32 0 0 1 64 0" fill="none" stroke="' + ink + '" stroke-width="8" stroke-linecap="round"/>' +
          '<rect x="0" y="46" width="20" height="30" rx="8" fill="#FF6FA3" stroke="' + ink + '" stroke-width="3"/><rect x="64" y="46" width="20" height="30" rx="8" fill="#FF6FA3" stroke="' + ink + '" stroke-width="3"/></g>' +
          '<g class="bs-notes" fill="#8B6CF6"><g class="bs-note"><circle cx="420" cy="118" r="8"/><rect x="426" y="84" width="4" height="34"/></g>' +
          '<g class="bs-note bs-note--2"><circle cx="540" cy="96" r="8"/><rect x="546" y="62" width="4" height="34"/></g>' +
          '<g class="bs-note bs-note--3"><circle cx="452" cy="70" r="7"/><rect x="457" y="40" width="4" height="30"/></g></g></g>';
    } else {
      slot = '<g class="bs-slot" id="bnShopSpot" data-spot="battery"><circle cx="48" cy="296" r="34" fill="rgba(255,194,51,.14)"/>' +
          '<rect x="40" y="290" width="16" height="12" rx="3" fill="' + ink + '"/><text x="48" y="252" text-anchor="middle" font-size="40" font-weight="800" fill="#E0A100">?</text></g>';
      fixedBits = '<g class="bs-fixed-bits"><path class="bs-cable" d="M48 296c-30 8 -30 56 -4 66h60" fill="none" stroke="' + ink + '" stroke-width="6" stroke-linecap="round"/>' +
          '<path class="bs-beam" d="M48 296c-30 8 -30 56 -4 66h60" fill="none" stroke="#FFC233" stroke-width="4" stroke-linecap="round" stroke-dasharray="10 16"/>' +
          '<rect x="100" y="350" width="34" height="24" rx="6" fill="#FFC233" stroke="' + ink + '" stroke-width="3"/>' +
          '<g class="bs-batt-full" transform="translate(146 40)"><rect x="0" y="0" width="44" height="22" rx="5" fill="#fff" stroke="' + ink + '" stroke-width="3"/>' +
          '<rect x="44" y="7" width="5" height="8" rx="1" fill="' + ink + '"/><rect class="bs-batt-fill" x="4" y="4" width="36" height="14" rx="2" fill="#1FA463"/></g></g>';
    }
    return '<svg class="bs-laptop" viewBox="0 0 560 380" role="img" aria-label="' + esc(friendOf(job.friend).name + '’s laptop') + '">' +
        '<ellipse cx="280" cy="368" rx="250" ry="10" fill="#E8DCC6"/>' +
        '<g class="bs-glow"><rect x="96" y="-4" width="368" height="258" rx="30" fill="none" stroke="#FFC233" stroke-width="10" opacity=".0"/></g>' +
        '<rect x="110" y="10" width="340" height="230" rx="18" fill="#FBF6EC" stroke="' + ink + '" stroke-width="5"/>' +
        '<g class="bs-screen">' + off + on + '</g>' +
        '<path d="M86 246h388l52 92a8 8 0 0 1 -7 12H41a8 8 0 0 1 -7 -12z" fill="#F2EADB" stroke="' + ink + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<g>' + keys + '</g>' +
        '<rect x="232" y="312" width="96" height="24" rx="6" fill="#FFF1D6" stroke="' + ink + '" stroke-width="3"/>' +
        '<circle class="bs-led" cx="438" cy="262" r="6" fill="#CFC7E0" stroke="' + ink + '" stroke-width="2"/>' +
        fixedBits + slot +
      '</svg>';
  }

  function shopArt(id) {
    var art = SHOP_ART[id] || SHOP_ART.screen;
    return '<img class="bs-part-img" src="lessons/art/w1/' + art[0] + '.webp" alt="" width="480" height="360" draggable="false">';
  }

  function shopBurst(x, y, count) {
    var colours = ['#FFC233', '#FF5A1F', '#1FA463', '#3FA9F5', '#FF6FA3', '#8B6CF6'];
    var i;
    if (!document.body) {
      return;
    }
    for (i = 0; i < count; i++) {
      var bit = document.createElement('i');
      var angle = (Math.PI * 2 * i) / count + (i % 2) * 0.2;
      var dist = 70 + (i % 4) * 34;
      bit.className = 'bs-confetti' + (i % 3 === 0 ? ' is-strip' : '');
      bit.style.left = x + 'px';
      bit.style.top = y + 'px';
      bit.style.background = colours[i % colours.length];
      bit.style.setProperty('--dx', Math.round(Math.cos(angle) * dist) + 'px');
      bit.style.setProperty('--dy', Math.round(Math.sin(angle) * dist - 40) + 'px');
      bit.style.setProperty('--rot', ((i * 47) % 360) + 'deg');
      document.body.appendChild(bit);
      (function(node) {
        root.setTimeout(function() {
          if (node.parentNode) {
            node.parentNode.removeChild(node);
          }
        }, 1300);
      })(bit);
    }
  }

  var shopNow = null;

  function setupShop(ctx, index) {
    var jobs = shopJobs();
    var job = jobs[index] || jobs[0];
    var friend = friendOf(job.friend);
    var saved = ctx.saved || {};
    var last = index >= jobs.length - 1;
    var tries = 0;
    var wrong = 0;
    var done = false;
    var cards = '';
    if (ctx.reviewing) {
      var partName = (SHOP_ART[job.answer] && SHOP_ART[job.answer][1]) || job.answer;
      document.body.classList.add('is-shop');
      ctx.root.innerHTML = '<div class="bn-app bs-app" data-bench="1"><main class="bs-stage bn-review-card">' +
          '<div class="bn-review-art">' + shopArt(job.answer) + '</div>' +
          '<div class="bn-review-copy">' +
            '<p><b>You did:</b> You picked the ' + esc(partName) + '.</p>' +
            '<p><b>What happened:</b> ' + esc(job.yay || 'The laptop worked again.') + '</p>' +
            '<p><b>Why it worked:</b> The ' + esc(partName) + ' is the part that does this job.</p>' +
          '</div></main></div>';
      return;
    }
    markBench();
    document.body.classList.add('is-shop');
    ctx.onCleanup(function() {
      document.body.classList.remove('is-shop');
      shopNow = null;
    });
    job.options.forEach(function(id) {
      cards += '<button type="button" class="bs-part" data-part="' + id + '" aria-label="' + esc(SHOP_ART[id][1]) + '">' +
          '<span class="bs-part-frame">' + shopArt(id) + '</span><b>' + esc(SHOP_ART[id][1]) + '</b></button>';
    });
    ctx.root.innerHTML = '<div class="bn-app bs-app" data-bench="1" data-shop="' + esc(job.id) + '">' +
        '<header class="bn-hud bs-hud">' +
          '<a class="bn-back" href="lessons.html">← Lessons</a>' +
          '<span class="bn-title bs-title">Fix-it Shop</span>' +
          '<div class="bs-steps kc-steps" data-xp-steps></div>' +
          (root.ThinkaBasics ? '<button type="button" class="bn-back bn-review" id="bnReview" title="Look at the computer parts again">Computer parts</button>' : '') +
          '<button type="button" class="bn-back" id="bnHelp">Need help</button>' +
        '</header>' +
        '<main class="bs-stage">' +
          '<section class="bs-counter" aria-label="' + esc(friend.name) + '">' +
            '<div class="bs-friend" id="bnShopFriend" data-mood="sad" style="--friend:' + friend.tint + '">' + face(friend.id) +
              '<span class="bs-name">' + esc(friend.name) + '</span></div>' +
            '<p class="bs-say" id="bnShopSay">' + esc(job.story) + '</p>' +
            '<span class="bs-jobs" aria-hidden="true">' + jobs.map(function(j, i) {
              return '<i class="' + (i < index ? 'is-done' : (i === index ? 'is-now' : '')) + '"></i>';
            }).join('') + '</span>' +
          '</section>' +
          '<section class="bs-bench" id="bnShopBench" data-problem="' + esc(job.problem) + '">' +
            shopLaptop(job) +
            '<div class="bs-bot" id="bnBot" aria-hidden="true"></div>' +
          '</section>' +
          '<div class="bs-ask" role="status" aria-live="polite">' +
            '<h1 class="bs-prompt" id="bnPrompt">' + esc(job.ask) + '</h1>' +
            '<p class="bn-sub bs-sub" id="bnSub">Tap it, or drag it to the laptop.</p>' +
          '</div>' +
          '<div class="bs-row">' +
            '<div class="bs-tray" id="bnShopTray" role="group" aria-label="Parts">' + cards + '</div>' +
            '<div class="bs-go">' +
              '<button type="button" class="kc-cta kc-cta--big bs-next" id="bnShopNext" disabled>' +
                (last ? 'All fixed! Finish →' : 'Next friend →') + '</button>' +
            '</div>' +
          '</div>' +
        '</main></div>';
    mountBot('point');
    var app = ctx.root.querySelector('.bs-app');
    var bench = document.getElementById('bnShopBench');
    var spot = document.getElementById('bnShopSpot');
    var say = document.getElementById('bnShopSay');
    var friendEl = document.getElementById('bnShopFriend');
    var next = document.getElementById('bnShopNext');
    var tray = document.getElementById('bnShopTray');
    shopNow = {job: job.id, fixed: false, tries: 0, answer: job.answer};
    var help = document.getElementById('bnHelp');
    if (help) {
      help.addEventListener('click', function() {
        var theirs = document.getElementById('xpHelp');
        if (theirs) {
          theirs.click();
        }
        var on = !!(theirs && theirs.getAttribute('aria-pressed') === 'true');
        help.classList.toggle('is-on', on);
        help.textContent = on ? 'Help is coming' : 'Need help';
      });
    }

    function showFixed(quiet) {
      done = true;
      shopNow.fixed = true;
      bench.classList.add('is-fixed');
      app.classList.add('is-fixed');
      friendEl.setAttribute('data-mood', 'happy');
      say.textContent = job.yay;
      say.classList.add('is-yay');
      document.getElementById('bnPrompt').textContent = last ? 'All 3 friends are happy!' : 'You fixed it!';
      setSub(last ? 'Thinka Bot’s Fix-it Shop is ready for class day.' : 'Thinka Bot says: great fixing!', 'ok');
      Array.prototype.forEach.call(tray.querySelectorAll('.bs-part'), function(btn) {
        btn.disabled = true;
        btn.classList.toggle('is-right', btn.getAttribute('data-part') === job.answer);
        btn.classList.toggle('is-dim', btn.getAttribute('data-part') !== job.answer);
      });
      next.disabled = false;
      next.classList.add('kc-target');
      botPose('cheer');
      if (!quiet) {
        friendEl.classList.remove('is-bounce');
        void friendEl.offsetWidth;
        friendEl.classList.add('is-bounce');
        var box = spot.getBoundingClientRect();
        shopBurst(box.left + box.width / 2, box.top + box.height / 2, 26);
        var fb = friendEl.getBoundingClientRect();
        shopBurst(fb.left + fb.width / 2, fb.top + fb.height / 3, 14);
        sfx('star');
      }
      next.focus();
    }

    /** The right part flies from its card into the glowing spot, then snaps. */
    function flyIn(btn, done2) {
      var img = btn.querySelector('img');
      var from = img.getBoundingClientRect();
      var to = spot.getBoundingClientRect();
      var ghost = img.cloneNode(true);
      ghost.className = 'bs-fly';
      ghost.style.left = from.left + 'px';
      ghost.style.top = from.top + 'px';
      ghost.style.width = from.width + 'px';
      ghost.style.height = from.height + 'px';
      document.body.appendChild(ghost);
      void ghost.offsetWidth;
      var scale = Math.max(0.25, Math.min(1, to.width / from.width));
      ghost.style.transform = 'translate(' + Math.round(to.left + to.width / 2 - from.left - from.width / 2) + 'px,' +
          Math.round(to.top + to.height / 2 - from.top - from.height / 2) + 'px) scale(' + scale.toFixed(2) + ')';
      later(ctx, 560, function() {
        if (ghost.parentNode) {
          ghost.parentNode.removeChild(ghost);
        }
        sfx('snap');
        bench.classList.add('is-snap');
        done2();
      });
    }

    function pick(btn) {
      var id = btn.getAttribute('data-part');
      if (done || ctx.reviewing && saved.fixed) {
        return;
      }
      tries++;
      shopNow.tries = tries;
      if (id !== job.answer) {
        wrong++;
        ctx.recordAttempt(false);
        sfx('bonk');
        botPose('encourage');
        btn.classList.add('is-wrong');
        wobble(btn);
        setSub((job.hints[id] || 'Not that one.') + ' Try another!', 'oops');
        friendEl.classList.remove('is-shake');
        void friendEl.offsetWidth;
        friendEl.classList.add('is-shake');
        if (wrong >= 2) {
          var right = tray.querySelector('.bs-part[data-part="' + job.answer + '"]');
          if (right) {
            right.classList.add('is-hint');
          }
        }
        return;
      }
      done = true;
      ctx.recordAttempt(true);
      btn.classList.add('is-right');
      ctx.saveAnswer({fixed: true, tries: tries, summary: job.label + (tries > 1 ? ' fixed (' + tries + ' tries)' : ' fixed first try')});
      flyIn(btn, function() {
        showFixed(false);
      });
    }

    // Tap, or drag onto the glowing spot. A drag that misses slides back.
    var drag = null;
    function onDown(ev) {
      var btn = ev.target.closest && ev.target.closest('.bs-part');
      if (!btn || btn.disabled || done) {
        return;
      }
      drag = {btn: btn, x: ev.clientX, y: ev.clientY, ghost: null, moved: false};
    }
    function onMove(ev) {
      if (!drag) {
        return;
      }
      var dx = ev.clientX - drag.x;
      var dy = ev.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 10) {
        return;
      }
      if (!drag.moved) {
        drag.moved = true;
        var img = drag.btn.querySelector('img');
        var r = img.getBoundingClientRect();
        drag.ghost = img.cloneNode(true);
        drag.ghost.className = 'bs-drag';
        drag.ghost.style.width = r.width + 'px';
        drag.ghost.style.height = r.height + 'px';
        drag.ox = drag.x - r.left;
        drag.oy = drag.y - r.top;
        document.body.appendChild(drag.ghost);
        drag.btn.classList.add('is-lifted');
        bench.classList.add('is-dragging');
      }
      drag.ghost.style.left = (ev.clientX - drag.ox) + 'px';
      drag.ghost.style.top = (ev.clientY - drag.oy) + 'px';
      var s = spot.getBoundingClientRect();
      var over = ev.clientX > s.left - 40 && ev.clientX < s.right + 40 && ev.clientY > s.top - 40 && ev.clientY < s.bottom + 40;
      bench.classList.toggle('is-over', over);
    }
    function onUp(ev) {
      if (!drag) {
        return;
      }
      var d = drag;
      drag = null;
      bench.classList.remove('is-dragging', 'is-over');
      if (!d.moved) {
        return;
      }
      d.btn.classList.remove('is-lifted');
      d.btn.setAttribute('data-dragged', String(Date.now()));
      if (d.ghost && d.ghost.parentNode) {
        d.ghost.parentNode.removeChild(d.ghost);
      }
      var s = spot.getBoundingClientRect();
      if (ev.clientX > s.left - 40 && ev.clientX < s.right + 40 && ev.clientY > s.top - 40 && ev.clientY < s.bottom + 40) {
        pick(d.btn);
      } else {
        setSub('Drop it on the glowing spot!', 'info');
      }
    }
    tray.addEventListener('pointerdown', onDown);
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    ctx.onCleanup(function() {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
    });
    tray.addEventListener('click', function(ev) {
      var btn = ev.target.closest && ev.target.closest('.bs-part');
      if (!btn || btn.disabled) {
        return;
      }
      if (Date.now() - Number(btn.getAttribute('data-dragged') || 0) < 400) {
        return;
      }
      pick(btn);
    });
    next.addEventListener('click', function() {
      if (next.disabled) {
        return;
      }
      sfx('whoosh');
      ctx.advance();
    });
    if (saved.fixed) {
      // Resume or look back: this friend's laptop is already fixed.
      showFixed(true);
    } else {
      sfx('tap');
      friendEl.classList.add('is-arriving');
    }
  }

  function shopScenes() {
    return shopJobs().map(function(job, i) {
      return {id: 'shop-' + job.id, caption: '', label: job.label, setup: function(ctx) {
        setupShop(ctx, i);
      }};
    });
  }

  function shopFor(band, grade) {
    var g = Number(grade) || 0;
    return g ? g <= 3 : band !== 'senior' && band !== 'intermediate';
  }

  function scenes(band, grade) {
    if (shopFor(band, grade)) {
      return shopScenes();
    }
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

  if (root.document && root.document.addEventListener) {
    root.document.addEventListener('click', function(event) {
      var btn = event.target && event.target.closest && event.target.closest('#bnReview');
      if (btn && root.ThinkaBasics) {
        ThinkaBasics.openReview(document.body.getAttribute('data-band') || 'foundation');
      }
    });
  }

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.bench = {
    id: 'bench',
    scenes: scenes,
    exercise: exercise,
    wipe: true
  };
  root.ThinkaBench = {ensureShift: ensureShift, setupOvertime: setupOvertime,
    faultOf: faultOf, machineCost: machineCost,
    // Grades 1–3 Fix-it Shop.
    face: face, shopJobs: shopJobs, shopFor: shopFor,
    shopState: function() {
      return shopNow ? {job: shopNow.job, fixed: shopNow.fixed, tries: shopNow.tries} : null;
    }};
})(typeof window !== 'undefined' ? window : globalThis);
