/**
 * Thinka Tutorial Coach: a live, non-blocking Level 1 guide.
 *
 * A small Thinka Bot strip sits at the top of the code panel ("Step 1 of 3:
 * Tap ...") with progress dots. The next thing to tap gets a pulsing
 * orange/sun ring and a small "Tap here!" pointer. Nothing blocks the page:
 * children keep tapping the real blocks, and the coach moves on as soon as
 * the program matches the step. It works out the step again on every
 * change, so Reset, Clear or removing a block takes the coach back to the
 * right step. After the last step it lights up the green Run button.
 *
 * Offline-first: no network, no images, no dependencies. Works for the
 * Wave 3-4 Phaser games and for the Blockly games.
 *
 * Direct mode (Cycle 11, the default; Malcolm: "Too much reading yo";
 * "Tutorial on the main screen showing them what to do"): the coach, the
 * level's one-line goal, the "New block!" card and the failure nudge all
 * sit on the game screen (opts.stage), never in the left panel. The bubble
 * says a few big words (a step's `cue`), a hand points at the exact thing to
 * touch ("Tap this"), a see-through copy of the block glides to where a tap
 * puts it, and a step's `look` (a rect or element in the game world) gets a
 * pulsing ring; `demo(on)` lets the game play a short preview in its world.
 * `panelHide` (selectors) leaves the panel holding only blocks, the program
 * and the controls; `panelQuiet` keeps a status line for screen readers
 * only. `direct: false` keeps the old in-panel strip (2D Maze, 3D Maze).
 *
 *   var coach = ThinkaTutorial.mount({
 *     id: 'trafficboss',
 *     panel: '#tbPanel',             // the coach strip goes at the top of this
 *     before: '#tbPalette',          // optional: insert the strip before this child
 *     active: function() { return levelIdx === 0; },   // show only on Level 1
 *     steps: [
 *       {say: 'Tap “Up-Down road light” below.', target: '[data-add="set_ns"]',
 *        done: function() { ... }},
 *       {say: 'Change 2 to 4.', target: function() { return inputEl; },
 *        badge: 'Type 4', action: 'type', want: '4', done: function() { ... }}
 *     ],
 *     detour: function() { return null || {say: 'Oops! ...', target: el, badge: 'Tap ×'}; },
 *     run: {target: '#tbRunBtn', say: 'Awesome! Now press Run to watch it work!'},
 *     next: {target: '#tbNextBtn', say: 'You did it! Tap Next Level.', place: 'right'},
 *     signature: function() { return JSON.stringify(program); },  // optional
 *     stripClass: 'tt-coach--inset'  // optional extra class on the strip
 *   });
 *   ThinkaTutorial.update();   // after the game changes its program (also polled)
 *   ThinkaTutorial.win();      // when Level 1 passes
 *   ThinkaTutorial.destroy();
 *   ThinkaTutorial.state();    // {active, step, total, won, detour, say, action, want}
 *
 * win() celebrates any program that passes (not only the guided one) and
 * stays won until the program changes: `signature` (or, without it, the
 * steps' done() results) is compared with the one saved at the win.
 *
 * A step target can be a CSS selector, an element, or a function returning
 * an element or a page rect {left, top, width, height} (for Phaser canvas
 * pads and Blockly blocks). say / badge / target / want / drop may all be
 * functions.
 *
 * Drag steps (Blockly): {action: 'drag', target: <block rect>, drop: {x, y}}.
 * `drop` is where the dragged block's top-left corner should land (for a
 * snap, the connection point from ThinkaTutorial.blockly.dropUnder()).
 *
 * `run: false` leaves out the Run step (games that check every move at once,
 * like the Puzzle warm-up and the live Laser Vault); `watch: '…'` is then the
 * last line of the "?" card instead of "Press Run".
 *
 * ThinkaTutorial.blockly has helpers that read the workspace through the
 * compiled bundle's window.ThinkaBlocklyBridge (program tree, block / field /
 * flyout rects, connection points, the open field editor).
 *
 * ---------- Guided flow (Rodocodo-style), all optional mount options ----------
 *
 *   level: function() { return levelIdx + 1; },   // 1-based level now open
 *   goalPreview: {icon: 'car', text: 'Goal: Turn the Up-Down light green'},
 *                                   // Level 1: one line + tiny icon in the strip
 *   mechanics: {2: {badge: 'New block!', icon: 'light', title: 'Left-Right road light',
 *                   diagram: [{b: 'Up-Down: Red'}, '→', {b: 'Left-Right: Green'}, '= cars take turns!'],
 *                   target: '#tbPalette [data-add="set_ew"]', tip: 'Tap the new block!'}},
 *   getMechanic: function(levelNum) { ... },       // instead of / as well as `mechanics`
 *   program: '#tbWorkspace',        // the code canvas (run highlights, failure nudge slot)
 *   stage: '.tb-stage-wrap',        // the win card floats over the bottom of this
 *   levelNav: '#tbLevels',          // a tap here cancels the win countdown
 *   resetButtons: '#tbResetBtn, #tbClearBtn',
 *   runButton: '#tbRunBtn'          // defaults to run.target
 *
 * On every level that has a mechanic (and the Level 1 coach is not guiding),
 * a compact "New block!" / "New rule!" card sits in the coach slot with a
 * tiny picture of what the block does, an orange .tt-spotlight ring on the
 * new palette block, a "Show me" button (bouncing hand on the block) and ×.
 * It goes away as soon as the child adds blocks or presses Run.
 *
 *   ThinkaTutorial.mechanicState();  // {visible, level, badge, title, diagram, showingHint, dismissed}
 *
 * A spec may add reveal(why): it runs when the card first shows ('show') and
 * on "Show me" ('hint'); the Blockly games scroll their flyout so the new
 * block is in view (and on 'hint' open its toolbox category).
 * Blockly games mark the block that is running with
 * ThinkaTutorial.blockly.runStep(id, container) (Blockly's own highlight +
 * setRunningStep on the block's SVG group).
 *
 * Win card with auto-advance:
 *
 *   ThinkaTutorial.showWinAutoAdvance({level: 3, nextLevel: 4, isFinal: false, stars: 3,
 *       cheer: 'Awesome! You solved Level 3!', durationMs: 2800,
 *       onNext: function() { selectLevel(3); }, onReplay: function() {}});
 *   ThinkaTutorial.cancelAutoAdvance();
 *   ThinkaTutorial.autoAdvanceState(); // {open, active, remainingMs, totalMs, level, nextLevel, isFinal, cancelled,
 *                                      //  stars, starLine, firstTry, buttonLabel, whatsNextHref}
 *
 * One star rule (Cycle 4): stars come from blocks used against the level's
 * fewest-blocks target (par), the same in every game:
 *
 *   ThinkaTutorial.efficiencyStars(blocks, par);   // 3: blocks <= par, 2: <= par + 2, 1: more
 *   ThinkaTutorial.nextStarLine(blocks, par);      // "Use 1 fewer block for 3 stars!"
 *
 * Pass `blocks` and `par` (and `measure: {one: 'try', many: 'tries'}` for a
 * game that counts something else) to showWinAutoAdvance and the card works
 * out the stars and the next-star line itself. `app` saves the best stars so
 * far (ThinkaTutorial.bestStars(app, level); never lowered).
 *
 * First-try badge: ThinkaTutorial.levelVisit(level) when a level is
 * (re)loaded, ThinkaTutorial.noteRun(pass, level) on every Run press. The
 * card shows "First try!" when the first run of the visit solved it (or pass
 * `firstTry` yourself). It never changes the stars.
 *
 * Final level: the one button is "What's next →" and goes to the Games page
 * (keeps ?lang=). `finalLabel` + `onWhatsNext` send it somewhere else inside
 * the game instead (Maze bonus levels, Movie 2 Free Studio).
 *
 * `?autoadvance=0` keeps the card but never starts the countdown. A tap on a
 * level pill or Reset, or opening another level, cancels it.
 *
 * Run highlights and failure nudges:
 *
 *   ThinkaTutorial.tagRow(rowEl, block);           // when a program row is drawn
 *   ThinkaTutorial.playRun({container: '#tbWorkspace', steps: res.ran, pass: res.pass,
 *       failAt: res.failAt, nudge: {title, message, tip}, onDone: fn});
 *   ThinkaTutorial.setRunningStep(elOrIndexOrBlock, container);
 *   ThinkaTutorial.showFailureNudge({stepEl, message, tip, title, panel, before});
 *   ThinkaTutorial.clearRunHighlights(container);
 *   ThinkaTutorial.runState();       // {runningStep, failedStep, nudge, playing}
 *
 * Misses are jacaranda #8B6CF6, never red. The child's blocks always stay.
 *
 * Three-step hints (Cycle 5): a level's `hints` are up to 3 gentle steps,
 * never the whole answer: a question about the goal, the right kind of
 * block or idea, then a small nudge ({say, glow} puts a sun ring on the
 * useful palette block). Thinka Bot shows them in a bubble beside the Hint
 * button with "Hint 1 of 3" dots, one "Got it" button and a quiet "Another
 * hint" link. A new level starts at Hint 1; hints never change stars or
 * the First-try badge.
 *
 *   ThinkaTutorial.hintButton({button: '#fbHintBtn', level: function() { return idx + 1; },
 *       hints: function(lv) { return LEVELS[lv - 1].hints; }, glowFor: chip});
 *   ThinkaTutorial.showHint(hints, 2, {level: 3, anchor: '#fbHintBtn'});
 *   ThinkaTutorial.hintState();   // {open, level, step, total, seen, text, label, more, glow}
 *   ThinkaTutorial.closeHint(); ThinkaTutorial.resetHints();
 *
 * One-line mission (Cycle 6): every level shows one short, verb-first goal
 * with a small icon in a soft circle at the top of the level panel. The
 * longer level text stays below it, smaller. On Level 1 the coach strip
 * drops its own "Goal: ..." preview while the mission line shows.
 *
 *   ThinkaTutorial.missionLine('🌻', 'Plant all 4 seeds', {into: '#fbGoal', desc: '#fbLevelDesc', id: 'farmbot'});
 *   ThinkaTutorial.missionState();   // {visible, icon, text, words, size, game}
 *
 * "?" Show me how again (Cycle 6): a quiet round button beside Hint opens
 * the level's intro again (Level 1 tutorial steps, else the level's "New
 * block!" / "New rule!" card with the block glowing, else Thinka Bot's
 * "How to play" card). One "Got it" closes it; never touches stars.
 *
 *   ThinkaTutorial.helpButton({near: '#fbHintBtn', level: function() { return idx + 1; },
 *       howTo: {title: 'How to play Farm Bot', steps: [{icon: '👆', text: '…'}]}, hidden: fn});
 *   ThinkaTutorial.openHelp(); ThinkaTutorial.closeHelp();
 *   ThinkaTutorial.helpState();   // {open, kind: 'tutorial'|'new-block'|'how', badge, title, steps, buttons, button, glow}
 */
(function(root) {
  'use strict';

  var doc = root.document;
  var current = null;

  function val(x, self) {
    return typeof x === 'function' ? x.call(self) : x;
  }

  function el(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /**
   * Thinka Bot (common/thinka-bot.js) inside a coach / nudge / win slot, in a
   * pose. Without ThinkaBot on the page the slot keeps the 🤖 emoji.
   * The pose class is set directly (not ThinkaBot.setPose) so its 400 ms
   * anti-flicker guard, shared by every bot on the page, never skips one.
   */
  function botPose(host, pose) {
    if (!host) return;
    var TB = root.ThinkaBot;
    var name = TB && TB.poseName ? TB.poseName(pose) : pose;
    if (host.getAttribute('data-pose') === name && host.firstChild) return;
    host.setAttribute('data-pose', name);
    var svg = host.querySelector ? host.querySelector('svg.tb') : null;
    if (svg) {
      svg.setAttribute('class', 'tb tb--' + name);
      svg.setAttribute('data-pose', name);
      return;
    }
    if (TB && typeof TB.svg === 'function') {
      host.innerHTML = TB.svg('', name);
      host.classList.add('has-tb');
      svg = host.querySelector('svg.tb');
      // The sleeping "zz" letters never show here; drop them so the slot
      // adds no stray words to the strip's text.
      var zz = host.querySelector('.tb-zzz');
      if (zz && zz.parentNode) zz.parentNode.removeChild(zz);
      if (svg) {
        svg.setAttribute('data-pose', name);
        svg.setAttribute('aria-hidden', 'true');
        svg.removeAttribute('role');
      }
    } else {
      host.textContent = '\uD83E\uDD16';
    }
  }

  function botSlot(cls, pose) {
    var e = el('span', cls);
    e.setAttribute('aria-hidden', 'true');
    botPose(e, pose);
    return e;
  }

  function find(target, self) {
    var t = val(target, self);
    if (!t) return null;
    if (typeof t === 'string') {
      var list = doc.querySelectorAll(t);
      for (var i = 0; i < list.length; i++) {
        if (visible(list[i])) return list[i];
      }
      return list[0] || null;
    }
    return t;
  }

  function isElement(t) {
    return !!(t && t.nodeType === 1);
  }

  function visible(e) {
    if (!isElement(e) || e.hidden || !e.isConnected) return false;
    var r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  /** Nearest ancestor that scrolls on its own (never the page). */
  function scroller(e) {
    var p = e.parentElement;
    while (p && p !== doc.body && p !== doc.documentElement) {
      var cs = root.getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
      p = p.parentElement;
    }
    return null;
  }

  /** Bring a target into view inside its own scroll box, without moving the page. */
  function reveal(e) {
    var box = scroller(e);
    if (!box) return;
    var r = e.getBoundingClientRect();
    var b = box.getBoundingClientRect();
    if (r.top < b.top + 4) box.scrollTop -= (b.top + 4 - r.top);
    else if (r.bottom > b.bottom - 4) box.scrollTop += (r.bottom - b.bottom + 4);
  }

  /** The part of the target's rect that is actually on screen (clipped by scroll boxes). */
  function shownRect(e) {
    var r = e.getBoundingClientRect();
    var left = r.left, top = r.top, right = r.right, bottom = r.bottom;
    var p = e.parentElement;
    while (p && p !== doc.body && p !== doc.documentElement) {
      var cs = root.getComputedStyle(p);
      if (cs.overflowY !== 'visible' || cs.overflowX !== 'visible') {
        var b = p.getBoundingClientRect();
        left = Math.max(left, b.left); top = Math.max(top, b.top);
        right = Math.min(right, b.right); bottom = Math.min(bottom, b.bottom);
      }
      p = p.parentElement;
    }
    right = Math.min(right, root.innerWidth); bottom = Math.min(bottom, root.innerHeight);
    left = Math.max(left, 0); top = Math.max(top, 0);
    if (right - left < 4 || bottom - top < 4) return null;
    return {left: left, top: top, right: right, bottom: bottom, width: right - left, height: bottom - top};
  }

  function findAll(target, self) {
    var t = val(target, self);
    if (!t) return [];
    if (typeof t === 'string') {
      try { return Array.prototype.slice.call(doc.querySelectorAll(t)); } catch (e) { return []; }
    }
    if (Array.isArray(t)) return t.filter(isElement);
    return isElement(t) ? [t] : [];
  }

  /** The panel's first child, after the level's mission line (Cycle 6) when it leads. */
  function firstAfterMission(panel) {
    var f = panel.firstChild;
    while (f && f.nodeType !== 1) f = f.nextSibling;
    return f && f.classList && f.classList.contains('tt-mission') ? f.nextSibling : panel.firstChild;
  }

  function closestSel(node, sel) {
    if (!sel || !node || !node.closest) return null;
    try { return node.closest(sel); } catch (e) { return null; }
  }

  function now() { return Date.now(); }

  /* ---------- Direct mode: the game screen hosts the tutorial ---------- */

  /** The overlay layer on the game screen (one per stage). */
  function stageBarIn(host) {
    for (var i = 0; i < host.children.length; i++) {
      if (host.children[i].classList.contains('tt-stagebar')) return host.children[i];
    }
    if (root.getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.classList.add('tt-stage-host');
    var bar = el('div', 'tt-stagebar');
    host.appendChild(bar);
    return bar;
  }

  /** Every mission line on the page moves to the top of the game screen. */
  function adoptMissions(bar) {
    var all = doc.querySelectorAll('.tt-mission');
    for (var i = all.length - 1; i >= 0; i--) {
      if (all[i].parentNode !== bar) bar.insertBefore(all[i], bar.firstChild);
    }
  }

  /** A few big words for the bubble: the step's own `cue`, else a short line. */
  function shortCue(kind, say) {
    if (kind === 'run') return 'Ready? Run it and watch!';
    if (kind === 'detour') return 'Oops! Take that block out.';
    if (kind === 'win') return 'You did it!';
    var parts = String(say || '').replace(/^\W*🎉\s*/, '').split(/(?<=[.!?])\s+/).filter(Boolean);
    if (!parts.length) return '';
    var first = parts[0];
    return missionWords(first) <= 8 ? first : parts[parts.length - 1];
  }

  var directCss = null;
  function directStyles(hide, quiet, next) {
    if (!doc.head) return;
    if (!directCss) {
      directCss = el('style');
      directCss.id = 'tt-direct-style';
      doc.head.appendChild(directCss);
    }
    var css = '';
    if (hide) css += 'body.tt-direct ' + String(hide).split(',').join(', body.tt-direct ') + ' { display: none !important; }\n';
    // The panel's Next button waits until the level is done (one primary button).
    if (next) css += 'body.tt-direct:not(.tt-level-done) ' + String(next).split(',').join(', body.tt-direct:not(.tt-level-done) ') + ' { display: none !important; }\n';
    if (quiet) {
      css += 'body.tt-direct ' + String(quiet).split(',').join(', body.tt-direct ') +
          ' { position: absolute !important; width: 1px !important; height: 1px !important; min-height: 0 !important;' +
          ' padding: 0 !important; margin: -1px !important; overflow: hidden !important; clip: rect(0 0 0 0) !important;' +
          ' white-space: nowrap !important; border: 0 !important; }\n';
    }
    directCss.textContent = css;
  }

  function Coach(opts) {
    this.opts = opts || {};
    this.steps = this.opts.steps || [];
    this.won = false;
    this.key = '';
    this.targetEl = null;
    this.total = this.steps.length + (this.opts.run === false ? 0 : 1);
    this.info = {active: false, step: 0, total: this.total, won: false, detour: false, say: '', action: '', want: null};
    this.mech = null;
    this.mechKey = '';
    this.spotEls = [];
    this.lastLevel = undefined;
    this.lastSig = undefined;
    this.direct = this.opts.direct !== false;
    this.build();
    var self = this;
    this.onEvent = function() { self.schedule(); };
    this.onResize = function() { self.place(); self.placeHand(); placeAdv(); };
    // Capture phase: runs before the game's own handlers re-render anything.
    this.onCapture = function(ev) { self.captureClick(ev); };
    ['click', 'change', 'input', 'pointerup', 'keyup'].forEach(function(type) {
      doc.addEventListener(type, self.onEvent, false);
    });
    doc.addEventListener('click', this.onCapture, true);
    root.addEventListener('resize', this.onResize);
    this.timer = root.setInterval(function() { self.update(); }, this.opts.poll || 400);
    this.update();
  }

  Coach.prototype.build = function() {
    var o = this.opts;
    var strip = el('div', 'tt-coach' + (o.stripClass ? ' ' + o.stripClass : ''));
    strip.setAttribute('role', 'status');
    strip.setAttribute('aria-live', 'polite');
    if (o.id) strip.setAttribute('data-tutorial', o.id);
    strip.hidden = true;
    // Thinka Bot points the way (thinks on a detour, cheers on the win).
    var bot = botSlot('tt-coach-bot', 'point');
    this.botEl = bot;
    var body = el('div', 'tt-coach-body');
    var top = el('div', 'tt-coach-top');
    this.kickerEl = el('div', 'tt-coach-kicker');
    top.appendChild(this.kickerEl);
    // Level 1 goal preview: a tiny picture and one plain line ("Goal: ...").
    this.goalEl = el('div', 'tt-coach-goal');
    this.goalEl.hidden = true;
    top.appendChild(this.goalEl);
    this.sayEl = el('div', 'tt-coach-say');
    body.appendChild(top);
    body.appendChild(this.sayEl);
    this.dotsEl = el('ol', 'tt-coach-dots');
    this.dotsEl.setAttribute('aria-hidden', 'true');
    strip.appendChild(bot);
    strip.appendChild(body);
    strip.appendChild(this.dotsEl);
    this.strip = strip;

    var panel = find(o.panel);
    var before = o.before ? find(o.before) : null;
    var host = this.direct ? find(o.coachStage || o.stage) : null;
    this.stageHost = isElement(host) ? host : null;
    if (this.stageHost) {
      // Direct mode: the bubble lives on the game screen, not in the panel.
      this.stageBar = stageBarIn(this.stageHost);
      this.stageBar.appendChild(strip);
      adoptMissions(this.stageBar);
      doc.body.classList.add('tt-direct');
      if (o.stageBarAt === 'bottom') this.stageBar.classList.add('prefer-bottom', 'at-bottom');
      directStyles(o.panelHide, o.panelQuiet, o.nextButton);
    } else if (panel) {
      if (before && before.parentNode === panel) panel.insertBefore(strip, before);
      else panel.insertBefore(strip, firstAfterMission(panel));
    }

    this.pointer = el('div', 'tt-pointer');
    this.pointer.setAttribute('aria-hidden', 'true');
    this.pointer.hidden = true;
    // A bouncing hand that points at the exact thing to tap, plus the words.
    this.pointerHand = el('span', 'tt-pointer-hand', '👇');
    this.pointerText = el('span', 'tt-pointer-text');
    this.pointer.appendChild(this.pointerHand);
    this.pointer.appendChild(this.pointerText);
    this.ring = el('div', 'tt-ring');
    this.ring.setAttribute('aria-hidden', 'true');
    this.ring.hidden = true;
    doc.body.appendChild(this.ring);
    doc.body.appendChild(this.pointer);
    // Show, don't tell: a see-through copy of the block glides to where a
    // tap puts it, and a ring pulses on the thing in the game world.
    this.ghost = el('div', 'tt-ghost');
    this.ghost.setAttribute('aria-hidden', 'true');
    this.ghost.hidden = true;
    this.look = el('div', 'tt-look');
    this.look.setAttribute('aria-hidden', 'true');
    this.look.hidden = true;
    doc.body.appendChild(this.ghost);
    doc.body.appendChild(this.look);
    this.buildMech(panel, before);
  };

  /** "New block!" / "New rule!" card: same slot as the strip, right after it. */
  Coach.prototype.buildMech = function(panel, before) {
    var self = this;
    var card = el('div', 'tt-mech');
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');
    if (this.opts.id) card.setAttribute('data-tutorial-mech', this.opts.id);
    card.hidden = true;
    this.mechBadgeEl = el('span', 'tt-mech-badge');
    var body = el('div', 'tt-mech-body');
    this.mechTitleEl = el('div', 'tt-mech-title');
    this.mechDiagramEl = el('div', 'tt-mech-diagram');
    body.appendChild(this.mechTitleEl);
    body.appendChild(this.mechDiagramEl);
    this.mechShowBtn = el('button', 'tt-mech-show', 'Show me');
    this.mechShowBtn.type = 'button';
    this.mechShowBtn.setAttribute('data-tt-action', 'show-me');
    var x = el('button', 'tt-mech-x', '×');
    x.type = 'button';
    x.setAttribute('data-tt-action', 'dismiss');
    x.setAttribute('aria-label', 'Close the new block tip');
    card.appendChild(this.mechBadgeEl);
    card.appendChild(body);
    card.appendChild(this.mechShowBtn);
    card.appendChild(x);
    this.mechShowBtn.addEventListener('click', function(ev) {
      ev.stopPropagation();
      self.showMeHint();
    });
    x.addEventListener('click', function(ev) {
      ev.stopPropagation();
      self.dismissMech('close');
    });
    if (this.stageBar) {
      this.stageBar.appendChild(card);
    } else if (panel) {
      if (this.strip.parentNode === panel) panel.insertBefore(card, this.strip.nextSibling);
      else panel.insertBefore(card, firstAfterMission(panel));
    }
    this.mechEl = card;
    var hand = el('div', 'tt-hint-hand');
    hand.setAttribute('aria-hidden', 'true');
    hand.hidden = true;
    this.handIconEl = el('span', 'tt-hint-hand-ico', '👇');
    this.handTextEl = el('span', 'tt-hint-hand-text', 'Tap this block!');
    hand.appendChild(this.handIconEl);
    hand.appendChild(this.handTextEl);
    doc.body.appendChild(hand);
    this.handEl = hand;
  };

  Coach.prototype.schedule = function() {
    var self = this;
    if (this.pending) return;
    this.pending = root.setTimeout(function() {
      self.pending = null;
      self.update();
      // Phaser canvases change their state on their own frame; look again shortly.
      root.setTimeout(function() { if (current === self) self.update(); }, 120);
    }, 30);
  };

  Coach.prototype.isActive = function() {
    var a = this.opts.active;
    try { return a ? !!a() : true; } catch (e) { return false; }
  };

  Coach.prototype.sig = function() {
    if (this.opts.signature) {
      try { return String(this.opts.signature()); } catch (e) { return ''; }
    }
    var self = this;
    return this.steps.map(function(s) { return self.done(s) ? 1 : 0; }).join('');
  };

  Coach.prototype.done = function(step) {
    try { return !!step.done.call(step); } catch (e) { return false; }
  };

  /** Work out what the child should do next. */
  Coach.prototype.compute = function() {
    var i;
    var at = this.steps.length;
    for (i = 0; i < this.steps.length; i++) {
      if (!this.done(this.steps[i])) { at = i; break; }
    }
    var detour = null;
    if (this.opts.detour) {
      try { detour = this.opts.detour(); } catch (e) { detour = null; }
    }
    if (this.won && this.sig() !== this.wonSig) this.won = false;
    if (this.won) return {kind: 'win', index: this.steps.length + 1, step: this.opts.next || {}};
    if (detour) {
      return {kind: 'detour', index: at, step: detour};
    }
    if (at < this.steps.length) return {kind: 'step', index: at, step: this.steps[at]};
    if (this.opts.run === false) {
      // No Run button: the game checks the last move itself and calls win().
      var last = this.steps.length - 1;
      return {kind: 'step', index: Math.max(0, last), step: this.steps[last] || {}};
    }
    return {kind: 'run', index: this.steps.length, step: this.opts.run || {}};
  };

  Coach.prototype.update = function() {
    if (current !== this) return;
    this.track();
    var active = this.isActive();
    this.updateCoach(active);
    this.updateMech(active);
  };

  /** 1-based level number from opts.level (null when the game does not say). */
  Coach.prototype.levelNum = function() {
    if (!this.opts.level) return null;
    try {
      var n = this.opts.level();
      return n == null ? null : n;
    } catch (e) { return null; }
  };

  /** What the program looks like now (to notice edits). */
  Coach.prototype.progSig = function() {
    if (this.opts.signature) {
      try { return String(this.opts.signature()); } catch (e) { return ''; }
    }
    var box = this.opts.program ? find(this.opts.program) : null;
    if (box) return box.children.length + ':' + box.textContent;
    return this.sig();
  };

  /** Notice a new level, or the child changing the program. */
  Coach.prototype.track = function() {
    var lv = this.levelNum();
    var sig = this.progSig();
    if (lv !== this.lastLevel) {
      var first = this.lastLevel === undefined;
      this.lastLevel = lv;
      this.lastSig = sig;
      this.mech = {level: lv, spec: this.mechFor(lv), dismissed: false, hint: false, by: '',
        baseSig: sig, settle: now() + 350};
      this.mechKey = '';
      if (!first) {
        // A new level: nothing from the old one may linger.
        if (adv.open) api.cancelAutoAdvance();
        api.clearRunHighlights();
      }
      return;
    }
    if (sig === this.lastSig) return;
    this.lastSig = sig;
    var m = this.mech;
    if (m && !m.dismissed) {
      // The game may still be loading the level's starter blocks.
      if (now() < m.settle) m.baseSig = sig;
      else if (sig !== m.baseSig) this.dismissMech('edit');
    }
    if (run.nudgeSig != null || run.playing) api.clearRunHighlights();
    if (adv.open && adv.active && sig !== adv.sig) pauseAdv();
  };

  Coach.prototype.captureClick = function(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var o = this.opts;
    var runSel = o.runButton || (o.run && typeof o.run.target === 'string' ? o.run.target : null);
    if (runSel && closestSel(t, runSel)) this.dismissMech('run');
    if (adv.open && ((o.levelNav && closestSel(t, o.levelNav)) || (o.resetButtons && closestSel(t, o.resetButtons)))) {
      api.cancelAutoAdvance();
    }
  };

  Coach.prototype.updateCoach = function(active) {
    if (!active) {
      this.won = false;
      this.hide();
      this.info = {active: false, step: 0, total: this.total, won: false, detour: false, say: '', action: '', want: null};
      return;
    }
    this.updateGoal();
    var now = this.compute();
    var s = now.step || {};
    var total = this.total;
    var stepNo = Math.min(now.index + 1, total);
    var say = val(s.say, s) || '';
    var badge = val(s.badge, s);
    if (!badge) {
      badge = now.kind === 'run' ? 'Press Run!' : (now.kind === 'win' ? 'Next!' : (now.kind === 'detour' ? 'Tap ×' : 'Tap this'));
    }
    if (!say) {
      if (now.kind === 'run') say = 'Awesome! Now press Run to watch it work!';
      else if (now.kind === 'win') say = '🎉 You did it! Tap Next Level when you are ready.';
    }
    // With a goal preview beside it, the kicker is just the step count so
    // both fit on one line.
    var head = this.opts.goalPreview && !missionShown() ? '' : (this.opts.title || 'Level 1 tutorial');
    var kicker = (head ? head + ' · ' : '') +
        (now.kind === 'win' ? 'Done!' : ('Step ' + stepNo + ' of ' + total));
    if ((badge === 'Tap this' || badge === 'Tap here!') && val(s.action, s) === 'drag') badge = 'Drag this';
    var cue = val(s.cue, s) || shortCue(now.kind, say);
    var key = [now.kind, now.index, say, kicker, cue].join('|');
    if (key !== this.key) {
      this.key = key;
      this.kickerEl.textContent = kicker;
      // Direct mode: a few big words; the full sentence stays for screen readers and "?".
      this.sayEl.textContent = this.stageBar ? cue : say;
      if (this.stageBar) this.strip.setAttribute('aria-label', kicker + '. ' + say);
      this.runDemo(s);
      this.strip.className = 'tt-coach' + (this.stageBar ? ' tt-coach--stage' : (this.opts.stripClass ? ' ' + this.opts.stripClass : '')) +
          (now.kind === 'detour' ? ' is-detour' : '') +
          (now.kind === 'run' ? ' is-run' : '') + (now.kind === 'win' ? ' is-win' : '');
      botPose(this.botEl, now.kind === 'detour' ? 'think' : (now.kind === 'win' ? 'cheer' : 'point'));
      this.dotsEl.innerHTML = '';
      for (var d = 0; d < total; d++) {
        var li = el('li');
        if (now.kind === 'win' || d < now.index) li.className = 'done';
        else if (d === now.index) li.className = now.kind === 'detour' ? 'now oops' : 'now';
        this.dotsEl.appendChild(li);
      }
    }
    // Direct mode: once the level is won the win card does the cheering and
    // holds the one Next button, so the bubble steps aside (no second cheer).
    var quietWin = !!(this.stageBar && now.kind === 'win');
    this.strip.hidden = quietWin;
    if (this.stageBar) this.stageBar.classList.toggle('has-coach', !quietWin);
    // Narrow panels: the "Step 1 of 3" words already show progress, so the
    // dots step aside and the kicker + goal keep to one 14px line.
    var sw = this.strip.offsetWidth;
    this.strip.classList.toggle('is-narrow', sw > 0 && sw < 480);
    // Classic Blockly help pop-ups wait while the coach is guiding Level 1.
    doc.body.classList.add('tt-coach-on');
    this.badgeText = badge;
    this.kind = now.kind;
    this.target = s.target;
    this.stepRef = s;
    this.info = {
      active: true, step: stepNo, total: total, won: this.won, detour: now.kind === 'detour',
      kind: now.kind, say: say, cue: this.stageBar ? cue : say, direct: !!this.stageBar,
      action: val(s.action, s) || (now.kind === 'run' ? 'run' : 'tap'),
      want: s.want != null ? val(s.want, s) : null,
      drop: s.drop != null ? val(s.drop, s) : null
    };
    this.place();
  };

  Coach.prototype.clearTarget = function() {
    if (this.targetEl) {
      this.targetEl.classList.remove('tt-target', 'tt-target--run', 'tt-target--oops');
      this.targetEl = null;
    }
  };

  Coach.prototype.hide = function() {
    this.strip.hidden = true;
    doc.body.classList.remove('tt-coach-elsewhere');
    if (this.stageBar) this.stageBar.classList.remove('has-coach');
    doc.body.classList.remove('tt-coach-on');
    this.pointer.hidden = true;
    this.ring.hidden = true;
    this.ghost.hidden = true;
    doc.body.classList.remove('tt-ghost-on');
    this.look.hidden = true;
    this.runDemo(null);
    this.clearTarget();
    this.key = '';
  };

  /** A step's demo(on): the game plays a short preview in its own world. */
  Coach.prototype.runDemo = function(step) {
    if (this.demoStep === step) return;
    var prev = this.demoStep;
    this.demoStep = step || null;
    if (prev && typeof prev.demo === 'function') { try { prev.demo.call(prev, false); } catch (e) {} }
    if (step && typeof step.demo === 'function') { try { step.demo.call(step, true); } catch (e) {} }
  };

  /** Ring on the thing in the game world this step is about (step.look). */
  Coach.prototype.placeLook = function() {
    var lk = this.look;
    var s = this.stepRef;
    var t = this.stageBar && s && s.look ? find(s.look, s) : null;
    var r = null;
    if (isElement(t)) r = visible(t) ? shownRect(t) : null;
    else if (t && t.width > 0 && t.height > 0) r = {left: t.left, top: t.top, width: t.width, height: t.height};
    if (!r) { lk.hidden = true; return; }
    var ls = lk.style;
    ls.left = Math.round(r.left - 6) + 'px';
    ls.top = Math.round(r.top - 6) + 'px';
    ls.width = Math.round(r.width + 12) + 'px';
    ls.height = Math.round(r.height + 12) + 'px';
    lk.hidden = false;
  };

  /**
   * Show what a tap does: a see-through copy of the palette block glides
   * into the program, again and again, until the child does it. Blockly
   * drag steps glide an outline from the block to its drop point.
   */
  Coach.prototype.placeGhost = function(t, rect) {
    var g = this.ghost;
    var action = this.info && this.info.action;
    var dest = null;
    var palette = isElement(t) && t.closest ? t.closest('.tt-palette, [data-tt-palette]') : null;
    if (this.stageBar && this.kind === 'step' && rect) {
      if (action === 'tap' && palette) {
        var box = this.opts.program ? find(this.opts.program) : null;
        if (box && visible(box)) {
          var br = box.getBoundingClientRect();
          var rows = [].filter.call(box.children, function(c) {
            return c.nodeType === 1 && !c.classList.contains('tt-empty') && !c.classList.contains('tb-drop-slot') && c.offsetHeight > 0;
          });
          var last = rows.length ? rows[rows.length - 1].getBoundingClientRect() : null;
          var y = last ? Math.min(br.bottom - rect.height - 4, last.bottom + 4) : br.top + 10;
          dest = {x: br.left + 10, y: Math.max(br.top + 4, y)};
        }
      } else if (action === 'drag' && this.info.drop) {
        dest = {x: this.info.drop.x, y: this.info.drop.y};
      }
    }
    doc.body.classList.toggle('tt-ghost-on', !!dest);
    if (!dest) { g.hidden = true; return; }
    var key = this.key + '|' + Math.round(rect.left) + ',' + Math.round(rect.top);
    if (g.__key !== key) {
      g.__key = key;
      g.innerHTML = '';
      if (isElement(t)) {
        var copy = t.cloneNode(true);
        copy.removeAttribute('id');
        [].forEach.call(copy.querySelectorAll('[id]'), function(n) { n.removeAttribute('id'); });
        copy.classList.remove('tt-target', 'tt-target--run', 'tt-target--oops', 'tt-spotlight', 'tt-spotlight--hint', 'tb-is-dragging');
        copy.setAttribute('tabindex', '-1');
        // Outside the palette the block loses its styles: carry them over.
        var cs = root.getComputedStyle(t);
        ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'backgroundImage',
          'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderRadius', 'padding', 'display',
          'alignItems', 'justifyContent', 'gap', 'textAlign', 'whiteSpace'].forEach(function(k) { copy.style[k] = cs[k]; });
        copy.style.width = Math.round(rect.width) + 'px';
        copy.style.height = Math.round(rect.height) + 'px';
        copy.style.margin = '0';
        copy.style.boxSizing = 'border-box';
        g.appendChild(copy);
        g.classList.remove('is-outline');
      } else {
        g.classList.add('is-outline');
        g.style.width = Math.round(rect.width) + 'px';
        g.style.height = Math.round(rect.height) + 'px';
      }
      g.appendChild(el('span', 'tt-ghost-hand', '👆'));
    }
    g.style.left = Math.round(rect.left) + 'px';
    g.style.top = Math.round(rect.top) + 'px';
    g.style.setProperty('--tt-gx', Math.round(dest.x - rect.left) + 'px');
    g.style.setProperty('--tt-gy', Math.round(dest.y - rect.top) + 'px');
    g.hidden = false;
  };

  /** Ring + pointer badge next to the target, kept fully on screen. */
  Coach.prototype.place = function() {
    // (The win check comes first: in direct mode the bubble is hidden on a win.)
    if (this.stageBar && this.kind === 'win') {
      // The win card holds the one Next button: no second pointer.
      this.clearTarget();
      this.pointer.hidden = true;
      this.ring.hidden = true;
      this.ghost.hidden = true;
      doc.body.classList.remove('tt-ghost-on', 'tt-coach-elsewhere');
      this.look.hidden = true;
      return;
    }
    if (this.strip.hidden) return;
    var t = find(this.target, this.stepRef);
    var rect = null;
    if (isElement(t)) {
      this.ring.hidden = true;
      if (t !== this.targetEl) {
        this.clearTarget();
        this.targetEl = t;
      }
      t.classList.add('tt-target');
      t.classList.toggle('tt-target--run', this.kind === 'run' || this.kind === 'win');
      t.classList.toggle('tt-target--oops', this.kind === 'detour');
      if (visible(t)) {
        reveal(t);
        rect = shownRect(t);
      }
    } else {
      this.clearTarget();
      if (t && t.width > 0 && t.height > 0) {
        rect = {left: t.left, top: t.top, width: t.width, height: t.height, right: t.left + t.width, bottom: t.top + t.height};
        var rs = this.ring.style;
        rs.left = Math.round(rect.left - 4) + 'px';
        rs.top = Math.round(rect.top - 4) + 'px';
        rs.width = Math.round(rect.width + 8) + 'px';
        rs.height = Math.round(rect.height + 8) + 'px';
        this.ring.hidden = false;
      } else {
        this.ring.hidden = true;
      }
    }
    var p = this.pointer;
    this.placeLook();
    this.placeGhost(t, rect);
    // The empty program's hand points at the palette only when that is the next thing.
    var palStep = !!(this.stageBar && isElement(t) && t.closest && t.closest('.tt-palette, [data-tt-palette]'));
    doc.body.classList.toggle('tt-coach-elsewhere', !!this.stageBar && !palStep);
    if (!rect) { p.hidden = true; if (this.stageBar) this.dodge(null, null); return; }
    if (this.pointerText.textContent !== this.badgeText) this.pointerText.textContent = this.badgeText;
    p.className = 'tt-pointer' + (this.kind === 'run' || this.kind === 'win' ? ' is-run' : '') +
        (this.kind === 'detour' ? ' is-oops' : '');
    p.hidden = false;
    var pw = p.offsetWidth, ph = p.offsetHeight;
    var gap = 10;
    // Wide targets: point near the right end and let the badge hang to the right,
    // so the "1 Pick blocks" style labels on the left stay readable.
    var wide = rect.width > 110;
    var cx = wide ? rect.right - Math.min(26, rect.width * 0.2) : rect.left + rect.width / 2;
    var below = rect.top - ph - gap < 4;
    var top = below ? rect.bottom + gap : rect.top - ph - gap;
    top = Math.max(4, Math.min(root.innerHeight - ph - 4, top));
    var left = Math.max(4, Math.min(root.innerWidth - pw - 4, wide ? cx - 20 : cx - pw / 2));
    if (below) p.classList.add('is-below');
    var sideTop = Math.max(4, Math.min(root.innerHeight - ph - 4, rect.top + rect.height / 2 - ph / 2));
    // place: 'right' puts the badge beside the target (arrow pointing left) when it fits.
    if (val(this.stepRef && this.stepRef.place, this.stepRef) === 'right' &&
        rect.right + gap + pw <= root.innerWidth - 4) {
      p.classList.remove('is-below');
      p.classList.add('is-right');
      left = rect.right + gap;
      top = sideTop;
    } else {
      // Never on a heading (Cycle 12: "Pick blocks" read "Pick blo" under the
      // pill). Try above, below, then beside the target; keep the first spot
      // that covers no heading words.
      var heads = headingRects(p);
      var spots = [{cls: below ? 'is-below' : '', left: left, top: top}];
      if (!below && rect.bottom + gap + ph <= root.innerHeight - 4) spots.push({cls: 'is-below', left: left, top: rect.bottom + gap});
      if (rect.right + gap + pw <= root.innerWidth - 4) spots.push({cls: 'is-right', left: rect.right + gap, top: sideTop});
      // Cycle 16 review: prefer a spot that also leaves the other blocks in
      // the palette readable ("Tap Repeat until" sat on "Turn left"); if no
      // spot does, fall back to the first one that keeps headings clear.
      var sibs = siblingChipRects(t);
      var pick = -1;
      for (var sj = 0; sibs.length && sj < spots.length; sj++) {
        var bx = {left: spots[sj].left, top: spots[sj].top, right: spots[sj].left + pw, bottom: spots[sj].top + ph};
        if (!coversAny(bx, heads) && !coversAny(bx, sibs)) { pick = sj; break; }
      }
      for (var si = Math.max(0, pick); si < spots.length; si++) {
        var sp = spots[si];
        if (!coversAny({left: sp.left, top: sp.top, right: sp.left + pw, bottom: sp.top + ph}, heads)) {
          if (si > 0) {
            p.classList.remove('is-below', 'is-right');
            if (sp.cls) p.classList.add(sp.cls);
            left = sp.left;
            top = sp.top;
          }
          break;
        }
      }
    }
    p.style.left = Math.round(left) + 'px';
    p.style.top = Math.round(top) + 'px';
    p.style.setProperty('--tt-arrow-x', Math.round(Math.max(12, Math.min(pw - 12, cx - left))) + 'px');
    var hand = p.classList.contains('is-right') ? '👈' : (p.classList.contains('is-below') ? '👆' : '👇');
    if (this.pointerHand.textContent !== hand) this.pointerHand.textContent = hand;
    this.dodge(rect, {left: left, top: top, right: left + pw, bottom: top + ph});
  };

  // Words that a "Tap this" pill must never cover: step headings, panel and
  // card titles. Rects of the words themselves (not their whole rows).
  var HEADING_SEL = '.tt-step-label, h1, h2, h3, h4, [role="heading"]';
  function headingRects(skip) {
    var out = [];
    if (!doc || !doc.querySelectorAll || !doc.createRange) return out;
    var list = doc.querySelectorAll(HEADING_SEL);
    for (var i = 0; i < list.length; i++) {
      var h = list[i];
      if ((skip && skip.contains(h)) || !visible(h) ||
          (h.closest && h.closest('.tt-pointer, .tt-win, .tt-coach, .tt-hint, .tt-help'))) continue;
      var range = doc.createRange();
      range.selectNodeContents(h);
      var rs = range.getClientRects();
      for (var k = 0; k < rs.length; k++) {
        if (rs[k].width > 0 && rs[k].height > 0) out.push(rs[k]);
      }
    }
    return out;
  }
  /**
   * The other tappable blocks beside a palette target (their labels must stay
   * readable under a "Tap this" pill). Empty when the target is not a chip.
   */
  function siblingChipRects(t) {
    var out = [];
    if (!isElement(t) || !t.closest) return out;
    var pal = t.closest('.tt-palette, [data-tt-palette]');
    if (!pal) return out;
    var list = pal.querySelectorAll('[data-add], button, [role="button"]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el === t || el.contains(t) || t.contains(el) || !visible(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push(r);
    }
    return out;
  }
  function coversAny(box, rects) {
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      if (box.right > r.left + 1 && box.left < r.right - 1 && box.bottom > r.top + 1 && box.top < r.bottom - 1) return true;
    }
    return false;
  }

  /**
   * Direct mode: the bubble never sits on the thing to touch. When the
   * target, its hand or the world ring is under the bubble at the top of the
   * game screen, the bubble moves to the bottom.
   */
  Coach.prototype.dodge = function(rect, ptr) {
    var bar = this.stageBar;
    if (!bar) return;
    var wasLow = bar.classList.contains('at-bottom');
    var prefLow = bar.classList.contains('prefer-bottom');
    bar.classList.toggle('at-bottom', prefLow);
    var b = bar.getBoundingClientRect();
    var hits = function(r) {
      return r && r.right > b.left - 6 && r.left < b.right + 6 && r.bottom > b.top - 6 && r.top < b.bottom + 6;
    };
    var lk = this.look.hidden ? null : this.look.getBoundingClientRect();
    var clash = b.height > 0 && (hits(rect) || hits(ptr) || hits(lk));
    var low = clash ? !prefLow : prefLow;
    bar.classList.toggle('at-bottom', low);
    if (low !== wasLow && !this.dodging) {
      // Moving the bubble can move nothing else; place the pointer once more.
      this.dodging = true;
      try { this.placeHand(); } finally { this.dodging = false; }
    }
  };

  /** Level 1 goal preview line ("Goal: ..." with a tiny picture). */
  Coach.prototype.updateGoal = function() {
    var g = val(this.opts.goalPreview, this.opts);
    // The level's mission line (Cycle 6) already says the goal: no second copy.
    // Direct mode: the bubble says one thing only (the next action).
    if (!g || this.stageBar || missionShown()) { this.goalEl.hidden = true; return; }
    if (typeof g === 'string') g = {text: g};
    var key = (g.icon || '') + '|' + (g.text || '');
    if (this.goalKey !== key) {
      this.goalKey = key;
      this.goalEl.innerHTML = iconSvg(g.icon || 'flag', 15);
      this.goalEl.appendChild(el('span', 'tt-coach-goal-text', g.text || ''));
    }
    this.goalEl.hidden = !g.text;
  };

  /* ---------- "New block!" / "New rule!" mechanic explainer ---------- */

  Coach.prototype.mechFor = function(lv) {
    if (lv == null) return null;
    var spec = null;
    try {
      if (this.opts.getMechanic) spec = this.opts.getMechanic(lv);
      if (!spec && this.opts.mechanics) spec = this.opts.mechanics[lv] || null;
    } catch (e) { spec = null; }
    return spec || null;
  };

  Coach.prototype.dismissMech = function(by) {
    var m = this.mech;
    if (!m || !m.spec || m.dismissed) return;
    m.dismissed = true;
    m.hint = false;
    m.by = by || 'close';
    this.updateMech(this.isActive());
  };

  /** Optional spec.reveal(): bring the new block into view (e.g. scroll a Blockly flyout). */
  Coach.prototype.revealMech = function(why) {
    var s = this.mech && this.mech.spec;
    if (s && typeof s.reveal === 'function') {
      try { s.reveal.call(s, why); } catch (e) {}
    }
  };

  Coach.prototype.showMeHint = function() {
    var m = this.mech;
    if (!m || !m.spec || m.dismissed) return;
    m.hint = true;
    this.revealMech('hint');
    var t = this.mechTargets()[0];
    if (t) reveal(t);
    this.updateMech(this.isActive());
  };

  Coach.prototype.mechTargets = function() {
    var m = this.mech;
    if (!m || !m.spec || !m.spec.target) return [];
    return findAll(m.spec.target, m.spec).filter(visible);
  };

  Coach.prototype.clearSpot = function() {
    this.spotEls.forEach(function(e) { e.classList.remove('tt-spotlight', 'tt-spotlight--hint'); });
    this.spotEls = [];
  };

  Coach.prototype.mechVisible = function(coachActive) {
    var m = this.mech;
    return !!(m && m.spec && !m.dismissed && !coachActive && this.mechEl && this.mechEl.isConnected);
  };

  Coach.prototype.updateMech = function(coachActive) {
    var m = this.mech;
    if (!this.mechVisible(coachActive)) {
      if (this.mechEl) this.mechEl.hidden = true;
      if (this.handEl) this.handEl.hidden = true;
      if (this.stageBar) this.stageBar.classList.remove('has-mech');
      doc.body.classList.remove('tt-mech-on');
      this.clearSpot();
      return;
    }
    if (this.stageBar) this.stageBar.classList.add('has-mech');
    // The palette (which scrolls) gives up the card's height, not the program.
    doc.body.classList.add('tt-mech-on');
    var s = m.spec;
    var key = [m.level, s.badge, s.title, diagramText(s.diagram)].join('|');
    if (key !== this.mechKey) {
      this.mechKey = key;
      var badge = val(s.badge, s) || 'New block!';
      this.mechBadgeEl.textContent = badge;
      this.mechEl.className = 'tt-mech' + (/rule/i.test(badge) ? ' is-rule' : '');
      this.mechTitleEl.innerHTML = iconSvg(s.icon || 'star', 16);
      this.mechTitleEl.appendChild(el('span', 'tt-mech-title-text', val(s.title, s) || ''));
      renderDiagram(this.mechDiagramEl, val(s.diagram, s));
      this.revealMech('show');
    }
    var targets = this.mechTargets();
    this.mechShowBtn.hidden = !targets.length;
    this.mechEl.hidden = false;
    // Orange spotlight on the new block(s) in the palette.
    var self = this;
    this.spotEls.forEach(function(e) {
      if (targets.indexOf(e) === -1) e.classList.remove('tt-spotlight', 'tt-spotlight--hint');
    });
    this.spotEls = targets;
    targets.forEach(function(e, i) {
      e.classList.add('tt-spotlight');
      e.classList.toggle('tt-spotlight--hint', !!m.hint && i === 0);
    });
    if (m.hint && targets[0]) {
      this.handTextEl.textContent = val(s.tip, s) || 'Tap this block!';
      this.handEl.hidden = false;
      self.placeHand();
    } else {
      this.handEl.hidden = true;
    }
  };

  /** Put the "Show me" hand next to the first spotlighted block, fully on screen. */
  Coach.prototype.placeHand = function() {
    var h = this.handEl;
    if (!h || h.hidden) return;
    var t = this.mechTargets()[0];
    var r = t ? shownRect(t) : null;
    if (!r) { h.hidden = true; return; }
    var hw = h.offsetWidth, hh = h.offsetHeight, gap = 8;
    var below = r.top - hh - gap < 4;
    var top = below ? r.bottom + gap : r.top - hh - gap;
    top = Math.max(4, Math.min(root.innerHeight - hh - 4, top));
    var cx = r.left + Math.min(r.width / 2, 60);
    var left = Math.max(4, Math.min(root.innerWidth - hw - 4, cx - 18));
    // Like the "Tap this" pill: never on a heading's words.
    var heads = headingRects(h);
    var box = function(t2) { return {left: left, top: t2, right: left + hw, bottom: t2 + hh}; };
    // Cycle 16 review: the other blocks in the palette stay readable too
    // ("Tap If path" sat on "Turn right"). Try the other side, then beside
    // the block; keep the old placement when nothing is clear.
    var sibs = siblingChipRects(t);
    if (sibs.length && (coversAny(box(top), heads) || coversAny(box(top), sibs))) {
      var other0 = below ? r.top - hh - gap : r.bottom + gap;
      var sideT = Math.max(4, Math.min(root.innerHeight - hh - 4, r.top + r.height / 2 - hh / 2));
      var tries = [{left: left, top: other0, below: !below, side: false},
        {left: r.right + gap, top: sideT, below: false, side: true}];
      for (var ti = 0; ti < tries.length; ti++) {
        var tr = tries[ti], bx = {left: tr.left, top: tr.top, right: tr.left + hw, bottom: tr.top + hh};
        if (tr.top < 4 || bx.bottom > root.innerHeight - 4 || bx.right > root.innerWidth - 4) continue;
        if (coversAny(bx, heads) || coversAny(bx, sibs)) continue;
        h.classList.toggle('is-below', tr.below);
        h.classList.toggle('is-right', tr.side);
        this.handIconEl.textContent = tr.side ? '👈' : (tr.below ? '👆' : '👇');
        h.style.left = Math.round(tr.left) + 'px';
        h.style.top = Math.round(tr.top) + 'px';
        h.style.setProperty('--tt-arrow-x', Math.round(tr.side ? 12 : Math.max(12, Math.min(hw - 12, cx - tr.left))) + 'px');
        return;
      }
    }
    h.classList.remove('is-right');
    if (coversAny(box(top), heads)) {
      var other = below ? r.top - hh - gap : r.bottom + gap;
      if (other >= 4 && other + hh <= root.innerHeight - 4 && !coversAny(box(other), heads)) {
        top = other;
        below = !below;
      }
    }
    h.classList.toggle('is-below', below);
    this.handIconEl.textContent = below ? '👆' : '👇';
    h.style.left = Math.round(left) + 'px';
    h.style.top = Math.round(top) + 'px';
    h.style.setProperty('--tt-arrow-x', Math.round(Math.max(12, Math.min(hw - 12, cx - left))) + 'px');
  };

  Coach.prototype.mechInfo = function() {
    var m = this.mech;
    var s = m && m.spec;
    var vis = this.mechVisible(this.isActive()) && !this.mechEl.hidden;
    return {
      visible: !!vis,
      level: m ? m.level : null,
      badge: s ? (val(s.badge, s) || 'New block!') : '',
      title: s ? (val(s.title, s) || '') : '',
      diagram: s ? diagramText(val(s.diagram, s)) : '',
      showingHint: !!(vis && m.hint),
      dismissed: !!(m && m.dismissed),
      dismissedBy: m && m.dismissed ? m.by : ''
    };
  };

  Coach.prototype.win = function() {
    if (!this.isActive()) return;
    this.won = true;
    this.wonSig = this.sig();
    this.update();
  };

  Coach.prototype.destroy = function() {
    var self = this;
    ['click', 'change', 'input', 'pointerup', 'keyup'].forEach(function(type) {
      doc.removeEventListener(type, self.onEvent, false);
    });
    doc.removeEventListener('click', this.onCapture, true);
    root.removeEventListener('resize', this.onResize);
    root.clearInterval(this.timer);
    if (this.pending) root.clearTimeout(this.pending);
    this.clearTarget();
    this.clearSpot();
    doc.body.classList.remove('tt-coach-on');
    if (this.unwatch) this.unwatch();
    if (current === this) {
      api.cancelAutoAdvance();
      api.clearRunHighlights();
    }
    doc.body.classList.remove('tt-mech-on');
    this.runDemo(null);
    if (this.stageBar) this.stageBar.classList.remove('has-coach', 'has-mech');
    [this.strip, this.pointer, this.ring, this.mechEl, this.handEl, this.ghost, this.look].forEach(function(n) {
      if (n && n.parentNode) n.parentNode.removeChild(n);
    });
    if (current === this) current = null;
  };

  /**
   * Helper for "list of blocks" games: compare a program with the expected
   * Level 1 block types and return the first block that is not wanted
   * (wrong type at its place, or extra at the end), or -1.
   */
  function firstExtra(list, types) {
    list = list || [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var type = b && (b.type || b);
      if (i >= types.length || type !== types[i]) {
        // A block that is still missing is fine; a wrong one is not.
        return i;
      }
    }
    return -1;
  }

  /**
   * Put a round step number at the front of each program row ("1", "2", ...).
   * `inner` (optional selector) picks the element inside each row that gets it.
   */
  function numberRows(container, inner) {
    if (!container) return;
    var n = 0;
    Array.prototype.forEach.call(container.children, function(row) {
      if (row.classList.contains('tt-empty') || row.classList.contains('tt-coach')) return;
      n++;
      var host = inner ? (row.querySelector(inner) || row) : row;
      var badge = host.querySelector(':scope > .tt-step-num');
      if (!badge) {
        badge = el('span', 'tt-step-num');
        host.insertBefore(badge, host.firstChild);
      }
      badge.textContent = String(n);
    });
  }

  /* ---------- Tiny offline icons (inline SVG, Signal & Paper colours) ---------- */

  var INK = '#241C35';
  var ICONS = {
    flag: '<path d="M6 21V4" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4h11l-3 4 3 4H7z" fill="#FF5A1F" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>',
    car: '<rect x="3" y="9" width="18" height="8" rx="3" fill="#14B8A6" stroke="' + INK + '" stroke-width="1.8"/><path d="M7 9l2-4h6l2 4" fill="#E0F7F4" stroke="' + INK + '" stroke-width="1.6"/><circle cx="8" cy="17.5" r="2.2" fill="' + INK + '"/><circle cx="16" cy="17.5" r="2.2" fill="' + INK + '"/>',
    light: '<rect x="8" y="2" width="8" height="18" rx="3" fill="' + INK + '"/><circle cx="12" cy="6.5" r="2" fill="#8B6CF6"/><circle cx="12" cy="11" r="2" fill="#FFC233"/><circle cx="12" cy="15.5" r="2" fill="#1FA463"/><path d="M12 20v3" stroke="' + INK + '" stroke-width="2"/>',
    lamp: '<circle cx="12" cy="10" r="6" fill="#FFC233" stroke="' + INK + '" stroke-width="1.8"/><rect x="9" y="16" width="6" height="4" rx="1" fill="' + INK + '"/><path d="M12 1v2M3 10h2M19 10h2M5.5 3.5l1.4 1.4M18.5 3.5l-1.4 1.4" stroke="#FF5A1F" stroke-width="1.8" stroke-linecap="round"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2.5" fill="#FFC233" stroke="' + INK + '" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="' + INK + '" stroke-width="2"/><circle cx="12" cy="15.5" r="1.8" fill="' + INK + '"/>',
    plant: '<path d="M12 21v-9" stroke="#1FA463" stroke-width="2.4" stroke-linecap="round"/><path d="M12 13c-4 0-6-3-6-6 4 0 6 2 6 6zM12 11c0-4 2-7 6-7 0 4-2 7-6 7z" fill="#1FA463" stroke="' + INK + '" stroke-width="1.4"/><path d="M5 21h14" stroke="#8a5a2b" stroke-width="2.4" stroke-linecap="round"/>',
    drop: '<path d="M12 3c3.5 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6 6-11z" fill="#14B8A6" stroke="' + INK + '" stroke-width="1.8"/>',
    harvest: '<path d="M8 21c-1-6 1-12 4-15 3 3 5 9 4 15z" fill="#FFC233" stroke="' + INK + '" stroke-width="1.6"/><path d="M12 9v10M9.5 12l2.5 2 2.5-2M9.5 16l2.5 2 2.5-2" fill="none" stroke="#FF5A1F" stroke-width="1.3"/>',
    pet: '<circle cx="12" cy="13" r="7.5" fill="#14B8A6" stroke="' + INK + '" stroke-width="1.8"/><path d="M7 7L5 2.5M17 7l2-4.5" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round"/><circle cx="9.5" cy="12" r="1.3" fill="' + INK + '"/><circle cx="14.5" cy="12" r="1.3" fill="' + INK + '"/><path d="M9.5 15.5q2.5 2 5 0" fill="none" stroke="' + INK + '" stroke-width="1.5" stroke-linecap="round"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4 4 0 0 1 12 7.5 4 4 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" fill="#FF5A1F" stroke="' + INK + '" stroke-width="1.8"/>',
    note: '<path d="M9 18V5l10-2v13" fill="none" stroke="' + INK + '" stroke-width="2"/><circle cx="7" cy="18" r="2.8" fill="#8B6CF6" stroke="' + INK + '" stroke-width="1.5"/><circle cx="17" cy="16" r="2.8" fill="#8B6CF6" stroke="' + INK + '" stroke-width="1.5"/>',
    drum: '<ellipse cx="12" cy="8" rx="8" ry="3" fill="#FFC233" stroke="' + INK + '" stroke-width="1.8"/><path d="M4 8v8c0 1.7 3.6 3 8 3s8-1.3 8-3V8" fill="#FF5A1F" stroke="' + INK + '" stroke-width="1.8"/><path d="M15 2l-3 6" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round"/>',
    ball: '<circle cx="12" cy="12" r="8.5" fill="#FFFFFF" stroke="' + INK + '" stroke-width="1.8"/><path d="M12 8l3 2.2-1.2 3.5h-3.6L9 10.2z" fill="' + INK + '"/><path d="M12 3.5V8M15 10.2l4-1.5M13.8 13.7l2.4 3.4M10.2 13.7l-2.4 3.4M9 10.2l-4-1.5" stroke="' + INK + '" stroke-width="1.2"/>',
    goal: '<path d="M3 20V6h18v14" fill="none" stroke="' + INK + '" stroke-width="2"/><path d="M3 10h18M3 14h18M8 6v14M12 6v14M16 6v14" stroke="#14B8A6" stroke-width="1"/><circle cx="12" cy="17" r="2.5" fill="#FFC233" stroke="' + INK + '" stroke-width="1.3"/>',
    laser: '<rect x="2" y="9" width="6" height="6" rx="1.5" fill="' + INK + '"/><path d="M8 12h7l5-6" fill="none" stroke="#FF5A1F" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="6" r="2" fill="#FFC233"/>',
    mirror: '<path d="M5 19L19 5" stroke="#14B8A6" stroke-width="4" stroke-linecap="round"/><path d="M5 19L19 5" stroke="' + INK + '" stroke-width="1.2"/><path d="M2 12h8v10" fill="none" stroke="#FF5A1F" stroke-width="1.8" stroke-dasharray="2 2"/>',
    gear: '<circle cx="12" cy="12" r="4" fill="#FFC233" stroke="' + INK + '" stroke-width="1.8"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M5 19l2.8-2.8M16.2 7.8L19 5" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>',
    box: '<path d="M3 8l9-4 9 4-9 4z" fill="#FFC233" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 8v9l9 4 9-4V8M12 12v9" fill="#FFE7A8" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>',
    film: '<rect x="3" y="9" width="18" height="12" rx="2" fill="' + INK + '"/><path d="M3 9l2-5 16 0-2 5" fill="#FFC233" stroke="' + INK + '" stroke-width="1.5"/><path d="M8 4l-2 5M13 4l-2 5M18 4l-2 5" stroke="' + INK + '" stroke-width="1.5"/><path d="M10 12.5v5l4.5-2.5z" fill="#FFFFFF"/>',
    star: '<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="#FFC233" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>',
    repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h11" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/><path d="M15 3l3 3-3 3" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 13v2a3 3 0 0 1-3 3H6" fill="none" stroke="#FF5A1F" stroke-width="2.2" stroke-linecap="round"/><path d="M9 21l-3-3 3-3" fill="none" stroke="#FF5A1F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    check: '<path d="M12 3v6" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/><path d="M12 9l-6 6M12 9l6 6" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/><circle cx="5.5" cy="17.5" r="3" fill="#1FA463" stroke="' + INK + '" stroke-width="1.4"/><circle cx="18.5" cy="17.5" r="3" fill="#8B6CF6" stroke="' + INK + '" stroke-width="1.4"/>',
    clock: '<circle cx="12" cy="12" r="8.5" fill="#FFFFFF" stroke="' + INK + '" stroke-width="1.8"/><path d="M12 7v5l3.5 2" fill="none" stroke="#FF5A1F" stroke-width="2" stroke-linecap="round"/>',
    turn: '<path d="M5 20v-7a5 5 0 0 1 5-5h8" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/><path d="M15 4.5L18.5 8 15 11.5" fill="none" stroke="#FF5A1F" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    run: '<path d="M3 12h13" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/><path d="M13 7l5 5-5 5" fill="none" stroke="#FF5A1F" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 7h5M3 17h5" stroke="#14B8A6" stroke-width="2" stroke-linecap="round"/>',
    jump: '<path d="M3 20h18" stroke="' + INK + '" stroke-width="2"/><rect x="10" y="14" width="4" height="6" fill="#FF5A1F" stroke="' + INK + '" stroke-width="1.2"/><path d="M4 18q8-16 16 0" fill="none" stroke="#14B8A6" stroke-width="2" stroke-dasharray="2.5 2"/>',
    bolt: '<path d="M8 3h8l4 7-4 7H8l-4-7z" fill="#B9B2C6" stroke="' + INK + '" stroke-width="1.6"/><circle cx="12" cy="10" r="2.5" fill="#FFFFFF" stroke="' + INK + '" stroke-width="1.4"/><path d="M12 17v5" stroke="' + INK + '" stroke-width="2.4"/>',
    key: '<circle cx="7.5" cy="12" r="4.5" fill="#FFC233" stroke="' + INK + '" stroke-width="1.8"/><path d="M12 12h9M18 12v3.5M15 12v2.5" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    sun: '<circle cx="12" cy="12" r="4.5" fill="#FFC233" stroke="' + INK + '" stroke-width="1.8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" stroke="#FF5A1F" stroke-width="2" stroke-linecap="round"/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="1.8"/><circle cx="12" cy="12" r="3.3" fill="#14B8A6" stroke="' + INK + '" stroke-width="1.4"/>',
    paint: '<path d="M14 3l7 7-6 6-7-7z" fill="#FF5A1F" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 9l-4.5 4.5a2 2 0 0 0 0 2.8l4.2 4.2a2 2 0 0 0 2.8 0L15 16" fill="#FFC233" stroke="' + INK + '" stroke-width="1.6"/>',
    spark: '<path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z" fill="#FFC233" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/>',
    fn: '<path d="M4 8h4a2.5 2.5 0 1 1 5 0h4v4a2.5 2.5 0 1 1 0 5v3H4z" fill="#8B6CF6" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>',
    speed: '<path d="M3.5 17a8.5 8.5 0 1 1 17 0" fill="#FFFFFF" stroke="' + INK + '" stroke-width="1.8"/><path d="M12 17l5-6" stroke="#FF5A1F" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17" r="1.8" fill="' + INK + '"/>',
    sort: '<path d="M12 3v7M12 10l-6 6M12 10l6 6" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/><rect x="2.5" y="16" width="7" height="5" rx="1" fill="#FFC233" stroke="' + INK + '" stroke-width="1.4"/><rect x="14.5" y="16" width="7" height="5" rx="1" fill="#14B8A6" stroke="' + INK + '" stroke-width="1.4"/>',
    battery: '<rect x="2.5" y="7" width="17" height="10" rx="2" fill="#FFFFFF" stroke="' + INK + '" stroke-width="1.8"/><rect x="19.5" y="10" width="2.5" height="4" rx="0.8" fill="' + INK + '"/><rect x="4.5" y="9" width="8" height="6" rx="1" fill="#1FA463"/>',
    walker: '<circle cx="12" cy="4.5" r="2.5" fill="#FF5A1F" stroke="' + INK + '" stroke-width="1.4"/><path d="M12 7.5v7M12 14.5l-3.5 6M12 14.5l3.5 6M7.5 11h9" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    ambulance: '<rect x="2" y="7" width="20" height="10" rx="2" fill="#FFFFFF" stroke="' + INK + '" stroke-width="1.8"/><path d="M9 9.5v5M6.5 12h5" stroke="#FF5A1F" stroke-width="2.2" stroke-linecap="round"/><rect x="14" y="9" width="5" height="3.5" rx="0.8" fill="#14B8A6"/><circle cx="7" cy="17.5" r="2" fill="' + INK + '"/><circle cx="17" cy="17.5" r="2" fill="' + INK + '"/>',
    letter: '<rect x="3" y="3" width="18" height="18" rx="4" fill="#FFF4D6" stroke="' + INK + '" stroke-width="1.8"/><path d="M8 17l4-10 4 10M9.5 13.5h5" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    dial: '<circle cx="12" cy="12" r="9" fill="#FFF4D6" stroke="' + INK + '" stroke-width="1.8"/><circle cx="12" cy="12" r="4.5" fill="#FFC233" stroke="' + INK + '" stroke-width="1.5"/><path d="M12 3v4" stroke="#FF5A1F" stroke-width="2.2" stroke-linecap="round"/>',
    ruler: '<rect x="2" y="8" width="20" height="8" rx="1.5" fill="#FFC233" stroke="' + INK + '" stroke-width="1.6"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4" stroke="' + INK + '" stroke-width="1.4"/>',
    hand: '<path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10l5.6 1.3a2 2 0 0 1 1.5 2.3L18 20H10l-4.2-5.2a1.6 1.6 0 0 1 2.4-2.1z" fill="#FFC233" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/>'
  };

  function iconSvg(name, size) {
    var s = size || 16;
    return '<svg class="tt-ico" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false">' +
        (ICONS[name] || ICONS.star) + '</svg>';
  }

  /**
   * Diagram tokens: 'plain words', '→' '=' '+' '×' (drawn as signs),
   * {b: 'Block words', c: '#accent'} (a mini block), {i: 'icon'} (a picture).
   */
  function renderDiagram(host, tokens) {
    host.innerHTML = '';
    (tokens || []).forEach(function(t) {
      if (t == null || t === '') return;
      if (typeof t === 'string') {
        if (/^[→=+×↓→↻]$/.test(t)) host.appendChild(el('span', 'tt-dg-op', t));
        else host.appendChild(el('span', 'tt-dg-text', t));
      } else if (t.i) {
        var ic = el('span', 'tt-dg-ico');
        ic.innerHTML = iconSvg(t.i, 16);
        host.appendChild(ic);
      } else if (t.b != null) {
        var chip = el('span', 'tt-dg-block', t.b);
        if (t.c) chip.style.setProperty('--tt-accent', t.c);
        host.appendChild(chip);
      }
    });
  }

  function diagramText(tokens) {
    return (tokens || []).map(function(t) {
      if (t == null) return '';
      if (typeof t === 'string') return t;
      if (t.b != null) return '[' + t.b + ']';
      return '';
    }).filter(Boolean).join(' ');
  }

  /* ---------- Live run highlights + concrete failure nudge ---------- */

  var run = {timer: null, container: null, runningEl: null, failedEl: null,
    nudgeEl: null, nudge: null, nudgeSig: null, playing: false};

  function boxOf(container) {
    if (!container) return current && current.opts.program ? find(current.opts.program) : null;
    return typeof container === 'string' ? doc.querySelector(container) : container;
  }

  /** Top-level program rows (not the empty hint). */
  function rowsOf(box) {
    if (!box) return [];
    return Array.prototype.filter.call(box.children, function(r) {
      return !r.classList.contains('tt-empty') && !r.classList.contains('tt-coach') &&
          !r.classList.contains('tt-nudge') && !r.classList.contains('tt-mech');
    });
  }

  function tagRow(row, block) {
    if (!row || !block || typeof block !== 'object') return row;
    row.__ttBlock = block;
    row.setAttribute('data-tt-row', '1');
    return row;
  }

  function rowFor(block, container) {
    if (!block) return null;
    var box = boxOf(container) || doc;
    var all = box.querySelectorAll('[data-tt-row]');
    for (var i = 0; i < all.length; i++) {
      if (all[i].__ttBlock === block) return all[i];
    }
    return null;
  }

  function resolveStep(x, container) {
    if (x == null || x === false) return null;
    if (isElement(x)) return x;
    var box = boxOf(container);
    if (typeof x === 'number') return rowsOf(box)[x] || null;
    if (typeof x === 'object') return rowFor(x, box);
    return null;
  }

  function rowIndex(e, container) {
    if (!e) return -1;
    var box = boxOf(container) || (e.parentNode);
    if (!box) return -1;
    var tagged = Array.prototype.slice.call(box.querySelectorAll('[data-tt-row]'));
    var i = tagged.indexOf(e);
    return i >= 0 ? i : rowsOf(box).indexOf(e);
  }

  function stopPlayback() {
    if (run.timer) root.clearTimeout(run.timer);
    run.timer = null;
    run.playing = false;
  }

  function setRunningStep(elOrIndex, container) {
    if (container) run.container = boxOf(container);
    var e = resolveStep(elOrIndex, run.container);
    if (run.runningEl && run.runningEl !== e) run.runningEl.classList.remove('is-running-step');
    run.runningEl = e || null;
    if (e) {
      e.classList.add('is-running-step');
      reveal(e);
    }
    return e;
  }

  function hideNudge() {
    if (run.nudgeEl) run.nudgeEl.hidden = true;
    if (doc && doc.body) doc.body.classList.remove('tt-nudge-on');
    run.nudge = null;
    run.nudgeSig = null;
  }

  function clearRunHighlights(container) {
    stopPlayback();
    var scope = (container && boxOf(container)) || doc;
    Array.prototype.forEach.call(scope.querySelectorAll('.is-running-step, .is-failed-step'), function(e) {
      e.classList.remove('is-running-step', 'is-failed-step');
    });
    if (run.runningEl) run.runningEl.classList.remove('is-running-step');
    if (run.failedEl) run.failedEl.classList.remove('is-failed-step');
    run.runningEl = null;
    run.failedEl = null;
    // Blockly games: drop the workspace's own "running" highlight too.
    var bb = root.ThinkaBlocklyBridge;
    if (bb && bb.highlightBlock) { try { bb.highlightBlock(null); } catch (e) {} }
    hideNudge();
  }

  function buildNudge() {
    var n = el('div', 'tt-nudge');
    n.setAttribute('role', 'status');
    n.setAttribute('aria-live', 'polite');
    n.hidden = true;
    // Thinka Bot cheers the child on: never a sad face on a miss.
    var ico = botSlot('tt-nudge-bot', 'encourage');
    var body = el('div', 'tt-nudge-body');
    var title = el('div', 'tt-nudge-title');
    var tip = el('div', 'tt-nudge-tip');
    body.appendChild(title);
    body.appendChild(tip);
    var x = el('button', 'tt-nudge-x', '×');
    x.type = 'button';
    x.setAttribute('data-tt-action', 'dismiss-nudge');
    x.setAttribute('aria-label', 'Close the tip');
    x.addEventListener('click', function(ev) {
      ev.stopPropagation();
      hideNudge();
    });
    n.appendChild(ico);
    n.appendChild(body);
    n.appendChild(x);
    n.__title = title;
    n.__tip = tip;
    return n;
  }

  /**
   * Show why the program missed and what to try next, right above the code,
   * with the step where it stopped in jacaranda. The child's blocks stay.
   */
  function showFailureNudge(o) {
    o = o || {};
    if (o.container) run.container = boxOf(o.container);
    var box = run.container || boxOf(null);
    var step = resolveStep(o.stepEl, box);
    if (run.failedEl) run.failedEl.classList.remove('is-failed-step');
    run.failedEl = step || null;
    if (step) {
      step.classList.remove('is-running-step');
      step.classList.add('is-failed-step');
      reveal(step);
    }
    if (!run.nudgeEl) run.nudgeEl = buildNudge();
    var n = run.nudgeEl;
    var title = o.message || o.title || 'Not yet! Look at the purple block.';
    var tip = o.tip || '';
    n.__title.textContent = title;
    n.__tip.textContent = tip ? 'Try this: ' + tip : '';
    n.__tip.hidden = !tip;
    // Slot: just above the code canvas (or o.before), else the top of the panel.
    // Direct mode: on the game screen, near the bottom, where the child is looking.
    var co = current ? current.opts : {};
    var before = o.before ? find(o.before) : (box || null);
    var panel = find(o.panel || co.panel);
    var stageHost = current && current.stageHost;
    n.classList.toggle('tt-nudge--stage', !!stageHost);
    if (stageHost) {
      if (n.parentNode !== stageHost) stageHost.appendChild(n);
    } else if (before && before.parentNode) {
      if (n.parentNode !== before.parentNode || n.nextSibling !== before) before.parentNode.insertBefore(n, before);
    } else if (panel) {
      if (n.parentNode !== panel) panel.insertBefore(n, panel.firstChild);
    } else if (!n.parentNode) {
      return null;
    }
    n.hidden = false;
    if (!stageHost) doc.body.classList.add('tt-nudge-on');
    run.nudge = {title: title, message: title, tip: tip};
    run.nudgeSig = current ? current.progSig() : '';
    return n;
  }

  /**
   * Walk the highlight through the blocks that ran, then (on a miss) show the
   * nudge on the step where it stopped. Long runs are shortened so a run never
   * takes more than ~2.4 seconds. onDone runs at the end (not after a clear).
   */
  function playRun(o) {
    o = o || {};
    clearRunHighlights();
    if (current) current.dismissMech('run');
    var box = boxOf(o.container);
    run.container = box;
    var list = [];
    (o.steps || []).forEach(function(s) {
      if (s == null) return;
      if (list.length && list[list.length - 1] === s) return;
      list.push(s);
    });
    var max = o.maxSteps || 16;
    if (list.length > max) list = list.slice(0, max - 3).concat(list.slice(-3));
    var maxMs = o.maxMs || 2400;
    var stepMs = o.stepMs || (o.pass ? 190 : 240);
    if (list.length) stepMs = Math.max(90, Math.min(stepMs, Math.floor(maxMs / list.length)));
    var i = 0;
    run.playing = true;
    function finish() {
      run.timer = null;
      run.playing = false;
      if (run.runningEl) run.runningEl.classList.remove('is-running-step');
      run.runningEl = null;
      if (!o.pass && o.nudge !== false) {
        var nd = o.nudge || {};
        var at = o.failAt != null ? o.failAt : list[list.length - 1];
        showFailureNudge({stepEl: at, container: box, message: nd.message || nd.title, tip: nd.tip,
          panel: o.panel, before: o.before});
      }
      if (o.onDone) {
        try { o.onDone(); } catch (e) {}
      }
    }
    function tick() {
      if (!run.playing) return;
      if (i < list.length) {
        setRunningStep(list[i], box);
        i++;
        run.timer = root.setTimeout(tick, stepMs);
        return;
      }
      finish();
    }
    tick();
  }

  function runInfo() {
    var box = run.container;
    return {
      runningStep: rowIndex(run.runningEl, box),
      failedStep: rowIndex(run.failedEl, box),
      nudge: run.nudge ? {title: run.nudge.title, message: run.nudge.message, tip: run.nudge.tip} : null,
      playing: !!run.playing
    };
  }

  /* ---------- One star rule + first-try runs (Cycle 4) ---------- */

  // Stars for a solved level: blocks used against the fewest-blocks target.
  var STAR_SLACK = 2;

  function efficiencyStars(blocks, par) {
    var used = Number(blocks);
    var target = Number(par);
    if (!(target > 0) || !isFinite(used)) return 3;   // nothing to beat
    if (used <= target) return 3;
    if (used <= target + STAR_SLACK) return 2;
    return 1;
  }

  function measureWords(m) {
    if (!m) return {one: 'block', many: 'blocks'};
    if (typeof m === 'string') return {one: m, many: m + 's'};
    return {one: m.one || 'block', many: m.many || (m.one ? m.one + 's' : 'blocks')};
  }

  /** One short line: how to earn the next star (or a proud line at 3). */
  function nextStarLine(blocks, par, stars, measure) {
    var w = measureWords(measure);
    var s = stars == null ? efficiencyStars(blocks, par) : stars;
    if (s >= 3) return 'You used the fewest ' + w.many + '. 3 stars!';
    var goal = s === 2 ? Number(par) : Number(par) + STAR_SLACK;
    var fewer = Math.max(1, Math.round(Number(blocks) - goal));
    return 'Use ' + fewer + ' fewer ' + (fewer === 1 ? w.one : w.many) + ' for ' + (s + 1) + ' stars!';
  }

  // Runs on this level visit: the First-try badge needs the first Run to win.
  var tries = {key: null, runs: 0, firstTry: false};

  function keyOf(k) { return k == null ? null : String(k); }

  function levelVisit(key) {
    // A new level starts its hints again from Hint 1 (Cycle 5). Reloading
    // the same level (Replay) only closes the bubble.
    if (keyOf(key) !== tries.key) resetHints();
    else closeHint();
    closeHelp();
    if (doc && doc.body && keyOf(key) !== tries.key) doc.body.classList.remove('tt-level-done');
    tries = {key: keyOf(key), runs: 0, firstTry: false};
    return tryInfo();
  }

  function noteRun(pass, key) {
    // Run hides the hint bubble so the child can watch. Hints never touch
    // stars or the First-try badge. The "?" card closes too.
    closeHint();
    closeHelp();
    if (key !== undefined && keyOf(key) !== tries.key) levelVisit(key);
    tries.runs++;
    tries.firstTry = !!pass && tries.runs === 1;
    return tries.firstTry;
  }

  function tryInfo() {
    return {key: tries.key, runs: tries.runs, firstTry: !!tries.firstTry};
  }

  /** Best stars so far for a game's level (saved progress; never lowered). */
  function bestStarsMap(app) {
    try {
      var raw = root.localStorage && root.localStorage.getItem('thinkaBestStars_' + app);
      var map = raw ? JSON.parse(raw) : {};
      return map && typeof map === 'object' ? map : {};
    } catch (e) { return {}; }
  }

  function bestStars(app, level) {
    return Number(bestStarsMap(app)[level]) || 0;
  }

  function saveBestStars(app, level, stars) {
    if (!app || level == null) return stars;
    var map = bestStarsMap(app);
    var prev = Number(map[level]) || 0;
    if (stars > prev) {
      map[level] = stars;
      try { root.localStorage.setItem('thinkaBestStars_' + app, JSON.stringify(map)); } catch (e) {}
    }
    return Math.max(prev, stars);
  }

  /** The Games page, keeping ?lang= when the page has one. */
  function gamesHref() {
    var m = /[?&]lang=([^&#]+)/.exec(String((root.location && root.location.search) || ''));
    return 'games.html' + (m ? '?lang=' + m[1] : '');
  }

  /* ---------- Win card: stars, next-star line, First try!, 2.8 s countdown, one button ---------- */

  var adv = {el: null, open: false, active: false, timer: null, start: 0, total: 2800, remaining: 0,
    level: null, nextLevel: null, isFinal: false, cancelled: false, advanced: false, opts: null, sig: null,
    stars: null, starLine: '', firstTry: false};

  function autoAdvanceAllowed() {
    var qs = String((root.location && root.location.search) || '');
    return !/[?&]autoadvance=(0|false|off)\b/i.test(qs);
  }

  function starSvg(on) {
    return '<svg class="tt-win-star' + (on ? ' is-on' : '') + '" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">' +
        '<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" stroke-linejoin="round"/></svg>';
  }

  function buildAdv() {
    var c = el('div', 'tt-win');
    c.setAttribute('role', 'dialog');
    c.setAttribute('aria-live', 'polite');
    c.setAttribute('aria-label', 'Level complete');
    c.hidden = true;
    var bot = botSlot('tt-win-bot', 'cheer');
    var medal = el('div', 'tt-win-medal');
    var stars = el('div', 'tt-win-stars');
    // First-try badge: its own sticker under the stars (never a star).
    var badge = el('div', 'tt-win-first');
    badge.innerHTML = '<svg class="tt-win-first-ico" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">' +
        '<circle cx="8" cy="8" r="7.2"/><path d="M4.6 8.4l2.2 2.2 4.6-5"/></svg><span>First try!</span>';
    badge.hidden = true;
    medal.appendChild(stars);
    medal.appendChild(badge);
    var body = el('div', 'tt-win-body');
    var cheer = el('div', 'tt-win-cheer');
    var tip = el('div', 'tt-win-tip');
    tip.hidden = true;
    var count = el('div', 'tt-win-count');
    var bar = el('div', 'tt-win-bar');
    var fill = el('i', 'tt-win-fill');
    bar.appendChild(fill);
    var text = el('span', 'tt-win-text');
    count.appendChild(bar);
    count.appendChild(text);
    body.appendChild(cheer);
    body.appendChild(tip);
    body.appendChild(count);
    var acts = el('div', 'tt-win-actions');
    var replay = el('button', 'tt-win-btn tt-win-btn--replay', '↺ Replay');
    replay.type = 'button';
    replay.setAttribute('data-tt-action', 'replay');
    var next = el('button', 'tt-win-btn tt-win-btn--next', 'Next level →');
    next.type = 'button';
    next.setAttribute('data-tt-action', 'next');
    acts.appendChild(replay);
    acts.appendChild(next);
    c.appendChild(bot);
    c.appendChild(medal);
    c.appendChild(body);
    c.appendChild(acts);
    replay.addEventListener('click', function(ev) { ev.stopPropagation(); advReplay(); });
    next.addEventListener('click', function(ev) { ev.stopPropagation(); advNext(); });
    c.__bot = bot; c.__stars = stars; c.__cheer = cheer; c.__count = count; c.__bar = bar; c.__fill = fill;
    c.__text = text; c.__next = next; c.__replay = replay; c.__badge = badge; c.__tip = tip;
    doc.body.appendChild(c);
    return c;
  }

  function advHost() {
    var o = adv.opts || {};
    var h = o.host ? find(o.host) : null;
    if (!h && current && current.opts.stage) h = find(current.opts.stage);
    return h && visible(h) ? h : null;
  }

  /** Float the card over the bottom middle of the stage, never off screen. */
  function placeAdv() {
    var c = adv.el;
    if (!c || c.hidden) return;
    var h = advHost();
    var r = h ? h.getBoundingClientRect() :
        {left: 0, top: 0, width: root.innerWidth, height: root.innerHeight, bottom: root.innerHeight};
    var w = Math.max(280, Math.min(700, r.width - 24, root.innerWidth - 16));
    c.style.width = Math.round(w) + 'px';
    // Narrow stages: Thinka Bot perches on the card's top edge instead of
    // taking a column, so the words and buttons keep their room.
    var narrow = w < 600;
    c.classList.toggle('is-narrow', narrow);
    var ch = c.offsetHeight;
    var left = Math.max(8, Math.min(root.innerWidth - w - 8, r.left + (r.width - w) / 2));
    var top = Math.max(narrow ? 48 : 8, Math.min(root.innerHeight - ch - 8, r.bottom - ch - 16));
    c.style.left = Math.round(left) + 'px';
    c.style.top = Math.round(top) + 'px';
  }

  function stopAdvTimer() {
    if (adv.timer) root.clearInterval(adv.timer);
    adv.timer = null;
  }

  function advReadyText() {
    var c = adv.el;
    c.__bar.hidden = true;
    var o = adv.opts || {};
    c.__text.textContent = adv.isFinal ? (o.finalNote || 'Every level done. You are a coding star!') :
        (o.note || 'Tap Next level when you are ready.');
  }

  function advTick() {
    if (!adv.open || !adv.active) return;
    if (doc && doc.body && doc.body.classList.contains('surprise-reveal-open')) {
      adv.start = now();
      adv.remaining = adv.total;
      return;
    }
    adv.remaining = Math.max(0, adv.total - (now() - adv.start));
    var c = adv.el;
    c.__fill.style.width = Math.round((1 - adv.remaining / adv.total) * 1000) / 10 + '%';
    c.__text.textContent = 'Next level in ' + Math.max(1, Math.ceil(adv.remaining / 1000)) + 's…';
    if (adv.remaining <= 0) advNext();
  }

  function closeAdv() {
    stopAdvTimer();
    adv.active = false;
    adv.open = false;
    if (adv.el) adv.el.hidden = true;
    if (doc && doc.body) doc.body.classList.remove('tt-win-open');
  }

  function pauseAdv() {
    if (!adv.open || !adv.active) return;
    stopAdvTimer();
    adv.active = false;
    adv.cancelled = true;
    advReadyText();
  }

  function advNext() {
    var o = adv.opts || {};
    var isFinal = adv.isFinal;
    var fn = isFinal ? o.onWhatsNext : o.onNext;
    adv.remaining = 0;
    adv.advanced = true;
    closeAdv();
    if (typeof fn === 'function') {
      try { fn(); } catch (e) {}
    } else if (isFinal && root.location) {
      // Final level: "What's next →" goes back to the Games page.
      root.location.href = gamesHref();
    }
  }

  function advReplay() {
    var fn = adv.opts && adv.opts.onReplay;
    if (adv.active) adv.cancelled = true;
    closeAdv();
    if (typeof fn === 'function') {
      try { fn(); } catch (e) {}
    }
  }

  function showWinAutoAdvance(o) {
    o = o || {};
    closeAdv();
    if (!doc || !doc.body) return advInfo();
    if (!adv.el) adv.el = buildAdv();
    var c = adv.el;
    var isFinal = !!o.isFinal;
    adv.opts = o;
    adv.level = o.level != null ? o.level : null;
    adv.nextLevel = isFinal ? null : (o.nextLevel != null ? o.nextLevel : (typeof adv.level === 'number' ? adv.level + 1 : null));
    adv.isFinal = isFinal;
    adv.total = o.durationMs > 0 ? o.durationMs : 2800;
    adv.remaining = adv.total;
    adv.cancelled = false;
    adv.advanced = false;
    adv.sig = current ? current.progSig() : null;
    var maxStars = o.maxStars > 0 ? o.maxStars : 3;
    var hasPar = o.par != null && o.blocks != null && Number(o.par) > 0;
    var rawStars = o.stars != null ? o.stars : (hasPar ? efficiencyStars(o.blocks, o.par) : maxStars);
    var stars = Math.max(0, Math.min(maxStars, Math.round(rawStars)));
    // The next-star line: from blocks vs par, or the game's own words.
    var starLine = typeof o.starLine === 'string' ? o.starLine :
        (hasPar ? nextStarLine(o.blocks, o.par, stars, o.measure) : '');
    var firstTry = o.firstTry != null ? !!o.firstTry :
        (tries.runs === 1 && tries.firstTry && (tries.key == null || adv.level == null || tries.key === String(adv.level)));
    adv.stars = stars;
    adv.starLine = starLine;
    adv.firstTry = firstTry;
    if (o.app) saveBestStars(o.app, adv.level != null ? adv.level : 0, stars);
    var html = '';
    for (var s = 0; s < maxStars; s++) html += starSvg(s < stars);
    c.__stars.innerHTML = html;
    c.__stars.setAttribute('aria-label', stars + ' of ' + maxStars + ' stars');
    c.__stars.setAttribute('role', 'img');
    var word = o.unit || 'Level';
    c.__cheer.textContent = o.cheer || (isFinal ? 'You beat every level!' :
        ('Awesome! You solved ' + word + (adv.level != null ? ' ' + adv.level : '') + '!'));
    c.className = 'tt-win' + (isFinal ? ' is-final' : '');
    // Re-mount the pose so the hop plays again on every win.
    if (c.__bot) {
      c.__bot.removeAttribute('data-pose');
      c.__bot.innerHTML = '';
      botPose(c.__bot, isFinal || stars >= maxStars ? 'proud' : 'cheer');
    }
    c.__tip.textContent = starLine;
    c.__tip.hidden = !starLine;
    c.__tip.classList.toggle('is-top', stars >= maxStars);
    c.__badge.hidden = !firstTry;
    c.classList.toggle('has-first', firstTry);
    // One clear button. "Next level →" on a normal card; on the final card
    // "What's next →" back to the Games page (or the game's own next thing).
    // Replay stays hidden so it never competes: level pills and Reset still
    // let a child try a level again.
    c.__next.hidden = !isFinal && typeof o.onNext !== 'function';
    c.__next.textContent = isFinal ? (o.finalLabel || 'What\'s next →') : (o.nextLabel || 'Next level →');
    if (isFinal && typeof o.onWhatsNext !== 'function') c.__next.setAttribute('data-href', gamesHref());
    else c.__next.removeAttribute('data-href');
    c.__next.setAttribute('data-tt-final', isFinal ? '1' : '0');
    c.__replay.hidden = true;
    c.__replay.textContent = '↺ Play again';
    var auto = !isFinal && typeof o.onNext === 'function' && o.auto !== false && autoAdvanceAllowed();
    adv.open = true;
    adv.active = auto;
    c.hidden = false;
    // The card is the one "Next level" button: game panels hide their own
    // duplicate Next button while it is open (thinka-tutorial.css).
    doc.body.classList.add('tt-win-open', 'tt-level-done');
    if (auto) {
      c.__bar.hidden = false;
      c.__fill.style.width = '0%';
      adv.start = now();
      advTick();
      adv.timer = root.setInterval(advTick, 50);
    } else {
      advReadyText();
    }
    placeAdv();
    return advInfo();
  }

  function restartWinAfterSurprise() {
    if (adv.open && adv.active) {
      adv.start = now();
      adv.remaining = adv.total;
    }
    if (adv.open && adv.el) {
      placeAdv();
      try { adv.el.__next.focus({preventScroll: true}); } catch (e) {}
    }
    return advInfo();
  }

  function cancelAutoAdvance() {
    if (adv.open) {
      if (adv.active) adv.cancelled = true;
      closeAdv();
    }
    return advInfo();
  }

  function advInfo() {
    if (adv.open && adv.active) adv.remaining = Math.max(0, adv.total - (now() - adv.start));
    return {
      open: !!adv.open, active: !!adv.active,
      remainingMs: adv.open ? Math.round(adv.active ? adv.remaining : 0) : 0,
      totalMs: adv.total, level: adv.level, nextLevel: adv.nextLevel,
      isFinal: !!adv.isFinal, cancelled: !!adv.cancelled, advanced: !!adv.advanced,
      stars: adv.stars, starLine: adv.starLine || '', firstTry: !!adv.firstTry,
      buttonLabel: adv.el ? adv.el.__next.textContent : '',
      whatsNextHref: adv.el ? adv.el.__next.getAttribute('data-href') : null
    };
  }

  /* ---------- Three-step hints (Cycle 5): never the whole answer ---------- */

  // One hint bubble per page. A level has up to 3 hints, gentlest first:
  //   1. a question about the goal, 2. the right kind of block or idea,
  //   3. a small nudge (the first step, or a glow on the useful block).
  // "Got it" is the one button; "Another hint" is a quiet text link after
  // hints 1 and 2. Hints never change stars or the First-try badge.
  var HINT_MAX = 3;
  var hint = {el: null, open: false, level: null, step: 0, seen: 0, list: [], opts: null,
    ring: null, ringTarget: null, ringTimer: null, ringSticky: false, wire: null, poll: null};

  /** Up to 3 hints as [{say, glow}] (strings or objects in, blanks dropped). */
  function normHints(raw) {
    var out = [];
    (raw || []).forEach(function(h) {
      if (out.length >= HINT_MAX || h == null) return;
      var item = typeof h === 'string' ? {say: h} : {say: h.say || h.text || '', glow: h.glow || null};
      item.say = String(item.say || '').trim();
      if (item.say) out.push(item);
    });
    return out;
  }

  function buildHint() {
    var c = el('div', 'tt-hb');
    c.setAttribute('role', 'dialog');
    c.setAttribute('aria-live', 'polite');
    c.setAttribute('aria-label', 'Hint');
    c.hidden = true;
    var bot = botSlot('tt-hb-bot', 'hint');
    var body = el('div', 'tt-hb-body');
    var head = el('div', 'tt-hb-head');
    var label = el('span', 'tt-hb-label', 'Hint 1 of 3');
    var dots = el('span', 'tt-hb-dots');
    dots.setAttribute('aria-hidden', 'true');
    head.appendChild(label);
    head.appendChild(dots);
    var text = el('div', 'tt-hb-text');
    var acts = el('div', 'tt-hb-actions');
    var got = el('button', 'tt-hb-got', 'Got it');
    got.type = 'button';
    got.setAttribute('data-tt-action', 'hint-got');
    var more = el('button', 'tt-hb-more', 'Another hint');
    more.type = 'button';
    more.setAttribute('data-tt-action', 'hint-more');
    acts.appendChild(got);
    acts.appendChild(more);
    body.appendChild(head);
    body.appendChild(text);
    body.appendChild(acts);
    c.appendChild(bot);
    c.appendChild(body);
    got.addEventListener('click', function(ev) { ev.stopPropagation(); closeHint(true); });
    more.addEventListener('click', function(ev) {
      ev.stopPropagation();
      if (hint.step < hint.list.length) showHint(hint.list, hint.step + 1, hint.opts);
    });
    // Taps inside the bubble never reach the game underneath.
    c.addEventListener('pointerdown', function(ev) { ev.stopPropagation(); });
    c.__bot = bot; c.__label = label; c.__dots = dots; c.__text = text; c.__got = got; c.__more = more;
    doc.body.appendChild(c);
    doc.addEventListener('keydown', function(ev) {
      if (hint.open && (ev.key === 'Escape' || ev.key === 'Esc')) closeHint(true);
    });
    // After "Got it" the glow stays on the useful block until the next tap.
    doc.addEventListener('pointerdown', function() {
      if (!hint.open && hint.ringSticky) clearHintGlow();
    }, true);
    root.addEventListener('resize', function() { if (hint.open) placeHint(); });
    return c;
  }

  function anchorRect(o) {
    var a = o && o.anchor ? find(o.anchor) : null;
    if (!a && hint.wire) a = find(hint.wire.button);
    if (a && visible(a)) return a.getBoundingClientRect();
    return null;
  }

  /** Next to the Hint button (below it, or above when there is no room), never off screen. */
  function placeHint() {
    var c = hint.el;
    if (!c || c.hidden) return;
    var vw = root.innerWidth, vh = root.innerHeight;
    var w = Math.max(260, Math.min(400, vw - 16));
    c.style.width = Math.round(w) + 'px';
    var h = c.offsetHeight;
    var r = anchorRect(hint.opts);
    var left, top, side = 'below';
    if (r) {
      var mid = r.left + r.width / 2;
      left = mid > vw / 2 ? r.right - w : r.left;
      if (r.bottom + 12 + h <= vh - 8) top = r.bottom + 12;
      else { top = r.top - 12 - h; side = 'above'; }
      left = Math.max(8, Math.min(vw - w - 8, left));
      top = Math.max(8, Math.min(vh - h - 8, top));
      var tail = Math.max(22, Math.min(w - 22, mid - left));
      c.style.setProperty('--tt-hb-tail', Math.round(tail) + 'px');
    } else {
      left = Math.round((vw - w) / 2);
      top = Math.max(8, Math.round(vh * 0.18));
      side = 'none';
    }
    c.setAttribute('data-side', side);
    c.style.left = Math.round(left) + 'px';
    c.style.top = Math.round(top) + 'px';
  }

  function glowTarget(item, o) {
    if (!item || !item.glow) return null;
    var g = item.glow;
    if (typeof g === 'string' && o && typeof o.glowFor === 'function') {
      try { g = o.glowFor(g) || g; } catch (e) {}
    }
    return g;
  }

  function glowRect(t) {
    var x = typeof t === 'function' ? t() : t;
    if (typeof x === 'string') x = find(x);
    if (!x) return null;
    if (isElement(x) || (x && typeof x.getBoundingClientRect === 'function')) {
      if (isElement(x) && !x.isConnected) return null;
      var b = x.getBoundingClientRect();
      return b.width > 0 && b.height > 0 ? b : null;
    }
    return x.width > 0 && x.height > 0 ? x : null;
  }

  function paintHintRing() {
    var ring = hint.ring;
    if (!ring || !hint.ringTarget) return;
    var r = null;
    try { r = glowRect(hint.ringTarget); } catch (e) { r = null; }
    if (!r) { ring.hidden = true; return; }
    ring.hidden = false;
    ring.style.left = Math.round(r.left - 5) + 'px';
    ring.style.top = Math.round(r.top - 5) + 'px';
    ring.style.width = Math.round(r.width + 10) + 'px';
    ring.style.height = Math.round(r.height + 10) + 'px';
  }

  function clearHintGlow() {
    if (hint.ringTimer) root.clearInterval(hint.ringTimer);
    hint.ringTimer = null;
    hint.ringTarget = null;
    hint.ringSticky = false;
    if (hint.ring) hint.ring.hidden = true;
  }

  function setHintGlow(t) {
    clearHintGlow();
    if (!t) return;
    if (!hint.ring) {
      hint.ring = el('div', 'tt-hb-ring');
      hint.ring.setAttribute('aria-hidden', 'true');
      hint.ring.hidden = true;
      doc.body.appendChild(hint.ring);
    }
    hint.ringTarget = t;
    paintHintRing();
    hint.ringTimer = root.setInterval(paintHintRing, 250);
  }

  /**
   * Show hint `step` (1-based) of a level's hints in the bubble.
   *   ThinkaTutorial.showHint(['Where does the rover need to end up?',
   *       'A Repeat block can do the same steps many times.',
   *       {say: 'Start with “Move forward”.', glow: '#fbPalette [data-add="drive"]'}], 1,
   *     {level: 3, anchor: '#fbHintBtn', glowFor: function(key) { return chip(key); }});
   */
  function showHint(levelHints, step, o) {
    o = o || {};
    if (!doc || !doc.body) return hintInfo();
    var list = normHints(levelHints);
    if (!list.length) return hintInfo();
    if (help.open) closeHelp();
    var key = o.level != null ? String(o.level) : hint.level;
    if (key !== hint.level) hint.seen = 0;
    hint.level = key;
    hint.list = list;
    hint.opts = o;
    var n = Math.max(1, Math.min(list.length, Math.round(Number(step) || 1)));
    hint.step = n;
    hint.seen = Math.max(hint.seen, n);
    if (!hint.el) hint.el = buildHint();
    var c = hint.el;
    var item = list[n - 1];
    c.__label.textContent = 'Hint ' + n + ' of ' + list.length;
    var dots = '';
    for (var i = 1; i <= list.length; i++) dots += '<i class="tt-hb-dot' + (i <= n ? ' is-on' : '') + '"></i>';
    c.__dots.innerHTML = dots;
    c.__text.textContent = item.say;
    c.__more.hidden = n >= list.length;
    c.setAttribute('data-step', String(n));
    c.classList.toggle('is-last', n >= list.length);
    // Thinka Bot hops again on every new hint.
    if (c.__bot) {
      c.__bot.removeAttribute('data-pose');
      c.__bot.innerHTML = '';
      botPose(c.__bot, 'hint');
    }
    c.hidden = false;
    hint.open = true;
    doc.body.classList.add('tt-hint-open');
    setHintGlow(glowTarget(item, o));
    placeHint();
    if (typeof o.onShow === 'function') { try { o.onShow(n, item); } catch (e) {} }
    return hintInfo();
  }

  /** Close the bubble. After "Got it" a hint-3 glow stays until the next tap. */
  function closeHint(keepGlow) {
    hint.open = false;
    if (hint.el) hint.el.hidden = true;
    if (doc && doc.body) doc.body.classList.remove('tt-hint-open');
    if (keepGlow && hint.ringTarget) hint.ringSticky = true;
    else clearHintGlow();
    return hintInfo();
  }

  /** Back to Hint 1 (a new level). */
  function resetHints() {
    closeHint();
    hint.level = null;
    hint.step = 0;
    hint.seen = 0;
    hint.list = [];
    return hintInfo();
  }

  function wireLevel(w) {
    var lv = null;
    try { lv = typeof w.level === 'function' ? w.level() : w.level; } catch (e) { lv = null; }
    return lv == null ? null : String(lv);
  }

  function wireHints(w, lv) {
    var h = w.hints;
    try { h = typeof h === 'function' ? h(lv) : (h && lv != null ? h[lv] : h); } catch (e) { h = null; }
    return normHints(h);
  }

  /**
   * Wire a game's Hint button: each tap opens the bubble (at the furthest
   * hint seen on this level); with the bubble open a tap shows the next one.
   * A new level starts again at Hint 1.
   *   ThinkaTutorial.hintButton({button: '#fbHintBtn', level: () => idx + 1,
   *     hints: (lv) => LEVELS[lv - 1].hints, glowFor: chip, anchor: optional,
   *     fallback: () => 'words for a level with no hints (free play)'});
   */
  function hintButton(w) {
    w = w || {};
    hint.wire = w;
    var btn = find(w.button);
    if (btn && !btn.__ttHint) {
      btn.__ttHint = true;
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.addEventListener('click', function(ev) {
        if (ev) ev.stopPropagation();
        openNextHint();
      });
    }
    if (!hint.poll) {
      // Level pills, auto-advance or a new round close the bubble and start
      // the next level at Hint 1, even without a levelVisit call.
      hint.poll = root.setInterval(function() {
        if (!hint.wire || hint.level == null) return;
        var lv = wireLevel(hint.wire);
        if (lv !== hint.level) resetHints();
        else if (hint.open) placeHint();
      }, 400);
    }
    return api;
  }

  function openNextHint() {
    var w = hint.wire;
    if (!w) return hintInfo();
    var lv = wireLevel(w);
    if (lv !== hint.level) { resetHints(); hint.level = lv; }
    var list = wireHints(w, lv);
    if (!list.length) {
      var words = typeof w.fallback === 'function' ? w.fallback(lv) : w.fallback;
      if (!words) return hintInfo();
      list = [{say: String(words)}];
    }
    var step = hint.open ? Math.min(list.length, hint.step + 1) : Math.max(1, hint.seen || 1);
    return showHint(list, step, {level: lv, anchor: w.anchor || w.button, glowFor: w.glowFor});
  }

  function hintInfo() {
    var c = hint.el;
    var item = hint.list[hint.step - 1] || null;
    return {
      open: !!hint.open, level: hint.level, step: hint.step, total: hint.list.length, seen: hint.seen,
      text: item ? item.say : '', label: c ? c.__label.textContent : '',
      more: !!(c && hint.open && !c.__more.hidden),
      glow: !!(hint.ringTarget && hint.ring && !hint.ring.hidden)
    };
  }

  /* ---------- One-line mission (Cycle 6): the goal at a glance ---------- */

  // One short, verb-first line with a small icon in a soft circle, at the
  // top of the level panel ("🌻 Plant all 4 seeds"). The longer level text
  // can stay below it, smaller (pass it as `desc`).
  function missionWords(text) {
    return String(text || '').trim().split(/\s+/).filter(function(w) { return /[A-Za-z0-9]/.test(w); }).length;
  }

  /**
   *   ThinkaTutorial.missionLine('🌻', 'Plant all 4 seeds',
   *       {into: '#fbGoal', before: '#fbGoalHead', desc: '#fbLevelDesc', id: 'farmbot'});
   * Reuses the line already in `into` (one per panel). An empty text hides it.
   */
  // The longer level text: off the panel in direct mode, shown by "?".
  var missionDesc = null;

  function missionLine(icon, text, o) {
    o = o || {};
    if (!doc) return null;
    var host = o.into ? find(o.into) : null;
    // Direct mode: the goal line sits on the game screen, not in the panel.
    var bar = current && current.stageBar;
    if (bar) { host = bar; o = Object.assign({}, o, {before: null}); }
    var line = null;
    if (host) {
      for (var i = 0; i < host.children.length; i++) {
        if (host.children[i].classList.contains('tt-mission')) { line = host.children[i]; break; }
      }
    }
    if (line && host && !o.before && host.firstElementChild !== line) {
      // Always the first thing in the panel (above the coach / New block card).
      host.insertBefore(line, host.firstChild);
    }
    if (!line) {
      line = el('div', 'tt-mission');
      line.setAttribute('role', 'note');
      line.__ico = el('span', 'tt-mission-ico');
      line.__ico.setAttribute('aria-hidden', 'true');
      line.__text = el('span', 'tt-mission-text');
      line.appendChild(line.__ico);
      line.appendChild(line.__text);
      if (host) {
        var before = o.before ? find(o.before) : null;
        if (before && before.parentNode === host) host.insertBefore(line, before);
        else host.insertBefore(line, host.firstChild);
      }
    }
    line.__ico = line.__ico || line.querySelector('.tt-mission-ico');
    line.__text = line.__text || line.querySelector('.tt-mission-text');
    var words = String(text || '').trim();
    if (o.id) line.setAttribute('data-mission', o.id);
    line.__ico.textContent = icon || '🎯';
    line.__text.textContent = words;
    line.setAttribute('aria-label', 'Mission: ' + words);
    line.hidden = !words;
    // The palette (which scrolls) gives up the line's height, not the program.
    if (doc.body) doc.body.classList.toggle('tt-mission-on', !!words);
    var desc = o.desc ? find(o.desc) : null;
    missionDesc = desc || null;
    if (desc && desc.classList) {
      desc.classList.add('tt-mission-desc');
      // A short level text that only says the mission again is not shown twice.
      var norm = function(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
      desc.classList.toggle('is-mission-same', !!words && norm(desc.textContent) === norm(words));
    }
    if (current) current.update();
    return line;
  }

  /** The mission line showing now: {visible, icon, text, words, size}. */
  function missionInfo() {
    var all = doc ? doc.querySelectorAll('.tt-mission') : [];
    for (var i = 0; i < all.length; i++) {
      var m = all[i];
      if (m.hidden || !visible(m)) continue;
      var t = m.querySelector('.tt-mission-text');
      var text = t ? t.textContent : '';
      return {visible: true, icon: (m.querySelector('.tt-mission-ico') || {}).textContent || '', text: text,
        words: missionWords(text), size: t ? parseFloat(root.getComputedStyle(t).fontSize) : 0, game: m.getAttribute('data-mission') || ''};
    }
    return {visible: false, icon: '', text: '', words: 0, size: 0, game: ''};
  }

  function missionShown() {
    return !!(doc && doc.querySelector && missionInfo().visible);
  }

  /* ---------- "?" Show me how again (Cycle 6) ---------- */

  // A small round "?" beside the Hint button. It opens the level's intro
  // again: the Level 1 tutorial steps, the "New block!" / "New rule!" card
  // the level brought in, or (with neither) Thinka Bot's "How to play" card
  // for the game. One "Got it" button closes it. It never blocks play and
  // never changes stars or the First-try badge.
  var help = {el: null, btn: null, open: false, kind: '', level: null, wire: null, poll: null, glow: false};

  var HOW_TO = [
    {icon: '👆', text: 'Pick blocks: tap one to add it.'},
    {icon: '🔢', text: 'Put them in order, top to bottom.'},
    {icon: '▶️', text: 'Press Run and watch it work!'}
  ];

  function buildHelp() {
    var c = el('div', 'tt-help');
    c.setAttribute('role', 'dialog');
    c.setAttribute('aria-label', 'Show me how again');
    c.hidden = true;
    var bot = botSlot('tt-help-bot', 'point');
    var body = el('div', 'tt-help-body');
    var badge = el('span', 'tt-help-badge');
    var title = el('div', 'tt-help-title');
    var detail = el('div', 'tt-help-detail');
    var diagram = el('div', 'tt-help-diagram');
    var steps = el('ol', 'tt-help-steps');
    var tip = el('div', 'tt-help-tip');
    var got = el('button', 'tt-help-got', 'Got it');
    got.type = 'button';
    got.setAttribute('data-tt-action', 'help-got');
    var acts = el('div', 'tt-help-actions');
    acts.appendChild(got);
    body.appendChild(badge);
    body.appendChild(title);
    body.appendChild(detail);
    body.appendChild(diagram);
    body.appendChild(steps);
    body.appendChild(tip);
    body.appendChild(acts);
    c.appendChild(bot);
    c.appendChild(body);
    got.addEventListener('click', function(ev) { ev.stopPropagation(); closeHelp(); });
    c.addEventListener('pointerdown', function(ev) { ev.stopPropagation(); });
    c.addEventListener('click', function(ev) { ev.stopPropagation(); });
    c.__bot = bot; c.__badge = badge; c.__title = title; c.__detail = detail; c.__diagram = diagram; c.__steps = steps; c.__tip = tip; c.__got = got;
    doc.body.appendChild(c);
    doc.addEventListener('keydown', function(ev) {
      if (help.open && (ev.key === 'Escape' || ev.key === 'Esc')) closeHelp();
    });
    root.addEventListener('resize', function() { if (help.open) placeHelp(); });
    return c;
  }

  /** Below (or above) the "?" button, never off screen. */
  function placeHelp() {
    var c = help.el;
    if (!c || c.hidden) return;
    var vw = root.innerWidth, vh = root.innerHeight;
    var w = Math.max(280, Math.min(420, vw - 16));
    c.style.width = Math.round(w) + 'px';
    var h = c.offsetHeight;
    var a = help.btn && visible(help.btn) ? help.btn.getBoundingClientRect() : null;
    var left, top, side = 'below';
    if (a) {
      var mid = a.left + a.width / 2;
      left = mid > vw / 2 ? a.right - w + 10 : a.left - 10;
      if (a.bottom + 12 + h <= vh - 8) top = a.bottom + 12;
      else { top = a.top - 12 - h; side = 'above'; }
      left = Math.max(8, Math.min(vw - w - 8, left));
      top = Math.max(8, Math.min(vh - h - 8, top));
      c.style.setProperty('--tt-hb-tail', Math.round(Math.max(22, Math.min(w - 22, mid - left))) + 'px');
    } else {
      left = Math.round((vw - w) / 2);
      top = Math.max(8, Math.round(vh * 0.18));
      side = 'none';
    }
    c.setAttribute('data-side', side);
    c.style.left = Math.round(left) + 'px';
    c.style.top = Math.round(top) + 'px';
  }

  function helpLevel() {
    var w = help.wire;
    if (!w) return null;
    var lv = null;
    try { lv = typeof w.level === 'function' ? w.level() : w.level; } catch (e) { lv = null; }
    if (lv == null && current) lv = current.levelNum();
    return lv == null ? null : lv;
  }

  /** The words on a Run button, without the "3" pill or the ▶. */
  function runWords(coach) {
    var o = coach.opts || {};
    // Live games (no Run button) can say what to watch for instead.
    if (o.run === false) return val(o.watch, o) || '';
    var sel = o.runButton || (o.run && o.run.target);
    var b = sel ? find(sel) : null;
    var t = b ? String(b.textContent || '').replace(/[0-9▶►]/g, '').replace(/\s+/g, ' ').trim() : '';
    return t ? 'Press “' + t + '” to watch it work!' : 'Press Run to watch it work!';
  }

  /** What "?" shows on this level: {kind, badge, icon, title, diagram, steps, tip, target, spec}. */
  function helpCard(lv) {
    var w = help.wire || {};
    var custom = null;
    if (typeof w.card === 'function') {
      try { custom = w.card(lv); } catch (e) { custom = null; }
    }
    if (custom) return custom;
    var coach = current;
    if (coach && coach.isActive() && coach.steps.length) {
      var steps = coach.steps.map(function(s) { return {text: val(s.say, s) || ''}; })
          .filter(function(s) { return s.text; });
      var go = runWords(coach);
      if (go) steps.push({text: go});
      return {kind: 'tutorial', badge: val(coach.opts.title, coach.opts) || 'Level 1 tutorial', icon: 'flag',
        title: w.tutorialTitle || 'How to do this level', steps: steps.slice(0, 5)};
    }
    var spec = coach ? coach.mechFor(coach.levelNum()) : null;
    if (spec) {
      return {kind: 'new-block', badge: val(spec.badge, spec) || 'New block!', icon: spec.icon || 'star',
        title: val(spec.title, spec) || '', diagram: val(spec.diagram, spec), tip: val(spec.tip, spec) || '',
        target: spec.target, spec: spec};
    }
    var how = w.howTo || {};
    return {kind: 'how', badge: 'How to play', icon: how.icon || 'run',
      title: how.title || 'How to play', steps: how.steps || HOW_TO};
  }

  function openHelp() {
    var w = help.wire;
    if (!w || !doc || !doc.body) return helpInfo();
    closeHint();
    var lv = helpLevel();
    var card = helpCard(lv);
    if (!help.el) help.el = buildHelp();
    var c = help.el;
    c.__badge.textContent = card.badge;
    c.className = 'tt-help is-' + card.kind + (/rule/i.test(card.badge) ? ' is-rule' : '');
    c.__title.innerHTML = iconSvg(card.icon || 'star', 18);
    c.__title.appendChild(el('span', 'tt-help-title-text', card.title || ''));
    // Direct mode: the level's longer text left the panel; it lives here.
    var detail = card.detail != null ? card.detail :
        (missionDesc && card.kind !== 'tutorial' && (!visible(missionDesc) || (current && current.stageBar)) ?
          String(missionDesc.textContent || '').replace(/\s+/g, ' ').trim() : '');
    c.__detail.textContent = detail;
    c.__detail.hidden = !detail;
    c.__diagram.hidden = !card.diagram;
    if (card.diagram) renderDiagram(c.__diagram, card.diagram);
    else c.__diagram.innerHTML = '';
    c.__steps.innerHTML = '';
    (card.steps || []).forEach(function(s, i) {
      var li = el('li', 'tt-help-step');
      li.appendChild(el('span', 'tt-help-num', s.icon || String(i + 1)));
      li.appendChild(el('span', 'tt-help-step-text', s.text || String(s)));
      c.__steps.appendChild(li);
    });
    c.__steps.hidden = !(card.steps && card.steps.length);
    c.__tip.textContent = card.kind === 'new-block' && card.tip ? '👆 ' + card.tip : (card.tip || '');
    c.__tip.hidden = !c.__tip.textContent;
    c.__bot.removeAttribute('data-pose');
    c.__bot.innerHTML = '';
    botPose(c.__bot, card.kind === 'how' ? 'wave' : 'point');
    c.hidden = false;
    help.open = true;
    help.kind = card.kind;
    help.level = lv == null ? null : String(lv);
    if (help.btn) help.btn.setAttribute('aria-expanded', 'true');
    doc.body.classList.add('tt-help-open');
    // The new block glows in the palette again (Blockly flyouts scroll to it).
    if (card.spec && typeof card.spec.reveal === 'function') {
      try { card.spec.reveal.call(card.spec, 'show'); } catch (e) {}
    }
    var t = card.target ? findAll(card.target, card.spec).filter(visible)[0] : null;
    if (t) {
      setHintGlow(t);
      help.glow = true;
    }
    placeHelp();
    if (typeof w.onOpen === 'function') { try { w.onOpen(card); } catch (e) {} }
    return helpInfo();
  }

  function closeHelp() {
    var was = help.open;
    help.open = false;
    if (help.el) help.el.hidden = true;
    if (help.btn) help.btn.setAttribute('aria-expanded', 'false');
    if (doc && doc.body) doc.body.classList.remove('tt-help-open');
    if (help.glow) {
      help.glow = false;
      if (!hint.open) clearHintGlow();
    }
    if (was && help.wire && typeof help.wire.onClose === 'function') { try { help.wire.onClose(); } catch (e) {} }
    return helpInfo();
  }

  function helpHidden(w) {
    if (!w || typeof w.hidden !== 'function') return false;
    try { return !!w.hidden(); } catch (e) { return false; }
  }

  /**
   * Add the round "?" button next to the game's Hint button.
   *   ThinkaTutorial.helpButton({near: '#fbHintBtn', level: () => idx + 1,
   *     howTo: {title: 'How to play Farm Bot', steps: [{icon, text}, …]},
   *     hidden: () => freePlay, card: (lv) => optional own card, place: 'after'});
   */
  function helpButton(w) {
    w = w || {};
    if (!doc || !doc.body) return api;
    help.wire = w;
    var near = w.near ? find(w.near) : null;
    var btn = w.button ? find(w.button) : null;
    if (!btn && help.btn && help.btn.isConnected) btn = help.btn;
    if (!btn) {
      btn = el('button', 'tt-qbtn', '?');
      btn.type = 'button';
      btn.id = w.id || 'ttHelpBtn';
      if (near && near.parentNode) {
        near.parentNode.insertBefore(btn, w.place === 'after' ? near.nextSibling : near);
      } else {
        (find(w.into) || doc.body).appendChild(btn);
      }
    }
    btn.setAttribute('aria-label', 'Show me how again');
    btn.setAttribute('title', 'Show me how again');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('data-tt-action', 'help');
    btn.classList.add('tt-qbtn');
    if (!btn.__ttHelp) {
      btn.__ttHelp = true;
      btn.addEventListener('click', function(ev) {
        if (ev) ev.stopPropagation();
        if (help.open) closeHelp();
        else openHelp();
      });
    }
    help.btn = btn;
    btn.hidden = helpHidden(w);
    if (!help.poll) {
      help.poll = root.setInterval(function() {
        if (!help.wire || !help.btn) return;
        var hide = helpHidden(help.wire);
        if (help.btn.hidden !== hide) help.btn.hidden = hide;
        if (!help.open) return;
        var lv = helpLevel();
        if (hide || (lv == null ? null : String(lv)) !== help.level) closeHelp();
        else placeHelp();
      }, 400);
    }
    return api;
  }

  function helpInfo() {
    var c = help.el;
    var vis = function(e) { return !!(e && !e.hidden && visible(e)); };
    return {
      open: !!help.open, kind: help.open ? help.kind : '', level: help.level,
      badge: c ? c.__badge.textContent : '', title: c ? c.__title.textContent : '',
      detail: c && !c.__detail.hidden ? c.__detail.textContent : '',
      steps: c ? [].slice.call(c.__steps.querySelectorAll('.tt-help-step-text')).map(function(s) { return s.textContent; }) : [],
      buttons: c && help.open ? [].slice.call(c.querySelectorAll('button')).filter(vis).map(function(b) { return b.textContent; }) : [],
      button: !!(help.btn && help.btn.isConnected && !help.btn.hidden),
      glow: !!(help.glow && hint.ring && !hint.ring.hidden)
    };
  }

  /* ---------- Blockly helpers (read through window.ThinkaBlocklyBridge) ---------- */

  function bridge() {
    var b = root.ThinkaBlocklyBridge;
    return b && b.program ? b : null;
  }

  function call(name, args) {
    var b = bridge();
    if (!b || typeof b[name] !== 'function') return null;
    try { return b[name].apply(b, args || []); } catch (e) { return null; }
  }

  /** Flatten the program: every block with its stack, index and parent. */
  function flatten(stacks) {
    var out = [];
    function walk(list, parent, inputName, top) {
      (list || []).forEach(function(node, i) {
        out.push({node: node, list: list, index: i, parent: parent, input: inputName || null, top: top});
        var inputs = node.inputs || {};
        Object.keys(inputs).forEach(function(name) { walk(inputs[name], node, name, top); });
      });
    }
    (stacks || []).forEach(function(stack, i) { walk(stack, null, null, i); });
    return out;
  }

  function asRect(r) {
    return r && r.width > 0 && r.height > 0 ?
        {left: r.left, top: r.top, width: r.width, height: r.height} : null;
  }

  var blockly = {
    ready: function() { return !!bridge(); },
    /** Stacks of plain {id, type, fields, inputs} nodes, top to bottom. */
    program: function() { return call('program') || []; },
    /** Every block, flattened: [{node, list, index, parent, input, top}]. */
    blocks: function() { return flatten(blockly.program()); },
    /** All (non-shadow) blocks of a type. */
    ofType: function(type) {
      return blockly.blocks().filter(function(b) { return b.node.type === type && !b.node.shadow; });
    },
    scale: function() { return Number(call('scale')) || 0; },
    /** SVG group of a workspace block (gets .is-running-step / .is-failed-step). */
    svg: function(id) { return id ? call('blockSvg', [id]) : null; },
    /** SVG group of a flyout block (a "New block!" spotlight target). */
    flyoutSvg: function(type, value) { return call('flyoutBlockSvg', [type, value == null ? null : value]); },
    /** Scroll the flyout so that block is in view. */
    revealFlyout: function(type, value) { return !!call('revealFlyoutBlock', [type, value == null ? null : value]); },
    /** Blockly's own highlight on the block running now (null clears). */
    highlight: function(id) { call('highlightBlock', [id || null]); },
    /** Swap the toolbox (XML text) when a game changes level in the page. */
    toolbox: function(xml) { return !!call('updateToolbox', [xml]); },
    /** Tag every block in program order, so runState() counts steps. */
    tagProgram: function() {
      blockly.blocks().forEach(function(b) {
        if (b.node.shadow) return;
        var s = blockly.svg(b.node.id);
        if (s) tagRow(s, b.node);
      });
    },
    /**
     * Live run, one step: Blockly lights up block `id` and the coach marks
     * it as the running step (ThinkaTutorial.runState().runningStep).
     */
    runStep: function(id, container) {
      if (!id) return null;
      blockly.highlight(id);
      var s = blockly.svg(id);
      if (!s) return null;
      if (!s.hasAttribute('data-tt-row')) tagRow(s, {id: id});
      return setRunningStep(s, container);
    },
    blockRect: function(id) { return asRect(call('blockRect', [id])); },
    fieldRect: function(id, name) { return asRect(call('fieldRect', [id, name])); },
    flyoutShown: function() { return !!call('flyoutShown'); },
    flyoutBlockRect: function(type) { return asRect(call('flyoutBlockRect', [type])); },
    /** Where a dragged block's top-left goes to snap under (or inside) a block. */
    dropUnder: function(id, inputName) { return call('connectionPoint', [id, inputName || null]); },
    /** The toolbox category button whose label starts with `name`. */
    category: function(name) {
      var rows = doc.querySelectorAll('.blocklyTreeRow');
      var want = String(name).toLowerCase();
      for (var i = 0; i < rows.length; i++) {
        var text = (rows[i].textContent || '').trim().toLowerCase();
        if (text.indexOf(want) === 0 && visible(rows[i])) return rows[i];
      }
      return null;
    },
    /** The text box of the field editor that is open now, if any. */
    editorInput: function() {
      var list = doc.querySelectorAll('.blocklyWidgetDiv .blocklyHtmlInput');
      for (var i = 0; i < list.length; i++) {
        if (visible(list[i])) return list[i];
      }
      return null;
    },
    /** Is the field editor open over this rect (e.g. a block's number field)? */
    editing: function(rect) {
      var input = blockly.editorInput();
      if (!input || !rect) return false;
      var r = input.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return cx >= rect.left - 6 && cx <= rect.left + rect.width + 6 &&
          cy >= rect.top - 6 && cy <= rect.top + rect.height + 6;
    },
    /** Rect of the main (paper) workspace. */
    workspaceRect: function() {
      var bg = doc.querySelector('.blocklyMainBackground');
      return bg ? asRect(bg.getBoundingClientRect()) : null;
    },
    /** An empty spot in the workspace, to the right of and below the start. */
    emptySpot: function(fx, fy) {
      var r = blockly.workspaceRect();
      if (!r) return null;
      return {x: Math.round(r.left + r.width * (fx == null ? 0.45 : fx)),
        y: Math.round(r.top + r.height * (fy == null ? 0.5 : fy))};
    },
    /**
     * Keep the coach in step with Blockly: workspace changes re-check the
     * step at once, and when the strip shows or hides inside `slot` the
     * workspace is resized to fit what is left.
     */
    watch: function(coach, slot) {
      if (!coach) return;
      var b = bridge();
      var alive = true;
      if (b && b.onChange) {
        b.onChange(function() { if (alive && current === coach) coach.schedule(); });
      }
      var host = typeof slot === 'string' ? doc.querySelector(slot) : slot;
      var ro = null;
      if (host && root.ResizeObserver) {
        ro = new root.ResizeObserver(function() {
          var bb = root.ThinkaBlocklyBridge;
          if (alive && bb && bb.resize) { try { bb.resize(); } catch (e) {} }
        });
        ro.observe(host);
      }
      coach.unwatch = function() {
        alive = false;
        if (ro) ro.disconnect();
      };
    }
  };

  var api = {
    mount: function(opts) {
      if (current) current.destroy();
      if (!doc || !doc.body) return null;
      current = new Coach(opts);
      current.update();
      return current;
    },
    update: function() { if (current) current.update(); },
    win: function() { if (current) current.win(); },
    destroy: function() { if (current) current.destroy(); },
    state: function() { return current ? current.info : {active: false, step: 0, total: 0}; },
    targetElement: function() { return current ? find(current.target, current.stepRef) : null; },
    firstExtra: firstExtra,
    numberRows: numberRows,
    blockly: blockly,
    // Win card with auto-advance.
    showWinAutoAdvance: showWinAutoAdvance,
    restartWinAfterSurprise: restartWinAfterSurprise,
    cancelAutoAdvance: cancelAutoAdvance,
    autoAdvanceState: advInfo,
    // One star rule, next-star line, first-try runs, best stars (Cycle 4).
    efficiencyStars: efficiencyStars,
    nextStarLine: nextStarLine,
    starSlack: STAR_SLACK,
    levelVisit: levelVisit,
    noteRun: noteRun,
    tryState: tryInfo,
    bestStars: bestStars,
    saveBestStars: saveBestStars,
    gamesHref: gamesHref,
    // Three-step hints (Cycle 5).
    showHint: showHint,
    hintButton: hintButton,
    openHint: openNextHint,
    closeHint: function() { return closeHint(false); },
    resetHints: resetHints,
    hintState: hintInfo,
    normHints: normHints,
    hintMax: HINT_MAX,
    // One-line mission and the "?" Show me how again card (Cycle 6).
    missionLine: missionLine,
    missionState: missionInfo,
    missionWords: missionWords,
    helpButton: helpButton,
    openHelp: openHelp,
    closeHelp: closeHelp,
    helpState: helpInfo,
    howToSteps: HOW_TO,
    // "New block!" / "New rule!" explainer.
    mechanicState: function() {
      return current ? current.mechInfo() :
          {visible: false, level: null, badge: '', title: '', diagram: '', showingHint: false, dismissed: false};
    },
    showMe: function() { if (current) current.showMeHint(); },
    dismissMechanic: function() { if (current) current.dismissMech('close'); },
    // Live run highlights and failure nudges.
    tagRow: tagRow,
    rowFor: rowFor,
    playRun: playRun,
    setRunningStep: setRunningStep,
    clearRunHighlights: clearRunHighlights,
    showFailureNudge: showFailureNudge,
    runState: runInfo,
    icon: iconSvg,
    // Direct mode (Cycle 11): a page rect for a spot on a game canvas drawn
    // at logical size lw x lh (letterboxing counted), for a step's `look`.
    canvasRect: function(canvas, x, y, w, h, lw, lh) {
      var c = typeof canvas === 'string' ? doc.querySelector(canvas) : canvas;
      if (!c || !c.getBoundingClientRect) return null;
      var r = c.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      var sx = r.width / (lw || c.width || r.width), sy = r.height / (lh || c.height || r.height);
      return {left: r.left + x * sx, top: r.top + y * sy, width: w * sx, height: h * sy};
    }
  };
  Object.defineProperty(api, 'current', {get: function() { return current; }});
  root.ThinkaTutorial = api;
  // Node (level checks): the star rule without a page.
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
