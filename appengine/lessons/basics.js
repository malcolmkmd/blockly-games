/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 — Knowing Your Computer, for every grade. Education first, then the
 * game. Many children are using a laptop for the very first time, so this
 * assumes nothing:
 *
 *   1. Look after it   What a computer is, and four gentle care rules
 *                      (clean dry hands, no food or drinks, two hands to
 *                      carry, press keys gently). Tap each picture.
 *   2. Meet the parts  A big laptop with glowing parts to tap (and matching
 *                      part pills). Thinka Bot cheers each one: "3 / 5
 *                      explored". Grades 4–6 then see Input → Brain and
 *                      Memory → Output; Grades 7–9 Input → Processing (CPU)
 *                      → Output, with RAM and Storage.
 *   3. Quick check     Two or three tap-to-match questions with big picture
 *                      cards. A wrong tap is a gentle jacaranda hint (never
 *                      red); a right tap is fynbos green with sparkles.
 *   Then a short "Awesome!" card flows straight into the Fix-it Bench
 *   (lessons/bench.js). Grades 1–3 then practise with the Workshop Hunt
 *   (lessons/computer.js); Grades 4–9 with the Fix-it Bench jobs.
 *
 * Inline SVG, CSS and local JS only. Fits 1366x768 with no page scroll.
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
  // Pictures. Small part icons (48×40, the cut-paper style of the Workshop)
  // used on pills, cards and the quick check.

  var ICON = {
    screen: '<rect x="5" y="3" width="38" height="27" rx="4" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<circle cx="33" cy="12" r="4" fill="var(--sun)"/><path d="M8 27l10-9 7 6 5-4 10 7z" fill="var(--fyn)"/>' +
      '<path d="M18 36h12M24 30v6" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>',
    keyboard: '<rect x="3" y="9" width="42" height="24" rx="4" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M9 16h4M16 16h4M23 16h4M30 16h4M37 16h2M9 22h4M16 22h4M23 22h4M30 22h4M37 22h2M14 28h20" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>',
    trackpad: '<rect x="4" y="7" width="26" height="28" rx="5" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M4 27h26M17 27v8" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<path d="M33 6l11 9-5 1 3 6-3 1-3-6-3 4z" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>',
    power: '<circle cx="17" cy="20" r="13" fill="var(--ember)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M12.5 15a7 7 0 1 0 9 0M17 11v8" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M30 30h6" stroke="var(--ink)" stroke-width="3"/><rect x="36" y="24" width="9" height="12" rx="2" fill="var(--sun)" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<path d="M39 21v3M42 21v3" stroke="var(--ink)" stroke-width="2"/>',
    speakers: '<path d="M5 14h6l8-7v26l-8-7H5z" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M24 14c2.5 2.5 2.5 9 0 12M28 10c5 5 5 15 0 20" fill="none" stroke="var(--ember)" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M33 30v-4a6 6 0 0 1 12 0v4" fill="none" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<rect x="31" y="28" width="4" height="8" rx="2" fill="var(--jac)" stroke="var(--ink)" stroke-width="2"/>' +
      '<rect x="43" y="28" width="4" height="8" rx="2" fill="var(--jac)" stroke="var(--ink)" stroke-width="2"/>',
    ports: '<rect x="3" y="10" width="20" height="12" rx="3" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
      '<rect x="8" y="14" width="4" height="4" fill="var(--ink)"/><rect x="14" y="14" width="4" height="4" fill="var(--ink)"/>' +
      '<path d="M23 16h8" stroke="var(--ink)" stroke-width="3"/><rect x="31" y="10" width="14" height="12" rx="3" fill="var(--sun)" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<circle cx="13" cy="31" r="5" fill="var(--ember)" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<path d="M11 29.5a2.5 2.5 0 1 0 4 0M13 27.5v3" fill="none" stroke="var(--ink)" stroke-width="1.8" stroke-linecap="round"/>',
    input: '<rect x="2" y="14" width="26" height="16" rx="3" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M7 20h3M13 20h3M19 20h3M9 25h12" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="M31 22h12M38 16l6 6-6 6" fill="none" stroke="var(--fyn)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    brain: '<rect x="9" y="7" width="30" height="26" rx="5" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M14 3v4M20 3v4M28 3v4M34 3v4M14 33v4M20 33v4M28 33v4M34 33v4M5 13h4M5 20h4M5 27h4M39 13h4M39 20h4M39 27h4" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<path d="M18 21c0-5 12-5 12 0s-8 3-6 7" fill="none" stroke="var(--ember)" stroke-width="3" stroke-linecap="round"/>',
    memory: '<rect x="3" y="11" width="42" height="18" rx="3" fill="var(--fyn-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<rect x="8" y="15" width="7" height="10" rx="1" fill="var(--fyn)"/><rect x="20" y="15" width="7" height="10" rx="1" fill="var(--fyn)"/>' +
      '<rect x="32" y="15" width="7" height="10" rx="1" fill="var(--fyn)"/><path d="M8 29v5M14 29v5M20 29v5M28 29v5M34 29v5M40 29v5" stroke="var(--ink)" stroke-width="2.2"/>',
    storage: '<rect x="6" y="6" width="36" height="28" rx="5" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
      '<path d="M12 13h16M12 19h20M12 25h12" stroke="var(--ink-3)" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M32 22l4 4 7-8" fill="none" stroke="var(--fyn)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    output: '<rect x="18" y="5" width="28" height="22" rx="4" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="3"/>' +
      '<circle cx="38" cy="12" r="3.5" fill="var(--sun)"/><path d="M21 24l8-7 5 4 4-3 6 6z" fill="var(--fyn)"/>' +
      '<path d="M3 22h11M9 16l6 6-6 6" fill="none" stroke="var(--fyn)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M26 34h12" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>'
  };
  ICON.cpu = ICON.brain;
  ICON.ram = ICON.memory;

  function icon(id, cls) {
    return '<svg class="' + (cls || 'kc-icon') + '" viewBox="0 0 48 40" aria-hidden="true">' + (ICON[id] || ICON.screen) + '</svg>';
  }

  // Care pictures (120×96): positive and plain, no red.
  var CARE = [
    {id: 'hands', title: 'Clean, dry hands', say: 'Wash and dry your hands first.',
      art: '<rect x="8" y="64" width="104" height="22" rx="11" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="3"/>' +
        '<path d="M30 70V34a6 6 0 0 1 12 0v18V24a6 6 0 0 1 12 0v28V28a6 6 0 0 1 12 0v30c0 10-8 16-18 16h-4c-8 0-14-5-16-12l-8-14a5 5 0 0 1 9-5z" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M86 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM100 48l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="var(--sun)" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/>'},
    {id: 'food', title: 'No food or drinks nearby', say: 'Crumbs and water can break it.',
      art: '<rect x="14" y="56" width="92" height="30" rx="6" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="3"/>' +
        '<path d="M24 62h72M24 70h72M30 78h60" stroke="var(--ink-3)" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M64 16h16l-2 24H66z" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
        '<circle cx="47" cy="31" r="9" fill="var(--fyn)" stroke="var(--ink)" stroke-width="3"/><path d="M47 22c0-4 3-6 6-6" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/>' +
        '<circle cx="60" cy="30" r="27" fill="none" stroke="var(--ink)" stroke-width="5"/><path d="M41 49l38-38" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>'},
    {id: 'carry', title: 'Carry it with two hands', say: 'Close the lid. Hold it with both hands.',
      art: '<rect x="26" y="40" width="68" height="16" rx="5" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
        '<path d="M26 50h68" stroke="var(--ink-3)" stroke-width="2.5"/>' +
        '<path d="M8 62c4-10 12-16 22-16h6v14h-8c-4 0-6 3-8 8z" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M112 62c-4-10-12-16-22-16h-6v14h8c4 0 6 3 8 8z" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M40 22h40M72 14l8 8-8 8" fill="none" stroke="var(--fyn)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'},
    {id: 'gentle', title: 'Press keys gently', say: 'A soft tap is all it needs.',
      art: '<rect x="20" y="58" width="80" height="28" rx="6" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="3"/>' +
        '<rect x="44" y="50" width="32" height="20" rx="5" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
        '<path d="M54 50V18a6 6 0 0 1 12 0v32" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M30 40c-4-4-4-10 0-14M90 40c4-4 4-10 0-14M22 46c-8-8-8-20 0-28M98 46c8-8 8-20 0-28" fill="none" stroke="var(--jac)" stroke-width="3" stroke-linecap="round"/>'}
  ];

  // -------------------------------------------------------------------
  // Parts and the "how it thinks" flow for each grade band.

  var PARTS = {
    screen: {name: 'Screen', job: 'Shows pictures and words.', cheer: 'You found the screen!'},
    keyboard: {name: 'Keyboard', job: 'Buttons for letters and numbers.', cheer: 'You found the keyboard!'},
    trackpad: {name: 'Trackpad / Mouse', job: 'Moves the little arrow on the screen and clicks.', cheer: 'You found the trackpad!'},
    power: {name: 'Power button & Charger', job: 'Wakes it up and gives it power.', cheer: 'You found the power!'},
    speakers: {name: 'Speakers / Headphones', job: 'Plays sound.', cheer: 'You found the speakers!'},
    ports: {name: 'Ports & Power', job: 'Plug in the charger, a mouse or a memory stick. The button wakes it up.',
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
    foundation: [
      {ask: 'Tap the part that moves the little arrow on the screen!', answer: 'trackpad',
        options: ['screen', 'trackpad', 'keyboard'], yes: 'Yes! The trackpad moves the little arrow.'},
      {ask: 'Which part shows us pictures and words?', answer: 'screen',
        options: ['speakers', 'power', 'screen'], yes: 'Yes! The screen shows pictures and words.'},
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

  // -------------------------------------------------------------------
  // The shell: HUD with the three learning steps and the Fix-it Bench,
  // one mission line, then the stage.

  var LAPTOP_GLYPH = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="var(--sky)" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<rect x="10" y="11" width="20" height="13" rx="2" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2"/>' +
      '<path d="M7 28h26l-2 3H9z" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/></svg>';

  var STEPS = ['Look after it', 'Meet the parts', 'Quick check'];

  function hud(step) {
    var html = '<header class="kc-hud">' +
      '<a class="kc-back" href="lessons.html">← Lessons</a>' +
      '<span class="kc-title">Knowing Your Computer</span>' +
      '<ol class="kc-steps" aria-label="Lesson steps">';
    var i;
    for (i = 0; i < STEPS.length; i++) {
      html += '<li class="kc-step' + (i < step ? ' is-done' : (i === step ? ' is-now' : '')) + '" data-step="' + (i + 1) + '"' +
          (i === step ? ' aria-current="step"' : '') + '><i>' + (i < step ? '✓' : (i + 1)) + '</i>' + STEPS[i] + '</li>';
    }
    html += '<li class="kc-step kc-step--game" data-step="4"><i>★</i>Fix-it Bench</li></ol>' +
      '<button type="button" class="kc-help" id="kcHelp" aria-pressed="false">Need help</button>' +
      '</header>';
    return html;
  }

  function shell(step, prompt, body) {
    return '<div class="kc-app" data-basics="' + (step + 1) + '">' + hud(step) +
      '<div class="kc-mission" role="status" aria-live="polite">' +
        '<span class="kc-mission-icon">' + LAPTOP_GLYPH + '</span>' +
        '<div class="kc-mission-text"><b id="kcPrompt">' + esc(prompt) + '</b>' +
        '<span class="kc-sub" id="kcSub"></span></div>' +
        '<span class="kc-count" id="kcCount"></span>' +
      '</div>' +
      '<div class="kc-stage">' + body + '</div></div>';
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

  function say(text, id) {
    var el = document.getElementById(id || 'kcSay');
    if (el) {
      el.textContent = text;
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

  // A smiling laptop: "This is a computer." (care scene and its teaching card).
  var WHAT_ART = '<rect x="40" y="8" width="140" height="92" rx="10" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="4"/>' +
      '<rect x="52" y="20" width="116" height="68" rx="5" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="2.5"/>' +
      '<circle cx="86" cy="50" r="6" fill="var(--ink)"/><circle cx="134" cy="50" r="6" fill="var(--ink)"/>' +
      '<path d="M94 66q16 12 32 0" fill="none" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M22 104h176l16 26a6 6 0 0 1-5 9H11a6 6 0 0 1-5-9z" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round"/>' +
      '<rect x="90" y="120" width="40" height="10" rx="3" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="2"/>';

  // -------------------------------------------------------------------
  // Teach → then Question (ThinkaPlayer). Before each new idea a short
  // teaching card shows the idea with big pictures and one line each; the
  // Teacher can talk it through on the projector, or a child steps through
  // it alone. "Try it!" starts the activity, which then asks about it.

  function svgIcon(id) {
    return '<svg viewBox="0 0 48 40">' + (ICON[id] || ICON.screen) + '</svg>';
  }

  var TEACH_KICKER = 'Week 1 · Let’s learn';

  function teachCare() {
    return {
      kicker: TEACH_KICKER,
      cards: [
        {title: 'This is a computer', lead: 'A helpful machine that follows our instructions.',
          art: '<svg viewBox="0 0 220 150">' + WHAT_ART + '</svg>',
          points: [
            {icon: svgIcon('keyboard'), text: 'We tell it what to do'},
            {icon: svgIcon('screen'), text: 'It shows us the answer'}
          ]},
        {title: 'Look after it gently', lead: 'Four rules keep a laptop working.',
          points: CARE.map(function(item) {
            return {icon: '<svg viewBox="0 0 120 96">' + item.art + '</svg>', text: item.title, sub: item.say};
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
    var cards = [{
      title: 'A laptop has parts',
      lead: 'Each part has a job.',
      points: partsFor(b).map(function(id) {
        return {icon: svgIcon(id), text: PART_WORDS[id][0], sub: PART_WORDS[id][1]};
      })
    }];
    if (b === 'intermediate') {
      cards.push({title: 'How a computer thinks', lead: 'Your instructions go in, get worked on, then come out.', flow: true,
        points: [
          {icon: svgIcon('input'), text: 'Input', sub: 'Keyboard and trackpad'},
          {icon: svgIcon('brain'), text: 'Brain', sub: 'Thinks super fast'},
          {icon: svgIcon('memory'), text: 'Memory', sub: 'Remembers right now'},
          {icon: svgIcon('output'), text: 'Output', sub: 'Screen and speakers'}
        ]});
    } else if (b === 'senior') {
      cards.push({title: 'How a computer works', lead: 'Input \u2192 processing \u2192 output. Memory holds the work.',
        points: [
          {icon: svgIcon('input'), text: 'Input', sub: 'Data goes in'},
          {icon: svgIcon('cpu'), text: 'CPU', sub: 'The brain: works on it'},
          {icon: svgIcon('ram'), text: 'RAM', sub: 'Short-term memory'},
          {icon: svgIcon('storage'), text: 'Storage (SSD)', sub: 'Keeps files when off'},
          {icon: svgIcon('output'), text: 'Output', sub: 'Shows the result'}
        ]});
    }
    return {kicker: TEACH_KICKER, cards: cards, go: 'Try it!'};
  }

  function teachBench() {
    return {
      kicker: 'Week 1 · Fix-it Bench',
      cards: [{
        title: 'Now be a laptop fixer!',
        lead: 'Thinka Bot shows one job at a time.',
        points: [
          {icon: '🪛', text: 'Open the laptop', sub: 'Take out the screws'},
          {icon: svgIcon('keyboard'), text: 'Follow a key press', sub: 'See where it goes'},
          {icon: svgIcon('memory'), text: 'Fix loose parts', sub: 'Push them back in'},
          {icon: '✅', text: 'Test it works', sub: 'Fixed!'}
        ]
      }],
      go: 'Start fixing'
    };
  }

  function teachHunt() {
    return {
      kicker: 'Week 1 · Workshop Hunt',
      cards: [{
        title: 'Find the part!',
        lead: 'Thinka Bot asks about a computer part.',
        points: [
          {icon: '👀', text: 'Read the question', sub: 'Which part?'},
          {icon: svgIcon('trackpad'), text: 'Tap the right part', sub: 'Look closely'},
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
  // Step 1: Welcome and gentle care.

  function setupCare(ctx) {
    var seen = {};
    var count = 0;
    enterBasics();
    var cards = '';
    CARE.forEach(function(item, i) {
      cards += '<button type="button" class="kc-care" data-care="' + item.id + '" aria-pressed="false">' +
          '<span class="kc-care-num">' + (i + 1) + '</span>' +
          '<svg class="kc-care-art" viewBox="0 0 120 96" aria-hidden="true">' + item.art + '</svg>' +
          '<b>' + esc(item.title) + '</b>' +
          '<span class="kc-care-say">' + esc(item.say) + '</span>' +
          '<span class="kc-care-tick" aria-hidden="true">✓</span>' +
        '</button>';
    });
    ctx.root.innerHTML = shell(0, 'Your turn! Tap each picture to look after the laptop.',
        '<section class="kc-panel kc-welcome">' +
          '<div class="kc-hello">' +
            '<div class="kc-bot" id="kcBot"></div>' +
            '<p class="kc-bubble" id="kcSay">Hi! I am Thinka Bot.</p>' +
          '</div>' +
          '<div class="kc-what">' +
            '<svg class="kc-what-art" viewBox="0 0 220 150" aria-hidden="true">' + WHAT_ART + '</svg>' +
            '<h2 class="kc-h2">This is a computer.</h2>' +
            '<p class="kc-lead">A helpful machine that follows our instructions.</p>' +
          '</div>' +
        '</section>' +
        '<section class="kc-panel kc-care-panel">' +
          '<h2 class="kc-h2">Look after it gently</h2>' +
          '<div class="kc-care-grid">' + cards + '</div>' +
          '<div class="kc-cta-row">' +
            '<span class="kc-progress" id="kcCareCount">0 of 4</span>' +
            '<button type="button" class="kc-cta" id="kcNextParts" disabled>Next: Meet the parts →</button>' +
          '</div>' +
        '</section>');
    mountBot(document.getElementById('kcBot'), 'wave');
    bindHelp(ctx);
    setCount('Step 1 of 3');
    var next = document.getElementById('kcNextParts');
    var buttons = ctx.root.querySelectorAll('.kc-care');
    function nudge() {
      var i;
      for (i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('kc-target', !seen[buttons[i].getAttribute('data-care')] &&
            i === firstUnseen());
      }
    }
    function firstUnseen() {
      var i;
      for (i = 0; i < buttons.length; i++) {
        if (!seen[buttons[i].getAttribute('data-care')]) {
          return i;
        }
      }
      return -1;
    }
    Array.prototype.forEach.call(buttons, function(btn) {
      btn.addEventListener('click', function() {
        var id = btn.getAttribute('data-care');
        var item = CARE.filter(function(c) { return c.id === id; })[0];
        if (!seen[id]) {
          seen[id] = true;
          count++;
          ctx.recordAttempt(true);
          burst(btn, '#1FA463');
        }
        btn.classList.add('is-seen');
        btn.setAttribute('aria-pressed', 'true');
        sfx('snap');
        botPose('cheer');
        say(item.title + '. ' + item.say);
        document.getElementById('kcCareCount').textContent = count + ' of 4';
        nudge();
        if (count >= CARE.length) {
          next.disabled = false;
          next.classList.add('kc-target');
          setPrompt('Great! Now let\'s meet the parts.');
          setSub('You know how to look after a laptop.', 'ok');
          say('You know how to look after a laptop. Let\'s meet its parts!');
        }
      });
    });
    nudge();
    say('A computer is a helpful machine. Tap the pictures!');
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
   * from the Fix-it Bench. opts: {band, onFound(id, count, total), review}.
   */
  function partsExplorer(host, opts) {
    var band = opts.band;
    var list = partsFor(band);
    var found = {};
    var count = 0;
    var pills = '';
    list.forEach(function(id) {
      pills += '<button type="button" class="kc-pill" data-part="' + id + '" aria-pressed="false">' +
          icon(id, 'kc-pill-art') + '<span>' + esc(nameOf(id)) + '</span><i class="kc-pill-tick" aria-hidden="true">✓</i></button>';
    });
    host.innerHTML =
        '<section class="kc-panel kc-desk">' + laptopSvg(band) + '</section>' +
        '<section class="kc-panel kc-side">' +
          '<div class="kc-info" id="kcInfo' + (opts.review ? 'R' : '') + '" data-part="">' +
            '<div class="kc-info-art"></div>' +
            '<div class="kc-info-text"><b class="kc-info-name">Tap a glowing part</b>' +
            '<span class="kc-info-job">Every part has a job.</span></div>' +
          '</div>' +
          '<div class="kc-pills" role="group" aria-label="Laptop parts">' + pills + '</div>' +
          '<div class="kc-side-foot">' +
            '<span class="kc-progress" id="kcFound' + (opts.review ? 'R' : '') + '">0 / ' + list.length + ' explored</span>' +
            (opts.review ? '' : '<button type="button" class="kc-cta" id="kcReady" disabled>Ready for a quick check →</button>') +
          '</div>' +
        '</section>';
    var info = host.querySelector('.kc-info');
    function show(id) {
      var part = PARTS[id];
      info.setAttribute('data-part', id);
      info.querySelector('.kc-info-art').innerHTML = icon(id, 'kc-info-icon');
      info.querySelector('.kc-info-name').textContent = part.name;
      info.querySelector('.kc-info-job').textContent = part.job;
      info.classList.remove('is-new');
      void info.offsetWidth;
      info.classList.add('is-new');
      Array.prototype.forEach.call(host.querySelectorAll('[data-part]'), function(el) {
        el.classList.toggle('is-picked', el.getAttribute('data-part') === id);
      });
    }
    function discover(id, from) {
      var fresh = !found[id];
      if (fresh) {
        found[id] = true;
        count++;
        Array.prototype.forEach.call(host.querySelectorAll('[data-part="' + id + '"]'), function(el) {
          el.classList.add('is-found');
          if (el.classList.contains('kc-pill')) {
            el.setAttribute('aria-pressed', 'true');
          }
        });
        burst(from, '#1FA463');
      }
      sfx(fresh ? 'star' : 'tap');
      show(id);
      host.querySelector('.kc-progress').textContent = count + ' / ' + list.length + ' explored';
      if (opts.onFound) {
        opts.onFound(id, count, list.length, fresh);
      }
    }
    Array.prototype.forEach.call(host.querySelectorAll('.kc-hot, .kc-pill'), function(el) {
      activate(el, function() {
        discover(el.getAttribute('data-part'), el);
      });
    });
    return {
      count: function() { return count; },
      total: list.length,
      found: found
    };
  }

  function flowView(host, band, onSeen) {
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
          icon(s.id, 'kc-flow-art') + '<b>' + esc(s.name) + '</b>' +
          '<span class="kc-flow-words">' + esc(s.words) + '</span>' +
          '<i class="kc-pill-tick" aria-hidden="true">✓</i></button>';
    }
    host.innerHTML =
        '<section class="kc-panel kc-flow" data-band="' + band + '">' +
          '<h2 class="kc-h2">' + (band === 'senior' ? 'How a computer works: input, processing, output' :
            'How a computer thinks') + '</h2>' +
          '<div class="kc-flow-row">' +
            card(main[0]) + '<span class="kc-arrow" aria-hidden="true"><i></i></span>' +
            card(main[1]) + '<span class="kc-arrow" aria-hidden="true"><i></i></span>' +
            card(main[2]) +
          '</div>' +
          '<div class="kc-flow-mem">' + below.map(card).join('') + '</div>' +
          '<div class="kc-side-foot kc-flow-foot">' +
            '<div class="kc-bot kc-bot--small" id="kcBot2"></div>' +
            '<p class="kc-bubble" id="kcSay2">Tap each card to see its job.</p>' +
            '<span class="kc-progress" id="kcFlowCount">0 / ' + steps.length + ' explored</span>' +
            '<button type="button" class="kc-cta" id="kcReady" disabled>Ready for a quick check →</button>' +
          '</div>' +
        '</section>';
    mountBot(document.getElementById('kcBot2'), 'point', 'kcBotSvg2');
    Array.prototype.forEach.call(host.querySelectorAll('.kc-flow-card'), function(btn) {
      btn.addEventListener('click', function() {
        var id = btn.getAttribute('data-flow');
        var fresh = !seen[id];
        if (fresh) {
          seen[id] = true;
          count++;
          btn.classList.add('is-found');
          btn.setAttribute('aria-pressed', 'true');
          burst(btn, '#1FA463');
        }
        sfx(fresh ? 'star' : 'tap');
        Array.prototype.forEach.call(host.querySelectorAll('.kc-flow-card'), function(other) {
          other.classList.toggle('is-picked', other === btn);
        });
        document.getElementById('kcFlowCount').textContent = count + ' / ' + steps.length + ' explored';
        botPose('cheer', 'kcBotSvg2');
        var step = steps.filter(function(s) { return s.id === id; })[0];
        say(step.name + ': ' + step.words, 'kcSay2');
        if (onSeen) {
          onSeen(count, steps.length);
        }
        if (count >= steps.length) {
          host.querySelector('.kc-flow').classList.add('is-flowing');
        }
      });
    });
    return steps.length;
  }

  function setupParts(ctx) {
    var band = bandOf(ctx);
    var thinks = band !== 'foundation';
    enterBasics();
    ctx.root.innerHTML = shell(1, 'Tap each glowing part to see what it does!',
        '<div class="kc-parts" id="kcParts"></div>');
    bindHelp(ctx);
    var host = document.getElementById('kcParts');
    var total = partsFor(band).length;
    setCount('0 / ' + total + ' explored');
    function partsDone() {
      var ready = document.getElementById('kcReady');
      if (thinks) {
        ready.textContent = 'Next: How it thinks →';
      }
      ready.disabled = false;
      ready.classList.add('kc-target');
      setPrompt(thinks ? 'You found every part! Now see how it thinks.' : 'You found every part!');
      setSub('Well done, explorer!', 'ok');
      ready.onclick = function() {
        if (thinks) {
          openFlow();
          return;
        }
        sfx('whoosh');
        ctx.advance();
      };
    }
    function openFlow() {
      var steps = 0;
      host.setAttribute('data-view', 'flow');
      steps = flowView(host, band, function(count, all) {
        setCount(count + ' / ' + all + ' explored');
        if (count >= all) {
          var ready = document.getElementById('kcReady');
          ready.disabled = false;
          ready.classList.add('kc-target');
          setPrompt('That is how a computer works!');
          setSub(band === 'senior' ? 'Input → processing → output. RAM holds, storage keeps.' :
            'Input → brain and memory → output.', 'ok');
          ready.onclick = function() {
            sfx('whoosh');
            ctx.advance();
          };
        }
      });
      setCount('0 / ' + steps + ' explored');
      setPrompt(band === 'senior' ? 'Tap each card: input, processing (CPU), output, RAM and storage.' :
        'Tap each card: input, brain, memory and output.');
      setSub('', '');
    }
    host.setAttribute('data-view', 'parts');
    var explorer = partsExplorer(host, {
      band: band,
      onFound: function(id, count, all, fresh) {
        setCount(count + ' / ' + all + ' explored');
        botPose('cheer');
        if (fresh) {
          ctx.recordAttempt(true);
          setSub(PARTS[id].cheer + ' ' + (all - count ? (all - count) + ' to go.' : ''), 'ok');
        }
        if (count >= all && fresh) {
          partsDone();
        }
      }
    });
    // Thinka Bot sits on the info card, cheering each discovery.
    var infoArt = host.querySelector('.kc-info');
    if (infoArt) {
      var bot = document.createElement('div');
      bot.className = 'kc-bot kc-bot--info';
      bot.id = 'kcBot';
      infoArt.insertBefore(bot, infoArt.firstChild);
      mountBot(bot, 'point');
    }
    ctx.root._kcExplorer = explorer;
  }

  // -------------------------------------------------------------------
  // Step 3: quick check, then the hand-off to the Fix-it Bench.

  function setupCheck(ctx) {
    var band = bandOf(ctx);
    var list = CHECKS[band] || CHECKS.foundation;
    var index = 0;
    var locked = false;
    enterBasics();
    ctx.root.innerHTML = shell(2, list[0].ask,
        '<section class="kc-panel kc-check" id="kcCheck">' +
          '<div class="kc-check-head">' +
            '<div class="kc-bot kc-bot--small" id="kcBot"></div>' +
            '<p class="kc-bubble" id="kcSay">Tap the right picture!</p>' +
          '</div>' +
          '<div class="kc-options" id="kcOptions" role="group" aria-label="Answers"></div>' +
          '<p class="kc-retry" id="kcRetry" role="status" aria-live="polite"></p>' +
        '</section>' +
        '<section class="kc-panel kc-done" id="kcDone" hidden>' +
          '<div class="kc-bot kc-bot--big" id="kcBotDone"></div>' +
          '<h2 class="kc-done-title">Awesome!</h2>' +
          '<p class="kc-done-text" id="kcDoneText">Now you know your computer — let\'s help Thinka Bot fix one on the Fix-it Bench!</p>' +
          '<button type="button" class="kc-cta kc-target" id="kcGoBench">Go to the Fix-it Bench →</button>' +
          '<span class="kc-auto" aria-hidden="true"><i id="kcAutoBar"></i></span>' +
        '</section>');
    mountBot(document.getElementById('kcBot'), 'think');
    bindHelp(ctx);
    function paint() {
      var q = list[index];
      var html = '';
      locked = false;
      q.options.forEach(function(id) {
        html += '<button type="button" class="kc-option" data-answer="' + id + '">' +
            icon(id, 'kc-option-art') + '<b>' + esc(nameOf(id)) + '</b></button>';
      });
      document.getElementById('kcOptions').innerHTML = html;
      document.getElementById('kcRetry').textContent = '';
      document.getElementById('kcRetry').className = 'kc-retry';
      setPrompt(q.ask);
      setSub('', '');
      setCount('Question ' + (index + 1) + ' of ' + list.length);
      document.getElementById('kcCheck').setAttribute('data-question', String(index + 1));
      botPose('think');
      say(index === 0 ? 'Tap the right picture!' : 'Next one!');
    }
    function finish() {
      var done = document.getElementById('kcDone');
      var bar = document.getElementById('kcAutoBar');
      var wait = ctx.fast ? 1500 : 7000;
      document.getElementById('kcCheck').hidden = true;
      done.hidden = false;
      setPrompt('You finished Knowing Your Computer!');
      setSub('Next: the Fix-it Bench.', 'ok');
      setCount('3 of 3 done');
      Array.prototype.forEach.call(ctx.root.querySelectorAll('.kc-step'), function(li) {
        if (li.getAttribute('data-step') !== '4') {
          li.classList.add('is-done');
          li.classList.remove('is-now');
          li.querySelector('i').textContent = '✓';
        } else {
          li.classList.add('is-now');
        }
      });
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
      later(ctx, wait, go);
    }
    document.getElementById('kcOptions').addEventListener('click', function(ev) {
      var btn = ev.target && ev.target.closest && ev.target.closest('.kc-option');
      var q = list[index];
      var retry = document.getElementById('kcRetry');
      if (!btn || locked) {
        return;
      }
      var pick = btn.getAttribute('data-answer');
      if (pick !== q.answer) {
        ctx.recordAttempt(false);
        btn.classList.add('is-wrong');
        wobble(btn);
        sfx('bonk');
        botPose('encourage');
        retry.textContent = (HINTS[pick] || 'Not that one.') + ' Try again!';
        retry.className = 'kc-retry kc-retry--oops';
        setSub('Nearly! Have another look.', 'oops');
        return;
      }
      locked = true;
      ctx.recordAttempt(true);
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
      setSub('Correct!', 'ok');
      say(q.yes);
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

  function leaveBasics(setup) {
    return function(ctx) {
      document.body.classList.remove('is-basics');
      setup(ctx);
    };
  }

  function scenes(band, grade) {
    var list = EDUCATION.slice();
    var bench = root.ThinkaModules && ThinkaModules.bench;
    if (bench) {
      bench.scenes(band, grade).forEach(function(scene) {
        list.push({id: scene.id, caption: scene.caption, setup: leaveBasics(scene.setup),
          teach: scene.id === 'open' ? teachBench : null});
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
        return {id: scene.id, caption: scene.caption, teach: i === 0 ? teachHunt : null, setup: function(ctx) {
          document.body.classList.remove('is-basics', 'is-bench');
          scene.setup(ctx);
        }};
      });
    }
    return bench ? bench.exercise(band, grade).map(function(scene, i) {
      return {id: scene.id, caption: scene.caption, setup: leaveBasics(scene.setup),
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
    teachFor: function(sceneId, band) {
      var make = {care: teachCare, parts: teachParts, bench: teachBench, hunt: teachHunt, jobs: teachJobs}[sceneId];
      return make ? make(band) : null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
