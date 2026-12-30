/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Term 1 2027: eight weeks, ids t1wN. Week 1 is Knowing Your Computer.
 * Week 5 keeps the sequencing explainer for Grades 1–3; Grades 4–9 get
 * the route module. Week 6 keeps the algorithm lesson for Grades 1–3;
 * Grades 4–9 get the planner module. Week 7 keeps the loops lesson for
 * Grades 1–3; Grades 4–9 get the tides module. Week 8 keeps Fix-it Depot,
 * the Signal Tower and the showcase piece for Grades 1–3; Grades 4–9 get
 * the launch module. Later weeks register ThinkaModules['<slug>'] and set
 * ready: true.
 */
(function(root) {
  var BANDS = ['foundation', 'intermediate', 'senior'];
  var BAND_KEY = 'thinkaLessonBand';
  var PARTS = [
    {id: 'hook', minutes: 2, label: 'Warm-up'},
    {id: 'explainer', minutes: 5, label: 'Learn'},
    {id: 'exercise', minutes: 10, label: 'Practise'},
    {id: 'share', minutes: 3, label: 'Share'}
  ];

  function cue(hook, watch, wrap) {
    return [
      {id: 'hook', label: 'Hook question', text: hook},
      {id: 'watch', label: 'What to watch for', text: watch},
      {id: 'wrap', label: 'Wrap-up prompt', text: wrap}
    ];
  }

  function soon(week, concept, world, cues) {
    return {
      week: week,
      id: 't1w' + week,
      concept: concept,
      world: world,
      ready: false,
      minutes: 20,
      parts: PARTS,
      cueCard: cues
    };
  }

  function bandsForComputer() {
    return {
      foundation: {
        label: 'Foundation',
        grades: 'Gr 1–3',
        exerciseHref: 'lesson-play.html?week=1&part=exercise',
        exerciseLabel: 'Workshop Hunt',
        earlyHref: 'lesson-play.html?week=1&part=exercise',
        earlyLabel: 'Keep going',
        levels: 1
      },
      intermediate: {
        label: 'Intermediate',
        grades: 'Gr 4–6',
        exerciseHref: 'lesson-play.html?week=1&part=exercise',
        exerciseLabel: 'Parts Quiz',
        earlyHref: 'lesson-play.html?week=1&part=exercise',
        earlyLabel: 'Keep going',
        levels: 1
      },
      senior: {
        label: 'Senior',
        grades: 'Gr 7–9',
        exerciseHref: 'lesson-play.html?week=1&part=exercise',
        exerciseLabel: 'Spec Sheet',
        earlyHref: 'lesson-play.html?week=1&part=exercise',
        earlyLabel: 'Keep going',
        levels: 1,
        terms: [
          {word: 'input', meaning: 'What you tell the computer'},
          {word: 'output', meaning: 'What the computer shows you'}
        ]
      }
    };
  }

  function bandsForMarket(week, labels) {
    return {
      foundation: {
        label: 'Foundation',
        grades: 'Gr 1–3',
        exerciseHref: 'lesson-play.html?week=' + week + '&part=exercise',
        exerciseLabel: labels.foundation,
        earlyHref: 'lesson-play.html?week=' + week + '&part=exercise',
        earlyLabel: 'Keep going',
        levels: 1
      },
      intermediate: {
        label: 'Intermediate',
        grades: 'Gr 4–6',
        exerciseHref: 'lesson-play.html?week=' + week + '&part=exercise',
        exerciseLabel: labels.intermediate,
        earlyHref: 'lesson-play.html?week=' + week + '&part=exercise',
        earlyLabel: 'Keep going',
        levels: 1
      },
      senior: {
        label: 'Senior',
        grades: 'Gr 7–9',
        exerciseHref: 'lesson-play.html?week=' + week + '&part=exercise',
        exerciseLabel: labels.senior,
        earlyHref: 'lesson-play.html?week=' + week + '&part=exercise',
        earlyLabel: 'Keep going',
        levels: 1
      }
    };
  }

  function bandsForSequence() {
    return {
      foundation: {
        label: 'Foundation',
        grades: 'Gr 1–3',
        exerciseHref: 'lesson-play.html?week=5&part=exercise',
        exerciseLabel: 'Karoo trail',
        exerciseNote: 'Then Thinka Quest',
        earlyHref: 'maze3d.html?id=karoo-two-steps&lesson=5',
        earlyLabel: 'More Quest levels',
        levels: 1
      },
      intermediate: {
        label: 'Intermediate',
        grades: 'Gr 4–6',
        exerciseHref: 'lesson-play.html?week=5&part=exercise',
        exerciseLabel: 'Karoo trail',
        earlyHref: 'maze3d.html?id=karoo-long-walk&lesson=5',
        earlyLabel: 'More Quest levels',
        levels: 2
      },
      senior: {
        label: 'Senior',
        grades: 'Gr 7–9',
        exerciseHref: 'lesson-play.html?week=5&part=exercise',
        exerciseLabel: 'Karoo trail',
        earlyHref: 'maze3d.html?id=karoo-this-way&lesson=5',
        earlyLabel: 'More Quest levels',
        levels: 3,
        terms: [
          {word: 'sequence', meaning: 'Steps done in order, one after another'},
          {word: 'algorithm', meaning: 'A step-by-step plan that solves a problem'}
        ]
      }
    };
  }

  root.THINKA_LESSONS = [
    {
      week: 1,
      id: 't1w1',
      concept: 'Knowing Your Computer',
      world: 'workshop',
      ready: true,
      // Education first, then the game, for every grade (lessons/basics.js):
      // Look after it → Meet the parts → Quick check → Fix-it Bench. Grades
      // 1–3 then practise with the Workshop Hunt, Grades 4–9 with bench jobs.
      player: 'basics',
      tracks: {
        early: {grades: [1, 3], player: 'basics', label: 'Knowing Your Computer · Fix-it Bench · Workshop Hunt'},
        studio: {grades: [4, 9], player: 'basics', label: 'Knowing Your Computer · Fix-it Bench'}
      },
      minutes: 20,
      parts: PARTS,
      bands: bandsForComputer(),
      cueCard: cue(
          'What do you think is inside a laptop?',
          'Laptops carried or closed with one hand; anyone who cannot find their name tile',
          'Which part did you use to tell the computer something? Which part showed you the answer?'
      ),
      teacherNotes: [
        'Hook (2 min): Ask what is inside a laptop. Many children are using one for the first time.',
        'Explainer (5 min): Knowing Your Computer. Look after it (clean dry hands, no food or drinks, two hands to carry, gentle keys), tap each part of the laptop, then a quick check. Grades 4–6 add input, brain and memory, output; Grades 7–9 add CPU, RAM and storage.',
        'Fix-it Bench (part of the explainer): open the laptop, follow a keypress, seat the memory and cool the fan, then a first guided job.',
        'Exercise (10 min): Grades 1–3 play the Workshop Hunt. Grades 4–9 fix six bench jobs, then spec a machine on a budget.',
        'Share (3 min): Which part tells the computer something? Which part shows the answer?'
      ]
    },
    {
      week: 2,
      id: 't1w2',
      concept: 'Mouse and Trackpad',
      world: 'veld',
      ready: true,
      player: 'pointer',
      tracks: {
        early: {grades: [1, 3], player: 'pointer'},
        studio: {grades: [4, 9], player: 'precision', label: 'Pixel Forge · Desk Speedrun'}
      },
      minutes: 20,
      parts: PARTS,
      bands: {
        foundation: {
          label: 'Foundation',
          grades: 'Gr 1–3',
          exerciseHref: 'arcade.html?zone=pop&level=1',
          exerciseLabel: 'Firefly Pop 1–2',
          exerciseNote: 'Relax mode is on: no rush',
          earlyHref: 'arcade.html?zone=drag&level=1',
          earlyLabel: 'Bug Squash',
          levels: 2
        },
        intermediate: {
          label: 'Intermediate',
          grades: 'Gr 4–6',
          exerciseHref: 'arcade.html?zone=pop&level=3',
          exerciseLabel: 'Firefly Pop 3–5',
          earlyHref: 'arcade.html?zone=combo&level=1',
          earlyLabel: 'Combo',
          levels: 3
        },
        senior: {
          label: 'Senior',
          grades: 'Gr 7–9',
          exerciseHref: 'arcade.html?zone=pop&level=4',
          exerciseLabel: 'Firefly Pop 4–6',
          earlyHref: 'bonus.html?week=2',
          earlyLabel: 'Keep going',
          levels: 3,
          terms: [
            {word: 'pointer', meaning: 'Where you are pointing'},
            {word: 'drag', meaning: 'Hold, move, then let go'}
          ]
        }
      },
      cueCard: cue(
          'How does the computer know where you are pointing?',
          'Fingers lifting off the trackpad mid-drag; clicking before the ring closes',
          'What was harder, clicking or dragging? What helped?'
      ),
      teacherNotes: [
        'Hook (2 min): How does the computer know where you are pointing?',
        'Explainer (5 min): Move, click, drag, double-click. Intermediate adds right-click, lasso and scroll. Senior practises editor habits.',
        'Exercise (10 min): Foundation Pop 1–2 with Relax, then Drag. Intermediate Pop 3–5 and Combo. Senior Pop 4–6 with grade letters.',
        'Share (3 min): What was harder, clicking or dragging?',
        'Early finishers: Keep going for harder generated patterns, or make a firefly pattern for a classmate.',
        'Grades 4–6 (Pixel Forge): Gesture Gym, three blueprints with a click par, then pick a world and forge a hero.',
        'Grades 7–9 (Desk Speedrun): Selection Mastery, ten Signal OS tasks with splits, then the project folder and hero sprite. Gr 8–9 add CAT file management.'
      ]
    },
    {
      week: 3,
      id: 't1w3',
      concept: 'Keyboard',
      world: 'market',
      ready: true,
      player: 'keyboard',
      tracks: {
        early: {grades: [1, 3], player: 'keyboard'},
        studio: {grades: [4, 9], player: 'keyline', label: 'Stall Rush · Edit Golf'}
      },
      minutes: 20,
      parts: PARTS,
      bands: bandsForMarket(3, {
        foundation: 'Keys Lessons + Zap',
        intermediate: 'Keys Race + Zap',
        senior: 'Keys Code'
      }),
      cueCard: cue(
          'Why are the letters not in A B C order?',
          'Looking down; one-finger hunting; slouching',
          'Which keys have bumps? Why do you think they are there?'
      ),
      teacherNotes: [
        'Hook (2 min): Ask why letters are not in A B C order.',
        'Explainer (5 min): Mirror the keys, find the glow, Space, Enter, Backspace, F and J, sit tall.',
        'Exercise (10 min): Market hunt, then Keys, Zap or Catch from the lesson.',
        'Share (3 min): Which keys have bumps?',
        'Grades 4–6 (Stall Rush): Key Warm-up, eight customers with a patience clock, then name the game and cast the rival and collectible.',
        'Grades 7–9 (Edit Golf): Text Navigation drills, six holes with a stroke par and the mouse parked, then the title, header and cast. Gr 8–9 add CAT Doc Lab.'
      ]
    },
    {
      week: 4,
      id: 't1w4',
      concept: 'Typing',
      world: 'market',
      ready: true,
      player: 'typing',
      tracks: {
        early: {grades: [1, 3], player: 'typing'},
        studio: {grades: [4, 9], player: 'rush', label: 'Evening Rush · Code Blueprint'}
      },
      minutes: 20,
      parts: PARTS,
      bands: bandsForMarket(4, {
        foundation: 'Lessons + Combo',
        intermediate: 'Keys Race + Code',
        senior: 'Keys Code'
      }),
      cueCard: cue(
          'Is the mouse or the keyboard quicker? When?',
          'Speed over accuracy; Caps Lock left on instead of Shift',
          'Tell your partner one shortcut you used today.'
      ),
      teacherNotes: [
        'Hook (2 min): Ask when keys beat the mouse.',
        'Explainer (5 min): Shift for capitals, a short word, then mouse and keys together.',
        'Exercise (10 min): Evening rush, then Race, Combo or Code.',
        'Share (3 min): One shortcut or capital-letter trick.',
        'Grades 4–6 (Evening Rush): the 60-second benchmark and the net-speed hook, two customer waves with the grade accuracy floor, then the story card and the sound palette.',
        'Grades 7–9 (Code Blueprint): the same benchmark, type the cart v0.0 skeleton (Gr 9 types a spec first), then the opening screen and sfx(). Gr 8–9 add CAT Market Ledger.',
        'Projector moment: Market Dash finals. Open it from the live board (Market Dash); children join from the lesson HUD.'
      ]
    },
    {
      week: 5,
      id: 't1w5',
      concept: 'Sequencing',
      // Child-facing title: the real word, then what it means.
      title: 'Sequencing: steps in order',
      world: 'karoo',
      ready: true,
      player: 'sequence',
      // Gr 1–3 keep the sequence lesson. The Grade 6 / Grade 7 split is
      // explicit: Grades 4–6 are the Arcade Crew (Studio Blocks trails),
      // Grades 7–9 the Studio Crew (Signal Relays, CAT Network Lab for 8–9).
      tracks: {
        early: {grades: [1, 3], player: 'sequence'},
        arcade: {grades: [4, 6], player: 'route', crew: 'arcade', label: 'Karoo Trails · Level 1'},
        studio: {grades: [7, 9], player: 'route', crew: 'studio', label: 'Signal Relays · Level 1'}
      },
      minutes: 20,
      parts: PARTS,
      bands: bandsForSequence(),
      cueCard: cue(
          'How would you tell a friend the way to the tuck shop, one step at a time?',
          'Pressing Run before every step is placed. Ask them to point at each step first',
          'What happened when you swapped two steps?'
      ),
      teacherNotes: [
        'Hook (2 min): Ask how to tell a friend the way, one step at a time.',
        'Explainer (5 min): Play the five scenes. The last scene opens Thinka Quest on its own.',
        'Exercise (10 min): Foundation pairs play one Thinka Quest level. Intermediate plays two. Senior plays three.',
        'Share (3 min): What happens if the order changes?',
        'Grades 4–6 (Arcade Crew, Karoo Trails): fill a missing block and fix a swapped order, three Studio Blocks trails with par and a block cap (Gr 4 move/turn on 8×6, Gr 5 + move n and a drop on 10×7, Gr 6 + say and drops in order on 12×8 with Peek at the code), then paint Level 1 (solver-checked) and its intro. Cart v0.1.',
        'Grades 7–9 (Studio Crew, Signal Relays): a Parsons problem and a relay trace, three relay puzzles with size and speed par, then Level 1 in the console map editor. Gr 8–9 add the CAT Network Lab (ping the hub, LAN vs WAN, IP addressing, fix a broken route; Gr 9 takes a URL apart).',
        'Projector moment: the Relay par board (smallest solutions per puzzle).'
      ]
    },
    {
      week: 6,
      id: 't1w6',
      concept: 'Algorithms',
      // Child-facing title: the real word, then what it means.
      title: 'Algorithms: step-by-step plans',
      world: 'garden',
      ready: true,
      player: 'algorithm',
      // Gr 1–3 keep the algorithm lesson. Grades 4–6 are the Arcade Crew
      // (Fynbos Garden bot + rules), Grades 7–9 the Studio Crew (Gr 7 jump
      // relays + chase(e); Gr 8–9 the CAT Seed Bank + score()).
      tracks: {
        early: {grades: [1, 3], player: 'algorithm'},
        arcade: {grades: [4, 6], player: 'planner', crew: 'arcade', label: 'Fynbos Garden · Rules'},
        studio: {grades: [7, 9], player: 'planner', crew: 'studio', label: 'Relays · Seed Bank · rules in code'}
      },
      minutes: 20,
      parts: PARTS,
      bands: bandsForMarket(6, {
        foundation: 'Garden plan',
        intermediate: 'Garden plan',
        senior: 'Garden plan'
      }),
      cueCard: cue(
          'What are the steps to make a sandwich? Is there more than one way?',
          'Guess-and-run loops. Ask them to show the plan with a finger first',
          'Two different plans both reached the goal. Are both algorithms?'
      ),
      teacherNotes: [
        'Hook (2 min): Sandwich steps. Is there more than one way?',
        'Explainer (5 min): Recipe order, trace the path, pick the shorter plan.',
        'Exercise (10 min): Plan then run, then a Thinka Quest level.',
        'Share (3 min): Are both plans algorithms?',
        'Grades 4–6 (Arcade Crew, Fynbos Garden): be the comparators of a sorting network, pick the one rule that works in two gardens, then three garden-bot puzzles where one plan must pass every test garden (Gr 4 one if on 8×6, Gr 5 if/else and move n on 10×7, Gr 6 else if and and on 12×8 with Peek at the code). Then choose the game rules (win, rival, power-up, scoring) with a live preview of their own Level 1. Cart v0.2.',
        'Grades 7–9 (Studio Crew): linear then binary search on the Seed Bank. Gr 7: three Signal Relays with jumps (filter zeros, max of two, countdown) then write the rival as chase(e, hero). Gr 8–9: the CAT Desk Seed Bank, three customer requests answered with queries (Gr 8 AND, field types and a sort; Gr 9 OR, ranges, contains and Count), a design round (data types and the primary key), then score() in the Signal Console (Gr 8 points per item, Gr 9 a multiplier and the power-up). The preview plays their own Level 1 with their code. Cart v0.2.',
        'Projector moment: Higher/Lower rematch, the whole class against the teacher.'
      ]
    },
    {
      week: 7,
      id: 't1w7',
      concept: 'Loops',
      // Child-facing title: the real word, then what it means.
      title: 'Loops: do it again',
      world: 'coast',
      ready: true,
      player: 'loops',
      // Gr 1–3 keep the loops lesson. Grades 4–6 are the Arcade Crew
      // (Tidepool Coast loop puzzles + spawns, frames and the twist),
      // Grades 7–9 the Studio Crew (console loops in TIC(); Gr 8–9 the CAT
      // Survey Loop).
      tracks: {
        early: {grades: [1, 3], player: 'loops'},
        arcade: {grades: [4, 6], player: 'tides', crew: 'arcade', label: 'Tidepool Coast · Spawns & twist'},
        studio: {grades: [7, 9], player: 'tides', crew: 'studio', label: 'Game loop · collisions · Survey Loop'}
      },
      minutes: 20,
      parts: PARTS,
      bands: bandsForMarket(7, {
        foundation: 'Tide trail',
        intermediate: 'Tide trail',
        senior: 'Tide trail'
      }),
      cueCard: cue(
          'Say clap six times, then say repeat six times: clap. Which was easier?',
          'Moves placed under the repeat block instead of inside it',
          'It works with eight blocks and with two. Why might two be better?'
      ),
      teacherNotes: [
        'Hook (2 min): Clap six times, then repeat six times.',
        'Explainer (5 min): Wave pattern, fold a repeat, set the lighthouse count.',
        'Exercise (10 min): Pick the shorter loop, then a Thinka Quest level.',
        'Share (3 min): Why might two blocks beat eight?',
        'Grades 4–6 (Arcade Crew, Tidepool Coast): spot where the pattern starts again and fold twelve blocks into repeat 3, match the lighthouse jobs to repeat, forever and every 2 s, then three loop puzzles where the block cap can only be met with a loop (Gr 4 repeat n on 8×6, Gr 5 move n, crab waves and forever on 10×7, Gr 6 nested loops and a two-frame walk on 12×8 with Peek at the code). Then choose the spawn rhythm, frame 2 of the walk and a bonus twist (speed ramp, wave pattern or collectible combo) with a live preview of their own Level 1. Cart v0.3.',
        'Grades 7–9 (Studio Crew, Signal Console): TIC() made visible at 30 frames a second, then a for loop over an array of crabs. Gr 7: draw every crab, move every crab, the collision loop. Gr 8: timed spawns capped by the W1 machine, a collect loop, then the CAT Desk Survey Loop (fair and leading questions, answer types, cleaning, COUNTIF and AVERAGE, a bar chart, a decision). Gr 9: a spawn wave, removing safely while looping, and the Survey Loop with sampling bias and a misleading axis. Then the spawn rhythm and twist in code (Gr 9 writes twist()). Cart v0.3.',
        'Projector moment: Loop golf, the smallest block count for the hardest tide puzzle, by team.'
      ]
    },
    {
      week: 8,
      id: 't1w8',
      concept: 'Debugging',
      // Child-facing title: the real word, then what it means.
      title: 'Debugging: find and fix bugs',
      world: 'depot',
      ready: true,
      player: 'debug',
      // Gr 1–3 keep Fix-it Depot, the Signal Tower and then make their
      // showcase piece. Grades 4–6 are the Arcade Crew (the Gremlin in their
      // own Studio Blocks cart, Tower Run, Fix it, polish, Snap and Launch),
      // Grades 7–9 the Studio Crew (the same in their own console code; Gr
      // 8–9 the CAT Safe Launch as lamp 8).
      tracks: {
        early: {grades: [1, 3], player: 'debug'},
        arcade: {grades: [4, 6], player: 'launch', crew: 'arcade', label: 'Signal Tower · Fix it · Launch'},
        studio: {grades: [7, 9], player: 'launch', crew: 'studio', label: 'Tower Run · Fix it · Safe Launch'}
      },
      minutes: 20,
      parts: PARTS,
      bands: bandsForMarket(8, {
        foundation: 'Signal Tower',
        intermediate: 'Signal Tower',
        senior: 'Signal Tower'
      }),
      cueCard: cue(
          'Have you ever followed instructions that had a mistake in them?',
          'Deleting everything, or changing several blocks at once. One change, then run',
          'Why do we predict where it stops before we press Run?'
      ),
      teacherNotes: [
        'Hook (2 min): Read steps with one mistake. Children say bug.',
        'Explainer (5 min): Watch the signal stop, tap the bug, fix one step, run.',
        'Exercise (10 min): Signal Tower checkpoint lights one lamp per challenge.',
        'Share (3 min): Why predict where it stops before Run?',
        'Grades 1–3: after the Signal Tower lights, each child makes a showcase piece for the parent report (about 3 minutes): Gr 1 a stamped scene, Gr 2 a stamped scene or a three-picture story, Gr 3 a Turtle picture or a story.',
        'Grades 4–6 (Arcade Crew): the Gremlin hides one bug in a copy of their own cart; the tests stop purple on their own Level 1. Then Tower Run (eight lamps, one per week, timed with splits), Fix it (Gr 4 a swapped or missing block, Gr 5 + a loop count off by one, Gr 6 + a wrong comparison or a missing collision) and a bug log line, then polish, play, Snap and Launch v1.0.',
        'Grades 7–9 (Studio Crew): the same in their own console code with Run checks and Step mode (Gr 7 x -= 1 or a misspelled variable, Gr 8 + an off-by-one loop and a wrong comparison, Gr 9 two bugs that interact, both logged). Gr 8–9: lamp 8 is the CAT Desk Safe Launch (phishing inbox, launch checklist, passphrase).',
        'Share (5 min): Play-Swap from the live board (Arcade panel). Every laptop opens a classmate\'s game, never their own; Grades 1–3 get a game marked easy enough. Children leave a kind word or a bug report, then Swap.'
      ]
    }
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

  function trackForGrade(lesson, grade) {
    var tracks = lesson && lesson.tracks;
    var number = Number(grade) || 0;
    var key;
    var track;
    if (!tracks) {
      return {player: (lesson && lesson.player) || 'sequence'};
    }
    for (key in tracks) {
      if (!Object.prototype.hasOwnProperty.call(tracks, key)) {
        continue;
      }
      track = tracks[key];
      if (track && number >= track.grades[0] && number <= track.grades[1]) {
        return track;
      }
    }
    return tracks.early || {player: lesson.player};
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
        // Ignore quota errors.
      }
    }
    session = memory('sessionStorage');
    if (session) {
      try {
        session.setItem(BAND_KEY, name);
      } catch (err2) {
        // sessionStorage is optional.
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
    return 'thinkaLesson_t1w' + weekNum + '_' + (part || 'explainer');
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

  root.ThinkaLessons = {
    bandForGrade: bandForGrade,
    trackForGrade: trackForGrade,
    resolveBand: resolveBand,
    rememberBand: rememberBand,
    exerciseUrl: exerciseUrl,
    progressKey: progressKey,
    lessonByWeek: lessonByWeek
  };
})(typeof window !== 'undefined' ? window : globalThis);
