/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 bonus track: harder "which part?" rounds, then make a puzzle
 * a friend can try. Registers on ThinkaBonus so later weeks copy this shape.
 */
(function(root) {
  var PARTS = {
    foundation: [
      {prompt: 'Which part shows the picture?', answer: 'Screen', choices: ['Screen', 'Keys', 'Trackpad']},
      {prompt: 'Which part do you press?', answer: 'Keyboard', choices: ['Keyboard', 'Screen', 'Speaker']},
      {prompt: 'Which part moves the pointer?', answer: 'Trackpad', choices: ['Trackpad', 'Lid', 'Charger']}
    ],
    intermediate: [
      {prompt: 'A key press is which step?', answer: 'Input', choices: ['Input', 'Output', 'Storage']},
      {prompt: 'The chip that follows instructions is?', answer: 'Processor', choices: ['Processor', 'Screen', 'Cable']},
      {prompt: 'A saved file lives in?', answer: 'Storage', choices: ['Storage', 'Speaker', 'Trackpad']}
    ],
    senior: [
      {prompt: 'RAM is which kind of memory?', answer: 'Working memory', choices: ['Working memory', 'Long-term storage', 'Output']},
      {prompt: 'The class hub laptop is the?', answer: 'Server', choices: ['Server', 'Client only', 'Printer']},
      {prompt: 'Your laptop sending progress is a?', answer: 'Client', choices: ['Client', 'Battery', 'Trackpad']}
    ]
  };

  function harder(ctx) {
    var pool = PARTS[ctx.band] || PARTS.foundation;
    var item = pool[(ctx.round - 1) % pool.length];
    var extra = ctx.band === 'foundation' ? [] :
        (ctx.band === 'senior' ? ['Cable', 'Battery'] : ['Speaker']);
    var choices = ctx.shuffle(item.choices.concat(extra).filter(function(name, index, all) {
      return all.indexOf(name) === index;
    }));
    if (ctx.round > pool.length) {
      return {
        prompt: 'Harder: ' + item.prompt,
        answer: item.answer,
        choices: choices,
        hint: 'Think about what that part does.'
      };
    }
    return {
      prompt: item.prompt,
      answer: item.answer,
      choices: ctx.shuffle(item.choices.slice()),
      hint: 'Look at the job, then pick the part.'
    };
  }

  function startTrack(session) {
    var grade = Number(session && session.grade) || 1;
    if (grade >= 4) {
      root.location.href = 'lesson-play.html?week=1&overtime=1&grade=' + grade + '&stay=1';
      return;
    }
    if (root.ThinkaBonus && ThinkaBonus.paintChallenge) {
      ThinkaBonus.paintChallenge();
    }
  }

  if (root.ThinkaBonus) {
    ThinkaBonus.register('t1w1', {
      concept: 'Knowing Your Computer',
      generate: harder,
      start: startTrack,
      makeFields: [
        {id: 'prompt', label: 'Ask about a computer part'},
        {id: 'answer', label: 'The right part'}
      ]
    });
  }

  root.ThinkaBonusComputer = {parts: PARTS, harder: harder};
})(typeof window !== 'undefined' ? window : globalThis);
