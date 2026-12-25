# Thinka Blockly Games — Term 1 2027 brief for Claude (design language + plan)

You are the lead product designer and curriculum/product planner for **Thinka Blockly Games**, Thinka's custom fork of Blockly Games (https://github.com/malcolmkmd/blockly-games). This is a **planning-only** job: do NOT modify any code, assets or files outside `docs/plans/`. Read the codebase freely so everything you propose is grounded in the actual code.

You are working in a git worktree checked out at `origin/master` (8c4063d, "Add lesson modules, per-child telemetry, and a live class view").

## Deliverables (write all of these under docs/plans/)

1. **`docs/plans/design-language.md`** — a brand-new design language (PRIORITY #1, do this first).
2. **`docs/plans/design-language-preview.html`** — a single self-contained HTML style tile / mock showing the key screens in the new design language.
3. **`docs/plans/term1-2027-plan.md`** — the Term 1 2027 product + curriculum plan, using the new design language.

## PRIORITY #1: a brand-new design language

Malcolm (25 Dec 2026, 11:16): **"I think we are drawing too closely from what we had before, let's be new and unique, have Claude come up with a new design language."**

The current look — dark navy pages, Blockly Games defaults, and the in-progress PR #9 restyle (branch `origin/cursor/thinka-visual-upgrade-32d1`, view with `git show origin/cursor/thinka-visual-upgrade-32d1:<path>` or `git diff origin/master...origin/cursor/thinka-visual-upgrade-32d1`) — must **NOT** constrain you. Earlier direction said "bold 2D cartoon matching the Thinka robot and hub, brand palette orange #FF5A1F, sky blue, navy"; treat that as history, not a requirement. You may keep Thinka orange as an accent, but you are free to evolve the palette completely.

Design a fresh, distinctive, world-class visual identity for offline kids' coding software for Grades 1–9 in South Africa. `design-language.md` must cover:

- **Concept / mood** and inspiration references (describe them; name real products/games/studios whose craft you draw on, and say what you take from each — aim for something that feels like a premium kids' product, not a reskin of Blockly Games).
- **Colour system**: tokens with hex values, roles (backgrounds, surfaces, primary action, feedback success/warn/error, per-world palettes), contrast notes.
- **Typography**: offline/bundled fonts only (the repo already ships some fonts under `appengine/common/fonts` — check what is there; you may propose bundling an open-licence font such as an OFL font, naming it and its licence). Type scale per grade band.
- **Shape language**: corners, strokes, shadows, grids, icon style.
- **Illustration style**: characters, props, backgrounds; how art is produced as inline SVG / small assets that stay light.
- **Thinka Bot, the guide character** (the name is decided: "Thinka Bot"): design, personality, expressions and poses (idle, pointing, thinking, celebrating, encouraging after a mistake, hint), and how it appears in lessons and games.
- **Themed worlds** for lessons and games (a world per week or per unit), with names, palettes and signature props.
- **UI component kit**: buttons, HUD, cards, end-of-level card (1–3 stars), progress indicators, badges/achievements, sign-in name tiles, teacher live board, parent report page.
- **Motion and game-feel principles**: juice, and **osu!-inspired feedback for mouse games** (approach rings, timing windows, hit judgements, combo counters, sliders, grade screens). Malcolm found Arcade Pop boring.
- **Sound principles** (note: lessons themselves have no voice-over; game sound effects are fine but must work offline and be synthesised or bundled).
- **Accessibility**: contrast, colour-blind safety, reduced motion, large targets for young children, keyboard access.
- **Scaling from Grade 1 to Grade 9**: younger playful vs older sleeker, using the same system.
- **Low-spec laptop performance rules**: older Windows and Mac school laptops, Chrome/Edge; animation budgets, no WebGL requirement, no external libraries/CDNs/fonts at runtime, offline ZIP size.

**Preview:** build `docs/plans/design-language-preview.html` as ONE self-contained HTML file (inline CSS, inline SVG, inline JS only; no external resources, no network fonts — use bundled fonts via relative paths into `appengine/common/fonts` or system font stacks). It should show the key screens as mock-ups, ideally stacked or switchable by tabs: **hub, a lesson explainer, Maze, Pop (osu!-style), end-of-level card, teacher live board, parent report**. Make it look polished at 1366×900. It is a mock, not production code.

## PRIORITY #2: the Term 1 2027 plan

Malcolm's asks (25 Dec 2026): plan the Thinka Blockly Games for Term 1 2027, then iterate on what we produce. Keep in mind:

- Interactive games for kids to learn computer and programming basics
- Lessons that build on each other
- Offline first
- Easy for instructors (facilitators) to teach and set up — they must never need a terminal; everything has a UI or double-click launcher
- Themes (visual themed worlds)
- Track student progress
- Games and levels must not be repetitive — children get bored (variety, procedural/randomised levels, new mechanics)
- Rewards, achievements, leaderboards, etc.
- Easy progress reports for parents
- All the other context below

## Context

- **Org:** Thinka Coding & Robotics (thinka.org.za), South Africa. Grades 1–9 in schools. Bands: foundation (Gr 1–3), intermediate (Gr 4–6), senior (Gr 7–9).
- **Calendar:** 2027 runs Feb–Nov, no classes in Jan/Jul/Dec; termly progress reports. **Term 1 = Feb–Mar 2027** (8 teaching weeks).
- **Lessons:** one lesson per week, ~20 min each, introduces one coding/robotics/computer concept then an exercise. Explainers must be very detailed and interactive (kids don't like reading), **no voice-over**, and flow seamlessly from explainer straight into the exercise (no stops, no celebration screen, no tap-through).
- **Term 1 week order:**
  - W1 Knowing Your Computer
  - W2 Mouse & Trackpad Skills
  - W3–4 Keyboard & Typing
  - W5 Sequencing (already built as lesson `w1` / `sequence`)
  - W6 Algorithms
  - W7 Loops
  - W8 Debugging + Term 1 Checkpoint
  - No Rodocodo or Resolute for now; Term 1 uses Thinka Blockly Games, Novice Bots, TIC-80 (senior) and the interactive offline lessons.
- **Shared laptops:** kids share laptops and may use a different laptop each week; progress must follow the child, offline over local Wi-Fi (teacher laptop runs the `Start Class` launcher → `server/serve.py` / `serve.py`; data in `data/thinka-class.json`).
- **Already built:** hub; Maze; Arcade (Pop, Drag, Catch, Zap, Combo, 6 levels each — mouse skills); Keys (typing, WPM); Reboot (story game with music); classic games Puzzle, Bird, Turtle, Movie, Music, Pond (older look); class sign-in + roster (`appengine/class.html`, `build/class_store.py`, `build/class_api.py`); lesson player (`appengine/lesson-play.html`, `appengine/lessons/player.js`, `sequence.js`, `outline.js`); module registry `ThinkaModules['<slug>'] = {id, scenes(band)}` with ctx helpers `recordAttempt`, `hint`, `onCleanup`, `fast`, `done`, `finish`; telemetry (accuracy, attempts, hints, time, WPM/errors, 1–3 star mastery: 3★ ≤1 wrong & ≤1 hint, 2★ ≤4 wrong, else 1★, needs-help flag); Live Class view refreshing every 5 s with Needs help first; CSV export (`wN_stars`, `wN_accuracy`, `wN_attempts`, `wN_timeSec`, `wN_needsHelp`, `keys_wpm`, `keys_accuracy`). Teacher password setting in `appengine/src/thinka.config.js`.
- **Build/distribution:** every build runs `make games` and `make offline`; the offline ZIP is distributed via Google Drive to facilitators. Must run on older low-spec school laptops (Windows & Mac, Chrome/Edge). No external libraries/CDNs/fonts at runtime. Commits go straight to `master` (no PRs) when building later.
- **Unreleased PR #9** (branch `origin/cursor/thinka-visual-upgrade-32d1`, latest 034a3f0f "Redesign Maze tiles and Arcade Pop from Malcolm's feedback") has a shared `thinka-fx.js`/`thinka-fx.css` (stars/confetti), an osu!-style Pop with good gameplay mechanics, and Maze skins. **You may reuse gameplay mechanics from it, but its visuals will be replaced by the new design language.**
- **Unmerged local branch `term1-lessons`** (f4a03aee, Nov 2026, "Put all ten Term 1 weeks on the Lessons page") is an older ten-week layout (Maze concept weeks + robot weeks) that predates the current Term 1 week order. Inspect with `git show term1-lessons:appengine/lessons/outline.js` if useful; note whether anything there is worth salvaging.

### Malcolm's decisions (25 Dec 2026)
- The guide character is **"Thinka Bot"**.
- Kids sign in by **just tapping their name** (no picture passwords, no PINs).
- **Mixed-grade classes** share the weekly theme, with each child on their own grade track.
- **One teacher laptop per class** runs the class hub.
- **CAPS alignment is still open.**
- Still open: robot hardware.

### Tinka's Term 1 outline (input)
Tinka (Thinka ops assistant) has a Term 1 outline at `docs/plans/reference/tinka-term1-outline.tsx` (source of a planning page; look for `GRADE_PLANS` per grade/week, `MASTERY_METRICS`, `FACILITATOR_STEPS`, `REPORT_RUBRIC`). **Use it as input** and reconcile it with the week order above.

Facilitator needs from Tinka:
- one-click **"Start Today's Lesson"**
- a **3-bullet cue card per week** (hook question, what to watch for, wrap-up prompt)
- live board with **Done / Working / Needs Help / Not signed in**
- **sign-out when a learner taps Done**
- **one-click end-of-term export**

Parent reports:
- termly
- draft rubric scores four areas 1–3 stars: computer basics and care, mouse and typing fluency, coding foundations, debugging and effort
- parent-facing copy rules: **plain words, no acronyms or abbreviations at all**, say **"extra-curricular"** not "after-school", short and warm, real Thinka photos.

## What the Term 1 plan must contain (`term1-2027-plan.md`)

- **(a)** Term 1 week-by-week plan per band (foundation / intermediate / senior) with explainer + game per week, and how each week builds on the last.
- **(b)** Anti-repetition design: variety of mechanics, randomised/procedural levels, mastery-based branching, bonus/challenge levels; osu!-inspired mouse games.
- **(c)** Themes/worlds system, tied to the new design language.
- **(d)** Rewards: XP, badges/achievements, streaks, class leaderboard designed to be kind (team/class goals, personal bests, opt-out, not shaming slower kids).
- **(e)** Facilitator experience: one-click setup, "Start Today's Lesson", lesson-day run sheet and cue cards, live view, controls (pause / unlock / next), sign-out on Done, end-of-term export.
- **(f)** Parent reports: printable/PDF one-pager per child per term, generated offline, plain language following the copy rules above, the four-area rubric.
- **(g)** Data model additions on top of the existing telemetry and `data/thinka-class.json`.
- **(h)** Prioritised build order for Term 1 with sizes (S/M/L and rough days), fitting the existing architecture and the drop-in lesson module contract, including the design-language rollout.
- **(i)** Risks and open decisions for Malcolm (propose defaults for open questions and flag them).

Keep it concrete and grounded in the actual code: name real files, modules and functions you would change or add.

## Rules
- Planning only. Write only inside `docs/plans/`. Do not run builds, do not commit, do not touch git state.
- When finished, reply with a short summary of what you wrote and the key design decisions.
