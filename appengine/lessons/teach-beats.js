/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Teach → then Question: the short teaching card each week shows before its
 * first activity (lessons/player.js openTeach). Keyed by lesson module, so
 * Grades 1–3 and Grades 4–9 each get words for their own track.
 *
 * One card, three or four big pictures, one short line each (and a smaller
 * second line). Plain words a Teacher can read out on the projector or a
 * child can read alone. Week 1 keeps its cards in lessons/basics.js (it
 * teaches before every step, with the approved Bright Toybox WebP set in
 * lessons/art/w1). Weeks 2 and 3 reuse the trackpad and keyboard pictures
 * from that set as their card picture (no inline SVG drawings).
 *
 * Each entry is a beat or function(band, grade) → beat:
 *   {kicker, cards: [{title, lead, flow?, points: [{icon, text, sub}]}], go}
 */
(function(root) {
  function studio(grade, band) {
    var g = Number(grade) || 0;
    return g ? g >= 7 : band === 'senior';
  }

  function beat(week, title, lead, points, opts) {
    opts = opts || {};
    return {
      kicker: 'Week ' + week + ' · Let’s learn',
      cards: [{title: title, lead: lead, flow: !!opts.flow, points: points}],
      go: opts.go || 'Try it!'
    };
  }

  /** Grades 1–3: one idea on each card, a big picture, few words. */
  function youngBeat(week, ideas, opts) {
    opts = opts || {};
    return {
      kicker: 'Week ' + week + ' · Let’s learn',
      cards: ideas.map(function(idea) {
        return {
          title: idea.title,
          lead: idea.lead || '',
          art: idea.art || '',
          play: idea.play || '',
          points: [{icon: idea.icon || '', text: idea.title}]
        };
      }),
      go: opts.go || 'Try it!'
    };
  }

  function playArt(id, label) {
    if (typeof ThinkaCareAnim !== 'undefined' && ThinkaCareAnim.picture) {
      return ThinkaCareAnim.picture(id, label);
    }
    return '';
  }

  function p(icon, text, sub) {
    return {icon: icon, text: text, sub: sub};
  }

  /**
   * A Bright Toybox picture from the approved Week 1 set (lessons/art/w1,
   * bundled by `make offline`), for weeks that teach the same part again.
   */
  function art(name, alt) {
    return '<img src="lessons/art/w1/' + name + '.webp" alt="' + alt + '" width="480" height="360" decoding="async" draggable="false">';
  }

  function withArt(b, picture) {
    b.cards[0].art = picture;
    return b;
  }

  root.ThinkaTeachBeats = {
    // Week 2: mouse and trackpad.
    pointer: function(band) {
      if (band === 'foundation' || !band) {
        return youngBeat(2, [
          {title: 'Move', lead: 'Slide to move the arrow.', play: 'move', art: playArt('move', 'Move the arrow'), icon: '🖱️'},
          {title: 'Click', lead: 'Press once.', play: 'click', art: playArt('click', 'Click once'), icon: '👆'},
          {title: 'Drag', lead: 'Hold, move, let go.', play: 'drag', art: playArt('drag', 'Drag'), icon: '✊'}
        ]);
      }
      return withArt(beat(2, 'Mouse and trackpad', 'They move the little arrow on the screen.', [
        p('🖱️', 'Move', 'Slide to move the arrow'),
        p('👆', 'Click', 'Press once'),
        p('✊', 'Drag', 'Hold, move, let go'),
        p('✌️', 'Double-click', 'Two quick clicks')
      ]), art('part-trackpad-mouse', 'A trackpad and a mouse'));
    },
    precision: function(band, grade) {
      if (studio(grade, band)) {
        return beat(2, 'Select like a pro', 'Pick exactly the words you want.', [
          p('👆', 'Double-click', 'Selects one word'),
          p('📄', 'Triple-click', 'Selects a whole line'),
          p('↔️', 'Shift + click', 'Selects from here to there'),
          p('➕', 'Ctrl + click', 'Adds one more')
        ]);
      }
      return beat(2, 'Mouse moves', 'Small, careful moves win.', [
        p('👆', 'Click', 'Press once'),
        p('✊', 'Drag', 'Hold, move, let go'),
        p('🔍', 'Zoom', 'Look closer'),
        p('↩️', 'Undo', 'Ctrl + Z takes it back')
      ]);
    },

    // Week 3: the keyboard.
    keyboard: function(band) {
      if (band === 'foundation' || !band) {
        return youngBeat(3, [
          {title: 'Letter keys', lead: 'Type a letter.', play: 'keyboard', art: playArt('keyboard', 'Letter keys'), icon: '🔤'},
          {title: 'Space', lead: 'Makes a gap.', play: 'keyboard', art: playArt('keyboard', 'Space bar'), icon: '⬜'},
          {title: 'Backspace', lead: 'Rubs out a mistake.', play: 'gentle', art: playArt('gentle', 'Backspace'), icon: '⬅️'},
          {title: 'F and J', lead: 'Feel the bumps.', play: 'keys', art: playArt('keys', 'F and J'), icon: '👐'}
        ]);
      }
      return withArt(beat(3, 'Your keyboard', 'Every key does a job.', [
        p('🔤', 'Letter keys', 'Type a letter'),
        p('⬜', 'Space bar', 'Makes a gap'),
        p('⬅️', 'Backspace', 'Rubs out a mistake'),
        p('👐', 'F and J', 'Feel the little bumps')
      ]), art('part-keyboard', 'A laptop keyboard'));
    },
    keyline: function(band, grade) {
      if (studio(grade, band)) {
        return beat(3, 'Move fast with keys', 'Keep your hands on the keyboard.', [
          p('⏩', 'Ctrl + arrow', 'Jumps a whole word'),
          p('⏮️', 'Home / End', 'Start or end of a line'),
          p('⬆️', 'Shift + arrow', 'Selects as you move'),
          p('↩️', 'Ctrl + Z', 'Undo')
        ]);
      }
      return beat(3, 'Keyboard warm-up', 'Good hands make fast, careful typing.', [
        p('👐', 'Home row', 'Fingers rest on F and J'),
        p('🙈', 'No peeking', 'Eyes on the screen'),
        p('⬆️', 'Shift', 'Capitals and symbols'),
        p('↩️', 'Ctrl + Z', 'Undo a mistake')
      ]);
    },

    // Week 4: typing.
    typing: function(band) {
      if (band === 'foundation' || !band) {
        return youngBeat(4, [
          {title: 'Shift', lead: 'Hold it for a capital.', play: 'shift', art: playArt('shift', 'Shift'), icon: '⬆️'},
          {title: 'Type a word', lead: 'One letter at a time.', play: 'keyboard', art: playArt('keyboard', 'Type a word'), icon: '🔤'}
        ]);
      }
      return beat(4, 'Typing words', 'Names start with a capital letter.', [
        p('⬆️', 'Shift', 'Hold it for a capital'),
        p('🔤', 'Type a word', 'One letter at a time'),
        p('🖱️', 'Mouse and keys', 'Use them together')
      ]);
    },
    rush: beat(4, 'Fast and careful', 'Careful typing is faster typing.', [
      p('⌨️', 'Type the passage', 'See your starting speed'),
      p('🎯', 'Careful beats fast', 'Mistakes slow you down'),
      p('👻', 'Beat your ghost', 'Race your own best')
    ]),

    // Week 5: sequencing.
    sequence: function(band) {
      if (band === 'foundation' || !band) {
        return youngBeat(5, [
          {title: 'Socks on', lead: 'First.', play: 'order', art: playArt('order', 'Socks on'), icon: '🧦'},
          {title: 'Shoes on', lead: 'Next.', play: 'order', art: playArt('order', 'Shoes on'), icon: '👟'},
          {title: 'Off you go', lead: 'Last.', play: 'order', art: playArt('order', 'Off you go'), icon: '🏃'}
        ]);
      }
      return beat(5, 'Steps in order', 'A sequence is steps in the right order.', [
        p('🧦', '1. Socks on', 'First'),
        p('👟', '2. Shoes on', 'Next'),
        p('🏃', '3. Off you go!', 'Last')
      ], {flow: true});
    },
    route: function(band, grade) {
      if (studio(grade, band)) {
        return beat(5, 'Order matters in code', 'Code runs one line at a time, top to bottom.', [
          p('1️⃣', 'Set up', 'Make things first'),
          p('2️⃣', 'Update', 'Change what moves'),
          p('3️⃣', 'Draw', 'Show it on screen')
        ], {flow: true});
      }
      return beat(5, 'Steps in order', 'Blocks run one at a time, top to bottom.', [
        p('⬇️', 'Top to bottom', 'One block after another'),
        p('🧩', 'A missing step?', 'The drone stops short'),
        p('🔀', 'Wrong order?', 'The drone goes the wrong way')
      ]);
    },

    // Week 6: algorithms.
    algorithm: function(band) {
      if (band === 'foundation' || !band) {
        return youngBeat(6, [
          {title: 'Plan it', lead: 'Like a recipe.', play: 'plan', art: playArt('plan', 'Plan it'), icon: '📝'},
          {title: 'Run it', lead: 'Follow every step.', play: 'plan', art: playArt('plan', 'Run it'), icon: '▶️'}
        ]);
      }
      return beat(6, 'A plan, step by step', 'An algorithm is a plan that always works.', [
        p('📝', 'Plan it', 'Like a recipe'),
        p('▶️', 'Run it', 'Follow every step'),
        p('✂️', 'Make it short', 'Fewer steps is better')
      ], {flow: true});
    },
    planner: function(band, grade) {
      if (studio(grade, band)) {
        return beat(6, 'Two ways to search', 'A sorted list is faster to search.', [
          p('🔎', 'Linear search', 'Check one by one'),
          p('✂️', 'Binary search', 'Cut the list in half each time'),
          p('⏱️', 'Count the checks', 'Fewer checks is faster')
        ]);
      }
      return beat(6, 'Rules that always work', 'An algorithm works every time, in every garden.', [
        p('⚖️', 'Compare two', 'Swap if the order is wrong'),
        p('🤖', 'If … then', 'The bot checks, then acts'),
        p('🌿', 'Every garden', 'One rule that always works')
      ]);
    },

    // Week 7: loops.
    loops: function(band) {
      if (band === 'foundation' || !band) {
        return youngBeat(7, [
          {title: 'See the pattern', lead: 'What happens again?', play: 'loop', art: playArt('loop', 'See the pattern'), icon: '🌊'},
          {title: 'Repeat it', lead: 'Use one loop.', play: 'loop', art: playArt('loop', 'Repeat it'), icon: '🔁'}
        ]);
      }
      return beat(7, 'Do it again', 'A loop repeats steps for you.', [
        p('🌊', 'See the pattern', 'What happens again?'),
        p('🔁', 'Repeat it', 'Use one loop'),
        p('🔢', 'Count it', 'How many times?')
      ], {flow: true});
    },
    tides: function(band, grade) {
      if (studio(grade, band)) {
        return beat(7, 'Loops in a game', 'Games run the same code again and again.', [
          p('🎞️', 'TIC()', 'Runs 30 times a second'),
          p('🔁', 'for loop', 'Repeats for each item'),
          p('📋', 'Array (a list)', 'Holds all the crabs')
        ]);
      }
      return beat(7, 'Loops save blocks', 'Spot the pattern, then repeat it.', [
        p('🔁', 'repeat 3', 'Does it 3 times'),
        p('♾️', 'forever', 'Never stops'),
        p('⏱️', 'every 2 seconds', 'Again, right on time')
      ]);
    },

    // Week 8: debugging.
    debug: function(band) {
      if (band === 'foundation' || !band) {
        return youngBeat(8, [
          {title: 'Watch it run', lead: 'Where does it stop?', play: 'bug', art: playArt('bug', 'Watch it run'), icon: '👀'},
          {title: 'Spot the bug', lead: 'The wrong step.', play: 'bug', art: playArt('bug', 'Spot the bug'), icon: '🐞'},
          {title: 'Fix one step', lead: 'Then try again.', play: 'bug', art: playArt('bug', 'Fix one step'), icon: '🔧'}
        ]);
      }
      return beat(8, 'Find and fix the bug', 'A bug is a mistake in the steps.', [
        p('👀', 'Watch it run', 'Where does it stop?'),
        p('🐞', 'Spot the bug', 'The wrong step'),
        p('🔧', 'Fix one step', 'Change just that'),
        p('▶️', 'Run it again', 'Does it work now?')
      ], {flow: true});
    },
    launch: beat(8, 'Find and fix the bug', 'A bug is a mistake in the code.', [
      p('▶️', 'Run the tests', 'They stop at the first bug'),
      p('🗺️', 'Follow the trace', 'See where it went wrong'),
      p('🔧', 'Fix it', 'Change one thing'),
      p('✅', 'Run again', 'All tests pass')
    ], {flow: true})
  };
})(typeof window !== 'undefined' ? window : globalThis);
