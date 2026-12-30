/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 — Knowing Your Computer, for every grade. Education first, then the
 * game. Many children are using a laptop for the very first time, so this
 * assumes nothing, and asks very little reading:
 *
 *   1. Care cards      Four big Bright Toybox pictures (clean dry hands, no
 *                      food or drinks, two hands to carry, gentle keys). Tap
 *                      each one: it bounces, sparkles and Thinka Bot cheers.
 *   2. Meet the parts  A big laptop with glowing parts to tap; each part's
 *                      picture card pops up. Grades 4–6 then see Input →
 *                      Brain and Memory → Output; Grades 7–9 Input → CPU →
 *                      Output, with RAM and Storage.
 *   3. Quick check     Two or three questions with big picture cards. A wrong
 *                      tap is a gentle jacaranda wobble (never red); a right
 *                      tap is fynbos green with sparkles.
 *   Then a short "Awesome!" card flows into the Fix-it Bench (lessons/
 *   bench.js: Thinka Bot's Fix-it Shop for Grades 1–3). Grades 1–3 then
 *   practise with the Workshop Hunt; Grades 4–9 with the Fix-it Bench jobs.
 *
 * One focused beat per screen: the big question sits right above the
 * pictures, one big Next button below. "This is a computer" is its own
 * Teach card (ThinkaPlayer), never squeezed in beside the care cards.
 * Pictures are the approved Week 1 set in lessons/art/w1/*.webp (bundled by
 * `make offline`). Local files only. Fits 1366x768 with no page scroll.
 * Answers are saved per step (ctx.saveAnswer), so a refresh resumes at the
 * same place and looking back at a step shows what the child picked.
 * In the Fix-it Bench, the HUD's "Computer parts" button opens the parts
 * again (ThinkaBasics.openReview) without leaving the bench.
 */
(function(root) {
  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function sfx(name) {
    if (root.ThinkaSfx && ThinkaSfx.play) {
      ThinkaSfx.play(name);
    }
  }

  function bandOf(ctx) {
    var band = (ctx && ctx.band) || '';
    return band === 'senior' || band === 'intermediate' ? band : 'foundation';
  }

  function later(ctx, ms, fn) {
    var id = root.setTimeout(fn, ctx && ctx.fast ? Math.min(ms, 160) : ms);
    if (ctx && ctx.onCleanup) {
      ctx.onCleanup(function() {
        root.clearTimeout(id);
      });
    }
    return id;
  }


  // -------------------------------------------------------------------
  // Pictures: the approved Bright Toybox Week 1 set (480×360 WebP), shown
  // with object-fit: contain in rounded frames. Every picture has alt text.

  var ART_DIR = 'lessons/art/w1/';
  var ART = {
    hands: ['care-clean-hands', 'Two clean hands above a folded towel'],
    food: ['care-no-food', 'No food or drinks near the laptop'],
    carry: ['care-two-hands', 'Two hands carrying a closed laptop'],
    gentle: ['care-gentle-keys', 'A finger pressing a key gently'],
    screen: ['part-screen', 'A laptop screen showing a sunny picture'],
    keyboard: ['part-keyboard', 'A laptop keyboard'],
    trackpad: ['part-trackpad-mouse', 'A trackpad and a mouse'],
    power: ['part-power-charger', 'A laptop power button and charger'],
    speakers: ['part-speakers-headphones', 'Speakers and headphones'],
    ports: ['part-ports', 'The ports on the side of a laptop'],
    input: ['flow-input', 'Input: a keyboard and mouse sending instructions in'],
    brain: ['flow-brain-cpu', 'The brain: a smiling processor chip'],
    cpu: ['flow-brain-cpu', 'The CPU: a smiling processor chip'],
    memory: ['flow-memory-ram', 'Memory: a RAM stick'],
    ram: ['flow-memory-ram', 'RAM: a memory stick'],
    storage: ['flow-storage', 'Storage: a drive that keeps files'],
    output: ['flow-output', 'Output: a screen and speakers showing the answer']
  };

  function artSrc(id) {
    var art = ART[id] || ART.screen;
    return ART_DIR + art[0] + '.webp';
  }

  /** A crisp <img> for a picture id (alt text from ART unless alt is given). */
  function artImg(id, cls, alt) {
    var art = ART[id] || ART.screen;
    return '<img class="kc-art ' + (cls || '') + '" src="' + artSrc(id) + '" alt="' + esc(alt == null ? art[1] : alt) +
        '" width="480" height="360" decoding="async" draggable="false">';
  }

  /** Small pictures on pills, cards and the quick check (decorative: the label names it). */
  function icon(id, cls) {
    return artImg(id, cls || 'kc-icon', '');
  }

  // Care pictures: positive and plain, no red. Captions are 3–4 words; the
  // short "say" line pops up when a child taps the card.
  var CARE = [
    {id: 'hands', title: 'Clean, dry hands', say: 'Wash and dry first!'},
    {id: 'food', title: 'No food or drinks', say: 'Crumbs and water break it.'},
    {id: 'carry', title: 'Carry with two hands', say: 'Close it. Hold with both hands.'},
    {id: 'gentle', title: 'Press keys gently', say: 'A soft tap is enough.'}
  ];

  // -------------------------------------------------------------------
  // Parts and the "how it thinks" flow for each grade band.

  var PARTS = {
    screen: {name: 'Screen', job: 'Shows pictures and words.', cheer: 'You found the screen!'},
    keyboard: {name: 'Keyboard', job: 'Types letters and numbers.', cheer: 'You found the keyboard!'},
    trackpad: {name: 'Trackpad / Mouse', job: 'Moves the little arrow.', cheer: 'You found the trackpad!'},
    power: {name: 'Power button & Charger', job: 'Wakes it up. Gives it power.', cheer: 'You found the power!'},
    speakers: {name: 'Speakers / Headphones', job: 'Plays sound.', cheer: 'You found the speakers!'},
    ports: {name: 'Ports & Power', job: 'Plug in a charger, mouse or memory stick.',
      cheer: 'You found the ports!'}
  };

  function partsFor(band) {
    if (band === 'senior') {
      return ['screen', 'keyboard', 'trackpad', 'ports'];
    }
    return ['screen', 'keyboard', 'trackpad', 'power', 'speakers'];
  }

  var FLOW = {
    intermediate: [
      {id: 'input', name: 'Input', words: 'The keyboard and trackpad send your instructions in.'},
      {id: 'brain', name: 'Brain (processor)', words: 'Thinks about your instructions, super fast.'},
      {id: 'memory', name: 'Memory', words: 'Remembers what you are doing right now.'},
      {id: 'output', name: 'Output', words: 'The screen and speakers show and play the answer.'}
    ],
    senior: [
      {id: 'input', name: 'Input', words: 'Keyboard, trackpad and mouse send data in.'},
      {id: 'cpu', name: 'Processing (CPU)', words: 'The CPU is the brain. It follows instructions, billions of steps a second.'},
      {id: 'ram', name: 'RAM (short-term memory)', words: 'Holds what is open right now. Forgets when the power goes off.'},
      {id: 'storage', name: 'Storage (SSD)', words: 'Keeps your files safe, even when the laptop is off.'},
      {id: 'output', name: 'Output', words: 'The screen and speakers show you the result.'}
    ]
  };

  var CHECKS = {
    // Grades 1–3: 4–5 word questions; the pictures do the rest.
    foundation: [
      {ask: 'Which part moves the arrow?', answer: 'trackpad',
        options: ['screen', 'trackpad', 'keyboard'], yes: 'Yes! The trackpad moves the arrow.'},
      {ask: 'Which part shows pictures?', answer: 'screen',
        options: ['speakers', 'power', 'screen'], yes: 'Yes! The screen shows pictures.'},
      {ask: 'Which part plays sound?', answer: 'speakers',
        options: ['keyboard', 'speakers', 'trackpad'], yes: 'Yes! Speakers play sound.'}
    ],
    intermediate: [
      {ask: 'Tap the part that moves the little arrow on the screen!', answer: 'trackpad',
        options: ['keyboard', 'screen', 'trackpad'], yes: 'Yes! The trackpad moves the little arrow.'},
      {ask: 'Which part shows us pictures and words?', answer: 'screen',
        options: ['screen', 'speakers', 'power'], yes: 'Yes! The screen shows pictures and words.'},
      {ask: 'You press a key. Which part does the thinking?', answer: 'brain',
        options: ['input', 'brain', 'output'], yes: 'Yes! The brain (processor) does the thinking.'}
    ],
    senior: [
      {ask: 'Tap the part that moves the little arrow on the screen!', answer: 'trackpad',
        options: ['trackpad', 'keyboard', 'screen'], yes: 'Yes! The trackpad (or a mouse) moves the pointer.'},
      {ask: 'Which one is an output? It shows you the result.', answer: 'screen',
        options: ['keyboard', 'screen', 'trackpad'], yes: 'Yes! The screen is an output.'},
      {ask: 'You save a story so it is still there tomorrow. Where does it go?', answer: 'storage',
        options: ['ram', 'cpu', 'storage'], yes: 'Yes! Storage keeps files, even when the power is off.'}
    ]
  };

  var NAMES = {
    input: 'Input', brain: 'Brain (processor)', memory: 'Memory', output: 'Output',
    cpu: 'CPU (the brain)', ram: 'RAM (short-term memory)', storage: 'Storage (SSD)'
  };

  var HINTS = {
    screen: 'That is the screen. It shows pictures and words.',
    keyboard: 'That is the keyboard. It has buttons for letters.',
    trackpad: 'That is the trackpad. It moves the little arrow.',
    power: 'That is the power button. It wakes the laptop up.',
    speakers: 'Those are the speakers. They play sound.',
    input: 'Input sends instructions in. Who does the thinking?',
    output: 'Output shows the answer. Who does the thinking?',
    ram: 'RAM forgets when the power goes off. Try another!',
    cpu: 'The CPU thinks, but it does not keep files. Try another!'
  };

  function nameOf(id) {
    return (PARTS[id] && PARTS[id].name) || NAMES[id] || id;
  }

  // -------------------------------------------------------------------
  // The big laptop (Step 2 and the review). Every part is a glowing,
  // tappable group with a large invisible hit area for small fingers.

  function hot(id, label, inner, hit) {
    return '<g class="kc-hot" data-part="' + id + '" tabindex="0" role="button" aria-label="' + esc(label) + '">' +
        hit.replace('<rect ', '<rect class="kc-hit" ').replace('<circle ', '<circle class="kc-hit" ') +
        inner +
        '<g class="kc-tick" transform="translate(' + tickAt(id) + ')"><circle r="15" fill="var(--fyn)" stroke="var(--ink)" stroke-width="3"/>' +
        '<path d="M-7 0l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>' +
      '</g>';
  }

  function tickAt(id) {
    return {screen: '586 40', keyboard: '366 298', trackpad: '444 386', power: '736 340', speakers: '120 314',
      ports: '74 372'}[id] || '0 0';
  }

  function laptopSvg(band) {
    var list = partsFor(band);
    var has = function(id) {
      return list.indexOf(id) !== -1;
    };
    var keys = '';
    var r;
    var c;
    for (r = 0; r < 4; r++) {
      for (c = 0; c < 11; c++) {
        keys += '<rect x="' + (186 + c * 33 + (r % 2) * 8) + '" y="' + (316 + r * 15) + '" width="27" height="11" rx="3" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="1.6"/>';
      }
    }
    var grille = function(x) {
      var dots = '';
      var i;
      for (i = 0; i < 12; i++) {
        dots += '<circle cx="' + (x + (i % 3) * 9) + '" cy="' + (322 + Math.floor(i / 3) * 12) + '" r="2.6" fill="var(--ink-2)"/>';
      }
      return dots;
    };
    var screen = '<rect x="164" y="34" width="392" height="232" rx="10" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="4"/>' +
      '<circle cx="496" cy="88" r="22" fill="var(--sun)"/>' +
      '<path d="M164 230l90-70 60 46 48-34 98 72v12a10 10 0 0 1-10 10H174a10 10 0 0 1-10-10z" fill="var(--fyn)" opacity=".85"/>' +
      '<rect x="196" y="66" width="150" height="16" rx="6" fill="var(--ember)"/><rect x="196" y="92" width="110" height="10" rx="4" fill="var(--ink-3)"/>' +
      '<path d="M410 150l18 15-8 1 5 10-5 2-5-10-6 6z" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>';
    var body = '<svg class="kc-laptop" viewBox="0 0 780 450" role="group" aria-label="A laptop. Tap each part.">' +
      // Desk shadow, lid and base.
      '<ellipse cx="360" cy="430" rx="340" ry="14" fill="var(--paper-3)"/>' +
      '<rect x="140" y="12" width="440" height="276" rx="20" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="5"/>' +
      '<circle cx="360" cy="24" r="5" fill="var(--ink)"/>' +
      '<path d="M96 292h528l70 120a10 10 0 0 1-9 15H35a10 10 0 0 1-9-15z" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M60 400h600" stroke="var(--ink-3)" stroke-width="2"/>' +
      hot('screen', nameOf('screen'), screen, '<rect x="150" y="20" width="420" height="262" rx="16" fill="transparent"/>') +
      hot('keyboard', nameOf('keyboard'), '<g>' + keys + '</g>', '<rect x="176" y="306" width="378" height="72" rx="10" fill="transparent"/>') +
      hot('trackpad', nameOf('trackpad'), '<rect x="300" y="384" width="124" height="30" rx="7" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="3"/>',
          '<rect x="280" y="379" width="164" height="40" rx="10" fill="transparent"/>');
    if (has('speakers')) {
      body += hot('speakers', nameOf('speakers'), '<g>' + grille(128) + grille(574) +
          '<rect class="kc-hit" x="562" y="308" width="48" height="62" rx="10" fill="transparent"/></g>',
          '<rect x="112" y="308" width="58" height="62" rx="10" fill="transparent"/>');
    }
    if (has('power')) {
      body += hot('power', nameOf('power'),
          '<circle cx="640" cy="318" r="13" fill="var(--ember)" stroke="var(--ink)" stroke-width="3.5"/>' +
          '<path d="M635 313a7 7 0 1 0 10 0M640 309v8" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>' +
          '<path d="M684 396c30 0 34 -30 60 -30" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>' +
          '<rect x="738" y="352" width="30" height="28" rx="6" fill="var(--sun)" stroke="var(--ink)" stroke-width="3"/>' +
          '<path d="M768 360h8M768 372h8" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>',
          '<rect x="620" y="296" width="156" height="96" rx="14" fill="transparent"/>');
    }
    if (has('ports')) {
      body += hot('ports', nameOf('ports'),
          '<rect x="60" y="384" width="26" height="12" rx="3" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2.5"/>' +
          '<rect x="92" y="384" width="26" height="12" rx="3" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2.5"/>' +
          '<circle cx="640" cy="318" r="13" fill="var(--ember)" stroke="var(--ink)" stroke-width="3.5"/>' +
          '<path d="M635 313a7 7 0 1 0 10 0M640 309v8" fill="none" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>' +
          '<path d="M684 396c30 0 34 -30 60 -30" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>' +
          '<rect x="738" y="352" width="30" height="28" rx="6" fill="var(--sun)" stroke="var(--ink)" stroke-width="3"/>',
          '<rect x="44" y="370" width="92" height="40" rx="10" fill="transparent"/>');
      // The charger and power button belong to the same "Ports & Power" part.
      body += '<g class="kc-hot kc-hot--twin" data-part="ports" aria-hidden="true">' +
          '<rect class="kc-hit" x="620" y="296" width="156" height="96" rx="14" fill="transparent"/></g>';
    }
    return body + '</svg>';
  }


  function setPrompt(text) {
    var el = document.getElementById('kcPrompt');
    if (el) {
      el.textContent = text;
    }
  }

  /** kind: 'oops' (jacaranda), 'ok' (fynbos) or ''. */
  function setSub(text, kind) {
    var el = document.getElementById('kcSub');
    if (!el) {
      return;
    }
    el.textContent = text || '';
    el.className = 'kc-sub' + (kind ? ' kc-sub--' + kind : '');
  }

  function setCount(text) {
    var el = document.getElementById('kcCount');
    if (el) {
      el.textContent = text || '';
      el.hidden = !text;
    }
  }

  function mountBot(host, pose, id) {
    if (host && root.ThinkaBot) {
      ThinkaBot.mount(host, {id: id || 'kcBotSvg', pose: pose || 'wave'});
    }
  }

  function botPose(pose, id) {
    var el = document.getElementById(id || 'kcBotSvg');
    if (el && root.ThinkaBot) {
      ThinkaBot.setPose(el, pose);
    }
  }

  /** Thinka Bot's short reaction, right under the big question. */
  function say(text, kind) {
    var el = document.getElementById('kcSub');
    if (el) {
      el.textContent = text;
      el.className = 'kc-sub' + (kind ? ' kc-sub--' + kind : '');
      el.classList.remove('is-new');
      void el.offsetWidth;
      el.classList.add('is-new');
    }
  }

  function burst(el, colour) {
    if (!el || !document.body || !el.getBoundingClientRect) {
      return;
    }
    var r = el.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var cy = r.top + r.height / 2;
    var colours = colour ? [colour, '#FFC233'] : ['#FFC233', '#FF5A1F', '#1FA463', '#3FA9F5', '#FF6FA3'];
    var i;
    for (i = 0; i < 12; i++) {
      var dot = document.createElement('i');
      var angle = (Math.PI * 2 * i) / 12;
      var dist = 46 + (i % 3) * 20;
      dot.className = 'kc-spark';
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
    void el.getBoundingClientRect();
    el.classList.add('is-oops');
    root.setTimeout(function() {
      el.classList.remove('is-oops');
    }, 650);
  }

  function enterBasics() {
    document.body.classList.add('is-basics');
    document.body.classList.remove('is-bench');
  }

  /** The HUD's Need help mirrors the lesson's own help flag (Teacher Dashboard). */
  function bindHelp(ctx) {
    var mine = document.getElementById('kcHelp');
    var theirs = document.getElementById('xpHelp');
    if (!mine) {
      return;
    }
    function paint() {
      var on = !!(theirs && theirs.getAttribute('aria-pressed') === 'true');
      mine.setAttribute('aria-pressed', on ? 'true' : 'false');
      mine.classList.toggle('is-on', on);
      mine.textContent = on ? 'Help is coming' : 'Need help';
    }
    mine.addEventListener('click', function() {
      if (theirs) {
        theirs.click();
      }
      paint();
    });
    paint();
    var timer = root.setInterval(paint, 700);
    ctx.onCleanup(function() {
      root.clearInterval(timer);
    });
  }

  function activate(el, fn) {
    el.addEventListener('click', fn);
    el.addEventListener('keydown', function(ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        fn(ev);
      }
    });
  }

  // -------------------------------------------------------------------
  // The shell: a HUD with the lesson stepper (ThinkaPlayer fills
  // [data-xp-steps]: "Step 2 of 6 · Meet the parts"), then ONE focused
  // beat: the big question right above the pictures, one big button below.

  function hud() {
    return '<header class="kc-hud">' +
      '<a class="kc-back" href="lessons.html">← Lessons</a>' +
      '<span class="kc-title">Knowing Your Computer</span>' +
      '<div class="kc-steps" data-xp-steps></div>' +
      '<button type="button" class="kc-help" id="kcHelp" aria-pressed="false">Need help</button>' +
      '</header>';
  }

  function shell(step, prompt, body, foot) {
    return '<div class="kc-app" data-basics="' + (step + 1) + '">' + hud() +
      '<main class="kc-stage">' +
        '<div class="kc-ask-row">' +
          '<div class="kc-ask-bot" id="kcBot" aria-hidden="true"></div>' +
          '<div class="kc-ask" role="status" aria-live="polite">' +
            '<h1 class="kc-prompt" id="kcPrompt">' + esc(prompt) + '</h1>' +
            '<p class="kc-sub" id="kcSub"></p>' +
          '</div>' +
          '<span class="kc-count" id="kcCount" hidden></span>' +
        '</div>' +
        '<div class="kc-body">' + body + '</div>' +
        (foot ? '<div class="kc-foot">' + foot + '</div>' : '') +
      '</main></div>';
  }

  // -------------------------------------------------------------------
  // Teach → then Question (ThinkaPlayer). Before each new idea a short
  // teaching card shows the idea with big pictures and one line each; the
  // Teacher can talk it through on the projector, or a child steps through
  // it alone. "Try it!" starts the activity, which then asks about it.

  var TEACH_KICKER = 'Week 1 · Let’s learn';

  function teachCare(band) {
    if (bandOf({band: band}) === 'foundation') {
      return {
        kicker: TEACH_KICKER,
        cards: [
          {title: 'This is a computer', lead: 'It follows our instructions.',
            art: artImg('screen', '', 'A laptop computer'),
            points: [{icon: icon('keyboard'), text: 'We tell it what to do'}]}
        ].concat(CARE.map(function(item) {
          return {title: item.title, lead: item.say,
            art: (root.ThinkaCareAnim ? ThinkaCareAnim.picture(item.id, item.title) : artImg(item.id, '', item.title)),
            play: item.id,
            points: [{icon: icon(item.id), text: item.title}]};
        })),
        go: 'Try it!'
      };
    }
    return {
      kicker: TEACH_KICKER,
      cards: [
        {title: 'This is a computer', lead: 'A helpful machine that follows our instructions.',
          art: artImg('screen', '', 'A laptop computer'),
          points: [
            {icon: icon('keyboard'), text: 'We tell it what to do'},
            {icon: icon('screen'), text: 'It shows us the answer'}
          ]},
        {title: 'Keep your laptop safe', lead: 'Four kind habits keep it working.',
          points: CARE.map(function(item) {
            return {icon: icon(item.id), text: item.title, sub: item.say};
          })}
      ],
      go: 'Try it!'
    };
  }

  var PART_WORDS = {
    screen: ['Screen', 'Shows pictures and words'],
    keyboard: ['Keyboard', 'Types letters and numbers'],
    trackpad: ['Trackpad', 'Moves the little arrow'],
    power: ['Power button', 'Wakes it up'],
    speakers: ['Speakers', 'Play sound'],
    ports: ['Ports', 'Plug in a charger or mouse']
  };

  function teachParts(band) {
    var b = band === 'senior' || band === 'intermediate' ? band : 'foundation';
    if (b === 'foundation') {
      return {
        kicker: TEACH_KICKER,
        cards: partsFor(b).map(function(id) {
          return {
            title: PART_WORDS[id][0],
            lead: PART_WORDS[id][1],
            art: root.ThinkaCareAnim ? ThinkaCareAnim.picture(id, PART_WORDS[id][0]) : artImg(id, '', PART_WORDS[id][0]),
            play: id,
            points: [{icon: icon(id), text: PART_WORDS[id][0]}]
          };
        }),
        go: 'Try it!'
      };
    }
    var cards = [{
      title: 'A laptop has parts',
      lead: 'Each part has a job.',
      points: partsFor(b).map(function(id) {
        return {icon: icon(id), text: PART_WORDS[id][0], sub: PART_WORDS[id][1]};
      })
    }];
    if (b === 'intermediate') {
      cards.push({title: 'How a computer thinks', lead: 'Your instructions go in, get worked on, then come out.', flow: true,
        points: [
          {icon: icon('input'), text: 'Input', sub: 'Keyboard and trackpad'},
          {icon: icon('brain'), text: 'Brain', sub: 'Thinks super fast'},
          {icon: icon('memory'), text: 'Memory', sub: 'Remembers right now'},
          {icon: icon('output'), text: 'Output', sub: 'Screen and speakers'}
        ]});
    } else if (b === 'senior') {
      cards.push({title: 'How a computer works', lead: 'Input → processing → output. Memory holds the work.',
        points: [
          {icon: icon('input'), text: 'Input', sub: 'Data goes in'},
          {icon: icon('cpu'), text: 'CPU', sub: 'The brain: works on it'},
          {icon: icon('ram'), text: 'RAM', sub: 'Short-term memory'},
          {icon: icon('storage'), text: 'Storage (SSD)', sub: 'Keeps files when off'},
          {icon: icon('output'), text: 'Output', sub: 'Shows the result'}
        ]});
    }
    return {kicker: TEACH_KICKER, cards: cards, go: 'Try it!'};
  }

  function shopTrack(band, grade) {
    var g = Number(grade) || 0;
    return g ? g <= 3 : band !== 'senior' && band !== 'intermediate';
  }

  function face(id, fallback) {
    return root.ThinkaBench && ThinkaBench.face ? ThinkaBench.face(id) : fallback;
  }

  function teachBench(band, grade) {
    if (shopTrack(band, grade)) {
      // Grades 1–3: the story first, so children know WHY they are fixing.
      return {
        kicker: 'Week 1 · Fix-it Shop',
        cards: [{
          title: 'Thinka Bot’s Fix-it Shop',
          lead: 'Class day is tomorrow! Friends need help.',
          points: [
            {icon: face('milo', '🦦'), text: 'Milo’s screen is dark', sub: 'Story time is soon!'},
            {icon: face('zara', '🦓'), text: 'Zara can’t hear music', sub: 'She loves to dance'},
            {icon: face('leo', '🦁'), text: 'Leo’s battery is sleepy', sub: 'He wants to draw'}
          ]
        }],
        go: 'Open the shop'
      };
    }
    return {
      kicker: 'Week 1 · Fix-it Bench',
      cards: [{
        title: 'Now be a laptop fixer!',
        lead: 'The Fix-it Shop is busy before class day!',
        points: [
          {icon: '🪛', text: 'Open the laptop', sub: 'Take out the screws'},
          {icon: icon('keyboard'), text: 'Follow a key press', sub: 'See where it goes'},
          {icon: icon('memory'), text: 'Fix loose parts', sub: 'Push them back in'},
          {icon: '✅', text: 'Test it works', sub: 'Fixed!'}
        ]
      }],
      go: 'Start fixing'
    };
  }

  function teachHunt(band) {
    if (bandOf({band: band}) === 'foundation') {
      return {
        kicker: 'Week 1 · Workshop Hunt',
        cards: [{
          title: 'Tap the part',
          lead: 'Look, then tap.',
          art: root.ThinkaCareAnim ? ThinkaCareAnim.picture('screen', 'Tap the part') : '',
          points: [{icon: icon('screen'), text: 'Tap the part'}]
        }],
        go: 'Start the hunt'
      };
    }
    return {
      kicker: 'Week 1 · Workshop Hunt',
      cards: [{
        title: 'Find the part!',
        lead: 'Thinka Bot asks about a computer part.',
        points: [
          {icon: '👀', text: 'Look at the picture', sub: 'Which part?'},
          {icon: icon('trackpad'), text: 'Tap the right part', sub: 'Look closely'},
          {icon: '⭐', text: 'Find them all', sub: 'One at a time'}
        ]
      }],
      go: 'Start the hunt'
    };
  }

  function teachJobs() {
    return {
      kicker: 'Week 1 · Fix-it jobs',
      cards: [{
        title: 'Fix-it jobs',
        lead: 'Each job ticket says what is wrong.',
        points: [
          {icon: '🎫', text: 'Read the ticket', sub: 'What is wrong?'},
          {icon: '🔍', text: 'Test the part', sub: 'Find the broken one'},
          {icon: '🔧', text: 'Pick the best fix', sub: 'Then test again'}
        ]
      }],
      go: 'Start the jobs'
    };
  }

  // -------------------------------------------------------------------
  // Step 1: Care cards. Big pictures, tiny captions, tap to see what
  // happens (bounce, sparkle, Thinka Bot cheers).

  function playArt(host, id) {
    if (root.ThinkaCareAnim) {
      ThinkaCareAnim.play(host, id);
    }
  }

  function setupCareYoung(ctx) {
    var saved = ctx.saved || {};
    var seen = (saved.seen || []).slice();
    var index = Math.min(seen.length, CARE.length - 1);
    var st = root.ThinkaPlayer && ThinkaPlayer.stepState ? ThinkaPlayer.stepState() : null;
    enterBasics();
    if (ctx.reviewing || (st && st.reviewing)) {
      index = Math.max(0, Math.min(CARE.length - 1, ((st && st.sub) ? 0 : 0) + (Number((root.history.state || {}).sub) || 1) - 1));
    } else if (seen.length >= CARE.length) {
      index = CARE.length - 1;
    } else {
      index = seen.length;
    }
    function paint() {
      var item = CARE[index];
      var art = root.ThinkaCareAnim ? ThinkaCareAnim.picture(item.id, item.title) : artImg(item.id, 'kc-care-art');
      ctx.root.innerHTML = shell(0, item.title,
          '<button type="button" class="kc-care kc-care--one' + (ctx.reviewing ? ' is-seen' : ' kc-target') + '" data-care="' + item.id + '" aria-pressed="' +
            (seen.indexOf(item.id) !== -1 || ctx.reviewing ? 'true' : 'false') + '">' +
            '<span class="kc-care-frame kc-play-host" data-play="' + item.id + '">' + art + '</span>' +
            (ctx.reviewing ? '<span class="kc-care-say">' + esc(item.say) + '</span>' :
              '<span class="kc-care-tap">Tap</span>') +
          '</button>',
          ctx.reviewing ? '<button type="button" class="kc-cta kc-cta--big" id="kcNextParts">Next →</button>' : '');
      mountBot(document.getElementById('kcBot'), 'wave');
      bindHelp(ctx);
      if (ctx.setSub) {
        ctx.setSub(index + 1, CARE.length, item.title);
      }
      var btn = ctx.root.querySelector('.kc-care');
      var host = ctx.root.querySelector('.kc-play-host');
      btn.addEventListener('click', function() {
        if (ctx.reviewing) {
          playArt(host, item.id);
          return;
        }
        playArt(host, item.id);
        sfx('snap');
        botPose('cheer');
        btn.classList.add('is-seen', 'is-pop');
        var sayEl = btn.querySelector('.kc-care-say');
        if (!sayEl) {
          sayEl = document.createElement('span');
          sayEl.className = 'kc-care-say';
          btn.appendChild(sayEl);
        }
        sayEl.textContent = item.say;
        if (seen.indexOf(item.id) === -1) {
          seen.push(item.id);
          ctx.recordAttempt(true);
        }
        ctx.saveAnswer({seen: seen.slice(), summary: 'Care: ' + item.title, reviewIndex: index});
        later(ctx, 900, function() {
          if (index < CARE.length - 1) {
            index++;
            paint();
            return;
          }
          sfx('whoosh');
          ctx.advance();
        });
      });
      var next = document.getElementById('kcNextParts');
      if (next) {
        next.addEventListener('click', function() {
          if (index < CARE.length - 1) {
            index++;
            paint();
          } else {
            ctx.advance();
          }
        });
      }
    }
    paint();
  }

  function setupCare(ctx) {
    if (bandOf(ctx) === 'foundation') {
      setupCareYoung(ctx);
      return;
    }
    var saved = ctx.saved || {};
    var seen = {};
    var count = 0;
    enterBasics();
    var cards = '';
    CARE.forEach(function(item) {
      cards += '<button type="button" class="kc-care" data-care="' + item.id + '" aria-pressed="false">' +
          '<span class="kc-care-frame">' + artImg(item.id, 'kc-care-art') + '</span>' +
          '<b>' + esc(item.title) + '</b>' +
          '<span class="kc-care-say">' + esc(item.say) + '</span>' +
          '<span class="kc-care-tick" aria-hidden="true">✓</span>' +
        '</button>';
    });
    ctx.root.innerHTML = shell(0, 'Tap each picture!',
        '<div class="kc-care-grid" role="group" aria-label="Care cards">' + cards + '</div>',
        '<span class="kc-progress" id="kcCareCount">0 of 4</span>' +
        '<button type="button" class="kc-cta kc-cta--big" id="kcNextParts" disabled>Next: Meet the parts →</button>');
    mountBot(document.getElementById('kcBot'), 'wave');
    bindHelp(ctx);
    var next = document.getElementById('kcNextParts');
    var buttons = ctx.root.querySelectorAll('.kc-care');
    function firstUnseen() {
      var i;
      for (i = 0; i < buttons.length; i++) {
        if (!seen[buttons[i].getAttribute('data-care')]) {
          return i;
        }
      }
      return -1;
    }
    function nudge() {
      var i;
      var first = firstUnseen();
      for (i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('kc-target', i === first);
      }
    }
    function allDone(quiet) {
      next.disabled = false;
      next.classList.add('kc-target');
      setPrompt('Great job! Next: the parts.');
      if (!quiet) {
        say('You know how to look after a laptop!', 'ok');
      }
    }
    function mark(btn, fresh) {
      var id = btn.getAttribute('data-care');
      if (!seen[id]) {
        seen[id] = true;
        count++;
      }
      btn.classList.add('is-seen');
      btn.setAttribute('aria-pressed', 'true');
      if (fresh) {
        btn.classList.remove('is-pop');
        void btn.offsetWidth;
        btn.classList.add('is-pop');
      }
      document.getElementById('kcCareCount').textContent = count + ' of 4';
    }
    Array.prototype.forEach.call(buttons, function(btn) {
      btn.addEventListener('click', function() {
        var id = btn.getAttribute('data-care');
        var item = CARE.filter(function(c) { return c.id === id; })[0];
        var fresh = !seen[id];
        mark(btn, true);
        if (fresh) {
          ctx.recordAttempt(true);
          burst(btn, '#1FA463');
          ctx.saveAnswer({seen: Object.keys(seen), summary: 'Care cards ' + count + '/4'});
        }
        sfx(fresh ? 'snap' : 'tap');
        botPose('cheer');
        say(item.say, 'ok');
        nudge();
        if (count >= CARE.length) {
          allDone(false);
        }
      });
    });
    // Resume or look back: the cards this child already tapped stay ticked.
    (saved.seen || []).forEach(function(id) {
      var btn = ctx.root.querySelector('.kc-care[data-care="' + id + '"]');
      if (btn) {
        mark(btn, false);
      }
    });
    nudge();
    if (count >= CARE.length) {
      allDone(true);
    }
    next.addEventListener('click', function() {
      if (next.disabled) {
        return;
      }
      sfx('whoosh');
      ctx.advance();
    });
  }

  // -------------------------------------------------------------------
  // Step 2: tap to discover the parts (and, for Grades 4–9, how it thinks).

  /**
   * Draw the parts explorer into host. Used by Step 2 and by the review
   * from the Fix-it Bench. opts: {band, onFound(id, count, total, fresh),
   * review, found: [ids already found]}.
   */
  function partsExplorer(host, opts) {
    var band = opts.band;
    var list = partsFor(band);
    var found = {};
    var count = 0;
    var pills = '';
    list.forEach(function(id) {
      pills += '<button type="button" class="kc-pill" data-part="' + id + '" aria-pressed="false">' +
          '<span class="kc-pill-frame">' + icon(id, 'kc-pill-art') + '</span><span class="kc-pill-name">' + esc(nameOf(id)) + '</span>' +
          '<i class="kc-pill-tick" aria-hidden="true">✓</i></button>';
    });
    host.innerHTML =
        '<section class="kc-panel kc-desk">' + laptopSvg(band) + '</section>' +
        '<section class="kc-panel kc-side">' +
          '<div class="kc-info" id="kcInfo' + (opts.review ? 'R' : '') + '" data-part="">' +
            '<div class="kc-info-art"><span class="kc-info-hint" aria-hidden="true">👆</span></div>' +
            '<div class="kc-info-text"><b class="kc-info-name">Tap a glowing part</b>' +
            '<span class="kc-info-job">Every part has a job.</span></div>' +
          '</div>' +
          '<div class="kc-pills" role="group" aria-label="Laptop parts">' + pills + '</div>' +
          (opts.review ? '<span class="kc-progress" id="kcFoundR">0 / ' + list.length + ' explored</span>' : '') +
        '</section>';
    var info = host.querySelector('.kc-info');
    function progress() {
      var el = document.getElementById(opts.review ? 'kcFoundR' : 'kcFound');
      if (el) {
        el.textContent = count + ' / ' + list.length + ' explored';
      }
    }
    function show(id) {
      var part = PARTS[id];
      info.setAttribute('data-part', id);
      info.querySelector('.kc-info-art').innerHTML = artImg(id, 'kc-info-img');
      info.querySelector('.kc-info-name').textContent = part.name;
      info.querySelector('.kc-info-job').textContent = part.job;
      info.classList.remove('is-new');
      void info.offsetWidth;
      info.classList.add('is-new');
      Array.prototype.forEach.call(host.querySelectorAll('[data-part]'), function(el) {
        el.classList.toggle('is-picked', el.getAttribute('data-part') === id);
      });
    }
    function markFound(id) {
      if (found[id]) {
        return false;
      }
      found[id] = true;
      count++;
      Array.prototype.forEach.call(host.querySelectorAll('[data-part="' + id + '"]'), function(el) {
        el.classList.add('is-found');
        if (el.classList.contains('kc-pill')) {
          el.setAttribute('aria-pressed', 'true');
        }
      });
      return true;
    }
    function discover(id, from) {
      var fresh = markFound(id);
      if (fresh) {
        burst(from, '#1FA463');
      }
      sfx(fresh ? 'star' : 'tap');
      show(id);
      progress();
      if (opts.onFound) {
        opts.onFound(id, count, list.length, fresh);
      }
    }
    Array.prototype.forEach.call(host.querySelectorAll('.kc-hot, .kc-pill'), function(el) {
      activate(el, function() {
        discover(el.getAttribute('data-part'), el);
      });
    });
    (opts.found || []).forEach(function(id) {
      if (list.indexOf(id) !== -1) {
        markFound(id);
      }
    });
    progress();
    return {
      count: function() { return count; },
      total: list.length,
      found: found
    };
  }

  function flowView(host, band, onSeen, already) {
    var steps = FLOW[band] || FLOW.intermediate;
    var main = steps.filter(function(s) {
      return s.id === 'input' || s.id === 'brain' || s.id === 'cpu' || s.id === 'output';
    });
    var below = steps.filter(function(s) {
      return main.indexOf(s) === -1;
    });
    var seen = {};
    var count = 0;
    function card(s) {
      return '<button type="button" class="kc-flow-card" data-flow="' + s.id + '" aria-pressed="false">' +
          '<span class="kc-flow-frame">' + icon(s.id, 'kc-flow-art') + '</span><b>' + esc(s.name) + '</b>' +
          '<span class="kc-flow-words">' + esc(s.words) + '</span>' +
          '<i class="kc-pill-tick" aria-hidden="true">✓</i></button>';
    }
    host.innerHTML =
        '<section class="kc-panel kc-flow" data-band="' + band + '">' +
          '<div class="kc-flow-row">' +
            card(main[0]) + '<span class="kc-arrow" aria-hidden="true"><i></i></span>' +
            card(main[1]) + '<span class="kc-arrow" aria-hidden="true"><i></i></span>' +
            card(main[2]) +
          '</div>' +
          '<div class="kc-flow-mem">' + below.map(card).join('') + '</div>' +
        '</section>';
    function mark(btn) {
      var id = btn.getAttribute('data-flow');
      if (seen[id]) {
        return false;
      }
      seen[id] = true;
      count++;
      btn.classList.add('is-found');
      btn.setAttribute('aria-pressed', 'true');
      return true;
    }
    Array.prototype.forEach.call(host.querySelectorAll('.kc-flow-card'), function(btn) {
      btn.addEventListener('click', function() {
        var id = btn.getAttribute('data-flow');
        var fresh = mark(btn);
        if (fresh) {
          burst(btn, '#1FA463');
        }
        sfx(fresh ? 'star' : 'tap');
        Array.prototype.forEach.call(host.querySelectorAll('.kc-flow-card'), function(other) {
          other.classList.toggle('is-picked', other === btn);
        });
        botPose('cheer');
        var step = steps.filter(function(s) { return s.id === id; })[0];
        say(step.name + ': ' + step.words, 'ok');
        if (onSeen) {
          onSeen(count, steps.length, Object.keys(seen), fresh);
        }
        if (count >= steps.length) {
          host.querySelector('.kc-flow').classList.add('is-flowing');
        }
      });
    });
    (already || []).forEach(function(id) {
      var btn = host.querySelector('.kc-flow-card[data-flow="' + id + '"]');
      if (btn) {
        mark(btn);
      }
    });
    if (count >= steps.length) {
      host.querySelector('.kc-flow').classList.add('is-flowing');
    }
    return {total: steps.length, count: count};
  }

  function setupPartsYoung(ctx) {
    var list = partsFor('foundation');
    var saved = ctx.saved || {};
    var found = (saved.found || []).slice();
    var index = ctx.reviewing ? Math.max(0, found.length - 1) : Math.min(found.length, list.length - 1);
    enterBasics();
    function paint() {
      var id = list[index];
      var words = PART_WORDS[id];
      var art = root.ThinkaCareAnim ? ThinkaCareAnim.picture(id, words[0]) : artImg(id, 'kc-care-art');
      ctx.root.innerHTML = shell(1, words[0],
          '<button type="button" class="kc-care kc-care--one' + (ctx.reviewing ? ' is-seen is-fit' : ' kc-target') + '" data-part="' + id + '">' +
            '<span class="kc-care-frame kc-play-host">' + art + '</span>' +
            '<span class="kc-care-say">' + esc(words[1]) + '</span>' +
          '</button>',
          ctx.reviewing ? '<button type="button" class="kc-cta kc-cta--big" id="kcReady">Next →</button>' : '');
      mountBot(document.getElementById('kcBot'), 'point');
      bindHelp(ctx);
      if (ctx.setSub) {
        ctx.setSub(index + 1, list.length, words[0]);
      }
      var host = ctx.root.querySelector('.kc-play-host');
      ctx.root.querySelector('.kc-care').addEventListener('click', function() {
        playArt(host, id);
        sfx('star');
        botPose('cheer');
        say(words[1], 'ok');
        if (ctx.reviewing) {
          return;
        }
        if (found.indexOf(id) === -1) {
          found.push(id);
          ctx.recordAttempt(true);
        }
        ctx.saveAnswer({found: found.slice(), summary: 'Part: ' + words[0]});
        later(ctx, 900, function() {
          if (index < list.length - 1) {
            index++;
            paint();
            return;
          }
          sfx('whoosh');
          ctx.advance();
        });
      });
      var ready = document.getElementById('kcReady');
      if (ready) {
        ready.addEventListener('click', function() {
          if (index < list.length - 1) {
            index++;
            paint();
          } else {
            ctx.advance();
          }
        });
      }
    }
    paint();
  }

  function setupParts(ctx) {
    var band = bandOf(ctx);
    if (band === 'foundation') {
      setupPartsYoung(ctx);
      return;
    }
    var thinks = band !== 'foundation';
    var saved = ctx.saved || {};
    var flowSeen = (saved.flow || []).slice();
    var partsSeen = (saved.found || []).slice();
    enterBasics();
    ctx.root.innerHTML = shell(1, 'Tap each glowing part!',
        '<div class="kc-parts" id="kcParts"></div>',
        '<span class="kc-progress" id="kcFound">0 / ' + partsFor(band).length + ' explored</span>' +
        '<button type="button" class="kc-cta kc-cta--big" id="kcReady" disabled>Ready for a quick check →</button>');
    mountBot(document.getElementById('kcBot'), 'point');
    bindHelp(ctx);
    var host = document.getElementById('kcParts');
    var ready = document.getElementById('kcReady');
    var total = partsFor(band).length;
    function keep() {
      ctx.saveAnswer({found: partsSeen.slice(), flow: flowSeen.slice(),
        summary: 'Parts ' + partsSeen.length + '/' + total + (thinks ? ', flow ' + flowSeen.length : '')});
    }
    setCount(partsSeen.length + ' / ' + total + ' explored');
    function partsDone(quiet) {
      if (thinks) {
        ready.textContent = 'Next: How it thinks →';
      }
      ready.disabled = false;
      ready.classList.add('kc-target');
      setPrompt(thinks ? 'You found every part!' : 'You found every part!');
      if (!quiet) {
        say('Well done, explorer!', 'ok');
      }
      ready.onclick = function() {
        if (thinks) {
          openFlow();
          return;
        }
        sfx('whoosh');
        ctx.advance();
      };
    }
    function flowDone(quiet) {
      ready.textContent = 'Ready for a quick check →';
      ready.disabled = false;
      ready.classList.add('kc-target');
      setPrompt('That is how a computer works!');
      if (!quiet) {
        say(band === 'senior' ? 'Input → processing → output. RAM holds, storage keeps.' :
          'Input → brain and memory → output.', 'ok');
      }
      ready.onclick = function() {
        sfx('whoosh');
        ctx.advance();
      };
    }
    function openFlow() {
      host.setAttribute('data-view', 'flow');
      ready.disabled = true;
      ready.classList.remove('kc-target');
      ready.textContent = 'Ready for a quick check →';
      ready.onclick = null;
      var view = flowView(host, band, function(count, all, ids, fresh) {
        flowSeen = ids;
        setCount(count + ' / ' + all + ' explored');
        document.getElementById('kcFound').textContent = count + ' / ' + all + ' explored';
        if (fresh) {
          ctx.recordAttempt(true);
          keep();
        }
        if (count >= all && fresh) {
          flowDone(false);
        }
      }, flowSeen);
      document.getElementById('kcFound').textContent = view.count + ' / ' + view.total + ' explored';
      setCount(view.count + ' / ' + view.total + ' explored');
      setPrompt(band === 'senior' ? 'Tap each card: input, CPU, output, RAM, storage.' :
        'Tap each card: input, brain, memory, output.');
      setSub('', '');
      if (view.count >= view.total) {
        flowDone(true);
      }
    }
    host.setAttribute('data-view', 'parts');
    var explorer = partsExplorer(host, {
      band: band,
      found: partsSeen,
      onFound: function(id, count, all, fresh) {
        setCount(count + ' / ' + all + ' explored');
        botPose('cheer');
        if (fresh) {
          partsSeen.push(id);
          ctx.recordAttempt(true);
          keep();
          say(PARTS[id].cheer + ' ' + (all - count ? (all - count) + ' to go.' : ''), 'ok');
        }
        if (count >= all && fresh) {
          partsDone(false);
        }
      }
    });
    ctx.root._kcExplorer = explorer;
    if (explorer.count() >= total) {
      partsDone(true);
      // Back from later: the flow cards were done too, so show them done.
      if (thinks && flowSeen.length && (ctx.reviewing || flowSeen.length)) {
        openFlow();
      }
    }
  }

  // -------------------------------------------------------------------
  // Step 3: quick check, then the hand-off to the Fix-it Bench.

  function checkReview(ctx, list, answers) {
    var rows = '';
    list.forEach(function(q, i) {
      var a = answers[i] || {};
      rows += '<div class="kc-answer' + (a.tries > 1 ? ' is-tries' : '') + '" data-question="' + (i + 1) + '">' +
          '<span class="kc-answer-frame">' + icon(a.answer || q.answer, 'kc-answer-art') + '</span>' +
          '<span class="kc-answer-text"><b>' + esc(q.ask) + '</b>' +
          '<span>' + esc(nameOf(a.answer || q.answer)) + ' · ' +
            (a.tries > 1 ? 'got it in ' + a.tries + ' tries (first: ' + esc(nameOf(a.first)) + ')' : 'first try ✓') +
          '</span></span></div>';
    });
    ctx.root.innerHTML = shell(2, 'Your quick check answers',
        '<section class="kc-panel kc-answers" id="kcAnswers">' + rows + '</section>',
        '<button type="button" class="kc-cta kc-cta--big" id="kcReviewNext">Next →</button>');
    mountBot(document.getElementById('kcBot'), 'cheer');
    bindHelp(ctx);
    document.getElementById('kcReviewNext').addEventListener('click', function() {
      sfx('whoosh');
      ctx.advance();
    });
  }

  function setupCheck(ctx) {
    var band = bandOf(ctx);
    var list = CHECKS[band] || CHECKS.foundation;
    var saved = ctx.saved || {};
    var answers = (saved.answers || []).slice(0, list.length);
    var index = answers.length;
    var tries = 0;
    var first = '';
    var locked = false;
    enterBasics();
    if (answers.length >= list.length) {
      // Looking back (or back after the bench): show what this child picked.
      checkReview(ctx, list, answers);
      return;
    }
    ctx.root.innerHTML = shell(2, list[index].ask,
        '<section class="kc-panel kc-check" id="kcCheck">' +
          '<div class="kc-options" id="kcOptions" role="group" aria-label="Answers"></div>' +
          '<p class="kc-retry" id="kcRetry" role="status" aria-live="polite"></p>' +
        '</section>' +
        '<section class="kc-panel kc-done" id="kcDone" hidden>' +
          '<div class="kc-bot kc-bot--big" id="kcBotDone"></div>' +
          '<h2 class="kc-done-title">Awesome!</h2>' +
          '<p class="kc-done-text" id="kcDoneText">Now you know your computer — let\'s help Thinka Bot fix one on the Fix-it Bench!</p>' +
          '<button type="button" class="kc-cta kc-cta--big kc-target" id="kcGoBench">Go to the Fix-it Bench →</button>' +
          '<span class="kc-auto" aria-hidden="true"><i id="kcAutoBar"></i></span>' +
        '</section>');
    mountBot(document.getElementById('kcBot'), 'think');
    bindHelp(ctx);
    function keep() {
      var firstTry = answers.filter(function(a) { return a.tries === 1; }).length;
      ctx.saveAnswer({answers: answers.slice(),
        summary: 'Quick check ' + answers.length + '/' + list.length + ' (' + firstTry + ' first try)'});
    }
    function paint() {
      var q = list[index];
      var html = '';
      locked = false;
      tries = 0;
      first = '';
      q.options.forEach(function(id) {
        html += '<button type="button" class="kc-option" data-answer="' + id + '">' +
            '<span class="kc-option-frame">' + icon(id, 'kc-option-art') + '</span><b>' + esc(nameOf(id)) + '</b></button>';
      });
      document.getElementById('kcOptions').innerHTML = html;
      document.getElementById('kcRetry').textContent = '';
      document.getElementById('kcRetry').className = 'kc-retry';
      setPrompt(q.ask);
      setSub('', '');
      setCount(band === 'foundation' ? '' : ('Question ' + (index + 1) + ' of ' + list.length));
      if (ctx.setSub) {
        ctx.setSub(index + 1, list.length, q.ask);
      }
      document.getElementById('kcCheck').setAttribute('data-question', String(index + 1));
      botPose('think');
    }
    function finish() {
      var done = document.getElementById('kcDone');
      var bar = document.getElementById('kcAutoBar');
      var wait = ctx.fast ? 1500 : 7000;
      document.getElementById('kcCheck').hidden = true;
      done.hidden = false;
      setPrompt('You finished Knowing Your Computer!');
      say('Next: the Fix-it Bench.', 'ok');
      setCount('');
      mountBot(document.getElementById('kcBotDone'), 'cheer', 'kcBotSvgDone');
      burst(document.querySelector('.kc-done-title'));
      sfx('star');
      if (bar) {
        bar.style.transitionDuration = wait + 'ms';
        root.requestAnimationFrame(function() {
          bar.classList.add('is-running');
        });
      }
      var gone = false;
      function go() {
        if (gone) {
          return;
        }
        gone = true;
        sfx('whoosh');
        ctx.advance();
      }
      document.getElementById('kcGoBench').addEventListener('click', go);
      if (!ctx.reviewing) {
        later(ctx, wait, go);
      }
    }
    document.getElementById('kcOptions').addEventListener('click', function(ev) {
      var btn = ev.target && ev.target.closest && ev.target.closest('.kc-option');
      var q = list[index];
      var retry = document.getElementById('kcRetry');
      if (!btn || locked) {
        return;
      }
      var pick = btn.getAttribute('data-answer');
      tries++;
      if (!first) {
        first = pick;
      }
      if (pick !== q.answer) {
        ctx.recordAttempt(false);
        btn.classList.add('is-wrong');
        wobble(btn);
        sfx('bonk');
        botPose('encourage');
        retry.textContent = (HINTS[pick] || 'Not that one.') + ' Try again!';
        retry.className = 'kc-retry kc-retry--oops';
        say('Nearly! Have another look.', 'oops');
        return;
      }
      locked = true;
      ctx.recordAttempt(true);
      answers[index] = {first: first, tries: tries, answer: pick};
      keep();
      btn.classList.add('is-right');
      Array.prototype.forEach.call(document.querySelectorAll('.kc-option'), function(other) {
        if (other !== btn) {
          other.classList.add('is-dim');
        }
      });
      burst(btn, '#1FA463');
      sfx('star');
      botPose('cheer');
      retry.textContent = q.yes;
      retry.className = 'kc-retry kc-retry--ok';
      say('Correct!', 'ok');
      later(ctx, 1300, function() {
        index++;
        if (index >= list.length) {
          finish();
          return;
        }
        paint();
      });
    });
    paint();
  }

  // -------------------------------------------------------------------
  // Review from inside the Fix-it Bench: the parts explorer as an overlay.

  function openReview(band) {
    var old = document.getElementById('kcReview');
    var pick = band || (document.body && document.body.getAttribute('data-band')) || 'foundation';
    if (old) {
      old.parentNode.removeChild(old);
    }
    var overlay = document.createElement('div');
    overlay.id = 'kcReview';
    overlay.className = 'kc-review';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Knowing Your Computer');
    overlay.innerHTML = '<div class="kc-review-card">' +
        '<div class="kc-review-head"><b>Knowing Your Computer</b><span>Tap a part to see its job.</span>' +
        '<button type="button" class="kc-cta kc-review-close" id="kcReviewClose">Back to the Fix-it Bench</button></div>' +
        '<div class="kc-parts kc-parts--review" id="kcReviewParts"></div></div>';
    document.body.appendChild(overlay);
    partsExplorer(document.getElementById('kcReviewParts'), {band: bandOf({band: pick}), review: true});
    function close() {
      document.removeEventListener('keydown', onKey, true);
      if (overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
      var back = document.getElementById('bnReview');
      if (back) {
        back.focus();
      }
    }
    function onKey(ev) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        close();
      }
    }
    document.getElementById('kcReviewClose').addEventListener('click', close);
    document.addEventListener('keydown', onKey, true);
    document.getElementById('kcReviewClose').focus();
    return overlay;
  }


  // -------------------------------------------------------------------
  // Week 1 module: education first, then the game.

  var EDUCATION = [
    {id: 'care', caption: '', setup: setupCare, teach: teachCare},
    {id: 'parts', caption: '', setup: setupParts, teach: teachParts},
    {id: 'check', caption: '', setup: setupCheck}
  ];
  var LABELS = {care: 'Care cards', parts: 'Meet the parts', check: 'Quick check'};

  function leaveBasics(setup) {
    return function(ctx) {
      document.body.classList.remove('is-basics');
      setup(ctx);
    };
  }

  function scenes(band, grade) {
    var list = EDUCATION.map(function(scene) {
      return {id: scene.id, caption: scene.caption, label: LABELS[scene.id], setup: scene.setup, teach: scene.teach};
    });
    var bench = root.ThinkaModules && ThinkaModules.bench;
    if (bench) {
      bench.scenes(band, grade).forEach(function(scene, i) {
        list.push({id: scene.id, caption: scene.caption, label: scene.label, setup: leaveBasics(scene.setup),
          teach: i === 0 ? teachBench : null});
      });
    }
    return list;
  }

  function exercise(band, grade) {
    var g = Number(grade) || 0;
    var computer = root.ThinkaModules && ThinkaModules.computer;
    var bench = root.ThinkaModules && ThinkaModules.bench;
    // Grades 1–3 practise with the Workshop Hunt: tap the part on the laptop.
    if (computer && (g ? g <= 3 : band === 'foundation')) {
      return computer.exercise(band, grade).map(function(scene, i) {
        return {id: scene.id, caption: scene.caption, label: 'Hunt round ' + (i + 1), teach: i === 0 ? teachHunt : null,
          setup: function(ctx) {
            document.body.classList.remove('is-basics', 'is-bench');
            scene.setup(ctx);
          }};
      });
    }
    return bench ? bench.exercise(band, grade).map(function(scene, i) {
      return {id: scene.id, caption: scene.caption, label: scene.label, setup: leaveBasics(scene.setup),
        teach: i === 0 ? teachJobs : null};
    }) : [];
  }

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.basics = {
    id: 'basics',
    scenes: scenes,
    exercise: exercise,
    wipe: true
  };
  root.ThinkaBasics = {
    EDUCATION: EDUCATION.map(function(scene) { return scene.id; }),
    ART: ART,
    artSrc: artSrc,
    artImg: artImg,
    partsFor: partsFor,
    flowFor: function(band) {
      return (FLOW[band] || []).map(function(step) { return step.id; });
    },
    checksFor: function(band) {
      return (CHECKS[band] || CHECKS.foundation).map(function(q) {
        return {ask: q.ask, answer: q.answer, options: q.options.slice()};
      });
    },
    openReview: openReview,
    laptopSvg: laptopSvg,
    teachFor: function(sceneId, band, grade) {
      var make = {care: teachCare, parts: teachParts, bench: teachBench, hunt: teachHunt, jobs: teachJobs}[sceneId];
      return make ? make(band, grade) : null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
