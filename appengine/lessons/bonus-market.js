/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
(function(root) {
  function keysHarder(ctx) {
    var pool = ctx.band === 'senior' ?
        ['Which key deletes left?', 'Where do index fingers rest?', 'What does Enter do?'] :
        ['Find the glowing letter', 'Which key hops Thinka Bot?', 'Which keys have bumps?'];
    var answers = ctx.band === 'senior' ?
        ['Backspace', 'F and J', 'New line'] :
        ['The lit key', 'Space', 'F and J'];
    var i = (ctx.round - 1) % pool.length;
    var choices = ctx.band === 'senior' ?
        ['Backspace', 'Shift', 'F and J', 'New line', 'Space'] :
        ['The lit key', 'Space', 'F and J', 'Enter'];
    return {
      prompt: (ctx.round > 3 ? 'Harder: ' : '') + pool[i],
      answer: answers[i],
      choices: ctx.shuffle(choices.slice(0, 4)),
      hint: 'Think about the key’s job.'
    };
  }

  function typeHarder(ctx) {
    var pool = [
      {prompt: 'A capital letter needs', answer: 'Shift', choices: ['Shift', 'Space', 'Tab']},
      {prompt: 'Accuracy comes before', answer: 'Speed', choices: ['Speed', 'Sound', 'Colour']},
      {prompt: 'A short Market Lane word', answer: 'jam', choices: ['jam', 'xyz', 'qqq']}
    ];
    var item = pool[(ctx.round - 1) % pool.length];
    return {
      prompt: (ctx.round > 3 ? 'Harder: ' : '') + item.prompt,
      answer: item.answer,
      choices: ctx.shuffle(item.choices.slice()),
      hint: 'Read the stall sign again.'
    };
  }

  // Grades 4–9 keep going inside the keyline module (more customers or the
  // back nine). Grades 1–3 keep the existing in-page challenges.
  function startKeys(session) {
    var grade = Number(session && session.grade) || 0;
    if (grade >= 4) {
      root.location.href = 'lesson-play.html?week=3&overtime=1&grade=' + grade + '&stay=1';
      return;
    }
    ThinkaBonus.paintChallenge();
  }

  // Grades 4–9 keep going inside the rush module (a late-shift wave, more
  // ledger, or the ghost). Grades 1–3 keep the existing in-page challenges.
  function startRush(session) {
    var grade = Number(session && session.grade) || 0;
    if (grade >= 4) {
      root.location.href = 'lesson-play.html?week=4&overtime=1&grade=' + grade + '&stay=1';
      return;
    }
    ThinkaBonus.paintChallenge();
  }

  if (root.ThinkaBonus) {
    ThinkaBonus.register('t1w3', {
      concept: 'Keyboard',
      generate: keysHarder,
      start: startKeys,
      makeFields: [
        {id: 'prompt', label: 'Ask about a key'},
        {id: 'answer', label: 'The right key'}
      ]
    });
    ThinkaBonus.register('t1w4', {
      concept: 'Typing',
      generate: typeHarder,
      start: startRush,
      makeFields: [
        {id: 'prompt', label: 'Ask a typing question'},
        {id: 'answer', label: 'The answer'}
      ]
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
