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
        hint: 'Think about the week’s idea.'
      };
    };
  }

  if (!root.ThinkaBonus) {
    return;
  }
  ThinkaBonus.register('t1w5', {
    concept: 'Sequencing',
    generate: pack('A sequence is steps in', 'Order', ['Order', 'Colour', 'Speed']),
    makeFields: [{id: 'prompt', label: 'Ask about order'}, {id: 'answer', label: 'The answer'}]
  });
  ThinkaBonus.register('t1w6', {
    concept: 'Algorithms',
    generate: pack('First you', 'Plan', ['Plan', 'Guess', 'Skip']),
    makeFields: [{id: 'prompt', label: 'Ask about a plan'}, {id: 'answer', label: 'The answer'}]
  });
  ThinkaBonus.register('t1w7', {
    concept: 'Loops',
    generate: pack('A loop says a plan in', 'Fewer blocks', ['Fewer blocks', 'More screens', 'Louder sounds']),
    makeFields: [{id: 'prompt', label: 'Ask about a loop'}, {id: 'answer', label: 'The answer'}]
  });
  ThinkaBonus.register('t1w8', {
    concept: 'Debugging',
    generate: pack('After a fix you', 'Test again', ['Test again', 'Delete all', 'Stop']),
    makeFields: [{id: 'prompt', label: 'Ask about a bug'}, {id: 'answer', label: 'The answer'}]
  });
})(typeof window !== 'undefined' ? window : globalThis);
