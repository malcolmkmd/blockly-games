# Thinka Blockly Games: Term 1 2027 product and curriculum plan

Status: proposal for Malcolm, 25 Dec 2026. Planning only. No code has changed.
Read together with `design-language.md` ("Signal & Paper") and `design-language-preview.html`.
Inputs: the brief (`term1-2027-brief.md`), Tinka's outline (`reference/tinka-term1-outline.tsx`), and the code at `origin/master` 8c4063d.

---

## 0. Summary

- **Eight weeks, eight worlds, one signal.** Each week is a themed world from the new design language. Each lesson is a 20-minute block (Hook 2 / Explainer 5 / Exercise 10 / Share 3, already the `PARTS` in `appengine/lessons/outline.js`). The explainer flows straight into the exercise through a 600ms "signal wipe" with no celebration screen.
- **Mixed-grade classes share the world, and each child gets their own grade track.** One lesson module adapts per band (`scenes(band)` already does this), and the exercise link is chosen **per grade** (new `grades` overrides in `outline.js`).
- **The facilitator runs everything from one live board** on the teacher laptop: Start Today's Lesson, part timer, cue card, Needs help first, Pause / Unlock / Next / Send / Mute, End lesson and sign everyone out, and Term reports. No terminal, ever.
- **Reuse, not rewrite:** Firefly Pop is PR #9's osu!-style `popController()` with fixed timing windows, a beat grid and a real follow-slider. Maze skins reuse PR #9's goal, backdrop and sprite-sheet generator. The week picker, level-target helpers, roster columns, teacher notes and robot tasks come from `term1-lessons`. Neither branch is merged whole (§1 rows 10a and 10b).
- **Variety by design:** a new interaction verb every week, seeded procedural levels (Firefly Pop beatmaps, Maze trails, Keys word pools, quiz order), mastery-based branching, and optional bonus trails.
- **Kind rewards:** XP, stitched badges, weekly streaks that forgive, a *class* goal, personal bests, and no ranking of children by name.
- **Parent reports:** an A4 report page per child, generated offline. It uses the four-area rubric, plain words, "extra-curricular", and real Thinka photos. Missing evidence shows as "not yet seen" and never as one star. A second page, the **showcase page**, shows a picture of the child's own creation (§f2).
- **End-of-term showcase, in class.** There is **no parents' evening**. Week 8 ends with an **in-class launch** (the Arcade Launch / Play-Swap): children play or view each other's work on the classroom laptops during the lesson. Parents see it on the report's showcase page: the child's actual game or picture, its title and theme, what they made and what they learned. Grades 4–9 show their game; Grades 1–3 show a picture or mini story they design in Week 8. Every term follows this pattern (§f2).
- **Every level is proven winnable.** `make test-levels` runs a solver over every maze and path level in the repo and flags back-to-back levels that are too alike (`gr4-9-term1-plan.md` §4.12).
- **Build:** about 84 build-days in total. About 27 must land in January so Week 1 ships by Fri 29 Jan 2027. Each later week ships one week ahead of the class (§h).

---

## 1. Reconciling Tinka's outline, the week order and the code

Tinka's `GRADE_PLANS` spine already matches the Term 1 week order (W1 computer, W2 mouse, W3–4 keyboard, W5 sequencing, W6 algorithms, W7 loops, W8 debugging). These are the conflicts I found and how I resolve them.

| # | Conflict | Where | Resolution |
|---|---|---|---|
| 1 | Picture passwords (Gr 1–3) and PINs are in Tinka's W1 flow and in the code (`required_kind()` in `build/class_store.py` returns `'picture'` for grade ≤ 3; `class_signin.js` draws animals and a PIN pad) | Tinka W1 rows, `class_store.py`, `class_signin.js`, `class.html` copy | **Malcolm decided: tap your name.** Classes get `signIn: 'tap'` (the default). `required_kind()` returns `''` for tap classes. The animal and PIN UI stays in the code but is hidden, so old data still loads. W1 practises "tap your name, tap I'm done". |
| 2 | Tinka puts **Arcade Catch** in the *mouse* week (Gr 1 L1–3, Gr 2 L3–6) and "all 5 games" for Gr 5 | Tinka W2 | Catch and Zap are **keyboard** zones (`input: 'keys'` in `appengine/arcade/src/levels.js`). They move to W3–4. The mouse week uses Firefly Pop (the new Pop), Drag and Combo. |
| 3 | The sequencing lesson is registered as **week 1** (`THINKA_LESSONS[0]`, catalog id `w1`, keys `thinkaLesson_w1_*`, `thinkaMetric_w1_*`) | `outline.js`, `progress_catalog.json`, `thinka_metrics.js`, `class_store.lesson_metrics()` | It becomes **Term 1 Week 5**. Lesson ids become **term-scoped** (`t1w5`) so Term 2 Week 1 cannot collide with Term 1 Week 1. A one-time migration copies `w1` keys to `t1w5` (§g.4). |
| 4 | `outline.js` still describes a **ten-week** term (Algorithms, Loops, Events, Conditionals, …) | `outline.js` `soon(2..10)` | Replaced by the eight Term 1 weeks below. The concept-first list (events, conditionals, variables, functions, sensors) becomes the draft for Terms 2–3. |
| 5 | `ctx.finish()` plays a **1.5 s cheer** (`#xpCelebrate`, confetti) before the exercise | `player.js` `finish()`, `lesson-play.html` | Conflicts with "no celebration screen". It is replaced by the 600ms signal wipe (design language §9.4). Explainer stars are still saved silently. |
| 6 | Intermediate W5–W6 targets in Tinka use **conditionals** (`maze_g4_until` in W5, `maze_g5_if-else`, `maze_g8_wall-follow`). Two of those tracks have **1 level** in `progress_catalog.json` | Tinka Gr 4–6 W5 | Keep Tinka's Gr 4 `if-path` in W6, because planning a decision is an algorithm. Move `maze_g4_until` to W7 (loops). Move the single-level `g5_if-else` and `g8_wall-follow` to **challenge** slots, not core targets. |
| 7 | "Auto-fills Term 1 report draft in `thinka-progress.csv`" | Tinka `MASTERY_METRICS` W8 | The CSV stays for Thinka ops. Parents get the new `report.html` report page and showcase page (§f, §f2). |
| 8 | TIC-80 (Gr 7–9) and Novice Bots run **outside** our telemetry | Tinka senior rows, robot rows | A facilitator **check-off** on the live board ("Demo shown", "Bot task done") stores a progress key, so these still feed reports. |
| 9 | Tinka Gr 9 W4 is "Problem decomposition / project spec", not typing | Tinka Gr 9 | Kept. The exercise is "type your one-page project spec", which practises typing fluency (the W4 theme) for a real purpose. |
| 10a | **PR #9** (034a3f0f, read from `docs/plans/reference/pr9/`) | `arcade/src/main.js`, `common/thinka-fx.js`, `maze/src/main.js`, `build/generate_maze_art.py` | **Build on its mechanics and replace its visuals.** The full keep/change list is in design language §10.0, §10.7 and §10.8. In short: keep `popController()` with its note kinds, numbering, `judge()`, early-click rule, `popPatternSpot_` shapes, `popGrade_`, the music toggle and the 4:3 stage. Change it to fixed per-band timing windows, a beat-grid spawn, a true follow-slider, no shake on misses and seeded patterns. Keep `ThinkaFx`'s API with token colours and lower caps. In Maze, keep `drawGoal_`, `drawBackdrop_` and the sprite-sheet contract of `generate_maze_art.py`. Merge order: land PR #9's *mechanics* commit first (P1 step "Firefly Pop" below), but not its CSS restyle, which the tokens supersede. |
| 10b | **`term1-lessons`** (f4a03aee, read from `docs/plans/reference/term1-lessons/`): a ten-week term of 6 Maze concept weeks + 4 robot weeks | `lessons/outline.js`, `lessons/lessons.js`, `progress_catalog.json`, `class.js`, `build/test_lessons.js` | The **week order is superseded**, and its catalog ids `w2`, `w3`, `w6`, `w7`, `w8` must **not** be merged, because they would collide with the `t1wN` scheme (§g.4). **Salvage these four things:** (1) the **week picker** on `lessons.html` (`renderWeeks`, `readWeek` / `rememberWeek` with `thinkaLessonWeek` and `?week=`) as the manual fallback when there is no live board; (2) the **per-band level-target helpers** `concept()` / `mazeBands(stage, unit, counts, early)`, `lessonByWeek()` and the **`earlyPlain`** rule (an early-finisher link into another unit must not mark this week's exercise done), generalised from band to grade for `outline.js` `grades` overrides; (3) the **roster exercise columns** in `class.js` (one "Week N part" column per catalog lesson part), kept for the roster table while the live board takes over live status; (4) the **teacher notes**: its Algorithms (turns), Debugging, Loops and Debugging-loops notes are excellent "watch for" lines and are folded into the W6–W8 cue cards below. Its **robot task bank** (Novice Bot and micro:bit tasks per band for sequences and loops) becomes the optional robot station in W5–W8. Note that it records that **Novice Bot's editor (Resly) needs internet**, which conflicts with offline-first (see §i.2). |

---

## (a) Week-by-week plan per band

Each lesson has the same skeleton. **Hook** (facilitator, laptops paused) → **Explainer** (`lesson-play.html?week=N`, module `lessons/<slug>.js`) → signal wipe → **Exercise** (in-module or a game link per grade) → **Share** (the facilitator presses Share and laptops show the child's result). Early finishers get a choice of two (a bonus trail or the next levels).

**New module capability used throughout:** a module may return `exercise(band, grade, rng)` scenes as well as `scenes(band)`. The player runs them on the *same page* after the wipe, which is how W1–W4 get a seamless exercise without a separate game (§h, L0).

### Week 1: Knowing Your Computer · *The Workshop* · module `computer`
Builds the base for everything: naming the tools the term uses, handling shared laptops safely, and the sign-in / sign-out routine that makes progress follow the child.

| Band | Explainer scenes (every scene needs a tap, drag or keypress) | Exercise (10 min) | Early finisher / challenge |
|---|---|---|---|
| Foundation | 1 Wake Thinka Bot (tap). 2 **Build the laptop**: drag the screen, keyboard and trackpad cut-outs onto a laptop outline. 3 **Which part?**: Thinka Bot points, the child taps the matching part on screen *and* touches it on the real laptop. 4 **Gentle hands**: sort care cards (two hands carry ✓, juice by the laptop ✗) into happy and sad toolboxes. 5 **Open and close**: drag the lid slowly. Moving too fast makes Thinka Bot wobble | **Workshop Hunt** (in-module): 10 randomised "find the part" rounds, then a practice of "tap your name → I'm done" | Sticker the parts: drag labels onto a photo-style laptop |
| Intermediate | Input → process → output → storage. **Follow the signal**: press a real key and watch the Ember signal travel keyboard → chip → screen. Gr 5 adds a desk (memory) vs filing cabinet (storage) sort. Gr 6 adds files and folders plus a passphrase strength meter (nothing is stored) | **Parts Quiz** (in-module, randomised distractors) and safe-shutdown steps in order | "Spot the input": a timed sort of 12 devices |
| Senior | Architecture pipeline: drag input, CPU, memory, storage, output into order. Then "what happens when you press a key", in order. Gr 9: **client and server**, where the child's own laptop sends progress to the facilitator's laptop and the live board shows it happening | **Spec Sheet** quiz: read a laptop spec label, then answer RAM, storage and processor questions | Gr 8: plan where to back up a project. Gr 9: label the class network diagram |

Telemetry: `recordAttempt` per round, with `meta: {partsCorrectFirstTry}`. Tile flags appear for children who needed help signing in (feeds "Using a computer with care").

### Week 2: Mouse & Trackpad · *Firefly Veld* · module `pointer`
Builds on W1 (the trackpad and mouse are named parts) and prepares for W5+ (drag-and-drop blocks, clicking Run).

| Band | Explainer scenes | Exercise | Challenge |
|---|---|---|---|
| Foundation | Move the dot to a firefly. Click it. **Hold and drag** a firefly into a jar. Double-click to open a flower. A trackpad diagram: one finger moves, press to click (the child copies it on the real trackpad) | **Firefly Pop 1–2** (Relax on) + **Drag 1–2** | Firefly Pop 3 or Drag 3 (the child picks) |
| Intermediate | All of the above, faster, plus right-click (a real context menu that Thinka Bot reads out with icons), drag-select (lasso fireflies) and scrolling. Gr 4+: Undo with Ctrl+Z demonstrated, then tried | **Firefly Pop 3–5** + **Combo 1–3** + an in-module shortcut drill (Copy, Paste, Undo) | Pop 6. Gr 5: Drag 5–6 |
| Senior | Editor habits: double-click to select a word, triple-click a line, Shift+click a range, Ctrl+C/V/Z/F | **Firefly Pop 4–6** (grade letters) + **Edit Race** (in-module: fix a paragraph using only shortcuts) | Gr 8: TIC-80 editor drill (facilitator check-off) |

### Weeks 3–4: Keyboard & Typing · *Market Lane* (W4 is "Market Lane · Evening Rush") · modules `keyboard`, `typing`
Builds on W2 (moving between mouse and keys) and prepares for coding (Run with Space or Enter, typing values, and later text code for seniors).

| Band | W3 explainer (`keyboard`) | W3 exercise | W4 explainer (`typing`) | W4 exercise |
|---|---|---|---|---|
| Foundation | An on-screen keyboard mirrors real key presses. **Find the glowing letter** at a stall. Space makes Thinka Bot hop, Enter starts a new line of stalls, Backspace "eats" a wrong letter. Feel the F and J bumps. Sit like a cat (drag a posture figure into place) | Gr 1 Keys Lessons 1–2 + Zap 1. Gr 2 Lessons 3–5 + Zap 2. Gr 3 Lessons 5–8 + Catch 1–2 | Shift for capitals (customers' names on sign boards), short words, then mouse + keys together | Gr 1 Lessons 3–4 + Combo 1. Gr 2 Lessons 6–8 + Race 1. Gr 3 Race 1–3 |
| Intermediate | Home row, "no peeking" (a cardboard cover slides over the on-screen keyboard), accuracy before speed | Gr 4 Race 2–4 + Zap 3–4. Gr 5 Race 3–5 (**typing baseline recorded**). Gr 6 Race 4–5 | Numbers and symbols for code: ( ) ; = " | Gr 4 Race 4–5 + Code 1. Gr 5 Code 1–3. Gr 6 Code 2–5 |
| Senior | Syntax typing: brackets, quotes, operators, indentation (JetBrains Mono) | Gr 7 Code 1–4. Gr 8 Code 3–6. Gr 9 Code benchmark (all 6) | Editor navigation: Home / End, Ctrl+arrows, select a line | Gr 7 Code 5–6 + benchmark. Gr 8 TIC-80 `btn()` input sandbox (check-off). Gr 9 type the one-page project spec (Tinka) |

Keys gets **randomised word pools** per run (§b) that include South African names and places, and it records **most-missed keys** (§g).

### Week 5: Sequencing · *Karoo Trails* · module `sequence` (exists: restyle and renumber)
Builds on W2–4: dragging blocks and pressing Run are now automatic, so attention goes to *order*. The existing five scenes (`meet`, `arrows`, `order`, `program`, `bug` in `lessons/sequence.js`) stay. They are reskinned to Karoo (path stones, a windpump charger) with the new Thinka Bot, and the `bug` scene previews W8.

> Cycle 17: the 2D maze is retired. Every 2D level named below is now a Thinka Quest level, and the lesson links open those ports (`maze3d.html?id=…&lesson=5`; see `maze3d-term1-plan.md` §0.5–0.6). The table keeps the original 2D names for history.

| Grade | Exercise target (link set through the new `grades` override) | Challenge |
|---|---|---|
| 1 | 2D Stage 1 `sequence` levels 1–5 (now Karoo Trails, from `karoo-one-step`) | Sequencing bonus trail (generated) |
| 2 | Stage 2 `sequence-long` 1–5 | `sequence-long` 6–7 |
| 3 | Stage 3 `repeat-collect` 1–5 (sequence + collect) | bonus trail with collectibles |
| 4 | Stage 1 `turns` 6–10 as a fast track, then stage 2 `sequence-long` 6–10 | Turtle 1 |
| 5 | Turtle 1–2 (drawing *is* a sequence of moves) | `maze_g5_if-else` 1 (challenge) |
| 6 | Pond Tutor 1–2 (sequential JavaScript statements) | `maze_g8_wall-follow` 1 (challenge) |
| 7 | Pond Tutor 1–5 | Pond Tutor 6 |
| 8 | TIC-80 template: put `init`, `update`, `draw` in order (check-off) | — |
| 9 | Project v0.1: core loop (check-off) | — |

### Week 6: Algorithms · *Fynbos Garden* · module `algorithm` (new)
Builds on W5: a sequence that *solves a problem* is an algorithm. The new habit is **plan, then run**.

| Band | Explainer scenes | Exercise |
|---|---|---|
| Foundation | **Recipe cards**: order dig → seed → cover → water, then Thinka Bot acts the recipe out (a wrong order means a seed on top of the soil). **Plan with your finger**: trace the route on the grid *before* placing any arrows (the trace becomes the hint). **Two ways**: two plans both reach the protea. Tap the shorter one and count its steps | Gr 1 stage 1 `turns` 1–5 + Puzzle. Gr 2 `sequence-long` 6–10. Gr 3 Turtle 1–2 |
| Intermediate | The same, plus **plan cards**: write the steps as cards ("forward 3, turn left…") before building, and a decision card ("if there is a path left…") | Gr 4 stage 4 `if-path` 1–3. Gr 5 Movie 1–2. Gr 6 Pond Tutor 3–4 |
| Senior | Decompose a goal into sub-steps, compare two algorithms by steps taken ("which is more efficient?"), and see a first glimpse of the term "efficiency" | Gr 7 Pond Tutor 6–8. Gr 8 TIC-80 helper functions (check-off). Gr 9 project v0.2 (check-off) |

### Week 7: Loops · *Tidepool Coast* · module `loops` (new)
Builds on W5–6: long sequences have **repeating parts**, and a loop says the same plan in fewer blocks.

| Band | Explainer scenes | Exercise |
|---|---|---|
| Foundation | **Waves repeat**: tap what comes next in a wave pattern. **Squash the steps**: six identical arrows fold into a "repeat 6" box when the child drags the repeating chunk into it. **How many times?**: turn the dial until the lighthouse beam goes round exactly the right number of times | Gr 1 stage 1 `turns` 6–10 (spot the repeats). Gr 2 stage 2 `repeat` 1–5. Gr 3 stage 3 `nested-loops` 1–4 |
| Intermediate | The above, plus "repeat until" (until the tide reaches the rock) and nested patterns (a starfish made of 5 arms × 2 strokes) | Gr 4 stage 4 `until` 1–3 + Bird 1–3. Gr 5 Movie 3–4 (time). Gr 6 Pond Tutor 5–6 (`while`) |
| Senior | Counting vs condition loops, the **game loop** (`TIC()` runs 60 times a second, shown as a looping signal), and loops over lists | Gr 7 TIC-80 starter cart (check-off). Gr 8 collision loop (check-off). Gr 9 project v0.3 with lists (check-off) |

**Optional robot station (W5–W8, if hardware is ready).** It uses the `term1-lessons` task bank for sequences (W5–W6, for example Foundation "Drive to the cone", Intermediate "Round the corner", Senior "Three-turn course") and for loops (W7–W8, for example "Wiggle dance", "Drive a square", "Two laps"). Both Novice Bot and micro:bit versions are given per band. Pairs share a kit, and the station is a facilitator check-off with no lesson depending on it. **Offline note:** Novice Bot's editor (Resly) needs internet, so in classes without internet the station uses the micro:bit tasks in the offline MakeCode app (see §i.2).

### Week 8: Debugging + Term 1 Checkpoint · *Fix-it Depot*, then *Signal Tower* · module `debug` (new)
Builds on everything: a bug is a step in the wrong place, the wrong number in a loop, or a missing step.

When the Studio track ships, Grades 4–9 follow its W8 (`gr4-9-term1-plan.md` W8: Gremlin, Tower Run, polish, snapshot, launch). The Share below is for the whole room.

- **Explainer (all bands, copy per band, shortened to 3 minutes):** run a broken plan and watch the **signal stop at the bug**, where the trace turns Jacaranda purple. Tap the guilty step and fix it. "Test after every fix." Thinka Bot bonks, laughs and says "Bugs are normal". Senior adds reading an error message and a one-line fix in Pond or TIC-80. The 2 minutes saved go to the longer Share.
- **Checkpoint: Signal Tower** (in-module exercise, about 7 minutes). Eight short challenges, one per week, each drawn at random from a pool of 4–6 per band: name a part, a Pop burst, type a word, order steps, choose the shorter plan, fold a repeat, fix a bug, plus one bonus. Each solved challenge lights one lamp on the tower in that week's world colour. This gives every child an end-of-term evidence point *even if they missed weeks*.
- **Showcase piece (Grades 1–3, about 3 minutes, straight after the tower with no tap-through):** each child makes **one creation of their own** for the parent report's showcase page (§f2): a stamped and coloured scene, a Turtle picture or a three-picture story. It saves by itself as a small picture in their synced progress.
- **Exercise targets for those who finish early:** Gr 1 stage 1 `debug` 1–4. Gr 2 stage 2 `debug-loops` 1–4. Gr 3 stage 3 `optimise` 1–4 + Reboot 1–2. Fallback for Grades 4–9 if the Studio track isn't ready: Gr 4 Reboot 1–4. Gr 5 Reboot 4–7. Gr 6 Pond Tutor review + Reboot 8–10. Gr 7–9 debug a broken TIC-80 cart and demo it (check-off). In that fallback, Grades 4–9 make the same showcase piece as Grade 3. Children can also go back and improve their showcase piece.
- **Share (extended to 5 minutes): the in-class launch.** This is the end-of-term showcase, held in the lesson on the classroom laptops. **There is no parents' evening.** The facilitator presses **Play-Swap** on the live board: Grades 4–9 laptops open a classmate's game, and Grades 1–3 laptops show a classmate's showcase piece, then a Grade 4–9 game marked easy enough to play (Made for Minis). The projector shows the launch wall. The facilitator taps "Showed their work" per child on the board (this feeds "Fixing mistakes and trying hard").

### Per-grade summary (reconciled from Tinka)
| Gr | W1 | W2 | W3 | W4 | W5 | W6 | W7 | W8 |
|---|---|---|---|---|---|---|---|---|
| 1 | Workshop Hunt | Pop 1–2, Drag 1–2 | Keys L1–2, Zap 1 | Keys L3–4, Combo 1 | Maze 1·sequence 1–5 | Maze 1·turns 1–5, Puzzle | Maze 1·turns 6–10 | Tower + stamped scene + Maze 1·debug 1–4 |
| 2 | Hunt + input/output | Pop 2–3, Drag 3–4 | Keys L3–5, Zap 2 | Keys L6–8, Race 1 | Maze 2·sequence-long 1–5 | Maze 2·sequence-long 6–10 | Maze 2·repeat 1–5 | Tower + scene or story + Maze 2·debug-loops |
| 3 | Hardware vs software sort | Pop 3–4, Combo 1–3 | Keys L5–8, Catch 1–2 | Race 1–3 | Maze 3·repeat-collect 1–5 | Turtle 1–2 | Maze 3·nested-loops 1–4 | Tower + Turtle picture or story + Maze 3·optimise, Reboot 1–2 |
| 4 | Parts Quiz (input, process, output) | Pop 3–5, Combo 3–4, shortcuts | Race 2–4, Zap 3–4 | Race 4–5, Code 1 | Maze 1·turns 6–10, Maze 2·sequence-long 6–10 | Maze 4·if-path 1–3 | Maze 4·until 1–3, Bird 1–3 | Tower + Reboot 1–4 |
| 5 | Parts Quiz (memory and storage) | Pop 4–6, Drag 5–6 | Race 3–5 (baseline) | Code 1–3 | Turtle 1–2 | Movie 1–2 | Movie 3–4 | Tower + Reboot 4–7 |
| 6 | Parts Quiz (files, passwords) | Pop 5–6, shortcuts | Race 4–5 | Code 2–5 | Pond Tutor 1–2 | Pond Tutor 3–4 | Pond Tutor 5–6 | Tower + Pond review, Reboot 8–10 |
| 7 | Spec Sheet (architecture) | Pop 4–6, Edit Race | Code 1–4 | Code 5–6 + benchmark | Pond Tutor 1–5 | Pond Tutor 6–8 | TIC-80 starter ✓ | Tower + TIC-80 debug demo ✓ |
| 8 | Spec Sheet (memory, cloud, backup) | Pop 5–6, TIC-80 editor ✓ | Code 3–6 | TIC-80 input sandbox ✓ | TIC-80 structure ✓ | TIC-80 functions ✓ | TIC-80 collisions ✓ | Tower + mini-demo ✓ |
| 9 | Spec Sheet (client and server) | Pop 6, keyboard workflow | Code benchmark | Typed project spec | Project v0.1 ✓ | Project v0.2 ✓ | Project v0.3 ✓ | Tower + prototype demo ✓ |

✓ = facilitator check-off on the live board (external tool). Grades 4–9 rows are the fallback; the Studio track (`gr4-9-term1-plan.md` §4.9) replaces them when it ships.

### Cue cards (three bullets, shown on the live board and printed on the run sheet)
| Week | Hook question | What to watch for | Wrap-up prompt |
|---|---|---|---|
| 1 | "What do you think is inside a laptop?" | Laptops carried or closed with one hand; anyone who cannot find their name tile | "Which part did you use to tell the computer something? Which part showed you the answer?" |
| 2 | "How does the computer know where you are pointing?" | Fingers lifting off the trackpad mid-drag; clicking before the ring closes (point at the ring) | "What was harder, clicking or dragging? What helped?" |
| 3 | "Why are the letters not in A B C order?" | Looking down; one-finger hunting; slouching | "Which keys have bumps? Why do you think they are there?" |
| 4 | "Is the mouse or the keyboard quicker? When?" | Speed over accuracy; Caps Lock left on instead of Shift | "Tell your partner one shortcut you used today." |
| 5 | "How would you tell a friend the way to the tuck shop, one step at a time?" | Pressing Run before every step is placed. Ask them to point at each step first | "What happened when you swapped two steps?" |
| 6 | "What are the steps to make a sandwich? Is there more than one way?" | Guess-and-run loops. Ask "show me your plan with your finger first". A turn spins on the spot and does not move; left and right belong to the character, not the screen* | "Two different plans both reached the goal. Are both algorithms? Which is better?"* |
| 7 | Say "clap" six times as six instructions, then "repeat six times: clap". "Which was easier to say?"* | Moves placed *under* the repeat block instead of *inside* it, and counting squares instead of steps*. Nudging the count up and down until it works: count the steps first* | "It works with eight blocks and with two. Why might two be better?"* |
| 8 | "Have you ever followed instructions that had a mistake in them?" (read sandwich steps with one mistake; children say "bug!") * | Deleting everything, and changing several blocks at once. "One change, then run."* Frustration: say "bugs are normal". During Play-Swap: kind words first | "Why do we predict where it stops before we press Run?"* Then: "What did you like in someone else's work?" |

\* Wording salvaged from the `term1-lessons` teacher notes (Algorithms, Loops, Debugging and Debugging-loops weeks).

---

## (b) Anti-repetition design

Children get bored when the *verb* repeats, not only when the level repeats. So we vary the verb, the content and the path.

1. **A new interaction verb every week.** W1 build, sort, find. W2 aim, hold-and-follow, spin. W3–4 find-the-key, type-to-serve. W5 order. W6 plan-then-run, compare. W7 fold into loops, spot patterns. W8 trace and fix. No band plays the same game in two consecutive weeks, except Keys in W3–4, which changes mode (Lessons → Race → Code).
2. **Seeded procedural content.** Every generator takes a seed, and the seed is stored with the run (`thinkaRuns_*`, §g), so a facilitator can replay a child's exact level.
   - **Firefly Pop beatmaps** from `Arcade.Beatmap.generate(seed, levelSpec)`: patterns of line, triangle, zigzag, slider and spinner placed on beats (design language §10.4). The preview HTML contains a working prototype.
   - **Maze trail generator** (`appengine/maze/src/generator.js`, new): `Maze.Generator.make(seed, {length, turns, loopRuns, collectibles, size})` grows a path by a random walk with constraints, then validates it with a BFS solver and a "minimum blocks" estimate (the loop-compressed length) so `targetBlocks` is fair. It is used for **practice trails** (same concept, new map), **bonus trails** and the **Signal Tower**. Authored levels in `maze/src/levels.js` stay the spine. **Quality bar:** every authored and generated level must pass `make test-levels` (BFS / A\* solver, block-cap check, and a repetition check that flags consecutive levels with near-identical layouts or solutions, so each level brings a fresh twist). The full standard is in `gr4-9-term1-plan.md` §4.12 and covers the whole repo, Grades 1–3 included.
   - **Keys word pools**: per grade, per run, mixing common words with South African names and places (Thandi, Pieter, Durban, Soweto, Karoo). Uses the existing `keys/src/levels.js` structure, with lists in a new `keys/src/words.js`.
   - **In-module quizzes** (W1, W8): shuffled order and distractors via `ctx.rng`.
   - **Drag**: shapes, slot positions and follow-paths randomised per run.
3. **Mastery-based branching** (`appengine/common/thinka_path.js`, new; it reads the level result the games already compute):
   - **3★ on the first try** → "Fast lane": offer to skip the next easy level (it stays playable later).
   - **1★, or 3+ wrong tries** → a **practice trail**: a generated level of the *same* concept, slightly easier (shorter path, bigger Pop circles), then back to the authored level.
   - **Two 1★ results in a row** → the live board raises a gentle "Needs help" with the reason "finding it tricky", not only "stuck".
   - **Needs help is never a penalty.** It does not change stars, only the path.
4. **Bonus and challenge levels.** A **Golden trail** every 4th level is optional: fewer blocks, a timer, or a **Twist** (a mirrored map, fog that shows only 2 tiles ahead, a "no left turns" budget). Winning it gives a badge, and skipping it costs nothing.
5. **Choice for early finishers.** Always two cards (a bonus trail, or the next levels / another game in the same world). Agency is the cheapest anti-boredom tool.
6. **osu!-inspired mouse games.** Firefly Pop (approach rings, PERFECT / GREAT / OK, combo, sliders, spinners, grade screen, timing histogram), and Drag and Combo get the same treatment (design language §10.6). Relax mode keeps it fair for small hands and sticky trackpads.

---

## (c) Themes and worlds system

- **Data:** `appengine/common/worlds.js` (new) defines `ThinkaWorlds = { workshop: {name, week, tokens: {bg, w1, w2, w3, ground}, dark, props: ['laptop', 'toolbox', …], badge: 'workshop'} … }` for the 8 Term 1 worlds in design language §7.
- **Binding:** each week in `outline.js` gets `world: 'karoo'`. The lesson player, the game pages opened with `?lesson=N`, and the hub hero set `<body data-world="karoo">`, and `thinka-tokens.css` maps `[data-world=karoo]` to its `--w-*` variables. A game opened from the hub, not from a lesson, uses its own home world (Maze → Karoo, Arcade → Firefly Veld, Keys → Market Lane, Reboot → Fix-it Depot).
- **Art pipeline:** world props are inline SVG strings in `appengine/common/world-art/<world>.js` (8 KB or less per prop, 40 KB or less per world). Maze tiles come from `build/generate_maze_art.py` (which already exists), extended to emit Karoo, Garden and Coast skins.
- **Mixed-grade:** the world is per *week*, so a Grade 2 and a Grade 6 at the same table see the same Karoo Trails with different tasks. That gives a shared conversation ("did you reach the windpump?").
- **Progress map:** the hub's Term 1 strip and the report's "What we did this term" both come from `outline.js` plus the child's `t1wN` flags.
- **Later terms:** a world per unit, using the same contract. Adding a world is: a tokens entry, a props file, a badge, and an outline binding. Every term also follows the standing showcase pattern (§f2.5).

---

## (d) Rewards: XP, badges, streaks, kind leaderboards

Principles: reward **effort and improvement** as well as results, never rank children by name by default, and never take anything away.

**XP** (computed on the server from synced progress in `class_store.py`, and mirrored on the client for instant display by `common/thinka_rewards.js`):
| Event | XP |
|---|---|
| Finish an explainer | 10 |
| Each star on an exercise level (first time) | 5 per star |
| Improve a level's stars | 5 per new star |
| **Brave try**: succeed after a wrong attempt | 3 (cap 15 per lesson) |
| Bonus or Golden trail | 15 |
| Personal best (Pop score, typing speed or accuracy) | 10 |
| Attend the lesson (signed in during `today`) | 10 |

XP never goes down. The hub shows the total plus a "Signal level" (every 100 XP lights a segment of the child's own signal ring).

**Badges** (stitched hex patches, design language §8.6). Term 1 has 20, with criteria shown openly on the hub:
- *One per world* (8): finish that week's lesson.
- *Skill* (6): Firefly Catcher (Pop full combo), Steady Hands (Drag with no drops), Home Row Hero (20 words with no mistakes), Short and Sweet (a maze in target blocks), Loop Spotter (fold a repeat first time), Bug Fixer (fix a bug in 2 runs or fewer).
- *Effort and kindness* (6): Brave Try ×10, Came Back (returned after a missed week), Helper (**awarded by the facilitator** from the board), Explainer (showed their work at Share), Golden Trail, Signal Tower (finished the checkpoint).
- Tiers come from stitch rings (1–3), for example Firefly Catcher on Pop 2, 4 and 6.

**Streaks:** *weekly*, not daily. There is one lesson a week, and kids cannot practise at home. The hub shows "4 lessons in a row". A missed week caused by a school holiday or class cancellation (no `today` set for the class) does not break it. A child who misses a lesson sees "Welcome back!" and the Came Back badge, never "streak lost".

**Leaderboards, designed to be kind:**
- **Class goal** (default on): "Our class: 86 of 120 stars this week". Every child contributes, and the facilitator sets the target on the board (default = class size × 4). Reaching it lights the class's lamp on the Signal Tower and triggers a short whole-class moment on the board.
- **Personal bests** (default on): "Your best Pop combo: 18x (last week 11x)". Each child is compared only with themselves.
- **Improvement spotlight** (optional, intermediate and senior): the board can show 3 children with the biggest *improvement* this week, chosen from children who opted in, with a facilitator approve step.
- **Named rankings** (default **off**, senior only, opt-in per child): the existing Arcade "champions" table (`arcade_scores`, per laptop) becomes "Hall of Personal Bests", which shows improvement %, not raw score. Foundation never sees named rankings.
- **Opt-out:** `students[sid].prefs.hideFromBoards`. Its default is on for Foundation and off for others, and the facilitator can change it on the roster.
- **Race** (`race.html`, the class Wi-Fi race) stays as a *team* mode: tables race against each other, never child against child.

---

## (e) Facilitator experience

**Rule: no terminal, ever.** Everything is a double-click or a button.

### e.1 One-click setup
1. **Install:** unzip "Thinka Coding Games" from Google Drive. That's all.
2. **Python risk** (see §i.4): `Start Class (Windows).bat` and `Start Class (Mac).command` need Python 3 today. Proposal: bundle the official Windows "embeddable" Python inside the ZIP (`server/python/`) and have the `.bat` use it first. On Mac, show a friendly dialog with a one-click install link if `python3` is missing.
3. **Double-click Start Class** → `build/serve.py --classroom` starts and **opens `live.html` in the default browser automatically** (new: `webbrowser.open` after bind). It also shows the learner address as a big QR code and text (this already exists for Race).
4. **First run:** a 3-step wizard on `live.html`: name the class → choose grades (several allowed) → paste or type names (the existing CSV import). Each name gets a grade (the default is the class's first grade).

### e.2 "Start Today's Lesson"
- The board header suggests **today's week** from the term calendar (`appengine/common/term-calendar.js`: 2027 Term 1 week 1 starts Mon 1 Feb, …, week 8 starts Mon 22 Mar). It also keeps track of the **weeks actually taught**, so a missed class does not skip content. The facilitator can override it with a dropdown.
- **Fallback without the board:** if Start Class is not running (solo laptops), `lessons.html` keeps the week picker salvaged from `term1-lessons` (`renderWeeks`, `?week=`, remembered in `thinkaLessonWeek`), so a facilitator can still pick the week from a button. There is still no terminal.
- **One big button: Start Today's Lesson.** It sets `classes[cid].today = {term: 1, week: 5, part: 'hook', startedAt, paused: true}`. All learner laptops poll `/class/api/today` (folded into the existing 5 s sync in `common/class_sync.js`). The hub hero changes to Today's lesson, and the screen shows "Eyes on your facilitator" (paused) during the Hook.
- **Next part** moves Hook → Explainer (learners auto-open `lesson-play.html?week=5` with **their grade's** band and exercise) → Exercise (the explainer already hands off itself; this button only matters for stragglers) → Share (learners see a "Share time" card with their result and stars) → End.

### e.3 Lesson-day run sheet (printable per week, `facilitator.html?week=N`, generated from `outline.js`)
| Time | Facilitator | Learners' screens |
|---|---|---|
| −10 min | Double-click Start Class. Check "Today: Week N". Press Start Today's Lesson | Hub "Tap your name" |
| −5 min | Watch "Not signed in" empty out. Help anyone who cannot find their tile | Name tiles, then Today's lesson (paused) |
| 0:00 Hook (2) | Ask the hook question from the cue card | "Eyes on your facilitator" with Thinka Bot asleep |
| 0:02 Explainer (5) | Press **Next part** | Explainer scenes. Help button available |
| 0:07 Exercise (10) | Walk to **Needs help** tiles first. Use **Unlock next** for a child who is stuck behind a lock | Exercise. Practice trails appear by themselves |
| 0:17 Share (3) | Press **Share**. Pick 1–2 children. Tap "Showed their work" | "Share time" card |
| 0:20 End | Press **End lesson and sign everyone out** | Back to name tiles. Progress is saved |
| After | Nothing (an automatic backup is written) | — |

### e.4 Live view (`appengine/live.html`, replaces the Live Class card in `class.html`)
- **Statuses:** Needs help / Working / Done / Not signed in. These come from `live_status()` in `class_store.py`, which already returns `needs_help`, `working`, `done` and `away` and already sorts Needs help first.
- **Needs help triggers** (already implemented, kept): `stuckCount ≥ 3`, the child tapped Help, or `working` with no update for 90 s or more. New: a 20 s heartbeat from the learner page so "idle on a step" is measured properly, and "two 1★ in a row" from §b.
- **Tile tap → child drawer:** where they are, attempts, hints, the last 5 results, and buttons for Unlock next for this child, Send to practice trail, Sign out this laptop, and Award Helper badge.
- **Duplicate detection:** the same child on two laptops (a different `thinkaDeviceId`) shows "on 2 laptops" with a "sign out the other one" button.

### e.5 Controls (`POST /class/api/classes/<id>/control`)
| Control | Effect |
|---|---|
| **Pause everyone / Resume** | Learner pages show an overlay ("Eyes on your facilitator") and pause game timers, through `ThinkaClass.onControl('pause')` in `class_sync.js` |
| **Unlock next** | For the whole class or one child: writes `<storage><level>_teacherUnlock` into each child's progress on the server, which syncs down. This replaces typing the teacher password on every laptop |
| **Next part / Share** | Advances `today.part` (see e.2) |
| **Send everyone to…** | Today's lesson, free play (hub), or a named game |
| **Mute class** | Sets `today.muted`. `thinka-sfx.js` checks it |
| **End lesson and sign everyone out** | Flushes the sync queues, then signs out every token for the class |

### e.6 Sign-out when a learner taps Done
- An **"I'm done"** button sits on the hub top bar and on the Share card. It calls `ThinkaClass.flush()` (new, which waits for the `thinkaSyncQueue` to empty, with a 3 s maximum) and then the existing `ThinkaClass.signOut()`. The laptop returns to the name tiles, so it is ready for the next child.
- Auto sign-out also happens at **End lesson** and after 30 minutes idle.

### e.7 One-click end-of-term export
**Term reports** on the board opens a single page with three buttons:
1. **Print all parent reports**: `report.html?classId=…&term=1&all=1`, two A4 pages per child (the report, then the showcase page, §f2), with page breaks so they print double-sided on one sheet. The browser's Print → "Save as PDF" gives a single PDF.
2. **Download progress spreadsheet**: the existing `/class/api/export.csv`, extended (§g.6).
3. **Download backup**: the existing `/class/api/backup`.
Before printing, a **checklist** shows which children still need a facilitator observation (§f), and each one is a single tap per child.

---

## (f) Parent reports

**Format:** an A4 portrait report page per child per term, designed in design language §8.9 and shown in the preview's "Parent report" tab. It is generated entirely offline in the browser from the teacher laptop's data (`appengine/report.html` + `report.css`, no new dependencies). It can be printed or saved as PDF from the print dialog. A second page, the **showcase page**, follows it (§f2).

**Contents:** the child's first name, grade, school, "Term 1, 2027 · Extra-curricular coding and robotics", 1–2 real Thinka class photos, the four areas with 1–3 stars and one sentence each, an eight-week strip "What we did this term", "Something to try at home", the facilitator's name, the contact website and the date.

**Rubric → stars** (the server computes them; the facilitator's choice always wins):
| Area (internal) | Printed as | Evidence (automatic) | Facilitator input |
|---|---|---|---|
| Computer basics and care | Using a computer with care | W1 explainer and exercise stars; signing out with "I'm done" in at least 60% of attended lessons | **Required** 1–3 observation (care with laptops) |
| Mouse and typing fluency | Mouse and keyboard skills | Mean stars of W2 Pop, Drag and Combo and W3–4 Keys; typing speed vs the band guide (Gr 4–6 baseline from W3) | Optional override |
| Coding foundations | Giving a computer instructions | Mean stars of W5–7 exercises; check-offs for TIC-80 and Novice Bots | Optional override |
| Debugging and effort | Fixing mistakes and trying hard | W8 debug stars, Signal Tower lamps, Brave Try count, "Showed their work" | Optional override |

Rounding: mean ≥ 2.5 → 3★, ≥ 1.5 → 2★, else 1★. **No evidence** (an absent child) → the area prints "We have not seen this yet this term" with no stars, never 1★.

**Sentence bank** (`appengine/common/report-copy.js`): 3 stars × 4 areas × 3 bands × 2–3 variants. Every sentence uses the child's **first name**, never "he" or "she". The generator does not know pronouns, so it writes around them.

**Copy rules (enforced):** `build/test_report_copy.js` (new, run by `make test`) fails the build if any parent-facing string contains:
- a run of 2+ capital letters (to catch acronyms like WPM, PDF, OK, IT),
- an abbreviation pattern (`e.g.`, `etc`, `i.e.`, `Gr `, `Mr`, `Mrs`, `no.`, `&`),
- the word "after-school".
It also checks that "extra-curricular" appears in the header, and that every sentence is at most 30 words.

**Photos:** the facilitator adds photos on the board (Term reports → Photos). They are resized in the browser with a canvas to 1200px / ≤ 200 KB, then posted to `POST /class/api/classes/<id>/photos` and stored in `data/photos/`. The class has a `photoConsent` switch. When it is off, the report uses the Thinka Bot illustration panel instead. The rule is group or activity photos only, and the facilitator picks which photos appear.

---

## (f2) End-of-term showcase

### f2.1 No parents' evening: an in-class launch
- **Ruled out:** a parents' evening, a showcase night or any event after the lesson. No facilitator stays late, no laptops get set up in a hall, and no child is left out because their family can't come.
- **Instead:** Week 8's Share is the **in-class launch** (the Arcade Launch / Play-Swap), inside the normal 20-minute lesson. Children play or view each other's work on the classroom laptops. Grades 4–9 play each other's games. Grades 1–3 see each other's showcase pieces and play the older children's games marked easy enough for them (Made for Minis).
- **Parents see the work** on the **showcase page**, page 2 of the termly parent report, printed with everything else from **Term reports → Print all parent reports** (§e.7).

### f2.2 The showcase page
One A4 portrait page per child, in Signal & Paper (paper background, ink type, the child's own colours as the only accent, cut-paper card edges, a thin signal line between sections). Built in `report.html` / `report.js` / `report.css`, with every sentence from `common/report-copy.js`.
- **A picture of their actual work**, large, in a paper frame: the snapshot of their game (Grades 4–9) or their showcase piece (Grades 1–3). It is captured in the browser from the canvas or SVG as a compact data URL, or saved as SVG data, inside the child's synced progress. It works offline, nothing leaves the teacher laptop, and it is frozen for the term when reports are printed (`students[sid].showcase.t1`).
- **The title and theme they chose** ("Dune Dash · set in Karoo Dusk", or "My Fynbos Garden").
- **What they built**: 3–5 short lines written from what is really in the child's work.
- **What they learned**: 3 plain sentences by grade band.
- **Copy rules:** the same `build/test_report_copy.js` lint as page 1: plain words, no acronyms or abbreviations, the child's first name and never a pronoun, at most 30 words a sentence and 120 words of notes on the page, warm and short, "extra-curricular" and never "after-school". A line only prints when the evidence exists, so a child who missed weeks gets a shorter page, never an empty box.

Grades 4–9 detail (the cart snapshot, the title card drawn as SVG from the cart data, the snapshot size ladder): `gr4-9-term1-plan.md` §10.

### f2.3 Grades 1–3 showcase piece (made in Week 8)
Grades 1–3 don't build a game, so in Week 8 each child makes **one creation of their own** for the report, right after the Signal Tower (about 3 minutes, `lessons/showcase.js`, opened by `lessons/debug.js` with no tap-through).

| Grade | Choice | What the child does | Concept it shows |
|---|---|---|---|
| 1 | **Stamped scene** | Pick a backdrop (Karoo Trails, Fynbos Garden or Tidepool Coast), stamp up to 12 props and Thinka Bot by dragging, and colour them from 4 swatches. Pick a title from 3 | Mouse skills (drag, tap) |
| 2 | **Stamped scene** or **three-picture story** | The scene, plus a route for Thinka Bot made of arrow stamps. Or a story: beginning, middle and end, one stamped picture each, with a one-word caption typed under each | Sequencing, typing |
| 3 | **Turtle picture** or **three-picture story** | A Turtle picture made with `repeat` blocks (a star, a flower, waves) in 4 colours. Or the story with a short typed sentence per picture. Type a title | Loops, sequencing, typing |

- **Saved small, in synced progress.** A new key `thinkaShowcase_t1` (≤ 16 KB): `{v: 1, kind: 'scene' | 'story' | 'turtle', title, world, colours: [4], data, thumb, at, week: 8}`. Scenes and stories store their stamps as data (`[stampId, x, y, scale, colour]`, about 1–2 KB) and the report draws them as SVG, so they print sharply. Turtle pictures store their pen strokes as an SVG path (≤ 8 KB). `thumb` is a canvas thumbnail (PNG data URL, ≤ 6 KB) for the hub and the launch wall.
- **Uniquely theirs.** No two pieces look the same, because every stamp, colour and position is the child's choice, and the backdrop picker uses the term's own worlds.
- **Never marked.** It is a completion flag only, with no stars and no wrong attempts.
- **Absent in Week 8?** The hub shows a "Make your picture" catch-up card the next time the child signs in. If there is still nothing, the page shows the Grade 3 W6 Turtle drawing, or their Signal Tower, so there is always something that is theirs.

Example lines: "Lerato made a picture of the Karoo at night, with stars drawn by a repeat." · "Lerato chose the colours and placed every star." · Learned: "How to give a computer steps in the right order." · "How a repeat saves a lot of work." · "How to spot a mistake and fix it."

### f2.4 Creative choice points through the term
The showcase only works if the work differs from child to child. Grades 4–9 have a creative choice every week from W2 to W8 (world theme and palette, cast, title, story, sound, level layout, rules, rhythm and twist, snapshot; `gr4-9-term1-plan.md` §3.4). Grades 1–3 have smaller choices in their modules (Pop colours, word pools with their own name, the world props in their scene), and their Week 8 piece pulls these together.

### f2.5 The standing pattern for every term
Terms 1–4 all follow the same shape:
1. **Weekly building blocks with creative choice points.** Each week teaches one idea and adds one piece to the child's own project, with a choice that makes it theirs.
2. **Week 8: an in-class launch.** Classmates play or view each other's work on the classroom laptops during the lesson. Never a parents' evening.
3. **A printable showcase page in the termly parent report**, with a picture of the child's actual work, its title, what they built and what they learned, in plain words.

Later terms change the project, not the pattern. Each term's plan must name its choice points, its launch format and its showcase fields. The keys `thinkaCart_t<N>` (Grades 4–9) and `thinkaShowcase_t<N>` (Grades 1–3) keep the same shape and size limits.

---

## (g) Data model additions

Everything stays in `data/thinka-class.json` (Python standard library, atomic write, as in `ClassStore._write`). Version 1 → **2** is upgraded in place by `ClassStore._read()`, and a copy is kept as `thinka-class.v1.json` first.

### g.1 `classes[cid]` (new fields)
```json
{
  "grades": [2, 3],                 // mixed-grade; existing "grade" kept as default
  "signIn": "tap",                  // "tap" (default) | legacy "picture"/"pin"
  "school": "Sunridge Primary",
  "today": {"term": 1, "week": 5, "part": "exercise", "partStartedAt": 1772450000,
            "startedAt": 1772449880, "paused": false, "muted": false, "sendTo": null},
  "taught": {"t1": [1, 2, 3, 4, 5]}, // weeks actually started (drives the suggested week)
  "classGoal": {"stars": 120},
  "photoConsent": true,
  "photos": [{"id": "p_1a2b", "file": "p_1a2b.jpg", "caption": "", "addedAt": 0}],
  "unlocks": {"maze_g2_repeat3": "all"}
}
```

### g.2 `students[sid]` (new fields)
```json
{
  "grade": 3,                                  // per child; default = class grade
  "prefs": {"reducedMotion": false, "nightShift": false, "hideFromBoards": true},
  "observations": {"t1": {"care": 3, "showedWork": true, "helper": true, "note": ""}},
  "checkoffs": {"t1w7_tic80": 1772450000, "t1w7_bots": 0}
}
```
XP, badges, streaks and rubric stars are **derived** from progress on each read (`ClassStore.derive(student, catalog)`). They are not stored, so they can never disagree with the evidence. Badges are the exception: an earned badge is written once as a progress key so it never disappears.

### g.3 Progress keys (client localStorage, synced by `class_sync.js`, all short JSON strings)
| Key | Shape | Writer |
|---|---|---|
| `thinkaLesson_t1w5_explainer` / `_exercise` | `"1"` | player / games (renamed from `wN`) |
| `thinkaMetric_t1w5_explainer` / `_exercise` | existing payloads (`saveExplainer` / `saveExercise`) | `thinka_metrics.js` |
| `thinkaLive` | existing + `term`, `game`, `level`, `seed`, `heartbeatAt`, `deviceId` | `thinka_metrics.js` |
| `thinkaRuns_<storage>` (for example `thinkaRuns_arcade_pop`) | ring buffer of the last 30 runs: `[ts, level, stars, attempts, hints, timeSec, seed, extra]` | games (new `ThinkaMetrics.saveRun`) |
| `thinkaBest_<storage><level>` | `{score, acc, maxCombo, grade, offsetMean}` | Arcade / Keys |
| `thinkaMetric_keys` | existing + `missedKeys: {"k": 4}`, `baselineWpm`, `baselineAt` | Keys |
| `thinkaBadges` | `{"firefly-catcher": {"tier": 2, "at": 1772450000}}` | `thinka_rewards.js` (server-checked) |
| `thinkaTower_t1` | `{"lamps": [1,1,1,0,1,1,1,0], "seed": 42}` | `lessons/debug.js` |
| `thinkaShowcase_t1` (Gr 1–3) | `{v, kind, title, world, colours, data, thumb, at, week}`, ≤ 16 KB (§f2.3) | `lessons/showcase.js` |
| `thinkaCart_t1` (Gr 4–9) | the cart, including `theme`, `palette`, `sprites`, `soundPack`, `rules`, `snapshot`, ≤ 40 KB (`gr4-9-term1-plan.md` §8.3) | `common/thinka_cart.js` |
| `thinkaPref_reducedMotion` | `"1"` | settings chip |
| `thinkaDeviceId` | random id — **private key, never synced** (added to `PRIVATE_KEYS` in both `class_store.py` and `progress_catalog.json`) | `class_sync.js` |

### g.4 Migration from `w1` to `t1w5`
- **Client:** `ThinkaMetrics.migrate()` (new, runs once per laptop and flags `thinkaMigrated_t1`) copies `thinkaLesson_w1_*` and `thinkaMetric_w1_*` to `t1w5` *only if the target is empty*, then deletes the old keys.
- **Server:** `ClassStore._upgrade_v2()` does the same rename inside each student's `progress`, so children whose laptops never come back are migrated too. `lesson_metrics()` changes from parsing `'w%d'` to `'t%dw%d'`.
- The pilot `thinkaLive.week = 1` values are left alone. They expire after 300 s anyway.

### g.5 `progress_catalog.json`
`lessons` becomes 8 entries `t1w1`…`t1w8`, each with `world`, `parts`, and `exerciseTracks` **per grade** (replacing `exerciseTrack` + `exerciseLevels` per band) for `lesson_flags()`. A new `rubric` block maps each area to evidence keys and weights, so the report logic is data-driven and testable in `build/test_class.py`.

### g.6 CSV (`export_csv`)
- Columns `t1w1_stars … t1w8_needsHelp` (renamed from `w1_*`), plus `grade` per child.
- New columns: `t1_care_stars`, `t1_fluency_stars`, `t1_coding_stars`, `t1_debug_stars`, `t1_attended`, `xp`, `badges`, `keys_wpm`, `keys_accuracy`, `keys_baseline_wpm`.
- `csv_cell()` already guards against formula injection. Keep it.

### g.7 API additions (`build/class_api.py`)
`GET|POST /class/api/classes/<id>/today` · `POST /class/api/classes/<id>/control` · `GET /class/api/today?token=` (learner poll, folded into the sync response) · `POST /class/api/classes/<id>/observations` · `POST /class/api/classes/<id>/checkoff` · `GET /class/api/classes/<id>/term-report?term=1` (also freezes each child's showcase into `students[sid].showcase.t1`) · `POST /class/api/classes/<id>/playswap` (start, next, stop the in-class launch) · `POST /class/api/classes/<id>/photos` · `GET /class/api/photos/<id>` · `POST /class/api/students/<sid>/grade`. All are teacher-gated except the learner `today` poll, and they use the same JSON envelope as today.

### g.8 Automatic backups
On every End lesson, `serve.py` copies the data file to `data/backups/thinka-class-YYYYMMDD-HHMM.json` and keeps the last 20. Restore is through the existing `/class/api/restore`.

---

## (h) Prioritised build order

Sizes: **S** ≤ 1.5 days, **M** 2–3 days, **L** 4–5 days (one builder; Claude-assisted). Each step is one commit straight to `master` and must pass `make test`, `make games` and `make offline` before it goes into the Drive ZIP. Lesson modules follow the existing drop-in contract: `lessons/<slug>.js` registers `ThinkaModules['<slug>']`, plus an `outline.js` entry and a `progress_catalog.json` row.

### P0: before Week 1 (must ship by Fri 29 Jan 2027)
| # | Step | Files | Size |
|---|---|---|---|
| R1 | Design tokens, fonts (Bricolage Grotesque, Andika, JetBrains Mono, OFL, subset), `thinka-ui.css`, icon sprite; restyle `common.css` and `thinka-theme.css` | `appengine/common/thinka-tokens.css`, `thinka-ui.css`, `icons.svg`, `fonts/*`, `fonts/README.txt`, `build/compress.py` (sprite inline), `build/test_design_tokens.js` | M · 3 |
| R2 | Thinka Bot component (10 poses) replacing `robotSvg()` | `appengine/common/thinka-bot.js`, `lessons/player.js`, `player.css` | S · 1.5 |
| F1 | Tap-your-name sign-in: `signIn:'tap'`, confirm step, personal colour, per-student grade, data v2 upgrade + v1 copy | `build/class_store.py` (`required_kind`, `_upgrade_v2`), `class_api.py`, `common/class_signin.js/.css`, `build/test_class.py` | M · 2.5 |
| F2 | "I'm done" sign-out with sync flush; auto sign-out | `common/class_sync.js` (`flush`), hub, `class_signin.js` | S · 1 |
| F3 | Term 1 outline (8 weeks, `world`, `grades` overrides, cue cards), catalog `t1w1..t1w8`, `w1→t1w5` migration (client + server), term calendar | `lessons/outline.js`, `common/progress_catalog.json`, `common/thinka_metrics.js` (`migrate`), `common/term-calendar.js`, `class_store.lesson_metrics` | M · 2.5 |
| F4 | Live board + Today: `live.html`, statuses, Start Today's Lesson, Next part, learner poll and auto-route, cue card panel, heartbeat, open-on-start | `appengine/live.html`, `live.js`, `live.css`, `class_api.py`, `class_store.py`, `class_sync.js`, `build/serve.py` | L · 4.5 |
| L0 | Player upgrades: signal wipe (remove `#xpCelebrate`), `exercise()` scenes in-module, `ctx.rng/grade/world/bot/sfx`, scene kit (hotspots, drag-to-target with click-click fallback, on-screen keyboard, laptop SVG). **No-stop hand-off into games:** when a game page has `?lesson=`, skip its own first-visit intro: Maze's picture-book (`Maze.Explain.maybeAutoShow` returns false and calls `markSeen_`) and Arcade's how-to card (`hasSeenExplainer` returns true). Check Keys for the same. Add a test that the explainer → game path never shows a dialog that needs a tap | `lessons/player.js`, `lessons/load.js`, `lesson-play.html`, `lessons/kit.js`, `maze/src/explain.js`, `arcade/src/main.js`, `build/test_lessons*.js` | M · 3.5 |
| L1 | **W1 `computer`** module (3 bands, Workshop world art, Workshop Hunt / Parts Quiz / Spec Sheet) | `lessons/computer.js/.css`, `common/world-art/workshop.js` | L · 4 |
| H1 | Hub redesign: Today hero, Term map, world cards, XP/streak chips (placeholders until D1) | `index.html`, `index/hub.js`, `index/style.css`, retire `title*.png` | M · 2.5 |
| E1 | Run sheet and cue-card print page (content for all 8 weeks) | `appengine/facilitator.html` | S · 1 |
| O1 | Launcher: embedded Windows Python, friendly Mac dialog, auto-open board | `build/pack_offline.sh`, `start_class_*.{bat,command}`, `offline-readme.txt` | S · 1.5 |
| **P0 total** | | | **≈ 27.5 days** |

This is tight for the four working weeks of January. **Cut line if late:** ship R1, R2, F1, F2, F3, L0 and L1 first. F4 can launch with Start Today's Lesson, statuses and the cue card only (controls come in P1), and H1 can ship as a minimal hero card.

### P1: one week ahead of the class
| Due (Fri) | Step | Size |
|---|---|---|
| 5 Feb (for W2) | **Firefly Pop on PR #9's mechanics**: (a) bring in PR #9's `popController()`, `popPatternSpot_`, `popGrade_`, `startPopMusic_` / `stopPopMusic_`, the 4:3 stage CSS and its `test_arcade.js` cases, *without* its colour restyle; (b) change it as design language §10.0 says: fixed per-band windows in `judge()`, a beat-grid spawn from new `arcade/src/beatmap.js` (seeded `popPatternSpot_` shapes), a follow-slider replacing `nearEnd_`, moths for bombs, the Relax rule, the combo multiplier moved into `Arcade.Scoring`, no `ThinkaFx.shake` in `flashMiss()`, grade letters for seniors only; (c) `thinka-fx.js` with token colours and caps (§10.7). Plus the **W2 `pointer`** module and the Arcade HUD / end card restyle. PR #9's work makes this smaller than building from scratch | M · 3 + M · 2.5 + S · 1 |
| 26 Feb (with W5) | **Maze skins on PR #9's mechanics**: keep `drawGoal_` / `drawBackdrop_` and `generate_maze_art.py`'s sprite-sheet contract; new Karoo / Fynbos / Tidepool palettes, `draw_thinka_bot()`, flat world backdrops, "world by lesson week" instead of `defaultSkinId_()`. PIL is a developer-only build tool; the generated PNGs are committed. (This row is the detail of the W5 "Maze Karoo skin" step below, not extra work.) | — |
| 5 Feb | Board controls: Pause, Unlock next (server-pushed unlock keys), Send to, Mute, End and sign out all, child drawer, duplicate detection | M · 3 |
| 12 Feb (W3) | **W3 `keyboard`** module (on-screen keyboard from L0). Keys Market Lane skin, Andika and JetBrains Mono, word pools, missed-key telemetry | M · 3 + M · 2 |
| 12 Feb | **Rewards** engine: XP, badges, weekly streak, class goal, personal bests (client `thinka_rewards.js` + server `derive()`), end-of-level card component | M · 3 |
| 19 Feb (W4) | **W4 `typing`** module | M · 2.5 |
| 26 Feb (W5) | Reskin and renumber `sequence` to Karoo. **Maze Karoo skin** (tiles through `generate_maze_art.py`, Thinka Bot sprite, signal-trace path, new block colours in `maze/src/blocks.js`) | S · 1.5 + L · 4 |
| 5 Mar (W6) | **W6 `algorithm`** module. **Maze trail generator** + solver + practice/bonus trails. **`make test-levels`** (shared solver, source registry, block-cap and repetition checks; shared with `gr4-9-term1-plan.md` row Q1, so build it once) | M · 3 + L · 4 + M · 2 |
| 12 Mar (W7) | **W7 `loops`** module. **Mastery branching** (`thinka_path.js`) wired into Maze, Arcade and Keys | M · 3 + M · 2 |
| 19 Mar (W8) | **W8 `debug`** module + **Signal Tower** checkpoint + **Grade 1–3 showcase maker** (`lessons/showcase.js`: stamped scene, three-picture story, Turtle picture; shared with `gr4-9-term1-plan.md` row C9) + **Play-Swap** on the live board | L · 4.5 + S · 1.5 |

### P2: before reports go home (end of term)
| Due | Step | Size |
|---|---|---|
| 12 Mar | Observations and check-offs UI, rubric engine from catalog `rubric`, `report.html` + sentence bank + copy lint test, photo upload, "Print all", Term reports page | L · 5 |
| 19 Mar | **Showcase page** (page 2 of the report): snapshot or showcase piece, title and theme, what they built, what they learned; showcase freeze on print; two-page print layout (shared with `gr4-9-term1-plan.md` row C8) | M · 2 |
| 19 Mar | Classic games (Puzzle, Bird, Turtle, Movie, Music, Pond) shared chrome restyle through `common.css` only | M · 2 |
| 19 Mar | Night Shift senior option, Lite-mode detector, reduced-motion toggle chip | S · 1.5 |
| 26 Mar | Remove Fredoka/Nunito and the PNG thumbnails, and check ZIP size against design language §16.2 | S · 0.5 |

**Rough total:** P0 ≈ 27.5 days (January), P1 ≈ 45.5 days (spread over 7 weeks, about 6.5 a week; building on PR #9's Pop saves about 1.5 days), P2 ≈ 11 days → **about 84 build-days for the term.** The showcase page, the Grade 1–3 showcase maker and `make test-levels` are also counted in `gr4-9-term1-plan.md` §9.3; if both plans are built, build them once. P1 is more than one builder can do while also supporting live classes. Plan for two builders in February, or treat the Maze trail generator and mastery branching as stretch goals and keep the W6–W8 modules lean.

---

## (i) Risks and open decisions for Malcolm

Each item has a proposed **default** so the build can start. ⚑ = needs your decision.

| # | Item | Risk | Proposed default |
|---|---|---|---|
| 1 ⚑ | **CAPS alignment** (open) | The reports and run sheets may need to cite curriculum outcomes later | Add an optional `caps` tag per week in `outline.js` (not shown to children or parents). Map informally to the Department of Basic Education's draft Coding and Robotics subject during February. Decide before Term 2 planning |
| 2 ⚑ | **Robot hardware** (open) | Novice Bots rows depend on kits, and Novice Bot's editor (Resly) **needs internet** (noted in the `term1-lessons` teacher notes), which breaks offline-first | Robot tasks are an **optional station** with a facilitator check-off. No lesson depends on hardware in Term 1. Where there is no internet, use the micro:bit tasks in the offline MakeCode app. Decide the kit before Term 2 |
| 3 | Tap-name sign-in lets a child tap someone else's name | Progress gets mixed up | "Is this you?" confirm, personal colour chip, duplicate-laptop detection, and "sign out the other one" on the board |
| 4 ⚑ | **Python on the teacher laptop** (`Start Class` needs Python 3) | Many school Windows laptops will not have it, and new macOS does not include it | Bundle Windows embeddable Python (about 10 MB) in the ZIP. On Mac, a dialog points to the official installer. Alternative: ask schools to install it once |
| 5 | Time: P0 ≈ 27.5 build-days in January | Week 1 is late | Use the cut line in §h. W1 can run with the old hub if needed, because the module and sign-in matter most |
| 6 | Mixed-grade data: classes have one `grade` today | Wrong exercise for a child | A per-student `grade` with the class grade as default. The roster shows a grade column for checking |
| 7 | TIC-80 and external tools have no telemetry | Thin senior evidence | Facilitator check-offs + Signal Tower + Keys Code. Open question: a TIC-80 cart "export code" for Term 2 |
| 8 | A single teacher laptop holds all data | Lost or broken laptop | Automatic backups on every End lesson (§g.8). A reminder on the board each Friday: "Copy the data folder to a USB stick" |
| 9 | **Privacy** (South Africa's Protection of Personal Information Act): children's names and photos | Compliance and trust | Data never leaves the teacher laptop. Photos only with class consent on, group or activity shots only. No surnames beyond an initial |
| 10 ⚑ | Named leaderboards | Shaming slower children | **Off by default.** Class goal + personal bests only. Senior opt-in "Hall of Personal Bests" shows improvement, not rank |
| 11 ⚑ | Report language | Some parents prefer Afrikaans or isiZulu | English for Term 1. The sentence bank is keyed for translation in Term 2 |
| 12 | Calendar slippage: **Mon 22 Mar 2027 is a public holiday** (Human Rights Day falls on Sunday 21 Mar) and Good Friday is 26 Mar | Week 8 classes on those days move | "Start Today's Lesson" follows **weeks taught**, not dates. Checkpoint reports can be printed from Week 7 onwards with "not yet seen" areas |
| 13 | Removing the explainer cheer changes existing tests (`build/test_lessons_play.js` expects the hand-off) | Red build | Update the tests in L0 to assert the wipe and the redirect within 700ms |
| 14 | PR #9 is unmerged and mixes good mechanics with visuals we are replacing; `term1-lessons` holds useful pieces inside an outdated week order | Merging either branch whole would bring back the navy restyle, the bomb-and-shake miss feedback and catalog ids `w2`–`w8` that collide with `t1wN` | **Do not merge either branch.** Port named pieces only (§1 rows 10a and 10b, design language §10.0, §10.7, §10.8), each with its tests. Port PR #9's Pop mechanics in the 5 Feb step and its Maze art mechanics with W5. From `term1-lessons`, port the week picker, the level-target helpers with the `earlyPlain` rule, the roster columns, the teacher-note wording and the robot task bank. Then close PR #9 and archive the branch so nobody merges it by accident |
| 19 | Game intros that stop the hand-off: Maze's picture-book (`Maze.Explain.maybeAutoShow`) and Arcade's first-visit how-to card both open on a child's first visit, **even when arriving from a lesson** | Breaks "explainer flows straight into the exercise, with no stops and no tap-through" | Skip both when `?lesson=` is present (build step L0). The lesson explainer already covers what they teach |
| 15 | Fonts and art grow the ZIP | Slow Drive downloads on school internet | Budgets in design language §16.2 (≤ 2 MB growth), offset by deleting the PNG thumbnails and titles |
| 16 | Old per-browser teacher unlock (password typed on each laptop) vs board unlock | Two systems confuse facilitators | Board unlock writes the same `_teacherUnlock` keys through sync. The password stays as a fallback when there is no server |
| 17 | Absent children | Unfair reports, confusing hub | The hub shows "Catch up" cards for missed weeks (the explainer only, 5 min). Reports print "not yet seen", never 1★ |
| 18 | Low-spec laptops | Pop and the board stutter | Canvas playfield, Lite mode, animation budgets (design language §16). Test on the oldest Thinka laptop before each release |

### Decisions I have assumed (tell me if any are wrong)
- Week 5 Sequencing keeps its five existing scenes. Only the skin and the week number change.
- Foundation Firefly Pop uses **Relax mode on**, and Foundation never sees grade letters or named rankings.
- XP, badges and streaks are on for all bands, with a weekly streak that forgives holidays.
- Lessons are silent by default (interaction sounds off), and games have sound on with a class-wide mute on the board.
- Reports are A4, English, printed or saved as PDF through the browser. There is no server-side PDF library. Each child gets two pages (the report and the showcase page), printed double-sided where possible.
- There is no parents' evening in any term. The end-of-term showcase is the in-class launch in Week 8 plus the showcase page in the parent report (§f2).
