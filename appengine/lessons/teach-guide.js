/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Teacher lesson guide for the Teacher Dashboard (live.html).
 * Each Term 1 week has a guide for Grades 1–3, 4–6 and 7–9.
 * The run sheet is four stages: Teach (2 min), Activity (5), Practice (10),
 * Wrap-up (3). Each stage has short spoken lines, what to show, what the
 * children do, and a correct response. Watch-for and stuck help sit with
 * that stage.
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
  var STAGE_IDS = ['teach', 'activity', 'practice', 'wrap'];
  var STAGE_META = {
    teach: {id: 'teach', part: 'hook', label: 'Teach', minutes: 2},
    activity: {id: 'activity', part: 'explainer', label: 'Activity', minutes: 5},
    practice: {id: 'practice', part: 'exercise', label: 'Practice', minutes: 10},
    wrap: {id: 'wrap', part: 'share', label: 'Wrap-up', minutes: 3}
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

  function stage(say, show, children, correct, watch, stuck) {
    return {
      say: say,
      show: show,
      children: children,
      correct: correct,
      watch: watch,
      stuck: stuck
    };
  }

  var GUIDE = {
    1: {
      title: 'Knowing Your Computer',
      goal: 'Look after a laptop and name the parts we use today.',
      flow: [
        {min: '2 min', text: 'Teach. Laptops stay closed.'},
        {min: '5 min', text: 'Open Activity. Care, then parts.'},
        {min: '10 min', text: 'Practice: Fix-it Shop or Fix-it Bench.'},
        {min: '3 min', text: 'Ask the wrap-up question.'}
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
          wrap: {q: 'Which part shows the pictures?', a: 'The screen.'},
          stuck: [
            'Ask the child to wash and dry their hands, then try the tap again.',
            'Point to the laptop part with them: screen, keyboard, then trackpad.',
            'If sign-in is hard, help them find their name, then step back.'
          ],
          stages: {
            teach: stage(
              ['“Today we look after our laptops, then we learn what each part does.”',
                '“Point to the screen. Point to the keyboard. Point to the trackpad.”'],
              'Keep laptops closed. Show clean hands, two-hand carry, then point to each part.',
              'They watch, copy the care moves, and point with you.',
              'They point to the screen, the keyboard and the trackpad.',
              ['A laptop carried with one hand.', 'Food, drink, or wet hands near a laptop.'],
              ['Show the care move again, slowly.', 'Point to the part with them.']
            ),
            activity: stage(
              ['“Open your laptops. Tap the care card, then tap the part.”'],
              'Walk the room. Care first, then one part at a time.',
              'They tap one care idea, then one computer part.',
              'They tap the named part: screen, keyboard or trackpad.',
              ['Tapping before they look.', 'A child who cannot find their name.'],
              ['Ask them to point first, then tap.', 'Help them find their name, then step back.']
            ),
            practice: stage(
              ['“You are a fixer. Read the job, then pick the part that helps.”'],
              'Stay near a child who rushes.',
              'They fix one laptop job at a time.',
              'They pick the part that matches the job.',
              ['Guessing without looking at the job.', 'Closing a laptop with one hand.'],
              ['Read the job with them.', 'Ask: which part does this job?']
            ),
            wrap: stage(
              ['“Eyes up. Which part shows the pictures?”'],
              'Ask the class. Wait. Then reveal the answer.',
              'They answer together, then listen.',
              'The screen.',
              ['Calling out before they think.', 'Naming the keyboard.'],
              ['Point to a laptop screen and ask again.']
            )
          }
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
          wrap: {q: 'You press a key. Is that input or output?', a: 'Input. The letter on the screen is output.'},
          stuck: [
            'Ask: did this tell the computer something, or show an answer?',
            'Have them press one key and watch the screen together.',
            'On the Fix-it Bench, read the job with them before they pick a part.'
          ],
          stages: {
            teach: stage(
              ['“Today we look after the laptop, then we follow a message: in, work, out.”',
                '“When you press a key, is that input or output?”'],
              'Show a key press, then the letter on the screen.',
              'They answer input or output with you.',
              'A key press is input. The letter on the screen is output.',
              ['Mixing up input and output.', 'A laptop closed with one hand.'],
              ['Ask: did this tell the computer something, or show an answer?']
            ),
            activity: stage(
              ['“Open your laptops. Follow the message: input, work, then output.”'],
              'Watch for children who skip the care cards.',
              'They tap the parts, then follow input and output.',
              'They can say which step is input and which is output.',
              ['Rushing past the care cards.', 'Guessing input and output.'],
              ['Press one key with them and watch the screen.']
            ),
            practice: stage(
              ['“Read the job on the Fix-it Bench. Then pick the part.”'],
              'Stop a child who picks before reading.',
              'They test the broken part, then choose a fix.',
              'They name the broken part and the fix that matches.',
              ['Rushing the Fix-it Bench without reading the job.'],
              ['Read the job with them before they pick a part.']
            ),
            wrap: stage(
              ['“Eyes up. You press a key. Is that input or output?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer, then listen to why.',
              'Input. The letter on the screen is output.',
              ['Saying output because they saw a letter.'],
              ['Ask: did the key tell the computer something?']
            )
          }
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
          wrap: {q: 'When you switch the laptop off, which one forgets: RAM or storage?', a: 'RAM forgets. Storage keeps the files.'},
          stuck: [
            'Ask what is open right now, and what must still be there tomorrow.',
            'RAM is for now. Storage is for files that stay.',
            'Keep laptop care in the lesson, even when the talk is about parts inside.'
          ],
          stages: {
            teach: stage(
              ['“Today we look inside: the chip that works, the memory for now, and the storage that keeps files.”',
                '“If I switch the laptop off, which one forgets: RAM or storage?”'],
              'Name CPU, RAM and storage. Keep laptop care in the talk.',
              'They listen and answer RAM or storage.',
              'RAM forgets. Storage keeps the files.',
              ['Calling RAM and storage the same thing.', 'Skipping laptop care.'],
              ['Ask what is open now, and what must still be there tomorrow.']
            ),
            activity: stage(
              ['“Open your laptops. Find the parts, then follow input, CPU, RAM, storage and output.”'],
              'Watch for guessed spec words.',
              'They tap each part and read what it does.',
              'They can say RAM is for now and storage keeps files.',
              ['Guessing spec words without reading.'],
              ['RAM is for now. Storage is for files that stay.']
            ),
            practice: stage(
              ['“Read the job. Test the broken part. Then pick the fix.”'],
              'Stop a child who changes parts without testing.',
              'They work the Fix-it Bench jobs, one at a time.',
              'They name the fault and the matching fix.',
              ['Guessing without reading the job.'],
              ['Ask what the laptop is failing to do.']
            ),
            wrap: stage(
              ['“Eyes up. When you switch the laptop off, which one forgets: RAM or storage?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer, then hear why.',
              'RAM forgets. Storage keeps the files.',
              ['Saying storage forgets.'],
              ['Ask where a saved story stays overnight.']
            )
          }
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
        {min: '3 min', text: 'Ask the wrap-up question.'}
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
          wrap: {q: 'How do you drag?', a: 'Hold, move, then let go.'},
          stuck: [
            'Put your hand beside theirs and slide slowly together.',
            'Ask them to land on the thing, then click once.',
            'For a drag: hold, move, then let go. Count those three with them.'
          ],
          stages: {
            teach: stage(
              ['“The arrow is like your finger on the screen.”',
                '“Watch: I slide, I click, I hold and drag.”'],
              'Show a slow slide, one click, then a drag.',
              'They watch, then copy in the air.',
              'They can say hold, move, then let go.',
              ['Big, jumpy moves.', 'A finger lifting in the middle of a drag.'],
              ['Slide slowly with them.']
            ),
            activity: stage(
              ['“Open your laptops. Move the arrow, click once, then drag.”'],
              'Watch for lifted fingers in a drag.',
              'They practise move, click and drag.',
              'They finish a drag without lifting too soon.',
              ['Clicking before the pointer is on the target.'],
              ['Ask them to land on the thing, then click once.']
            ),
            practice: stage(
              ['“Play the mouse game. Small moves. Land, then click.”'],
              'Stay near jumpy pointers.',
              'They play the mouse games for this grade.',
              'They hit the target with a small, careful move.',
              ['Rushing past the target.'],
              ['Ask them to slow the finger down.']
            ),
            wrap: stage(
              ['“Eyes up. How do you drag?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer together.',
              'Hold, move, then let go.',
              ['Saying click, or saying slide only.'],
              ['Count the three steps with them.']
            )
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
          wrap: {q: 'What is a drag?', a: 'Hold the button, move, then let go.'},
          stuck: [
            'Ask them to keep the button down until the thing reaches the place.',
            'Name the click they need: one click, two clicks, or right-click.',
            'If the page is cut off, ask them to scroll, then try again.'
          ],
          stages: {
            teach: stage(
              ['“Today the arrow has more jobs: click, drag, and sometimes a second click.”',
                '“Show me a drag without lifting your finger too soon.”'],
              'Show click, drag, a second click, and scroll.',
              'They watch and name the job.',
              'A drag is hold, move, then let go.',
              ['A drag that stops because the finger lifted.'],
              ['Ask them to keep the button down until the thing arrives.']
            ),
            activity: stage(
              ['“Open your laptops. Practise click, drag, and scroll.”'],
              'Watch for the wrong button.',
              'They try each pointer job.',
              'They pick the right click for the task.',
              ['Clicking the wrong button.', 'Rushing past the target.'],
              ['Name the click they need.']
            ),
            practice: stage(
              ['“Play the pointer games. Land first, then click or drag.”'],
              'Watch for early drops.',
              'They play this grade’s mouse games.',
              'They finish a drag in the right place.',
              ['A drag that drops early.'],
              ['If the page is cut off, ask them to scroll.']
            ),
            wrap: stage(
              ['“Eyes up. What is a drag?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer, then listen.',
              'Hold the button, move, then let go.',
              ['Saying click once.'],
              ['Show hold, move, let go with your hand.']
            )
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
          wrap: {q: 'Why do small pointer moves help?', a: 'They land on the right thing, so the click or drag works.'},
          stuck: [
            'Ask them to land, pause, then click.',
            'If a drag fails, check whether they lifted too soon.',
            'If they cannot see the target, ask them to scroll first.'
          ],
          stages: {
            teach: stage(
              ['“Today we treat the pointer like a tool: land, click, drag, scroll.”',
                '“Why do small moves help?”'],
              'Show a slow, exact click and a drag.',
              'They answer why small moves help.',
              'Small moves land on the right thing.',
              ['Selecting the wrong item by rushing.'],
              ['Ask them to land, pause, then click.']
            ),
            activity: stage(
              ['“Open your laptops. Land, click, drag, and scroll with care.”'],
              'Watch for early drops.',
              'They practise exact pointer moves.',
              'They complete a drag without lifting too soon.',
              ['A drag that drops early.'],
              ['Check whether they lifted too soon.']
            ),
            practice: stage(
              ['“Play the pointer games. Accuracy first.”'],
              'Watch for ignored scroll.',
              'They play this grade’s mouse games.',
              'They finish the task with careful moves.',
              ['Ignoring scroll when the task is off screen.'],
              ['Ask them to scroll first, then try again.']
            ),
            wrap: stage(
              ['“Eyes up. Why do small pointer moves help?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer in a sentence.',
              'They land on the right thing, so the click or drag works.',
              ['Saying small moves are faster.'],
              ['Ask what happens if the pointer misses.']
            )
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
        {min: '3 min', text: 'Ask the wrap-up question.'}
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
          wrap: {q: 'Which keys have bumps?', a: 'F and J.'},
          stuck: [
            'Help them find the first letter of their name, then Space.',
            'Put their fingers on F and J and let them feel the bumps.',
            'If they make a mistake, point to Backspace and let them try it.'
          ],
          stages: {
            teach: stage(
              ['“Every key has a job.”',
                '“Find the first letter of your name. Now find Space.”'],
              'Show letter keys, Space, Backspace, and the bumps on F and J.',
              'They find keys on a closed or open laptop as you ask.',
              'They can find Space, and they know F and J have bumps.',
              ['Eyes stuck on the keyboard.', 'One finger hunting every letter.'],
              ['Help them find the first letter of their name, then Space.']
            ),
            activity: stage(
              ['“Open your laptops. Find the keys we named.”'],
              'Watch for children who cannot find Backspace.',
              'They hunt the named keys.',
              'They tap Space, Backspace, F and J.',
              ['A child who cannot find Backspace after a mistake.'],
              ['Point to Backspace and let them try it.']
            ),
            practice: stage(
              ['“Hunt the keys, then type. Feel the bumps on F and J.”'],
              'Stay near children who look down the whole time.',
              'They hunt keys, then type.',
              'They find F and J by the bumps.',
              ['Looking down for every letter.'],
              ['Put their fingers on F and J.']
            ),
            wrap: stage(
              ['“Eyes up. Which keys have bumps?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer together.',
              'F and J.',
              ['Naming Space or Enter.'],
              ['Let them feel the bumps again.']
            )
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
          wrap: {q: 'Why do F and J have bumps?', a: 'So your fingers can find home without looking.'},
          stuck: [
            'Rest their fingers on F and J, then ask them to type one letter.',
            'If they used Caps Lock, show Shift for one capital.',
            'Ask them to sit tall and look at the screen for one word.'
          ],
          stages: {
            teach: stage(
              ['“Today we find home on F and J, then we type with a job for each key.”',
                '“What does Backspace do?”'],
              'Show home row, Space, Enter and Backspace.',
              'They answer what Backspace does.',
              'Backspace rubs out a mistake. F and J are home.',
              ['Looking down the whole time.', 'Using Caps Lock for one capital.'],
              ['Rest their fingers on F and J.']
            ),
            activity: stage(
              ['“Open your laptops. Find home, then use Space, Enter and Backspace.”'],
              'Watch posture and eyes.',
              'They find and use each named key.',
              'They fix a letter with Backspace.',
              ['Slouching or wrists bent up.'],
              ['Ask them to sit tall and look at the screen.']
            ),
            practice: stage(
              ['“Type with care. Look at the screen when you can.”'],
              'Watch for Caps Lock left on.',
              'They hunt keys, then type.',
              'They type a short word and fix a mistake.',
              ['Caps Lock left on.'],
              ['Show Shift for one capital.']
            ),
            wrap: stage(
              ['“Eyes up. Why do F and J have bumps?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer in a short sentence.',
              'So your fingers can find home without looking.',
              ['Saying the bumps make the keys louder.'],
              ['Let them feel F and J with eyes closed.']
            )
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
          wrap: {q: 'What should you press to rub out one wrong letter?', a: 'Backspace.'},
          stuck: [
            'Ask them to fix only the wrong letter, then keep going.',
            'Return their fingers to F and J before the next word.',
            'If they rush, ask for one careful word, then speed can come later.'
          ],
          stages: {
            teach: stage(
              ['“Today we make the keyboard feel familiar: home, type, fix, keep going.”',
                '“If you type the wrong letter, what do you press?”'],
              'Show home row and Backspace.',
              'They answer how to fix one letter.',
              'Backspace. Accuracy first.',
              ['Restarting a whole word after one mistake.'],
              ['Ask them to fix only the wrong letter.']
            ),
            activity: stage(
              ['“Open your laptops. Find keys quickly, then fix one mistake.”'],
              'Watch for looking down.',
              'They find keys and use Backspace.',
              'They rub out one wrong letter and keep going.',
              ['Looking down for every letter.'],
              ['Return their fingers to F and J.']
            ),
            practice: stage(
              ['“Type with care. Speed comes after the keys feel familiar.”'],
              'Watch for a string of errors.',
              'They type in the lesson game.',
              'They keep accuracy while they type.',
              ['Speed that causes a string of errors.'],
              ['Ask for one careful word.']
            ),
            wrap: stage(
              ['“Eyes up. What should you press to rub out one wrong letter?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer.',
              'Backspace.',
              ['Saying Delete or Enter.'],
              ['Show Backspace on the keyboard.']
            )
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
        {min: '3 min', text: 'Ask the wrap-up question.'}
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
          wrap: {q: 'How do you make a capital letter?', a: 'Hold Shift and tap the letter.'},
          stuck: [
            'Hold Shift with them, tap the letter, then let go.',
            'If Caps Lock is on, turn it off and use Shift.',
            'Ask them to type one careful letter, then the next.'
          ],
          stages: {
            teach: stage(
              ['“Today we type real words.”',
                '“Watch: hold Shift, tap A, let go. That is a capital A.”'],
              'Show Shift for one capital. Names start with a capital.',
              'They watch, then try a capital in the air.',
              'Hold Shift and tap the letter.',
              ['Caps Lock left on.', 'A name typed with a small first letter.'],
              ['Hold Shift with them, tap the letter, then let go.']
            ),
            activity: stage(
              ['“Open your laptops. Type a short word. Use Shift if it needs a capital.”'],
              'Watch for rushing.',
              'They type a short word.',
              'The word is complete, with a capital if it is a name.',
              ['Rushing and missing letters.'],
              ['Ask them to type one careful letter, then the next.']
            ),
            practice: stage(
              ['“Type in the game. Careful beats fast.”'],
              'Watch Caps Lock.',
              'They type in the lesson game.',
              'They finish words without skipping letters.',
              ['Caps Lock left on.'],
              ['Turn Caps Lock off and use Shift.']
            ),
            wrap: stage(
              ['“Eyes up. How do you make a capital letter?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer together.',
              'Hold Shift and tap the letter.',
              ['Saying Caps Lock.'],
              ['Show Shift, tap, let go.']
            )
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
          wrap: {q: 'When do we use Shift?', a: 'When we need one capital letter.'},
          stuck: [
            'Ask them to look at the screen and type one word.',
            'If every letter is capital, turn Caps Lock off.',
            'A sentence needs a capital at the start and a full stop at the end.'
          ],
          stages: {
            teach: stage(
              ['“Today we type names and short sentences, carefully first.”',
                '“Which words always start with a capital letter?”'],
              'Show Shift for one capital. A sentence starts with a capital.',
              'They name words that start with a capital.',
              'Names start with a capital. Shift makes one capital.',
              ['Caps Lock left on.', 'Eyes on the keys.'],
              ['If every letter is capital, turn Caps Lock off.']
            ),
            activity: stage(
              ['“Open your laptops. Type a name or a short sentence, carefully.”'],
              'Watch for missing full stops.',
              'They type a short word or sentence.',
              'The sentence starts with a capital and ends with a full stop.',
              ['Speed over accuracy.'],
              ['Ask them to look at the screen and type one word.']
            ),
            practice: stage(
              ['“Type in the game. Look at the screen. Fix with Backspace.”'],
              'Watch eyes on the keys.',
              'They type in the lesson game.',
              'They fix a mistake and keep going.',
              ['Eyes on the keys instead of the screen.'],
              ['Ask for one word while they look at the screen.']
            ),
            wrap: stage(
              ['“Eyes up. When do we use Shift?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer.',
              'When we need one capital letter.',
              ['Saying we use Shift for every letter.'],
              ['Show one capital with Shift.']
            )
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
          wrap: {q: 'What comes first, speed or accuracy?', a: 'Accuracy. Careful typing comes first.'},
          stuck: [
            'Ask them to read the word, then type it.',
            'If they rush, slow them down for one accurate line.',
            'Show Shift for one capital, not Caps Lock.'
          ],
          stages: {
            teach: stage(
              ['“Today we type with care, then we see if we can go a little faster without new mistakes.”',
                '“What should you do before you chase speed?”'],
              'Show Shift, Backspace and Enter.',
              'They answer accuracy first.',
              'Accuracy comes first. Careful typing comes first.',
              ['Speed that drops accuracy.', 'Caps Lock instead of Shift.'],
              ['Ask them to read the word, then type it.']
            ),
            activity: stage(
              ['“Open your laptops. Read the word, then type it with care.”'],
              'Watch for skipped checks.',
              'They type a short word or line.',
              'The typed word matches the screen.',
              ['Skipping a check of the typed word.'],
              ['Ask them to read what they typed.']
            ),
            practice: stage(
              ['“Type in the game. Accuracy first, then a little more speed.”'],
              'Watch for new mistakes as they speed up.',
              'They type in the lesson game.',
              'They keep accuracy while they type.',
              ['Speed that drops accuracy.'],
              ['Slow them down for one accurate line.']
            ),
            wrap: stage(
              ['“Eyes up. What comes first, speed or accuracy?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer.',
              'Accuracy. Careful typing comes first.',
              ['Saying speed comes first.'],
              ['Ask what happens when speed causes mistakes.']
            )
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
        {min: '3 min', text: 'Ask the wrap-up question.'}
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
          wrap: {q: 'What happens if two steps swap places?', a: 'The computer does them in the new order, so the result can go wrong.'},
          stuck: [
            'Ask them to point to step 1, then step 2, then step 3.',
            'If they press Run too soon, ask: are all the steps in?',
            'If the order is wrong, swap only the two steps that are mixed up.'
          ],
          stages: {
            teach: stage(
              ['“Today we put steps in order, like socks then shoes.”',
                '“What happens if we put shoes on first?”'],
              'Act the sock-and-shoe order with the class.',
              'They say what goes wrong if the order swaps.',
              'The computer does the steps in the new order, so the result can go wrong.',
              ['Guessing the order without pointing.'],
              ['Ask them to point to step 1, then step 2.']
            ),
            activity: stage(
              ['“Open your laptops. Place every step, then run.”'],
              'Watch for Run before the steps are placed.',
              'They place the steps in order.',
              'Every step is placed before Run.',
              ['Pressing Run before every step is placed.'],
              ['Ask: are all the steps in?']
            ),
            practice: stage(
              ['“Build the path. Point along the steps, then run.”'],
              'Watch for changing every step.',
              'They run a trail or build a path.',
              'They fix the order and the path works.',
              ['Changing every step when only one is wrong.'],
              ['Swap only the two steps that are mixed up.']
            ),
            wrap: stage(
              ['“Eyes up. What happens if two steps swap places?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer.',
              'The computer does them in the new order, so the result can go wrong.',
              ['Saying nothing happens.'],
              ['Act socks and shoes again.']
            )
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
          wrap: {q: 'Why must the steps stay in order?', a: 'The computer follows them one by one, so a swap changes the path.'},
          stuck: [
            'Ask them to point along the path before Run.',
            'If a turn and a move are mixed up, name which one they needed.',
            'Find the first wrong step. Fix that one, then run again.'
          ],
          stages: {
            teach: stage(
              ['“Today we write a path as steps in order.”',
                '“Show me your plan with your finger before you press Run.”'],
              'Show a short path: move, turn, move.',
              'They point along a plan before Run.',
              'They can say a turn changes facing and a move goes forward.',
              ['Mixing up turn and move.'],
              ['Name whether they needed a turn or a move.']
            ),
            activity: stage(
              ['“Open your laptops. Place every step, point along them, then run.”'],
              'Watch for early Run.',
              'They build a short path.',
              'The path is complete before Run.',
              ['Running before the path is complete.'],
              ['Ask them to point along the path first.']
            ),
            practice: stage(
              ['“Run the path. If it goes wrong, find the first wrong step.”'],
              'Watch for extra steps.',
              'They run a trail or build a path.',
              'They fix the first wrong step and run again.',
              ['Adding extra steps instead of fixing the order.'],
              ['Find the first wrong step, then run again.']
            ),
            wrap: stage(
              ['“Eyes up. Why must the steps stay in order?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer in a sentence.',
              'The computer follows them one by one, so a swap changes the path.',
              ['Saying order does not matter.'],
              ['Show the same steps in a new order.']
            )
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
          wrap: {q: 'When a sequence fails, which step do you check first?', a: 'The first step that does not match the plan.'},
          stuck: [
            'Ask them to read the steps from top to bottom.',
            'Find the first step that does not match the plan.',
            'Fix that one step, then run again.'
          ],
          stages: {
            teach: stage(
              ['“Today we treat a path as a sequence: order first, then Run.”',
                '“Where do you look first when the path fails?”'],
              'Read a short sequence from top to bottom.',
              'They say they check the first wrong step.',
              'The first step that does not match the plan.',
              ['Running without reading the sequence.'],
              ['Ask them to read the steps from top to bottom.']
            ),
            activity: stage(
              ['“Open your laptops. Read the sequence, then run it.”'],
              'Watch for unread sequences.',
              'They place and run a sequence.',
              'They read the steps before Run.',
              ['A turn used as if it were a move.'],
              ['Ask whether that step turns or moves.']
            ),
            practice: stage(
              ['“If the path fails, fix the first wrong step, then run again.”'],
              'Watch for editing later steps first.',
              'They run a trail or build a path.',
              'They repair the first step that goes wrong.',
              ['Editing later steps while the first error is still there.'],
              ['Find the first step that does not match the plan.']
            ),
            wrap: stage(
              ['“Eyes up. When a sequence fails, which step do you check first?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer.',
              'The first step that does not match the plan.',
              ['Saying the last step.'],
              ['Ask why the first wrong step matters more.']
            )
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
        {min: '3 min', text: 'Ask the wrap-up question.'}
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
          wrap: {q: 'What do we do before we press Run?', a: 'We make a plan.'},
          stuck: [
            'Ask them to say the steps out loud before Run.',
            'If a step is missing, ask: what must happen first?',
            'If they keep guessing, stop, plan, then run once.'
          ],
          stages: {
            teach: stage(
              ['“Today we make a plan before we press Run.”',
                '“What are the steps to brush your teeth?”'],
              'Build a tiny plan together, like a recipe.',
              'They say the steps in order.',
              'We make a plan before we press Run.',
              ['Guess and Run, again and again.'],
              ['Ask them to say the steps out loud before Run.']
            ),
            activity: stage(
              ['“Open your laptops. Plan first, then run and watch.”'],
              'Watch for skipped steps.',
              'They plan, then run.',
              'They can point to the plan before Run.',
              ['A plan that skips a needed step.'],
              ['Ask: what must happen first?']
            ),
            practice: stage(
              ['“Build a plan. Run it. Watch every step.”'],
              'Watch for extra steps after the goal.',
              'They build and test a plan.',
              'The plan reaches the goal.',
              ['Adding extra steps after the goal is already reached.'],
              ['Stop, plan, then run once.']
            ),
            wrap: stage(
              ['“Eyes up. What do we do before we press Run?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer together.',
              'We make a plan.',
              ['Saying we guess.'],
              ['Ask what a recipe is for.']
            )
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
          wrap: {q: 'Two plans both reach the goal. Are both algorithms?', a: 'Yes. Both are plans that work. We can still pick the shorter one.'},
          stuck: [
            'Ask them to run the plan and watch every step.',
            'If it fails, change one step, then test again.',
            'If two plans work, count the steps and compare.'
          ],
          stages: {
            teach: stage(
              ['“Today a plan is only done when it works, not when it looks busy.”',
                '“Is there more than one way to reach the goal?”'],
              'Show two short plans that both work.',
              'They say a plan must work, not just look busy.',
              'Yes. Both working plans are algorithms. We can pick the shorter one.',
              ['Guess-and-run loops.'],
              ['Ask them to run the plan and watch every step.']
            ),
            activity: stage(
              ['“Open your laptops. Plan, run, watch, then improve.”'],
              'Watch for lucky one-time plans.',
              'They plan, then run.',
              'The plan works when they run it again.',
              ['A plan that works once by luck, then fails.'],
              ['Change one step, then test again.']
            ),
            practice: stage(
              ['“Build and test a plan. If two plans work, compare them.”'],
              'Watch for ignored shorter plans.',
              'They build and test a plan.',
              'They can say which working plan uses fewer steps.',
              ['Ignoring a shorter plan that also works.'],
              ['Count the steps and compare.']
            ),
            wrap: stage(
              ['“Eyes up. Two plans both reach the goal. Are both algorithms?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer.',
              'Yes. Both are plans that work. We can still pick the shorter one.',
              ['Saying only the shorter plan counts.'],
              ['Ask whether both plans solved the problem.']
            )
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
          wrap: {q: 'What must an algorithm do?', a: 'It must be a step-by-step plan that solves the problem.'},
          stuck: [
            'Ask them to break the goal into smaller steps.',
            'A plan is not done until it has been tested.',
            'Change one step at a time so the result is easy to read.'
          ],
          stages: {
            teach: stage(
              ['“Today we write a plan, test it, then ask if a clearer or shorter plan also works.”',
                '“What makes a plan an algorithm?”'],
              'Break a goal into smaller steps on the board.',
              'They say an algorithm is a step-by-step plan that solves the problem.',
              'It must be a step-by-step plan that solves the problem.',
              ['A plan that is not tested.'],
              ['Ask them to break the goal into smaller steps.']
            ),
            activity: stage(
              ['“Open your laptops. Write a plan, then test it.”'],
              'Watch for untested plans.',
              'They plan, then run.',
              'The plan works every time they test it.',
              ['Changing several steps at once.'],
              ['Change one step at a time.']
            ),
            practice: stage(
              ['“Build and test a plan. Compare two working plans.”'],
              'Watch for longer plans with no reason.',
              'They build and test a plan.',
              'They can compare two working plans by steps.',
              ['Choosing a longer plan without a reason.'],
              ['Ask which plan is clearer or shorter.']
            ),
            wrap: stage(
              ['“Eyes up. What must an algorithm do?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer in a sentence.',
              'It must be a step-by-step plan that solves the problem.',
              ['Saying it must be the longest plan.'],
              ['Ask whether the plan solved the problem.']
            )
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
        {min: '3 min', text: 'Ask the wrap-up question.'}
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
          wrap: {q: 'What does a loop do?', a: 'It repeats steps for us.'},
          stuck: [
            'Clap the pattern with them and ask what repeated.',
            'Count the repeats out loud, then set the loop.',
            'Ask: which steps happen again? Put those inside the loop.'
          ],
          stages: {
            teach: stage(
              ['“Today we find the part that happens again and again.”',
                '“Clap, clap, clap. What repeated?”'],
              'Clap a short repeat with the class.',
              'They say what repeated.',
              'A loop repeats steps for us.',
              ['Writing the same step many times instead of using a loop.'],
              ['Clap the pattern with them and ask what repeated.']
            ),
            activity: stage(
              ['“Open your laptops. Find the repeat, then fold it into a loop.”'],
              'Watch the count.',
              'They fold a repeat into a loop.',
              'The loop count matches the repeats.',
              ['A loop with the wrong count.'],
              ['Count the repeats out loud, then set the loop.']
            ),
            practice: stage(
              ['“Use a loop on the trail. Count first, then run.”'],
              'Watch for steps left outside.',
              'They use a loop on the trail.',
              'The loop repeats the right steps the right number of times.',
              ['Steps left outside the loop that should be inside.'],
              ['Ask which steps happen again.']
            ),
            wrap: stage(
              ['“Eyes up. What does a loop do?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer together.',
              'It repeats steps for us.',
              ['Saying a loop makes the laptop faster only.'],
              ['Clap the repeat again.']
            )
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
          wrap: {q: 'Where do the repeating steps go?', a: 'Inside the loop.'},
          stuck: [
            'Ask them to point to the first step that starts the pattern again.',
            'The repeating steps go inside the loop.',
            'Count the repeats first. Do not guess the number.'
          ],
          stages: {
            teach: stage(
              ['“Today we fold repeats into a loop.”',
                '“Which steps go inside the loop?”'],
              'Show a repeat sitting inside a loop.',
              'They point to the steps that belong inside.',
              'Inside the loop.',
              ['Moves placed under the repeat block instead of inside it.'],
              ['The repeating steps go inside the loop.']
            ),
            activity: stage(
              ['“Open your laptops. Put the repeating steps inside the loop.”'],
              'Watch the count.',
              'They fold a repeat.',
              'The repeated steps sit inside the loop.',
              ['Counting squares instead of steps.'],
              ['Count the repeats first.']
            ),
            practice: stage(
              ['“Use a loop on the trail. Count, then set how many times.”'],
              'Watch for guessed counts.',
              'They use a loop on the trail.',
              'The count is set on purpose and the trail works.',
              ['Nudging the count up and down until it happens to work.'],
              ['Count the repeats out loud.']
            ),
            wrap: stage(
              ['“Eyes up. Where do the repeating steps go?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer.',
              'Inside the loop.',
              ['Saying under the loop.'],
              ['Point to the inside of the loop.']
            )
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
          wrap: {q: 'Why can a loop be better than writing the same steps eight times?', a: 'It says the repeat once, so the plan is shorter and easier to fix.'},
          stuck: [
            'Ask what belongs inside the loop body.',
            'If the count is one too small, the pattern stops early.',
            'Keep the loop. Do not write the same steps eight times.'
          ],
          stages: {
            teach: stage(
              ['“Today a loop is a shorter way to say a counted repeat.”',
                '“What belongs inside the loop?”'],
              'Show a counted loop and its body.',
              'They name the loop body.',
              'The body is the part that repeats.',
              ['A needed step left outside the loop.'],
              ['Ask what belongs inside the loop body.']
            ),
            activity: stage(
              ['“Open your laptops. Fold the counted repeat into a loop.”'],
              'Watch the count.',
              'They fold a repeat.',
              'The count and the body match the pattern.',
              ['An off-by-one count.'],
              ['If the count is one too small, the pattern stops early.']
            ),
            practice: stage(
              ['“Use a loop on the trail. Keep the body exact.”'],
              'Watch for unrolled copies.',
              'They use a loop on the trail.',
              'The loop runs the right body the right number of times.',
              ['Unrolling the loop back into many copies.'],
              ['Keep the loop. Do not write the same steps eight times.']
            ),
            wrap: stage(
              ['“Eyes up. Why can a loop be better than writing the same steps eight times?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer in a sentence.',
              'It says the repeat once, so the plan is shorter and easier to fix.',
              ['Saying a loop is only for speed.'],
              ['Ask which plan is easier to fix.']
            )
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
        {min: '3 min', text: 'Ask the wrap-up question.'}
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
          wrap: {q: 'What do we do after we fix a bug?', a: 'We run it again.'},
          stuck: [
            'Watch the run with them and ask where it first went wrong.',
            'Fix one step only, then run again.',
            'If they feel stuck, say bugs are normal, then try one small fix.'
          ],
          stages: {
            teach: stage(
              ['“Today we are bug finders. A bug is a mistake in the steps.”',
                '“Watch first. Then point to the step that went wrong.”'],
              'Run a short broken plan and point to the bug.',
              'They watch, then point.',
              'They can point to the wrong step.',
              ['Deleting everything and starting over.'],
              ['Watch the run with them and ask where it first went wrong.']
            ),
            activity: stage(
              ['“Open your laptops. Watch, find the bug, fix one step.”'],
              'Watch for many changes at once.',
              'They spot and fix.',
              'They change one step, then run again.',
              ['Changing several steps at once.'],
              ['Fix one step only, then run again.']
            ),
            practice: stage(
              ['“Checkpoint: one fix at a time. Bugs are normal.”'],
              'Watch for children who feel stuck.',
              'They fix one bug, then try again.',
              'After the fix, they run it again.',
              ['A child who feels stuck.'],
              ['Say bugs are normal, then try one small fix.']
            ),
            wrap: stage(
              ['“Eyes up. What do we do after we fix a bug?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer together.',
              'We run it again.',
              ['Saying we stop.'],
              ['Ask how we know the bug is gone.']
            )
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
          wrap: {q: 'Why do we change only one step at a time?', a: 'Then we can see whether that fix worked.'},
          stuck: [
            'Ask them to predict, then watch the run.',
            'Change one step only.',
            'Always run again after the fix.'
          ],
          stages: {
            teach: stage(
              ['“Today we predict, run, and fix one bug at a time.”',
                '“Where do you think it will stop?”'],
              'Ask for a prediction, then run a short plan.',
              'They predict, then watch.',
              'They can name the first place it goes wrong.',
              ['Guessing without watching the run.'],
              ['Ask them to predict, then watch the run.']
            ),
            activity: stage(
              ['“Open your laptops. Predict, run, change one step, then run again.”'],
              'Watch for skipped re-runs.',
              'They spot and fix.',
              'They re-run after the fix.',
              ['Skipping the re-run after a fix.'],
              ['Always run again after the fix.']
            ),
            practice: stage(
              ['“Checkpoint: one change, then Run.”'],
              'Watch for many changes at once.',
              'They fix one bug at a time.',
              'They can see whether that one fix worked.',
              ['Many changes at once.'],
              ['Change one step only.']
            ),
            wrap: stage(
              ['“Eyes up. Why do we change only one step at a time?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer.',
              'Then we can see whether that fix worked.',
              ['Saying it is faster to change everything.'],
              ['Ask how we would know which change helped.']
            )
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
          wrap: {q: 'How do you know a bug is fixed?', a: 'You run the plan again and it does what you wanted.'},
          stuck: [
            'Ask them to predict the stop point before Run.',
            'The bug is the first step that does not match the goal.',
            'Fix, run, and only then move on.'
          ],
          stages: {
            teach: stage(
              ['“Today we debug like programmers: predict, run, isolate, fix, test.”',
                '“Why predict before Run?”'],
              'Predict, then run a failing plan.',
              'They say why a prediction helps.',
              'A prediction tells you where to look when the run stops.',
              ['Fixing a later symptom while the first bug remains.'],
              ['The bug is the first step that does not match the goal.']
            ),
            activity: stage(
              ['“Open your laptops. Predict, run, isolate, fix, then test.”'],
              'Watch for missing re-tests.',
              'They spot and fix.',
              'They prove the fix with another run.',
              ['No re-test after the change.'],
              ['Fix, run, and only then move on.']
            ),
            practice: stage(
              ['“Checkpoint: one bug at a time. A second bug can wait.”'],
              'Watch for frustration.',
              'They debug the checkpoint.',
              'A new run does what they wanted.',
              ['Frustration. Bugs are normal.'],
              ['One change at a time.']
            ),
            wrap: stage(
              ['“Eyes up. How do you know a bug is fixed?”'],
              'Ask. Wait. Then reveal the answer.',
              'They answer in a sentence.',
              'You run the plan again and it does what you wanted.',
              ['Saying the code looks nicer.'],
              ['Ask what the new run did.']
            )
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

  function copyStage(src, fallback) {
    var s = src || fallback || {};
    return {
      say: copyList(s.say),
      show: s.show || '',
      children: s.children || '',
      correct: s.correct || '',
      watch: copyList(s.watch),
      stuck: copyList(s.stuck)
    };
  }

  function fallbackStages(b) {
    return {
      teach: stage(b.say.slice(0, 2), b.teach[0] || '', 'They listen and answer.', b.wrap.a, b.watch, b.stuck),
      activity: stage(['“Open your laptops and start the activity.”'], b.flowActivity || 'Walk the room.', 'They work on the activity.', b.wrap.a, b.watch, b.stuck),
      practice: stage(['“Now practise. One job at a time.”'], 'Stay near children who rush.', 'They practise.', b.wrap.a, b.watch, b.stuck),
      wrap: stage(['“Eyes up. ' + b.wrap.q + '”'], 'Ask. Wait. Then reveal the answer.', 'They answer, then listen.', b.wrap.a, b.watch, b.stuck)
    };
  }

  function forWeek(week, band) {
    var n = Math.max(1, Math.min(8, Number(week) || 1));
    var g = GUIDE[n];
    var key = bandOf(band);
    var b = g.bands[key] || g.bands.foundation;
    var teach = copyList(b.teach);
    var say = copyList(b.say);
    var built = b.stages || fallbackStages(b);
    var stages = {};
    STAGE_IDS.forEach(function(id) {
      stages[id] = copyStage(built[id]);
      stages[id].id = id;
      stages[id].label = STAGE_META[id].label;
      stages[id].minutes = STAGE_META[id].minutes;
      stages[id].part = STAGE_META[id].part;
    });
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
      stages: stages,
      stageIds: STAGE_IDS.slice(),
      story: b.goal || g.goal,
      points: teach.map(function(text, i) {
        return {icon: String(i + 1), text: text};
      }),
      ask: [b.wrap.q]
    };
  }

  function stageForPart(part, phase) {
    if (phase === 'teach' || part === 'hook' || !part) {
      return 'teach';
    }
    if (part === 'explainer') {
      return 'activity';
    }
    if (part === 'exercise' || part === 'bonus') {
      return 'practice';
    }
    if (part === 'share') {
      return 'wrap';
    }
    return 'teach';
  }

  root.ThinkaTeachGuide = {
    forWeek: forWeek,
    bandOf: bandOf,
    bandLabel: function(band) {
      return BAND_LABEL[bandOf(band)];
    },
    stageForPart: stageForPart,
    STAGE_META: STAGE_META,
    BANDS: BANDS.slice(),
    WEEKS: 8
  };
})(typeof window !== 'undefined' ? window : globalThis);
