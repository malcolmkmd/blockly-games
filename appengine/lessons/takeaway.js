/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * End of every Term 1 lesson: a clear "I learned…" takeaway, then a quick
 * check that proves the idea. Grades 1–3 get pictures and few words.
 * The first choice is never preselected. A wrong tap gives a short hint
 * and another try. Then the usual Keep going card can show.
 *
 * Loaded after thinka_bonus.js. Wraps ThinkaBonus.offerKeepGoing.
 */
(function(root) {
  var TAKE = {
    1: {
      foundation: {
        learned: 'I learned that the screen shows pictures.',
        ask: 'Which part shows pictures?',
        hint: 'Look at the part that lights up.',
        choices: [
          {id: 'screen', label: 'Screen', pic: 'screen', ok: true},
          {id: 'keys', label: 'Keyboard', pic: 'keys'},
          {id: 'sound', label: 'Speakers', pic: 'sound'}
        ]
      },
      intermediate: {
        learned: 'I learned that pressing a key is input.',
        ask: 'You press a key. Is that input or output?',
        hint: 'Pressing a key tells the computer something.',
        choices: [
          {id: 'in', label: 'Input', ok: true},
          {id: 'out', label: 'Output'},
          {id: 'store', label: 'Storage'}
        ]
      },
      senior: {
        learned: 'I learned that RAM forgets when the laptop is switched off.',
        ask: 'When the laptop is switched off, which one forgets?',
        hint: 'Storage is the one that keeps files.',
        choices: [
          {id: 'ram', label: 'RAM', ok: true},
          {id: 'storage', label: 'Storage'},
          {id: 'screen', label: 'The screen'}
        ]
      }
    },
    2: {
      foundation: {
        learned: 'I learned to drag: hold, move, let go.',
        ask: 'How do you drag?',
        hint: 'You keep holding while you move.',
        choices: [
          {id: 'drag', label: 'Hold, move, let go', pic: 'drag', ok: true},
          {id: 'tap', label: 'Tap once', pic: 'tap'},
          {id: 'wave', label: 'Wave at the screen', pic: 'wave'}
        ]
      },
      intermediate: {
        learned: 'I learned that a drag is hold, move, then let go.',
        ask: 'What is a drag?',
        hint: 'The button stays down while the pointer moves.',
        choices: [
          {id: 'drag', label: 'Hold, move, then let go', ok: true},
          {id: 'click', label: 'Click once and stop'},
          {id: 'scroll', label: 'Only scroll the page'}
        ]
      },
      senior: {
        learned: 'I learned that small pointer moves help me land on the right thing.',
        ask: 'Why do small pointer moves help?',
        hint: 'Think about landing on the target.',
        choices: [
          {id: 'land', label: 'They land on the right thing', ok: true},
          {id: 'fast', label: 'They make the laptop faster'},
          {id: 'loud', label: 'They make the speakers louder'}
        ]
      }
    },
    3: {
      foundation: {
        learned: 'I learned that F and J have bumps.',
        ask: 'Which keys have bumps?',
        hint: 'Feel the home keys.',
        choices: [
          {id: 'fj', label: 'F and J', pic: 'fj', ok: true},
          {id: 'space', label: 'Space', pic: 'space'},
          {id: 'enter', label: 'Enter', pic: 'enter'}
        ]
      },
      intermediate: {
        learned: 'I learned that F and J bumps help my fingers find home.',
        ask: 'Why do F and J have bumps?',
        hint: 'The bumps help without looking down.',
        choices: [
          {id: 'home', label: 'So fingers can find home', ok: true},
          {id: 'loud', label: 'So the keys sound louder'},
          {id: 'color', label: 'So the keys look different'}
        ]
      },
      senior: {
        learned: 'I learned to fix one wrong letter with Backspace.',
        ask: 'What rubs out one wrong letter?',
        hint: 'It sits above Enter on many keyboards.',
        choices: [
          {id: 'back', label: 'Backspace', ok: true},
          {id: 'shift', label: 'Shift'},
          {id: 'space', label: 'Space'}
        ]
      }
    },
    4: {
      foundation: {
        learned: 'I learned to hold Shift for a capital letter.',
        ask: 'How do you make a capital letter?',
        hint: 'Hold one key, then tap the letter.',
        choices: [
          {id: 'shift', label: 'Hold Shift', pic: 'shift', ok: true},
          {id: 'space', label: 'Tap Space', pic: 'space'},
          {id: 'mouse', label: 'Click the mouse', pic: 'tap'}
        ]
      },
      intermediate: {
        learned: 'I learned to use Shift for one capital letter.',
        ask: 'When do we use Shift?',
        hint: 'Caps Lock is not the tool for one letter.',
        choices: [
          {id: 'one', label: 'For one capital letter', ok: true},
          {id: 'gap', label: 'To make a gap'},
          {id: 'rub', label: 'To rub out a letter'}
        ]
      },
      senior: {
        learned: 'I learned that careful typing comes before speed.',
        ask: 'What comes first, speed or accuracy?',
        hint: 'Mistakes slow the work down.',
        choices: [
          {id: 'acc', label: 'Accuracy', ok: true},
          {id: 'speed', label: 'Speed'},
          {id: 'sound', label: 'Loud keys'}
        ]
      }
    },
    5: {
      foundation: {
        learned: 'I learned that steps must stay in order.',
        ask: 'What if two steps swap?',
        hint: 'The computer follows the new order.',
        choices: [
          {id: 'wrong', label: 'It can go wrong', pic: 'swap', ok: true},
          {id: 'same', label: 'Nothing changes', pic: 'same'},
          {id: 'off', label: 'The laptop turns off', pic: 'off'}
        ]
      },
      intermediate: {
        learned: 'I learned that a computer follows steps in order.',
        ask: 'Why must the steps stay in order?',
        hint: 'A swap changes what happens next.',
        choices: [
          {id: 'order', label: 'A swap changes the path', ok: true},
          {id: 'color', label: 'The blocks change colour'},
          {id: 'speed', label: 'The laptop gets faster'}
        ]
      },
      senior: {
        learned: 'I learned to check the first step that does not match the plan.',
        ask: 'When a sequence fails, which step do you check first?',
        hint: 'Later steps often fail because an earlier one was wrong.',
        choices: [
          {id: 'first', label: 'The first step that does not match', ok: true},
          {id: 'last', label: 'Only the last step'},
          {id: 'random', label: 'Any step at random'}
        ]
      }
    },
    6: {
      foundation: {
        learned: 'I learned to make a plan before I press Run.',
        ask: 'What do we do before Run?',
        hint: 'Think first, then try the plan.',
        choices: [
          {id: 'plan', label: 'Make a plan', pic: 'plan', ok: true},
          {id: 'rush', label: 'Press Run at once', pic: 'run'},
          {id: 'close', label: 'Close the laptop', pic: 'off'}
        ]
      },
      intermediate: {
        learned: 'I learned that two plans that both work are both algorithms.',
        ask: 'Two plans both reach the goal. Are both algorithms?',
        hint: 'An algorithm is a plan that works.',
        choices: [
          {id: 'yes', label: 'Yes, both are plans that work', ok: true},
          {id: 'no', label: 'No, only the longest plan'},
          {id: 'one', label: 'No, only the first plan I try'}
        ]
      },
      senior: {
        learned: 'I learned that an algorithm is a step-by-step plan that solves a problem.',
        ask: 'What must an algorithm do?',
        hint: 'A list of steps is not enough if it does not solve the problem.',
        choices: [
          {id: 'solve', label: 'Solve the problem, step by step', ok: true},
          {id: 'long', label: 'Use as many steps as possible'},
          {id: 'fast', label: 'Run as fast as possible'}
        ]
      }
    },
    7: {
      foundation: {
        learned: 'I learned that a loop repeats steps.',
        ask: 'What does a loop do?',
        hint: 'It does the same steps again.',
        choices: [
          {id: 'repeat', label: 'Repeats steps', pic: 'loop', ok: true},
          {id: 'stop', label: 'Stops the laptop', pic: 'off'},
          {id: 'hide', label: 'Hides the blocks', pic: 'hide'}
        ]
      },
      intermediate: {
        learned: 'I learned to put repeating steps inside a loop.',
        ask: 'Where do the repeating steps go?',
        hint: 'The loop can only repeat what is inside it.',
        choices: [
          {id: 'in', label: 'Inside the loop', ok: true},
          {id: 'under', label: 'Under the loop, outside it'},
          {id: 'title', label: 'Only in the lesson title'}
        ]
      },
      senior: {
        learned: 'I learned that a loop can say a repeat in fewer steps.',
        ask: 'Why can a loop be better than writing the same steps many times?',
        hint: 'Think about length and fixing mistakes.',
        choices: [
          {id: 'short', label: 'The plan is shorter and easier to fix', ok: true},
          {id: 'random', label: 'The laptop chooses random steps'},
          {id: 'skip', label: 'The plan can skip the goal'}
        ]
      }
    },
    8: {
      foundation: {
        learned: 'I learned to find a bug, fix it, and try again.',
        ask: 'What do we do after we fix a bug?',
        hint: 'We need to see if the fix worked.',
        choices: [
          {id: 'run', label: 'Run it again', pic: 'run', ok: true},
          {id: 'delete', label: 'Delete everything', pic: 'hide'},
          {id: 'close', label: 'Close the laptop', pic: 'off'}
        ]
      },
      intermediate: {
        learned: 'I learned to change one step, then test again.',
        ask: 'Why change only one step at a time?',
        hint: 'Then you can see what that change did.',
        choices: [
          {id: 'see', label: 'So we can see if that fix worked', ok: true},
          {id: 'slow', label: 'So the laptop stays slow'},
          {id: 'hide', label: 'So nobody sees the bug'}
        ]
      },
      senior: {
        learned: 'I learned that a bug is fixed when a new run does what I wanted.',
        ask: 'How do you know a bug is fixed?',
        hint: 'A guess is not enough.',
        choices: [
          {id: 'rerun', label: 'A new run does what I wanted', ok: true},
          {id: 'hope', label: 'I hope it is fixed'},
          {id: 'rename', label: 'I rename the file'}
        ]
      }
    }
  };

  function bandOf(band, grade) {
    if (band === 'senior' || band === 'intermediate' || band === 'foundation') {
      return band;
    }
    var g = Number(grade) || 0;
    if (g >= 7) return 'senior';
    if (g >= 4) return 'intermediate';
    return 'foundation';
  }

  function weekOf(opts) {
    var week = Number(opts && (opts.week || opts.lessonId)) || 0;
    if (!week && opts && typeof opts.lessonId === 'string') {
      var m = /w([1-8])/.exec(opts.lessonId);
      week = m ? Number(m[1]) : 0;
    }
    if (!(week >= 1 && week <= 8)) {
      week = 1;
    }
    return week;
  }

  function keyFor(week) {
    return 'thinkaTakeaway_t1w' + week;
  }

  function walkthrough() {
    try {
      return /[?&]walkthrough=1(?:&|$)/.test(String(root.location && root.location.search || ''));
    } catch (err) {
      return false;
    }
  }

  function done(week) {
    if (walkthrough()) {
      return false;
    }
    try {
      return root.localStorage.getItem(keyFor(week)) === '1';
    } catch (err) {
      return false;
    }
  }

  function mark(week) {
    if (walkthrough()) {
      return;
    }
    try {
      root.localStorage.setItem(keyFor(week), '1');
    } catch (err) {}
  }

  function dataFor(opts) {
    var week = weekOf(opts);
    var session = root.ThinkaClass && ThinkaClass.session;
    var grade = Number((opts && opts.grade) || (session && session.grade) || 0);
    var band = bandOf(opts && opts.band, grade);
    var pack = TAKE[week] || TAKE[1];
    return {week: week, band: band, grade: grade, item: pack[band] || pack.foundation};
  }

  function pic(kind) {
    var art = {
      screen: '<rect x="18" y="16" width="84" height="56" rx="8" fill="#7EC8F8" stroke="#243044" stroke-width="4"/><rect x="50" y="74" width="20" height="10" fill="#243044"/>',
      keys: '<rect x="14" y="34" width="92" height="40" rx="8" fill="#F4E4C8" stroke="#243044" stroke-width="4"/><rect x="24" y="44" width="12" height="10" rx="2" fill="#243044"/><rect x="42" y="44" width="12" height="10" rx="2" fill="#243044"/><rect x="60" y="44" width="12" height="10" rx="2" fill="#243044"/><rect x="78" y="44" width="12" height="10" rx="2" fill="#243044"/>',
      sound: '<path d="M28 44h16l18-14v52L44 68H28z" fill="#F6C445" stroke="#243044" stroke-width="4"/><path d="M78 40c8 8 8 24 0 32" fill="none" stroke="#243044" stroke-width="4"/>',
      drag: '<circle cx="38" cy="58" r="14" fill="#F6C445" stroke="#243044" stroke-width="4"/><path d="M54 58h28" stroke="#243044" stroke-width="6" stroke-linecap="round"/><path d="M74 48l14 10-14 10" fill="none" stroke="#243044" stroke-width="4"/>',
      tap: '<circle cx="60" cy="50" r="16" fill="#F6C445" stroke="#243044" stroke-width="4"/><path d="M60 66v18" stroke="#243044" stroke-width="6" stroke-linecap="round"/>',
      wave: '<path d="M30 70c10-24 20-24 30 0s20 24 30 0" fill="none" stroke="#243044" stroke-width="6"/>',
      fj: '<rect x="22" y="28" width="32" height="44" rx="6" fill="#FFF" stroke="#243044" stroke-width="4"/><rect x="66" y="28" width="32" height="44" rx="6" fill="#FFF" stroke="#243044" stroke-width="4"/><text x="38" y="56" text-anchor="middle" font-size="20" font-weight="800">F</text><text x="82" y="56" text-anchor="middle" font-size="20" font-weight="800">J</text><circle cx="38" cy="66" r="3" fill="#243044"/><circle cx="82" cy="66" r="3" fill="#243044"/>',
      space: '<rect x="16" y="40" width="88" height="24" rx="8" fill="#FFF" stroke="#243044" stroke-width="4"/>',
      enter: '<path d="M78 28v28H36" fill="none" stroke="#243044" stroke-width="6"/><path d="M46 46l-12 10 12 10" fill="none" stroke="#243044" stroke-width="6"/>',
      shift: '<path d="M60 22l28 32H72v28H48V54H32z" fill="#F6C445" stroke="#243044" stroke-width="4"/>',
      swap: '<path d="M28 40h40M60 28l16 12-16 12" fill="none" stroke="#243044" stroke-width="5"/><path d="M92 72H52M64 60L48 72l16 12" fill="none" stroke="#243044" stroke-width="5"/>',
      same: '<rect x="28" y="28" width="24" height="24" rx="4" fill="#7EC8F8" stroke="#243044" stroke-width="3"/><rect x="68" y="28" width="24" height="24" rx="4" fill="#7EC8F8" stroke="#243044" stroke-width="3"/><rect x="28" y="64" width="24" height="24" rx="4" fill="#7EC8F8" stroke="#243044" stroke-width="3"/><rect x="68" y="64" width="24" height="24" rx="4" fill="#7EC8F8" stroke="#243044" stroke-width="3"/>',
      off: '<rect x="24" y="22" width="72" height="50" rx="8" fill="#D9D3C7" stroke="#243044" stroke-width="4"/><path d="M40 86h40" stroke="#243044" stroke-width="4"/>',
      plan: '<rect x="30" y="18" width="60" height="76" rx="6" fill="#FFF" stroke="#243044" stroke-width="4"/><path d="M42 38h36M42 54h36M42 70h24" stroke="#243044" stroke-width="4"/>',
      run: '<circle cx="60" cy="56" r="28" fill="#7ED67A" stroke="#243044" stroke-width="4"/><path d="M52 42l22 14-22 14z" fill="#243044"/>',
      loop: '<path d="M78 40a24 24 0 1 0 4 28" fill="none" stroke="#243044" stroke-width="6"/><path d="M70 28l16 8-14 12" fill="#243044"/>',
      hide: '<rect x="26" y="30" width="68" height="48" rx="8" fill="#E8E0D2" stroke="#243044" stroke-width="4"/><path d="M30 78L90 26" stroke="#C8323F" stroke-width="6"/>'
    };
    return '<svg class="tk-take-pic" viewBox="0 0 120 100" aria-hidden="true">' + (art[kind] || art.plan) + '</svg>';
  }

  function host() {
    var el = root.document.getElementById('thinkaTakeaway');
    if (el) {
      return el;
    }
    el = root.document.createElement('div');
    el.id = 'thinkaTakeaway';
    el.className = 'tk-take';
    el.hidden = true;
    root.document.body.appendChild(el);
    return el;
  }

  function show(opts, next) {
    var info = dataFor(opts || {});
    var item = info.item;
    var young = info.band === 'foundation';
    var el = host();
    var picked = '';
    var tries = 0;
    el.hidden = false;
    root.document.body.classList.add('is-takeaway');
    el.setAttribute('data-week', String(info.week));
    el.setAttribute('data-band', info.band);
    el.innerHTML =
        '<div class="tk-take-scene" aria-hidden="true">' +
          '<span class="tk-take-sun"></span><span class="tk-take-hill"></span>' +
          '<span class="tk-take-star tk-take-star-a"></span><span class="tk-take-star tk-take-star-b"></span>' +
        '</div>' +
        '<div class="tk-take-card" role="dialog" aria-labelledby="tkTakeAsk">' +
          '<div class="tk-take-bot" id="tkTakeBot"></div>' +
          '<p class="tk-take-kicker">Week ' + info.week + '</p>' +
          '<h2 id="tkTakeLearned" hidden></h2>' +
          '<p class="tk-take-ask" id="tkTakeAsk">' + item.ask + '</p>' +
          '<div class="tk-take-choices' + (young ? ' is-young' : '') + '" id="tkTakeChoices" role="group" aria-label="Answers"></div>' +
          '<p class="tk-take-hint" id="tkTakeHint" role="status"></p>' +
        '</div>';
    if (root.ThinkaBot) {
      ThinkaBot.mount(root.document.getElementById('tkTakeBot'), {id: 'tkTakeBotSvg', pose: 'proud'});
    }
    if (root.ThinkaLessonWho && ThinkaLessonWho.paint) {
      ThinkaLessonWho.paint();
    }
    var box = root.document.getElementById('tkTakeChoices');
    item.choices.forEach(function(choice) {
      var btn = root.document.createElement('button');
      btn.type = 'button';
      btn.className = 'tk-take-choice';
      btn.setAttribute('data-answer', choice.id);
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = (young ? pic(choice.pic) : '') + '<b>' + choice.label + '</b>';
      btn.onclick = function() {
        var hint = root.document.getElementById('tkTakeHint');
        Array.prototype.forEach.call(box.children, function(other) {
          other.classList.remove('is-picked', 'is-wrong');
          other.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('is-picked');
        btn.setAttribute('aria-pressed', 'true');
        picked = choice.id;
        tries++;
        if (choice.ok) {
          var learned = root.document.getElementById('tkTakeLearned');
          btn.classList.add('is-right');
          if (learned) {
            learned.hidden = false;
            learned.textContent = item.learned;
          }
          hint.textContent = young ? 'Yes!' : ('Yes. ' + (item.why || 'That is the idea from today.'));
          mark(info.week);
          if (root.ThinkaSfx) {
            ThinkaSfx.play('success');
          }
          root.setTimeout(function() {
            el.hidden = true;
            el.innerHTML = '';
            root.document.body.classList.remove('is-takeaway');
            if (typeof next === 'function') {
              next();
            }
          }, opts && opts.fast ? 80 : 1600);
          return;
        }
        btn.classList.add('is-wrong');
        hint.textContent = item.hint;
        if (root.ThinkaSfx) {
          ThinkaSfx.play('tap');
        }
      };
      box.appendChild(btn);
    });
    return {week: info.week, band: info.band, ask: item.ask, learned: item.learned};
  }

  function wrapBonus() {
    var bonus = root.ThinkaBonus;
    if (!bonus || typeof bonus.offerKeepGoing !== 'function' || bonus._takeawayWrapped) {
      return;
    }
    var orig = bonus.offerKeepGoing;
    bonus.offerKeepGoing = function(opts) {
      opts = opts || {};
      var week = weekOf(opts);
      if (done(week) || !TAKE[week]) {
        return orig(opts);
      }
      show(opts, function() {
        orig(opts);
      });
    };
    bonus._takeawayWrapped = true;
  }

  wrapBonus();

  function pass() {
    var el = root.document && root.document.getElementById('thinkaTakeaway');
    var week;
    var info;
    var right;
    if (!el || el.hidden) {
      return false;
    }
    week = Number(el.getAttribute('data-week')) || 1;
    info = dataFor({
      week: week,
      band: el.getAttribute('data-band') || 'foundation'
    });
    right = (info.item.choices.filter(function(c) { return c.ok; })[0] || {}).id;
    if (!right) {
      return false;
    }
    var btn = el.querySelector('.tk-take-choice[data-answer="' + right + '"]');
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }

  root.ThinkaTakeaway = {
    show: show,
    dataFor: dataFor,
    done: done,
    keyFor: keyFor,
    pass: pass,
    TAKE: TAKE
  };
})(typeof window !== 'undefined' ? window : globalThis);
