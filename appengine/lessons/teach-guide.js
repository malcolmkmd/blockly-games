/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Teach Guide for the Teacher Dashboard (live.html). Start Today's Lesson
 * opens it: the week's story hook, three short talking points, and one or
 * two questions to ask the class out loud BEFORE anyone clicks. Student
 * screens wait on "Eyes up — Teacher is teaching!" until the Teacher
 * presses Open Activity. Plain words a Teacher can read straight off the
 * screen. Pure data, loadable in Node.
 *
 *   ThinkaTeachGuide.forWeek(n) → {week, title, story, points: [{icon, text}], ask: [..]}
 */
(function(root) {
  var GUIDE = {
    1: {
      title: 'Knowing Your Computer',
      story: 'Class day is tomorrow, and Thinka Bot’s Fix-it Shop is full of broken laptops! To help, we first need to know how to look after a laptop and what each part does.',
      points: [
        {icon: '🧼', text: 'Clean, dry hands. No food or drinks near the laptop.'},
        {icon: '👐', text: 'Close it and carry it with two hands. Press keys gently.'},
        {icon: '💻', text: 'Screen shows, keyboard types, trackpad moves the arrow, speakers play sound.'}
      ],
      ask: ['Who has used a laptop before? What did you do on it?',
        'Which part would you use to type your name?']
    },
    2: {
      title: 'Mouse and trackpad',
      story: 'The little arrow on the screen is like your finger inside the computer. Today we learn to move it, click and drag, carefully.',
      points: [
        {icon: '🖱️', text: 'Slide to move the arrow. Small moves are best.'},
        {icon: '👆', text: 'Click once to pick. Two quick clicks open things.'},
        {icon: '✊', text: 'Drag: hold, move, let go.'}
      ],
      ask: ['Where is the arrow on the screen right now?', 'What do you think “drag” means?']
    },
    3: {
      title: 'Your keyboard',
      story: 'Every key has a job. Today we find the letter keys, the space bar and backspace, and rest our fingers on F and J.',
      points: [
        {icon: '🔤', text: 'Letter keys type letters. Space makes a gap.'},
        {icon: '⬅️', text: 'Backspace rubs out a mistake.'},
        {icon: '👐', text: 'Feel the little bumps on F and J.'}
      ],
      ask: ['Can you find the first letter of your name?', 'Why do F and J have bumps?']
    },
    4: {
      title: 'Typing words',
      story: 'Names and sentences start with a capital letter. Today we type real words, carefully first, then a little faster.',
      points: [
        {icon: '⬆️', text: 'Hold Shift for a capital letter.'},
        {icon: '🎯', text: 'Careful beats fast. Mistakes slow us down.'},
        {icon: '🙈', text: 'Try to keep your eyes on the screen.'}
      ],
      ask: ['Which words always start with a capital letter?', 'Is it better to type fast or carefully?']
    },
    5: {
      title: 'Steps in order',
      story: 'A computer follows steps exactly, in order. If one step is in the wrong place, things go wrong, like putting shoes on before socks!',
      points: [
        {icon: '1️⃣', text: 'A sequence is steps in the right order.'},
        {icon: '⬇️', text: 'Blocks run one at a time, top to bottom.'},
        {icon: '🔀', text: 'Wrong order? Swap two steps and try again.'}
      ],
      ask: ['What are the steps to brush your teeth?', 'What happens if we mix up the order?']
    },
    6: {
      title: 'A plan, step by step',
      story: 'An algorithm is a plan that always works, like a recipe. Today we plan before we run, and look for the shortest plan.',
      points: [
        {icon: '📝', text: 'Plan it first, like a recipe.'},
        {icon: '▶️', text: 'Run it and watch every step.'},
        {icon: '✂️', text: 'Fewer steps is better.'}
      ],
      ask: ['What is your plan for getting to school?', 'How could we make a plan shorter?']
    },
    7: {
      title: 'Do it again',
      story: 'When steps repeat, a loop saves us writing them again and again. Today we spot patterns and use one loop.',
      points: [
        {icon: '🌊', text: 'Look for the pattern that repeats.'},
        {icon: '🔁', text: 'A loop repeats steps for us.'},
        {icon: '🔢', text: 'Count how many times.'}
      ],
      ask: ['What do you do again and again every day?', 'How many claps if we clap 3 times, twice?']
    },
    8: {
      title: 'Find and fix the bug',
      story: 'A bug is a mistake in the steps. Real programmers find bugs every day. Today we watch, spot the wrong step, and fix just that.',
      points: [
        {icon: '👀', text: 'Watch it run. Where does it go wrong?'},
        {icon: '🐞', text: 'Spot the one wrong step.'},
        {icon: '🔧', text: 'Fix it, then run it again.'}
      ],
      ask: ['Have you ever followed instructions that did not work?', 'What should we do first when something breaks?']
    }
  };

  function forWeek(week) {
    var n = Math.max(1, Math.min(8, Number(week) || 1));
    var g = GUIDE[n];
    return {
      week: n,
      title: g.title,
      story: g.story,
      points: g.points.map(function(p) {
        return {icon: p.icon, text: p.text};
      }),
      ask: g.ask.slice()
    };
  }

  root.ThinkaTeachGuide = {forWeek: forWeek, WEEKS: 8};
})(typeof window !== 'undefined' ? window : globalThis);
