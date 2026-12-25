/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 2 bonus track. Keep going opens harder generated Firefly Pop,
 * Drag and Combo. Make your own saves a firefly pattern classmates can play.
 * Bonus XP and badges never touch lesson stars.
 */
(function(root) {
  function loadPattern(id) {
    if (!root.ThinkaBonus || !id) {
      return null;
    }
    var list = ThinkaBonus.readCreations('t1w2');
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        return list[i].map || null;
      }
    }
    try {
      var cached = JSON.parse(root.localStorage.getItem('thinkaClassPatterns_t1w2') || '[]');
      for (i = 0; i < cached.length; i++) {
        if (cached[i].id === id) {
          return cached[i].map || null;
        }
      }
    } catch (e) {
      // Local cache is optional.
    }
    return null;
  }

  function start(session) {
    var band = (session && session.band) || 'foundation';
    var grade = Number(session && session.grade) || 0;
    if (grade >= 4) {
      root.location.href = 'lesson-play.html?week=2&overtime=1&grade=' + grade + '&stay=1';
      return;
    }
    root.location.href = 'bonus.html?week=2&band=' + encodeURIComponent(band);
  }

  function generate(ctx) {
    var kinds = ctx.band === 'foundation' ?
        ['firefly', 'hold', 'jar'] :
        (ctx.band === 'senior' ? ['slider', 'double', 'spinner', 'gold'] :
            ['slider', 'double', 'hold', 'combo']);
    var answer = ctx.pick(kinds);
    return {
      prompt: 'Harder veld round ' + ctx.round + ': which skill is this?',
      answer: answer,
      choices: ctx.shuffle(kinds.slice()),
      hint: 'Think about click, hold, drag, or the letter that follows.'
    };
  }

  if (root.ThinkaBonus) {
    ThinkaBonus.register('t1w2', {
      concept: 'Mouse and trackpad',
      generate: generate,
      start: start,
      makeFields: [
        {id: 'prompt', label: 'Name your firefly pattern'},
        {id: 'answer', label: 'A short hint for your friend'}
      ]
    });
  }

  root.ThinkaBonusPointer = {
    loadPattern: loadPattern,
    start: start
  };
})(typeof window !== 'undefined' ? window : globalThis);
