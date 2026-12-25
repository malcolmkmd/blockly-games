<cursor_untrusted_data_1337 source="ReadCanvas">

Canvas "Thinka 2027 — Term 1 Curriculum & Lesson Plan" (https://cursor.com/canvas/store-463a22eb-73db-4cc0-bb3e-0fa897cc5cd0/c5a1c222-e1a7-45b3-b9ce-39d336e388b7):

import {
  Callout,
  Checklist,
  CodeBlock,
  Page,
  Properties,
  Section,
  Segmented,
  Steps,
  Table,
  TableOfContents,
  Text,
  useState,
} from "grok/canvas";

type BandId = "foundation" | "intermediate" | "senior";

interface WeekPlan {
  week: string;
  topic: string;
  flow: string;
  target: string;
  outcome: string;
}

interface GradePlan {
  grade: string;
  label: string;
  band: BandId;
  summary: string;
  weeks: WeekPlan[];
}

const OVERVIEW_PROPS = [
  {
    label: "Term window",
    value: "February–March 2027 (8 teaching weeks; no classes in January)",
  },
  {
    label: "Platforms in use",
    value: "Thinka Blockly Games (offline), Novice Bots, TIC-80, unplugged activities",
  },
  {
    label: "Excluded for now",
    value: "Resolute and Rodocodo (paused for 2027)",
  },
  {
    label: "Lesson structure",
    value: "Extremely interactive 20-minute core (2m Hook, 5m interactive Explainer, 10m Exercise, 3m Share) plus hands-on practice",
  },
  {
    label: "Lesson authoring",
    value: "Designed with Claude as offline HTML/JS modules wired into Thinka's class server",
  },
  {
    label: "Facilitator workflow",
    value: "Zero-prep launch, on-screen pacing cues, and live per-child progress board (who is done vs stuck)",
  },
  {
    label: "Term 1 assessment",
    value: "Continuous mastery tracking (accuracy, retries, WPM, 1–3 stars) feeding the Week 8 progress report CSV",
  },
];

const TOC_ITEMS = [
  { label: "Term 1 overview", id: "overview" },
  { label: "8-week Term 1 spine", id: "spine" },
  { label: "Grade-by-grade lesson plan (Grades 1–9)", id: "grades" },
  { label: "Per-child progress & mastery tracking", id: "tracking" },
  { label: "Making classes easier for facilitators", id: "facilitators" },
  { label: "Claude lesson-design brief", id: "claude-brief" },
  { label: "Build readiness", id: "readiness" },
  { label: "Term 1 progress report rubric", id: "rubric" },
];

const MASTERY_METRICS: string[][] = [
  [
    "Knowing your computer (W1)",
    "Interactive click-the-part & safe-care mini-challenges",
    "Correct on 1st try, total attempts, time to complete",
    "1–3 stars + flags learners who still need sign-in help",
  ],
  [
    "Mouse & trackpad (W2)",
    "Thinka Arcade (Catch, Pop, Combo)",
    "Hit rate (%), drag accuracy, missed targets, levels cleared",
    "1–3 stars + flags fine-motor / trackpad difficulty",
  ],
  [
    "Keyboard & typing (W3–W4)",
    "Thinka Keys (Lessons, Race, Code)",
    "Accuracy (%), WPM, most-missed keys, completed tracks",
    "1–3 stars + shows exact weak keys per child",
  ],
  [
    "Coding exercises (W5–W7)",
    "Blockly Lessons + Maze / Turtle / Bird / Movie / Pond / TIC-80",
    "Attempts per level, block efficiency (optimal vs extra blocks), hints used, levels finished",
    "1–3 stars + distinguishes breezing through vs trial-and-error",
  ],
  [
    "Debugging & checkpoint (W8)",
    "Maze Debug / Reboot / TIC-80 fix-it",
    "Bugs fixed on 1st/2nd run, time stuck on one level",
    "Auto-fills Term 1 report draft in `thinka-progress.csv`",
  ],
];

const FACILITATOR_STEPS = [
  {
    title: "1. One-click Start Today's Lesson",
    detail: "Facilitator opens the teacher laptop, picks the class and week, and all learner laptops automatically land on today's interactive lesson for that grade — no hunting for links or URLs.",
  },
  {
    title: "2. Three-bullet facilitator cue card",
    detail: "Each week shows a short on-screen prompt for the facilitator: the 2-minute hook question to ask aloud, what to watch for during the 10-minute exercise, and one 3-minute wrap-up prompt.",
  },
  {
    title: "3. Live class board (auto-refreshes every 5–10s)",
    detail: "On the teacher laptop (`class.html`), each learner updates automatically over local Wi-Fi: Done (with 1–3 star badge), Working (active scene/level), Needs Help (auto-flagged on 3+ consecutive wrong tries, >90s idle on one step, or student tapping Help), or Not signed in.",
  },
  {
    title: "4. Automatic sign-out & one-click Term 1 export",
    detail: "Learners tap Done to clear the laptop for the next class. At the end of Week 8, `/class/api/export.csv` exports `thinka-progress.csv` with per-week `wN_stars`, `wN_accuracy`, `wN_attempts`, `wN_timeSec`, `wN_needsHelp`, and Keys `wpm`/`accuracy` ready for parent reports.",
  },
];

const CLAUDE_BRIEF = `You are building an interactive offline lesson module for Thinka Coding & Robotics (Grades 1–9).

TARGET
- File: appengine/lessons/<slug>.js (plus optional appengine/lessons/<slug>.css)
- Week: [e.g. Week 1 — Knowing Your Computer]
- Duration: 20-minute core (2m Hook, 5m Interactive Explainer, 10m Guided Exercise, 3m Share)

HARD OFFLINE & UX CONSTRAINTS
- Plain browser JS wrapped in an IIFE: (function(root) { ... })(window)
- Zero bundlers, zero ES import/export, zero external libraries/CDNs, zero network calls. Works identically on file:// offline ZIP and the local Start Class server.
- Inline SVG + CSS animations only (no external images, no audio/voice-over).
- Extremely interactive: every scene requires the child to click, drag, type, or test something — never passive slides.
- Low-text by band:
  - foundation (Gr 1–3): 0–2 word cue
  - intermediate (Gr 4–6): 3–5 word label
  - senior (Gr 7–9): 1 short sentence + optional terms cards
- Touch + mouse + 1024x600 laptop friendly: use pointerdown/click, >=48x48px tap targets, no scrolling, clean up all timers on scene change.
- Testable: respect ctx.fast (shrink animations to ~30ms when true).

EXACT MODULE CONTRACT (drops straight into lesson-play.html)
(function(root) {
  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules['<slug>'] = {
    id: '<slug>',
    scenes: function(band) {
      // Return 4–6 interactive scenes adapted to 'foundation' | 'intermediate' | 'senior'
      return [
        {
          id: 'scene-id',
          caption: 'Short label',
          setup: function(ctx) {
            // Mount UI into ctx.root (empty stage div)
            // Helpers: ctx.root, ctx.band, ctx.fast, ctx.robot(),
            //   ctx.setFace('asleep'|'happy'|'wave'|'bump'|'cheer'),
            //   ctx.board(spec), ctx.slotsHtml(), ctx.paletteHtml(), ctx.play()
            // Telemetry & flow:
            //   ctx.recordAttempt(ok, meta)  // logs try + optional {accuracyPct, wpm, ...}
            //   ctx.hint(shortText)          // gentle hint + logs hint/wrong attempt
            //   ctx.onCleanup(fn)            // clears timers/listeners on Replay/scene change
            //   ctx.done()                   // unlocks Next (intermediate scenes)
            //   ctx.finish()                 // final scene: saves completion + 1–3 stars + metrics,
            //                                // plays 1.5s cheer hand-off straight into the exercise
          }
        }
      ];
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

WIRING AFTER OUTPUT
1. Register week in appengine/lessons/outline.js (week, concept, ready: true, player: '<slug>', per-band exerciseHref/earlyHref/levels, teacherNotes).
2. Add week entry to appengine/common/progress_catalog.json so class.html live board + export.csv pick it up automatically.`;

const TERM_SPINE: string[][] = [
  [
    "Week 1",
    "Knowing your computer",
    "Laptop parts, safe power on/off, care rules, signing in to Thinka (picture password or PIN)",
    "Unplugged + Class server",
  ],
  [
    "Week 2",
    "Mouse & trackpad skills",
    "Pointing, clicking, double-clicking, dragging, dropping, and precision control",
    "Thinka Arcade",
  ],
  [
    "Week 3",
    "Keyboard & typing basics",
    "Posture, home row, Space, Enter, Backspace, Shift, and finding keys accurately",
    "Thinka Keys",
  ],
  [
    "Week 4",
    "Typing fluency & navigation",
    "Accuracy, speed, coding symbols (older grades), and smooth window/app navigation",
    "Thinka Keys Race / Code",
  ],
  [
    "Week 5",
    "Sequencing",
    "Step-by-step instructions where order matters (uses the built Week 1 Blockly explainer)",
    "Blockly Lessons + Maze / Pond / TIC-80",
  ],
  [
    "Week 6",
    "Algorithms & planning",
    "Planning a solution before building it; breaking a goal into clear steps",
    "Maze / Puzzle / Turtle / Pond / TIC-80",
  ],
  [
    "Week 7",
    "Loops & patterns",
    "Spotting repetition and shortening code with repeat blocks or loops; intro robotics/game loop",
    "Maze / Turtle / Bird / Novice Bots / TIC-80",
  ],
  [
    "Week 8",
    "Debugging & Term 1 checkpoint",
    "Finding and fixing broken steps, short show-and-tell, and Term 1 progress report sign-off",
    "Maze Debug / Reboot + `thinka-progress.csv`",
  ],
];

const GRADE_PLANS: GradePlan[] = [
  {
    grade: "g1",
    label: "Grade 1",
    band: "foundation",
    summary:
      "Focus: gentle laptop confidence, mouse control, finding letters on the keyboard, and first sequencing puzzles.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "Name screen, keyboard, trackpad; safe carry & open/close; practise tapping name + 2-animal picture password.",
        target: "Unplugged + Thinka Sign-in",
        outcome: "Opens laptop safely and signs in with help.",
      },
      {
        week: "W2",
        topic: "Mouse & trackpad skills",
        flow: "Point, click, and drag objects cleanly without rushing.",
        target: "Arcade Catch (Levels 1–3)",
        outcome: "Moves cursor accurately and completes drag-and-click tasks.",
      },
      {
        week: "W3",
        topic: "Keyboard & typing basics",
        flow: "Find letters on the keyboard, use Space and Enter, sit comfortably.",
        target: "Keys Lessons 1–2",
        outcome: "Locates common letters and presses Enter/Space independently.",
      },
      {
        week: "W4",
        topic: "Typing & mouse combo",
        flow: "Short timed letter practice plus Arcade Pop for click precision.",
        target: "Keys Lessons 3–4 + Arcade Pop 1–2",
        outcome: "Switches smoothly between keyboard and trackpad.",
      },
      {
        week: "W5",
        topic: "Sequencing",
        flow: "Play 5-scene Sequencing explainer, then guide the character step by step.",
        target: "Lessons W1 + `maze_g1_sequence` (1–5)",
        outcome: "Orders arrow blocks to reach a goal.",
      },
      {
        week: "W6",
        topic: "Algorithms & turns",
        flow: "Act out left/right turns unplugged, then plan paths before running.",
        target: "`maze_g1_turns` (1–5) + Puzzle",
        outcome: "Plans turns and steps before pressing Run.",
      },
      {
        week: "W7",
        topic: "Patterns & repetition",
        flow: "Spot repeated steps in short paths and finish the turns track.",
        target: "`maze_g1_turns` (6–10) + unplugged movement",
        outcome: "Recognises repeated steps in a sequence.",
      },
      {
        week: "W8",
        topic: "Debugging & checkpoint",
        flow: "Fix swapped or missing arrows, share favourite level, export progress.",
        target: "`maze_g1_debug` (1–4) + CSV snapshot",
        outcome: "Spots and fixes a single wrong step.",
      },
    ],
  },
  {
    grade: "g2",
    label: "Grade 2",
    band: "foundation",
    summary:
      "Focus: independent sign-in, accurate mouse/keyboard control, longer sequences, first loops, and intro Novice Bots.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "Recap laptop parts (input vs output), care rules, and independent picture-password sign-in.",
        target: "Unplugged + Thinka Sign-in",
        outcome: "Signs in and signs out independently.",
      },
      {
        week: "W2",
        topic: "Mouse & trackpad skills",
        flow: "Precision clicking, dragging, and quick target tracking.",
        target: "Arcade Catch (3–6) + Pop (1–3)",
        outcome: "Controls cursor accurately under light time pressure.",
      },
      {
        week: "W3",
        topic: "Keyboard & typing basics",
        flow: "Home-row posture, Backspace, Shift, and steady two-hand typing.",
        target: "Keys Lessons 3–5",
        outcome: "Uses both hands and corrects typos with Backspace.",
      },
      {
        week: "W4",
        topic: "Typing fluency",
        flow: "Build steady accuracy on short words and complete first typing race.",
        target: "Keys Lessons 6–8 + Race 1",
        outcome: "Types simple words accurately without hunting every key.",
      },
      {
        week: "W5",
        topic: "Sequencing",
        flow: "Run Sequencing explainer and tackle longer multi-turn paths.",
        target: "Lessons W1 + `maze_g2_sequence-long` (1–5)",
        outcome: "Builds accurate multi-step programs.",
      },
      {
        week: "W6",
        topic: "Algorithms & planning",
        flow: "Trace the route aloud with a partner before snapping blocks.",
        target: "`maze_g2_sequence-long` (6–10)",
        outcome: "Explains a planned route before testing it.",
      },
      {
        week: "W7",
        topic: "Loops & Novice Bots intro",
        flow: "Replace repeated arrows with a Repeat block; test simple forward/turn commands on Novice Bots.",
        target: "`maze_g2_repeat` (1–5) + Novice Bots",
        outcome: "Uses a repeat loop to shorten a path.",
      },
      {
        week: "W8",
        topic: "Debugging & checkpoint",
        flow: "Fix broken loop counts and turns; share one working level; export Term 1 CSV.",
        target: "`maze_g2_debug-loops` (1–4) + CSV snapshot",
        outcome: "Finds and fixes bugs inside a loop.",
      },
    ],
  },
  {
    grade: "g3",
    label: "Grade 3",
    band: "foundation",
    summary:
      "Focus: hardware vs software basics, confident two-hand typing, nested loops, intro Turtle, and Novice Bots patterns.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "Hardware vs software sorting activity, laptop care, and fast class sign-in.",
        target: "Unplugged IPO sort + Thinka Sign-in",
        outcome: "Distinguishes hardware from software and signs in solo.",
      },
      {
        week: "W2",
        topic: "Mouse & trackpad mastery",
        flow: "Fast drag-and-drop accuracy and combo control.",
        target: "Arcade Combo (Levels 1–4)",
        outcome: "Navigates menus and drags blocks cleanly at pace.",
      },
      {
        week: "W3",
        topic: "Keyboard & typing basics",
        flow: "Full home-row and top/bottom row reach with Shift for capitals.",
        target: "Keys Lessons 5–8",
        outcome: "Types full sentences with capitals and punctuation.",
      },
      {
        week: "W4",
        topic: "Typing fluency",
        flow: "Accuracy-first typing races and basic keyboard navigation.",
        target: "Keys Race 1–3",
        outcome: "Completes Keys Race 1–3 with steady accuracy.",
      },
      {
        week: "W5",
        topic: "Sequencing & efficiency",
        flow: "Sequencing explainer (with sequence/algorithm cards) into collect-and-repeat challenges.",
        target: "Lessons W1 + `maze_g3_repeat-collect` (1–5)",
        outcome: "Combines sequencing with goal collection.",
      },
      {
        week: "W6",
        topic: "Algorithms with Turtle",
        flow: "Plan simple geometric shapes (square, stairs) before coding them.",
        target: "Turtle Levels 1–2",
        outcome: "Translates a drawn shape into ordered move/turn blocks.",
      },
      {
        week: "W7",
        topic: "Nested loops & Novice Bots",
        flow: "Put a loop inside a loop; run a patterned route on Novice Bots.",
        target: "`maze_g3_nested-loops` (1–4) + Novice Bots",
        outcome: "Uses nested loops to reduce block count.",
      },
      {
        week: "W8",
        topic: "Debugging & checkpoint",
        flow: "Optimise messy code, tackle early Reboot debugging puzzles, export CSV.",
        target: "`maze_g3_optimise` (1–4) + Reboot 1–2",
        outcome: "Shortens and debugs a multi-loop program.",
      },
    ],
  },
  {
    grade: "g4",
    label: "Grade 4",
    band: "intermediate",
    summary:
      "Focus: input/output & shortcuts, touch-typing habits, until/if-path logic, Bird conditionals, and Novice Bots sensors.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "Input, processing, output, and storage basics; set up class sign-in (PIN optional).",
        target: "Unplugged + Thinka Sign-in",
        outcome: "Explains how input becomes output on a laptop.",
      },
      {
        week: "W2",
        topic: "Mouse & shortcut skills",
        flow: "Right-click, drag selection, and essential shortcuts (Copy, Paste, Undo) plus Arcade precision.",
        target: "Arcade Combo (3–6) + shortcut drill",
        outcome: "Uses Undo/Copy/Paste and precise drag control.",
      },
      {
        week: "W3",
        topic: "Keyboard & typing skills",
        flow: "Touch-typing rhythm without looking down; accuracy before speed.",
        target: "Keys Race 2–4",
        outcome: "Maintains home-row position through a full race.",
      },
      {
        week: "W4",
        topic: "Typing for coding",
        flow: "Finish Race levels and introduce brackets, numbers, and symbols.",
        target: "Keys Race 4–5 + Keys Code 1",
        outcome: "Types basic coding symbols without hesitation.",
      },
      {
        week: "W5",
        topic: "Sequencing & repeat-until",
        flow: "Sequencing explainer (Intermediate band) into repeat-until mazes.",
        target: "Lessons W1 + `maze_g4_until` (1–3)",
        outcome: "Uses repeat-until loops to reach a goal.",
      },
      {
        week: "W6",
        topic: "Algorithms & branching",
        flow: "Write pseudocode on paper for a path decision, then build it.",
        target: "`maze_g4_if-path` (1–3)",
        outcome: "Uses if-path conditions to handle turns automatically.",
      },
      {
        week: "W7",
        topic: "Loops, Bird & Novice Bots",
        flow: "Combine angles and conditions in Bird; introduce sensor decisions on Novice Bots.",
        target: "Bird Levels 1–3 + Novice Bots",
        outcome: "Applies conditional logic to both screen and robot tasks.",
      },
      {
        week: "W8",
        topic: "Debugging & checkpoint",
        flow: "Solve Reboot Act 1 debugging challenges, share solutions, export Term 1 CSV.",
        target: "Reboot Act 1 (1–4) + CSV snapshot",
        outcome: "Traces code line by line to isolate a bug.",
      },
    ],
  },
  {
    grade: "g5",
    label: "Grade 5",
    band: "intermediate",
    summary:
      "Focus: inside a computer (CPU/RAM/storage), coding-symbol typing, if-else logic, coordinates in Movie, and debugging.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "CPU, RAM, storage, and operating system roles; safe shutdown and class sign-in.",
        target: "Unplugged system diagram + Sign-in",
        outcome: "Explains the difference between memory (RAM) and storage.",
      },
      {
        week: "W2",
        topic: "Mouse, windows & shortcuts",
        flow: "Efficient window switching, zoom, selection, and Arcade speed drill.",
        target: "Arcade (all 5 games, Levels 4–6)",
        outcome: "Navigates apps and workspace quickly with few wasted clicks.",
      },
      {
        week: "W3",
        topic: "Typing speed & accuracy",
        flow: "Baseline WPM check and error-reduction practice.",
        target: "Keys Race 3–5",
        outcome: "Records a Term 1 typing speed and accuracy baseline.",
      },
      {
        week: "W4",
        topic: "Coding-symbol typing",
        flow: "Practise parentheses, semicolons, quotes, and operators.",
        target: "Keys Code 1–3",
        outcome: "Types code snippets cleanly with accurate symbols.",
      },
      {
        week: "W5",
        topic: "Sequencing & if-else",
        flow: "Sequencing recap into two-way decision making.",
        target: "Lessons W1 + `maze_g5_if-else` + Bird 3–4",
        outcome: "Builds programs that choose between two branches.",
      },
      {
        week: "W6",
        topic: "Algorithms & coordinates",
        flow: "Plan an animated scene on a coordinate grid before building.",
        target: "Movie Levels 1–2",
        outcome: "Uses x/y coordinates to position shapes accurately.",
      },
      {
        week: "W7",
        topic: "Loops, time & Novice Bots",
        flow: "Animate movement with `time` in Movie; run a multi-step Novice Bots challenge.",
        target: "Movie Levels 3–4 + Novice Bots",
        outcome: "Connects changing values to motion in code and robotics.",
      },
      {
        week: "W8",
        topic: "Debugging & checkpoint",
        flow: "Mid-level Reboot debugging puzzles, peer code check, Term 1 CSV export.",
        target: "Reboot Levels 4–7 + CSV snapshot",
        outcome: "Debugs logic errors independently and explains the fix.",
      },
    ],
  },
  {
    grade: "g6",
    label: "Grade 6",
    band: "intermediate",
    summary:
      "Focus: file systems & digital safety, code-fluent typing, wall-following logic, and crossing from blocks to JavaScript in Pond Tutor.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "Files, folders, backups, and strong password habits; class sign-in.",
        target: "Unplugged + Thinka Sign-in",
        outcome: "Organises files cleanly and explains backup & password hygiene.",
      },
      {
        week: "W2",
        topic: "Workflow & mouse precision",
        flow: "Keyboard-plus-mouse workflow, shortcuts, and quick Arcade warm-up.",
        target: "Arcade Level 6 challenge + shortcut set",
        outcome: "Uses keyboard shortcuts automatically during class tasks.",
      },
      {
        week: "W3",
        topic: "Typing fluency",
        flow: "Sustained accuracy on upper Keys Race levels.",
        target: "Keys Race 4–5",
        outcome: "Types smoothly without looking at the keyboard.",
      },
      {
        week: "W4",
        topic: "JavaScript-ready typing",
        flow: "Master curly braces, parentheses, semicolons, and comparison operators.",
        target: "Keys Code 2–5",
        outcome: "Types JavaScript punctuation accurately on first attempt.",
      },
      {
        week: "W5",
        topic: "Sequencing & wall-follow",
        flow: "Apply algorithm thinking to complex maze navigation.",
        target: "Lessons W1 + `maze_g8_wall-follow` + Pond Tutor 1–2",
        outcome: "Solves a general maze rule rather than hard-coding one path.",
      },
      {
        week: "W6",
        topic: "Algorithms: blocks to JS",
        flow: "Solve in blocks, then read and edit the matching JavaScript in Pond Tutor.",
        target: "Pond Tutor Levels 3–4",
        outcome: "Reads simple JavaScript function calls (`cannon(angle, range)`).",
      },
      {
        week: "W7",
        topic: "Loops & autonomous bots",
        flow: "Write `while` loops in Pond Tutor; design an autonomous Novice Bots task.",
        target: "Pond Tutor Levels 5–6 + Novice Bots",
        outcome: "Writes a working loop in text JavaScript.",
      },
      {
        week: "W8",
        topic: "Debugging & checkpoint",
        flow: "Fix syntax and logic bugs in Pond Tutor; peer demo; export Term 1 CSV.",
        target: "Pond Tutor review + Reboot 8–10 + CSV",
        outcome: "Spots missing brackets/semicolons and logic errors.",
      },
    ],
  },
  {
    grade: "g7",
    label: "Grade 7",
    band: "senior",
    summary:
      "Focus: computer architecture basics, syntax-grade typing, full JavaScript transition via Pond Tutor, and first steps in TIC-80.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "Hardware architecture, OS vs apps, and how code runs on a machine; sign-in.",
        target: "Unplugged + Thinka Sign-in",
        outcome: "Traces how user input travels from hardware to running code.",
      },
      {
        week: "W2",
        topic: "Precision navigation & shortcuts",
        flow: "Editor-ready mouse/keyboard habits: text selection, Ctrl+C/V/Z/F, tab switching.",
        target: "Practical shortcut drill + Keys warm-up",
        outcome: "Edits and navigates text without relying on menus.",
      },
      {
        week: "W3",
        topic: "Syntax typing (Part 1)",
        flow: "Drill brackets, quotes, operators, and indentation.",
        target: "Keys Code 1–4",
        outcome: "Types multi-line code blocks with minimal syntax typos.",
      },
      {
        week: "W4",
        topic: "Syntax typing (Part 2)",
        flow: "Complete Keys Code track and set a Term 1 speed/accuracy benchmark.",
        target: "Keys Code 5–6",
        outcome: "Completes full Keys Code track accurately.",
      },
      {
        week: "W5",
        topic: "Sequencing in JavaScript",
        flow: "Senior Sequencing explainer into Pond Tutor JS transition levels.",
        target: "Lessons W1 + Pond Tutor Levels 1–5",
        outcome: "Writes sequential JavaScript statements with parameters.",
      },
      {
        week: "W6",
        topic: "Algorithms in text code",
        flow: "Plan target-tracking logic, then implement in Pond Tutor.",
        target: "Pond Tutor Levels 6–8",
        outcome: "Combines conditions and loops in text JavaScript.",
      },
      {
        week: "W7",
        topic: "Loops & TIC-80 intro",
        flow: "Launch offline TIC-80, explore sprite editor, and run a basic game loop (`TIC()`).",
        target: "TIC-80 USB pack + starter cart",
        outcome: "Draws a sprite on screen inside the TIC-80 game loop.",
      },
      {
        week: "W8",
        topic: "Debugging & checkpoint",
        flow: "Debug a broken sprite-movement cart, demo to class, record Term 1 report.",
        target: "TIC-80 mini-demo + CSV snapshot",
        outcome: "Moves a sprite with arrow keys and fixes runtime errors.",
      },
    ],
  },
  {
    grade: "g8",
    label: "Grade 8",
    band: "senior",
    summary:
      "Focus: memory & local/cloud basics, fast code typing, and building interactive mechanics in TIC-80.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "Memory, storage, local vs cloud execution, and backing up project files.",
        target: "Unplugged + file backup habit",
        outcome: "Saves, versions, and backs up project carts cleanly.",
      },
      {
        week: "W2",
        topic: "Editor & keyboard efficiency",
        flow: "Code-editor navigation, line selection, search, and rapid switching in TIC-80.",
        target: "TIC-80 editor drill + shortcut checklist",
        outcome: "Moves between code, sprite, and map editors fluidly.",
      },
      {
        week: "W3",
        topic: "Code typing speed",
        flow: "Timed symbol and function-signature accuracy drills.",
        target: "Keys Code 3–6",
        outcome: "Hits clean symbol accuracy under timed runs.",
      },
      {
        week: "W4",
        topic: "TIC-80 fundamentals",
        flow: "Review coordinates, screen bounds, colour palette, and button input (`btn()`).",
        target: "TIC-80 input sandbox",
        outcome: "Controls player position with boundary checks.",
      },
      {
        week: "W5",
        topic: "Sequencing & game state",
        flow: "Structure a cart into init, update, and draw steps.",
        target: "TIC-80 structured template",
        outcome: "Separates setup, logic, and rendering cleanly.",
      },
      {
        week: "W6",
        topic: "Algorithms & functions",
        flow: "Decompose scoring, movement, and reset into reusable functions.",
        target: "TIC-80 mini-game (functions)",
        outcome: "Writes custom helper functions to keep code readable.",
      },
      {
        week: "W7",
        topic: "Loops, collisions & bots",
        flow: "Loop over collectibles/obstacles for collision checks; connect logic to robotics sensors.",
        target: "TIC-80 collision loop + Novice Bots",
        outcome: "Implements collision detection and score updates.",
      },
      {
        week: "W8",
        topic: "Debugging & checkpoint",
        flow: "Peer playtest, bug-fix round, Term 1 showcase and rubric sign-off.",
        target: "Playable TIC-80 mini-demo + Term 1 record",
        outcome: "Ships a playable mini-demo and documents one bug fixed.",
      },
    ],
  },
  {
    grade: "g9",
    label: "Grade 9",
    band: "senior",
    summary:
      "Focus: systems & security basics, developer workflow habits, and structured text-code project building in TIC-80 / JS.",
    weeks: [
      {
        week: "W1",
        topic: "Knowing your computer",
        flow: "How networks, local servers, and basic security/authentication work.",
        target: "Unplugged architecture brief",
        outcome: "Explains client/server basics and safe credential habits.",
      },
      {
        week: "W2",
        topic: "Keyboard-first dev workflow",
        flow: "Fast file navigation, multi-line editing, and disciplined naming/folder structure.",
        target: "Dev workflow drill",
        outcome: "Works keyboard-first with clean project organisation.",
      },
      {
        week: "W3",
        topic: "Code fluency benchmark",
        flow: "Timed typing of real functions, arrays, and conditionals.",
        target: "Keys Code benchmark",
        outcome: "Types clean syntax rapidly with low error rate.",
      },
      {
        week: "W4",
        topic: "Problem decomposition",
        flow: "Spec a Term 1 mini-project (goal, inputs, state, win/loss conditions) before coding.",
        target: "1-page project spec",
        outcome: "Produces a clear technical plan before writing code.",
      },
      {
        week: "W5",
        topic: "Core architecture",
        flow: "Build the core loop, input handling, and state transitions in TIC-80 or Pond JS.",
        target: "TIC-80 / Pond JS project v0.1",
        outcome: "Runs a working vertical slice of the project.",
      },
      {
        week: "W6",
        topic: "Algorithms & modular code",
        flow: "Implement enemy/AI or scoring rules using clean functions.",
        target: "TIC-80 / Pond JS project v0.2",
        outcome: "Applies algorithmic logic to dynamic game behaviour.",
      },
      {
        week: "W7",
        topic: "Loops, tables & polish",
        flow: "Manage multiple entities with lists/tables and add feedback (sound/HUD).",
        target: "TIC-80 / Pond JS project v0.3",
        outcome: "Handles collections of objects cleanly inside loops.",
      },
      {
        week: "W8",
        topic: "Debugging, review & checkpoint",
        flow: "Structured bug hunt, peer code review, Term 1 prototype demo and report.",
        target: "Term 1 prototype + rubric sign-off",
        outcome: "Presents a debugged Term 1 prototype and explains trade-offs.",
      },
    ],
  },
];

const READINESS_ITEMS = [
  {
    text: "Offline class server, student sign-in (picture passwords Gr 1–3, optional PIN for older), teacher dashboard and CSV export (`thinka-progress.csv`).",
    done: true,
    meta: "Built by Blocky (master dc4f473)",
  },
  {
    text: "Thinka Arcade (30 levels), Thinka Keys (8 lessons, 5 race, 6 code), 13 custom Maze tracks (74 levels), Puzzle, Turtle, Bird, Movie, Music, Reboot, Pond Tutor, and Pond.",
    done: true,
    meta: "Ready offline",
  },
  {
    text: "TIC-80 offline USB pack (50 kid-friendly carts) and Novice Bots hardware.",
    done: true,
    meta: "Ready",
  },
  {
    text: "Week 5 — Sequencing interactive 5-scene explainer (auto-flows straight into Maze).",
    done: true,
    meta: "Live in Lessons tile",
  },
  {
    text: "Claude-designed interactive modules for Weeks 1–4 (Knowing Your Computer, Mouse & Trackpad, Keyboard & Typing, Fluency) wired into Thinka's offline class app.",
    done: false,
    meta: "Design with Claude next",
  },
  {
    text: "Claude-designed interactive modules for Weeks 6–8 (Algorithms, Loops, Debugging) wired to per-grade targets (Gr 1–9) in `outline.js`.",
    done: false,
    meta: "After Weeks 1–4",
  },
  {
    text: "Richer per-child mastery telemetry (accuracy, retries, WPM, 1–3 stars, stuck alerts) in `class_store.py` plus live green/amber/red facilitator view on `class.html`.",
    done: false,
    meta: "Aligning with Blocky",
  },
  {
    text: "One-click 'Start Today's Lesson' launcher, 3-bullet facilitator cue cards, and Term 1 CSV report export.",
    done: false,
    meta: "Facilitator upgrade",
  },
];

const REPORT_RUBRIC: string[][] = [
  [
    "Computer basics & care",
    "1–3 stars",
    "Handles laptop safely, names key parts, signs in and out reliably (Weeks 1–2).",
    "Facilitator observation",
  ],
  [
    "Mouse & typing fluency",
    "1–3 stars",
    "Accurate cursor control and steady keyboard progress for grade level (Weeks 2–4).",
    "`arcade` + `keys` columns in CSV",
  ],
  [
    "Coding foundations",
    "1–3 stars",
    "Applies sequencing, planning, and loops cleanly in grade-appropriate exercises (Weeks 5–7).",
    "`maze` / `turtle` / `pond` / `wN_exercise` + TIC-80",
  ],
  [
    "Debugging & effort",
    "1–3 stars",
    "Tests work, fixes mistakes calmly, and participates in Week 8 show-and-tell.",
    "`reboot` / `debug` levels + observation",
  ],
];

export default function App() {
  const [band, setBand] = useState<BandId>("foundation");
  const [selectedGrade, setSelectedGrade] = useState<string>("g1");

  const bandGrades = GRADE_PLANS.filter((g: GradePlan) => g.band === band);
  const activeGrade =
    bandGrades.find((g: GradePlan) => g.grade === selectedGrade) ?? bandGrades[0];

  const handleBandChange = (nextBand: BandId) => {
    setBand(nextBand);
    const firstInBand = GRADE_PLANS.find((g: GradePlan) => g.band === nextBand);
    if (firstInBand) {
      setSelectedGrade(firstInBand.grade);
    }
  };

  return (
    <Page
      title="Thinka 2027 — Term 1 Curriculum & Lesson Plan"
      summary="Eight-week Term 1 plan (February–March 2027) for Grades 1–9 built around extremely interactive Claude-designed lessons, per-child mastery tracking, and a zero-prep facilitator workflow."
      width="wide"
    >
      <TableOfContents items={TOC_ITEMS} title="On this page" />

      <Section id="overview" heading="Term 1 overview">
        <Properties items={OVERVIEW_PROPS} />
        <Callout lead="Design principle" tone="info">
          Every grade follows the same 8-week Term 1 rhythm so facilitators run one shared weekly theme with minimal prep, while each grade gets interactive exercises that track how well every child is doing and never repeat the previous year's work.
        </Callout>
      </Section>

      <Section
        id="spine"
        heading="8-week Term 1 spine"
        caption="Shared weekly progression from hardware confidence to first coding and debugging milestones."
      >
        <Table
          columns={["Week", "Theme", "What learners do", "Primary tools"]}
          rows={TERM_SPINE}
          emphasis={0}
        />
      </Section>

      <Section
        id="grades"
        heading="Grade-by-grade lesson plan (Grades 1–9)"
        caption="Switch band and grade to inspect each class's exact 8-week targets."
      >
        <Segmented<BandId>
          options={[
            { value: "foundation", label: "Foundation (Gr 1–3)", count: 3 },
            { value: "intermediate", label: "Intermediate (Gr 4–6)", count: 3 },
            { value: "senior", label: "Senior (Gr 7–9)", count: 3 },
          ]}
          value={band}
          onChange={(v: BandId) => handleBandChange(v)}
        />
        <Segmented<string>
          options={bandGrades.map((g: GradePlan) => ({
            value: g.grade,
            label: g.label,
          }))}
          value={activeGrade.grade}
          onChange={(v: string) => setSelectedGrade(v)}
        />
        <Text>{activeGrade.summary}</Text>
        <Table
          columns={["Week", "Topic", "Lesson flow", "Tool / target", "End-of-lesson outcome"]}
          rows={activeGrade.weeks.map((w: WeekPlan) => [
            w.week,
            w.topic,
            w.flow,
            w.target,
            w.outcome,
          ])}
          emphasis={0}
        />
      </Section>

      <Section
        id="tracking"
        heading="Per-child progress & mastery tracking"
        caption="Tracks how well each learner is doing — not just whether they clicked through."
      >
        <Table
          columns={["Skill area", "Interactive activity", "Metrics captured per child", "How it informs reports & help"]}
          rows={MASTERY_METRICS}
          emphasis={0}
        />
      </Section>

      <Section
        id="facilitators"
        heading="Making classes easier for facilitators"
        caption="Built for 2 facilitators running up to 25 laptops offline with minimal prep."
      >
        <Steps steps={FACILITATOR_STEPS} />
      </Section>

      <Section
        id="claude-brief"
        heading="Claude lesson-design brief"
        caption="Copy this prompt template when designing each Term 1 interactive module with Claude so every lesson plugs straight into Thinka's class server and mastery tracker."
      >
        <CodeBlock maxHeight={380}>{CLAUDE_BRIEF}</CodeBlock>
      </Section>

      <Section
        id="readiness"
        heading="Build readiness (status as of 19 Dec 2026)"
        caption="What is already live in Thinka Blockly versus what needs to be designed and wired before February 2027."
      >
        <Checklist items={READINESS_ITEMS} />
      </Section>

      <Section
        id="rubric"
        heading="Term 1 progress report rubric (Week 8)"
        caption="Matches Thinka's existing 1–3 star report style and pulls directly from the teacher CSV export."
      >
        <Table
          columns={["Report area", "Scale", "What it measures", "Evidence source"]}
          rows={REPORT_RUBRIC}
          emphasis={0}
        />
      </Section>
    </Page>
  );
}


</cursor_untrusted_data_1337>