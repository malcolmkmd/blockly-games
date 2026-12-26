/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
(function(root) {
  function pack(prompt, answer, choices) {
    return function(ctx) {
      return {
        prompt: (ctx.round > 3 ? 'Harder: ' : '') + prompt,
        answer: answer,
        choices: ctx.shuffle(choices.slice()),
        hint: 'Think about what you learnt this week.'
      };
    };
  }

  if (!root.ThinkaBonus) {
    return;
  }
  // Grades 4–9 keep going inside the route module (a tier-4 trail or an
  // extra relay). Grades 1–3 keep the in-page challenge.
  function startRoute(session) {
    var grade = Number(session && session.grade) || 0;
    if (grade >= 4) {
      root.location.href = 'lesson-play.html?week=5&overtime=1&grade=' + grade + '&stay=1';
      return;
    }
    ThinkaBonus.paintChallenge();
  }

  ThinkaBonus.register('t1w5', {
    concept: 'Sequencing',
    generate: pack('A sequence is steps in', 'Order', ['Order', 'Colour', 'Speed']),
    start: startRoute,
    makeFields: [{id: 'prompt', label: 'Ask about order'}, {id: 'answer', label: 'The answer'}]
  });
  // Grades 4–9 keep going inside the planner module (a tier-4 garden or an
  // extra Seed Bank request). Grades 1–3 keep the in-page challenge.
  function startPlanner(session) {
    var grade = Number(session && session.grade) || 0;
    if (grade >= 4) {
      root.location.href = 'lesson-play.html?week=6&overtime=1&grade=' + grade + '&stay=1';
      return;
    }
    ThinkaBonus.paintChallenge();
  }

  ThinkaBonus.register('t1w6', {
    concept: 'Algorithms',
    generate: pack('First you', 'Plan', ['Plan', 'Guess', 'Skip']),
    start: startPlanner,
    makeFields: [{id: 'prompt', label: 'Ask about a plan'}, {id: 'answer', label: 'The answer'}]
  });
  // Grades 4–9 keep going inside the tides module (a tier-4 tide puzzle or
  // an extra console loop). Grades 1–3 keep the in-page challenge.
  function startTides(session) {
    var grade = Number(session && session.grade) || 0;
    if (grade >= 4) {
      root.location.href = 'lesson-play.html?week=7&overtime=1&grade=' + grade + '&stay=1';
      return;
    }
    ThinkaBonus.paintChallenge();
  }

  ThinkaBonus.register('t1w7', {
    concept: 'Loops',
    generate: pack('A loop does the same steps with', 'Fewer blocks', ['Fewer blocks', 'More screens', 'Louder sounds']),
    start: startTides,
    makeFields: [{id: 'prompt', label: 'Ask about a loop'}, {id: 'answer', label: 'The answer'}]
  });
  ThinkaBonus.register('t1w8', {
    concept: 'Debugging',
    generate: pack('After a fix you', 'Test again', ['Test again', 'Delete all', 'Stop']),
    makeFields: [{id: 'prompt', label: 'Ask about a bug'}, {id: 'answer', label: 'The answer'}]
  });
})(typeof window !== 'undefined' ? window : globalThis);
