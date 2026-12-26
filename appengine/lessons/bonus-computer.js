/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 bonus track: harder "which part?" rounds, each one different. Registers on ThinkaBonus so later weeks copy this shape.
 */
(function(root) {
  var PARTS = {
    foundation: [
      {prompt: 'Which part shows the picture?', answer: 'Screen', choices: ['Screen', 'Keys', 'Trackpad']},
      {prompt: 'Which part do you press to type?', answer: 'Keyboard', choices: ['Keyboard', 'Screen', 'Speaker']},
      {prompt: 'Which part moves the pointer?', answer: 'Trackpad', choices: ['Trackpad', 'Screen', 'Charger']},
      {prompt: 'Which part can hear you?', answer: 'Mic', choices: ['Mic', 'Speaker', 'Screen']},
      {prompt: 'Which part plays sounds?', answer: 'Speaker', choices: ['Speaker', 'Mic', 'Camera']},
      {prompt: 'Which part can see you?', answer: 'Camera', choices: ['Camera', 'Mic', 'Keys']},
      {prompt: 'Which button turns the laptop on?', answer: 'Power', choices: ['Power', 'Trackpad', 'Speaker']},
      {prompt: 'Which part do you click with?', answer: 'Mouse', choices: ['Mouse', 'Screen', 'Camera']},
      {prompt: 'Which part do you close to put the laptop to sleep?', answer: 'Lid', choices: ['Lid', 'Keys', 'Mouse']},
      {prompt: 'Which part do you slide a finger on?', answer: 'Trackpad', choices: ['Trackpad', 'Speaker', 'Camera']}
    ],
    intermediate: [
      {prompt: 'A key press goes into the computer. That is called?', answer: 'Input', choices: ['Input', 'Output', 'Storage']},
      {prompt: 'The chip that follows instructions is?', answer: 'Processor', choices: ['Processor', 'Screen', 'Cable']},
      {prompt: 'A saved file lives in?', answer: 'Storage', choices: ['Storage', 'Speaker', 'Trackpad']}
    ],
    senior: [
      {prompt: 'RAM is which kind of memory?', answer: 'Working memory', choices: ['Working memory', 'Long-term storage', 'Output']},
      {prompt: 'The hub laptop shares work with the whole class. It is the?', answer: 'Server', choices: ['Server', 'Client only', 'Printer']},
      {prompt: 'Your laptop sends its progress to the hub. Your laptop is a?', answer: 'Client', choices: ['Client', 'Battery', 'Trackpad']}
    ]
  };

  function stableOrder(n, seed) {
    var rand = root.ThinkaBonus && ThinkaBonus.rng ? ThinkaBonus.rng(Number(seed) || 1) : Math.random;
    var order = [];
    var i;
    var j;
    var tmp;
    for (i = 0; i < n; i++) {
      order.push(i);
    }
    for (i = n - 1; i > 0; i--) {
      j = Math.floor(rand() * (i + 1));
      tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    return order;
  }

  function harder(ctx) {
    var pool = PARTS[ctx.band] || PARTS.foundation;
    // Step through the pool in a seeded order, one new question per round,
    // and never wrap around: after the last unique question the track ends.
    // Seeded by the session only (not the round), so the order is stable.
    var order = stableOrder(pool.length, ctx.seed);
    var at = (Number(ctx.round) || 1) - 1;
    if (at >= order.length) {
      return {done: true, total: order.length};
    }
    var item = pool[order[at]];
    return {
      id: ctx.band + '-' + order[at],
      prompt: item.prompt,
      answer: item.answer,
      choices: ctx.shuffle(item.choices.slice()),
      hint: 'Look at the job, then pick the part.',
      step: at + 1,
      total: order.length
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
