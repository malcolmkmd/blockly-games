/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Teacher lesson guide for the Teacher Dashboard (live.html).
 * Today's lesson is the centre of Today's Class: the goal, what to teach,
 * the lines to say, what to watch for, and a wrap-up check with the
 * expected answer. Each Term 1 week has a guide for Grades 1–3, 4–6 and
 * 7–9. Plain words a Teacher can read straight off the screen.
 *
 *   ThinkaTeachGuide.forWeek(n, band) → full guide for that week and band
 *   band is 'foundation' | 'intermediate' | 'senior'
 */
(function(root) {
  var BANDS = ['foundation', 'intermediate', 'senior'];
  var BAND_LABEL = {
    foundation: 'Grades 1–3',
    intermediate: 'Grades 4–6',
    senior: 'Grades 7–9'
  };

  function bandOf(value) {
    var name = String(value || '');
    if (BANDS.indexOf(name) !== -1) {
      return name;
    }
    var grade = Number(value);
    if (grade >= 7) {
      return 'senior';
    }
    if (grade >= 4) {
      return 'intermediate';
    }
    return 'foundation';
  }

  var GUIDE = {
    1: {
      title: 'Knowing Your Computer',
      goal: 'Look after a laptop and name the parts we use today.',
      flow: [
        {min: '2 min', text: 'Teach from this guide. Laptops stay closed.'},
        {min: '5 min', text: 'Open Activity. Care, parts, then a short check.'},
        {min: '10 min', text: 'Practise: Fix-it Shop or Fix-it Bench.'},
        {min: '3 min', text: 'Ask the wrap-up check.'}
      ],
      bands: {
        foundation: {
          goal: 'Look after a laptop, and know the screen, keyboard and trackpad.',
          teach: [
            'Clean, dry hands. No food or drinks by the laptop.',
            'Carry it with two hands. Press keys gently.',
            'The screen shows, the keyboard types, the trackpad moves the arrow.'
          ],
          say: [
            '“Today we look after our laptops, then we learn what each part does.”',
            '“Show me clean hands. Now show me two hands, like you are carrying a laptop.”',
            '“Point to the screen. Point to the keyboard. Point to the trackpad.”'
          ],
          watch: [
            'A laptop carried or closed with one hand.',
            'Food, drink, or wet hands near a laptop.',
            'A child who cannot find their name to sign in.'
          ],
          wrap: {
            q: 'Which part shows the pictures?',
            a: 'The screen.'
          },
          stuck: [
            'Ask the child to wash and dry their hands, then try the tap again.',
            'Point to the laptop part with them: screen, keyboard, then trackpad.',
            'If sign-in is hard, help them find their name, then step back.'
          ]
        },
        intermediate: {
          goal: 'Look after a laptop. Then follow a message: input, the computer works, then output.',
          teach: [
            'Care first: clean hands, two hands to carry, gentle keys.',
            'Input is what we tell the computer. The keyboard and trackpad are input.',
            'The computer works on it. Output is what we see or hear, like the screen or speakers.'
          ],
          say: [
            '“Today we look after the laptop, then we follow a message: in, work, out.”',
            '“When you press a key, is that input or output?”',
            '“When a picture appears, is that input or output?”'
          ],
          watch: [
            'Mixing up input and output.',
            'Rushing the Fix-it Bench without reading the job.',
            'A laptop closed with one hand.'
          ],
          wrap: {
            q: 'You press a key. Is that input or output?',
            a: 'Input. The letter on the screen is output.'
          },
          stuck: [
            'Ask: did this tell the computer something, or show an answer?',
            'Have them press one key and watch the screen together.',
            'On the Fix-it Bench, read the job with them before they pick a part.'
          ]
        },
        senior: {
          goal: 'Name the main parts inside a laptop and what each one does.',
          teach: [
            'CPU: the chip that does the work.',
            'RAM: fast memory for what is open now. It clears when the laptop is off.',
            'Storage: keeps files when the laptop is off. Input and output still apply.'
          ],
          say: [
            '“Today we look inside: the chip that works, the memory for now, and the storage that keeps files.”',
            '“If I switch the laptop off, which one forgets what was open: RAM or storage?”',
            '“Where does your saved story stay?”'
          ],
          watch: [
            'Calling RAM and storage the same thing.',
            'Guessing spec words without reading the job.',
            'Skipping laptop care because today’s lesson is about the parts inside.'
          ],
          wrap: {
            q: 'When you switch the laptop off, which one forgets: RAM or storage?',
            a: 'RAM forgets. Storage keeps the files.'
          },
          stuck: [
            'Ask what is open right now, and what must still be there tomorrow.',
            'RAM is for now. Storage is for files that stay.',
            'Keep laptop care in the lesson, even when the talk is about parts inside.'
          ]
        }
      }
    },
    2: {
      title: 'Mouse and Trackpad',
      goal: 'Move the arrow, click, and drag with small, careful moves.',
      flow: [
        {min: '2 min', text: 'Teach move, click and drag.'},
        {min: '5 min', text: 'Open Activity. Practise the pointer.'},
        {min: '10 min', text: 'Play the mouse games for this grade.'},
        {min: '3 min', text: 'Ask the wrap-up check.'}
      ],
      bands: {
        foundation: {
          goal: 'Move the arrow, click once, and drag: hold, move, let go.',
          teach: [
            'Slide a finger to move the arrow. Small moves are best.',
            'Click once to pick.',
            'Drag: hold, move, then let go.'
          ],
          say: [
            '“The arrow is like your finger on the screen.”',
            '“Watch: I slide, I click, I hold and drag.”',
            '“If the arrow jumps, slow your finger down.”'
          ],
          watch: [
            'A finger lifting in the middle of a drag.',
            'Clicking before the pointer is on the target.',
            'Big, jumpy moves.'
          ],
          wrap: {
            q: 'How do you drag?',
            a: 'Hold, move, then let go.'
          }
        },
        intermediate: {
          goal: 'Move, click, drag, and use a second click or a right-click when the task asks.',
          teach: [
            'Small moves, one click to pick, drag to move a thing.',
            'Two quick clicks open some things.',
            'A right-click opens a short menu. Scroll to see more.'
          ],
          say: [
            '“Today the arrow has more jobs: click, drag, and sometimes a second click.”',
            '“Show me a drag without lifting your finger too soon.”',
            '“When would you scroll?”'
          ],
          watch: [
            'A drag that stops because the finger lifted.',
            'Clicking the wrong button.',
            'Rushing past the target.'
          ],
          wrap: {
            q: 'What is a drag?',
            a: 'Hold the button, move, then let go.'
          }
        },
        senior: {
          goal: 'Use the pointer with care: click, drag, select, and scroll.',
          teach: [
            'The pointer is exact. Land on the thing, then click.',
            'Drag to move or select. Scroll to see more of a page.',
            'Slow, accurate moves beat fast misses.'
          ],
          say: [
            '“Today we treat the pointer like a tool: land, click, drag, scroll.”',
            '“Why do small moves help?”',
            '“What goes wrong if you lift too soon in a drag?”'
          ],
          watch: [
            'Selecting the wrong item by rushing.',
            'A drag that drops early.',
            'Ignoring scroll when the task is off screen.'
          ],
          wrap: {
            q: 'Why do small pointer moves help?',
            a: 'They land on the right thing, so the click or drag works.'
          }
        }
      }
    },
    3: {
      title: 'Your Keyboard',
      goal: 'Find letter keys, Space, Backspace, and the bumps on F and J.',
      flow: [
        {min: '2 min', text: 'Teach keys, Space, Backspace, F and J.'},
        {min: '5 min', text: 'Open Activity. Find the keys.'},
        {min: '10 min', text: 'Hunt keys, then type.'},
        {min: '3 min', text: 'Ask the wrap-up check.'}
      ],
      bands: {
        foundation: {
          goal: 'Find letter keys, Space, Backspace, and the bumps on F and J.',
          teach: [
            'Letter keys type letters. Space makes a gap.',
            'Backspace rubs out a mistake.',
            'F and J have little bumps so fingers can find home.'
          ],
          say: [
            '“Every key has a job.”',
            '“Find the first letter of your name. Now find Space.”',
            '“Close your eyes and feel the bumps on F and J.”'
          ],
          watch: [
            'Eyes stuck on the keyboard.',
            'One finger hunting every letter.',
            'A child who cannot find Backspace after a mistake.'
          ],
          wrap: {
            q: 'Which keys have bumps?',
            a: 'F and J.'
          }
        },
        intermediate: {
          goal: 'Use letter keys, Space, Enter, Backspace, and rest on F and J.',
          teach: [
            'Home is F and J. The bumps help you find them without looking.',
            'Space makes a gap. Enter starts a new line. Backspace rubs out.',
            'Sit tall. Try to look at the screen, not your hands.'
          ],
          say: [
            '“Today we find home on F and J, then we type with a job for each key.”',
            '“What does Backspace do?”',
            '“Why are the letters not in A B C order?”'
          ],
          watch: [
            'Looking down the whole time.',
            'Using Caps Lock for one capital letter.',
            'Slouching or wrists bent up.'
          ],
          wrap: {
            q: 'Why do F and J have bumps?',
            a: 'So your fingers can find home without looking.'
          }
        },
        senior: {
          goal: 'Find keys quickly, fix mistakes, and keep a steady home position.',
          teach: [
            'Home row starts at F and J.',
            'Backspace fixes one mistake. Do not start the word again unless you must.',
            'Accuracy first. Speed comes after the keys feel familiar.'
          ],
          say: [
            '“Today we make the keyboard feel familiar: home, type, fix, keep going.”',
            '“If you type the wrong letter, what do you press?”',
            '“Is it better to rush, or to hit the right key?”'
          ],
          watch: [
            'Restarting a whole word after one mistake.',
            'Looking down for every letter.',
            'Speed that causes a string of errors.'
          ],
          wrap: {
            q: 'What should you press to rub out one wrong letter?',
            a: 'Backspace.'
          }
        }
      }
    },
    4: {
      title: 'Typing Words',
      goal: 'Type real words carefully, with a capital letter when it is needed.',
      flow: [
        {min: '2 min', text: 'Teach Shift and careful typing.'},
        {min: '5 min', text: 'Open Activity. Type a short word.'},
        {min: '10 min', text: 'Type in the lesson game.'},
        {min: '3 min', text: 'Ask the wrap-up check.'}
      ],
      bands: {
        foundation: {
          goal: 'Type a short word, and use Shift for a capital letter.',
          teach: [
            'Hold Shift, tap the letter, then let Shift go. That makes a capital.',
            'Names start with a capital letter.',
            'Careful beats fast. A mistake slows us down.'
          ],
          say: [
            '“Today we type real words.”',
            '“Watch: hold Shift, tap A, let go. That is a capital A.”',
            '“Is it better to type fast, or carefully?”'
          ],
          watch: [
            'Caps Lock left on.',
            'Rushing and missing letters.',
            'A name typed with a small first letter.'
          ],
          wrap: {
            q: 'How do you make a capital letter?',
            a: 'Hold Shift and tap the letter.'
          }
        },
        intermediate: {
          goal: 'Type words carefully, use Shift for capitals, and keep eyes on the screen.',
          teach: [
            'Shift makes one capital. Caps Lock is not the tool for one letter.',
            'A sentence starts with a capital and ends with a full stop.',
            'Look at the screen. Fix a mistake with Backspace.'
          ],
          say: [
            '“Today we type names and short sentences, carefully first.”',
            '“Which words always start with a capital letter?”',
            '“If Caps Lock is on, what happens to every letter?”'
          ],
          watch: [
            'Caps Lock left on.',
            'Speed over accuracy.',
            'Eyes on the keys instead of the screen.'
          ],
          wrap: {
            q: 'When do we use Shift?',
            a: 'When we need one capital letter.'
          }
        },
        senior: {
          goal: 'Type accurately, use Shift and simple editing keys, then try a little more speed.',
          teach: [
            'Accuracy first, then speed.',
            'Shift for one capital. Backspace to fix. Enter when the task asks for a new line.',
            'Read the word on the screen before you type it.'
          ],
          say: [
            '“Today we type with care, then we see if we can go a little faster without new mistakes.”',
            '“What should you do before you chase speed?”',
            '“How do you fix one wrong letter?”'
          ],
          watch: [
            'Speed that drops accuracy.',
            'Caps Lock instead of Shift.',
            'Skipping a check of the typed word.'
          ],
          wrap: {
            q: 'What comes first, speed or accuracy?',
            a: 'Accuracy. Careful typing comes first.'
          }
        }
      }
    },
    5: {
      title: 'Sequencing: steps in order',
      goal: 'Put steps in the right order, because a computer follows them one by one.',
      flow: [
        {min: '2 min', text: 'Teach that order matters.'},
        {min: '5 min', text: 'Open Activity. Place the steps.'},
        {min: '10 min', text: 'Run a trail or build a path.'},
        {min: '3 min', text: 'Ask the wrap-up check.'}
      ],
      bands: {
        foundation: {
          goal: 'Put steps in order. If the order is wrong, the result is wrong.',
          teach: [
            'A sequence is steps in the right order.',
            'The computer does one step, then the next.',
            'If the order is wrong, swap two steps and try again.'
          ],
          say: [
            '“Today we put steps in order, like socks then shoes.”',
            '“What happens if we put shoes on first?”',
            '“Point to the first step, then the next.”'
          ],
          watch: [
            'Pressing Run before every step is placed.',
            'Guessing the order without pointing.',
            'Changing every step when only one is wrong.'
          ],
          wrap: {
            q: 'What happens if two steps swap places?',
            a: 'The computer does them in the new order, so the result can go wrong.'
          }
        },
        intermediate: {
          goal: 'Build a path as a sequence of steps, then run it and fix the order.',
          teach: [
            'Order matters. The same steps in a new order make a new path.',
            'Place every step, point along them, then run.',
            'A turn changes facing. A move goes forward.'
          ],
          say: [
            '“Today we write a path as steps in order.”',
            '“Show me your plan with your finger before you press Run.”',
            '“If it goes the wrong way, which step was first wrong?”'
          ],
          watch: [
            'Running before the path is complete.',
            'Mixing up turn and move.',
            'Adding extra steps instead of fixing the order.'
          ],
          wrap: {
            q: 'Why must the steps stay in order?',
            a: 'The computer follows them one by one, so a swap changes the path.'
          }
        },
        senior: {
          goal: 'Write a clear sequence, run it, and repair the first step that goes wrong.',
          teach: [
            'A sequence is an ordered list of steps.',
            'Read the steps from top to bottom before you run.',
            'Find the first wrong step. Fix that one, then run again.'
          ],
          say: [
            '“Today we treat a path as a sequence: order first, then Run.”',
            '“Where do you look first when the path fails?”',
            '“Why is the first wrong step more useful than the last?”'
          ],
          watch: [
            'Editing later steps while the first error is still there.',
            'Running without reading the sequence.',
            'A turn used as if it were a move.'
          ],
          wrap: {
            q: 'When a sequence fails, which step do you check first?',
            a: 'The first step that does not match the plan.'
          }
        }
      }
    },
    6: {
      title: 'Algorithms: step-by-step plans',
      goal: 'Make a plan that solves the problem, then run it.',
      flow: [
        {min: '2 min', text: 'Teach plan first, then run.'},
        {min: '5 min', text: 'Open Activity. Plan, then run.'},
        {min: '10 min', text: 'Build and test a plan.'},
        {min: '3 min', text: 'Ask the wrap-up check.'}
      ],
      bands: {
        foundation: {
          goal: 'Plan the steps first, then run them. A shorter plan can still work.',
          teach: [
            'An algorithm is a plan that solves a problem, like a recipe.',
            'Plan first. Then run and watch every step.',
            'If two plans both work, the shorter one is often better.'
          ],
          say: [
            '“Today we make a plan before we press Run.”',
            '“What are the steps to brush your teeth?”',
            '“Show me your plan with your finger first.”'
          ],
          watch: [
            'Guess and Run, again and again.',
            'A plan that skips a needed step.',
            'Adding extra steps after the goal is already reached.'
          ],
          wrap: {
            q: 'What do we do before we press Run?',
            a: 'We make a plan.'
          }
        },
        intermediate: {
          goal: 'Write a plan that works, test it, and prefer a plan with fewer steps.',
          teach: [
            'An algorithm is a step-by-step plan that solves a problem.',
            'Plan, run, watch, then improve.',
            'Two plans can both work. Compare them.'
          ],
          say: [
            '“Today a plan is only done when it works, not when it looks busy.”',
            '“Is there more than one way to reach the goal?”',
            '“Which plan uses fewer steps?”'
          ],
          watch: [
            'Guess-and-run loops.',
            'A plan that works once by luck, then fails.',
            'Ignoring a shorter plan that also works.'
          ],
          wrap: {
            q: 'Two plans both reach the goal. Are both algorithms?',
            a: 'Yes. Both are plans that work. We can still pick the shorter one.'
          }
        },
        senior: {
          goal: 'Design a plan, test it, and compare two working plans by the steps they use.',
          teach: [
            'Break the goal into smaller steps.',
            'A plan must work every time, not only once.',
            'Compare working plans by clarity and by the number of steps.'
          ],
          say: [
            '“Today we write a plan, test it, then ask if a clearer or shorter plan also works.”',
            '“What makes a plan an algorithm?”',
            '“If two plans work, how do we choose?”'
          ],
          watch: [
            'A plan that is not tested.',
            'Changing several steps at once, so the result is hard to read.',
            'Choosing a longer plan without a reason.'
          ],
          wrap: {
            q: 'What must an algorithm do?',
            a: 'It must be a step-by-step plan that solves the problem.'
          }
        }
      }
    },
    7: {
      title: 'Loops: do it again',
      goal: 'Spot a repeating pattern and use a loop so we do not write the same step again and again.',
      flow: [
        {min: '2 min', text: 'Teach repeats and loops.'},
        {min: '5 min', text: 'Open Activity. Fold a repeat.'},
        {min: '10 min', text: 'Use a loop on the trail.'},
        {min: '3 min', text: 'Ask the wrap-up check.'}
      ],
      bands: {
        foundation: {
          goal: 'See a pattern that repeats, and use a loop to do it again.',
          teach: [
            'Look for the part that repeats.',
            'A loop repeats those steps for us.',
            'Count how many times.'
          ],
          say: [
            '“Today we find the part that happens again and again.”',
            '“Clap, clap, clap. What repeated?”',
            '“A loop says the repeat once, then how many times.”'
          ],
          watch: [
            'Writing the same step many times instead of using a loop.',
            'A loop with the wrong count.',
            'Steps left outside the loop that should be inside.'
          ],
          wrap: {
            q: 'What does a loop do?',
            a: 'It repeats steps for us.'
          }
        },
        intermediate: {
          goal: 'Put the repeating steps inside a loop, and set the count on purpose.',
          teach: [
            'Find where the pattern starts again.',
            'The repeated steps go inside the loop, not under it.',
            'Count first, then set how many times.'
          ],
          say: [
            '“Today we fold repeats into a loop.”',
            '“Which steps go inside the loop?”',
            '“Count the repeats before you guess the number.”'
          ],
          watch: [
            'Moves placed under the repeat block instead of inside it.',
            'Nudging the count up and down until it happens to work.',
            'Counting squares instead of steps.'
          ],
          wrap: {
            q: 'Where do the repeating steps go?',
            a: 'Inside the loop.'
          }
        },
        senior: {
          goal: 'Use a loop for a counted repeat, and keep the loop body exact.',
          teach: [
            'A counted loop repeats a block of steps a set number of times.',
            'The body of the loop is the part that repeats.',
            'A wrong count, or a step left outside, breaks the pattern.'
          ],
          say: [
            '“Today a loop is a shorter way to say a counted repeat.”',
            '“What belongs inside the loop?”',
            '“If the count is one too small, what happens?”'
          ],
          watch: [
            'An off-by-one count.',
            'A needed step left outside the loop.',
            'Unrolling the loop back into many copies.'
          ],
          wrap: {
            q: 'Why can a loop be better than writing the same steps eight times?',
            a: 'It says the repeat once, so the plan is shorter and easier to fix.'
          }
        }
      }
    },
    8: {
      title: 'Debugging: find and fix bugs',
      goal: 'Watch the steps, find the one mistake, fix that step, then run again.',
      flow: [
        {min: '2 min', text: 'Teach: find the bug, fix one step.'},
        {min: '5 min', text: 'Open Activity. Spot and fix.'},
        {min: '10 min', text: 'Checkpoint, one fix at a time.'},
        {min: '3 min', text: 'Ask the wrap-up check.'}
      ],
      bands: {
        foundation: {
          goal: 'A bug is a mistake in the steps. Find it, fix it, try again.',
          teach: [
            'Watch it run. See where it goes wrong.',
            'Find the one wrong step.',
            'Fix that step, then run again. Bugs are normal.'
          ],
          say: [
            '“Today we are bug finders. A bug is a mistake in the steps.”',
            '“Watch first. Then point to the step that went wrong.”',
            '“Fix one thing, then try again.”'
          ],
          watch: [
            'Deleting everything and starting over.',
            'Changing several steps at once.',
            'A child who feels stuck. Say: bugs are normal.'
          ],
          wrap: {
            q: 'What do we do after we fix a bug?',
            a: 'We run it again.'
          }
        },
        intermediate: {
          goal: 'Predict where a plan stops, find the bug, change one thing, and test again.',
          teach: [
            'Watch the run. Name the first place it goes wrong.',
            'Change one step.',
            'Run again to check the fix.'
          ],
          say: [
            '“Today we predict, run, and fix one bug at a time.”',
            '“Where do you think it will stop?”',
            '“One change, then Run.”'
          ],
          watch: [
            'Many changes at once.',
            'Skipping the re-run after a fix.',
            'Guessing without watching the run.'
          ],
          wrap: {
            q: 'Why do we change only one step at a time?',
            a: 'Then we can see whether that fix worked.'
          }
        },
        senior: {
          goal: 'Trace a failing plan, isolate the bug, fix it, and prove the fix with another run.',
          teach: [
            'Predict the stop point before Run.',
            'The bug is the first step that does not match the goal.',
            'Fix, run, and only then move on. A second bug can wait.'
          ],
          say: [
            '“Today we debug like programmers: predict, run, isolate, fix, test.”',
            '“Why predict before Run?”',
            '“How do you know the bug is gone?”'
          ],
          watch: [
            'Fixing a later symptom while the first bug remains.',
            'No re-test after the change.',
            'Frustration. Bugs are normal; one change at a time.'
          ],
          wrap: {
            q: 'How do you know a bug is fixed?',
            a: 'You run the plan again and it does what you wanted.'
          }
        }
      }
    }
  };

  function copyList(list) {
    return (list || []).map(function(item) {
      return item;
    });
  }

  function forWeek(week, band) {
    var n = Math.max(1, Math.min(8, Number(week) || 1));
    var g = GUIDE[n];
    var key = bandOf(band);
    var b = g.bands[key] || g.bands.foundation;
    var teach = copyList(b.teach);
    var say = copyList(b.say);
    return {
      week: n,
      band: key,
      bandLabel: BAND_LABEL[key],
      title: g.title,
      goal: b.goal || g.goal,
      weekGoal: g.goal,
      flow: (g.flow || []).map(function(step) {
        return {min: step.min, text: step.text};
      }),
      teach: teach,
      say: say,
      watch: copyList(b.watch),
      wrap: {q: b.wrap.q, a: b.wrap.a},
      stuck: copyList(b.stuck && b.stuck.length ? b.stuck : [
        'Sit beside the child and ask them to point to the thing on the screen.',
        'Read the question with them, then let them try once more.',
        'If they are still stuck, show the first step only, then let them finish.'
      ]),
      help: b.help || 'Stay calm. One small hint is enough, then let the child try again.',
      // Older dashboard fields, kept so a cached page still has words to show.
      story: b.goal || g.goal,
      points: teach.map(function(text, i) {
        return {icon: String(i + 1), text: text};
      }),
      ask: [b.wrap.q]
    };
  }

  root.ThinkaTeachGuide = {
    forWeek: forWeek,
    bandOf: bandOf,
    bandLabel: function(band) {
      return BAND_LABEL[bandOf(band)];
    },
    BANDS: BANDS.slice(),
    WEEKS: 8
  };
})(typeof window !== 'undefined' ? window : globalThis);
