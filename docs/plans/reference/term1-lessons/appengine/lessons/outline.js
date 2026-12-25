/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Ten-week term in two cycles: three concept weeks on Maze, then two robot
 * weeks. Only week 1 has an explainer player; the other concept weeks rely
 * on the explainer slides each Maze unit already plays. Robot weeks carry a
 * Novice Bot task and a micro:bit task per band and have no exercise link.
 *
 * ThinkaLessons is the shared band and exercise-link helper. The explainer
 * player, the lessons page, and the hub all use it so a later week inherits
 * the same hand-off into its exercise.
 */
(function(root) {
  var BANDS = ['foundation', 'intermediate', 'senior'];
  var BAND_KEY = 'thinkaLessonBand';
  var BAND_LABELS = {
    foundation: {label: 'Foundation', grades: 'Gr 1–3'},
    intermediate: {label: 'Intermediate', grades: 'Gr 4–6'},
    senior: {label: 'Senior', grades: 'Gr 7–9'}
  };
  var PARTS = [
    {id: 'hook', minutes: 2, label: 'Hook'},
    {id: 'explainer', minutes: 5, label: 'Explainer'},
    {id: 'exercise', minutes: 10, label: 'Exercise'},
    {id: 'share', minutes: 3, label: 'Share'}
  ];
  var ROBOT_PARTS = [
    {id: 'brief', minutes: 2, label: 'Brief'},
    {id: 'connect', minutes: 5, label: 'Connect'},
    {id: 'build', minutes: 10, label: 'Build'},
    {id: 'showcase', minutes: 3, label: 'Showcase'}
  ];
  var SHOWCASE_PARTS = [
    {id: 'brief', minutes: 2, label: 'Brief'},
    {id: 'connect', minutes: 5, label: 'Connect'},
    {id: 'build', minutes: 8, label: 'Build'},
    {id: 'showcase', minutes: 5, label: 'Showcase'}
  ];

  function mazeHref(stage, unit, level) {
    return 'maze.html?stage=' + stage + '&unit=' + unit + '&level=' + level;
  }

  /**
   * Bands for a concept week on one Maze unit. counts gives the level
   * target per band. A band named in early leaves the unit when it is
   * done: {href, label, button}. Those links are plain, so finishing a
   * level in another unit never marks this week's exercise.
   */
  function mazeBands(stage, unit, counts, early) {
    var bands = {};
    var i;
    for (i = 0; i < BANDS.length; i++) {
      var name = BANDS[i];
      var levels = counts[i];
      var other = early && early[name];
      var info = {
        label: BAND_LABELS[name].label,
        grades: BAND_LABELS[name].grades,
        exerciseHref: mazeHref(stage, unit, 1),
        exerciseLabel: levels > 1 ? 'Maze 1–' + levels : 'Maze 1',
        earlyHref: other ? other.href : mazeHref(stage, unit, levels + 1),
        earlyLabel: other ? other.label : 'Next mazes',
        levels: levels
      };
      if (other) {
        info.earlyPlain = true;
        if (other.button) {
          info.earlyButton = other.button;
        }
      }
      bands[name] = info;
    }
    return bands;
  }

  /** Bands for a robot week. tasks[band] = {novice: [name, task], microbit: [name, task]}. */
  function robotBands(tasks) {
    var bands = {};
    var i;
    for (i = 0; i < BANDS.length; i++) {
      var name = BANDS[i];
      bands[name] = {
        label: BAND_LABELS[name].label,
        grades: BAND_LABELS[name].grades,
        novice: {name: tasks[name].novice[0], task: tasks[name].novice[1]},
        microbit: {name: tasks[name].microbit[0], task: tasks[name].microbit[1]}
      };
    }
    return bands;
  }

  function concept(week, name, stage, unit, counts, early, notes) {
    return {
      week: week,
      concept: name,
      type: 'concept',
      ready: true,
      minutes: 20,
      parts: PARTS,
      track: 'maze_g' + stage + '_' + unit,
      bands: mazeBands(stage, unit, counts, early),
      teacherNotes: notes
    };
  }

  function robot(week, name, parts, tasks, notes) {
    return {
      week: week,
      concept: name,
      type: 'robot',
      ready: true,
      minutes: 20,
      parts: parts,
      bands: robotBands(tasks),
      teacherNotes: notes
    };
  }

  var ROBOT_SETUP = 'Pairs share one Novice Bot or one micro:bit. Each child keeps a laptop. Swap who builds and who tests at half time.';
  var ROBOT_EDITORS = 'Novice Bot uses Resly and needs internet. micro:bit uses the MakeCode offline app and needs none, so it is the fallback for every band.';

  root.THINKA_LESSONS = [
    {
      week: 1,
      concept: 'Sequencing',
      type: 'concept',
      ready: true,
      player: 'sequence',
      minutes: 20,
      parts: PARTS,
      track: 'maze_g1_sequence',
      bands: {
        foundation: {
          label: 'Foundation',
          grades: 'Gr 1–3',
          exerciseHref: 'maze.html?stage=1&unit=sequence&level=1',
          exerciseLabel: 'Maze 1',
          earlyHref: 'maze.html?stage=1&unit=sequence&level=2',
          earlyLabel: 'Next mazes',
          levels: 1
        },
        intermediate: {
          label: 'Intermediate',
          grades: 'Gr 4–6',
          exerciseHref: 'maze.html?stage=1&unit=sequence&level=1',
          exerciseLabel: 'Maze 1–2',
          earlyHref: 'maze.html?stage=1&unit=sequence&level=3',
          earlyLabel: 'Next mazes',
          levels: 2
        },
        senior: {
          label: 'Senior',
          grades: 'Gr 7–9',
          exerciseHref: 'maze.html?stage=1&unit=sequence&level=1',
          exerciseLabel: 'Maze 1–3',
          earlyHref: 'maze.html?stage=1&unit=sequence&level=4',
          earlyLabel: 'Next mazes',
          levels: 3,
          terms: [
            {word: 'sequence', meaning: 'Steps in order'},
            {word: 'algorithm', meaning: 'Steps that solve it'}
          ]
        }
      },
      teacherNotes: [
        'Hook (2 min): Show the robot unplugged. Ask who tells it what to do.',
        'Explainer (5 min): Play the five scenes. The last scene opens the maze on its own. Foundation uses fewer, bigger steps. Senior pauses on the words sequence and algorithm.',
        'Exercise (10 min): One laptop each. Foundation plays Maze level 1. Intermediate plays levels 1–2. Senior plays levels 1–3.',
        'Share (3 min): One child shows their steps. Ask what happens if the order changes.',
        'Early finishers continue to the next Maze levels in Sequencing.'
      ]
    },
    concept(2, 'Algorithms', 1, 'turns', [2, 4, 5], null, [
      'Hook (2 min): Gr 1–3 steer the facilitator from the door to a chair using only forward, turn left and turn right. Gr 4–9 write the steps from their seat to the door and a partner says where they would end up. The plan made before moving is an algorithm.',
      'Explainer (5 min): Open the exercise on the projector. Maze plays its own Turning slides. Solve level 1 together: trace the path and say the steps, build the blocks, run and compare.',
      'Exercise (10 min): Trace the route before touching a block. Foundation levels 1–2. Intermediate levels 1–4. Senior levels 1–5, then redo 3–5 within each level\'s block target.',
      'Watch for: a turn spins on the spot and does not move. Left and right belong to the character, which matters on level 4 where it faces down the screen.',
      'Share (3 min): Gr 1–3: "The character is facing down the screen. Point to its left." Gr 4–9: "Two different sets of steps both reached the goal. Are both algorithms? Which is better?"'
    ]),
    concept(3, 'Debugging', 1, 'debug', [2, 4, 5], null, [
      'Hook (2 min): Gr 1–3 hear sandwich steps with one mistake and shout "bug!" when they spot it. Gr 4–9 find the mistake in a five-step route on the board that stops one step short.',
      'Explainer (5 min): Open the exercise on the projector. Maze plays its own Debugging slides. Model the routine on level 1: predict where it stops, run, compare, change one thing.',
      'Exercise (10 min): Each level opens with broken code. Fix what is there; do not delete it all. Foundation levels 1–2. Intermediate levels 1–4. Senior levels 1–5, then name the bug on levels 7–9 before pressing Run.',
      'Watch for: deleting everything, and changing several blocks at once. One change, then run.',
      'Share (3 min): Gr 1–3: "The character stopped one step before the goal. What kind of bug is that?" Gr 4–9: "Why do we predict before we press Run?"'
    ]),
    robot(4, 'Robot build: sequences', ROBOT_PARTS, {
      foundation: {
        novice: ['Drive to the cone', 'Make the bot drive forward and stop at a cone. Then add one turn to reach a second cone.'],
        microbit: ['Picture story', 'Show three icons in order with a pause between each.']
      },
      intermediate: {
        novice: ['Round the corner', 'Plan an L-shaped tape route on paper, code it, then change one value until the bot stops on the finish mark.'],
        microbit: ['Countdown', 'Show 3, 2, 1, then draw a rocket with show leds. Then fix a version that is in the wrong order.']
      },
      senior: {
        novice: ['Three-turn course', 'Plan a route with three turns, predict where the bot stops, run it, and note what had to change and why.'],
        microbit: ['Traffic light', 'Draw stop, get ready and go patterns with realistic timing. Then add a pedestrian countdown.']
      }
    }, [
      ROBOT_SETUP,
      ROBOT_EDITORS,
      'No loops yet. On the micro:bit, delete the forever block and build inside on start.',
      'Watch for: a missing pause makes pictures flash past. Real turns are not exact, so adjusting a value and re-testing is the lesson.',
      'Showcase (3 min): Two pairs show their result. Ask: "What did your device do the first time that you did not expect, and what did you change?"',
      'Optional for Gr 5 and up: run the Novice Bot corner route on a micro:bit buggy.'
    ]),
    robot(5, 'Robot challenge: sequences', ROBOT_PARTS, {
      foundation: {
        novice: ['Deliver the parcel', 'Drive from the start mat, around one corner, and stop on the house mat.'],
        microbit: ['My four-picture story', 'Draw four pictures with show leds that tell a story in order.']
      },
      intermediate: {
        novice: ['Taxi route', 'Visit two stops in order. Write the algorithm on paper first and have another pair check it.'],
        microbit: ['Dance machine', 'Show a sequence of arrows. Your partner is the robot and steps the way each arrow points.']
      },
      senior: {
        novice: ['Fix my route', 'Build a course solution, add one bug, then swap laptops and fix the other pair\'s program.'],
        microbit: ['Secret message', 'Agree a code of long and short flashes, send a three-letter word, and have another pair decode it.']
      }
    }, [
      ROBOT_SETUP,
      ROBOT_EDITORS,
      'Same blocks as last week, with no step-by-step guidance. Still no loops.',
      'Showcase (3 min): Three pairs demonstrate. Ask: "If I swapped two of your blocks, what would happen?"',
      'Optional for Gr 5 and up: drive the taxi route on a micro:bit buggy.'
    ]),
    concept(6, 'Loops', 2, 'repeat', [2, 4, 5], null, [
      'Hook (2 min): Gr 1–3: say "clap" six times as six instructions, then "repeat six times: clap". Which was easier to say? Gr 4–9: recall the long Turning level and describe it in one sentence.',
      'Explainer (5 min): Open the exercise on the projector. Solve level 1 twice: with six move forward blocks, then with one repeat block. Count the blocks each time.',
      'Exercise (10 min): Find the part that repeats and count it before building. Foundation levels 1–2. Intermediate levels 1–4. Senior levels 1–5, then levels 6–10 within each block target.',
      'Watch for: moves placed under the repeat block instead of inside it, and counting squares instead of steps.',
      'Share (3 min): Gr 1–3: "I want to walk forward four times. What number goes in the repeat block?" Gr 4–9: "It works with eight blocks and with two. Why might two be better?"'
    ]),
    concept(7, 'Debugging loops', 2, 'debug-loops', [2, 3, 4], {
      foundation: {href: mazeHref(2, 'repeat', 3), label: 'More Repeat loops'},
      intermediate: {href: mazeHref(2, 'repeat', 5), label: 'More Repeat loops'},
      senior: {href: mazeHref(3, 'optimise', 1), label: 'Stretch: Fewer blocks', button: 'Stretch'}
    }, [
      'Hook (2 min): Gr 1–3: "repeat three times: jump", but the goal was five jumps. What changes? Gr 4–9: "repeat 4: forward, turn right" when the goal is a straight line. What would the walker do?',
      'Explainer (5 min): Open the exercise on the projector. Maze plays its own slides. Ask two questions of any broken loop: is the number right, and are the right blocks inside?',
      'Exercise (10 min): This unit has four levels. Foundation levels 1–2. Intermediate levels 1–3. Senior levels 1–4, then the Fewer blocks unit.',
      'Watch for: nudging the count up and down until it works. Count the steps on screen first.',
      'Share (3 min): Gr 1–3: "The character crashed into the wall at the end. Was the number too big or too small?" Gr 4–9: "A turn inside the loop happens how many times? And outside it?"'
    ]),
    concept(8, 'Loops with a goal', 3, 'repeat-collect', [1, 3, 5], {
      senior: {href: mazeHref(3, 'nested-loops', 1), label: 'Stretch: Nested loops', button: 'Stretch'}
    }, [
      'Hook (2 min): Gr 1–3 steer the facilitator to pick up three objects before reaching the door. Gr 4–9 find the shortest route past four items on a grid on the board.',
      'Explainer (5 min): Open the exercise on the projector. Maze plays its own Collecting slides. Show that the flag does not count until every gem is collected.',
      'Exercise (10 min): This unit has five levels. Foundation level 1. Intermediate levels 1–3. Senior levels 1–5, then the Nested loops unit.',
      'Watch for: heading straight for the flag, and dropping loops when the route gets harder.',
      'Share (3 min): Gr 1–3: "What did you have to collect before the flag would work?" Gr 4–9: "Why was the shortest route to the flag the wrong plan?" Next week these loops go onto the robots.'
    ]),
    robot(9, 'Robot build: loops', ROBOT_PARTS, {
      foundation: {
        novice: ['Wiggle dance', 'Repeat three times: forward, then backward. Change the number and predict what happens.'],
        microbit: ['Beating heart', 'Repeat five times: big heart, pause, small heart, pause.']
      },
      intermediate: {
        novice: ['Drive a square', 'Build it with eight blocks, then rebuild it as repeat 4: forward, turn. Count the blocks saved.'],
        microbit: ['Lighthouse', 'Flash a pattern exactly ten times, then stop on a tick. Then fix a version with the wrong count.']
      },
      senior: {
        novice: ['Two laps', 'Drive the square twice by putting the square loop inside another loop.'],
        microbit: ['Traffic light, upgraded', 'Put the traffic light in forever and flash the get-ready pattern three times with a loop inside it.']
      }
    }, [
      ROBOT_SETUP,
      ROBOT_EDITORS,
      'New this block: the repeat block. On the micro:bit, forever is now allowed.',
      'Watch for: the square not closing because real turns are not exact, forever used where an exact count was asked for, and a missing pause inside the loop.',
      'Showcase (3 min): Two pairs show their result. Ask: "What is inside your loop, and how many times does it run?"',
      'Optional for Gr 5 and up: drive the square on a micro:bit buggy.'
    ]),
    robot(10, 'Robot challenge and showcase', SHOWCASE_PARTS, {
      foundation: {
        novice: ['Patrol guard', 'Drive between two cones and back, three times, using one loop.'],
        microbit: ['Fireworks', 'Draw two or three pictures of a firework and repeat the show four times.']
      },
      intermediate: {
        novice: ['Lap race', 'Complete two laps of a taped rectangle with the fewest blocks.'],
        microbit: ['Bouncing dot', 'Move one light across the grid and back, and repeat it.']
      },
      senior: {
        novice: ['Dance routine', 'Program at least twelve moves using no more than eight blocks.'],
        microbit: ['Heartbeat monitor', 'Beat fast three times, rest, and do that forever, using a loop inside a loop.']
      }
    }, [
      ROBOT_SETUP,
      ROBOT_EDITORS,
      'The build is two minutes shorter this week to leave five minutes for the showcase.',
      'Showcase (5 min): Four pairs demonstrate, at least one from each kit in use.',
      'Term question: "This term you learned sequences, debugging and loops. Which one did your program need most today, and where?"',
      'Optional for Gr 5 and up: run the lap race on a micro:bit buggy.'
    ])
  ];

  function memory(kind) {
    try {
      var store = root[kind];
      if (store && store.getItem && store.setItem) {
        return store;
      }
    } catch (err) {
      // Private mode and some locked browsers throw on storage.
    }
    return null;
  }

  function normalizeBand(value) {
    if (BANDS.indexOf(value) !== -1) {
      return value;
    }
    return '';
  }

  function bandForGrade(grade) {
    var number = Number(grade);
    if (!(number >= 1)) {
      return '';
    }
    if (number >= 7) {
      return 'senior';
    }
    if (number >= 4) {
      return 'intermediate';
    }
    return 'foundation';
  }

  function readBand() {
    var local = memory('localStorage');
    var saved = local && normalizeBand(local.getItem(BAND_KEY));
    if (saved) {
      return saved;
    }
    var session = memory('sessionStorage');
    return (session && normalizeBand(session.getItem(BAND_KEY))) || '';
  }

  function rememberBand(band) {
    var name = normalizeBand(band);
    var local;
    var session;
    if (!name) {
      return;
    }
    local = memory('localStorage');
    if (local) {
      try {
        local.setItem(BAND_KEY, name);
      } catch (err) {
        // Ignore quota errors. The page still uses the band for this visit.
      }
    }
    session = memory('sessionStorage');
    if (session) {
      try {
        session.setItem(BAND_KEY, name);
      } catch (err2) {
        // sessionStorage is optional. localStorage is the returning copy.
      }
    }
  }

  function resolveBand() {
    var session = root.ThinkaClass && root.ThinkaClass.session;
    var fromGrade = bandForGrade(session && session.grade);
    var saved;
    if (fromGrade) {
      return {band: fromGrade, source: 'grade'};
    }
    saved = readBand();
    if (saved) {
      return {band: saved, source: 'saved'};
    }
    return {band: 'foundation', source: 'default'};
  }

  function lessonByWeek(week) {
    var list = root.THINKA_LESSONS || [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].week === Number(week)) {
        return list[i];
      }
    }
    return null;
  }

  function exerciseUrl(href, week, band, levels) {
    var weekNum;
    var count;
    var name;
    var extra;
    href = String(href || '');
    if (!href || href.indexOf('lesson=') !== -1) {
      return href;
    }
    weekNum = Number(week);
    if (!(weekNum >= 1)) {
      weekNum = 1;
    }
    count = Number(levels);
    if (!(count >= 1)) {
      count = 1;
    }
    name = normalizeBand(band) || 'foundation';
    extra = 'lesson=' + weekNum + '&band=' + encodeURIComponent(name) +
        '&lessonLevels=' + count;
    return href + (href.indexOf('?') === -1 ? '?' : '&') + extra;
  }

  function progressKey(week, part) {
    var weekNum = Number(week);
    if (!(weekNum >= 1)) {
      weekNum = 1;
    }
    return 'thinkaLesson_w' + weekNum + '_' + (part || 'explainer');
  }

  root.ThinkaLessons = {
    bandForGrade: bandForGrade,
    resolveBand: resolveBand,
    rememberBand: rememberBand,
    exerciseUrl: exerciseUrl,
    progressKey: progressKey,
    lessonByWeek: lessonByWeek
  };
})(typeof window !== 'undefined' ? window : globalThis);
